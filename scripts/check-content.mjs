/**
 * TRAVA DE CONTEÚDO — corre ANTES de publicar.
 *
 * Corre com: npm run check:content
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * PORQUE ISTO NÃO ESTÁ NO `npm run check`
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Falha de propósito enquanto o site está em desenvolvimento — os placeholders
 * são suposto lá estarem. Metê-lo no `check` geral tornaria cada verificação
 * vermelha e ensinaria a ignorá-la, que é a pior coisa que se pode fazer a um
 * aviso.
 *
 * É uma porta de publicação, não um teste.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * PORQUE EXISTE
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * A partir da Fase 4 o site emite dados estruturados: morada, telefone,
 * coordenadas e horário passam a ser lidos por máquinas como FACTOS. Publicar
 * com os valores de exemplo não é um detalhe estético —
 *
 *   - a morada de exemplo aponta para o centro de Lisboa, e o Google mandaria
 *     lá pessoas com dores;
 *   - as credenciais de exemplo afirmam formação inexistente, o que numa
 *     profissão regulada tem consequências disciplinares;
 *   - as métricas do Hero ("10+ anos", "400+ golfistas") são inventadas, e
 *     números falsos em publicidade de saúde são contraordenação em Portugal.
 *
 * O script conhece cada valor de exemplo pelo nome. Substituir o valor faz o
 * aviso desaparecer sozinho.
 */

import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const root = (path) => resolve(HERE, "..", path);

/**
 * Cada entrada é um valor de exemplo que NÃO pode chegar a produção.
 *
 * `hint` diz o que fazer, não apenas o que está mal — um aviso que obriga a ir
 * procurar a solução é meio aviso.
 */
const PLACEHOLDERS = [
  {
    file: "src/content/site.ts",
    needle: "Nome do Fisioterapeuta",
    hint: "Põe o nome real em `practitionerName`.",
  },
  {
    file: "src/content/site.ts",
    needle: "CP 00000",
    hint: "Põe o número real da cédula em `professionalId`.",
  },
  {
    file: "src/content/site.ts",
    needle: "+351210000000",
    hint: "Põe o telefone real (E.164) em `phone` — é o que o link tel: usa.",
  },
  {
    file: "src/content/site.ts",
    needle: "geral@exemplo.pt",
    hint: "Põe o email público real em `email`.",
  },
  {
    file: "src/content/site.ts",
    needle: "Rua Exemplo, 123",
    hint: "Põe a morada real em `address` — vai para o JSON-LD e para o mapa.",
  },
  {
    file: "src/content/site.ts",
    needle: "38.7223",
    hint: "As coordenadas são o centro de Lisboa, não o consultório. Google Maps -> clique direito no local -> clica nas coordenadas para copiar.",
  },
  {
    file: "messages/pt.json",
    needle: "10+",
    hint: "As métricas do Hero (`hero.stats`) são inventadas. Substitui por números verdadeiros ou remove a estatística.",
  },
  {
    file: "messages/en.json",
    needle: "10+",
    hint: "Idem na versão inglesa.",
  },
];

/**
 * Ficheiros onde um `TODO` significa "falta preencher".
 *
 * Deliberadamente restrito a `src/content/`: é a camada de dados do negócio.
 * Um TODO no código é uma nota de programador e não deve travar a publicação.
 */
const TODO_FILES = ["src/content/site.ts", "src/content/credentials.ts"];

const problems = [];

/* --- 1. Valores de exemplo -------------------------------------------- */

for (const { file, needle, hint } of PLACEHOLDERS) {
  let content;
  try {
    content = readFileSync(root(file), "utf8");
  } catch {
    problems.push({ file, message: "ficheiro não encontrado", hint: "Foi movido ou apagado?" });
    continue;
  }

  const lines = content.split("\n");
  const index = lines.findIndex((line) => line.includes(needle));
  if (index !== -1) {
    problems.push({ file, line: index + 1, message: `valor de exemplo "${needle}"`, hint });
  }
}

/* --- 2. TODO por resolver na camada de conteúdo ------------------------ */

for (const file of TODO_FILES) {
  const lines = readFileSync(root(file), "utf8").split("\n");
  lines.forEach((line, index) => {
    if (line.includes("TODO")) {
      problems.push({
        file,
        line: index + 1,
        message: line.trim().slice(0, 90),
        hint: "Resolve e apaga o TODO.",
      });
    }
  });
}

/* --- 3. Secções que ainda são placeholder ------------------------------ */

const privacy = readFileSync(root("src/app/[locale]/politica-de-privacidade/page.tsx"), "utf8");
if (privacy.includes("ComingSoon")) {
  problems.push({
    file: "src/app/[locale]/politica-de-privacidade/page.tsx",
    message: "a política de privacidade ainda é uma página de espera",
    hint: "É OBRIGATÓRIA antes de produção: o site recolhe nome, email, telefone e informação de saúde (categoria especial, art. 9.º do RGPD).",
  });
}

/* --- Relatório --------------------------------------------------------- */

console.log("\nVerificação de conteúdo antes de publicar\n");

if (problems.length === 0) {
  console.log("  Nenhum valor de exemplo encontrado. Conteúdo pronto para produção.\n");
  console.log("  Falta ainda confirmar, fora do repositório:");
  console.log("    - NEXT_PUBLIC_SITE_URL aponta para o domínio real (https)");
  console.log("    - NEXT_PUBLIC_THEME_LAB=false");
  console.log("    - BOOKING_TOKEN_SECRET definido na Vercel\n");
  process.exit(0);
}

for (const problem of problems) {
  const where = problem.line ? `${problem.file}:${problem.line}` : problem.file;
  console.log(`  ✗ ${where}`);
  console.log(`      ${problem.message}`);
  console.log(`      → ${problem.hint}\n`);
}

console.log(
  `  ${problems.length} item(ns) por resolver. Isto NÃO impede o desenvolvimento —\n` +
    `  impede a publicação. Ver "Conteúdo a substituir" no README.\n`,
);

process.exit(1);
