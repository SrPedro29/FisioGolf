import type { DayAvailability } from "@/lib/booking/slots";
import type { BookingErrorKey } from "@/lib/validation/booking";

/**
 * CONTRATO DAS ROTAS DE AGENDAMENTO.
 *
 * Partilhado pelos Route Handlers e pela interface. Um campo renomeado no
 * servidor passa a ser erro de compilação no cliente, em vez de um `undefined`
 * silencioso em produção.
 */

/* -------------------------------------------------------------------------- */
/* GET /api/booking/availability                                               */
/* -------------------------------------------------------------------------- */

export const AVAILABILITY_ERRORS = [
  "badRequest",
  "rateLimited",
  /** O Google recusou ou está inacessível. */
  "calendarUnavailable",
  "serverError",
] as const;

export type AvailabilityErrorCode = (typeof AVAILABILITY_ERRORS)[number];

export interface AvailabilitySuccess {
  ok: true;
  days: DayAvailability[];
  /** Fuso em que as horas são apresentadas. O cliente mostra-o ao utilizador. */
  timeZone: string;
  durationMinutes: number;
}

export interface AvailabilityFailure {
  ok: false;
  error: AvailabilityErrorCode;
  retryAfterSeconds?: number;
}

export type AvailabilityResponse = AvailabilitySuccess | AvailabilityFailure;

/* -------------------------------------------------------------------------- */
/* POST /api/booking                                                           */
/* -------------------------------------------------------------------------- */

export const BOOKING_API_ERRORS = [
  "validation",
  "rateLimited",
  "badRequest",
  "payloadTooLarge",
  /**
   * O slot deixou de estar livre entre o momento em que o cliente o viu e o
   * momento em que submeteu. É o erro mais interessante desta rota — ver a nota
   * sobre corrida em `api/booking/route.ts`.
   */
  "slotTaken",
  "calendarUnavailable",
  /** O evento foi criado mas o email falhou. A marcação existe. */
  "emailFailed",
  "serverError",
] as const;

export type BookingApiErrorCode = (typeof BOOKING_API_ERRORS)[number];

export interface BookingSuccess {
  ok: true;
  booking: {
    /** ISO do início, tal como ficou registado. */
    start: string;
    end: string;
    /**
     * Referência curta para o doente mencionar ao telefone. Derivada do id do
     * evento — não é um segredo, apenas um identificador legível.
     */
    reference: string;
  };
}

export interface BookingFailure {
  ok: false;
  error: BookingApiErrorCode;
  fieldErrors?: Partial<Record<string, BookingErrorKey>>;
  retryAfterSeconds?: number;
}

export type BookingResponse = BookingSuccess | BookingFailure;

/** Códigos HTTP. Uma só fonte de verdade para as duas rotas. */
export const AVAILABILITY_ERROR_STATUS: Record<AvailabilityErrorCode, number> = {
  badRequest: 400,
  rateLimited: 429,
  calendarUnavailable: 503,
  serverError: 500,
};

export const BOOKING_ERROR_STATUS: Record<BookingApiErrorCode, number> = {
  validation: 422,
  rateLimited: 429,
  badRequest: 400,
  payloadTooLarge: 413,
  /* 409 Conflict é exatamente a semântica de "outra pessoa chegou primeiro". */
  slotTaken: 409,
  calendarUnavailable: 503,
  emailFailed: 502,
  serverError: 500,
};
