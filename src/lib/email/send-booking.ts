import "server-only";

import { render } from "@react-email/components";
import { getTranslations } from "next-intl/server";
import type { ReactElement } from "react";

import { BookingNotificationEmail } from "@/lib/email/templates/booking-notification";
import {
  BookingPatientEmail,
  type BookingEmailVariant,
} from "@/lib/email/templates/booking-patient";
import { resendClient } from "@/lib/email/client";
import { emailEnv } from "@/lib/env.server";
import { logger } from "@/lib/logger";
import { buildIcsEvent } from "@/lib/booking/ics";
import { htmlLang, isLocale } from "@/i18n/routing";
import { formattedAddress, site } from "@/content/site";
import type { BookingInput } from "@/lib/validation/booking";

/**
 * Emails de um pedido de marcação.
 *
 * DIFERENÇA CRÍTICA FACE AO CONTACTO
 *
 * No formulário de contacto, o recibo ao visitante é uma cortesia e pode falhar
 * sem consequência. Aqui, os DOIS emails são obrigatórios:
 *
 *   - sem a notificação, o fisioterapeuta não sabe que tem um pedido e o slot
 *     fica bloqueado por uma marcação fantasma;
 *   - sem o recibo, o doente não sabe se o pedido passou, e ou desiste ou
 *     aparece no consultório sem confirmação.
 *
 * Por isso qualquer falha lança, e quem chama desfaz a criação do evento.
 *
 * DUAS LÍNGUAS, DUAS AUDIÊNCIAS
 *
 *   fisioterapeuta -> sempre português (ferramenta de trabalho)
 *   doente         -> idioma em que navegou
 */

async function renderEmail(element: ReactElement): Promise<{ html: string; text: string }> {
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true })]);
  return { html, text };
}

/** Data e hora por extenso, no fuso do consultório e no idioma pedido. */
export function formatWhen(startIso: string, locale: string): string {
  /*
   * Nunca enviamos ISO num email para uma pessoa: "2026-08-14T09:00:00+01:00"
   * é ambíguo para quem lê. O fuso é fixado explicitamente porque o servidor
   * corre em UTC — sem isso, um pedido das 09:00 apareceria como 08:00 no verão.
   */
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "pt-PT", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: site.timeZone,
  }).format(new Date(startIso));
}

/**
 * Monta e envia um dos três emails ao doente (recebido / confirmado / recusado).
 *
 * Partilhado pelo fluxo de marcação e pelo de decisão, para as três mensagens
 * não divergirem em estrutura nem em dados do consultório.
 */
/**
 * Nome do serviço no idioma pedido.
 *
 * O id ("golfersElbow") é a única forma estável de o guardar: um rótulo já
 * traduzido fica preso ao idioma de quem o resolveu — e foi exatamente isso que
 * fez um doente inglês receber "Cotovelo do golfista" no meio de um email em
 * inglês.
 *
 * `fallback` cobre marcações criadas antes de guardarmos o id.
 */
export async function serviceLabelFor(
  serviceId: string,
  locale: string,
  fallback: string,
): Promise<string> {
  if (!serviceId) return fallback;
  try {
    const t = await getTranslations({ locale, namespace: "services.items" });
    return t(`${serviceId}.title`);
  } catch {
    /* Id desconhecido (serviço removido do catálogo): melhor o rótulo antigo
       do que uma chave crua no email. */
    return fallback;
  }
}

