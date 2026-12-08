"use client";

// Aviso de cookies que aparece na primeira visita, em todas as páginas.
// Quem decide ligar ou não os medidores é o script de consentimento-cookies.js;
// este componente só mostra o aviso e repassa a escolha do visitante.

import { useEffect, useState } from "react";
import { COOKIES_EVENTO_ABRIR } from "./consentimento-cookies";

type ControleDeCookies = {
  escolha: () => string | null;
  aceitar: () => void;
  recusar: () => void;
  abrir: () => void;
};

function controle() {
  return (window as Window & { verbovideoCookies?: ControleDeCookies }).verbovideoCookies;
}

export function AvisoCookies() {
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      if (controle() && !controle()?.escolha()) setAberto(true);
    });
    const abrir = () => setAberto(true);
    window.addEventListener(COOKIES_EVENTO_ABRIR, abrir);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener(COOKIES_EVENTO_ABRIR, abrir);
    };
  }, []);

  if (!aberto) return null;

  return (
    <section className="aviso-cookies" role="region" aria-label="Aviso de cookies">
      <p>
        Usamos cookies para medir as visitas e saber quais anúncios funcionam. Você pode aceitar ou
        recusar; o site funciona do mesmo jeito.{" "}
        <a href="/privacidade">Política de privacidade</a>
      </p>
      <div className="aviso-cookies-botoes">
        <button
          type="button"
          className="aviso-cookies-recusar"
          onClick={() => {
            setAberto(false);
            controle()?.recusar();
          }}
        >
          Recusar
        </button>
        <button
          type="button"
          className="aviso-cookies-aceitar"
          onClick={() => {
            setAberto(false);
            controle()?.aceitar();
          }}
        >
          Aceitar
        </button>
      </div>
    </section>
  );
}

/** Botão para o visitante rever a escolha (política de privacidade e rodapé). */
export function BotaoPreferenciasCookies({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={() => controle()?.abrir()}>
      Preferências de cookies
    </button>
  );
}
