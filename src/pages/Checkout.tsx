import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cart, itemKey, useCart } from '../lib/cart'
import { brl } from '../lib/format'
import { nomeVariacao } from '../lib/variacoes'
import { useAuth } from '../lib/auth'
import { cpfValido, maskCEP, maskCPF, onlyDigits } from '../lib/cpf'
import { supabase } from '../lib/supabase'
import { registrarOrigem } from '../lib/origem'
import { usePagamento } from '../components/EsperaPagamento'
import { useSettings } from '../components/useProducts'

const ERROS: Record<string, string> = {
  carrinho_vazio: 'Seu carrinho está vazio.',
  produto_indisponivel: 'Uma das artes do carrinho não está mais disponível. Remova-a e tente de novo.',
  quantidade_invalida: 'Quantidade inválida em um dos itens.',
  endereco_invalido: 'Confira o endereço de entrega.',
  frete_invalido: 'O frete expirou ou mudou. Confira o CEP para recalcular.',
  cadastro_incompleto: 'Complete seu cadastro (CPF e termos) antes de finalizar a compra.',
  cupom_invalido: 'Este cupom não existe ou não está ativo.',
  cupom_expirado: 'Este cupom já venceu.',
  cupom_esgotado: 'Este cupom já atingiu o limite de usos.',
  cupom_nao_se_aplica: 'Este cupom não vale para as artes do carrinho.',
  nao_autenticado: 'Entre na sua conta para continuar.',
  nome_invalido: 'Informe seu nome completo.',
  email_invalido: 'Confira o e-mail informado.',
  cpf_invalido: 'CPF inválido.',
  termos_obrigatorios: 'Para continuar é preciso aceitar os Termos e a Política de Privacidade.',
  muitas_tentativas: 'Foram muitas tentativas seguidas. Aguarde um pouco e tente de novo.',
}

/** Compra de quem não entrou: função pública do servidor. O motivo da recusa vem no corpo da resposta. */
async function semConta<T>(body: Record<string, unknown>): Promise<{ data: T | null; motivo?: string }> {
  const { data, error } = await supabase.functions.invoke('comprar-sem-conta', { body })
  if (!error) return { data: data as T }
  const r = error.context as Response | undefined
  const j = typeof r?.json === 'function' ? await r.json().catch(() => null) : null
  return { data: null, motivo: j?.error }
}

const entrar = <Link to="/entrar?volta=/checkout">Entre na sua conta</Link>
const JA_TEM: Record<string, ReactNode> = {
  email_em_uso: <>Este e-mail já tem conta. {entrar} para continuar; seu carrinho fica guardado. Se ainda não criou a senha, use <Link to="/recuperar-senha">Esqueci minha senha</Link>.</>,
  cpf_em_uso: <>Este CPF já tem conta com outro e-mail. {entrar} para continuar; seu carrinho fica guardado.</>,
}

const acheErro = (msg?: string) => Object.keys(ERROS).find((k) => msg?.includes(k))

interface Cupom { code: string; discount_cents: number; kind: 'percentual' | 'fixo'; value: number; all_products: boolean }
interface Cotacao { quote_id: string; cents: number; servico: string | null; prazo_dias: number | null; cep: string; itens: string }

// Sem prazo da transportadora (frete reserva), vale o prazo padrão de 15 dias.
const prazoEntrega = (dias: number | null) => (dias ? `${dias} ${dias === 1 ? 'dia útil' : 'dias úteis'}` : '15 dias')

