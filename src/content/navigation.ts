/**
 * Estrutura de navegação. Dados puros — sem JSX, sem tradução.
 *
 * `key` é a chave em `messages/*.json` sob o namespace `nav`, e não o texto em
 * si. Assim a mesma estrutura serve os dois idiomas, e o Header e o Footer
 * partilham uma única definição de "quais são as secções do site".
 *
 * As âncoras (`hash`) são slugs fixos, iguais nos dois idiomas de propósito:
 * ids duplicados por idioma multiplicariam por dois os pontos de falha entre a
 * navegação e as secções, sem ganho real de SEO.
 */

export interface NavSection {
  key: "about" | "services" | "benefits" | "testimonials" | "location";
  hash: `#${string}`;
}

/**
 * Secções da landing, na ordem em que aparecem na página.
 *
 * ⚠️ ESTA LISTA TEM DE ESPELHAR AS SECÇÕES REALMENTE RENDERIZADAS em
 * `app/[locale]/page.tsx`. Um item aqui sem a secção correspondente na página
 * produz um link que não faz nada: o browser acrescenta o hash ao URL e fica
 * tudo igual. Não há erro, não há 404 — só um link morto.
 *
 * Foi por isso que "testimonials" saiu daqui ao mesmo tempo que saiu da página.
 */
export const MAIN_NAV: readonly NavSection[] = [
  { key: "about", hash: "#sobre" },
  { key: "services", hash: "#servicos" },
  { key: "benefits", hash: "#beneficios" },
  // Desativado — ver "Secção de testemunhos" no README.
  // { key: "testimonials", hash: "#testemunhos" },
  { key: "location", hash: "#localizacao" },
] as const;
