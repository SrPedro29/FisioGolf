import { Calendar, Home, Phone } from "lucide-react";
import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { getTranslations } from "next-intl/server";

import { ThemeStyles } from "@/components/theme/theme-styles";
import { buttonVariants } from "@/components/ui/button";
import { site } from "@/content/site";
import { getPathname } from "@/i18n/navigation";
import { defaultLocale, htmlLang, isLocale, type Locale } from "@/i18n/routing";
import { fontVariables } from "@/lib/theme/fonts";
import { DEFAULT_THEME } from "@/lib/theme/palettes";

import "./globals.css";

/**
 * 404 GLOBAL.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * PORQUE ESTA PÁGINA ESCREVE O SEU PRÓPRIO <html>
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * `global-not-found` corre ANTES do encaminhamento por segmentos, o que é
 * precisamente o que a torna capaz de apanhar endereços que não correspondem a
 * rota nenhuma. O preço é não haver layout acima dela: nem `[locale]/layout`,
 * nem Header, nem Footer, nem `NextIntlClientProvider`.
 *
 * Tudo o que a página precisa tem de vir daqui — o documento, o CSS global, as
 * fontes e o tema. Ver a nota em `next.config.ts` sobre porque não foi possível
 * usar um `not-found.tsx` normal.
 *
 * O QUE SE PERDE, E PORQUE NÃO É GRAVE
 *
 * Sem Header nem Footer, não há navegação global. Por isso os três caminhos que
 * interessam estão no corpo da página: início, marcação e telefone. Quem chega
 * a uma 404 raramente quer explorar um menu — quer resolver o que veio fazer, e
 * com dores é provável que prefira ligar.
 */

/**
 * Idioma, sem `params`.
 *
 * Esta página não recebe parâmetros de rota, por isso o idioma vem por duas
 * vias, pela ordem em que são fiáveis:
 *
 *   1. o cookie `NEXT_LOCALE`, escrito pelo proxy do next-intl — reflete a
 *      escolha explícita de quem já navegou no site;
 *   2. o `Accept-Language` do browser, para uma primeira visita.
 *
 * Sem nenhum dos dois, português: é o mercado primário.
 */
async function resolveLocale(): Promise<Locale> {
  const cookieLocale = (await cookies()).get("NEXT_LOCALE")?.value;
  if (isLocale(cookieLocale)) return cookieLocale;

  const accept = (await headers()).get("accept-language") ?? "";
  /*
   * Só o primeiro idioma da lista, e só o código base ("en-GB" -> "en"). Não
   * vale a pena interpretar pesos de qualidade para escolher entre duas
   * línguas.
   */
  const preferred = accept.split(",")[0]?.trim().split("-")[0]?.toLowerCase();
  return isLocale(preferred) ? preferred : defaultLocale;
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await resolveLocale();
  const t = await getTranslations({ locale, namespace: "notFound" });

  return {
    title: t("title"),
    /* Uma página de erro nunca deve ser indexada nem passar autoridade. */
    robots: { index: false, follow: false },
  };
}

export default async function GlobalNotFound() {
  const locale = await resolveLocale();
  const t = await getTranslations({ locale, namespace: "notFound" });
  const tNav = await getTranslations({ locale, namespace: "nav" });

  /*
   * Links normais, e não o `Link` do next-intl: sem o contexto do next-intl a
   * versão com consciência de idioma não tem de onde tirar o idioma. O
   * `getPathname` faz o mesmo cálculo de forma explícita, e uma 404 não precisa
   * de navegação por cliente.
   */
  const homeHref = getPathname({ href: "/", locale });
  const bookingHref = getPathname({ href: "/agendamento", locale });

  return (
    <html lang={htmlLang[locale]} data-theme={DEFAULT_THEME} className={fontVariables}>
      <body className="flex min-h-svh flex-col">
        <ThemeStyles />

        <main className="container-page flex flex-1 flex-col justify-center py-24">
          <div className="mx-auto max-w-xl text-center">
            {/*
              O "404" é decorativo: a informação está no <h1> a seguir.
              Anunciá-lo faria um leitor de ecrã ler "quatro zero quatro" antes
              da frase que explica o que aconteceu.
            */}
            <p
              aria-hidden="true"
              className="font-display text-muted-foreground/40 text-7xl font-semibold sm:text-8xl"
            >
              {t("code")}
            </p>

            <h1 className="text-primary mt-4 text-3xl font-semibold sm:text-4xl">{t("title")}</h1>
            <p className="text-muted-foreground mt-4 leading-relaxed">{t("body")}</p>

            <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a href={homeHref} className={buttonVariants({ variant: "primary" })}>
                <Home aria-hidden="true" className="size-4" />
                {t("back")}
              </a>
              <a href={bookingHref} className={buttonVariants({ variant: "outline" })}>
                <Calendar aria-hidden="true" className="size-4" />
                {tNav("booking")}
              </a>
            </div>

            <p className="mt-8 text-sm">
              <a
                href={`tel:${site.phone}`}
                className="text-muted-foreground hover:text-foreground inline-flex items-center gap-2 transition-colors"
              >
                <Phone aria-hidden="true" className="size-3.5" />
                {site.phoneDisplay}
              </a>
            </p>
          </div>
        </main>
      </body>
    </html>
  );
}