export default function Checkout() {
  const { session } = useAuth()
  const visitante = !session
  const [eu, setEu] = useState({ nome: '', email: '', cpf: '', termos: false })
  const items = useCart()
  const settings = useSettings()
  const temTela = items.some((i) => i.format === 'tela')
  const subtotal = items.reduce((s, i) => s + i.unit_price_cents * i.quantity, 0)
  const itensKey = items.map((i) => `${itemKey(i)}:${i.quantity}`).join(',')
  const itensRpc = items.map((i) => ({ product_id: i.product_id, format: i.format, variant_id: i.variant_id, quantity: i.quantity }))
  const [end, setEnd] = useState({ cep: '', rua: '', numero: '', complemento: '', bairro: '', cidade: '', uf: '' })
  const [cot, setCot] = useState<Cotacao | null>(null)
  const [cotando, setCotando] = useState(false)
  const [erroFrete, setErroFrete] = useState('')
  const cotValida = !!cot && cot.cep === onlyDigits(end.cep) && cot.itens === itensKey
  const frete = temTela && cotValida ? cot!.cents : 0

  async function cotar(cep: string) {
    setErroFrete('')
    if (!temTela || cep.length !== 8) return
    setCotando(true)
    const { data, error } = await supabase.functions.invoke('frete', {
      body: { cep, itens: items.filter((i) => i.format === 'tela').map((i) => ({ product_id: i.product_id, variant_id: i.variant_id, quantity: i.quantity })) },
    })
    setCotando(false)
    if (error || !data?.quote_id) { setCot(null); setErroFrete('Não foi possível calcular o frete para este CEP. Confira o número ou tente de novo.'); return }
    setCot({ ...data, cep, itens: itensKey })
  }
  const [codigo, setCodigo] = useState('')
  const [cupom, setCupom] = useState<Cupom | null>(null)
  const [erroCupom, setErroCupom] = useState('')
  const [conferindo, setConferindo] = useState(false)
  const desconto = cupom?.discount_cents || 0

  async function aplicarCupom(cod: string) {
    if (!cod.trim()) return
    setErroCupom(''); setConferindo(true)
    const { data, error } = await supabase.rpc('conferir_cupom', { _code: cod, _items: itensRpc })
    setConferindo(false)
    if (error || !data) {
      const k = acheErro(error?.message)
      setCupom(null)
      setErroCupom(k ? ERROS[k] : 'Não foi possível conferir o cupom. Tente de novo.')
      return
    }
    setCupom(data as Cupom); setCodigo('')
  }
  // o carrinho pode mudar em outra aba: recalcula o desconto
  useEffect(() => { if (cupom) aplicarCupom(cupom.code) }, [itensKey]) // eslint-disable-line react-hooks/exhaustive-deps
  // cupom é só para quem tem conta: se a sessão cair, o desconto sai
  useEffect(() => { if (visitante) setCupom(null) }, [visitante])
  const pagamento = usePagamento()
  const [erro, setErro] = useState<ReactNode>('')
  // Repetir a mesma confirmação (conexão que caiu) reaproveita o pedido; mudou a compra, muda a chave.
  const cepLimpo = onlyDigits(end.cep)
  const chave = useMemo(() => crypto.randomUUID(), [itensKey, cepLimpo, eu.email]) // eslint-disable-line react-hooks/exhaustive-deps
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
    if (temTela && !cotValida) { setErro('Informe o CEP para calcular o frete.'); return }
    if (visitante && eu.nome.trim().length < 3) { setErro(ERROS.nome_invalido); return }
    if (visitante && !cpfValido(eu.cpf)) { setErro(ERROS.cpf_invalido); return }
    if (!pagamento.registrando()) return
    const shipping = temTela ? { ...end, cep: onlyDigits(end.cep), uf: end.uf.toUpperCase().trim(), quote_id: cot!.quote_id } : null
    const r = visitante
      ? await semConta<{ ok: boolean }>({ acao: 'comprar', chave, nome: eu.nome.trim(), email: eu.email.trim(), cpf: onlyDigits(eu.cpf), aceitou: eu.termos, itens: itensRpc, entrega: shipping })
      : await supabase.rpc('create_order', { _items: itensRpc, _shipping: shipping, _cupom: cupom?.code ?? null })
        .then(({ data, error }) => ({ data: data as string | null, motivo: error?.message }))
    if (!r.data) {
      const k = acheErro(r.motivo)
      if (k?.startsWith('cupom_')) setCupom(null)
      if (k === 'frete_invalido') setCot(null)
      setErro((r.motivo && JA_TEM[r.motivo]) || (k ? ERROS[k] : 'Não foi possível criar o pedido. Tente novamente.'))
      pagamento.cancelar()
      return
    }
    await registrarOrigem(visitante ? null : r.data as string, visitante ? chave : null)
    cart.clear()
    await (visitante ? pagamento.abrirVisitante(chave) : pagamento.abrir(r.data as string))
  }

  // Com o pedido criado o carrinho esvazia, mas a tela de espera continua até o Mercado Pago abrir.
  if (pagamento.ativo && !items.length) return <>{pagamento.tela}</>
  if (!items.length)
    return <div className="wrap pad app"><h1>Finalizar compra</h1><p>Seu carrinho está vazio. Se você saiu antes de pagar, o pedido está salvo em Minha conta.</p><Link className="btn" to="/minha-conta">Ver meus pedidos</Link></div>

  return (
    <>{pagamento.tela}
    <div className="wrap pad app">
      <h1>Finalizar compra</h1>
      <form className="checkout" onSubmit={finalizar}>
        <div className="stack">
          {visitante && (
            <div className="panel stack">
              <h3>Seus dados</h3>
              <p className="small">Já tem conta? {entrar}. Se é sua primeira compra, preencha abaixo: ao confirmar, criamos sua conta e o seu pedido.</p>
              <label>Nome completo<input required autoComplete="name" value={eu.nome} onChange={(e) => setEu({ ...eu, nome: e.target.value })} /></label>
              <div className="two">
                <label>CPF<input required inputMode="numeric" value={eu.cpf} onChange={(e) => setEu({ ...eu, cpf: maskCPF(e.target.value) })} placeholder="000.000.000-00" /></label>
                <label>E-mail<input type="email" required autoComplete="email" value={eu.email} onChange={(e) => setEu({ ...eu, email: e.target.value })} /></label>
              </div>
              <p className="small">Confira o e-mail: é por ele que você recebe a compra e o link para criar sua senha.</p>
            </div>
          )}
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
            <div key={itemKey(i)} className="small line">
              <span>{i.quantity}× {i.title} ({nomeVariacao(i)})</span>
              <span>{brl(i.unit_price_cents * i.quantity)}</span>
            </div>
          ))}
          {items.some((i) => i.format === 'digital') && <p className="small">Arte digital: confira a escolha antes de pagar. O arquivo é entregue assim que o pagamento é aprovado e não é trocado por outra arte (<Link to="/termos" target="_blank">Termos</Link>).</p>}
          {visitante ? (
            <p className="small">Tem cupom de desconto? Ele vale para quem tem conta: <Link to="/entrar?volta=/checkout">entre</Link> ou <Link to="/cadastro?volta=/checkout">cadastre-se</Link> para usar.</p>
          ) : cupom ? (
            <p className="okmsg">Cupom {cupom.code} aplicado{cupom.kind === 'percentual' ? `: ${cupom.value}% ${cupom.all_products ? 'nas artes' : 'nas artes participantes'}` : ''}. <button type="button" className="link" onClick={() => setCupom(null)}>Remover</button></p>
          ) : (
            <label>Cupom de desconto
              <span className="cupom">
                <input value={codigo} autoCapitalize="characters" autoComplete="off" onChange={(e) => setCodigo(e.target.value.toUpperCase())}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); aplicarCupom(codigo) } }} />
                <button type="button" className="btn ghost" disabled={conferindo || !codigo.trim()} onClick={() => aplicarCupom(codigo)}>{conferindo ? 'Conferindo…' : 'Aplicar'}</button>
              </span>
            </label>
          )}
          {erroCupom && <p className="err">{erroCupom}</p>}
          <div className="totais">
            <div><span>Subtotal</span><span>{brl(subtotal)}</span></div>
            {cupom && <div><span>Cupom {cupom.code}</span><span>−{brl(desconto)}</span></div>}
            {temTela && <div><span>Frete</span><span>{cotValida ? brl(frete) : 'informe o CEP'}</span></div>}
            <div className="t"><span>Total</span><span>{brl(subtotal - desconto + frete)}</span></div>
          </div>
          {visitante && <label className="check"><input type="checkbox" required checked={eu.termos} onChange={(e) => setEu({ ...eu, termos: e.target.checked })} /><span>Li e aceito os <Link to="/termos" target="_blank">Termos de uso</Link> e a <Link to="/privacidade" target="_blank">Política de Privacidade</Link>.</span></label>}
          {erro && <p className="err" role="alert">{erro}</p>}
          <button className="btn full" disabled={pagamento.ativo || cotando || conferindo || (temTela && !cotValida)}>{visitante ? 'Criar conta e ir para o pagamento' : 'Ir para o pagamento'}</button>
          <p className="small">Você será levado ao Mercado Pago (Pix, cartão ou boleto).{!visitante && <> Ao continuar você concorda com os <Link to="/termos">Termos de uso</Link>.</>}</p>
        </div>
      </form>
    </div>
    </>
  )
}
