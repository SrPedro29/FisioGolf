"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { contrastLevel, contrastRatio } from "@/lib/theme/contrast";
import {
  COLOR_TOKENS,
  THEME_LIST,
  THEMES,
  type ColorToken,
  type ThemeColors,
} from "@/lib/theme/palettes";
import { useTheme } from "@/lib/theme/theme-provider";

/**
 * THEME LAB — ferramenta de desenvolvimento para comparar e afinar paletas.
 *
 * Só é renderizado quando NEXT_PUBLIC_THEME_LAB="true" (ver [locale]/layout).
 * Não vai para produção.
 *
 * Decisão de design: este painel usa cores FIXAS, nunca tokens do tema. Se
 * usasse `bg-surface`, mudaria de aspeto à medida que mexesses nas cores — e
 * perderias a referência visual. Uma ferramenta de medição não pode mudar
 * quando o objeto medido muda.
 */

/** Rótulos legíveis para cada token. */
const TOKEN_LABELS: Record<ColorToken, string> = {
  background: "Fundo da página",
  foreground: "Texto principal",
  surface: "Fundo de cartão",
  surfaceForeground: "Texto em cartão",
  primary: "Cor primária (CTA)",
  primaryForeground: "Texto sobre primária",
  accent: "Acento",
  accentForeground: "Texto sobre acento",
  muted: "Fundo suave",
  mutedForeground: "Texto secundário",
  border: "Bordas",
  ring: "Anel de foco",
};

/** Pares verificados ao vivo: [texto, fundo, mínimo, rótulo]. */
const CONTRAST_PAIRS: Array<[ColorToken, ColorToken, number, string]> = [
  ["foreground", "background", 4.5, "Texto / fundo"],
  ["mutedForeground", "background", 4.5, "Secundário / fundo"],
  ["primaryForeground", "primary", 4.5, "Botão primário"],
  ["accentForeground", "accent", 4.5, "Botão de acento"],
  ["primary", "background", 3.0, "Títulos / fundo"],
  ["ring", "background", 3.0, "Anel de foco"],
];

const LEVEL_COLOR: Record<string, string> = {
  AAA: "#4ADE80",
  AA: "#A3E635",
  "AA-large": "#FBBF24",
  fail: "#F87171",
};

/** Gera o bloco pronto a colar em src/lib/theme/palettes.ts. */
function toTypeScript(colors: ThemeColors, radius: string, display: string, sans: string): string {
  const entries = COLOR_TOKENS.map((token) => `      ${token}: "${colors[token]}",`).join("\n");
  return [
    "  custom: {",
    '    id: "custom",',
    '    label: "Personalizado",',
    '    description: "A minha paleta.",',
    "    colors: {",
    entries,
    "    },",
    `    fonts: { display: "${display}", sans: "${sans}" },`,
    `    radius: "${radius}",`,
    "  },",
  ].join("\n");
}

