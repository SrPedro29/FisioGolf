import { Heading, Link, Section, Text } from "@react-email/components";

import { site } from "@/content/site";

import { DetailRow, EmailLayout, emailTheme } from "./shared";

/**
 * Email para o FISIOTERAPEUTA quando alguém submete o formulário.
 *
 * Prioridade do desenho: ser respondível a partir do telemóvel em dez segundos.
 * O contacto vem primeiro, a mensagem a seguir, e o `replyTo` do envio aponta
 * para o visitante — responder é carregar em "Responder", sem copiar endereços.
 */
export function ContactNotificationEmail({
  name,
  email,
  phone,
  subject,
  message,
  submittedAt,
}: {
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
  /** Já formatado no fuso do consultório pelo remetente. */
  submittedAt: string;
}) {
  return (
    <EmailLayout
      preview={`${name}: ${subject ?? message.slice(0, 80)}`}
      /* Ferramenta de trabalho do fisioterapeuta: sempre em português. */
      footer={`Enviado automaticamente pelo site ${site.clinicName}.`}
    >
      <Text
        style={{
          color: emailTheme.accent,
          fontSize: "11px",
          fontWeight: 700,
          letterSpacing: "0.08em",
          margin: "0 0 8px",
          textTransform: "uppercase",
        }}
      >
        Novo contacto pelo site
      </Text>

      <Heading as="h1" style={{ color: emailTheme.primary, fontSize: "22px", margin: "0 0 24px" }}>
        {subject ?? "Pedido de contacto"}
      </Heading>

      <DetailRow label="Nome" value={name} />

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
          Email
        </Text>
        <Link href={`mailto:${email}`} style={{ color: emailTheme.primary, fontSize: "15px" }}>
          {email}
        </Link>
      </Section>

      {phone && (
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
            Telefone
          </Text>
          {/*
            `tel:` com o número tal como foi escrito. Não normalizamos para
            E.164 porque o campo é livre e uma normalização errada produz um
            link que liga para o sítio errado — pior que não ter link.
          */}
          <Link href={`tel:${phone}`} style={{ color: emailTheme.primary, fontSize: "15px" }}>
            {phone}
          </Link>
        </Section>
      )}

      <DetailRow label="Recebido" value={submittedAt} />

      <Section
        style={{
          backgroundColor: emailTheme.background,
          border: `1px solid ${emailTheme.border}`,
          borderRadius: "8px",
          marginTop: "20px",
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
          Mensagem
        </Text>
        {/*
          `whiteSpace: pre-wrap` preserva os parágrafos que a pessoa escreveu.
          Sem isto o texto colapsa num bloco só e perde-se a estrutura — que,
          numa descrição de sintomas, costuma ser cronológica e importa.
        */}
        <Text
          style={{
            color: emailTheme.text,
            fontSize: "15px",
            lineHeight: "1.6",
            margin: 0,
            whiteSpace: "pre-wrap",
          }}
        >
          {message}
        </Text>
      </Section>
    </EmailLayout>
  );
}

export default ContactNotificationEmail;
