import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * SECTION — invólucro das secções da landing.
 *
 * Centraliza o ritmo vertical (`section-y`) e o contentor (`container-page`),
 * para que todas as secções fiquem alinhadas sem repetir as mesmas classes seis
 * vezes. Mudar o espaçamento do site inteiro passa a ser uma linha no
 * `globals.css`.
 *
 * O `id` é o destino das âncoras da navegação — ver `src/content/navigation.ts`.
 */
export function Section({
  id,
  className,
  contained = true,
  children,
  ...props
}: ComponentProps<"section"> & {
  /** `false` para secções com fundo a sangrar até à borda do ecrã. */
  contained?: boolean;
  children: ReactNode;
}) {
  return (
    <section id={id} className={cn("section-y", className)} {...props}>
      {contained ? <div className="container-page">{children}</div> : children}
    </section>
  );
}

/**
 * Cabeçalho de secção com hierarquia consistente.
 *
 * O `eyebrow` é decorativo e fica FORA do heading: incluí-lo dentro do <h2>
 * faria o leitor de ecrã anunciar "Serviços — O que trato" como um só título,
 * e a lista de títulos da página deixaria de ser navegável.
 */
export function SectionHeader({
  eyebrow,
  title,
  description,
  align = "left",
  as: Heading = "h2",
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "left" | "center";
  as?: "h2" | "h3";
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4",
        align === "center" && "mx-auto max-w-2xl text-center",
        className,
      )}
    >
      {eyebrow && (
        <p className="text-accent text-xs font-semibold tracking-widest uppercase">{eyebrow}</p>
      )}
      <Heading
        className={cn(
          "text-primary font-semibold",
          Heading === "h2" ? "text-3xl sm:text-4xl" : "text-2xl",
        )}
      >
        {title}
      </Heading>
      {description && (
        <p className={cn("text-muted-foreground", align === "left" && "max-w-2xl")}>
          {description}
        </p>
      )}
    </div>
  );
}
