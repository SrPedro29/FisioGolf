"use client";

import { AlertCircle, CalendarX2, CheckCircle2, Clock, RefreshCw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";

import { BookingCalendar } from "@/components/booking/booking-calendar";
import { BookingForm } from "@/components/booking/booking-form";
import { SlotGrid } from "@/components/booking/slot-grid";
import { Button } from "@/components/ui/button";
import { site } from "@/content/site";
import { useAvailability } from "@/hooks/use-availability";
import { htmlLang, isLocale } from "@/i18n/routing";
import type { BookingApiErrorCode, BookingResponse } from "@/lib/api/booking-contract";
import type { Slot } from "@/lib/booking/slots";
import type { BookingErrorKey, BookingInput } from "@/lib/validation/booking";

/**
 * FLUXO DE MARCAÇÃO.
 *
 * Tudo numa página, revelado progressivamente: escolher dia → escolher hora →
 * preencher dados. Não é um assistente com passos numerados, de propósito.
 *
 * Um assistente esconde o que já foi feito e obriga a navegar para trás para
 * corrigir. Aqui as três secções ficam visíveis: quem escolheu o dia errado
 * clica noutro dia e o resto ajusta-se, sem "voltar atrás".
 *
 * O DIA DE HOJE É CALCULADO NO FUSO DO CONSULTÓRIO, não no do visitante. Um
 * golfista britânico a marcar às 23:30 de Londres já está no dia seguinte em
 * Lisboa; usar o relógio dele faria pedir disponibilidade para um dia que já
 * passou no consultório.
 */

/**
 * Quantos dias pedir.
 *
 * Pedimos o horizonte INTEIRO de uma vez, e não em fatias.
 *
 * Parece mais caro e é o contrário: o custo real está no `freeBusy` do Google,
 * que é um pedido só, independentemente de cobrir 14 dias ou 30. Buscar em
 * fatias de 14 dias significaria três chamadas ao Google para preencher o mesmo
 * calendário — e um mês a aparecer aos bocados enquanto o visitante navega.
 */
const DAYS_PER_FETCH = site.booking.maxAdvanceDays;

type Submission =
  | { status: "idle" }
  | { status: "submitting" }
  | {
      status: "error";
      code: BookingApiErrorCode;
      fieldErrors?: Partial<Record<string, BookingErrorKey>>;
    }
  | { status: "done"; reference: string; start: string };

/** Data de hoje ("AAAA-MM-DD") no fuso indicado. */
function todayInTimeZone(timeZone: string): string {
  /*
   * "en-CA" produz exatamente AAAA-MM-DD. É um truque conhecido e mais fiável
   * do que montar a string à mão a partir de getFullYear/getMonth, que operam
   * no fuso do browser e não no que queremos.
   */
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function BookingFlow() {
  const t = useTranslations("booking");
  const locale = useLocale();
  const intlLocale = isLocale(locale) ? htmlLang[locale] : "pt-PT";

  const from = useMemo(() => todayInTimeZone(site.timeZone), []);
  const { state, refresh } = useAvailability(from, DAYS_PER_FETCH);

  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [submission, setSubmission] = useState<Submission>({ status: "idle" });

  /*
   * O calendário recebe TODOS os dias, incluindo os que ficaram a zero.
   *
   * O seletor anterior recebia a lista filtrada, e era daí que vinha a queixa: um
   * dia sem vagas e um dia fora do horizonte tornavam-se indistinguíveis, porque
   * nenhum dos dois aparecia. A grelha precisa da lista completa para poder
   * mostrar "encerrado" e "sem vagas" como estados, e não como ausências.
   */
  const allDays = state.status === "ready" ? state.days : [];
  const hasAnySlot = allDays.some((day) => day.slots.length > 0);
  const currentDay = allDays.find((day) => day.date === selectedDate) ?? null;

  function handleSelectDay(date: string) {
    setSelectedDate(date);
    /* Trocar de dia invalida a hora escolhida — senão ficaria um slot de outro dia. */
    setSelectedSlot(null);
    setSubmission({ status: "idle" });
  }

  async function handleSubmit(values: BookingInput) {
    setSubmission({ status: "submitting" });

    try {
      const response = await fetch("/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        /*
         * O idioma vai no corpo, e não é inferido no servidor a partir de
         * headers: o `Accept-Language` do browser reflete a configuração do
         * sistema, não a língua em que a pessoa escolheu navegar. Alguém com o
         * Windows em português a ler o site em inglês deve receber o email em
         * inglês.
         */
        body: JSON.stringify({ ...values, locale }),
      });
      const data = (await response.json()) as BookingResponse;

      if (data.ok) {
        setSubmission({
          status: "done",
          reference: data.booking.reference,
          start: data.booking.start,
        });
        return;
      }

      /*
       * Conflito: alguém marcou este horário entretanto. Recarregamos a
       * disponibilidade e limpamos a seleção — insistir no mesmo slot só
       * repetiria o erro, e mostrar a lista antiga seria mentir.
       */
      if (data.error === "slotTaken") {
        setSelectedSlot(null);
        refresh();
      }

      setSubmission({ status: "error", code: data.error, fieldErrors: data.fieldErrors });
    } catch {
      setSubmission({ status: "error", code: "serverError" });
    }
  }

  /* ===================== ESTADO: CONCLUÍDO ============================== */
  if (submission.status === "done") {
    const when = new Intl.DateTimeFormat(intlLocale, {
      dateStyle: "full",
      timeStyle: "short",
      timeZone: site.timeZone,
    }).format(new Date(submission.start));

    return (
      <div
        role="status"
        className="border-success/30 bg-success/5 rounded-2xl border p-8 text-center"
      >
        <span className="bg-success text-success-foreground mx-auto flex size-12 items-center justify-center rounded-full">
          <CheckCircle2 aria-hidden="true" className="size-6" />
        </span>

        <h2 className="text-foreground mt-5 text-2xl font-semibold">{t("success.title")}</h2>
        <p className="text-primary mt-2 text-lg font-medium">{when}</p>

        {/*
          O aviso de pendente é o elemento mais importante deste ecrã. Sem ele,
          alguém aparece no consultório à hora marcada sem ter lugar garantido.
        */}
        <div className="border-accent/40 bg-accent/10 mx-auto mt-6 max-w-md rounded-xl border p-4">
          <p className="text-foreground text-sm leading-relaxed">{t("success.pendingNotice")}</p>
        </div>

        <p className="text-muted-foreground mt-5 text-sm">
          {t("success.reference")}{" "}
          <span className="text-foreground font-mono font-semibold">{submission.reference}</span>
        </p>
        <p className="text-muted-foreground mt-2 text-sm">{t("success.emailSent")}</p>
      </div>
    );
  }

  /* ===================== ESTADO: A CARREGAR ============================= */
  if (state.status === "loading") {
    return (
      <div className="space-y-4" aria-busy="true" aria-live="polite">
        <p className="sr-only">{t("loading")}</p>
        {/*
          Esqueleto com a forma do conteúdo final, e não um spinner centrado.
          O layout não salta quando os dados chegam, e a espera parece menor
          porque já se percebe o que vem aí.
        */}
        <div className="border-border rounded-2xl border p-4 sm:p-5" aria-hidden="true">
          <div className="bg-muted mx-auto mb-4 h-6 w-40 animate-pulse rounded" />
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: 35 }, (_, index) => (
              <div key={index} className="bg-muted h-11 animate-pulse rounded-lg" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  /* ===================== ESTADO: ERRO A CARREGAR ======================== */
  if (state.status === "error") {
    return (
      <div className="border-border bg-muted/50 rounded-xl border p-8 text-center">
        <AlertCircle aria-hidden="true" className="text-muted-foreground mx-auto size-8" />
        <h2 className="text-foreground mt-4 font-semibold">{t("loadError.title")}</h2>
        <p className="text-muted-foreground mx-auto mt-2 max-w-sm text-sm">{t("loadError.body")}</p>

        <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          {state.retryable && (
            <Button
              variant="outline"
              onClick={refresh}
              leadingIcon={<RefreshCw className="size-4" />}
            >
              {t("loadError.retry")}
            </Button>
          )}
          <a
            href={`tel:${site.phone}`}
            className="text-primary text-sm font-medium hover:underline"
          >
            {t("loadError.callInstead", { phone: site.phoneDisplay })}
          </a>
        </div>
      </div>
    );
  }

  /* ===================== ESTADO: SEM VAGAS ============================== */
  if (!hasAnySlot) {
    return (
      <div className="border-border bg-muted/50 rounded-xl border p-8 text-center">
        <CalendarX2 aria-hidden="true" className="text-muted-foreground mx-auto size-8" />
        <h2 className="text-foreground mt-4 font-semibold">{t("empty.title")}</h2>
        <p className="text-muted-foreground mx-auto mt-2 max-w-md text-sm leading-relaxed">
          {t("empty.body", { days: DAYS_PER_FETCH })}
        </p>
        <a
          href={`tel:${site.phone}`}
          className="text-primary mt-6 inline-block text-sm font-medium hover:underline"
        >
          {t("empty.callInstead", { phone: site.phoneDisplay })}
        </a>
      </div>
    );
  }

  /* ===================== ESTADO: PRONTO ================================= */
  return (
    <div className="space-y-10">
      {/* --- 1. Dia -------------------------------------------------------- */}
      <section>
        <h2 className="text-foreground mb-4 flex items-baseline gap-2 text-sm font-semibold">
          <span className="bg-primary text-primary-foreground flex size-6 items-center justify-center rounded-full text-xs">
            1
          </span>
          {t("steps.day")}
        </h2>
        <BookingCalendar days={allDays} selectedDate={selectedDate} onSelect={handleSelectDay} />
      </section>

      {/* --- 2. Hora ------------------------------------------------------- */}
      {currentDay && (
        <section>
          <h2 className="text-foreground mb-4 flex items-baseline gap-2 text-sm font-semibold">
            <span className="bg-primary text-primary-foreground flex size-6 items-center justify-center rounded-full text-xs">
              2
            </span>
            {t("steps.time")}
            <span className="text-muted-foreground ml-1 inline-flex items-center gap-1 text-xs font-normal">
              <Clock aria-hidden="true" className="size-3.5" />
              {t("duration", { minutes: state.durationMinutes })}
            </span>
            {/*
              A contagem saiu da grelha do calendário — onde competia com o
              número do dia — e passou para aqui, onde é acionável: o visitante
              já escolheu o dia e vai olhar para esta lista a seguir.
            */}
            <span className="text-accent text-xs font-medium">
              {t("slotsAvailable", { count: currentDay.slots.length })}
            </span>
          </h2>
          <SlotGrid
            slots={currentDay.slots}
            selectedStart={selectedSlot?.start ?? null}
            onSelect={(slot) => {
              setSelectedSlot(slot);
              setSubmission({ status: "idle" });
            }}
            label={t("steps.time")}
            slotAriaLabel={(time) =>
              t("slotAria", {
                time,
                date: new Intl.DateTimeFormat(intlLocale, { dateStyle: "long" }).format(
                  new Date(`${currentDay.date}T12:00:00`),
                ),
              })
            }
          />
        </section>
      )}

      {/* --- 3. Dados ------------------------------------------------------ */}
      {selectedSlot && (
        <section>
          <h2 className="text-foreground mb-4 flex items-baseline gap-2 text-sm font-semibold">
            <span className="bg-primary text-primary-foreground flex size-6 items-center justify-center rounded-full text-xs">
              3
            </span>
            {t("steps.details")}
          </h2>

          {submission.status === "error" && (
            <p
              role="alert"
              className="border-destructive/30 bg-destructive/5 text-destructive mb-5 rounded-lg border px-4 py-3 text-sm"
            >
              {t(`errors.api.${submission.code}`)}
            </p>
          )}

          <BookingForm
            slotStart={selectedSlot.start}
            submitting={submission.status === "submitting"}
            serverFieldErrors={submission.status === "error" ? submission.fieldErrors : undefined}
            onSubmit={(values) => void handleSubmit(values)}
          />
        </section>
      )}
    </div>
  );
}
