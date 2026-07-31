/**
 * SANITIZAÇÃO DE ENTRADAS QUE VÃO PARA EMAIL.
 *
 * O QUE NÃO É PRECISO SANITIZAR
 *
 * O corpo dos emails é construído com React Email, ou seja, JSX. O React escapa
 * automaticamente qualquer texto interpolado — `{message}` nunca vira HTML. Não
 * há aqui um risco de XSS a resolver, e passar o texto por um "sanitizador" de
 * HTML só serviria para corromper mensagens legítimas: um doente que escreva
 * "dor < 3/10" veria o texto truncado.
 *
 * O QUE É PRECISO SANITIZAR
 *
 * Os CABEÇALHOS. Campos como `subject` e `replyTo` acabam em cabeçalhos SMTP,
 * onde uma quebra de linha termina o cabeçalho atual e começa outro. Um valor
 * como:
 *
 *     Consulta\r\nBcc: milhares@de-vitimas.com
 *
 * transformaria a caixa de saída num relé de spam. Chama-se injeção de
 * cabeçalhos de email e é das vulnerabilidades mais antigas em formulários de
 * contacto.
 *
 * O Resend é uma API HTTP e muito provavelmente já rejeita isto, mas defender do
 * nosso lado é barato e não depende do comportamento de terceiros.
 */

/**
 * Caracteres de controlo C0 (U+0000–U+001F) e DEL (U+007F).
 * Inclui CR e LF — os que permitem forjar cabeçalhos.
 *
 * Escritos como escapes Unicode e não como caracteres literais: um byte de
 * controlo colado num ficheiro de código é invisível no editor e não sobrevive
 * a copy/paste, o que tornaria esta regra impossível de rever.
 */
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;

/**
 * O mesmo, mas preservando LF (\u000A) e TAB (\u0009), que são legítimos em
 * texto de corpo livre.
 */
const CONTROL_CHARS_EXCEPT_NEWLINE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/**
 * Prepara um valor para ir num cabeçalho de email.
 *
 * Remove tudo o que possa terminar ou forjar um cabeçalho, colapsa espaços e
 * trunca — cabeçalhos muito longos são partidos por alguns servidores de correio
 * de formas imprevisíveis.
 */
export function toEmailHeaderValue(value: string, maxLength = 160): string {
  return value.replace(CONTROL_CHARS, " ").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

/**
 * Normaliza texto de corpo livre preservando parágrafos.
 *
 * Mantém as quebras de linha — o texto do utilizador tem estrutura e destruí-la
 * torna a mensagem difícil de ler. Normaliza quebras vindas do Windows e limita
 * linhas em branco consecutivas, para que dez Enters seguidos não produzam um
 * email com um metro de vazio.
 */
export function normalizeMultiline(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(CONTROL_CHARS_EXCEPT_NEWLINE, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
