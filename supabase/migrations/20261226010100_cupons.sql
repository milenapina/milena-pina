-- Cupons de desconto (site inteiro ou artes escolhidas) e create_order com variações e cupom.
-- Regras: percentual ou valor fixo por pedido; validade e limite de uso opcionais; desconto só nos
-- produtos, nunca no frete; um cupom por pedido; os produtos nunca saem por menos de R$ 1,00.

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9_-]{3,30}$'),
  kind text not null check (kind in ('percentual', 'fixo')),
  value integer not null check (value > 0), -- percentual: 1 a 100; fixo: centavos
  all_products boolean not null default true,
  expires_at timestamptz,
  max_uses integer check (max_uses > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind <> 'percentual' or value <= 100)
);
create trigger coupons_updated_at before update on public.coupons
  for each row execute function public.set_updated_at();
create table public.coupon_products (
  coupon_id uuid not null references public.coupons(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  primary key (coupon_id, product_id)
);
create index coupon_products_product_idx on public.coupon_products (product_id);

alter table public.coupons enable row level security;
alter table public.coupon_products enable row level security;
revoke all on public.coupons, public.coupon_products from anon, authenticated;
grant select, insert, update, delete on public.coupons, public.coupon_products to authenticated;
create policy "admin gerencia cupons" on public.coupons for all to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin gerencia artes do cupom" on public.coupon_products for all to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

alter table public.orders
  add column coupon_id uuid references public.coupons(id) on delete set null,
  add column coupon_code text,
  add column discount_cents integer not null default 0 check (discount_cents >= 0);
create index orders_coupon_idx on public.orders (coupon_id) where coupon_id is not null;
alter table public.order_items
  add column discount_cents integer not null default 0 check (discount_cents >= 0);

-- Usos: pedidos pagos, mais os que aguardam pagamento há menos de 3 dias (seguram a vaga).
-- O mesmo prazo está em functions/mp-checkout (CUPOM_DIAS). Vira a coluna "usos" na API.
create or replace function public.usos(_c public.coupons)
returns integer language sql stable security invoker set search_path = public as $$
  select count(*)::integer from public.orders
  where coupon_id = _c.id and status <> 'cancelado'
    and (status <> 'aguardando_pagamento' or created_at > now() - interval '3 days')
$$;
revoke execute on function public.usos(public.coupons) from public, anon;
grant execute on function public.usos(public.coupons) to authenticated;

-- Encontra o cupom e confere se ainda vale. _travar serializa pedidos simultâneos no limite de uso.
create or replace function public.cupom_valido(_code text, _travar boolean)
returns public.coupons language plpgsql set search_path = public as $$
declare _c public.coupons; _cod text := upper(trim(coalesce(_code, '')));
begin
  if _travar then select * into _c from public.coupons where code = _cod for update;
  else select * into _c from public.coupons where code = _cod; end if;
  if _c.id is null or not _c.active then raise exception 'cupom_invalido'; end if;
  if _c.expires_at is not null and _c.expires_at <= now() then raise exception 'cupom_expirado'; end if;
  if _c.max_uses is not null and public.usos(_c) >= _c.max_uses then raise exception 'cupom_esgotado'; end if;
  return _c;
end $$;
revoke execute on function public.cupom_valido(text, boolean) from public, anon, authenticated;

-- Valor do desconto. _elegivel: soma dos itens que participam; _subtotal: soma de todos os produtos.
create or replace function public.valor_desconto(_c public.coupons, _elegivel integer, _subtotal integer)
returns integer language sql immutable set search_path = public as $$
  select greatest(0, least(
    case when _c.kind = 'percentual' then round(_elegivel::numeric * _c.value / 100)::integer else _c.value end,
    _elegivel, _subtotal - 100))
$$;
revoke execute on function public.valor_desconto(public.coupons, integer, integer) from public, anon, authenticated;

-- Variação pedida no carrinho. Carrinhos da versão anterior mandam só product_id + format.
create or replace function public.variacao_do_item(_e jsonb)
returns uuid language sql stable set search_path = public as $$
  select v.id from public.product_variants v join public.products p on p.id = v.product_id
  where p.active and v.active and v.id = coalesce(
    nullif(_e->>'variant_id', '')::uuid,
    public.variacao_padrao((_e->>'product_id')::uuid, (_e->>'format')::public.product_format))
$$;
revoke execute on function public.variacao_do_item(jsonb) from public, anon, authenticated;

-- Prévia do cupom no checkout. Quem decide de fato é create_order.
create or replace function public.conferir_cupom(_code text, _items jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare _c public.coupons; _sub integer; _eleg integer; _d integer;
begin
  if auth.uid() is null then raise exception 'nao_autenticado'; end if;
  if _items is null or jsonb_typeof(_items) <> 'array' or jsonb_array_length(_items) not between 1 and 50 then
    raise exception 'carrinho_vazio';
  end if;
  if exists (select 1 from jsonb_array_elements(_items) e where coalesce((e->>'quantity')::integer, 0) not between 1 and 20) then
    raise exception 'quantidade_invalida';
  end if;
  _c := public.cupom_valido(_code, false);
  select coalesce(sum(v.price_cents * (e->>'quantity')::integer), 0),
         coalesce(sum(v.price_cents * (e->>'quantity')::integer) filter (where _c.all_products
           or exists (select 1 from public.coupon_products cp where cp.coupon_id = _c.id and cp.product_id = v.product_id)), 0)
    into _sub, _eleg
  from jsonb_array_elements(_items) e join public.product_variants v on v.id = public.variacao_do_item(e);
  _d := public.valor_desconto(_c, _eleg, _sub);
  if _d <= 0 then raise exception 'cupom_nao_se_aplica'; end if;
  return jsonb_build_object('code', _c.code, 'discount_cents', _d, 'kind', _c.kind, 'value', _c.value, 'all_products', _c.all_products);
end $$;
revoke execute on function public.conferir_cupom(text, jsonb) from public, anon;
grant execute on function public.conferir_cupom(text, jsonb) to authenticated;

-- Um parâmetro novo cria outra função; a antiga sai na mesma transação. Chamadas com 2 parâmetros seguem valendo.
drop function public.create_order(jsonb, jsonb);
create function public.create_order(_items jsonb, _shipping jsonb default null, _cupom text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _order_id uuid;
  _subtotal integer := 0;
  _needs boolean := false;
  _telas integer := 0;
  _it jsonb;
  _qtd integer;
  _v record;
  _q public.shipping_quotes;
  _key text;
  _c public.coupons;
  _eleg integer;
  _desc integer := 0;
begin
  if _uid is null then raise exception 'nao_autenticado'; end if;
  if not exists (select 1 from public.profiles where id = _uid and cpf is not null and termos_aceitos_em is not null) then
    raise exception 'cadastro_incompleto';
  end if;
  if _items is null or jsonb_typeof(_items) <> 'array'
     or jsonb_array_length(_items) = 0 or jsonb_array_length(_items) > 50 then
    raise exception 'carrinho_vazio';
  end if;

  -- antes de criar o pedido, para ele mesmo não contar como uso
  if nullif(trim(coalesce(_cupom, '')), '') is not null then _c := public.cupom_valido(_cupom, true); end if;

  insert into public.orders (user_id) values (_uid) returning id into _order_id;

  for _it in select value from jsonb_array_elements(_items) loop
    _qtd := (_it->>'quantity')::integer;
    select v.id, v.product_id, v.name, v.format, v.price_cents, p.title into _v
      from public.product_variants v join public.products p on p.id = v.product_id
      where v.id = public.variacao_do_item(_it);
    if _v.id is null then raise exception 'produto_indisponivel'; end if;
    if _qtd is null or _qtd < 1 or _qtd > 20 or (_v.format = 'digital' and _qtd > 1) then raise exception 'quantidade_invalida'; end if;
    insert into public.order_items (order_id, product_id, title, format, unit_price_cents, quantity, variant_id, variant_name)
    values (_order_id, _v.product_id, _v.title, _v.format, _v.price_cents, _qtd, _v.id, _v.name);
    _subtotal := _subtotal + _v.price_cents * _qtd;
    if _v.format = 'tela' then _needs := true; _telas := _telas + _qtd; end if;
  end loop;

  if _c.id is not null then
    select coalesce(sum(unit_price_cents * quantity), 0) into _eleg from public.order_items i
      where order_id = _order_id and (_c.all_products
        or exists (select 1 from public.coupon_products cp where cp.coupon_id = _c.id and cp.product_id = i.product_id));
    _desc := public.valor_desconto(_c, _eleg, _subtotal);
    if _desc <= 0 then raise exception 'cupom_nao_se_aplica'; end if;
    -- reparte o desconto entre os itens participantes; a soma fecha exata em _desc
    update public.order_items i set discount_cents = r.d from (
      select id, (round(_desc::numeric * acum / _eleg) - round(_desc::numeric * (acum - linha) / _eleg))::integer as d
      from (select id, unit_price_cents * quantity as linha,
                   sum(unit_price_cents * quantity) over (order by id) as acum
            from public.order_items x where order_id = _order_id and (_c.all_products
              or exists (select 1 from public.coupon_products cp where cp.coupon_id = _c.id and cp.product_id = x.product_id))) l
    ) r where i.id = r.id;
  end if;

  if _needs then
    if _shipping is null
       or coalesce(_shipping->>'cep', '') !~ '^[0-9]{8}$'
       or length(trim(coalesce(_shipping->>'rua', ''))) = 0
       or length(trim(coalesce(_shipping->>'numero', ''))) = 0
       or length(trim(coalesce(_shipping->>'bairro', ''))) = 0
       or length(trim(coalesce(_shipping->>'cidade', ''))) = 0
       or coalesce(_shipping->>'uf', '') !~ '^[A-Z]{2}$' then
      raise exception 'endereco_invalido';
    end if;
    select string_agg(k, ',' order by k collate "C") into _key from (
      select variant_id || ':' || sum(quantity) as k from public.order_items
      where order_id = _order_id and format = 'tela' group by variant_id) t;
    select * into _q from public.shipping_quotes
      where id = nullif(_shipping->>'quote_id', '')::uuid and user_id = _uid
        and cep = _shipping->>'cep' and telas = _telas and expires_at > now()
        and (itens_key is null or itens_key = _key);
    if _q.id is null then raise exception 'frete_invalido'; end if;
    update public.orders set
      needs_shipping = true, shipping_cents = _q.cents,
      shipping_service = _q.servico, shipping_prazo_dias = _q.prazo_dias,
      ship_cep = _shipping->>'cep',
      ship_rua = left(trim(_shipping->>'rua'), 200),
      ship_numero = left(trim(_shipping->>'numero'), 20),
      ship_complemento = nullif(left(trim(coalesce(_shipping->>'complemento', '')), 100), ''),
      ship_bairro = left(trim(_shipping->>'bairro'), 100),
      ship_cidade = left(trim(_shipping->>'cidade'), 100),
      ship_uf = _shipping->>'uf'
    where id = _order_id;
  end if;

  update public.orders set
    subtotal_cents = _subtotal, discount_cents = _desc, coupon_id = _c.id, coupon_code = _c.code,
    total_cents = _subtotal - _desc + shipping_cents
  where id = _order_id;
  return _order_id;
end $$;
revoke execute on function public.create_order(jsonb, jsonb, text) from public, anon;
grant execute on function public.create_order(jsonb, jsonb, text) to authenticated;

-- Salva o cupom e as artes dele de uma vez só (admin, pelo RLS).
create or replace function public.salvar_cupom(_cupom jsonb, _artes uuid[])
returns uuid language plpgsql security invoker set search_path = public as $$
declare _id uuid := nullif(_cupom->>'id', '')::uuid; _todas boolean := (_cupom->>'all_products')::boolean;
begin
  if not public.has_role(auth.uid(), 'admin') then raise exception 'acesso_restrito'; end if;
  if not _todas and coalesce(cardinality(_artes), 0) = 0 then raise exception 'escolha_artes'; end if;
  if _id is null then
    insert into public.coupons (code, kind, value, all_products, expires_at, max_uses, active)
    values (upper(trim(_cupom->>'code')), _cupom->>'kind', (_cupom->>'value')::integer, _todas,
      (_cupom->>'expires_at')::timestamptz, (_cupom->>'max_uses')::integer, (_cupom->>'active')::boolean)
    returning id into _id;
  else
    update public.coupons set code = upper(trim(_cupom->>'code')), kind = _cupom->>'kind', value = (_cupom->>'value')::integer,
      all_products = _todas, expires_at = (_cupom->>'expires_at')::timestamptz,
      max_uses = (_cupom->>'max_uses')::integer, active = (_cupom->>'active')::boolean
    where id = _id;
    if not found then raise exception 'cupom_nao_encontrado'; end if;
  end if;
  delete from public.coupon_products where coupon_id = _id;
  if not _todas then
    insert into public.coupon_products (coupon_id, product_id) select distinct _id, a from unnest(_artes) a;
  end if;
  return _id;
end $$;
revoke execute on function public.salvar_cupom(jsonb, uuid[]) from public, anon;
grant execute on function public.salvar_cupom(jsonb, uuid[]) to authenticated;

notify pgrst, 'reload schema';
