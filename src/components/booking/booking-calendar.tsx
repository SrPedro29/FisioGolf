"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { site } from "@/content/site";
import { htmlLang, isLocale } from "@/i18n/routing";
import type { DayAvailability } from "@/lib/booking/slots";
import { cn } from "@/lib/utils";

/**
 * CALENDÁRIO MENSAL DE DISPONIBILIDADE.
 *
 * PORQUE SUBSTITUIU A LISTA DE DIAS
 *
 * A versão anterior mostrava só os dias COM vaga, numa fila horizontal. Era
 * eficiente, mas dava uma impressão errada e cara: quem visse cinco cartões
 * concluía que o consultório abria cinco dias e mais nada. Não havia forma de
 * distinguir "sábado, encerrado" de "quinta, tudo preenchido" — os dois
 * simplesmente não apareciam.
 *
 * Um mês inteiro à vista resolve isso mostrando o que NÃO está disponível e
 * porquê. O visitante percebe a forma da agenda antes de escolher, e um dia sem
 * vagas passa a ser informação em vez de ausência.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * ARITMÉTICA DE CALENDÁRIO É FEITA EM UTC, DE PROPÓSITO
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Aqui não há instantes — só quadrículas com um número. "5 de agosto" é uma
 * casa da grelha, não um momento no tempo, e passá-la pelo fuso do browser só
 * criaria oportunidades de errar por um dia. Todas as contas usam `Date.UTC` e
 * toda a formatação declara `timeZone: "UTC"`.
 *
 * A conversão para instantes reais acontece noutro sítio, no motor de slots,
 * que sabe fazê-la (ver `lib/booking/slots.ts`).
 */

/** Dias da semana em que o consultório abre, em norma ISO (1 = segunda). */
const OPEN_WEEKDAYS = new Set(site.openingHours.map((hours) => hours.dayOfWeek));

type DayState =
  /** Tem pelo menos um horário livre. É a única que se pode clicar. */
  | "available"
  /** Dia de trabalho, mas sem vagas. */
  | "full"
  /** O consultório não abre neste dia da semana. */
  | "closed"
  /** Antes de hoje, ou para lá do horizonte de marcação. */
  | "outOfRange";

/** "AAAA-MM-DD" a partir de ano/mês(0-11)/dia. */
function dateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Meses desde o ano zero — permite comparar e deslocar meses com um só número. */
function monthIndex(year: number, month: number): number {
  return year * 12 + month;
}

/** Dia da semana ISO (1 = segunda ... 7 = domingo) de uma chave "AAAA-MM-DD". */
function isoWeekdayOf(year: number, month: number, day: number): number {
  const weekday = new Date(Date.UTC(year, month, day)).getUTCDay();
  /* `getUTCDay` põe o domingo em 0; a norma ISO põe-no em 7. */
  return weekday === 0 ? 7 : weekday;
}

