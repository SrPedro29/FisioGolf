import { getTranslations } from "next-intl/server";

import { buttonVariants } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { formattedAddress, site } from "@/content/site";
import { Link } from "@/i18n/navigation";

/**
 * Página-de-espera partilhada por /agendamento, /contacto e /política.
 *
 * Existe por uma razão concreta: sem estas rotas, os CTA do Header e do Footer
 * dariam 404 e não seria possível validar a navegação nem os caminhos
 * traduzidos (/agendamento ↔ /en/booking). Cada uma é substituída pela
 * funcionalidade real na sua fase.
 *
 * Mesmo sendo temporária, oferece o contacto direto — uma página que só diz
 * "em construção" desperdiça uma visita que podia virar consulta.
 */
export async function ComingSoon({
  locale,
  title,
  body,
}: {
  locale: string;
  title: string;
  body: string;
}) {
  const t = await getTranslations({ locale, namespace: "soon" });

  return (
    <Section className="flex-1">
      <div className="mx-auto max-w-xl text-center">
        <p className="bg-muted text-muted-foreground inline-flex rounded-full px-3 py-1 text-xs font-semibold tracking-wide uppercase">
          {t("badge")}
        </p>

        <h1 className="text-primary mt-6 text-3xl font-semibold sm:text-4xl">{title}</h1>
        <p className="text-muted-foreground mt-4">{body}</p>

        <div className="border-border bg-surface shadow-card mt-10 rounded-xl border p-6 text-left">
          <p className="text-surface-foreground text-sm font-medium">{t("meanwhile")}</p>
          <address className="text-muted-foreground mt-3 flex flex-col gap-2 text-sm not-italic">
            <a href={`tel:${site.phone}`} className="hover:text-foreground transition-colors">
              {site.phoneDisplay}
            </a>
            <a
              href={`mailto:${site.email}`}
              className="hover:text-foreground break-all transition-colors"
            >
              {site.email}
            </a>
            <span>{formattedAddress()}</span>
          </address>
        </div>

        <Link href="/" className={`${buttonVariants({ variant: "outline" })} mt-8`}>
          {t("back")}
        </Link>
      </div>
    </Section>
  );
}
