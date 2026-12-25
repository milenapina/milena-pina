import { useEffect, useState } from 'react'
import { supabase, type Product } from '../lib/supabase'

// Prévia local sem Supabase configurado (só em `npm run dev`): mostra as 4 artes iniciais.
const SEM_BANCO = import.meta.env.DEV && !import.meta.env.VITE_SUPABASE_URL
const art = (n: number, title: string, slug: string, k: string, description: string): Product => ({
  id: `dev-${n}`, title, slug, description, art_image_url: `/img/wm-${k}.jpg`, mockup_image_url: `/img/wm-tela-${k}.jpg`,
  price_digital_cents: 1990, price_tela_cents: 18990, active: true, sort_order: n,
})
export const PREVIA: Product[] = [
  art(1, 'Aquieta meu coração', 'aquieta-meu-coracao', 'aquieta', 'Coração anatômico em tons de vinho.'),
  art(2, 'Tirando os meus olhos de ti', 'tirando-os-meus-olhos-de-ti', 'olhos', 'Mar revolto azul com barco e mão estendida.'),
  art(3, 'Me chame pro perto de ti', 'me-chame-pro-perto-de-ti', 'perto', 'Mão afundando em água azul petróleo.'),
  art(4, 'O medo agita meu ser', 'o-medo-agita-meu-ser', 'medo', 'Rosto em verde musgo com olhos atentos.'),
]

export function useProducts() {
  const [list, setList] = useState<Product[] | null>(null)
  const [erro, setErro] = useState(false)
  useEffect(() => {
    if (SEM_BANCO) { setList(PREVIA); return }
    supabase.from('products').select('*').eq('active', true).order('sort_order')
      .then(({ data, error }) => { if (error) setErro(true); setList((data as Product[]) || []) })
  }, [])
  return { list, erro }
}

export function useSettings() {
  const [s, setS] = useState<Record<string, string>>({})
  useEffect(() => {
    if (SEM_BANCO) { setS({ shipping_flat_cents: '2500', prazo_producao: 'Produção em até 7 dias úteis após a confirmação do pagamento e entrega em até 15 dias após o envio.' }); return }
    supabase.from('settings').select('key,value').then(({ data }) => {
      setS(Object.fromEntries((data || []).map((r) => [r.key, r.value])))
    })
  }, [])
  return s
}
