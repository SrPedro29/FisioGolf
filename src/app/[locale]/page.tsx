import { setRequestLocale } from "next-intl/server";

import { JsonLd } from "@/components/seo/json-ld";
import { practiceJsonLd } from "@/lib/seo/structured-data";
import { About } from "@/components/sections/about";
import { Benefits } from "@/components/sections/benefits";
import { FinalCta } from "@/components/sections/final-cta";
import { Hero } from "@/components/sections/hero";
import { Location } from "@/components/sections/location";
import { Services } from "@/components/sections/services";
// import { Testimonials } from "@/components/sections/testimonials";
import { isLocale } from "@/i18n/routing";

interface PageProps {
  params: Promise<{ locale: string }>;
}

/**
 * HOMEPAGE.
 *
 * A ordem das secções segue o percurso de decisão de um visitante:
 *
 *   Hero          — reconhece-se no problema ("é isto que eu tenho")
 *   Sobre         — confia em quem o vai tratar
 *   Serviços      — o que é feito, concretamente
 *   Benefícios    — o que ele ganha com isso
 *   [Testemunhos] — desativada: prova social entra quando houver depoimentos reais
 *   Localização   — remove o último atrito prático (onde é? quando abre?)
 *   CTA final     — decide
 *
 * Autoridade antes de oferta: apresentar serviços a quem ainda não confia em
 * quem os presta desperdiça a secção.
 *
 * Todas as secções são Server Components. O único JavaScript enviado ao cliente
 * nesta página vem do Header, do Reveal e do botão do mapa.
 */
export default async function HomePage({ params }: PageProps) {
  const { locale } = await params;
  if (isLocale(locale)) setRequestLocale(locale);

  return (
    <main id="conteudo" className="flex-1">
      {/*
        Os dados estruturados vão SÓ na página inicial. Repeti-los em cada
        página faria o Google ver várias declarações da mesma entidade e ter de
        escolher a canónica — as interiores identificam-se por migalhas, que
        apontam para esta.
      */}
      {isLocale(locale) && <JsonLd data={await practiceJsonLd(locale)} />}

      <Hero locale={locale} />
      <About locale={locale} />
      <Services locale={locale} />
      <Benefits locale={locale} />
      {/*
        Secção de testemunhos desativada — os depoimentos atuais são fictícios e
        ainda não há testemunhos reais autorizados para os substituir.

        Para reativar (3 passos):
          1. descomenta o import de `Testimonials` no topo deste ficheiro;
          2. descomenta o <Testimonials locale={locale} /> aqui;
          3. descomenta a entrada "testimonials" em src/content/navigation.ts.

        O componente, o conteúdo e as traduções continuam todos no repositório —
        nada foi apagado.
      */}
      {/* <Testimonials locale={locale} /> */}
      <Location locale={locale} />
      <FinalCta locale={locale} />
    </main>
  );
}
