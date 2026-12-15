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

export const SITE_URL = () => (Deno.env.get('SITE_URL') || 'https://pina.milenapina.com.br').replace(/\/$/, '')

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

export const brl = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
export { esc }

/** Envia e-mail pelo Resend. Retorna true se enviou. */
export async function enviaEmail(to: string, subject: string, html: string) {
  const key = Deno.env.get('RESEND_API_KEY')
  if (!key) { console.error('RESEND_API_KEY ausente: e-mail não enviado'); return false }
  const from = Deno.env.get('EMAIL_FROM') || 'Pina · Milena Pina <contato@milenapina.com.br>'
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, html, reply_to: 'contato@milenapina.com.br' }),
  })
  if (!r.ok) console.error('Resend falhou', r.status, await r.text())
  return r.ok
}

/** Moldura dos e-mails, nas cores da Pina. */
export const layoutEmail = (titulo: string, corpo: string) => `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#2a1217;font-family:Arial,Helvetica,sans-serif;color:#f1e8dc">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#2a1217"><tr><td align="center" style="padding:32px 16px">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#3a1a20;border-radius:10px"><tr><td style="padding:32px">
<p style="margin:0 0 4px;font-size:28px;font-weight:bold;color:#ee8a74">Pina</p>
<h1 style="margin:0 0 20px;font-size:24px;color:#f1e8dc">${titulo}</h1>
<div style="font-size:16px;line-height:1.6;color:#f1e8dc">${corpo}</div>
<p style="margin:28px 0 0;font-size:13px;color:#cdbfae">Dúvidas? Responda este e-mail ou chame no WhatsApp (19) 97813-1829.<br>pina.milenapina.com.br</p>
</td></tr></table></td></tr></table></body></html>`

export const botao = (href: string, txt: string) =>
  `<a href="${href}" style="display:inline-block;background:#ee8a74;color:#2a1217;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px;margin:6px 0">${esc(txt)}</a>`
