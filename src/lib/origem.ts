import { supabase, type Origem } from './supabase'

// De onde o cliente veio: a última visita com origem conhecida vale por 30 dias e vai junto do pedido.
const KEY = 'pina-origem'
const VALIDADE = 30 * 86400000

const NOMES: Record<string, string> = {
  youtube: 'YouTube', instagram: 'Instagram', facebook: 'Facebook', whatsapp: 'WhatsApp', google: 'Google', spotify: 'Spotify', email: 'E-mail', direto: 'Direto',
}
export const nomeFonte = (f: string) => NOMES[f] || f

// Voltar do pagamento, do login ou de um e-mail da loja não é uma nova origem.
const IGNORAR = /mercadopago|mercadolivre|supabase|accounts\.google|mail\.|outlook|lovable/
const REDES: [RegExp, string][] = [
  [/youtu/, 'youtube'], [/instagram/, 'instagram'], [/facebook|fb\.com|fb\.me/, 'facebook'], [/whatsapp|wa\.me/, 'whatsapp'],
  [/spotify/, 'spotify'], [/(^|\.)google\./, 'google'],
]

function daVisita(): Origem | null {
  const q = new URLSearchParams(window.location.search)
  const utm = (k: string) => q.get(`utm_${k}`)?.trim().toLowerCase().slice(0, 100) || undefined
  if (utm('source')) return { fonte: utm('source'), meio: utm('medium'), campanha: utm('campaign'), conteudo: utm('content') }
  if (/^\/inquietacoes\/?$/.test(window.location.pathname)) return { fonte: 'youtube', meio: 'video', campanha: 'inquietacoes' }
  if (!document.referrer) return null
  let host = ''
  try { host = new URL(document.referrer).hostname.toLowerCase() } catch { return null }
  if (!host || host === window.location.hostname || host.endsWith('milenapina.com.br') || IGNORAR.test(host)) return null
  return { fonte: REDES.find(([r]) => r.test(host))?.[1] || host.replace(/^www\./, ''), meio: 'link' }
}

let visita: Origem | null = null
/** Origem só desta visita, sem a memória de 30 dias (lib/navegacao.ts). */
export const origemDaVisita = (): Origem => visita || { fonte: 'direto' }

/** Chamar uma vez, na abertura do site, antes de qualquer navegação. */
export function capturarOrigem() {
  const o = (visita = daVisita())
  if (!o) return
  try { localStorage.setItem(KEY, JSON.stringify({ ...o, em: Date.now() })) } catch { /* sem storage */ }
}

function guardada(): Origem {
  try {
    const { em, ...o } = JSON.parse(localStorage.getItem(KEY) || '{}')
    if (o.fonte && Date.now() - em < VALIDADE) return o
  } catch { /* sem storage */ }
  return { fonte: 'direto' }
}

/** Anota a origem no pedido recém-criado. Nunca atrasa nem impede o pagamento. */
export async function registrarOrigem(pedido: string | null, chave: string | null) {
  const envio = supabase.rpc('registrar_origem', { _pedido: pedido, _chave: chave, _origem: guardada() }).then(() => {}, () => {})
  await Promise.race([envio, new Promise((r) => window.setTimeout(r, 2000))])
}
