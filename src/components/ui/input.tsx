"use client";

import type { InputHTMLAttributes } from "react";

import { useFieldContext } from "@/components/ui/field";
import { cn } from "@/lib/utils";

/**
 * Classes partilhadas entre Input e Textarea, para que os dois se comportem
 * exatamente da mesma forma nos estados de foco e de erro.
 */
export const controlClassName = [
  "w-full rounded-lg border bg-surface px-3.5 text-sm text-surface-foreground",
  "placeholder:text-muted-foreground",
  "transition-[border-color,box-shadow] duration-150 ease-out-soft",
  "focus-visible:border-ring",
  "disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-60",
  /*
   * `aria-invalid` como seletor de estilo, e não uma prop `error` separada.
   * Assim o visual nunca pode divergir do que é anunciado a um leitor de ecrã:
   * é o mesmo atributo a comandar os dois.
   */
  "aria-[invalid=true]:border-destructive aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-destructive/20",
].join(" ");

export type InputProps = InputHTMLAttributes<HTMLInputElement>;

export function Input({ className, id, "aria-describedby": describedBy, ...props }: InputProps) {
  const field = useFieldContext();

  return (
    <input
      /*
       * Props explícitas ganham sempre ao contexto. Permite usar o Input
       * isolado, fora de um Field, sem perder controlo.
       */
      id={id ?? field?.inputId}
      aria-describedby={describedBy ?? field?.describedBy}
      aria-invalid={field?.invalid || undefined}
      aria-required={field?.required || undefined}
      className={cn(controlClassName, "border-border h-11", className)}
      {...props}
    />
  );
}
