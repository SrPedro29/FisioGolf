"use client";

import { createContext, useContext, useId, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * FIELD — invólucro de campo de formulário.
 *
 * O problema que resolve: ligar corretamente um input ao seu label, à sua
 * descrição e à sua mensagem de erro exige quatro atributos coordenados
 * (`id`, `htmlFor`, `aria-describedby`, `aria-invalid`) com ids que têm de
 * coincidir. Feito à mão em cada campo, um deles falha sempre — e o resultado
 * é um leitor de ecrã que anuncia "campo de edição" sem dizer qual, ou que
 * nunca menciona o erro.
 *
 * A solução: o `Field` gera os ids e publica-os por contexto. O `Input` e o
 * `Textarea` consomem-nos automaticamente. Fica impossível esquecer.
 *
 * WCAG coberto: 1.3.1 (relações programáticas), 3.3.1 (identificação de erro),
 * 3.3.2 (instruções/labels).
 */

interface FieldContextValue {
  inputId: string;
  /** Lista de ids para `aria-describedby`, ou undefined se não houver nenhum. */
  describedBy: string | undefined;
  invalid: boolean;
  required: boolean;
}

const FieldContext = createContext<FieldContextValue | null>(null);

export function useFieldContext(): FieldContextValue | null {
  return useContext(FieldContext);
}

export interface FieldProps {
  label: string;
  /** Texto de ajuda permanente, mostrado abaixo do campo. */
  description?: string;
  /** Mensagem de erro. A sua presença coloca o campo em estado inválido. */
  error?: string;
  required?: boolean;
  /** Esconde o label visualmente mas mantém-no para leitores de ecrã. */
  labelHidden?: boolean;
  className?: string;
  children: ReactNode;
}

export function Field({
  label,
  description,
  error,
  required = false,
  labelHidden = false,
  className,
  children,
}: FieldProps) {
  const reactId = useId();
  const inputId = `field-${reactId}`;
  const descriptionId = `${inputId}-description`;
  const errorId = `${inputId}-error`;

  /*
   * Ordem intencional: descrição antes do erro. É a ordem em que o leitor de
   * ecrã os anuncia, e queremos "formato esperado" antes de "o que falhou".
   */
  const describedBy =
    [description ? descriptionId : null, error ? errorId : null].filter(Boolean).join(" ") ||
    undefined;

  return (
    <FieldContext.Provider value={{ inputId, describedBy, invalid: Boolean(error), required }}>
      <div className={cn("flex flex-col gap-2", className)}>
        <label
          htmlFor={inputId}
          className={cn("text-foreground text-sm font-medium", labelHidden && "sr-only")}
        >
          {label}
          {required && (
            <>
              {/* O asterisco é decorativo: o estado obrigatório já é
                  transmitido por `aria-required` no próprio input. Anunciar
                  "asterisco" seria ruído. */}
              <span aria-hidden="true" className="text-destructive ml-1">
                *
              </span>
            </>
          )}
        </label>

        {children}

        {description && (
          <p id={descriptionId} className="text-muted-foreground text-xs">
            {description}
          </p>
        )}

        {error && (
          <p
            id={errorId}
            /*
             * `role="alert"` faz o leitor de ecrã anunciar o erro no momento em
             * que aparece, sem o utilizador ter de voltar ao campo. Essencial
             * na validação após submissão.
             */
            role="alert"
            className="text-destructive flex items-start gap-1.5 text-xs font-medium"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className="mt-px size-3.5 shrink-0"
              fill="currentColor"
            >
              <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm.75 3.25v4h-1.5v-4h1.5Zm0 5.5v1.5h-1.5v-1.5h1.5Z" />
            </svg>
            {error}
          </p>
        )}
      </div>
    </FieldContext.Provider>
  );
}
