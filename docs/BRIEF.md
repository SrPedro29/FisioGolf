Você é um Desenvolvedor Web Full-Stack Sênior especializado em React, Next.js (App Router), Node.js e TypeScript, com forte conhecimento em UX/UI, performance, acessibilidade e segurança.

Sua missão é criar uma aplicação completa (código pronto para produção) de uma landing page profissional para um Fisioterapeuta que se especializa no atendimento de jogadores e profissionais de Golf em Portugal.

### Contexto do Negócio

- O fisioterapeuta já possui consultório com localização fixa.
- Público-alvo: jogadores amadores e profissionais de Golf em Portugal.
- Objetivo da página: gerar autoridade, confiança e converter visitantes em agendamentos e contatos.
- Idioma principal: Português de Portugal (pt-PT).

### Stack Tecnológica Obrigatória

- Next.js 14/15 (App Router)
- React 18+
- TypeScript (obrigatório)
- Tailwind CSS + shadcn/ui (ou componentes próprios bem feitos)
- Framer Motion (animações sutis e profissionais)
- Node.js (API Routes do Next.js)
- Boas práticas de segurança (Helmet, validação com Zod, rate limiting, sanitização, CSRF protection quando necessário, variáveis de ambiente corretas)
- Código limpo, tipado, bem organizado (estrutura de pastas profissional)
- SEO otimizado (metadata, Open Graph, structured data)
- Responsivo (mobile-first)
- Acessibilidade (WCAG 2.1 AA)

### Funcionalidades Obrigatórias

1. **Landing Page completa e profissional** com as seguintes seções:
   - Hero section impactante (com proposta de valor clara para golfistas)
   - Sobre o Fisioterapeuta (autoridade + especialização em Golf)
   - Serviços oferecidos (focados em lesões e performance de Golf)
   - Benefícios específicos para jogadores de Golf
   - Localização do consultório (com mapa embutido – Google Maps ou similar)
   - Depoimentos (placeholder realista)
   - Call-to-actions claros e estratégicos

2. **Sistema de Agendamento**
   - Aba/Página de Agendamento
   - Integração com Google Calendar API (OAuth 2.0)
   - O usuário deve conseguir visualizar horários disponíveis e agendar diretamente
   - Feedback visual de sucesso/erro
   - Validação de dados
   - Tratamento de conflitos de horário

3. **Sistema de Contato / "Converse Comigo"**
   - Formulário de contato elegante
   - Envio de e-mail (usar Resend, Nodemailer ou similar)
   - Campos: Nome, Email, Telefone, Mensagem, Assunto (opcional)
   - Validação completa (Zod)
   - Feedback de sucesso/erro
   - Proteção contra spam (honeypot + rate limiting)

### Requisitos de UX/UI

- Design moderno, clean, premium e confiável (paleta adequada para saúde + esporte)
- Tipografia elegante e legível
- Microinterações sutis
- Loading states bem feitos
- Empty states e error states profissionais
- Experiência fluida tanto em desktop quanto mobile
- Hierarquia visual clara e forte foco em conversão

### Estrutura de Pastas Esperada

Organize o projeto de forma profissional (app/, components/, lib/, types/, hooks/, etc.).

### Segurança e Boas Práticas

- Variáveis de ambiente corretamente configuradas
- Validação de todos os inputs
- Sanitização
- Headers de segurança
- Não expor chaves secretas no client
- Tratamento de erros robusto
- Logging adequado

### Entregáveis

1. Código completo e funcional (pode dividir em partes se necessário)
2. Instruções claras de configuração (variáveis de ambiente necessárias, setup do Google Calendar API, etc.)
3. Explicação da arquitetura escolhida
4. Sugestões de melhorias futuras (ex: banco de dados caso seja necessário no futuro)

Comece analisando o brief e propondo a arquitetura + estrutura de pastas antes de começar a escrever o código. Depois implemente de forma incremental e bem documentada.
Antes de começar a codar, me faça as perguntas necessárias para esclarecer detalhes que ainda estão em aberto
