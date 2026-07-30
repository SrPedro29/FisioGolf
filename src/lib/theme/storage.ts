/**
 * Chaves e validação da persistência de tema.
 *
 * Namespaced com prefixo para não colidir com nada mais em localStorage no
 * mesmo domínio.
 */

export const THEME_STORAGE_KEY = "fisiogolf.theme";
export const THEME_OVERRIDES_KEY = "fisiogolf.theme.overrides";

/**
 * SEGURANÇA: as overrides vêm de localStorage, que é escrita pelo cliente e
 * portanto NÃO é de confiança. Antes de injetar qualquer par chave/valor em
 * `element.style.setProperty()` validamos os dois lados:
 *
 *   - a chave tem de ser um dos nossos tokens `--p-*`;
 *   - o valor tem de ser um hex de 3 ou 6 dígitos.
 *
 * Sem isto, um valor como `--p-primary: red; background-image: url(...)`
 * permitiria injeção de CSS arbitrário a partir de storage envenenada
 * (por exemplo via XSS noutro subdomínio ou uma extensão).
 */
export const OVERRIDE_KEY_PATTERN = /^--p-[a-z-]+$/;
export const OVERRIDE_VALUE_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function isValidOverride(key: string, value: unknown): value is string {
  return (
    OVERRIDE_KEY_PATTERN.test(key) &&
    typeof value === "string" &&
    OVERRIDE_VALUE_PATTERN.test(value)
  );
}

/** Filtra um objeto arbitrário, devolvendo só os pares seguros. */
export function sanitizeOverrides(input: unknown): Record<string, string> {
  if (typeof input !== "object" || input === null) return {};
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    if (isValidOverride(key, value)) result[key] = value;
  }
  return result;
}
