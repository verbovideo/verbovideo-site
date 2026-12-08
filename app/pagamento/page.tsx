import type { Metadata } from "next";
import type { ReactNode } from "react";
import { buildWhatsAppUrl } from "../campaign-attribution";
import { formatarReais } from "../../lib/pagamento-catalogo";
import { consultarPedido, type PedidoConsultado } from "../../lib/mercado-pago";
import { RegistrarCompra, VerificarPagamento } from "./cliente";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pagamento | VerboVídeo",
  robots: { index: false, follow: false },
  alternates: { canonical: "/pagamento" },
};

const whatsappNumber = "5583993325369";

type Params = Record<string, string | string[] | undefined>;

function primeiro(valor: string | string[] | undefined) {
  return Array.isArray(valor) ? valor[0] : valor;
}

type Situacao =
  | "aprovado"
  | "pendente"
  | "recusado"
  | "teste"
  | "erro-checkout"
  | "erro-pedido"
  | "sem-confirmacao";

type Tom = "sucesso" | "espera" | "erro" | "neutro";

const textos: Record<Situacao, { selo: string; titulo: string; texto: string; tom: Tom }> = {
  aprovado: {
    selo: "PAGAMENTO CONFIRMADO",
    titulo: "Obrigado! Seu pagamento foi confirmado.",
    texto:
      "O Mercado Pago confirmou o seu pagamento e o seu vídeo já está na fila de produção. Agora envie pelo WhatsApp as informações do vídeo: logomarca, imagem do mascote (se tiver), principais serviços e a ideia ou o texto do roteiro. O comprovante chega no seu e-mail.",
    tom: "sucesso",
  },
  pendente: {
    selo: "AGUARDANDO CONFIRMAÇÃO",
    titulo: "Estamos aguardando a confirmação do pagamento.",
    texto:
      "Se você escolheu Pix, pague no app do seu banco com o QR Code ou o código copia e cola do Mercado Pago. Assim que o Mercado Pago confirmar, esta página se atualiza sozinha. O vídeo só entra em produção depois da confirmação.",
    tom: "espera",
  },
  recusado: {
    selo: "PAGAMENTO NÃO APROVADO",
    titulo: "O pagamento não foi concluído.",
    texto:
      "Nenhum valor foi cobrado. Você pode tentar de novo com outra forma de pagamento ou falar com a gente pelo WhatsApp.",
    tom: "erro",
  },
  teste: {
    selo: "AMBIENTE DE TESTE",
    titulo: "Simulação de pagamento concluída.",
    texto:
      "Este pedido foi feito com a credencial de teste do Mercado Pago. Nenhum valor foi cobrado e nenhum vídeo entra em produção. Clientes reais nunca veem esta tela.",
    tom: "neutro",
  },
  "erro-checkout": {
    selo: "PAGAMENTO INDISPONÍVEL",
    titulo: "Não conseguimos abrir o pagamento agora.",
    texto:
      "Nenhum valor foi cobrado. Tente de novo em alguns minutos ou fale com a gente pelo WhatsApp para concluir seu pedido.",
    tom: "erro",
  },
  "erro-pedido": {
    selo: "FALTOU UMA INFORMAÇÃO",
    titulo: "Confira os dados do pedido.",
    texto:
      "Volte para os formatos, escolha o pacote (no combo, de 4 a 20 vídeos), informe seu WhatsApp com DDD e um e-mail válido e tente de novo. Nenhum valor foi cobrado.",
    tom: "erro",
  },
  "sem-confirmacao": {
    selo: "PAGAMENTO",
    titulo: "Ainda não temos a confirmação deste pagamento.",
    texto:
      "Se você concluiu o pagamento, a confirmação chega no seu e-mail pelo Mercado Pago. Qualquer dúvida, fale com a gente pelo WhatsApp.",
    tom: "neutro",
  },
};

const icones: Record<Tom, ReactNode> = {
  sucesso: <path d="M7 12.5l3.2 3.2L17.5 8.5" />,
  espera: (
    <>
      <circle cx="12" cy="12" r="7.5" />
      <path d="M12 8v4.3l2.8 1.7" />
    </>
  ),
  erro: <path d="M8.5 8.5l7 7M15.5 8.5l-7 7" />,
  neutro: (
    <>
      <path d="M12 7.5v5.5" />
      <path d="M12 16.4v.1" />
    </>
  ),
};

type Etapa = { titulo: string; texto: string; estado: "feito" | "atual" | "proximo" };

function etapasDoPedido(situacao: "aprovado" | "pendente"): Etapa[] {
  const pago = situacao === "aprovado";
  return [
    { titulo: "Pedido criado", texto: "Seus dados de contato foram recebidos.", estado: "feito" },
    {
      titulo: "Pagamento confirmado",
      texto: pago ? "Confirmado direto no Mercado Pago." : "Aguardando o Mercado Pago confirmar.",
      estado: pago ? "feito" : "atual",
    },
    {
      titulo: "Envio das informações",
      texto: "Logomarca, mascote, serviços e ideia do roteiro.",
      estado: pago ? "atual" : "proximo",
    },
    { titulo: "Roteiro e mascote", texto: "Você aprova antes da produção completa.", estado: "proximo" },
    { titulo: "Vídeo pronto", texto: "Entrega em até 48 horas após a aprovação.", estado: "proximo" },
  ];
}

