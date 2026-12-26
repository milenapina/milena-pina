import type { Format, Product, Variant } from './supabase'

/** Variações à venda, com a principal primeiro. */
export const variacoesAtivas = (p: Product): Variant[] =>
  (p.product_variants || []).filter((v) => v.active)
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)

/** Nome da variação em carrinhos e pedidos; os antigos, sem nome, usam o formato. */
export const nomeVariacao = (i: { variant_name?: string | null; format: Format }) =>
  i.variant_name || (i.format === 'digital' ? 'Digital' : 'Tela 15x15')
