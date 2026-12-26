import { useEffect, useState } from 'react'
import { PRODUTO, supabase, type Format, type Product, type Variant } from '../lib/supabase'
import { brl, cents, numero, reais } from '../lib/format'
import { marcaDagua } from '../lib/marcaDagua'
import { artesDoBox } from '../lib/variacoes'

const slugify = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const dec = (n: number | null) => (n ? String(n).replace('.', ',') : '')

/** Variação no formulário: números como texto, e o arquivo próprio ainda não enviado. */
interface VarForm {
  key: string
  id?: string
  name: string
  format: Format
  description: string
  preco: string
  active: boolean
  peso: string
  largura: string
  altura: string
  comprimento: string
  arquivo: File | null
}
let seq = 0
const novaVar = (v: Partial<VarForm>): VarForm => ({
  key: `n${++seq}`, name: '', format: 'tela', description: '', preco: '', active: true, peso: '', largura: '', altura: '', comprimento: '', arquivo: null, ...v,
})
const doBanco = (v: Variant): VarForm => novaVar({
  key: v.id, id: v.id, name: v.name, format: v.format, description: v.description, preco: reais(v.price_cents), active: v.active,
  peso: dec(v.weight_kg), largura: dec(v.width_cm), altura: dec(v.height_cm), comprimento: dec(v.length_cm),
})
const ordenadas = (p: Partial<Product>) => [...(p.product_variants || [])].sort((a, b) => a.sort_order - b.sort_order)

const ERROS: Record<string, string> = {
  nome_repetido: 'Duas variações estão com o mesmo nome.',
  products_slug_key: 'Já existe uma arte com este endereço.',
  box_dentro_de_box: 'Um box não pode fazer parte de outro box.',
  acesso_restrito: 'Sua conta não tem acesso de administrador.',
}

