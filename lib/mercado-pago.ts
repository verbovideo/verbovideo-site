// Integração com o Checkout Pro do Mercado Pago pela API de Orders (somente no servidor).
// O token fica na variável de ambiente MERCADO_PAGO_ACCESS_TOKEN do Render
// e nunca é enviado ao navegador.
// Documentação: https://www.mercadopago.com.br/developers/pt/reference/online-payments/checkout-pro/create-order/post

import { randomBytes } from "node:crypto";
import { registrarNovoPedido } from "./avisos-pedidos.mjs";
import {
  formatosDeVideo,
  PARCELAS_MAXIMAS,
  PARCELAS_SEM_JUROS,
  type Pedido,
  type WhatsApp,
} from "./pagamento-catalogo";

export type ContatoDoCliente = { email: string; whatsapp: WhatsApp };

const MARCA_DO_CONTATO = "Contato do cliente — WhatsApp: ";
const MARCA_DO_FORMATO = "Formato: ";

function apiBase() {
  // Só para testes locais: permite apontar para um simulador em localhost.
  const local = process.env.MERCADO_PAGO_API_BASE_LOCAL;
  if (local && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(local)) return local;
  return "https://api.mercadopago.com";
}

function accessToken() {
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN?.trim();
  if (!token) throw new Error("MERCADO_PAGO_ACCESS_TOKEN não está configurado.");
  return token;
}

export function novaReferencia(agora = new Date()) {
  const data = agora.toISOString().slice(0, 10).replaceAll("-", "");
  return `VV-${data}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

export function ehReferenciaDoSite(valor: unknown): valor is string {
  return typeof valor === "string" && /^VV-\d{8}-[0-9A-F]{8}$/.test(valor);
}

export function emailValido(valor: unknown): valor is string {
  return (
    typeof valor === "string" &&
    valor.length <= 128 &&
    /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]{2,}$/.test(valor)
  );
}

const HOSTS_DO_SITE = new Set([
  "www.verbovideo.com.br",
  "verbovideo.com.br",
  "verbovideo-site.onrender.com",
  "verbovideo-previa.onrender.com",
]);
const HOSTS_LOCAIS = new Set(["localhost", "127.0.0.1"]);

/** Endereço público do site, usado nas URLs de retorno do Mercado Pago. */
export function origemDoSite(request: Request) {
  if (process.env.SITE_URL) return new URL(process.env.SITE_URL).origin;

  const host = (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "")
    .split(",")[0]
    .trim()
    .toLowerCase();
  const hostname = host.replace(/:\d+$/, "");

  if (HOSTS_DO_SITE.has(hostname)) return `https://${hostname}`;
  if (HOSTS_LOCAIS.has(hostname)) return `http://${host}`;
  return "https://www.verbovideo.com.br";
}

function reais(valor: number) {
  return valor.toFixed(2);
}

let contaRegistrada = false;

/**
 * Registra no log do Render, uma vez por servidor, de quem é a conta do Mercado Pago
 * ligada ao token (nome, apelido, id e se é usuário de teste). Serve para conferir
 * que o dinheiro cai na conta certa sem ninguém precisar ver o token.
 */
function registrarContaUmaVez() {
  if (contaRegistrada) return;
  contaRegistrada = true;
  fetch(`${apiBase()}/users/me`, {
    headers: { Authorization: `Bearer ${accessToken()}` },
    signal: AbortSignal.timeout(8000),
  })
    .then(async (resposta) => {
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
      const conta = (await resposta.json()) as {
        id?: number;
        nickname?: string;
        first_name?: string;
        last_name?: string;
        site_id?: string;
        tags?: string[];
      };
      const teste = conta.tags?.includes("test_user") ? "SIM (usuário de teste)" : "não";
      console.info(
        `[pagamento] conta Mercado Pago: ${conta.first_name ?? ""} ${conta.last_name ?? ""} · apelido ${conta.nickname ?? "?"} · id ${conta.id ?? "?"} · ${conta.site_id ?? "?"} · teste: ${teste}`,
      );
    })
    .catch((falha) => {
      contaRegistrada = false;
      console.warn(`[pagamento] não consegui conferir a conta do Mercado Pago: ${falha instanceof Error ? falha.message : falha}`);
    });
}

