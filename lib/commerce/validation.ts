import { z } from "zod";
import { TERMS_VERSION } from "./catalog";
const text = (max = 3000) => z.string().trim().max(max);
export const briefingSchema = z
  .object({
    segment: text(200).default(""),
    description: text().min(10),
    requiredInfo: text().default(""),
    products: text().default(""),
    businessContact: text(500).default(""),
    notes: text().default(""),
  })
  .strict();
export const productionSchema = z
  .object({
    planId: z.enum([
      "essencial-30",
      "profissional-30",
      "profissional-60",
      "natal",
    ]),
    extras: z.array(z.number().int().min(0).max(10)).min(1).max(20),
  })
  .strict();
export const orderSchema = productionSchema
  .extend({
    customer: z
      .object({
        name: text(150).min(2),
        company: text(150).min(2),
        email: z.email().max(254),
        whatsapp: z.string().regex(/^\+?[\d\s()-]{10,20}$/),
      })
      .strict(),
    briefings: z.array(briefingSchema).min(1).max(20),
    accepted: z.literal(true),
    termsVersion: z.literal(TERMS_VERSION),
    expectedTotal: z.number().int().positive(),
    expectedDay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    attribution: z.record(z.string(), text(300)).default({}),
  })
  .strict()
  .refine(
    (x) => x.extras.length === x.briefings.length,
    "Informe um briefing para cada vídeo.",
  );
export const settingsSchema = z
  .object({
    holiday: z.boolean(),
    promotion: z.boolean(),
    promotionStart: z.iso.datetime({ offset: true }),
    promotionEnd: z.iso.datetime({ offset: true }),
    dailyCapacity: z.number().int().min(0).max(100),
    firstDeliveryHours: z.number().int().min(24).max(720),
    plusDeliveryHours: z.number().int().min(24).max(720),
    adjustmentHours: z.number().int().min(1).max(720),
    extraMascotCents: z.number().int().min(0).max(100000),
    prices: z
      .object({
        "essencial-30": z.number().int().positive().max(1000000),
        "profissional-30": z.number().int().positive().max(1000000),
        "profissional-60": z.number().int().positive().max(1000000),
        natal: z.number().int().positive().max(1000000),
      })
      .strict(),
  })
  .strict()
  .refine(
    (x) => new Date(x.promotionEnd) > new Date(x.promotionStart),
    "Validade inválida.",
  );
export function campaign(input: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(input).filter(([key]) =>
      [
        "utm_source",
        "utm_medium",
        "utm_campaign",
        "utm_content",
        "utm_term",
        "gclid",
        "fbclid",
      ].includes(key),
    ),
  );
}
