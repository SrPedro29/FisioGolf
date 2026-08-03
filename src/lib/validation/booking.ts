import { z } from "zod";

import { SERVICES } from "@/content/services";
import { site } from "@/content/site";

/**
 * SCHEMA DA MARCAÇÃO — partilhado cliente e servidor.
 *
 * Mesma filosofia do formulário de contacto: um só schema, mensagens como
 * chaves de tradução, validação no cliente para resposta imediata e no servidor
 * porque é a única fronteira que conta.
 *
 * DIFERENÇA IMPORTANTE face ao contacto: aqui o telefone é OBRIGATÓRIO. Uma
 * marcação implica um compromisso de agenda dos dois lados, e o fisioterapeuta
 * precisa de conseguir avisar se tiver de remarcar. Um email pode ficar dias
 * por ler; um telefonema não.
 */

export const BOOKING_ERROR_KEYS = [
  "nameTooShort",
  "nameTooLong",
  "emailInvalid",
  "emailTooLong",
  "phoneRequired",
  "phoneInvalid",
  "serviceInvalid",
  "slotRequired",
  "slotInvalid",
  "notesTooLong",
  "consentRequired",
] as const;

export type BookingErrorKey = (typeof BOOKING_ERROR_KEYS)[number];

export const BOOKING_LIMITS = {
  name: { min: 2, max: 80 },
  email: { max: 160 },
  phone: { min: 6, max: 24 },
  notes: { max: 1000 },
} as const;

const PHONE_PATTERN = /^\+?[\d\s()\-.]{6,24}$/;

/** Ids válidos de serviço, derivados de `content/services.ts`. */
const SERVICE_IDS = SERVICES.map((service) => service.id) as [string, ...string[]];

export const bookingSchema = z.object({
  name: z
    .string()
    .trim()
    .min(BOOKING_LIMITS.name.min, "nameTooShort")
    .max(BOOKING_LIMITS.name.max, "nameTooLong"),

  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(BOOKING_LIMITS.email.max, "emailTooLong")
    .pipe(z.email("emailInvalid")),

  phone: z
    .string()
    .trim()
    .min(1, "phoneRequired")
    .max(BOOKING_LIMITS.phone.max, "phoneInvalid")
    .regex(PHONE_PATTERN, "phoneInvalid"),

  /**
   * Serviço pretendido.
   *
   * Validado contra a lista real em vez de aceitar texto livre: assim um
   * pedido fabricado não consegue injetar um "serviço" arbitrário no título do
   * evento do calendário nem no email do fisioterapeuta.
   */
  service: z.enum(SERVICE_IDS, "serviceInvalid"),

  /**
   * Início do slot, em ISO 8601.
   *
   * Aqui só se valida a FORMA. Se o slot continua livre, se cai dentro do
   * horário e se respeita a antecedência mínima é verificado no servidor, contra
   * o calendário real — ver `isSlotStillValid`. O cliente não tem autoridade
   * sobre isso.
   */
  slotStart: z
    .string()
    .min(1, "slotRequired")
    .refine((value) => !Number.isNaN(Date.parse(value)), "slotInvalid"),

  notes: z
    .string()
    .trim()
    .max(BOOKING_LIMITS.notes.max, "notesTooLong")
    .optional()
    .transform((value) => (value === "" ? undefined : value)),

  /**
   * Consentimento explícito. Ainda mais relevante aqui do que no contacto: as
   * notas descrevem queixas, e a própria existência da marcação é informação de
   * saúde — categoria especial do RGPD (art. 9.º).
   */
  consent: z.boolean().refine((value) => value === true, "consentRequired"),

  /**
   * Idioma em que o visitante navegou.
   *
   * Determina a língua dos emails enviados AO DOENTE. Não afeta o que vai para
   * o fisioterapeuta, que é sempre português — ver `PRACTITIONER_LOCALE` na
   * rota de marcação.
   *
   * Tem valor por omissão para que um pedido sem este campo (um cliente antigo,
   * um teste com curl) continue a funcionar em vez de falhar a validação.
   */
  locale: z.enum(["pt", "en"]).default("pt"),
});

export type BookingInput = z.infer<typeof bookingSchema>;

/** Campo-armadilha, fora do schema principal. Ver `contact.ts`. */
export const bookingRequestSchema = bookingSchema.extend({
  website: z.string().max(200).optional(),
});

export type BookingRequest = z.infer<typeof bookingRequestSchema>;

export function isBookingErrorKey(value: unknown): value is BookingErrorKey {
  return typeof value === "string" && (BOOKING_ERROR_KEYS as readonly string[]).includes(value);
}

/* -------------------------------------------------------------------------- */
/* Consulta de disponibilidade                                                 */
/* -------------------------------------------------------------------------- */

/** Horizonte máximo de marcação, vindo de `content/site.ts`. */
export const MAX_ADVANCE_DAYS = site.booking.maxAdvanceDays;

/**
 * Parâmetros do GET de disponibilidade.
 *
 * O `days` é limitado ao horizonte real de marcação — não por causa do cliente,
 * mas do Google: permitir "dá-me 365 dias" transformaria o endpoint num
 * amplificador de custo contra a nossa própria quota, e devolveria dias em que
 * nunca é possível marcar.
 *
 * O limite era 14 e subiu para o horizonte inteiro quando o seletor passou a ser
 * um calendário mensal. Não é uma concessão: uma consulta ao `freeBusy` custa o
 * mesmo a cobrir 14 dias ou 30, e o limite antigo obrigava a TRÊS chamadas ao
 * Google para preencher a mesma grelha. Aumentá-lo reduziu o custo externo.
 */
export const availabilityQuerySchema = z.object({
  /** Primeiro dia, "AAAA-MM-DD" no fuso do consultório. */
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de data inválido"),
  days: z.coerce.number().int().min(1).max(MAX_ADVANCE_DAYS).default(7),
});

export type AvailabilityQuery = z.infer<typeof availabilityQuerySchema>;
