"use client";

import { useLocale, useTranslations } from "next-intl";

import { Link, usePathname } from "@/i18n/navigation";
import { locales, type Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

const LABELS: Record<Locale, string> = {
  pt: "PT",
  en: "EN",
};

/**
 * Seletor de idioma.
 *
 * Detalhe importante: `usePathname` do next-intl devolve o caminho INTERNO
 * (`/agendamento`), não o público (`/en/booking`). Ao passá-lo de volta a
 * `<Link locale="...">`, o next-intl reconstrói o URL correto no outro idioma.
 * Assim, quem está em `/agendamento` e troca para inglês vai para
 * `/en/booking` — a mesma página — em vez de ser atirado para a raiz.
 *
 * Usa <Link> e não um <select> com onChange: são navegações reais, logo devem
 * ser âncoras. Um rastreador segue-as, o botão do meio abre em novo separador,
 * e funcionam sem JavaScript.
 */
export function LanguageSwitcher({ className }: { className?: string }) {
  const pathname = usePathname();
  const active = useLocale() as Locale;
  const t = useTranslations("nav");

  return (
    <nav aria-label={t("language")} className={cn("flex items-center gap-0.5", className)}>
      {locales.map((locale) => {
        const isActive = locale === active;
        return (
          <Link
            key={locale}
            href={pathname}
            locale={locale}
            hrefLang={locale}
            aria-current={isActive ? "true" : undefined}
            className={cn(
              "rounded-md px-2 py-1 text-xs font-semibold tracking-wide transition-colors",
              isActive
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {LABELS[locale]}
          </Link>
        );
      })}
    </nav>
  );
}
