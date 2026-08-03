"use server";

import {
  EVENT_COLOR,
  buildBlockedDescription,
  buildEventDescription,
  buildEventSummary,
  readEventState,
  stateProperties,
} from "@/lib/booking/event-content";
import { verifyBookingToken } from "@/lib/booking/token";
import { formatWhen, sendPatientBookingEmail } from "@/lib/email/send-booking";
import { blockEvent, confirmEvent, getEvent } from "@/lib/google/calendar";
import { logger } from "@/lib/logger";
import { site } from "@/content/site";

import { readBookingMetadata } from "./load-booking";

/**
 * Confirmar ou recusar uma marcação.
 *
 * ⚠️ TUDO o que é exportado deste ficheiro vira um endpoint HTTP público — é o
 * que `"use server"` significa. Por isso só está aqui a ação que precisa mesmo
 * de ser invocada pelo browser. A leitura para revisão vive em
 * `load-booking.ts`, que é `server-only` e não expõe nada.
 *
 * SERVER ACTION, E NÃO ROUTE HANDLER
 *
 *   1. É um POST. Uma ação que altera a agenda e envia email não pode ser um
 *      GET: scanners de segurança de email e o prefetch de alguns clientes
 *      abrem links automaticamente, e confirmariam marcações sem ninguém ter
 *      clicado.
 *   2. Funciona sem JavaScript — um `<form>` normal submete na mesma.
 *   3. O Next protege Server Actions contra invocação cross-origin.
 *
 * O token continua a ser a única autorização: sem ele, isto não faz nada.
 */

export type ManageStatus =
  | "idle"
  | "confirmed"
  | "declined"
  | "invalidToken"
  | "notFound"
  /** A decisão já tinha sido tomada — o link foi aberto uma segunda vez. */
  | "alreadyConfirmed"
  | "alreadyBlocked"
  | "failed";

export interface ManageResult {
  status: ManageStatus;
  whenLabel?: string;
  /** O doente chegou a ser avisado? Nem sempre é possível — ver os metadados. */
  patientEmailSent?: boolean;
}