/** Cria o pedido (order) no Checkout Pro e devolve o link de pagamento. */
export async function criarCheckout(
  pedido: Pedido,
  contato: ContatoDoCliente,
  origem: string,
  referencia: string,
) {
  registrarContaUmaVez();
  const { email, whatsapp } = contato;
  // O site não guarda dados: o WhatsApp vai junto com o pedido e aparece no Mercado Pago.
  // O formato vem antes do contato para nunca ser cortado pelo limite de 256 caracteres.
  const formato = formatosDeVideo[pedido.formato].rotulo;
  const descricaoComContato =
    `${pedido.descricao} · ${MARCA_DO_FORMATO}${formato} · ${MARCA_DO_CONTATO}${whatsapp.formatado} · E-mail: ${email}`.slice(0, 256);
  const retorno = `${origem}/pagamento`;
  const formasDePagamento = {
    max_installments: PARCELAS_MAXIMAS,
    // Mantém Pix e cartões; tira boleto, que demora dias para compensar.
    not_allowed_types: ["ticket"],
  };
  const corpo = (comParcelasSemJuros: boolean) => ({
    type: "online",
    processing_mode: "manual",
    external_reference: referencia,
    total_amount: reais(pedido.total),
    description: pedido.titulo,
    payer: { email, phone: { area_code: whatsapp.ddd, number: whatsapp.numero } },
    items: [
      {
        external_code: pedido.pacote,
        title: pedido.titulo,
        description: descricaoComContato,
        quantity: 1,
        unit_price: reais(pedido.total),
      },
    ],
    config: {
      online: {
        success_url: retorno,
        failure_url: retorno,
        pending_url: retorno,
        auto_return: "approved",
      },
      payment_method: comParcelasSemJuros
        ? {
            ...formasDePagamento,
            // 1x a 3x sem juros para o cliente (custo do vendedor); de 4x em diante, juros do cliente.
            installments: { interest_free: { type: "range", values: [1, PARCELAS_SEM_JUROS] } },
          }
        : formasDePagamento,
      statement_descriptor: "VERBOVIDEO",
    },
  });

  const enviar = (comParcelasSemJuros: boolean, chave: string) =>
    fetch(`${apiBase()}/v1/orders`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken()}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": chave,
      },
      body: JSON.stringify(corpo(comParcelasSemJuros)),
      signal: AbortSignal.timeout(15000),
    });

  let resposta = await enviar(true, referencia);
  if (resposta.status === 400) {
    const detalhe = await resposta.text();
    if (!/installment/i.test(detalhe)) {
      throw new Error(`Mercado Pago recusou o pedido (400): ${detalhe.slice(0, 500)}`);
    }
    // A conta não aceitou a regra de parcelas sem juros pela API: cria o pedido mesmo assim,
    // e o parcelamento segue o que estiver configurado no painel do Mercado Pago.
    console.warn(`[pagamento] parcelas sem juros recusadas pela API, usando o padrão da conta: ${detalhe.slice(0, 300)}`);
    resposta = await enviar(false, `${referencia}-B`);
  }

  if (!resposta.ok) {
    const detalhe = (await resposta.text()).slice(0, 500);
    throw new Error(`Mercado Pago recusou o pedido (${resposta.status}): ${detalhe}`);
  }

  const dados = (await resposta.json()) as {
    id?: string;
    checkout_url?: string;
    config?: { payment_method?: unknown };
  };
  console.info(`[pagamento] pedido ${dados.id} criado; parcelamento: ${JSON.stringify(dados.config?.payment_method ?? {})}`);
  const url = new URL(dados.checkout_url ?? "");
  const hostLocalDeTeste = apiBase() !== "https://api.mercadopago.com" && HOSTS_LOCAIS.has(url.hostname);
  if (
    !hostLocalDeTeste &&
    (url.protocol !== "https:" || !/(^|\.)mercadopago\.com(\.br)?$/.test(url.hostname))
  ) {
    throw new Error("O Mercado Pago devolveu um link de pagamento inesperado.");
  }
  // Proteção: com credencial de teste, clientes reais cairiam num checkout de teste.
  // Só aceita pedidos de teste quando MERCADO_PAGO_PERMITIR_TESTE=sim (ex.: prévia).
  if (dados.id?.startsWith("ORDTST") && process.env.MERCADO_PAGO_PERMITIR_TESTE !== "sim") {
    throw new Error(
      "O token configurado é de TESTE. Troque MERCADO_PAGO_ACCESS_TOKEN pela credencial de produção " +
        "ou defina MERCADO_PAGO_PERMITIR_TESTE=sim num ambiente de teste.",
    );
  }
  if (dados.id && !hostLocalDeTeste) {
    try {
      registrarNovoPedido({ id: dados.id, referencia, pacote: pedido.titulo, centavos: Math.round(pedido.total * 100) });
    } catch {
      // Um problema no painel não deve impedir o cliente de seguir para o pagamento.
      console.warn("[avisos-pedidos] pedido não registrado no painel");
    }
  }
  return url.href;
}

