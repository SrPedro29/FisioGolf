import { Clock, ExternalLink, Mail, MapPin, Phone } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { MapEmbed } from "@/components/sections/map-embed";
import { Reveal } from "@/components/ui/reveal";
import { Section, SectionHeader } from "@/components/ui/section";
import { formattedAddress, site } from "@/content/site";
import { htmlLang, isLocale } from "@/i18n/routing";
import { formatOpeningHours } from "@/lib/format/hours";

/**
 * LOCALIZAÇÃO.
 *
 * Server Component; só o mapa é cliente (ver `map-embed.tsx` para o raciocínio
 * de RGPD e performance por trás do carregamento sob pedido).
 *
 * O horário é agrupado por dias consecutivos com o mesmo período — "Seg – Qui"
 * em vez de quatro linhas iguais. Ver `lib/format/hours.ts`.
 */
export async function Location({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "location" });

  /*
   * Os nomes dos dias precisam do código BCP 47 completo ("pt-PT"), não do
   * código curto ("pt"), para o Intl escolher as abreviaturas corretas.
   */
  const intlLocale = isLocale(locale) ? htmlLang[locale] : "pt-PT";
  const hours = formatOpeningHours(intlLocale, t("closed"));

  const { latitude, longitude } = site.coordinates;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;

  return (
    <Section id="localizacao">
      <SectionHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />

      <div className="mt-14 grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12">
        {/* --- Informação -------------------------------------------------- */}
        <Reveal className="space-y-8">
          {/* Endereço */}
          <div>
            <h3 className="text-foreground flex items-center gap-2 text-xs font-semibold tracking-widest uppercase">
              <MapPin aria-hidden="true" className="text-accent size-4" />
              {t("addressTitle")}
            </h3>
            <address className="text-muted-foreground mt-3 not-italic">
              {formattedAddress()}
            </address>
            <a
              href={directionsUrl}
              /*
               * `noopener` é obrigatório com `target="_blank"`: sem ele a página
               * de destino recebe acesso a `window.opener` e pode redirecionar
               * este separador (tabnabbing).
               */
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary mt-3 inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline"
            >
              {t("directions")}
              <ExternalLink aria-hidden="true" className="size-3.5" />
            </a>
          </div>

          {/* Horário */}
          <div>
            <h3 className="text-foreground flex items-center gap-2 text-xs font-semibold tracking-widest uppercase">
              <Clock aria-hidden="true" className="text-accent size-4" />
              {t("hoursTitle")}
            </h3>
            {/*
              <dl> e não <table>: é uma lista de pares termo/definição, não uma
              grelha de dados com relações entre linhas e colunas.
            */}
            <dl className="divide-border border-border mt-3 divide-y overflow-hidden rounded-lg border">
              {hours.map((row) => (
                <div
                  key={row.days}
                  className="bg-surface flex items-center justify-between gap-4 px-4 py-2.5"
                >
                  <dt className="text-surface-foreground text-sm font-medium capitalize">
                    {row.days}
                  </dt>
                  <dd
                    className={
                      row.closed
                        ? "text-muted-foreground text-sm"
                        : "text-surface-foreground text-sm font-medium"
                    }
                  >
                    {row.hours}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Contactos */}
          <div>
            <h3 className="text-foreground text-xs font-semibold tracking-widest uppercase">
              {t("contactTitle")}
            </h3>
            <ul className="mt-3 space-y-2.5">
              <li>
                <a
                  href={`tel:${site.phone}`}
                  className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2.5 text-sm transition-colors"
                >
                  <Phone aria-hidden="true" className="text-accent size-4 shrink-0" />
                  {site.phoneDisplay}
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${site.email}`}
                  className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2.5 text-sm break-all transition-colors"
                >
                  <Mail aria-hidden="true" className="text-accent size-4 shrink-0" />
                  {site.email}
                </a>
              </li>
            </ul>
          </div>
        </Reveal>

        {/* --- Mapa -------------------------------------------------------- */}
        <Reveal>
          <MapEmbed
            title={t("mapTitle")}
            privacyTitle={t("mapPrivacyTitle")}
            privacyBody={t("mapPrivacyBody")}
            loadLabel={t("mapLoad")}
            note={t("mapNote")}
          />
        </Reveal>
      </div>
    </Section>
  );
}
