import { ImageIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * IMAGE PLACEHOLDER — marca o sítio de uma fotografia que ainda não existe.
 *
 * Deliberadamente reconhecível como provisório (borda tracejada, dimensões
 * indicadas). Um placeholder que tenta passar por imagem final acaba por ir para
 * produção sem ninguém notar.
 *
 * Ao substituir, usa `next/image` com `width`/`height` iguais aos indicados aqui
 * e `priority` apenas na imagem do Hero — é a única acima da linha de água.
 */
export function ImagePlaceholder({
  width,
  height,
  label,
  hint,
  caption,
  className,
}: {
  /** Dimensões recomendadas do ficheiro final, em pixels. */
  width: number;
  height: number;
  label: string;
  hint: string;
  /** Descrição do que a fotografia deve mostrar. */
  caption?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "border-border bg-muted/60 flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-6 text-center",
        className,
      )}
      style={{ aspectRatio: `${width} / ${height}` }}
      /*
       * `role="img"` com `aria-label`: um leitor de ecrã anuncia isto como
       * imagem em falta, em vez de ler três linhas de texto solto que não
       * significam nada para quem não vê o tracejado.
       */
      role="img"
      aria-label={caption ?? label}
    >
      <ImageIcon aria-hidden="true" className="text-muted-foreground size-7" />
      <div>
        <p className="text-foreground text-sm font-medium">{label}</p>
        <p className="text-muted-foreground mt-1 font-mono text-xs">{hint}</p>
        {caption && <p className="text-muted-foreground mt-2 max-w-xs text-xs">{caption}</p>}
      </div>
    </div>
  );
}
