// Cria a preferência do Mercado Pago (Checkout Pro) para um pedido do cliente logado.
import { admin, cors, env, type ItemPedido, json, nomeVariacao, SITE_URL, usuario } from '../_shared/util.ts'

const CUPOM_DIAS = 3 // igual ao intervalo de public.usos() no banco

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const user = await usuario(req)
    if (!user) return json({ error: 'Entre na sua conta.' }, 401)
    const { order_id } = await req.json()
    const db = admin()
    const { data: o } = await db.from('orders').select('*, order_items(*)').eq('id', order_id).maybeSingle()
    if (!o || o.user_id !== user.id) return json({ error: 'Pedido não encontrado.' }, 404)
    if (o.status !== 'aguardando_pagamento') return json({ error: 'Este pedido já foi pago ou cancelado.' }, 409)
    const { data: p } = await db.from('profiles').select('nome,email,cpf').eq('id', user.id).single()

    // Pedido com cupom segura a vaga e o preço por alguns dias; depois precisa ser refeito.
    const vence = o.coupon_code ? new Date(new Date(o.created_at).getTime() + CUPOM_DIAS * 86400000) : null
    if (vence && vence.getTime() <= Date.now()) return json({ error: 'O cupom deste pedido venceu. Faça um novo pedido.' }, 409)

    // Com desconto, a linha vai fechada (quantidade 1 pelo valor total dela) para a soma bater no centavo.
    const items = (o.order_items as ItemPedido[]).map((it) => {
      const nome = `${it.title} (${nomeVariacao(it)})`
      const linha = it.unit_price_cents * it.quantity - it.discount_cents
      return it.discount_cents > 0
        ? { id: it.id, title: it.quantity > 1 ? `${it.quantity}x ${nome}` : nome, quantity: 1, unit_price: linha / 100, currency_id: 'BRL' }
        : { id: it.id, title: nome, quantity: it.quantity, unit_price: it.unit_price_cents / 100, currency_id: 'BRL' }
    }).filter((i) => i.unit_price > 0)
    if (o.shipping_cents > 0) items.push({ id: 'frete', title: 'Frete', quantity: 1, unit_price: o.shipping_cents / 100, currency_id: 'BRL' })

    const soma = items.reduce((s, i) => s + Math.round(i.unit_price * 100) * i.quantity, 0)
    if (soma !== o.total_cents) { console.error('soma diferente do total', o.id, soma, o.total_cents); return json({ error: 'Erro ao calcular o pedido.' }, 500) }

    const [first, ...rest] = (p?.nome || '').trim().split(/\s+/)
    const site = SITE_URL()
    const pref = {
      items,
      external_reference: o.id,
      statement_descriptor: 'PINA ARTE',
      notification_url: `${env('SUPABASE_URL')}/functions/v1/mp-webhook`,
      back_urls: { success: `${site}/pedido/sucesso`, pending: `${site}/pedido/pendente`, failure: `${site}/pedido/falha` },
      auto_return: 'approved',
      payer: {
        name: first || undefined,
        surname: rest.join(' ') || undefined,
        email: p?.email || user.email,
        identification: p?.cpf ? { type: 'CPF', number: p.cpf } : undefined,
      },
      ...(vence ? { expires: true, expiration_date_to: vence.toISOString().replace('Z', '+00:00') } : {}),
      metadata: { order_id: o.id, numero: o.numero },
    }
    const r = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env('MP_ACCESS_TOKEN')}`, 'Content-Type': 'application/json', 'X-Idempotency-Key': crypto.randomUUID() },
      body: JSON.stringify(pref),
    })
    const j = await r.json()
    if (!r.ok) { console.error('MP preference', r.status, j); return json({ error: 'Mercado Pago indisponível.' }, 502) }
    await db.from('orders').update({ payment_provider: 'mercadopago', mp_preference_id: j.id }).eq('id', o.id)
    return json({ init_point: j.init_point })
  } catch (e) {
    console.error(e)
    return json({ error: 'Erro ao iniciar o pagamento.' }, 500)
  }
})
