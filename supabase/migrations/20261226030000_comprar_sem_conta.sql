-- Compra sem conta: o checkout cria a conta e o pedido na mesma confirmação (função comprar-sem-conta).
-- Compatível com a versão do site anterior a esta migração.

-- Cotação feita antes de existir a conta fica sem dono; quem tem o id dela pode usar.
alter table public.shipping_quotes alter column user_id drop not null;

-- Chave aleatória criada no navegador do visitante: repetir a confirmação não duplica o pedido
-- e permite abrir o pagamento dele sem login.
alter table public.orders add column chave_visitante uuid unique;

-- Limite de tentativas das funções públicas (sem login).
create table public.tentativas (
  id bigint generated always as identity primary key,
  chave text not null,
  criada_em timestamptz not null default now()
);
create index tentativas_chave_idx on public.tentativas (chave, criada_em);
create index tentativas_criada_idx on public.tentativas (criada_em);
alter table public.tentativas enable row level security;
revoke all on public.tentativas from anon, authenticated;
-- sem políticas: só o servidor (service role) usa, por dentro_do_limite

create function public.dentro_do_limite(_chave text, _max integer, _janela interval)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(_chave, 0));
  delete from public.tentativas where criada_em < now() - interval '1 day';
  if (select count(*) from public.tentativas where chave = _chave and criada_em > now() - _janela) >= _max then return false; end if;
  insert into public.tentativas (chave) values (_chave);
  return true;
end $$;
revoke execute on function public.dentro_do_limite(text, integer, interval) from public, anon, authenticated;
grant execute on function public.dentro_do_limite(text, integer, interval) to service_role;

-- Igual à anterior, mas o servidor também pode conferir (cupom do visitante).
create or replace function public.conferir_cupom(_code text, _items jsonb)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare _c public.coupons; _sub integer; _eleg integer; _d integer;
begin
  if auth.uid() is null and coalesce(auth.role(), '') <> 'service_role' then raise exception 'nao_autenticado'; end if;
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
grant execute on function public.conferir_cupom(text, jsonb) to service_role;

-- O corpo de create_order passa para cá, recebendo o cliente. Só o servidor chama direto.
create function public.create_order_para(_uid uuid, _items jsonb, _shipping jsonb, _cupom text, _chave uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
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

  insert into public.orders (user_id, chave_visitante) values (_uid, _chave) returning id into _order_id;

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
      where id = nullif(_shipping->>'quote_id', '')::uuid and (user_id = _uid or user_id is null)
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
revoke execute on function public.create_order_para(uuid, jsonb, jsonb, text, uuid) from public, anon, authenticated;
grant execute on function public.create_order_para(uuid, jsonb, jsonb, text, uuid) to service_role;

create or replace function public.create_order(_items jsonb, _shipping jsonb default null, _cupom text default null)
returns uuid language sql security definer set search_path = public as $$
  select public.create_order_para(auth.uid(), _items, _shipping, _cupom, null)
$$;

notify pgrst, 'reload schema';