export async function sendPatientBookingEmail(options: {
  variant: BookingEmailVariant;
  locale: string;
  to: string;
  name: string;
  whenLabel: string;
  /** Id do serviço. O rótulo é resolvido aqui, no idioma do doente. */
  serviceId: string;
  /** Rótulo a usar se o id não existir (marcações antigas). */
  serviceLabel: string;
  reference: string;
  /**
   * Dados para gerar o anexo .ics. Só é enviado na confirmação — não faz
   * sentido pôr na agenda do doente uma consulta que ainda pode ser recusada.
   */
  calendarAttachment?: { uid: string; startIso: string; endIso: string };
  /*
   * O tipo de retorno acompanha o do SDK do Resend, que usa `error: null` em
   * caso de sucesso — e não `undefined`. Declarar `error?:` obrigaria a
   * converter o tipo aqui só para agradar ao TypeScript, escondendo a forma
   * real da resposta de quem lê.
   */
}): Promise<{ error: { message: string } | null }> {
  const env = emailEnv();
  const t = await getTranslations({
    locale: options.locale,
    namespace: `emails.${options.variant}`,
  });

  /* O rodapé é partilhado por todos os emails — vive um nível acima. */
  const tShared = await getTranslations({ locale: options.locale, namespace: "emails" });

  const isReceipt = options.variant === "receipt";

  /* Rótulo do serviço no idioma DO DOENTE, não no do consultório. */
  const service = await serviceLabelFor(options.serviceId, options.locale, options.serviceLabel);

  const body = await renderEmail(
    BookingPatientEmail({
      variant: options.variant,
      whenLabel: options.whenLabel,
      service,
      clinicName: site.clinicName,
      clinicAddress: formattedAddress(),
      practitionerName: site.practitionerName,
      /*
       * O idioma do documento. Estava fixo em `pt` no layout partilhado, o que
       * fazia um email inglês declarar-se português — e com ele o leitor de ecrã
       * a ler inglês com pronúncia portuguesa.
       */
      lang: isLocale(options.locale) ? htmlLang[options.locale] : "pt-PT",
      strings: {
        footer: tShared("footer", { clinic: site.clinicName }),
        preview: t("preview", { when: options.whenLabel }),
        heading: t("heading"),
        greeting: t("greeting", { name: options.name }),
        referenceLabel: t("referenceLabel", { reference: options.reference }),
        noticeTitle: isReceipt ? t("pendingTitle") : t("statusTitle"),
        noticeBody: isReceipt ? t("pendingBody") : t("statusBody"),
        changeInstructions: t("changeInstructions", { phone: site.phoneDisplay }),
        signOff: t("signOff"),
      },
    }),
  );

  /* --- Anexo .ics, só na confirmação ------------------------------------ */

  let attachments: Array<{ filename: string; content: string }> | undefined;

  if (options.variant === "confirmed" && options.calendarAttachment) {
    const ics = buildIcsEvent({
      uid: options.calendarAttachment.uid,
      startIso: options.calendarAttachment.startIso,
      endIso: options.calendarAttachment.endIso,
      /*
       * O que o doente vê na agenda dele. Nome do serviço, não "Consulta com
       * Fulano" — a agenda pessoal dele pode ser partilhada com família, e o
       * motivo clínico não tem de ficar exposto.
       */
      summary: `${service} · ${site.clinicName}`,
      description: t("changeInstructions", { phone: site.phoneDisplay }),
      location: formattedAddress(),
    });

    attachments = [
      {
        filename: "consulta.ics",
        /* O Resend espera o conteúdo em base64. */
        content: Buffer.from(ics, "utf8").toString("base64"),
      },
    ];
  }

  return resendClient().emails.send({
    from: env.CONTACT_FROM_EMAIL,
    to: options.to,
    /* Responder ao email escreve ao fisioterapeuta, não a um endereço morto. */
    replyTo: env.CONTACT_TO_EMAIL,
    subject: t("subject", { when: options.whenLabel }),
    html: body.html,
    text: body.text,
    attachments,
  });
}

/* -------------------------------------------------------------------------- */

export interface BookingEmailInput extends Omit<BookingInput, "slotStart"> {
  startIso: string;
  endIso: string;
  /**
   * Referência da marcação, derivada do id do evento. Recebida de quem chama e
   * NÃO calculada aqui: a rota devolve-a ao visitante, e as duas têm de ser a
   * mesma — foi um bug real, com o doente a ver uma no ecrã e outra no email.
   */
  reference: string;
  /** Nome legível do serviço. O `service` do schema é um id interno. */
  serviceLabel: string;
  /** Link com token para o fisioterapeuta confirmar ou recusar. */
  manageUrl: string;
}

export async function sendBookingEmails(
  input: BookingEmailInput,
  meta: { requestId: string },
): Promise<void> {
  const env = emailEnv();

  /* --- 1. Notificação ao fisioterapeuta (sempre em português) ------------ */

  const whenForPractitioner = formatWhen(input.startIso, "pt");

  const notificationBody = await renderEmail(
    BookingNotificationEmail({
      name: input.name,
      email: input.email,
      phone: input.phone,
      service: input.serviceLabel,
      notes: input.notes,
      whenLabel: whenForPractitioner,
      reference: input.reference,
      manageUrl: input.manageUrl,
    }),
  );

  const notification = await resendClient().emails.send({
    from: env.CONTACT_FROM_EMAIL,
    to: env.CONTACT_TO_EMAIL,
    replyTo: input.email,
    subject: `[Marcação] ${whenForPractitioner} — ${input.name}`,
    html: notificationBody.html,
    text: notificationBody.text,
  });

  if (notification.error) {
    logger.error({
      event: "booking-notification-failed",
      requestId: meta.requestId,
      error: notification.error,
    });
    throw new Error(`Resend recusou a notificação de marcação: ${notification.error.message}`);
  }

  /* --- 2. Recibo ao doente (no idioma dele) ------------------------------ */

  const receipt = await sendPatientBookingEmail({
    variant: "receipt",
    locale: input.locale,
    to: input.email,
    name: input.name,
    whenLabel: formatWhen(input.startIso, input.locale),
    serviceId: input.service,
    serviceLabel: input.serviceLabel,
    reference: input.reference,
  });

  if (receipt.error) {
    /*
     * Ao contrário do contacto, isto LANÇA. O doente tem de receber o aviso de
     * que ainda falta confirmação — sem isso, arrisca-se a aparecer no
     * consultório sem lugar garantido.
     */
    logger.error({
      event: "booking-receipt-failed",
      requestId: meta.requestId,
      error: receipt.error,
    });
    throw new Error(`Resend recusou o recibo da marcação: ${receipt.error.message}`);
  }

  logger.info({ event: "booking-emails-sent", requestId: meta.requestId, locale: input.locale });
}
