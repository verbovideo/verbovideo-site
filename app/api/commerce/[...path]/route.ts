import { randomUUID } from "node:crypto";
import { z } from "zod";
import { flushNotifications } from "@/lib/commerce/maintenance";
import { database, transaction } from "@/lib/commerce/db";
import { defaults, quote } from "@/lib/commerce/catalog";
import {
  admin,
  cookie,
  customerOrder,
  endpoint,
  hash,
  HttpError,
  jsonBody,
  passwordMatches,
  rateLimit,
  readCookie,
  response,
  sameOrigin,
  secret,
} from "@/lib/commerce/security";
import {
  accessToken,
  audit,
  availability,
  createOrder,
  history,
  notify,
  orderDetails,
  privateLink,
  reconcile,
  settings,
} from "@/lib/commerce/service";
import {
  briefingSchema,
  productionSchema,
  settingsSchema,
} from "@/lib/commerce/validation";
import {
  checkoutUrl,
  mpRequest,
  providerPayload,
  testToken,
  verifyProviderOrder,
  verifySignature,
} from "@/lib/commerce/mercadopago";
import { reviewVideo, transition } from "@/lib/commerce/production";
import { download, MAX_UPLOAD, upload } from "@/lib/commerce/storage";

export const runtime = "nodejs";
type Context = { params: Promise<{ path: string[] }> };
const uuid = z.uuid();
async function handle(request: Request, context: Context) {
  return endpoint(async () => {
    const { path } = await context.params;
    const method = request.method;
    if (path[0] === "config" && method === "GET") {
      const configured = Boolean(
        process.env.SITE_DATABASE_URL && process.env.SITE_LINK_SECRET &&
        process.env.SITE_TEST_CHECKOUT_ENABLED === "true" &&
        process.env.MERCADO_PAGO_ENV === "test" &&
        process.env.MERCADO_PAGO_ACCESS_TOKEN?.startsWith("TEST-"),
      );
      const config = process.env.SITE_DATABASE_URL ? await settings(database()) : defaults;
      return response({
        settings: config,
        available: configured,
        paymentMode: "test",
      });
    }
    const db = database();
    if (path[0] === "webhook" && method === "POST") {
      const id = new URL(request.url).searchParams.get("data.id") || "";
      if (!verifySignature(request.headers, id))
        throw new HttpError(401, "Assinatura inválida.");
      const event = await jsonBody(request);
      if (
        event.live_mode !== false ||
        event.type !== "order" ||
        event.data?.id?.toLowerCase() !== id.toLowerCase()
      )
        throw new HttpError(400, "Evento de teste inválido.");
      const data = await mpRequest(`/${encodeURIComponent(event.data.id)}`);
      await transaction((tx) => reconcile(tx, data));
      return response({ received: true });
    }
    if (method !== "GET") sameOrigin(request);
    if (path[0] === "quote" && method === "POST") {
      await rateLimit(db, "public-quote", 600);
      const input = productionSchema.parse(await jsonBody(request));
      const config = await settings(db);
      let price;
      try {
        price = quote(input.planId, input.extras, config);
      } catch (e) {
        throw new HttpError(400, (e as Error).message);
      }
      return response({
        ...price,
        day: await availability(db, input.extras.length, config),
      });
    }
    if (path[0] === "orders" && path.length === 1 && method === "POST") {
      if(process.env.SITE_TEST_CHECKOUT_ENABLED !== "true") throw new HttpError(503,"Checkout de teste ainda não liberado.");
      testToken();
      await rateLimit(db, "create-orders", 100);
      const input = await jsonBody(request);
      const order = await transaction((tx) =>
        createOrder(tx, input, request.headers.get("idempotency-key") || ""),
      );
      return response(
        { id: order.id, number: order.number, link: privateLink(order) },
        201,
        {
          "Set-Cookie": cookie(
            `vv_order_${order.id}`,
            accessToken(order.id, order.access_expires),
            90 * 86400,
          ),
        },
      );
    }
    if (path[0] === "access" && method === "POST") {
      await rateLimit(db, "access-exchanges", 300);
      const input = z
        .object({ id: uuid, token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) })
        .parse(await jsonBody(request));
      const order = (
        await db.query(
          "SELECT id FROM vv_site.orders WHERE id=$1 AND access_hash=$2 AND access_expires>now()",
          [input.id, hash(input.token)],
        )
      ).rows[0];
      if (!order) throw new HttpError(404, "Link inválido ou expirado.");
      return response({ ok: true }, 200, {
        "Set-Cookie": cookie(`vv_order_${input.id}`, input.token, 90 * 86400),
      });
    }
    if (path[0] === "orders" && path[1]) {
      const id = uuid.parse(path[1]);
      const order = await customerOrder(db, request, id);
      if (method === "GET" && path.length === 2)
        return response(await orderDetails(db, id));
      if (path[2] === "pay" && method === "POST") {
        await rateLimit(db, `pay:${id}`, 20);
        if (order.payment_status !== "pending")
          throw new HttpError(
            409,
            "Consulte o status deste pagamento antes de tentar novamente.",
          );
        if (new Date(order.expires_at) < new Date() && !order.mp_id)
          throw new HttpError(
            409,
            "Pedido expirado. Fale com a equipe para recuperar ou cancelar a reserva.",
          );
        let url = order.checkout_url;
        if (!order.mp_id) {
          const locked = await transaction(async (tx) => {
            await settings(tx, true);
            const current = (
              await tx.query(
                "SELECT payment_status,expires_at FROM vv_site.orders WHERE id=$1 FOR UPDATE",
                [id],
              )
            ).rows[0];
            if (
              current.payment_status !== "pending" ||
              new Date(current.expires_at) < new Date()
            )
              throw new HttpError(409, "Pedido expirado ou já processado.");
            await tx.query(
              "UPDATE vv_site.orders SET payment_requested_at=COALESCE(payment_requested_at,now()) WHERE id=$1",
              [id],
            );
            return true;
          });
          if (!locked) throw new HttpError(409, "Pedido indisponível.");
          const customer = (
            await db.query("SELECT email FROM vv_site.customers WHERE id=$1", [
              order.customer_id,
            ])
          ).rows[0];
          const data = await mpRequest(
            "",
            providerPayload(order, customer.email),
            order.id,
          );
          verifyProviderOrder(data, order);
          url = checkoutUrl(data);
          await db.query(
            "UPDATE vv_site.orders SET mp_id=$2,checkout_url=$3 WHERE id=$1 AND (mp_id IS NULL OR mp_id=$2)",
            [id, data.id, url],
          );
        }
        return response({ url });
      }
      if (path[2] === "refresh" && method === "POST") {
        await rateLimit(db, `refresh:${id}`, 30);
        if (order.mp_id) {
          const data = await mpRequest(`/${order.mp_id}`);
          await transaction((tx) => reconcile(tx, data));
        }
        return response({ ok: true });
      }
      if (path[2] === "conversion" && method === "POST") {
        // Sandbox sales never contaminate production advertising metrics.
        return response({ eligible: false, environment: "test" });
      }
      if (path[2] === "videos" && path[3] && method === "POST") {
        const videoId = uuid.parse(path[3]);
        const input = await jsonBody(request);
        if (path[4] === "briefing") {
          const data = briefingSchema.parse(input);
          const video = (
            await db.query(
              "SELECT id,status FROM vv_site.videos WHERE id=$1 AND order_id=$2",
              [videoId, id],
            )
          ).rows[0];
          if (
            !video ||
            !["briefing_received", "awaiting_concept"].includes(video.status)
          )
            throw new HttpError(
              409,
              "O roteiro já está em produção. Solicite alteração à equipe.",
            );
          await db.query(
            "UPDATE vv_site.briefings SET data=$2,updated_at=now() WHERE video_id=$1",
            [videoId, JSON.stringify(data)],
          );
          await history(
            db,
            id,
            "briefing_received",
            videoId,
            "Briefing complementado pelo cliente.",
          );
        } else {
          const data = z
            .object({
              action: z.enum(["approve", "adjust"]),
              versionId: uuid,
              requestKey: uuid,
              description: z.string().trim().min(10).max(3000).optional(),
              inScope: z.boolean().optional(),
            })
            .refine((x) => x.action !== "adjust" || !!x.description)
            .parse(input);
          await transaction((tx) => reviewVideo(tx, id, videoId, data));
        }
        return response({ ok: true });
      }
    }
    if (path[0] === "files") {
      if (method === "POST") {
        await rateLimit(db, "file-uploads", 200);
        const videoId = uuid.parse(
          new URL(request.url).searchParams.get("video"),
        );
        const video = (
          await db.query("SELECT * FROM vv_site.videos WHERE id=$1", [videoId])
        ).rows[0];
        if (!video) throw new HttpError(404, "Vídeo não encontrado.");
        const isAdmin =
          new URL(request.url).searchParams.get("admin") === "true";
        const user = isAdmin ? await admin(db, request) : null;
        if (!isAdmin) {
          await customerOrder(db, request, video.order_id);
          if (!["briefing_received", "awaiting_concept"].includes(video.status))
            throw new HttpError(
              409,
              "Materiais já estão em produção. Fale com a equipe.",
            );
        }
        const kind = isAdmin
          ? z
              .enum(["material", "mascot", "script", "version"])
              .parse(new URL(request.url).searchParams.get("kind"))
          : "material";
        const mime = request.headers.get("content-type") || "";
        if (kind === "version" && mime !== "video/mp4")
          throw new HttpError(400, "A versão deve ser um vídeo MP4.");
        const name = z
          .string()
          .min(1)
          .max(180)
          .parse(
            decodeURIComponent(request.headers.get("x-file-name") || "arquivo"),
          );
        const reader = request.body?.getReader();
        if (!reader) throw new HttpError(400, "Arquivo ausente.");
        const chunks: Uint8Array[] = [];
        let size = 0;
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          size += part.value.byteLength;
          if (size > MAX_UPLOAD) {
            await reader.cancel();
            throw new HttpError(413, "Arquivo excede 20 MB.");
          }
          chunks.push(part.value);
        }
        const key = await upload(Buffer.concat(chunks), mime, videoId);
        await transaction(async (tx) => {
          const locked = (
            await tx.query(
              "SELECT * FROM vv_site.videos WHERE id=$1 FOR UPDATE",
              [videoId],
            )
          ).rows[0];
          if (
            kind === "version" &&
            !["in_production", "changes_in_progress"].includes(locked.status)
          )
            throw new HttpError(
              409,
              "Inicie a produção ou os ajustes antes de enviar uma versão.",
            );
          const materialId = randomUUID();
          await tx.query(
            "INSERT INTO vv_site.materials(id,video_id,object_key,name,mime,bytes,kind) VALUES($1,$2,$3,$4,$5,$6,$7)",
            [materialId, videoId, key, name, mime, size, kind],
          );
          if (kind === "version") {
            const versionId = randomUUID();
            await tx.query(
              "INSERT INTO vv_site.versions(id,video_id,material_id,version) SELECT $1,$2,$3,COALESCE(max(version),0)+1 FROM vv_site.versions WHERE video_id=$2",
              [versionId, videoId, materialId],
            );
            await tx.query(
              "UPDATE vv_site.videos SET current_version=$2,status='awaiting_approval' WHERE id=$1",
              [videoId, versionId],
            );
            await history(tx, video.order_id, "awaiting_approval", videoId);
            await notify(
              tx,
              video.order_id,
              `version:${versionId}`,
              "Seu vídeo está pronto!",
              "Uma nova versão está aguardando sua aprovação. Você pode aprovar ou solicitar ajustes pela área privada.",
            );
          }
          if (user) await audit(tx, user.id, `upload:${kind}`, materialId);
        });
        return response({ ok: true });
      }
      if (method === "GET" && path[1]) {
        const material = (
          await db.query(
            "SELECT m.*,v.order_id,v.status,v.current_version,o.payment_status FROM vv_site.materials m JOIN vv_site.videos v ON v.id=m.video_id JOIN vv_site.orders o ON o.id=v.order_id WHERE m.id=$1",
            [uuid.parse(path[1])],
          )
        ).rows[0];
        if (!material) throw new HttpError(404, "Arquivo não encontrado.");
        const isAdmin =
          new URL(request.url).searchParams.get("admin") === "true";
        if (isAdmin) await admin(db, request);
        else {
          await customerOrder(db, request, material.order_id);
          if (
            material.kind === "final" &&
            (material.status !== "finalized" ||
              material.payment_status !== "approved_payment")
          )
            throw new HttpError(403, "Download ainda não liberado.");
          if (
            material.kind === "version" &&
            material.payment_status !== "approved_payment"
          )
            throw new HttpError(403, "Pagamento não confirmado.");
        }
        return response({
          url: await download(
            material.object_key,
            material.name,
            material.mime === "video/mp4" && material.kind !== "final",
          ),
        });
      }
    }
    if (path[0] === "admin") {
      if (path[1] === "login" && method === "POST") {
        const input = z
          .object({ email: z.email(), password: z.string().min(12).max(200) })
          .parse(await jsonBody(request));
        await rateLimit(db, "admin-login", 100);
        await rateLimit(db, `login:${input.email.toLowerCase()}`, 10);
        const user = (
          await db.query(
            "SELECT * FROM vv_site.admin_users WHERE email=$1 AND active",
            [input.email.toLowerCase()],
          )
        ).rows[0];
        const fake = "00000000000000000000000000000000:" + "0".repeat(128);
        if (
          !passwordMatches(input.password, user?.password_hash || fake) ||
          !user
        )
          throw new HttpError(401, "E-mail ou senha inválidos.");
        const token = secret();
        await db.query(
          "INSERT INTO vv_site.sessions(token_hash,admin_id,expires_at) VALUES($1,$2,now()+interval '8 hours')",
          [hash(token), user.id],
        );
        await audit(db, user.id, "login", user.id);
        return response({ ok: true }, 200, {
          "Set-Cookie": cookie("vv_admin", token, 8 * 3600),
        });
      }
      const user = await admin(db, request);
      if (path[1] === "logout" && method === "POST") {
        await db.query("DELETE FROM vv_site.sessions WHERE token_hash=$1", [
          hash(readCookie(request, "vv_admin")),
        ]);
        return response({ ok: true }, 200, {
          "Set-Cookie": cookie("vv_admin", "", 0),
        });
      }
      if (path[1] === "orders" && method === "GET") {
        if (path[2])
          return response(await orderDetails(db, uuid.parse(path[2])));
        const url = new URL(request.url);
        const search = (url.searchParams.get("search") || "").slice(0, 150);
        const status = url.searchParams.get("status") || "";
        const from = z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional()
          .parse(url.searchParams.get("from") || undefined);
        const to = z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional()
          .parse(url.searchParams.get("to") || undefined);
        const rows = (
          await db.query(
            "SELECT o.id,o.number,o.total_cents,o.payment_status,o.created_at,c.name,c.company,c.email FROM vv_site.orders o JOIN vv_site.customers c ON c.id=o.customer_id WHERE ($1='' OR c.name ILIKE '%'||$1||'%' OR c.email ILIKE '%'||$1||'%') AND ($2='' OR o.payment_status=$2 OR EXISTS(SELECT 1 FROM vv_site.videos v WHERE v.order_id=o.id AND v.status=$2)) AND ($3::date IS NULL OR o.created_at >= $3::date) AND ($4::date IS NULL OR o.created_at < $4::date+1) ORDER BY o.created_at DESC LIMIT 200",
            [search, status, from || null, to || null],
          )
        ).rows;
        const indicators = (
          await db.query(
            "SELECT (SELECT count(*) FROM vv_site.orders) AS orders,(SELECT count(*) FROM vv_site.orders WHERE payment_status='approved_payment') AS paid,(SELECT COALESCE(sum(total_cents),0) FROM vv_site.orders WHERE payment_status='approved_payment') AS gross_cents,(SELECT sum(net_cents) FROM vv_site.payments) AS net_cents,(SELECT sum(fee_cents) FROM vv_site.payments) AS fee_cents,(SELECT count(*) FROM vv_site.videos WHERE status IN ('in_production','changes_in_progress')) AS producing,(SELECT count(*) FROM vv_site.videos WHERE status='awaiting_approval') AS awaiting,(SELECT count(*) FROM vv_site.videos WHERE status='changes_requested') AS changes,(SELECT count(*) FROM vv_site.videos WHERE status='finalized') AS finished",
          )
        ).rows[0];
        return response({ orders: rows, indicators, role: user.role });
      }
      if (path[1] === "settings") {
        if (method === "GET") return response(await settings(db));
        await admin(db, request, true);
        const data = settingsSchema.parse(await jsonBody(request));
        await transaction(async (tx) => {
          await settings(tx, true);
          await tx.query("UPDATE vv_site.settings SET value=$1 WHERE id=true", [
            JSON.stringify(data),
          ]);
          await audit(tx, user.id, "settings_updated", "commercial");
        });
        return response({ ok: true });
      }
      if (path[1] === "videos" && path[2] && method === "POST") {
        const input = z
          .object({
            status: z.string(),
            note: z.string().trim().max(3000).default(""),
          })
          .parse(await jsonBody(request));
        await transaction(async (tx) => {
          await transition(tx, uuid.parse(path[2]), input.status, input.note);
          await audit(tx, user.id, `production:${input.status}`, path[2]);
        });
        return response({ ok: true });
      }
      if (path[1] === "links" && method === "POST") {
        await admin(db, request, true);
        const input = z
          .object({ orderId: uuid })
          .parse(await jsonBody(request));
        // Rotates the expiry and therefore revokes every previous client token.
        const expires = new Date(Date.now() + 90 * 86400000).toISOString();
        const order = (
          await db.query(
            "UPDATE vv_site.orders SET access_expires=$2,access_hash=$3 WHERE id=$1 RETURNING *",
            [input.orderId, expires, hash(accessToken(input.orderId, expires))],
          )
        ).rows[0];
        if (!order) throw new HttpError(404, "Pedido não encontrado.");
        await audit(db, user.id, "client_link_rotated", order.id);
        return response({ link: privateLink(order) });
      }
      if (path[1] === "reconcile" && method === "POST") {
        await admin(db, request, true);
        const orders = (
          await db.query(
            "SELECT mp_id FROM vv_site.orders WHERE mp_id IS NOT NULL AND created_at>now()-interval '180 days' ORDER BY updated_at LIMIT 50",
          )
        ).rows;
        let updated = 0,
          failed = 0;
        for (const order of orders) {
          try {
            const data = await mpRequest(`/${order.mp_id}`);
            await transaction((tx) => reconcile(tx, data));
            updated++;
          } catch {
            failed++;
          }
        }
        await audit(db, user.id, "payments_reconciled", "batch");
        return response({ updated, failed });
      }
      if (path[1] === "notifications") {
        await admin(db, request, true);
        if (method === "GET")
          return response(
            (
              await db.query(
                "SELECT id,order_id,subject,state,attempts,created_at,sent_at FROM vv_site.notifications ORDER BY created_at DESC LIMIT 100",
              )
            ).rows,
          );
        const result = await flushNotifications();
        if (!result.configured)
          throw new HttpError(503, "Envio de e-mails ainda não configurado.");
        return response(result);
      }
    }
    throw new HttpError(404, "Rota não encontrada.");
  });
}
export const GET = handle;
export const POST = handle;
