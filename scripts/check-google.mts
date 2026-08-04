/**
 * Diagnóstico da ligação ao Google Calendar.
 *
 * Corre com: npm run check:google
 *
 * POR QUE EXISTE
 *
 * A configuração do Google tem seis passos independentes (projeto, API ativada,
 * conta de serviço, chave, partilha do calendário, ID). Se algum falhar, o
 * sintoma aparece só quando alguém tenta marcar consulta — e a mensagem do
 * Google raramente aponta para o passo em falta. Um 404, por exemplo, quer
 * quase sempre dizer "o calendário não foi partilhado", e não "não existe".
 *
 * Este script testa cada camada em ordem e diz exatamente onde parou.
 *
 * NÃO cria nem apaga nada no calendário. É seguro correr em produção.
 */

import { readFileSync } from "node:fs";
import { createPrivateKey } from "node:crypto";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));

/* -------------------------------------------------------------------------- */
/* Carregamento do .env.local                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Lemos o ficheiro à mão em vez de usar `--env-file`: assim o script corre
 * igual em qualquer versão do Node e em qualquer terminal, sem depender de
 * flags que mudaram entre versões.
 */
function loadEnvLocal(): void {
  try {
    const content = readFileSync(resolve(HERE, "../.env.local"), "utf8");
    for (const line of content.split("\n")) {
      const match = /^\s*([A-Z_][A-Z0-9_]*)\s*=\s*"?([^"]*)"?\s*$/.exec(line);
      if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
    }
  } catch {
    /* Sem .env.local — em produção as variáveis vêm do ambiente. */
  }
}

loadEnvLocal();

/* -------------------------------------------------------------------------- */

let step = 0;
function ok(message: string, detail?: string): void {
  step += 1;
  console.log(`  ${step}. OK    ${message}${detail ? `  ${detail}` : ""}`);
}

function fail(message: string, hint: string): never {
  step += 1;
  console.error(`  ${step}. FALHA ${message}\n`);
  console.error(`     ${hint}\n`);
  process.exit(1);
}

console.log("\nDiagnóstico do Google Calendar\n");

/* --- 1. Variáveis presentes ----------------------------------------------- */

const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
const keyBase64 = process.env.GOOGLE_PRIVATE_KEY_BASE64;
const calendarId = process.env.GOOGLE_CALENDAR_ID;

if (!email || !keyBase64 || !calendarId) {
  const missing = [
    !email && "GOOGLE_SERVICE_ACCOUNT_EMAIL",
    !keyBase64 && "GOOGLE_PRIVATE_KEY_BASE64",
    !calendarId && "GOOGLE_CALENDAR_ID",
  ]
    .filter(Boolean)
    .join(", ");
  fail(`Variáveis em falta: ${missing}`, "Vê as instruções no .env.example, secção FASE 3.");
}
ok("Variáveis presentes");

if (calendarId.startsWith("COLE_AQUI")) {
  fail(
    "GOOGLE_CALENDAR_ID ainda é o marcador de posição",
    "calendar.google.com → o calendário → Configurações → Integrar calendário → ID da agenda.",
  );
}
ok("ID do calendário preenchido", `(${calendarId.slice(0, 18)}…)`);

/* --- 2. A chave descodifica e é criptograficamente válida ----------------- */

const pem = Buffer.from(keyBase64, "base64").toString("utf8");

if (!pem.includes("BEGIN PRIVATE KEY")) {
  fail(
    "A chave descodificada não é um PEM",
    "Provavelmente colaste a chave em texto em vez de base64. Corre:\n" +
      "     node scripts/setup-google-credentials.mjs caminho/para/chave.json",
  );
}

try {
  const key = createPrivateKey(pem);
  ok("Chave privada válida", `(${key.asymmetricKeyType}, ${key.asymmetricKeyDetails?.modulusLength} bits)`);
} catch (error) {
  fail(
    "A chave não é aceite pelo Node",
    `As quebras de linha provavelmente perderam-se. Erro: ${(error as Error).message}\n` +
      "     Volta a gerar com scripts/setup-google-credentials.mjs.",
  );
}

/* --- 3. O Google emite um token? ------------------------------------------ */

const { JWT } = await import("google-auth-library");

const client = new JWT({
  email,
  key: pem,
  scopes: [
    "https://www.googleapis.com/auth/calendar.events",
    "https://www.googleapis.com/auth/calendar.readonly",
  ],
});

