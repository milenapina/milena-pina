-- Login com Google: quem entra pelo Google chega sem CPF e sem aceite dos termos.
-- O perfil fica incompleto até a pessoa preencher /completar-cadastro; sem isso não há pedido.

insert into public.settings (key, value) values ('login_google', 'false') on conflict (key) do nothing;

-- Nome vindo do Google (full_name/name) quando o cadastro não traz "nome".
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare _cpf text := nullif(regexp_replace(coalesce(new.raw_user_meta_data->>'cpf', ''), '[^0-9]', '', 'g'), '');
begin
  if _cpf is not null and not public.cpf_valido(_cpf) then raise exception 'CPF inválido'; end if;
  insert into public.profiles (id, nome, email, cpf, marketing_opt_in, termos_aceitos_em)
  values (
    new.id,
    left(coalesce(nullif(new.raw_user_meta_data->>'nome', ''), new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), 150),
    new.email,
    _cpf,
    coalesce(new.raw_user_meta_data->>'marketing_opt_in', '') = 'true',
    case when coalesce(new.raw_user_meta_data->>'aceitou_termos', '') = 'true' then now() end
  );
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Completa o perfil (nome, CPF, aceite). O CPF só pode ser definido uma vez.
create or replace function public.completar_cadastro(_nome text, _cpf text, _marketing boolean, _aceitou boolean)
returns void language plpgsql security definer set search_path = public as $$
declare _uid uuid := auth.uid(); _c text := regexp_replace(coalesce(_cpf, ''), '[^0-9]', '', 'g'); _atual text;
begin
  if _uid is null then raise exception 'nao_autenticado'; end if;
  if length(trim(coalesce(_nome, ''))) < 3 then raise exception 'nome_invalido'; end if;
  if not coalesce(_aceitou, false) then raise exception 'termos_obrigatorios'; end if;
  select cpf into _atual from public.profiles where id = _uid;
  if _atual is null then
    if not public.cpf_valido(_c) then raise exception 'cpf_invalido'; end if;
    if exists (select 1 from public.profiles where cpf = _c and id <> _uid) then raise exception 'cpf_em_uso'; end if;
  end if;
  update public.profiles set
    nome = left(trim(_nome), 150),
    cpf = coalesce(_atual, _c),
    marketing_opt_in = coalesce(_marketing, false),
    termos_aceitos_em = coalesce(termos_aceitos_em, now())
  where id = _uid;
end $$;
revoke execute on function public.completar_cadastro(text, text, boolean, boolean) from public, anon;
grant execute on function public.completar_cadastro(text, text, boolean, boolean) to authenticated;

-- Pedido só com cadastro completo (CPF e termos).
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
  if not exists (select 1 from public.profiles where id = _uid and cpf is not null and termos_aceitos_em is not null) then
    raise exception 'cadastro_incompleto';
  end if;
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
