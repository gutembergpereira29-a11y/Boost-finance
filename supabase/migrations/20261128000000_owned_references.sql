create policy owned_references on public.contas
  as restrictive for all to authenticated
  using (true)
  with check ((empresa_id is null or exists (select 1 from public.empresas parent where parent.id = contas.empresa_id and parent.user_id = (select auth.uid()))));

create policy owned_references on public.cartoes
  as restrictive for all to authenticated
  using (true)
  with check ((empresa_id is null or exists (select 1 from public.empresas parent where parent.id = cartoes.empresa_id and parent.user_id = (select auth.uid()))));

create policy owned_references on public.lancamentos
  as restrictive for all to authenticated
  using (true)
  with check ((conta_id is null or exists (select 1 from public.contas parent where parent.id = lancamentos.conta_id and parent.user_id = (select auth.uid())))
    and (categoria_id is null or exists (select 1 from public.categorias parent where parent.id = lancamentos.categoria_id and parent.user_id = (select auth.uid())))
    and (empresa_id is null or exists (select 1 from public.empresas parent where parent.id = lancamentos.empresa_id and parent.user_id = (select auth.uid()))));

create policy owned_references on public.metas
  as restrictive for all to authenticated
  using (true)
  with check ((empresa_id is null or exists (select 1 from public.empresas parent where parent.id = metas.empresa_id and parent.user_id = (select auth.uid()))));

create policy owned_references on public.orcamentos
  as restrictive for all to authenticated
  using (true)
  with check ((empresa_id is null or exists (select 1 from public.empresas parent where parent.id = orcamentos.empresa_id and parent.user_id = (select auth.uid())))
    and (categoria_id is null or exists (select 1 from public.categorias parent where parent.id = orcamentos.categoria_id and parent.user_id = (select auth.uid()))));

create policy owned_references on public.dividas
  as restrictive for all to authenticated
  using (true)
  with check ((empresa_id is null or exists (select 1 from public.empresas parent where parent.id = dividas.empresa_id and parent.user_id = (select auth.uid()))));

create policy owned_references on public.agenda_eventos
  as restrictive for all to authenticated
  using (true)
  with check ((empresa_id is null or exists (select 1 from public.empresas parent where parent.id = agenda_eventos.empresa_id and parent.user_id = (select auth.uid()))));

create index if not exists lancamentos_conta_id_idx on public.lancamentos (conta_id);
create index if not exists orcamentos_categoria_id_idx on public.orcamentos (categoria_id);
