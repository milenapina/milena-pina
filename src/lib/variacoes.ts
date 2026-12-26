import type { ArteDoBox, Format, Product, Variant } from './supabase'

/** Variações à venda, com a principal primeiro. */
export const variacoesAtivas = (p: Pick<Product, 'product_variants'>): Variant[] =>
  (p.product_variants || []).filter((v) => v.active)
    .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)

/** Nome da variação em carrinhos e pedidos; os antigos, sem nome, usam o formato. */
export const nomeVariacao = (i: { variant_name?: string | null; format: Format }) =>
  i.variant_name || (i.format === 'digital' ? 'Digital' : 'Tela 15x15')

/** Artes de um box, na ordem; lista vazia se o produto não é box. */
export const artesDoBox = (p: Pick<Product, 'box_items'>): ArteDoBox[] =>
  [...(p.box_items || [])].sort((a, b) => a.sort_order - b.sort_order).flatMap((i) => (i.arte ? [i.arte] : []))

/** Quanto as artes do box custariam compradas uma a uma no mesmo formato. Nulo se alguma não está à venda ou se não há economia. */
export function precoSeparadas(p: Product, v: Variant): number | null {
  const precos = artesDoBox(p).map((a) => (a.active ? variacoesAtivas(a).find((x) => x.format === v.format)?.price_cents : undefined))
  if (!precos.length || precos.some((x) => !x)) return null
  const soma = precos.reduce<number>((s, x) => s + x!, 0)
  return soma > v.price_cents ? soma : null
}
