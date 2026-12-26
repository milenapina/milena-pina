// Admin marcou o pedido como enviado: avisa o cliente com o código de rastreio.
import { admin, botao, cors, enviaEmail, esc, json, layoutEmail, nomeVariacao, SITE_URL, usuario } from '../_shared/util.ts'

// Link conforme a transportadora do pedido (mesma regra de src/lib/rastreio.ts). Transportadora desconhecida: só o código.
function blocoRastreio(servico: string | null, codigo: string) {
  const s = servico || ''
  const cod = `<p>Código de rastreio: <b>${esc(codigo)}</b></p>`
  if (/correios/i.test(s)) return `${cod}<p>${botao(`https://rastreamento.correios.com.br/app/index.php?objeto=${encodeURIComponent(codigo)}`, 'Acompanhar entrega')}</p>`
  if (/jadlog|latam|azul|buslog|j&t|loggi|total express|imile/i.test(s)) return `${cod}<p>Para acompanhar, cole o código na página de rastreio.</p><p>${botao('https://melhorrastreio.com.br/', 'Acompanhar entrega')}</p>`
  return cod
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const user = await usuario(req)
    if (!user) return json({ error: 'Entre na sua conta.' }, 401)
    const db = admin()
    const { data: papel } = await db.from('user_roles').select('role').eq('user_id', user.id).eq('role', 'admin').maybeSingle()
    if (!papel) return json({ error: 'Acesso restrito.' }, 403)
    const { order_id } = await req.json()
    const { data: o } = await db.from('orders').select('*, order_items(*)').eq('id', order_id).maybeSingle()
    if (!o || o.status !== 'enviado') return json({ error: 'Pedido não está como enviado.' }, 409)
    const { data: reservado } = await db.from('orders').update({ email_envio_em: new Date().toISOString() })
      .eq('id', order_id).is('email_envio_em', null).select('id')
    if (!reservado?.length) return json({ ok: true, ja_enviado: true })
    const { data: p } = await db.from('profiles').select('nome,email').eq('id', o.user_id).single()
    const telas = o.order_items.filter((i: { format: string }) => i.format === 'tela')
      .map((i: { quantity: number; title: string; format: string; variant_name: string | null }) => `<li>${i.quantity}× ${esc(i.title)} (${esc(nomeVariacao(i))})</li>`).join('')
    const rastreio = o.tracking_code ? blocoRastreio(o.shipping_service, o.tracking_code) : ''
    const corpo = `<p>Olá, ${esc((p?.nome || '').split(' ')[0] || 'tudo bem')}! Sua arte do pedido <b>#${o.numero}</b> foi despachada e já está a caminho.</p>
<ul>${telas}</ul>${rastreio}<p>${botao(`${SITE_URL()}/minha-conta`, 'Ver meus pedidos')}</p>`
    const ok = p?.email ? await enviaEmail(p.email, `Sua arte foi enviada · pedido #${o.numero}`, layoutEmail('Sua arte está a caminho', corpo)) : false
    if (!ok) { await db.from('orders').update({ email_envio_em: null }).eq('id', order_id); return json({ error: 'Falha no envio do e-mail.' }, 502) }
    return json({ ok: true })
  } catch (e) {
    console.error(e)
    return json({ error: 'Erro.' }, 500)
  }
})
