-- Registro de navegação: páginas vistas, tempo e cliques, por um número aleatório de navegador (sem nome, e-mail ou IP).
-- Só a função registrar_navegacao grava; ninguém lê pelo site.
create table public.nav_paginas (
  id uuid primary key,
  visitante uuid not null,
  sessao uuid not null,
  pagina text not null,
  segundos integer not null default 0,
  aparelho text,
  pais text,
  origem jsonb,
  aberta_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now()
);
create index nav_paginas_aberta_em_idx on public.nav_paginas (aberta_em);

create table public.nav_cliques (
  id uuid primary key,
  pagina_id uuid not null references public.nav_paginas (id) on delete cascade,
  alvo text not null,
  destino text,
  segundo integer not null default 0,
  criado_em timestamptz not null default now()
);
create index nav_cliques_pagina_id_idx on public.nav_cliques (pagina_id);

alter table public.nav_paginas enable row level security;
alter table public.nav_cliques enable row level security;
revoke all on public.nav_paginas, public.nav_cliques from anon, authenticated;

create function public.registrar_navegacao(
  _id uuid, _visitante uuid, _sessao uuid, _pagina text, _segundos integer, _aparelho text, _origem jsonb, _cliques jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare _seg integer := least(greatest(coalesce(_segundos, 0), 0), 14400);
begin
  if _id is null or _visitante is null or _sessao is null or coalesce(_pagina, '') !~ '^/' then return; end if;

  update public.nav_paginas set segundos = greatest(segundos, _seg), atualizada_em = now()
    where id = _id and visitante = _visitante and aberta_em > now() - interval '1 day';
  if not found then
    -- freio contra abuso: a loja está muito longe de 600 páginas por minuto
    if (select count(*) from public.nav_paginas where aberta_em > now() - interval '1 minute') >= 600 then return; end if;
    insert into public.nav_paginas (id, visitante, sessao, pagina, segundos, aparelho, pais, origem)
    values (_id, _visitante, _sessao, left(_pagina, 200), _seg, left(_aparelho, 20),
      left(nullif(current_setting('request.headers', true), '')::jsonb ->> 'cf-ipcountry', 2),
      case when jsonb_typeof(_origem) = 'object' then jsonb_strip_nulls(jsonb_build_object(
        'fonte', left(_origem ->> 'fonte', 100), 'meio', left(_origem ->> 'meio', 100),
        'campanha', left(_origem ->> 'campanha', 100), 'conteudo', left(_origem ->> 'conteudo', 100))) end)
    on conflict (id) do nothing;
    if not exists (select 1 from public.nav_paginas where id = _id and visitante = _visitante and aberta_em > now() - interval '1 day') then return; end if;
  end if;

  if jsonb_typeof(_cliques) = 'array' and jsonb_array_length(_cliques) between 1 and 50
    and (select count(*) from public.nav_cliques where pagina_id = _id) < 300 then
    insert into public.nav_cliques (id, pagina_id, alvo, destino, segundo)
    select c.id, _id, left(c.alvo, 80), left(c.destino, 200), least(greatest(coalesce(c.segundo, 0), 0), 14400)
    from jsonb_to_recordset(_cliques) as c(id uuid, alvo text, destino text, segundo integer)
    where c.id is not null and c.alvo is not null
    on conflict (id) do nothing;
  end if;
end $$;
revoke all on function public.registrar_navegacao(uuid, uuid, uuid, text, integer, text, jsonb, jsonb) from public;
grant execute on function public.registrar_navegacao(uuid, uuid, uuid, text, integer, text, jsonb, jsonb) to anon, authenticated;

-- Apaga registros com mais de 6 meses (prazo informado na Política de Privacidade).
select cron.schedule('limpar-navegacao', '20 6 * * *', $$ delete from public.nav_paginas where aberta_em < now() - interval '6 months' $$);
