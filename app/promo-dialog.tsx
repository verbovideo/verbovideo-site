"use client";
import { useEffect, useRef } from "react";
import s from "./commerce.module.css";
export default function PromoDialog({ active }: { active: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!active) return;
    let shown = false;
    try {
      shown = sessionStorage.getItem("vv-promo-shown") === "1";
    } catch {
      return;
    }
    if (shown) return;
    const timer = setTimeout(() => {
      if (document.querySelector('[aria-modal="true"]')) return;
      try {
        sessionStorage.setItem("vv-promo-shown", "1");
      } catch {}
      dialog.current?.showModal();
    }, 9000);
    return () => clearTimeout(timer);
  }, [active]);
  return (
    <dialog
      ref={dialog}
      className={s.dialog}
      aria-labelledby="promo-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) dialog.current?.close();
      }}
    >
      <button
        className={s.close}
        onClick={() => dialog.current?.close()}
        aria-label="Fechar oferta"
      >
        Fechar
      </button>
      <p className={s.eyebrow}>VERBOVÍDEO</p>
      <h2 id="promo-title">Vamos criar seu vídeo?</h2>
      <p>
        Conte a história da sua marca com roteiro, locução e edição
        profissional. Escolha sua produção e informe o briefing em poucos
        passos.
      </p>
      <a className={s.primary} href="/checkout">
        Escolher meu vídeo
      </a>
      <p>
        <small>
          Prefere conversar? Nosso atendimento pelo WhatsApp continua
          disponível.
        </small>
      </p>
    </dialog>
  );
}
