-- Pina: esquema inicial da loja
create type public.app_role as enum ('admin');
create type public.order_status as enum ('aguardando_pagamento','pago','em_producao','enviado','entregue','cancelado');
create type public.product_format as enum ('digital','tela');

create or replace function public.cpf_valido(_cpf text)
returns boolean language plpgsql immutable set search_path = public as $$
declare d int[]; s int; i int; r int;
begin
  if _cpf is null or _cpf !~ '^[0-9]{11}$' then return false; end if;
  if _cpf = repeat(substr(_cpf, 1, 1), 11) then return false; end if;
  d := string_to_array(_cpf, null)::int[];
  s := 0; for i in 1..9 loop s := s + d[i] * (11 - i); end loop;
  r := (s * 10) % 11; if r = 10 then r := 0; end if;
  if r <> d[10] then return false; end if;
  s := 0; for i in 1..10 loop s := s + d[i] * (12 - i); end loop;
  r := (s * 10) % 11; if r = 10 then r := 0; end if;
  return r = d[11];
end $$;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin new.updated_at := now(); return new; end $$;

-- perfis ---------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  email text,
  cpf text unique check (cpf is null or public.cpf_valido(cpf)),
  telefone text,
  marketing_opt_in boolean not null default false,
  termos_aceitos_em timestamptz,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
grant select on public.profiles to authenticated;
grant update (nome, telefone, marketing_opt_in) on public.profiles to authenticated;

-- papéis ----------------------------------------------------------------
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  unique (user_id, role)
);
alter table public.user_roles enable row level security;
grant select on public.user_roles to authenticated;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "le os proprios papeis" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()));
create policy "dono ou admin le perfil" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "dono atualiza perfil" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare _cpf text := nullif(regexp_replace(coalesce(new.raw_user_meta_data->>'cpf', ''), '[^0-9]', '', 'g'), '');
begin
  if _cpf is not null and not public.cpf_valido(_cpf) then raise exception 'CPF inválido'; end if;
  insert into public.profiles (id, nome, email, cpf, marketing_opt_in, termos_aceitos_em)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data->>'nome', ''), 150),
    new.email,
    _cpf,
    coalesce(new.raw_user_meta_data->>'marketing_opt_in', '') = 'true',
    case when coalesce(new.raw_user_meta_data->>'aceitou_termos', '') = 'true' then now() end
  );
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- CPF já usado? (para mensagem amigável no cadastro, sem expor dados)
create or replace function public.cpf_em_uso(_cpf text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where cpf = regexp_replace(_cpf, '[^0-9]', '', 'g'))
$$;
grant execute on function public.cpf_em_uso(text) to anon, authenticated;

-- configurações ------------------------------------------------------------
create table public.settings (
  key text primary key,
  value text not null,
  public boolean not null default true
);
alter table public.settings enable row level security;
grant select on public.settings to anon, authenticated;
grant insert, update, delete on public.settings to authenticated;
create policy "le config publica" on public.settings for select to anon, authenticated
  using (public or (select public.has_role((select auth.uid()), 'admin')));
create policy "admin edita config" on public.settings for all to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
insert into public.settings (key, value) values
  ('shipping_flat_cents', '2500'),
  ('prazo_producao', 'Produção em até 7 dias úteis após a confirmação do pagamento.');

-- produtos ------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  description text not null default '',
  art_image_url text,
  mockup_image_url text,
  price_digital_cents integer check (price_digital_cents is null or price_digital_cents > 0),
  price_tela_cents integer check (price_tela_cents is null or price_tela_cents > 0),
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.products enable row level security;
grant select on public.products to anon;
grant select, insert, update, delete on public.products to authenticated;
create policy "publico le ativos" on public.products for select to anon using (active);
create policy "logado le ativos, admin le todos" on public.products for select to authenticated
  using (active or (select public.has_role((select auth.uid()), 'admin')));
create policy "admin cria produto" on public.products for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin edita produto" on public.products for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "admin apaga produto" on public.products for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

-- arquivo original em alta (bucket privado)
create table public.product_files (
  product_id uuid primary key references public.products(id) on delete cascade,
  file_path text not null,
  file_name text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.product_files enable row level security;
grant select, insert, update, delete on public.product_files to authenticated;
create policy "admin gerencia arquivos" on public.product_files for all to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));

