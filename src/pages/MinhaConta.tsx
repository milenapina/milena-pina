import { Fragment, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase, type Order, type OrderItem, type Product } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { brl, dataBR, STATUS_LABEL } from '../lib/format'
import { cpfOculto } from '../lib/cpf'
import { cart } from '../lib/cart'
import { usePagamento } from '../components/EsperaPagamento'
import { nomeVariacao } from '../lib/variacoes'

interface Arquivo { title: string; url: string }
interface Perfil { nome: string; email: string; cpf: string | null; telefone: string | null; marketing_opt_in: boolean }

const PAGO = ['pago', 'em_producao', 'enviado', 'entregue']
// Pedido com cupom pode ser pago por 3 dias (mesma regra de functions/mp-checkout).
const cupomVencido = (o: Order) => !!o.coupon_code && Date.now() - new Date(o.created_at).getTime() >= 3 * 86400000
const ETAPAS_TELA = ['pago', 'em_producao', 'enviado', 'entregue']

export default function MinhaConta() {
  const { session } = useAuth()
  const nav = useNavigate()
  const pagamento = usePagamento()
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [pedidos, setPedidos] = useState<Order[] | null>(null)
  const [msg, setMsg] = useState('')
  const [erro, setErro] = useState('')
  const [arquivos, setArquivos] = useState<{ item: string; lista: Arquivo[]; faltam: number } | null>(null)

  useEffect(() => {
    const uid = session!.user.id
    supabase.from('profiles').select('nome,email,cpf,telefone,marketing_opt_in').eq('id', uid).maybeSingle()
      .then(({ data }) => setPerfil(data as Perfil))
    supabase.from('orders').select('*, order_items(*)').eq('user_id', uid).order('created_at', { ascending: false })
      .then(({ data }) => setPedidos((data as Order[]) || []))
  }, [session])

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!perfil) return
    setMsg(''); setErro('')
    const { error } = await supabase.from('profiles')
      .update({ nome: perfil.nome.trim(), telefone: perfil.telefone?.trim() || null, marketing_opt_in: perfil.marketing_opt_in })
      .eq('id', session!.user.id)
    if (error) setErro('Não foi possível salvar.'); else setMsg('Dados salvos.')
  }

  async function baixar(it: OrderItem) {
    setErro('')
    const { data, error } = await supabase.functions.invoke('download-art', { body: { order_item_id: it.id } })
    if (error || !data?.url) return setErro('O arquivo ainda não está disponível. Se o pagamento já foi aprovado, fale com a gente pelo WhatsApp.')
    // box: um link por arte, porque o navegador bloqueia vários downloads de uma vez
    if (data.arquivos?.length > 1 || data.faltam) return setArquivos({ item: it.id, lista: data.arquivos, faltam: data.faltam || 0 })
    window.location.href = data.url
  }

  async function comprarDeNovo(o: Order) {
    const ids = [...new Set((o.order_items || []).map((i) => i.product_id))]
    const { data } = await supabase.from('products').select('*, product_variants(*)').in('id', ids).eq('active', true)
    const prods = new Map(((data as Product[]) || []).map((p) => [p.id, p]))
    for (const it of o.order_items || []) {
      const p = prods.get(it.product_id)
      const v = p?.product_variants.find((x) => x.id === it.variant_id && x.active)
      if (p && v) cart.add({ product_id: p.id, slug: p.slug, title: p.title, image: p.mockup_image_url || p.art_image_url, format: v.format, variant_id: v.id, variant_name: v.name, unit_price_cents: v.price_cents, quantity: it.quantity })
    }
    nav('/carrinho')
  }

  async function sair() {
    await supabase.auth.signOut()
    nav('/')
  }

  return (
    <div className="wrap pad app">
      {pagamento.tela}
      <div className="row between">
        <h1>Minha conta</h1>
        <button className="btn ghost sm" onClick={sair}>Sair</button>
      </div>
      {erro && <p className="err">{erro}</p>}
      <div className="checkout">
        <div className="stack">
          <h2>Meus pedidos</h2>
          {pedidos === null && <p className="small">Carregando…</p>}
          {pedidos?.length === 0 && <p>Você ainda não fez pedidos. <Link to="/#artes">Ver as artes</Link></p>}
          {pedidos?.map((o) => (
            <article className="pedido" key={o.id}>
              <header>
                <strong>Pedido #{o.numero}</strong>
                <span className="small">{dataBR(o.created_at)}</span>
                <span className={`status ${o.status}`}>{STATUS_LABEL[o.status]}</span>
              </header>
              {(o.order_items || []).map((it) => (
                <Fragment key={it.id}>
                <div className="row between">
                  <span>{it.quantity}× {it.title} <span className="small">({nomeVariacao(it)})</span></span>
                  {it.format === 'digital' && PAGO.includes(o.status) && <button className="btn sm" onClick={() => baixar(it)}>Baixar arquivo</button>}
                </div>
                {arquivos?.item === it.id && (
                  <div className="stack arquivos" role="status">
                    {arquivos.lista.map((a) => <a key={a.title} href={a.url}>Baixar {a.title}</a>)}
                    <span className="small">{arquivos.faltam > 0 && 'O que falta será liberado em breve. '}Os links valem por 10 minutos; depois, clique em Baixar arquivo de novo.</span>
                  </div>
                )}
                </Fragment>
              ))}
              {o.needs_shipping && o.status !== 'cancelado' && o.status !== 'aguardando_pagamento' && (
                <ol className="timeline" aria-label="Andamento da tela">
                  {ETAPAS_TELA.map((s) => (
                    <li key={s} className={ETAPAS_TELA.indexOf(s) <= ETAPAS_TELA.indexOf(o.status) ? 'done' : ''}>{STATUS_LABEL[s]}</li>
                  ))}
                </ol>
              )}
              {o.status === 'aguardando_pagamento' && cupomVencido(o) && <p className="small">O cupom deste pedido venceu. Use “Comprar novamente” para refazer a compra.</p>}
              {o.tracking_code && <p className="small">Rastreio: <b>{o.tracking_code}</b> · <a href="https://melhorrastreio.com.br/" target="_blank" rel="noopener">acompanhar entrega (cole o código na página)</a></p>}
              <div className="row between">
                <span>Total <b>{brl(o.total_cents)}</b>{o.shipping_cents > 0 && <span className="small"> (frete {brl(o.shipping_cents)})</span>}{o.discount_cents > 0 && <span className="small"> (cupom {o.coupon_code}: −{brl(o.discount_cents)})</span>}</span>
                <span className="row">
                  {o.status === 'aguardando_pagamento' && !cupomVencido(o) && <button className="btn sm" onClick={() => pagamento.abrir(o.id)}>Pagar agora</button>}
                  <button className="btn ghost sm" onClick={() => comprarDeNovo(o)}>Comprar novamente</button>
                </span>
              </div>
            </article>
          ))}
        </div>
        <div className="stack">
          <h2>Meus dados</h2>
          {perfil ? (
            <form onSubmit={salvar}>
              <label>Nome<input required value={perfil.nome} onChange={(e) => setPerfil({ ...perfil, nome: e.target.value })} /></label>
              <label>E-mail<input value={perfil.email} disabled /></label>
              <label>CPF<input value={cpfOculto(perfil.cpf)} disabled /></label>
              <label>Telefone / WhatsApp<input inputMode="tel" value={perfil.telefone || ''} onChange={(e) => setPerfil({ ...perfil, telefone: e.target.value })} /></label>
              <label className="check"><input type="checkbox" checked={perfil.marketing_opt_in} onChange={(e) => setPerfil({ ...perfil, marketing_opt_in: e.target.checked })} /><span>Receber lançamentos por e-mail</span></label>
              {msg && <p className="okmsg">{msg}</p>}
              <button className="btn">Salvar</button>
              <p className="small">Para alterar e-mail ou CPF, ou para excluir sua conta, fale com a gente pelo WhatsApp ou contato@milenapina.com.br.</p>
            </form>
          ) : <p className="small">Carregando…</p>}
        </div>
      </div>
    </div>
  )
}
