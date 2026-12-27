// Lembra por e-mail quem fez o pedido e não concluiu o pagamento. Chamada pelo agendamento do banco
// (migração lembrete_agendado). Pública sem risco: não recebe nada e cada pedido é lembrado uma vez só.
import { admin, botao, brl, enviaEmail, esc, layoutEmail, nomeVariacao } from '../_shared/util.ts'
import { criarPagamento } from '../_shared/pagamento.ts'

Deno.serve(async () => {
  try {
    const db = admin()
    const { data: ids, error } = await db.rpc('reservar_lembretes', { _max: 20 })
    if (error) throw error
    let enviados = 0
    for (const id of (ids || []) as string[]) {
      const ok = await lembrar(db, id).catch((e) => { console.error('lembrete', id, e); return false })
      if (ok) enviados++
      else await db.from('orders').update({ email_lembrete_em: null }).eq('id', id) // tenta de novo na próxima hora
    }
    return Response.json({ enviados })
  } catch (e) {
    console.error(e)
    return Response.json({ error: 'erro' }, { status: 500 })
  }
})

async function lembrar(db: ReturnType<typeof admin>, id: string) {
  const { data: o, error } = await db.from('orders').select('*, order_items(*), profiles(nome,email)').eq('id', id).single()
  if (error) throw error
  if (!o.profiles?.email) return false
  // o botão abre direto o Mercado Pago: quem comprou sem conta pode ainda não ter senha
  const pg = await criarPagamento(db, o)
  if ('error' in pg) { console.error('lembrete sem link', id, pg.error); return pg.status === 409 } // pago ou cancelado neste meio-tempo: nada a lembrar
  // deno-lint-ignore no-explicit-any
  const itens = o.order_items.map((i: any) => `<li>${i.quantity}× ${esc(i.title)} (${esc(nomeVariacao(i))})</li>`).join('')
  const corpo = `<p>Olá, ${esc((o.profiles.nome || '').trim().split(/\s+/)[0] || 'tudo bem')}! Seu pedido <b>#${o.numero}</b> está guardado, só falta o pagamento.</p>
<ul>${itens}</ul>
<p>Total: <b>${brl(o.total_cents)}</b></p>
<p>${botao(pg.init_point, 'Concluir o pagamento')}</p>
<p>Você pode pagar por Pix, cartão ou boleto no Mercado Pago. Teve alguma dificuldade? É só responder este e-mail.</p>
<p style="font-size:13px;color:#cdbfae">Se você já pagou, desconsidere: o boleto pode levar até 3 dias úteis para ser confirmado. Este é o único lembrete deste pedido.</p>`
  return enviaEmail(o.profiles.email, `Seu pedido #${o.numero} está esperando por você`, layoutEmail('Falta só o pagamento', corpo))
}
