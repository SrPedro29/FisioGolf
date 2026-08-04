import { Clock, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { ContactForm } from "@/components/forms/contact-form";
import { JsonLd } from "@/components/seo/json-ld";
import { Section } from "@/components/ui/section";
import { formattedAddress, site } from "@/content/site";
import { Link, getPathname } from "@/i18n/navigation";
import { htmlLang, isLocale, locales } from "@/i18n/routing";
import { formatOpeningHours } from "@/lib/format/hours";
import { breadcrumbsJsonLd } from "@/lib/seo/structured-data";

interface PageProps {
  params: Promise<{ locale: string }>;
}

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};

  const t = await getTranslations({ locale, namespace: "contact" });
  return {
    title: t("title"),
    description: t("description"),
    alternates: {
      canonical: locale === "pt" ? "/contacto" : "/en/contact",
      languages: { "pt-PT": "/contacto", "en-GB": "/en/contact" },
    },
  };
}

/**
 * /contacto — formulário real (Fase 2).
 *
 * A página continua um Server Component: só o `<ContactForm>` é cliente. Os
 * dados de contacto, o horário e o aviso de privacidade são renderizados no
 * servidor e não custam JavaScript.
 *
 * DECISÃO DE LAYOUT: os contactos diretos aparecem AO LADO do formulário, não
 * escondidos no rodapé. Muita gente prefere ligar a escrever, sobretudo com dor,
 * e obrigar essa pessoa a preencher cinco campos é perder o contacto.
 */
export default async function ContactPage({ params }: PageProps) {
  const { locale } = await params;
  if (isLocale(locale)) setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "contact" });
  const tNav = await getTranslations({ locale, namespace: "nav" });

  const intlLocale = isLocale(locale) ? htmlLang[locale] : "pt-PT";
  const hours = formatOpeningHours(intlLocale, t("closed"));

  return (
    <main id="conteudo" className="flex-1">
      {isLocale(locale) && (
        <JsonLd
          data={breadcrumbsJsonLd([
            { name: tNav("home"), path: getPathname({ href: "/", locale }) },
            { name: t("eyebrow"), path: getPathname({ href: "/contacto", locale }) },
          ])}
        />
      )}

      <Section>
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-accent text-xs font-semibold tracking-widest uppercase">
            {t("eyebrow")}
          </p>
          <h1 className="text-primary mt-4 text-4xl font-semibold sm:text-5xl">{t("title")}</h1>
          <p className="text-muted-foreground mt-5 text-lg leading-relaxed">{t("description")}</p>
        </div>

        <div className="mt-16 grid gap-10 lg:grid-cols-[1.4fr_0.6fr] lg:gap-16">
          {/* --- Formulário ------------------------------------------------ */}
          <div className="border-border bg-surface shadow-card rounded-2xl border p-6 sm:p-8">
            <h2 className="text-surface-foreground text-xl font-semibold">{t("formTitle")}</h2>
            <p className="text-muted-foreground mt-2 mb-8 text-sm">{t("formSubtitle")}</p>

            <ContactForm />
          </div>

          {/* --- Barra lateral --------------------------------------------- */}
          <aside className="flex flex-col gap-8">
            <div>
              <h2 className="text-foreground text-xs font-semibold tracking-widest uppercase">
                {t("directTitle")}
              </h2>
              <p className="text-muted-foreground mt-3 text-sm leading-relaxed">
                {t("directBody")}
              </p>

              <ul className="mt-5 space-y-3">
                <li>
                  <a
                    href={`tel:${site.phone}`}
                    className="text-foreground hover:text-primary inline-flex items-center gap-2.5 text-sm font-medium transition-colors"
                  >
                    <Phone aria-hidden="true" className="text-accent size-4 shrink-0" />
                    {site.phoneDisplay}
                  </a>
                </li>
                <li>
                  <a
                    href={`mailto:${site.email}`}
                    className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2.5 text-sm break-all transition-colors"
                  >
                    <Mail aria-hidden="true" className="text-accent size-4 shrink-0" />
                    {site.email}
                  </a>
                </li>
                <li className="text-muted-foreground flex items-start gap-2.5 text-sm">
                  <MapPin aria-hidden="true" className="text-accent mt-0.5 size-4 shrink-0" />
                  <address className="not-italic">{formattedAddress()}</address>
                </li>
              </ul>
            </div>

            <div>
              <h2 className="text-foreground flex items-center gap-2 text-xs font-semibold tracking-widest uppercase">
                <Clock aria-hidden="true" className="text-accent size-4" />
                {t("hoursTitle")}
              </h2>
              <dl className="mt-3 space-y-1.5">
                {hours.map((row) => (
                  <div key={row.days} className="flex justify-between gap-4 text-sm">
                    <dt className="text-muted-foreground capitalize">{row.days}</dt>
                    <dd
                      className={
                        row.closed ? "text-muted-foreground" : "text-foreground font-medium"
                      }
                    >
                      {row.hours}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* --- Aviso de privacidade ----------------------------------- */}
            <div className="border-border bg-muted/50 rounded-xl border p-5">
              <h2 className="text-foreground flex items-center gap-2 text-xs font-semibold tracking-widest uppercase">
                <ShieldCheck aria-hidden="true" className="text-accent size-4" />
                {t("privacyTitle")}
              </h2>
              <p className="text-muted-foreground mt-3 text-xs leading-relaxed">
                {t("privacyBody")}
              </p>
              <Link
                href="/politica-de-privacidade"
                className="text-primary mt-3 inline-block text-xs font-medium underline-offset-4 hover:underline"
              >
                {t("privacyLink")}
              </Link>
            </div>
          </aside>
        </div>
      </Section>
    </main>
  );
}
