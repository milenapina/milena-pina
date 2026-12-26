import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { env, type ItemPedido, nomeVariacao, SITE_URL } from './util.ts'

const CUPOM_DIAS = 3 // igual ao intervalo de public.usos() no banco

/** Cria a preferência do Mercado Pago (Checkout Pro). Quem chama já conferiu de quem é o pedido. */
// deno-lint-ignore no-explicit-any
export async function criarPagamento(db: SupabaseClient, o: any): Promise<{ init_point: string } | { error: string; status: number }> {
  if (o.status !== 'aguardando_pagamento') return { error: 'Este pedido já foi pago ou cancelado.', status: 409 }
  const { data: p } = await db.from('profiles').select('nome,email,cpf').eq('id', o.user_id).single()

  // Pedido com cupom segura a vaga e o preço por alguns dias; depois precisa ser refeito.
  const vence = o.coupon_code ? new Date(new Date(o.created_at).getTime() + CUPOM_DIAS * 86400000) : null
  if (vence && vence.getTime() <= Date.now()) return { error: 'O cupom deste pedido venceu. Faça um novo pedido.', status: 409 }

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
  if (soma !== o.total_cents) { console.error('soma diferente do total', o.id, soma, o.total_cents); return { error: 'Erro ao calcular o pedido.', status: 500 } }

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
      email: p?.email,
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
  if (!r.ok) { console.error('MP preference', r.status, j); return { error: 'Mercado Pago indisponível.', status: 502 } }
  await db.from('orders').update({ payment_provider: 'mercadopago', mp_preference_id: j.id }).eq('id', o.id)
  return { init_point: j.init_point }
}
