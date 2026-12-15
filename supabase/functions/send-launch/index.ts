// Admin envia e-mail de lançamento para quem autorizou receber novidades.
import { admin, botao, cors, esc, json, layoutEmail, SITE_URL, usuario } from '../_shared/util.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const user = await usuario(req)
    if (!user) return json({ error: 'Entre na sua conta.' }, 401)
    const db = admin()
    const { data: papel } = await db.from('user_roles').select('role').eq('user_id', user.id).eq('role', 'admin').maybeSingle()
    if (!papel) return json({ error: 'Acesso restrito.' }, 403)

    const { assunto, texto, link, rotulo, teste } = await req.json()
    if (!assunto?.trim() || !texto?.trim()) return json({ error: 'Assunto e texto são obrigatórios.' }, 400)
    const site = SITE_URL()
    const href = link && /^https:\/\//.test(link) ? link : site
    const corpoBase = texto.trim().split(/\n{2,}/).map((p: string) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')
      + `<p>${botao(href, rotulo?.trim() || 'Ver no site')}</p>`
      + `<p style="font-size:12px;color:#cdbfae">Você recebe este e-mail porque autorizou novidades da Pina. Para parar, desmarque a opção em <a style="color:#cdbfae" href="${site}/minha-conta">Minha conta</a>.</p>`
    const html = layoutEmail(esc(assunto.trim()), corpoBase)

    let emails: string[]
    if (teste) emails = [user.email!]
    else {
      const { data } = await db.from('profiles').select('email').eq('marketing_opt_in', true).not('email', 'is', null)
      emails = [...new Set((data || []).map((r: { email: string }) => r.email))]
    }
    const key = Deno.env.get('RESEND_API_KEY')
    if (!key) return json({ error: 'RESEND_API_KEY não configurada.' }, 500)
    const from = Deno.env.get('EMAIL_FROM') || 'Pina · Milena Pina <contato@milenapina.com.br>'
    let enviados = 0
    for (let i = 0; i < emails.length; i += 100) {
      const lote = emails.slice(i, i + 100).map((to) => ({ from, to: [to], subject: assunto.trim(), html, reply_to: 'contato@milenapina.com.br' }))
      const r = await fetch('https://api.resend.com/emails/batch', {
        method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(lote),
      })
      if (r.ok) enviados += lote.length; else console.error('Resend batch', r.status, await r.text())
    }
    return json({ ok: true, enviados, total: emails.length })
  } catch (e) {
    console.error(e)
    return json({ error: 'Erro.' }, 500)
  }
})
