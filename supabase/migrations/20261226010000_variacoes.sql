-- Produto principal com variações. Cada arte passa a ter variações criadas no admin
-- (nome, física ou digital, preço, ativa) e uma delas é a principal.
-- O valor 'tela' do enum product_format passa a significar "produto físico, com frete".
-- As colunas products.price_*_cents continuam existindo e sincronizadas, para a versão
-- do site que ainda está no ar.

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  format public.product_format not null,
  description text not null default '',
  price_cents integer not null check (price_cents > 0),
  active boolean not null default true,
  is_primary boolean not null default false,
  sort_order integer not null default 0,
  -- embalagem da variação física; vazio usa o padrão de settings (frete_peso_kg, frete_dimensoes_cm)
  weight_kg numeric(6,3) check (weight_kg > 0),
  width_cm numeric(6,1) check (width_cm > 0),
  height_cm numeric(6,1) check (height_cm > 0),
  length_cm numeric(6,1) check (length_cm > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index product_variants_product_idx on public.product_variants (product_id, sort_order);
create unique index product_variants_uma_principal on public.product_variants (product_id) where is_primary;
create trigger product_variants_updated_at before update on public.product_variants
  for each row execute function public.set_updated_at();

alter table public.product_variants enable row level security;
revoke all on public.product_variants from anon, authenticated;
grant select on public.product_variants to anon;
grant select, insert, update, delete on public.product_variants to authenticated;
create policy "publico le variacoes ativas" on public.product_variants for select to anon
  using (active and product_id in (select id from public.products where active));
create policy "logado le ativas, admin le todas" on public.product_variants for select to authenticated
  using ((active and product_id in (select id from public.products where active))
         or (select public.has_role((select auth.uid()), 'admin')));
create policy "admin cria variacao" on public.product_variants for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin edita variacao" on public.product_variants for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin apaga variacao" on public.product_variants for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

-- arquivo próprio de uma variação digital (sem ele, vale o original da arte em product_files)
create table public.variant_files (
  variant_id uuid primary key references public.product_variants(id) on delete cascade,
  file_path text not null,
  file_name text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.variant_files enable row level security;
revoke all on public.variant_files from anon, authenticated;
grant select, insert, update, delete on public.variant_files to authenticated;
create policy "admin gerencia arquivos de variacao" on public.variant_files for all to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

-- artes que já existem: tela como principal e digital como variação, com os preços atuais
insert into public.product_variants (product_id, name, format, description, price_cents, is_primary, sort_order)
select id, 'Tela 15x15', 'tela', 'Canvas de borda grossa, sem moldura.', price_tela_cents, true, 0
from public.products where price_tela_cents is not null;
insert into public.product_variants (product_id, name, format, price_cents, is_primary, sort_order)
select id, 'Digital', 'digital', price_digital_cents, price_tela_cents is null, 1
from public.products where price_digital_cents is not null;

alter table public.order_items
  add column variant_id uuid references public.product_variants(id) on delete set null,
  add column variant_name text;
create index order_items_variant_idx on public.order_items (variant_id);
update public.order_items i set variant_id = v.id, variant_name = v.name
from public.product_variants v where v.product_id = i.product_id and v.format = i.format;

-- a cotação passa a valer só para o conjunto exato de itens (variações podem ter pesos diferentes)
alter table public.shipping_quotes add column itens_key text;

-- Compatibilidade nos dois sentidos com products.price_*_cents ---------------------------
-- pg_trigger_depth() = 0 evita que um gatilho dispare o outro.
create or replace function public.variacao_padrao(_product_id uuid, _format public.product_format)
returns uuid language sql stable set search_path = public as $$
  select id from public.product_variants
  where product_id = _product_id and format = _format and active
  order by is_primary desc, sort_order, created_at, id limit 1
$$;
revoke execute on function public.variacao_padrao(uuid, public.product_format) from public, anon, authenticated;

create or replace function public.variacoes_para_produto()
returns trigger language plpgsql security definer set search_path = public as $$
declare _pid uuid := case when tg_op = 'DELETE' then old.product_id else new.product_id end;
begin
  update public.products set
    price_tela_cents = (select price_cents from public.product_variants where id = public.variacao_padrao(_pid, 'tela')),
    price_digital_cents = (select price_cents from public.product_variants where id = public.variacao_padrao(_pid, 'digital'))
  where id = _pid;
  return null;
end $$;
revoke execute on function public.variacoes_para_produto() from public, anon, authenticated;
create trigger variacoes_para_produto after insert or update or delete on public.product_variants
  for each row when (pg_trigger_depth() = 0) execute function public.variacoes_para_produto();

create or replace function public.produto_para_variacoes()
returns trigger language plpgsql security definer set search_path = public as $$
declare _f public.product_format; _preco integer; _antes integer; _vid uuid;
begin
  foreach _f in array array['tela', 'digital']::public.product_format[] loop
    _preco := case when _f = 'tela' then new.price_tela_cents else new.price_digital_cents end;
    _antes := case when tg_op = 'INSERT' then null when _f = 'tela' then old.price_tela_cents else old.price_digital_cents end;
    continue when _preco is not distinct from _antes;
    if _preco is null then
      update public.product_variants set active = false where product_id = new.id and format = _f;
      continue;
    end if;
    _vid := public.variacao_padrao(new.id, _f);
    if _vid is null then
      select id into _vid from public.product_variants where product_id = new.id and format = _f
        order by is_primary desc, sort_order, created_at, id limit 1;
    end if;
    if _vid is not null then
      update public.product_variants set price_cents = _preco, active = true where id = _vid;
    else
      insert into public.product_variants (product_id, name, format, description, price_cents, is_primary, sort_order)
      values (new.id,
        case when _f = 'tela' then 'Tela 15x15' else 'Digital' end, _f,
        case when _f = 'tela' then 'Canvas de borda grossa, sem moldura.' else '' end,
        _preco,
        not exists (select 1 from public.product_variants where product_id = new.id and is_primary),
        case when _f = 'tela' then 0 else 1 end);
    end if;
  end loop;
  return null;
end $$;
revoke execute on function public.produto_para_variacoes() from public, anon, authenticated;
create trigger produto_para_variacoes after insert or update of price_tela_cents, price_digital_cents on public.products
  for each row when (pg_trigger_depth() = 0) execute function public.produto_para_variacoes();

-- Salva a arte e as variações de uma vez só. Roda com as permissões de quem chama (só admin passa no RLS).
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
    insert into public.products (title, slug, description, art_image_url, mockup_image_url, active, sort_order)
    values (_produto->>'title', _produto->>'slug', coalesce(_produto->>'description', ''),
      _produto->>'art_image_url', _produto->>'mockup_image_url',
      (_produto->>'active')::boolean, coalesce((_produto->>'sort_order')::integer, 0))
    returning id into _id;
  else
    update public.products set
      title = _produto->>'title', slug = _produto->>'slug', description = coalesce(_produto->>'description', ''),
      art_image_url = coalesce(_produto->>'art_image_url', art_image_url),
      mockup_image_url = coalesce(_produto->>'mockup_image_url', mockup_image_url),
      active = (_produto->>'active')::boolean, sort_order = coalesce((_produto->>'sort_order')::integer, 0)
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
  return _id;
end $$;
revoke execute on function public.salvar_produto(jsonb, jsonb) from public, anon;
grant execute on function public.salvar_produto(jsonb, jsonb) to authenticated;
