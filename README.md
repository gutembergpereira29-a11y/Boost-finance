# Boost Finance

Gestão financeira pessoal e empresarial em português do Brasil, com valores em reais. A aplicação usa React, Vite, TypeScript, Tailwind CSS, Supabase Auth e PostgreSQL com RLS.

- [Produção](https://boost-finance-v2.netlify.app/)
- [Versão fixa de testes](https://6b0a3c332b2ed5080cb92125--boost-finance-v2.netlify.app/)

## Executar localmente

1. Use Node.js 22 ou superior.
2. Execute `npm ci`.
3. Configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` em `.env.local`, usando `.env.example` como referência. Use a chave pública do Supabase.
4. Execute `npm run dev`. Para validar produção, execute `npm run build`.

O projeto Netlify `boost-finance-v2` está ligado à branch `main`. O arquivo `netlify.toml` define o build, a saída em `dist` e o redirecionamento das rotas internas. As alterações de isolamento no banco existente estão em `supabase/migrations`.

## Registro da Fase 1

Implementados cadastro, login, recuperação, rotas protegidas, empresas, contas, categorias, lançamentos, agenda, contas a pagar e receber, dashboard e preferências. As preferências de interface são salvas no navegador por usuário. O cadastro e o fluxo de recuperação dependem da entrega de e-mails do Supabase Auth. A exclusão de lançamentos é lógica e empresas arquivadas podem ser reativadas.

| Verificação | Resultado |
| --- | --- |
| Instalação limpa e build | `npm ci` e `npm run build` passaram. |
| Netlify | Deploy de produção concluído. A raiz, a rota de login e a rota de cadastro no link fixo responderam com HTTP 200. |
| Supabase real | Login, criação e edição de empresa, entrada, saída, edição, pagamento, exclusão lógica, logout, novo login e leitura persistida passaram via API. |
| RLS | Leitura, edição e referência entre usuários foram bloqueadas nos cenários testados. A verificação SQL usou uma transação revertida. |
| Interface com API simulada | Cadastro, solicitação de recuperação, login, empresa, lançamentos, pagamento, confirmação de exclusão, filtros, tema, persistência após atualização, logout, novo login e responsividade em 375 e 1366 px passaram. |
| Cadastro e recuperação por e-mail | A confirmação de e-mail está ativa. A tentativa real com endereço reservado retornou `email_address_invalid`. A entrega dos e-mails, a lista de redirecionamentos e a redefinição pelo link permanecem pendentes de validação. |

Fases 2 e 3 aguardam a validação da Fase 1.

## Fase 2 do site original

A branch de trabalho usa `site-original/` como diretório estático. Ela preserva
a integração do site oficial com seu projeto Supabase original e o estado legado
em `app_state`. Os IDs empresariais desse estado são texto. O tipo existente da
coluna `dividas.empresa_id` precisa ser conferido antes da migração.

- Execute `node --test tests/finance.test.cjs` para testar juros, projeção, saldo e parcelas.
- Revise `supabase/schema.sql` com acesso administrativo ao Supabase original.
- Para a rotina de entrega ainda pendente, as variáveis exclusivas do servidor
  serão `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `VAPID_PUBLIC_KEY`,
  `VAPID_PRIVATE_KEY` e `VAPID_SUBJECT`. As chaves privadas ficam nos segredos
  da Edge Function. A configuração da rotina agendada deverá usar Supabase Vault.

Dívidas, cenários de projeção, leitura manual das notificações existentes e
validação de anexos foram implementados na branch de trabalho. A migração e a
publicação dependem da inspeção do banco original. A importação OFX/CSV tem prévia e deduplicação em conta e aguarda validação com dados reais. O histórico
persistente de notificações e entrega agendada ainda estão pendentes.
