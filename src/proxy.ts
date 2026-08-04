import { NextRequest, type NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";

import { routing } from "@/i18n/routing";
import {
  buildCsp,
  createNonce,
  needsNonce,
  securityHeaders,
  themeScriptHash,
} from "@/lib/http/security-headers";
import { buildThemeInitScript } from "@/lib/theme/theme-script";

/**
 * PROXY (no Next 16 é o novo nome do middleware; `middleware.ts` continua a
 * funcionar mas está a caminho da depreciação).
 *
 * Responsabilidades:
 *   - detetar o idioma (cookie NEXT_LOCALE -> header Accept-Language -> default);
 *   - reescrever `/en/booking` para o caminho interno `/[locale]/agendamento`;
 *   - redirecionar `/pt/...` para `/...` (localePrefix: "as-needed");
 *   - aplicar a Content-Security-Policy e os restantes cabeçalhos de segurança.
 *
 * É o único ponto que corre antes de qualquer renderização, e por isso o único
 * onde um nonce por pedido pode existir.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * COMO O NONCE CHEGA À PÁGINA
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * O Next lê o nonce do cabeçalho `Content-Security-Policy` do PEDIDO (não da
 * resposta) e aplica-o sozinho a todos os scripts que emite. Ou seja, o nonce
 * tem de estar nos cabeçalhos do pedido antes de a renderização começar.
 *
 * O caminho normal seria `NextResponse.next({ request: { headers } })`, mas
 * aqui a resposta é produzida pelo middleware do next-intl, que faz o rewrite
 * do idioma. Felizmente ele constrói os cabeçalhos do pedido a partir dos que
 * recebe:
 *
 *     const headers = new Headers(request.headers);
 *     headers.set(HEADER_LOCALE_NAME, locale);
 *     return NextResponse.rewrite(urlObj, { request: { headers } });
 *
 * Logo, basta entregar-lhe um pedido que JÁ traz o nonce. É o que a cópia
 * abaixo faz — e é a razão de o nonce ser posto no pedido e não na resposta.
 * Verificado no HTML gerado: os scripts saem com `nonce=` igual ao do
 * cabeçalho.
 */

const handleI18n = createMiddleware(routing);

export default async function proxy(request: NextRequest): Promise<NextResponse> {
  const isDev = process.env.NODE_ENV === "development";
  const isHttps = request.nextUrl.protocol === "https:";

  /*
   * Só a página de decisão de marcações leva nonce. Ver a justificação completa
   * em `security-headers.ts`: um nonce obriga a renderização dinâmica, e
   * aplicá-lo a tudo desligaria o SSG da landing.
   */
  const strict = needsNonce(request.nextUrl.pathname);
  const nonce = strict ? createNonce() : undefined;

  /*
   * O hash só é calculado no caminho estrito — é lá que `'strict-dynamic'`
   * bloquearia o script de tema. Nas restantes páginas o `'unsafe-inline'` já o
   * cobre, e calcular o hash seria trabalho por nada em cada pedido.
   */
  const extraScriptSources = strict ? [await themeScriptHash(buildThemeInitScript())] : [];

  const csp = buildCsp({ nonce, extraScriptSources, isDev, isHttps });

  let response: NextResponse;

  if (nonce) {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-nonce", nonce);
    /* É DESTE cabeçalho que o Next extrai o nonce — ver a nota acima. */
    requestHeaders.set("content-security-policy", csp);

    response = handleI18n(new NextRequest(request, { headers: requestHeaders }));
  } else {
    response = handleI18n(request);
  }

  /* A resposta leva a mesma política: é ela que o browser aplica de facto. */
  response.headers.set("content-security-policy", csp);

  for (const [header, value] of Object.entries(securityHeaders(isHttps))) {
    response.headers.set(header, value);
  }

  return response;
}

export const config = {
  /*
   * Excluímos explicitamente:
   *   api      -> as rotas de API não têm idioma; prefixá-las quebrava os fetch
   *   _next    -> assets do build
   *   _vercel  -> instrumentação da plataforma
   *   .*\..*   -> qualquer ficheiro com extensão (favicon.ico, robots.txt, ...)
   *
   * Sem este matcher o proxy corria em TODOS os pedidos, incluindo imagens —
   * desperdício de invocações e latência acrescentada em cada asset.
   *
   * Consequência a conhecer: as rotas de `/api` não recebem estes cabeçalhos.
   * Devolvem sempre JSON com `Content-Type` explícito e nunca HTML, pelo que
   * não há documento onde uma CSP se aplique.
   */
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
