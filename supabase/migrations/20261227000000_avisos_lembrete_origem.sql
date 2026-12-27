-- Aviso de venda ao admin (e-mail e portal), lembrete de pagamento e origem de cada pedido.
-- Compatível com a versão do site anterior a esta migração.
alter table public.orders
  add column email_admin_em timestamptz,    -- aviso de venda enviado aos admins
  add column email_lembrete_em timestamptz, -- lembrete de pagamento enviado ao cliente (um só por pedido)
  add column visto_admin_em timestamptz,    -- admin já viu a venda no portal
  add column origem jsonb;                  -- de onde o cliente veio: fonte, meio, campanha, conteudo
grant update (visto_admin_em) on public.orders to authenticated; -- a política já limita ao admin

-- Pedidos anteriores não geram aviso nem lembrete atrasado.
update public.orders set email_lembrete_em = now(), email_admin_em = case when paid_at is not null then now() end,
  visto_admin_em = case when paid_at is not null then now() end;

create index orders_vendas_novas_idx on public.orders (paid_at) where paid_at is not null and visto_admin_em is null;

-- Grava a origem uma única vez, logo depois da compra. Quem entrou prova pelo login; quem comprou
-- sem conta, pela chave aleatória da compra. Não devolve nada para não revelar se o pedido existe.
create function public.registrar_origem(_pedido uuid, _chave uuid, _origem jsonb)
returns void language sql security definer set search_path = public as $$
  update public.orders set origem = jsonb_strip_nulls(jsonb_build_object(
      'fonte', nullif(left(_origem->>'fonte', 100), ''),
      'meio', nullif(left(_origem->>'meio', 100), ''),
      'campanha', nullif(left(_origem->>'campanha', 100), ''),
      'conteudo', nullif(left(_origem->>'conteudo', 100), '')))
  where origem is null and created_at > now() - interval '1 hour'
    and jsonb_typeof(_origem) = 'object'
    and ((id = _pedido and user_id = auth.uid()) or chave_visitante = _chave)
$$;
revoke execute on function public.registrar_origem(uuid, uuid, jsonb) from public;
grant execute on function public.registrar_origem(uuid, uuid, jsonb) to anon, authenticated;

-- Separa e já marca os pedidos que merecem lembrete: de 3 a 48 horas sem pagamento e sem outro
-- pedido mais novo nem compra paga depois. Dentro das 48 h o cupom (3 dias) ainda vale.
create function public.reservar_lembretes(_max integer)
returns setof uuid language sql security definer set search_path = public as $$
  update public.orders set email_lembrete_em = now() where id in (
    select o.id from public.orders o
    where o.status = 'aguardando_pagamento' and o.email_lembrete_em is null
      and o.created_at between now() - interval '48 hours' and now() - interval '3 hours'
      and not exists (select 1 from public.orders n where n.user_id = o.user_id and n.id <> o.id
                      and (n.created_at > o.created_at or n.paid_at > o.created_at))
    order by o.created_at limit _max for update skip locked)
  returning id
$$;
revoke execute on function public.reservar_lembretes(integer) from public, anon, authenticated;
grant execute on function public.reservar_lembretes(integer) to service_role;

notify pgrst, 'reload schema';
