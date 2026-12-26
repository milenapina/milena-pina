// Links temporários (10 min) para baixar os originais de um item digital já pago pelo cliente (o box tem um por arte).
import { admin, arquivosDigitais, cors, json, usuario } from '../_shared/util.ts'

const PAGO = ['pago', 'em_producao', 'enviado', 'entregue']

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const user = await usuario(req)
    if (!user) return json({ error: 'Entre na sua conta.' }, 401)
    const { order_item_id } = await req.json()
    const db = admin()
    const { data: it } = await db.from('order_items').select('product_id, variant_id, title, format, orders!inner(user_id,status)').eq('id', order_item_id).maybeSingle()
    // deno-lint-ignore no-explicit-any
    const ord = (it as any)?.orders
    if (!it || it.format !== 'digital' || ord?.user_id !== user.id || !PAGO.includes(ord?.status)) return json({ error: 'Arquivo não disponível.' }, 403)
    const arquivos: { title: string; url: string }[] = []
    let faltam = 0
    for (const f of await arquivosDigitais(db, it)) {
      if (!f.file_path) { faltam++; continue }
      const { data: s, error } = await db.storage.from('artes-originais').createSignedUrl(f.file_path, 600, { download: f.file_name })
      if (error || !s) return json({ error: 'Falha ao gerar o link.' }, 500)
      arquivos.push({ title: f.title, url: s.signedUrl })
    }
    if (!arquivos.length) return json({ error: 'Arquivo ainda não cadastrado.' }, 404)
    // url: usada pela versão do site anterior ao box
    return json({ url: arquivos[0].url, arquivos, faltam })
  } catch (e) {
    console.error(e)
    return json({ error: 'Erro.' }, 500)
  }
})
