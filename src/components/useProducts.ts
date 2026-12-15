import { useEffect, useState } from 'react'
import { supabase, type Product } from '../lib/supabase'

export function useProducts() {
  const [list, setList] = useState<Product[] | null>(null)
  const [erro, setErro] = useState(false)
  useEffect(() => {
    supabase.from('products').select('*').eq('active', true).order('sort_order')
      .then(({ data, error }) => { if (error) setErro(true); setList((data as Product[]) || []) })
  }, [])
  return { list, erro }
}

export function useSettings() {
  const [s, setS] = useState<Record<string, string>>({})
  useEffect(() => {
    supabase.from('settings').select('key,value').then(({ data }) => {
      setS(Object.fromEntries((data || []).map((r) => [r.key, r.value])))
    })
  }, [])
  return s
}
