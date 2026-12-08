import type { Metadata } from "next";
import Link from "next/link";
import styles from "./not-found.module.css";

const whatsappUrl =
  "https://wa.me/5583993325369?text=" +
  encodeURIComponent(
    "Olá, equipe da VerboVídeo! Vim pelo site e gostaria de conversar sobre um vídeo para minha empresa.",
  );

export const metadata: Metadata = {
  title: "Página não encontrada | VerboVídeo",
  robots: { index: false, follow: true },
};

// Página exibida para endereços que não existem (continua respondendo com 404).
export default function NotFound() {
  return (
    <main className={styles.page}>
      <Link className={styles.brand} href="/" aria-label="VerboVídeo, voltar ao início">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/assets/verbovideo-logo-oficial.png" alt="VerboVídeo" />
      </Link>

      <section className={styles.card}>
        <p className={styles.code}>Erro 404</p>
        <h1>Esta página não existe ou mudou de endereço.</h1>
        <p>
          Mas o que você procura continua aqui: veja os vídeos que já criamos ou
          fale direto com a nossa equipe.
        </p>
        <div className={styles.actions}>
          <Link className="button button-buy" href="/#portfolio">
            Ver portfólio <span aria-hidden="true">→</span>
          </Link>
          <a
            className="button button-primary"
            href={whatsappUrl}
            target="_blank"
            rel="noreferrer"
          >
            Falar no WhatsApp <span aria-hidden="true">→</span>
          </a>
        </div>
      </section>
    </main>
  );
}
