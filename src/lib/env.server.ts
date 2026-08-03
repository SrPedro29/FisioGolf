import "server-only";

import { z } from "zod";

/**
 * VARIÁVEIS DE AMBIENTE SECRETAS.
 *
 * O `import "server-only"` na primeira linha é a peça central deste ficheiro.
 * Não é documentação — é uma barreira real: se algum Client Component importar
 * isto, mesmo indiretamente através de três camadas de imports, o BUILD FALHA
 * com uma mensagem explícita. Não há caminho em que uma chave acabe no bundle
 * do browser por distração.
 *
 * VALIDAÇÃO PREGUIÇOSA (LAZY)
 *
 * O parse acontece dentro das funções, não no topo do módulo. `next build`
 * importa os módulos para gerar as páginas estáticas; validar no import faria o
 * build falhar em qualquer máquina sem as chaves de produção — incluindo um CI
 * que só quer verificar que compila.
 *
 * VALIDAÇÃO SEPARADA POR FUNCIONALIDADE
 *
 * Há dois validadores independentes, `emailEnv()` e `calendarEnv()`, e não um
 * só. A razão é concreta: quem tiver o Resend configurado mas ainda não o Google
 * deve continuar a poder receber contactos. Um validador único faria a falta de
 * uma variável do Calendar derrubar também o formulário de contacto — duas
 * funcionalidades a falhar por causa de uma configuração em falta.
 *
 * Cada funcionalidade valida o que precisa, quando precisa.
 */

/* -------------------------------------------------------------------------- */
/* Helper partilhado                                                           */
/* -------------------------------------------------------------------------- */

function parseOrThrow<T>(schema: z.ZodType<T>, values: unknown, feature: string): T {
  const parsed = schema.safeParse(values);
  if (parsed.success) return parsed.data;

  const missing = parsed.error.issues.map((issue) => issue.path.join(".")).join(", ");
  /*
   * A mensagem diz QUAIS as variáveis em falta, mas nunca os seus valores —
   * este erro pode acabar num agregador de logs.
   */
  throw new Error(
    `Configuração de ${feature} incompleta. Variáveis inválidas ou em falta: ${missing}. ` +
      `Verifica o .env.local (ou as variáveis de ambiente da Vercel) contra o .env.example.`,
  );
}

/* -------------------------------------------------------------------------- */
/* Email (Fase 2)                                                              */
/* -------------------------------------------------------------------------- */

const emailEnvSchema = z.object({
  /** Obter em https://resend.com/api-keys — basta permissão "Sending access". */
  RESEND_API_KEY: z.string().min(1),
  /** TEM de pertencer a um domínio verificado no Resend. */
  CONTACT_FROM_EMAIL: z.string().min(3),
  /** Caixa de correio do fisioterapeuta. */
  CONTACT_TO_EMAIL: z.email(),
});

export type EmailEnv = z.infer<typeof emailEnvSchema>;

let cachedEmail: EmailEnv | null = null;

export function emailEnv(): EmailEnv {
  if (!cachedEmail) {
    cachedEmail = parseOrThrow(
      emailEnvSchema,
      {
        RESEND_API_KEY: process.env.RESEND_API_KEY,
        CONTACT_FROM_EMAIL: process.env.CONTACT_FROM_EMAIL,
        CONTACT_TO_EMAIL: process.env.CONTACT_TO_EMAIL,
      },
      "email",
    );
  }
  return cachedEmail;
}

/* -------------------------------------------------------------------------- */
/* Google Calendar (Fase 3)                                                    */
/* -------------------------------------------------------------------------- */

