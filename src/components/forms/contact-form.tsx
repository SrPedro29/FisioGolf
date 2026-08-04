"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Send } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ContactApiErrorCode, ContactApiResponse } from "@/lib/api/contact-contract";
import {
  CONTACT_LIMITS,
  contactSchema,
  isContactErrorKey,
  type ContactErrorKey,
} from "@/lib/validation/contact";

/**
 * FORMULÁRIO DE CONTACTO.
 *
 * VALIDAÇÃO EM DOIS SÍTIOS, UM SÓ SCHEMA
 *
 * Aqui valida-se para dar resposta imediata; no servidor valida-se porque é a
 * única fronteira que conta. Ambos importam `contactSchema` — não há forma de
 * divergirem.
 *
 * MENSAGENS DE ERRO
 *
 * O schema devolve CHAVES ("nameTooShort"), não frases, porque corre em dois
 * idiomas. É aqui que se traduzem.
 *
 * FEEDBACK
 *
 * O resultado é sempre mostrado de forma PERMANENTE no próprio formulário. O
 * toast é reforço, nunca a mensagem principal: desaparece sozinho e quem
 * estiver a olhar para outro sítio do ecrã perde-o.
 */

/*
 * O tipo de ENTRADA do schema, não o de saída. O schema tem transformações
 * (string vazia -> undefined), logo os dois diferem: o formulário trabalha com
 * o que os campos produzem, o servidor recebe o que sai da transformação.
 */
type ContactFormValues = z.input<typeof contactSchema>;
type ContactFormOutput = z.output<typeof contactSchema>;

type Status =
  | { kind: "idle" }
  | { kind: "success" }
  | { kind: "error"; code: ContactApiErrorCode; retryAfterSeconds?: number };

