import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { Section } from "@/components/ui/section";
import { isLocale, locales } from "@/i18n/routing";

import { loadBookingForReview } from "./load-booking";
import { ManagePanel } from "./manage-panel";

interface PageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string }>;
}

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

/**
 * Nunca indexar, nunca seguir.
 *
 * A página só é útil com um token válido, mas o URL pode acabar no histórico do
 * browser, num relatório de referrers ou numa partilha acidental. `noindex`
 * garante que não aparece em pesquisas.
 */
export const metadata: Metadata = {
  title: "Gestão de marcação",
  robots: { index: false, follow: false, nocache: true },
};

/**
 * /gestao-marcacao?token=… — o fisioterapeuta confirma ou recusa um pedido.
 *
 * PORQUE EXISTE ESTA PÁGINA, EM VEZ DE DOIS LINKS DIRETOS NO EMAIL
 *
 * Dois links "Confirmar" / "Recusar" seriam mais rápidos, mas seriam GET — e um
 * GET que altera a agenda é perigoso: scanners de segurança de email e o
 * prefetch de alguns clientes abrem links automaticamente, e confirmariam
 * marcações sem ninguém ter clicado.
 *
 * Com esta página, o email tem um link inofensivo (só lê) e a decisão é um POST
 * feito por uma pessoa, com os detalhes à vista.
 *
 * A página é SEMPRE em português: só o fisioterapeuta a vê.
 */
export default async function ManageBookingPage({ params, searchParams }: PageProps) {
  const { locale } = await params;
  if (isLocale(locale)) setRequestLocale(locale);

  const { token } = await searchParams;

  const review = token
    ? await loadBookingForReview(token)
    : ({ status: "invalidToken", reason: "malformed" } as const);

  return (
    <main id="conteudo" className="flex-1">
      <Section>
        <div className="mx-auto max-w-xl">
          <p className="text-accent text-xs font-semibold tracking-widest uppercase">
            Gestão de marcação
          </p>
          <h1 className="text-primary mt-3 mb-8 text-3xl font-semibold">
            Confirmar pedido de consulta
          </h1>

          <ManagePanel token={token ?? ""} review={review} />
        </div>
      </Section>
    </main>
  );
}
