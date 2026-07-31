"use client";

import type { InputHTMLAttributes, ReactNode } from "react";
import { useId } from "react";

import { cn } from "@/lib/utils";

/**
 * CHECKBOX — input nativo, estilizado.
 *
 * Deliberadamente NÃO é um Radix Checkbox nem um <div role="checkbox">.
 *
 * Um checkbox nativo traz de origem: participação em formulários, suporte da
 * barra de espaço, estado indeterminado, integração com gestores de palavras-
 * passe e preenchimento automático, e — o que mais importa aqui — anúncio
 * correto em todos os leitores de ecrã sem uma linha de ARIA. Reimplementá-lo
 * significa recriar tudo isso e falhar em algum ponto.
 *
 * `accent-color` faz o browser pintar o checkbox com a cor do tema mantendo o
 * desenho nativo de cada sistema operativo. É uma linha de CSS a substituir o
 * habitual truque de esconder o input e desenhar um <span> por cima.
 */
export function Checkbox({
  label,
  error,
  className,
  id,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: ReactNode;
  error?: string;
}) {
  const generatedId = useId();
  const inputId = id ?? `checkbox-${generatedId}`;
  const errorId = `${inputId}-error`;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          /*
           * `mt-0.5` alinha o quadrado com a primeira linha do texto quando o
           * rótulo ocupa várias linhas — sem isto fica centrado verticalmente
           * em relação ao bloco todo e parece desalinhado.
           */
          className={cn(
            "border-border mt-0.5 size-4.5 shrink-0 cursor-pointer rounded accent-[var(--p-primary)]",
            error && "outline-destructive outline",
          )}
          {...props}
        />
        <label htmlFor={inputId} className="text-foreground cursor-pointer text-sm leading-relaxed">
          {label}
        </label>
      </div>

      {error && (
        <p id={errorId} role="alert" className="text-destructive text-xs font-medium">
          {error}
        </p>
      )}
    </div>
  );
}
