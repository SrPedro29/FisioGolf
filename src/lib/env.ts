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

/**
 * TRAVA: não deixar um deploy sair com o URL de desenvolvimento.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * PORQUE ISTO EXISTE — ACONTECEU MESMO
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * O `.default("http://localhost:3000")` acima é conveniente em local, mas tem um
 * lado mau: quando a variável falta num deploy, ele preenche-a EM SILÊNCIO. Não
 * há erro, o build passa, o site abre — e só se descobre quando alguém recebe um
 * email cujo botão de confirmar aponta para `localhost:3000`.
 *
 * Foi exatamente assim que apareceu: uma marcação gerou um link para localhost
 * e o fisioterapeuta ficou sem forma de confirmar a consulta.
 *
 * O que este URL decide, e portanto o que sai errado com ele: o link de
 * confirmação nos emails, os URLs absolutos do sitemap, do JSON-LD e da imagem
 * Open Graph.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * PORQUE A CONDIÇÃO É `VERCEL` E NÃO `NODE_ENV === "production"`
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * `npm run build` em local também corre com `NODE_ENV=production`. Usar isso
 * como condição faria o build local rebentar sempre que o `.env.local` tivesse
 * localhost — que é o valor correto em local.
 *
 * `VERCEL` só existe quando o código é construído ou executado na plataforma, e
 * é ela que distingue "estou a preparar um deploy" de "estou a testar aqui".
 *
 * No browser esta verificação não corre: `VERCEL` não tem prefixo
 * `NEXT_PUBLIC_`, logo fica `undefined` no bundle do cliente. É o que se quer —
 * o sítio onde isto tem de falhar é o build, não o ecrã do visitante.
 */
if (process.env.VERCEL && env.NEXT_PUBLIC_SITE_URL.includes("localhost")) {
  throw new Error(
    "NEXT_PUBLIC_SITE_URL não está definida neste ambiente da Vercel, e o valor por " +
      "omissão (http://localhost:3000) foi usado.\n\n" +
      "Isto produziria links de confirmação para localhost nos emails, e URLs " +
      "inválidos no sitemap e no JSON-LD.\n\n" +
      "Define NEXT_PUBLIC_SITE_URL nas variáveis de ambiente do projeto, para ESTE " +
      "ambiente (Production e/ou Preview), com o domínio real em https:// e sem " +
      "barra final. Depois faz redeploy — as variáveis NEXT_PUBLIC_* são embutidas " +
      "durante o build e não se aplicam a deployments já feitos.",
  );
}
