/**
 * Contraste WCAG 2.1 — versão TypeScript, usada em runtime pelo Theme Lab.
 *
 * NOTA sobre duplicação: `scripts/check-contrast.mjs` tem a sua própria cópia
 * desta matemática. É deliberado — o script corre em Node puro sem passo de
 * compilação, e não pode importar TypeScript. São ~15 linhas de uma fórmula
 * fixada por especificação do W3C, que não vai mudar. O custo de as duplicar é
 * menor que o de introduzir um build step só para as partilhar.
 *
 * Referência: https://www.w3.org/TR/WCAG21/#dfn-relative-luminance
 */

function expandHex(hex: string): string {
  return hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
}

function relativeLuminance(hex: string): number {
  const full = expandHex(hex);
  const channels = [1, 3, 5].map((offset) => {
    const value = parseInt(full.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/** Razão de contraste entre duas cores hex. Vai de 1 (igual) a 21 (preto/branco). */
export function contrastRatio(foreground: string, background: string): number {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export type ContrastLevel = "AAA" | "AA" | "AA-large" | "fail";

/** Classifica um par para texto de tamanho normal. */
export function contrastLevel(ratio: number): ContrastLevel {
  if (ratio >= 7) return "AAA";
  if (ratio >= 4.5) return "AA";
  if (ratio >= 3) return "AA-large";
  return "fail";
}
