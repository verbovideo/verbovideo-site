import { createHmac, randomUUID } from "node:crypto";
import { defaults, quote, type Settings } from "./catalog";
import type { DB } from "./db";
import { HttpError, hash, origin } from "./security";
import { campaign, orderSchema } from "./validation";
import {
  decimalCents,
  paymentStatus,
  verifyProviderOrder,
  type ProviderOrder,
} from "./mercadopago";
export async function settings(db: DB, lock = false): Promise<Settings> {
  await db.query(
    "INSERT INTO vv_site.settings(id,value) VALUES(true,$1) ON CONFLICT DO NOTHING",
    [JSON.stringify(defaults)],
  );
  const { rows } = await db.query(
    `SELECT value FROM vv_site.settings WHERE id=true${lock ? " FOR UPDATE" : ""}`,
  );
  return rows[0].value;
}
export function accessToken(id: string, expires: string | Date) {
  const key = process.env.SITE_LINK_SECRET;
  if (!key || key.length < 32)
    throw new HttpError(503, "Acesso privado ainda não configurado.");
  return createHmac("sha256", key)
    .update(`${id}:${new Date(expires).toISOString()}`)
    .digest("base64url");
}
export async function availability(
  db: DB,
  count: number,
  config: Settings,
  now = new Date(),
) {
  const day = new Date(now.getTime() - 3 * 3600000).toISOString().slice(0, 10);
  const { rows } = await db.query(
    "SELECT d.day::text,COALESCE(c.limit_count,$2::integer) AS capacity,(SELECT count(*)::integer FROM vv_site.videos v JOIN vv_site.orders o ON o.id=v.order_id WHERE o.capacity_day=d.day AND o.capacity_reserved) AS used FROM (SELECT generate_series($1::date,$1::date+30,interval '1 day')::date AS day) d LEFT JOIN vv_site.capacity c ON c.day=d.day ORDER BY d.day",
    [day, config.dailyCapacity],
  );
  const slot = rows.find((r) => Number(r.capacity) - Number(r.used) >= count);
  if (!slot)
    throw new HttpError(
      409,
      "Capacidade esgotada nos próximos 30 dias. Solicite um orçamento pelo WhatsApp.",
    );
  return slot.day as string;
}
export async function notify(
  db: DB,
  orderId: string,
  event: string,
  subject: string,
  message: string,
) {
  await db.query(
    "INSERT INTO vv_site.notifications(id,order_id,event_key,subject,message) VALUES($1,$2,$3,$4,$5) ON CONFLICT(event_key) DO NOTHING",
    [randomUUID(), orderId, event, subject, message],
  );
}
export async function history(
  db: DB,
  orderId: string,
  status: string,
  videoId: string | null = null,
  note = "",
) {
  await db.query(
    "INSERT INTO vv_site.status_history(order_id,video_id,status,note) VALUES($1,$2,$3,$4)",
    [orderId, videoId, status, note],
  );
}
export async function audit(
  db: DB,
  actor: string,
  action: string,
  entity: string,
) {
  await db.query(
    "INSERT INTO vv_site.audit(actor,action,entity_id) VALUES($1,$2,$3)",
    [actor, action, entity],
  );
}
export async function createOrder(db: DB, input: unknown, key: string) {
  if (!/^[a-zA-Z0-9-]{20,100}$/.test(key))
    throw new HttpError(400, "Identificador de pedido inválido.");
  const data = orderSchema.parse(input);
  const config = await settings(db, true); // Serializes capacity reservations and concurrent retries.
  const requestHash = hash(JSON.stringify(data));
  const prior = (
    await db.query("SELECT * FROM vv_site.orders WHERE idempotency_key=$1", [
      key,
    ])
  ).rows[0];
  if (prior) {
    if (prior.request_hash !== requestHash)
      throw new HttpError(
        409,
        "Esse identificador já foi usado para outro pedido.",
      );
    return prior;
  }
  let priced;
  try {
    priced = quote(data.planId, data.extras, config);
  } catch (e) {
    throw new HttpError(400, (e as Error).message);
  }
  const day = await availability(db, data.extras.length, config);
  if (day !== data.expectedDay || priced.totalCents !== data.expectedTotal)
    throw new HttpError(
      409,
      "O valor ou a disponibilidade mudou. Revise o pedido novamente.",
    );
  const customerId = randomUUID(),
    id = randomUUID();
  const expires = new Date(Date.now() + 90 * 86400000).toISOString();
  const token = accessToken(id, expires);
  await db.query(
    "INSERT INTO vv_site.customers(id,name,company,email,whatsapp) VALUES($1,$2,$3,$4,$5)",
    [
      customerId,
      data.customer.name,
      data.customer.company,
      data.customer.email.toLowerCase(),
      data.customer.whatsapp,
    ],
  );
  const order = (
    await db.query(
      "INSERT INTO vv_site.orders(id,customer_id,idempotency_key,request_hash,access_hash,access_expires,plan,total_cents,capacity_day,expires_at,quote,attribution,terms_version) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,now()+interval '1 day',$10,$11,$12) RETURNING *",
      [
        id,
        customerId,
        key,
        requestHash,
        hash(token),
        expires,
        data.planId,
        priced.totalCents,
        day,
        JSON.stringify(priced),
        JSON.stringify(campaign(data.attribution)),
        data.termsVersion,
      ],
    )
  ).rows[0];
  for (const [position, briefing] of data.briefings.entries()) {
    const videoId = randomUUID();
    await db.query(
      "INSERT INTO vv_site.videos(id,order_id,position,extra_mascots) VALUES($1,$2,$3,$4)",
      [videoId, id, position + 1, data.extras[position]],
    );
    await db.query(
      "INSERT INTO vv_site.briefings(video_id,data) VALUES($1,$2)",
      [videoId, JSON.stringify(briefing)],
    );
  }
  await history(db, id, "pending");
  await notify(
    db,
    id,
    `order:${id}`,
    "Seu pedido VerboVídeo foi recebido",
    "Recebemos seu pedido. O pagamento ainda precisa ser confirmado. Nossa equipe entrará em contato pelo WhatsApp.",
  );
  return order;
}
export async function reconcile(db: DB, data: ProviderOrder) {
  const config = await settings(db, true);
  const order = (
    await db.query("SELECT * FROM vv_site.orders WHERE mp_id=$1 FOR UPDATE", [
      data.id,
    ])
  ).rows[0];
  if (!order) throw new HttpError(404, "Pedido não encontrado.");
  verifyProviderOrder(data, order);
  if (
    !data.last_updated_date ||
    Number.isNaN(Date.parse(data.last_updated_date))
  )
    throw new Error("Data do provedor inválida.");
  const previous = (
    await db.query("SELECT * FROM vv_site.payments WHERE order_id=$1", [
      order.id,
    ])
  ).rows[0];
  if (
    previous &&
    new Date(previous.provider_updated_at) >= new Date(data.last_updated_date)
  )
    return;
  const status = paymentStatus(data);
  // Never reopen a settled payment from an older or inconsistent pending observation.
  if (
    previous &&
    [
      "approved_payment",
      "refunded",
      "partially_refunded",
      "charged_back",
    ].includes(previous.status) &&
    ["pending", "rejected", "canceled"].includes(status)
  )
    throw new Error("Transição de pagamento inconsistente.");
  await db.query(
    "INSERT INTO vv_site.payments(order_id,provider_id,status,paid_cents,provider_updated_at) VALUES($1,$2,$3,$4,$5) ON CONFLICT(order_id) DO UPDATE SET status=EXCLUDED.status,paid_cents=EXCLUDED.paid_cents,provider_updated_at=EXCLUDED.provider_updated_at,updated_at=now()",
    [
      order.id,
      data.id,
      status,
      decimalCents(data.total_paid_amount || "0"),
      data.last_updated_date,
    ],
  );
  await db.query(
    "INSERT INTO vv_site.payment_history(order_id,event_key,status,provider_updated_at) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING",
    [
      order.id,
      `${data.id}:${data.last_updated_date}:${status}`,
      status,
      data.last_updated_date,
    ],
  );
  if (status !== order.payment_status) {
    await db.query(
      "UPDATE vv_site.orders SET payment_status=$2,updated_at=now() WHERE id=$1",
      [order.id, status],
    );
    if (["canceled", "rejected", "refunded"].includes(status))
      await db.query(
        "UPDATE vv_site.orders SET capacity_reserved=false WHERE id=$1",
        [order.id],
      );
    if (status === "approved_payment") {
      if (!order.capacity_reserved) {
        const day = await availability(db, order.quote.quantity, config);
        await db.query(
          "UPDATE vv_site.orders SET capacity_day=$2,capacity_reserved=true WHERE id=$1",
          [order.id, day],
        );
      }
      await notify(
        db,
        order.id,
        `paid:${order.id}`,
        "Pagamento confirmado — VerboVídeo",
        "Pagamento confirmado. O prazo da primeira entrega depende do recebimento dos materiais e das aprovações necessárias. Acompanhe sua produção na área privada.",
      );
    }
    await history(db, order.id, status);
  }
}
export async function orderDetails(db: DB, id: string) {
  const order = (
    await db.query(
      "SELECT o.id,o.number,o.plan,o.total_cents,o.payment_status,o.capacity_day::text,o.quote,o.created_at,c.name,c.company,c.email,c.whatsapp FROM vv_site.orders o JOIN vv_site.customers c ON c.id=o.customer_id WHERE o.id=$1",
      [id],
    )
  ).rows[0];
  if (!order) throw new HttpError(404, "Pedido não encontrado.");
  const videos = (
    await db.query(
      "SELECT v.*,b.data AS briefing FROM vv_site.videos v JOIN vv_site.briefings b ON b.video_id=v.id WHERE v.order_id=$1 ORDER BY position",
      [id],
    )
  ).rows;
  const materials = (
    await db.query(
      "SELECT m.id,m.video_id,m.name,m.mime,m.bytes,m.kind,m.created_at FROM vv_site.materials m JOIN vv_site.videos v ON v.id=m.video_id WHERE v.order_id=$1 ORDER BY m.created_at",
      [id],
    )
  ).rows;
  const versions = (
    await db.query(
      "SELECT r.* FROM vv_site.versions r JOIN vv_site.videos v ON v.id=r.video_id WHERE v.order_id=$1 ORDER BY r.version",
      [id],
    )
  ).rows;
  const approvals = (
    await db.query(
      "SELECT a.* FROM vv_site.approvals a JOIN vv_site.videos v ON v.id=a.video_id WHERE v.order_id=$1",
      [id],
    )
  ).rows;
  const adjustments = (
    await db.query(
      "SELECT a.* FROM vv_site.adjustments a JOIN vv_site.videos v ON v.id=a.video_id WHERE v.order_id=$1 ORDER BY created_at",
      [id],
    )
  ).rows;
  const updates = (
    await db.query(
      "SELECT status,video_id,note,created_at FROM vv_site.status_history WHERE order_id=$1 ORDER BY created_at",
      [id],
    )
  ).rows;
  return {
    ...order,
    videos,
    materials,
    versions,
    approvals,
    adjustments,
    updates,
  };
}
export function privateLink(order: { id: string; access_expires: string }) {
  return `${origin()}/pedido/${order.id}#acesso=${accessToken(order.id, order.access_expires)}`;
}
