"use client";

// Página curta para anúncios no Meta: vídeos rodando, preços com checkout
// (o mesmo do site) e formulário que leva ao WhatsApp.

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { buildWhatsAppUrl, captureCampaignAttribution } from "../campaign-attribution";
import { trackGoogleAnalyticsFormLead } from "../google-analytics";
import { trackMetaPixelLead } from "../meta-pixel";
import { trackOpenAiAdsLead } from "../openai-ads";
import { PortfolioMarquee } from "../portfolio-marquee";
import { PARCELAS_MAXIMAS, PARCELAS_SEM_JUROS } from "../../lib/pagamento-catalogo";
import {
  faqs,
  packages,
  portfolio,
  PRAZO_DE_ENTREGA,
  PricingSection,
  AnimadoSection,
  pacotesAnimados,
  segmentosAtendidos,
  VideoModal,
  whatsappNumber,
  type PortfolioItem,
} from "../vitrine";
import styles from "./page.module.css";

const mensagemGeral =
  "Olá, equipe da VerboVídeo! Vi o anúncio e quero um vídeo para minha empresa.";
const mensagemExterior =
  "Hello, VerboVídeo team! / Olá, equipe da VerboVídeo! Estou fora do Brasil e quero um vídeo para minha empresa.";

const perguntas = faqs.filter((faq) =>
  [
    "Qual é o prazo de produção?",
    "Posso escolher vídeo vertical ou horizontal?",
    "Vocês atendem o meu segmento?",
    "Como funciona o pagamento?",
    "O mascote está incluso?",
  ].includes(
    faq.question,
  ),
);

const etapas = [
  {
    titulo: "Escolha e pague pelo site",
    texto: `Pacote e formato (vertical, horizontal ou quadrado). Pix ou cartão em até ${PARCELAS_MAXIMAS}x, com até ${PARCELAS_SEM_JUROS}x sem juros.`,
  },
  {
    titulo: "Envie as informações",
    texto: "Logomarca, imagem do mascote (se tiver), serviços e a ideia do roteiro.",
  },
  {
    titulo: "Aprove roteiro e mascote",
    texto: "Você vê e aprova antes da produção completa.",
  },
  {
    titulo: `Receba em até ${PRAZO_DE_ENTREGA}`,
    texto: "Vídeo pronto, com locução, trilha e edição, com até 5 ajustes.",
  },
];

function Cadeado() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

