import { Scan } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { buttonVariants } from "@/components/ui/button";
import { ImagePlaceholder } from "@/components/ui/image-placeholder";
import { Link } from "@/i18n/navigation";

/**
 * HERO.
 *
 * Server Component sem uma linha de JavaScript no cliente — de propósito. É o
 * conteúdo que determina o Largest Contentful Paint, a métrica que o Google usa
 * para avaliar a velocidade percebida. Nada aqui é animado com Motion: atrasar
 * o título por estética piora uma métrica real.
 *
 * A proposta de valor é específica ("18 buracos sem pensar nas costas"), não
 * genérica ("cuidamos da sua saúde"). Um golfista com dor lombar reconhece-se
 * na primeira e ignora a segunda.
 */
export async function Hero({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "hero" });
  const img = await getTranslations({ locale, namespace: "imagePlaceholder" });

  const stats = ["experience", "golfers", "duration"] as const;

  return (
    <section className="border-border bg-muted/40 relative overflow-hidden border-b">
      {/*
        Halo decorativo. `aria-hidden` porque não transmite informação — um
        leitor de ecrã não deve anunciar um gradiente.
      */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -right-32 size-[36rem] rounded-full opacity-[0.07]"
        style={{ background: "radial-gradient(circle, var(--p-primary) 0%, transparent 70%)" }}
      />

      <div className="container-page relative grid items-center gap-12 py-16 md:py-24 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-28">
        {/* --- Coluna de texto ------------------------------------------- */}
        <div>
          <p className="text-accent text-sm font-semibold tracking-widest uppercase">
            {t("eyebrow")}
          </p>

          <h1 className="text-primary mt-5 text-4xl leading-[1.06] font-semibold sm:text-5xl lg:text-6xl">
            {t("title")}
          </h1>

          <p className="text-muted-foreground mt-6 max-w-xl text-lg leading-relaxed">
            {t("subtitle")}
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/agendamento"
              className={buttonVariants({ variant: "primary", size: "lg" })}
            >
              {t("ctaPrimary")}
            </Link>
            <Link href="/contacto" className={buttonVariants({ variant: "outline", size: "lg" })}>
              {t("ctaSecondary")}
            </Link>
          </div>

          <p className="text-muted-foreground mt-6 text-sm">{t("trustNote")}</p>

          {/* --- Provas rápidas ---------------------------------------- */}
          <dl className="border-border mt-12 grid grid-cols-3 gap-6 border-t pt-8">
            {stats.map((key) => (
              <div key={key}>
                {/*
                  <dt>/<dd> invertidos visualmente com flex-col-reverse: o
                  número aparece primeiro, mas a ordem no DOM mantém-se
                  correta (termo antes da definição) para leitores de ecrã.
                */}
                <div className="flex flex-col-reverse gap-1">
                  <dt className="text-muted-foreground text-xs leading-snug">
                    {t(`stats.${key}.label`)}
                  </dt>
                  <dd className="font-display text-primary text-2xl font-semibold sm:text-3xl">
                    {t(`stats.${key}.value`)}
                  </dd>
                </div>
              </div>
            ))}
          </dl>
        </div>

        {/* --- Coluna visual -------------------------------------------- */}
        <div className="relative">
          <ImagePlaceholder
            width={880}
            height={1040}
            label={img("label")}
            hint={img("hint", { width: 880, height: 1040 })}
            caption={t("imageCaption")}
            className="rounded-2xl"
          />

          {/* Cartão sobreposto: reforça a oferta de entrada junto à imagem. */}
          <div className="border-border bg-surface shadow-lifted absolute -bottom-5 -left-5 hidden max-w-[15rem] rounded-xl border p-4 sm:block">
            <div className="flex items-start gap-3">
              <span className="bg-primary text-primary-foreground flex size-9 shrink-0 items-center justify-center rounded-lg">
                <Scan aria-hidden="true" className="size-4.5" />
              </span>
              <div>
                <p className="text-surface-foreground text-sm font-semibold">{t("badgeTitle")}</p>
                <p className="text-muted-foreground mt-0.5 text-xs leading-snug">
                  {t("badgeBody")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
