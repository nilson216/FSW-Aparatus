# Aparatus

Aplicação web de agendamento em barbearias. O cliente encontra uma barbearia, escolhe o serviço, o dia e o horário, paga com cartão pelo Stripe e depois acompanha ou cancela suas reservas. Um assistente de IA em `/chat` faz o mesmo caminho por conversa: busca barbearias, consulta os horários livres e cria o agendamento.

O projeto foi desenvolvido durante a Full Stack Week.

## Demo

https://fsw-aparatus-beta.vercel.app/

## Funcionalidades

- Página inicial com as barbearias cadastradas, campo de busca e atalhos por tipo de serviço (Cabelo, Barba, Acabamento, Sobrancelha, Pézinho e Progressiva).
- Busca em `/barbershops?search=...`, que lista as barbearias com algum serviço cujo nome contém o termo pesquisado.
- Página da barbearia em `/barbershops/[id]`, com foto, endereço, descrição, serviços com preço e telefones com botão de copiar.
- Reserva de um serviço: calendário com os dias passados bloqueados, horários livres do dia (de 30 em 30 minutos, das 09:00 às 18:00) e resumo antes de confirmar.
- Pagamento com cartão pelo Stripe Checkout, em reais. A reserva só é gravada quando o webhook do Stripe recebe o evento `checkout.session.completed`.
- Login com conta Google. Consultar horários, reservar e ver os agendamentos exigem login.
- Página `/bookings` com os agendamentos do usuário, separados em confirmados e finalizados (passados ou cancelados), com os detalhes de cada reserva.
- Cancelamento de reservas futuras. Se a reserva foi paga pelo Stripe, o estorno é pedido no mesmo passo.

### Assistente de IA

A tela `/chat` conversa com a rota `POST /api/chat`, que usa o AI SDK com um modelo Gemini e responde em streaming. O modelo tem três ferramentas e pode encadear até 10 passos por resposta:

| Ferramenta | O que faz |
|---|---|
| `searchBarbershops` | Busca barbearias pelo nome, ou todas quando nenhum nome é informado, com endereço, serviços e preços |
| `getAvailableTimeSlotsForBarbershop` | Consulta os horários livres de uma barbearia em uma data |
| `createBooking` | Cria o agendamento do serviço na data e no horário escolhidos, depois que o usuário confirma |

As ferramentas reutilizam as mesmas Server Actions da interface, então o assistente também exige login para consultar horários e agendar. A reserva criada pelo chat é gravada direto no banco, sem passar pelo checkout do Stripe.

## Stack

| Parte | Tecnologias |
|---|---|
| Aplicação | Next.js 16 (App Router), React 19, TypeScript |
| Interface | Tailwind CSS 4, shadcn/ui (Radix UI), lucide-react, react-day-picker, Sonner, TanStack Query |
| Dados | PostgreSQL, Prisma 6 com o adapter `pg` |
| Server Actions | next-safe-action, Zod 4 |
| Autenticação | better-auth com login pelo Google |
| Pagamentos | Stripe (Checkout, webhook e estorno) |
| IA | AI SDK 5 (`ai`, `@ai-sdk/react`, `@ai-sdk/google`) com Gemini, Streamdown para renderizar as respostas |
| Deploy | Vercel |

## Rodando localmente

Requisitos: Node.js, pnpm e um banco PostgreSQL. Para o fluxo completo também são necessárias uma conta Stripe, credenciais OAuth do Google e uma chave da API do Gemini.

