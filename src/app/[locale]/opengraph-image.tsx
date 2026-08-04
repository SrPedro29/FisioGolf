import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";

import { site } from "@/content/site";
import { isLocale, locales } from "@/i18n/routing";
import { THEMES, DEFAULT_THEME } from "@/lib/theme/palettes";

/**
 * IMAGEM OPEN GRAPH, gerada no build.
 *
 * É o cartão que aparece quando alguém partilha o link no WhatsApp, no
 * Facebook ou no LinkedIn — e num consultório é assim que a maioria das
 * recomendações circula: um doente satisfeito manda o link a um colega de
 * clube. Sem imagem, o cartão sai cinzento e com o domínio cru, o que parece
 * spam.
 *
 * PORQUE GERADA E NÃO UM FICHEIRO PNG
 *
 *   1. Existe nos DOIS idiomas sem manter duas imagens sincronizadas à mão;
 *   2. lê as cores da paleta ativa — trocar de tema atualiza o cartão;
 *   3. mudar o nome do consultório em `site.ts` chega para a imagem mudar.
 *
 * Corre no build (a rota é estática), por isso não custa nada em runtime.
 *
 * ⚠️ Sem fontes personalizadas de propósito. Carregá-las exigiria ler ficheiros
 * `.ttf` do disco no build; as fontes do sistema do runtime bastam para um
 * cartão que ninguém inspeciona ao pixel. Se um dia isto tiver de ficar
 * tipograficamente exato, é aqui que se passa a carregar o Fraunces.
 */

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/* Sem isto, o Next gera a imagem em runtime na primeira visita a cada idioma. */
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

/**
 * Existe só para o texto alternativo poder ser traduzido.
 *
 * O `export const alt = "..."` do Next é uma constante estática — a mesma para
 * todos os idiomas. `generateImageMetadata` recebe os `params`, o que permite
 * devolver a descrição na língua da página. Devolvemos sempre UMA imagem; a
 * função suporta várias, mas não é isso que queremos aqui.
 */
export async function generateImageMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({
    locale: isLocale(locale) ? locale : "pt",
    namespace: "metadata",
  });

  return [{ id: "default", alt: t("ogImageAlt"), size, contentType }];
}

export default async function OpengraphImage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const safeLocale = isLocale(locale) ? locale : "pt";

  const t = await getTranslations({ locale: safeLocale, namespace: "metadata" });
  const colors = THEMES[DEFAULT_THEME].colors;

  /*
   * O título de metadata traz um sufixo depois de "|" que é útil no separador
   * do browser mas ruído numa imagem. Fica só a promessa.
   */
  const [headline] = t("title").split("|");

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: colors.primary,
        color: colors.primaryForeground,
        padding: "72px 80px",
        fontFamily: "sans-serif",
      }}
    >
      {/* Barra de acento no topo: a assinatura visual da marca. */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: 12,
          background: colors.accent,
        }}
      />

      <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
        <div
          style={{
            display: "flex",
            fontSize: 24,
            letterSpacing: 4,
            textTransform: "uppercase",
            color: colors.accent,
          }}
        >
          {site.clinicName}
        </div>

        <div style={{ display: "flex", fontSize: 68, lineHeight: 1.15, fontWeight: 700 }}>
          {headline.trim()}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 20,
          fontSize: 28,
          /* Sem `opacity`: o satori não a aplica de forma fiável a texto. */
          color: colors.accent,
        }}
      >
        <span>{site.address.city}</span>
        <span>·</span>
        <span>{site.phoneDisplay}</span>
      </div>
    </div>,
    size,
  );
}
