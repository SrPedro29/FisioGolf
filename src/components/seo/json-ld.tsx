/**
 * Bloco JSON-LD.
 *
 * PORQUE O `<` É ESCAPADO
 *
 * O conteúdo entra por `dangerouslySetInnerHTML`, que não escapa nada. Se algum
 * valor contivesse a sequência `</script>`, o browser fecharia o bloco ali e
 * trataria o resto como HTML — o padrão clássico de saída de contexto.
 *
 * Hoje os valores vêm de `content/site.ts` e são de confiança, mas isso é uma
 * propriedade do conteúdo atual, não uma garantia do componente. Escapar `<`
 * para `<` torna a saída impossível: dentro de uma string JSON os dois são
 * equivalentes, e nenhum parser nota a diferença.
 */
export function JsonLd({ data, nonce }: { data: Record<string, unknown>; nonce?: string }) {
  return (
    <script
      type="application/ld+json"
      /*
       * O nonce é passado quando existe. Na prática os browsers não bloqueiam
       * `application/ld+json` sob CSP — não é código executável — mas o custo de
       * o incluir é zero e não depende dessa interpretação se manter.
       */
      nonce={nonce}
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
