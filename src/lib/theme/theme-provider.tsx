"use client";

import { createContext, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";

import {
  COLOR_TOKENS,
  THEMES,
  colorVarName,
  type ColorToken,
  type ThemeColors,
  type ThemeId,
} from "./palettes";
import {
  getOverridesSnapshot,
  getServerOverridesSnapshot,
  getServerThemeSnapshot,
  getThemeSnapshot,
  resetColors,
  setColor,
  setTheme,
  subscribe,
} from "./theme-store";

interface ThemeContextValue {
  /** Tema ativo. */
  theme: ThemeId;
  setTheme: (theme: ThemeId) => void;
  /** Ajustes de cor por cima do tema (chave = nome da variável CSS). */
  overrides: Record<string, string>;
  /** Cores efetivas: as do tema, com os ajustes aplicados por cima. */
  resolvedColors: ThemeColors;
  /** Ajusta um token. `null` reverte para o valor do tema. */
  setColor: (token: ColorToken, hex: string | null) => void;
  resetColors: () => void;
  /** Há ajustes ativos? Usado para o indicador "modificado" no Theme Lab. */
  isModified: boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/**
 * Não guarda estado próprio — apenas subscreve a store externa (ver
 * `theme-store.ts` para a explicação de porquê) e distribui o resultado por
 * contexto, para o Theme Lab não ter de resubscrever em cada componente.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  /*
   * Os três argumentos são: subscrever, ler no cliente, ler no servidor.
   * O terceiro é o que torna a hidratação segura: o servidor e o primeiro
   * render do cliente concordam no tema default, e o React re-renderiza logo
   * após hidratar com o valor real do DOM — sem aviso de mismatch e sem flash,
   * porque as cores já foram pintadas pelo script inline.
   */
  const theme = useSyncExternalStore(subscribe, getThemeSnapshot, getServerThemeSnapshot);
  const overrides = useSyncExternalStore(
    subscribe,
    getOverridesSnapshot,
    getServerOverridesSnapshot,
  );

  const resolvedColors = useMemo(() => {
    const merged = { ...THEMES[theme].colors };
    for (const token of COLOR_TOKENS) {
      const override = overrides[colorVarName(token)];
      if (override) merged[token] = override;
    }
    return merged;
  }, [theme, overrides]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      setTheme,
      overrides,
      resolvedColors,
      setColor,
      resetColors,
      isModified: Object.keys(overrides).length > 0,
    }),
    [theme, overrides, resolvedColors],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme tem de ser usado dentro de <ThemeProvider>.");
  }
  return context;
}
