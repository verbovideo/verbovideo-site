import { createHmac, timingSafeEqual } from "node:crypto";
import { HttpError, origin } from "./security";
export type ProviderOrder = {
  id: string;
  external_reference: string;
  total_amount: string;
  total_paid_amount?: string;
  currency: string;
  status: string;
  status_detail?: string;
  checkout_url?: string;
  last_updated_date: string;
  live_mode?: boolean;
  user_id?: string;
  transactions?: { payments?: { status?: string; status_detail?: string }[] };
};
export function testToken() {
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN;
  // No production activation switch: a reviewed code change is required.
  if (process.env.MERCADO_PAGO_ENV !== "test" || !token?.startsWith("TEST-"))
    throw new HttpError(
      503,
      "Pagamento de teste ainda não configurado. Nenhuma cobrança foi feita.",
    );
  return token;
}
export function decimalCents(value: string) {
  if (typeof value !== "string" || !/^\d+(\.\d{1,2})?$/.test(value))
    throw new Error("Valor monetário inválido.");
  const [whole, fraction = ""] = value.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents)) throw new Error("Valor inválido.");
  return cents;
}
export function verifyProviderOrder(
  data: ProviderOrder,
  order: { id: string; total_cents: number; mp_id?: string | null },
) {
  if (
    !/^ORDTST[A-Z0-9]+$/i.test(data.id) ||
    data.live_mode === true ||
    data.external_reference !== order.id ||
    data.currency !== "BRL" ||
    decimalCents(data.total_amount) !== order.total_cents ||
    (order.mp_id && order.mp_id !== data.id)
  )
    throw new Error("Conferência do pagamento falhou.");
  if (
    process.env.MERCADO_PAGO_SELLER_ID &&
    String(data.user_id) !== process.env.MERCADO_PAGO_SELLER_ID
  )
    throw new Error("Recebedor divergente.");
}
export function paymentStatus(data: ProviderOrder) {
  if (
    data.status === "charged_back" ||
    data.transactions?.payments?.some(
      (p) => p.status === "charged_back" || p.status_detail === "charged_back",
    )
  )
    return "charged_back";
  if (data.status === "refunded") return "refunded";
  if (data.status_detail === "partially_refunded") return "partially_refunded";
  if (
    data.status === "processed" &&
    data.status_detail === "accredited" &&
    decimalCents(data.total_paid_amount || "0") ===
      decimalCents(data.total_amount)
  )
    return "approved_payment";
  if (data.status === "failed") return "rejected";
  if (data.status === "canceled") return "canceled";
  return "pending";
}
export async function mpRequest(
  path: string,
  body?: unknown,
  key?: string,
): Promise<ProviderOrder> {
  const result = await fetch(`https://api.mercadopago.com/v1/orders${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${testToken()}`,
      "Content-Type": "application/json",
      ...(key ? { "X-Idempotency-Key": key } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(12000),
  });
  if (!result.ok)
    throw new HttpError(
      502,
      "O Mercado Pago não confirmou a operação. Tente novamente com o mesmo pedido.",
    );
  return result.json();
}
export function providerPayload(
  order: {
    id: string;
    total_cents: number;
    quote: { lines: { name: string; totalCents: number }[] };
  },
  email: string,
) {
  const back = `${origin()}/pedido/${order.id}`;
  return {
    type: "online",
    processing_mode: "manual",
    total_amount: (order.total_cents / 100).toFixed(2),
    external_reference: order.id,
    payer: { email },
    items: order.quote.lines.map((line) => ({
      title: line.name,
      quantity: 1,
      unit_price: (line.totalCents / 100).toFixed(2),
    })),
    config: {
      online: {
        success_url: back,
        failure_url: back,
        pending_url: back,
        auto_return: "all",
      },
    },
  };
}
export function checkoutUrl(data: ProviderOrder) {
  const url = new URL(data.checkout_url || "https://invalid.invalid");
  if (
    url.protocol !== "https:" ||
    !["www.mercadopago.com.br", "sandbox.mercadopago.com.br"].includes(
      url.hostname,
    ) ||
    url.searchParams.get("order_id") !== data.id
  )
    throw new Error("URL de checkout inválida.");
  return url.href;
}
export function verifySignature(
  headers: Headers,
  id: string,
  now = Date.now(),
) {
  const secret = process.env.MERCADO_PAGO_WEBHOOK_SECRET;
  const requestId = headers.get("x-request-id");
  const parts = Object.fromEntries(
    (headers.get("x-signature") || "")
      .split(",")
      .map((p) => p.trim().split("=")),
  );
  if (
    !secret ||
    !requestId ||
    !/^\d{10,13}$/.test(parts.ts || "") ||
    !/^[a-f0-9]{64}$/i.test(parts.v1 || "") ||
    !/^ORDTST[A-Z0-9]+$/i.test(id)
  )
    return false;
  const timestamp =
    parts.ts.length === 10 ? Number(parts.ts) * 1000 : Number(parts.ts);
  if (Math.abs(now - timestamp) > 5 * 60 * 1000) return false;
  const expected = createHmac("sha256", secret)
    .update(`id:${id.toLowerCase()};request-id:${requestId};ts:${parts.ts};`)
    .digest();
  return timingSafeEqual(expected, Buffer.from(parts.v1, "hex"));
}
