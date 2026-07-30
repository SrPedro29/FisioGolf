import type { ComponentProps, ElementType } from "react";

import { cn } from "@/lib/utils";

/**
 * CARD — superfície elevada.
 *
 * `as` permite escolher a tag semântica: um cartão de serviço deve ser
 * `<article>`, um de depoimento `<figure>`, um agrupamento decorativo `<div>`.
 * Um site inteiro construído com `<div>` é navegável a rato e ilegível a
 * leitor de ecrã.
 */
export function Card({
  as,
  className,
  interactive = false,
  ...props
}: ComponentProps<"div"> & {
  as?: ElementType;
  /** Adiciona resposta ao hover. Só para cartões que são de facto clicáveis. */
  interactive?: boolean;
}) {
  const Component = as ?? "div";
  return (
    <Component
      className={cn(
        "border-border bg-surface shadow-card rounded-xl border",
        interactive &&
          "ease-out-soft hover:shadow-lifted transition-[box-shadow,transform] duration-200 hover:-translate-y-0.5",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-1.5 p-6 pb-0", className)} {...props} />;
}

export function CardTitle({
  as: Component = "h3",
  className,
  ...props
}: ComponentProps<"h3"> & { as?: ElementType }) {
  return (
    <Component
      className={cn("text-surface-foreground text-lg font-semibold", className)}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("text-muted-foreground text-sm", className)} {...props} />;
}

export function CardContent({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("p-6", className)} {...props} />;
}

export function CardFooter({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex items-center gap-3 p-6 pt-0", className)} {...props} />;
}
