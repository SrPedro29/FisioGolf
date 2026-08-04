import { Heading, Section, Text } from "@react-email/components";

import { EmailLayout, emailTheme } from "./shared";

/**
 * Confirmação enviada ao VISITANTE.
 *
 * Serve dois propósitos: confirma que a mensagem não se perdeu, e devolve uma
 * cópia do que escreveu — útil quando alguém descreve sintomas em detalhe e
 * quer recordar o que disse.
 *
 * ⚠️ VETOR DE ABUSO ASSUMIDO
 *
 * Este email é enviado para um endereço fornecido pelo próprio formulário. Isso
 * significa que alguém pode submeter o endereço de outra pessoa e fazer com que
 * ela receba correio nosso — uma forma fraca de amplificação de email.
 *
 * A mitigação é o rate limit (3 por 10 minutos por IP): o ganho para um
 * atacante é baixo e o custo de escala é alto. Se algum dia isto for abusado, a
 * resposta é exigir confirmação por duplo opt-in antes de enviar o recibo, ou
 * simplesmente deixar de o enviar. Registámos aqui a decisão para que quem vier
 * a seguir saiba que foi ponderada e não esquecida.
 */
/**
 * As frases vêm de fora, já traduzidas.
 *
 * O template não chama `useTranslations`: é renderizado fora do ciclo do React
 * no browser, dentro de uma função de servidor. Quem chama resolve as
 * traduções no idioma do VISITANTE e passa-as aqui — o mesmo padrão do email do
 * doente na marcação.
 */
export interface ContactReceiptStrings {
  preview: string;
  heading: string;
  greeting: string;
  body: string;
  urgent: string;
  copyLabel: string;
  signOff: string;
  footer: string;
}

export function ContactReceiptEmail({
  message,
  practitionerName,
  strings,
  lang,
}: {
  message: string;
  practitionerName: string;
  strings: ContactReceiptStrings;
  /** Código BCP 47 do idioma do visitante, para o `lang` do documento. */
  lang: string;
}) {
  return (
    <EmailLayout preview={strings.preview} footer={strings.footer} lang={lang}>
      <Heading as="h1" style={{ color: emailTheme.primary, fontSize: "22px", margin: "0 0 16px" }}>
        {strings.heading}
      </Heading>

      <Text
        style={{ color: emailTheme.text, fontSize: "15px", lineHeight: "1.6", margin: "0 0 16px" }}
      >
        {strings.greeting}
      </Text>

      <Text
        style={{ color: emailTheme.text, fontSize: "15px", lineHeight: "1.6", margin: "0 0 16px" }}
      >
        {strings.body}
      </Text>

      <Text
        style={{ color: emailTheme.text, fontSize: "15px", lineHeight: "1.6", margin: "0 0 24px" }}
      >
        {strings.urgent}
      </Text>

      <Section
        style={{
          backgroundColor: emailTheme.background,
          border: `1px solid ${emailTheme.border}`,
          borderRadius: "8px",
          padding: "16px",
        }}
      >
        <Text
          style={{
            color: emailTheme.muted,
            fontSize: "11px",
            fontWeight: 600,
            letterSpacing: "0.06em",
            margin: "0 0 8px",
            textTransform: "uppercase",
          }}
        >
          {strings.copyLabel}
        </Text>
        <Text
          style={{
            color: emailTheme.muted,
            fontSize: "14px",
            lineHeight: "1.6",
            margin: 0,
            whiteSpace: "pre-wrap",
          }}
        >
          {message}
        </Text>
      </Section>

      <Text
        style={{ color: emailTheme.text, fontSize: "15px", lineHeight: "1.6", margin: "24px 0 0" }}
      >
        {strings.signOff}
        <br />
        {practitionerName}
      </Text>
    </EmailLayout>
  );
}

export default ContactReceiptEmail;
