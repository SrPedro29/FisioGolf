"use client";

import type { TextareaHTMLAttributes } from "react";

import { useFieldContext } from "@/components/ui/field";
import { controlClassName } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement>;

export function Textarea({
  className,
  id,
  "aria-describedby": describedBy,
  rows = 5,
  ...props
}: TextareaProps) {
  const field = useFieldContext();

  return (
    <textarea
      id={id ?? field?.inputId}
      rows={rows}
      aria-describedby={describedBy ?? field?.describedBy}
      aria-invalid={field?.invalid || undefined}
      aria-required={field?.required || undefined}
      /*
       * `field-sizing-content` faz a caixa crescer com o texto sem JavaScript.
       * `min-h` garante que não nasce demasiado pequena; `resize-y` mantém o
       * controlo manual para quem escreve mensagens longas.
       */
      className={cn(
        controlClassName,
        "border-border [field-sizing:content] min-h-28 resize-y py-3",
        className,
      )}
      {...props}
    />
  );
}
