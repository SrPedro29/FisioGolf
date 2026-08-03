import { defineRouting } from "next-intl/routing";

/**
 * CONFIGURAÇÃO DE ROTAS MULTILINGUE.
 *
 * Duas decisões que valem explicação:
 *
 * 1. `localePrefix: "as-needed"`
 *    O português — mercado primário — fica na raiz (`/`, `/agendamento`), sem
 *    prefixo. O inglês fica em `/en`. Alternativa seria "always" (`/pt/...`),
 *    mas isso obriga a um redirect na página de entrada e dilui o domínio
 *    principal aos olhos do Google.
 *
 * 2. `pathnames` traduzidos
 *    `/agendamento` em PT e `/booking` em EN — o MESMO ficheiro de página.
 *    Um golfista britânico a pesquisar "golf physio booking" encontra um URL
 *    em inglês; um português encontra um URL português. É SEO real, não
 *    cosmética. A chave do objeto é o caminho INTERNO (o nome da pasta em
 *    app/[locale]/), e os valores são os caminhos públicos por idioma.
 */

export const locales = ["pt", "en"] as const;
export type Locale = (typeof locales)[number];

/** Idioma por omissão: mercado primário. */
export const defaultLocale: Locale = "pt";

/**
 * Mapa idioma -> código BCP 47 para o atributo `lang` do <html>.
 * "pt-PT" e não "pt": o brief pede português de Portugal, e leitores de ecrã
 * usam este código para escolher a pronúncia correta.
 */
export const htmlLang: Record<Locale, string> = {
  pt: "pt-PT",
  en: "en-GB",
};

export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: "as-needed",
  pathnames: {
    "/": "/",
    "/agendamento": {
      pt: "/agendamento",
      en: "/booking",
    },
    "/contacto": {
      pt: "/contacto",
      en: "/contact",
    },
    "/politica-de-privacidade": {
      pt: "/politica-de-privacidade",
      en: "/privacy-policy",
    },
    /* Página interna de referência do sistema de design. Igual nos dois
       idiomas porque não é conteúdo público (está marcada noindex). */
    "/design": "/design",
    /* Página de confirmação de marcações. Só o fisioterapeuta lá chega, a
       partir de um link no email — sempre em português, sem tradução. */
    "/gestao-marcacao": "/gestao-marcacao",
  },
});

/**
 * Type guard. Usado no layout para rejeitar `/xx/...` com 404 em vez de
 * renderizar uma página vazia — e para estreitar o tipo de `string` para
 * `Locale`, o que o TypeScript exige antes de indexar `htmlLang`.
 */
export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}
