"use client";

import { useCallback, useEffect, useState } from "react";

import type { AvailabilityResponse } from "@/lib/api/booking-contract";
import type { DayAvailability } from "@/lib/booking/slots";

/**
 * Carrega a disponibilidade a partir de `/api/booking/availability`.
 *
 * PORQUE NO CLIENTE E NÃO NO SERVIDOR
 *
 * Buscar no servidor daria a página já preenchida, sem spinner. Mas tornaria a
 * página dinâmica e faria cada visita esperar por uma chamada ao Google antes de
 * ver fosse o que fosse — incluindo quem só quer ler os preços. Pior: se o
 * Google estivesse lento, a página inteira ficava refém.
 *
 * Buscando no cliente, a página continua estática (rápida a servir, cacheável
 * na CDN) e a disponibilidade chega logo a seguir, com um esqueleto de
 * carregamento no lugar. A troca vale a pena porque a disponibilidade é o único
 * dado que envelhece em segundos — tudo o resto pode ser pré-renderizado.
 */

export type AvailabilityState =
  | { status: "loading" }
  | { status: "error"; retryable: boolean }
  | { status: "ready"; days: DayAvailability[]; timeZone: string; durationMinutes: number };

export interface UseAvailabilityResult extends Record<string, unknown> {
  state: AvailabilityState;
  /** Volta a consultar. Usado após uma marcação falhar por conflito. */
  refresh: () => void;
}

export function useAvailability(fromDate: string, days: number): UseAvailabilityResult {
  const [state, setState] = useState<AvailabilityState>({ status: "loading" });
  /** Muda para forçar nova consulta sem alterar os parâmetros. */
  const [refreshToken, setRefreshToken] = useState(0);

  const refresh = useCallback(() => {
    setState({ status: "loading" });
    setRefreshToken((value) => value + 1);
  }, []);

  useEffect(() => {
    /*
     * `AbortController` cancela o pedido em curso se os parâmetros mudarem ou o
     * componente desmontar. Sem isto, uma resposta lenta de um pedido antigo
     * podia chegar DEPOIS de uma mais recente e sobrepor-se a ela — o clássico
     * problema de corrida em que a interface mostra dados desatualizados.
     */
    const controller = new AbortController();

    async function load() {
      try {
        const response = await fetch(
          `/api/booking/availability?from=${encodeURIComponent(fromDate)}&days=${days}`,
          { signal: controller.signal },
        );

        const data = (await response.json()) as AvailabilityResponse;
        if (controller.signal.aborted) return;

        if (data.ok) {
          setState({
            status: "ready",
            days: data.days,
            timeZone: data.timeZone,
            durationMinutes: data.durationMinutes,
          });
          return;
        }

        /*
         * `rateLimited` não é recuperável clicando outra vez — insistir só
         * agrava. Os restantes erros valem uma nova tentativa.
         */
        setState({ status: "error", retryable: data.error !== "rateLimited" });
      } catch {
        /* Abortos entram aqui e devem ser ignorados: não são falhas. */
        if (!controller.signal.aborted) setState({ status: "error", retryable: true });
      }
    }

    void load();
    return () => controller.abort();
  }, [fromDate, days, refreshToken]);

  return { state, refresh };
}
