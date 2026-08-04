import "server-only";

import { JWT } from "google-auth-library";

import { calendarEnv } from "@/lib/env.server";
import { logger } from "@/lib/logger";
import type { BusyInterval } from "@/lib/booking/slots";

/**
 * CLIENTE DO GOOGLE CALENDAR.
 *
 * Fala com a API REST por `fetch`, usando apenas `google-auth-library` para
 * assinar o JWT. Não usamos o pacote `googleapis`: traz o cliente de TODAS as
 * APIs do Google (centenas de MB de tipos, dezenas de MB de código) para usar
 * dois endpoints. Em serverless isso é tempo de arranque a frio que o visitante
 * paga em cada pedido.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 * DUAS ARMADILHAS DA SERVICE ACCOUNT, QUE CUSTAM HORAS A DESCOBRIR
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * 1. O CALENDÁRIO TEM DE SER PARTILHADO EXPLICITAMENTE.
 *    Uma Service Account é uma identidade própria, não um alias do dono da
 *    conta. Acabada de criar, não vê calendário nenhum. É preciso ir às
 *    definições do calendário e partilhá-lo com o email da conta de serviço,
 *    com permissão "Fazer alterações a eventos". Sem isso a API devolve 404 —
 *    "notFound" — e não 403, o que sugere calendário inexistente em vez de
 *    falta de permissão. Ver o tratamento de erro em `assertOk`.
 *
 * 2. NÃO SE PODEM CONVIDAR PARTICIPANTES.
 *    Sem "Domain-Wide Delegation" (que exige Google Workspace e configuração de
 *    administrador), uma Service Account não pode adicionar `attendees` a um
 *    evento. O Google recusa com "Service accounts cannot invite attendees".
 *    Por isso os dados do doente vão na DESCRIÇÃO do evento, e as notificações
 *    são enviadas por nós através do Resend — o que aliás nos dá controlo sobre
 *    o conteúdo e o idioma.
 */

const CALENDAR_API = "https://www.googleapis.com/calendar/v3";

/**
 * Âmbitos pedidos, no mínimo necessário.
 *
 * `calendar.readonly` chega para o freeBusy e `calendar.events` para criar. Não
 * pedimos `calendar` (acesso total) porque incluiria apagar calendários — uma
 * permissão que este código nunca precisa e que, se a chave for comprometida,
 * transforma um incidente chato num incidente grave.
 */
const SCOPES = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.readonly",
];

/**
 * Cliente JWT reutilizado entre pedidos.
 *
 * A biblioteca faz cache do token de acesso e só o renova quando expira (1 h).
 * Criar um cliente novo por pedido significaria uma ida extra à rede a cada
 * submissão, só para obter um token que já tínhamos.
 */
let cachedClient: JWT | null = null;

function authClient(): JWT {
  if (!cachedClient) {
    const env = calendarEnv();
    cachedClient = new JWT({
      email: env.serviceAccountEmail,
      key: env.privateKey,
      scopes: SCOPES,
    });
  }
  return cachedClient;
}

