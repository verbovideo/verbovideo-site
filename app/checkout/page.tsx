"use client";
import { useEffect, useRef, useState } from "react";
import {
  ADJUSTMENT_TERMS,
  COMBO_MIN_VIDEOS,
  defaults,
  money,
  plans,
  promotionActive,
  TERMS_VERSION,
  type PlanId,
  type Settings,
} from "@/lib/commerce/catalog";
import { api, sendFile, track } from "../commerce-client";
import { captureCampaignAttribution } from "../campaign-attribution";
import s from "../commerce.module.css";
type Brief = {
  segment: string;
  description: string;
  requiredInfo: string;
  products: string;
  businessContact: string;
  notes: string;
};
const emptyBrief = (): Brief => ({
  segment: "",
  description: "",
  requiredInfo: "",
  products: "",
  businessContact: "",
  notes: "",
});
const fields: [keyof Brief, string][] = [
  ["segment", "Segmento comercial"],
  ["description", "Descrição do vídeo desejado"],
  ["requiredInfo", "Informações que precisam aparecer"],
  ["products", "Produtos, serviços ou destinos a divulgar"],
  ["businessContact", "Telefone e redes sociais comerciais"],
  ["notes", "Observações adicionais"],
];
export default function Checkout() {
  const [config, setConfig] = useState<Settings>(defaults),
    [available, setAvailable] = useState(false),
    [loaded, setLoaded] = useState(false);
  const [step, setStep] = useState(1),
    [plan, setPlan] = useState<PlanId>("profissional-30"),
    [extras, setExtras] = useState([0]),
    [briefs, setBriefs] = useState<Brief[]>([emptyBrief()]);
  const [customer, setCustomer] = useState({
    name: "",
    company: "",
    whatsapp: "",
    email: "",
  });
  const [files, setFiles] = useState<File[][]>([[]]),
    [accepted, setAccepted] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [priced, setPriced] = useState<{
    totalCents: number;
    day: string;
    hours: number;
    lines: {
      name: string;
      seconds: number;
      mascots: number;
      extra: number;
      unitCents: number;
      totalCents: number;
    }[];
  } | null>(null);
  const [created, setCreated] = useState<{
    id: string;
    number: string;
    link: string;
  } | null>(null);
  const key = useRef("");
  useEffect(() => {
    key.current = crypto.randomUUID();
    const selected = new URLSearchParams(location.search).get("plano");
    if (selected && selected !== "essencial-30" && Object.hasOwn(plans, selected)) {
      setPlan(selected as PlanId);
      if (selected === "natal") {
        setExtras(Array(COMBO_MIN_VIDEOS).fill(0));
        setBriefs(Array.from({ length: COMBO_MIN_VIDEOS }, emptyBrief));
        setFiles(Array.from({ length: COMBO_MIN_VIDEOS }, () => []));
      }
    }
    api("config")
      .then((r) => {
        setConfig(r.settings);
        if (selected === "natal" && !promotionActive(r.settings)) {
          setPlan("profissional-30");
          setExtras([0]);
          setBriefs([emptyBrief()]);
          setFiles([[]]);
        }
        setAvailable(r.available);
        setLoaded(true);
      })
      .catch((e) => {
        setError(e.message);
        setLoaded(true);
      });
    track("begin_checkout");
  }, []);
  function quantity(count: number) {
    if (!Number.isInteger(count) || count < (plan === "natal" ? COMBO_MIN_VIDEOS : 1) || count > 20) return;
    setExtras((p) => Array.from({ length: count }, (_, i) => p[i] || 0));
    setBriefs((p) =>
      Array.from({ length: count }, (_, i) => p[i] || emptyBrief()),
    );
    setFiles((p) => Array.from({ length: count }, (_, i) => p[i] || []));
    setPriced(null);
  }
  async function next() {
    setError("");
    setBusy(true);
    try {
      const result = await api("quote", { planId: plan, extras });
      setPriced(result);
      setStep(2);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function create() {
    setError("");
    setBusy(true);
    try {
      if (!priced) return;
      const order = await api(
        "orders",
        {
          planId: plan,
          extras,
          customer,
          briefings: briefs,
          accepted,
          termsVersion: TERMS_VERSION,
          expectedTotal: priced.totalCents,
          expectedDay: priced.day,
          attribution: captureCampaignAttribution(),
        },
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": key.current,
          },
        },
      );
      setCreated(order);
      setStep(4);
      track("order_created", {
        value: priced.totalCents / 100,
        currency: "BRL",
      });
      const detail = await api(`orders/${order.id}`);
      for (let i = 0; i < files.length; i++)
        for (const file of files[i]) await sendFile(file, detail.videos[i].id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function pay() {
    setBusy(true);
    setError("");
    try {
      const r = await api(`orders/${created!.id}/pay`, {});
      location.assign(r.url);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  const estimated =
    config.prices[plan] * extras.length +
    extras.reduce((a, n) => a + n, 0) * config.extraMascotCents;
  return (
    <main className={s.shell}>
      <header className={s.header}>
        <a className={s.brand} href="/">
          VerboVídeo
        </a>
        <a href="https://wa.me/5583993325369" target="_blank" rel="noreferrer">
          Preciso de ajuda
        </a>
      </header>
      <p className={s.eyebrow}>DA SUA IDEIA À TELA</p>
      <h1>Vamos criar seu vídeo?</h1>
      <p className={s.notice}>
        Ambiente de teste. Nenhuma contratação real está disponível nesta etapa
        de validação.
      </p>
      <ol className={s.steps}>
        {["Escolha do vídeo", "Briefing", "Conferir pedido", "Pagamento"].map((label, i) => (
          <li
            key={label}
            className={step === i + 1 ? s.active : ""}
            aria-current={step === i + 1 ? "step" : undefined}
          >
            {i + 1}. {label}
          </li>
        ))}
      </ol>
      <p className={s.notice}>
        <strong>O pagamento é integral e antecipado.</strong> A produção só começa
        após a confirmação do pagamento e o alinhamento dos materiais. Depois de
        produzido, você recebe o vídeo para avaliar e solicitar os ajustes
        incluídos. A etapa “Conferir pedido” é apenas a conferência dos dados e
        valores antes de pagar.
      </p>
      {error && (
        <p role="alert" className={s.error}>
          {error}
        </p>
      )}
      {loaded && !available && (
        <p className={s.notice}>
          O checkout está em preparação. Para contratar agora, fale com a equipe
          pelo WhatsApp.
        </p>
      )}
      {step === 1 && (
        <section className={s.card}>
          <h2>Escolha seu vídeo</h2>
          <label>
            Plano
            <select
              value={plan}
              onChange={(e) => {
                const p = e.target.value as PlanId;
                setPlan(p);
                setExtras((a) => a.map(() => 0));
                if (p === "natal" && extras.length < COMBO_MIN_VIDEOS) quantity(COMBO_MIN_VIDEOS);
                setPriced(null);
              }}
            >
              {Object.entries(plans)
                .filter(([id]) => id !== "essencial-30" && (id !== "natal" || promotionActive(config)))
                .map(([id, p]) => (
                  <option key={id} value={id}>
                    {p.name} · {p.seconds}s ·{" "}
                    {money(config.prices[id as PlanId])}
                  </option>
                ))}
            </select>
          </label>
          <p>
            {plans[plan].mascots
              ? "1 mascote personalizado incluso por vídeo."
              : "Sem mascotes ou personagens principais."}{" "}
            Roteiro, locução e edição profissional inclusos.
          </p>
          <label>
            Quantidade de vídeos
            <input
              type="number"
              min={plan === "natal" ? COMBO_MIN_VIDEOS : 1}
              max={20}
              value={extras.length}
              onChange={(e) => quantity(Number(e.target.value))}
            />
          </label>
          {plans[plan].mascots > 0 &&
            extras.map((extra, i) => (
              <label key={i}>
                Vídeo {i + 1}: mascotes adicionais (
                {money(config.extraMascotCents)} cada)
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={extra}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (Number.isInteger(n) && n >= 0 && n <= 10)
                      setExtras((a) => a.map((v, j) => (i === j ? n : v)));
                  }}
                />
              </label>
            ))}
          <p>Valor unitário: {money(config.prices[plan])}</p>
          <p className={s.total}>{money(estimated)}</p>
          <p className={s.muted}>
            A disponibilidade e o valor serão confirmados antes do pagamento.
            Projetos complexos precisam de avaliação comercial.
          </p>
          <button disabled={busy || !available} onClick={next}>
            {busy
              ? "Consultando disponibilidade…"
              : "Continuar para o briefing"}
          </button>
        </section>
      )}
      {step === 2 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            track("briefing_submitted");
            setStep(3);
          }}
        >
          <section className={s.card}>
            <h2>Sobre você e sua empresa</h2>
            <div className={s.grid}>
              {(
                [
                  ["name", "Seu nome"],
                  ["company", "Nome da empresa"],
                  ["whatsapp", "WhatsApp"],
                  ["email", "E-mail"],
                ] as const
              ).map(([field, label]) => (
                <label key={field}>
                  {label}
                  <input
                    required
                    type={
                      field === "email"
                        ? "email"
                        : field === "whatsapp"
                          ? "tel"
                          : "text"
                    }
                    maxLength={field === "email" ? 254 : 150}
                    value={customer[field]}
                    onChange={(e) =>
                      setCustomer((c) => ({ ...c, [field]: e.target.value }))
                    }
                  />
                </label>
              ))}
            </div>
            <p>
              Nossa equipe entrará em contato pelo WhatsApp para alinhar os
              materiais e a produção.
            </p>
          </section>
          {briefs.map((brief, i) => (
            <section className={s.card} key={i}>
              <h2>Briefing do vídeo {i + 1}</h2>
              {fields.map(([field, label]) => (
                <label key={field}>
                  {label}
                  <textarea
                    required={field === "description"}
                    minLength={field === "description" ? 10 : undefined}
                    maxLength={
                      field === "segment"
                        ? 200
                        : field === "businessContact"
                          ? 500
                          : 3000
                    }
                    value={brief[field]}
                    onChange={(e) =>
                      setBriefs((b) =>
                        b.map((v, j) =>
                          i === j ? { ...v, [field]: e.target.value } : v,
                        ),
                      )
                    }
                  />
                </label>
              ))}
              <label>
                Fotos, logomarca, vídeos e referências
                <input
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,video/mp4,application/pdf"
                  onChange={(e) =>
                    setFiles((a) =>
                      a.map((v, j) =>
                        j === i ? Array.from(e.target.files || []) : v,
                      ),
                    )
                  }
                />
              </label>
              <p className={s.muted}>
                PNG, JPEG, MP4 ou PDF. Até 20 MB por arquivo. Você também pode
                complementar os materiais na área privada antes da produção.
              </p>
            </section>
          ))}
          <div className={s.actions}>
            <button
              type="button"
              className={s.secondary}
              onClick={() => setStep(1)}
            >
              Voltar
            </button>
            <button type="submit">Conferir pedido</button>
          </div>
        </form>
      )}
      {step === 3 && priced && (
        <section className={s.card}>
          <h2>Confira os dados e o valor do pedido</h2>
          {priced.lines.map((line, i) => (
            <p key={i}>
              <strong>
                Vídeo {i + 1}: {line.name}
              </strong>
              <br />
              {line.seconds} segundos · {line.mascots} mascote incluso ·{" "}
              {line.extra} adicional(is) · {money(line.totalCents)}
            </p>
          ))}
          <p className={s.total}>Total: {money(priced.totalCents)}</p>
          <p>
            Próxima disponibilidade: {priced.day.split("-").reverse().join("/")}
            . Primeira entrega em até {priced.hours} horas após a confirmação do
            pagamento, recebimento dos materiais e aprovação do roteiro e
            mascote, quando aplicável. O prazo dos ajustes é de até{" "}
            {config.adjustmentHours} horas.
          </p>
          <p>{ADJUSTMENT_TERMS}</p>
          <p>
            Pagamento integral antes do início da produção. A avaliação do vídeo
            e os ajustes acontecem depois que ele for produzido. Não há descontos
            cumulativos nem cobranças adicionais automáticas.
          </p>
          <label className={s.check}>
            <input
              type="checkbox"
              checked={accepted}
              onChange={(e) => setAccepted(e.target.checked)}
            />
            <span>
              Li e aceito os{" "}
              <a href="/termos" target="_blank">
                termos de contratação
              </a>{" "}
              e a{" "}
              <a href="/privacidade" target="_blank">
                política de privacidade
              </a>
              .
            </span>
          </label>
          <div className={s.actions}>
            <button
              className={s.secondary}
              disabled={busy}
              onClick={() => setStep(2)}
            >
              Voltar
            </button>
            <button disabled={!accepted || busy} onClick={create}>
              {busy ? "Salvando seu pedido…" : "Confirmar pedido de teste"}
            </button>
          </div>
        </section>
      )}
      {step === 4 && created && (
        <section className={s.card}>
          <h2>Pedido #{created.number} recebido</h2>
          <p>Seus dados foram salvos. O pagamento ainda não foi confirmado.</p>
          <p>
            Você será direcionado ao checkout seguro do Mercado Pago. Os meios
            de pagamento e o parcelamento dependem da disponibilidade da
            aplicação de teste. Não solicitamos nem armazenamos dados de cartão.
          </p>
          <p>
            Guarde seu <a href={created.link}>link privado de acompanhamento</a>
            . Ele permite acessar e complementar os materiais do pedido.
          </p>
          <button disabled={busy} onClick={pay}>
            {busy ? "Preparando pagamento…" : "Ir ao Mercado Pago — teste"}
          </button>
        </section>
      )}
    </main>
  );
}
