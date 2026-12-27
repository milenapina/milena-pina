import { useEffect, useState } from 'react'
import { supabase, type Order, type OrderStatus } from '../lib/supabase'
import { brl, cents, dataBR, reais, STATUS_LABEL } from '../lib/format'
import { nomeVariacao } from '../lib/variacoes'
import Artes from './AdminArtes'
import Cupons from './AdminCupons'
import Origem from './AdminOrigem'
import { nomeFonte } from '../lib/origem'
import { avisarVendasVistas } from '../lib/vendasNovas'

type Aba = 'pedidos' | 'origem' | 'artes' | 'cupons' | 'lancamento' | 'config'

export default function Admin() {
  const [aba, setAba] = useState<Aba>('pedidos')
  return (
    <div className="wrap pad app">
      <h1>Admin</h1>
      <div className="admintabs">
        {(['pedidos', 'origem', 'artes', 'cupons', 'lancamento', 'config'] as Aba[]).map((a) => (
          <button key={a} className={`chip ${aba === a ? 'on' : ''}`} onClick={() => setAba(a)}>
            {{ pedidos: 'Pedidos', origem: 'Origem das vendas', artes: 'Artes', cupons: 'Cupons', lancamento: 'E-mail de lançamento', config: 'Configurações' }[a]}
          </button>
        ))}
      </div>
      {aba === 'pedidos' && <Pedidos />}
      {aba === 'origem' && <Origem />}
      {aba === 'artes' && <Artes />}
      {aba === 'cupons' && <Cupons />}
      {aba === 'lancamento' && <Lancamento />}
      {aba === 'config' && <Config />}
    </div>
  )
}

type OrderAdm = Order & { profiles: { nome: string; email: string; telefone: string | null } | null }

function Pedidos() {
  const [lista, setLista] = useState<OrderAdm[] | null>(null)
  const [filtro, setFiltro] = useState<'todos' | OrderStatus>('todos')
  const [msg, setMsg] = useState('')

  const carregar = () => {
    let q = supabase.from('orders').select('*, order_items(*), profiles(nome,email,telefone)').order('created_at', { ascending: false }).limit(200)
    if (filtro !== 'todos') q = q.eq('status', filtro)
    q.then(({ data }) => setLista((data as OrderAdm[]) || []))
  }
  useEffect(carregar, [filtro])

  async function salvar(o: OrderAdm, status: OrderStatus, tracking: string) {
    setMsg('')
    const { error } = await supabase.from('orders').update({ status, tracking_code: tracking.trim() || null }).eq('id', o.id)
    if (error) return setMsg('Erro ao salvar o pedido.')
    if (status === 'enviado' && o.status !== 'enviado') {
      const { error: e2 } = await supabase.functions.invoke('order-shipped', { body: { order_id: o.id } })
      setMsg(e2 ? `Pedido #${o.numero} salvo, mas o e-mail de envio falhou.` : `Pedido #${o.numero} marcado como enviado e cliente avisado por e-mail.`)
    } else setMsg(`Pedido #${o.numero} salvo.`)
    carregar()
  }

  const novas = (lista || []).filter(vendaNova)
  async function marcarVistas() {
    const { error } = await supabase.from('orders').update({ visto_admin_em: new Date().toISOString() }).in('id', novas.map((o) => o.id))
    if (error) return setMsg('Não foi possível marcar as vendas como vistas.')
    avisarVendasVistas()
    carregar()
  }

  return (
    <div className="stack">
      {novas.length > 0 && (
        <div className="okmsg row between" role="status">
          <span><b>{novas.length === 1 ? '1 venda nova' : `${novas.length} vendas novas`}</b>: {novas.map((o) => `#${o.numero} (${brl(o.total_cents)})`).join(', ')}</span>
          <button className="btn sm" onClick={marcarVistas}>Marcar como vista{novas.length > 1 && 's'}</button>
        </div>
      )}
      <label className="narrow-field">Filtrar
        <select value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)}>
          <option value="todos">Todos</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      {msg && <p className="okmsg">{msg}</p>}
      {lista === null && <p className="small">Carregando…</p>}
      {lista?.length === 0 && <p>Nenhum pedido.</p>}
      {lista?.map((o) => <PedidoAdm key={o.id} o={o} onSave={salvar} />)}
    </div>
  )
}

const vendaNova = (o: Order) => !!o.paid_at && !o.visto_admin_em

