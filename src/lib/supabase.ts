import { createClient } from '@supabase/supabase-js'

// Valores públicos do projeto Supabase da Pina (a chave publishable pode ficar no navegador).
// Nomes próprios de propósito: o Lovable grava VITE_SUPABASE_URL do banco interno dele no .env,
// e o site precisa usar sempre o projeto pihmvelkbnwlayqdkkwu.
export const SUPABASE_URL = (import.meta.env.VITE_PINA_SUPABASE_URL as string) || 'https://pihmvelkbnwlayqdkkwu.supabase.co'
const key = (import.meta.env.VITE_PINA_SUPABASE_KEY as string) || 'sb_publishable_Tb33rOpJsSepRlXiVIM80g_zetl6uEQ'

export const supabase = createClient(SUPABASE_URL, key, {
  auth: { persistSession: true, autoRefreshToken: true },
})

export type Format = 'digital' | 'tela'
export type OrderStatus = 'aguardando_pagamento' | 'pago' | 'em_producao' | 'enviado' | 'entregue' | 'cancelado'

export interface Product {
  id: string
  title: string
  slug: string
  description: string
  art_image_url: string | null
  mockup_image_url: string | null
  price_digital_cents: number | null
  price_tela_cents: number | null
  active: boolean
  sort_order: number
}

export interface OrderItem {
  id: string
  product_id: string
  title: string
  format: Format
  unit_price_cents: number
  quantity: number
}

export interface Order {
  id: string
  numero: number
  user_id: string
  status: OrderStatus
  subtotal_cents: number
  shipping_cents: number
  total_cents: number
  needs_shipping: boolean
  ship_cep: string | null
  ship_rua: string | null
  ship_numero: string | null
  ship_complemento: string | null
  ship_bairro: string | null
  ship_cidade: string | null
  ship_uf: string | null
  shipping_service: string | null
  tracking_code: string | null
  created_at: string
  order_items?: OrderItem[]
}
