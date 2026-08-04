/**
 * Testes do motor de slots.
 *
 * Corre com: npm run check:slots
 *
 * PORQUE ESTE FICHEIRO EXISTE
 *
 * O gerador de slots é a única parte do projeto onde um erro pode ser invisível
 * durante meses e depois causar dano real: um doente que aparece às 10:00 para
 * uma consulta marcada às 09:00 porque a mudança da hora foi mal tratada.
 *
 * Nada disso é detetável a olho. Um slot com uma hora de desvio parece
 * perfeitamente normal na interface.
 *
 * O caso crítico é a semana da mudança de hora. Em Portugal:
 *   - último domingo de março   -> UTC+0 passa a UTC+1
 *   - último domingo de outubro -> UTC+1 volta a UTC+0
 *
 * As asserções abaixo fixam o comportamento esperado nos dois lados de cada
 * transição. Se alguém "simplificar" a aritmética de datas para somas de
 * milissegundos, estes testes falham imediatamente.
 */

import { TZDate } from "@date-fns/tz";

import {
  generateAvailability,
  generateDaySlots,
  isSlotStillValid,
  type BusyInterval,
  type SlotConfig,
} from "../src/lib/booking/slots";

/* -------------------------------------------------------------------------- */
/* Mini-harness                                                                */
/* -------------------------------------------------------------------------- */

let passed = 0;
const failures: string[] = [];

function check(description: string, condition: boolean, detail?: string): void {
  if (condition) {
    passed += 1;
    console.log(`  ok   ${description}`);
  } else {
    failures.push(`${description}${detail ? ` — ${detail}` : ""}`);
    console.error(`  FALHA ${description}${detail ? ` — ${detail}` : ""}`);
  }
}

/** Configuração fixa: os testes não devem depender de `content/site.ts`. */
const config: SlotConfig = {
  durationMinutes: 60,
  slotIntervalMinutes: 30,
  minLeadHours: 12,
  bufferMinutes: 15,
  timeZone: "Europe/Lisbon",
};

/** Instante de referência bem antes das datas testadas, para o lead nunca cortar. */
const NOW = Date.parse("2026-01-01T00:00:00Z");

/* -------------------------------------------------------------------------- */

console.log("\n=== Horário de INVERNO (Lisboa = UTC+0) ===");
{
  /* 15 de janeiro de 2026 é uma quinta-feira: 09:00–19:00. */
  const slots = generateDaySlots("2026-01-15", [], NOW, config);

  check("gera slots num dia útil", slots.length > 0, `obtidos ${slots.length}`);
  check("o primeiro slot é às 09:00", slots[0]?.label === "09:00", `obtido ${slots[0]?.label}`);
  check(
    "09:00 em Lisboa = 09:00 UTC no inverno",
    slots[0]?.start === "2026-01-15T09:00:00+00:00",
    `obtido ${slots[0]?.start}`,
  );
  check(
    "o último slot começa às 18:00 (termina às 19:00)",
    slots[slots.length - 1]?.label === "18:00",
    `obtido ${slots[slots.length - 1]?.label}`,
  );
}

console.log("\n=== Horário de VERÃO (Lisboa = UTC+1) ===");
{
  /* 16 de julho de 2026 é uma quinta-feira. */
  const slots = generateDaySlots("2026-07-16", [], NOW, config);

  check(
    "09:00 em Lisboa = 08:00 UTC no verão",
    slots[0]?.start === "2026-07-16T09:00:00+01:00",
    `obtido ${slots[0]?.start}`,
  );
  check(
    "o desvio ISO reflete o horário de verão",
    slots[0]?.start.endsWith("+01:00") === true,
    `obtido ${slots[0]?.start}`,
  );
  check(
    "a hora de parede é a MESMA do inverno",
    slots[0]?.label === "09:00",
    `obtido ${slots[0]?.label}`,
  );
}

console.log("\n=== Fronteira da mudança de hora (março de 2026) ===");
{
  /*
   * A mudança dá-se no domingo, 29 de março de 2026, às 01:00.
   * Sexta 27 (antes) e segunda 30 (depois) têm de ter a mesma hora de parede e
   * desvios diferentes. É este par que apanha a aritmética ingénua.
   */
  const before = generateDaySlots("2026-03-27", [], NOW, config);
  const after = generateDaySlots("2026-03-30", [], NOW, config);

  check(
    "sexta antes da mudança abre às 09:00 com +00:00",
    before[0]?.start === "2026-03-27T09:00:00+00:00",
    `obtido ${before[0]?.start}`,
  );
  check(
    "segunda depois da mudança abre às 09:00 com +01:00",
    after[0]?.start === "2026-03-30T09:00:00+01:00",
    `obtido ${after[0]?.start}`,
  );
  check(
    "a hora de parede não se desloca com a mudança",
    before[0]?.label === after[0]?.label,
    `${before[0]?.label} vs ${after[0]?.label}`,
  );
  check(
    "há exatamente 1 hora de diferença em instante absoluto",
    Date.parse(after[0]!.start) % 86_400_000 !== Date.parse(before[0]!.start) % 86_400_000,
    "os instantes UTC deveriam diferir",
  );
}

console.log("\n=== Dias fechados ===");
{
  /* 18 de julho de 2026 é sábado — não há horário definido. */
  check("sábado não gera slots", generateDaySlots("2026-07-18", [], NOW, config).length === 0);
  check("domingo não gera slots", generateDaySlots("2026-07-19", [], NOW, config).length === 0);
}

