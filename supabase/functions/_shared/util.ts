import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

export const env = (k: string) => {
  const v = Deno.env.get(k)
  if (!v) throw new Error(`Variável ${k} não configurada`)
  return v
}

export const SITE_URL = () => (Deno.env.get('SITE_URL') || 'https://milenapina.com.br').replace(/\/$/, '')

/** Cliente com chave de serviço (ignora RLS): só usar no servidor. */
export const admin = (): SupabaseClient =>
  createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })

/** Usuário logado a partir do cabeçalho Authorization. */
export async function usuario(req: Request) {
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '')
  if (!token) return null
  const { data } = await admin().auth.getUser(token)
  return data.user ?? null
}

/** Identifica quem chama sem login, sem guardar o IP em claro. */
export async function origem(req: Request) {
  const ip = req.headers.get('cf-connecting-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'sem-ip'
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${env('SUPABASE_SERVICE_ROLE_KEY')}:${ip}`))
  return [...new Uint8Array(h)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Conta uma tentativa e diz se ainda está dentro do limite por hora. */
export async function dentroDoLimite(db: SupabaseClient, chave: string, max: number) {
  const { data, error } = await db.rpc('dentro_do_limite', { _chave: chave, _max: max, _janela: '1 hour' })
  if (error) throw error
  return data === true
}

export const brl = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
export { esc }

/** Envia e-mail pelo Resend. Retorna true se enviou. */
export async function enviaEmail(to: string, subject: string, html: string) {
  const key = Deno.env.get('RESEND_API_KEY')
  if (!key) { console.error('RESEND_API_KEY ausente: e-mail não enviado'); return false }
  const from = Deno.env.get('EMAIL_FROM') || 'Milena Pina <contato@milenapina.com.br>'
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, html, reply_to: 'contato@milenapina.com.br' }),
  })
  if (!r.ok) console.error('Resend falhou', r.status, await r.text())
  return r.ok
}

/** Logo oficial no topo dos e-mails. Endereço fixo: precisa abrir de qualquer caixa de entrada. Sem imagens, aparece o nome no lugar. */
const logoEmail = `<img src="https://milenapina.com.br/logo/pina-email.png" width="120" height="67" alt="Pina" style="display:block;border:0;margin:0 0 20px;width:120px;height:67px;font-size:28px;font-weight:bold;color:#f1e8dc">`

/** Moldura de todos os e-mails da loja, com o logo e as cores da Pina. E-mail novo deve sempre passar por aqui. */
export const layoutEmail = (titulo: string, corpo: string) => `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#2a1217;font-family:Arial,Helvetica,sans-serif;color:#f1e8dc">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#2a1217"><tr><td align="center" style="padding:32px 16px">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#3a1a20;border-radius:10px"><tr><td style="padding:32px">
${logoEmail}
<h1 style="margin:0 0 20px;font-size:24px;color:#f1e8dc">${titulo}</h1>
<div style="font-size:16px;line-height:1.6;color:#f1e8dc">${corpo}</div>
<p style="margin:28px 0 0;font-size:13px;color:#cdbfae">Dúvidas? Responda este e-mail ou chame no WhatsApp (19) 97813-1829.<br><a href="https://milenapina.com.br" style="color:#cdbfae">milenapina.com.br</a></p>
</td></tr></table></td></tr></table></body></html>`

export const botao = (href: string, txt: string) =>
  `<a href="${href}" style="display:inline-block;background:#ee8a74;color:#2a1217;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px;margin:6px 0">${esc(txt)}</a>`

export interface ItemPedido { id: string; product_id: string; variant_id: string | null; variant_name: string | null; title: string; format: string; unit_price_cents: number; discount_cents: number; quantity: number }

/** Nome da variação comprada; pedidos antigos sem nome usam o formato. */
export const nomeVariacao = (it: { variant_name?: string | null; format: string }) =>
  it.variant_name || (it.format === 'digital' ? 'Digital' : 'Tela 15x15')

export interface Arquivo { title: string; file_path: string | null; file_name: string }

/** Arquivos que o cliente recebe: o próprio da variação, se houver; no box, o original de cada arte; senão, o original da arte. Sem original cadastrado, file_path vem nulo. */
export async function arquivosDigitais(db: SupabaseClient, it: { product_id: string; variant_id: string | null; title: string }): Promise<Arquivo[]> {
  if (it.variant_id) {
    const { data, error } = await db.from('variant_files').select('file_path,file_name').eq('variant_id', it.variant_id).maybeSingle()
    if (error) throw error
    if (data) return [{ title: it.title, ...data }]
  }
  const { data: box, error: e1 } = await db.from('box_items').select('product_id, products!box_items_product_id_fkey(title)').eq('box_id', it.product_id).order('sort_order')
  if (e1) throw e1
  // deno-lint-ignore no-explicit-any
  const artes = box.length ? box.map((b: any) => ({ id: b.product_id as string, title: b.products.title as string })) : [{ id: it.product_id, title: it.title }]
  const { data: arqs, error: e2 } = await db.from('product_files').select('product_id,file_path,file_name').in('product_id', artes.map((a) => a.id))
  if (e2) throw e2
  return artes.map((a) => {
    const f = arqs.find((x) => x.product_id === a.id)
    return { title: a.title, file_path: f?.file_path ?? null, file_name: f?.file_name ?? '' }
  })
}
