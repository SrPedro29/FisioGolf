/**
 * SERVIÇOS — estrutura, não texto.
 *
 * O `id` é a chave em `messages/*.json` sob `services.items.<id>`, com `title` e
 * `description`. O texto vive lá porque tem de existir em dois idiomas; aqui
 * fica só o que é igual em qualquer língua.
 *
 * O `icon` é uma CHAVE, não um componente React. Duas razões:
 *   1. mantém `content/` como dados puros — um CMS pode devolver "swing", nunca
 *      pode devolver `<Activity />`;
 *   2. evita que este ficheiro arraste React para dentro da camada de conteúdo.
 * O mapa chave -> componente vive em `components/sections/services.tsx`.
 *
 * ⚠️ Substitui esta lista pelos serviços que o fisioterapeuta oferece de facto.
 * As descrições em `messages` são copy realista de exemplo, não promessas
 * clínicas verificadas.
 */

export type ServiceIcon = "swing" | "back" | "elbow" | "shoulder" | "mobility" | "return";

export interface Service {
  id: string;
  icon: ServiceIcon;
  /** Duração típica em minutos. Mostrada no cartão e usada como referência. */
  durationMinutes: number;
  /** Destaca o cartão. Reserva para o serviço de entrada — o que converte. */
  featured?: boolean;
}

export const SERVICES: readonly Service[] = [
  {
    id: "swingAssessment",
    icon: "swing",
    durationMinutes: 60,
    featured: true,
  },
  {
    id: "lowBack",
    icon: "back",
    durationMinutes: 45,
  },
  {
    id: "golfersElbow",
    icon: "elbow",
    durationMinutes: 45,
  },
  {
    id: "shoulder",
    icon: "shoulder",
    durationMinutes: 45,
  },
  {
    id: "thoracicMobility",
    icon: "mobility",
    durationMinutes: 45,
  },
  {
    id: "returnToPlay",
    icon: "return",
    durationMinutes: 45,
  },
] as const;
