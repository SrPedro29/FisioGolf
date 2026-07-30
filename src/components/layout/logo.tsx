import { cn } from "@/lib/utils";

/**
 * Wordmark. Placeholder tipográfico até haver logótipo real.
 *
 * Quando existir um SVG, substitui-se aqui e o Header, o Footer e o menu mobile
 * atualizam-se todos — nenhum deles conhece a forma da marca.
 */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("font-display text-primary text-xl leading-none font-semibold", className)}>
      Fisio<span className="text-accent">Golf</span>
    </span>
  );
}
