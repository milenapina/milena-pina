-- Série de cada arte e box: um produto que reúne outras artes num pacote só.
-- O box usa as mesmas variações (preço, frete, cupom e pedido não mudam). O que muda é a entrega digital:
-- quem compra a variação digital do box recebe o original de cada arte de box_items.

alter table public.products add column serie text not null default '' check (length(serie) <= 60);

create table public.box_items (
  box_id uuid not null references public.products(id) on delete cascade,
  product_id uuid not null references public.products(id),
  sort_order integer not null default 0,
  primary key (box_id, product_id),
  check (box_id <> product_id)
);
create index box_items_product_idx on public.box_items (product_id);

alter table public.box_items enable row level security;
revoke all on public.box_items from anon, authenticated;
grant select on public.box_items to anon;
grant select, insert, update, delete on public.box_items to authenticated;
create policy "publico le box ativo" on public.box_items for select to anon
  using (box_id in (select id from public.products where active));
create policy "logado le box ativo, admin le todos" on public.box_items for select to authenticated
  using (box_id in (select id from public.products where active)
         or (select public.has_role((select auth.uid()), 'admin')));
create policy "admin cria item de box" on public.box_items for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin edita item de box" on public.box_items for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin apaga item de box" on public.box_items for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- Igual à anterior, mais a série e as artes do box.
create or replace function public.salvar_produto(_produto jsonb, _variacoes jsonb)
returns uuid language plpgsql security invoker set search_path = public as $$
declare _id uuid := nullif(_produto->>'id', '')::uuid; _v jsonb; _vid uuid; _ids uuid[] := '{}'; _i integer := 0; _principal uuid;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'acesso_restrito'; end if;
  if _variacoes is null or jsonb_typeof(_variacoes) <> 'array' or jsonb_array_length(_variacoes) = 0 then
    raise exception 'sem_variacao';
  end if;
  if jsonb_array_length(_variacoes) > 30 then raise exception 'variacoes_demais'; end if;
  if (select count(*) from jsonb_array_elements(_variacoes) e where (e->>'is_primary')::boolean) <> 1 then
    raise exception 'uma_principal';
  end if;
  if (select count(distinct lower(trim(e->>'name'))) from jsonb_array_elements(_variacoes) e) <> jsonb_array_length(_variacoes) then
    raise exception 'nome_repetido';
  end if;

  if _id is null then
    insert into public.products (title, slug, description, art_image_url, mockup_image_url, active, sort_order, serie)
    values (_produto->>'title', _produto->>'slug', coalesce(_produto->>'description', ''),
      _produto->>'art_image_url', _produto->>'mockup_image_url',
      (_produto->>'active')::boolean, coalesce((_produto->>'sort_order')::integer, 0),
      trim(coalesce(_produto->>'serie', '')))
    returning id into _id;
  else
    update public.products set
      title = _produto->>'title', slug = _produto->>'slug', description = coalesce(_produto->>'description', ''),
      art_image_url = coalesce(_produto->>'art_image_url', art_image_url),
      mockup_image_url = coalesce(_produto->>'mockup_image_url', mockup_image_url),
      active = (_produto->>'active')::boolean, sort_order = coalesce((_produto->>'sort_order')::integer, 0),
      serie = trim(coalesce(_produto->>'serie', serie))
    where id = _id;
    if not found then raise exception 'produto_nao_encontrado'; end if;
  end if;

  update public.product_variants set is_primary = false where product_id = _id and is_primary;
  for _v in select value from jsonb_array_elements(_variacoes) with ordinality order by ordinality loop
    _vid := nullif(_v->>'id', '')::uuid;
    if _vid is null then
      insert into public.product_variants (product_id, name, format, price_cents)
      values (_id, trim(_v->>'name'), (_v->>'format')::public.product_format, (_v->>'price_cents')::integer)
      returning id into _vid;
    end if;
    -- o tipo de uma variação existente não muda: pedidos antigos dependem dele
    update public.product_variants set
      name = trim(_v->>'name'), description = coalesce(trim(_v->>'description'), ''),
      price_cents = (_v->>'price_cents')::integer, active = (_v->>'active')::boolean, sort_order = _i,
      weight_kg = case when format = 'tela' then (_v->>'weight_kg')::numeric end,
      width_cm = case when format = 'tela' then (_v->>'width_cm')::numeric end,
      height_cm = case when format = 'tela' then (_v->>'height_cm')::numeric end,
      length_cm = case when format = 'tela' then (_v->>'length_cm')::numeric end
    where id = _vid and product_id = _id;
    if not found then raise exception 'variacao_nao_encontrada'; end if;
    if (_v->>'is_primary')::boolean then _principal := _vid; end if;
    _ids := _ids || _vid;
    _i := _i + 1;
  end loop;
  delete from public.product_variants where product_id = _id and id <> all(_ids);
  update public.product_variants set is_primary = true where id = _principal;
  -- 'box' ausente: a composição fica como está (versão do admin sem este campo)
  if jsonb_typeof(_produto->'box') = 'array' then
    if jsonb_array_length(_produto->'box') > 0 and (
      exists (select 1 from public.box_items where product_id = _id)
      or exists (select 1 from public.box_items where box_id::text in (select jsonb_array_elements_text(_produto->'box')))
    ) then raise exception 'box_dentro_de_box'; end if;
    delete from public.box_items where box_id = _id;
    insert into public.box_items (box_id, product_id, sort_order)
    select _id, value::uuid, ordinality - 1 from jsonb_array_elements_text(_produto->'box') with ordinality;
  end if;
  return _id;
end $$;

notify pgrst, 'reload schema';