1. Crie um arquivo `.env` na raiz com as variáveis da seção [Variáveis de ambiente](#variáveis-de-ambiente). O repositório não tem `.env.example`. Faça isso antes de instalar: o `postinstall` executa `prisma generate`, e o `prisma.config.ts` carrega o `.env` e lê `DATABASE_URL`.
2. Instale as dependências, prepare o banco e suba a aplicação:

```bash
pnpm install
pnpm exec prisma db push
pnpm exec prisma db seed
pnpm dev
```

A aplicação abre em `http://localhost:3000`.

Scripts disponíveis no `package.json`:

| Script | O que faz |
|---|---|
| `pnpm dev` | Servidor de desenvolvimento (`next dev`) |
| `pnpm build` | Build de produção (`next build`) |
| `pnpm start` | Sobe o build de produção (`next start`) |
| `pnpm lint` | ESLint |

O repositório tem `pnpm-lock.yaml` e `package-lock.json`, então npm também funciona: `npm install`, `npm run dev` e `npx prisma ...` para os comandos do Prisma.

Para testar o pagamento localmente, o Stripe precisa alcançar o webhook da aplicação. A Stripe CLI faz esse encaminhamento:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook
```

Sem o webhook, o pagamento é concluído no Stripe, mas a reserva não é gravada.

## Variáveis de ambiente

| Variável | Para que serve |
|---|---|
| `DATABASE_URL` | String de conexão do PostgreSQL, usada pelo Prisma na aplicação, no `db push` e no seed |
| `BETTER_AUTH_SECRET` | Segredo que o better-auth usa para criptografia e geração de hashes |
| `BETTER_AUTH_URL` | Endereço base da aplicação para o better-auth |
| `GOOGLE_CLIENT_ID` | Client ID do OAuth do Google, usado no login |
| `GOOGLE_CLIENT_SECRET` | Client secret do OAuth do Google |
| `STRIPE_SECRET_KEY` | Chave secreta do Stripe, usada no servidor para criar o checkout, validar o webhook e pedir o estorno |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Chave publicável do Stripe, usada no navegador para redirecionar ao checkout |
| `STRIPE_WEBHOOK_SECRET` | Segredo de assinatura do webhook do Stripe |
| `NEXT_PUBLIC_APP_URL` | Endereço público da aplicação, usado para montar as URLs de retorno do checkout |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Chave da API do Gemini, usada pelo assistente |
| `GEMINI_MODEL` | Opcional. Troca o modelo do Gemini usado pelo assistente. Sem ela, vale o padrão definido em `app/api/chat/route.ts` |

`BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` e `GOOGLE_GENERATIVE_AI_API_KEY` não aparecem no código do repositório: são lidas diretamente pelo better-auth e pelo `@ai-sdk/google`.

No console do Google Cloud, cadastre a URI de redirecionamento `http://localhost:3000/api/auth/callback/google`.

## Banco de dados

O banco é PostgreSQL, acessado pelo Prisma. O schema fica em `prisma/schema.prisma` e tem os modelos da aplicação (`Barbershop`, `BarbershopService` e `Booking`) e as tabelas do better-auth (`user`, `session`, `account` e `verification`).

O repositório não tem migrations versionadas. Para criar as tabelas a partir do schema:

```bash
pnpm exec prisma db push
```

Para popular o banco com dados de exemplo:

```bash
pnpm exec prisma db seed
```

O seed está configurado no `prisma.config.ts` (`tsx prisma/seed.ts`) e cria 10 barbearias fictícias, cada uma com 6 serviços. Ele não apaga os dados existentes, então rodar de novo duplica os registros.

O Prisma Client é gerado em `generated/prisma`, pasta que fica fora do versionamento. O `postinstall` já faz isso, mas depois de mudar o schema é preciso gerar de novo:

```bash
pnpm exec prisma generate
```

## Estrutura

```
app/
  _actions/             Server Actions: criar reserva, criar checkout, cancelar reserva e horários livres
  _components/          Componentes da aplicação
  _components/ui/       Componentes do shadcn/ui
  _providers/           Provider do TanStack Query
  api/auth/[...all]/    Handler do better-auth
  api/chat/             Rota do assistente de IA
  api/stripe/webhook/   Webhook do Stripe
  barbershops/          Busca e página da barbearia
  bookings/             Agendamentos do usuário
  chat/                 Tela do assistente de IA
lib/                    Prisma Client, better-auth (servidor e cliente) e cliente das Server Actions
prisma/                 schema.prisma e seed.ts
public/                 Logo, banner e imagens estáticas
```

## Deploy

A demo está publicada na Vercel. O `vercel.json` define o comando de build:

```
prisma generate && next build
```

No projeto da Vercel, configure as mesmas variáveis de ambiente, com `NEXT_PUBLIC_APP_URL` e `BETTER_AUTH_URL` apontando para o endereço público. Também é preciso cadastrar esse endereço nos serviços externos:

- No Stripe, um webhook para `/api/stripe/webhook` com o evento `checkout.session.completed`. O segredo desse webhook vai em `STRIPE_WEBHOOK_SECRET`.
- No Google Cloud, a URI de redirecionamento `/api/auth/callback/google`.
