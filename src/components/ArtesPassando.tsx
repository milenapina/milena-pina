import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Art from './Art'
import type { Product } from '../lib/supabase'

const INTERVALO_MS = 5000

type Slide = Pick<Product, 'title' | 'slug' | 'art_image_url' | 'mockup_image_url' | 'box_items'>

// Primeira arte, mostrada enquanto a lista não chega (ou se ela falhar)
const RESERVA: Slide = {
  title: 'Aquieta meu coração', slug: 'aquieta-meu-coracao',
  art_image_url: '/img/wm-aquieta.jpg', mockup_image_url: '/img/wm-tela-aquieta.jpg', box_items: [],
}

/** Abertura da página inicial: as artes ativas da loja deslizam de uma para a outra. */
export default function ArtesPassando({ list }: { list: Product[] | null }) {
  const comImagem: Slide[] = (list || []).filter((p) => p.art_image_url || p.mockup_image_url)
  const artes = comImagem.length ? comImagem : [RESERVA]
  const total = artes.length

  const faixa = useRef<HTMLDivElement>(null)
  const saindoDaCopia = useRef(false)
  const [posicao, setPosicao] = useState(0)
  const [pausado, setPausado] = useState(false)
  const [querTela, setQuerTela] = useState(true)

  const atual = posicao % total
  const arte = artes[atual]
  // Arte sem foto da tela aparece como arte digital (e vice-versa)
  const naTela = (a: Slide) => (querTela ? !!a.mockup_image_url : !a.art_image_url)
  const imagem = (a: Slide) => (naTela(a) ? a.mockup_image_url : a.art_image_url)
  const proxima = imagem(artes[(atual + 1) % total])

  const irPara = (i: number, suave = true) => {
    const el = faixa.current
    if (!el) return
    const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollTo({ left: i * el.clientWidth, behavior: suave && !semMovimento ? 'smooth' : 'instant' })
  }
  const avancar = () => irPara(atual + 1)
  const voltar = () => {
    // Da primeira para a última: parte da cópia no fim da faixa, para deslizar só uma arte
    if (atual === 0) { saindoDaCopia.current = true; irPara(total, false) }
    irPara((atual || total) - 1)
  }

  // A faixa termina com uma cópia da primeira arte; ao chegar nela, volta ao início sem ninguém notar
  const aoRolar = () => {
    const el = faixa.current
    if (!el || !el.clientWidth) return
    const naCopia = total > 1 && el.scrollLeft >= total * el.clientWidth - 1
    if (!naCopia) saindoDaCopia.current = false
    else if (!saindoDaCopia.current) irPara(0, false)
    setPosicao(Math.round(el.scrollLeft / el.clientWidth))
  }

  // Recomeça a contagem a cada troca, inclusive quando a pessoa passa com o dedo
  useEffect(() => {
    if (pausado || total < 2) return
    const t = window.setInterval(() => { if (!document.hidden) irPara(atual + 1) }, INTERVALO_MS)
    return () => window.clearInterval(t)
  }, [atual, pausado, total])

  // Deixa a próxima imagem pronta antes de ela entrar
  useEffect(() => { if (proxima) new Image().src = proxima }, [proxima])

  const slide = (a: Slide, i: number) => (
    <Link key={i} to={`/arte/${a.slug}`} tabIndex={-1} aria-hidden={i !== atual}>
      <Art src={imagem(a)} alt={a.box_items?.length ? a.title : naTela(a) ? `Tela 15x15 com a arte ${a.title}` : `Arte digital ${a.title}`} eager={i === 0} />
    </Link>
  )

  return (
    <figure role="group" aria-roledescription="carrossel" aria-label="Artes disponíveis">
      <div className="passa">
        <div className="faixa" ref={faixa} onScroll={aoRolar} tabIndex={-1}>
          {artes.map(slide)}
          {total > 1 && slide(artes[0], total)}
        </div>
        {total > 1 && (
          <div className="passa-controles">
            <button type="button" className="chip" aria-label="Arte anterior" onClick={voltar}><Icone d="M15 5l-7 7 7 7" /></button>
            <button type="button" className="chip" aria-label={pausado ? 'Voltar a passar as artes' : 'Pausar as artes'} onClick={() => setPausado(!pausado)}>
              <Icone d={pausado ? 'M8 5l11 7-11 7z' : 'M9 5v14M15 5v14'} />
            </button>
            <button type="button" className="chip" aria-label="Próxima arte" onClick={avancar}><Icone d="M9 5l7 7-7 7" /></button>
          </div>
        )}
      </div>
      <figcaption>
        <Link to={`/arte/${arte.slug}`}>{arte.title}</Link>
        <span className="seg" role="group" aria-label="Ver a arte como">
          <button type="button" className="chip" aria-pressed={naTela(arte)} disabled={!arte.mockup_image_url} onClick={() => setQuerTela(true)}>Na tela 15x15</button>
          <button type="button" className="chip" aria-pressed={!naTela(arte)} disabled={!arte.art_image_url} onClick={() => setQuerTela(false)}>Arte digital</button>
        </span>
      </figcaption>
    </figure>
  )
}

const Icone = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)
