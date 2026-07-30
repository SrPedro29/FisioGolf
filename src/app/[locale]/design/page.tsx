import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";

import { PreviewForm } from "@/components/dev/preview-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card";
import { Section } from "@/components/ui/section";
import { isLocale, locales } from "@/i18n/routing";
import { COLOR_TOKENS, colorVarName } from "@/lib/theme/palettes";

interface PageProps {
  params: Promise<{ locale: string }>;
}

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};

  const t = await getTranslations({ locale, namespace: "preview" });
  return {
    title: t("badge"),
    /* Página interna de trabalho: nunca deve aparecer em resultados de busca. */
    robots: { index: false, follow: false },
  };
}

/**
 * /design — referência do sistema de design.
 *
 * Saiu da homepage na Fase 1, agora que existem secções reais. Continua útil
 * como sítio único para ver todos os estados de todos os primitivos ao mudar de
 * paleta: é mais rápido validar aqui do que percorrer a landing à procura de um
 * botão em estado de erro.
 *
 * Marcada `noindex, nofollow` — não é conteúdo para o público.
 */
export default async function DesignPage({ params }: PageProps) {
  const { locale } = await params;
  if (isLocale(locale)) setRequestLocale(locale);

  const p = await getTranslations({ locale, namespace: "preview" });

  return (
    <main id="conteudo" className="flex-1">
      <Section>
        <p className="bg-accent text-accent-foreground mb-3 inline-flex rounded-full px-3 py-1 text-xs font-semibold">
          {p("badge")}
        </p>
        <h1 className="text-foreground text-3xl font-semibold">{p("title")}</h1>
        <p className="text-muted-foreground mt-3 max-w-2xl">{p("intro")}</p>

        {/* --- Tipografia --------------------------------------------- */}
        <Block title={p("typography")}>
          <div className="space-y-4">
            <p className="font-display text-primary text-5xl font-semibold">Aa Bb Cc 18</p>
            <p className="font-display text-foreground text-2xl">
              Fisioterapia orientada ao gesto do golfe
            </p>
            <p className="text-foreground max-w-2xl text-base">
              Corpo de texto. A rotação do tronco no backswing exige mobilidade da coluna torácica e
              estabilidade da lombar — quando uma falha, a outra compensa.
            </p>
            <p className="text-muted-foreground max-w-2xl text-sm">
              Texto secundário, usado em legendas, notas e metadados.
            </p>
          </div>
        </Block>

        {/* --- Botões ------------------------------------------------- */}
        <Block title={p("buttons")}>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary">Marcar consulta</Button>
            <Button variant="accent">Ver horários</Button>
            <Button variant="outline">Saber mais</Button>
            <Button variant="ghost">Cancelar</Button>
            <Button variant="link">Política de privacidade</Button>
            <Button variant="destructive">Anular marcação</Button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button loading loadingLabel={p("loading")}>
              {p("loading")}
            </Button>
            <Button disabled>{p("disabled")}</Button>
            <Button size="sm">Pequeno</Button>
            <Button size="lg">Grande</Button>
          </div>
        </Block>

        {/* --- Superfícies -------------------------------------------- */}
        <Block title={p("surfaces")}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Card as="article" interactive>
              <CardContent>
                <p className="text-accent text-xs font-semibold tracking-wider uppercase">
                  {p("cardMeta")}
                </p>
                <CardTitle className="mt-2">{p("cardTitle")}</CardTitle>
                <CardDescription className="mt-2">{p("cardBody")}</CardDescription>
              </CardContent>
            </Card>

            <Card as="article">
              <CardContent>
                <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
                  Estático
                </p>
                <CardTitle className="mt-2">Cartão sem interação</CardTitle>
                <CardDescription className="mt-2">
                  Sem resposta ao hover, porque não é clicável. Um cartão que reage sem levar a
                  nenhum sítio é uma promessa falsa.
                </CardDescription>
              </CardContent>
            </Card>

            <div className="border-border bg-muted rounded-xl border p-6">
              <p className="text-foreground text-sm font-medium">Bloco muted</p>
              <p className="text-muted-foreground mt-2 text-sm">
                Fundo alternativo para criar ritmo entre secções sem introduzir uma cor nova.
              </p>
            </div>
          </div>
        </Block>

        {/* --- Formulários -------------------------------------------- */}
        <Block title={p("forms")}>
          <PreviewForm />
        </Block>

        {/* --- Tokens de cor ------------------------------------------ */}
        <Block title={p("swatches")}>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {COLOR_TOKENS.map((token) => (
              <li
                key={token}
                className="border-border bg-surface overflow-hidden rounded-lg border"
              >
                {/*
                  Referência direta à variável CSS da paleta ativa: o swatch
                  acompanha o tema sem uma linha de JavaScript — o mesmo
                  mecanismo que serve todos os componentes.
                */}
                <div
                  className="border-border h-14 w-full border-b"
                  style={{ background: `var(${colorVarName(token)})` }}
                />
                <p className="text-muted-foreground truncate px-2.5 py-2 font-mono text-[11px]">
                  {token}
                </p>
              </li>
            ))}
          </ul>
        </Block>
      </Section>
    </main>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-border mt-12 border-t pt-8">
      <h2 className="text-muted-foreground mb-5 text-xs font-semibold tracking-widest uppercase">
        {title}
      </h2>
      {children}
    </div>
  );
}
