// Cria a preferência do Mercado Pago (Checkout Pro) para um pedido do cliente logado.
import { admin, cors, json, usuario } from '../_shared/util.ts'
import { criarPagamento } from '../_shared/pagamento.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const user = await usuario(req)
    if (!user) return json({ error: 'Entre na sua conta.' }, 401)
    const { order_id } = await req.json()
    const db = admin()
    const { data: o } = await db.from('orders').select('*, order_items(*)').eq('id', order_id).maybeSingle()
    if (!o || o.user_id !== user.id) return json({ error: 'Pedido não encontrado.' }, 404)
    const r = await criarPagamento(db, o)
    return 'error' in r ? json({ error: r.error }, r.status) : json(r)
  } catch (e) {
    console.error(e)
    return json({ error: 'Erro ao iniciar o pagamento.' }, 500)
  }
})