const calendarEnvSchema = z.object({
  /** Email da Service Account: algo@projeto.iam.gserviceaccount.com */
  GOOGLE_SERVICE_ACCOUNT_EMAIL: z.email(),

  /**
   * Chave privada PEM, codificada em base64.
   *
   * PORQUE BASE64 E NÃO O PEM DIRETO
   *
   * Uma chave PEM tem quebras de linha reais. Painéis de variáveis de ambiente
   * (Vercel incluída) e ficheiros `.env` tratam quebras de linha de formas
   * inconsistentes: umas vezes viram `\n` literais, outras truncam o valor na
   * primeira linha. O resultado é um erro de assinatura críptico
   * ("error:1E08010C:DECODER routines::unsupported") que não diz nada sobre a
   * causa.
   *
   * Em base64 o valor é uma única linha de caracteres seguros. Descodificamos
   * no código, onde temos controlo.
   */
  GOOGLE_PRIVATE_KEY_BASE64: z.string().min(100),

  /**
   * ID do calendário. Para o calendário principal de uma conta é o próprio
   * endereço de email; para um calendário secundário é uma string longa que se
   * obtém em Definições do calendário -> Integrar calendário.
   */
  GOOGLE_CALENDAR_ID: z.string().min(1),
});

type RawCalendarEnv = z.infer<typeof calendarEnvSchema>;

export interface CalendarEnv {
  serviceAccountEmail: string;
  /** Chave PEM já descodificada, pronta a usar. */
  privateKey: string;
  calendarId: string;
}

let cachedCalendar: CalendarEnv | null = null;

export function calendarEnv(): CalendarEnv {
  if (cachedCalendar) return cachedCalendar;

  const raw: RawCalendarEnv = parseOrThrow(
    calendarEnvSchema,
    {
      GOOGLE_SERVICE_ACCOUNT_EMAIL: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      GOOGLE_PRIVATE_KEY_BASE64: process.env.GOOGLE_PRIVATE_KEY_BASE64,
      GOOGLE_CALENDAR_ID: process.env.GOOGLE_CALENDAR_ID,
    },
    "Google Calendar",
  );

  const privateKey = Buffer.from(raw.GOOGLE_PRIVATE_KEY_BASE64, "base64").toString("utf8");

  /*
   * Verificação explícita do resultado da descodificação. Se alguém colar o PEM
   * cru em vez do base64, `Buffer.from` não falha — devolve lixo silenciosamente.
   * O erro só apareceria depois, na assinatura JWT, com uma mensagem do OpenSSL
   * que não ajuda ninguém. Melhor falhar aqui, a dizer exatamente o que fazer.
   */
  if (!privateKey.includes("BEGIN PRIVATE KEY")) {
    throw new Error(
      "GOOGLE_PRIVATE_KEY_BASE64 não contém uma chave PEM válida depois de descodificada. " +
        "Confirma que codificaste o ficheiro JSON da Service Account em base64 e não colaste o PEM diretamente. " +
        "Ver as instruções no .env.example.",
    );
  }

  cachedCalendar = {
    serviceAccountEmail: raw.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    privateKey,
    calendarId: raw.GOOGLE_CALENDAR_ID,
  };
  return cachedCalendar;
}

/* -------------------------------------------------------------------------- */
/* Segredo dos links de gestão de marcação (Fase 3.5)                          */
/* -------------------------------------------------------------------------- */

/**
 * Chave para assinar os links de confirmar/recusar enviados por email.
 *
 * PORQUE PRECISA DE SER SEGREDO E LONGO
 *
 * O link é a única credencial que autoriza confirmar uma marcação. Se alguém
 * conseguisse forjar um token, confirmaria ou apagaria consultas alheias sem
 * nunca ter acesso à caixa de correio do fisioterapeuta.
 *
 * Mínimo de 32 caracteres. Gerar com:
 *   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
 */
const bookingSecretSchema = z.object({
  BOOKING_TOKEN_SECRET: z
    .string()
    .min(32, "BOOKING_TOKEN_SECRET tem de ter pelo menos 32 caracteres"),
});

let cachedSecret: string | null = null;

export function bookingTokenSecret(): string {
  if (!cachedSecret) {
    cachedSecret = parseOrThrow(
      bookingSecretSchema,
      { BOOKING_TOKEN_SECRET: process.env.BOOKING_TOKEN_SECRET },
      "links de gestão de marcação",
    ).BOOKING_TOKEN_SECRET;
  }
  return cachedSecret;
}

/* -------------------------------------------------------------------------- */
/* Origens autorizadas (partilhado)                                            */
/* -------------------------------------------------------------------------- */

/** Lista de origens extra autorizadas, já normalizadas. */
export function allowedOrigins(): string[] {
  const raw = process.env.ALLOWED_ORIGINS;
  if (!raw) return [];
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}
