/**
 * Extrai as credenciais do JSON da Service Account e grava no .env.local.
 *
 * Uso:
 *   node scripts/setup-google-credentials.mjs caminho/para/chave.json
 *
 * POR QUE ESTE SCRIPT EXISTE
 *
 * O campo `private_key` do JSON contém quebras de linha escapadas (`\n`).
 * Copiá-lo à mão de um editor de texto traz esses dois caracteres literais em
 * vez de quebras reais, e o resultado é um erro do OpenSSL —
 * "error:1E08010C:DECODER routines::unsupported" — que não diz absolutamente
 * nada sobre a causa real.
 *
 * `JSON.parse` resolve os escapes corretamente. O script converte para base64
 * (uma linha só, segura para qualquer painel de variáveis de ambiente) e grava.
 *
 * A chave NUNCA é impressa no terminal. Isso é deliberado: terminais guardam
 * histórico, e capturas de tela acabam em conversas.
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ENV_PATH = resolve(HERE, "../.env.local");

const jsonPath = process.argv[2];

if (!jsonPath) {
  console.error("Falta o caminho do JSON.\n  node scripts/setup-google-credentials.mjs chave.json");
  process.exit(1);
}

if (!existsSync(jsonPath)) {
  console.error(`Arquivo não encontrado: ${jsonPath}`);
  process.exit(1);
}

/* --- Leitura e validação -------------------------------------------------- */

let credentials;
try {
  credentials = JSON.parse(readFileSync(jsonPath, "utf8"));
} catch {
  console.error("O arquivo não é um JSON válido.");
  process.exit(1);
}

if (credentials.type !== "service_account") {
  console.error(
    `Esperava um JSON de Service Account, mas "type" é "${credentials.type}". ` +
      "Baixe a chave em IAM → Contas de serviço → Chaves → Criar nova chave → JSON.",
  );
  process.exit(1);
}

const { client_email: clientEmail, private_key: privateKey } = credentials;

if (!clientEmail || !privateKey) {
  console.error("O JSON não contém 'client_email' e/ou 'private_key'.");
  process.exit(1);
}

if (!privateKey.includes("BEGIN PRIVATE KEY")) {
  console.error("O campo 'private_key' não parece ser uma chave PEM.");
  process.exit(1);
}

const privateKeyBase64 = Buffer.from(privateKey, "utf8").toString("base64");

/* --- Escrita no .env.local ------------------------------------------------ */

/**
 * Substitui a variável se já existir (mesmo comentada) ou acrescenta no fim.
 * Preserva todo o resto do arquivo — nunca sobrescrevemos configuração alheia.
 */
function upsert(content, key, value) {
  const line = `${key}="${value}"`;
  const pattern = new RegExp(`^[ \\t]*#?[ \\t]*${key}=.*$`, "m");
  return pattern.test(content) ? content.replace(pattern, line) : `${content.trimEnd()}\n${line}\n`;
}

let env = existsSync(ENV_PATH) ? readFileSync(ENV_PATH, "utf8") : "";

env = upsert(env, "GOOGLE_SERVICE_ACCOUNT_EMAIL", clientEmail);
env = upsert(env, "GOOGLE_PRIVATE_KEY_BASE64", privateKeyBase64);

/* Só cria o marcador do calendário se ainda não existir nenhuma referência. */
if (!/GOOGLE_CALENDAR_ID=/.test(env)) {
  env = `${env.trimEnd()}\nGOOGLE_CALENDAR_ID="COLE_AQUI_O_ID_DO_CALENDARIO"\n`;
}

writeFileSync(ENV_PATH, env, "utf8");

/* --- Relatório (sem segredos) --------------------------------------------- */

const hasCalendarId = /GOOGLE_CALENDAR_ID="(?!COLE_AQUI)[^"]+"/.test(env) === true;

console.log("\n.env.local atualizado:\n");
console.log(`  GOOGLE_SERVICE_ACCOUNT_EMAIL  ${clientEmail}`);
console.log(
  `  GOOGLE_PRIVATE_KEY_BASE64     gravada (${privateKeyBase64.length} caracteres, não exibida)`,
);
console.log(
  `  GOOGLE_CALENDAR_ID            ${hasCalendarId ? "já preenchido" : "FALTA PREENCHER — veja abaixo"}`,
);

if (!hasCalendarId) {
  console.log("\nPara obter o ID do calendário:");
  console.log("  calendar.google.com → o calendário → ⋮ → Configurações e compartilhamento");
  console.log("  → seção 'Integrar agenda' → 'ID da agenda'");
}

console.log("\nDepois disto:");
console.log(`  1. apague o arquivo da chave: ${jsonPath}`);
console.log("  2. reinicie o servidor (Ctrl+C e npm run dev)\n");
