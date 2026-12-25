-- CEP de origem do frete (Lucas, 25/12) e dados de cálculo fora da leitura pública.
update public.settings set value = '13020080' where key = 'frete_cep_origem';
update public.settings set public = false where key in ('frete_cep_origem', 'frete_peso_kg', 'frete_dimensoes_cm');
