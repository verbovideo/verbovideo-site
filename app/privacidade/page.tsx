import type { Metadata } from "next";
import Link from "next/link";
import { BotaoPreferenciasCookies } from "../aviso-cookies";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Política de privacidade | VerboVídeo",
  description: "Como a VerboVídeo usa os dados de quem entra em contato ou compra pelo site.",
  alternates: { canonical: "/privacidade" },
};

export default function Privacidade() {
  return (
    <main className={styles.page}>
      <Link className={styles.brand} href="/" aria-label="VerboVídeo, voltar ao início">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/assets/verbovideo-logo-oficial.png" alt="VerboVídeo" />
      </Link>

      <article className={styles.card}>
        <h1>Política de privacidade</h1>
        <p className={styles.updated}>Atualizada em 8 de dezembro de 2026.</p>

        <p>
          A VerboVídeo, de João Pessoa — PB, produz vídeos publicitários para clientes no Brasil e
          no exterior. Esta página explica, de forma simples, quais dados recebemos pelo site e como
          eles são usados, de acordo com a Lei Geral de Proteção de Dados (LGPD).
        </p>

        <h2>Quais dados recebemos</h2>
        <ul>
          <li>
            <strong>Formulário de contato:</strong> nome, WhatsApp, empresa e a mensagem que você
            escrever. Ao enviar, a mensagem abre no seu WhatsApp e chega até nós por lá.
          </li>
          <li>
            <strong>Compra pelo site:</strong> seu WhatsApp e seu e-mail, que seguem junto com o pedido
            para o Mercado Pago, e os dados do pedido (pacote e valor).
          </li>
          <li>
            <strong>Pagamento:</strong> os dados do cartão ou do Pix são informados direto no Mercado
            Pago. A VerboVídeo não recebe nem guarda os dados do seu cartão.
          </li>
        </ul>

        <h2>Para que usamos</h2>
        <p>
          Para responder ao seu contato, produzir o seu vídeo, enviar prévias e a entrega final e
          prestar suporte. Não vendemos nem repassamos seus dados para outras empresas, além do
          necessário para processar o pagamento.
        </p>

        <h2>Cookies, medição de visitas e anúncios</h2>
        <p>
          O site usa ferramentas de medição do Meta (Facebook e Instagram), do Google Analytics e da
          OpenAI para saber quantas pessoas visitam as páginas e quais anúncios trazem contatos e
          vendas. Essas ferramentas usam cookies e identificadores do navegador.
        </p>
        <p>
          <strong>Elas só são ligadas se você clicar em &ldquo;Aceitar&rdquo;</strong> no aviso de
          cookies que aparece na primeira visita. Se recusar, o site funciona normalmente, sem
          nenhuma dessas ferramentas. Sua escolha fica salva no seu navegador, e você pode mudá-la
          quando quiser:
        </p>
        <p>
          <BotaoPreferenciasCookies className={styles.preferencias} />
        </p>

        <h2>Seus direitos</h2>
        <p>
          Você pode pedir a qualquer momento para ver, corrigir ou apagar os seus dados. Basta falar
          com a gente pelo WhatsApp{" "}
          <a href="https://wa.me/5583993325369" target="_blank" rel="noreferrer">
            (83) 99332-5369
          </a>{" "}
          ou pelo e-mail <a href="mailto:verbovideo7@gmail.com">verbovideo7@gmail.com</a>.
        </p>

        <p className={styles.back}>
          <Link href="/">← Voltar ao site</Link>
        </p>
      </article>
    </main>
  );
}
