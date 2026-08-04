import { Clock, MapPin, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { BookingFlow } from "@/components/booking/booking-flow";
import { JsonLd } from "@/components/seo/json-ld";
import { Section } from "@/components/ui/section";
import { formattedAddress, site } from "@/content/site";
import { Link, getPathname } from "@/i18n/navigation";
import { isLocale, locales } from "@/i18n/routing";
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

  const t = await getTranslations({ locale, namespace: "booking" });
  return {
    title: t("title"),
    description: t("description"),
    alternates: {
      canonical: locale === "pt" ? "/agendamento" : "/en/booking",
      languages: { "pt-PT": "/agendamento", "en-GB": "/en/booking" },
    },
  };
}

/**
 * /agendamento — marcação com disponibilidade real (Fase 3).
 *
 * A página é ESTÁTICA. Só o `<BookingFlow>` é cliente, e é ele que vai buscar a
 * disponibilidade depois de montar. Ver a justificação em `use-availability.ts`:
 * assim a página serve-se da CDN instantaneamente, em vez de cada visita
 * esperar por uma chamada ao Google antes de ver seja o que for.
 */
export default async function BookingPage({ params }: PageProps) {
  const { locale } = await params;
  if (isLocale(locale)) setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "booking" });
  const tNav = await getTranslations({ locale, namespace: "nav" });

  return (
    <main id="conteudo" className="flex-1">
      {isLocale(locale) && (
        <JsonLd
          data={breadcrumbsJsonLd([
            { name: tNav("home"), path: getPathname({ href: "/", locale }) },
            { name: t("eyebrow"), path: getPathname({ href: "/agendamento", locale }) },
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

        {/* --- Como funciona: expectativas antes de começar ---------------- */}
        <ul className="mx-auto mt-10 flex max-w-3xl flex-col gap-3 sm:flex-row sm:justify-center sm:gap-8">
          {(
            [
              { icon: Clock, text: t("facts.duration", { minutes: site.sessionDurationMinutes }) },
              { icon: ShieldCheck, text: t("facts.pending") },
              { icon: MapPin, text: formattedAddress() },
            ] as const
          ).map(({ icon: Icon, text }) => (
            <li key={text} className="text-muted-foreground flex items-center gap-2.5 text-sm">
              <Icon aria-hidden="true" className="text-accent size-4 shrink-0" />
              {text}
            </li>
          ))}
        </ul>

        <div className="border-border bg-surface shadow-card mx-auto mt-14 max-w-3xl rounded-2xl border p-6 sm:p-8">
          <BookingFlow />
        </div>

        {/* --- Privacidade -------------------------------------------------- */}
        <p className="text-muted-foreground mx-auto mt-8 max-w-2xl text-center text-xs leading-relaxed">
          {t("privacyNote")}{" "}
          <Link
            href="/politica-de-privacidade"
            className="text-primary font-medium underline-offset-4 hover:underline"
          >
            {t("privacyLink")}
          </Link>
        </p>
      </Section>
    </main>
  );
}
