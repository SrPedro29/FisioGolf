/**
 * TÍTULO E DESCRIÇÃO DO EVENTO NO CALENDÁRIO.
 *
 * Partilhado pela criação e pela confirmação, para os dois estados não
 * divergirem. Antes, a confirmação só mexia no título — e o corpo continuava a
 * dizer "Para confirmar: altere o estado do evento", instrução já cumprida e
 * agora enganadora para quem abrisse o evento na semana seguinte.
 */

/**
 * Os três estados que uma marcação pode ter no calendário.
 *
 * `blocked` foi acrescentado depois de uma observação do fisioterapeuta que
 * mudou o desenho do fluxo: recusar um pedido APAGAVA o evento, o que devolvia
 * o horário à lista de vagas. Mas quem recusa quase sempre recusa porque não
 * pode estar ali — e o horário reaberto era imediatamente oferecido à pessoa
 * seguinte, que faria outro pedido para o mesmo instante, que teria de ser
 * recusado outra vez. Um ciclo com trabalho para o fisioterapeuta e uma
 * promessa falsa para o doente.
 *
 * Recusar passa a BLOQUEAR: o evento fica, deixa de ser uma marcação e continua
 * a ocupar o `freeBusy`. Para reabrir o horário basta apagar o evento no Google
 * Calendar — é a agenda dele, e é a ação mais natural que existe.
 */
export type BookingEventStatus = "pending" | "confirmed" | "blocked";

export interface EventContentDetails {
  name: string;
  email: string;
  phone: string;
  serviceLabel: string;
  durationMinutes?: number;
  notes?: string;
}

/**
 * Cores do evento no Google Calendar.
 *
 * O `status` da API (`tentative`/`confirmed`) não é visível na interface — foi a
 * descoberta que originou todo o fluxo de confirmação. A cor é: distingue os
 * dois estados de relance, na vista de semana, sem abrir nada.
 *
 * Ids fixados pela Google: 5 = "Banana" (amarelo), 10 = "Basil" (verde),
 * 8 = "Graphite" (cinzento). O cinzento para os bloqueios é intencional: lê-se
 * como "espaço indisponível" e não como "compromisso", que é exatamente o que
 * um horário bloqueado é.
 */
export const EVENT_COLOR: Record<BookingEventStatus, string> = {
  pending: "5",
  confirmed: "10",
  blocked: "8",
};

/** Prefixos do título. São o sinal principal na vista de agenda. */
const TITLE_PREFIX: Record<BookingEventStatus, string> = {
  pending: "[Pendente]",
  confirmed: "[Confirmada]",
  blocked: "[Bloqueado]",
};

/**
 * Escapa texto antes de o inserir no HTML da descrição.
 *
 * O nome e as notas vêm do visitante. Sem escapar, alguém que escrevesse `<b>`
 * veria o resto da descrição em negrito — e, pior, um `<a href>` numa nota
 * transformaria a agenda do fisioterapeuta num vetor de phishing contra ele
 * próprio.
 *
 * É o único sítio do projeto onde construímos HTML à mão: nos emails o React
 * Email escapa sozinho, mas a API do Google recebe uma string.
 */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildEventSummary(name: string, status: BookingEventStatus): string {
  return `${TITLE_PREFIX[status]} ${name}`.trim();
}

/**
 * Descrição do evento, em HTML.
 *
 * O campo `description` do Google Calendar é renderizado como HTML e ignora
 * `\n` — a primeira versão produzia um parágrafo único e ilegível com tudo
 * colado. O HTML suportado é limitado: `<b>`, `<i>`, `<u>`, `<a>`, `<br>`,
 * `<ul>`, `<li>`. Nada de `<div>`, classes ou estilos.
 */
