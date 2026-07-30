import { Fraunces, Geist, Instrument_Sans, Instrument_Serif, Inter } from "next/font/google";

/**
 * Todas as fontes usadas pelos temas são carregadas aqui e expostas como
 * variáveis CSS. Cada tema escolhe as suas em `palettes.ts`.
 *
 * NOTA DE PERFORMANCE: enquanto estiveres a testar paletas, cinco famílias
 * ficam disponíveis. Só a Inter tem `preload: true` — as outras entram apenas
 * se o tema ativo as usar. Depois de escolheres a paleta final, apaga as
 * fontes não usadas deste ficheiro (ver README, secção "Performance").
 */

export const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
  preload: false,
});

export const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  preload: false,
});

export const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument-sans",
  display: "swap",
  preload: false,
});

export const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-instrument-serif",
  display: "swap",
  preload: false,
});

/** Aplicado no <html> para que todas as variáveis de fonte fiquem em escopo. */
export const fontVariables = [
  inter.variable,
  geist.variable,
  fraunces.variable,
  instrumentSans.variable,
  instrumentSerif.variable,
].join(" ");