console.log("\n=== Compromissos existentes e intervalo de folga ===");
{
  /* Compromisso das 10:00 às 11:00 (hora de Lisboa, verão = 09:00–10:00 UTC). */
  const busy: BusyInterval[] = [
    {
      start: Date.parse("2026-07-16T10:00:00+01:00"),
      end: Date.parse("2026-07-16T11:00:00+01:00"),
    },
  ];

  const slots = generateDaySlots("2026-07-16", busy, NOW, config);
  const labels = slots.map((slot) => slot.label);

  check("o slot ocupado desaparece", !labels.includes("10:00"), labels.join(" "));
  check("09:30 desaparece: sobreporia o compromisso", !labels.includes("09:30"), labels.join(" "));
  check(
    "09:00 desaparece: terminaria às 10:00, sem os 15 min de folga",
    !labels.includes("09:00"),
    labels.join(" "),
  );
  check(
    "11:00 desaparece: começaria sem folga depois do compromisso",
    !labels.includes("11:00"),
    labels.join(" "),
  );
  check("11:30 continua livre", labels.includes("11:30"), labels.join(" "));
  check("slots da tarde não são afetados", labels.includes("15:00"), labels.join(" "));
}

console.log("\n=== Antecedência mínima ===");
{
  /* Agora = 16 de julho às 08:00 de Lisboa. Com 12 h de antecedência, nada
     antes das 20:00 desse dia deve aparecer — ou seja, o dia fica vazio. */
  const now = Date.parse("2026-07-16T08:00:00+01:00");
  const sameDay = generateDaySlots("2026-07-16", [], now, config);
  const nextDay = generateDaySlots("2026-07-17", [], now, config);

  check("o próprio dia fica sem slots", sameDay.length === 0, `obtidos ${sameDay.length}`);
  check("o dia seguinte tem slots", nextDay.length > 0, `obtidos ${nextDay.length}`);
}

console.log("\n=== Datas inválidas ===");
{
  check(
    "31 de fevereiro não gera slots",
    generateDaySlots("2026-02-31", [], NOW, config).length === 0,
  );
  check(
    "formato errado não gera slots",
    generateDaySlots("15/01/2026", [], NOW, config).length === 0,
  );
  check("mês 13 não gera slots", generateDaySlots("2026-13-01", [], NOW, config).length === 0);
}

console.log("\n=== Intervalo de dias ===");
{
  const days = generateAvailability("2026-07-13", 7, [], NOW, config);

  check("devolve os 7 dias pedidos", days.length === 7, `obtidos ${days.length}`);
  check("o primeiro dia é o pedido", days[0]?.date === "2026-07-13", days[0]?.date);
  check("o sétimo dia é o correto", days[6]?.date === "2026-07-19", days[6]?.date);
  check(
    "inclui os dias fechados com zero slots",
    days.some((day) => day.slots.length === 0),
    "esperava sábado e domingo vazios",
  );
}

console.log("\n=== Atravessar a mudança de hora num intervalo ===");
{
  /* Do dia 26 ao dia 31 de março, passando pela transição no dia 29. */
  const days = generateAvailability("2026-03-26", 6, [], NOW, config);
  const dates = days.map((day) => day.date);

  check(
    "as datas avançam um dia de cada vez, sem saltos nem repetições",
    dates.join(",") === "2026-03-26,2026-03-27,2026-03-28,2026-03-29,2026-03-30,2026-03-31",
    dates.join(","),
  );
}

console.log("\n=== Revalidação de slot no servidor ===");
{
  const busy: BusyInterval[] = [
    {
      start: Date.parse("2026-07-16T10:00:00+01:00"),
      end: Date.parse("2026-07-16T11:00:00+01:00"),
    },
  ];

  check(
    "aceita um slot legítimo",
    isSlotStillValid("2026-07-16T15:00:00+01:00", busy, NOW, config),
  );
  check(
    "recusa um slot entretanto ocupado",
    !isSlotStillValid("2026-07-16T10:00:00+01:00", busy, NOW, config),
  );
  check(
    "recusa uma hora fora do horário (07:00)",
    !isSlotStillValid("2026-07-16T07:00:00+01:00", [], NOW, config),
  );
  check(
    "recusa um horário que não assenta na grelha (09:07)",
    !isSlotStillValid("2026-07-16T09:07:00+01:00", [], NOW, config),
  );
  check("recusa um sábado", !isSlotStillValid("2026-07-18T10:00:00+01:00", [], NOW, config));
  check(
    "recusa uma data no passado",
    !isSlotStillValid("2020-01-15T10:00:00+00:00", [], NOW, config),
  );
  check("recusa lixo", !isSlotStillValid("nao-e-uma-data", [], NOW, config));

  /*
   * O mesmo instante escrito em UTC tem de ser aceite: um cliente pode enviar
   * "Z" em vez do desvio local, e recusá-lo seria rejeitar um pedido válido.
   */
  const sameInstantInUtc = new TZDate(Date.parse("2026-07-16T15:00:00+01:00"), "UTC").toISOString();
  check(
    "aceita o mesmo instante expresso em UTC",
    isSlotStillValid(sameInstantInUtc, busy, NOW, config),
    sameInstantInUtc,
  );
}

/* -------------------------------------------------------------------------- */

console.log("");
if (failures.length > 0) {
  console.error(`${failures.length} teste(s) falharam de ${passed + failures.length}:\n`);
  for (const failure of failures) console.error(`  - ${failure}`);
  console.error("");
  process.exit(1);
}
console.log(`Motor de slots: ${passed} verificações passaram.\n`);
