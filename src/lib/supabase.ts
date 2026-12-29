import { createClient } from '@supabase/supabase-js'

// Valores públicos do projeto Supabase da Pina (a chave publishable pode ficar no navegador).
// Nomes próprios de propósito: o Lovable grava VITE_SUPABASE_URL do banco interno dele no .env,
// e o site precisa usar sempre o projeto pihmvelkbnwlayqdkkwu.
export const SUPABASE_URL = (import.meta.env.VITE_PINA_SUPABASE_URL as string) || 'https://pihmvelkbnwlayqdkkwu.supabase.co'
export const SUPABASE_KEY = (import.meta.env.VITE_PINA_SUPABASE_KEY as string) || 'sb_publishable_Tb33rOpJsSepRlXiVIM80g_zetl6uEQ'

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true },
})

export type Format = 'digital' | 'tela'
export type OrderStatus = 'aguardando_pagamento' | 'pago' | 'em_producao' | 'enviado' | 'entregue' | 'cancelado'

/** Variação de uma arte. format 'tela' = produto físico (com frete); 'digital' = arquivo. */
export interface Variant {
  id: string
  product_id: string
  name: string
  format: Format
  description: string
  price_cents: number
  active: boolean
  is_primary: boolean
  sort_order: number
  weight_kg: number | null
  width_cm: number | null
  height_cm: number | null
  length_cm: number | null
}

export interface Product {
  id: string
  title: string
  slug: string
  description: string
  art_image_url: string | null
  mockup_image_url: string | null
  active: boolean
  sort_order: number
  /** Texto como aparece no site, ex.: "Série Inquietações". Vazio: sem série. */
  serie: string
  product_variants: Variant[]
  /** Artes que vêm no box; vazio quando o produto é uma arte avulsa. */
  box_items: { sort_order: number; arte: ArteDoBox | null }[]
}

export type ArteDoBox = Pick<Product, 'id' | 'title' | 'slug' | 'art_image_url' | 'active' | 'product_variants'>

/** Produto com variações e, se for box, as artes dele. */
export const PRODUTO = '*, product_variants(*), box_items!box_items_box_id_fkey(sort_order, arte:products!box_items_product_id_fkey(id, title, slug, art_image_url, active, product_variants(*)))'

export interface OrderItem {
  id: string
  product_id: string
  title: string
  format: Format
  variant_id: string | null
  variant_name: string | null
  unit_price_cents: number
  quantity: number
}

/** De onde o cliente veio (lib/origem.ts). */
export interface Origem { fonte?: string; meio?: string; campanha?: string; conteudo?: string }

export interface Order {
  id: string
  numero: number
  user_id: string
  status: OrderStatus
  subtotal_cents: number
  shipping_cents: number
  discount_cents: number
  coupon_code: string | null
  total_cents: number
  needs_shipping: boolean
  ship_cep: string | null
  ship_rua: string | null
  ship_numero: string | null
  ship_complemento: string | null
  ship_bairro: string | null
  ship_cidade: string | null
  ship_uf: string | null
  tracking_code: string | null
  created_at: string
  paid_at: string | null
  /** Quando o admin marcou a venda como vista. */
  visto_admin_em: string | null
  origem: Origem | null
  order_items?: OrderItem[]
}
