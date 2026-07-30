/**
 * BENEFÍCIOS — o "porquê" para o golfista, não o "o quê" clínico.
 *
 * Distinção importante para conversão: a secção de Serviços diz o que é feito
 * ("avaliação biomecânica"); esta diz o que o jogador ganha ("mais rotação,
 * mais distância"). Um visitante decide pela segunda, não pela primeira.
 *
 * O `metric` é um número curto de impacto. Deixa-o vazio se não houver dado
 * real que o sustente — inventar métricas numa página de saúde é má prática e,
 * em Portugal, publicidade enganosa na área da saúde tem enquadramento legal
 * próprio (ERS).
 */

export type BenefitIcon = "distance" | "painFree" | "prevention" | "longevity";

export interface Benefit {
  id: string;
  icon: BenefitIcon;
}

export const BENEFITS: readonly Benefit[] = [
  { id: "rotation", icon: "distance" },
  { id: "painFree", icon: "painFree" },
  { id: "prevention", icon: "prevention" },
  { id: "longevity", icon: "longevity" },
] as const;
