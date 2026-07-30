import createMiddleware from "next-intl/middleware";

import { routing } from "@/i18n/routing";

/**
 * PROXY (no Next 16 é o novo nome do middleware; `middleware.ts` continua a
 * funcionar mas está a caminho da depreciação).
 *
 * Responsabilidades:
 *   - detetar o idioma (cookie NEXT_LOCALE -> header Accept-Language -> default);
 *   - reescrever `/en/booking` para o caminho interno `/[locale]/agendamento`;
 *   - redirecionar `/pt/...` para `/...` (localePrefix: "as-needed").
 *
 * Na Fase 4 acrescenta-se aqui a Content-Security-Policy com nonce por pedido,
 * porque é o único ponto que corre antes de qualquer renderização.
 */
export default createMiddleware(routing);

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
   */
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
