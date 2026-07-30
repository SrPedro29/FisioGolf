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

  /*
   * Os headers de segurança (CSP com nonce, HSTS, Permissions-Policy, ...)
   * entram na Fase 4, no proxy.ts, para que a CSP possa ter um nonce por
   * pedido — algo impossível numa configuração estática de headers.
   */
};

export default withNextIntl(nextConfig);
