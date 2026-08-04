import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";

import { ThemeLabGate } from "@/components/dev/theme-lab-gate";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { ThemeStyles } from "@/components/theme/theme-styles";
import { Toaster } from "@/components/ui/toaster";
import { htmlLang, isLocale, locales } from "@/i18n/routing";
import { env } from "@/lib/env";
import { isIndexable } from "@/lib/seo/indexable";
import { fontVariables } from "@/lib/theme/fonts";
import { DEFAULT_THEME } from "@/lib/theme/palettes";
import { ThemeProvider } from "@/lib/theme/theme-provider";

interface LocaleParams {
  params: Promise<{ locale: string }>;
}

/**
 * Diz ao Next quais os idiomas a pré-renderizar no build. Sem isto, cada
 * pedido seria renderizado dinamicamente e perderíamos a landing estática —
 * exatamente o que dá o tempo de resposta baixo que a página precisa.
 */
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};

  const t = await getTranslations({ locale, namespace: "metadata" });

  return {
    metadataBase: new URL(env.NEXT_PUBLIC_SITE_URL),
    title: {
      default: t("title"),
      template: t("titleTemplate"),
    },
    description: t("description"),

    /*
     * hreflang: diz ao Google que estas páginas são o mesmo conteúdo em
     * idiomas diferentes, em vez de conteúdo duplicado. `x-default` indica
     * qual servir a quem não corresponde a nenhum idioma listado.
     */
    alternates: {
      canonical: locale === "pt" ? "/" : `/${locale}`,
      languages: {
        "pt-PT": "/",
        "en-GB": "/en",
        "x-default": "/",
      },
    },

    openGraph: {
      type: "website",
      locale: htmlLang[locale].replace("-", "_"),
      siteName: t("titleTemplate").replace("%s | ", ""),
      title: t("title"),
      description: t("description"),
      /*
       * A imagem NÃO é declarada aqui. O ficheiro `opengraph-image.tsx` ao lado
       * deste layout é detetado por convenção e o Next injeta as tags
       * `og:image` — com URL absoluto, dimensões, tipo e o texto alternativo
       * traduzido que vem do `generateImageMetadata`. Declará-la à mão daria
       * duas tags a competir.
       */
    },

    /*
     * `summary_large_image` produz o cartão grande em vez da miniatura ao lado
     * do texto. Com uma imagem de 1200×630 desenhada para ser lida, a miniatura
     * desperdiça-a.
     */
    twitter: {
      card: "summary_large_image",
      title: t("title"),
      description: t("description"),
    },

    robots: {
      /*
       * Mesma decisão do `robots.txt`, vinda da mesma função — se divergissem, o
       * ficheiro diria uma coisa e a meta tag outra, e o Google escolheria a
       * mais restritiva sem avisar ninguém.
       */
      index: isIndexable(),
      follow: true,
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: LocaleParams & { children: ReactNode }) {
  const { locale } = await params;

  /* Um idioma desconhecido (`/de/...`) devolve 404 em vez de página vazia. */
  if (!isLocale(locale)) notFound();

  /* Habilita renderização estática nas páginas filhas deste layout. */
  setRequestLocale(locale);

  return (
    <html
      lang={htmlLang[locale]}
      data-theme={DEFAULT_THEME}
      className={fontVariables}
      /*
       * O script anti-flash altera `data-theme` e estilos inline no <html>
       * antes de o React hidratar. Sem isto, o React avisaria de diferença
       * entre servidor e cliente — um aviso correto mas, aqui, esperado.
       */
      suppressHydrationWarning
    >
      <body className="flex min-h-svh flex-col">
        {/*
          Primeiro elemento do body, de propósito: o CSS das paletas e o script
          de tema correm antes de o browser pintar qualquer conteúdo abaixo.
        */}
        <ThemeStyles />

        <NextIntlClientProvider>
          <ThemeProvider>
            <SkipLink locale={locale} />
            <Header />
            {children}
            <Footer locale={locale} />
            <Toaster />
            {/* A condição vive dentro da porta — ver `theme-lab-gate.tsx`. */}
            <ThemeLabGate />
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

/**
 * Link de salto — WCAG 2.4.1 (Bypass Blocks).
 *
 * Invisível até receber foco por teclado. Permite a quem navega com Tab pular
 * o menu e ir direto ao conteúdo, em vez de percorrer a navegação inteira em
 * cada página.
 */
async function SkipLink({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "nav" });
  return (
    <a
      href="#conteudo"
      className="sr-only-focusable bg-primary text-primary-foreground shadow-lifted top-4 left-4 z-50 rounded-lg px-4 py-2 text-sm font-medium"
    >
      {t("skipToContent")}
    </a>
  );
}
