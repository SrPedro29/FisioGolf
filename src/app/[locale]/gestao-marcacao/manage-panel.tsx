"use client";

import {
  AlertTriangle,
  CalendarCheck,
  CalendarX2,
  CheckCircle2,
  Lock,
  XCircle,
} from "lucide-react";
import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { manageBooking, type ManageResult } from "./actions";
import type { ReviewResult } from "./load-booking";

/**
 * Painel de decisão: confirmar ou recusar.
 *
 * `useActionState` liga o formulário à Server Action e devolve o resultado, o
 * estado de submissão e a função a passar ao `<form action>`. Sem JavaScript, o
 * formulário submete na mesma e o Next re-renderiza a página com o resultado —
 * é progressive enhancement de origem.
 *
 * O botão de recusar é `destructive` e vem em segundo lugar, de propósito:
 * recusar avisa o doente e bloqueia a agenda, e a ordem visual não deve tornar a
 * ação mais gravosa a mais fácil de acertar.
 */
export function ManagePanel({ token, review }: { token: string; review: ReviewResult }) {
  const [result, formAction, pending] = useActionState<ManageResult, FormData>(
    async (_previous, formData) => manageBooking(formData),
    { status: "idle" },
  );

  /* --- Decisão já tomada nesta sessão ---------------------------------- */
  if (result.status === "confirmed" || result.status === "declined") {
    const confirmed = result.status === "confirmed";
    return (
      <div
        role="status"
        className={
          confirmed
            ? "border-success/30 bg-success/5 rounded-2xl border p-8 text-center"
            : "border-border bg-muted/50 rounded-2xl border p-8 text-center"
        }
      >
        <span
          className={
            confirmed
              ? "bg-success text-success-foreground mx-auto flex size-12 items-center justify-center rounded-full"
              : "bg-muted-foreground text-background mx-auto flex size-12 items-center justify-center rounded-full"
          }
        >
          {confirmed ? (
            <CheckCircle2 aria-hidden="true" className="size-6" />
          ) : (
            <XCircle aria-hidden="true" className="size-6" />
          )}
        </span>

        <h2 className="text-foreground mt-5 text-2xl font-semibold">
          {confirmed ? "Marcação confirmada" : "Pedido recusado"}
        </h2>
        {result.whenLabel && <p className="text-primary mt-2">{result.whenLabel}</p>}

        <p className="text-muted-foreground mx-auto mt-4 max-w-md text-sm leading-relaxed">
          {confirmed
            ? "O evento passou a «[Confirmada]» e ficou verde no calendário."
            : "O horário ficou BLOQUEADO e já não aparece no site — ninguém o pode voltar a pedir. O evento passou a «[Bloqueado]», a cinzento. Para reabrir o horário, apague esse evento no Google Calendar."}
        </p>

        {/*
          O envio do email ao doente é reportado explicitamente. Se falhou, o
          fisioterapeuta tem de saber para ligar — caso contrário assumiria que
          o doente já foi avisado.
        */}
        <p
          className={
            result.patientEmailSent
              ? "text-muted-foreground mt-3 text-sm"
              : "border-destructive/30 bg-destructive/5 text-destructive mx-auto mt-4 max-w-md rounded-lg border px-4 py-3 text-sm"
          }
        >
          {result.patientEmailSent
            ? "O doente foi avisado por email."
            : "Não foi possível avisar o doente por email — contacte-o diretamente."}
        </p>
      </div>
    );
  }

  /* --- Erros de acesso -------------------------------------------------- */
  if (review.status === "invalidToken" || result.status === "invalidToken") {
    const reason = review.status === "invalidToken" ? review.reason : "badSignature";
    return (
      <Notice
        icon={<AlertTriangle aria-hidden="true" className="size-6" />}
        title={reason === "expired" ? "Link expirado" : "Link inválido"}
        body={
          reason === "expired"
            ? "Este link já não é válido. Abra o evento diretamente no Google Calendar para gerir a marcação."
            : "Este link não é válido. Confirme que copiou o endereço completo do email."
        }
      />
    );
  }

  if (review.status === "notFound" || result.status === "notFound") {
    return (
      <Notice
        icon={<CalendarX2 aria-hidden="true" className="size-6" />}
        title="Marcação não encontrada"
        body="O evento já não existe no calendário. Pode ter sido apagado manualmente — nesse caso não é preciso fazer mais nada."
      />
    );
  }

  if (result.status === "failed") {
    return (
      <Notice
        icon={<AlertTriangle aria-hidden="true" className="size-6" />}
        title="Não foi possível concluir"
        body="Ocorreu um erro ao falar com o Google Calendar. Tente novamente daqui a pouco."
      />
    );
  }

  /* --- Decisão já tomada antes desta visita ------------------------------ */

  /*
   * Duas fontes para o mesmo facto: a leitura da página (`review.state`) e a
   * resposta da ação (`result.status`). A segunda cobre o caso de a decisão ter
   * sido tomada noutro separador entre carregar a página e clicar.
   */
  if (review.state === "confirmed" || result.status === "alreadyConfirmed") {
    return (
      <Notice
        icon={<CheckCircle2 aria-hidden="true" className="size-6" />}
        title="Já estava confirmada"
        body={`${review.whenLabel} — esta marcação já tinha sido confirmada. Não é preciso fazer nada.`}
      />
    );
  }

  if (review.state === "blocked" || result.status === "alreadyBlocked") {
    return (
      <Notice
        icon={<Lock aria-hidden="true" className="size-6" />}
        title="Horário bloqueado"
        body={`${review.whenLabel} — este pedido já tinha sido recusado e o horário está bloqueado. Para o voltar a abrir a marcações, apague o evento «[Bloqueado]» no Google Calendar.`}
      />
    );
  }

  /* --- Decisão ----------------------------------------------------------- */
  return (
    <form action={formAction} className="border-border bg-surface rounded-2xl border p-6 sm:p-8">
      <input type="hidden" name="token" value={token} />

      <p className="text-accent text-xs font-semibold tracking-widest uppercase">
        Pedido por confirmar
      </p>
      <h2 className="text-primary mt-3 text-2xl font-semibold">{review.whenLabel}</h2>

      <dl className="border-border mt-6 space-y-2.5 border-t pt-6 text-sm">
        <Row label="Doente" value={review.patientName || "—"} />
        <Row label="Serviço" value={review.service || "—"} />
        <Row label="Email" value={review.patientEmail ?? "não encontrado"} />
      </dl>

      {!review.patientEmail && (
        <p className="border-accent/40 bg-accent/10 text-foreground mt-5 rounded-lg border px-4 py-3 text-sm">
          Não consegui ler o email do doente a partir do evento. A decisão será registada no
          calendário, mas terá de o avisar por telefone.
        </p>
      )}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button
          type="submit"
          name="action"
          value="confirm"
          size="lg"
          loading={pending}
          loadingLabel="A processar"
          leadingIcon={<CalendarCheck className="size-4" />}
        >
          Confirmar marcação
        </Button>
        <Button
          type="submit"
          name="action"
          value="decline"
          variant="destructive"
          size="lg"
          disabled={pending}
        >
          Recusar
        </Button>
      </div>

      {/*
        O texto diz explicitamente que recusar BLOQUEIA em vez de libertar. É a
        diferença menos óbvia deste ecrã e a que tem mais consequências: quem
        esperasse que o horário voltasse à lista ficaria sem perceber porque é
        que ninguém mais o pediu.
      */}
      <p className="text-muted-foreground mt-4 text-xs leading-relaxed">
        Confirmar avisa o doente por email. Recusar avisa-o também e{" "}
        <strong className="text-foreground font-medium">bloqueia o horário</strong> — deixa de
        aparecer no site, para não receber outro pedido para a mesma hora. Apague o evento no
        calendário se quiser reabri-lo.
      </p>
    </form>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-foreground text-right font-medium break-all">{value}</dd>
    </div>
  );
}

function Notice({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div role="status" className="border-border bg-muted/50 rounded-2xl border p-8 text-center">
      <span className="bg-surface text-muted-foreground shadow-subtle mx-auto flex size-12 items-center justify-center rounded-full">
        {icon}
      </span>
      <h2 className="text-foreground mt-5 text-xl font-semibold">{title}</h2>
      <p className="text-muted-foreground mx-auto mt-2 max-w-md text-sm leading-relaxed">{body}</p>
    </div>
  );
}
