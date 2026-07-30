import { Check } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { ImagePlaceholder } from "@/components/ui/image-placeholder";
import { Reveal } from "@/components/ui/reveal";
import { Section, SectionHeader } from "@/components/ui/section";
import { CREDENTIALS } from "@/content/credentials";
import { site } from "@/content/site";

/**
 * SOBRE — a secção que constrói autoridade.
 *
 * A abordagem da copy é deliberada: em vez de listar qualificações e esperar que
 * impressionem, explica um mecanismo concreto (a dor aparece na peça que
 * compensou, não na que falhou). Demonstrar raciocínio clínico gera mais
 * confiança do que enumerar diplomas — e as credenciais ficam ali ao lado, para
 * quem as procura.
 */
export async function About({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "about" });
  const img = await getTranslations({ locale, namespace: "imagePlaceholder" });

  return (
    <Section id="sobre">
      <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        {/* --- Retrato ---------------------------------------------------- */}
        <Reveal>
          <ImagePlaceholder
            width={720}
            height={900}
            label={img("label")}
            hint={img("hint", { width: 720, height: 900 })}
            caption={t("eyebrow")}
            className="rounded-2xl lg:sticky lg:top-28"
          />
        </Reveal>

        {/* --- Texto ------------------------------------------------------ */}
        <div>
          <SectionHeader eyebrow={t("eyebrow")} title={t("title")} />

          <Reveal>
            {/*
              O parágrafo de abertura é maior e mais escuro: dá um ponto de
              entrada visual a quem lê em diagonal, que é a maioria.
            */}
            <p className="text-foreground mt-8 text-lg leading-relaxed font-medium">{t("lead")}</p>

            <div className="text-muted-foreground mt-6 space-y-5">
              <p className="leading-relaxed">{t("paragraph1")}</p>
              <p className="leading-relaxed">{t("paragraph2")}</p>
            </div>
          </Reveal>

          {/* --- Credenciais --------------------------------------------- */}
          <Reveal>
            <div className="border-border bg-muted/50 mt-10 rounded-xl border p-6">
              <h3 className="text-foreground text-xs font-semibold tracking-widest uppercase">
                {t("credentialsTitle")}
              </h3>

              <ul className="mt-5 space-y-3">
                {CREDENTIALS.map((credential) => (
                  <li key={credential.id} className="flex items-start gap-3">
                    <span className="bg-primary text-primary-foreground mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full">
                      <Check aria-hidden="true" className="size-3" strokeWidth={3} />
                    </span>
                    <span className="text-foreground text-sm">
                      {t(`credentials.${credential.id}`)}
                    </span>
                  </li>
                ))}
              </ul>

              <p className="border-border text-muted-foreground mt-5 border-t pt-4 text-xs">
                {site.practitionerName} · {site.professionalId}
              </p>
            </div>

            {/*
              Aviso visível de propósito enquanto os dados são placeholders.
              Apaga esta linha depois de preencheres src/content/credentials.ts.
            */}
            <p className="text-muted-foreground mt-3 text-xs italic">{t("note")}</p>
          </Reveal>
        </div>
      </div>
    </Section>
  );
}
