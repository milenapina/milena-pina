import { useEffect, useState } from 'react'
import { supabase, type Order, type OrderStatus, type Product } from '../lib/supabase'
import { brl, dataBR, STATUS_LABEL } from '../lib/format'
import { marcaDagua } from '../lib/marcaDagua'

type Aba = 'pedidos' | 'artes' | 'lancamento' | 'config'

export default function Admin() {
  const [aba, setAba] = useState<Aba>('pedidos')
  return (
    <div className="wrap pad app">
      <h1>Admin</h1>
      <div className="admintabs">
        {(['pedidos', 'artes', 'lancamento', 'config'] as Aba[]).map((a) => (
          <button key={a} className={`chip ${aba === a ? 'on' : ''}`} onClick={() => setAba(a)}>
            {{ pedidos: 'Pedidos', artes: 'Artes', lancamento: 'E-mail de lançamento', config: 'Configurações' }[a]}
          </button>
        ))}
      </div>
      {aba === 'pedidos' && <Pedidos />}
      {aba === 'artes' && <Artes />}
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

  return (
    <div className="stack">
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

function PedidoAdm({ o, onSave }: { o: OrderAdm; onSave: (o: OrderAdm, s: OrderStatus, t: string) => void }) {
  const [status, setStatus] = useState<OrderStatus>(o.status)
  const [track, setTrack] = useState(o.tracking_code || '')
  return (
    <article className="pedido">
      <header>
        <strong>#{o.numero} · {o.profiles?.nome || '—'}</strong>
        <span className="small">{dataBR(o.created_at)} · {brl(o.total_cents)}</span>
        <span className={`status ${o.status}`}>{STATUS_LABEL[o.status]}</span>
      </header>
      <span className="small">{o.profiles?.email}{o.profiles?.telefone ? ` · ${o.profiles.telefone}` : ''}</span>
      {(o.order_items || []).map((it) => <span key={it.id}>{it.quantity}× {it.title} ({it.format})</span>)}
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

const vazio: Partial<Product> = { title: '', slug: '', description: '', price_digital_cents: 1990, price_tela_cents: 18990, active: true, sort_order: 99 }
const slugify = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const reais = (c: number | null | undefined) => (c ? (c / 100).toFixed(2).replace('.', ',') : '')
const cents = (s: string) => { const n = Math.round(Number(s.replace(/\./g, '').replace(',', '.')) * 100); return n > 0 ? n : null }

function Artes() {
  const [lista, setLista] = useState<Product[] | null>(null)
  const [ed, setEd] = useState<Partial<Product> | null>(null)
  const carregar = () => { supabase.from('products').select('*').order('sort_order').then(({ data }) => setLista((data as Product[]) || [])) }
  useEffect(carregar, [])
  if (ed) return <EditArte p={ed} onClose={() => { setEd(null); carregar() }} />
  return (
    <div className="stack">
      <div><button className="btn sm" onClick={() => setEd({ ...vazio })}>+ Nova arte</button></div>
      <div className="tablewrap">
        <table>
          <thead><tr><th>Arte</th><th>Digital</th><th>Tela</th><th>Visível</th><th></th></tr></thead>
          <tbody>
            {lista?.map((p) => (
              <tr key={p.id}>
                <td>{p.title}</td>
                <td>{p.price_digital_cents ? brl(p.price_digital_cents) : '—'}</td>
                <td>{p.price_tela_cents ? brl(p.price_tela_cents) : '—'}</td>
                <td>{p.active ? 'Sim' : 'Não'}</td>
                <td><button className="link" onClick={() => setEd(p)}>Editar</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function EditArte({ p, onClose }: { p: Partial<Product>; onClose: () => void }) {
  const [f, setF] = useState({ ...p, dig: reais(p.price_digital_cents), tel: reais(p.price_tela_cents) })
  const [original, setOriginal] = useState<File | null>(null)
  const [mockup, setMockup] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [erro, setErro] = useState('')

  async function sobeVitrine(file: File, nome: string) {
    const blob = await marcaDagua(file)
    const path = `${nome}-${Date.now()}.jpg`
    const { error } = await supabase.storage.from('vitrine').upload(path, blob, { contentType: 'image/jpeg' })
    if (error) throw error
    return supabase.storage.from('vitrine').getPublicUrl(path).data.publicUrl
  }

  async function salvar() {
    setErro('')
    if (!f.title?.trim()) return setErro('Informe o título.')
    setBusy(true)
    try {
      const slug = f.slug?.trim() || slugify(f.title)
      const row: Partial<Product> = {
        title: f.title.trim(), slug, description: f.description || '', active: !!f.active, sort_order: Number(f.sort_order) || 0,
        price_digital_cents: cents(f.dig), price_tela_cents: cents(f.tel),
      }
      if (original) row.art_image_url = await sobeVitrine(original, `${slug}-arte`)
      if (mockup) row.mockup_image_url = await sobeVitrine(mockup, `${slug}-tela`)
      let id = p.id
      if (id) {
        const { error } = await supabase.from('products').update(row).eq('id', id)
        if (error) throw error
      } else {
        const { data, error } = await supabase.from('products').insert(row).select('id').single()
        if (error) throw error
        id = data.id
      }
      if (original) {
        const ext = original.name.split('.').pop()?.toLowerCase() || 'jpg'
        const path = `${id}/${slug}.${ext}`
        const { error } = await supabase.storage.from('artes-originais').upload(path, original, { upsert: true, contentType: original.type })
        if (error) throw error
        const { error: e2 } = await supabase.from('product_files').upsert({ product_id: id, file_path: path, file_name: `${slug}.${ext}` })
        if (e2) throw e2
      }
      onClose()
    } catch (e) {
      setErro(`Não foi possível salvar: ${(e as Error).message}`)
    } finally { setBusy(false) }
  }

  return (
    <div className="panel stack">
      <h3>{p.id ? 'Editar arte' : 'Nova arte'}</h3>
      <label>Título<input value={f.title || ''} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
      <label>Endereço (slug)<input value={f.slug || ''} placeholder={slugify(f.title || '')} onChange={(e) => setF({ ...f, slug: slugify(e.target.value) })} /></label>
      <label>Descrição<textarea rows={3} value={f.description || ''} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
      <div className="two">
        <label>Preço digital (R$)<input inputMode="decimal" value={f.dig} onChange={(e) => setF({ ...f, dig: e.target.value })} placeholder="vazio = indisponível" /></label>
        <label>Preço tela 15x15 (R$)<input inputMode="decimal" value={f.tel} onChange={(e) => setF({ ...f, tel: e.target.value })} placeholder="vazio = indisponível" /></label>
      </div>
      <div className="two">
        <label>Ordem<input type="number" value={f.sort_order ?? 0} onChange={(e) => setF({ ...f, sort_order: Number(e.target.value) })} /></label>
        <label className="check"><input type="checkbox" checked={!!f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /><span>Visível no site</span></label>
      </div>
      <label>Arquivo original da arte (alta resolução)
        <input type="file" accept="image/*" onChange={(e) => setOriginal(e.target.files?.[0] || null)} />
      </label>
      <span className="small">O original fica guardado em área privada e só é liberado ao cliente depois do pagamento. O site mostra uma cópia de 800px com marca d'água, gerada automaticamente.</span>
      <label>Foto da tela (mockup)
        <input type="file" accept="image/*" onChange={(e) => setMockup(e.target.files?.[0] || null)} />
      </label>
      {erro && <p className="err">{erro}</p>}
      <div className="row">
        <button className="btn" disabled={busy} onClick={salvar}>{busy ? 'Salvando…' : 'Salvar'}</button>
        <button className="btn ghost" onClick={onClose}>Cancelar</button>
      </div>
    </div>
  )
}

const CFG = [
  { key: 'frete_minimo_cents', label: 'Frete mínimo (R$)', reais: true },
  { key: 'shipping_flat_cents', label: 'Frete reserva, usado se o cálculo pelo CEP falhar (R$)', reais: true },
  { key: 'frete_cep_origem', label: 'CEP de onde as telas saem', reais: false },
  { key: 'frete_peso_kg', label: 'Peso de uma tela embalada (kg)', reais: false },
  { key: 'frete_dimensoes_cm', label: 'Medidas da embalagem (largura x altura x comprimento, cm)', reais: false },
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
      <p className="small">O frete das telas é calculado pelo CEP no Melhor Envio (a opção mais barata) e nunca fica abaixo do mínimo.</p>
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