export function buildEventDescription(
  details: EventContentDetails,
  /*
   * `blocked` está deliberadamente FORA deste tipo. Um horário bloqueado não é
   * uma marcação e não deve ficar com o email, o telefone e as queixas de
   * alguém a quem foi dito que não. Deixar o compilador impedir a chamada é mais
   * fiável do que confiar em quem lá mexa daqui a seis meses — ver
   * `buildBlockedDescription`.
   */
  status: Exclude<BookingEventStatus, "blocked">,
): string {
  const header =
    status === "pending"
      ? "<b>PEDIDO DE MARCAÇÃO</b> — aguarda confirmação"
      : "<b>CONSULTA CONFIRMADA</b>";

  const footer =
    status === "pending"
      ? "Para confirmar ou recusar, use o botão no email de notificação."
      : "Confirmada através do site. O doente já foi avisado por email.";

  /*
   * As strings vazias são intencionais: viram linhas em branco no `join` e dão
   * respiração ao bloco. Só a linha da duração é condicional, por isso é
   * inserida à parte em vez de filtrada — filtrar apagaria os separadores.
   */
  const contactos = [
    `<b>Nome:</b> ${escapeHtml(details.name)}`,
    `<b>Email:</b> ${escapeHtml(details.email)}`,
    `<b>Telefone:</b> ${escapeHtml(details.phone)}`,
    `<b>Serviço:</b> ${escapeHtml(details.serviceLabel)}`,
  ];

  if (details.durationMinutes) {
    contactos.push(`<b>Duração prevista:</b> ${details.durationMinutes} min`);
  }

  return [
    header,
    "",
    ...contactos,
    "",
    "<b>Notas do doente:</b>",
    /* As quebras dentro das notas também têm de virar <br>. */
    details.notes ? escapeHtml(details.notes).replace(/\n/g, "<br>") : "<i>Sem notas.</i>",
    "",
    footer,
  ].join("<br>");
}

/**
 * Descrição de um horário bloqueado.
 *
 * Não reaproveita `buildEventDescription` de propósito. Aquela função existe
 * para listar os contactos do doente; aqui o objetivo é o oposto — o pedido foi
 * recusado, a pessoa foi avisada, e os dados dela deixaram de ter finalidade.
 * Guardá-los indefinidamente numa agenda seria retenção sem propósito, que é
 * precisamente o que o RGPD desaconselha.
 *
 * Fica só o NOME, e por uma razão prática: daqui a duas semanas o
 * fisioterapeuta vai olhar para um bloqueio de quinta às 15:00 e precisa de
 * saber porque é que está ali. O nome já está na caixa de entrada dele, no
 * email da notificação — não é informação nova a acrescentar.
 *
 * A instrução para reabrir é a parte mais importante do texto: sem ela, um
 * bloqueio parece permanente e definitivo.
 */
export function buildBlockedDescription(name: string): string {
  return [
    "<b>HORÁRIO BLOQUEADO</b>",
    "",
    name
      ? `Um pedido de ${escapeHtml(name)} para este horário foi recusado.`
      : "Um pedido para este horário foi recusado.",
    "O doente já foi avisado por email.",
    "",
    "Este horário deixou de aparecer no site para não voltar a ser pedido.",
    "<b>Para o reabrir, apague este evento.</b>",
  ].join("<br>");
}

/* -------------------------------------------------------------------------- */
/* Metadados estruturados                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Dados guardados em `extendedProperties.private` do evento.
 *
 * PORQUE ISTO EXISTE, E PORQUE SUBSTITUIU A LEITURA POR EXPRESSÕES REGULARES
 *
 * A primeira versão do fluxo de confirmação lia os dados do doente de volta da
 * DESCRIÇÃO, com regex. Funcionava, mas era frágil por natureza: bastava o
 * fisioterapeuta editar o texto do evento para o parse deixar de encontrar o
 * email, e a confirmação passava a não avisar ninguém.
 *
 * E havia um dado que a descrição nem sequer continha: o IDIOMA em que o doente
 * navegou. Resultado — um golfista que marcasse em inglês recebia o recibo em
 * inglês, mas a confirmação em português.
 *
 * `extendedProperties.private` resolve as duas coisas. São pares chave/valor
 * guardados no evento, **invisíveis na interface do Google Calendar** e
 * intocáveis por quem edita o evento à mão. É o sítio próprio para metadados de
 * aplicação.
 *
 * Limite da Google: 300 propriedades por evento, 44 caracteres na chave e 1024
 * no valor. Estamos muito longe disso.
 */
export interface BookingMetadata {
  /**
   * Estado atual. Guardado explicitamente em vez de inferido.
   *
   * O `status` da API do Google só distingue `tentative` de `confirmed`, e um
   * horário bloqueado é `confirmed` (tem de o ser, para ocupar o `freeBusy`) sem
   * ser uma marcação confirmada. Inferir o estado a partir do título seria
   * frágil pela mesma razão que ler os dados do doente da descrição era: basta
   * alguém editar o texto.
   */
  state: BookingEventStatus;
  patientName: string;
  patientEmail: string;
  patientPhone: string;
  /**
   * ID do serviço (ex.: "golfersElbow"), NÃO o rótulo traduzido.
   *
   * Guardar o rótulo foi um erro: ficava congelado no idioma de quem o
   * resolveu. Como o evento é escrito na perspetiva do fisioterapeuta, o
   * rótulo guardado era português — e o email de confirmação de um doente
   * inglês mostrava "Cotovelo do golfista" no meio de texto em inglês.
   *
   * Com o id, cada audiência resolve o seu rótulo: o fisioterapeuta em
   * português, o doente na língua em que navegou.
   */
  serviceId: string;
  /**
   * Rótulo em português, mantido apenas como recurso.
   *
   * Marcações criadas antes desta versão só têm o rótulo. Sem isto, confirmar
   * uma dessas mostraria um serviço vazio.
   */
  serviceLabel: string;
  /** Idioma em que o doente navegou. É isto que faltava. */
  locale: string;
  /**
   * Notas do doente.
   *
   * Guardadas aqui porque a confirmação REESCREVE a descrição do evento — e sem
   * as ter em sítio seguro, confirmar apagaria a descrição da queixa que o
   * doente escreveu. É informação clínica, não decoração.
   *
   * O limite da Google para o valor de uma propriedade é 1024 caracteres; o
   * schema limita as notas a 1000, pelo que cabe sempre.
   */
  patientNotes?: string;
}

