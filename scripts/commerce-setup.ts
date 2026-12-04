import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { database, transaction } from "../lib/commerce/db";
import { passwordHash } from "../lib/commerce/security";
import { defaults } from "../lib/commerce/catalog";
const mode = process.argv[2];
if (mode === "migrate") {
  const sql = await readFile(
    new URL("../db/migrations/001_commerce.sql", import.meta.url),
    "utf8",
  );
  await transaction(async (db) => {
    await db.query(sql);
    await db.query(
      "INSERT INTO vv_site.settings(id,value) VALUES(true,$1) ON CONFLICT DO NOTHING",
      [JSON.stringify(defaults)],
    );
  });
  console.log("Schema vv_site instalado. Nenhum outro schema foi alterado.");
} else if (mode === "admin") {
  const email = process.env.SITE_ADMIN_EMAIL,
    password = process.env.SITE_ADMIN_PASSWORD;
  if (!email || !password || password.length < 14)
    throw new Error(
      "Defina SITE_ADMIN_EMAIL e SITE_ADMIN_PASSWORD com pelo menos 14 caracteres.",
    );
  await database().query(
    "INSERT INTO vv_site.admin_users(id,email,password_hash,role) VALUES($1,$2,$3,'owner') ON CONFLICT(email) DO UPDATE SET password_hash=EXCLUDED.password_hash,active=true",
    [randomUUID(), email.toLowerCase(), passwordHash(password)],
  );
  await database().query(
    "DELETE FROM vv_site.sessions WHERE admin_id IN (SELECT id FROM vv_site.admin_users WHERE email=$1)",
    [email.toLowerCase()],
  );
  console.log(
    "Acesso administrativo configurado. Sessões anteriores revogadas.",
  );
} else throw new Error("Use migrate ou admin.");
await database().end();
