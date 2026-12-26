import { useEffect, useState } from 'react'
import type { Format } from './supabase'

export interface CartItem {
  product_id: string
  slug: string
  title: string
  image: string | null
  format: Format
  variant_id?: string // carrinhos salvos pela versão anterior não têm
  variant_name?: string
  unit_price_cents: number
  quantity: number
}

export const itemKey = (i: CartItem) => i.variant_id || `${i.product_id}-${i.format}`

const KEY = 'pina-carrinho'
const listeners = new Set<() => void>()

function read(): CartItem[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '[]')
  } catch {
    return []
  }
}

function write(items: CartItem[]) {
  try { localStorage.setItem(KEY, JSON.stringify(items)) } catch { /* sem storage */ }
  listeners.forEach((l) => l())
}

export const cart = {
  get: read,
  add(item: CartItem) {
    const items = read()
    const i = items.findIndex((x) => itemKey(x) === itemKey(item))
    if (i >= 0) {
      if (item.format === 'tela') items[i].quantity = Math.min(20, items[i].quantity + item.quantity)
    } else items.push(item)
    write(items)
  },
  setQty(key: string, q: number) {
    write(read().map((x) => (itemKey(x) === key ? { ...x, quantity: Math.max(1, Math.min(20, q)) } : x)))
  },
  remove(key: string) {
    write(read().filter((x) => itemKey(x) !== key))
  },
  clear() { write([]) },
}

export function useCart() {
  const [items, setItems] = useState<CartItem[]>(read)
  useEffect(() => {
    const l = () => setItems(read())
    listeners.add(l)
    window.addEventListener('storage', l)
    return () => { listeners.delete(l); window.removeEventListener('storage', l) }
  }, [])
  return items
}
