import "server-only";

import { env } from "@/lib/env";

/**
 * O site atual deve ser indexado pelos motores de busca?
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * PORQUE NÃO CHEGA VERIFICAR O `https://`
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * A primeira versão desta regra vivia duplicada no `robots.ts` e no metadata do
 * layout, e era só `NEXT_PUBLIC_SITE_URL.startsWith("https://")`. Funcionava em
 * localhost, e falhava exatamente onde interessa.
 *
 * Na Vercel, as variáveis de ambiente são normalmente definidas para os três
 * ambientes ao mesmo tempo. Quem puser `NEXT_PUBLIC_SITE_URL` com o domínio
 * real — que é o que é preciso fazer — fica com esse valor também nas
 * PRÉ-VISUALIZAÇÕES. E aí a verificação do `https://` passa, e cada
 * pré-visualização de cada branch anuncia `Allow: /`.
 *
 * O resultado é conteúdo duplicado a competir com o domínio real, servido de um
 * URL que ninguém controla, com conteúdo por acabar. Sai do índice em semanas,
 * não em horas.
 *
 * `VERCEL_ENV` é definido automaticamente pela plataforma (`production`,
 * `preview` ou `development`) e não pode ser confundido por engano na
 * configuração. Fora da Vercel a variável não existe, e aí a regra do `https://`
 * volta a ser suficiente.
 *
 * Errar por não indexar é barato; o contrário não.
 */
export function isIndexable(): boolean {
  const isHttps = env.NEXT_PUBLIC_SITE_URL.startsWith("https://");
  const vercelEnv = process.env.VERCEL_ENV;

  /* Fora da Vercel (localhost, outro alojamento): decide o protocolo. */
  if (!vercelEnv) return isHttps;

  return isHttps && vercelEnv === "production";
}
