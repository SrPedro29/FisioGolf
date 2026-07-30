# FisioGolf

Landing page + sistema de agendamento para um fisioterapeuta especializado em jogadores de golfe em Portugal.

**Estado: Fase 0 concluída** — base técnica, sistema de temas e i18n. As secções da landing, o contacto e o agendamento entram nas fases seguintes (ver [Roadmap](#roadmap)).

---

## Arranque rápido

```bash
# Node 20+ é obrigatório (Next 16). Se usas nvm-windows:
nvm use 24.18.0

npm install
cp .env.example .env.local      # PowerShell: Copy-Item .env.example .env.local
npm run dev
```

Abre <http://localhost:3000>. A versão inglesa está em <http://localhost:3000/en>.

---

## Escolher a paleta

Estão implementadas **quatro paletas** — três propostas e um slot livre — e podes trocar entre elas no browser sem tocar em código.

1. Confirma que tens `NEXT_PUBLIC_THEME_LAB="true"` no `.env.local`.
2. Abre o site e clica no botão **🎨** no canto inferior direito.
3. No painel podes:
   - **trocar de paleta** (Fairway, Clinical Teal, Slate & Sage, Personalizado);
   - **afinar qualquer cor** com os selecionadores — a página atualiza ao vivo;
   - **ver o contraste WCAG** de cada par crítico, recalculado a cada mudança;
   - **copiar o TypeScript** da paleta resultante, pronto a colar.

A escolha fica guardada no `localStorage`, logo sobrevive a recarregamentos e sincroniza entre separadores.

### Tornar a escolha permanente

Quando tiveres a paleta que queres:

1. Clica em **Copiar TS** no painel.
2. Cola o bloco sobre o `custom: { ... }` em [`src/lib/theme/palettes.ts`](src/lib/theme/palettes.ts).
3. Muda `DEFAULT_THEME` no mesmo ficheiro para o id escolhido.
4. Corre `npm run check:contrast` para confirmar que nada quebrou a acessibilidade.
5. Põe `NEXT_PUBLIC_THEME_LAB="false"` antes de ir para produção.

> As paletas não escolhidas podem ficar no ficheiro sem custo — só o tema ativo é pintado. O que **deves** limpar são as fontes não usadas em [`src/lib/theme/fonts.ts`](src/lib/theme/fonts.ts), porque essas são descarregadas.

---

## Arquitetura

### Princípio geral

A landing é **estática** (SSG, pré-renderizada no build) e só as ilhas interativas viram JavaScript no cliente. Toda a lógica sensível — chaves de API, chamadas ao Google, envio de email — vive em Route Handlers no servidor.

### Sistema de temas

O ponto menos óbvio do projeto, por isso vale explicar.

```
src/lib/theme/palettes.ts        Única fonte de verdade: 4 paletas em TypeScript
        │
        ├── buildThemesCss()   ──► <style> injetado na página (todos os temas)
        ├── Theme Lab          ──► labels, tokens, editor de cores
        └── check-contrast.mjs ──► verificação WCAG antes do commit
```

Duas camadas de tokens:

| Camada        | Exemplo                             | Onde vive                             |
| ------------- | ----------------------------------- | ------------------------------------- |
| Paleta (crua) | `--p-primary: #0F3D2E`              | `[data-theme="fairway"]` no `<style>` |
| Semântica     | `--color-primary: var(--p-primary)` | `@theme inline` no `globals.css`      |

O Tailwind gera `bg-primary`, `text-muted-foreground`, etc. a partir da camada semântica. **Trocar de tema é mudar um atributo no `<html>`** — zero pedidos de rede, zero re-render do React, zero flash.

Três consequências práticas:

- Nenhum componente contém uma cor literal. Uma paleta nova não obriga a tocar em componentes.
- O tema **não é estado do React**. A fonte de verdade é o DOM + `localStorage`, lidos via `useSyncExternalStore` ([`theme-store.ts`](src/lib/theme/theme-store.ts)). Isto evita duas cópias que divergem e evita o render em cascata de um `setState` dentro de `useEffect`.
- Um script inline síncrono aplica o tema guardado **antes do primeiro paint** ([`theme-script.ts`](src/lib/theme/theme-script.ts)), o que elimina o "flash do tema errado".

### Internacionalização

`next-intl` com prefixo **as-needed**: português na raiz (mercado primário, sem diluir o domínio), inglês em `/en`.

Os caminhos são traduzidos — `/agendamento` ↔ `/en/booking` — servidos pelo **mesmo** ficheiro de página. É SEO real: cada mercado encontra um URL na sua língua.

> **Regra do projeto:** importa `Link` de [`@/i18n/navigation`](src/i18n/navigation.ts), nunca de `next/link`. Só o primeiro conhece os caminhos traduzidos, e o `href` fica tipado — um caminho inexistente é erro de compilação, não um 404 em produção.

O fuso está fixado em `Europe/Lisbon` em [`request.ts`](src/i18n/request.ts). Sem isso, um runtime serverless em UTC mostraria um slot das 09:00 como 08:00 no horário de verão.

### Estrutura de pastas

```
src/
├── app/
│   ├── layout.tsx              Root layout — só passa filhos (ver comentário no ficheiro)
│   ├── globals.css             Ponte tokens -> Tailwind + camada base
│   └── [locale]/
│       ├── layout.tsx          <html lang>, metadata, providers, skip link
│       └── page.tsx            Pré-visualização do sistema de design (Fase 0)
├── components/
│   ├── ui/                     Primitivos (Button, ...)
│   ├── layout/                 Header, Footer, LanguageSwitcher
│   ├── theme/                  Injeção de CSS/script de tema
│   └── dev/                    Theme Lab (só em desenvolvimento)
├── content/
│   └── site.ts                 ⚠️ DADOS DO NEGÓCIO — editar aqui
├── i18n/                       routing, navigation, request
├── lib/
│   ├── env.ts                  Variáveis públicas, validadas com Zod
│   ├── theme/                  Paletas, store, contraste, fontes
│   └── utils.ts                cn()
├── proxy.ts                    Deteção de idioma (+ CSP na Fase 4)
messages/                       pt.json, en.json
scripts/                        check-contrast.mjs
docs/                           Brief original
```

### Segurança

O que já está feito:

- **Segredos separados por construção.** [`src/lib/env.ts`](src/lib/env.ts) só contém variáveis `NEXT_PUBLIC_`. Os segredos vão para `env.server.ts` (Fase 2), que nunca pode ser importado por um Client Component. Não é disciplina — é impossibilidade de import.
- **Validação no arranque.** Uma variável mal escrita falha o boot com mensagem clara, em vez de virar `undefined` e explodir mais tarde longe da causa.
- **`localStorage` tratado como não confiável.** As cores lidas de storage são validadas contra `/^#[0-9a-f]{3,6}$/` antes de entrarem em `style.setProperty`. Sem isso, storage envenenada permitiria injeção de CSS.
- **`X-Powered-By` removido**, para não anunciar stack e versão.
- **0 vulnerabilidades** em `npm audit` (ver [Dependências](#dependências)).

Em falta (fases seguintes): CSP com nonce, HSTS, rate limiting, honeypot, sanitização de email.

### Acessibilidade

Alvo: **WCAG 2.1 AA**.

- Contraste verificado por script (`npm run check:contrast`), não por opinião — falha se uma paleta descer abaixo do mínimo.
- Skip link (2.4.1), `lang` correto por idioma (3.1.1), `:focus-visible` consistente (2.4.7), `prefers-reduced-motion` respeitado globalmente (2.3.3), alvos de toque de 44px (2.5.5).

Auditoria completa com leitor de ecrã e teclado fica para a Fase 4, quando houver formulários e navegação a testar.

---

## Comandos

| Comando                  | O que faz                                 |
| ------------------------ | ----------------------------------------- |
| `npm run dev`            | Servidor de desenvolvimento (Turbopack)   |
| `npm run build`          | Build de produção                         |
| `npm run check`          | typecheck + lint + formatação + contraste |
| `npm run typecheck`      | `tsc --noEmit`                            |
| `npm run lint`           | ESLint                                    |
| `npm run format`         | Prettier (escreve)                        |
| `npm run check:contrast` | Verifica WCAG AA em todas as paletas      |

Corre `npm run check` antes de cada commit.

---

## Variáveis de ambiente

Ver [`.env.example`](.env.example) para a lista completa e comentada.

| Variável                | Fase | Obrigatória | Notas                                   |
| ----------------------- | ---- | ----------- | --------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`  | 0    | Sim         | Usada em metadata, OG, sitemap, JSON-LD |
| `NEXT_PUBLIC_THEME_LAB` | 0    | Não         | `"true"` liga o painel de paletas       |

---

## Dependências

`npm audit` reporta **0 vulnerabilidades**, mas isso exigiu `overrides` no `package.json` que vale explicar:

```json
"overrides": {
  "brace-expansion": "^5.0.8",
  "minimatch": "^10.2.6",
  "postcss": "^8.5.25",
  "sharp": "^0.35.3"
}
```

- `postcss` e `sharp` são dependências transitivas do Next. O `npm audit fix --force` "resolvia-as" **despromovendo o Next para a versão 9** — inaceitável. O override força as versões corrigidas mantendo o Next 16.
- `brace-expansion@5` corrige um DoS, mas mudou o formato de export e quebra o `minimatch@3` que o ESLint usava. Por isso o par tem de subir junto: `minimatch@10` é a primeira versão que depende de `brace-expansion@5`.

Ao atualizar o Next, revê estes overrides — quando o upstream incluir as versões corrigidas, podem ser removidos.

---

## Roadmap

- [x] **Fase 0** — Scaffold, sistema de temas, i18n, primitivos base
- [ ] **Fase 1** — Secções da landing: Hero, Sobre, Serviços, Benefícios, Depoimentos, Localização com mapa, CTAs
- [ ] **Fase 2** — Contacto: Zod, Route Handler, Resend, rate limiting, honeypot
- [ ] **Fase 3** — Agendamento: Google Calendar via Service Account, geração de slots, tratamento de conflitos
- [ ] **Fase 4** — SEO (JSON-LD, sitemap, OG images), CSP com nonce, auditoria de acessibilidade

### Melhorias futuras (fora do âmbito atual)

- **Base de dados** (Postgres/Supabase) quando fizer sentido guardar histórico de marcações, permitir cancelamento por link ou construir um painel para o fisioterapeuta. Hoje o Google Calendar é a fonte de verdade, o que evita infraestrutura sem perder funcionalidade.
- **Rate limiting distribuído** (Upstash Redis) se o tráfego crescer. A interface já está pensada para trocar o store sem tocar nas rotas.
- **CMS** para depoimentos e serviços, se o cliente quiser editar sem deploy. `src/content/` é o contrato que a API teria de cumprir.
- **Blog** com artigos sobre lesões de golfe — o melhor motor de SEO orgânico para este nicho.
