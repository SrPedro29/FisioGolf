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
    title: t("privacyTitle"),
    robots: { index: false, follow: true },
  };
}

/**
 * Substituída na Fase 4.
 *
 * NOTA LEGAL: o formulário de contacto (Fase 2) e a marcação (Fase 3) recolhem
 * dados pessoais — nome, email, telefone e, indiretamente, informação de saúde.
 * Em Portugal isso obriga a uma política de privacidade conforme ao RGPD ANTES
 * de o site ir para produção, não depois. Dados de saúde são categoria especial
 * (art. 9.º), com requisitos mais exigentes de consentimento e retenção.
 */
export default async function PrivacyPage({ params }: PageProps) {
  const { locale } = await params;
  if (isLocale(locale)) setRequestLocale(locale);

  const t = await getTranslations({ locale, namespace: "soon" });

  return (
    <main id="conteudo" className="flex flex-1 flex-col">
      <ComingSoon locale={locale} title={t("privacyTitle")} body={t("privacyBody")} />
    </main>
  );
}
