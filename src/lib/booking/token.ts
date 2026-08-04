import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

import { bookingTokenSecret } from "@/lib/env.server";

/**
 * TOKENS DE GESTÃO DE MARCAÇÃO.
 *
 * Cada notificação enviada ao fisioterapeuta traz um link com um token que
 * autoriza gerir AQUELA marcação — e só aquela.
 *
 * FORMATO
 *
 *     base64url(payload) . base64url(HMAC-SHA256(segredo, payload))
 *
 * É o mesmo princípio de um JWT, mas escrito à mão em vinte linhas em vez de
 * trazer uma biblioteca inteira. Não precisamos de algoritmos negociáveis nem
 * de campos padronizados: há um emissor, um verificador e um caso de uso.
 *
 * O QUE ISTO GARANTE
 *
 *   - Integridade: o payload não pode ser alterado sem invalidar a assinatura.
 *   - Autoria: só quem tem o segredo consegue emitir um token válido.
 *   - Validade: expira, para um email antigo reencaminhado não continuar a
 *     autorizar alterações indefinidamente.
 *
 * O QUE ISTO NÃO GARANTE
 *
 *   - Confidencialidade. O payload é legível por quem tiver o token — é
 *     base64, não cifra. Por isso só leva o id do evento, nunca dados do
 *     doente.
 *   - Uso único. Quem tiver o link pode voltar a usá-lo até expirar. É
 *     aceitável: as ações são idempotentes (confirmar duas vezes deixa o mesmo
 *     estado) e o destinatário é o próprio fisioterapeuta.
 */

/** Ações que um token pode autorizar. */
export type BookingAction = "confirm" | "decline";

interface TokenPayload {
  /** Id do evento no Google Calendar. */
  eventId: string;
  /** Expiração, em segundos desde a época. */
  exp: number;
}

/**
 * Validade dos links.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * PORQUE 14 DIAS E NÃO 45
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Este token vai numa QUERY STRING, e as query strings acabam em sítios que não
 * controlamos: registos de acesso da plataforma, histórico do browser, e
 * gateways de segurança de email que reescrevem e arquivam ligações. Quem leia
 * um desses sítios fica com uma credencial que funciona.
 *
 * O que ela dá: ver o nome, o email e a hora da consulta de um doente, e — se o
 * fisioterapeuta ainda não tiver decidido — tomar a decisão por ele.
 *
 * A janela de exposição é o único parâmetro que controlamos sem mudar o
 * desenho, por isso está apertada ao que a decisão realmente precisa. 45 dias
 * cobriam "o horizonte de marcação mais folga"; mas a decisão é tomada em
 * horas, não em semanas, e um link que continua a abrir dados de um doente mês
 * e meio depois é exposição sem contrapartida.
 *
 * Depois de expirar, a marcação gere-se na mesma diretamente no Google
 * Calendar — a página de decisão é uma conveniência, não a única via.
 */
const TOKEN_TTL_SECONDS = 14 * 24 * 60 * 60;

function base64url(value: Buffer | string): string {
  return Buffer.from(value).toString("base64url");
}

function sign(payload: string): string {
  return createHmac("sha256", bookingTokenSecret()).update(payload).digest("base64url");
}

export function createBookingToken(eventId: string): string {
  const payload: TokenPayload = {
    eventId,
    exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS,
  };

  const encoded = base64url(JSON.stringify(payload));
  return `${encoded}.${sign(encoded)}`;
}

export type TokenResult =
  | { valid: true; eventId: string }
  | { valid: false; reason: "malformed" | "badSignature" | "expired" };

export function verifyBookingToken(token: string): TokenResult {
  const parts = token.split(".");
  if (parts.length !== 2) return { valid: false, reason: "malformed" };

  const [encoded, signature] = parts;

  /*
   * COMPARAÇÃO EM TEMPO CONSTANTE.
   *
   * Um `===` normal sai no primeiro byte diferente. Medindo o tempo de resposta
   * a milhares de tentativas, um atacante consegue descobrir a assinatura byte
   * a byte — é o ataque de temporização clássico. `timingSafeEqual` compara
   * sempre o buffer inteiro.
   *
   * Os buffers têm de ter o mesmo tamanho, senão a função lança; por isso o
   * comprimento é verificado antes, e essa verificação não revela nada de útil.
   */
  const expected = Buffer.from(sign(encoded));
  const received = Buffer.from(signature);

  if (expected.length !== received.length) return { valid: false, reason: "badSignature" };
  if (!timingSafeEqual(expected, received)) return { valid: false, reason: "badSignature" };

  let payload: TokenPayload;
  try {
    payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as TokenPayload;
  } catch {
    return { valid: false, reason: "malformed" };
  }

  if (typeof payload.eventId !== "string" || typeof payload.exp !== "number") {
    return { valid: false, reason: "malformed" };
  }

  /*
   * A expiração é verificada DEPOIS da assinatura, de propósito: um token com
   * assinatura inválida não merece que se leia sequer o seu conteúdo.
   */
  if (payload.exp < Math.floor(Date.now() / 1000)) return { valid: false, reason: "expired" };

  return { valid: true, eventId: payload.eventId };
}
