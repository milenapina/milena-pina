import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Art from '../components/Art'
import { PRODUTO, supabase, type Product, type Variant } from '../lib/supabase'
import { brl } from '../lib/format'
import { cart } from '../lib/cart'
import { artesDoBox, precoSeparadas, variacoesAtivas } from '../lib/variacoes'
import { useTitulo } from '../lib/titulo'
import { PREVIA, useSettings } from '../components/useProducts'

export default function Arte() {
  const { slug } = useParams()
  const nav = useNavigate()
  const settings = useSettings()
  const [p, setP] = useState<Product | null | undefined>(undefined)
  const [vid, setVid] = useState<string | null>(null)
  const [vista, setVista] = useState<'tela' | 'arte' | null>(null)

  useEffect(() => {
    setVid(null); setVista(null)
    if (import.meta.env.VITE_PREVIA === 'true') { setP(PREVIA.find((x) => x.slug === slug) || null); return }
    supabase.from('products').select(PRODUTO).eq('slug', slug!).eq('active', true).maybeSingle()
      .then(({ data }) => setP((data as unknown as Product) || null))
  }, [slug])

  useTitulo(p?.title)

  if (p === undefined) return <div className="wrap pad app">Carregando…</div>
  if (p === null) return <div className="wrap pad app"><h2>Arte não encontrada</h2><Link to="/#artes">Voltar às artes</Link></div>

  const variacoes = variacoesAtivas(p)
  // sem escolha do cliente, vale a principal
  const sel = variacoes.find((v) => v.id === vid) || variacoes[0]
  const box = artesDoBox(p)
  const temAsDuas = !!p.mockup_image_url && !!p.art_image_url
  const view = vista || (sel?.format === 'digital' ? 'arte' : 'tela')
  const escolher = (v: Variant) => { setVid(v.id); setVista(null) }
  const ver = (qual: 'tela' | 'arte') => {
    setVista(qual)
    const fmt = qual === 'tela' ? 'tela' : 'digital'
    const v = variacoes.find((x) => x.format === fmt)
    if (v && sel?.format !== fmt) setVid(v.id)
  }
  const add = () => {
    if (!sel) return
    cart.add({ product_id: p.id, slug: p.slug, title: p.title, image: p.mockup_image_url || p.art_image_url, format: sel.format, variant_id: sel.id, variant_name: sel.name, unit_price_cents: sel.price_cents, quantity: 1 })
    nav('/carrinho')
  }

  return (
    <section className="produto">
      <div className="wrap">
        <div className="pic">
          <Art src={(view === 'tela' ? p.mockup_image_url : p.art_image_url) || p.art_image_url || p.mockup_image_url} alt={p.title} className="big" eager />
          {temAsDuas && (
            <span className="seg" role="group" aria-label="Ver a arte como">
              <button type="button" className="chip" aria-pressed={view === 'tela'} onClick={() => ver('tela')}>{box.length ? 'Telas' : 'Na tela'}</button>
              <button type="button" className="chip" aria-pressed={view === 'arte'} onClick={() => ver('arte')}>{box.length ? 'Artes digitais' : 'Arte digital'}</button>
            </span>
          )}
        </div>
        <div className="buy">
          <Link to="/#artes" className="small">Todas as artes</Link>
          <div>
            {p.serie && <p className="small">{p.serie}</p>}
            <h1 className="ptitle">{p.title}</h1>
          </div>
          <p>{p.description}</p>
          {box.length > 0 && (
            <ul className="no-box" aria-label="Artes que vêm no box">
              {box.map((a) => (
                <li key={a.id}>{a.active
                  ? <Link to={`/arte/${a.slug}`} className="small"><Art src={a.art_image_url} alt="" />{a.title}</Link>
                  : <span className="small"><Art src={a.art_image_url} alt="" />{a.title}</span>}</li>
              ))}
            </ul>
          )}
          {variacoes.length === 0 && <p>Em breve.</p>}
          {variacoes.length > 0 && (
            <fieldset className="formatos">
              <legend>Escolha o formato</legend>
              {variacoes.map((v) => {
                const soma = precoSeparadas(p, v)
                return (
                <label key={v.id} className={sel.id === v.id ? 'on' : ''}>
                  <input type="radio" name="f" checked={sel.id === v.id} onChange={() => escolher(v)} />
                  <span><strong>{v.name}</strong><br /><span className="small">
                    {v.description} {v.format === 'digital'
                      ? box.length
                        ? `${box.length} arquivos em alta resolução, sem marca d'água, enviados por e-mail e disponíveis em Minha conta.`
                        : "Arquivo em alta resolução, sem marca d'água, enviado por e-mail e disponível em Minha conta."
                      : `${settings.prazo_producao || ''} Frete e prazo de entrega calculados pelo CEP na finalização da compra.`}
                  </span></span>
                  <span className="preco"><b>{brl(v.price_cents)}</b>{soma && <span className="small">separadas, {brl(soma)}</span>}</span>
                </label>
                )
              })}
            </fieldset>
          )}
          <button className="btn" onClick={add} disabled={!sel}>Adicionar ao carrinho</button>
        </div>
      </div>
    </section>
  )
}
