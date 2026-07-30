"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

/**
 * Demonstração dos primitivos de formulário (Fase 0b).
 *
 * Serve para validar visualmente os estados antes de existir lógica real:
 * campo normal com texto de ajuda, campo em erro, área de texto e notificação.
 * O segundo campo tem um erro fixo de propósito — é a única forma de ver o
 * estado inválido sem submeter nada.
 *
 * Substituído pelo formulário real na Fase 2.
 */
export function PreviewForm() {
  const t = useTranslations("preview");

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <Field label={t("nameLabel")} required>
        <Input placeholder={t("namePlaceholder")} autoComplete="name" />
      </Field>

      <Field label={t("emailLabel")} description={t("emailHelp")} error={t("emailError")} required>
        <Input type="email" placeholder={t("emailPlaceholder")} defaultValue="email-invalido" />
      </Field>

      <div className="sm:col-span-2">
        <Field label={t("messageLabel")}>
          <Textarea placeholder={t("messagePlaceholder")} />
        </Field>
      </div>

      <div className="sm:col-span-2">
        <Button
          variant="accent"
          onClick={() =>
            toast.success(t("toastTitle"), {
              description: t("toastBody"),
            })
          }
        >
          {t("toastButton")}
        </Button>
      </div>
    </div>
  );
}
