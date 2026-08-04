import "server-only";

import { site } from "@/content/site";
import { formatWhen } from "@/lib/email/send-booking";
import {
  fromExtendedProperties,
  readEventState,
  type BookingEventStatus,
  type BookingMetadata,
} from "@/lib/booking/event-content";
import { getEvent } from "@/lib/google/calendar";
import { verifyBookingToken } from "@/lib/booking/token";

/**
 * Leitura da marcação para revisão, ANTES de qualquer decisão.
 *
 * PORQUE ESTE FICHEIRO NÃO É "use server"
 *
 * Num ficheiro com `"use server"`, cada função exportada torna-se uma Server
 * Action — ou seja, um endpoint HTTP que qualquer pessoa pode invocar. Isto só
 * é chamado durante o render da página, nunca a partir do browser, pelo que
 * expô-lo assim seria acrescentar superfície de ataque sem qualquer benefício.
 *
 * `import "server-only"` dá a garantia oposta e correta: se algum Client
 * Component tentar importar isto, o build falha.
 */

/**
 * Dados do doente a partir do evento.
 *
 * Duas fontes, por ordem de preferência:
 *
 *   1. `extendedProperties.private` — estruturado, invisível na interface,
 *      intocável por quem edite o evento. É a fonte correta, e a única que
 *      contém o IDIOMA em que o doente navegou.
 *
 *   2. A descrição, lida com expressões regulares — apenas para marcações
 *      criadas ANTES de os metadados existirem. Sem este recurso, um pedido
 *      antigo deixaria de poder ser confirmado com aviso ao doente.
 *
 * O caminho 2 é compatibilidade retroativa e pode desaparecer assim que não
 * houver marcações antigas por confirmar.
 */
export function readBookingMetadata(event: {
  description?: string;
  privateProperties?: Record<string, string>;
}): BookingMetadata | null {
  const structured = fromExtendedProperties(event.privateProperties);
  if (structured) return structured;

  /* --- Recurso para eventos antigos ------------------------------------- */
  const plain = (event.description ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "");

  const email = /Email:\s*([^\s\n<]+@[^\s\n<]+)/i.exec(plain)?.[1];
  if (!email) return null;

  return {
    /* Se ainda tem os contactos na descrição, é um pedido por decidir. */
    state: "pending",
    patientName: /Nome:\s*([^\n]+)/i.exec(plain)?.[1]?.trim() ?? "",
    patientEmail: email,
    patientPhone: /Telefone:\s*([^\n]+)/i.exec(plain)?.[1]?.trim() ?? "",
    /*
     * A descrição só tem o rótulo já traduzido, nunca o id — daí o campo vazio.
     * Quem lê recorre ao `serviceLabel`, que fica congelado em português. É uma
     * limitação inevitável destas marcações antigas.
     */
    serviceId: "",
    serviceLabel: /Serviço:\s*([^\n]+)/i.exec(plain)?.[1]?.trim() ?? "",
    /* Marcações antigas não guardavam o idioma. Português é o mercado primário. */
    locale: "pt",
    /*
     * As notas vão até ao rodapé da descrição, ou até ao fim do texto.
     * `[\s\S]` em vez de `.` porque as notas têm quebras de linha e `.` não as
     * atravessa sem a flag `s`.
     */
    patientNotes: /Notas do doente:\s*([\s\S]*?)(?:\n\s*Para confirmar|$)/i
      .exec(plain)?.[1]
      ?.trim(),
  };
}

export type ReviewResult =
  | { status: "invalidToken"; reason: "malformed" | "badSignature" | "expired" }
  | { status: "notFound" }
  | {
      status: "ready";
      whenLabel: string;
      patientName: string;
      patientEmail: string | null;
      service: string;
      locale: string;
      /** Pendente, já confirmada, ou um horário bloqueado por recusa anterior. */
      state: BookingEventStatus;
      clinicName: string;
    };

export async function loadBookingForReview(token: string): Promise<ReviewResult> {
  const verified = verifyBookingToken(token);
  if (!verified.valid) return { status: "invalidToken", reason: verified.reason };

  const event = await getEvent(verified.eventId);
  if (!event) return { status: "notFound" };

  const meta = readBookingMetadata(event);

  return {
    status: "ready",
    /* A revisão é sempre em português: só o fisioterapeuta vê esta página. */
    whenLabel: event.startIso ? formatWhen(event.startIso, "pt") : "",
    patientName: meta?.patientName ?? "",
    patientEmail: meta?.patientEmail ?? null,
    service: meta?.serviceLabel ?? "",
    locale: meta?.locale ?? "pt",
    /*
     * O estado guardado é a fonte de verdade. O recurso ao `status` da API só
     * serve marcações anteriores ao campo, e não distingue confirmada de
     * bloqueada — mas nessas o bloqueio ainda não existia, por isso a ambiguidade
     * não é real.
     */
    state:
      readEventState(event.privateProperties) ??
      (event.status === "confirmed" ? "confirmed" : "pending"),
    clinicName: site.clinicName,
  };
}
