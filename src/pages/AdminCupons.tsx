import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { brl, cents, reais } from '../lib/format'

interface Cupom {
  id: string
  code: string
  kind: 'percentual' | 'fixo'
  value: number
  all_products: boolean
  expires_at: string | null
  max_uses: number | null
  active: boolean
  usos: number
  coupon_products: { product_id: string }[]
}
interface ArteOpcao { id: string; title: string }

// A validade vai até o fim do dia escolhido, no horário de Brasília.
const diaBR = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
const fimDoDia = (dia: string) => `${dia}T23:59:59-03:00`
const situacao = (c: Cupom) =>
  !c.active ? 'Inativo'
    : c.expires_at && new Date(c.expires_at).getTime() <= Date.now() ? 'Vencido'
      : c.max_uses && c.usos >= c.max_uses ? 'Esgotado' : 'Ativo'

export default function Cupons() {
  const [lista, setLista] = useState<Cupom[] | null>(null)
  const [artes, setArtes] = useState<ArteOpcao[]>([])
  const [ed, setEd] = useState<Partial<Cupom> | null>(null)
  const [erro, setErro] = useState('')
  const carregar = () => {
    supabase.from('coupons').select('*, usos, coupon_products(product_id)').order('created_at', { ascending: false }).then(({ data, error }) => {
      setErro(error ? 'Não foi possível carregar os cupons.' : '')
      setLista((data as unknown as Cupom[]) || [])
    })
  }
  useEffect(() => {
    carregar()
    supabase.from('products').select('id,title').order('sort_order').then(({ data }) => setArtes((data as ArteOpcao[]) || []))
  }, [])

  async function apagar(c: Cupom) {
    if (!window.confirm(`Apagar o cupom ${c.code}? Os pedidos que já usaram continuam com o desconto.`)) return
    const { error } = await supabase.from('coupons').delete().eq('id', c.id)
    if (error) setErro('Não foi possível apagar o cupom.'); else carregar()
  }

  if (ed) return <EditCupom c={ed} artes={artes} onClose={() => { setEd(null); carregar() }} />
  return (
    <div className="stack">
      <div><button className="btn sm" onClick={() => setEd({})}>+ Novo cupom</button></div>
      <p className="small">O cliente digita o código ao finalizar a compra. Vale um cupom por pedido, com desconto só nas artes, nunca no frete. As artes nunca saem por menos de R$ 1,00.</p>
      {erro && <p className="err">{erro}</p>}
      {lista?.length === 0 && !erro && <p>Nenhum cupom criado.</p>}
      {!!lista?.length && (
        <div className="tablewrap">
          <table>
            <thead><tr><th>Código</th><th>Desconto</th><th>Vale para</th><th>Validade</th><th>Usos</th><th>Situação</th><th></th></tr></thead>
            <tbody>
              {lista.map((c) => (
                <tr key={c.id}>
                  <td><b>{c.code}</b></td>
                  <td>{c.kind === 'percentual' ? `${c.value}%` : brl(c.value)}</td>
                  <td>{c.all_products ? 'Site inteiro' : c.coupon_products.map((x) => artes.find((a) => a.id === x.product_id)?.title || '…').join(', ') || 'Nenhuma arte'}</td>
                  <td>{c.expires_at ? new Date(c.expires_at).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : 'Sem prazo'}</td>
                  <td>{c.usos}{c.max_uses ? ` de ${c.max_uses}` : ''}</td>
                  <td>{situacao(c)}</td>
                  <td><span className="row"><button className="link" onClick={() => setEd(c)}>Editar</button><button className="link" onClick={() => apagar(c)}>Apagar</button></span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function EditCupom({ c, artes, onClose }: { c: Partial<Cupom>; artes: ArteOpcao[]; onClose: () => void }) {
  const [f, setF] = useState({
    code: c.code || '', kind: c.kind || 'percentual' as Cupom['kind'],
    valor: c.value ? (c.kind === 'fixo' ? reais(c.value) : String(c.value)) : '',
    todas: c.all_products ?? true, artes: (c.coupon_products || []).map((x) => x.product_id),
    validade: c.expires_at ? diaBR(c.expires_at) : '', limite: c.max_uses ? String(c.max_uses) : '', active: c.active ?? true,
  })
  const [busy, setBusy] = useState(false)
  const [erro, setErro] = useState('')

  async function salvar() {
    setErro('')
    const code = f.code.trim().toUpperCase()
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) return setErro('O código precisa ter de 3 a 30 letras ou números, sem espaços nem acentos.')
    const value = f.kind === 'percentual' ? Number(f.valor.replace('%', '').trim()) : cents(f.valor)
    if (!value || !Number.isInteger(value) || (f.kind === 'percentual' && (value < 1 || value > 100))) {
      return setErro(f.kind === 'percentual' ? 'Informe um percentual inteiro de 1 a 100.' : 'Informe o valor do desconto.')
    }
    const limite = f.limite.trim() ? Number(f.limite) : null
    if (limite !== null && (!Number.isInteger(limite) || limite < 1)) return setErro('O limite de usos precisa ser um número inteiro.')
    if (!f.todas && !f.artes.length) return setErro('Escolha pelo menos uma arte.')
    setBusy(true)
    const { error } = await supabase.rpc('salvar_cupom', {
      _cupom: { id: c.id, code, kind: f.kind, value, all_products: f.todas, expires_at: f.validade ? fimDoDia(f.validade) : null, max_uses: limite, active: f.active },
      _artes: f.todas ? [] : f.artes,
    })
    setBusy(false)
    if (error) return setErro(error.message.includes('coupons_code_key') ? 'Já existe um cupom com este código.' : `Não foi possível salvar: ${error.message}`)
    onClose()
  }

  return (
    <div className="panel stack">
      <h3>{c.id ? 'Editar cupom' : 'Novo cupom'}</h3>
      <label>Código<input value={f.code} maxLength={30} autoComplete="off" placeholder="Ex.: PINA10" onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} /></label>
      <div className="two">
        <label>Tipo de desconto
          <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as Cupom['kind'], valor: '' })}>
            <option value="percentual">Percentual (%)</option>
            <option value="fixo">Valor fixo por pedido (R$)</option>
          </select>
        </label>
        <label>{f.kind === 'percentual' ? 'Desconto (%)' : 'Desconto (R$)'}<input inputMode="decimal" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} /></label>
      </div>
      <label>Vale para
        <select value={f.todas ? 'todas' : 'algumas'} onChange={(e) => setF({ ...f, todas: e.target.value === 'todas' })}>
          <option value="todas">Site inteiro</option>
          <option value="algumas">Artes escolhidas</option>
        </select>
      </label>
      {!f.todas && (
        <fieldset className="lista-artes">
          <legend>Artes com desconto</legend>
          {artes.map((a) => (
            <label key={a.id} className="check">
              <input type="checkbox" checked={f.artes.includes(a.id)} onChange={(e) => setF({ ...f, artes: e.target.checked ? [...f.artes, a.id] : f.artes.filter((x) => x !== a.id) })} />
              <span>{a.title}</span>
            </label>
          ))}
        </fieldset>
      )}
      <div className="two">
        <label>Válido até (opcional)<input type="date" value={f.validade} onChange={(e) => setF({ ...f, validade: e.target.value })} /></label>
        <label>Limite de usos (opcional)<input inputMode="numeric" value={f.limite} placeholder="sem limite" onChange={(e) => setF({ ...f, limite: e.target.value })} /></label>
      </div>
      <label className="check"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /><span>Ativo</span></label>
      {erro && <p className="err">{erro}</p>}
      <div className="row">
        <button className="btn" disabled={busy} onClick={salvar}>{busy ? 'Salvando…' : 'Salvar'}</button>
        <button className="btn ghost" onClick={onClose}>Cancelar</button>
      </div>
    </div>
  )
}
