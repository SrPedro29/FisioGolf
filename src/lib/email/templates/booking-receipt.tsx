import { Heading, Section, Text } from "@react-email/components";

import { EmailLayout, emailTheme } from "./shared";

/**
 * Email para o DOENTE depois do pedido de marcação.
 *
 * A palavra mais importante deste email é "pedido", não "marcação". O evento
 * ainda não foi confirmado por ninguém, e prometer uma consulta que pode não
 * acontecer é pior do que não enviar email nenhum: alguém apareceria no
 * consultório à hora marcada sem ter lugar.
 *
 * Por isso o estado pendente aparece três vezes — no título, no bloco
 * destacado e na explicação do que acontece a seguir.
 */
export function BookingReceiptEmail({
  name,
  whenLabel,
  service,
  reference,
  clinicName,
  clinicAddress,
  clinicPhone,
  practitionerName,
}: {
  name: string;
  whenLabel: string;
  service: string;
  reference: string;
  clinicName: string;
  clinicAddress: string;
  clinicPhone: string;
  practitionerName: string;
}) {
  return (
    <EmailLayout preview={`Pedido recebido para ${whenLabel} — aguarda confirmação`}>
      <Heading as="h1" style={{ color: emailTheme.primary, fontSize: "22px", margin: "0 0 16px" }}>
        Recebi o seu pedido de marcação
      </Heading>

      <Text
        style={{ color: emailTheme.text, fontSize: "15px", lineHeight: "1.6", margin: "0 0 20px" }}
      >
        Olá {name}, obrigado. Deixo aqui os detalhes do que pediu.
      </Text>

      <Section
        style={{
          backgroundColor: emailTheme.background,
          border: `1px solid ${emailTheme.border}`,
          borderRadius: "8px",
          marginBottom: "20px",
          padding: "16px",
        }}
      >
        <Text
          style={{
            color: emailTheme.primary,
            fontSize: "18px",
            fontWeight: 600,
            margin: "0 0 6px",
          }}
        >
          {whenLabel}
        </Text>
        <Text style={{ color: emailTheme.text, fontSize: "14px", margin: "0 0 4px" }}>
          {service}
        </Text>
        <Text style={{ color: emailTheme.muted, fontSize: "13px", margin: 0 }}>
          {clinicName} · {clinicAddress}
        </Text>
        <Text style={{ color: emailTheme.muted, fontSize: "12px", margin: "10px 0 0" }}>
          Referência {reference}
        </Text>
      </Section>

      {/* O ponto central: isto ainda NÃO é uma marcação confirmada. */}
      <Section
        style={{
          backgroundColor: "#FFF7E6",
          border: "1px solid #E8C36A",
          borderRadius: "8px",
          marginBottom: "20px",
          padding: "14px 16px",
        }}
      >
        <Text style={{ color: "#6B4E00", fontSize: "14px", fontWeight: 600, margin: "0 0 6px" }}>
          Ainda falta a confirmação
        </Text>
        <Text style={{ color: "#6B4E00", fontSize: "14px", lineHeight: "1.5", margin: 0 }}>
          O horário ficou reservado, mas o pedido precisa de ser confirmado por mim. Envio-lhe uma
          resposta em breve — normalmente dentro de 24 horas em dias úteis.
          <strong> Aguarde essa confirmação antes de se deslocar.</strong>
        </Text>
      </Section>

      <Text
        style={{ color: emailTheme.text, fontSize: "15px", lineHeight: "1.6", margin: "0 0 20px" }}
      >
        Se precisar de alterar ou cancelar, responda a este email ou ligue para {clinicPhone},
        indicando a referência acima.
      </Text>

      <Text style={{ color: emailTheme.text, fontSize: "15px", lineHeight: "1.6", margin: 0 }}>
        Até breve,
        <br />
        {practitionerName}
      </Text>
    </EmailLayout>
  );
}

export default BookingReceiptEmail;
