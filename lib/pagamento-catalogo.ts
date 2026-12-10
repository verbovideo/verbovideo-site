// Tabela de valores cobrados pelo site via Mercado Pago.
// O servidor calcula o total somente a partir daqui e nunca confia em valores
// enviados pelo navegador. Ao mudar um preço na vitrine (app/page.tsx), mude aqui também.

// Cartão: até 12x. De 1x a 3x sem juros (custo do vendedor); de 4x a 12x os juros ficam com o cliente.
export const PARCELAS_MAXIMAS = 12;
export const PARCELAS_SEM_JUROS = 3;
export const COMBO_MINIMO = 4;
export const COMBO_MAXIMO = 20;

export type PacoteId =
  | "profissional-30"
  | "profissional-60"
  | "combo-4"
  | "animado-30"
  | "animado-60";

type Pacote = {
  titulo: string;
  descricao: string;
  precoUnitario: number;
  combo: boolean;
};

export const pacotesPagamento: Record<PacoteId, Pacote> = {
  "profissional-30": {
    titulo: "Vídeo Personalizado 30s",
    descricao: "Vídeo publicitário de 30 segundos com 1 mascote personalizado",
    precoUnitario: 157,
    combo: false,
  },
  "profissional-60": {
    titulo: "Vídeo Personalizado 60s",
    descricao: "Vídeo publicitário de 60 segundos com 1 mascote personalizado",
    precoUnitario: 257,
    combo: false,
  },
  "combo-4": {
    titulo: "Combo de vídeos de 30s",
    descricao: "Vídeos publicitários de 30 segundos, 1 mascote por vídeo",
    precoUnitario: 100,
    combo: true,
  },
  // Vídeo Animado: feito por código (2D, mão escrevendo, tipográfico, infográfico etc.), sem mascote.
  "animado-30": {
    titulo: "Vídeo Animado 30s",
    descricao: "Vídeo animado de 30 segundos, até 8 cenas, com roteiro e locução",
    precoUnitario: 297,
    combo: false,
  },
  "animado-60": {
    titulo: "Vídeo Animado 60s",
    descricao: "Vídeo animado de 60 segundos, até 15 cenas, com roteiro e locução",
    precoUnitario: 397,
    combo: false,
  },
};

// Formato (proporção) do vídeo, escolhido no checkout. O preço é o mesmo em qualquer formato.
export const formatosDeVideo = {
  vertical: { rotulo: "Vertical 9:16", uso: "Reels, Stories, TikTok e status" },
  horizontal: { rotulo: "Horizontal 16:9", uso: "YouTube, site e TV" },
  quadrado: { rotulo: "Quadrado 1:1", uso: "Feed do Instagram e Facebook" },
  "a-combinar": { rotulo: "A combinar", uso: "Definimos juntos depois do pagamento" },
} as const;

export type FormatoId = keyof typeof formatosDeVideo;

export const FORMATO_PADRAO: FormatoId = "vertical";

function ehFormato(valor: string): valor is FormatoId {
  return Object.prototype.hasOwnProperty.call(formatosDeVideo, valor);
}

export type Pedido = {
  pacote: PacoteId;
  titulo: string;
  descricao: string;
  quantidade: number;
  precoUnitario: number;
  total: number;
  formato: FormatoId;
};

function ehPacote(valor: string): valor is PacoteId {
  return Object.prototype.hasOwnProperty.call(pacotesPagamento, valor);
}

/** Monta o pedido a partir do formulário. Retorna null se algo for inválido. */
export function montarPedido(pacote: unknown, quantidade: unknown, formato?: unknown): Pedido | null {
  if (typeof pacote !== "string" || !ehPacote(pacote)) return null;
  const item = pacotesPagamento[pacote];

  // Sem formato (ex.: página aberta antes da atualização do site) fica "a combinar".
  let formatoEscolhido: FormatoId = "a-combinar";
  if (formato !== undefined && formato !== null) {
    if (typeof formato !== "string" || !ehFormato(formato)) return null;
    formatoEscolhido = formato;
  }

  let qtd = 1;
  if (item.combo) {
    const texto = typeof quantidade === "string" ? quantidade.trim() : "";
    if (!/^\d{1,3}$/.test(texto)) return null;
    qtd = Number(texto);
    if (qtd < COMBO_MINIMO || qtd > COMBO_MAXIMO) return null;
  }

  return {
    pacote,
    titulo: item.combo ? `${item.titulo} (${qtd} vídeos)` : item.titulo,
    descricao: item.descricao,
    quantidade: qtd,
    precoUnitario: item.precoUnitario,
    total: qtd * item.precoUnitario,
    formato: formatoEscolhido,
  };
}

export type WhatsApp = { ddd: string; numero: string; formatado: string };

function soDigitosDoWhatsApp(valor: string) {
  let digitos = valor.replace(/\D/g, "");
  // Aceita o número com o código do Brasil (+55) na frente.
  if (digitos.length > 11 && digitos.startsWith("55")) digitos = digitos.slice(2);
  return digitos;
}

/** Formata enquanto o cliente digita: (83) 99999-9999. */
export function mascararWhatsApp(valor: string) {
  const digitos = soDigitosDoWhatsApp(valor).slice(0, 11);
  if (!digitos) return "";
  if (digitos.length <= 2) return `(${digitos}`;
  const ddd = digitos.slice(0, 2);
  const resto = digitos.slice(2);
  if (resto.length <= 4) return `(${ddd}) ${resto}`;
  const corte = resto.length === 9 ? 5 : 4;
  return `(${ddd}) ${resto.slice(0, corte)}-${resto.slice(corte)}`;
}

/** Valida o WhatsApp com DDD (celular com 9 dígitos ou fixo com 8). */
export function normalizarWhatsApp(valor: unknown): WhatsApp | null {
  if (typeof valor !== "string" || valor.length > 30) return null;
  const digitos = soDigitosDoWhatsApp(valor);
  if (digitos.length !== 10 && digitos.length !== 11) return null;
  const ddd = digitos.slice(0, 2);
  const numero = digitos.slice(2);
  if (!/^[1-9]{2}$/.test(ddd)) return null;
  if (numero.length === 9 ? numero[0] !== "9" : !/^[2-5]/.test(numero)) return null;
  return { ddd, numero, formatado: mascararWhatsApp(digitos) };
}

export function formatarReais(valor: number) {
  return valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: Number.isInteger(valor) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}
