/**
 * REGISTO CENTRAL DE TEMAS — única fonte de verdade.
 *
 * Porque é que isto vive em TypeScript e não em CSS?
 * Porque três consumidores precisam da mesma informação:
 *   1. o CSS servido na página (gerado por `buildThemesCss`);
 *   2. o painel Theme Lab, que precisa de labels e da lista de tokens;
 *   3. o script de verificação de contraste WCAG (`scripts/check-contrast.mjs`).
 *
 * Mantendo as cores num só sítio, nunca há divergência entre o que o Lab
 * mostra e o que o browser pinta. O CSS é derivado, não escrito à mão.
 *
 * Para PERSONALIZAR: edita `custom` mais abaixo (ou usa o Theme Lab no
 * browser e clica em "Copiar TS" para gerar este bloco automaticamente).
 */

/* -------------------------------------------------------------------------- */
/* Tipos                                                                       */
/* -------------------------------------------------------------------------- */

export const THEME_IDS = ["fairway", "clinical", "sage", "custom"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

/** Tema usado quando não há preferência guardada. Muda aqui o default final. */
export const DEFAULT_THEME: ThemeId = "fairway";

/**
 * Tokens SEMÂNTICOS, não literais. Nunca `verde` ou `dourado` — sempre o
 * papel que a cor desempenha. É isto que permite trocar de paleta sem tocar
 * num único componente.
 */
export const COLOR_TOKENS = [
  "background",
  "foreground",
  "surface",
  "surfaceForeground",
  "primary",
  "primaryForeground",
  "accent",
  "accentForeground",
  "muted",
  "mutedForeground",
  "border",
  "ring",
] as const;
export type ColorToken = (typeof COLOR_TOKENS)[number];
export type ThemeColors = Record<ColorToken, string>;

/** Variáveis CSS das fontes carregadas via next/font (ver lib/theme/fonts.ts). */
export const FONT_VARS = [
  "--font-inter",
  "--font-geist",
  "--font-fraunces",
  "--font-instrument-sans",
  "--font-instrument-serif",
] as const;
export type FontVar = (typeof FONT_VARS)[number];

export interface ThemeDefinition {
  id: ThemeId;
  /** Nome mostrado no Theme Lab. */
  label: string;
  /** Intenção de design — porque escolherias este tema. */
  description: string;
  colors: ThemeColors;
  fonts: {
    /** Títulos e números grandes. */
    display: FontVar;
    /** Corpo de texto e UI. */
    sans: FontVar;
  };
  /** Raio base dos cantos. Afeta toda a escala `rounded-*` via calc(). */
  radius: string;
}

/* -------------------------------------------------------------------------- */
/* Tokens de estado — partilhados por todos os temas                           */
/* -------------------------------------------------------------------------- */

/**
 * Erro e sucesso NÃO variam por tema, de propósito: são sinais convencionais.
 * Um "sucesso" que muda de cor conforme a paleta perde legibilidade universal.
 */
export const STATUS_COLORS = {
  destructive: "#B3261E",
  destructiveForeground: "#FFFFFF",
  success: "#0F6B4F",
  successForeground: "#FFFFFF",
} as const;

/* -------------------------------------------------------------------------- */
/* Paletas                                                                     */
/* -------------------------------------------------------------------------- */

export const THEMES: Record<ThemeId, ThemeDefinition> = {
  /**
   * FAIRWAY — verde de campo + areia dourada.
   * Lê-se como golfe premium à primeira vista. A associação ao desporto é
   * imediata, o que ajuda um visitante golfista a sentir "isto é para mim".
   */
  fairway: {
    id: "fairway",
    label: "Fairway",
    description: "Verde de campo com acento areia. Golfe premium, imediato.",
    colors: {
      background: "#FAF8F3",
      foreground: "#14181A",
      surface: "#FFFFFF",
      surfaceForeground: "#14181A",
      primary: "#0F3D2E",
      primaryForeground: "#FAF8F3",
      accent: "#C9A227",
      accentForeground: "#14181A",
      muted: "#EFEAE0",
      mutedForeground: "#4F5A56",
      border: "#E2DACD",
      ring: "#1B6B4A",
    },
    fonts: { display: "--font-fraunces", sans: "--font-inter" },
    radius: "0.75rem",
  },

  /**
   * CLINICAL TEAL — azul-petróleo clínico.
   * Comunica competência médica antes de desporto. Melhor escolha se o
   * posicionamento é "fisioterapeuta a sério que também entende golfe".
   */
  clinical: {
    id: "clinical",
    label: "Clinical Teal",
    description: "Azul-petróleo clínico. Rigor médico primeiro, desporto depois.",
    colors: {
      background: "#F7FAFA",
      foreground: "#0F1417",
      surface: "#FFFFFF",
      surfaceForeground: "#0F1417",
      primary: "#0B4A52",
      primaryForeground: "#F2FBFB",
      accent: "#7FD1AE",
      accentForeground: "#0B2F33",
      muted: "#E8F0F0",
      mutedForeground: "#47565A",
      border: "#D6E3E3",
      ring: "#12808C",
    },
    fonts: { display: "--font-instrument-sans", sans: "--font-inter" },
    radius: "0.625rem",
  },

  /**
   * SLATE & SAGE — grafite com verde dessaturado.
   * Estética editorial / performance de elite. O mais sofisticado e o mais
   * exigente: só funciona com fotografia e copy fortes.
   */
  sage: {
    id: "sage",
    label: "Slate & Sage",
    description: "Grafite e sage dessaturado. Editorial, elite, minimalista.",
    colors: {
      background: "#FBFAF8",
      foreground: "#0A0C0B",
      surface: "#FFFFFF",
      surfaceForeground: "#0A0C0B",
      primary: "#1C2321",
      primaryForeground: "#FBFAF8",
      accent: "#8FA68E",
      accentForeground: "#0A0C0B",
      muted: "#EFEBE4",
      mutedForeground: "#4E5852",
      border: "#DFD8CE",
      ring: "#6B8168",
    },
    fonts: { display: "--font-instrument-serif", sans: "--font-geist" },
    radius: "0.25rem",
  },

  /**
   * CUSTOM — o teu slot. Começa como cópia de Fairway.
   * Ajusta no Theme Lab (canto inferior direito em dev), clica "Copiar TS"
   * e cola o resultado aqui para o tornar permanente.
   */
  custom: {
    id: "custom",
    label: "Personalizado",
    description: "O teu slot livre. Edita no Theme Lab e cola aqui.",
    colors: {
      background: "#FAF8F3",
      foreground: "#14181A",
      surface: "#FFFFFF",
      surfaceForeground: "#14181A",
      primary: "#0F3D2E",
      primaryForeground: "#FAF8F3",
      accent: "#C9A227",
      accentForeground: "#14181A",
      muted: "#EFEAE0",
      mutedForeground: "#4F5A56",
      border: "#E2DACD",
      ring: "#1B6B4A",
    },
    fonts: { display: "--font-fraunces", sans: "--font-inter" },
    radius: "0.75rem",
  },
};

export const THEME_LIST: ThemeDefinition[] = THEME_IDS.map((id) => THEMES[id]);

/* -------------------------------------------------------------------------- */
/* Geração de CSS                                                              */
/* -------------------------------------------------------------------------- */

/** `surfaceForeground` -> `--p-surface-foreground` */
export function colorVarName(token: ColorToken): string {
  return `--p-${token.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
}

/** Validação defensiva: só hex de 3 ou 6 dígitos entra no CSS gerado. */
const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function assertHex(value: string, context: string): string {
  if (!HEX.test(value)) {
    throw new Error(`Cor inválida em ${context}: "${value}". Usa hex (#RGB ou #RRGGBB).`);
  }
  return value;
}

function themeBlock(theme: ThemeDefinition): string {
  const lines = COLOR_TOKENS.map(
    (token) =>
      `  ${colorVarName(token)}: ${assertHex(theme.colors[token], `${theme.id}.${token}`)};`,
  );
  lines.push(`  --p-font-display: var(${theme.fonts.display}), ui-serif, serif;`);
  lines.push(`  --p-font-sans: var(${theme.fonts.sans}), ui-sans-serif, system-ui, sans-serif;`);
  lines.push(`  --p-radius: ${theme.radius};`);
  return `[data-theme="${theme.id}"] {\n${lines.join("\n")}\n}`;
}

/**
 * Devolve o CSS de TODOS os temas. É injetado uma única vez no <head> pelo
 * root layout, pelo que trocar de tema é apenas mudar `data-theme` no <html>:
 * zero pedidos de rede, zero re-render de React, zero flash.
 */
export function buildThemesCss(): string {
  const status = Object.entries(STATUS_COLORS)
    .map(
      ([key, value]) => `  --c-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}: ${value};`,
    )
    .join("\n");

  return [`:root {\n${status}\n}`, ...THEME_LIST.map(themeBlock)].join("\n");
}

/** Type guard usado pelo script de no-flash e pelo provider. */
export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === "string" && (THEME_IDS as readonly string[]).includes(value);
}
