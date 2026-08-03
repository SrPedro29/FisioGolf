import { NextResponse } from "next/server";

import {
  AVAILABILITY_ERROR_STATUS,
  type AvailabilityErrorCode,
  type AvailabilityResponse,
} from "@/lib/api/booking-contract";
import { DEFAULT_SLOT_CONFIG, generateAvailability } from "@/lib/booking/slots";
import { fetchBusyIntervals } from "@/lib/google/calendar";
import { clientIp } from "@/lib/http/request-context";
import { hashForLogs, logger } from "@/lib/logger";
import { rateLimitStore, type RateLimitOptions } from "@/lib/rate-limit";
import { availabilityQuerySchema } from "@/lib/validation/booking";
import { site } from "@/content/site";

/**
 * GET /api/booking/availability?from=AAAA-MM-DD&days=7
 *
 * Devolve os slots livres por dia.
 *
 * PORQUE NÃO VERIFICA A ORIGEM
 *
 * Ao contrário do formulário de contacto, esta rota é de LEITURA e não expõe
 * nada privado: os horários livres de um consultório são, por natureza, públicos
 * — qualquer pessoa os descobriria ligando. Bloquear por origem só quebraria
 * usos legítimos (um widget noutro site, por exemplo) sem proteger nada.
 *
 * O que ela precisa mesmo é de rate limit, porque cada chamada consome quota da
 * API do Google.
 */

export const dynamic = "force-dynamic";

/**
 * Mais permissivo que o do contacto: a interface consulta ao carregar a página e
 * de novo ao avançar semanas, e um utilizador indeciso é um caso normal.
 * Restritivo o suficiente para travar um laço automático.
 */
const AVAILABILITY_RATE_LIMIT: RateLimitOptions = { limit: 40, windowSeconds: 300 };

function fail(
  error: AvailabilityErrorCode,
  extra?: { retryAfterSeconds?: number },
  headers?: HeadersInit,
): NextResponse<AvailabilityResponse> {
  return NextResponse.json<AvailabilityResponse>(
    { ok: false, error, ...extra },
    { status: AVAILABILITY_ERROR_STATUS[error], headers },
  );
}

export async function GET(request: Request): Promise<NextResponse<AvailabilityResponse>> {
  const requestId = crypto.randomUUID();
  const ip = clientIp(request);
  const ipHash = hashForLogs(ip);

  try {
    /* --- Rate limit ------------------------------------------------------- */
    const limit = await rateLimitStore.check(`availability:${ip}`, AVAILABILITY_RATE_LIMIT);
    if (!limit.allowed) {
      logger.warn({ event: "availability-rate-limited", requestId, ipHash });
      return fail(
        "rateLimited",
        { retryAfterSeconds: limit.retryAfterSeconds },
        { "Retry-After": String(limit.retryAfterSeconds) },
      );
    }

    /* --- Parâmetros ------------------------------------------------------- */
    const url = new URL(request.url);
    const parsed = availabilityQuerySchema.safeParse({
      from: url.searchParams.get("from") ?? "",
      days: url.searchParams.get("days") ?? undefined,
    });

    if (!parsed.success) {
      logger.warn({ event: "availability-bad-params", requestId, ipHash });
      return fail("badRequest");
    }

    const { from, days } = parsed.data;

    /* --- Janela a consultar no Google ------------------------------------- */

    /*
     * Pedimos ao Google um intervalo ligeiramente MAIOR do que os dias
     * calculados: um dia antes e um depois.
     *
     * Razão: um compromisso que comece às 23:00 do dia anterior e termine às
     * 00:30 do primeiro dia pedido tem de ser considerado. Se a janela começasse
     * exatamente à meia-noite, esse compromisso ficaria de fora e ofereceríamos
     * um slot já ocupado.
     */
    const windowStart = new Date(`${from}T00:00:00Z`);
    windowStart.setUTCDate(windowStart.getUTCDate() - 1);

    const windowEnd = new Date(`${from}T00:00:00Z`);
    windowEnd.setUTCDate(windowEnd.getUTCDate() + days + 1);

    if (Number.isNaN(windowStart.getTime())) {
      return fail("badRequest");
    }

    let busy;
    try {
      busy = await fetchBusyIntervals(windowStart, windowEnd);
    } catch (error) {
      /*
       * Falha do Google devolve 503 e NÃO uma lista vazia. Uma lista vazia
       * significaria "está tudo livre" e levaria alguém a marcar em cima de uma
       * consulta existente. Preferimos assumir a indisponibilidade.
       */
      logger.error({ event: "availability-calendar-failed", requestId, ipHash, error });
      return fail("calendarUnavailable");
    }

    const availability = generateAvailability(from, days, busy, Date.now());

    logger.info({
      event: "availability-served",
      requestId,
      ipHash,
      days,
      busyCount: busy.length,
      slotCount: availability.reduce((total, day) => total + day.slots.length, 0),
    });

    return NextResponse.json<AvailabilityResponse>({
      ok: true,
      days: availability,
      timeZone: site.timeZone,
      durationMinutes: DEFAULT_SLOT_CONFIG.durationMinutes,
    });
  } catch (error) {
    logger.error({ event: "availability-failed", requestId, ipHash, error });
    return fail("serverError");
  }
}
