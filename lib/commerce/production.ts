import { randomUUID } from "node:crypto";
import type { DB } from "./db";
import { HttpError } from "./security";
import { availability, history, notify, settings } from "./service";
export async function reviewVideo(
  db: DB,
  orderId: string,
  videoId: string,
  input: {
    action: string;
    versionId: string;
    requestKey: string;
    description?: string;
    inScope?: boolean;
  },
) {
  const video = (
    await db.query(
      "SELECT v.*,o.payment_status FROM vv_site.videos v JOIN vv_site.orders o ON o.id=v.order_id WHERE v.id=$1 AND v.order_id=$2 FOR UPDATE OF v",
      [videoId, orderId],
    )
  ).rows[0];
  if (!video) throw new HttpError(404, "Produção não encontrada.");
  if (video.payment_status !== "approved_payment")
    throw new HttpError(
      409,
      "Pagamento precisa estar confirmado para aprovar a produção.",
    );
  if (
    input.action === "approve" &&
    (
      await db.query(
        "SELECT id FROM vv_site.approvals WHERE version_id=$1 AND video_id=$2",
        [input.versionId, videoId],
      )
    ).rowCount
  )
    return;
  if (
    input.action === "adjust" &&
    (
      await db.query(
        "SELECT id FROM vv_site.adjustments WHERE request_key=$1 AND video_id=$2",
        [input.requestKey, videoId],
      )
    ).rowCount
  )
    return;
  if (
    video.status !== "awaiting_approval" ||
    video.current_version !== input.versionId
  )
    throw new HttpError(
      409,
      "A versão mudou ou não está aguardando aprovação. Atualize a página.",
    );
  if (input.action === "approve") {
    await db.query(
      "INSERT INTO vv_site.approvals(id,video_id,version_id,kind,channel) VALUES($1,$2,$3,'video','portal')",
      [randomUUID(), videoId, input.versionId],
    );
    await db.query("UPDATE vv_site.videos SET status='approved' WHERE id=$1", [
      videoId,
    ]);
    await history(db, orderId, "approved", videoId);
  } else {
    const inScope = input.inScope === true;
    if (inScope && video.adjustments_used >= 5)
      throw new HttpError(
        409,
        "Os cinco ajustes incluídos já foram utilizados. Solicite avaliação de orçamento.",
      );
    await db.query(
      "INSERT INTO vv_site.adjustments(id,video_id,version_id,request_key,description,in_scope,decision) VALUES($1,$2,$3,$4,$5,$6,$7)",
      [
        randomUUID(),
        videoId,
        input.versionId,
        input.requestKey,
        input.description,
        inScope,
        inScope ? "included" : "needs_quote",
      ],
    );
    await db.query(
      "UPDATE vv_site.videos SET status='changes_requested',adjustments_used=adjustments_used+$2 WHERE id=$1",
      [videoId, inScope ? 1 : 0],
    );
    await history(
      db,
      orderId,
      "changes_requested",
      videoId,
      inScope
        ? "Solicitação incluída no limite de cinco ajustes."
        : "Avaliação de orçamento; nenhuma cobrança gerada.",
    );
  }
}
export async function transition(
  db: DB,
  videoId: string,
  next: string,
  note: string,
) {
  const config = await settings(db, true);
  const video = (
    await db.query(
      "SELECT v.*,o.payment_status,o.capacity_day::text FROM vv_site.videos v JOIN vv_site.orders o ON o.id=v.order_id WHERE v.id=$1 FOR UPDATE OF v",
      [videoId],
    )
  ).rows[0];
  if (!video) throw new HttpError(404, "Vídeo não encontrado.");
  if (video.status === next) return;
  const allowed: Record<string, string[]> = {
    briefing_received: ["awaiting_concept", "in_production"],
    awaiting_concept: ["in_production"],
    changes_requested: ["changes_in_progress"],
    approved: ["finalized"],
  };
  if (!allowed[video.status]?.includes(next))
    throw new HttpError(
      409,
      "Transição inválida. Envie uma versão para solicitar aprovação.",
    );
  if (video.payment_status !== "approved_payment")
    throw new HttpError(409, "Pagamento não confirmado.");
  if (next === "in_production") {
    if (note.trim().length < 10)
      throw new HttpError(
        400,
        "Registre o recebimento dos materiais e as aprovações do roteiro e mascote.",
      );
    const order = (
      await db.query("SELECT quote FROM vv_site.orders WHERE id=$1", [
        video.order_id,
      ])
    ).rows[0];
    const today = new Date(Date.now() - 3 * 3600000).toISOString().slice(0,10);
    if(video.capacity_day < today) {
      const day = await availability(db,order.quote.quantity,config);
      await db.query("UPDATE vv_site.orders SET capacity_day=$2 WHERE id=$1",[video.order_id,day]);
      video.capacity_day=day;
      await history(db,video.order_id,"rescheduled",null,"Disponibilidade atualizada após recebimento dos materiais e aprovações.");
    }
    const start = Math.max(
      Date.now(),
      new Date(`${video.capacity_day}T09:00:00-03:00`).getTime(),
    );
    const hours =
      order.quote.lines[0].seconds === 30
        ? config.firstDeliveryHours
        : config.plusDeliveryHours;
    await db.query("UPDATE vv_site.videos SET due_at=$2 WHERE id=$1", [
      videoId,
      new Date(start + hours * 3600000),
    ]);
    await db.query(
      "INSERT INTO vv_site.approvals(id,video_id,kind,channel,note) VALUES($1,$2,'script_and_mascot','whatsapp',$3)",
      [randomUUID(), videoId, note],
    );
  }
  if (next === "changes_in_progress") {
    await db.query("UPDATE vv_site.videos SET due_at=$2 WHERE id=$1", [
      videoId,
      new Date(Date.now() + config.adjustmentHours * 3600000),
    ]);
  }
  if (next === "finalized") {
    const version = (
      await db.query(
        "SELECT r.material_id FROM vv_site.versions r JOIN vv_site.approvals a ON a.version_id=r.id WHERE r.id=$1 AND r.video_id=$2",
        [video.current_version, videoId],
      )
    ).rows[0];
    if (!version)
      throw new HttpError(409, "A versão atual ainda não foi aprovada.");
    await db.query("UPDATE vv_site.materials SET kind='final' WHERE id=$1", [
      version.material_id,
    ]);
    await notify(
      db,
      video.order_id,
      `final:${videoId}`,
      "Seu vídeo está disponível para download",
      "Sua produção foi aprovada e liberada em alta qualidade. Acesse a área privada para baixar o arquivo.",
    );
  }
  await db.query("UPDATE vv_site.videos SET status=$2 WHERE id=$1", [
    videoId,
    next,
  ]);
  await history(db, video.order_id, next, videoId, note);
}