let token: string | null | undefined;
try {
  ({ token } = await client.getAccessToken());
} catch (error) {
  fail(
    "O Google recusou as credenciais",
    `${(error as Error).message}\n` +
      "     Confirma que a chave não foi revogada e que o email da conta de serviço está correto.",
  );
}

if (!token) fail("O Google não devolveu token", "Resposta vazia — repete daqui a pouco.");
ok("Autenticação aceite pelo Google");

/* --- 4. O calendário está acessível? -------------------------------------- */

const now = new Date();
const inSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

const response = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
  method: "POST",
  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify({
    timeMin: now.toISOString(),
    timeMax: inSevenDays.toISOString(),
    items: [{ id: calendarId }],
  }),
});

if (response.status === 403) {
  fail(
    "403 — acesso negado",
    "A Google Calendar API não está ativada no projeto do Google Cloud.\n" +
      "     console.cloud.google.com → APIs e serviços → Biblioteca → Google Calendar API → Ativar.",
  );
}

if (!response.ok) {
  const body = await response.text();
  fail(`HTTP ${response.status} do Google`, body.slice(0, 400));
}

const data = (await response.json()) as {
  calendars?: Record<string, { busy?: Array<{ start: string; end: string }>; errors?: Array<{ reason?: string }> }>;
};

const calendar = data.calendars?.[calendarId];

if (calendar?.errors?.length) {
  const reason = calendar.errors[0]?.reason ?? "desconhecido";
  fail(
    `O Google recusou o calendário (motivo: ${reason})`,
    reason === "notFound"
      ? "O calendário NÃO foi partilhado com a conta de serviço.\n" +
        `     calendar.google.com → Configurações → Partilhar com pessoas específicas\n` +
        `     → adiciona ${email} com permissão "Fazer alterações a eventos".`
      : "Verifica a partilha e o ID do calendário.",
  );
}

ok("Calendário acessível e partilhado corretamente");

/* --- 4b. O fuso do calendário coincide com o do consultório? -------------- */

/**
 * Verificação que nasceu de um problema real.
 *
 * O evento é sempre gravado no instante certo — enviamos ISO com desvio, que é
 * inequívoco. Mas a INTERFACE do Google Calendar mostra tudo no fuso configurado
 * no calendário. Com o calendário em America/Recife e o consultório em Lisboa,
 * uma consulta das 09:00 aparecia ao fisioterapeuta como 05:00.
 *
 * Não é um erro de dados, é um erro de leitura — e por isso mais perigoso: nada
 * falha, apenas alguém se engana nas horas.
 */
const CLINIC_TIME_ZONE = "Europe/Lisbon";

const calendarMeta = (await (
  await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
).json()) as { summary?: string; timeZone?: string };

if (calendarMeta.timeZone !== CLINIC_TIME_ZONE) {
  fail(
    `Fuso do calendário é "${calendarMeta.timeZone}", mas o consultório é "${CLINIC_TIME_ZONE}"`,
    "Os eventos são gravados no instante correto, mas o Google Calendar mostra-os no fuso do\n" +
      "     calendário — as consultas apareceriam com horas erradas a quem consulta a agenda.\n\n" +
      `     calendar.google.com → "${calendarMeta.summary}" → Configurações → Fuso horário\n` +
      `     → escolher "${CLINIC_TIME_ZONE}" (Lisboa).`,
  );
}
ok("Fuso do calendário coincide com o do consultório", `(${calendarMeta.timeZone})`);

/* --- 5. Leitura de ocupação ----------------------------------------------- */

const busy = calendar?.busy ?? [];
ok(
  "Leitura de disponibilidade a funcionar",
  `(${busy.length} compromisso(s) nos próximos 7 dias)`,
);

if (busy.length > 0) {
  const formatter = new Intl.DateTimeFormat("pt-PT", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Lisbon",
  });
  console.log("\n     Compromissos encontrados (apenas horários — o freeBusy não expõe títulos):");
  for (const interval of busy.slice(0, 5)) {
    console.log(`       ${formatter.format(new Date(interval.start))} → ${formatter.format(new Date(interval.end))}`);
  }
}

console.log("\nTudo pronto. O agendamento pode ler e escrever neste calendário.\n");