export type PedidoConsultado = {
  situacao: "aprovado" | "pendente" | "recusado";
  valor: number;
  referencia: string;
  forma: string;
  parcelas: number;
  descricao: string;
  whatsapp: string | null;
  formato: string | null;
  teste: boolean;
};

const ROTULOS_DE_FORMATO: readonly string[] = Object.values(formatosDeVideo).map((f) => f.rotulo);

/** Consulta o pedido direto no Mercado Pago (a URL de retorno não é prova de pagamento). */
export async function consultarPedido(id: string): Promise<PedidoConsultado | null> {
  if (!/^ORD[A-Z0-9]{10,40}$/i.test(id)) return null;

  const resposta = await fetch(`${apiBase()}/v1/orders/${id}`, {
    headers: { Authorization: `Bearer ${accessToken()}` },
    signal: AbortSignal.timeout(10000),
    cache: "no-store",
  });
  if (!resposta.ok) return null;

  const dados = (await resposta.json()) as {
    id?: string;
    status?: string;
    status_detail?: string;
    total_amount?: string;
    total_paid_amount?: string;
    currency?: string;
    external_reference?: string;
    items?: { title?: string; description?: string }[];
    transactions?: {
      payments?: {
        status?: string;
        payment_method?: { id?: string; type?: string; installments?: number };
      }[];
    };
  };

  if (dados.currency && dados.currency !== "BRL") return null;
  if (!ehReferenciaDoSite(dados.external_reference)) return null;

  const total = Number(dados.total_amount ?? 0);
  const pago = Number(dados.total_paid_amount ?? 0);
  let situacao: PedidoConsultado["situacao"] = "pendente";
  if (dados.status === "processed" && dados.status_detail === "accredited" && pago >= total) {
    situacao = "aprovado";
  } else if (["failed", "canceled", "expired", "refunded", "charged_back"].includes(dados.status ?? "")) {
    situacao = "recusado";
  }

  const pagamento =
    dados.transactions?.payments?.find((p) => p.status === "processed") ??
    dados.transactions?.payments?.at(-1);
  const metodo = pagamento?.payment_method;
  let forma = "Mercado Pago";
  if (metodo?.id === "pix" || metodo?.type === "bank_transfer") forma = "Pix";
  else if (metodo?.type === "credit_card")
    forma = (metodo.installments ?? 1) > 1 ? `Cartão de crédito em ${metodo.installments}x` : "Cartão de crédito";
  else if (metodo?.type === "debit_card") forma = "Cartão de débito";
  else if (metodo?.type === "account_money") forma = "Saldo Mercado Pago";

  const descricaoDoItem = dados.items?.[0]?.description ?? "";
  const formatoNaDescricao = descricaoDoItem.split(MARCA_DO_FORMATO)[1]?.split(" · ")[0] ?? "";

  return {
    situacao,
    valor: situacao === "aprovado" ? pago : total,
    referencia: dados.external_reference,
    forma,
    parcelas: metodo?.installments ?? 1,
    descricao: dados.items?.[0]?.title ?? "Vídeo VerboVídeo",
    whatsapp: descricaoDoItem.split(MARCA_DO_CONTATO)[1]?.match(/^\(\d{2}\) \d{4,5}-\d{4}/)?.[0] ?? null,
    // Só aceita um dos rótulos conhecidos (o texto vem do Mercado Pago, não é exibido livremente).
    formato: ROTULOS_DE_FORMATO.includes(formatoNaDescricao) ? formatoNaDescricao : null,
    teste: Boolean(dados.id?.startsWith("ORDTST")),
  };
}