async function authHeaders(): Promise<Record<string, string>> {
  const { token } = await authClient().getAccessToken();
  if (!token) {
    throw new Error(
      "O Google não devolveu token de acesso. Verifica as credenciais da Service Account.",
    );
  }
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

/**
 * Converte uma resposta de erro do Google em algo diagnosticável.
 *
 * A mensagem crua do Google é frequentemente inútil ("Not Found"). Traduzimos
 * os casos que sabemos que acontecem no arranque para instruções acionáveis —
 * é a diferença entre resolver em dois minutos ou passar a tarde à procura.
 */
async function assertOk(response: Response, operation: string): Promise<void> {
  if (response.ok) return;

  const body = await response.text();

  if (response.status === 404) {
    throw new Error(
      `${operation}: o Google devolveu 404. Quase sempre significa que o calendário NÃO foi partilhado ` +
        `com a Service Account (e não que não existe). Abre as definições do calendário, "Partilhar com ` +
        `pessoas específicas", adiciona o email da conta de serviço com permissão "Fazer alterações a ` +
        `eventos", e confirma que GOOGLE_CALENDAR_ID está correto.`,
    );
  }

  if (response.status === 403) {
    throw new Error(
      `${operation}: 403 do Google. Ou a API do Calendar não está ativada no projeto do Google Cloud, ` +
        `ou a partilha do calendário é só de leitura e o código precisa de escrever. Resposta: ${body.slice(0, 300)}`,
    );
  }

  if (response.status === 401) {
    throw new Error(
      `${operation}: 401 do Google. Credenciais inválidas — confirma GOOGLE_SERVICE_ACCOUNT_EMAIL e ` +
        `GOOGLE_PRIVATE_KEY_BASE64. Se a chave foi rodada na consola, a antiga deixa de funcionar.`,
    );
  }

  throw new Error(`${operation}: HTTP ${response.status} do Google. ${body.slice(0, 300)}`);
}

/* -------------------------------------------------------------------------- */
/* Leitura de ocupação                                                         */
/* -------------------------------------------------------------------------- */

interface FreeBusyResponse {
  calendars?: Record<string, { busy?: Array<{ start: string; end: string }>; errors?: unknown[] }>;
}

/**
 * Intervalos ocupados entre dois instantes.
 *
 * Usamos `freeBusy` e não `events.list` de propósito. O freeBusy devolve apenas
 * blocos de tempo ocupado, sem títulos, descrições nem participantes — não
 * queremos, nem devemos, ver o conteúdo da agenda do fisioterapeuta para
 * calcular disponibilidade. É minimização de dados aplicada à escolha de
 * endpoint, e tem o bónus de ser uma resposta muito mais pequena.
 */
export async function fetchBusyIntervals(timeMin: Date, timeMax: Date): Promise<BusyInterval[]> {
  const env = calendarEnv();

  const response = await fetch(`${CALENDAR_API}/freeBusy`, {
    method: "POST",
    headers: await authHeaders(),
    body: JSON.stringify({
      timeMin: timeMin.toISOString(),
      timeMax: timeMax.toISOString(),
      /* O fuso afeta apenas como o Google interpreta datas sem desvio; enviamos
         sempre ISO com Z, mas declaramos na mesma para não depender do default. */
      timeZone: "UTC",
      items: [{ id: env.calendarId }],
    }),
    /* Nunca cachear disponibilidade: é o dado que mais depressa fica errado. */
    cache: "no-store",
  });

  await assertOk(response, "Consulta de disponibilidade (freeBusy)");

  const data = (await response.json()) as FreeBusyResponse;
  const calendar = data.calendars?.[env.calendarId];

  /*
   * O freeBusy devolve 200 mesmo quando o calendário individual falhou —
   * o erro vem dentro do corpo. Sem esta verificação, um calendário
   * inacessível pareceria "sem nada marcado" e abriríamos a agenda inteira.
   * Falhar é muito melhor que oferecer slots já ocupados.
   */
  if (calendar?.errors && calendar.errors.length > 0) {
    throw new Error(
      `O Google devolveu erros para o calendário ${env.calendarId}: ${JSON.stringify(calendar.errors)}. ` +
        `Confirma a partilha com a Service Account.`,
    );
  }

  return (calendar?.busy ?? []).map((interval) => ({
    start: Date.parse(interval.start),
    end: Date.parse(interval.end),
  }));
}

/* -------------------------------------------------------------------------- */
/* Criação de evento                                                           */
/* -------------------------------------------------------------------------- */

export interface CreateEventInput {
  summary: string;
  description: string;
  /** ISO 8601 com desvio. */
  startIso: string;
  endIso: string;
  timeZone: string;
  /** Cor do evento (ver EVENT_COLOR em booking/event-content.ts). */
  colorId?: string;
  /** Metadados invisíveis na interface — ver `toExtendedProperties`. */
  privateProperties?: Record<string, string>;
}

export interface CreatedEvent {
  id: string;
  htmlLink?: string;
}

/**
 * Cria o evento como PEDIDO PENDENTE.
 *
 * `status: "tentative"` é a decisão central do fluxo: o slot fica ocupado no
 * calendário de imediato — logo desaparece do freeBusy e ninguém o volta a
 * reservar — mas fica visualmente marcado como não confirmado até o
 * fisioterapeuta o aceitar.
 *
 * É o melhor de dois mundos: protege contra marcação dupla sem prometer ao
 * doente uma consulta que ainda não foi validada por um humano.
 */
export async function createTentativeEvent(input: CreateEventInput): Promise<CreatedEvent> {
  const env = calendarEnv();

  const response = await fetch(
    `${CALENDAR_API}/calendars/${encodeURIComponent(env.calendarId)}/events?sendUpdates=none`,
    {
      method: "POST",
      headers: await authHeaders(),
      body: JSON.stringify({
        summary: input.summary,
        description: input.description,
        status: "tentative",
        colorId: input.colorId,
        start: { dateTime: input.startIso, timeZone: input.timeZone },
        end: { dateTime: input.endIso, timeZone: input.timeZone },
        /*
         * Metadados da aplicação. Invisíveis na interface do Google Calendar e
         * intocáveis por quem edite o evento à mão — ao contrário da descrição,
         * de onde os líamos antes com expressões regulares.
         */
        extendedProperties: input.privateProperties
          ? { private: input.privateProperties }
          : undefined,
        /*
         * SEM `attendees` — ver a nota do topo do ficheiro. Uma Service Account
         * sem delegação em todo o domínio não pode convidar ninguém, e incluir
         * o campo faz o pedido inteiro falhar. Os contactos do doente vão na
         * descrição, e as notificações saem pelo Resend.
         *
         * `sendUpdates=none` no URL reforça-o: não pedimos ao Google que
         * notifique quem quer que seja.
         */
        reminders: { useDefault: true },
      }),
      cache: "no-store",
    },
  );

  await assertOk(response, "Criação de marcação");

  const data = (await response.json()) as { id?: string; htmlLink?: string };
  if (!data.id) {
    throw new Error("O Google aceitou a criação mas não devolveu id do evento.");
  }

  logger.info({ event: "calendar-event-created", eventId: data.id });

  return { id: data.id, htmlLink: data.htmlLink };
}

/* -------------------------------------------------------------------------- */
/* Leitura e atualização (fluxo de confirmação)                                */
/* -------------------------------------------------------------------------- */

export interface CalendarEvent {
  id: string;
  summary?: string;
  description?: string;
  status?: string;
  startIso?: string;
  endIso?: string;
  /** Metadados da aplicação guardados na criação. */
  privateProperties?: Record<string, string>;
}

/**
 * Lê um evento pelo id.
 *
 * Devolve `null` num 404 em vez de lançar: aqui o "não existe" é um resultado
 * legítimo e esperado — o fisioterapeuta pode ter apagado a marcação à mão
 * antes de clicar no link do email, e isso não é uma falha do sistema.
 */
export async function getEvent(eventId: string): Promise<CalendarEvent | null> {
  const env = calendarEnv();

  const response = await fetch(
    `${CALENDAR_API}/calendars/${encodeURIComponent(env.calendarId)}/events/${encodeURIComponent(eventId)}`,
    { headers: await authHeaders(), cache: "no-store" },
  );

  if (response.status === 404 || response.status === 410) return null;
  await assertOk(response, "Leitura de marcação");

  const data = (await response.json()) as {
    id: string;
    summary?: string;
    description?: string;
    status?: string;
    start?: { dateTime?: string };
    end?: { dateTime?: string };
    extendedProperties?: { private?: Record<string, string> };
  };

  /*
   * O Google mantém eventos apagados com `status: "cancelled"` durante algum
   * tempo, em vez de os remover. Para nós isso é o mesmo que não existir.
   */
  if (data.status === "cancelled") return null;

  return {
    id: data.id,
    summary: data.summary,
    description: data.description,
    status: data.status,
    startIso: data.start?.dateTime,
    endIso: data.end?.dateTime,
    privateProperties: data.extendedProperties?.private,
  };
}

interface EventPatch {
  summary: string;
  description: string;
  colorId?: string;
  /**
   * Propriedades a alterar. Um valor `null` APAGA a propriedade — é assim que
   * a API do Google permite remover metadados, e é como os dados de contacto
   * saem do evento quando um pedido é recusado.
   */
  privateProperties?: Record<string, string | null>;
}

/**
 * Reescreve um evento para outro estado.
 *
 * Altera sempre QUATRO coisas, e todas importam:
 *
 *   - `status` da API — correto ao nível dos dados, mas invisível na interface;
 *   - o TÍTULO, que é o sinal que o fisioterapeuta lê de relance;
 *   - a DESCRIÇÃO, que tem de deixar de pedir uma decisão já tomada;
 *   - a COR, para a distinção ser visível na vista de semana sem abrir nada.
 *
 * A primeira versão só mexia no título. O corpo continuava a dizer "Para
 * confirmar: altere o estado do evento" — instrução já cumprida, e enganadora
 * para quem abrisse o evento dias depois.
 *
 * `PATCH` e não `PUT`: só enviamos os campos a alterar. Com `PUT` teríamos de
 * reenviar o evento inteiro, e qualquer campo omitido seria apagado — incluindo
 * `extendedProperties` e notas que o fisioterapeuta tivesse acrescentado à mão.
 */
async function patchEvent(eventId: string, changes: EventPatch, operation: string): Promise<void> {
  const env = calendarEnv();

  const response = await fetch(
    `${CALENDAR_API}/calendars/${encodeURIComponent(env.calendarId)}/events/${encodeURIComponent(eventId)}?sendUpdates=none`,
    {
      method: "PATCH",
      headers: await authHeaders(),
      body: JSON.stringify({
        /*
         * `confirmed` nos dois casos. Um horário bloqueado não é uma marcação,
         * mas TEM de ser um evento firme: o `freeBusy` é o que impede o site de
         * voltar a oferecer o horário, e só conta eventos que ocupem tempo a
         * sério.
         */
        status: "confirmed",
        summary: changes.summary,
        description: changes.description,
        colorId: changes.colorId,
        extendedProperties: changes.privateProperties
          ? { private: changes.privateProperties }
          : undefined,
      }),
      cache: "no-store",
    },
  );

  await assertOk(response, operation);
}

/** Marca um evento como marcação confirmada. */
export async function confirmEvent(eventId: string, changes: EventPatch): Promise<void> {
  await patchEvent(eventId, changes, "Confirmação de marcação");
  logger.info({ event: "calendar-event-confirmed", eventId });
}

/**
 * Converte um pedido recusado num BLOQUEIO, em vez de o apagar.
 *
 * Apagar era o comportamento anterior e tinha um efeito que ninguém queria: o
 * horário voltava à lista de vagas do site. Como quem recusa normalmente recusa
 * por não poder estar ali, o horário reaberto era logo pedido por outra pessoa,
 * e o mesmo instante tinha de ser recusado vezes sem conta.
 *
 * Mantendo o evento, o `freeBusy` continua a considerar o tempo ocupado e o
 * horário desaparece do site. Para o reabrir, o fisioterapeuta apaga o evento
 * no Google Calendar — a instrução está escrita no corpo do próprio evento.
 */
export async function blockEvent(eventId: string, changes: EventPatch): Promise<void> {
  await patchEvent(eventId, changes, "Bloqueio de horário");
  logger.info({ event: "calendar-event-blocked", eventId });
}

/**
 * Apaga um evento. Usado em dois sítios: como compensação quando o envio de
 * email falha depois de criar, e quando o fisioterapeuta recusa um pedido.
 */
export async function deleteEvent(eventId: string): Promise<void> {
  const env = calendarEnv();

  const response = await fetch(
    `${CALENDAR_API}/calendars/${encodeURIComponent(env.calendarId)}/events/${encodeURIComponent(eventId)}?sendUpdates=none`,
    { method: "DELETE", headers: await authHeaders(), cache: "no-store" },
  );

  /* 410 = já estava apagado. Para nós é sucesso: o estado final é o desejado. */
  if (response.status === 410) return;
  await assertOk(response, "Remoção de marcação");
}
