import { TZDate } from "@date-fns/tz";

import { site } from "@/content/site";

/**
 * MOTOR DE SLOTS — o núcleo lógico do agendamento.
 *
 * Deliberadamente puro: recebe tudo o que precisa por argumento e não faz um
 * único pedido de rede. Consequência prática — é testável sem tocar no Google, e
 * é por isso que existe `scripts/check-slots.mjs`.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * O PROBLEMA DO FUSO HORÁRIO, QUE É ONDE ISTO COSTUMA FALHAR
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * O horário do consultório é HORA DE PAREDE: "abre às 09:00" quer dizer o que o
 * relógio na parede mostra, em Lisboa. Um instante no tempo (o que o Google
 * Calendar guarda) é outra coisa.
 *
 * A conversão entre os dois muda ao longo do ano:
 *
 *     09:00 em Lisboa a 15 de janeiro  =  09:00 UTC   (inverno, UTC+0)
 *     09:00 em Lisboa a 15 de julho    =  08:00 UTC   (verão,  UTC+1)
 *
 * A abordagem ingénua — pegar na meia-noite do dia e somar milissegundos — parte
 * exatamente nas semanas de mudança de hora, e produz slots com uma hora de
 * desvio. Um doente aparece às 10:00 para uma consulta marcada às 09:00.
 *
 * A defesa aqui: CADA slot é construído a partir da sua própria hora de parede,
 * com `new TZDate(ano, mês, dia, hora, minuto, fuso)`. Nunca somamos
 * milissegundos a uma data para obter o slot seguinte. Assim a mudança de hora
 * é tratada pela biblioteca de fusos, que conhece as regras, em vez de por
 * aritmética que não as conhece.
 *
 * As comparações (está ocupado? é cedo demais?) usam timestamps, porque aí
 * queremos mesmo instantes absolutos — é a comparação certa para "isto sobrepõe
 * aquilo".
 */

/** Intervalo ocupado, tal como o Google Calendar o devolve. */
export interface BusyInterval {
  /** Instante de início, em ms desde a época. */
  start: number;
  end: number;
}

export interface Slot {
  /** Início do slot, em ISO 8601 com desvio (ex.: "2026-08-14T09:00:00+01:00"). */
  start: string;
  end: string;
  /** Hora de parede formatada para apresentação, ex.: "09:00". */
  label: string;
}

export interface DayAvailability {
  /** Data em formato "AAAA-MM-DD", no fuso do consultório. */
  date: string;
  slots: Slot[];
}

export interface SlotConfig {
  durationMinutes: number;
  slotIntervalMinutes: number;
  minLeadHours: number;
  bufferMinutes: number;
  timeZone: string;
}

/** Configuração vinda de `content/site.ts`. Um sítio só para a alterar. */
export const DEFAULT_SLOT_CONFIG: SlotConfig = {
  durationMinutes: site.sessionDurationMinutes,
  slotIntervalMinutes: site.booking.slotIntervalMinutes,
  minLeadHours: site.booking.minLeadHours,
  bufferMinutes: site.booking.bufferMinutes,
  timeZone: site.timeZone,
};

/* -------------------------------------------------------------------------- */
/* Utilitários de data                                                         */
/* -------------------------------------------------------------------------- */

/** "09:30" -> 570 (minutos desde a meia-noite). */
function toMinutes(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/** 570 -> "09:30" */
function toLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return `${String(hours).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/**
 * Dia da semana ISO (1 = segunda ... 7 = domingo) de uma data, no fuso indicado.
 *
 * O `getDay()` do JavaScript devolve 0 para domingo; a norma ISO — que é a que
 * `site.openingHours` usa — põe o domingo em 7. Esta conversão isolada evita
 * que o erro clássico de um dia se espalhe pelo código.
 */
function isoWeekday(date: TZDate): number {
  const day = date.getDay();
  return day === 0 ? 7 : day;
}

/** Formata uma data como "AAAA-MM-DD" na hora de parede do fuso. */
export function toDateKey(date: TZDate): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

/** Converte "AAAA-MM-DD" em ano/mês/dia numéricos. Devolve null se inválido. */
function parseDateKey(dateKey: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  return { year, month, day };
}

/**
 * Constrói o instante correspondente a uma hora de parede num dia e fuso.
 *
 * É a única função que faz esta conversão. Toda a correção de fuso deste módulo
 * depende dela.
 */
function wallClockInstant(
  dateKey: string,
  minutesFromMidnight: number,
  timeZone: string,
): TZDate | null {
  const parts = parseDateKey(dateKey);
  if (!parts) return null;

  const date = new TZDate(
    parts.year,
    parts.month - 1,
    parts.day,
    Math.floor(minutesFromMidnight / 60),
    minutesFromMidnight % 60,
    0,
    0,
    timeZone,
  );

  /*
   * Guarda contra datas inexistentes ("2026-02-31") — o construtor faz
   * transbordo em silêncio para 3 de março e produziríamos slots num dia que o
   * visitante nunca pediu.
   */
  if (date.getDate() !== parts.day || date.getMonth() !== parts.month - 1) return null;

  return date;
}

/**
 * ISO 8601 com o desvio real do fuso naquele instante (ex.: "+01:00").
 *
 * O Google Calendar aceita este formato e é inequívoco: contém o instante e o
 * desvio que estava em vigor. Enviar hora local sem desvio é o erro que produz
 * marcações com uma hora de diferença.
 */
function toIsoWithOffset(date: TZDate): string {
  const pad = (value: number) => String(value).padStart(2, "0");

  /*
   * `getTimezoneOffset()` devolve minutos a SUBTRAIR para chegar a UTC, com o
   * sinal invertido em relação à notação ISO: Lisboa no verão (UTC+1) devolve
   * -60. Daí a negação.
   */
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const absolute = Math.abs(offsetMinutes);

  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:00` +
    `${sign}${pad(Math.floor(absolute / 60))}:${pad(absolute % 60)}`
  );
}

