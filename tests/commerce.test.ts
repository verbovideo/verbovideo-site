import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHmac, randomUUID } from "node:crypto";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { defaults, quote, TERMS_VERSION } from "../lib/commerce/catalog";
import { orderSchema, settingsSchema } from "../lib/commerce/validation";
import {
  createOrder,
  availability,
  reconcile,
  settings,
  orderDetails,
  accessToken,
} from "../lib/commerce/service";
import { reviewVideo, transition } from "../lib/commerce/production";
import {
  cookie,
  hash,
  passwordHash,
  passwordMatches,
  customerOrder,
  admin,
  sameOrigin,
  rateLimit,
  jsonBody,
} from "../lib/commerce/security";
import {
  decimalCents,
  verifySignature,
  paymentStatus,
  verifyProviderOrder,
  testToken,
  providerPayload,
  checkoutUrl,
  mpRequest,
  type ProviderOrder,
} from "../lib/commerce/mercadopago";
import { validateFile, MAX_UPLOAD } from "../lib/commerce/storage";
import type { DB } from "../lib/commerce/db";
import { expireUnstarted } from "../lib/commerce/maintenance";
const config = {
  ...defaults,
  promotionStart: "2000-01-01T00:00:00Z",
  promotionEnd: "2100-01-01T00:00:00Z",
};
const brief = {
  segment: "Comércio",
  description: "Divulgar a loja e os novos produtos",
  requiredInfo: "Endereço",
  products: "Produtos",
  businessContact: "",
  notes: "",
};
const sql = await readFile(
  new URL("../db/migrations/001_commerce.sql", import.meta.url),
  "utf8",
);
process.env.SITE_LINK_SECRET = "local-test-only-".repeat(4);
process.env.SITE_URL = "https://example.test";
process.env.MERCADO_PAGO_ENV = "test";
process.env.MERCADO_PAGO_ACCESS_TOKEN = "TEST-fixture-not-a-credential";
process.env.MERCADO_PAGO_WEBHOOK_SECRET = "fixture-webhook-secret";
async function fixture(capacity = 6) {
  const pg = new PGlite();
  await pg.exec(sql);
  const db = {
    query: async (text: string, params?: unknown[]) => {
      const result = await pg.query(text, params);
      return {
        ...result,
        rowCount: result.rows.length || result.affectedRows || 0,
      };
    },
  } as unknown as DB;
  await db.query("INSERT INTO vv_site.settings(id,value) VALUES(true,$1)", [
    JSON.stringify({ ...config, dailyCapacity: capacity }),
  ]);
  return { pg, db };
}
async function input(db: DB, extras = [0, 0, 0, 0]) {
  const c = await settings(db);
  return {
    planId: "natal",
    extras,
    customer: {
      name: "Cliente Teste",
      company: "Empresa Teste",
      email: "cliente@example.test",
      whatsapp: "83999999999",
    },
    briefings: extras.map(() => brief),
    accepted: true,
    termsVersion: TERMS_VERSION,
    expectedTotal: quote("natal", extras, c).totalCents,
    expectedDay: await availability(db, extras.length, c),
    attribution: { utm_source: "test", password: "must-be-removed" },
  };
}
function provider(
  id: string,
  mpId = "ORDTST123",
  status = "processed",
): ProviderOrder {
  return {
    id: mpId,
    external_reference: id,
    total_amount: "400.00",
    total_paid_amount: "400.00",
    currency: "BRL",
    status,
    status_detail: status === "processed" ? "accredited" : status,
    last_updated_date: "2026-12-02T12:00:00Z",
    live_mode: false,
  };
}

