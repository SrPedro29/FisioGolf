/**
 * AUDITORIA DE ACESSIBILIDADE sobre o HTML REALMENTE PRODUZIDO.
 *
 * Corre com: npm run check:a11y   (exige `npm run build` antes)
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * PORQUE SOBRE O HTML DO BUILD, E NÃO SOBRE O CÓDIGO-FONTE
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Ler o JSX diria o que pretendemos escrever. Ler o HTML gerado diz o que o
 * browser e o leitor de ecrã recebem de facto — depois de composições,
 * condicionais e componentes que passam props uns aos outros. É a diferença
 * entre acreditar e verificar, e já custou caro neste projeto: o `Reveal`
 * renderizava conteúdo invisível no servidor e ninguém deu por isso a olhar
 * para o código.
 *
 * O QUE ISTO NÃO SUBSTITUI
 *
 * Uma máquina não sabe se um `alt` DESCREVE a imagem, se a ordem de tabulação
 * faz sentido, ou se um aviso é compreensível. Estas verificações apanham as
 * falhas objetivas — as que têm resposta certa e errada — e libertam a atenção
 * humana para o resto. A auditoria com teclado e leitor de ecrã continua a ser
 * necessária; ver a secção de acessibilidade do README.
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { parseDocument } from "htmlparser2";
import { getAttributeValue, getElementsByTagName, textContent } from "domutils";

const HERE = dirname(fileURLToPath(import.meta.url));
const APP_DIR = resolve(HERE, "../.next/server/app");

/* Páginas internas do Next: não são nossas e não devem contar. */
const IGNORED = new Set(["_global-error.html", "_not-found.html"]);

/** Elementos que recebem foco por omissão. */
const FOCUSABLE = ["a", "button", "input", "select", "textarea", "iframe"];

function findHtmlFiles(dir) {
  const found = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      found.push(...findHtmlFiles(full));
    } else if (entry.endsWith(".html") && !IGNORED.has(entry)) {
      found.push(full);
    }
  }
  return found;
}

/**
 * Nome acessível de um elemento.
 *
 * Aproximação deliberada da árvore real: `aria-label` e `aria-labelledby`
 * ganham ao conteúdo, e conteúdo marcado `aria-hidden` não conta — é
 * exatamente o caso dos ícones decorativos deste projeto, que estão dentro de
 * botões e não devem contribuir para o nome.
 */
function accessibleName(node) {
  const label = getAttributeValue(node, "aria-label");
  if (label?.trim()) return label.trim();

  if (getAttributeValue(node, "aria-labelledby")?.trim()) return "(aria-labelledby)";

  const title = getAttributeValue(node, "title");
  if (title?.trim()) return title.trim();

  /* Conteúdo textual, ignorando o que está escondido a leitores de ecrã. */
  const visible = (function collect(current) {
    if (current.type === "text") return current.data;
    if (current.type !== "tag") return "";
    if (getAttributeValue(current, "aria-hidden") === "true") return "";
    return (current.children ?? []).map(collect).join("");
  })(node);

  if (visible.trim()) return visible.trim();

  /* Um <img alt> lá dentro também dá nome ao botão ou à ligação. */
  const images = getElementsByTagName("img", node, true);
  for (const image of images) {
    const alt = getAttributeValue(image, "alt");
    if (alt?.trim()) return alt.trim();
  }

  return "";
}

const problems = [];

function report(file, rule, detail) {
  problems.push({ file, rule, detail });
}

/* -------------------------------------------------------------------------- */

const files = findHtmlFiles(APP_DIR);

if (files.length === 0) {
  console.error("\nNão há HTML para analisar. Corre `npm run build` primeiro.\n");
  process.exit(1);
}

