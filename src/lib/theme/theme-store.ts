import {
  COLOR_TOKENS,
  DEFAULT_THEME,
  colorVarName,
  isThemeId,
  type ColorToken,
  type ThemeId,
} from "./palettes";
import {
  OVERRIDE_VALUE_PATTERN,
  THEME_OVERRIDES_KEY,
  THEME_STORAGE_KEY,
  sanitizeOverrides,
} from "./storage";

/**
 * STORE EXTERNA DO TEMA.
 *
 * Ideia central: o tema NÃO é estado do React. A fonte de verdade é o próprio
 * DOM (`<html data-theme>`) com persistência em localStorage. O React apenas
 * subscreve, via `useSyncExternalStore`.
 *
 * Porque não `useState` + `useEffect`?
 *
 *   1. O script anti-flash já escreveu o tema no DOM antes de o React arrancar.
 *      Guardar uma segunda cópia em estado React cria duas fontes de verdade
 *      que podem divergir.
 *   2. Ler o valor num efeito obriga a um `setState` que dispara um segundo
 *      render em cascata — é precisamente o que a regra
 *      `react-hooks/set-state-in-effect` proíbe, e com razão.
 *   3. Como bónus, o evento `storage` dá-nos sincronização entre separadores
 *      de graça: mudas a paleta num separador e o outro acompanha.
 *
 * `useSyncExternalStore` foi desenhado exatamente para isto: estado que vive
 * fora do React e é lido de forma consistente durante a hidratação.
 */

/* -------------------------------------------------------------------------- */
/* Subscritores                                                                */
/* -------------------------------------------------------------------------- */

const listeners = new Set<() => void>();
let storageListenerBound = false;

function notify(): void {
  for (const listener of listeners) listener();
}

/**
 * Reaplica o que está em storage ao DOM. Chamado quando OUTRO separador muda a
 * paleta — esse separador alterou o seu próprio DOM, mas não o nosso.
 */
function syncDomFromStorage(): void {
  const root = document.documentElement;

  const theme = safeRead(THEME_STORAGE_KEY);
  if (isThemeId(theme)) root.setAttribute("data-theme", theme);

  const overrides = getOverridesSnapshot();
  for (const token of COLOR_TOKENS) {
    const varName = colorVarName(token);
    const value = overrides[varName];
    if (value) root.style.setProperty(varName, value);
    else root.style.removeProperty(varName);
  }
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  /* Um único listener de `storage` para todos os subscritores. */
  if (!storageListenerBound) {
    storageListenerBound = true;
    window.addEventListener("storage", (event) => {
      if (event.key === THEME_STORAGE_KEY || event.key === THEME_OVERRIDES_KEY) {
        syncDomFromStorage();
        notify();
      }
    });
  }

  return () => {
    listeners.delete(listener);
  };
}

/* -------------------------------------------------------------------------- */
/* Leitura                                                                     */
/* -------------------------------------------------------------------------- */

/** localStorage lança em modo privado do Safari — nunca ler sem guarda. */
function safeRead(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeWrite(key: string, value: string | null): void {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    /* Sem persistência: a escolha vale para esta sessão. Degradação aceitável. */
  }
}

/**
 * Lê o tema ativo do DOM — e não do localStorage — porque o DOM é a fonte de
 * verdade: é o que o browser está de facto a pintar.
 */
export function getThemeSnapshot(): ThemeId {
  const fromDom = document.documentElement.getAttribute("data-theme");
  return isThemeId(fromDom) ? fromDom : DEFAULT_THEME;
}

export function getServerThemeSnapshot(): ThemeId {
  return DEFAULT_THEME;
}

const EMPTY_OVERRIDES: Record<string, string> = Object.freeze({});

/*
 * Cache indexada pela string crua.
 *
 * CRÍTICO: `useSyncExternalStore` compara snapshots por identidade. Se este
 * getter devolvesse um objeto novo a cada chamada, o React concluiria que houve
 * mudança em todos os renders e entraria em ciclo infinito. Só reconstruímos o
 * objeto quando o texto em storage muda de facto.
 */
let cachedRaw: string | null = null;
let cachedOverrides: Record<string, string> = EMPTY_OVERRIDES;

export function getOverridesSnapshot(): Record<string, string> {
  const raw = safeRead(THEME_OVERRIDES_KEY);
  if (raw === cachedRaw) return cachedOverrides;

  cachedRaw = raw;
  if (!raw) {
    cachedOverrides = EMPTY_OVERRIDES;
    return cachedOverrides;
  }

  try {
    cachedOverrides = sanitizeOverrides(JSON.parse(raw));
  } catch {
    /* JSON corrompido: ignora em vez de rebentar a página. */
    cachedOverrides = EMPTY_OVERRIDES;
  }
  return cachedOverrides;
}

export function getServerOverridesSnapshot(): Record<string, string> {
  return EMPTY_OVERRIDES;
}

/* -------------------------------------------------------------------------- */
/* Escrita                                                                     */
/* -------------------------------------------------------------------------- */

export function setTheme(theme: ThemeId): void {
  document.documentElement.setAttribute("data-theme", theme);
  safeWrite(THEME_STORAGE_KEY, theme);
  notify();
}

/** Ajusta um token. `null` remove o ajuste e devolve o valor do tema. */
export function setColor(token: ColorToken, hex: string | null): void {
  if (hex !== null && !OVERRIDE_VALUE_PATTERN.test(hex)) return;

  const varName = colorVarName(token);
  const next = { ...getOverridesSnapshot() };

  if (hex === null) {
    delete next[varName];
    document.documentElement.style.removeProperty(varName);
  } else {
    next[varName] = hex;
    document.documentElement.style.setProperty(varName, hex);
  }

  safeWrite(THEME_OVERRIDES_KEY, Object.keys(next).length ? JSON.stringify(next) : null);
  notify();
}

export function resetColors(): void {
  const root = document.documentElement;
  for (const token of COLOR_TOKENS) {
    root.style.removeProperty(colorVarName(token));
  }
  safeWrite(THEME_OVERRIDES_KEY, null);
  notify();
}
