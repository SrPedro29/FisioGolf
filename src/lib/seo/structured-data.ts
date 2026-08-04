import { getTranslations } from "next-intl/server";

import { SERVICES } from "@/content/services";
import { site } from "@/content/site";
import { getPathname } from "@/i18n/navigation";
import { htmlLang, type Locale } from "@/i18n/routing";
import { env } from "@/lib/env";

/**
 * DADOS ESTRUTURADOS (JSON-LD, schema.org).
 *
 * O que isto faz na prática: transforma o site de "uma página que fala de
 * fisioterapia" em "um consultório com morada, horário e serviços" aos olhos do
 * Google. É o que decide se aparece no painel lateral e nas pesquisas locais
 * ("fisioterapia golfe perto de mim") — que, para um consultório, é de onde vem
 * a maior parte dos doentes.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * ⚠️  ISTO SÃO AFIRMAÇÕES SOBRE A REALIDADE, NÃO DECORAÇÃO
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * Tudo o que sai daqui é lido por máquinas como facto verificável: a morada, o
 * horário, o telefone. Publicar dados estruturados errados é pior do que não ter
 * nenhuns — o Google despromove domínios com marcação enganosa, e num negócio de
 * saúde uma morada errada manda alguém com dores ao sítio errado.
 *
 * Os valores vêm todos de `content/site.ts`, que ainda tem PLACEHOLDERS.
 * `npm run check:content` recusa publicar enquanto lá estiverem.
 *
 * O QUE DELIBERADAMENTE NÃO ESTÁ AQUI
 *
 *   - `aggregateRating` / `review` — não temos avaliações reais, e inventá-las
 *     é fraude com sanção do Google e contraordenação em Portugal;
 *   - `hasCredential` — as credenciais em `content/credentials.ts` são de
 *     exemplo. Afirmar formação inexistente numa profissão regulada é grave;
 *   - `priceRange` — não há preços publicados; um intervalo inventado seria
 *     uma promessa comercial falsa.
 *
 * Cada um destes pode ser acrescentado no dia em que houver dados verdadeiros.
 */

/** ISO 8601 (1 = segunda) para o nome que o schema.org espera. */
const SCHEMA_WEEKDAY = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

function absoluteUrl(path: string): string {
  return new URL(path, env.NEXT_PUBLIC_SITE_URL).toString();
}

/**
 * Identidade estável do consultório.
 *
 * O `@id` é um URI, não um URL a visitar. Serve para que os vários blocos de
 * JSON-LD do site (a página inicial, as migalhas, a página de contacto) se
 * refiram todos à MESMA entidade em vez de o Google julgar que há três
 * consultórios diferentes com o mesmo nome.
 */
const PRACTICE_ID = `${env.NEXT_PUBLIC_SITE_URL}#practice`;

export async function practiceJsonLd(locale: Locale): Promise<Record<string, unknown>> {
  const t = await getTranslations({ locale, namespace: "metadata" });
  const tServices = await getTranslations({ locale, namespace: "services.items" });

  const homeUrl = absoluteUrl(getPathname({ href: "/", locale }));

  /*
   * Enquanto não houver redes sociais configuradas, o campo é OMITIDO em vez de
   * sair como `[]`. Um array vazio diz ao Google "procurei e não há", o que não
   * é verdade — ainda não foram preenchidas.
   */
  const socialProfiles = Object.values(site.social).filter(Boolean);

  return {
    "@context": "https://schema.org",
    /*
     * `Physiotherapy` é subtipo de `MedicalBusiness`, que por sua vez é
     * `LocalBusiness`. Um só tipo herda tudo o que interessa — declarar os três
     * seria redundante e o Google trata-o na mesma como negócio local.
     */
    "@type": "Physiotherapy",
    "@id": PRACTICE_ID,

    name: site.clinicName,
    description: t("description"),
    url: homeUrl,
    inLanguage: htmlLang[locale],

    telephone: site.phone,
    email: site.email,

    address: {
      "@type": "PostalAddress",
      streetAddress: site.address.street,
      postalCode: site.address.postalCode,
      addressLocality: site.address.city,
      addressRegion: site.address.region,
      addressCountry: site.address.country,
    },

    /*
     * As coordenadas são o que faz o consultório aparecer no mapa e nas
     * pesquisas "perto de mim". Sem elas o Google tenta adivinhar a partir da
     * morada, e engana-se em prédios de escritórios.
     */
    geo: {
      "@type": "GeoCoordinates",
      latitude: site.coordinates.latitude,
      longitude: site.coordinates.longitude,
    },

    openingHoursSpecification: site.openingHours.map((hours) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: `https://schema.org/${SCHEMA_WEEKDAY[hours.dayOfWeek - 1]}`,
      opens: hours.opens,
      closes: hours.closes,
    })),

    medicalSpecialty: "Physiotherapy",

    /*
     * Só o nome e a função. Ver a nota do topo sobre `hasCredential`: as
     * qualificações em `content/credentials.ts` ainda são de exemplo.
     */
    founder: {
      "@type": "Person",
      name: site.practitionerName,
      jobTitle: locale === "pt" ? "Fisioterapeuta" : "Physiotherapist",
    },

    availableService: SERVICES.map((service) => ({
      "@type": "MedicalTherapy",
      name: tServices(`${service.id}.title`),
      description: tServices(`${service.id}.description`),
    })),

    /*
     * `potentialAction` diz ao Google que existe uma forma de marcar consulta,
     * e é o que pode render um botão "Marcar" diretamente nos resultados.
     */
    potentialAction: {
      "@type": "ReserveAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: absoluteUrl(getPathname({ href: "/agendamento", locale })),
        actionPlatform: [
          "https://schema.org/DesktopWebPlatform",
          "https://schema.org/MobileWebPlatform",
        ],
      },
      result: { "@type": "Reservation", name: t("title") },
    },

    ...(socialProfiles.length > 0 ? { sameAs: socialProfiles } : {}),
  };
}

/**
 * Migalhas de pão para as páginas interiores.
 *
 * Não têm componente visual no site. Existem para o Google substituir o URL
 * cru no resultado de pesquisa por "fisiogolf.pt › Marcar consulta", que é
 * mais legível e mede-se em taxa de cliques.
 */
export function breadcrumbsJsonLd(
  items: Array<{ name: string; path: string }>,
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}
