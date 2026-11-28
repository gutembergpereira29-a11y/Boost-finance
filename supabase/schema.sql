-- Phase 2 additions for the original Boost Finance database.
-- Inspect existing structures before applying on a database with existing tables.
begin;

create table if not exists public.dividas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  empresa_id text,
  nome text not null check (btrim(nome) <> ''),
  tipo text not null default 'outra' check (tipo in ('cartao','cheque','emprestimo','outra')),
  valor_total bigint not null check (valor_total > 0 and valor_total <= 9007199254740991),
  taxa_juros_mensal numeric(6,2) not null check (taxa_juros_mensal between 0 and 1000),
  parcela bigint not null default 0 check (parcela >= 0 and parcela <= 9007199254740991),
  vencimento date,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table public.dividas add column if not exists tipo text not null default 'outra'
  check (tipo in ('cartao','cheque','emprestimo','outra'));
alter table public.dividas enable row level security;
create index if not exists dividas_fase2_ativas_idx on public.dividas(user_id,created_at desc) where deleted_at is null;

create table if not exists public.notificacoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo text not null,
  titulo text not null,
  texto text not null,
  lida boolean not null default false,
  criada_em timestamptz not null default now(),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
alter table public.notificacoes enable row level security;
create index if not exists notificacoes_fase2_idx on public.notificacoes(user_id,criada_em desc) where deleted_at is null;

do $$
declare tabela text;
begin
  foreach tabela in array array['dividas','notificacoes'] loop
    if not exists(select 1 from pg_policies where schemaname='public' and tablename=tabela
      and policyname='fase2_proprietario') then
      execute format('create policy fase2_proprietario on public.%I for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()))',tabela);
    end if;
    if not exists(select 1 from pg_policies where schemaname='public' and tablename=tabela
      and policyname='fase2_restringir_proprietario') then
      execute format('create policy fase2_restringir_proprietario on public.%I as restrictive for all to anon, authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()))',tabela);
    end if;
  end loop;
end $$;

commit;
