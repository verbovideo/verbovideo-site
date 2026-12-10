"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  buildWhatsAppUrl,
  captureCampaignAttribution,
} from "./campaign-attribution";
import { PARCELAS_MAXIMAS, PARCELAS_SEM_JUROS } from "../lib/pagamento-catalogo";
import { BotaoPreferenciasCookies } from "./aviso-cookies";
import { dadosEstruturadosJson } from "./dados-estruturados";
import { trackGoogleAnalyticsFormLead } from "./google-analytics";
import { PortfolioMarquee } from "./portfolio-marquee";
import { trackMetaPixelLead } from "./meta-pixel";
import { trackOpenAiAdsLead } from "./openai-ads";
import {
  filters,
  facebookUrl,
  instagramUrl,
  packages,
  portfolio,
  PRAZO_DE_ENTREGA,
  PricingSection,
  AnimadoSection,
  pacotesAnimados,
  faqs,
  segmentosAtendidos,
  VideoModal,
  whatsappNumber,
  type PortfolioItem,
} from "./vitrine";

const generalWhatsappMessage =
  "Olá, equipe da VerboVídeo! Vim pelo site e gostaria de conversar sobre um vídeo para minha empresa.";

const inclusions = [
  "Qualidade profissional",
  "Roteiro e locução",
  "Opções padrão e personalizadas",
  "Acompanhamento em cada etapa",
];

const services = [
  {
    number: "01",
    title: "Vídeos publicitários em 3D",
    text: "Personagens, cenários e histórias que tornam sua mensagem mais envolvente, memorável e comercial.",
  },
  {
    number: "02",
    title: "Realismo cinematográfico",
    text: "Produções com atmosfera de cinema, direção visual e acabamento pensado para valorizar a sua marca.",
  },
  {
    number: "03",
    title: "Mascotes e avatares",
    text: "Personagens que dão rosto, voz, presença e personalidade à comunicação da sua empresa.",
  },
  {
    number: "04",
    title: "Criativos para anúncios",
    text: "Vídeos planejados para prender atenção nos primeiros segundos e conduzir o público à ação.",
  },
  {
    number: "05",
    title: "Vídeos institucionais",
    text: "Apresentações mais profundas para fortalecer autoridade, história, propósito e diferenciais.",
  },
  {
    number: "06",
    title: "Projetos sob medida",
    text: "Cada roteiro, cenário, personagem e ritmo é criado de acordo com o objetivo do seu negócio.",
  },
];

type Testimonial = {
  quote: string;
  name: string;
  company: string;
  result?: string;
};

// Depoimentos reais, publicados com autorização do cliente.
// Enquanto a lista estiver vazia, o bloco de depoimentos não aparece no site.
const testimonials: Testimonial[] = [];

