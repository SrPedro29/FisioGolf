import { NextResponse } from "next/server";
import { getTranslations } from "next-intl/server";

import {
  BOOKING_ERROR_STATUS,
  type BookingApiErrorCode,
  type BookingResponse,
} from "@/lib/api/booking-contract";
import { DEFAULT_SLOT_CONFIG, isSlotStillValid } from "@/lib/booking/slots";
import {
  EVENT_COLOR,
  buildEventDescription,
  buildEventSummary,
  toExtendedProperties,
} from "@/lib/booking/event-content";
import { createBookingToken } from "@/lib/booking/token";
import { SERVICES } from "@/content/services";
import { site } from "@/content/site";
import { sendBookingEmails } from "@/lib/email/send-booking";
import { createTentativeEvent, deleteEvent, fetchBusyIntervals } from "@/lib/google/calendar";
import { env } from "@/lib/env";
import { clientIp, isTrustedOrigin } from "@/lib/http/request-context";
import { hashForLogs, logger } from "@/lib/logger";
import { rateLimitStore, type RateLimitOptions } from "@/lib/rate-limit";
import { normalizeMultiline, toEmailHeaderValue } from "@/lib/sanitize";
import {
  bookingRequestSchema,
  isBookingErrorKey,
  type BookingErrorKey,
} from "@/lib/validation/booking";

/**
 * POST /api/booking
 *
 * Cria um pedido de marcação: evento "tentative" no Google Calendar + emails.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * A CORRIDA, E O QUE FAZEMOS QUANTO A ELA
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Entre o momento em que o visitante VÊ um slot livre e o momento em que
 * SUBMETE podem passar minutos. Nesse intervalo, outra pessoa — ou o próprio
 * fisioterapeuta, marcando algo diretamente no telemóvel — pode ocupar o
 * horário.
 *
 * A defesa é reconsultar o `freeBusy` imediatamente antes de criar o evento,
 * com os dados frescos. Isso reduz a janela de risco de "minutos" para
 * "milissegundos".
 *
 * NÃO A ELIMINA. Continua a ser teoricamente possível que dois pedidos passem a
 * verificação em simultâneo e ambos criem evento. A API do Google Calendar não
 * oferece criação condicional ("cria só se continuar livre"), e não há
 * transação a que recorrer.
 *
 * Aceitamos esse resíduo conscientemente, por três razões:
 *   - o volume de um consultório individual torna a coincidência improvável;
 *   - os eventos ficam como PEDIDO PENDENTE e passam por confirmação humana,
 *     que apanharia a duplicação antes de qualquer doente ser afetado;
 *   - a alternativa — uma base de dados com bloqueio a sério — traz
 *     infraestrutura desproporcionada para o problema.
 *
 * Quando existir base de dados (ver "Melhorias futuras" no README), o caminho é
 * gravar a marcação numa transação com restrição de unicidade sobre o instante,
 * e só depois espelhar no Calendar.
 */

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16 * 1024;

/**
 * Idioma de TUDO o que o fisioterapeuta vê.
 *
 * O visitante pode estar a navegar em inglês, mas o evento no calendário e o
 * email de notificação são ferramentas de trabalho de quem gere o consultório —
 * e devem estar sempre na mesma língua, para serem lidos de relance sem
 * traduzir mentalmente. Um dia de trabalho com metade dos eventos em inglês e
 * metade em português é uma fonte de erro desnecessária.
 *
 * Note-se que isto é independente do idioma do RECIBO enviado ao doente, que
 * deve seguir a língua em que ele navegou.
 */
const PRACTITIONER_LOCALE = "pt";

/**
 * Mais apertado que o do contacto: uma marcação bloqueia agenda real e gera
 * dois emails. Três tentativas em meia hora cobre quem se enganou na data.
 */
const BOOKING_RATE_LIMIT: RateLimitOptions = { limit: 3, windowSeconds: 1800 };

function fail(
  error: BookingApiErrorCode,
  extra?: Omit<Extract<BookingResponse, { ok: false }>, "ok" | "error">,
  headers?: HeadersInit,
): NextResponse<BookingResponse> {
  return NextResponse.json<BookingResponse>(
    { ok: false, error, ...extra },
    { status: BOOKING_ERROR_STATUS[error], headers },
  );
}

