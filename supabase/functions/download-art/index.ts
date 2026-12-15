// Link temporário (10 min) para baixar o original de uma arte digital já paga pelo cliente.
import { admin, cors, json, usuario } from '../_shared/util.ts'

const PAGO = ['pago', 'em_producao', 'enviado', 'entregue']

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const user = await usuario(req)
    if (!user) return json({ error: 'Entre na sua conta.' }, 401)
    const { order_item_id } = await req.json()
    const db = admin()
    const { data: it } = await db.from('order_items').select('product_id, format, orders!inner(user_id,status)').eq('id', order_item_id).maybeSingle()
    // deno-lint-ignore no-explicit-any
    const ord = (it as any)?.orders
    if (!it || it.format !== 'digital' || ord?.user_id !== user.id || !PAGO.includes(ord?.status)) return json({ error: 'Arquivo não disponível.' }, 403)
    const { data: f } = await db.from('product_files').select('file_path,file_name').eq('product_id', it.product_id).maybeSingle()
    if (!f) return json({ error: 'Arquivo ainda não cadastrado.' }, 404)
    const { data: s, error } = await db.storage.from('artes-originais').createSignedUrl(f.file_path, 600, { download: f.file_name })
    if (error || !s) return json({ error: 'Falha ao gerar o link.' }, 500)
    return json({ url: s.signedUrl })
  } catch (e) {
    console.error(e)
    return json({ error: 'Erro.' }, 500)
  }
})
