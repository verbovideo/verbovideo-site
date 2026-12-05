// Tabela de valores cobrados pelo site via Mercado Pago.
// O servidor calcula o total somente a partir daqui e nunca confia em valores
// enviados pelo navegador. Ao mudar um preço na vitrine (app/page.tsx), mude aqui também.

// Cartão: até 12x. De 1x a 3x sem juros (custo do vendedor); de 4x a 12x os juros ficam com o cliente.
export const PARCELAS_MAXIMAS = 12;
export const PARCELAS_SEM_JUROS = 3;
export const COMBO_MINIMO = 4;
export const COMBO_MAXIMO = 20;

export type PacoteId = "profissional-30" | "profissional-60" | "combo-4";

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
};

export type Pedido = {
  pacote: PacoteId;
  titulo: string;
  descricao: string;
  quantidade: number;
  precoUnitario: number;
  total: number;
};

function ehPacote(valor: string): valor is PacoteId {
  return Object.prototype.hasOwnProperty.call(pacotesPagamento, valor);
}

/** Monta o pedido a partir do formulário. Retorna null se algo for inválido. */
export function montarPedido(pacote: unknown, quantidade: unknown): Pedido | null {
  if (typeof pacote !== "string" || !ehPacote(pacote)) return null;
  const item = pacotesPagamento[pacote];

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
  };
}

export function formatarReais(valor: number) {
  return valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: Number.isInteger(valor) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}
