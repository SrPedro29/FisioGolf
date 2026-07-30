"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { useTranslations } from "next-intl";

import { AnchorLink } from "@/components/layout/anchor-link";
import { Logo } from "@/components/layout/logo";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { buttonVariants } from "@/components/ui/button";
import { MAIN_NAV } from "@/content/navigation";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Menu de navegação mobile.
 *
 * O estado é controlado (`open`/`onOpenChange`) e não interno ao Radix, porque
 * é preciso fechar o painel ao clicar numa âncora — caso contrário o utilizador
 * salta para a secção e fica com o menu aberto por cima dela.
 *
 * Aqui SIM usamos Framer Motion: os itens entram em cascata, o que dá a
 * sensação de o painel se "abrir" em vez de simplesmente aparecer. É o tipo de
 * microinteração que o Motion faz bem e que seria trabalhosa em CSS puro por
 * causa dos atrasos individuais.
 */
export function MobileNav() {
  const [open, setOpen] = useState(false);
  const t = useTranslations("nav");

  /*
   * Respeitar `prefers-reduced-motion` não é opcional (WCAG 2.3.3). Para quem
   * tem sensibilidade vestibular, movimento em cascata pode provocar náusea.
   * Aqui o conteúdo aparece, apenas sem deslocação.
   */
  const reduceMotion = useReducedMotion();

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className={cn(buttonVariants({ variant: "outline", size: "icon" }), "md:hidden")}
        aria-label={t("openMenu")}
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="currentColor">
          <path d="M3 5.25h14v1.5H3v-1.5Zm0 4h14v1.5H3v-1.5Zm0 4h14v1.5H3v-1.5Z" />
        </svg>
      </SheetTrigger>

      <SheetContent side="right" title={t("menu")} className="md:hidden">
        <div className="border-border flex items-center justify-between border-b px-5 py-4">
          <Logo />
          <SheetClose
            className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "-mr-2")}
            aria-label={t("closeMenu")}
          >
            <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5" fill="currentColor">
              <path d="m5.28 4.22 4.72 4.72 4.72-4.72 1.06 1.06L11.06 10l4.72 4.72-1.06 1.06L10 11.06l-4.72 4.72-1.06-1.06L8.94 10 4.22 5.28l1.06-1.06Z" />
            </svg>
          </SheetClose>
        </div>

        <nav aria-label={t("mainNavLabel")} className="flex-1 overflow-y-auto px-5 py-6">
          <ul className="flex flex-col gap-1">
            {MAIN_NAV.map((item, index) => (
              <motion.li
                key={item.key}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 16 }}
                animate={reduceMotion ? { opacity: 1 } : { opacity: 1, x: 0 }}
                transition={{
                  duration: 0.3,
                  delay: reduceMotion ? 0 : 0.04 * index,
                  ease: [0.16, 1, 0.3, 1],
                }}
              >
                <AnchorLink
                  hash={item.hash}
                  onClick={() => setOpen(false)}
                  className="text-foreground hover:bg-muted flex h-12 items-center rounded-lg px-3 text-base font-medium transition-colors"
                >
                  {t(item.key)}
                </AnchorLink>
              </motion.li>
            ))}
          </ul>
        </nav>

        <div className="border-border flex flex-col gap-3 border-t p-5">
          <Link
            href="/agendamento"
            onClick={() => setOpen(false)}
            className={buttonVariants({ variant: "primary", size: "lg", full: true })}
          >
            {t("booking")}
          </Link>
          <Link
            href="/contacto"
            onClick={() => setOpen(false)}
            className={buttonVariants({ variant: "outline", size: "lg", full: true })}
          >
            {t("contact")}
          </Link>
        </div>
      </SheetContent>
    </Sheet>
  );
}
