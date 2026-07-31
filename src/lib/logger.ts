import "server-only";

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
 * Identificador estável e não reversível, para correlacionar pedidos sem
 * guardar o dado original.
 *
 * NÃO é criptograficamente seguro nem pretende ser: é FNV-1a, escolhido por ser
 * síncrono e sem dependências. Um IP tem pouca entropia, pelo que um atacante
 * com a lista de IPs possíveis pode inverter isto por força bruta. Serve para
 * "estes 4 pedidos vieram do mesmo sítio", não para anonimização forte.
 */
export function hashForLogs(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}
