-- Frete calculado por CEP (Melhor Envio) com valor mínimo. A cotação é gravada pelo servidor
-- (função "frete") e o pedido só aceita uma cotação válida do próprio cliente.
insert into public.settings (key, value) values
  ('frete_minimo_cents', '2000'),
  ('frete_cep_origem', ''),
  ('frete_peso_kg', '0.35'),
  ('frete_dimensoes_cm', '15x15x4')
on conflict (key) do nothing;
update public.settings set value = '2000' where key = 'shipping_flat_cents' and value = '2500';

create table public.shipping_quotes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  cep text not null,
  telas integer not null,
  cents integer not null check (cents > 0),
  servico text,
  prazo_dias integer,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '2 hours'
);
create index shipping_quotes_user_idx on public.shipping_quotes (user_id, created_at desc);
alter table public.shipping_quotes enable row level security;
-- sem políticas: só o servidor (service role) grava e lê

alter table public.orders
  add column if not exists shipping_service text,
  add column if not exists shipping_prazo_dias integer;

create or replace function public.create_order(_items jsonb, _shipping jsonb default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _order_id uuid;
  _subtotal integer := 0;
  _needs boolean := false;
  _telas integer := 0;
  _it record;
  _price integer;
  _title text;
  _q public.shipping_quotes;
begin
  if _uid is null then raise exception 'nao_autenticado'; end if;
  if _items is null or jsonb_typeof(_items) <> 'array'
     or jsonb_array_length(_items) = 0 or jsonb_array_length(_items) > 50 then
    raise exception 'carrinho_vazio';
  end if;

  insert into public.orders (user_id) values (_uid) returning id into _order_id;

  for _it in
    select (e->>'product_id')::uuid as product_id,
           (e->>'format')::public.product_format as format,
           (e->>'quantity')::integer as quantity
    from jsonb_array_elements(_items) e
  loop
    if _it.quantity is null or _it.quantity < 1 or _it.quantity > 20 then raise exception 'quantidade_invalida'; end if;
    if _it.format = 'digital' and _it.quantity > 1 then raise exception 'quantidade_invalida'; end if;
    select case when _it.format = 'digital' then price_digital_cents else price_tela_cents end, title
      into _price, _title from public.products where id = _it.product_id and active;
    if _price is null then raise exception 'produto_indisponivel'; end if;
    insert into public.order_items (order_id, product_id, title, format, unit_price_cents, quantity)
    values (_order_id, _it.product_id, _title, _it.format, _price, _it.quantity);
    _subtotal := _subtotal + _price * _it.quantity;
    if _it.format = 'tela' then _needs := true; _telas := _telas + _it.quantity; end if;
  end loop;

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
    select * into _q from public.shipping_quotes
      where id = nullif(_shipping->>'quote_id', '')::uuid and user_id = _uid
        and cep = _shipping->>'cep' and telas = _telas and expires_at > now();
    if _q.id is null then raise exception 'frete_invalido'; end if;
    update public.orders set
      subtotal_cents = _subtotal, shipping_cents = _q.cents,
      total_cents = _subtotal + _q.cents, needs_shipping = true,
      shipping_service = _q.servico, shipping_prazo_dias = _q.prazo_dias,
      ship_cep = _shipping->>'cep',
      ship_rua = left(trim(_shipping->>'rua'), 200),
      ship_numero = left(trim(_shipping->>'numero'), 20),
      ship_complemento = nullif(left(trim(coalesce(_shipping->>'complemento', '')), 100), ''),
      ship_bairro = left(trim(_shipping->>'bairro'), 100),
      ship_cidade = left(trim(_shipping->>'cidade'), 100),
      ship_uf = _shipping->>'uf'
    where id = _order_id;
  else
    update public.orders set subtotal_cents = _subtotal, total_cents = _subtotal where id = _order_id;
  end if;
  return _order_id;
end $$;
revoke execute on function public.create_order(jsonb, jsonb) from public, anon;
grant execute on function public.create_order(jsonb, jsonb) to authenticated;
