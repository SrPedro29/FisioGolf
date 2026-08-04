import type { MetadataRoute } from "next";

import { getPathname } from "@/i18n/navigation";
import { htmlLang, locales, type Locale } from "@/i18n/routing";
import { env } from "@/lib/env";

/**
 * SITEMAP.
 *
 * Gerado a partir dos `pathnames` do next-intl, e não escrito à mão. Uma lista
 * manual fica desatualizada na primeira página nova — e um sitemap que aponta
 * para páginas inexistentes vale menos do que não ter sitemap nenhum.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * O QUE FICA DE FORA, E PORQUÊ
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *   /design                  interna, `noindex`
 *   /gestao-marcacao         só acessível com token; `noindex, nofollow`
 *   /politica-de-privacidade ainda é um placeholder marcado `noindex`
 *
 * A regra é simples e não deve ser quebrada: **uma página `noindex` nunca entra
 * no sitemap**. Os dois sinais contradizem-se — um diz "indexa isto", o outro
 * "não indexes" — e o Google reporta-o como erro na Search Console. Quando a
 * política de privacidade tiver texto real, passa a indexável e entra aqui.
 */

/** Caminhos internos públicos. Os públicos por idioma saem do `getPathname`. */
const PUBLIC_ROUTES = ["/", "/agendamento", "/contacto"] as const;

function absolute(locale: Locale, href: (typeof PUBLIC_ROUTES)[number]): string {
  return new URL(getPathname({ href, locale }), env.NEXT_PUBLIC_SITE_URL).toString();
}

export default function sitemap(): MetadataRoute.Sitemap {
  /*
   * Uma data por build, e não `new Date()` por entrada.
   *
   * `lastModified` deve indicar quando o conteúdo mudou. Não temos CMS nem
   * datas por página, e o momento do build é a melhor aproximação honesta:
   * muda quando publicamos e mais nada. Um `new Date()` avaliado a cada pedido
   * diria "mudou agora" em todas as páginas, todas as vezes — e os motores de
   * busca aprendem depressa a ignorar um sinal desses.
   */
  const lastModified = new Date();

  return PUBLIC_ROUTES.map((href) => ({
    /* O URL canónico é o português: mercado primário, sem prefixo. */
    url: absolute("pt", href),
    lastModified,
    /*
     * As alternativas usam o código BCP 47 completo ("pt-PT", "en-GB") e não
     * "pt"/"en". É o mesmo código do `hreflang` no `<head>`; divergir entre os
     * dois é uma inconsistência que o Google assinala.
     */
    alternates: {
      languages: Object.fromEntries(
        locales.map((locale) => [htmlLang[locale], absolute(locale, href)]),
      ),
    },
  }));
}
