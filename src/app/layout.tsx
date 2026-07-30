import type { ReactNode } from "react";

import "./globals.css";

/**
 * ROOT LAYOUT — deliberadamente vazio.
 *
 * As tags <html> e <body> vivem em `app/[locale]/layout.tsx`, porque só lá se
 * conhece o idioma e é possível escrever `lang="pt-PT"` ou `lang="en-GB"`
 * corretamente. O atributo `lang` errado faz um leitor de ecrã ler português
 * com pronúncia inglesa — falha de acessibilidade real (WCAG 3.1.1), não
 * detalhe cosmético.
 *
 * O Next exige que exista um layout na raiz de `app/`, por isso este passa
 * apenas os filhos adiante. É o padrão recomendado pelo next-intl.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return children;
}
