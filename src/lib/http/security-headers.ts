import { locales } from "@/i18n/routing";

/**
 * CABEÇALHOS DE SEGURANÇA.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * A DECISÃO CENTRAL: DUAS POLÍTICAS, NÃO UMA
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * A CSP mais forte contra XSS usa um `nonce` — um valor aleatório por pedido que
 * autoriza exatamente os scripts que nós emitimos e mais nenhum. O problema é o
 * que ela custa neste projeto:
 *
 *   > "When you use nonces in your CSP, all pages must be dynamically
 *   >  rendered. Static optimization and ISR are disabled. Pages cannot be
 *   >  cached by CDNs."
 *   >                                    — documentação do Next sobre CSP
 *
 * Um nonce é diferente a cada pedido, e uma página gerada no build não pode
 * conter um valor que ainda não existe. Aplicá-lo em todo o lado desligaria o
 * SSG — que é a decisão de arquitetura de que todo o resto deste site depende,
 * incluindo o `use-availability.ts` existir para manter a página de marcação
 * estática.
 *
 * Verificámos que não há saída fácil: o Next emite SEIS scripts inline por
 * página com o payload RSC, e o conteúdo muda de página para página. Não são
 * hasháveis. Ou nonce (e adeus estático), ou `'unsafe-inline'`.
 *
 * A resposta é aplicar cada política onde faz sentido:
 *
 *   /gestao-marcacao   nonce + 'strict-dynamic'.  É a única página que já era
 *                      dinâmica (lê a query string), e a única que renderiza
 *                      texto escrito por terceiros — o nome do doente. Não
 *                      perde nada por ser dinâmica: já era.
 *
 *   tudo o resto       'unsafe-inline' em script-src.  Páginas estáticas de
 *                      conteúdo próprio, sem sessão, sem cookies de
 *                      autenticação e sem nada refletido do visitante para o
 *                      HTML. Continuam a ser servidas da CDN.
 *
 * Em AMBAS, todo o resto é apertado: `frame-ancestors 'none'`, `object-src
 * 'none'`, `base-uri 'self'`, `form-action 'self'`. `'unsafe-inline'` em
 * script-src enfraquece uma linha de defesa; não abre as outras.
 */

/** Caminhos INTERNOS que recebem a política estrita, sem prefixo de idioma. */
const STRICT_PATHS = ["/gestao-marcacao"];

/**
 * Prefixo de idioma a remover antes de comparar.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * ISTO JÁ FOI UM BUG A SÉRIO. NÃO SIMPLIFICAR.
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * A primeira versão comparava `request.nextUrl.pathname` diretamente com
 * `/gestao-marcacao`. Mas com `localePrefix: "as-needed"` a MESMA página também
 * responde em `/en/gestao-marcacao` — e essa comparação devolvia `false`.
 *
 * Resultado: a única página que esta política existe para proteger tinha um
 * gémeo servido com `'unsafe-inline'`. Verificado com os dois URLs: ambos
 * devolviam 200, um com nonce e o outro sem.
 *
 * O `(?=/|$)` impede que um caminho como `/entrada` perca as três primeiras
 * letras por começar por "en".
 */
const LOCALE_PREFIX = new RegExp(`^/(${locales.join("|")})(?=/|$)`);

export function needsNonce(pathname: string): boolean {
  /* O `|| "/"` cobre o caso de o caminho ser só o idioma ("/en"). */
  const internal = pathname.replace(LOCALE_PREFIX, "") || "/";
  return STRICT_PATHS.some((path) => internal === path || internal.startsWith(`${path}/`));
}

/**
 * Valor aleatório e irrepetível por pedido.
 *
 * `btoa` e não `Buffer`: isto corre no runtime Edge, onde `Buffer` pode não
 * existir. `crypto.randomUUID()` é criptograficamente seguro — um nonce
 * previsível não vale mais do que nenhum, porque quem injeta o script bastaria
 * adivinhá-lo.
 */
export function createNonce(): string {
  return btoa(crypto.randomUUID());
}

/**
 * Hash SHA-256 do script anti-flash do tema, para a política estrita.
 *
 * PORQUE UM HASH E NÃO O NONCE
 *
 * O Next aplica o nonce sozinho aos scripts que ELE emite. O nosso script de
 * tema é um `<script>` escrito à mão dentro de `ThemeStyles`, e não passa por
 * esse mecanismo. Passar-lhe o nonce exigiria ler `headers()` no layout — o que
 * tornaria dinâmicas TODAS as páginas por baixo dele, que é exatamente o que
 * esta política híbrida existe para evitar.
 *
 * O hash resolve-o sem custo: o script é gerado a partir de constantes do
 * código, é sempre byte a byte o mesmo, e um hash autoriza exatamente aquele
 * conteúdo. Se alguém o alterar, o hash muda com ele — não há como ficar
 * dessincronizado.
 *
 * Sem isto, a página estrita registava uma violação de CSP na consola a cada
 * abertura e caía no tema por omissão. Nada partia, mas um erro permanente na
 * consola é como se ensina a ignorar erros.
 *
 * Calculado uma vez e guardado: `crypto.subtle` é assíncrono e não pode correr
 * no topo do módulo.
 */
let cachedScriptHash: string | null = null;

