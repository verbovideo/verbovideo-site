import type { Metadata } from "next";
import { buildWhatsAppUrl } from "../campaign-attribution";
import { formatarReais } from "../../lib/pagamento-catalogo";
import { consultarPedido, type PedidoConsultado } from "../../lib/mercado-pago";
import styles from "./page.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pagamento | VerboVídeo",
  robots: { index: false, follow: false },
};

const whatsappNumber = "5583993325369";

type Params = Record<string, string | string[] | undefined>;

function primeiro(valor: string | string[] | undefined) {
  return Array.isArray(valor) ? valor[0] : valor;
}

type Situacao = "aprovado" | "pendente" | "recusado" | "erro-checkout" | "erro-pedido" | "sem-confirmacao";

const textos: Record<Situacao, { selo: string; titulo: string; texto: string }> = {
  aprovado: {
    selo: "PAGAMENTO CONFIRMADO",
    titulo: "Obrigado! Seu vídeo já está na fila de produção.",
    texto:
      "Agora é só enviar pelo WhatsApp as informações do vídeo: logomarca, principais serviços, objetivo e os materiais que quiser usar. O comprovante também chega no seu e-mail pelo Mercado Pago.",
  },
  pendente: {
    selo: "AGUARDANDO PAGAMENTO",
    titulo: "Seu pagamento ainda está sendo processado.",
    texto:
      "Se você escolheu Pix, conclua o pagamento no app do seu banco com o código gerado pelo Mercado Pago. Assim que ele for aprovado, você recebe a confirmação por e-mail. Se preferir, fale com a gente pelo WhatsApp.",
  },
  recusado: {
    selo: "PAGAMENTO NÃO APROVADO",
    titulo: "O pagamento não foi concluído.",
    texto:
      "Nenhum valor foi cobrado. Você pode tentar de novo com outra forma de pagamento ou falar com a gente pelo WhatsApp.",
  },
  "erro-checkout": {
    selo: "PAGAMENTO INDISPONÍVEL",
    titulo: "Não conseguimos abrir o pagamento agora.",
    texto:
      "Nenhum valor foi cobrado. Tente de novo em alguns minutos ou fale com a gente pelo WhatsApp para concluir seu pedido.",
  },
  "erro-pedido": {
    selo: "PEDIDO INVÁLIDO",
    titulo: "Faltou alguma informação do pedido.",
    texto:
      "Volte para os formatos, escolha o pacote (no combo, de 4 a 20 vídeos), informe seu WhatsApp com DDD e um e-mail válido e tente de novo. Nenhum valor foi cobrado.",
  },
  "sem-confirmacao": {
    selo: "PAGAMENTO",
    titulo: "Ainda não temos a confirmação deste pagamento.",
    texto:
      "Se você concluiu o pagamento, a confirmação chega no seu e-mail pelo Mercado Pago. Qualquer dúvida, fale com a gente pelo WhatsApp.",
  },
};

export default async function PaginaPagamento({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const params = await searchParams;
  const erro = primeiro(params.erro);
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
    if (pagamento) situacao = pagamento.situacao;
  }

  const mensagem =
    situacao === "aprovado" && pagamento
      ? `Olá, equipe da VerboVídeo! Acabei de pagar pelo site: ${pagamento.descricao}, ${formatarReais(pagamento.valor)}. Pedido ${pagamento.referencia}. Quero enviar as informações do vídeo.`
      : pagamento
        ? `Olá, equipe da VerboVídeo! Estou com uma dúvida sobre o pagamento do pedido ${pagamento.referencia} feito pelo site.`
        : "Olá, equipe da VerboVídeo! Estou com uma dúvida sobre o pagamento pelo site.";
  const whatsappUrl = buildWhatsAppUrl(whatsappNumber, mensagem);
  const texto = textos[situacao];

  return (
    <main className={styles.page}>
      <a className={styles.brand} href="/" aria-label="VerboVídeo, voltar ao início">
        <img src="/assets/verbovideo-logo-oficial.png" alt="VerboVídeo" />
      </a>

      <section className={`${styles.card} ${styles[situacao] ?? ""}`} aria-live="polite">
        <span className={styles.badge}>{texto.selo}</span>
        <h1>{texto.titulo}</h1>
        <p>{texto.texto}</p>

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
              <dt>Valor</dt>
              <dd>{formatarReais(pagamento.valor)}</dd>
            </div>
            <div>
              <dt>Forma</dt>
              <dd>{pagamento.forma}</dd>
            </div>
            {pagamento.whatsapp ? (
              <div>
                <dt>Seu WhatsApp</dt>
                <dd>{pagamento.whatsapp}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}

        {pagamento?.teste ? (
          <p className={styles.testNote}>Pagamento de teste do Mercado Pago: nenhum valor real foi cobrado.</p>
        ) : null}

        <div className={styles.actions}>
          <a className={styles.whatsapp} href={whatsappUrl} target="_blank" rel="noreferrer">
            {situacao === "aprovado" ? "Enviar informações no WhatsApp" : "Falar no WhatsApp"}{" "}
            <span aria-hidden="true">→</span>
          </a>
          <a className={styles.secondary} href={situacao === "aprovado" ? "/" : "/#formatos"}>
            {situacao === "aprovado" ? "Voltar ao site" : "Ver formatos e tentar de novo"}
          </a>
        </div>
      </section>
    </main>
  );
}
