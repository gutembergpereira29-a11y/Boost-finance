# Boost Finance — Fase 1

Aplicação React + Vite + TypeScript + Tailwind CSS, Supabase Auth/Postgres e Netlify.

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/gutembergpereira29-a11y/Boost-finance)

## Rodar localmente

1. Instale Node.js 20+.
2. Execute `npm install`.
3. Copie `.env.example` para `.env.local` e preencha a chave pública do Supabase.
4. Execute `npm run dev`.
5. Para validar produção: `npm run build`.

## Banco

O schema inicial da Fase 1 está no projeto Supabase dedicado `nezvhqlmyzweusoznjbl`. RLS habilitado nas tabelas da aplicação. Valores monetários armazenados em centavos inteiros.

## Variáveis

Configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no ambiente local e no Netlify. Nunca use service_role no navegador.

## Netlify

Build command: `npm run build`; publish directory: `dist`. O `netlify.toml` contém fallback SPA. O botão acima inicia a conexão OAuth com o GitHub e cria a integração de deploy contínuo.

## Escopo

Esta entrega é o início da Fase 1. Antes de uso real, testar cadastro/login, isolamento RLS com dois usuários, operações de empresas e lançamentos, e fluxo de recuperação de senha. Não inserir dados financeiros reais até concluir esses testes.
