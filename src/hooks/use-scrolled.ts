"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Devolve `true` quando a página está deslocada mais do que `threshold` pixels.
 *
 * Implementado com `useSyncExternalStore` pela mesma razão do tema: a posição
 * de scroll é estado de um sistema externo (o browser), não do React. A
 * alternativa comum — `useState` + `useEffect` com uma leitura inicial
 * síncrona — provoca um render extra em cascata e é sinalizada pela regra
 * `react-hooks/set-state-in-effect`.
 *
 * O snapshot devolve um boolean, ou seja um valor primitivo estável: o React
 * só re-renderiza quando o limiar é efetivamente cruzado, e não a cada pixel.
 * É isso que torna isto barato o suficiente para correr no scroll.
 */

function subscribe(onStoreChange: () => void): () => void {
  /* `passive: true` diz ao browser que não vamos chamar preventDefault,
     o que lhe permite não bloquear o scroll à espera do handler. */
  window.addEventListener("scroll", onStoreChange, { passive: true });
  return () => window.removeEventListener("scroll", onStoreChange);
}

export function useScrolled(threshold = 8): boolean {
  const getSnapshot = useCallback(() => window.scrollY > threshold, [threshold]);

  /* No servidor não há scroll: o estado inicial é sempre "no topo". */
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
