import "server-only";

import { allowedOrigins } from "@/lib/env.server";

/**
 * Extração de contexto do pedido: IP do cliente e verificação de origem.
 */

/**
 * IP do cliente, tal como reportado pelos headers do proxy.
 *
 * ⚠️ HONESTIDADE SOBRE O QUE ISTO VALE
 *
 * `x-forwarded-for` é escrito pelo cliente e só é de confiança se um proxy de
 * confiança o substituir. Na Vercel, o edge reescreve estes headers, pelo que o
 * primeiro elemento é fiável. Em self-hosting atrás de um Nginx mal configurado
 * (ou exposto diretamente), um atacante pode enviar o valor que quiser.
 *
 * Mesmo com o IP correto, rate limiting por IP é **atrito, não barreira**: quem
 * quer contornar usa uma botnet ou proxies residenciais e roda IPs à vontade.
 * O objetivo real é travar o abuso trivial — um script simples num laço — e
 * limitar o custo de envio de emails. Para bloquear um atacante determinado
 * seria preciso outra camada (CAPTCHA, prova de trabalho, moderação).
 *
 * Lê o PRIMEIRO elemento da lista: é o cliente original. Os seguintes são os
 * proxies pelos quais o pedido passou.
 */
export function clientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }

  /* Fallbacks de plataformas específicas. */
  return (
    request.headers.get("x-real-ip")?.trim() ??
    request.headers.get("cf-connecting-ip")?.trim() ??
    /*
     * Sem header nenhum (desenvolvimento local, ou testes). Devolvemos um valor
     * constante em vez de string vazia para que o rate limit continue a
     * funcionar em dev — caso contrário todas as chaves colidiriam com "".
     */
    "unknown"
  );
}

/**
 * Verificação de origem — a defesa relevante em vez de um token CSRF.
 *
 * PORQUE NÃO UM TOKEN CSRF CLÁSSICO
 *
 * O CSRF explora credenciais que o browser envia automaticamente: cookies de
 * sessão. Este endpoint não tem sessão, não tem autenticação e não lê cookies —
 * não há nada para "montar". Um token CSRF aqui protegeria contra nada e
 * acrescentaria estado a manter.
 *
 * O problema REAL é outro: outro site pode apontar um formulário ao nosso
 * endpoint e usá-lo para enviar emails à custa da nossa quota. É isso que a
 * verificação de origem resolve.
 *
 * Duas camadas, ambas necessárias:
 *
 *   1. Origin === Host do próprio pedido.
 *      Cobre qualquer domínio onde a app corra (produção, pré-visualizações da
 *      Vercel, localhost) sem configuração. Um site terceiro tem Origin
 *      diferente do nosso Host, logo é recusado.
 *
 *   2. Lista explícita em ALLOWED_ORIGINS.
 *      Para o caso de um domínio servido através de um proxy que altere o Host.
 *
 * Complementa-se com a exigência de `Content-Type: application/json` no handler:
 * um <form> HTML só consegue enviar urlencoded/multipart, e para enviar JSON
 * cross-origin o browser é obrigado a fazer preflight CORS — que não
 * respondemos. Juntas, as duas condições fecham o vetor.
 */
export function isTrustedOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");

  /*
   * Sem header Origin. Os browsers enviam-no sempre em POST, pelo que a
   * ausência indica um cliente que não é browser (curl, script). Recusamos:
   * é mais seguro falhar fechado, e o formulário real nunca cai aqui.
   */
  if (!origin) return false;

  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    /* Origin malformado — recusa. */
    return false;
  }

  const host = request.headers.get("host");
  if (host && originHost === host) return true;

  return allowedOrigins().some((allowed) => {
    try {
      return new URL(allowed).host === originHost;
    } catch {
      /* Entrada mal escrita no .env — ignora em vez de rebentar o pedido. */
      return false;
    }
  });
}
