import "server-only";

import { render } from "@react-email/components";
import type { ReactElement } from "react";

import { ContactNotificationEmail } from "@/lib/email/templates/contact-notification";
import { ContactReceiptEmail } from "@/lib/email/templates/contact-receipt";
import { resendClient } from "@/lib/email/client";
import { serverEnv } from "@/lib/env.server";
import { logger } from "@/lib/logger";
import { normalizeMultiline, toEmailHeaderValue } from "@/lib/sanitize";
import { site } from "@/content/site";
import type { ContactInput } from "@/lib/validation/contact";

/**
 * Envio dos dois emails de um contacto.
 *
 * DOIS ENVIOS COM IMPORTÂNCIA DIFERENTE
 *
 * A notificação ao fisioterapeuta é essencial — se falhar, o pedido perdeu-se e
 * o visitante tem de saber. O recibo ao visitante é uma cortesia: se falhar (por
 * exemplo, o endereço não existe), a mensagem chegou na mesma e dizer ao
 * visitante que "falhou" seria falso.
 *
 * Por isso não usamos `Promise.all`, que rejeitaria tudo se qualquer um
 * falhasse. A notificação é aguardada e propaga o erro; o recibo é tolerante a
 * falhas e apenas registado.
 */

export interface SendContactResult {
  /** A notificação ao fisioterapeuta chegou. É isto que define o sucesso. */
  notified: true;
  /** O recibo pode ter falhado sem que isso torne a operação um fracasso. */
  receiptSent: boolean;
}

/**
 * Converte um template em HTML e em texto simples.
 *
 * PORQUE RENDERIZAMOS NÓS, EM VEZ DE PASSAR `react:` AO RESEND
 *
 * O SDK do Resend aceita `react:` e trata de renderizar — mas fá-lo com um
 * `await import("@react-email/render")` em runtime, a partir de dentro de
 * `node_modules/resend/`. Se o npm aninhar esse pacote dentro de
 * `@react-email/components/node_modules/` em vez de o subir para o topo, a
 * resolução falha e o SDK devolve:
 *
 *     Failed to render React component. Make sure to install
 *     `@react-email/render` or `@react-email/components`.
 *
 * Foi exatamente o que aconteceu aqui. Instalar `@react-email/render` como
 * dependência direta resolveria — mas deixaria o envio de emails dependente da
 * disposição do node_modules, que muda com o gestor de pacotes e com o estado
 * do lockfile. É o tipo de coisa que funciona na tua máquina e falha no deploy.
 *
 * Renderizando aqui, o import é estático: o bundler resolve-o no build e um
 * problema aparece a compilar, não em produção com um doente a olhar para um
 * erro.
 *
 * BÓNUS: a versão em texto simples. Enviar `html` + `text` melhora a
 * entregabilidade — filtros anti-spam penalizam mensagens só-HTML — e serve
 * clientes de email que bloqueiam HTML por omissão.
 */
async function renderEmail(element: ReactElement): Promise<{ html: string; text: string }> {
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true })]);
  return { html, text };
}

export async function sendContactEmails(
  input: ContactInput,
  meta: { requestId: string },
): Promise<SendContactResult> {
  const env = serverEnv();
  const resend = resendClient();

  /*
   * Sanitização aplicada aqui, no limite do sistema, e não no schema: o schema
   * valida FORMA (isto é um email? tem tamanho aceitável?), esta camada prepara
   * para o DESTINO (isto vai para um cabeçalho SMTP?). Misturar os dois faria
   * com que reutilizar o schema noutro contexto arrastasse regras de email.
   */
  const safeName = toEmailHeaderValue(input.name, 80);
  const safeSubject = input.subject ? toEmailHeaderValue(input.subject, 120) : undefined;
  const safeMessage = normalizeMultiline(input.message);

  const submittedAt = new Intl.DateTimeFormat("pt-PT", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: site.timeZone,
  }).format(new Date());

  /* --- 1. Notificação ao fisioterapeuta (crítica) ------------------------ */

  const notificationBody = await renderEmail(
    ContactNotificationEmail({
      name: safeName,
      email: input.email,
      phone: input.phone,
      subject: safeSubject,
      message: safeMessage,
      submittedAt,
    }),
  );

  const notification = await resend.emails.send({
    from: env.CONTACT_FROM_EMAIL,
    to: env.CONTACT_TO_EMAIL,
    /*
     * `replyTo` aponta para o visitante: carregar em "Responder" no cliente de
     * email escreve diretamente para ele. O `from` continua a ser o nosso
     * domínio verificado — pôr o email do visitante em `from` faria o SPF
     * falhar e a mensagem cair em spam.
     */
    replyTo: input.email,
    subject: safeSubject
      ? `[Site] ${safeName}: ${safeSubject}`
      : `[Site] Novo contacto de ${safeName}`,
    html: notificationBody.html,
    text: notificationBody.text,
  });

  if (notification.error) {
    /*
     * O objeto de erro do Resend não contém dados pessoais — só nome e mensagem
     * do erro da API. É seguro registar, e é o que permite distinguir "domínio
     * não verificado" de "chave inválida" sem pedir ao utilizador que repita.
     */
    logger.error({
      event: "contact-notification-failed",
      requestId: meta.requestId,
      error: notification.error,
    });
    throw new Error(`Resend recusou a notificação: ${notification.error.message}`);
  }

  logger.info({
    event: "contact-notification-sent",
    requestId: meta.requestId,
    emailId: notification.data?.id,
  });

  /* --- 2. Recibo ao visitante (melhor esforço) --------------------------- */

  let receiptSent = false;
  try {
    const receiptBody = await renderEmail(
      ContactReceiptEmail({
        name: safeName,
        message: safeMessage,
        practitionerName: site.practitionerName,
        clinicPhone: site.phoneDisplay,
      }),
    );

    const receipt = await resend.emails.send({
      from: env.CONTACT_FROM_EMAIL,
      to: input.email,
      replyTo: env.CONTACT_TO_EMAIL,
      subject: "Recebi a sua mensagem — FisioGolf",
      html: receiptBody.html,
      text: receiptBody.text,
    });

    receiptSent = !receipt.error;
    if (receipt.error) {
      logger.warn({
        event: "contact-receipt-failed",
        requestId: meta.requestId,
        reason: receipt.error.name,
      });
    }
  } catch (error) {
    /* Falha de rede no recibo não pode derrubar um pedido já bem-sucedido. */
    logger.warn({
      event: "contact-receipt-threw",
      requestId: meta.requestId,
      error: String(error),
    });
  }

  return { notified: true, receiptSent };
}
