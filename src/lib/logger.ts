import "server-only";

import { createHmac, randomBytes } from "node:crypto";

/**
 * LOGGING ESTRUTURADO.
 *
 * Emite JSON numa linha, porque é o que a Vercel, o CloudWatch e o Datadog
 * sabem indexar. `console.log("erro: " + mensagem)` é impossível de filtrar
 * depois de haver volume.
 *
 * REGRA CRÍTICA DE PRIVACIDADE
 *
 * Nunca registar dados pessoais. Este projeto recolhe nome, email, telefone e —
 * indiretamente, na descrição das queixas — informação de saúde, que o RGPD
 * classifica como categoria especial (art. 9.º). Um log com o corpo da mensagem
 * de um doente é uma violação de dados à espera de acontecer, e os logs são
 * copiados para sítios que ninguém controla.
 *
 * O que registamos: se aconteceu, que tipo de erro foi, e o suficiente para
 * correlacionar (um id de pedido). O que NÃO registamos: nome, email, telefone,
 * texto da mensagem, IP em claro.
 *
 * O helper `hashForLogs` existe para poder correlacionar pedidos do mesmo IP
 * sem guardar o IP.
 */

type LogLevel = "debug" | "info" | "warn" | "error";

interface LogFields {
  /** Nome curto do evento, em kebab-case. Ex.: "contact-submitted". */
  event: string;
  /** Qualquer campo extra — MAS nunca dados pessoais. */
  [key: string]: unknown;
}

function emit(level: LogLevel, fields: LogFields): void {
  const line = JSON.stringify({
    level,
    time: new Date().toISOString(),
    ...fields,
  });

  /* stderr para warn/error: separa alertas de tráfego normal na maioria das plataformas. */
  if (level === "error" || level === "warn") console.error(line);
  else console.log(line);
}

export const logger = {
  debug: (fields: LogFields) => {
    if (process.env.NODE_ENV !== "production") emit("debug", fields);
  },
  info: (fields: LogFields) => emit("info", fields),
  warn: (fields: LogFields) => emit("warn", fields),

  /**
   * Registo de erro. Extrai apenas nome e mensagem do erro — nunca a stack
   * completa em produção, porque stacks revelam caminhos do sistema de
   * ficheiros e, às vezes, valores interpolados em mensagens.
   */
  error: (fields: LogFields & { error?: unknown }) => {
    const { error, ...rest } = fields;
    emit("error", {
      ...rest,
      errorName: error instanceof Error ? error.name : typeof error,
      errorMessage: error instanceof Error ? error.message : String(error),
      ...(process.env.NODE_ENV !== "production" && error instanceof Error
        ? { stack: error.stack }
        : {}),
    });
  },
};

/**
 * Sal secreto, gerado uma vez por processo e NUNCA registado.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * PORQUE A VERSÃO ANTERIOR NÃO SERVIA
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Era FNV-1a de 32 bits, sem chave. O espaço IPv4 tem exatamente 2^32 endereços
 * — o mesmo tamanho da saída. Quem tivesse acesso aos registos podia percorrer
 * os 4,3 mil milhões de endereços, passá-los pela mesma função de vinte linhas e
 * recuperar o IP em minutos.
 *
 * Isso tornava a promessa do cabeçalho deste ficheiro — "IP nunca em claro" —
 * falsa na prática. E não era um detalhe: o IP recuperado vinha correlacionado,
 * na mesma linha, com o facto de aquela pessoa ter marcado uma consulta de
 * fisioterapia. Um hash sem chave de um valor de baixa entropia não é
 * pseudonimização; é ofuscação.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * PORQUE UM SAL POR PROCESSO, E NÃO UMA VARIÁVEL DE AMBIENTE
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Sem a chave, o HMAC é irreversível por muito pequeno que seja o espaço de
 * entrada. E gerar a chave em memória evita mais um segredo para configurar,
 * rodar e eventualmente vazar.
 *
 * O que se perde: dois pedidos servidos por instâncias diferentes deixam de dar
 * o mesmo valor. Não é regressão real — o limitador de pedidos já é por
 * instância e em memória, pelo que a correlação útil sempre foi dentro da mesma
 * instância. E há aqui um efeito lateral bom: a chave morre com o processo, o
 * que limita naturalmente por quanto tempo os registos são correlacionáveis.
 */
const LOG_SALT = randomBytes(32);

/**
 * Identificador estável e irreversível, para correlacionar pedidos do mesmo IP
 * sem guardar o IP.
 *
 * Truncado a 12 caracteres: chega de sobra para distinguir os IPs que aparecem
 * numa janela de limitação de pedidos, e um valor curto é mais legível quando
 * se está a ler registos à procura de um padrão de abuso.
 */
export function hashForLogs(value: string): string {
  return createHmac("sha256", LOG_SALT).update(value).digest("base64url").slice(0, 12);
}