export function BookingCalendar({
  days,
  selectedDate,
  onSelect,
}: {
  /**
   * TODOS os dias consultados, incluindo os que ficaram sem vaga.
   *
   * Ao contrário do seletor antigo, esta lista NÃO deve vir filtrada: é a
   * ausência de uma data neste array que significa "fora do período de
   * marcação", e filtrar tornaria isso indistinguível de "sem vagas".
   */
  days: DayAvailability[];
  selectedDate: string | null;
  onSelect: (date: string) => void;
}) {
  const locale = useLocale();
  const intlLocale = isLocale(locale) ? htmlLang[locale] : "pt-PT";
  const t = useTranslations("booking.calendar");

  const slotCounts = useMemo(
    () => new Map(days.map((day) => [day.date, day.slots.length])),
    [days],
  );

  const firstKey = days[0]?.date ?? "";
  const lastKey = days[days.length - 1]?.date ?? "";

  /*
   * O mês que abre é o do primeiro dia COM vaga, e não o de hoje.
   *
   * Faz diferença no fim do mês: a 30 de agosto, com tudo preenchido até
   * setembro, abrir em agosto mostraria uma grelha inteira de cinzento e
   * obrigaria a descobrir a seta. Abrimos onde há alguma coisa para escolher.
   */
  const [cursor, setCursor] = useState(() => {
    const target = days.find((day) => day.slots.length > 0)?.date ?? firstKey;
    const [year, month] = target.split("-").map(Number);
    return { year, month: month - 1 };
  });

  /* --- Limites de navegação --------------------------------------------- */

  const [firstYear, firstMonth] = firstKey.split("-").map(Number);
  const [lastYear, lastMonth] = lastKey.split("-").map(Number);

  const current = monthIndex(cursor.year, cursor.month);
  const canGoBack = current > monthIndex(firstYear, firstMonth - 1);
  const canGoForward = current < monthIndex(lastYear, lastMonth - 1);

  function shiftMonth(delta: number) {
    setCursor(({ year, month }) => {
      const next = monthIndex(year, month) + delta;
      /* O resto pode ser negativo em JavaScript; o `+ 12` normaliza-o. */
      return { year: Math.floor(next / 12), month: ((next % 12) + 12) % 12 };
    });
  }

  /* --- Grelha do mês ----------------------------------------------------- */

  const cells = useMemo(() => {
    /*
     * Quantas casas vazias antes do dia 1, com a semana a começar à segunda —
     * que é a convenção em Portugal e a que o `Intl` usa para pt-PT.
     */
    const leading = (new Date(Date.UTC(cursor.year, cursor.month, 1)).getUTCDay() + 6) % 7;
    /* Dia 0 do mês seguinte é o último dia deste. */
    const total = new Date(Date.UTC(cursor.year, cursor.month + 1, 0)).getUTCDate();

    const result: Array<{ key: string; day: number } | null> = Array.from(
      { length: leading },
      () => null,
    );

    for (let day = 1; day <= total; day += 1) {
      result.push({ key: dateKey(cursor.year, cursor.month, day), day });
    }

    return result;
  }, [cursor]);

  const monthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(intlLocale, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(new Date(Date.UTC(cursor.year, cursor.month, 1))),
    [intlLocale, cursor],
  );

  const weekdayNames = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(intlLocale, { weekday: "short", timeZone: "UTC" });
    /* 5 de janeiro de 2026 foi uma segunda-feira — a âncora da semana. */
    return Array.from({ length: 7 }, (_, index) =>
      /*
       * Cortado a três letras. Em português, `short` devolve o nome quase por
       * extenso ("segunda", "domingo"), que não cabe numa coluna de 44px; em
       * inglês já vem com três ("Mon"), pelo que o corte não lhe toca. O
       * `narrow` resolveria a largura mas devolve "S T Q Q S S D", com três
       * letras repetidas e nenhuma forma de as distinguir.
       *
       * O corte é seguro porque esta linha é `aria-hidden`: nenhum leitor de
       * ecrã a lê. A data por extenso vai no `aria-label` de cada dia.
       */
      formatter.format(new Date(Date.UTC(2026, 0, 5 + index))).slice(0, 3),
    );
  }, [intlLocale]);

  const dateFormatter = useMemo(
    () => new Intl.DateTimeFormat(intlLocale, { dateStyle: "long", timeZone: "UTC" }),
    [intlLocale],
  );

  function stateFor(key: string): DayState {
    const count = slotCounts.get(key);
    /* Ausente da resposta = fora da janela consultada. */
    if (count === undefined) return "outOfRange";
    if (count > 0) return "available";

    const [year, month, day] = key.split("-").map(Number);
    return OPEN_WEEKDAYS.has(isoWeekdayOf(year, month - 1, day)) ? "full" : "closed";
  }

  return (
    <div className="border-border bg-surface rounded-2xl border p-4 sm:p-5">
      {/* --- Cabeçalho com navegação -------------------------------------- */}
      <div className="mb-4 flex items-center justify-between gap-2">
        <MonthButton
          direction="previous"
          label={t("previousMonth")}
          disabled={!canGoBack}
          onClick={() => shiftMonth(-1)}
        />

        {/*
          `aria-live` porque mudar de mês troca a grelha inteira sem mover o
          foco: sem isto, quem usa leitor de ecrã clicava na seta e não recebia
          qualquer confirmação de que alguma coisa tinha mudado.
        */}
        <p
          aria-live="polite"
          className="text-foreground font-display text-base font-semibold capitalize"
        >
          {monthLabel}
        </p>

        <MonthButton
          direction="next"
          label={t("nextMonth")}
          disabled={!canGoForward}
          onClick={() => shiftMonth(1)}
        />
      </div>

      {/* --- Iniciais dos dias da semana ---------------------------------- */}
      <div aria-hidden="true" className="mb-1 grid grid-cols-7 gap-1">
        {weekdayNames.map((name, index) => (
          <span
            /* Pelo índice: em alguns idiomas duas abreviaturas coincidem. */
            key={index}
            className="text-muted-foreground py-1 text-center text-[11px] font-medium capitalize"
          >
            {name}
          </span>
        ))}
      </div>

      {/*
        `role="group"` e não `radiogroup`.

        Um grupo de rádio pressupõe que TODAS as opções são alcançáveis e
        navegáveis com as setas. Aqui a maioria das casas está indisponível, e
        anunciá-las como opções seria mentir sobre o que se pode escolher.
        Botões com `aria-pressed` dizem a verdade: cada dia livre é um alvo
        independente que está premido ou não, e o Tab salta os indisponíveis —
        que é exatamente o percurso mais rápido para quem navega por teclado.
      */}
      <div role="group" aria-label={t("label")} className="grid grid-cols-7 gap-1">
        {cells.map((cell, index) => {
          if (!cell) return <span key={`pad-${index}`} aria-hidden="true" />;

          const state = stateFor(cell.key);
          const isSelected = cell.key === selectedDate;
          const count = slotCounts.get(cell.key) ?? 0;

          const [year, month, day] = cell.key.split("-").map(Number);
          const readableDate = dateFormatter.format(new Date(Date.UTC(year, month - 1, day)));

          /*
           * O rótulo acessível diz sempre a data por extenso E o motivo de o dia
           * estar indisponível. "12" sozinho não chega a quem salta de elemento
           * em elemento sem ver a grelha.
           */
          const ariaLabel =
            state === "available"
              ? t("dayAvailable", { date: readableDate, count })
              : t(
                  state === "full" ? "dayFull" : state === "closed" ? "dayClosed" : "dayOutOfRange",
                  {
                    date: readableDate,
                  },
                );

          return (
            <button
              key={cell.key}
              type="button"
              /*
               * Botão desativado, e não um `<span>`: um elemento desativado
               * continua na árvore de acessibilidade e é anunciado como
               * indisponível, mas sai da ordem de tabulação. Um `<span>`
               * apagaria a explicação por completo.
               */
              disabled={state !== "available"}
              aria-pressed={state === "available" ? isSelected : undefined}
              aria-label={ariaLabel}
              onClick={() => onSelect(cell.key)}
              className={cn(
                /* 44px é o alvo mínimo da WCAG 2.5.5 para toque. */
                "ease-out-soft relative flex h-11 flex-col items-center justify-center rounded-lg border text-sm transition-all duration-200",
                state === "available" &&
                  !isSelected &&
                  "border-border bg-surface text-surface-foreground hover:border-primary/40 hover:bg-muted font-medium",
                state === "available" &&
                  isSelected &&
                  "border-primary bg-primary text-primary-foreground shadow-subtle font-semibold",
                /*
                 * Indisponíveis ficam visíveis mas sem relevo: contorno
                 * transparente e texto esbatido. O objetivo é que se leiam como
                 * contexto, não como opções esquecidas.
                 */
                state !== "available" && "text-muted-foreground/50 border-transparent",
                state === "closed" && "bg-muted/30",
              )}
            >
              <span>{cell.day}</span>

              {/*
                Ponto em vez do número de horários. Numa grelha de 35 casas, um
                segundo número compete com o dia e torna tudo ilegível de
                relance. A contagem exata vai no `aria-label` e no passo
                seguinte, onde é acionável.
              */}
              {state === "available" && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-0.5 size-1.5 rounded-full",
                    isSelected ? "bg-primary-foreground" : "bg-accent",
                  )}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* --- Legenda ------------------------------------------------------- */}
      <div className="border-border text-muted-foreground mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-4 text-xs">
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="bg-accent size-1.5 rounded-full" />
          {t("legendAvailable")}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="bg-muted-foreground/30 size-1.5 rounded-full" />
          {t("legendFull")}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="bg-muted size-3 rounded-[3px]" />
          {t("legendClosed")}
        </span>
      </div>
    </div>
  );
}

function MonthButton({
  direction,
  label,
  disabled,
  onClick,
}: {
  direction: "previous" | "next";
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  const Icon = direction === "previous" ? ChevronLeft : ChevronRight;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="border-border text-muted-foreground hover:border-primary/40 hover:text-foreground ease-out-soft flex size-9 items-center justify-center rounded-lg border transition-colors duration-200 disabled:pointer-events-none disabled:opacity-30"
    >
      <Icon aria-hidden="true" className="size-4" />
    </button>
  );
}