export async function themeScriptHash(script: string): Promise<string> {
  if (cachedScriptHash) return cachedScriptHash;

  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(script));
  /* `String.fromCharCode` sobre o array de bytes, para depois passar a base64. */
  const base64 = btoa(String.fromCharCode(...new Uint8Array(digest)));

  cachedScriptHash = `'sha256-${base64}'`;
  return cachedScriptHash;
}

export function buildCsp(options: {
  nonce?: string;
  /** Fontes extra para `script-src` (ex.: o hash do script de tema). */
  extraScriptSources?: string[];
  isDev: boolean;
  isHttps: boolean;
}): string {
  const { nonce, extraScriptSources = [], isDev, isHttps } = options;

  /*
   * `'strict-dynamic'` só aparece com nonce, e é o que torna a política
   * realmente forte: qualquer script carregado por um script já autorizado
   * herda a confiança, e a lista de domínios deixa de importar. Sem nonce não
   * teria efeito nenhum.
   *
   * Nota: com `'strict-dynamic'` o browser IGNORA `'unsafe-inline'` e listas de
   * domínios, mas continua a honrar nonces e hashes. É por isso que o hash do
   * script de tema funciona aqui.
   */
  const scriptSrc = nonce
    ? ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...extraScriptSources].join(" ")
    : "'self' 'unsafe-inline'";

  const directives = [
    "default-src 'self'",

    /*
     * `'unsafe-eval'` APENAS em desenvolvimento: o React usa `eval` para
     * reconstruir stacks de erro do servidor no browser. Em produção nem o
     * React nem o Next o usam.
     */
    `script-src ${scriptSrc}${isDev ? " 'unsafe-eval'" : ""}`,

    /*
     * `'unsafe-inline'` nos estilos em todo o lado, incluindo na política
     * estrita. Não é desleixo: o script anti-flash escreve estilos inline no
     * <html> antes da hidratação, e o React aplica atributos `style` em vários
     * componentes. Um estilo injetado permite desfigurar a página; não permite
     * executar código nem ler dados — é uma categoria de risco diferente da dos
     * scripts.
     */
    "style-src 'self' 'unsafe-inline'",

    /* `data:` para os SVG inline; `blob:` para as imagens otimizadas do Next. */
    "img-src 'self' data: blob:",

    /* As fontes são auto-alojadas pelo `next/font` — nenhum domínio externo. */
    "font-src 'self'",

    /* Em desenvolvimento é preciso o websocket do hot reload. */
    `connect-src 'self'${isDev ? " ws: wss:" : ""}`,

    /*
     * O mapa. Só é carregado se o visitante clicar (ver `map-embed.tsx`), mas
     * sem esta linha o iframe seria bloqueado no momento da inserção.
     */
    "frame-src https://www.google.com",

    /* Impede que o site seja embutido noutro — defesa contra clickjacking. */
    "frame-ancestors 'none'",

    /* Sem Flash, sem applets, sem <object>. Nada aqui os usa. */
    "object-src 'none'",

    /*
     * Impede que um `<base href>` injetado redirecione TODOS os caminhos
     * relativos da página para um servidor de terceiros.
     */
    "base-uri 'self'",

    /*
     * Os formulários só podem submeter para a nossa origem. Sem isto, um
     * `<form action="https://atacante">` injetado receberia os dados que o
     * doente escreveu.
     */
    "form-action 'self'",
  ];

  /*
   * `upgrade-insecure-requests` só em HTTPS: em `http://localhost` faria o
   * browser tentar `https://localhost` e falhar tudo.
   */
  if (isHttps) directives.push("upgrade-insecure-requests");

  return directives.join("; ");
}

/**
 * Os restantes cabeçalhos. Iguais em todas as páginas.
 */
export function securityHeaders(isHttps: boolean): Record<string, string> {
  const headers: Record<string, string> = {
    /*
     * Impede o browser de adivinhar o tipo de um ficheiro a partir do conteúdo.
     * Sem isto, um ficheiro servido como texto mas com HTML lá dentro pode ser
     * interpretado como HTML — e executado.
     */
    "X-Content-Type-Options": "nosniff",

    /*
     * Versão antiga do `frame-ancestors`, para browsers que não leem CSP nível
     * 2. Redundante nos modernos, e é essa a intenção.
     */
    "X-Frame-Options": "DENY",

    /*
     * Envia a origem (não o caminho) para outros sites, e nada em ligações não
     * seguras. Importa aqui: o caminho de `/gestao-marcacao?token=…` contém um
     * token de autorização, e a política por omissão de alguns browsers
     * deixá-lo-ia sair no cabeçalho `Referer`.
     */
    "Referrer-Policy": "strict-origin-when-cross-origin",

    /*
     * Desliga APIs que este site nunca usa. Se algum script de terceiros vier a
     * entrar, já não as encontra ligadas.
     */
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  };

  if (isHttps) {
    /*
     * HSTS: obriga o browser a usar HTTPS neste domínio durante um ano.
     *
     * SEM `preload`, de propósito. O `preload` inscreve o domínio numa lista
     * embutida nos browsers, e sair dela demora meses — é uma decisão que o
     * dono do domínio deve tomar conscientemente, não algo que um cabeçalho
     * gerado deva impor.
     */
    headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains";
  }

  return headers;
}
