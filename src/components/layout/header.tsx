"use client";

import { useTranslations } from "next-intl";

import { AnchorLink } from "@/components/layout/anchor-link";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Logo } from "@/components/layout/logo";
import { MobileNav } from "@/components/layout/mobile-nav";
import { buttonVariants } from "@/components/ui/button";
import { MAIN_NAV } from "@/content/navigation";
import { useScrolled } from "@/hooks/use-scrolled";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * HEADER — fixo no topo, compacta-se ao deslizar.
 *
 * Porque é sticky e não fixed: `sticky` mantém o header no fluxo do documento,
 * pelo que não é preciso compensar a altura com padding no conteúdo — uma fonte
 * clássica de conteúdo escondido atrás do header em mobile.
 *
 * A transição de estado é CSS puro comandado por uma classe (ver `useScrolled`).
 * Não há Motion aqui de propósito: animar `background` e `border` com CSS é
 * feito pelo compositor do browser, sem passar pelo JavaScript em cada frame.
 * O Motion entra onde acrescenta algo — o menu mobile.
 */
export function Header() {
  const t = useTranslations("nav");
  const scrolled = useScrolled(12);

  return (
    <header
      className={cn(
        "ease-out-soft sticky top-0 z-40 border-b transition-[background-color,border-color,box-shadow] duration-300",
        scrolled
          ? "border-border bg-background/85 shadow-subtle backdrop-blur-md"
          : "bg-background border-transparent",
      )}
    >
      <div className="container-page flex h-16 items-center gap-4 lg:h-18">
        <Link href="/" aria-label={t("home")} className="mr-auto shrink-0">
          <Logo />
        </Link>

        {/* --- Navegação desktop ---------------------------------------- */}
        <nav aria-label={t("mainNavLabel")} className="hidden md:block">
          <ul className="flex items-center gap-1">
            {MAIN_NAV.map((item) => (
              <li key={item.key}>
                <AnchorLink
                  hash={item.hash}
                  className="text-muted-foreground hover:text-foreground relative rounded-md px-3 py-2 text-sm font-medium transition-colors"
                >
                  {t(item.key)}
                </AnchorLink>
              </li>
            ))}
          </ul>
        </nav>

        <span aria-hidden="true" className="bg-border hidden h-6 w-px md:block" />

        <LanguageSwitcher className="hidden sm:flex" />

        {/* --- Ações ---------------------------------------------------- */}
        <div className="hidden items-center gap-2 lg:flex">
          <Link href="/contacto" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            {t("contact")}
          </Link>
          <Link href="/agendamento" className={buttonVariants({ variant: "primary", size: "sm" })}>
            {t("booking")}
          </Link>
        </div>

        {/* Entre md e lg só cabe o CTA principal. */}
        <Link
          href="/agendamento"
          className={cn(
            buttonVariants({ variant: "primary", size: "sm" }),
            "hidden md:flex lg:hidden",
          )}
        >
          {t("booking")}
        </Link>

        <MobileNav />
      </div>
    </header>
  );
}
