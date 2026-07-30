/**
 * CREDENCIAIS — a base da autoridade na secção "Sobre".
 *
 * ⚠️ SUBSTITUI pelas qualificações reais. Afirmar formação que não existe é
 * grave em qualquer área, e numa profissão regulada como a fisioterapia tem
 * consequências disciplinares.
 *
 * Sugestões do que realmente pesa neste nicho, por ordem de impacto:
 *   - certificação TPI (Titleist Performance Institute) — o padrão do setor
 *   - pós-graduação em fisioterapia desportiva ou terapia manual
 *   - experiência com jogadores federados / de circuito
 *   - inscrição na Ordem dos Fisioterapeutas (número da cédula)
 */

export interface Credential {
  /** Chave em `messages` sob `about.credentials.<id>`. */
  id: string;
}

export const CREDENTIALS: readonly Credential[] = [
  { id: "degree" },
  { id: "tpi" },
  { id: "sports" },
  { id: "manualTherapy" },
  { id: "players" },
] as const;
