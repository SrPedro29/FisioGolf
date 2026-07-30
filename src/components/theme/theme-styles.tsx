import { buildThemesCss } from "@/lib/theme/palettes";
import { buildThemeInitScript } from "@/lib/theme/theme-script";

/**
 * Server Component. Emite, uma única vez por página:
 *
 *   1. o CSS de TODAS as paletas (blocos [data-theme="..."]);
 *   2. o script síncrono que aplica o tema guardado antes do primeiro paint.
 *
 * O CSS é gerado a partir de src/lib/theme/palettes.ts, logo nunca divergem.
 * Custo: ~1,5 kB inline — mais barato que um pedido de rede extra, e elimina
 * qualquer possibilidade de flash.
 *
 * `nonce` é encaminhado para satisfazer a Content-Security-Policy (Fase 4).
 * Sem ele, um CSP estrito bloquearia estes dois blocos inline.
 */
export function ThemeStyles({ nonce }: { nonce?: string }) {
  return (
    <>
      {/*
        `dangerouslySetInnerHTML` é seguro nos dois casos: o conteúdo é gerado
        a partir de constantes do próprio código, e cada cor é validada como
        hex por `assertHex` antes de entrar no CSS. Nada aqui vem do
        utilizador, de uma query string ou de uma base de dados.
      */}
      <style nonce={nonce} dangerouslySetInnerHTML={{ __html: buildThemesCss() }} />
      <script nonce={nonce} dangerouslySetInnerHTML={{ __html: buildThemeInitScript() }} />
    </>
  );
}
