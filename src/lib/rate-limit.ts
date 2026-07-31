import "server-only";

/**
 * RATE LIMITING — janela deslizante, em memória.
 *
 * A interface `RateLimitStore` existe para que trocar o armazenamento seja um
 * ficheiro, não uma refatoração das rotas. Quando o tráfego justificar Redis,
 * escreve-se um `UpstashStore` que implemente `check()` e as rotas nem sabem.
 *
 * ⚠️ LIMITAÇÃO REAL DA VERSÃO EM MEMÓRIA
 *
 * Em serverless, cada instância tem a sua memória. Com N instâncias ativas, o
 * limite efetivo é N × limite, e uma instância nova arranca sem histórico.
 * Portanto isto NÃO é um limite rigoroso — é um travão para abuso trivial.
 *
 * Para este site a troca é aceitável: o volume é baixo, a Vercel reutiliza
 * instâncias quentes, e a alternativa (Redis) traz uma dependência externa no
 * caminho crítico de cada submissão. Quando deixar de ser aceitável, o sinal é
 * concreto: emails duplicados a passar o limite nos logs.
 *
 * JANELA DESLIZANTE E NÃO FIXA
 *
 * Uma janela fixa ("3 por cada 10 minutos de relógio") permite 6 pedidos em
 * segundos se caírem em cima da fronteira: 3 no fim de um bloco e 3 no início do
 * seguinte. A janela deslizante olha sempre para os últimos 10 minutos reais.
 */

export interface RateLimitOptions {
  /** Máximo de pedidos permitidos dentro da janela. */
  limit: number;
  /** Duração da janela, em segundos. */
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  /** Pedidos ainda disponíveis nesta janela. */
  remaining: number;
  /** Segundos a esperar até poder tentar de novo. 0 quando permitido. */
  retryAfterSeconds: number;
}

export interface RateLimitStore {
  check(key: string, options: RateLimitOptions): Promise<RateLimitResult>;
}

/**
 * Limite do formulário de contacto.
 *
 * 3 em 10 minutos: generoso para quem se enganou e reenviou, restritivo para um
 * script. Um humano legítimo raramente precisa de mais.
 */
export const CONTACT_RATE_LIMIT: RateLimitOptions = {
  limit: 3,
  windowSeconds: 600,
};

/* -------------------------------------------------------------------------- */
/* Implementação em memória                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Teto de chaves distintas. Sem isto, um atacante a rodar IPs faria a memória
 * crescer até o processo morrer — uma negação de serviço causada precisamente
 * pelo mecanismo que devia impedi-la.
 */
const MAX_TRACKED_KEYS = 10_000;

/** Varre chaves expiradas a cada N verificações, para não varrer a cada pedido. */
const SWEEP_EVERY = 100;

class MemoryRateLimitStore implements RateLimitStore {
  /** chave -> timestamps (ms) dos pedidos dentro da janela. */
  private hits = new Map<string, number[]>();
  private checksSinceSweep = 0;

  async check(key: string, options: RateLimitOptions): Promise<RateLimitResult> {
    const now = Date.now();
    const windowMs = options.windowSeconds * 1000;
    const windowStart = now - windowMs;

    this.maybeSweep(windowMs, now);

    const previous = this.hits.get(key) ?? [];
    /* Descarta o que já saiu da janela — é isto que a torna deslizante. */
    const current = previous.filter((timestamp) => timestamp > windowStart);

    if (current.length >= options.limit) {
      /*
       * O próximo slot liberta quando o pedido MAIS ANTIGO da janela expirar.
       * Arredondamos para cima para nunca dizer ao cliente que pode tentar
       * antes de poder de facto.
       */
      const oldest = current[0];
      const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));

      /* Guarda a lista filtrada: evita recomputar o filtro na próxima tentativa. */
      this.hits.set(key, current);

      return {
        allowed: false,
        limit: options.limit,
        remaining: 0,
        retryAfterSeconds,
      };
    }

    current.push(now);
    this.hits.set(key, current);

    return {
      allowed: true,
      limit: options.limit,
      remaining: options.limit - current.length,
      retryAfterSeconds: 0,
    };
  }

  private maybeSweep(windowMs: number, now: number): void {
    this.checksSinceSweep += 1;

    const overCapacity = this.hits.size > MAX_TRACKED_KEYS;
    if (this.checksSinceSweep < SWEEP_EVERY && !overCapacity) return;

    this.checksSinceSweep = 0;
    const windowStart = now - windowMs;

    for (const [key, timestamps] of this.hits) {
      const alive = timestamps.filter((timestamp) => timestamp > windowStart);
      if (alive.length === 0) this.hits.delete(key);
      else this.hits.set(key, alive);
    }

    /*
     * Se ainda estiver acima do teto depois da varredura, descarta as chaves
     * mais antigas. O Map do JavaScript preserva a ordem de inserção, pelo que
     * iterar dá-nos as mais antigas primeiro.
     *
     * Consequência assumida: sob ataque de rotação de IPs, entradas legítimas
     * podem ser descartadas e alguém consegue um pedido extra. Preferimos isso
     * a esgotar a memória do processo.
     */
    if (this.hits.size > MAX_TRACKED_KEYS) {
      const excess = this.hits.size - MAX_TRACKED_KEYS;
      let removed = 0;
      for (const key of this.hits.keys()) {
        if (removed >= excess) break;
        this.hits.delete(key);
        removed += 1;
      }
    }
  }
}

/**
 * Instância partilhada.
 *
 * Em desenvolvimento, o Next recarrega módulos a cada alteração, o que criaria
 * uma store nova e apagaria o histórico — tornando o rate limit impossível de
 * testar. Guardar em `globalThis` mantém-na entre recargas. Em produção o
 * módulo é avaliado uma só vez e isto é apenas um singleton normal.
 */
const globalForRateLimit = globalThis as typeof globalThis & {
  __fisiogolfRateLimitStore?: RateLimitStore;
};

export const rateLimitStore: RateLimitStore =
  globalForRateLimit.__fisiogolfRateLimitStore ??
  (globalForRateLimit.__fisiogolfRateLimitStore = new MemoryRateLimitStore());
