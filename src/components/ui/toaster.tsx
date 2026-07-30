"use client";

import { Toaster as SonnerToaster } from "sonner";

/**
 * TOASTER — notificações efémeras (sucesso/erro de formulários).
 *
 * Usa `sonner`, que já trata do essencial: fila de mensagens, pausa ao passar
 * o rato, empilhamento e — o que importa mais — anúncio via região `aria-live`,
 * para que quem usa leitor de ecrã saiba que o formulário foi submetido.
 *
 * Estilizado com os tokens do tema, pelo que acompanha a paleta escolhida sem
 * configuração extra.
 *
 * NOTA: um toast NUNCA deve ser o único sinal de que algo aconteceu. Desaparece
 * sozinho e pode passar despercebido. Nos formulários das Fases 2 e 3, o
 * resultado é sempre também mostrado de forma permanente no próprio
 * formulário — o toast é reforço, não a mensagem principal.
 */
export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-center"
      /* 6s: tempo para ler uma frase sem prender a atenção de quem já leu. */
      duration={6000}
      gap={10}
      /* `closeButton` dá controlo manual a quem lê devagar (WCAG 2.2.1). */
      closeButton
      toastOptions={{
        classNames: {
          toast:
            "!rounded-xl !border !border-border !bg-surface !text-surface-foreground !shadow-lifted !font-sans",
          title: "!text-sm !font-semibold",
          description: "!text-sm !text-muted-foreground",
          actionButton: "!bg-primary !text-primary-foreground !rounded-md",
          cancelButton: "!bg-muted !text-muted-foreground !rounded-md",
          closeButton: "!bg-surface !border-border !text-muted-foreground",
          success: "!border-success/30",
          error: "!border-destructive/40",
        },
      }}
    />
  );
}
