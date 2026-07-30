import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Junta classes condicionais (clsx) e resolve conflitos de utilitários
 * Tailwind (twMerge). Sem isto, `cn("p-2", "p-4")` produziria as duas
 * classes e a vencedora dependeria da ordem no CSS final.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
