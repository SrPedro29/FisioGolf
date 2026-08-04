import { Button, Heading, Link, Section, Text } from "@react-email/components";

import { site } from "@/content/site";

import { DetailRow, EmailLayout, emailTheme } from "./shared";

/**
 * Email para o FISIOTERAPEUTA quando alguém pede marcação.
 *
 * O objetivo é ser acionável em dez segundos a partir do telemóvel: quando é,
 * quem é, e o que fazer a seguir. O `replyTo` do envio aponta para o doente,
 * pelo que "Responder" escreve diretamente para ele.
 *
 * O aviso de que a marcação está PENDENTE aparece no topo e destacado, porque é
 * a informação que muda o comportamento: sem confirmação explícita, o doente
 * ainda não sabe se pode contar com a consulta.
 */
export function BookingNotificationEmail({
  name,
  email,
  phone,
  service,
  notes,
  whenLabel,
  reference,
  manageUrl,
}: {
  name: string;
  email: string;
  phone: string;
  service: string;
  notes?: string;
  /** Data e hora já formatadas no fuso do consultório. */
  whenLabel: string;
  reference: string;
  /** Link assinado para a página de confirmar/recusar. */
  manageUrl: string;
}) {
  return (
    <EmailLayout
      preview={`Pedido de marcação — ${name}, ${whenLabel}`}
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
        Novo pedido de marcação
      </Text>

      <Heading as="h1" style={{ color: emailTheme.primary, fontSize: "22px", margin: "0 0 8px" }}>
        {whenLabel}
      </Heading>

      <Text style={{ color: emailTheme.muted, fontSize: "13px", margin: "0 0 24px" }}>
        Referência {reference}
      </Text>

      {/*
        Ação principal, logo no topo.

        A primeira versão dizia "mude o estado do evento para «Confirmado»" — uma
        instrução que NÃO é executável: a interface do Google Calendar não expõe
        controlo para alterar o `status` de um evento sem convidados. O botão
        abaixo faz o que aquela frase prometia: confirma o evento E avisa o
        doente, num clique.
      */}
      <Section
        style={{
          backgroundColor: "#FFF7E6",
          border: "1px solid #E8C36A",
          borderRadius: "8px",
          marginBottom: "24px",
          padding: "16px",
        }}
      >
        <Text style={{ color: "#6B4E00", fontSize: "14px", lineHeight: "1.5", margin: "0 0 14px" }}>
          O horário já está reservado no calendário, mas o pedido está{" "}
          <strong>por confirmar</strong> e o doente foi avisado disso.
        </Text>

        {/*
          Um botão só, e não dois. Confirmar e recusar são ações irreversíveis
          numa agenda real; um clique acidental no telemóvel não deve decidir
          nada. O link leva a uma página onde a escolha é feita com os detalhes
          à vista — o que também protege contra scanners de email que abrem
          links automaticamente.
        */}
        <Button
          href={manageUrl}
          style={{
            backgroundColor: "#0F3D2E",
            borderRadius: "8px",
            color: "#FAF8F3",
            display: "inline-block",
            fontSize: "15px",
            fontWeight: 600,
            padding: "12px 24px",
            textDecoration: "none",
          }}
        >
          Confirmar ou recusar
        </Button>
      </Section>

      <DetailRow label="Nome" value={name} />
      <DetailRow label="Serviço" value={service} />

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
        <Link href={`tel:${phone}`} style={{ color: emailTheme.primary, fontSize: "15px" }}>
          {phone}
        </Link>
      </Section>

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

      {notes && (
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
            Notas do doente
          </Text>
          <Text
            style={{
              color: emailTheme.text,
              fontSize: "15px",
              lineHeight: "1.6",
              margin: 0,
              whiteSpace: "pre-wrap",
            }}
          >
            {notes}
          </Text>
        </Section>
      )}
    </EmailLayout>
  );
}

export default BookingNotificationEmail;
