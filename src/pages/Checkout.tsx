import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { cart, useCart } from '../lib/cart'
import { brl } from '../lib/format'
import { maskCEP, onlyDigits } from '../lib/cpf'
import { supabase } from '../lib/supabase'
import { pagarPedido } from '../lib/pagar'
import { useSettings } from '../components/useProducts'

const ERROS: Record<string, string> = {
  carrinho_vazio: 'Seu carrinho está vazio.',
  produto_indisponivel: 'Uma das artes do carrinho não está mais disponível. Remova-a e tente de novo.',
  quantidade_invalida: 'Quantidade inválida em um dos itens.',
  endereco_invalido: 'Confira o endereço de entrega.',
  frete_invalido: 'O frete expirou ou mudou. Confira o CEP para recalcular.',
  cadastro_incompleto: 'Complete seu cadastro (CPF e termos) antes de finalizar a compra.',
  nao_autenticado: 'Entre na sua conta para continuar.',
}

interface Cotacao { quote_id: string; cents: number; servico: string | null; prazo_dias: number | null; cep: string; telas: number }

// Sem prazo da transportadora (frete reserva), vale o prazo padrão de 15 dias.
const prazoEntrega = (dias: number | null) => (dias ? `${dias} ${dias === 1 ? 'dia útil' : 'dias úteis'}` : '15 dias')

