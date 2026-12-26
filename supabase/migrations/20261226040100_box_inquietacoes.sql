-- Séries das artes atuais e o box da série Inquietações (4 artes digitais ou 4 telas).
-- O box nasce invisível: as imagens e a página dele dependem da nova versão do site estar publicada.
update public.products set serie = 'Série Inquietações'
  where slug in ('aquieta-meu-coracao', 'tirando-os-meus-olhos-de-ti', 'me-chame-pro-perto-de-ti', 'o-medo-agita-meu-ser');
update public.products set serie = 'Série de Natal' where slug = 'o-cordeiro-de-deus';

insert into public.products (title, slug, description, art_image_url, mockup_image_url, active, sort_order, serie)
values ('Box Inquietações', 'box-inquietacoes',
  'As quatro artes da série Inquietações num pacote só. A série acompanha “Inquietações”, música da Milena Pina.',
  '/img/wm-box-inquietacoes.jpg', '/img/wm-tela-box-inquietacoes.jpg', false, 5, 'Série Inquietações');

-- embalagem das 4 telas juntas: 4 x 0,5 kg e 4 x 4 cm de espessura (mesmo padrão da tela avulsa)
insert into public.product_variants (product_id, name, format, description, price_cents, is_primary, sort_order, weight_kg, width_cm, height_cm, length_cm)
select id, '4 telas 15x15', 'tela'::public.product_format, 'As quatro em canvas de borda grossa, sem moldura.', 59990, true, 0, 2, 15, 15, 16
from public.products where slug = 'box-inquietacoes';
insert into public.product_variants (product_id, name, format, price_cents, is_primary, sort_order)
select id, '4 artes digitais', 'digital', 5990, false, 1 from public.products where slug = 'box-inquietacoes';

insert into public.box_items (box_id, product_id, sort_order)
select b.id, p.id, p.sort_order from public.products b, public.products p
where b.slug = 'box-inquietacoes'
  and p.slug in ('aquieta-meu-coracao', 'tirando-os-meus-olhos-de-ti', 'me-chame-pro-perto-de-ti', 'o-medo-agita-meu-ser');
