/**
 * Verificação dos ficheiros de tradução.
 *
 * Corre com: npm run check:messages
 *
 * PORQUE EXISTE
 *
 * Numa aplicação em dois idiomas, o modo de falha mais comum não é uma tradução
 * má — é uma chave que existe num ficheiro e não no outro. Acrescenta-se uma
 * secção em português, esquece-se o inglês, e o erro só aparece quando um
 * visitante inglês abre exatamente aquela página. O next-intl não falha o build
 * por isso.
 *
 * Este script transforma essa divergência num erro imediato.
 *
 * Verifica três coisas:
 *   1. os dois ficheiros têm exactamente o mesmo conjunto de chaves;
 *   2. nenhuma tradução ficou por preencher (string vazia);
 *   3. os marcadores ICU ({minutes}, {min}, ...) coincidem entre idiomas —
 *      um `{min}` traduzido por engano para `{mín}` produz texto partido em
 *      runtime, e é o tipo de erro que passa em revisão humana.
 */

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const MESSAGES_DIR = resolve(HERE, "../messages");

/** Idioma de referência: é contra este que os outros são comparados. */
const REFERENCE_LOCALE = "pt";
const LOCALES = ["pt", "en"];

/* -------------------------------------------------------------------------- */

function load(locale) {
  const path = resolve(MESSAGES_DIR, `${locale}.json`);
  return JSON.parse(readFileSync(path, "utf8"));
}

/** Achata um objeto aninhado em pares "a.b.c" -> valor. */
function flatten(value, prefix = "", output = new Map()) {
  for (const [key, entry] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (entry && typeof entry === "object" && !Array.isArray(entry)) {
      flatten(entry, path, output);
    } else {
      output.set(path, entry);
    }
  }
  return output;
}

/** Extrai os nomes dos marcadores ICU, ordenados para comparação estável. */
function placeholders(value) {
  if (typeof value !== "string") return [];
  return [...value.matchAll(/\{(\w+)/g)].map((match) => match[1]).sort();
}

/* -------------------------------------------------------------------------- */

const flattened = new Map();
for (const locale of LOCALES) {
  flattened.set(locale, flatten(load(locale)));
}

const reference = flattened.get(REFERENCE_LOCALE);
const problems = [];

for (const locale of LOCALES) {
  if (locale === REFERENCE_LOCALE) continue;
  const current = flattened.get(locale);

  for (const key of reference.keys()) {
    if (!current.has(key)) {
      problems.push(`${locale}.json: chave em falta -> ${key}`);
    }
  }

  for (const key of current.keys()) {
    if (!reference.has(key)) {
      problems.push(
        `${locale}.json: chave a mais (não existe em ${REFERENCE_LOCALE}.json) -> ${key}`,
      );
    }
  }

  for (const [key, value] of current) {
    if (!reference.has(key)) continue;

    const expected = placeholders(reference.get(key)).join(",");
    const actual = placeholders(value).join(",");
    if (expected !== actual) {
      problems.push(
        `${locale}.json: marcadores diferentes em ${key} -> esperado {${expected}}, encontrado {${actual}}`,
      );
    }
  }
}

/* Valores vazios em qualquer idioma. */
for (const locale of LOCALES) {
  for (const [key, value] of flattened.get(locale)) {
    if (typeof value === "string" && value.trim() === "") {
      problems.push(`${locale}.json: tradução vazia -> ${key}`);
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Chaves exigidas pelo código                                                 */
/* -------------------------------------------------------------------------- */

/**
 * As mensagens de erro do formulário são geradas a partir de chaves definidas em
 * `src/lib/validation/contact.ts`. Se uma regra nova for acrescentada lá sem a
 * tradução correspondente, o utilizador veria a chave crua no ecrã.
 *
 * Lemos o ficheiro como texto pela mesma razão do script de contraste: correr em
 * Node puro, sem passo de compilação de TypeScript.
 */
const contactSource = readFileSync(resolve(HERE, "../src/lib/validation/contact.ts"), "utf8");
const keyBlock = /CONTACT_ERROR_KEYS = \[([\s\S]*?)\]/.exec(contactSource);

if (!keyBlock) {
  problems.push("Não foi possível ler CONTACT_ERROR_KEYS de src/lib/validation/contact.ts");
} else {
  const requiredKeys = [...keyBlock[1].matchAll(/"(\w+)"/g)].map((match) => match[1]);
  for (const locale of LOCALES) {
    const current = flattened.get(locale);
    for (const key of requiredKeys) {
      if (!current.has(`contact.errors.${key}`)) {
        problems.push(`${locale}.json: falta a tradução do erro -> contact.errors.${key}`);
      }
    }
  }
}

/* -------------------------------------------------------------------------- */

if (problems.length > 0) {
  console.error(`\n${problems.length} problema(s) nas traduções:\n`);
  for (const problem of problems) console.error(`  - ${problem}`);
  console.error("");
  process.exit(1);
}

console.log(
  `Traduções consistentes: ${LOCALES.join(", ")} · ${reference.size} chaves em cada idioma.`,
);
