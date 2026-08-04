import { Heading, Section, Text } from "@react-email/components";

import { EmailLayout, emailTheme } from "./shared";

/**
 * Emails para o DOENTE: pedido recebido, confirmado e recusado.
 *
 * UM TEMPLATE, TRÊS ESTADOS — E TODO O TEXTO VEM DE FORA
 *
 * Os três emails partilham a mesma estrutura: saudação, bloco com a data, aviso
 * de estado, instruções para alterar, despedida. Só muda o texto e a cor do
 * aviso. Três ficheiros quase idênticos divergiriam à primeira correção feita
 * num só.
 *
 * Nenhuma frase está escrita aqui. Todas chegam por `strings`, já traduzidas
 * para o idioma em que o visitante navegou — ao contrário do email para o
 * fisioterapeuta, que é sempre português porque é ferramenta de trabalho dele.
 *
 * Foi uma lacuna real: durante a Fase 3, um golfista inglês que marcasse em
 * /en/booking recebia o recibo em português.
 */

export type BookingEmailVariant = "receipt" | "confirmed" | "declined";

/** Cores do bloco de aviso, por estado. Não vêm dos tokens — ver `shared.tsx`. */
const NOTICE_STYLES: Record<BookingEmailVariant, { bg: string; border: string; text: string }> = {
  /* Âmbar: atenção, ação pendente. */
  receipt: { bg: "#FFF7E6", border: "#E8C36A", text: "#6B4E00" },
  /* Verde: está tudo bem. */
  confirmed: { bg: "#ECF7F1", border: "#8FC7AC", text: "#0F5136" },
  /* Cinza e não vermelho: uma recusa não é um erro do doente, e pintá-la de
     vermelho faria parecer que alguma coisa correu mal por culpa dele. */
  declined: { bg: "#F2F2F0", border: "#CFCFC9", text: "#3A3A36" },
};

export interface BookingPatientStrings {
  preview: string;
  heading: string;
  greeting: string;
  referenceLabel: string;
  noticeTitle?: string;
  noticeBody: string;
  changeInstructions: string;
  signOff: string;
  footer: string;
}

export function BookingPatientEmail({
  variant,
  strings,
  whenLabel,
  service,
  clinicName,
  clinicAddress,
  practitionerName,
  lang,
}: {
  variant: BookingEmailVariant;
  strings: BookingPatientStrings;
  whenLabel: string;
  service: string;
  clinicName: string;
  clinicAddress: string;
  practitionerName: string;
  /** Código BCP 47 do idioma do doente, para o `lang` do documento. */
  lang: string;
}) {
  const notice = NOTICE_STYLES[variant];

  return (
    <EmailLayout preview={strings.preview} footer={strings.footer} lang={lang}>
      <Heading as="h1" style={{ color: emailTheme.primary, fontSize: "22px", margin: "0 0 16px" }}>
        {strings.heading}
      </Heading>

      <Text
        style={{ color: emailTheme.text, fontSize: "15px", lineHeight: "1.6", margin: "0 0 20px" }}
      >
        {strings.greeting}
      </Text>

      {/* --- Bloco da consulta ------------------------------------------- */}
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
            /*
             * Num email de recusa, a data continua a aparecer — o doente precisa
             * de saber a QUAL pedido nos referimos — mas riscada, para não
             * restar dúvida de que não vai acontecer.
             */
            textDecoration: variant === "declined" ? "line-through" : "none",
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
          {strings.referenceLabel}
        </Text>
      </Section>

      {/* --- Aviso de estado --------------------------------------------- */}
      <Section
        style={{
          backgroundColor: notice.bg,
          border: `1px solid ${notice.border}`,
          borderRadius: "8px",
          marginBottom: "20px",
          padding: "14px 16px",
        }}
      >
        {strings.noticeTitle && (
          <Text
            style={{ color: notice.text, fontSize: "14px", fontWeight: 600, margin: "0 0 6px" }}
          >
            {strings.noticeTitle}
          </Text>
        )}
        <Text style={{ color: notice.text, fontSize: "14px", lineHeight: "1.5", margin: 0 }}>
          {strings.noticeBody}
        </Text>
      </Section>

      <Text
        style={{ color: emailTheme.text, fontSize: "15px", lineHeight: "1.6", margin: "0 0 20px" }}
      >
        {strings.changeInstructions}
      </Text>

      <Text style={{ color: emailTheme.text, fontSize: "15px", lineHeight: "1.6", margin: 0 }}>
        {strings.signOff}
        <br />
        {practitionerName}
      </Text>
    </EmailLayout>
  );
}

export default BookingPatientEmail;
