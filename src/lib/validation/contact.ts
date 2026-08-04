import { z } from "zod";

/**
 * SCHEMA DO FORMULÁRIO DE CONTACTO — partilhado cliente e servidor.
 *
 * Este ficheiro NÃO importa "server-only": é para ser usado nos dois lados, e é
 * essa a questão. O cliente valida para dar resposta imediata; o servidor valida
 * porque é a única fronteira de segurança real. Com um único schema, as duas
 * validações não podem divergir.
 *
 * MENSAGENS DE ERRO SÃO CHAVES, NÃO TEXTO
 *
 * Cada `message` aqui é uma chave de tradução ("nameTooShort"), não uma frase.
 * O schema não pode conter texto em português nem em inglês, porque corre nos
 * dois idiomas. Quem apresenta traduz: o componente com `useTranslations`, o
 * servidor devolve a chave para o cliente traduzir.
 *
 * O tipo `ContactErrorKey` fecha o conjunto — acrescentar uma regra sem a
 * respetiva tradução torna-se erro de compilação, e o
 * `npm run check:messages` confirma que as chaves existem nos dois ficheiros.
 */

export const CONTACT_ERROR_KEYS = [
  "nameTooShort",
  "nameTooLong",
  "emailInvalid",
  "emailTooLong",
  "phoneInvalid",
  "subjectTooLong",
  "messageTooShort",
  "messageTooLong",
  "consentRequired",
] as const;

export type ContactErrorKey = (typeof CONTACT_ERROR_KEYS)[number];

/** Limites, exportados para o formulário mostrar contadores coerentes. */
export const CONTACT_LIMITS = {
  name: { min: 2, max: 80 },
  email: { max: 160 },
  phone: { max: 24 },
  subject: { max: 120 },
  message: { min: 20, max: 2000 },
} as const;

/**
 * Telefone permissivo de propósito.
 *
 * O público inclui golfistas britânicos, irlandeses e alemães, pelo que forçar
 * formato português rejeitaria clientes reais. Aceitamos dígitos, espaços,
 * parênteses, hífens e um "+" inicial. Validar a existência do número exigiria
 * uma biblioteca pesada (libphonenumber) para um campo que é opcional e serve
 * apenas para o fisioterapeuta ligar de volta.
 */
const PHONE_PATTERN = /^\+?[\d\s()\-.]{6,24}$/;

export const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(CONTACT_LIMITS.name.min, "nameTooShort")
    .max(CONTACT_LIMITS.name.max, "nameTooLong"),

  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(CONTACT_LIMITS.email.max, "emailTooLong")
    .pipe(z.email("emailInvalid")),

  /*
   * Campos opcionais: string vazia é normalizada para `undefined` ANTES de
   * qualquer regra de formato.
   *
   * A ordem importa. Se validássemos o formato primeiro, um campo deixado em
   * branco chegaria como "" e falharia o padrão do telefone — o utilizador via
   * um erro num campo que decidiu não preencher. Normalizar primeiro e só
   * depois verificar o formato (`refine` que aceita `undefined`) resolve isso.
   */
  phone: z
    .string()
    .trim()
    .max(CONTACT_LIMITS.phone.max, "phoneInvalid")
    .optional()
    .transform((value) => (value === "" ? undefined : value))
    .refine((value) => value === undefined || PHONE_PATTERN.test(value), "phoneInvalid"),

  subject: z
    .string()
    .trim()
    .max(CONTACT_LIMITS.subject.max, "subjectTooLong")
    .optional()
    .transform((value) => (value === "" ? undefined : value)),

  message: z
    .string()
    .trim()
    .min(CONTACT_LIMITS.message.min, "messageTooShort")
    .max(CONTACT_LIMITS.message.max, "messageTooLong"),

  /**
   * Consentimento RGPD explícito.
   *
   * Obrigatório porque a mensagem pode conter informação de saúde — categoria
   * especial (art. 9.º do RGPD), que exige consentimento explícito, não
   * presumido. Uma caixa pré-marcada ou um "ao submeter aceita" no rodapé não
   * cumprem o requisito: tem de ser um ato afirmativo do próprio.
   */
  /*
   * `boolean().refine(...)` e não `literal(true)`: com `literal`, o TIPO DE
   * ENTRADA do schema seria `true`, e o valor inicial do checkbox (`false`) não
   * compilaria no formulário. Assim o tipo de entrada é `boolean` — o que um
   * checkbox realmente produz — e a regra continua a exigir marcação.
   */
  consent: z.boolean().refine((value) => value === true, "consentRequired"),

  /**
   * Idioma em que o visitante navegou.
   *
   * Determina a língua do RECIBO enviado a ele. Não afeta a notificação ao
   * fisioterapeuta, que é sempre português — ver `PRACTITIONER_LOCALE` na rota.
   *
   * Foi acrescentado depois de um contacto submetido em inglês receber o recibo
   * em português. O campo simplesmente não existia: o idioma morria no browser
   * e o servidor não tinha como saber em que língua responder.
   *
   * Tem valor por omissão para que um pedido sem este campo — um cliente
   * antigo, um teste com curl — continue a funcionar em vez de falhar a
   * validação.
   */
  locale: z.enum(["pt", "en"]).default("pt"),
});

export type ContactInput = z.infer<typeof contactSchema>;

/**
 * Campos anti-spam. Ficam FORA do `contactSchema` de propósito: não são dados
 * do utilizador e não devem aparecer no tipo que os emails consomem.
 */
export const contactAntiSpamSchema = z.object({
  /**
   * Honeypot. Um campo escondido que só um bot preenche. O nome é escolhido
   * para ser atrativo — preenchedores automáticos procuram "website", "url",
   * "company".
   */
  website: z.string().max(200).optional(),
});

/**
 * NOTA SOBRE A ARMADILHA DE TEMPO QUE NÃO EXISTE AQUI.
 *
 * A primeira versão incluía um `startedAt` enviado pelo cliente, para detetar
 * formulários preenchidos em menos de dois segundos. Foi removido, e a razão
 * vale ser registada:
 *
 *   - o valor vem do cliente, logo um bot escreve o que quiser — não protege
 *     contra quem se dê ao trabalho de olhar para o payload;
 *   - já tínhamos decidido NÃO bloquear com base nele (um humano com
 *     preenchimento automático é legítimo e rápido), pelo que todo o mecanismo
 *     servia para produzir uma linha de log;
 *   - implementá-lo no cliente exigia capturar o tempo durante o render, o que
 *     viola as regras de pureza do React.
 *
 * Complexidade que não bloqueia nada não se justifica. As defesas que fazem
 * trabalho real — honeypot, rate limit e verificação de origem — continuam.
 */

/** O que a rota `/api/contact` aceita: dados + campos anti-spam. */
export const contactRequestSchema = contactSchema.extend(contactAntiSpamSchema.shape);

export type ContactRequest = z.infer<typeof contactRequestSchema>;

/** Type guard usado para traduzir com segurança uma chave vinda do servidor. */
export function isContactErrorKey(value: unknown): value is ContactErrorKey {
  return typeof value === "string" && (CONTACT_ERROR_KEYS as readonly string[]).includes(value);
}