export function ThemeLab() {
  const { theme, setTheme, resolvedColors, setColor, resetColors, isModified } = useTheme();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  /* Escape fecha o painel e devolve o foco ao botão que o abriu. */
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const handleCopy = useCallback(async () => {
    const definition = THEMES[theme];
    const snippet = toTypeScript(
      resolvedColors,
      definition.radius,
      definition.fonts.display,
      definition.fonts.sans,
    );
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard bloqueada (contexto não seguro): imprime para copiar à mão.
      console.info("[theme-lab] Cola isto em src/lib/theme/palettes.ts:\n\n" + snippet);
      window.alert("Clipboard indisponível — o bloco foi impresso na consola do browser.");
    }
  }, [theme, resolvedColors]);

  return (
    <div className="fixed right-4 bottom-4 z-[9999] font-sans">
      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="false"
          aria-label="Theme Lab — comparar e afinar paletas"
          className="mb-3 flex max-h-[80vh] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border shadow-2xl"
          style={{ background: "#16181D", borderColor: "#2C3039", color: "#E7E9EE" }}
        >
          {/* --- Cabeçalho ------------------------------------------------ */}
          <div
            className="flex shrink-0 items-center justify-between border-b px-4 py-3"
            style={{ borderColor: "#2C3039" }}
          >
            <div>
              <p className="text-sm font-semibold">Theme Lab</p>
              <p className="text-xs" style={{ color: "#8B92A1" }}>
                Só em desenvolvimento
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
              className="rounded-md px-2 py-1 text-xs transition-colors"
              style={{ background: "#22252C", color: "#C3C8D4" }}
            >
              Fechar
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {/* --- Seleção de tema -------------------------------------- */}
            <fieldset>
              <legend
                className="mb-2 text-xs font-medium tracking-wide uppercase"
                style={{ color: "#8B92A1" }}
              >
                Paleta
              </legend>
              <div className="grid grid-cols-2 gap-2">
                {THEME_LIST.map((definition) => {
                  const active = definition.id === theme;
                  return (
                    <button
                      key={definition.id}
                      type="button"
                      onClick={() => setTheme(definition.id)}
                      aria-pressed={active}
                      className="rounded-lg border p-2 text-left transition-all"
                      style={{
                        background: active ? "#24303C" : "#1C1F25",
                        borderColor: active ? "#4B7FA8" : "#2C3039",
                      }}
                    >
                      <span className="mb-1.5 flex gap-1">
                        {(["primary", "accent", "background", "foreground"] as ColorToken[]).map(
                          (token) => (
                            <span
                              key={token}
                              className="size-3.5 rounded-full border"
                              style={{
                                background: definition.colors[token],
                                borderColor: "#00000033",
                              }}
                            />
                          ),
                        )}
                      </span>
                      <span className="block text-xs font-medium">{definition.label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* --- Contraste ao vivo ------------------------------------ */}
            <div className="mt-5">
              <p
                className="mb-2 text-xs font-medium tracking-wide uppercase"
                style={{ color: "#8B92A1" }}
              >
                Contraste WCAG
              </p>
              <ul className="space-y-1">
                {CONTRAST_PAIRS.map(([fg, bg, min, label]) => {
                  const ratio = contrastRatio(resolvedColors[fg], resolvedColors[bg]);
                  const level = ratio >= min ? contrastLevel(ratio) : "fail";
                  return (
                    <li
                      key={label}
                      className="flex items-center justify-between rounded-md px-2 py-1 text-xs"
                      style={{ background: "#1C1F25" }}
                    >
                      <span style={{ color: "#C3C8D4" }}>{label}</span>
                      <span className="flex items-center gap-2 font-mono">
                        <span style={{ color: "#8B92A1" }}>{ratio.toFixed(2)}:1</span>
                        <span
                          className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                          style={{ background: LEVEL_COLOR[level], color: "#0B0D10" }}
                        >
                          {level === "fail" ? "FALHA" : level}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* --- Editor de cores -------------------------------------- */}
            <div className="mt-5">
              <p
                className="mb-2 text-xs font-medium tracking-wide uppercase"
                style={{ color: "#8B92A1" }}
              >
                Afinar cores
              </p>
              <ul className="space-y-1.5">
                {COLOR_TOKENS.map((token) => {
                  const value = resolvedColors[token];
                  const isOverridden = THEMES[theme].colors[token] !== value;
                  return (
                    <li key={token} className="flex items-center gap-2">
                      <input
                        type="color"
                        id={`lab-${token}`}
                        value={value}
                        onChange={(event) => setColor(token, event.target.value)}
                        className="size-7 shrink-0 cursor-pointer rounded border bg-transparent"
                        style={{ borderColor: "#2C3039" }}
                      />
                      <label
                        htmlFor={`lab-${token}`}
                        className="min-w-0 flex-1 truncate text-xs"
                        style={{ color: isOverridden ? "#FBBF24" : "#C3C8D4" }}
                      >
                        {TOKEN_LABELS[token]}
                      </label>
                      <span className="font-mono text-[10px]" style={{ color: "#8B92A1" }}>
                        {value.toUpperCase()}
                      </span>
                      {isOverridden && (
                        <button
                          type="button"
                          onClick={() => setColor(token, null)}
                          aria-label={`Reverter ${TOKEN_LABELS[token]}`}
                          className="rounded px-1 text-[10px]"
                          style={{ background: "#2C3039", color: "#C3C8D4" }}
                        >
                          ↺
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          {/* --- Ações ---------------------------------------------------- */}
          <div
            className="flex shrink-0 gap-2 border-t px-4 py-3"
            style={{ borderColor: "#2C3039", background: "#13151A" }}
          >
            <button
              type="button"
              onClick={handleCopy}
              className="flex-1 rounded-md px-3 py-2 text-xs font-medium transition-colors"
              style={{ background: "#3B82F6", color: "#FFFFFF" }}
            >
              {copied ? "Copiado!" : "Copiar TS"}
            </button>
            <button
              type="button"
              onClick={resetColors}
              disabled={!isModified}
              className="rounded-md px-3 py-2 text-xs font-medium transition-colors disabled:opacity-40"
              style={{ background: "#22252C", color: "#C3C8D4" }}
            >
              Reverter tudo
            </button>
          </div>
        </div>
      )}

      {/* --- Botão flutuante -------------------------------------------- */}
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? "Fechar Theme Lab" : "Abrir Theme Lab"}
        className="relative ml-auto flex size-11 items-center justify-center rounded-full border shadow-xl transition-transform hover:scale-105 active:scale-95"
        style={{ background: "#16181D", borderColor: "#2C3039", color: "#E7E9EE" }}
      >
        <span aria-hidden="true" className="text-lg leading-none">
          🎨
        </span>
        {isModified && (
          <span
            aria-hidden="true"
            className="absolute top-0 right-0 size-2.5 rounded-full"
            style={{ background: "#FBBF24" }}
          />
        )}
      </button>
    </div>
  );
}
