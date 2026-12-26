// Cota o frete das telas pelo CEP (Melhor Envio), aplica o mínimo e grava a cotação para o pedido.
// Atende também quem ainda não tem conta (verify_jwt = false), com limite por hora.
import { admin, cors, dentroDoLimite, json, origem, usuario } from '../_shared/util.ts'

interface Variacao { id: string; product_id: string; price_cents: number; weight_kg: number | null; width_cm: number | null; height_cm: number | null; length_cm: number | null }

const ME_URL = (Deno.env.get('MELHOR_ENVIO_SANDBOX') === 'true' ? 'https://sandbox.melhorenvio.com.br' : 'https://melhorenvio.com.br') + '/api/v2/me/shipment/calculate'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const user = await usuario(req)
    const { cep: cepIn, itens } = await req.json()
    const cep = String(cepIn || '').replace(/\D/g, '')
    if (!/^\d{8}$/.test(cep)) return json({ error: 'CEP inválido.' }, 400)

    const db = admin()
    if (!user && !(await dentroDoLimite(db, `frete:${await origem(req)}`, 60))) return json({ error: 'Muitas tentativas. Aguarde um pouco.' }, 429)
    const pedidos = (Array.isArray(itens) ? itens : []).slice(0, 50) as { variant_id?: string; product_id?: string; quantity: number }[]
    const vids = pedidos.map((i) => i.variant_id).filter(Boolean) as string[]
    // sem variant_id (versão anterior do site): a variação física padrão da arte
    const pids = pedidos.filter((i) => !i.variant_id).map((i) => i.product_id).filter(Boolean) as string[]
    const sel = () => db.from('product_variants').select('id,product_id,price_cents,weight_kg,width_cm,height_cm,length_cm,products!inner(active)')
      .eq('format', 'tela').eq('active', true).eq('products.active', true)
      .order('is_primary', { ascending: false }).order('sort_order').order('created_at').order('id')
    const [porId, porArte] = await Promise.all([
      vids.length ? sel().in('id', vids) : { data: [], error: null },
      pids.length ? sel().in('product_id', pids) : { data: [], error: null },
    ])
    if (porId.error || porArte.error) throw porId.error || porArte.error
    const qtd = new Map<string, { v: Variacao; q: number }>()
    for (const i of pedidos) {
      const v = (i.variant_id ? porId.data?.find((x) => x.id === i.variant_id) : porArte.data?.find((x) => x.product_id === i.product_id)) as Variacao | undefined
      if (!v) continue
      const q = Math.max(1, Math.min(20, Math.trunc(Number(i.quantity)) || 1))
      qtd.set(v.id, { v, q: (qtd.get(v.id)?.q || 0) + q })
    }
    const linhas = [...qtd.values()]
    const telas = linhas.reduce((s, i) => s + i.q, 0)
    if (!telas) return json({ error: 'Nenhuma tela no carrinho.' }, 400)
    // mesma chave que create_order monta: a cotação só vale para estes itens
    const itens_key = linhas.map((i) => `${i.v.id}:${i.q}`).sort().join(',')

    const { data: cfgRows } = await db.from('settings').select('key,value')
    const cfg = Object.fromEntries((cfgRows || []).map((r: { key: string; value: string }) => [r.key, r.value]))
    const minimo = Number(cfg.frete_minimo_cents || 2000)
    const reserva = Math.max(minimo, Number(cfg.shipping_flat_cents || minimo))
    const origemCep = String(cfg.frete_cep_origem || '').replace(/\D/g, '')
    const [w, h, l] = String(cfg.frete_dimensoes_cm || '15x15x4').split('x').map(Number)
    const peso = Number(cfg.frete_peso_kg || 0.35)

    let cents = reserva, servico = 'Frete padrão', prazo: number | null = null, origemCalculo = 'reserva'
    const token = Deno.env.get('MELHOR_ENVIO_TOKEN')
    if (token && /^\d{8}$/.test(origemCep)) {
      try {
        const r = await fetch(ME_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`, Accept: 'application/json', 'Content-Type': 'application/json',
            'User-Agent': 'Pina loja (contato@milenapina.com.br)',
          },
          body: JSON.stringify({
            from: { postal_code: origemCep },
            to: { postal_code: cep },
            products: linhas.map(({ v, q }) => ({
              id: v.id, width: Number(v.width_cm) || w || 15, height: Number(v.height_cm) || h || 15, length: Number(v.length_cm) || l || 4,
              weight: Number(v.weight_kg) || peso, insurance_value: v.price_cents / 100, quantity: q,
            })),
            options: { receipt: false, own_hand: false },
          }),
        })
        const lista = await r.json()
        if (r.ok && Array.isArray(lista)) {
          const ok = lista
            .filter((s: { error?: string; price?: string }) => !s.error && s.price)
            .map((s: { name: string; price: string; delivery_time?: number; company?: { name?: string } }) => ({
              cents: Math.round(Number(s.price) * 100), nome: `${s.company?.name ?? ''} ${s.name}`.trim(), prazo: s.delivery_time ?? null,
            }))
            .sort((a: { cents: number }, b: { cents: number }) => a.cents - b.cents)
          if (ok.length) { cents = ok[0].cents; servico = ok[0].nome; prazo = ok[0].prazo; origemCalculo = 'melhor_envio' }
        } else console.error('Melhor Envio', r.status, JSON.stringify(lista).slice(0, 500))
      } catch (e) { console.error('Melhor Envio falhou', e) }
    }
    cents = Math.max(minimo, cents)

    const { data: q, error } = await db.from('shipping_quotes')
      .insert({ user_id: user?.id ?? null, cep, telas, itens_key, cents, servico, prazo_dias: prazo }).select('id').single()
    if (error) throw error
    return json({ quote_id: q.id, cents, servico, prazo_dias: prazo, origem: origemCalculo })
  } catch (e) {
    console.error(e)
    return json({ error: 'Não foi possível calcular o frete.' }, 500)
  }
})
