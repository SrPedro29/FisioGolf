import { HeartPulse, ShieldCheck, Timer, TrendingUp, type LucideIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Reveal } from "@/components/ui/reveal";
import { Section, SectionHeader } from "@/components/ui/section";
import { BENEFITS, type BenefitIcon } from "@/content/benefits";

const ICONS: Record<BenefitIcon, LucideIcon> = {
  distance: TrendingUp,
  painFree: HeartPulse,
  prevention: ShieldCheck,
  longevity: Timer,
};

/**
 * BENEFÍCIOS.
 *
 * Diferença de propósito face a Serviços: aquela secção descreve o que é feito
 * ("avaliação biomecânica"), esta descreve o que o jogador ganha ("mais rotação,
 * mais distância"). É esta que fecha a decisão — daí vir depois dos serviços e
 * imediatamente antes dos testemunhos.
 *
 * Layout em duas colunas largas em vez de quatro cartões estreitos: cada
 * benefício tem um parágrafo com substância, e texto explicativo comprimido em
 * coluna estreita não se lê.
 */
export async function Benefits({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "benefits" });

  return (
    <Section id="beneficios">
      <SectionHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />

      <ul className="mt-14 grid gap-x-12 gap-y-10 md:grid-cols-2">
        {BENEFITS.map((benefit) => {
          const Icon = ICONS[benefit.icon];

          return (
            <li key={benefit.id}>
              <Reveal>
                <div className="flex gap-5">
                  <span
                    aria-hidden="true"
                    className="bg-primary/8 text-primary flex size-12 shrink-0 items-center justify-center rounded-xl"
                  >
                    <Icon className="size-5.5" />
                  </span>

                  <div>
                    <h3 className="text-foreground text-xl font-semibold">
                      {t(`items.${benefit.id}.title`)}
                    </h3>
                    <p className="text-muted-foreground mt-2.5 leading-relaxed">
                      {t(`items.${benefit.id}.description`)}
                    </p>
                  </div>
                </div>
              </Reveal>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
