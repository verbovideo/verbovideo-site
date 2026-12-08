"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export type MarqueeItem = {
  title: string;
  category: string;
  style: string;
  duration: string;
  video: string;
  poster: string;
};

// Quantos cards, no mínimo, cada volta do carrossel precisa ter para encher
// telas largas sem deixar espaço vazio (filtros com poucos vídeos se repetem).
const CARDS_POR_VOLTA = 10;

/** Prévia curta e leve (6 s, sem som) gerada a partir do vídeo completo. */
function previa(video: string) {
  return video.replace("/assets/videos/", "/assets/previews/");
}

/**
 * Texto alternativo da miniatura: diz ao Google (e a leitores de tela) o que o
 * vídeo mostra. As cópias do carrossel infinito ficam com alt vazio.
 */
function textoAlternativo(item: MarqueeItem) {
  return `${item.style} – ${item.title}`;
}

// Portfólio em carrossel infinito: os vídeos passam sozinhos, da direita para a
// esquerda, tocando prévias sem som. Clicar abre o vídeo completo com áudio.
export function PortfolioMarquee<T extends MarqueeItem>({
  items,
  paused,
  onSelect,
}: {
  items: readonly T[];
  paused: boolean;
  onSelect: (item: T) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [pausadoPeloVisitante, setPausadoPeloVisitante] = useState(false);
  const [economiaDeDados, setEconomiaDeDados] = useState(false);
  const parado = paused || pausadoPeloVisitante;
  const paradoRef = useRef(parado);
  paradoRef.current = parado;

  // Uma volta = lista repetida até ter cards suficientes; a volta é duplicada
  // para a animação emendar o fim no começo sem salto.
  const volta = useMemo(() => {
    if (!items.length) return [];
    const vezes = Math.ceil(CARDS_POR_VOLTA / items.length);
    return Array.from({ length: vezes }, () => items).flat();
  }, [items]);
  const cards = useMemo(() => [...volta, ...volta], [volta]);

  useEffect(() => {
    const conexao = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    setEconomiaDeDados(Boolean(conexao?.saveData));
  }, []);

  // Velocidade constante em pixels por segundo, seja qual for a tela ou o filtro.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const menosMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ajustar = () => {
      const pxPorSegundo = (window.innerWidth < 680 ? 30 : 42) * (menosMovimento ? 0.8 : 1);
      const segundos = Math.max(20, Math.round(track.scrollWidth / 2 / pxPorSegundo));
      track.style.setProperty("--marquee-duration", `${segundos}s`);
    };
    ajustar();
    const observador = new ResizeObserver(ajustar);
    observador.observe(track);
    return () => observador.disconnect();
  }, [cards]);

  // Só baixa e toca as prévias que estão na tela (ou prestes a entrar).
  useEffect(() => {
    const track = trackRef.current;
    if (!track || economiaDeDados) return;
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          const video = entrada.target as HTMLVideoElement;
          if (entrada.isIntersecting) {
            if (!video.getAttribute("src") && video.dataset.src) video.src = video.dataset.src;
            if (!paradoRef.current) video.play().catch(() => undefined);
          } else {
            video.pause();
          }
        }
      },
      { rootMargin: "0px 240px" },
    );
    track.querySelectorAll("video").forEach((video) => observador.observe(video));
    return () => observador.disconnect();
  }, [cards, economiaDeDados]);

  // Pausar o carrossel também pausa as prévias; ao continuar, volta a tocar as que estão na tela.
  useEffect(() => {
    const track = trackRef.current;
    if (!track || economiaDeDados) return;
    const videos = track.querySelectorAll<HTMLVideoElement>("video[src]");
    if (parado) {
      videos.forEach((video) => video.pause());
      return;
    }
    const margem = 240;
    videos.forEach((video) => {
      const caixa = video.getBoundingClientRect();
      const visivel =
        caixa.right > -margem &&
        caixa.left < window.innerWidth + margem &&
        caixa.bottom > 0 &&
        caixa.top < window.innerHeight;
      if (visivel) video.play().catch(() => undefined);
    });
  }, [parado, economiaDeDados]);

  return (
    <div className={"work-marquee" + (parado ? " is-paused" : "")}>
      <div className="work-marquee-viewport">
        <div className="work-marquee-track" ref={trackRef}>
          {cards.map((item, index) => {
            const copia = index >= items.length;
            return (
              <button
                className="work-card"
                type="button"
                key={index + item.video}
                onClick={() => onSelect(item)}
                aria-label={"Assistir ao vídeo " + item.title}
                aria-hidden={copia || undefined}
                tabIndex={copia ? -1 : undefined}
              >
                <img
                  src={item.poster}
                  alt={copia ? "" : textoAlternativo(item)}
                  loading="lazy"
                  decoding="async"
                />
                {economiaDeDados ? null : (
                  <video
                    data-src={previa(item.video)}
                    muted
                    loop
                    playsInline
                    preload="none"
                    disablePictureInPicture
                    aria-hidden="true"
                    tabIndex={-1}
                  />
                )}
                <span className="work-duration">{item.duration}</span>
                <span className="work-play" aria-hidden="true">▶</span>
                <span className="work-gradient" />
                <span className="work-copy">
                  <small>{item.category}</small>
                  <strong>{item.title}</strong>
                  <em>{item.style}</em>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <button
        type="button"
        className="work-marquee-toggle"
        aria-pressed={pausadoPeloVisitante}
        onClick={() => setPausadoPeloVisitante((valor) => !valor)}
      >
        <span aria-hidden="true">{pausadoPeloVisitante ? "▶" : "❚❚"}</span>
        {pausadoPeloVisitante ? "Continuar o carrossel" : "Pausar o carrossel"}
      </button>
    </div>
  );
}