export default function Artes() {
  const [lista, setLista] = useState<Product[] | null>(null)
  const [ed, setEd] = useState<Partial<Product> | null>(null)
  const [erro, setErro] = useState('')
  const carregar = () => {
    supabase.from('products').select(PRODUTO).order('sort_order').then(({ data, error }) => {
      setErro(error ? 'Não foi possível carregar as artes.' : '')
      setLista((data as unknown as Product[]) || [])
    })
  }
  useEffect(carregar, [])
  if (ed) return <EditArte p={ed} artes={(lista || []).filter((a) => a.id !== ed.id && !artesDoBox(a).length)} onClose={() => { setEd(null); carregar() }} />
  return (
    <div className="stack">
      <div><button className="btn sm" onClick={() => setEd({ title: '', slug: '', description: '', active: true, sort_order: 99 })}>+ Nova arte</button></div>
      {erro && <p className="err">{erro}</p>}
      <div className="tablewrap">
        <table>
          <thead><tr><th>Arte</th><th>Série</th><th>Principal</th><th>Outras variações</th><th>Visível</th><th></th></tr></thead>
          <tbody>
            {lista?.map((p) => {
              const vs = ordenadas(p)
              const rotulo = (v: Variant) => `${v.name} ${brl(v.price_cents)}${v.active ? '' : ' (inativa)'}`
              return (
                <tr key={p.id}>
                  <td>{p.title}{artesDoBox(p).length > 0 && ` (box com ${artesDoBox(p).length} artes)`}</td>
                  <td>{p.serie || '—'}</td>
                  <td>{vs.filter((v) => v.is_primary).map(rotulo).join('') || '—'}</td>
                  <td>{vs.filter((v) => !v.is_primary).map((v) => <div key={v.id}>{rotulo(v)}</div>)}</td>
                  <td>{p.active ? 'Sim' : 'Não'}</td>
                  <td><button className="link" onClick={() => setEd(p)}>Editar</button></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function EditArte({ p, artes, onClose }: { p: Partial<Product>; artes: Product[]; onClose: () => void }) {
  const [id, setId] = useState(p.id)
  const [f, setF] = useState({ title: p.title || '', slug: p.slug || '', description: p.description || '', active: !!p.active, sort_order: p.sort_order ?? 0, serie: p.serie || '' })
  const [box, setBox] = useState<string[]>(() => artesDoBox({ box_items: p.box_items || [] }).map((a) => a.id))
  const [vars, setVars] = useState<VarForm[]>(() => p.id
    ? ordenadas(p).map(doBanco)
    : [
      novaVar({ name: 'Tela 15x15', format: 'tela', preco: '189,90', description: 'Canvas de borda grossa, sem moldura.' }),
      novaVar({ name: 'Digital', format: 'digital', preco: '19,90' }),
    ])
  const [principal, setPrincipal] = useState(() => ordenadas(p).find((v) => v.is_primary)?.id || vars[0]?.key)
  const [original, setOriginal] = useState<File | null>(null)
  const [mockup, setMockup] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [erro, setErro] = useState('')

  const muda = (key: string, m: Partial<VarForm>) => setVars((vs) => vs.map((v) => (v.key === key ? { ...v, ...m } : v)))

  async function sobeVitrine(file: File, nome: string) {
    const blob = await marcaDagua(file)
    const path = `${nome}-${Date.now()}.jpg`
    const { error } = await supabase.storage.from('vitrine').upload(path, blob, { contentType: 'image/jpeg' })
    if (error) throw error
    return supabase.storage.from('vitrine').getPublicUrl(path).data.publicUrl
  }

  async function sobeOriginal(file: File, base: string, nome: string) {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
    const file_path = `${base}.${ext}`
    const { error } = await supabase.storage.from('artes-originais').upload(file_path, file, { upsert: true, contentType: file.type })
    if (error) throw error
    return { file_path, file_name: `${nome}.${ext}` }
  }

  function confere(): string {
    if (!f.title.trim()) return 'Informe o título.'
    if (!vars.length) return 'Crie pelo menos uma variação.'
    for (const v of vars) {
      if (!v.name.trim()) return 'Dê um nome para cada variação.'
      if (!cents(v.preco)) return `Informe o preço de "${v.name}".`
      if (v.format === 'tela' && [v.peso, v.largura, v.altura, v.comprimento].some((x) => x.trim() && !numero(x))) return `Confira o peso e as medidas de "${v.name}".`
    }
    const pr = vars.find((v) => v.key === principal)
    if (!pr) return 'Escolha a variação principal.'
    if (!pr.active) return 'A variação principal precisa estar ativa.'
    return ''
  }

  async function salvar() {
    const problema = confere()
    setErro(problema)
    if (problema) return
    setBusy(true)
    try {
      const slug = f.slug.trim() || slugify(f.title)
      const produto = {
        id, title: f.title.trim(), slug, description: f.description, active: f.active, sort_order: Number(f.sort_order) || 0, serie: f.serie, box,
        art_image_url: original ? await sobeVitrine(original, `${slug}-arte`) : null,
        mockup_image_url: mockup ? await sobeVitrine(mockup, `${slug}-tela`) : null,
      }
      const { data: pid, error } = await supabase.rpc('salvar_produto', {
        _produto: produto,
        _variacoes: vars.map((v) => ({
          id: v.id, name: v.name.trim(), format: v.format, description: v.description, price_cents: cents(v.preco), active: v.active,
          is_primary: v.key === principal, weight_kg: numero(v.peso), width_cm: numero(v.largura), height_cm: numero(v.altura), length_cm: numero(v.comprimento),
        })),
      })
      if (error) throw error
      // se um envio de arquivo falhar abaixo, salvar de novo atualiza esta arte em vez de criar outra
      const { data: salvas, error: e1 } = await supabase.from('product_variants').select('id,name').eq('product_id', pid)
      if (e1) throw e1
      const idDe = (v: VarForm) => v.id || salvas.find((s) => s.name === v.name.trim())?.id
      setId(pid)
      setVars((vs) => vs.map((v) => ({ ...v, id: idDe(v) })))

      if (original) {
        const arq = await sobeOriginal(original, `${pid}/${slug}`, slug)
        const { error: e2 } = await supabase.from('product_files').upsert({ product_id: pid, ...arq })
        if (e2) throw e2
      }
      for (const v of vars) {
        const vid = idDe(v)
        if (!v.arquivo || v.format !== 'digital' || !vid) continue
        const arq = await sobeOriginal(v.arquivo, `${pid}/variacao-${vid}`, `${slug}-${slugify(v.name)}`)
        const { error: e3 } = await supabase.from('variant_files').upsert({ variant_id: vid, ...arq })
        if (e3) throw e3
      }
      onClose()
    } catch (e) {
      const m = (e as Error).message
      const k = Object.keys(ERROS).find((x) => m.includes(x))
      setErro(k ? ERROS[k] : `Não foi possível salvar: ${m}`)
    } finally { setBusy(false) }
  }

  return (
    <div className="panel stack">
      <h3>{p.id ? 'Editar arte' : 'Nova arte'}</h3>
      <label>Título<input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
      <label>Endereço (slug)<input value={f.slug} placeholder={slugify(f.title)} onChange={(e) => setF({ ...f, slug: slugify(e.target.value) })} /></label>
      <label>Descrição<textarea rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
      <label>Série (opcional, como aparece no site)<input value={f.serie} maxLength={60} placeholder="Ex.: Série Inquietações" onChange={(e) => setF({ ...f, serie: e.target.value })} /></label>
      <div className="two">
        <label>Ordem<input type="number" value={f.sort_order} onChange={(e) => setF({ ...f, sort_order: Number(e.target.value) })} /></label>
        <label className="check"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /><span>Visível no site</span></label>
      </div>

      <h3>Artes do box</h3>
      <p className="small">Só para box: marque as artes que vêm no pacote, na ordem em que devem aparecer. Na variação digital, o cliente recebe o arquivo original de cada uma. Sem nada marcado, é uma arte avulsa.</p>
      <div className="lista-artes">
        {artes.map((a) => (
          <label key={a.id} className="check"><input type="checkbox" checked={box.includes(a.id)} onChange={(e) => setBox(e.target.checked ? [...box, a.id] : box.filter((x) => x !== a.id))} /><span>{a.title}</span></label>
        ))}
      </div>

      <h3>Variações</h3>
      <p className="small">A principal aparece primeiro e já vem escolhida na página da arte. Física tem frete e produção; digital é entregue por arquivo.</p>
      {vars.map((v) => (
        <div key={v.key} className={`variacao ${v.key === principal ? 'principal' : ''}`} role="group" aria-label={v.name || 'Nova variação'}>
          <div className="row between">
            <label className="check"><input type="radio" name="principal" checked={v.key === principal} onChange={() => setPrincipal(v.key)} /><span>Principal</span></label>
            <label className="check"><input type="checkbox" checked={v.active} onChange={(e) => muda(v.key, { active: e.target.checked })} /><span>Ativa</span></label>
            {v.key !== principal && <button type="button" className="link small" onClick={() => setVars(vars.filter((x) => x.key !== v.key))}>Remover</button>}
          </div>
          <div className="quatro">
            <label>Nome<input value={v.name} maxLength={60} placeholder="Ex.: Tela 30x30" onChange={(e) => muda(v.key, { name: e.target.value })} /></label>
            <label>Tipo
              <select value={v.format} disabled={!!v.id} onChange={(e) => muda(v.key, { format: e.target.value as Format })}>
                <option value="tela">Física</option>
                <option value="digital">Digital</option>
              </select>
            </label>
            <label>Preço (R$)<input inputMode="decimal" value={v.preco} onChange={(e) => muda(v.key, { preco: e.target.value })} /></label>
          </div>
          <label>Detalhe (opcional)<input value={v.description} placeholder={v.format === 'tela' ? 'Ex.: Canvas de borda grossa, sem moldura.' : ''} onChange={(e) => muda(v.key, { description: e.target.value })} /></label>
          {v.format === 'tela' ? (
            <>
              <div className="quatro">
                <label>Peso (kg)<input inputMode="decimal" placeholder="padrão" value={v.peso} onChange={(e) => muda(v.key, { peso: e.target.value })} /></label>
                <label>Largura (cm)<input inputMode="decimal" placeholder="padrão" value={v.largura} onChange={(e) => muda(v.key, { largura: e.target.value })} /></label>
                <label>Altura (cm)<input inputMode="decimal" placeholder="padrão" value={v.altura} onChange={(e) => muda(v.key, { altura: e.target.value })} /></label>
                <label>Comprimento (cm)<input inputMode="decimal" placeholder="padrão" value={v.comprimento} onChange={(e) => muda(v.key, { comprimento: e.target.value })} /></label>
              </div>
              <span className="small">Peso e medidas da peça já embalada, para o frete. Vazio usa o padrão da aba Configurações.</span>
            </>
          ) : (
            <label>Arquivo próprio desta variação (opcional; sem ele, o cliente recebe o original da arte ou, no box, o de cada arte)
              <input type="file" onChange={(e) => muda(v.key, { arquivo: e.target.files?.[0] || null })} />
            </label>
          )}
        </div>
      ))}
      <div className="row">
        <button type="button" className="btn ghost sm" onClick={() => setVars([...vars, novaVar({ format: 'tela' })])}>+ Variação física</button>
        <button type="button" className="btn ghost sm" onClick={() => setVars([...vars, novaVar({ format: 'digital' })])}>+ Variação digital</button>
      </div>

      <h3>Imagens</h3>
      <label>Arquivo original da arte (alta resolução)
        <input type="file" accept="image/*" onChange={(e) => setOriginal(e.target.files?.[0] || null)} />
      </label>
      <span className="small">O original fica guardado em área privada e só é liberado ao cliente depois do pagamento. O site mostra uma cópia de 800px com marca d'água, gerada automaticamente.</span>
      <label>Foto da peça física (mockup)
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
