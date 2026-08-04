"use client";

import dynamic from "next/dynamic";

/**
 * Porta de entrada do Theme Lab.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * NÃO RENDERIZAR ≠ NÃO ENTREGAR
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * O layout já não renderizava o painel com a bandeira a `false` — isso sempre
 * funcionou. O que não acontecia era o código deixar de ser ENTREGUE: um
 * `import` estático no topo do layout mantém o módulo vivo no empacotador, e
 * medimos o painel inteiro nos chunks do cliente de um build de produção.
 *
 * Não era uma fuga de dados — as paletas são públicas e o painel não pode ser
 * aberto —, mas era ferramenta de desenvolvimento descarregada por cada
 * visitante.
 *
 * `dynamic()` põe o painel num chunk à parte, que só é pedido se a condição for
 * verdadeira. Em produção nunca é.
 *
 * `ssr: false` porque o painel só faz sentido depois de haver `localStorage` — e
 * é também a razão de este ficheiro ser um Client Component: `next/dynamic` com
 * `ssr: false` não é permitido num Server Component.
 */
const ThemeLab = dynamic(() => import("./theme-lab").then((mod) => mod.ThemeLab), {
  ssr: false,
});

export function ThemeLabGate() {
  /*
   * `process.env.NEXT_PUBLIC_*` diretamente, e não o `env` validado: o Next
   * substitui-o por um literal no build, o que permite ao empacotador ver o
   * ramo morto. O `env` sai de um `safeParse` em tempo de execução — correto,
   * mas opaco para quem empacota.
   */
  if (process.env.NEXT_PUBLIC_THEME_LAB !== "true") return null;
  return <ThemeLab />;
}
