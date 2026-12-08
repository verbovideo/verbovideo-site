"use client";

// Página do segmento de turismo: mostra só os vídeos de turismo do portfólio,
// ideias de vídeo para agências, preços e perguntas do setor.

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { buildWhatsAppUrl, captureCampaignAttribution } from "../campaign-attribution";
import {
  portfolio,
  PRAZO_DE_ENTREGA,
  VideoModal,
  whatsappNumber,
  type PortfolioItem,
} from "../vitrine";
import {
  beneficios,
  dadosEstruturadosTurismo,
  etapas,
  ideias,
  mensagemTurismo,
  pagamentoResumo,
  perguntasTurismo,
  precos,
} from "./conteudo";
import styles from "./page.module.css";

const videosDeTurismo = portfolio.filter((item) => item.category === "Turismo");
const perguntas = perguntasTurismo(PRAZO_DE_ENTREGA);
const dadosEstruturados = dadosEstruturadosTurismo(perguntas);

function BotaoWhatsApp({ href, children }: Readonly<{ href: string; children: React.ReactNode }>) {
  return (
    <a
      className={styles.whatsappButton}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-whatsapp-cta
    >
      <span>{children}</span>
      <b aria-hidden="true">→</b>
    </a>
  );
}

export default function TurismoPage() {
  const [attribution, setAttribution] = useState<Record<string, string>>({});
  const [selectedVideo, setSelectedVideo] = useState<PortfolioItem | null>(null);
  // O botão fixo do celular só aparece depois que o botão do topo sai da tela,
  // para não mostrar dois botões iguais ao mesmo tempo.
  const botoesDoTopoRef = useRef<HTMLDivElement>(null);
  const [mostrarBotaoFixo, setMostrarBotaoFixo] = useState(false);

  useEffect(() => {
    const alvo = botoesDoTopoRef.current;
    if (!alvo) return;
    const observador = new IntersectionObserver(([entrada]) =>
      setMostrarBotaoFixo(!entrada.isIntersecting && entrada.boundingClientRect.top < 0),
    );
    observador.observe(alvo);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setAttribution(captureCampaignAttribution()));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const whatsappUrl = useMemo(
    () => buildWhatsAppUrl(whatsappNumber, mensagemTurismo, attribution),
    [attribution],
  );
  const closeVideo = useCallback(() => setSelectedVideo(null), []);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: dadosEstruturados }}
      />
      <main className={styles.page}>
        <header className={styles.header}>
          <Link href="/" aria-label="VerboVídeo: página inicial">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className={styles.logo}
              src="/assets/verbovideo-logo-oficial.png"
              alt="VerboVídeo"
              width="110"
              height="62"
            />
          </Link>
          <nav aria-label="Atalhos">
            <a href="#videos">Vídeos</a>
            <a href="#precos">Preços</a>
          </nav>
        </header>

        <section className={styles.hero} aria-labelledby="turismo-titulo">
          <div className={styles.heroGlow} aria-hidden="true" />
          <div className={styles.heroContent}>
            <p className={styles.eyebrow}>
              <span aria-hidden="true" /> Vídeos para turismo
            </p>
            <h1 id="turismo-titulo">
              Vídeo com mascote 3D para agências de viagem, excursões e passeios
            </h1>
            <p className={styles.heroText}>
              Seus destinos, seus pacotes e o mascote da sua agência num vídeo
              publicitário pronto para Reels, status e anúncios. Roteiro, locução
              e edição inclusos.
            </p>
            <div className={styles.heroActions} ref={botoesDoTopoRef}>
              <BotaoWhatsApp href={whatsappUrl}>Quero um vídeo para minha agência</BotaoWhatsApp>
              <a className={styles.secondaryLink} href="#videos">
                Ver vídeos de turismo
              </a>
            </div>
            <ul className={styles.heroProof} aria-label="Resumo">
              <li>Centenas de vídeos entregues</li>
              <li>{`Entrega em até ${PRAZO_DE_ENTREGA} após o roteiro aprovado`}</li>
              <li>{pagamentoResumo}</li>
            </ul>
          </div>
        </section>

        <section className={styles.portfolioSection} id="videos" aria-labelledby="videos-titulo">
          <div className={styles.sectionHeading}>
            <p>PORTFÓLIO DE TURISMO</p>
            <h2 id="videos-titulo">Alguns vídeos que já fizemos para o turismo.</h2>
            <span>
              Uma pequena amostra das centenas de vídeos que já entregamos:
              agências, excursões, passeios, transfers e destinos no Brasil e no
              exterior. Toque em um vídeo para assistir com som.
            </span>
          </div>

          <ul className={styles.videoGrid}>
            {videosDeTurismo.map((item) => (
              <li key={item.video}>
                <button
                  type="button"
                  className={styles.videoCard}
                  onClick={() => setSelectedVideo(item)}
                  aria-label={"Assistir ao vídeo " + item.title}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.poster}
                    alt={`${item.style} – ${item.title}`}
                    width="540"
                    height="960"
                    loading="lazy"
                    decoding="async"
                  />
                  <span className={styles.videoDuration}>{item.duration}</span>
                  <span className={styles.videoPlay} aria-hidden="true">▶</span>
                  <span className={styles.videoCopy}>
                    <strong>{item.title}</strong>
                    <em>{item.style}</em>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className={styles.centeredCta}>
            <BotaoWhatsApp href={whatsappUrl}>Quero um vídeo assim</BotaoWhatsApp>
          </div>
        </section>

        <section className={styles.ideasSection} aria-labelledby="ideias-titulo">
          <div className={styles.sectionHeading}>
            <p>IDEIAS DE VÍDEO</p>
            <h2 id="ideias-titulo">O que dá para mostrar no seu vídeo.</h2>
            <span>Exemplos tirados dos vídeos de turismo que já produzimos.</span>
          </div>
          <div className={styles.cardGrid}>
            {ideias.map((ideia) => (
              <article key={ideia.titulo}>
                <h3>{ideia.titulo}</h3>
                <p>{ideia.texto}</p>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.benefitsSection} aria-labelledby="beneficios-titulo">
          <div className={styles.sectionHeading}>
            <p>POR QUE MASCOTE</p>
            <h2 id="beneficios-titulo">Um personagem que vende os seus destinos.</h2>
          </div>
          <div className={styles.benefitGrid}>
            {beneficios.map((beneficio, index) => (
              <article key={beneficio.titulo}>
                <span aria-hidden="true">0{index + 1}</span>
                <div>
                  <h3>{beneficio.titulo}</h3>
                  <p>{beneficio.texto}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.processSection} aria-labelledby="processo-titulo">
          <div className={styles.sectionHeading}>
            <p>COMO FUNCIONA</p>
            <h2 id="processo-titulo">Do primeiro contato ao vídeo pronto.</h2>
          </div>
          <ol className={styles.processGrid}>
            {etapas.map((etapa, index) => (
              <li key={etapa.titulo}>
                <span>{index + 1}</span>
                <div>
                  <h3>
                    {index === etapas.length - 1
                      ? `${etapa.titulo} em até ${PRAZO_DE_ENTREGA}`
                      : etapa.titulo}
                  </h3>
                  <p>{etapa.texto}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className={styles.pricesSection} id="precos" aria-labelledby="precos-titulo">
          <div className={styles.sectionHeading}>
            <p>INVESTIMENTO</p>
            <h2 id="precos-titulo">Preços claros, sem surpresa.</h2>
            <span>{pagamentoResumo} Vertical, horizontal ou quadrado, pelo mesmo preço.</span>
          </div>
          <div className={styles.priceGrid}>
            {precos.map((item) => (
              <article key={item.titulo}>
                <h3>{item.titulo}</h3>
                <strong>{item.preco}</strong>
                <p>{item.detalhe}</p>
              </article>
            ))}
          </div>
          <div className={styles.priceActions}>
            <Link className={styles.buyLink} href="/#formatos">
              Comprar pelo site <b aria-hidden="true">→</b>
            </Link>
            <BotaoWhatsApp href={whatsappUrl}>Tirar dúvidas no WhatsApp</BotaoWhatsApp>
          </div>
        </section>

        <section className={styles.faqSection} aria-labelledby="perguntas-titulo">
          <div className={styles.sectionHeading}>
            <p>PERGUNTAS FREQUENTES</p>
            <h2 id="perguntas-titulo">Dúvidas de quem trabalha com turismo.</h2>
          </div>
          <div className={styles.faqList}>
            {perguntas.map((faq) => (
              <details key={faq.question}>
                <summary>{faq.question}</summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className={styles.finalCta} aria-labelledby="final-titulo">
          <p>PRONTO PARA A PRÓXIMA TEMPORADA?</p>
          <h2 id="final-titulo">Mostre seus destinos com um mascote que é a cara da sua agência.</h2>
          <span>
            Fale com a nossa equipe pelo WhatsApp e conte qual pacote ou destino
            você quer divulgar.
          </span>
          <BotaoWhatsApp href={whatsappUrl}>Falar agora no WhatsApp</BotaoWhatsApp>
        </section>

        <footer className={styles.footer}>
          <nav aria-label="Links do rodapé">
            <Link href="/">Página inicial</Link>
            <Link href="/#portfolio">Vídeos de outros segmentos</Link>
            <Link href="/privacidade">Política de privacidade</Link>
          </nav>
          <span>© 2026 VerboVídeo • João Pessoa — PB • Atendimento no Brasil e no exterior</span>
        </footer>

        <a
          className={
            styles.mobileWhatsapp + (mostrarBotaoFixo ? " " + styles.mobileWhatsappVisivel : "")
          }
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-whatsapp-cta
        >
          Quero um vídeo para minha agência <span aria-hidden="true">→</span>
        </a>
      </main>

      <VideoModal item={selectedVideo} onClose={closeVideo} />
    </>
  );
}
