import nodemailer from "nodemailer";
import { database, transaction, type DB } from "./db";
import { history, privateLink, reconcile, settings } from "./service";
import { mpRequest } from "./mercadopago";
export async function expireUnstarted(db: DB) {
  await settings(db, true);
  // A request with an ambiguous provider timeout must retain its slot until reconciled.
  const { rows } = await db.query(
    "UPDATE vv_site.orders SET payment_status='canceled',capacity_reserved=false,updated_at=now() WHERE payment_status='pending' AND expires_at<now() AND mp_id IS NULL AND payment_requested_at IS NULL RETURNING id",
  );
  for (const row of rows)
    await history(
      db,
      row.id,
      "canceled",
      null,
      "Reserva expirada antes de iniciar o pagamento.",
    );
  return rows.length;
}
export async function flushNotifications(limit = 10) {
  if (!process.env.SITE_SMTP_HOST || !process.env.SITE_SMTP_FROM)
    return { sent: 0, configured: false };
  const smtp = nodemailer.createTransport({
    host: process.env.SITE_SMTP_HOST,
    port: Number(process.env.SITE_SMTP_PORT || 465),
    secure: process.env.SITE_SMTP_PORT !== "587",
    requireTLS: true,
    auth: {
      user: process.env.SITE_SMTP_USER,
      pass: process.env.SITE_SMTP_PASSWORD,
    },
    connectionTimeout: 10000,
  });
  let sent = 0;
  for (let i = 0; i < limit; i++) {
    const found = await transaction(async (db) => {
      const n = (
        await db.query(
          "SELECT n.*,c.email,o.access_expires FROM vv_site.notifications n JOIN vv_site.orders o ON o.id=n.order_id JOIN vv_site.customers c ON c.id=o.customer_id WHERE n.state='pending' AND n.attempts<5 ORDER BY n.attempts,n.created_at FOR UPDATE OF n SKIP LOCKED LIMIT 1",
        )
      ).rows[0];
      if (!n) return false;
      try {
        await smtp.sendMail({
          from: process.env.SITE_SMTP_FROM,
          to: n.email,
          subject: n.subject,
          text: `${n.message}\n\nAcompanhe: ${privateLink({ id: n.order_id, access_expires: n.access_expires })}`,
          messageId: `<${n.id}@verbovideo.com.br>`,
        });
        await db.query(
          "UPDATE vv_site.notifications SET state='sent',sent_at=now(),attempts=attempts+1 WHERE id=$1",
          [n.id],
        );
        sent++;
      } catch {
        await db.query(
          "UPDATE vv_site.notifications SET attempts=attempts+1 WHERE id=$1",
          [n.id],
        );
      }
      return true;
    });
    if (!found) break;
  }
  return { sent, configured: true };
}
export async function runMaintenance() {
  if (!process.env.SITE_DATABASE_URL) return;
  const expired = await transaction(expireUnstarted);
  const orders = (
    await database().query(
      "SELECT mp_id FROM vv_site.orders WHERE mp_id IS NOT NULL AND created_at>now()-interval '180 days' ORDER BY updated_at LIMIT 50",
    )
  ).rows;
  let reconciled = 0,
    failed = 0;
  for (const order of orders) {
    try {
      const data = await mpRequest(`/${order.mp_id}`);
      await transaction((db) => reconcile(db, data));
      await database().query(
        "UPDATE vv_site.orders SET updated_at=now() WHERE mp_id=$1",
        [order.mp_id],
      );
      reconciled++;
    } catch {
      failed++;
    }
  }
  const mail = await flushNotifications();
  await database().query(
    "DELETE FROM vv_site.rate_limits WHERE expires_at<now()-interval '1 day'",
  );
  await database().query("DELETE FROM vv_site.sessions WHERE expires_at<now()");
  return { expired, reconciled, failed, mail };
}
