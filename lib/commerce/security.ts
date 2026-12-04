import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import type { DB } from "./db";
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const secret = () => randomBytes(32).toString("base64url");
export function passwordHash(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}
export function passwordMatches(password: string, encoded: string) {
  const [salt, stored] = encoded.split(":");
  if (!salt || !/^[a-f0-9]{128}$/.test(stored ?? "")) return false;
  return timingSafeEqual(
    scryptSync(password, salt, 64),
    Buffer.from(stored, "hex"),
  );
}
export function origin() {
  const url = new URL(process.env.SITE_URL || "http://localhost:3000");
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:")
    throw new HttpError(503, "Endereço seguro do site não configurado.");
  return url.origin;
}
export function sameOrigin(request: Request) {
  if (request.headers.get("origin") !== origin())
    throw new HttpError(403, "Origem não autorizada.");
}
export function cookie(name: string, token: string, seconds: number) {
  return `${name}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${seconds}${origin().startsWith("https:") ? "; Secure" : ""}`;
}
export function readCookie(request: Request, name: string) {
  return (
    request.headers
      .get("cookie")
      ?.split(";")
      .map((x) => x.trim())
      .find((x) => x.startsWith(`${name}=`))
      ?.slice(name.length + 1) || ""
  );
}
export async function admin(db: DB, request: Request, owner = false) {
  const token = readCookie(request, "vv_admin");
  const { rows } = await db.query(
    "SELECT u.id,u.email,u.role FROM vv_site.sessions s JOIN vv_site.admin_users u ON u.id=s.admin_id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.active",
    [hash(token)],
  );
  if (!rows[0]) throw new HttpError(401, "Entre na área administrativa.");
  if (owner && rows[0].role !== "owner")
    throw new HttpError(403, "Acesso exclusivo da proprietária.");
  return rows[0] as { id: string; email: string; role: string };
}
export async function customerOrder(db: DB, request: Request, id: string) {
  if (!/^[a-f0-9-]{36}$/i.test(id))
    throw new HttpError(404, "Pedido não encontrado.");
  const { rows } = await db.query(
    "SELECT * FROM vv_site.orders WHERE id=$1 AND access_hash=$2 AND access_expires>now()",
    [id, hash(readCookie(request, `vv_order_${id}`))],
  );
  if (!rows[0])
    throw new HttpError(404, "Link expirado ou pedido não encontrado.");
  return rows[0];
}
export async function rateLimit(db: DB, key: string, limit = 30) {
  const { rows } = await db.query(
    "INSERT INTO vv_site.rate_limits(key,count,expires_at) VALUES($1,1,now()+interval '10 minutes') ON CONFLICT(key) DO UPDATE SET count=CASE WHEN vv_site.rate_limits.expires_at<now() THEN 1 ELSE vv_site.rate_limits.count+1 END, expires_at=CASE WHEN vv_site.rate_limits.expires_at<now() THEN now()+interval '10 minutes' ELSE vv_site.rate_limits.expires_at END RETURNING count",
    [hash(key)],
  );
  if (rows[0].count > limit)
    throw new HttpError(429, "Muitas tentativas. Aguarde alguns minutos.");
}
export async function jsonBody(request: Request, max = 100000) {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    throw new HttpError(415, "Envie JSON.");
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, "Conteúdo vazio.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      throw new HttpError(413, "Conteúdo muito grande.");
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "JSON inválido.");
  }
}
export function response(
  value: unknown,
  status = 200,
  headers: Record<string, string> = {},
) {
  return Response.json(value, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}
export async function endpoint(fn: () => Promise<Response>) {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof HttpError)
      return response({ error: error.message }, error.status);
    if (error instanceof Error && error.name === "ZodError")
      return response(
        { error: "Confira os campos e o aceite dos termos." },
        400,
      );
    console.error(
      "commerce_request_failed",
      error instanceof Error ? error.name : "UnknownError",
    );
    return response(
      {
        error:
          "Serviço indisponível. Tente novamente ou fale com a equipe pelo WhatsApp.",
      },
      503,
    );
  }
}
