import { getTranslations } from "next-intl/server";

import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * CTA FINAL.
 *
 * Fundo primário a sangrar de bordo a bordo: quebra o ritmo claro das secções
 * anteriores e sinaliza fim de página. Quem chegou até aqui já leu tudo — a
 * decisão de conversão joga-se neste bloco.
 *
 * A copy reduz o risco percebido em vez de aumentar a pressão ("sem compromisso
 * de tratamento no fim"). Numa área de saúde, urgência artificial afasta.
 *
 * NOTA DE CONTRASTE: dentro deste bloco o fundo é `primary`, pelo que o texto
 * usa `primary-foreground`. Este par é verificado pelo `npm run check:contrast`
 * em todas as paletas — não é uma exceção não testada.
 */
export async function FinalCta({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "finalCta" });

  return (
    <section className="bg-primary text-primary-foreground">
      <div className="container-page py-20 md:py-24">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-semibold tracking-widest uppercase opacity-70">
            {t("eyebrow")}
          </p>

          <h2 className="mt-5 text-3xl leading-[1.15] font-semibold sm:text-4xl">{t("title")}</h2>

          <p className="mx-auto mt-5 max-w-xl leading-relaxed opacity-85">{t("description")}</p>

          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            {/*
              O CTA principal usa `accent`, não `primary`: sobre fundo primário
              um botão primário desapareceria. O `accent` é o único token com
              contraste garantido contra os dois fundos.
            */}
            <Link href="/agendamento" className={buttonVariants({ variant: "accent", size: "lg" })}>
              {t("ctaPrimary")}
            </Link>

            {/*
              Botão secundário desenhado à mão em vez de `outline`: a variante
              outline assume fundo claro (usa `bg-surface`) e ficaria errada aqui.
            */}
            <Link
              href="/contacto"
              className={cn(
                buttonVariants({ variant: "ghost", size: "lg" }),
                "text-primary-foreground hover:bg-primary-foreground/10 border border-current/25",
              )}
            >
              {t("ctaSecondary")}
            </Link>
          </div>

          <p className="mt-8 text-sm opacity-70">{t("reassurance")}</p>
        </div>
      </div>
    </section>
  );
}
