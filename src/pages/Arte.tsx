import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Art from '../components/Art'
import { supabase, type Format, type Product } from '../lib/supabase'
import { brl } from '../lib/format'
import { cart } from '../lib/cart'
import { PREVIA, useSettings } from '../components/useProducts'

export default function Arte() {
  const { slug } = useParams()
  const nav = useNavigate()
  const settings = useSettings()
  const [p, setP] = useState<Product | null | undefined>(undefined)
  const [fmt, setFmt] = useState<Format>('digital')
  const [view, setView] = useState<'tela' | 'arte'>('arte')

  useEffect(() => {
    if (import.meta.env.VITE_PREVIA === 'true') { setP(PREVIA.find((x) => x.slug === slug) || null); return }
    supabase.from('products').select('*').eq('slug', slug!).eq('active', true).maybeSingle()
      .then(({ data }) => setP((data as Product) || null))
  }, [slug])

  if (p === undefined) return <div className="wrap pad app">Carregando…</div>
  if (p === null) return <div className="wrap pad app"><h2>Arte não encontrada</h2><Link to="/#artes">Voltar às artes</Link></div>

  const price = fmt === 'digital' ? p.price_digital_cents : p.price_tela_cents
  const add = () => {
    if (!price) return
    cart.add({ product_id: p.id, slug: p.slug, title: p.title, image: p.mockup_image_url, format: fmt, unit_price_cents: price, quantity: 1 })
    nav('/carrinho')
  }

  return (
    <section className="produto">
      <div className="wrap">
        <div className="pic">
          <Art src={view === 'tela' ? p.mockup_image_url : p.art_image_url} alt={p.title} className="big" eager />
          <span className="seg" role="group" aria-label="Ver a arte como">
            <button type="button" className="chip" aria-pressed={view === 'tela'} onClick={() => { setView('tela'); if (p.price_tela_cents) setFmt('tela') }}>Na tela 15x15</button>
            <button type="button" className="chip" aria-pressed={view === 'arte'} onClick={() => { setView('arte'); if (p.price_digital_cents) setFmt('digital') }}>Arte digital</button>
          </span>
        </div>
        <div className="buy">
          <Link to="/#artes" className="small">Todas as artes</Link>
          <h1 className="ptitle">{p.title}</h1>
          <p>{p.description}</p>
          <fieldset className="formatos">
            <legend>Escolha o formato</legend>
            <label className={fmt === 'digital' ? 'on' : ''}>
              <input type="radio" name="f" checked={fmt === 'digital'} onChange={() => { setFmt('digital'); setView('arte') }} disabled={!p.price_digital_cents} />
              <span><strong>Digital</strong><br /><span className="small">Arquivo em alta resolução, sem marca d'água, enviado por e-mail e disponível em Minha conta.</span></span>
              <b>{p.price_digital_cents ? brl(p.price_digital_cents) : 'Em breve'}</b>
            </label>
            <label className={fmt === 'tela' ? 'on' : ''}>
              <input type="radio" name="f" checked={fmt === 'tela'} onChange={() => { setFmt('tela'); setView('tela') }} disabled={!p.price_tela_cents} />
              <span><strong>Tela 15x15</strong><br /><span className="small">Canvas de borda grossa, sem moldura. {settings.prazo_producao} Frete e prazo de entrega calculados pelo CEP na finalização da compra.</span></span>
              <b>{p.price_tela_cents ? brl(p.price_tela_cents) : 'Em breve'}</b>
            </label>
          </fieldset>
          <button className="btn" onClick={add} disabled={!price}>Adicionar ao carrinho</button>
        </div>
      </div>
    </section>
  )
}