export default async function PaginaPagamento({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const params = await searchParams;
  const erro = primeiro(params.erro);
  // Só o order_id é usado. Os outros parâmetros que o Mercado Pago coloca na URL
  // (status=approved etc.) são ignorados, porque qualquer pessoa pode digitá-los:
  // a situação do pagamento vem sempre de uma consulta direta à API do Mercado Pago.
  const idPedido = primeiro(params.order_id) ?? "";

  let pagamento: PedidoConsultado | null = null;
  let situacao: Situacao = "sem-confirmacao";

  if (erro === "checkout") situacao = "erro-checkout";
  else if (erro === "pedido") situacao = "erro-pedido";
  else if (idPedido) {
    try {
      pagamento = await consultarPedido(idPedido);
    } catch (falha) {
      console.error("[pagamento] consulta", falha instanceof Error ? falha.message : falha);
    }
    if (pagamento) {
      // Pedido feito com credencial de teste nunca aparece como venda confirmada.
      situacao = pagamento.teste && pagamento.situacao === "aprovado" ? "teste" : pagamento.situacao;
    }
  }

  const mensagem =
    situacao === "aprovado" && pagamento
      ? `Olá, equipe da VerboVídeo! Acabei de pagar pelo site: ${pagamento.descricao}, ${formatarReais(pagamento.valor)}. Pedido ${pagamento.referencia}.${pagamento.formato ? ` Formato: ${pagamento.formato}.` : ""} Quero enviar as informações do vídeo.`
      : pagamento
        ? `Olá, equipe da VerboVídeo! Estou com uma dúvida sobre o pagamento do pedido ${pagamento.referencia} feito pelo site.`
        : "Olá, equipe da VerboVídeo! Estou com uma dúvida sobre o pagamento pelo site.";
  const whatsappUrl = buildWhatsAppUrl(whatsappNumber, mensagem);
  const texto = textos[situacao];
  const etapas =
    pagamento && (situacao === "aprovado" || situacao === "pendente") ? etapasDoPedido(situacao) : null;

  return (
    <main className={styles.page}>
      <a className={styles.brand} href="/" aria-label="VerboVídeo, voltar ao início">
        <img src="/assets/verbovideo-logo-oficial.png" alt="VerboVídeo" />
      </a>

      <section className={`${styles.card} ${styles[texto.tom]}`} aria-live="polite">
        <div className={styles.status}>
          <span className={styles.icon} aria-hidden="true">
            <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              {icones[texto.tom]}
            </svg>
          </span>
          <span className={styles.badge}>{texto.selo}</span>
        </div>
        <h1>{texto.titulo}</h1>
        <p className={styles.lead}>{texto.texto}</p>

        {situacao === "pendente" && pagamento ? <VerificarPagamento pedido={idPedido} /> : null}

        {pagamento ? (
          <dl className={styles.summary}>
            <div>
              <dt>Pedido</dt>
              <dd>{pagamento.referencia}</dd>
            </div>
            <div>
              <dt>Pacote</dt>
              <dd>{pagamento.descricao}</dd>
            </div>
            <div>
              <dt>{situacao === "aprovado" ? "Valor pago" : "Valor"}</dt>
              <dd>{formatarReais(pagamento.valor)}</dd>
            </div>
            {situacao === "aprovado" || situacao === "teste" ? (
              <div>
                <dt>Forma</dt>
                <dd>{pagamento.forma}</dd>
              </div>
            ) : null}
            {pagamento.formato ? (
              <div>
                <dt>Formato do vídeo</dt>
                <dd>{pagamento.formato}</dd>
              </div>
            ) : null}
            {pagamento.whatsapp ? (
              <div>
                <dt>Seu WhatsApp</dt>
                <dd>{pagamento.whatsapp}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}

        {etapas ? (
          <ol className={styles.steps} aria-label="Etapas do seu pedido">
            {etapas.map((etapa, indice) => (
              <li key={etapa.titulo} className={styles[etapa.estado]}>
                <span className={styles.stepMark} aria-hidden="true">
                  {etapa.estado === "feito" ? "✓" : indice + 1}
                </span>
                <span className={styles.stepCopy}>
                  <strong>{etapa.titulo}</strong>
                  <small>{etapa.texto}</small>
                </span>
              </li>
            ))}
          </ol>
        ) : null}

        <div className={styles.actions}>
          {situacao === "teste" ? null : (
            <a className={styles.whatsapp} href={whatsappUrl} target="_blank" rel="noreferrer">
              {situacao === "aprovado" ? "Enviar informações no WhatsApp" : "Falar no WhatsApp"}{" "}
              <span aria-hidden="true">→</span>
            </a>
          )}
          <a
            className={styles.secondary}
            href={situacao === "aprovado" || situacao === "teste" ? "/" : "/#formatos"}
          >
            {situacao === "aprovado" || situacao === "teste" ? "Voltar ao site" : "Ver formatos e tentar de novo"}
          </a>
        </div>

        <p className={styles.secure}>
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
            <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
          </svg>
          Pagamento processado pelo Mercado Pago. A VerboVídeo não recebe os dados do seu cartão.
        </p>
      </section>

      {situacao === "aprovado" && pagamento ? (
        <RegistrarCompra pedido={pagamento.referencia} valor={pagamento.valor} descricao={pagamento.descricao} />
      ) : null}
    </main>
  );
}
