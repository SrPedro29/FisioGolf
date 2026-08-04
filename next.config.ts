import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

/**
 * O plugin do next-intl aponta para o ficheiro de configuração por pedido e
 * gera os tipos das mensagens, o que dá autocompletar em `t("...")` e torna
 * uma chave inexistente num erro de compilação.
 */
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  reactStrictMode: true,

  /**
   * SEGURANÇA: remove o header `X-Powered-By: Next.js`. Não impede um atacante
   * determinado, mas não há razão para anunciar a stack e a sua versão.
   */
  poweredByHeader: false,

  /** Barra final consistente evita conteúdo duplicado aos olhos do Google. */
  trailingSlash: false,

  images: {
    /* AVIF primeiro, WebP como fallback: fotografia de qualidade sem peso. */
    formats: ["image/avif", "image/webp"],
  },

  experimental: {
    /**
     * 404 GLOBAL — necessária, não opcional, por causa da forma deste projeto.
     *
     * O `<html>` deste site vive em `app/[locale]/layout.tsx`, porque só lá se
     * conhece o idioma e se pode escrever `lang="pt-PT"`. O layout da raiz
     * devolve apenas os filhos.
     *
     * Consequência: um `not-found.tsx` normal não consegue compor um documento.
     * O Next tenta, não encontra `<html>` acima dele, e devolve o documento
     * interno `__next_error__` — 404 na mesma, mas sem estilos, sem tradução e
     * sem `lang`. Verificado: a nossa página chegava a renderizar, mas dentro
     * de um invólucro que não era o nosso.
     *
     * A própria documentação do Next aponta este caso por nome — "root layout
     * definido com segmentos dinâmicos de topo" — e indica o `global-not-found`
     * como resposta. É experimental; o custo de a bandeira mudar é uma página
     * de erro, não o site.
     */
    globalNotFound: true,
  },

  /*
   * Os headers de segurança (CSP com nonce, HSTS, Permissions-Policy, ...)
   * entram na Fase 4, no proxy.ts, para que a CSP possa ter um nonce por
   * pedido — algo impossível numa configuração estática de headers.
   */
};

export default withNextIntl(nextConfig);