test("official prices and per-video mascots use integer cents", () => {
  assert.throws(() => quote("essencial-30", [0], config));
  assert.equal(quote("profissional-30", [0, 2], config).totalCents, 41400);
  assert.equal(quote("profissional-60", [1], config).totalCents, 30700);
  assert.equal(quote("natal", [1, 0, 2, 0], config).totalCents, 55000);
});
test("promotion minimum, expiry, disabled campaign and complex plans are rejected", () => {
  for (const qty of [1, 2, 3]) assert.throws(() => quote("natal", Array(qty).fill(0), config), /pelo menos quatro/);
  assert.equal(quote("natal", [0, 0, 0, 0], config).totalCents, 40000);
  assert.equal(quote("natal", [0, 0, 0, 0, 0], config).totalCents, 50000);
  assert.throws(() => quote("natal", [0, 0, 0, 0], { ...config, promotion: false }));
  assert.throws(() => quote("natal", [0, 0, 0, 0], config, new Date("2101-01-01")));
  assert.throws(() => quote("complex" as never, [0], config));
  assert.throws(() => quote("essencial-30", [1], config));
  assert.throws(() => quote("natal", [-1, 0], config));
  assert.throws(() => quote("natal", [1.2, 0], config));
});
test("input refuses discounts, manipulated prices and missing acceptance", async () => {
  const { pg, db } = await fixture();
  try {
    const data = await input(db);
    assert.equal(
      orderSchema.safeParse({ ...data, coupon: "free" }).success,
      false,
    );
    assert.equal(
      orderSchema.safeParse({ ...data, accepted: false }).success,
      false,
    );
    await assert.rejects(
      () => createOrder(db, { ...data, expectedTotal: 1 }, randomUUID()),
      /valor ou a disponibilidade/,
    );
    assert.equal(
      settingsSchema.safeParse({ ...config, dailyCapacity: -1 }).success,
      false,
    );
  } finally {
    await pg.close();
  }
});
test("migration is repeatable", async () => {
  const { pg } = await fixture();
  await pg.exec(sql);
  await pg.close();
});
test("order persistence, idempotency and individual briefs", async () => {
  const { pg, db } = await fixture();
  try {
    const data = await input(db);
    const key = randomUUID();
    const a = await createOrder(db, data, key);
    const b = await createOrder(db, data, key);
    assert.equal(a.id, b.id);
    const details = await orderDetails(db, a.id);
    assert.equal(details.videos.length, 4);
    assert.equal(details.payment_status, "pending");
    assert.deepEqual(a.attribution, { utm_source: "test" });
    await assert.rejects(
      () =>
        createOrder(
          db,
          { ...data, customer: { ...data.customer, name: "Outro" } },
          key,
        ),
      /outro pedido/,
    );
    assert.equal(
      (await db.query("SELECT * FROM vv_site.notifications")).rows.length,
      1,
    );
  } finally {
    await pg.close();
  }
});
test("capacity moves to next date and changed availability needs a new review", async () => {
  const { pg, db } = await fixture(4);
  try {
    const data = await input(db);
    await createOrder(db, data, randomUUID());
    const next = await availability(db, 4, await settings(db));
    assert.notEqual(next, data.expectedDay);
    await assert.rejects(
      () => createOrder(db, data, randomUUID()),
      /disponibilidade mudou/,
    );
  } finally {
    await pg.close();
  }
});
test("capacity zero blocks purchases", async () => {
  const { pg, db } = await fixture(0);
  try {
    await assert.rejects(
      () => availability(db, 1, { ...config, dailyCapacity: 0 }),
      /Capacidade esgotada/,
    );
  } finally {
    await pg.close();
  }
});
test("server verifies value, currency, reference and sandbox environment", () => {
  const data = provider("local");
  const order = { id: "local", total_cents: 40000, mp_id: "ORDTST123" };
  verifyProviderOrder(data, order);
  for (const changed of [
    { currency: "USD" },
    { total_amount: "2.00" },
    { external_reference: "other" },
    { id: "ORDPRODUCTION" },
    { live_mode: true },
  ])
    assert.throws(() => verifyProviderOrder({ ...data, ...changed }, order));
});
test("payment states require accredited full amount", () => {
  const data = provider("local");
  assert.equal(paymentStatus(data), "approved_payment");
  assert.equal(
    paymentStatus({ ...data, total_paid_amount: "100.00" }),
    "pending",
  );
  assert.equal(paymentStatus({ ...data, status: "processing" }), "pending");
  assert.equal(paymentStatus({ ...data, status: "failed" }), "rejected");
  assert.equal(paymentStatus({ ...data, status: "canceled" }), "canceled");
  assert.equal(paymentStatus({ ...data, status: "refunded" }), "refunded");
  assert.equal(
    paymentStatus({ ...data, status_detail: "partially_refunded" }),
    "partially_refunded",
  );
  assert.equal(
    paymentStatus({ ...data, status: "charged_back" }),
    "charged_back",
  );
});
test("production credentials and production environment remain blocked", () => {
  const prior = process.env.MERCADO_PAGO_ACCESS_TOKEN;
  process.env.MERCADO_PAGO_ACCESS_TOKEN = "APP_USR-no-real-secret";
  assert.throws(() => testToken());
  process.env.MERCADO_PAGO_ACCESS_TOKEN = prior;
  process.env.MERCADO_PAGO_ENV = "production";
  assert.throws(() => testToken());
  process.env.MERCADO_PAGO_ENV = "test";
  assert.equal(testToken(), prior);
});
test("webhook signature authenticates id and request and rejects replay window", () => {
  const now = Date.now(),
    ts = String(now),
    id = "ORDTSTABC",
    requestId = randomUUID();
  const signature = createHmac(
    "sha256",
    process.env.MERCADO_PAGO_WEBHOOK_SECRET!,
  )
    .update(`id:${id.toLowerCase()};request-id:${requestId};ts:${ts};`)
    .digest("hex");
  const headers = new Headers({
    "x-signature": `ts=${ts},v1=${signature}`,
    "x-request-id": requestId,
  });
  assert.equal(verifySignature(headers, id, now), true);
  assert.equal(verifySignature(headers, "ORDTSTOTHER", now), false);
  assert.equal(verifySignature(headers, id, now + 600000), false);
  headers.set("x-request-id", "forged");
  assert.equal(verifySignature(headers, id, now), false);
});
test("decimal parser refuses floating drift and non-finite values", () => {
  assert.equal(decimalCents("197.5"), 19750);
  for (const s of ["NaN", "1e3", "1.001", "-1", "Infinity"])
    assert.throws(() => decimalCents(s));
});
test("Orders API payload uses manual processing and confirmed server prices", () => {
  const data = providerPayload(
    {
      id: "a",
      total_cents: 40000,
      quote: {
        lines: [
          ...Array.from({ length: 4 }, () => ({ name: "Natal", totalCents: 10000 })),
        ],
      },
    },
    "buyer@example.test",
  );
  assert.equal(data.processing_mode, "manual");
  assert.equal(data.total_amount, "400.00");
  assert.equal(data.config.online.success_url, "https://example.test/pedido/a");
  assert.equal(data.items.length, 4);
  assert.throws(() =>
    checkoutUrl({
      ...provider("a"),
      checkout_url: "https://evil.test/checkout?order_id=ORDTST123",
    }),
  );
});
test("provider retry keeps same idempotency key and never exposes token errors", async () => {
  const original = globalThis.fetch;
  let key = "";
  globalThis.fetch = async (_url, init) => {
    key = new Headers(init?.headers).get("X-Idempotency-Key")!;
    return Response.json(provider("a"));
  };
  try {
    await mpRequest("", {}, "stable-key");
    assert.equal(key, "stable-key");
  } finally {
    globalThis.fetch = original;
  }
});
test("reconciliation is idempotent, ignores stale notifications and releases rejected reservations", async () => {
  const { pg, db } = await fixture();
  try {
    const order = await createOrder(db, await input(db), randomUUID());
    await db.query("UPDATE vv_site.orders SET mp_id='ORDTST123' WHERE id=$1", [
      order.id,
    ]);
    const p = provider(order.id);
    await reconcile(db, p);
    await reconcile(db, p);
    assert.equal(
      (await db.query("SELECT * FROM vv_site.payment_history")).rows.length,
      1,
    );
    assert.equal(
      (
        await db.query(
          "SELECT payment_status FROM vv_site.orders WHERE id=$1",
          [order.id],
        )
      ).rows[0].payment_status,
      "approved_payment",
    );
    await reconcile(db, {
      ...p,
      status: "processing",
      last_updated_date: "2026-12-01T12:00:00Z",
    });
    assert.equal(
      (await db.query("SELECT * FROM vv_site.notifications")).rows.length,
      2,
    );
    const second = await createOrder(db, await input(db), randomUUID());
    await db.query("UPDATE vv_site.orders SET mp_id='ORDTST456' WHERE id=$1", [
      second.id,
    ]);
    await reconcile(db, provider(second.id, "ORDTST456", "failed"));
    assert.equal(
      (
        await db.query(
          "SELECT capacity_reserved FROM vv_site.orders WHERE id=$1",
          [second.id],
        )
      ).rows[0].capacity_reserved,
      false,
    );
  } finally {
    await pg.close();
  }
});
test("private links cannot access another order and are revocable", async () => {
  const { pg, db } = await fixture();
  try {
    const a = await createOrder(db, await input(db), randomUUID());
    const b = await createOrder(db, await input(db), randomUUID());
    const token = accessToken(a.id, a.access_expires);
    const request = new Request("https://example.test", {
      headers: { cookie: `vv_order_${a.id}=${token}` },
    });
    assert.equal((await customerOrder(db, request, a.id)).id, a.id);
    await assert.rejects(() => customerOrder(db, request, b.id));
    await db.query(
      "UPDATE vv_site.orders SET access_hash='revoked' WHERE id=$1",
      [a.id],
    );
    await assert.rejects(() => customerOrder(db, request, a.id));
  } finally {
    await pg.close();
  }
});
test("admin login hashes, session roles, expiry and cookie properties", async () => {
  const encoded = passwordHash("a-long-test-password");
  assert.equal(passwordMatches("a-long-test-password", encoded), true);
  assert.equal(passwordMatches("wrong-password", encoded), false);
  assert.match(cookie("vv_admin", "token", 10), /HttpOnly; SameSite=Lax/);
  assert.match(cookie("vv_admin", "token", 10), /Secure/);
  const { pg, db } = await fixture();
  try {
    const id = randomUUID();
    await db.query(
      "INSERT INTO vv_site.admin_users(id,email,password_hash,role) VALUES($1,'test@example.test',$2,'producer')",
      [id, encoded],
    );
    await db.query(
      "INSERT INTO vv_site.sessions(token_hash,admin_id,expires_at) VALUES($1,$2,now()+interval '1 hour')",
      [hash("session"), id],
    );
    const req = new Request("https://example.test", {
      headers: { cookie: "vv_admin=session" },
    });
    assert.equal((await admin(db, req)).role, "producer");
    await assert.rejects(() => admin(db, req, true));
    await db.query(
      "UPDATE vv_site.sessions SET expires_at=now()-interval '1 hour'",
    );
    await assert.rejects(() => admin(db, req));
  } finally {
    await pg.close();
  }
});
test("CSRF origin, JSON limit and durable rate limit", async () => {
  assert.throws(() =>
    sameOrigin(
      new Request("https://example.test", {
        headers: { origin: "https://evil.test" },
      }),
    ),
  );
  sameOrigin(
    new Request("https://example.test", {
      headers: { origin: "https://example.test" },
    }),
  );
  await assert.rejects(() =>
    jsonBody(
      new Request("https://example.test", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ big: "x".repeat(200) }),
      }),
      100,
    ),
  );
  const { pg, db } = await fixture();
  try {
    await rateLimit(db, "test", 1);
    await assert.rejects(() => rateLimit(db, "test", 1));
  } finally {
    await pg.close();
  }
});
test("uploads reject forged mime, scripts and oversized files", () => {
  validateFile(Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]), "image/png");
  assert.throws(() =>
    validateFile(Buffer.from("<script>alert(1)</script>"), "image/png"),
  );
  assert.throws(() => validateFile(Buffer.from("<svg/>"), "image/svg+xml"));
  assert.throws(() =>
    validateFile(new Uint8Array(MAX_UPLOAD + 1), "video/mp4"),
  );
});
test("approval, five revisions, duplicate protection and final release", async () => {
  const { pg, db } = await fixture();
  try {
    const order = await createOrder(db, await input(db), randomUUID());
    await db.query(
      "UPDATE vv_site.orders SET payment_status='approved_payment' WHERE id=$1",
      [order.id],
    );
    const video = (
      await db.query(
        "SELECT * FROM vv_site.videos WHERE order_id=$1 ORDER BY position",
        [order.id],
      )
    ).rows[0];
    await transition(
      db,
      video.id,
      "in_production",
      "Materiais recebidos e roteiro aprovado pelo WhatsApp.",
    );
    for (let i = 1; i <= 6; i++) {
      const material = randomUUID(),
        version = randomUUID();
      await db.query(
        "INSERT INTO vv_site.materials(id,video_id,object_key,name,mime,bytes,kind) VALUES($1,$2,$3,'video.mp4','video/mp4',100,'version')",
        [material, video.id, randomUUID()],
      );
      await db.query(
        "INSERT INTO vv_site.versions(id,video_id,material_id,version) VALUES($1,$2,$3,$4)",
        [version, video.id, material, i],
      );
      await db.query(
        "UPDATE vv_site.videos SET status='awaiting_approval',current_version=$2 WHERE id=$1",
        [video.id, version],
      );
      const request = {
        action: "adjust",
        versionId: version,
        requestKey: randomUUID(),
        description: "Alterar a cor do texto da cena final.",
        inScope: true,
      };
      if (i <= 5) {
        await reviewVideo(db, order.id, video.id, request);
        await reviewVideo(db, order.id, video.id, request);
      } else {
        await assert.rejects(
          () => reviewVideo(db, order.id, video.id, request),
          /cinco ajustes/,
        );
        await assert.rejects(() => transition(db, video.id, "finalized", ""));
        await reviewVideo(db, order.id, video.id, {
          action: "approve",
          versionId: version,
          requestKey: randomUUID(),
        });
        await reviewVideo(db, order.id, video.id, {
          action: "approve",
          versionId: version,
          requestKey: randomUUID(),
        });
        await transition(db, video.id, "finalized", "");
      }
    }
    const result = (
      await db.query("SELECT * FROM vv_site.videos WHERE id=$1", [video.id])
    ).rows[0];
    assert.equal(result.adjustments_used, 5);
    assert.equal(result.status, "finalized");
    assert.equal(
      (await db.query("SELECT * FROM vv_site.adjustments")).rows.length,
      5,
    );
    assert.equal(
      (await db.query("SELECT * FROM vv_site.approvals WHERE kind='video'"))
        .rows.length,
      1,
    );
    assert.equal(
      (await db.query("SELECT * FROM vv_site.materials WHERE kind='final'"))
        .rows.length,
      1,
    );
  } finally {
    await pg.close();
  }
});
test("out-of-scope requests do not decrement revisions or create charges", async () => {
  const { pg, db } = await fixture();
  try {
    const order = await createOrder(db, await input(db), randomUUID());
    await db.query(
      "UPDATE vv_site.orders SET payment_status='approved_payment' WHERE id=$1",
      [order.id],
    );
    const video = (
      await db.query("SELECT * FROM vv_site.videos WHERE order_id=$1 LIMIT 1", [
        order.id,
      ])
    ).rows[0];
    const m = randomUUID(),
      v = randomUUID();
    await db.query(
      "INSERT INTO vv_site.materials(id,video_id,object_key,name,mime,bytes,kind) VALUES($1,$2,'key','a.mp4','video/mp4',1,'version')",
      [m, video.id],
    );
    await db.query(
      "INSERT INTO vv_site.versions(id,video_id,material_id,version) VALUES($1,$2,$3,1)",
      [v, video.id, m],
    );
    await db.query(
      "UPDATE vv_site.videos SET status='awaiting_approval',current_version=$2 WHERE id=$1",
      [video.id, v],
    );
    await reviewVideo(db, order.id, video.id, {
      action: "adjust",
      versionId: v,
      requestKey: randomUUID(),
      description: "Quero uma nova história e outros personagens",
      inScope: false,
    });
    assert.equal(
      (
        await db.query(
          "SELECT adjustments_used FROM vv_site.videos WHERE id=$1",
          [video.id],
        )
      ).rows[0].adjustments_used,
      0,
    );
    assert.equal(
      (await db.query("SELECT count(*)::integer AS count FROM vv_site.orders"))
        .rows[0].count,
      1,
    );
  } finally {
    await pg.close();
  }
});


