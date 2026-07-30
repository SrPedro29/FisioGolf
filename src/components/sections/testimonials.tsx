import { Quote } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Reveal } from "@/components/ui/reveal";
import { Section, SectionHeader } from "@/components/ui/section";
import { TESTIMONIALS } from "@/content/testimonials";

/**
 * TESTEMUNHOS.
 *
 * SEMÂNTICA: cada depoimento é `<figure>` + `<blockquote>` + `<figcaption>`.
 * Não é preciosismo — é a única estrutura que liga programaticamente a citação
 * ao seu autor. Com <div> e <p>, um leitor de ecrã lê o texto e depois um nome
 * solto, sem relação entre os dois.
 *
 * ⚠️ Os depoimentos são fictícios (ver src/content/testimonials.ts). O aviso no
 * fim da secção é intencional e deve ser removido só quando forem substituídos
 * por testemunhos reais e autorizados.
 */
export async function Testimonials({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "testimonials" });

  return (
    <Section id="testemunhos" className="border-border bg-muted/30 border-y">
      <SectionHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
        align="center"
      />

      <ul className="mt-14 grid gap-5 lg:grid-cols-3">
        {TESTIMONIALS.map((testimonial) => (
          <li key={testimonial.id}>
            <Reveal className="h-full">
              <figure className="border-border bg-surface shadow-card flex h-full flex-col rounded-xl border p-6">
                <Quote
                  aria-hidden="true"
                  className="text-accent size-7 shrink-0"
                  strokeWidth={1.5}
                />

                <blockquote className="mt-4 flex-1">
                  <p className="text-surface-foreground leading-relaxed">
                    {t(`items.${testimonial.id}.quote`)}
                  </p>
                </blockquote>

                <figcaption className="border-border mt-6 border-t pt-4">
                  <p className="text-surface-foreground text-sm font-semibold">
                    {t(`items.${testimonial.id}.name`)}
                  </p>
                  <p className="text-muted-foreground mt-0.5 text-xs">
                    {testimonial.handicap === "pro"
                      ? t("proLabel")
                      : t("handicapLabel", { handicap: testimonial.handicap })}
                    {" · "}
                    {t(`items.${testimonial.id}.meta`)}
                  </p>
                </figcaption>
              </figure>
            </Reveal>
          </li>
        ))}
      </ul>

      <p className="text-muted-foreground mx-auto mt-10 max-w-2xl text-center text-xs italic">
        {t("disclaimer")}
      </p>
    </Section>
  );
}
