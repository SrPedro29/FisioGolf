"use client";

import { useLocale } from "next-intl";
import type { MouseEventHandler, ReactNode } from "react";

import { getPathname, usePathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

/**
 * ANCHOR LINK — link para uma secção da homepage, a partir de qualquer página.
 *
 * O PROBLEMA QUE RESOLVE
 *
 * Um `<a href="#servicos">` resolve relativamente ao URL atual. Na homepage
 * funciona; em /agendamento produz `/agendamento#servicos` — um endereço que
 * não existe. O browser não navega, apenas acrescenta o hash à barra de
 * endereço e fica tudo igual. É um bug silencioso: nada falha, simplesmente
 * não acontece nada.
 *
 * A REGRA
 *
 *   - na homepage  -> `#servicos`      (âncora na mesma página, sem recarregar)
 *   - fora dela    -> `/#servicos`     (ou `/en#servicos` em inglês)
 *
 * PORQUE É UM COMPONENTE E NÃO CÓPIAS DA REGRA
 *
 * A regra vivia no Header e faltava no Footer, precisamente porque estava
 * duplicada em vez de partilhada. Centralizada aqui, qualquer sítio que precise
 * de uma âncora acerta por omissão — e o Footer pode continuar a ser um Server
 * Component, porque só estes links são cliente.
 */
export function AnchorLink({
  hash,
  className,
  onClick,
  children,
}: {
  /** Inclui o `#`, por exemplo "#servicos". */
  hash: `#${string}`;
  className?: string;
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  children: ReactNode;
}) {
  /* `usePathname` do next-intl devolve o caminho INTERNO, sem prefixo de
     idioma — logo a comparação com "/" funciona nos dois idiomas. */
  const pathname = usePathname();
  const locale = useLocale() as Locale;

  const href = pathname === "/" ? hash : `${getPathname({ href: "/", locale })}${hash}`;

  return (
    <a href={href} className={className} onClick={onClick}>
      {children}
    </a>
  );
}
