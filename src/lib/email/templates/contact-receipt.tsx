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
export function ContactReceiptEmail({
  name,
  message,
  practitionerName,
  clinicPhone,
}: {
  name: string;
  message: string;
  practitionerName: string;
  clinicPhone: string;
}) {
  return (
    <EmailLayout preview="Recebi a sua mensagem — respondo em breve.">
      <Heading as="h1" style={{ color: emailTheme.primary, fontSize: "22px", margin: "0 0 16px" }}>
        Recebi a sua mensagem
      </Heading>

      <Text
        style={{ color: emailTheme.text, fontSize: "15px", lineHeight: "1.6", margin: "0 0 16px" }}
      >
        Olá {name},
      </Text>

      <Text
        style={{ color: emailTheme.text, fontSize: "15px", lineHeight: "1.6", margin: "0 0 16px" }}
      >
        Obrigado pelo contacto. Vou ler com atenção e responder-lhe pessoalmente, normalmente dentro
        de 24 horas em dias úteis.
      </Text>

      <Text
        style={{ color: emailTheme.text, fontSize: "15px", lineHeight: "1.6", margin: "0 0 24px" }}
      >
        Se for urgente, pode ligar diretamente para {clinicPhone}.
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
          Cópia da sua mensagem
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
        Com os melhores cumprimentos,
        <br />
        {practitionerName}
      </Text>
    </EmailLayout>
  );
}

export default ContactReceiptEmail;
