import { Pool, type PoolClient } from "pg";
let pool: Pool | undefined;
export type DB = Pick<PoolClient, "query">;
export function database() {
  if (!process.env.SITE_DATABASE_URL)
    throw new Error("Banco do site não configurado.");
  return (pool ??= new Pool({
    connectionString: process.env.SITE_DATABASE_URL,
    max: 5,
    connectionTimeoutMillis: 5000,
    statement_timeout: 15000,
    ...(process.env.SITE_DATABASE_SSL === "true"
      ? { ssl: { rejectUnauthorized: true } }
      : {}),
  }));
}
export async function transaction<T>(fn: (db: DB) => Promise<T>) {
  const db = await database().connect();
  try {
    await db.query("BEGIN");
    const value = await fn(db);
    await db.query("COMMIT");
    return value;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}