/** Prefixo nas chaves para não colidir com outra aplicação no mesmo calendário. */
const META_PREFIX = "fisiogolf_";

/** Limite da Google por valor de propriedade. Truncar é melhor que falhar. */
const MAX_PROPERTY_LENGTH = 1024;

/**
 * Estado da marcação, lido do próprio evento.
 *
 * Separado de `fromExtendedProperties` de propósito. Aquela função devolve
 * `null` quando não há email — e um horário bloqueado deixa de ter email, por
 * ser exatamente o dado que apagamos ao bloquear. Se o estado viesse de lá,
 * bloquear tornaria o estado ilegível, e um clique num link antigo de
 * confirmação poderia ressuscitar uma marcação já recusada.
 *
 * Devolve `null` em eventos criados antes de guardarmos o estado. Quem chama
 * decide o recurso — ver `loadBookingForReview`.
 */
export function readEventState(
  properties: Record<string, string> | undefined,
): BookingEventStatus | null {
  const value = properties?.[`${META_PREFIX}state`];
  return value === "pending" || value === "confirmed" || value === "blocked" ? value : null;
}

/**
 * Metadados a escrever quando uma marcação muda de estado.
 *
 * No caso do bloqueio, apaga também os dados do doente recusado. Os `null` não
 * são omissões: na API do Google, atribuir `null` a uma propriedade estendida
 * APAGA-A. Omitir as chaves num PATCH deixá-las-ia intactas, que é o contrário
 * do pretendido.
 *
 * O nome fica; o email, o telefone e as notas clínicas saem. Ver a justificação
 * em `buildBlockedDescription`.
 */
export function stateProperties(state: BookingEventStatus): Record<string, string | null> {
  const properties: Record<string, string | null> = { [`${META_PREFIX}state`]: state };

  if (state === "blocked") {
    properties[`${META_PREFIX}email`] = null;
    properties[`${META_PREFIX}phone`] = null;
    properties[`${META_PREFIX}notes`] = null;
  }

  return properties;
}

export function toExtendedProperties(meta: BookingMetadata): Record<string, string> {
  const properties: Record<string, string> = {
    [`${META_PREFIX}state`]: meta.state,
    [`${META_PREFIX}name`]: meta.patientName,
    [`${META_PREFIX}email`]: meta.patientEmail,
    [`${META_PREFIX}phone`]: meta.patientPhone,
    [`${META_PREFIX}serviceId`]: meta.serviceId,
    [`${META_PREFIX}service`]: meta.serviceLabel,
    [`${META_PREFIX}locale`]: meta.locale,
  };

  if (meta.patientNotes) {
    properties[`${META_PREFIX}notes`] = meta.patientNotes.slice(0, MAX_PROPERTY_LENGTH);
  }

  return properties;
}

export function fromExtendedProperties(
  properties: Record<string, string> | undefined,
): BookingMetadata | null {
  if (!properties) return null;

  const email = properties[`${META_PREFIX}email`];
  /* Sem email não conseguimos avisar ninguém — trata-se como ausência total. */
  if (!email) return null;

  return {
    /* Ausente em marcações anteriores ao campo — nessas, pendente é o correto. */
    state: readEventState(properties) ?? "pending",
    patientName: properties[`${META_PREFIX}name`] ?? "",
    patientEmail: email,
    patientPhone: properties[`${META_PREFIX}phone`] ?? "",
    /* Vazio em marcações antigas — quem lê recorre ao `serviceLabel`. */
    serviceId: properties[`${META_PREFIX}serviceId`] ?? "",
    serviceLabel: properties[`${META_PREFIX}service`] ?? "",
    locale: properties[`${META_PREFIX}locale`] ?? "pt",
    patientNotes: properties[`${META_PREFIX}notes`],
  };
}
