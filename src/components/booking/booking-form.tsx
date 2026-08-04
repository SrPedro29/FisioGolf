"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CalendarCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SERVICES } from "@/content/services";
import { controlClassName } from "@/components/ui/input";
import {
  BOOKING_LIMITS,
  bookingSchema,
  isBookingErrorKey,
  type BookingErrorKey,
} from "@/lib/validation/booking";
import { cn } from "@/lib/utils";

/**
 * Dados do doente, depois de escolhido o horário.
 *
 * O `slotStart` não é um campo visível: vem da escolha feita acima e entra no
 * formulário como valor por omissão. Fica no schema — e portanto validado — mas
 * o visitante nunca o edita.
 */

type BookingFormValues = z.input<typeof bookingSchema>;
type BookingFormOutput = z.output<typeof bookingSchema>;

export function BookingForm({
  slotStart,
  submitting,
  serverFieldErrors,
  onSubmit,
}: {
  slotStart: string;
  submitting: boolean;
  /** Erros por campo devolvidos pelo servidor, já como chaves. */
  serverFieldErrors?: Partial<Record<string, BookingErrorKey>>;
  onSubmit: (values: BookingFormOutput) => void;
}) {
  const t = useTranslations("booking.form");
  const tError = useTranslations("booking.errors");
  const tServices = useTranslations("services.items");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BookingFormValues, unknown, BookingFormOutput>({
    resolver: zodResolver(bookingSchema),
    mode: "onTouched",
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      service: SERVICES[0].id,
      slotStart,
      notes: "",
      consent: false,
    },
  });

  /** Erro do cliente tem prioridade; o do servidor é a rede de segurança. */
  function fieldError(field: keyof BookingFormValues): string | undefined {
    const clientMessage = errors[field]?.message;
    const message = clientMessage ?? serverFieldErrors?.[field];
    if (!message) return undefined;
    return isBookingErrorKey(message) ? tError(message) : tError("generic");
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-5">
      {/*
        O horário escolhido viaja num campo escondido. `readOnly` em vez de
        `disabled`: campos desativados não são submetidos, e perderíamos o valor.
      */}
      <input type="hidden" readOnly {...register("slotStart")} value={slotStart} />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t("nameLabel")} required error={fieldError("name")}>
          <Input
            {...register("name")}
            autoComplete="name"
            placeholder={t("namePlaceholder")}
            maxLength={BOOKING_LIMITS.name.max}
          />
        </Field>

        <Field label={t("emailLabel")} required error={fieldError("email")}>
          <Input
            {...register("email")}
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder={t("emailPlaceholder")}
            maxLength={BOOKING_LIMITS.email.max}
          />
        </Field>

        <Field
          label={t("phoneLabel")}
          description={t("phoneHelp")}
          required
          error={fieldError("phone")}
        >
          <Input
            {...register("phone")}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder={t("phonePlaceholder")}
            maxLength={BOOKING_LIMITS.phone.max}
          />
        </Field>

        <Field label={t("serviceLabel")} required error={fieldError("service")}>
          {/*
            <select> nativo, não um dropdown personalizado. Traz navegação por
            teclado, pesquisa por letra e o seletor nativo em mobile — que é
            muito melhor do que qualquer lista feita à mão num ecrã pequeno.
          */}
          <select {...register("service")} className={cn(controlClassName, "border-border h-11")}>
            {SERVICES.map((service) => (
              <option key={service.id} value={service.id}>
                {tServices(`${service.id}.title`)}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label={t("notesLabel")} description={t("notesHelp")} error={fieldError("notes")}>
        <Textarea
          {...register("notes")}
          placeholder={t("notesPlaceholder")}
          maxLength={BOOKING_LIMITS.notes.max}
          rows={4}
        />
      </Field>

      <Checkbox {...register("consent")} label={t("consentLabel")} error={fieldError("consent")} />

      <Button
        type="submit"
        size="lg"
        loading={submitting}
        loadingLabel={t("submitting")}
        leadingIcon={<CalendarCheck className="size-4" />}
      >
        {submitting ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
