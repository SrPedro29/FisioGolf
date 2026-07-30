/**
 * DEPOIMENTOS.
 *
 * ⚠️ TODOS OS DEPOIMENTOS ATUAIS SÃO FICTÍCIOS — copy de exemplo para validar o
 * layout. Substitui por testemunhos reais, com autorização escrita, ANTES de
 * publicar.
 *
 * Não é só boa prática. Em Portugal, publicidade de serviços de saúde com
 * testemunhos inventados é passível de contraordenação, e um depoimento que
 * sugere resultado clínico garantido é problemático mesmo sendo verdadeiro. O
 * caminho seguro é experiência do doente, não promessa de resultado.
 *
 * O `handicap` é o detalhe que dá credibilidade neste nicho: um golfista
 * reconhece imediatamente se o depoimento vem de alguém como ele.
 */

export interface Testimonial {
  id: string;
  /** Handicap do jogador, ou "pro" para profissional. */
  handicap: number | "pro";
}

export const TESTIMONIALS: readonly Testimonial[] = [
  { id: "midHandicap", handicap: 14 },
  { id: "seniorPlayer", handicap: 22 },
  { id: "clubPro", handicap: "pro" },
] as const;