for (const file of files) {
  const name = relative(APP_DIR, file).replace(/\\/g, "/");
  const doc = parseDocument(readFileSync(file, "utf8"));

  /* --- 1. Idioma do documento (WCAG 3.1.1) ---------------------------- */
  const html = getElementsByTagName("html", doc, true)[0];
  const lang = html ? getAttributeValue(html, "lang") : undefined;
  if (!lang?.trim()) {
    report(
      name,
      "3.1.1 Idioma",
      "o <html> não tem `lang` — o leitor de ecrã usa a pronúncia errada",
    );
  }

  /* --- 2. Estrutura de títulos (WCAG 1.3.1) --------------------------- */
  const headings = [];
  for (let level = 1; level <= 6; level += 1) {
    for (const node of getElementsByTagName(`h${level}`, doc, true)) {
      headings.push({ level, node });
    }
  }

  const h1Count = headings.filter((h) => h.level === 1).length;
  if (h1Count === 0) report(name, "1.3.1 Títulos", "a página não tem <h1>");
  if (h1Count > 1)
    report(name, "1.3.1 Títulos", `${h1Count} elementos <h1> — deve haver exatamente um`);

  for (const heading of headings) {
    if (!textContent(heading.node).trim()) {
      report(name, "1.3.1 Títulos", `um <h${heading.level}> está vazio`);
    }
  }

  /* --- 3. Imagens sem alternativa textual (WCAG 1.1.1) ---------------- */
  for (const image of getElementsByTagName("img", doc, true)) {
    if (getAttributeValue(image, "alt") === undefined) {
      const src = (getAttributeValue(image, "src") ?? "(sem src)").slice(0, 70);
      report(name, "1.1.1 Imagens", `<img> sem atributo alt: ${src}`);
    }
  }

  /* --- 4. Controlos sem nome acessível (WCAG 4.1.2) ------------------- */
  for (const button of getElementsByTagName("button", doc, true)) {
    if (!accessibleName(button)) {
      report(
        name,
        "4.1.2 Nome acessível",
        "<button> sem nome — nada a anunciar a quem não vê o ícone",
      );
    }
  }

  for (const link of getElementsByTagName("a", doc, true)) {
    /* Uma âncora sem href não é uma ligação; não precisa de nome. */
    if (getAttributeValue(link, "href") === undefined) continue;
    if (!accessibleName(link)) {
      const href = getAttributeValue(link, "href")?.slice(0, 60);
      report(name, "4.1.2 Nome acessível", `<a> sem nome: href="${href}"`);
    }
  }

  /* --- 5. Campos de formulário sem rótulo (WCAG 3.3.2) ---------------- */
  const labelsFor = new Set(
    getElementsByTagName("label", doc, true)
      .map((label) => getAttributeValue(label, "for"))
      .filter(Boolean),
  );

  const controls = [
    ...getElementsByTagName("input", doc, true),
    ...getElementsByTagName("select", doc, true),
    ...getElementsByTagName("textarea", doc, true),
  ];

  for (const control of controls) {
    const type = getAttributeValue(control, "type") ?? "text";
    /* Estes não são campos preenchíveis: o nome vem do valor ou não é lido. */
    if (["hidden", "submit", "button", "reset", "image"].includes(type)) continue;

    const id = getAttributeValue(control, "id");
    const hasLabel =
      (id && labelsFor.has(id)) ||
      Boolean(getAttributeValue(control, "aria-label")?.trim()) ||
      Boolean(getAttributeValue(control, "aria-labelledby")?.trim());

    if (!hasLabel) {
      report(
        name,
        "3.3.2 Rótulos",
        `campo "${getAttributeValue(control, "name") ?? type}" sem <label for>, aria-label ou aria-labelledby`,
      );
    }
  }

  /* --- 6. iframes sem título (WCAG 4.1.2) ----------------------------- */
  for (const frame of getElementsByTagName("iframe", doc, true)) {
    if (!getAttributeValue(frame, "title")?.trim()) {
      report(name, "4.1.2 Nome acessível", "<iframe> sem `title`");
    }
  }

  /* --- 7. tabindex positivo (WCAG 2.4.3) ------------------------------ */
  for (const node of getElementsByTagName(() => true, doc, true)) {
    const tabindex = getAttributeValue(node, "tabindex");
    if (tabindex && Number(tabindex) > 0) {
      report(
        name,
        "2.4.3 Ordem de foco",
        `tabindex="${tabindex}" num <${node.name}> — valores positivos partem a ordem natural`,
      );
    }
  }

  /* --- 8. Foco dentro de conteúdo escondido (WCAG 4.1.2) -------------- */
  for (const node of getElementsByTagName(() => true, doc, true)) {
    if (getAttributeValue(node, "aria-hidden") !== "true") continue;

    for (const tag of FOCUSABLE) {
      for (const inner of getElementsByTagName(tag, node, true)) {
        /* Já retirado da ordem de tabulação: não é armadilha. */
        if (getAttributeValue(inner, "tabindex") === "-1") continue;
        if (tag === "a" && getAttributeValue(inner, "href") === undefined) continue;
        report(
          name,
          "4.1.2 Foco escondido",
          `<${tag}> focável dentro de aria-hidden="true" — recebe foco mas não é anunciado`,
        );
      }
    }
  }

  /* --- 9. Identificadores repetidos (WCAG 4.1.1) ---------------------- */
  const seenIds = new Map();
  for (const node of getElementsByTagName(() => true, doc, true)) {
    const id = getAttributeValue(node, "id");
    if (!id) continue;
    seenIds.set(id, (seenIds.get(id) ?? 0) + 1);
  }
  for (const [id, count] of seenIds) {
    if (count > 1) {
      report(
        name,
        "4.1.1 Identificadores",
        `id="${id}" repetido ${count}× — quebra a associação de <label for> e aria-labelledby`,
      );
    }
  }
}

/* -------------------------------------------------------------------------- */

console.log(`\nAcessibilidade — ${files.length} páginas do build analisadas\n`);

if (problems.length === 0) {
  console.log("  Nenhuma falha objetiva encontrada.\n");
  console.log("  Continua por fazer à mão (nenhuma máquina o faz):");
  console.log("    - percorrer cada página só com Tab e confirmar que a ordem faz sentido");
  console.log("    - ouvir os formulários com um leitor de ecrã (NVDA, VoiceOver)");
  console.log("    - confirmar que cada `alt` DESCREVE a imagem em vez de a nomear\n");
  process.exit(0);
}

/* Agrupado por regra: onze avisos da mesma causa lêem-se como um problema. */
const byRule = new Map();
for (const problem of problems) {
  if (!byRule.has(problem.rule)) byRule.set(problem.rule, []);
  byRule.get(problem.rule).push(problem);
}

for (const [rule, list] of byRule) {
  console.log(`  ✗ ${rule} — ${list.length} ocorrência(s)`);
  for (const problem of list.slice(0, 6)) {
    console.log(`      ${problem.file}: ${problem.detail}`);
  }
  if (list.length > 6) console.log(`      ... e mais ${list.length - 6}`);
  console.log("");
}

console.log(`  ${problems.length} problema(s) no total.\n`);
process.exit(1);
