import type { MetadataRoute } from "next";

import { env } from "@/lib/env";
import { isIndexable } from "@/lib/seo/indexable";

/**
 * robots.txt.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * A TRAVA DE PRÉ-PRODUÇÃO
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Fora de produção, isto bloqueia tudo. A decisão está em
 * [`isIndexable()`](src/lib/seo/indexable.ts), partilhada com o `robots` do
 * metadata para as duas não poderem divergir — e a nota lá explica porque não
 * basta verificar o `https://`.
 *
 * Melhor errar por não indexar. Uma página que devia estar no índice e não está
 * resolve-se em horas; o contrário, não.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * O QUE `Disallow` REALMENTE FAZ — E O QUE NÃO FAZ
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Impede o RASTREIO por robôs que respeitem o ficheiro. Não é controlo de
 * acesso: o robots.txt é público, e listar um caminho aqui é anunciá-lo.
 *
 * Por isso `/gestao-marcacao` está protegida por um token assinado, e não por
 * esta linha. O `Disallow` serve apenas para não desperdiçar orçamento de
 * rastreio numa página que nunca deve aparecer em pesquisas — a defesa real
 * está no token.
 */
export default function robots(): MetadataRoute.Robots {
  if (!isIndexable()) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        /* Rotas de API: não são conteúdo e algumas custam quota do Google. */
        "/api/",
        /* Decisão de marcações — protegida por token, mas fora do índice. */
        "/gestao-marcacao",
        /* Referência interna do sistema de design. */
        "/design",
      ],
    },
    sitemap: new URL("/sitemap.xml", env.NEXT_PUBLIC_SITE_URL).toString(),
    host: env.NEXT_PUBLIC_SITE_URL,
  };
}
