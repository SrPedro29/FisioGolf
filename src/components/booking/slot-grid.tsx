"use client";

import type { Slot } from "@/lib/booking/slots";
import { cn } from "@/lib/utils";

/**
 * Grelha de horários do dia escolhido.
 *
 * Mesma decisão semântica do seletor de dias: grupo de rádio, porque só se
 * escolhe um. O `aria-label` de cada botão inclui a data por extenso — quem usa
 * leitor de ecrã e salta diretamente para um botão precisa de saber "09:00 de
 * quê", e não apenas "09:00".
 */
export function SlotGrid({
  slots,
  selectedStart,
  onSelect,
  label,
  slotAriaLabel,
}: {
  slots: Slot[];
  selectedStart: string | null;
  onSelect: (slot: Slot) => void;
  label: string;
  /** Constrói o rótulo acessível completo a partir da hora. */
  slotAriaLabel: (time: string) => string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6"
    >
      {slots.map((slot) => {
        const isSelected = slot.start === selectedStart;

        return (
          <button
            key={slot.start}
            type="button"
            role="radio"
            aria-checked={isSelected}
            aria-label={slotAriaLabel(slot.label)}
            onClick={() => onSelect(slot)}
            className={cn(
              /* h-12 = 48px: acima do mínimo de 44px da WCAG 2.5.5, e confortável
                 numa grelha densa tocada com o polegar. */
              "ease-out-soft h-12 rounded-lg border text-sm font-medium transition-all duration-200",
              isSelected
                ? "border-primary bg-primary text-primary-foreground shadow-subtle"
                : "border-border bg-surface text-surface-foreground hover:border-primary/40 hover:bg-muted",
            )}
          >
            {slot.label}
          </button>
        );
      })}
    </div>
  );
}