export default function Home() {
  const [selectedPackage, setSelectedPackage] = useState(
    "Vídeo Personalizado — 30 segundos — R$ 157",
  );
  const [requestSent, setRequestSent] = useState(false);
  const [activeFilter, setActiveFilter] = useState("Todos");
  const [selectedVideo, setSelectedVideo] = useState<PortfolioItem | null>(null);
  const [attribution, setAttribution] = useState<Record<string, string>>({});

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setAttribution(captureCampaignAttribution());
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const whatsappLink = useMemo(
    () => buildWhatsAppUrl(whatsappNumber, generalWhatsappMessage, attribution),
    [attribution],
  );

  const packageWhatsappLinks = useMemo(
    () =>
      Object.fromEntries(
        [...packages, ...pacotesAnimados].map((item) => [
          item.id,
          buildWhatsAppUrl(whatsappNumber, item.whatsappMessage, attribution),
        ]),
      ),
    [attribution],
  );

  const visiblePortfolio = useMemo(() => {
    const matchingPortfolio =
      activeFilter === "Todos"
        ? portfolio
        : portfolio.filter((item) => item.category === activeFilter);

    return [...matchingPortfolio].sort(
      (first, second) =>
        filters.indexOf(first.category) - filters.indexOf(second.category),
    );
  }, [activeFilter]);

  const closeVideo = useCallback(() => setSelectedVideo(null), []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = data.get("name")?.toString() ?? "";
    const company = data.get("company")?.toString() ?? "";
    const clientWhatsapp = data.get("whatsapp")?.toString() ?? "";
    const service = data.get("service")?.toString() ?? "";
    const message = data.get("message")?.toString() ?? "";
    const body = [
      "Olá, equipe da VerboVídeo! Meu nome é " + name + ".",
      company ? "Empresa: " + company + "." : "",
      clientWhatsapp ? "Meu WhatsApp: " + clientWhatsapp + "." : "",
      "Tenho interesse em: " + service + ".",
      message ? "Quero divulgar: " + message : "",
    ]
      .filter(Boolean)
      .join("\n");

    setRequestSent(true);
    trackGoogleAnalyticsFormLead({
      formName: "home_contact_form",
      selectedFormat: service,
    });
    trackOpenAiAdsLead();
    trackMetaPixelLead();
    window.open(
      buildWhatsAppUrl(whatsappNumber, body, captureCampaignAttribution()),
      "_blank",
      "noopener,noreferrer",
    );
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: dadosEstruturadosJson() }}
      />
      <main>
        <header className="site-header">
          <a className="official-brand" href="#inicio" aria-label="VerboVídeo, início">
            <img
              src="/assets/verbovideo-logo-oficial.png"
              alt="VerboVídeo"
            />
          </a>

          <nav className="desktop-nav" aria-label="Navegação principal">
            <a href="#portfolio">Portfólio</a>
            <a href="#formatos">Investimento</a>
            <a href="#servicos">Serviços</a>
            <a href="#resultados">Resultados</a>
            <a href="#sobre">Nossa história</a>
          </nav>

          <div className="header-socials">
            <a className="social-link buy-link" href="#formatos">
              Comprar <span aria-hidden="true">→</span>
            </a>
            <a
              className="social-link instagram-link"
              href={instagramUrl}
              target="_blank"
              rel="noreferrer"
            >
              Instagram <span aria-hidden="true">↗</span>
            </a>
            <a
              className="social-link whatsapp-link"
              href={whatsappLink}
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp <span aria-hidden="true">↗</span>
            </a>
          </div>
        </header>

        <section className="hero" id="inicio">
          <div className="hero-glow hero-glow-one" />
          <div className="hero-glow hero-glow-two" />

          <div className="hero-copy">
            <p className="eyebrow">
              <span /> Estúdio criativo de IA cinematográfica
            </p>
            <h1>
              Sua marca merece ser <em>vista, lembrada</em> e escolhida.
            </h1>
            {/* Só no celular: diz o que é vendido antes do vídeo da primeira tela. */}
            <p className="hero-oferta-curta">
              Vídeo publicitário em 3D com <strong>o mascote da sua empresa</strong>,
              pronto em até {PRAZO_DE_ENTREGA} após o roteiro aprovado.
            </p>
            <p className="hero-description">
              Transformamos ideias em vídeos 3D e realistas cinematográficos
              que conectam, valorizam seu negócio e despertam no cliente a
              vontade de agir.
            </p>
            <p className="hero-price-callout">
              <strong>Combo de 4 ou mais vídeos por R$ 100 cada.</strong>
              <span>Vídeos de 30 segundos, com um mascote incluso em cada.</span>
            </p>

            <div className="hero-actions">
              <a className="button button-buy" href="#formatos">
                Comprar meu vídeo pelo site <span aria-hidden="true">→</span>
              </a>
              <a
                className="button button-primary"
                href={whatsappLink}
                target="_blank"
                rel="noreferrer"
              >
                Falar no WhatsApp <span aria-hidden="true">→</span>
              </a>
            </div>
            <p className="hero-secure">
              <span className="hero-secure-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
                  <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
                </svg>
              </span>
              <span>
                <strong>Compra segura direto pelo site</strong>, com pagamento pelo
                Mercado Pago: Pix ou cartão em até {PARCELAS_MAXIMAS}x ({PARCELAS_SEM_JUROS}x sem juros).
                Você acompanha cada etapa do seu vídeo pelo WhatsApp, do roteiro à entrega.
              </span>
            </p>

            <ul className="inclusion-list" aria-label="Itens inclusos">
              {inclusions.map((item) => (
                <li key={item}>
                  <span aria-hidden="true">✓</span> {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="hero-visual">
            <div className="hero-reel">
              <div className="reel-heading">
                <span className="pulse-dot" />
                TRABALHO REAL • VERBOVÍDEO
              </div>
              <div className="reel-video-shell">
                <video
                  src="/assets/videos/turismo-excursoes-3d.mp4"
                  poster="/assets/posters/turismo-excursoes-3d.jpg"
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="metadata"
                  aria-label="Exemplo de vídeo 3D produzido pela VerboVídeo"
                />
                <button
                  className="reel-open"
                  type="button"
                  onClick={() => setSelectedVideo(portfolio[0])}
                >
                  <span aria-hidden="true">▶</span> Assistir com som
                </button>
              </div>
              <div className="reel-footer">
                <div>
                  <strong>3D + CINEMA</strong>
                  <span>Produção personalizada</span>
                </div>
                <span className="reel-number">CENTENAS DE PROJETOS</span>
              </div>
            </div>
          </div>
        </section>

        <section className="proof-bar" aria-label="Diferenciais da VerboVídeo">
          <div>
            <strong>VÍDEOS DE 30 E 60 SEGUNDOS</strong>
            <span>opções para cada objetivo</span>
          </div>
          <i />
          <div>
            <strong>MASCOTE EM TODOS OS FORMATOS</strong>
            <span>você escolhe o formato</span>
          </div>
          <i />
          <div>
            <strong>DO ROTEIRO À ENTREGA</strong>
            <span>produção completa</span>
          </div>
          <i />
          <div>
            <strong>ENTREGA EM ATÉ {PRAZO_DE_ENTREGA.toUpperCase()}</strong>
            <span>após a aprovação do roteiro</span>
          </div>
        </section>

        <section className="work-section" id="portfolio">
          <div className="work-heading">
            <div>
              <p className="section-kicker light">PORTFÓLIO VERBOVÍDEO</p>
              <h2>Trabalhos reais. Resultados que começam pela imagem.</h2>
            </div>
            <p>
              Uma pequena amostra das centenas de projetos que já entregamos, para
              empresas de todos os segmentos. Passe o mouse para pausar e clique em
              qualquer vídeo para assistir com som.
            </p>
          </div>

          <div className="portfolio-filters" role="group" aria-label="Filtrar portfólio">
            {filters.map((filter) => (
              <button
                type="button"
                key={filter}
                className={activeFilter === filter ? "active" : ""}
                onClick={() => setActiveFilter(filter)}
              >
                {filter}
              </button>
            ))}
          </div>

          <PortfolioMarquee
            items={visiblePortfolio}
            paused={selectedVideo !== null}
            onSelect={setSelectedVideo}
          />

          <div className="segment-strip">
            <strong>Centenas de projetos entregues, para todos os segmentos:</strong>
            <ul aria-label="Alguns segmentos atendidos">
              {segmentosAtendidos.map((segmento) => (
                <li key={segmento}>
                  {segmento === "Turismo" ? (
                    <Link href="/turismo" className="segment-link">
                      Turismo <span aria-hidden="true">→</span>
                    </Link>
                  ) : (
                    segmento
                  )}
                </li>
              ))}
              <li>e muito mais</li>
            </ul>
          </div>

          <div className="portfolio-note">
            <span>Quer acompanhar nossos trabalhos mais recentes?</span>
            <a href={instagramUrl} target="_blank" rel="noreferrer">
              Ver portfólio no Instagram <b aria-hidden="true">→</b>
            </a>
          </div>
        </section>

        <PricingSection packageWhatsappLinks={packageWhatsappLinks} quoteWhatsappLink={whatsappLink} />

        <AnimadoSection packageWhatsappLinks={packageWhatsappLinks} />

        <section className="services-intro" id="servicos">
          <div className="section-heading-row">
            <div>
              <p className="section-kicker">CONTEÚDO QUE GERA MOVIMENTO</p>
              <h2>
                Não fazemos apenas vídeos.
                <br />
                Criamos motivos para o seu cliente escolher você.
              </h2>
            </div>
            <p className="section-side-copy">
              Estratégia, criatividade e tecnologia para transformar a mensagem
              da sua empresa em uma experiência visual.
            </p>
          </div>
          <div className="service-preview-grid">
            {services.map((service) => (
              <article key={service.number}>
                <span>{service.number}</span>
                <h3>{service.title}</h3>
                <p>{service.text}</p>
                <i aria-hidden="true">↗</i>
              </article>
            ))}
          </div>
        </section>

        <section className="results-section" id="resultados">
          <div className="results-heading">
            <p className="section-kicker">RESULTADOS</p>
            <h2>Marcas de todos os segmentos já confiam na VerboVídeo.</h2>
            <p>
              Os vídeos do site são só uma amostra. São centenas de projetos
              reais, feitos para empresas reais, com roteiro, locução e
              acabamento pensados para gerar resultado.
            </p>
          </div>
          <div className="results-stats">
            <div>
              <strong>Centenas</strong>
              <span>de projetos entregues</span>
            </div>
            <div>
              <strong>Todos</strong>
              <span>os segmentos: educação, gastronomia, construção civil e muito mais</span>
            </div>
            <div>
              <strong>{PRAZO_DE_ENTREGA}</strong>
              <span>para a entrega, após a aprovação do roteiro</span>
            </div>
            <div>
              <strong>100% online</strong>
              <span>clientes no Brasil e no exterior</span>
            </div>
          </div>
          {testimonials.length > 0 ? (
            <div className="testimonial-grid">
              {testimonials.map((item) => (
                <figure className="testimonial-card" key={item.name + item.company}>
                  {item.result ? (
                    <p className="testimonial-result">{item.result}</p>
                  ) : null}
                  <blockquote>“{item.quote}”</blockquote>
                  <figcaption>
                    <strong>{item.name}</strong>
                    <span>{item.company}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          ) : null}
        </section>

        <section className="process-section" id="processo">
          <div className="process-copy">
            <p className="section-kicker light">SIMPLES, SEGURO E TRANSPARENTE</p>
            <h2>Você acompanha e aprova cada etapa.</h2>
            <p>
              Seu projeto avança com alinhamento, direção e cuidado em cada
              detalhe da sua marca.
            </p>
            <a
              className="button button-primary"
              href={whatsappLink}
              target="_blank"
              rel="noreferrer"
            >
              Iniciar meu projeto <span>→</span>
            </a>
          </div>
          <ol className="process-list">
            <li>
              <span>01</span>
              <div>
                <h3>Entendemos seu objetivo</h3>
                <p>Recebemos as informações, materiais e o que o vídeo precisa alcançar.</p>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <h3>Criamos o roteiro</h3>
                <p>A mensagem é organizada com clareza, estratégia e chamada para ação.</p>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <h3>Você aprova o personagem</h3>
                <p>O mascote ou avatar é apresentado antes da produção completa.</p>
              </div>
            </li>
            <li>
              <span>04</span>
              <div>
                <h3>Produzimos e finalizamos</h3>
                <p>O vídeo recebe animação, locução, edição, trilha e acabamento final.</p>
              </div>
            </li>
          </ol>
        </section>

        <section className="story-section" id="sobre">
          <div className="story-mark" aria-hidden="true">
            <img src="/assets/verbovideo-logo-oficial.png" alt="" />
            <span>PUBLICIDADE EM AÇÃO</span>
          </div>
          <div className="story-copy">
            <p className="section-kicker">NOSSA HISTÓRIA</p>
            <h2>Um sonho que nasceu da fé e ganhou movimento.</h2>
            <p className="story-lead">
              A VerboVídeo nasceu da visão de Carla Gonçalves — uma mulher
              determinada e sonhadora, cristã, mãe e empreendedora. Entre
              madrugadas de ideias, conversas com Deus e orações por direção,
              um sonho ganhou forma, propósito e nome.
            </p>
            <p>
              O nome VerboVídeo é inspirado em Cristo, o Verbo da Vida, e traduz
              a essência da marca: dar voz, movimento e significado a mensagens
              que precisam alcançar pessoas.
            </p>
            <p>
              O que começou como uma ideia cresceu passo a passo. Hoje, de João
              Pessoa, na Paraíba, a VerboVídeo conquista a confiança de pequenos,
              médios e grandes empresários, com projetos realizados em todo o
              Brasil e também fora dele.
            </p>
            <div className="founder-signature">
              <strong>Carla Gonçalves</strong>
              <span>Fundadora da VerboVídeo</span>
            </div>
          </div>
        </section>

        <section className="vox-section" aria-labelledby="vox-title">
          <div className="vox-visual">
            <img
              src="/assets/vox.webp"
              alt="Vox, o falcão da VerboVídeo"
              width="1120"
              height="1120"
              loading="lazy"
              decoding="async"
            />
          </div>
          <div className="vox-copy">
            <h2 id="vox-title">VOX — Visão para criar. Precisão para entregar.</h2>
            <p>
              O Vox representa a essência da VerboVídeo: enxergar além, criar
              com propósito e entregar cada projeto com precisão. Inspirado na
              visão, velocidade e força do falcão, ele simboliza a nossa busca
              constante por produções que façam marcas serem vistas, lembradas
              e escolhidas.
            </p>
            <p className="vox-statement">
              Visão estratégica. Execução precisa. Resultado que ganha alcance.
            </p>
          </div>
        </section>

        <section className="faq-section">
          <div className="faq-heading">
            <p className="section-kicker">DÚVIDAS FREQUENTES</p>
            <h2>Tudo o que você precisa saber antes de começar.</h2>
          </div>
          <div className="faq-list">
            {faqs.map((faq, index) => (
              <details key={faq.question} open={index === 0}>
                <summary>
                  {faq.question}
                  <span aria-hidden="true">+</span>
                </summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="contact-section" id="contato">
          <div className="contact-copy">
            <p className="section-kicker light">VAMOS COLOCAR SUA MARCA EM MOVIMENTO?</p>
            <h2>Vamos transformar sua ideia em um vídeo?</h2>
            <p>Fale com a VerboVídeo e conte o que sua marca precisa.</p>
            <div className="contact-points">
              <div>
                <span>✓</span>
                <p>
                  <strong>Orientação personalizada</strong>
                  Indicamos o formato ideal para seu objetivo.
                </p>
              </div>
              <div>
                <span>✓</span>
                <p>
                  <strong>Atendimento nacional e internacional</strong>
                  Produção online de João Pessoa para clientes no Brasil e no exterior.
                </p>
              </div>
              <div>
                <span>✓</span>
                <p>
                  <strong>Contato direto</strong>
                  Sua solicitação chega à nossa equipe pelo WhatsApp.
                </p>
              </div>
            </div>
            <div className="contact-socials">
              <a href={whatsappLink} target="_blank" rel="noreferrer">
                WhatsApp <span>↗</span>
              </a>
              <a href={instagramUrl} target="_blank" rel="noreferrer">
                Instagram <span>↗</span>
              </a>
            </div>
            <a className="contact-email" href="mailto:verbovideo7@gmail.com">
              verbovideo7@gmail.com <span>↗</span>
            </a>
          </div>
          <div className="contact-vibo">
            <img
              src="/assets/vibo-2.webp"
              alt="Vibo 2.0, personagem digital da VerboVídeo"
              width="1120"
              height="1120"
              loading="lazy"
              decoding="async"
            />
          </div>
          <form className="contact-form" onSubmit={handleSubmit}>
            <div className="form-title">
              <span>01</span>
              <div>
                <strong>Conte um pouco sobre o projeto</strong>
                <p>Vamos preparar sua mensagem para o WhatsApp.</p>
              </div>
            </div>
            <div className="form-row">
              <label>
                Seu nome
                <input
                  name="name"
                  type="text"
                  placeholder="Como podemos chamar você?"
                  required
                />
              </label>
              <label>
                Empresa
                <input name="company" type="text" placeholder="Nome da sua empresa" />
              </label>
            </div>
            <div className="form-row">
              <label>
                Seu WhatsApp
                <input
                  name="whatsapp"
                  type="tel"
                  placeholder="(00) 00000-0000"
                  required
                />
              </label>
              <label>
                Formato de interesse
                <select
                  name="service"
                  value={selectedPackage}
                  onChange={(event) => setSelectedPackage(event.target.value)}
                >
                  <option>Vídeo Personalizado — 30 segundos — R$ 157</option>
                  <option>Vídeo Personalizado — 60 segundos — R$ 257</option>
                  <option>Combo — 4 ou mais vídeos de 30 segundos — R$ 100 cada</option>
                  <option>Projeto acima de 60 segundos</option>
                  <option>Ainda não sei qual escolher</option>
                </select>
              </label>
            </div>
            <label>
              O que você deseja divulgar?
              <textarea
                name="message"
                rows={4}
                placeholder="Produto, serviço, promoção ou objetivo principal..."
              />
            </label>
            <button className="form-submit" type="submit">
              Continuar no WhatsApp <span aria-hidden="true">→</span>
            </button>
            {requestSent && (
              <p className="form-success" role="status">
                Abrimos o WhatsApp com sua mensagem preparada.
              </p>
            )}
            <p className="form-privacy">
              Seus dados serão usados somente para atender à sua solicitação.{" "}
              <a href="/privacidade">Política de privacidade</a>.
            </p>
          </form>
        </section>

        <footer className="site-footer">
          <div className="footer-top">
            <a className="footer-brand" href="#inicio" aria-label="Voltar ao início">
              <img src="/assets/verbovideo-logo-oficial.png" alt="VerboVídeo" />
            </a>
            <p>
              Publicidade em ação por meio de vídeos que conectam marcas e
              pessoas.
            </p>
            <div className="footer-socials">
              <a href={instagramUrl} target="_blank" rel="noreferrer">
                Instagram ↗
              </a>
              <a href={facebookUrl} target="_blank" rel="noreferrer">
                Facebook ↗
              </a>
              <a href={whatsappLink} target="_blank" rel="noreferrer">
                WhatsApp ↗
              </a>
              <Link href="/turismo">Vídeos para turismo</Link>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© 2026 VerboVídeo. Todos os direitos reservados.</span>
            <span>João Pessoa — Paraíba • Atendimento no Brasil e no exterior</span>
            <span>
              <a href="/privacidade">Política de privacidade</a> •{" "}
              <BotaoPreferenciasCookies className="preferencias-cookies" />
            </span>
          </div>
        </footer>

        <div className="mobile-sticky-cta">
          <a className="mobile-sticky-buy" href="#formatos">
            Comprar pelo site
          </a>
          <a
            className="mobile-sticky-whats"
            href={whatsappLink}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp <span aria-hidden="true">→</span>
          </a>
        </div>
      </main>

      <VideoModal item={selectedVideo} onClose={closeVideo} />
    </>
  );
}
