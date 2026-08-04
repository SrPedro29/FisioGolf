import type { ContactErrorKey } from "@/lib/validation/contact";

/**
 * CONTRATO DA API DE CONTACTO.
 *
 * Partilhado pelo Route Handler e pelo formulário. Sem isto, o cliente teria de
 * adivinhar a forma da resposta e um `error` renomeado no servidor só apareceria
 * como um `undefined` em produção. Com o contrato tipado, essa divergência é
 * erro de compilação.
 *
 * Os erros são CÓDIGOS, não frases — pela mesma razão do schema: a resposta tem
 * de servir os dois idiomas, e quem apresenta traduz.
 */

export const CONTACT_API_ERRORS = [
  /** Falhou a validação Zod. Vem acompanhado de `fieldErrors`. */
  "validation",
  /** Excedeu o rate limit. Vem acompanhado de `retryAfterSeconds`. */
  "rateLimited",
  /** Origem não autorizada, ou Content-Type errado. */
  "badRequest",
  /** Corpo do pedido demasiado grande. */
  "payloadTooLarge",
  /** O envio de email falhou (Resend em baixo, domínio não verificado, ...). */
  "emailFailed",
  /** Qualquer outra falha inesperada. */
  "serverError",
] as const;

export type ContactApiErrorCode = (typeof CONTACT_API_ERRORS)[number];

export interface ContactApiSuccess {
  ok: true;
}

export interface ContactApiFailure {
  ok: false;
  error: ContactApiErrorCode;
  /**
   * Erros por campo, como chaves de tradução. Só presente em "validation".
   * Permite ao formulário voltar a marcar os campos errados mesmo que a
   * validação do cliente tenha sido contornada.
   */
  fieldErrors?: Partial<Record<string, ContactErrorKey>>;
  /** Só presente em "rateLimited". */
  retryAfterSeconds?: number;
}

export type ContactApiResponse = ContactApiSuccess | ContactApiFailure;

/** Códigos HTTP associados a cada erro. Uma só fonte de verdade. */
export const CONTACT_ERROR_STATUS: Record<ContactApiErrorCode, number> = {
  validation: 422,
  rateLimited: 429,
  badRequest: 400,
  payloadTooLarge: 413,
  emailFailed: 502,
  serverError: 500,
};
