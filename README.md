# FisioGolf

Landing page + sistema de agendamento para um fisioterapeuta especializado em jogadores de golfe em Portugal.

**Estado: funcionalmente completo.** Base técnica, temas, i18n, landing, contacto, agendamento com Google Calendar, fluxo de confirmação, SEO com dados estruturados, cabeçalhos de segurança e auditoria de acessibilidade.

Toda a copy é de exemplo e há dados que **não podem ir para produção como estão**. Corre `npm run check:content` — enumera tudo o que falta e recusa passar enquanto lá estiver. Ver [Conteúdo a substituir](#conteúdo-a-substituir-antes-de-publicar).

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

## Conteúdo a substituir antes de publicar

Toda a copy atual é de exemplo. Três itens são **afirmações sobre a realidade** e não podem ir para produção como estão:

| O quê                | Onde                                                       | Porquê é sensível                                                                                          |
| -------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Credenciais          | [`src/content/credentials.ts`](src/content/credentials.ts) | Fisioterapia é profissão regulada. Alegar formação inexistente tem consequências disciplinares.            |
| Métricas do Hero     | `messages/*.json` → `hero.stats`                           | "10+ anos", "400+ golfistas" são inventados. Números falsos numa página de saúde são publicidade enganosa. |
| Dados do consultório | [`src/content/site.ts`](src/content/site.ts)               | Morada, telefone e coordenadas são placeholders. Procura por `TODO`.                                       |

Há também **placeholders de imagem** no Hero e no Sobre, com as dimensões recomendadas indicadas no próprio bloco.

### Secção de testemunhos

A secção está **desativada**, não removida. Os depoimentos escritos são fictícios, e em Portugal testemunhos inventados em publicidade de serviços de saúde são passíveis de contraordenação — pelo que fica de fora até haver depoimentos reais com autorização escrita.

O componente, o conteúdo e as traduções continuam todos no repositório. Para reativar:

1. descomenta o `import { Testimonials }` em [`src/app/[locale]/page.tsx`](src/app/[locale]/page.tsx);
2. descomenta o `<Testimonials locale={locale} />` na composição da página;
3. descomenta a entrada `testimonials` em [`src/content/navigation.ts`](src/content/navigation.ts).

> O passo 3 não é opcional. `MAIN_NAV` alimenta o Header e o Footer; uma entrada sem a secção correspondente na página produz um link que não faz nada — o browser acrescenta o hash ao URL e mais nada acontece. Sem erro e sem 404, é um bug que passa despercebido.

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

### Formulário de contacto

`POST /api/contact`. Toda a lógica sensível vive lá; o formulário no browser não
conhece nem uma chave.

**Um schema, duas validações.** [`contact.ts`](src/lib/validation/contact.ts) é
importado pelo cliente (resposta imediata) e pelo servidor (a única fronteira
que conta). Não podem divergir. As mensagens de erro são **chaves de tradução**,
não frases — o schema corre em dois idiomas e não pode conter texto.

**Defesas, na ordem em que correm** (da mais barata para a mais cara):

| #   | Camada                           | Falha com           | Nota                                                                  |
| --- | -------------------------------- | ------------------- | --------------------------------------------------------------------- |
| 1   | `Content-Type: application/json` | 400                 | Um `<form>` de outro site não consegue enviar JSON sem preflight CORS |
| 2   | Origem = Host do pedido          | 400                 | Ver abaixo, sobre CSRF                                                |
| 3   | Corpo ≤ 16 kB                    | 413                 | Medido antes do `JSON.parse`                                          |
| 4   | JSON válido                      | 400                 |                                                                       |
| 5   | Rate limit 3/10 min por IP       | 429 + `Retry-After` | Antes do Zod: um atacante em laço não merece o custo de validar       |
| 6   | Validação Zod                    | 422 + `fieldErrors` | Devolve chaves, o cliente traduz                                      |
| 7   | Honeypot                         | **200**             | Responde sucesso de propósito — ver abaixo                            |
| 8   | Envio (Resend)                   | 502                 | A única operação que custa dinheiro                                   |

**Porque não há token CSRF.** O CSRF explora credenciais que o browser envia
sozinho: cookies de sessão. Este endpoint não tem sessão, não tem autenticação e
não lê cookies — não há nada para montar, e um token protegeria contra nada. O
problema real é outro site usar o nosso endpoint para gastar a nossa quota de
email, e isso resolve-se comparando `Origin` com o `Host` do próprio pedido.

**Porque o honeypot responde 200.** Um bot que receba erro aprende que foi
detetado e ajusta-se. Um bot que receba sucesso continua a desperdiçar tempo
contra um endpoint que descarta tudo. O campo é invisível e está fora da ordem de
tabulação, pelo que um humano — incluindo quem usa leitor de ecrã — nunca lhe
toca.

**Privacidade nos logs.** O site recolhe nome, email, telefone e, na descrição
das queixas, informação de saúde — categoria especial no RGPD (art. 9.º). O
[`logger`](src/lib/logger.ts) regista **apenas** o tipo de evento, um id de
pedido e um hash do IP. Nunca o conteúdo. Verificado: uma submissão completa não
deixa uma única palavra de dados pessoais no log.

> **Limitação assumida:** o rate limit é em memória, logo em serverless cada
> instância tem a sua contagem. Não é um limite rigoroso — é atrito contra abuso
> trivial. A interface `RateLimitStore` existe para trocar por Redis quando o
> volume justificar, sem tocar nas rotas.

### Agendamento

Duas rotas: `GET /api/booking/availability` (horários livres) e `POST /api/booking`
(criar pedido). O núcleo é o [motor de slots](src/lib/booking/slots.ts) — puro,
sem rede, e por isso testável.

**O fuso horário é o inimigo.** O horário do consultório é _hora de parede_
("abre às 09:00"); o Google Calendar guarda _instantes_. A conversão muda ao
longo do ano:

```
09:00 em Lisboa a 15 de janeiro  =  09:00 UTC   (inverno, UTC+0)
09:00 em Lisboa a 16 de julho    =  08:00 UTC   (verão,  UTC+1)
```

Somar milissegundos a partir da meia-noite parte nas semanas de mudança de hora
e produz consultas com uma hora de desvio — um erro invisível na interface, que
só aparece quando alguém chega à porta errada. Por isso **cada slot é construído
a partir da sua própria hora de parede**, e `npm run check:slots` fixa o
comportamento nas duas fronteiras de DST (37 verificações).

**A interface é um calendário mensal**
([`booking-calendar.tsx`](src/components/booking/booking-calendar.tsx)), e não
uma lista dos dias com vaga. A lista era mais compacta e dava uma impressão
errada: quem visse cinco cartões concluía que o consultório abria cinco dias e
mais nada, porque um sábado fechado e uma quinta cheia eram igualmente
invisíveis. A grelha mostra o mês inteiro e distingue os três casos — com
vagas, sem vagas, encerrado — com legenda.

Consequência técnica: a página pede o **horizonte inteiro** (`maxAdvanceDays`,
30 dias) de uma só vez, e o limite do `days` na rota subiu de 14 para esse
valor. Não é uma concessão — uma consulta ao `freeBusy` custa o mesmo a cobrir
14 dias ou 30, e o limite antigo obrigava a **três** chamadas ao Google para
preencher a mesma grelha.

> A aritmética do calendário é feita toda em **UTC** (`Date.UTC`, formatação com
> `timeZone: "UTC"`). Ali "5 de agosto" é uma quadrícula, não um instante;
> passá-la pelo fuso do browser só criaria oportunidades de errar por um dia. A
> conversão para instantes reais acontece no motor de slots, que sabe fazê-la.

**Prevenção de marcação dupla**, em camadas:

1. o `freeBusy` é reconsultado **imediatamente antes** de criar o evento;
2. `isSlotStillValid` reconstrói os slots legítimos do dia e confirma que o
   instante pedido é um deles — rejeitando de uma vez horários fora de horas,
   desalinhados da grelha, em dias fechados ou dentro da antecedência mínima;
3. o evento entra como `tentative`, ocupando o horário de imediato.

> **Corrida residual assumida.** A API do Google não oferece criação
> condicional, logo dois pedidos simultâneos podem, em teoria, passar ambos. O
> volume de um consultório individual e a confirmação humana tornam isso
> tolerável. Com base de dados, o caminho é gravar numa transação com restrição
> de unicidade sobre o instante e só depois espelhar no Calendar.

**Duas armadilhas da Service Account**, ambas tratadas no código:

| Sintoma                                    | Causa real                                                                    |
| ------------------------------------------ | ----------------------------------------------------------------------------- |
| `404 notFound`                             | O calendário não foi partilhado com a conta de serviço (não é inexistente)    |
| `Service accounts cannot invite attendees` | Sem Domain-Wide Delegation não há `attendees` — os contactos vão na descrição |

**A descrição do evento é HTML**, não texto: `\n` é ignorado pelo Google. O nome
e as notas são escapados antes de entrar — é o único sítio do projeto onde
construímos HTML à mão, e um `<a href>` numa nota transformaria a agenda num
vetor de phishing contra o próprio fisioterapeuta.

> **O fuso do calendário tem de ser Europe/Lisbon.** Os eventos são gravados no
> instante certo, mas o Google Calendar _mostra_ tudo no fuso configurado no
> calendário. Com ele em `America/Recife`, uma consulta das 09:00 aparecia como
> 05:00. Nada falha — só alguém lê mal. O `npm run check:google` verifica isto.

### Confirmação de marcações

O email que o fisioterapeuta recebe traz um botão **"Confirmar ou recusar"**.
Leva a `/gestao-marcacao?token=…`, onde ele vê os detalhes e decide. Confirmar
altera o evento no calendário **e** envia o email ao doente; recusar avisa-o
também e **bloqueia o horário**.

**Porque não dois links diretos no email.** Seriam GET, e um GET que altera a
agenda é perigoso: scanners de segurança de email e o prefetch de alguns
clientes abrem links automaticamente — confirmariam marcações sem ninguém ter
clicado. O link do email só **lê**; a decisão é um POST feito por uma pessoa,
através de uma Server Action que também funciona sem JavaScript.

**Porque o botão existe.** A primeira versão do email dizia "altere o estado do
evento para «Confirmado»" — instrução **não executável**: a interface do Google
Calendar não expõe controlo para mudar o `status` de um evento sem convidados. É
também por isso que confirmar **retira o `[Pedido]` do título**: o `status` é
invisível na interface, o título não.

**O token** é um HMAC-SHA256 sobre `{eventId, exp}`, com comparação em tempo
constante ([`token.ts`](src/lib/booking/token.ts)). Não é cifrado — só leva o id
do evento, nunca dados do doente. Expira em 45 dias.

#### Os três estados do evento

Decidir reescreve **quatro** coisas, porque o `status` da API é invisível na
interface do Google Calendar:

|           | Pendente               | Confirmada                | Bloqueado               |
| --------- | ---------------------- | ------------------------- | ----------------------- |
| Título    | `[Pendente] Nome`      | `[Confirmada] Nome`       | `[Bloqueado] Nome`      |
| Cor       | amarelo (`colorId: 5`) | verde (`colorId: 10`)     | cinzento (`colorId: 8`) |
| Cabeçalho | PEDIDO DE MARCAÇÃO     | CONSULTA CONFIRMADA       | HORÁRIO BLOQUEADO       |
| Rodapé    | "use o botão no email" | "o doente já foi avisado" | "para reabrir, apague"  |

A primeira versão só mexia no título, e o corpo continuava a pedir uma
confirmação já feita — enganador para quem abrisse o evento dias depois.

#### Recusar bloqueia, não apaga

Recusar **apagava** o evento, o que devolvia o horário à lista de vagas do site.
Mas quem recusa recusa quase sempre por não poder estar ali — e o horário
reaberto era logo pedido pela pessoa seguinte, que teria de ser recusada
outra vez. Um ciclo, com trabalho a mais para o fisioterapeuta e uma promessa
falsa para cada doente.

Hoje o evento **fica**, como `[Bloqueado]`. Continua a ocupar o `freeBusy`, logo
o horário desaparece do site. **Para o reabrir basta apagar o evento no Google
Calendar** — a instrução está escrita no corpo do próprio evento.

Ao bloquear, o email, o telefone e as notas clínicas do doente recusado são
**apagados** das propriedades do evento (na API do Google, atribuir `null` a uma
propriedade estendida remove-a). Deixam de ter finalidade e não devem ficar
numa agenda indefinidamente. Fica só o **nome**, para o fisioterapeuta perceber
daqui a duas semanas porque é que aquela quinta às 15:00 está bloqueada.

> **O estado é guardado explicitamente** (`fisiogolf_state`), e não inferido. O
> `status` da API só distingue `tentative` de `confirmed`, e um bloqueio tem de
> ser `confirmed` para ocupar o `freeBusy` sem ser uma marcação confirmada.
> Ler o estado do título seria frágil pela mesma razão que ler os dados do
> doente da descrição era.
>
> É também o que impede um clique tardio: o token dura 45 dias, e sem o estado
> um "Confirmar" num email antigo ressuscitaria uma marcação já recusada,
> mandando ao doente a confirmação de uma consulta que lhe tinha sido negada.

#### Metadados em `extendedProperties`

Os dados do doente vivem em
[`extendedProperties.private`](src/lib/booking/event-content.ts) do evento:
pares chave/valor **invisíveis na interface** e intocáveis por quem edite o
evento à mão.

Substituíram a leitura da descrição por expressões regulares, que era frágil por
natureza — bastava editar o texto do evento para a confirmação deixar de
encontrar o email. E resolveram um bug que o regex nunca poderia resolver: **o
idioma do doente não existia na descrição**, pelo que quem marcasse em inglês
recebia o recibo em inglês e a confirmação em português.

As **notas do doente** também lá estão, porque confirmar reescreve a descrição —
sem isso, confirmar apagaria a descrição da queixa. É informação clínica.

> O parse por regex sobrevive apenas como recurso para marcações criadas antes
> desta versão. Pode desaparecer quando não houver nenhuma por confirmar.

### Convite na agenda do doente (.ics)

O email de **confirmação** leva um anexo `consulta.ics`. O Google Calendar, o
Apple Calendar e o Outlook sabem abri-lo, e o evento passa a existir na agenda
do próprio doente.

**Porque não um convite do Google.** Uma Service Account não pode adicionar
`attendees` sem _Domain-Wide Delegation_ (exige Workspace e um administrador).
O `.ics` chega ao mesmo resultado e dá-nos controlo total sobre o que fica
visível.

O ficheiro **não contém** `ORGANIZER`, `ATTENDEE`, o id do calendário nem o
email da conta de serviço — nada sobre a agenda do consultório. Só quando, onde,
quanto tempo e como remarcar. O título é o serviço, não "Consulta com Fulano":
a agenda pessoal do doente pode estar partilhada com família.

Só vai na confirmação, nunca no pedido — pôr na agenda de alguém uma consulta
que ainda pode ser recusada seria pior do que não pôr nada.

> Detalhes do [RFC 5545](src/lib/booking/ics.ts) que não são opcionais: CRLF em
> todas as linhas, dobra aos 75 **octetos** (não caracteres — "ã" ocupa dois
> bytes), vírgulas escapadas, e datas em UTC para evitar um bloco `VTIMEZONE`.
> Clientes de calendário rejeitam ficheiros que os ignorem.

### Idioma dos emails

| Destinatário   | Idioma         | Porquê                                                                                                                                     |
| -------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Fisioterapeuta | **sempre pt**  | É ferramenta de trabalho — uma agenda com metade dos eventos em inglês é fonte de erro                                                     |
| Doente         | o da navegação | Vai no corpo do pedido, não inferido de `Accept-Language`: alguém com o Windows em português a ler o site em inglês deve receber em inglês |

O texto dos emails ao doente vive em `messages/*.json` sob `emails.*`. O email
ao fisioterapeuta é o único com texto escrito no componente — por ser sempre a
mesma língua.

> **Lacuna conhecida:** os emails de confirmação/recusa saem sempre em
> português, porque o idioma escolhido pelo doente não fica guardado em lado
> nenhum. Resolve-se com base de dados.

### Animação

Divisão deliberada por tipo de gatilho:

| Gatilho   | Ferramenta                       | Onde                                     |
| --------- | -------------------------------- | ---------------------------------------- |
| Scroll    | CSS `animation-timeline: view()` | [`Reveal`](src/components/ui/reveal.tsx) |
| Interação | Framer Motion                    | Menu mobile (cascata dos itens)          |
| Estado    | Transições CSS                   | Header ao deslizar, hover de botões      |

O `Reveal` começou como `motion.div` com `whileInView`, e isso produziu um bug sério: o componente ramificava a estrutura com base em `useReducedMotion()`, que só existe no cliente. O servidor renderizava a versão animada com `opacity: 0` inline; num utilizador com **"reduzir movimento" ativo**, o cliente renderizava um `<div>` simples. O React não corrige diferenças de atributos durante a hidratação, o `opacity: 0` do servidor permanecia — e **todas as secções ficavam invisíveis**.

A regra que fica: **nunca decidir a estrutura de um componente com base numa media query só disponível no cliente.** Diferenças de estilo são recuperáveis; árvores diferentes não.

A versão CSS não tem o problema por construção — sem suporte de `animation-timeline`, com movimento reduzido, ou sem JavaScript, o conteúdo está simplesmente visível. O `Reveal` passou também a Server Component, pelo que deixou de enviar JavaScript.

> **Como testar:** liga "reduzir movimento" no sistema (Windows: Acessibilidade → Efeitos visuais → Efeitos de animação) e confirma que a página continua legível. Faz parte da lista de verificação antes de cada release — foi assim que este bug apareceu.

### Estrutura de pastas

```
src/
├── app/
│   ├── layout.tsx              Root layout — só passa filhos (ver comentário no ficheiro)
│   ├── globals.css             Ponte tokens -> Tailwind + camada base
│   └── [locale]/
│       ├── layout.tsx          <html lang>, metadata, providers, skip link
│       ├── page.tsx            Homepage — compõe as secções
│       ├── design/             Referência do sistema de design (noindex)
│       ├── agendamento/        Placeholder até à Fase 3
│       ├── contacto/           Placeholder até à Fase 2
│       └── politica-de-privacidade/
├── components/
│   ├── sections/               Hero, About, Services, Benefits, Location, FinalCta
│   ├── ui/                     Primitivos (Button, Field, Card, Sheet, Reveal, ...)
│   ├── layout/                 Header, Footer, MobileNav, AnchorLink, Logo
│   ├── theme/                  Injeção de CSS/script de tema
│   └── dev/                    Theme Lab e demos (só em desenvolvimento)
├── content/                    ⚠️ DADOS DO NEGÓCIO — editar aqui
│   ├── site.ts                 Nome, morada, contactos, horários
│   ├── navigation.ts           Secções da landing (espelha page.tsx)
│   ├── services.ts             Serviços: id, ícone, duração
│   ├── benefits.ts             Benefícios: id, ícone
│   ├── credentials.ts          Formação e experiência
│   └── testimonials.ts         Depoimentos (secção desativada)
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

#### Content-Security-Policy: duas políticas, não uma

A CSP mais forte usa um **nonce** — um valor aleatório por pedido que autoriza
exatamente os scripts que nós emitimos. O problema é o que ela custa:

> "When you use nonces in your CSP, all pages must be dynamically rendered.
> Static optimization and ISR are disabled. Pages cannot be cached by CDNs."
> — documentação do Next sobre CSP

Um nonce muda a cada pedido, e uma página gerada no build não pode conter um
valor que ainda não existe. Não há saída fácil: verificámos que o Next emite
**seis scripts inline por página** com o payload RSC, e o conteúdo muda de
página para página — não são hasháveis.

Ou nonce, e adeus SSG. Ou `'unsafe-inline'`. Por isso cada política é aplicada
onde faz sentido:

| Rota               | `script-src`                        | Porquê                                                                            |
| ------------------ | ----------------------------------- | --------------------------------------------------------------------------------- |
| `/gestao-marcacao` | `'self' 'nonce-…' 'strict-dynamic'` | Já era dinâmica, e é a única que renderiza texto escrito por terceiros (o doente) |
| tudo o resto       | `'self' 'unsafe-inline'`            | Estático, conteúdo próprio, sem sessão e sem nada refletido do visitante          |

Em **ambas**, o resto é apertado: `frame-ancestors 'none'`, `object-src 'none'`,
`base-uri 'self'`, `form-action 'self'`. `'unsafe-inline'` em `script-src`
enfraquece uma linha de defesa; não abre as outras.

Como o nonce chega à página: o Next lê-o do cabeçalho CSP do **pedido**, não da
resposta. O `createMiddleware` do next-intl copia os cabeçalhos que recebe para o
rewrite, pelo que basta entregar-lhe um pedido que já o traz — ver
[`proxy.ts`](src/proxy.ts).

> **O script do tema é autorizado por hash**, não pelo nonce. É um `<script>`
> escrito à mão em `ThemeStyles`, fora do mecanismo automático do Next; dar-lhe o
> nonce obrigaria a ler `headers()` no layout, o que tornaria dinâmicas **todas**
> as páginas — precisamente o que esta política existe para evitar. O script é
> gerado a partir de constantes do código, logo o hash nunca dessincroniza.

Verificado no HTML produzido: 24 de 25 scripts com o nonce do cabeçalho, o 25.º
é o do tema e o hash bate certo. O nonce muda a cada pedido.

#### Restantes cabeçalhos

`Strict-Transport-Security` (só em HTTPS, **sem `preload`** — inscrever o domínio
na lista dos browsers é uma decisão do dono, não de um cabeçalho gerado),
`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
`Referrer-Policy: strict-origin-when-cross-origin` — este último importa aqui em
concreto, porque o caminho de `/gestao-marcacao?token=…` contém um token de
autorização que não deve sair no cabeçalho `Referer` —, e uma
`Permissions-Policy` que desliga câmara, microfone, localização, pagamentos e USB.

As rotas `/api` ficam fora do proxy (ver o `matcher`): devolvem sempre JSON com
`Content-Type` explícito e nunca HTML, pelo que não há documento onde uma CSP se
aplique.

### Acessibilidade

Alvo: **WCAG 2.1 AA**.

Duas verificações automáticas, ambas sobre resultados e não sobre intenções:

- `npm run check:contrast` — falha se alguma das 4 paletas descer abaixo do
  mínimo de contraste;
- `npm run check:a11y` — analisa o **HTML realmente produzido pelo build**, não o
  JSX. A diferença já custou caro neste projeto: o `Reveal` renderizava conteúdo
  invisível no servidor e ninguém deu por isso a ler o código.

O que o `check:a11y` verifica, com a regra WCAG correspondente:

| Regra                 | Verificação                                                               |
| --------------------- | ------------------------------------------------------------------------- |
| 1.1.1 Imagens         | todo o `<img>` tem `alt` (vazio é válido para decorativo)                 |
| 1.3.1 Títulos         | exatamente um `<h1>`, nenhum título vazio                                 |
| 2.4.3 Ordem de foco   | nenhum `tabindex` positivo                                                |
| 3.1.1 Idioma          | `<html lang>` presente                                                    |
| 3.3.2 Rótulos         | todo o campo tem `<label for>`, `aria-label` ou `aria-labelledby`         |
| 4.1.1 Identificadores | nenhum `id` repetido                                                      |
| 4.1.2 Nome acessível  | botões, ligações e iframes têm nome; nada focável dentro de `aria-hidden` |

O cálculo do nome acessível ignora conteúdo marcado `aria-hidden` — é o caso dos
ícones decorativos deste projeto, que não devem contribuir para o nome do botão
que os contém.

> O script foi validado ao contrário: injetámos as 9 violações que ele procura
> num ficheiro do build e confirmámos que apanha todas. Um verificador que nunca
> falha não prova nada.

Além disso: skip link (2.4.1), `:focus-visible` consistente (2.4.7),
`prefers-reduced-motion` respeitado globalmente (2.3.3), alvos de toque de 44 px
(2.5.5).

**O que continua por fazer à mão**, porque nenhuma máquina o faz: percorrer cada
página só com Tab e confirmar que a ordem faz sentido; ouvir os formulários com
NVDA ou VoiceOver; confirmar que cada `alt` _descreve_ a imagem em vez de a
nomear.

### SEO e dados estruturados

- **JSON-LD `Physiotherapy`** na página inicial
  ([`structured-data.ts`](src/lib/seo/structured-data.ts)) — morada, coordenadas,
  horário, serviços traduzidos e uma `ReserveAction` que aponta para a marcação.
  É o que decide se o consultório aparece nas pesquisas locais.
- **Migalhas de pão** nas páginas interiores. Não têm componente visual: existem
  para o Google mostrar `fisiogolf.pt › Marcar consulta` em vez do URL cru.
- **`sitemap.xml`** gerado a partir dos `pathnames` do next-intl, com `hreflang`
  por idioma. Nenhuma página `noindex` entra no sitemap — os dois sinais
  contradizem-se e a Search Console reporta-o como erro.
- **`robots.txt`** que **bloqueia tudo** fora de um domínio `https://`. Uma
  pré-visualização da Vercel indexada compete com o domínio real e demora semanas
  a sair do índice.
- **Imagem Open Graph gerada no build**, uma por idioma, a ler as cores da paleta
  ativa. É o cartão que aparece quando um doente manda o link a um colega de
  clube.

> **O que deliberadamente NÃO está no JSON-LD:** `aggregateRating`, `review`,
> `hasCredential` e `priceRange`. Não há avaliações reais, as credenciais em
> `content/credentials.ts` são de exemplo e não há preços publicados. Dados
> estruturados são lidos por máquinas como **factos verificáveis** — publicar
> valores inventados é despromoção no Google e, num negócio de saúde em Portugal,
> contraordenação. Cada um entra no dia em que houver dados verdadeiros.

### Página 404

Vive em [`global-not-found.tsx`](src/app/global-not-found.tsx) e escreve o seu
próprio `<html>`. Não é preferência — é a única opção neste projeto, e a
documentação do Next aponta o caso por nome:

> "`global-not-found.js` is useful when \[…\] your root layout is defined using
> top-level dynamic segments (e.g. `app/[country]/layout.tsx`)."

O `<html>` deste site vive em `app/[locale]/layout.tsx`, porque só lá se conhece
o idioma. Um `not-found.tsx` normal não encontra `<html>` acima dele: **o Next
devolvia 404 na mesma, sem erro nos registos, mas com o documento interno
`__next_error__`** — sem estilos, sem tradução e sem `lang`. O conteúdo certo
chegava a ser gerado, dentro do invólucro errado.

O preço é não haver layout: sem Header nem Footer. Por isso os três caminhos que
interessam estão no corpo — início, marcação e telefone. Quem chega a uma 404
raramente quer explorar um menu, e com dores é provável que prefira ligar.

O idioma vem do cookie `NEXT_LOCALE` e, na falta dele, do `Accept-Language`.

---

## Comandos

| Comando                  | O que faz                                                              |
| ------------------------ | ---------------------------------------------------------------------- |
| `npm run dev`            | Servidor de desenvolvimento (Turbopack)                                |
| `npm run build`          | Build de produção                                                      |
| `npm run check`          | typecheck + lint + formatação + contraste + traduções + slots          |
| `npm run typecheck`      | `tsc --noEmit`                                                         |
| `npm run lint`           | ESLint                                                                 |
| `npm run format`         | Prettier (escreve)                                                     |
| `npm run check:contrast` | Verifica WCAG AA em todas as paletas                                   |
| `npm run check:messages` | Compara chaves e marcadores entre pt e en                              |
| `npm run check:slots`    | 37 verificações do motor de slots, incluindo as duas fronteiras de DST |
| `npm run check:google`   | Diagnostica a ligação ao Google Calendar, camada a camada              |
| `npm run check:a11y`     | Acessibilidade sobre o HTML do build (**exige `npm run build` antes**) |
| `npm run check:content`  | **Antes de publicar.** Recusa valores de exemplo em produção           |

Corre `npm run check` antes de cada commit.

Os dois últimos ficam **fora** do `check` de propósito:

- `check:a11y` precisa de um build feito, e obrigar a um build antes de cada
  commit tornaria a verificação lenta o suficiente para se começar a saltá-la;
- `check:content` falha por desenho enquanto houver placeholders — que é o
  estado normal durante o desenvolvimento. Metê-lo no `check` deixaria tudo
  vermelho e ensinaria a ignorar o vermelho, que é o pior resultado possível.

`check:content` é uma **porta de publicação**, não um teste.

---

## Variáveis de ambiente

Ver [`.env.example`](.env.example) para a lista completa e comentada.

| Variável                | Fase | Obrigatória       | Notas                                     |
| ----------------------- | ---- | ----------------- | ----------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`  | 0    | Sim               | Usada em metadata, OG, sitemap, JSON-LD   |
| `NEXT_PUBLIC_THEME_LAB` | 0    | Não               | `"true"` liga o painel de paletas         |
| `RESEND_API_KEY`        | 2    | Para enviar email | Permissão "Sending access" basta          |
| `CONTACT_FROM_EMAIL`    | 2    | Para enviar email | Domínio tem de estar verificado no Resend |
| `CONTACT_TO_EMAIL`      | 2    | Para enviar email | Caixa de correio do fisioterapeuta        |
| `ALLOWED_ORIGINS`       | 2    | Não               | Só se um proxy alterar o Host             |

**Separação de segredos por construção.** [`env.ts`](src/lib/env.ts) só tem
variáveis `NEXT_PUBLIC_` e é seguro em qualquer sítio.
[`env.server.ts`](src/lib/env.server.ts) começa com `import "server-only"`: se
algum Client Component o importar, mesmo através de três camadas, **o build
falha**. Não é convenção — é impossibilidade.

A validação dos segredos é **preguiçosa**: `npm run build` funciona sem eles, o
que permite ao CI compilar sem credenciais de produção. Só falham quando um
pedido tenta enviar um email, e a mensagem diz qual falta.

O setup do Resend, passo a passo, está comentado no
[`.env.example`](.env.example).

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
- [x] **Fase 1** — Secções da landing: Hero, Sobre, Serviços, Benefícios, Localização com mapa, CTAs
      (testemunhos construídos mas desativados — ver acima)
- [x] **Fase 2** — Contacto: Zod partilhado, Route Handler, Resend, rate limiting, honeypot, origem
- [x] **Fase 3** — Agendamento: Google Calendar via Service Account, motor de slots com DST, tratamento de conflitos
- [x] **Fase 3.5** — Confirmação por link assinado, emails do doente no idioma da navegação, anexo `.ics`, calendário mensal, recusa que bloqueia o horário
- [x] **Fase 4** — SEO (JSON-LD, sitemap, robots, imagens OG), CSP híbrida e cabeçalhos de segurança, 404 localizada, auditoria de acessibilidade automatizada

### Variáveis a definir na Vercel

Todas em **Production** (e, se usares pré-visualizações, também em **Preview**).
A Fase 4 não acrescentou nenhuma variável nova — mas mudou o peso de duas.

| Variável                       | Valor em produção                           |
| ------------------------------ | ------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL`         | `https://dominio-real.pt` (sem barra final) |
| `NEXT_PUBLIC_THEME_LAB`        | `false`                                     |
| `RESEND_API_KEY`               | chave do Resend                             |
| `CONTACT_FROM_EMAIL`           | remetente no domínio verificado             |
| `CONTACT_TO_EMAIL`             | caixa do fisioterapeuta                     |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | email da conta de serviço                   |
| `GOOGLE_PRIVATE_KEY_BASE64`    | chave privada em base64                     |
| `GOOGLE_CALENDAR_ID`           | id do calendário partilhado                 |
| `BOOKING_TOKEN_SECRET`         | 32+ caracteres aleatórios                   |
| `ALLOWED_ORIGINS`              | opcional, só para origens extra             |

`VERCEL_ENV` é definida pela plataforma — não a acrescentes à mão.

> **`NEXT_PUBLIC_SITE_URL` deixou de ser cosmética.** Passou a decidir os URLs
> absolutos do sitemap, do JSON-LD e da imagem Open Graph, e o link de
> confirmação que vai no email do fisioterapeuta. Errada, o Google indexa URLs
> que não existem e o botão de confirmar aponta para o sítio errado.
>
> **Sem barra final.** O link de gestão é montado por concatenação de texto, e
> uma barra a mais produz `//gestao-marcacao`.

> **`NEXT_PUBLIC_THEME_LAB` tem de ficar `false`.** Com `true`, o painel de
> paletas fica visível a qualquer visitante do site publicado.

### Antes de publicar

1. `npm run check:content` — substituir todos os valores de exemplo
2. Escrever a política de privacidade (**obrigatória**: o site recolhe informação de saúde)
3. `NEXT_PUBLIC_SITE_URL` com o domínio real em `https://`, `NEXT_PUBLIC_THEME_LAB=false`
4. `BOOKING_TOKEN_SECRET` definido na Vercel
5. `npm run check:google` contra o calendário de produção
6. Auditoria manual com teclado e leitor de ecrã (ver [Acessibilidade](#acessibilidade))

### Melhorias futuras (fora do âmbito atual)

- **Base de dados** (Postgres/Supabase) quando fizer sentido guardar histórico de marcações, permitir cancelamento por link ou construir um painel para o fisioterapeuta. Hoje o Google Calendar é a fonte de verdade, o que evita infraestrutura sem perder funcionalidade.
- **Rate limiting distribuído** (Upstash Redis) se o tráfego crescer. A interface já está pensada para trocar o store sem tocar nas rotas.
- **CMS** para depoimentos e serviços, se o cliente quiser editar sem deploy. `src/content/` é o contrato que a API teria de cumprir.
- **Blog** com artigos sobre lesões de golfe — o melhor motor de SEO orgânico para este nicho.
