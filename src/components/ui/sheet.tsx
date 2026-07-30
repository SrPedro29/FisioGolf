"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * SHEET — painel deslizante lateral, construído sobre o Radix Dialog.
 *
 * Porque Radix e não uma implementação própria: um diálogo modal correto exige
 * captura de foco, restauro do foco ao fechar, `aria-modal`, bloqueio do scroll
 * do body, fecho com Escape e com clique no exterior, e ocultação do resto da
 * página aos leitores de ecrã. São seis comportamentos de acessibilidade que se
 * fazem mal facilmente — e que o Radix já tem testados.
 *
 * As animações são CSS a reagir aos atributos `data-state` do Radix, e não
 * Framer Motion. Razão: o Radix desmonta o conteúdo ao fechar, e sincronizar
 * isso com o Motion exigiria `forceMount` + `AnimatePresence`, ou seja mais
 * código e mais JavaScript para o mesmo resultado visual. O Motion fica para o
 * que ele faz melhor — os stagger do conteúdo interior.
 */

export const Sheet = DialogPrimitive.Root;
export const SheetTrigger = DialogPrimitive.Trigger;
export const SheetClose = DialogPrimitive.Close;

export function SheetContent({
  children,
  className,
  side = "right",
  title,
  description,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content> & {
  side?: "right" | "left";
  /** Obrigatório: um diálogo sem nome acessível é uma falha de WCAG 4.1.2. */
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        className={cn(
          "bg-foreground/25 fixed inset-0 z-50 backdrop-blur-[2px]",
          "data-[state=open]:animate-in data-[state=open]:fade-in-0",
          "data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
        )}
      />
      <DialogPrimitive.Content
        className={cn(
          "bg-surface shadow-lifted fixed inset-y-0 z-50 flex w-[min(20rem,85vw)] flex-col",
          "ease-out-soft duration-300",
          side === "right"
            ? "border-border data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right right-0 border-l"
            : "border-border data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left left-0 border-r",
          "data-[state=open]:animate-in data-[state=closed]:animate-out",
          className,
        )}
        {...props}
      >
        {/*
          O título é sempre renderizado para o Radix o poder ligar via
          aria-labelledby, mas fica visualmente oculto — o cabeçalho visível é
          desenhado pelo consumidor.
        */}
        <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
        {description && (
          <DialogPrimitive.Description className="sr-only">
            {description}
          </DialogPrimitive.Description>
        )}
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
