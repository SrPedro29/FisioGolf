import "server-only";

import { z } from "zod";

/**
 * VARIÁVEIS DE AMBIENTE SECRETAS.
 *
 * O `import "server-only"` na primeira linha é a peça central deste ficheiro.
 * Não é documentação — é uma barreira real: se algum Client Component importar
 * isto, mesmo indiretamente através de três camadas de imports, o BUILD FALHA
 * com uma mensagem explícita. Não há caminho em que uma chave do Resend acabe
 * no bundle do browser por distração.
 *
 * É por isto que existem dois ficheiros de env:
 *   src/lib/env.ts         valores públicos, seguro em qualquer sítio
 *   src/lib/env.server.ts  segredos, impossível de importar no cliente
 *
 * VALIDAÇÃO PREGUIÇOSA (LAZY)
 *
 * O parse acontece dentro de `serverEnv()`, não no topo do módulo. Isto é
 * deliberado: `next build` importa os módulos para gerar as páginas estáticas,
 * e se validássemos no import o build falharia em qualquer máquina sem as
 * chaves de produção — incluindo o CI que só corre `npm run build` para
 * verificar que compila. Assim, a validação só corre quando um pedido real
 * precisa de enviar um email, e falha aí com uma mensagem clara.
 */

const serverEnvSchema = z.object({
  /**
   * Chave de API do Resend. Obter em https://resend.com/api-keys
   * Usa uma chave com permissão apenas de envio ("Sending access").
   */
  RESEND_API_KEY: z.string().min(1, "RESEND_API_KEY em falta"),

  /**
   * Remetente. TEM de ser um domínio verificado no Resend, senão o envio é
   * rejeitado. Formato aceite: "Nome <endereco@dominio.pt>" ou só o endereço.
   */
  CONTACT_FROM_EMAIL: z.string().min(3, "CONTACT_FROM_EMAIL em falta"),

  /** Destinatário: a caixa de correio do fisioterapeuta. */
  CONTACT_TO_EMAIL: z.email("CONTACT_TO_EMAIL tem de ser um email válido"),

  /**
   * Origens extra autorizadas a submeter formulários, separadas por vírgula.
   * Normalmente vazio — serve para domínios de pré-visualização.
   */
  ALLOWED_ORIGINS: z.string().optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | null = null;

/**
 * Devolve as variáveis validadas. Lança se faltar alguma.
 *
 * Chama isto dentro do handler, e trata o erro — nunca no topo de um módulo.
 */
export function serverEnv(): ServerEnv {
  if (cached) return cached;

  const parsed = serverEnvSchema.safeParse({
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    CONTACT_FROM_EMAIL: process.env.CONTACT_FROM_EMAIL,
    CONTACT_TO_EMAIL: process.env.CONTACT_TO_EMAIL,
    ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS,
  });

  if (!parsed.success) {
    const missing = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
    /*
     * A mensagem diz QUAIS as variáveis em falta, mas nunca os seus valores —
     * este erro pode acabar num log agregado.
     */
    throw new Error(
      `Configuração do servidor incompleta. Variáveis inválidas ou em falta: ${missing}. ` +
        `Verifica o .env.local (ou as variáveis de ambiente da Vercel) contra o .env.example.`,
    );
  }

  cached = parsed.data;
  return cached;
}

/** Lista de origens autorizadas, já normalizadas. */
export function allowedOrigins(): string[] {
  const raw = process.env.ALLOWED_ORIGINS;
  if (!raw) return [];
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}
