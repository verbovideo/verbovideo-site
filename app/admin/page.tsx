"use client";
import { useEffect, useState } from "react";
import {
  defaults,
  money,
  statusLabels,
  type Settings,
} from "@/lib/commerce/catalog";
import { api, sendFile } from "../commerce-client";
import s from "../commerce.module.css";
type Row = {
  id: string;
  number: string;
  name: string;
  email: string;
  payment_status: string;
  total_cents: number;
  created_at: string;
};
type Detail = Row & {
  company: string;
  whatsapp: string;
  videos: {
    id: string;
    position: number;
    status: string;
    adjustments_used: number;
    briefing: Record<string, string>;
  }[];
  materials: { id: string; name: string; kind: string }[];
  adjustments: { id: string; description: string; decision: string }[];
};
export default function Admin() {
  const [logged, setLogged] = useState(false),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [role, setRole] = useState("");
  const [rows, setRows] = useState<Row[]>([]),
    [metrics, setMetrics] = useState<Record<string, string | number | null>>(
      {},
    ),
    [selected, setSelected] = useState<Detail | null>(null),
    [config, setConfig] = useState<Settings>(defaults),
    [tab, setTab] = useState("orders"),
    [link, setLink] = useState("");
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    from: "",
    to: "",
  });
  async function load() {
    const r = await api(`admin/orders?${new URLSearchParams(filters)}`);
    setRows(r.orders);
    setMetrics(r.indicators);
    setRole(r.role);
    setLogged(true);
  }
  useEffect(() => {
    load().catch(() => {});
  }, []);
  async function action(fn: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function detail(id: string) {
    setSelected(await api(`admin/orders/${id}`));
    setLink("");
  }
  const metricsLabels: Record<string, string> = {
    orders: "Pedidos recebidos",
    paid: "Pagamentos confirmados",
    gross_cents: "Faturamento bruto",
    net_cents: "Valor líquido",
    fee_cents: "Taxas",
    producing: "Em produção",
    awaiting: "Aguardando aprovação",
    changes: "Ajustes solicitados",
    finished: "Finalizados",
  };
  return (
    <main className={s.shell}>
      <header className={s.header}>
        <a className={s.brand} href="/">
          VerboVídeo
        </a>
        {logged && (
          <button
            className={s.secondary}
            onClick={() =>
              action(async () => {
                await api("admin/logout", {});
                setLogged(false);
                setSelected(null);
                setRows([]);
              })
            }
          >
            Sair
          </button>
        )}
      </header>
      <p className={s.eyebrow}>GESTÃO DE PRODUÇÕES</p>
      <h1>Painel VerboVídeo</h1>
      {error && (
        <p role="alert" className={s.error}>
          {error}
        </p>
      )}
      {message && (
        <p role="status" className={s.notice}>
          {message}
        </p>
      )}
      {!logged ? (
        <form
          className={s.card}
          onSubmit={(e) => {
            e.preventDefault();
            action(async () => {
              await api("admin/login", { email, password });
              setPassword("");
              await load();
            });
          }}
        >
          <h2>Acesso administrativo</h2>
          <label>
            E-mail
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Senha
            <input
              type="password"
              required
              minLength={12}
              maxLength={200}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button disabled={busy}>Entrar</button>
        </form>
      ) : (
        <>
          <p className={s.notice}>
            Pagamentos exclusivamente em teste. Valores líquidos e taxas
            aparecem apenas quando disponíveis.
          </p>
          <nav className={s.actions}>
            <button
              className={tab === "orders" ? "" : s.secondary}
              onClick={() => {
                setTab("orders");
                setSelected(null);
              }}
            >
              Pedidos
            </button>
            {role === "owner" && (
              <>
                <button
                  className={tab === "settings" ? "" : s.secondary}
                  onClick={() =>
                    action(async () => {
                      setConfig(await api("admin/settings"));
                      setTab("settings");
                      setSelected(null);
                    })
                  }
                >
                  Configurações comerciais
                </button>
                <button
                  className={s.secondary}
                  onClick={() =>
                    action(async () => {
                      const r = await api("admin/reconcile", {});
                      setMessage(
                        `${r.updated} pagamentos consultados; ${r.failed} falhas.`,
                      );
                      await load();
                    })
                  }
                >
                  Conciliar pagamentos
                </button>
                <button
                  className={s.secondary}
                  onClick={() =>
                    action(async () => {
                      const r = await api("admin/notifications", {});
                      setMessage(`${r.sent} e-mails enviados da fila.`);
                    })
                  }
                >
                  Enviar e-mails pendentes
                </button>
              </>
            )}
          </nav>
          {tab === "orders" && !selected && (
            <>
              <div className={s.metrics}>
                {Object.entries(metricsLabels).map(([key, label]) => (
                  <div className={s.metric} key={key}>
                    <strong>
                      {key.endsWith("cents")
                        ? metrics[key] === null
                          ? "Indisponível"
                          : money(Number(metrics[key] || 0))
                        : metrics[key] || 0}
                    </strong>
                    {label}
                  </div>
                ))}
              </div>
              <form
                className={s.card}
                onSubmit={(e) => {
                  e.preventDefault();
                  action(load);
                }}
              >
                <div className={s.grid}>
                  <label>
                    Cliente ou e-mail
                    <input
                      value={filters.search}
                      onChange={(e) =>
                        setFilters((f) => ({ ...f, search: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Status
                    <select
                      value={filters.status}
                      onChange={(e) =>
                        setFilters((f) => ({ ...f, status: e.target.value }))
                      }
                    >
                      <option value="">Todos</option>
                      {Object.entries(statusLabels).map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    De
                    <input
                      type="date"
                      value={filters.from}
                      onChange={(e) =>
                        setFilters((f) => ({ ...f, from: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Até
                    <input
                      type="date"
                      value={filters.to}
                      onChange={(e) =>
                        setFilters((f) => ({ ...f, to: e.target.value }))
                      }
                    />
                  </label>
                </div>
                <button disabled={busy}>Filtrar</button>
              </form>
              <div className={s.table}>
                <table>
                  <thead>
                    <tr>
                      <th>Pedido</th>
                      <th>Cliente</th>
                      <th>Valor</th>
                      <th>Pagamento</th>
                      <th>Data</th>
                      <th>Abrir</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id}>
                        <td>#{r.number}</td>
                        <td>{r.name}</td>
                        <td>{money(r.total_cents)}</td>
                        <td>{statusLabels[r.payment_status]}</td>
                        <td>
                          {new Date(r.created_at).toLocaleDateString("pt-BR")}
                        </td>
                        <td>
                          <button
                            disabled={busy}
                            onClick={() => action(() => detail(r.id))}
                          >
                            Ver pedido
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!rows.length && <p>Nenhum pedido encontrado.</p>}
                <p className={s.muted}>
                  Até 200 resultados. Use os filtros para localizar pedidos
                  anteriores.
                </p>
              </div>
            </>
          )}
          {selected && (
            <>
              <button className={s.secondary} onClick={() => setSelected(null)}>
                Voltar aos pedidos
              </button>
              <section className={s.card}>
                <h2>
                  Pedido #{selected.number} · {selected.name}
                </h2>
                <p>
                  {selected.company} · {selected.email} · {selected.whatsapp}
                </p>
                <p>
                  {money(selected.total_cents)} ·{" "}
                  {statusLabels[selected.payment_status]}
                </p>
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={`https://wa.me/${selected.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`Olá, ${selected.name}! Vamos conversar sobre o pedido #${selected.number} da VerboVídeo.`)}`}
                >
                  Conversar no WhatsApp
                </a>
                {role === "owner" && (
                  <p>
                    <button
                      disabled={busy}
                      className={s.secondary}
                      onClick={() =>
                        action(async () => {
                          const r = await api("admin/links", {
                            orderId: selected.id,
                          });
                          setLink(r.link);
                        })
                      }
                    >
                      Gerar novo link privado e revogar anterior
                    </button>
                  </p>
                )}
                {link && (
                  <>
                    <label>
                      Link privado
                      <input readOnly value={link} />
                    </label>
                    <a
                      href={`https://wa.me/${selected.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`Acompanhe seu pedido VerboVídeo: ${link}`)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Preparar envio pelo WhatsApp
                    </a>
                  </>
                )}
              </section>
              {selected.videos.map((video) => (
                <section className={s.card} key={video.id}>
                  <h2>
                    Vídeo {video.position} · {statusLabels[video.status]}
                  </h2>
                  <p>Ajustes utilizados: {video.adjustments_used} de 5</p>
                  <details>
                    <summary>Consultar briefing</summary>
                    {Object.entries(video.briefing).map(([key, value]) => (
                      <p key={key}>{value}</p>
                    ))}
                  </details>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const form = new FormData(e.currentTarget);
                      action(async () => {
                        await api(`admin/videos/${video.id}`, {
                          status: form.get("status"),
                          note: form.get("note"),
                        });
                        await detail(selected.id);
                      });
                    }}
                  >
                    <label>
                      Próximo status
                      <select name="status">
                        <option value="awaiting_concept">
                          Aguardando aprovação do roteiro/mascote
                        </option>
                        <option value="in_production">
                          Em produção — materiais e aprovações recebidos
                        </option>
                        <option value="changes_in_progress">
                          Ajustes em andamento
                        </option>
                        <option value="finalized">
                          Liberar versão aprovada para download
                        </option>
                      </select>
                    </label>
                    <label>
                      Registro das aprovações ou atualização
                      <textarea name="note" maxLength={3000} />
                    </label>
                    <button disabled={busy}>Atualizar produção</button>
                  </form>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const form = new FormData(e.currentTarget);
                      const file = form.get("file") as File;
                      action(async () => {
                        await sendFile(
                          file,
                          video.id,
                          true,
                          String(form.get("kind")),
                        );
                        await detail(selected.id);
                      });
                    }}
                  >
                    <label>
                      Tipo de material
                      <select name="kind">
                        <option value="version">
                          Nova versão de vídeo para aprovação
                        </option>
                        <option value="mascot">Mascote</option>
                        <option value="script">Roteiro</option>
                        <option value="material">Material de referência</option>
                      </select>
                    </label>
                    <label>
                      Arquivo privado (até 20 MB)
                      <input
                        name="file"
                        type="file"
                        required
                        accept="image/png,image/jpeg,video/mp4,application/pdf"
                      />
                    </label>
                    <button disabled={busy}>Enviar arquivo</button>
                  </form>
                </section>
              ))}
              <section className={s.card}>
                <h2>Materiais do pedido</h2>
                <div className={s.files}>
                  {selected.materials.map((m) => (
                    <button
                      className={s.secondary}
                      key={m.id}
                      disabled={busy}
                      onClick={() =>
                        action(async () => {
                          const r = await api(`files/${m.id}?admin=true`);
                          window.open(r.url, "_blank", "noopener,noreferrer");
                        })
                      }
                    >
                      {m.name} · {m.kind}
                    </button>
                  ))}
                </div>
                <h2>Solicitações de ajustes</h2>
                {selected.adjustments.map((a) => (
                  <p key={a.id}>
                    {a.description} ·{" "}
                    {a.decision === "included"
                      ? "Incluída"
                      : "Avaliar orçamento com o cliente"}
                  </p>
                ))}
              </section>
            </>
          )}
          {tab === "settings" && (
            <form
              className={s.card}
              onSubmit={(e) => {
                e.preventDefault();
                action(async () => {
                  await api("admin/settings", config);
                  setMessage("Configurações salvas.");
                });
              }}
            >
              <h2>Campanha e capacidade</h2>
              {(
                [
                  ["holiday", "Identidade natalina"],
                  ["promotion", "Oferta de Natal ativa"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className={s.check}>
                  <input
                    type="checkbox"
                    checked={config[key]}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, [key]: e.target.checked }))
                    }
                  />
                  {label}
                </label>
              ))}
              <div className={s.grid}>
                {(
                  [
                    ["promotionStart", "Início da promoção"],
                    ["promotionEnd", "Fim da promoção"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <input
                      type="datetime-local"
                      required
                      value={new Date(
                        new Date(config[key]).getTime() - 3 * 3600000,
                      )
                        .toISOString()
                        .slice(0, 16)}
                      onChange={(e) => {
                        if (e.target.value)
                          setConfig((c) => ({
                            ...c,
                            [key]: new Date(
                              `${e.target.value}:00-03:00`,
                            ).toISOString(),
                          }));
                      }}
                    />
                  </label>
                ))}
                {(
                  [
                    ["dailyCapacity", "Máximo de vídeos por dia"],
                    [
                      "firstDeliveryHours",
                      "Prazo da primeira entrega 30s (horas)",
                    ],
                    [
                      "plusDeliveryHours",
                      "Prazo da primeira entrega 60s (horas)",
                    ],
                    ["adjustmentHours", "Prazo dos ajustes (horas)"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <input
                      type="number"
                      required
                      min={key === "dailyCapacity" ? 0 : 1}
                      value={config[key]}
                      onChange={(e) =>
                        setConfig((c) => ({
                          ...c,
                          [key]: Number(e.target.value),
                        }))
                      }
                    />
                  </label>
                ))}
              </div>
              <h2>Valores em reais</h2>
              <div className={s.grid}>
                {Object.entries(config.prices).map(([key, value]) => (
                  <label key={key}>
                    {key}
                    <input
                      required
                      type="number"
                      min={1}
                      step="0.01"
                      value={value / 100}
                      onChange={(e) =>
                        setConfig((c) => ({
                          ...c,
                          prices: {
                            ...c.prices,
                            [key]: Math.round(Number(e.target.value) * 100),
                          },
                        }))
                      }
                    />
                  </label>
                ))}
                <label>
                  Mascote adicional
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={config.extraMascotCents / 100}
                    onChange={(e) =>
                      setConfig((c) => ({
                        ...c,
                        extraMascotCents: Math.round(
                          Number(e.target.value) * 100,
                        ),
                      }))
                    }
                  />
                </label>
              </div>
              <p>
                Alterações valem para novas contratações. Pedidos existentes
                mantêm o valor registrado. Reservas já feitas não são removidas
                ao reduzir a capacidade.
              </p>
              <button disabled={busy}>Salvar configurações</button>
            </form>
          )}
        </>
      )}
    </main>
  );
}
