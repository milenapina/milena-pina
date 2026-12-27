import { useEffect, useMemo, useState } from 'react'
import { useProducts } from '../components/useProducts'
import { brl } from '../lib/format'
import { nomeFonte } from '../lib/origem'
import { supabase, type Order } from '../lib/supabase'

const PAGO = ['pago', 'em_producao', 'enviado', 'entregue']
const CANAIS: [string, string, string][] = [
  ['Instagram, link da bio', 'instagram', 'bio'],
  ['Instagram, stories', 'instagram', 'stories'],
  ['YouTube, descrição do vídeo', 'youtube', 'video'],
  ['Facebook', 'facebook', 'post'],
  ['WhatsApp', 'whatsapp', 'mensagem'],
  ['E-mail', 'email', 'lancamento'],
  ['Anúncio pago (Meta)', 'instagram', 'anuncio'],
]

type Linha = Pick<Order, 'status' | 'total_cents' | 'origem'>

export default function Origem() {
  const [dias, setDias] = useState(30)
  const [pedidos, setPedidos] = useState<Linha[] | null>(null)
  const [erro, setErro] = useState(false)
  useEffect(() => {
    let q = supabase.from('orders').select('status,total_cents,origem').order('created_at', { ascending: false }).limit(1000)
    if (dias) q = q.gte('created_at', new Date(Date.now() - dias * 86400000).toISOString())
    q.then(({ data, error }) => { setErro(!!error); setPedidos((data as Linha[]) || []) })
  }, [dias])

  const linhas = useMemo(() => {
    const m = new Map<string, { fonte: string; detalhe: string; pedidos: number; pagos: number; vendido: number }>()
    for (const o of pedidos || []) {
      const fonte = o.origem?.fonte ? nomeFonte(o.origem.fonte) : 'Não registrada'
      const detalhe = [o.origem?.meio, o.origem?.campanha].filter(Boolean).join(' · ')
      const k = `${fonte}|${detalhe}`
      const l = m.get(k) || { fonte, detalhe, pedidos: 0, pagos: 0, vendido: 0 }
      l.pedidos++
      if (PAGO.includes(o.status)) { l.pagos++; l.vendido += o.total_cents }
      m.set(k, l)
    }
    return [...m.values()].sort((a, b) => b.vendido - a.vendido || b.pedidos - a.pedidos)
  }, [pedidos])

  return (
    <div className="stack">
      <label className="narrow-field">Período
        <select value={dias} onChange={(e) => setDias(Number(e.target.value))}>
          <option value={7}>Últimos 7 dias</option>
          <option value={30}>Últimos 30 dias</option>
          <option value={90}>Últimos 90 dias</option>
          <option value={0}>Tudo</option>
        </select>
      </label>
      {erro && <p className="err">Não foi possível carregar os pedidos.</p>}
      {pedidos === null ? <p className="small">Carregando…</p> : !linhas.length ? !erro && <p>Nenhum pedido no período.</p> : (
        <div className="tablewrap">
          <table>
            <thead><tr><th>Origem</th><th>Detalhe</th><th>Pedidos</th><th>Pagos</th><th>Vendido</th></tr></thead>
            <tbody>
              {linhas.map((l) => (
                <tr key={`${l.fonte}|${l.detalhe}`}><td>{l.fonte}</td><td>{l.detalhe || '—'}</td><td>{l.pedidos}</td><td>{l.pagos}</td><td>{brl(l.vendido)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="small">Vale a última origem conhecida do cliente nos 30 dias antes da compra. O valor vendido inclui o frete. “Direto” é quem digitou o endereço ou veio de um link sem marcação.</p>
      <Links />
    </div>
  )
}

/** Monta o endereço marcado para cada lugar onde a loja é divulgada. */
function Links() {
  const { list } = useProducts()
  const [pagina, setPagina] = useState('/')
  const [canal, setCanal] = useState(0)
  const [campanha, setCampanha] = useState('')
  const [copiado, setCopiado] = useState(false)
  const [, fonte, meio] = CANAIS[canal]
  const nome = campanha.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const link = `https://milenapina.com.br${pagina}?utm_source=${fonte}&utm_medium=${meio}${nome ? `&utm_campaign=${nome}` : ''}`
  useEffect(() => setCopiado(false), [link])
  return (
    <div className="panel stack">
      <h3>Link para divulgar</h3>
      <p className="small">Use um link destes em cada lugar para saber qual deles vende. Para os vídeos de “Inquietações” já existe um curto: milenapina.com.br/inquietacoes, que abre o box e conta como YouTube.</p>
      <div className="two">
        <label>Página
          <select value={pagina} onChange={(e) => setPagina(e.target.value)}>
            <option value="/">Galeria (página inicial)</option>
            <option value="/musica">Música</option>
            <option value="/assessoria-vocal">Assessoria Vocal</option>
            <option value="/milena">Milena Pina</option>
            {(list || []).map((p) => <option key={p.id} value={`/arte/${p.slug}`}>{p.title}</option>)}
          </select>
        </label>
        <label>Onde vai ser usado
          <select value={canal} onChange={(e) => setCanal(Number(e.target.value))}>
            {CANAIS.map(([n], i) => <option key={n} value={i}>{n}</option>)}
          </select>
        </label>
      </div>
      <label>Campanha (opcional)<input value={campanha} onChange={(e) => setCampanha(e.target.value)} placeholder="Ex.: dia das mães" /></label>
      <label>Link pronto<input readOnly value={link} onFocus={(e) => e.target.select()} /></label>
      <div><button type="button" className="btn sm" onClick={() => navigator.clipboard.writeText(link).then(() => setCopiado(true), () => {})}>{copiado ? 'Copiado' : 'Copiar link'}</button></div>
    </div>
  )
}