export default function Checkout() {
  const items = useCart()
  const settings = useSettings()
  const temTela = items.some((i) => i.format === 'tela')
  const subtotal = items.reduce((s, i) => s + i.unit_price_cents * i.quantity, 0)
  const telas = items.filter((i) => i.format === 'tela').reduce((s, i) => s + i.quantity, 0)
  const [end, setEnd] = useState({ cep: '', rua: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '' })
  const [cot, setCot] = useState<Cotacao | null>(null)
  const [cotando, setCotando] = useState(false)
  const [erroFrete, setErroFrete] = useState('')
  const cotValida = !!cot && cot.cep === onlyDigits(end.cep) && cot.telas === telas
  const frete = temTela && cotValida ? cot!.cents : 0

  async function cotar(cep: string) {
    setErroFrete('')
    if (!temTela || cep.length !== 8) return
    setCotando(true)
    const { data, error } = await supabase.functions.invoke('frete', {
      body: { cep, itens: items.filter((i) => i.format === 'tela').map((i) => ({ product_id: i.product_id, quantity: i.quantity })) },
    })
    setCotando(false)
    if (error || !data?.quote_id) { setCot(null); setErroFrete('Não foi possível calcular o frete para este CEP. Confira o número ou tente de novo.'); return }
    setCot({ ...data, cep, telas })
  }
  const [busy, setBusy] = useState(false)
  const [erro, setErro] = useState('')
  const set = (k: keyof typeof end) => (e: { target: { value: string } }) => setEnd({ ...end, [k]: e.target.value })

  async function buscaCep(v: string) {
    const cep = onlyDigits(v)
    if (cep.length !== 8) return
    cotar(cep)
    try {
      const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`)
      const j = await r.json()
      if (!j.erro) setEnd((e) => ({ ...e, rua: j.logradouro || e.rua, bairro: j.bairro || e.bairro, cidade: j.localidade || e.cidade, uf: j.uf || e.uf }))
    } catch { /* preenchimento manual */ }
  }

  async function finalizar(ev: FormEvent) {
    ev.preventDefault()
    setErro('')
    setBusy(true)
    if (temTela && !cotValida) { setErro('Informe o CEP para calcular o frete.'); setBusy(false); return }
    const shipping = temTela ? { ...end, cep: onlyDigits(end.cep), uf: end.uf.toUpperCase().trim(), quote_id: cot!.quote_id } : null
    const { data, error } = await supabase.rpc('create_order', {
      _items: items.map((i) => ({ product_id: i.product_id, format: i.format, quantity: i.quantity })),
      _shipping: shipping,
    })
    if (error || !data) {
      const k = Object.keys(ERROS).find((k) => error?.message.includes(k))
      setErro(k ? ERROS[k] : 'Não foi possível criar o pedido. Tente novamente.')
      setBusy(false)
      return
    }
    cart.clear()
    try {
      await pagarPedido(data as string)
    } catch {
      setErro('Pedido criado, mas o pagamento não abriu. Você pode pagar pela página Minha conta.')
      setBusy(false)
    }
  }

  if (!items.length)
    return <div className="wrap pad app"><h1>Finalizar compra</h1><p>Seu carrinho está vazio.</p><Link className="btn" to="/minha-conta">Ver meus pedidos</Link></div>

  return (
    <div className="wrap pad app">
      <h1>Finalizar compra</h1>
      <form className="checkout" onSubmit={finalizar}>
        <div className="stack">
          {temTela ? (
            <div className="panel stack">
              <h3>Endereço de entrega</h3>
              <div className="two">
                <label>CEP<input required inputMode="numeric" autoComplete="postal-code" value={end.cep} onChange={(e) => setEnd({ ...end, cep: maskCEP(e.target.value) })} onBlur={(e) => buscaCep(e.target.value)} /></label>
                <label>UF<input required maxLength={2} value={end.uf} onChange={set('uf')} /></label>
              </div>
              <label>Rua<input required autoComplete="address-line1" value={end.rua} onChange={set('rua')} /></label>
              <div className="two">
                <label>Número<input required value={end.numero} onChange={set('numero')} /></label>
                <label>Complemento<input value={end.complemento} onChange={set('complemento')} /></label>
              </div>
              <div className="two">
                <label>Bairro<input required value={end.bairro} onChange={set('bairro')} /></label>
                <label>Cidade<input required autoComplete="address-level2" value={end.cidade} onChange={set('cidade')} /></label>
              </div>
              {cotando && <p className="small">Calculando o frete…</p>}
              {erroFrete && <p className="err">{erroFrete}</p>}
              {cotValida && <p className="okmsg">Frete {brl(cot!.cents)}{cot!.servico ? `, ${cot!.servico}` : ''}{`, entrega em até ${prazoEntrega(cot!.prazo_dias)} após o envio`}.</p>}
              <p className="small">{settings.prazo_producao} {!cotValida && 'O prazo de entrega é calculado pelo CEP. '}O código de rastreio chega por e-mail.</p>
            </div>
          ) : (
            <div className="panel">
              <h3>Entrega digital</h3>
              <p>Assim que o pagamento for aprovado, enviamos o arquivo em alta resolução para o seu e-mail. Ele também fica disponível em Minha conta.</p>
            </div>
          )}
        </div>
        <div className="panel">
          <h3>Resumo</h3>
          {items.map((i) => (
            <div key={i.product_id + i.format} className="small line">
              <span>{i.quantity}× {i.title} ({i.format === 'digital' ? 'digital' : 'tela'})</span>
              <span>{brl(i.unit_price_cents * i.quantity)}</span>
            </div>
          ))}
          <div className="totais">
            <div><span>Subtotal</span><span>{brl(subtotal)}</span></div>
            {temTela && <div><span>Frete</span><span>{cotValida ? brl(frete) : 'informe o CEP'}</span></div>}
            <div className="t"><span>Total</span><span>{brl(subtotal + frete)}</span></div>
          </div>
          {erro && <p className="err">{erro}</p>}
          <button className="btn full" disabled={busy || cotando || (temTela && !cotValida)}>{busy ? 'Abrindo pagamento…' : 'Ir para o pagamento'}</button>
          <p className="small">Você será levado ao Mercado Pago (Pix, cartão ou boleto). Ao continuar você concorda com os <Link to="/termos">Termos de uso</Link>.</p>
        </div>
      </form>
    </div>
  )
}
