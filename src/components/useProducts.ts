import { useEffect, useState } from 'react'
import { PRODUTO, supabase, type Format, type Product, type Variant } from '../lib/supabase'

// Prévia local sem Supabase configurado (só em `npm run dev`): mostra as 4 artes iniciais.
const SEM_BANCO = import.meta.env.VITE_PREVIA === 'true'
const previaVar = (n: number, name: string, format: Format, price_cents: number, description: string): Variant => ({
  id: `dev-${n}-${format}`, product_id: `dev-${n}`, name, format, price_cents, description, active: true,
  is_primary: format === 'tela', sort_order: format === 'tela' ? 0 : 1, weight_kg: null, width_cm: null, height_cm: null, length_cm: null,
})
const art = (n: number, title: string, slug: string, k: string, description: string): Product => ({
  id: `dev-${n}`, title, slug, description, art_image_url: `/img/wm-${k}.jpg`, mockup_image_url: `/img/wm-tela-${k}.jpg`,
  active: true, sort_order: n, serie: 'Série Inquietações', box_items: [],
  product_variants: [
    previaVar(n, 'Tela 15x15', 'tela', 18990, 'Canvas de borda grossa, sem moldura.'),
    previaVar(n, 'Digital', 'digital', 1990, ''),
  ],
})
const ARTES: Product[] = [
  art(1, 'Aquieta meu coração', 'aquieta-meu-coracao', 'aquieta', 'Coração anatômico em tons de vinho.'),
  art(2, 'Tirando os meus olhos de ti', 'tirando-os-meus-olhos-de-ti', 'olhos', 'Mar revolto azul com barco e mão estendida.'),
  art(3, 'Me chame pro perto de ti', 'me-chame-pro-perto-de-ti', 'perto', 'Mão afundando em água azul petróleo.'),
  art(4, 'O medo agita meu ser', 'o-medo-agita-meu-ser', 'medo', 'Rosto em verde musgo com olhos atentos.'),
]
export const PREVIA: Product[] = [...ARTES, {
  ...art(5, 'Box Inquietações', 'box-inquietacoes', 'box-inquietacoes', 'As quatro artes da série Inquietações num pacote só. A série acompanha “Inquietações”, música da Milena Pina.'),
  product_variants: [
    previaVar(5, '4 telas 15x15', 'tela', 59990, 'As quatro em canvas de borda grossa, sem moldura.'),
    previaVar(5, '4 artes digitais', 'digital', 5990, ''),
  ],
  box_items: ARTES.map((arte, sort_order) => ({ sort_order, arte })),
}]

export function useProducts() {
  const [list, setList] = useState<Product[] | null>(null)
  const [erro, setErro] = useState(false)
  useEffect(() => {
    if (SEM_BANCO) { setList(PREVIA); return }
    supabase.from('products').select(PRODUTO).eq('active', true).order('sort_order')
      .then(({ data, error }) => { if (error) setErro(true); setList((data as unknown as Product[]) || []) })
  }, [])
  return { list, erro }
}

export function useSettings() {
  const [s, setS] = useState<Record<string, string>>({})
  useEffect(() => {
    if (SEM_BANCO) { setS({ shipping_flat_cents: '2500', prazo_producao: 'Produção em até 7 dias úteis após a confirmação do pagamento.' }); return }
    supabase.from('settings').select('key,value').then(({ data }) => {
      setS(Object.fromEntries((data || []).map((r) => [r.key, r.value])))
    })
  }, [])
  return s
}