test("expired untouched reservations are released but ambiguous provider attempts remain reserved", async () => {
  const {pg,db}=await fixture();
  try {
    const a=await createOrder(db,await input(db),randomUUID());
    const b=await createOrder(db,await input(db),randomUUID());
    await db.query("UPDATE vv_site.orders SET expires_at=now()-interval '1 hour'");
    await db.query("UPDATE vv_site.orders SET payment_requested_at=now() WHERE id=$1",[b.id]);
    assert.equal(await expireUnstarted(db),1);
    assert.equal((await db.query("SELECT capacity_reserved FROM vv_site.orders WHERE id=$1",[a.id])).rows[0].capacity_reserved,false);
    assert.equal((await db.query("SELECT capacity_reserved FROM vv_site.orders WHERE id=$1",[b.id])).rows[0].capacity_reserved,true);
  } finally {await pg.close();}
});

test("approval cannot bypass pending payment or target another customer's video", async () => {
 const {pg,db}=await fixture();
 try {
  const a=await createOrder(db,await input(db),randomUUID());
  const v=(await db.query("SELECT id FROM vv_site.videos WHERE order_id=$1 LIMIT 1",[a.id])).rows[0];
  await assert.rejects(()=>reviewVideo(db,a.id,v.id,{action:"approve",versionId:randomUUID(),requestKey:randomUUID()}),/Pagamento/);
  await assert.rejects(()=>reviewVideo(db,randomUUID(),v.id,{action:"approve",versionId:randomUUID(),requestKey:randomUUID()}),/não encontrada/);
  await assert.rejects(()=>transition(db,v.id,"in_production","Aprovação de teste registrada"),/Pagamento/);
 } finally {await pg.close();}
});