export default function Oferta() {
  const [attribution, setAttribution] = useState<Record<string, string>>({});
  const [selectedVideo, setSelectedVideo] = useState<PortfolioItem | null>(null);
  const [formato, setFormato] = useState("Vídeo Personalizado — 30 segundos — R$ 157");
  const [enviado, setEnviado] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setAttribution(captureCampaignAttribution()));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const whatsappLink = useMemo(
    () => buildWhatsAppUrl(whatsappNumber, mensagemGeral, attribution),
    [attribution],
  );
  const whatsappExterior = useMemo(
    () => buildWhatsAppUrl(whatsappNumber, mensagemExterior, attribution),
    [attribution],
  );
  const packageWhatsappLinks = useMemo(
    () =>
      Object.fromEntries(
        [...packages, ...pacotesAnimados].map((item) => [item.id, buildWhatsAppUrl(whatsappNumber, item.whatsappMessage, attribution)]),
      ),
    [attribution],
  );
  const closeVideo = useCallback(() => setSelectedVideo(null), []);

  function enviarFormulario(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const dados = new FormData(event.currentTarget);
    const nome = dados.get("nome")?.toString().trim() ?? "";
    const empresa = dados.get("empresa")?.toString().trim() ?? "";
    const whatsapp = dados.get("whatsapp")?.toString().trim() ?? "";
    const escolhido = dados.get("formato")?.toString() ?? "";
    const mensagem = dados.get("mensagem")?.toString().trim() ?? "";
    const texto = [
      "Olá, equipe da VerboVídeo! Vi o anúncio. Meu nome é " + nome + ".",
      empresa ? "Empresa: " + empresa + "." : "",
      whatsapp ? "Meu WhatsApp: " + whatsapp + "." : "",
      "Tenho interesse em: " + escolhido + ".",
      mensagem ? "Quero divulgar: " + mensagem : "",
    ]
      .filter(Boolean)
      .join("\n");

    setEnviado(true);
    trackGoogleAnalyticsFormLead({ formName: "oferta_contact_form", selectedFormat: escolhido });
    trackOpenAiAdsLead();
    trackMetaPixelLead();
    window.open(buildWhatsAppUrl(whatsappNumber, texto, captureCampaignAttribution()), "_blank", "noopener,noreferrer");
  }

  return (
    <>
      <main className={styles.page}>
        <header className={styles.topbar}>
          <a href="/" aria-label="VerboVídeo, site completo">
            <img src="/assets/verbovideo-logo-oficial.png" alt="VerboVídeo" />
          </a>
          <a className={styles.topbarBuy} href="#formatos">
            Comprar <span aria-hidden="true">→</span>
          </a>
        </header>

        <section className={styles.hero} aria-labelledby="oferta-titulo">
          <div className={styles.heroCopy}>
            <p className={styles.kicker}>VÍDEO PUBLICITÁRIO COM MASCOTE PERSONALIZADO</p>
            <h1 id="oferta-titulo">
              Um vídeo profissional para a sua empresa, pronto em até <em>{PRAZO_DE_ENTREGA}</em>.
            </h1>
            <p className={styles.heroText}>
              Roteiro, locução, mascote e edição criados a partir das informações do seu
              negócio. Vídeo de 30 segundos por R$ 157, ou R$ 100 cada no combo de 4 ou mais.
            </p>
            <div className={styles.heroActions}>
              <a className={styles.buy} href="#formatos">
                Ver preços e comprar <span aria-hidden="true">→</span>
              </a>
              <a className={styles.whats} href={whatsappLink} target="_blank" rel="noreferrer">
                Tirar dúvida no WhatsApp
              </a>
            </div>
            <p className={styles.secure}>
              <Cadeado />
              Compra segura pelo Mercado Pago: Pix ou cartão em até {PARCELAS_MAXIMAS}x ({PARCELAS_SEM_JUROS}x sem juros).
            </p>
            <ul className={styles.proof} aria-label="Diferenciais da VerboVídeo">
              <li>
                <strong>Centenas</strong> de projetos entregues
              </li>
              <li>
                <strong>Todos</strong> os segmentos
              </li>
              <li>
                <strong>Brasil</strong> e exterior
              </li>
            </ul>
          </div>
          <div className={styles.heroVideo}>
            <video
              src="/assets/previews/turismo-excursoes-3d.mp4"
              poster="/assets/posters/turismo-excursoes-3d.jpg"
              autoPlay
              muted
              loop
              playsInline
              preload="none"
              aria-label="Exemplo de vídeo produzido pela VerboVídeo"
            />
            <button type="button" onClick={() => setSelectedVideo(portfolio[0])}>
              <span aria-hidden="true">▶</span> Assistir com som
            </button>
          </div>
        </section>

        <section className={"work-section " + styles.videos} id="portfolio" aria-labelledby="oferta-portfolio">
          <div className="work-heading">
            <div>
              <p className="section-kicker light">PORTFÓLIO VERBOVÍDEO</p>
              <h2 id="oferta-portfolio">Veja alguns vídeos que já criamos.</h2>
            </div>
            <p>
              Uma pequena amostra das centenas de projetos entregues para empresas de
              todos os segmentos. Toque em um vídeo para assistir com som.
            </p>
          </div>
          <PortfolioMarquee items={portfolio} paused={selectedVideo !== null} onSelect={setSelectedVideo} />
          <div className="segment-strip">
            <strong>Atendemos todos os segmentos:</strong>
            <ul aria-label="Alguns segmentos atendidos">
              {segmentosAtendidos.map((segmento) => (
                <li key={segmento}>{segmento}</li>
              ))}
              <li>e muito mais</li>
            </ul>
          </div>
        </section>

        <PricingSection packageWhatsappLinks={packageWhatsappLinks} quoteWhatsappLink={whatsappLink} />

        <AnimadoSection packageWhatsappLinks={packageWhatsappLinks} />

        <section className={styles.steps} aria-labelledby="oferta-como">
          <p className={styles.kicker}>COMO FUNCIONA</p>
          <h2 id="oferta-como">Seu vídeo é personalizado, feito com as informações da sua empresa.</h2>
          <ol>
            {etapas.map((etapa, indice) => (
              <li key={etapa.titulo}>
                <span aria-hidden="true">{indice + 1}</span>
                <div>
                  <h3>{etapa.titulo}</h3>
                  <p>{etapa.texto}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className={styles.stepsNote}>
            O prazo começa a contar depois do pagamento confirmado, do envio das informações e da
            aprovação do roteiro. Dúvidas no caminho? A gente responde pelo WhatsApp.
          </p>
        </section>

        <section className={styles.abroad} aria-labelledby="oferta-exterior">
          <div>
            <p className={styles.kicker}>FORA DO BRASIL?</p>
            <h2 id="oferta-exterior">Também atendemos clientes no exterior.</h2>
            <p>
              A produção é 100% online. Fale com a gente pelo WhatsApp para combinar a melhor
              forma de pagamento para o seu país. <span lang="en">We also work with international clients.</span>
            </p>
          </div>
          <a className={styles.whats} href={whatsappExterior} target="_blank" rel="noreferrer">
            Falar no WhatsApp <span aria-hidden="true">→</span>
          </a>
        </section>

        <section className={styles.contact} id="contato" aria-labelledby="oferta-contato">
          <div className={styles.contactCopy}>
            <p className={styles.kicker}>PREFERE CONVERSAR ANTES?</p>
            <h2 id="oferta-contato">Conte o que você quer divulgar.</h2>
            <p>Preencha em 30 segundos e a sua mensagem chega pronta no nosso WhatsApp.</p>
          </div>
          <form className={styles.form} onSubmit={enviarFormulario}>
            <label>
              Seu nome
              <input name="nome" type="text" autoComplete="name" placeholder="Como podemos chamar você?" required />
            </label>
            <div className={styles.formRow}>
              <label>
                Seu WhatsApp
                <input name="whatsapp" type="tel" autoComplete="tel" inputMode="tel" placeholder="(00) 00000-0000" required />
              </label>
              <label>
                Empresa
                <input name="empresa" type="text" autoComplete="organization" placeholder="Nome da empresa" />
              </label>
            </div>
            <label>
              Formato de interesse
              <select name="formato" value={formato} onChange={(event) => setFormato(event.target.value)}>
                <option>Vídeo Personalizado — 30 segundos — R$ 157</option>
                <option>Vídeo Personalizado — 60 segundos — R$ 257</option>
                <option>Combo — 4 ou mais vídeos de 30 segundos — R$ 100 cada</option>
                <option>Projeto acima de 60 segundos</option>
                <option>Ainda não sei qual escolher</option>
              </select>
            </label>
            <label>
              O que você quer divulgar? <small>(opcional)</small>
              <textarea name="mensagem" rows={3} placeholder="Produto, serviço, promoção ou objetivo principal…" />
            </label>
            <button type="submit">
              Enviar e continuar no WhatsApp <span aria-hidden="true">→</span>
            </button>
            {enviado ? (
              <p className={styles.formOk} role="status">
                Abrimos o WhatsApp com a sua mensagem pronta.
              </p>
            ) : null}
            <p className={styles.formPrivacy}>
              Usamos seus dados só para responder ao seu pedido. <a href="/privacidade">Política de privacidade</a>.
            </p>
          </form>
        </section>

        <section className={styles.faq} aria-labelledby="oferta-faq">
          <h2 id="oferta-faq">Perguntas rápidas</h2>
          {perguntas.map((faq) => (
            <details key={faq.question}>
              <summary>
                {faq.question}
                <span aria-hidden="true">+</span>
              </summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </section>

        <footer className={styles.footer}>
          <img src="/assets/verbovideo-logo-oficial.png" alt="VerboVídeo" />
          <p>VerboVídeo • João Pessoa — PB • Atendimento no Brasil e no exterior</p>
          <p>
            <a href="/">Site completo</a> · <a href="/privacidade">Política de privacidade</a>
          </p>
        </footer>

        <div className={styles.sticky}>
          <a className={styles.stickyBuy} href="#formatos">
            Ver preços e comprar
          </a>
          <a className={styles.stickyWhats} href={whatsappLink} target="_blank" rel="noreferrer" aria-label="Falar no WhatsApp">
            WhatsApp
          </a>
        </div>
      </main>

      <VideoModal item={selectedVideo} onClose={closeVideo} />
    </>
  );
}
