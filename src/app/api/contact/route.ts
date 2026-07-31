import { NextResponse } from "next/server";

import {
  CONTACT_ERROR_STATUS,
  type ContactApiErrorCode,
  type ContactApiResponse,
} from "@/lib/api/contact-contract";
import { sendContactEmails } from "@/lib/email/send-contact";
import { clientIp, isTrustedOrigin } from "@/lib/http/request-context";
import { hashForLogs, logger } from "@/lib/logger";
import { CONTACT_RATE_LIMIT, rateLimitStore } from "@/lib/rate-limit";
import {
  contactRequestSchema,
  isContactErrorKey,
  type ContactErrorKey,
} from "@/lib/validation/contact";

/**
 * POST /api/contact
 *
 * ORDEM DAS DEFESAS — é deliberada, da mais barata para a mais cara:
 *
 *   1. Content-Type          rejeita sem ler o corpo
 *   2. Origem                rejeita sem ler o corpo
 *   3. Tamanho do corpo      lê como texto, mede, só depois parseia
 *   4. JSON válido
 *   5. Rate limit            antes da validação: um atacante em laço não
 *                            merece o custo de correr o Zod
 *   6. Validação Zod
 *   7. Honeypot              depois de validar, para o registo ter contexto
 *   8. Envio de email        a única operação que custa dinheiro
 *
 * Não há armadilha de tempo — ver a nota em `lib/validation/contact.ts` sobre
 * porque foi removida.
 *
 * Inverter esta ordem — validar antes de limitar, por exemplo — deixaria um
 * atacante consumir CPU à vontade. Cada camada só deixa passar para a seguinte o
 * que já pagou a anterior.
 */

/** Nunca cachear: é uma mutação. */
export const dynamic = "force-dynamic";

/** 16 kB. A mensagem tem máximo de 2000 caracteres; isto é folga generosa. */
const MAX_BODY_BYTES = 16 * 1024;

function fail(
  error: ContactApiErrorCode,
  extra?: Omit<Extract<ContactApiResponse, { ok: false }>, "ok" | "error">,
  headers?: HeadersInit,
): NextResponse<ContactApiResponse> {
  return NextResponse.json<ContactApiResponse>(
    { ok: false, error, ...extra },
    { status: CONTACT_ERROR_STATUS[error], headers },
  );
}

function succeed(): NextResponse<ContactApiResponse> {
  return NextResponse.json<ContactApiResponse>({ ok: true }, { status: 200 });
}

export async function POST(request: Request): Promise<NextResponse<ContactApiResponse>> {
  /*
   * Identificador do pedido para correlacionar as linhas de log entre si.
   * `crypto.randomUUID` está disponível no runtime do Next sem imports.
   */
  const requestId = crypto.randomUUID();
  const ip = clientIp(request);
  /* Nunca registamos o IP em claro — ver a nota de privacidade em logger.ts. */
  const ipHash = hashForLogs(ip);

  try {
    /* --- 1. Content-Type ------------------------------------------------- */
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      /*
       * Além de higiene, isto fecha um vetor: um <form> HTML noutro site só
       * consegue enviar urlencoded ou multipart. Para enviar JSON cross-origin
       * o browser é obrigado a fazer preflight CORS, ao qual não respondemos.
       */
      logger.warn({ event: "contact-bad-content-type", requestId, ipHash });
      return fail("badRequest");
    }

    /* --- 2. Origem -------------------------------------------------------- */
    if (!isTrustedOrigin(request)) {
      logger.warn({
        event: "contact-untrusted-origin",
        requestId,
        ipHash,
        origin: request.headers.get("origin") ?? "(nenhuma)",
      });
      return fail("badRequest");
    }

    /* --- 3. Tamanho do corpo ---------------------------------------------- */
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) {
      logger.warn({ event: "contact-payload-too-large", requestId, ipHash, bytes: raw.length });
      return fail("payloadTooLarge");
    }

    /* --- 4. JSON ---------------------------------------------------------- */
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch {
      logger.warn({ event: "contact-invalid-json", requestId, ipHash });
      return fail("badRequest");
    }

    /* --- 5. Rate limit ---------------------------------------------------- */
    const limit = await rateLimitStore.check(`contact:${ip}`, CONTACT_RATE_LIMIT);
    if (!limit.allowed) {
      logger.warn({
        event: "contact-rate-limited",
        requestId,
        ipHash,
        retryAfterSeconds: limit.retryAfterSeconds,
      });
      return fail(
        "rateLimited",
        { retryAfterSeconds: limit.retryAfterSeconds },
        /* `Retry-After` é o header padrão do 429 — clientes automáticos leem-no. */
        { "Retry-After": String(limit.retryAfterSeconds) },
      );
    }

    /* --- 6. Validação ----------------------------------------------------- */
    const result = contactRequestSchema.safeParse(parsedJson);
    if (!result.success) {
      /*
       * Devolvemos as chaves de erro por campo para o formulário voltar a
       * marcar os campos errados — necessário se a validação do cliente foi
       * contornada. Só passam chaves reconhecidas: uma mensagem inesperada do
       * Zod nunca é reenviada tal e qual ao cliente.
       */
      /*
       * Tipado com a união fechada, não com `string`: assim o TypeScript
       * garante que só chaves reconhecidas saem na resposta — e não apenas
       * porque o `isContactErrorKey` abaixo o verifica em runtime.
       */
      const fieldErrors: Partial<Record<string, ContactErrorKey>> = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (typeof field === "string" && !fieldErrors[field] && isContactErrorKey(issue.message)) {
          fieldErrors[field] = issue.message;
        }
      }

      logger.warn({
        event: "contact-validation-failed",
        requestId,
        ipHash,
        /* Só os NOMES dos campos, nunca os valores. */
        fields: Object.keys(fieldErrors),
      });

      return fail("validation", { fieldErrors });
    }

    const { website, ...input } = result.data;

    /* --- 7. Anti-spam ----------------------------------------------------- */

    /*
     * HONEYPOT — bloqueia, mas responde 200.
     *
     * O campo está escondido; um humano nunca lhe toca. Preenchido, é bot com
     * certeza prática. Respondemos com sucesso de propósito: um bot que receba
     * erro aprende que foi detetado e ajusta-se. Um bot que receba sucesso
     * continua a desperdiçar tempo contra um endpoint que descarta tudo.
     */
    if (website && website.length > 0) {
      logger.warn({ event: "contact-honeypot-triggered", requestId, ipHash });
      return succeed();
    }

    /* --- 8. Envio --------------------------------------------------------- */
    const sent = await sendContactEmails(input, { requestId });

    logger.info({
      event: "contact-submitted",
      requestId,
      ipHash,
      receiptSent: sent.receiptSent,
      remaining: limit.remaining,
    });

    return succeed();
  } catch (error) {
    /*
     * Uma falha aqui é do Resend ou de configuração em falta. Registamos o
     * detalhe do lado do servidor, mas o cliente recebe apenas um código — a
     * mensagem de erro pode conter nomes de variáveis de ambiente e detalhes de
     * infraestrutura que não devem sair para fora.
     */
    logger.error({ event: "contact-send-failed", requestId, ipHash, error });
    return fail("emailFailed");
  }
}

/**
 * Qualquer outro método recebe 405 com o header `Allow`, como manda o HTTP.
 * Sem isto, um GET a esta rota devolveria um 404 confuso.
 */
export async function GET(): Promise<NextResponse> {
  return NextResponse.json(
    { ok: false, error: "badRequest" },
    { status: 405, headers: { Allow: "POST" } },
  );
}
