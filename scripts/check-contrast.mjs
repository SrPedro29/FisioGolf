/**
 * Verificação de contraste WCAG 2.1 para TODAS as paletas.
 *
 * Corre com: npm run check:contrast
 *
 * Porque existe: afirmar "isto passa AA" sem medir é adivinhar. Este script
 * calcula a razão de contraste real de cada par texto/fundo em cada tema e
 * falha com exit code 1 se algum par ficar abaixo do mínimo. Assim, mexer numa
 * cor no Theme Lab e colar aqui nunca introduz um problema de acessibilidade
 * em silêncio.
 *
 * Mínimos aplicados (WCAG 2.1 nível AA):
 *   - texto normal          4.5:1  (1.4.3)
 *   - texto grande (>=24px) 3.0:1  (1.4.3)
 *   - componentes/bordas    3.0:1  (1.4.11)
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const PALETTES_PATH = resolve(HERE, "../src/lib/theme/palettes.ts");

/* --- extração das paletas -------------------------------------------------- */

/**
 * Lemos o ficheiro TS como texto em vez de o importar: evita ter de compilar
 * TypeScript só para ler constantes.
 *
 * Começamos a leitura no `export const THEMES` — sem isto, blocos com a mesma
 * forma noutros sítios do ficheiro (por exemplo `fonts: {` dentro da interface
 * `ThemeDefinition`) seriam confundidos com um tema.
 */
function extractThemes(source) {
  const start = source.indexOf("export const THEMES");
  if (start === -1) {
    throw new Error("Bloco `export const THEMES` não encontrado em palettes.ts.");
  }

  const lines = source.slice(start).split("\n");
  const themes = {};
  let currentId = null;
  let inColors = false;

  for (const line of lines) {
    if (currentId === null) {
      // Fim do objeto THEMES.
      if (/^\};?\s*$/.test(line)) break;

      const idMatch = /^ {2}(\w+):\s*\{\s*$/.exec(line);
      if (idMatch) {
        currentId = idMatch[1];
        themes[currentId] = {};
      }
      continue;
    }

    if (!inColors && /^ {4}colors:\s*\{\s*$/.test(line)) {
      inColors = true;
      continue;
    }

    if (inColors) {
      const colorMatch = /^ {6}(\w+):\s*"(#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}))",?\s*$/.exec(line);
      if (colorMatch) {
        themes[currentId][colorMatch[1]] = colorMatch[2];
        continue;
      }
      if (/^ {4}\},?\s*$/.test(line)) {
        inColors = false;
      }
      continue;
    }

    if (/^ {2}\},?\s*$/.test(line)) {
      currentId = null;
    }
  }

  return themes;
}

/* --- matemática de contraste (WCAG 2.1, secção de definições) -------------- */

function hexToRgb(hex) {
  const normalized =
    hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
  return [
    parseInt(normalized.slice(1, 3), 16),
    parseInt(normalized.slice(3, 5), 16),
    parseInt(normalized.slice(5, 7), 16),
  ];
}

/** Luminância relativa — https://www.w3.org/TR/WCAG21/#dfn-relative-luminance */
function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a, b) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

/* --- pares a verificar ----------------------------------------------------- */

/** [tokenTexto, tokenFundo, mínimo, descrição] */
const PAIRS = [
  ["foreground", "background", 4.5, "corpo de texto na página"],
  ["mutedForeground", "background", 4.5, "texto secundário na página"],
  ["surfaceForeground", "surface", 4.5, "texto em cartão"],
  ["mutedForeground", "surface", 4.5, "texto secundário em cartão"],
  ["mutedForeground", "muted", 4.5, "texto em bloco muted"],
  ["foreground", "muted", 4.5, "texto forte em bloco muted"],
  ["primaryForeground", "primary", 4.5, "texto em botão primário"],
  ["accentForeground", "accent", 4.5, "texto em botão de acento"],
  ["primary", "background", 3.0, "título/ícone primário na página"],
  ["primary", "surface", 3.0, "título/ícone primário em cartão"],
  ["ring", "background", 3.0, "anel de foco na página"],
  ["ring", "surface", 3.0, "anel de foco em cartão"],
  ["border", "surface", 1.2, "borda de cartão (apenas decorativa)"],
];

/* --- execução -------------------------------------------------------------- */

const source = readFileSync(PALETTES_PATH, "utf8");
const themes = extractThemes(source);
const themeIds = Object.keys(themes).filter((id) => Object.keys(themes[id]).length > 0);

if (themeIds.length === 0) {
  console.error(
    "Nenhuma paleta encontrada em src/lib/theme/palettes.ts — o parser precisa de revisão.",
  );
  process.exit(1);
}

let failures = 0;
let warnings = 0;

for (const id of themeIds) {
  const colors = themes[id];
  const rows = [];

  for (const [fgToken, bgToken, min, label] of PAIRS) {
    const fg = colors[fgToken];
    const bg = colors[bgToken];
    if (!fg || !bg) {
      console.error(`  ! ${id}: token em falta (${fgToken} ou ${bgToken})`);
      failures += 1;
      continue;
    }
    const ratio = contrastRatio(fg, bg);
    const pass = ratio >= min;
    if (!pass) failures += 1;
    else if (ratio < min * 1.15) warnings += 1;

    rows.push({
      par: `${fgToken} / ${bgToken}`,
      ratio: `${ratio.toFixed(2)}:1`,
      min: `${min.toFixed(1)}:1`,
      estado: pass ? (ratio < min * 1.15 ? "limite" : "ok") : "FALHA",
      uso: label,
    });
  }

  console.log(`\n=== ${id} ===`);
  console.table(rows);
}

console.log("");
if (failures > 0) {
  console.error(
    `${failures} par(es) abaixo do mínimo WCAG AA. Corrige as cores em src/lib/theme/palettes.ts.`,
  );
  process.exit(1);
}
console.log(
  `Todas as ${themeIds.length} paletas passam WCAG 2.1 AA${warnings > 0 ? ` (${warnings} par(es) no limite — margem pequena, evita escurecer fundos)` : ""}.`,
);
