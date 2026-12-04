"use client";
import { useEffect, useState, use } from "react";
import { money, statusLabels, ADJUSTMENT_TERMS } from "@/lib/commerce/catalog";
import { api, sendFile } from "../../commerce-client";
import s from "../../commerce.module.css";
type Video = {
  id: string;
  position: number;
  status: string;
  adjustments_used: number;
  current_version: string | null;
  due_at: string | null;
  briefing: Record<string, string>;
};
type Detail = {
  id: string;
  number: string;
  name: string;
  total_cents: number;
  payment_status: string;
  capacity_day: string;
  videos: Video[];
  materials: {
    id: string;
    video_id: string;
    name: string;
    kind: string;
    mime: string;
  }[];
  versions: {
    id: string;
    material_id: string;
    video_id: string;
    version: number;
  }[];
  updates: { status: string; created_at: string; note: string }[];
  adjustments: {
    id: string;
    video_id: string;
    description: string;
    decision: string;
  }[];
};
export default function OrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [order, setOrder] = useState<Detail | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [players, setPlayers] = useState<Record<string, string>>({}),
    [changes, setChanges] = useState<Record<string, string>>({}),
    [scope, setScope] = useState<Record<string, boolean>>({});
  const load = async () => setOrder(await api(`orders/${id}`));
  useEffect(() => {
    (async () => {
      try {
        const token = new URLSearchParams(location.hash.slice(1)).get("acesso");
        if (token) {
          history.replaceState(null, "", location.pathname);
          await api("access", { id, token });
        }
        await load();
      } catch (e) {
        setError((e as Error).message);
      }
    })();
  }, [id]);
  async function action(fn: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await fn();
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function file(materialId: string, videoId?: string) {
    const r = await api(`files/${materialId}`);
    if (videoId) setPlayers((p) => ({ ...p, [videoId]: r.url }));
    else window.open(r.url, "_blank", "noopener,noreferrer");
  }
  return (
    <main className={s.shell}>
      <header className={s.header}>
        <a className={s.brand} href="/">
          VerboVídeo
        </a>
        <a href="https://wa.me/5583993325369" rel="noreferrer" target="_blank">
          Falar com a equipe
        </a>
      </header>
      <p className={s.eyebrow}>SUA ÁREA PRIVADA</p>
      <h1>{order ? `Pedido #${order.number}` : "Acompanhe sua produção"}</h1>
      {error && (
        <p className={s.error} role="alert">
          {error}
        </p>
      )}
      {!order && !error && <p>Carregando seu pedido…</p>}
      {order && (
        <>
          <section className={s.card}>
            <h2>Olá, {order.name}</h2>
            <p>
              Valor contratado: <strong>{money(order.total_cents)}</strong>
            </p>
            <p>
              Valor pago confirmado:{" "}
              <strong>
                {money(
                  order.payment_status === "approved_payment"
                    ? order.total_cents
                    : 0,
                )}
              </strong>
            </p>
            <p>
              Pagamento:{" "}
              <strong>
                {statusLabels[order.payment_status] || order.payment_status}
              </strong>
            </p>
            <p>
              Disponibilidade reservada:{" "}
              {order.capacity_day.split("-").reverse().join("/")}. O prazo
              começa após pagamento, materiais e aprovações necessárias.
            </p>
            <div className={s.actions}>
              <button
                disabled={busy}
                className={s.secondary}
                onClick={() => action(() => api(`orders/${id}/refresh`, {}))}
              >
                Atualizar pagamento
              </button>
              {order.payment_status === "pending" && (
                <button
                  disabled={busy}
                  onClick={() =>
                    action(async () => {
                      const r = await api(`orders/${id}/pay`, {});
                      location.assign(r.url);
                    })
                  }
                >
                  Continuar pagamento de teste
                </button>
              )}
            </div>
            <p className={s.muted}>
              O retorno do Mercado Pago não confirma o pagamento por si só. Esta
              página exibe o status conferido pelo servidor.
            </p>
          </section>
          {order.videos.map((video) => {
            const version = order.versions.find(
              (v) => v.id === video.current_version,
            );
            return (
              <section key={video.id} className={s.card}>
                <p className={s.eyebrow}>VÍDEO {video.position}</p>
                <h2>
                  {video.status === "awaiting_approval"
                    ? "Seu vídeo está pronto!"
                    : statusLabels[video.status] || video.status}
                </h2>
                <p>Status: {statusLabels[video.status]}</p>
                {video.due_at && (
                  <p>
                    Prazo previsto:{" "}
                    {new Date(video.due_at).toLocaleString("pt-BR")}
                  </p>
                )}
                <p className={s.progress}>
                  Ajustes disponíveis: {5 - video.adjustments_used} de 5.
                </p>
                {version && (
                  <>
                    <button
                      disabled={busy}
                      className={s.secondary}
                      onClick={() =>
                        action(() => file(version.material_id, video.id))
                      }
                    >
                      Assistir à versão {version.version}
                    </button>
                    {players[video.id] && (
                      <video
                        src={players[video.id]}
                        controls
                        playsInline
                        preload="none"
                      />
                    )}
                  </>
                )}
                {video.status === "awaiting_approval" && version && (
                  <>
                    <div className={s.actions}>
                      <button
                        disabled={busy}
                        onClick={() => {
                          if (
                            window.confirm(
                              "Confirma a aprovação desta versão do vídeo?",
                            )
                          )
                            action(() =>
                              api(`orders/${id}/videos/${video.id}`, {
                                action: "approve",
                                versionId: version.id,
                                requestKey: crypto.randomUUID(),
                              }),
                            );
                        }}
                      >
                        Aprovar meu vídeo
                      </button>
                    </div>
                    <details>
                      <summary>Solicitar ajustes</summary>
                      <p>{ADJUSTMENT_TERMS}</p>
                      <label>
                        Descreva o que precisa mudar
                        <textarea
                          minLength={10}
                          maxLength={3000}
                          value={changes[video.id] || ""}
                          onChange={(e) =>
                            setChanges((c) => ({
                              ...c,
                              [video.id]: e.target.value,
                            }))
                          }
                        />
                      </label>
                      <label className={s.check}>
                        <input
                          type="checkbox"
                          checked={scope[video.id] || false}
                          onChange={(e) =>
                            setScope((c) => ({
                              ...c,
                              [video.id]: e.target.checked,
                            }))
                          }
                        />
                        <span>
                          Esta solicitação respeita o roteiro, os personagens e
                          a proposta aprovados.
                        </span>
                      </label>
                      <p>
                        Alterações fora do escopo serão avaliadas pela equipe,
                        sem desconto de ajuste ou cobrança automática.
                      </p>
                      <button
                        disabled={
                          busy || (changes[video.id] || "").trim().length < 10
                        }
                        onClick={() =>
                          action(() =>
                            api(`orders/${id}/videos/${video.id}`, {
                              action: "adjust",
                              versionId: version.id,
                              requestKey: crypto.randomUUID(),
                              description: changes[video.id],
                              inScope: scope[video.id] || false,
                            }),
                          )
                        }
                      >
                        Enviar solicitação
                      </button>
                    </details>
                  </>
                )}
                <details>
                  <summary>Briefing e materiais</summary>
                  {Object.entries(video.briefing)
                    .filter(([, v]) => v)
                    .map(([key, value]) => (
                      <p key={key}>{value}</p>
                    ))}
                  {["briefing_received", "awaiting_concept"].includes(
                    video.status,
                  ) && (
                    <>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const form = new FormData(e.currentTarget);
                          action(() =>
                            api(`orders/${id}/videos/${video.id}/briefing`, {
                              ...video.briefing,
                              notes: form.get("notes"),
                            }),
                          );
                        }}
                      >
                        <label>
                          Complementar informações
                          <textarea
                            name="notes"
                            maxLength={3000}
                            defaultValue={video.briefing.notes}
                          />
                        </label>
                        <button disabled={busy}>Salvar complemento</button>
                      </form>
                      <label>
                        Enviar materiais
                        <input
                          disabled={busy}
                          type="file"
                          accept="image/jpeg,image/png,video/mp4,application/pdf"
                          multiple
                          onChange={(e) => {
                            const selected = Array.from(e.target.files || []);
                            action(async () => {
                              for (const f of selected)
                                await sendFile(f, video.id);
                            });
                          }}
                        />
                      </label>
                      <p>Até 20 MB por arquivo.</p>
                    </>
                  )}
                  <div className={s.files}>
                    {order.materials
                      .filter(
                        (m) =>
                          m.video_id === video.id &&
                          ["material", "mascot", "script"].includes(m.kind),
                      )
                      .map((m) => (
                        <button
                          disabled={busy}
                          className={s.secondary}
                          key={m.id}
                          onClick={() => action(() => file(m.id))}
                        >
                          {m.name}
                        </button>
                      ))}
                  </div>
                </details>
                {video.status === "finalized" &&
                  order.materials
                    .filter(
                      (m) => m.video_id === video.id && m.kind === "final",
                    )
                    .map((m) => (
                      <p key={m.id}>
                        <button
                          disabled={busy}
                          onClick={() => action(() => file(m.id))}
                        >
                          Baixar vídeo final em alta qualidade
                        </button>
                      </p>
                    ))}
                {order.adjustments
                  .filter((a) => a.video_id === video.id)
                  .map((a) => (
                    <p key={a.id}>
                      Solicitação: {a.description} ·{" "}
                      {a.decision === "included"
                        ? "Incluída"
                        : "Em avaliação comercial"}
                    </p>
                  ))}
              </section>
            );
          })}
          <section className={s.card}>
            <h2>Histórico de atualizações</h2>
            {order.updates.map((u, i) => (
              <p key={i}>
                <time>{new Date(u.created_at).toLocaleString("pt-BR")}</time> ·{" "}
                {statusLabels[u.status] || u.status}
                {u.note && ` — ${u.note}`}
              </p>
            ))}
          </section>
        </>
      )}
    </main>
  );
}
