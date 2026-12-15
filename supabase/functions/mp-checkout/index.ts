// Cria a preferência do Mercado Pago (Checkout Pro) para um pedido do cliente logado.
import { admin, cors, env, json, SITE_URL, usuario } from '../_shared/util.ts'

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

    const items = o.order_items.map((it: { id: string; title: string; format: string; unit_price_cents: number; quantity: number }) => ({
      id: it.id,
      title: `${it.title} (${it.format === 'digital' ? 'arte digital' : 'tela 15x15'})`,
      quantity: it.quantity,
      unit_price: it.unit_price_cents / 100,
      currency_id: 'BRL',
    }))
    if (o.shipping_cents > 0) items.push({ id: 'frete', title: 'Frete', quantity: 1, unit_price: o.shipping_cents / 100, currency_id: 'BRL' })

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
