import { site } from "@/content/site";

/**
 * Formatação do horário de funcionamento.
 *
 * Agrupa dias consecutivos com o mesmo horário: em vez de sete linhas
 * repetidas, produz "Seg – Qui · 09:00–19:00". É como um humano escreveria, e
 * reduz uma tabela de 7 linhas a 3.
 *
 * Os nomes dos dias vêm do `Intl`, não de arrays escritos à mão — assim ficam
 * corretos em qualquer idioma que se venha a acrescentar, sem tocar neste
 * ficheiro.
 */

export interface HoursRow {
  /** "Seg – Qui" ou "Sex" */
  days: string;
  /** "09:00–19:00" ou o rótulo de fechado */
  hours: string;
  closed: boolean;
}

/**
 * 1 de janeiro de 2024 foi uma segunda-feira, pelo que
 * `Date.UTC(2024, 0, n)` corresponde exatamente ao dia ISO `n` (1=Seg … 7=Dom).
 * Usar uma data de referência conhecida evita a aritmética de deslocamento
 * entre a convenção ISO (Seg=1) e a do JavaScript (Dom=0), que é onde estes
 * cálculos costumam falhar por um dia.
 */
function weekdayName(isoDay: number, locale: string): string {
  const date = new Date(Date.UTC(2024, 0, isoDay));
  return new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(date);
}

export function formatOpeningHours(locale: string, closedLabel: string): HoursRow[] {
  /* Mapa dia -> horário, ou null quando o consultório está fechado. */
  const byDay = new Map<number, string | null>();
  for (let day = 1; day <= 7; day += 1) {
    const entry = site.openingHours.find((hours) => hours.dayOfWeek === day);
    byDay.set(day, entry ? `${entry.opens}–${entry.closes}` : null);
  }

  const rows: HoursRow[] = [];
  let runStart = 1;

  for (let day = 1; day <= 7; day += 1) {
    const current = byDay.get(day) ?? null;
    const next = day < 7 ? (byDay.get(day + 1) ?? null) : undefined;

    /* Fecha o grupo quando o dia seguinte tem horário diferente (ou não existe). */
    if (current !== next) {
      const startName = weekdayName(runStart, locale);
      const endName = weekdayName(day, locale);

      rows.push({
        days: runStart === day ? startName : `${startName} – ${endName}`,
        hours: current ?? closedLabel,
        closed: current === null,
      });

      runStart = day + 1;
    }
  }

  return rows;
}
