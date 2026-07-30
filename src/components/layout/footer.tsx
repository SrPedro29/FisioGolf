import { getTranslations } from "next-intl/server";

import { AnchorLink } from "@/components/layout/anchor-link";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Logo } from "@/components/layout/logo";
import { MAIN_NAV } from "@/content/navigation";
import { formattedAddress, site } from "@/content/site";
import { Link } from "@/i18n/navigation";

/**
 * FOOTER — Server Component.
 *
 * Não tem interatividade além do seletor de idioma (que é o seu próprio Client
 * Component), logo não há razão para enviar JavaScript ao browser por causa
 * dele. Toda a informação vem de `src/content/site.ts`.
 */
export async function Footer({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "nav" });
  const f = await getTranslations({ locale, namespace: "footer" });

  const year = new Date().getFullYear();

  return (
    <footer className="border-border bg-muted/50 mt-auto border-t">
      <div className="container-page py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          {/* --- Marca ---------------------------------------------------- */}
          <div className="lg:col-span-2">
            <Logo />
            <p className="text-muted-foreground mt-4 max-w-sm text-sm">{f("tagline")}</p>
            <p className="text-muted-foreground mt-4 text-xs">
              {site.practitionerName} · {site.professionalId}
            </p>
          </div>

          {/* --- Navegação ------------------------------------------------ */}
          <nav aria-labelledby="footer-nav-title">
            <h2
              id="footer-nav-title"
              className="text-foreground text-xs font-semibold tracking-widest uppercase"
            >
              {f("navTitle")}
            </h2>
            <ul className="mt-4 flex flex-col gap-2.5">
              {MAIN_NAV.map((item) => (
                <li key={item.key}>
                  <AnchorLink
                    hash={item.hash}
                    className="text-muted-foreground hover:text-foreground text-sm transition-colors"
                  >
                    {t(item.key)}
                  </AnchorLink>
                </li>
              ))}
              <li>
                <Link
                  href="/agendamento"
                  className="text-muted-foreground hover:text-foreground text-sm transition-colors"
                >
                  {t("booking")}
                </Link>
              </li>
              <li>
                <Link
                  href="/contacto"
                  className="text-muted-foreground hover:text-foreground text-sm transition-colors"
                >
                  {t("contact")}
                </Link>
              </li>
            </ul>
          </nav>

          {/* --- Contactos ------------------------------------------------ */}
          <div>
            <h2 className="text-foreground text-xs font-semibold tracking-widest uppercase">
              {f("contactTitle")}
            </h2>
            {/*
              <address> é a tag semanticamente correta para dados de contacto.
              Leitores de ecrã podem saltar diretamente para ela.
            */}
            <address className="text-muted-foreground mt-4 flex flex-col gap-2.5 text-sm not-italic">
              <span>{formattedAddress()}</span>

              {/*
                `tel:` precisa do formato E.164 (+351...) para funcionar em
                todos os telemóveis; o texto visível pode ser o formato legível.
              */}
              <a href={`tel:${site.phone}`} className="hover:text-foreground transition-colors">
                {site.phoneDisplay}
              </a>

              <a
                href={`mailto:${site.email}`}
                className="hover:text-foreground break-all transition-colors"
              >
                {site.email}
              </a>
            </address>
          </div>
        </div>

        {/* --- Barra inferior --------------------------------------------- */}
        <div className="border-border mt-12 flex flex-col gap-4 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-muted-foreground text-xs">
            © {year} {site.clinicName}. {f("rights")}
          </p>

          <div className="flex items-center gap-4">
            <Link
              href="/politica-de-privacidade"
              className="text-muted-foreground hover:text-foreground text-xs underline-offset-4 transition-colors hover:underline"
            >
              {f("privacy")}
            </Link>
            <LanguageSwitcher />
          </div>
        </div>
      </div>
    </footer>
  );
}
