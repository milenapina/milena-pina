// Recebe avisos do Mercado Pago. Nunca confia no corpo do aviso: consulta o pagamento na API do MP.
import { admin, arquivosDigitais, botao, brl, enviaEmail, env, esc, layoutEmail, nomeVariacao, SITE_URL } from '../_shared/util.ts'

async function assinaturaValida(req: Request, dataId: string) {
  const secret = Deno.env.get('MP_WEBHOOK_SECRET')
  if (!secret) return true // sem segredo configurado, a checagem na API do MP é a proteção
  const sig = req.headers.get('x-signature') || ''
  const reqId = req.headers.get('x-request-id') || ''
  const parts = Object.fromEntries(sig.split(',').map((s) => s.trim().split('=') as [string, string]))
  if (!parts.ts || !parts.v1) return false
  const manifest = `id:${dataId.toLowerCase()};request-id:${reqId};ts:${parts.ts};`
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(manifest))
  const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('')
  return hex === parts.v1
}

Deno.serve(async (req) => {
  try {
    const url = new URL(req.url)
    let body: Record<string, unknown> = {}
    try { body = await req.json() } catch { /* aviso sem corpo */ }
    const type = (url.searchParams.get('type') || url.searchParams.get('topic') || body.type || body.topic) as string
    const dataId = String(url.searchParams.get('data.id') || (body.data as { id?: string })?.id || url.searchParams.get('id') || '')
    if (type !== 'payment' || !dataId) return new Response('ignorado', { status: 200 })
    if (!(await assinaturaValida(req, dataId))) return new Response('assinatura inválida', { status: 401 })

    const r = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(dataId)}`, {
      headers: { Authorization: `Bearer ${env('MP_ACCESS_TOKEN')}` },
    })
    if (!r.ok) return new Response('pagamento não encontrado', { status: 200 })
    const pay = await r.json()
    const orderId = pay.external_reference as string
    if (!orderId) return new Response('sem pedido', { status: 200 })

    const db = admin()
    const { data: o } = await db.from('orders').select('*, order_items(*)').eq('id', orderId).maybeSingle()
    if (!o) return new Response('pedido não encontrado', { status: 200 })

    if (pay.status === 'approved') {
      if (Math.round(Number(pay.transaction_amount) * 100) < o.total_cents) {
        console.error('valor pago menor que o total', orderId, pay.transaction_amount)
        return new Response('valor divergente', { status: 200 })
      }
      // só o primeiro aviso aprovado muda o status (reentregas não duplicam)
      await db.from('orders')
        .update({ status: 'pago', paid_at: new Date().toISOString(), payment_id: String(pay.id), payment_provider: 'mercadopago' })
        .eq('id', orderId).eq('status', 'aguardando_pagamento')

      await umaVez(db, orderId, 'email_pago_em', () => emailCompraAprovada(db, o))
      await umaVez(db, orderId, 'email_admin_em', () => avisoDeVenda(db, o))
    } else if (pay.status === 'cancelled' && o.status === 'aguardando_pagamento') {
      // pagamento expirado/cancelado (ex.: boleto vencido). Recusado ('rejected') não cancela: o cliente pode tentar de novo.
      await db.from('orders').update({ status: 'cancelado' }).eq('id', orderId)
    } else if (['refunded', 'charged_back'].includes(pay.status) && String(pay.id) === o.payment_id) {
      await db.from('orders').update({ status: 'cancelado' }).eq('id', orderId)
    }
    return new Response('ok', { status: 200 })
  } catch (e) {
    console.error(e)
    return new Response('erro', { status: 500 }) // o MP tenta de novo
  }
})

/** Reserva o envio de forma atômica: avisos repetidos do MP não duplicam o e-mail. Falhou, libera para o próximo aviso. */
// deno-lint-ignore no-explicit-any
async function umaVez(db: any, orderId: string, coluna: string, envia: () => Promise<boolean>) {
  const { data: reservado } = await db.from('orders').update({ [coluna]: new Date().toISOString() })
    .eq('id', orderId).is(coluna, null).select('id')
  if (!reservado?.length) return
  const ok = await envia().catch((e) => { console.error(coluna, e); return false })
  if (!ok) await db.from('orders').update({ [coluna]: null }).eq('id', orderId)
}

/** Avisa todos os admins da loja que entrou uma venda. */
// deno-lint-ignore no-explicit-any
async function avisoDeVenda(db: any, o: any) {
  const { data: papeis, error } = await db.from('user_roles').select('user_id').eq('role', 'admin')
  if (error) throw error
  const { data: perfis, error: e2 } = await db.from('profiles').select('id,nome,email,telefone')
    .in('id', [o.user_id, ...papeis.map((p: { user_id: string }) => p.user_id)])
  if (e2) throw e2
  // deno-lint-ignore no-explicit-any
  const c = perfis.find((p: any) => p.id === o.user_id)
  // deno-lint-ignore no-explicit-any
  const emails = perfis.filter((p: any) => p.email && papeis.some((x: any) => x.user_id === p.id)).map((p: any) => p.email as string)
  // deno-lint-ignore no-explicit-any
  const itens = o.order_items.map((i: any) => `<li>${i.quantity}× ${esc(i.title)} (${esc(nomeVariacao(i))})</li>`).join('')
  const contato = [c?.nome, c?.email, c?.telefone].filter(Boolean).map((x: string) => esc(x)).join('<br>')
  const entrega = o.needs_shipping
    ? `<p><b>Entrega</b><br>${esc(`${o.ship_rua}, ${o.ship_numero}${o.ship_complemento ? ` ${o.ship_complemento}` : ''}`)}<br>${esc(`${o.ship_bairro}, ${o.ship_cidade}/${o.ship_uf}`)}<br>CEP ${esc(o.ship_cep || '')}${o.shipping_service ? `<br>${esc(o.shipping_service)}` : ''}</p>`
    : '<p>Só arte digital: o cliente recebe o arquivo por e-mail, não há nada para despachar.</p>'
  const org = o.origem?.fonte ? `<p>Veio de: <b>${esc([o.origem.fonte, o.origem.campanha].filter(Boolean).join(' · '))}</b></p>` : ''
  const corpo = `<p>Pagamento aprovado no pedido <b>#${o.numero}</b>.</p>
<ul>${itens}</ul>
<p>Total: <b>${brl(o.total_cents)}</b>${o.shipping_cents > 0 ? ` (frete ${brl(o.shipping_cents)})` : ''}${o.discount_cents > 0 ? `<br>Cupom ${esc(o.coupon_code || '')}: -${brl(o.discount_cents)}` : ''}</p>
<p><b>Cliente</b><br>${contato}</p>
${entrega}${org}
<p>${botao(`${SITE_URL()}/admin`, 'Abrir no admin')}</p>`
  const envios = await Promise.all(emails.map((e: string) => enviaEmail(e, `Nova venda · pedido #${o.numero} · ${brl(o.total_cents)}`, layoutEmail('Nova venda', corpo))))
  return envios.some(Boolean)
}

// deno-lint-ignore no-explicit-any
async function emailCompraAprovada(db: any, o: any) {
  const { data: p } = await db.from('profiles').select('nome,email').eq('id', o.user_id).single()
  if (!p?.email) return false
  const site = SITE_URL()
  const linhas: string[] = []
  for (const it of o.order_items) {
    let extra = ''
    if (it.format === 'digital') {
      const arquivos = await arquivosDigitais(db, it)
      const varios = arquivos.length > 1
      const nota = (t: string) => `<span style="font-size:13px;color:#cdbfae">${t}</span>`
      let links = 0
      for (const f of arquivos) {
        if (!f.file_path) { extra += `<br>${nota(varios ? `${esc(f.title)}: o arquivo será enviado em breve.` : 'O arquivo será enviado em breve.')}`; continue }
        const { data: s } = await db.storage.from('artes-originais').createSignedUrl(f.file_path, 60 * 60 * 24 * 7, { download: f.file_name })
        if (s?.signedUrl) { links++; extra += `<br>${botao(s.signedUrl, varios ? `Baixar ${f.title}` : 'Baixar arquivo')}` }
      }
      if (links) extra += `${varios ? '<br>' : ' '}${nota(`(${links > 1 ? 'links válidos' : 'link válido'} por 7 dias; depois baixe em Minha conta)`)}`
    }
    linhas.push(`<p style="margin:0 0 14px">${it.quantity}× <b>${esc(it.title)}</b> · ${esc(nomeVariacao(it))}${extra}</p>`)
  }
  const tela = o.order_items.some((i: { format: string }) => i.format === 'tela')
  const corpo = `<p>Olá, ${esc((p.nome || '').split(' ')[0] || 'tudo bem')}! Seu pagamento do pedido <b>#${o.numero}</b> foi aprovado. Obrigada por levar uma arte da Pina.</p>
${linhas.join('')}
${o.discount_cents > 0 ? `<p>Desconto${o.coupon_code ? ` (cupom ${esc(o.coupon_code)})` : ''}: <b>-${brl(o.discount_cents)}</b></p>` : ''}
<p>Total: <b>${brl(o.total_cents)}</b></p>
${tela ? '<p>Seu pedido entra em produção agora. Quando ele for despachado, você recebe outro e-mail com o código de rastreio.</p>' : ''}
<p>${botao(`${site}/minha-conta`, 'Ver meus pedidos')}</p>`
  return enviaEmail(p.email, `Compra aprovada · pedido #${o.numero}`, layoutEmail('Compra aprovada', corpo))
}