-- pedidos -------------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  user_id uuid not null references public.profiles(id),
  status public.order_status not null default 'aguardando_pagamento',
  subtotal_cents integer not null default 0,
  shipping_cents integer not null default 0,
  total_cents integer not null default 0,
  needs_shipping boolean not null default false,
  ship_cep text, ship_rua text, ship_numero text, ship_complemento text,
  ship_bairro text, ship_cidade text, ship_uf text,
  tracking_code text,
  payment_provider text,
  payment_id text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_user_created_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
alter table public.orders enable row level security;
grant select on public.orders to authenticated;
grant update (status, tracking_code) on public.orders to authenticated;
create policy "dono ou admin le pedidos" on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "admin atualiza pedidos" on public.orders for update to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')))
  with check ((select public.has_role((select auth.uid()), 'admin')));
create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  title text not null,
  format public.product_format not null,
  unit_price_cents integer not null,
  quantity integer not null check (quantity > 0)
);
create index order_items_order_idx on public.order_items (order_id);
alter table public.order_items enable row level security;
grant select on public.order_items to authenticated;
create policy "dono ou admin le itens" on public.order_items for select to authenticated
  using (order_id in (select id from public.orders where user_id = (select auth.uid()))
         or (select public.has_role((select auth.uid()), 'admin')));

-- cria o pedido no servidor: preços e frete sempre vêm do banco
create or replace function public.create_order(_items jsonb, _shipping jsonb default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _order_id uuid;
  _subtotal integer := 0;
  _needs boolean := false;
  _frete integer := 0;
  _it record;
  _price integer;
  _title text;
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
    if _it.format = 'tela' then _needs := true; end if;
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
    select coalesce(value::integer, 0) into _frete from public.settings where key = 'shipping_flat_cents';
    update public.orders set
      subtotal_cents = _subtotal, shipping_cents = coalesce(_frete, 0),
      total_cents = _subtotal + coalesce(_frete, 0), needs_shipping = true,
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

-- storage ---------------------------------------------------------------------
insert into storage.buckets (id, name, public) values
  ('artes-originais', 'artes-originais', false),
  ('vitrine', 'vitrine', true)
on conflict (id) do nothing;

create policy "admin gerencia originais" on storage.objects for all to authenticated
  using (bucket_id = 'artes-originais' and (select public.has_role((select auth.uid()), 'admin')))
  with check (bucket_id = 'artes-originais' and (select public.has_role((select auth.uid()), 'admin')));
create policy "admin envia vitrine" on storage.objects for insert to authenticated
  with check (bucket_id = 'vitrine' and (select public.has_role((select auth.uid()), 'admin')));
create policy "admin altera vitrine" on storage.objects for update to authenticated
  using (bucket_id = 'vitrine' and (select public.has_role((select auth.uid()), 'admin')));
create policy "admin apaga vitrine" on storage.objects for delete to authenticated
  using (bucket_id = 'vitrine' and (select public.has_role((select auth.uid()), 'admin')));

-- produtos iniciais (imagens com marca d'água servidas pelo site)
insert into public.products (title, slug, description, art_image_url, mockup_image_url, price_digital_cents, price_tela_cents, sort_order) values
  ('Aquieta meu coração', 'aquieta-meu-coracao', 'Coração anatômico em tons de vinho.', '/img/wm-aquieta.jpg', '/img/wm-tela-aquieta.jpg', 1990, 18990, 1),
  ('Tirando os meus olhos de ti', 'tirando-os-meus-olhos-de-ti', 'Mar revolto azul com barco e mão estendida.', '/img/wm-olhos.jpg', '/img/wm-tela-olhos.jpg', 1990, 18990, 2),
  ('Me chame pro perto de ti', 'me-chame-pro-perto-de-ti', 'Mão afundando em água azul petróleo.', '/img/wm-perto.jpg', '/img/wm-tela-perto.jpg', 1990, 18990, 3),
  ('O medo agita meu ser', 'o-medo-agita-meu-ser', 'Rosto em verde musgo com olhos atentos.', '/img/wm-medo.jpg', '/img/wm-tela-medo.jpg', 1990, 18990, 4);
