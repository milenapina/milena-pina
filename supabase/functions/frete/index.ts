// Cota o frete das telas pelo CEP (Melhor Envio), aplica o mínimo e grava a cotação para o pedido.
import { admin, cors, json, usuario } from '../_shared/util.ts'

const ME_URL = (Deno.env.get('MELHOR_ENVIO_SANDBOX') === 'true' ? 'https://sandbox.melhorenvio.com.br' : 'https://melhorenvio.com.br') + '/api/v2/me/shipment/calculate'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const user = await usuario(req)
    if (!user) return json({ error: 'Entre na sua conta.' }, 401)
    const { cep: cepIn, itens } = await req.json()
    const cep = String(cepIn || '').replace(/\D/g, '')
    if (!/^\d{8}$/.test(cep)) return json({ error: 'CEP inválido.' }, 400)

    const db = admin()
    const ids = [...new Set((itens || []).map((i: { product_id: string }) => i.product_id))]
    const { data: prods } = await db.from('products').select('id,price_tela_cents').in('id', ids).eq('active', true)
    const preco = new Map((prods || []).map((p: { id: string; price_tela_cents: number }) => [p.id, p.price_tela_cents]))
    const linhas = (itens || [])
      .map((i: { product_id: string; quantity: number }) => ({ id: i.product_id, q: Math.max(1, Math.min(20, Number(i.quantity) || 1)) }))
      .filter((i: { id: string }) => preco.get(i.id))
    const telas = linhas.reduce((s: number, i: { q: number }) => s + i.q, 0)
    if (!telas) return json({ error: 'Nenhuma tela no carrinho.' }, 400)

    const { data: cfgRows } = await db.from('settings').select('key,value')
    const cfg = Object.fromEntries((cfgRows || []).map((r: { key: string; value: string }) => [r.key, r.value]))
    const minimo = Number(cfg.frete_minimo_cents || 2000)
    const reserva = Math.max(minimo, Number(cfg.shipping_flat_cents || minimo))
    const origem = String(cfg.frete_cep_origem || '').replace(/\D/g, '')
    const [w, h, l] = String(cfg.frete_dimensoes_cm || '15x15x4').split('x').map(Number)
    const peso = Number(cfg.frete_peso_kg || 0.35)

    let cents = reserva, servico = 'Frete padrão', prazo: number | null = null, origemCalculo = 'reserva'
    const token = Deno.env.get('MELHOR_ENVIO_TOKEN')
    if (token && /^\d{8}$/.test(origem)) {
      try {
        const r = await fetch(ME_URL, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`, Accept: 'application/json', 'Content-Type': 'application/json',
            'User-Agent': 'Pina loja (contato@milenapina.com.br)',
          },
          body: JSON.stringify({
            from: { postal_code: origem },
            to: { postal_code: cep },
            products: linhas.map((i: { id: string; q: number }) => ({
              id: i.id, width: w || 15, height: h || 15, length: l || 4, weight: peso, insurance_value: (preco.get(i.id) as number) / 100, quantity: i.q,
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
      .insert({ user_id: user.id, cep, telas, cents, servico, prazo_dias: prazo }).select('id').single()
    if (error) throw error
    return json({ quote_id: q.id, cents, servico, prazo_dias: prazo, origem: origemCalculo })
  } catch (e) {
    console.error(e)
    return json({ error: 'Não foi possível calcular o frete.' }, 500)
  }
})