export function ContactForm() {
  const t = useTranslations("contact");
  const tError = useTranslations("contact.errors");
  const tStatus = useTranslations("contact.status");
  const locale = useLocale();

  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues, unknown, ContactFormOutput>({
    resolver: zodResolver(contactSchema),
    /* Valida ao sair do campo: não interrompe quem ainda está a escrever. */
    mode: "onTouched",
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      subject: "",
      message: "",
      consent: false,
    },
  });

  /** Traduz uma chave do schema, com salvaguarda se a chave for inesperada. */
  function translateFieldError(message?: string): string | undefined {
    if (!message) return undefined;
    return isContactErrorKey(message) ? tError(message) : tError("generic");
  }

  async function onSubmit(values: ContactFormOutput) {
    setStatus({ kind: "idle" });

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          /*
           * O idioma vai no corpo, e não é inferido no servidor a partir de
           * headers: o `Accept-Language` do browser reflete a configuração do
           * sistema, não a língua em que a pessoa escolheu navegar. Alguém com
           * o Windows em português a ler o site em inglês deve receber o recibo
           * em inglês.
           *
           * Mesma decisão da marcação — ver `booking-flow.tsx`.
           */
          locale,
          /*
           * Honeypot: lido do DOM no momento da submissão e não gerido pelo
           * react-hook-form. Mantém-no fora do schema e dos tipos do
           * formulário — não é um dado do utilizador.
           */
          website: (document.getElementById(HONEYPOT_ID) as HTMLInputElement | null)?.value ?? "",
        }),
      });

      const data = (await response.json()) as ContactApiResponse;

      if (data.ok) {
        setStatus({ kind: "success" });
        reset();
        toast.success(tStatus("successTitle"), { description: tStatus("successBody") });
        return;
      }

      /*
       * O servidor devolveu erros por campo — a validação do cliente foi
       * contornada, ou uma regra mudou. Volta a marcá-los no formulário para
       * o utilizador ver ONDE está o problema, não apenas que houve um.
       */
      if (data.error === "validation" && data.fieldErrors) {
        for (const [field, key] of Object.entries(data.fieldErrors)) {
          if (!key) continue;
          setError(field as keyof ContactFormValues, {
            type: "server",
            message: key as ContactErrorKey,
          });
        }
      }

      setStatus({
        kind: "error",
        code: data.error,
        retryAfterSeconds: data.retryAfterSeconds,
      });
      toast.error(tStatus("errorTitle"));
    } catch {
      /*
       * Só chega aqui se o `fetch` falhar — rede em baixo, offline. Um erro do
       * servidor já veio como JSON no ramo acima.
       */
      setStatus({ kind: "error", code: "serverError" });
      toast.error(tStatus("errorTitle"));
    }
  }

  /* --- Estado de sucesso: substitui o formulário ------------------------- */
  if (status.kind === "success") {
    return (
      <div
        /*
         * `role="status"` faz o leitor de ecrã anunciar isto quando aparece,
         * sem interromper o que estivesse a ler. `tabIndex={-1}` permitiria
         * mover o foco para cá — não o fazemos automaticamente para não roubar
         * o foco a quem está a navegar por teclado.
         */
        role="status"
        className="border-success/30 bg-success/5 rounded-xl border p-8 text-center"
      >
        <span className="bg-success text-success-foreground mx-auto flex size-12 items-center justify-center rounded-full">
          <CheckCircle2 aria-hidden="true" className="size-6" />
        </span>
        <h3 className="text-foreground mt-5 text-xl font-semibold">{tStatus("successTitle")}</h3>
        <p className="text-muted-foreground mx-auto mt-2 max-w-sm text-sm leading-relaxed">
          {tStatus("successBody")}
        </p>
        <Button variant="outline" className="mt-6" onClick={() => setStatus({ kind: "idle" })}>
          {tStatus("sendAnother")}
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-5">
      {/*
        `noValidate` desliga as bolhas de validação do browser. Não é para as
        evitar por estética: as mensagens nativas não são traduzíveis, aparecem
        no idioma do browser (que pode não ser o da página) e não são lidas de
        forma consistente por leitores de ecrã. As nossas são ambas as coisas.
      */}

      <Honeypot />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t("nameLabel")} required error={translateFieldError(errors.name?.message)}>
          <Input
            {...register("name")}
            autoComplete="name"
            placeholder={t("namePlaceholder")}
            maxLength={CONTACT_LIMITS.name.max}
          />
        </Field>

        <Field label={t("emailLabel")} required error={translateFieldError(errors.email?.message)}>
          <Input
            {...register("email")}
            type="email"
            /*
             * `inputMode="email"` mostra o teclado com "@" em mobile.
             * `autoComplete` permite ao browser preencher — menos atrito, e é
             * também um requisito de acessibilidade (WCAG 1.3.5).
             */
            inputMode="email"
            autoComplete="email"
            placeholder={t("emailPlaceholder")}
            maxLength={CONTACT_LIMITS.email.max}
          />
        </Field>

        <Field
          label={t("phoneLabel")}
          description={t("phoneHelp")}
          error={translateFieldError(errors.phone?.message)}
        >
          <Input
            {...register("phone")}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder={t("phonePlaceholder")}
            maxLength={CONTACT_LIMITS.phone.max}
          />
        </Field>

        <Field label={t("subjectLabel")} error={translateFieldError(errors.subject?.message)}>
          <Input
            {...register("subject")}
            placeholder={t("subjectPlaceholder")}
            maxLength={CONTACT_LIMITS.subject.max}
          />
        </Field>
      </div>

      <Field
        label={t("messageLabel")}
        description={t("messageHelp", { min: CONTACT_LIMITS.message.min })}
        required
        error={translateFieldError(errors.message?.message)}
      >
        <Textarea
          {...register("message")}
          placeholder={t("messagePlaceholder")}
          maxLength={CONTACT_LIMITS.message.max}
          rows={6}
        />
      </Field>

      <Checkbox
        {...register("consent")}
        label={t("consentLabel")}
        error={translateFieldError(errors.consent?.message)}
      />

      {/* --- Erro permanente, visível junto ao botão ----------------------- */}
      {status.kind === "error" && (
        <p
          role="alert"
          className="border-destructive/30 bg-destructive/5 text-destructive rounded-lg border px-4 py-3 text-sm"
        >
          {status.code === "rateLimited" && status.retryAfterSeconds
            ? tStatus("rateLimited", {
                minutes: Math.ceil(status.retryAfterSeconds / 60),
              })
            : tStatus(`error_${status.code}`)}
        </p>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button
          type="submit"
          size="lg"
          loading={isSubmitting}
          loadingLabel={tStatus("submitting")}
          leadingIcon={<Send className="size-4" />}
        >
          {isSubmitting ? tStatus("submitting") : t("submit")}
        </Button>
        <p className="text-muted-foreground text-xs">{t("responseTime")}</p>
      </div>
    </form>
  );
}

/* -------------------------------------------------------------------------- */
/* Honeypot                                                                    */
/* -------------------------------------------------------------------------- */

const HONEYPOT_ID = "contact-website";

/**
 * Campo-armadilha.
 *
 * Escondido de humanos, visível para bots que leem o DOM e preenchem tudo.
 * O nome "website" é escolhido por ser dos mais tentadores para preenchedores
 * automáticos.
 *
 * Como se esconde importa:
 *   - `aria-hidden` + `tabIndex={-1}` — não existe para leitores de ecrã nem
 *     para navegação por teclado. Um utilizador cego NUNCA deve poder preenchê-lo,
 *     senão a armadilha apanha exatamente quem devia proteger.
 *   - `autoComplete="off"` — impede o browser de o preencher sozinho, o que
 *     transformaria um utilizador legítimo em falso positivo.
 *   - posicionamento fora do ecrã em vez de `display: none` — alguns bots
 *     ignoram campos com display none, e queremos que este seja preenchido.
 *
 * Não está registado no react-hook-form de propósito: não é um dado do
 * formulário, e mantê-lo fora do schema evita que apareça nos tipos.
 */
function Honeypot() {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label htmlFor={HONEYPOT_ID}>Website</label>
      <input
        id={HONEYPOT_ID}
        name="website"
        type="text"
        tabIndex={-1}
        autoComplete="off"
        defaultValue=""
      />
    </div>
  );
}