export async function manageBooking(formData: FormData): Promise<ManageResult> {
  const token = String(formData.get("token") ?? "");
  const action = String(formData.get("action") ?? "");

  const verified = verifyBookingToken(token);
  if (!verified.valid) {
    logger.warn({ event: "booking-manage-invalid-token", reason: verified.reason });
    return { status: "invalidToken" };
  }

  if (action !== "confirm" && action !== "decline") return { status: "failed" };

  try {
    const event = await getEvent(verified.eventId);
    if (!event) return { status: "notFound" };

    const meta = readBookingMetadata(event);
    /* Para o fisioterapeuta, sempre em português. */
    const whenForPractitioner = event.startIso ? formatWhen(event.startIso, "pt") : "";
    const reference = verified.eventId.slice(0, 8).toUpperCase();

    /* --- Já decidido? ----------------------------------------------------- */

    /*
     * O token vale 45 dias e o email fica na caixa de entrada. Sem esta
     * verificação, reabrir o link duas semanas depois voltaria a agir sobre o
     * evento — e, no pior caso, um clique em "Confirmar" num email antigo
     * ressuscitaria uma marcação já recusada, enviando ao doente uma
     * confirmação de uma consulta que lhe tinha sido negada.
     *
     * O estado vem dos metadados, não do título: quem editar o texto do evento
     * não deve conseguir alterar o que o sistema considera decidido.
     */
    const state =
      readEventState(event.privateProperties) ??
      (event.status === "confirmed" ? "confirmed" : "pending");

    if (state === "blocked") {
      return { status: "alreadyBlocked", whenLabel: whenForPractitioner };
    }
    if (state === "confirmed" && action === "confirm") {
      return { status: "alreadyConfirmed", whenLabel: whenForPractitioner };
    }

    /* --- Alterar o calendário PRIMEIRO ----------------------------------- */

    /*
     * A ordem importa. Se enviássemos o email antes, uma falha na alteração do
     * calendário deixaria o doente com uma confirmação de uma consulta que
     * continua pendente — ou, numa recusa, com um "não vai acontecer" e o
     * horário na mesma bloqueado.
     *
     * Alterando primeiro, o pior caso é o inverso: o estado fica correto e o
     * email não chega. Isso resolve-se com um telefonema; o contrário não.
     *
     * Note-se que `meta` já foi lido acima. Tem de ser: bloquear APAGA o email
     * do doente do evento, e ler depois deixaria-nos sem forma de o avisar.
     */
    if (action === "confirm") {
      /*
       * O evento inteiro é reescrito para o estado confirmado — título, corpo
       * e cor. A primeira versão só mexia no título, e o corpo continuava a
       * pedir uma confirmação já feita.
       */
      await confirmEvent(verified.eventId, {
        summary: buildEventSummary(meta?.patientName ?? "", "confirmed"),
        description: buildEventDescription(
          {
            name: meta?.patientName ?? "",
            email: meta?.patientEmail ?? "",
            phone: meta?.patientPhone ?? "",
            serviceLabel: meta?.serviceLabel ?? "",
            durationMinutes: site.sessionDurationMinutes,
            notes: meta?.patientNotes,
          },
          "confirmed",
        ),
        colorId: EVENT_COLOR.confirmed,
        privateProperties: stateProperties("confirmed"),
      });
    } else {
      /*
       * RECUSAR BLOQUEIA, NÃO APAGA.
       *
       * Apagar devolvia o horário à lista de vagas do site — e como quem recusa
       * recusa quase sempre por não poder estar ali, o horário reaberto era logo
       * pedido por outra pessoa. Ver a nota em `blockEvent`.
       */
      await blockEvent(verified.eventId, {
        summary: buildEventSummary(meta?.patientName ?? "", "blocked"),
        description: buildBlockedDescription(meta?.patientName ?? ""),
        colorId: EVENT_COLOR.blocked,
        privateProperties: stateProperties("blocked"),
      });
    }

    /* --- Avisar o doente -------------------------------------------------- */

    let patientEmailSent = false;
    if (meta?.patientEmail) {
      try {
        /*
         * O idioma vem dos metadados do evento — guardados na criação a partir
         * da língua em que o doente navegou.
         *
         * Antes desta versão, a confirmação saía sempre em português: o idioma
         * não era guardado em lado nenhum, e um golfista que marcasse em inglês
         * recebia o recibo em inglês e a confirmação em português.
         */
        const locale = meta.locale;
        const result = await sendPatientBookingEmail({
          variant: action === "confirm" ? "confirmed" : "declined",
          locale,
          to: meta.patientEmail,
          name: meta.patientName || meta.patientEmail,
          /* A data também vai no idioma do doente. */
          whenLabel: event.startIso ? formatWhen(event.startIso, locale) : whenForPractitioner,
          serviceId: meta.serviceId,
          serviceLabel: meta.serviceLabel,
          reference,
          /* Só na confirmação: um .ics de algo por confirmar seria enganador. */
          calendarAttachment:
            action === "confirm" && event.startIso && event.endIso
              ? { uid: verified.eventId, startIso: event.startIso, endIso: event.endIso }
              : undefined,
        });
        patientEmailSent = !result.error;
      } catch (error) {
        logger.error({ event: "booking-decision-email-threw", error });
      }
    }

    logger.info({
      event: action === "confirm" ? "booking-confirmed" : "booking-declined",
      eventId: verified.eventId,
      locale: meta?.locale,
      patientEmailSent,
    });

    return {
      status: action === "confirm" ? "confirmed" : "declined",
      whenLabel: whenForPractitioner,
      patientEmailSent,
    };
  } catch (error) {
    logger.error({ event: "booking-manage-failed", error });
    return { status: "failed" };
  }
}
