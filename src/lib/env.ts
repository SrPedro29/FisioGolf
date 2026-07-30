import { z } from "zod";

/**
 * VARIÁVEIS DE AMBIENTE PÚBLICAS (prefixo NEXT_PUBLIC_).
 *
 * Este ficheiro é seguro para importar em Client Components. Só contém valores
 * que já são públicos por definição — qualquer coisa com NEXT_PUBLIC_ é
 * embutida no bundle JavaScript e visível a qualquer visitante.
 *
 * Segredos (chaves do Resend, credenciais da Service Account do Google) vivem
 * em `src/lib/env.server.ts`, criado na Fase 2. Manter os dois separados é a
 * garantia estrutural de que uma chave nunca chega ao browser por acidente:
 * não é disciplina, é impossibilidade de import.
 *
 * PORQUE VALIDAR: sem isto, uma variável mal escrita no painel da Vercel torna-se
 * `undefined`, atravessa o build sem ruído e explode em runtime num sítio
 * distante da causa. Aqui, falha no arranque com uma mensagem que diz o que
 * falta.
 */

const publicEnvSchema = z.object({
  /** URL canónico. Usado em metadata, Open Graph, sitemap e JSON-LD. */
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),

  /**
   * Liga o painel Theme Lab. Fica "true" em desenvolvimento enquanto escolhes
   * a paleta; NUNCA em produção.
   */
  NEXT_PUBLIC_THEME_LAB: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
});

/**
 * Cada variável é referida literalmente, e não via `process.env` inteiro.
 * Isto é obrigatório: no cliente, o Next faz substituição estática de texto de
 * `process.env.NEXT_PUBLIC_X` no momento do build. Um acesso dinâmico
 * (`process.env[key]`) não é substituído e resultaria em `undefined`.
 */
const parsed = publicEnvSchema.safeParse({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_THEME_LAB: process.env.NEXT_PUBLIC_THEME_LAB,
});

if (!parsed.success) {
  const issues = parsed.error.issues
    .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
    .join("\n");
  throw new Error(`Variáveis de ambiente públicas inválidas:\n${issues}`);
}

export const env = parsed.data;
export type PublicEnv = typeof env;