export async function POST(request: Request): Promise<NextResponse<BookingResponse>> {
  const requestId = crypto.randomUUID();
  const ip = clientIp(request);
  const ipHash = hashForLogs(ip);

  /* Guardado fora do try para a compensação poder usá-lo no catch. */
  let createdEventId: string | null = null;

  try {
    /* --- 1..4. Defesas baratas, mesma ordem do contacto ------------------- */
    if (!(request.headers.get("content-type") ?? "").includes("application/json")) {
      return fail("badRequest");
    }
    if (!isTrustedOrigin(request)) {
      logger.warn({ event: "booking-untrusted-origin", requestId, ipHash });
      return fail("badRequest");
    }

    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return fail("payloadTooLarge");

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch {
      return fail("badRequest");
    }

    /* --- 5. Rate limit ---------------------------------------------------- */
    const limit = await rateLimitStore.check(`booking:${ip}`, BOOKING_RATE_LIMIT);
    if (!limit.allowed) {
      logger.warn({ event: "booking-rate-limited", requestId, ipHash });
      return fail(
        "rateLimited",
        { retryAfterSeconds: limit.retryAfterSeconds },
        { "Retry-After": String(limit.retryAfterSeconds) },
      );
    }

    /* --- 6. Validação ----------------------------------------------------- */
    const result = bookingRequestSchema.safeParse(parsedJson);
    if (!result.success) {
      const fieldErrors: Partial<Record<string, BookingErrorKey>> = {};
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (typeof field === "string" && !fieldErrors[field] && isBookingErrorKey(issue.message)) {
          fieldErrors[field] = issue.message;
        }
      }
      logger.warn({
        event: "booking-validation-failed",
        requestId,
        ipHash,
        fields: Object.keys(fieldErrors),
      });
      return fail("validation", { fieldErrors });
    }

    const { website, ...input } = result.data;

    /* --- 7. Honeypot: sucesso silencioso ---------------------------------- */
    if (website && website.length > 0) {
      logger.warn({ event: "booking-honeypot-triggered", requestId, ipHash });
      /*
       * Devolvemos sucesso com uma referência falsa, para o bot não distinguir
       * este caso de uma marcação real. Nada foi criado no calendário.
       */
      return NextResponse.json<BookingResponse>({
        ok: true,
        booking: { start: input.slotStart, end: input.slotStart, reference: "—" },
      });
    }

    /* --- 8. Revalidação do slot contra o calendário REAL ------------------ */

    const slotStartMs = Date.parse(input.slotStart);
    const durationMs = DEFAULT_SLOT_CONFIG.durationMinutes * 60 * 1000;

    /*
     * Janela estreita à volta do slot: só precisamos de saber se ESTE horário
     * está livre, e um pedido pequeno ao Google é mais rápido e mais barato.
     * A folga de um dia para cada lado cobre compromissos que atravessem a
     * meia-noite.
     */
    const windowStart = new Date(slotStartMs - 24 * 60 * 60 * 1000);
    const windowEnd = new Date(slotStartMs + 24 * 60 * 60 * 1000);

    let busy;
    try {
      busy = await fetchBusyIntervals(windowStart, windowEnd);
    } catch (error) {
      logger.error({ event: "booking-calendar-read-failed", requestId, ipHash, error });
      return fail("calendarUnavailable");
    }

    /*
     * `isSlotStillValid` faz mais do que verificar sobreposição: reconstrói os
     * slots legítimos daquele dia e confirma que o instante pedido é um deles.
     * Isso rejeita de uma só vez horários fora do horário de funcionamento,
     * desalinhados da grelha, em dias fechados, no passado, ou dentro da
     * antecedência mínima — sem confiar em nada que o cliente tenha enviado.
     */
    if (!isSlotStillValid(input.slotStart, busy, Date.now())) {
      logger.info({ event: "booking-slot-taken", requestId, ipHash });
      return fail("slotTaken");
    }

    /* --- 9. Criar o evento ------------------------------------------------ */

    const service = SERVICES.find((entry) => entry.id === input.service);
    const safeName = toEmailHeaderValue(input.name, 80);
    const safeNotes = input.notes ? normalizeMultiline(input.notes) : undefined;

    /*
     * Nome legível do serviço, sempre em português.
     *
     * Antes escrevíamos o id cru ("swingAssessment") no evento e no email — um
     * identificador de programador, inútil para quem lê a agenda de manhã. As
     * traduções já existem; basta pedi-las com o idioma fixo em vez do idioma
     * do visitante.
     */
    const tServices = await getTranslations({
      locale: PRACTITIONER_LOCALE,
      namespace: "services.items",
    });
    const serviceLabel = tServices(`${input.service}.title`);

    const startIso = new Date(slotStartMs).toISOString();
    const endIso = new Date(slotStartMs + durationMs).toISOString();

    let event;
    try {
      event = await createTentativeEvent({
        summary: buildEventSummary(safeName, "pending"),
        colorId: EVENT_COLOR.pending,
        /*
         * Metadados estruturados, invisíveis na interface. É daqui que o fluxo
         * de confirmação lê os dados do doente — incluindo o IDIOMA, que a
         * descrição não continha e cuja falta fazia a confirmação sair sempre
         * em português.
         */
        privateProperties: toExtendedProperties({
          state: "pending",
          patientName: safeName,
          patientEmail: input.email,
          patientPhone: input.phone,
          serviceId: input.service,
          serviceLabel,
          locale: input.locale,
          patientNotes: safeNotes,
        }),
        /*
         * Os contactos vão na descrição porque uma Service Account não pode
         * adicionar participantes ao evento — ver a nota em google/calendar.ts.
         * Na prática é melhor assim: o fisioterapeuta vê tudo num sítio ao abrir
         * o evento no telemóvel.
         *
         * A descrição é HTML, não texto simples.
         *
         * O campo `description` do Google Calendar é renderizado como HTML, e
         * quebras de linha (`\n`) são ignoradas — a primeira versão produzia um
         * parágrafo único e ilegível com tudo colado. É preciso `<br>`.
         *
         * O HTML suportado é limitado: <b>, <i>, <u>, <a>, <br>, <ul>, <li>.
         * Nada de <div>, classes ou estilos.
         */
        description: buildEventDescription(
          {
            name: safeName,
            email: input.email,
            phone: input.phone,
            serviceLabel,
            durationMinutes: service?.durationMinutes,
            notes: safeNotes,
          },
          "pending",
        ),
        startIso,
        endIso,
        timeZone: site.timeZone,
      });
      createdEventId = event.id;
    } catch (error) {
      logger.error({ event: "booking-calendar-write-failed", requestId, ipHash, error });
      return fail("calendarUnavailable");
    }

    /* --- 10. Emails ------------------------------------------------------- */

    /*
     * A referência é derivada do id do evento e calculada AQUI, uma só vez. Foi
     * um bug real: durante um curto período, a rota e o email calculavam-na de
     * formas diferentes, e o doente via uma no ecrã e outra no email.
     */
    const reference = event.id.slice(0, 8).toUpperCase();

    /*
     * Link assinado para o fisioterapeuta confirmar ou recusar.
     *
     * Usa o URL público do site, e não o Host do pedido: o email vai ser aberto
     * noutro dispositivo, noutro dia, e um link para `localhost:3000` seria
     * inútil. Ver NEXT_PUBLIC_SITE_URL.
     */
    const manageUrl = `${env.NEXT_PUBLIC_SITE_URL}/gestao-marcacao?token=${encodeURIComponent(
      createBookingToken(event.id),
    )}`;

    try {
      await sendBookingEmails(
        {
          ...input,
          name: safeName,
          notes: safeNotes,
          startIso,
          endIso,
          reference,
          /* Nome legível em vez do id — ver a nota acima. */
          serviceLabel,
          manageUrl,
        },
        { requestId },
      );
    } catch (error) {
      /*
       * COMPENSAÇÃO: o evento foi criado mas a notificação falhou. Se
       * deixássemos ficar, o slot ficaria bloqueado por uma marcação que o
       * fisioterapeuta nunca vai saber que existe — e o doente também não
       * receberia confirmação. Um bloqueio fantasma que ninguém reclama.
       *
       * Apagamos o evento e devolvemos erro, para o visitante poder tentar de
       * novo. Estado consistente vale mais que uma marcação a meio.
       */
      logger.error({ event: "booking-email-failed", requestId, ipHash, error });

      try {
        await deleteEvent(createdEventId);
        logger.info({ event: "booking-rolled-back", requestId, eventId: createdEventId });
      } catch (rollbackError) {
        /*
         * A compensação também falhou. Aqui não há nada a fazer
         * automaticamente — registamos com destaque para intervenção manual.
         */
        logger.error({
          event: "booking-rollback-failed",
          requestId,
          eventId: createdEventId,
          error: rollbackError,
        });
      }

      return fail("emailFailed");
    }

    logger.info({ event: "booking-created", requestId, ipHash, eventId: event.id });

    return NextResponse.json<BookingResponse>({
      ok: true,
      booking: { start: startIso, end: endIso, reference },
    });
  } catch (error) {
    logger.error({ event: "booking-failed", requestId, ipHash, error });
    return fail("serverError");
  }
}

export async function GET(): Promise<NextResponse> {
  return NextResponse.json(
    { ok: false, error: "badRequest" },
    { status: 405, headers: { Allow: "POST" } },
  );
}
