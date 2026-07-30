import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * BOTÃO — primitivo base.
 *
 * Notas de design:
 *
 * - `buttonVariants` é exportado à parte para poder ser aplicado a um <Link>
 *   (`<Link className={buttonVariants({ variant: "primary" })}>`). Evita o
 *   padrão `asChild`, que exige mais uma dependência e esconde a árvore de DOM.
 *
 * - Zero cores literais. Só tokens (`bg-primary`, `text-accent-foreground`).
 *   É por isto que trocar de paleta não exige tocar num único componente.
 *
 * - `h-11` = 44px nas variantes principais: é o alvo mínimo de toque
 *   recomendado pela WCAG 2.5.5 e pelas guidelines da Apple/Google.
 *
 * - O estado de carregamento troca o texto mas MANTÉM a largura (o spinner
 *   substitui o ícone, não o rótulo) para o botão não "saltar" ao submeter.
 */
export const buttonVariants = cva(
  [
    "relative inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap",
    "font-medium transition-[background-color,color,box-shadow,transform] duration-200 ease-out-soft",
    "active:scale-[0.98]",
    "disabled:pointer-events-none disabled:opacity-55 disabled:active:scale-100",
    "aria-disabled:pointer-events-none aria-disabled:opacity-55",
  ],
  {
    variants: {
      variant: {
        primary: "bg-primary text-primary-foreground shadow-subtle hover:bg-primary/90",
        accent: "bg-accent text-accent-foreground shadow-subtle hover:bg-accent/90",
        outline: "border border-border bg-surface text-foreground hover:bg-muted",
        ghost: "text-foreground hover:bg-muted",
        link: "text-primary underline-offset-4 hover:underline",
        destructive:
          "bg-destructive text-destructive-foreground shadow-subtle hover:bg-destructive/90",
      },
      size: {
        sm: "h-9 rounded-md px-3.5 text-sm",
        md: "h-11 rounded-lg px-5 text-sm",
        lg: "h-13 rounded-lg px-7 text-base",
        icon: "size-11 rounded-lg",
      },
      full: {
        true: "w-full",
        false: "",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
      full: false,
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** Mostra spinner e bloqueia interação. */
  loading?: boolean;
  /** Texto anunciado a leitores de ecrã enquanto carrega. */
  loadingLabel?: string;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
}

export function Button({
  className,
  variant,
  size,
  full,
  loading = false,
  loadingLabel,
  leadingIcon,
  trailingIcon,
  children,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      /*
       * `aria-disabled` além de `disabled`: um botão nativamente desativado é
       * retirado da ordem de tabulação, o que faz o utilizador de teclado
       * perder o sítio ao submeter um formulário. Mantendo-o focável e
       * marcado como desativado, o leitor de ecrã anuncia o estado sem que o
       * foco desapareça.
       */
      disabled={disabled}
      aria-disabled={loading || undefined}
      aria-busy={loading || undefined}
      className={cn(buttonVariants({ variant, size, full }), className)}
      {...props}
    >
      {loading ? (
        <Spinner />
      ) : (
        leadingIcon && (
          <span aria-hidden="true" className="shrink-0">
            {leadingIcon}
          </span>
        )
      )}

      {children}

      {!loading && trailingIcon && (
        <span aria-hidden="true" className="shrink-0">
          {trailingIcon}
        </span>
      )}

      {/* Anúncio educado: não interrompe o que o leitor de ecrã está a dizer. */}
      {loading && loadingLabel && (
        <span role="status" className="sr-only">
          {loadingLabel}
        </span>
      )}
    </button>
  );
}

function Spinner() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="size-4 shrink-0 animate-spin"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <circle cx="8" cy="8" r="6.5" opacity="0.25" />
      <path d="M14.5 8A6.5 6.5 0 0 0 8 1.5" strokeLinecap="round" />
    </svg>
  );
}
