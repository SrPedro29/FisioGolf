import { Body, Container, Head, Hr, Html, Preview, Section, Text } from "@react-email/components";
import type { ReactNode } from "react";

/**
 * Base partilhada pelos templates de email.
 *
 * PORQUE NÃO USAR OS TOKENS DO TEMA AQUI
 *
 * Os clientes de email não suportam variáveis CSS. O Outlook não suporta sequer
 * grande parte do CSS moderno. Estes templates usam estilos inline com valores
 * literais — é a única coisa que funciona de forma consistente, e é por isso que
 * as cores estão escritas à mão em vez de virem de `palettes.ts`.
 *
 * Consequência: mudar a paleta do site NÃO muda os emails. É uma duplicação
 * assumida. A alternativa seria gerar CSS inline a partir dos tokens, o que
 * acrescenta complexidade para sincronizar duas coisas que quase nunca mudam.
 */

export const emailTheme = {
  primary: "#0F3D2E",
  accent: "#8A6B0F",
  text: "#14181A",
  muted: "#55605C",
  border: "#E2DACD",
  background: "#FAF8F3",
  surface: "#FFFFFF",
} as const;

const fontStack =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export function EmailLayout({
  preview,
  footer,
  lang = "pt",
  children,
}: {
  /**
   * Texto de pré-visualização: o excerto que a caixa de entrada mostra a seguir
   * ao assunto. Sem ele, os clientes mostram as primeiras palavras do corpo, que
   * costumam ser um cabeçalho inútil.
   */
  preview: string;
  /**
   * Rodapé, já traduzido.
   *
   * Era texto fixo em português — e como este layout envolve TODOS os emails,
   * um doente inglês recebia a mensagem inteira em inglês com uma última linha
   * em português. Passou despercebido porque o rodapé é a parte que ninguém lê
   * ao rever uma tradução.
   */
  footer: string;
  /**
   * Idioma do documento.
   *
   * Não é decoração: os clientes de email usam-no para escolher a pronúncia em
   * leitores de ecrã e para decidir se oferecem tradução automática. Estava
   * fixo em `pt`, o que fazia um email inglês declarar-se português.
   */
  lang?: string;
  children: ReactNode;
}) {
  return (
    <Html lang={lang}>
      <Head />
      <Preview>{preview}</Preview>
      <Body
        style={{
          backgroundColor: emailTheme.background,
          fontFamily: fontStack,
          margin: 0,
          padding: "24px 0",
        }}
      >
        <Container
          style={{
            backgroundColor: emailTheme.surface,
            border: `1px solid ${emailTheme.border}`,
            borderRadius: "12px",
            margin: "0 auto",
            maxWidth: "560px",
            padding: "32px",
          }}
        >
          {children}

          <Hr style={{ borderColor: emailTheme.border, margin: "28px 0 16px" }} />
          <Text style={{ color: emailTheme.muted, fontSize: "12px", margin: 0 }}>{footer}</Text>
        </Container>
      </Body>
    </Html>
  );
}

/** Linha rótulo/valor, usada na notificação ao fisioterapeuta. */
export function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <Section style={{ marginBottom: "12px" }}>
      <Text
        style={{
          color: emailTheme.muted,
          fontSize: "11px",
          fontWeight: 600,
          letterSpacing: "0.06em",
          margin: "0 0 2px",
          textTransform: "uppercase",
        }}
      >
        {label}
      </Text>
      <Text style={{ color: emailTheme.text, fontSize: "15px", margin: 0 }}>{value}</Text>
    </Section>
  );
}