function PedidoAdm({ o, onSave }: { o: OrderAdm; onSave: (o: OrderAdm, s: OrderStatus, t: string) => void }) {
  const [status, setStatus] = useState<OrderStatus>(o.status)
  const [track, setTrack] = useState(o.tracking_code || '')
  return (
    <article className="pedido">
      <header>
        <strong>#{o.numero} · {o.profiles?.nome || '—'}</strong>
        <span className="small">{dataBR(o.created_at)} · {brl(o.total_cents)}</span>
        <span className={`status ${o.status}`}>{STATUS_LABEL[o.status]}</span>
        {vendaNova(o) && <span className="badge">Nova</span>}
      </header>
      <span className="small">{o.profiles?.email}{o.profiles?.telefone ? ` · ${o.profiles.telefone}` : ''}</span>
      {(o.order_items || []).map((it) => <span key={it.id}>{it.quantity}× {it.title} ({nomeVariacao(it)})</span>)}
      {o.discount_cents > 0 && <span className="small">Cupom {o.coupon_code}: −{brl(o.discount_cents)}</span>}
      {o.origem?.fonte && <span className="small">Veio de: {[nomeFonte(o.origem.fonte), o.origem.campanha].filter(Boolean).join(' · ')}</span>}
      {o.needs_shipping && (
        <address className="small">
          Entrega: {o.ship_rua}, {o.ship_numero}{o.ship_complemento ? ` ${o.ship_complemento}` : ''}<br />
          {o.ship_bairro}, {o.ship_cidade}/{o.ship_uf}<br />
          CEP {o.ship_cep}
        </address>
      )}
      <div className="two">
        <label>Status
          <select value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)}>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        {o.needs_shipping && <label>Código de rastreio<input value={track} onChange={(e) => setTrack(e.target.value)} /></label>}
      </div>
      <div><button className="btn sm" onClick={() => onSave(o, status, track)}>Salvar</button></div>
    </article>
  )
}

const CFG = [
  { key: 'frete_minimo_cents', label: 'Frete mínimo (R$)', reais: true },
  { key: 'shipping_flat_cents', label: 'Frete reserva, usado se o cálculo pelo CEP falhar (R$)', reais: true },
  { key: 'frete_cep_origem', label: 'CEP de onde as telas saem', reais: false },
  { key: 'frete_peso_kg', label: 'Peso padrão de uma tela embalada (kg)', reais: false },
  { key: 'frete_dimensoes_cm', label: 'Medidas padrão da embalagem (largura x altura x comprimento, cm)', reais: false },
] as const

function Config() {
  const [v, setV] = useState<Record<string, string>>({})
  const [prazo, setPrazo] = useState('')
  const [msg, setMsg] = useState('')
  useEffect(() => {
    supabase.from('settings').select('key,value').then(({ data }) => {
      const s = Object.fromEntries((data || []).map((r) => [r.key, r.value]))
      setV(Object.fromEntries(CFG.map((c) => [c.key, c.reais ? reais(Number(s[c.key] || 0)) : s[c.key] || ''])))
      setPrazo(s.prazo_producao || '')
    })
  }, [])
  async function salvar() {
    const { error } = await supabase.from('settings').upsert([
      ...CFG.map((c) => ({ key: c.key, value: c.reais ? String(cents(v[c.key] || '') || 0) : (v[c.key] || '').trim() })),
      { key: 'prazo_producao', value: prazo },
    ])
    setMsg(error ? 'Erro ao salvar.' : 'Configurações salvas.')
  }
  return (
    <div className="panel stack">
      <p className="small">O frete das telas é calculado pelo CEP no Melhor Envio (a opção mais barata) e nunca fica abaixo do mínimo. Peso e medidas padrão valem para as variações físicas que não têm os seus próprios.</p>
      {CFG.map((c) => (
        <label key={c.key}>{c.label}<input inputMode={c.reais ? 'decimal' : 'text'} value={v[c.key] || ''} onChange={(e) => setV({ ...v, [c.key]: e.target.value })} /></label>
      ))}
      <label>Texto do prazo de produção (o de entrega vem da transportadora, pelo CEP)<textarea rows={2} value={prazo} onChange={(e) => setPrazo(e.target.value)} /></label>
      {msg && <p className="okmsg">{msg}</p>}
      <div><button className="btn" onClick={salvar}>Salvar</button></div>
    </div>
  )
}

function Lancamento() {
  const [f, setF] = useState({ assunto: '', texto: '', link: '', rotulo: 'Ver a nova arte' })
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  async function enviar(teste: boolean) {
    if (!teste && !window.confirm('Enviar este e-mail para todos os clientes que aceitaram receber novidades?')) return
    setBusy(true); setMsg('')
    const { data, error } = await supabase.functions.invoke('send-launch', { body: { ...f, teste } })
    setBusy(false)
    setMsg(error ? 'Falha no envio.' : teste ? 'Teste enviado para o seu e-mail.' : `Enviado para ${data.enviados} de ${data.total} contatos.`)
  }
  return (
    <div className="panel stack">
      <p className="small">Vai para os clientes que marcaram “receber lançamentos por e-mail”. Envie um teste para você antes.</p>
      <label>Assunto<input value={f.assunto} onChange={set('assunto')} /></label>
      <label>Texto<textarea rows={7} value={f.texto} onChange={set('texto')} /></label>
      <div className="two">
        <label>Link do botão (https://…)<input value={f.link} onChange={set('link')} placeholder="https://milenapina.com.br/arte/…" /></label>
        <label>Texto do botão<input value={f.rotulo} onChange={set('rotulo')} /></label>
      </div>
      {msg && <p className="okmsg">{msg}</p>}
      <div className="row">
        <button className="btn ghost" disabled={busy || !f.assunto || !f.texto} onClick={() => enviar(true)}>Enviar teste para mim</button>
        <button className="btn" disabled={busy || !f.assunto || !f.texto} onClick={() => enviar(false)}>Enviar para todos</button>
      </div>
    </div>
  )
}
