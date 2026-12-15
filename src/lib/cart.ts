import { useEffect, useState } from 'react'
import type { Format } from './supabase'

export interface CartItem {
  product_id: string
  slug: string
  title: string
  image: string | null
  format: Format
  unit_price_cents: number
  quantity: number
}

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
    const i = items.findIndex((x) => x.product_id === item.product_id && x.format === item.format)
    if (i >= 0) {
      if (item.format === 'tela') items[i].quantity = Math.min(20, items[i].quantity + item.quantity)
    } else items.push(item)
    write(items)
  },
  setQty(product_id: string, format: Format, q: number) {
    write(read().map((x) => (x.product_id === product_id && x.format === format ? { ...x, quantity: Math.max(1, Math.min(20, q)) } : x)))
  },
  remove(product_id: string, format: Format) {
    write(read().filter((x) => !(x.product_id === product_id && x.format === format)))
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
