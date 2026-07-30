import { Activity, Bone, Move3d, Scan, Target, Waves, type LucideIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Card, CardContent } from "@/components/ui/card";
import { Reveal } from "@/components/ui/reveal";
import { Section, SectionHeader } from "@/components/ui/section";
import { SERVICES, type ServiceIcon } from "@/content/services";

/**
 * SERVIÇOS.
 *
 * Aqui vive o mapa chave -> componente de ícone. `src/content/services.ts`
 * guarda apenas a string `"swing"`; é esta camada, que já é UI, que decide qual
 * o desenho. Assim a camada de conteúdo nunca importa React e pode um dia vir
 * de um CMS sem alterações.
 */
const ICONS: Record<ServiceIcon, LucideIcon> = {
  swing: Scan,
  back: Bone,
  elbow: Activity,
  shoulder: Move3d,
  mobility: Waves,
  return: Target,
};

export async function Services({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "services" });

  return (
    <Section id="servicos" className="border-border bg-muted/30 border-y">
      <SectionHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        description={t("description")}
        align="center"
      />

      <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {SERVICES.map((service) => {
          const Icon = ICONS[service.icon];

          return (
            <li key={service.id}>
              {/*
                A cascata é curta (0.05s por cartão) e limitada à primeira
                linha visível. Atrasos longos numa grelha de seis fazem o
                último cartão parecer avariado.
              */}
              <Reveal className="h-full">
                <Card
                  as="article"
                  className={
                    service.featured ? "border-primary/25 ring-primary/10 h-full ring-1" : "h-full"
                  }
                >
                  <CardContent className="flex h-full flex-col">
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={
                          service.featured
                            ? "bg-primary text-primary-foreground flex size-11 items-center justify-center rounded-lg"
                            : "bg-muted text-primary flex size-11 items-center justify-center rounded-lg"
                        }
                      >
                        <Icon aria-hidden="true" className="size-5" />
                      </span>

                      {service.featured && (
                        <span className="bg-accent text-accent-foreground rounded-full px-2.5 py-1 text-[11px] font-semibold">
                          {t("featuredLabel")}
                        </span>
                      )}
                    </div>

                    <h3 className="text-surface-foreground mt-5 text-lg font-semibold">
                      {t(`items.${service.id}.title`)}
                    </h3>

                    <p className="text-muted-foreground mt-2.5 flex-1 text-sm leading-relaxed">
                      {t(`items.${service.id}.description`)}
                    </p>

                    <p className="border-border text-muted-foreground mt-5 border-t pt-4 text-xs font-medium tracking-wide uppercase">
                      {t("durationLabel", { minutes: service.durationMinutes })}
                    </p>
                  </CardContent>
                </Card>
              </Reveal>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
