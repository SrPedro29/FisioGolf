import { site } from "@/content/site";

/**
 * GERAÇÃO DE FICHEIRO iCalendar (.ics).
 *
 * PORQUE ISTO EXISTE, EM VEZ DE UM CONVITE DO GOOGLE
 *
 * Uma Service Account não pode adicionar participantes a um evento sem
 * "Domain-Wide Delegation", que exige Google Workspace e configuração de
 * administrador. Logo não há forma de convidar o doente para o nosso evento.
 *
 * O `.ics` resolve o problema por outro caminho, e melhor: o doente recebe um
 * anexo que o Google Calendar, o Apple Calendar e o Outlook sabem abrir, e o
 * evento passa a existir na agenda DELE, criado por ele. Nós decidimos
 * exatamente o que fica visível.
 *
 * O QUE NÃO VAI NO FICHEIRO — E É O PONTO
 *
 * Nada sobre a agenda do consultório: sem organizador, sem participantes, sem
 * o email do fisioterapeuta como convidante, sem id do calendário. Só o que o
 * doente precisa: quando, onde, quanto tempo, e como remarcar.
 *
 * RFC 5545 é a norma. Os detalhes abaixo que parecem estranhos — as linhas
 * dobradas aos 75 octetos, o CRLF obrigatório — vêm todos dela, e clientes de
 * calendário rejeitam ficheiros que não os respeitem.
 */

export interface IcsEventInput {
  /** Identificador único e estável. Usamos o id do evento do Google. */
  uid: string;
  /** Início e fim, em ISO 8601. */
  startIso: string;
  endIso: string;
  /** Título visível na agenda do doente. */
  summary: string;
  description: string;
  location: string;
}

/**
 * Escapa um valor de texto segundo o RFC 5545.
 *
 * Vírgulas e ponto-e-vírgulas separam campos na norma; se aparecerem no texto
 * sem escape, o cliente de calendário parte o valor ao meio. A barra invertida
 * tem de ser escapada primeiro, senão escaparíamos os escapes que acabámos de
 * inserir.
 */
function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/**
 * Formata um instante como UTC no formato compacto do iCalendar:
 * `20260805T100000Z`.
 *
 * Enviamos sempre em UTC (com o `Z` final) em vez de hora local com fuso.
 * Assim não é preciso incluir um bloco `VTIMEZONE` com as regras de mudança de
 * hora — que é onde os ficheiros .ics costumam falhar entre clientes.
 */
function toIcsUtc(iso: string): string {
  return new Date(iso)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

/**
 * Dobra linhas com mais de 75 octetos, como exige o RFC 5545.
 *
 * A continuação começa com um espaço. Contamos OCTETOS e não caracteres:
 * "ã" ocupa dois bytes em UTF-8, e uma dobra a meio de um caractere produziria
 * texto corrompido no calendário do doente.
 */
function foldLine(line: string): string {
  const encoder = new TextEncoder();
  if (encoder.encode(line).length <= 75) return line;

  const parts: string[] = [];
  let current = "";
  let currentBytes = 0;

  for (const char of line) {
    const charBytes = encoder.encode(char).length;
    /* 74 e não 75: a linha de continuação gasta um octeto com o espaço. */
    if (currentBytes + charBytes > 74) {
      parts.push(current);
      current = "";
      currentBytes = 0;
    }
    current += char;
    currentBytes += charBytes;
  }
  if (current) parts.push(current);

  return parts.join("\r\n ");
}

export function buildIcsEvent(input: IcsEventInput): string {
  const now = toIcsUtc(new Date().toISOString());

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    /* Identificação do produtor. Não revela nada — é um campo obrigatório. */
    "PRODID:-//FisioGolf//Agendamento//PT",
    /*
     * PUBLISH e não REQUEST. `REQUEST` é para convites com participantes, e
     * faria o cliente do doente esperar uma resposta de RSVP para um evento
     * que não tem organizador. `PUBLISH` significa "aqui tens um evento",
     * que é exatamente o caso.
     */
    "METHOD:PUBLISH",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${input.uid}@fisiogolf`,
    `DTSTAMP:${now}`,
    `DTSTART:${toIcsUtc(input.startIso)}`,
    `DTEND:${toIcsUtc(input.endIso)}`,
    `SUMMARY:${escapeIcsText(input.summary)}`,
    `DESCRIPTION:${escapeIcsText(input.description)}`,
    `LOCATION:${escapeIcsText(input.location)}`,
    "STATUS:CONFIRMED",
    /*
     * Sem ORGANIZER e sem ATTENDEE, deliberadamente.
     *
     * Incluir ORGANIZER poria o email do consultório como dono do evento na
     * agenda do doente, e alguns clientes passariam a enviar-lhe notificações
     * de alterações que ele fizesse. O evento é dele; nós só fornecemos os
     * dados.
     */
    "TRANSP:OPAQUE",
    /* Lembrete 24 h antes, dentro da agenda do doente. */
    "BEGIN:VALARM",
    "TRIGGER:-PT24H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(input.summary)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  /*
   * CRLF é obrigatório pelo RFC 5545 — não é preferência de plataforma. Alguns
   * clientes recusam ficheiros que usem só LF.
   */
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

/**
 * Link "Adicionar ao Google Calendar", como alternativa ao anexo.
 *
 * Alguns clientes de email (sobretudo o Gmail no telemóvel) tratam anexos .ics
 * de forma pouco óbvia. Um link direto é um clique e funciona sempre — mas só
 * serve utilizadores do Google, por isso oferecemos os dois.
 */
export function googleCalendarLink(input: IcsEventInput): string {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: input.summary,
    dates: `${toIcsUtc(input.startIso)}/${toIcsUtc(input.endIso)}`,
    details: input.description,
    location: input.location,
    ctz: site.timeZone,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