/* -------------------------------------------------------------------------- */
/* Geração                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Slots livres de um dia.
 *
 * @param dateKey  Dia a calcular, "AAAA-MM-DD" no fuso do consultório.
 * @param busy     Intervalos ocupados (do freeBusy do Google), em ms.
 * @param now      Instante atual. Injetado, e não lido de `Date.now()`, para
 *                 que os testes possam fixar o tempo e serem determinísticos.
 */
export function generateDaySlots(
  dateKey: string,
  busy: BusyInterval[],
  now: number,
  config: SlotConfig = DEFAULT_SLOT_CONFIG,
): Slot[] {
  const parts = parseDateKey(dateKey);
  if (!parts) return [];

  /* Meio-dia como referência para determinar o dia da semana: qualquer hora
     serve, mas o meio-dia nunca é afetado por mudanças de hora. */
  const reference = wallClockInstant(dateKey, 12 * 60, config.timeZone);
  if (!reference) return [];

  const weekday = isoWeekday(reference);
  const openings = site.openingHours.filter((hours) => hours.dayOfWeek === weekday);
  if (openings.length === 0) return [];

  const earliestStart = now + config.minLeadHours * 60 * 60 * 1000;
  const bufferMs = config.bufferMinutes * 60 * 1000;
  const durationMs = config.durationMinutes * 60 * 1000;

  const slots: Slot[] = [];

  for (const opening of openings) {
    const openMinutes = toMinutes(opening.opens);
    const closeMinutes = toMinutes(opening.closes);

    for (
      let minute = openMinutes;
      minute + config.durationMinutes <= closeMinutes;
      minute += config.slotIntervalMinutes
    ) {
      /* Cada slot nasce da sua própria hora de parede — ver a nota do topo. */
      const start = wallClockInstant(dateKey, minute, config.timeZone);
      if (!start) continue;

      const startMs = start.getTime();
      const endMs = startMs + durationMs;

      /* Antecedência mínima. */
      if (startMs < earliestStart) continue;

      /*
       * Sobreposição com o que já está marcado, com o intervalo de folga
       * aplicado dos dois lados do compromisso existente.
       *
       * A condição de sobreposição é `inicioA < fimB && fimA > inicioB`. Usar
       * `<=` marcaria como ocupado um slot que apenas ENCOSTA no compromisso
       * seguinte, o que descartaria slots perfeitamente válidos.
       */
      const overlaps = busy.some(
        (interval) => startMs < interval.end + bufferMs && endMs + bufferMs > interval.start,
      );
      if (overlaps) continue;

      const end = new TZDate(endMs, config.timeZone);

      slots.push({
        start: toIsoWithOffset(start),
        end: toIsoWithOffset(end),
        label: toLabel(minute),
      });
    }
  }

  return slots;
}

/**
 * Disponibilidade para um intervalo de dias.
 *
 * Devolve TODOS os dias pedidos, incluindo os que ficam com zero slots. É
 * intencional: a interface precisa de distinguir "sábado, fechado" de "quinta,
 * tudo ocupado", e um array filtrado no servidor não permitiria isso.
 */
export function generateAvailability(
  fromDateKey: string,
  days: number,
  busy: BusyInterval[],
  now: number,
  config: SlotConfig = DEFAULT_SLOT_CONFIG,
): DayAvailability[] {
  const parts = parseDateKey(fromDateKey);
  if (!parts) return [];

  const result: DayAvailability[] = [];

  for (let offset = 0; offset < days; offset += 1) {
    /*
     * Avançamos o dia com o construtor de datas (`day + offset`), e não somando
     * 24 horas em milissegundos. Um dia nem sempre tem 24 horas: nas mudanças de
     * hora tem 23 ou 25, e a soma acabaria por saltar ou repetir um dia.
     */
    const day = new TZDate(
      parts.year,
      parts.month - 1,
      parts.day + offset,
      12,
      0,
      0,
      0,
      config.timeZone,
    );
    const dateKey = toDateKey(day);

    result.push({ date: dateKey, slots: generateDaySlots(dateKey, busy, now, config) });
  }

  return result;
}

/**
 * Um slot proposto continua a ser válido?
 *
 * Corre no servidor imediatamente antes de criar o evento. Impede que um
 * pedido fabricado à mão marque fora de horas, no passado, ou com uma duração
 * diferente da praticada — a lista de slots que o browser recebeu é uma
 * sugestão, não uma autorização.
 */
export function isSlotStillValid(
  startIso: string,
  busy: BusyInterval[],
  now: number,
  config: SlotConfig = DEFAULT_SLOT_CONFIG,
): boolean {
  const startMs = Date.parse(startIso);
  if (Number.isNaN(startMs)) return false;

  const dateKey = toDateKey(new TZDate(startMs, config.timeZone));
  const slots = generateDaySlots(dateKey, busy, now, config);

  /*
   * Comparação por instante e não por string: dois ISO diferentes podem
   * representar o mesmo momento ("+01:00" vs "Z"), e uma comparação textual
   * rejeitaria um pedido legítimo vindo de outro cliente.
   */
  return slots.some((slot) => Date.parse(slot.start) === startMs);
}
