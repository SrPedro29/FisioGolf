import type { ReactNode } from "react";

/**
 * REVEAL — entrada suave à medida que o elemento atravessa o viewport.
 *
 * SERVER COMPONENT. Não envia uma linha de JavaScript. Toda a animação vive no
 * CSS (`globals.css`, bloco "SCROLL REVEAL"), conduzida por
 * `animation-timeline: view()`.
 *
 * PORQUE NÃO FRAMER MOTION AQUI
 *
 * A primeira versão usava `motion.div` com `whileInView` e ramificava a
 * estrutura consoante `useReducedMotion()`. Isso tinha um defeito grave: a
 * preferência de movimento só é conhecida no cliente. O servidor renderizava a
 * versão animada, com `opacity: 0` em estilo inline; num utilizador com
 * "reduzir movimento" ativo, o cliente renderizava um <div> simples. O React não
 * corrige diferenças de atributos durante a hidratação — o `opacity: 0` do
 * servidor permanecia e a secção inteira ficava invisível.
 *
 * A lição não é "faltava um caso": é que decidir a ESTRUTURA de um componente
 * com base numa media query só disponível no cliente garante divergência entre
 * servidor e cliente.
 *
 * A versão CSS não tem esse problema por construção:
 *
 *   - sem `@supports (animation-timeline: view())` (Safari, Firefox hoje),
 *     a regra nem se aplica e o conteúdo está simplesmente visível;
 *   - com `prefers-reduced-motion: reduce`, a media query exclui a regra e o
 *     conteúdo está simplesmente visível;
 *   - sem JavaScript, ou com JavaScript avariado, é irrelevante — não há
 *     JavaScript envolvido.
 *
 * O conteúdo só é invisível enquanto um browser que suporta a funcionalidade
 * está ativamente a animá-lo. Não há caminho em que fique preso.
 *
 * O Framer Motion continua no projeto onde acrescenta valor de facto: o menu
 * mobile, onde há coordenação de montagem/desmontagem e atrasos individuais.
 * Animação conduzida por interação é território do Motion; animação conduzida
 * por scroll é território do CSS.
 */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  /*
   * Não há prop `delay`. Com `animation-timeline: view()` cada elemento anima
   * em função da sua própria posição no viewport, o que já produz a cascata
   * naturalmente: numa grelha, a segunda linha entra depois da primeira. Um
   * atraso manual por cima disso seria redundante.
   */
  return (
    <div data-reveal="" className={className}>
      {children}
    </div>
  );
}
