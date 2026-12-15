import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Art from '../components/Art'
import { supabase, type Format, type Product } from '../lib/supabase'
import { brl } from '../lib/format'
import { cart } from '../lib/cart'
import { useSettings } from '../components/useProducts'

export default function Arte() {
  const { slug } = useParams()
  const nav = useNavigate()
  const settings = useSettings()
  const [p, setP] = useState<Product | null | undefined>(undefined)
  const [fmt, setFmt] = useState<Format>('digital')
  const [view, setView] = useState<'tela' | 'arte'>('tela')

  useEffect(() => {
    supabase.from('products').select('*').eq('slug', slug!).eq('active', true).maybeSingle()
      .then(({ data }) => setP((data as Product) || null))
  }, [slug])

  if (p === undefined) return <div className="wrap pad">Carregando…</div>
  if (p === null) return <div className="wrap pad"><h2>Arte não encontrada</h2><Link to="/#artes">Voltar às artes</Link></div>

  const price = fmt === 'digital' ? p.price_digital_cents : p.price_tela_cents
  const add = () => {
    if (!price) return
    cart.add({ product_id: p.id, slug: p.slug, title: p.title, image: p.mockup_image_url, format: fmt, unit_price_cents: price, quantity: 1 })
    nav('/carrinho')
  }

  return (
    <section className="produto">
      <div className="wrap">
        <div>
          <Art src={view === 'tela' ? p.mockup_image_url : p.art_image_url} alt={p.title} className="big" />
          <div className="row" style={{ marginTop: 12 }}>
            <button className={`chip ${view === 'tela' ? 'on' : ''}`} onClick={() => setView('tela')}>Na tela 15x15</button>
            <button className={`chip ${view === 'arte' ? 'on' : ''}`} onClick={() => setView('arte')}>Arte digital</button>
          </div>
        </div>
        <div>
          <Link to="/#artes" className="small">← Todas as artes</Link>
          <h1 className="ptitle">{p.title}</h1>
          <p>{p.description}</p>
          <fieldset className="formatos">
            <legend>Escolha o formato</legend>
            <label className={fmt === 'digital' ? 'on' : ''}>
              <input type="radio" name="f" checked={fmt === 'digital'} onChange={() => setFmt('digital')} disabled={!p.price_digital_cents} />
              <span><strong>Digital</strong><br /><span className="small">Arquivo em alta resolução, sem marca d'água, enviado por e-mail e disponível em Minha conta.</span></span>
              <b>{p.price_digital_cents ? brl(p.price_digital_cents) : 'Em breve'}</b>
            </label>
            <label className={fmt === 'tela' ? 'on' : ''}>
              <input type="radio" name="f" checked={fmt === 'tela'} onChange={() => setFmt('tela')} disabled={!p.price_tela_cents} />
              <span><strong>Tela 15x15</strong><br /><span className="small">Canvas de borda grossa, sem moldura. + frete. {settings.prazo_producao}</span></span>
              <b>{p.price_tela_cents ? brl(p.price_tela_cents) : 'Em breve'}</b>
            </label>
          </fieldset>
          <button className="btn" onClick={add} disabled={!price}>Adicionar ao carrinho</button>
        </div>
      </div>
    </section>
  )
}
