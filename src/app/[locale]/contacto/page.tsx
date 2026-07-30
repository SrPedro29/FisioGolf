import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { ComingSoon } from "@/components/layout/coming-soon";
import { isLocale, locales } from "@/i18n/routing";

interface PageProps {
  params: Promise<{ locale: string }>;
}

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};

  const t = await getTranslations({ locale, namespace: "soon" });
  return {
    title: t("contactTitle"),
    robots: { index: false, follow: true },
  };
}

/** Substituída na Fase 2 pelo formulário de contacto. */
export default async function ContactPage({ params }: PageProps) {
  const { locale } = await params;
  if (isLocale(locale)) setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "soon" });

  return (
    <main id="conteudo" className="flex flex-1 flex-col">
      <ComingSoon locale={locale} title={t("contactTitle")} body={t("contactBody")} />
    </main>
  );
}
