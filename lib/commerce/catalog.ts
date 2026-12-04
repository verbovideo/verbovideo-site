export const TERMS_VERSION = "2026-12-02";
export const ADJUSTMENT_TERMS =
  "Estão inclusas até cinco solicitações de ajustes por vídeo, desde que respeitem o roteiro, os personagens e a proposta originalmente aprovados. Alterações que exijam uma nova produção estarão sujeitas a orçamento adicional.";
export const COMBO_MIN_VIDEOS = 4;
export const plans = {
  "essencial-30": {
    name: "Vídeo Essencial",
    cents: 9900,
    seconds: 30,
    mascots: 0,
  },
  "profissional-30": {
    name: "Vídeo Personalizado",
    cents: 15700,
    seconds: 30,
    mascots: 1,
  },
  "profissional-60": {
    name: "Vídeo Personalizado Plus",
    cents: 25700,
    seconds: 60,
    mascots: 1,
  },
  natal: { name: "Combo de 4 ou mais vídeos", cents: 10000, seconds: 30, mascots: 1 },
} as const;
export type PlanId = keyof typeof plans;
export type Settings = {
  holiday: boolean;
  promotion: boolean;
  promotionStart: string;
  promotionEnd: string;
  dailyCapacity: number;
  firstDeliveryHours: number;
  plusDeliveryHours: number;
  adjustmentHours: number;
  extraMascotCents: number;
  prices: Record<PlanId, number>;
};
export const defaults: Settings = {
  holiday: true,
  promotion: true,
  promotionStart: "2026-12-01T00:00:00-03:00",
  promotionEnd: "2026-12-26T00:00:00-03:00",
  dailyCapacity: 6,
  firstDeliveryHours: 24,
  plusDeliveryHours: 48,
  adjustmentHours: 48,
  extraMascotCents: 5000,
  prices: {
    "essencial-30": 9900,
    "profissional-30": 15700,
    "profissional-60": 25700,
    natal: 10000,
  },
};
export function promotionActive(settings: Settings, now = new Date()) {
  return (
    settings.promotion &&
    now >= new Date(settings.promotionStart) &&
    now < new Date(settings.promotionEnd)
  );
}
export function quote(
  planId: PlanId,
  extras: number[],
  settings: Settings,
  now = new Date(),
) {
  if (!Object.hasOwn(plans, planId)) throw new Error("Plano inválido.");
  if (
    !Array.isArray(extras) ||
    extras.length < 1 ||
    extras.length > 20 ||
    extras.some((n) => !Number.isSafeInteger(n) || n < 0 || n > 10)
  )
    throw new Error("Quantidade inválida.");
  if (
    planId === "natal" &&
    (!promotionActive(settings, now) || extras.length < COMBO_MIN_VIDEOS)
  )
    throw new Error(
      "O combo exige pelo menos quatro vídeos de 30 segundos durante a promoção.",
    );
  if (planId === "essencial-30")
    throw new Error(
      "O Vídeo Essencial não está disponível para novas contratações. Escolha um vídeo personalizado.",
    );
  const plan = plans[planId];
  const unitCents = settings.prices[planId];
  const lines = extras.map((extra) => ({
    ...plan,
    extra,
    unitCents,
    totalCents: unitCents + extra * settings.extraMascotCents,
  }));
  return {
    planId,
    quantity: extras.length,
    currency: "BRL",
    lines,
    totalCents: lines.reduce((sum, line) => sum + line.totalCents, 0),
    hours:
      plan.seconds === 30
        ? settings.firstDeliveryHours
        : settings.plusDeliveryHours,
  };
}
export const money = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const statuses = [
  "briefing_received",
  "awaiting_concept",
  "in_production",
  "awaiting_approval",
  "changes_requested",
  "changes_in_progress",
  "approved",
  "finalized",
] as const;
export const statusLabels: Record<string, string> = {
  briefing_received: "Briefing recebido",
  awaiting_concept: "Aguardando aprovação do roteiro ou mascote",
  in_production: "Em produção",
  awaiting_approval: "Vídeo pronto — aguardando aprovação",
  changes_requested: "Ajustes solicitados",
  changes_in_progress: "Ajustes em andamento",
  approved: "Vídeo aprovado",
  finalized: "Finalizado e disponível para download",
  pending: "Aguardando pagamento",
  approved_payment: "Pagamento confirmado",
  rejected: "Pagamento recusado",
  canceled: "Pagamento cancelado",
  refunded: "Pagamento reembolsado",
  partially_refunded: "Reembolso parcial",
  charged_back: "Pagamento contestado",
  review: "Em análise",
};
