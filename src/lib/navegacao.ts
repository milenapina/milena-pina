import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { origemDaVisita } from './origem'
import { SUPABASE_KEY, SUPABASE_URL } from './supabase'

// Registro de navegação: páginas abertas, cliques e tempo em cada página, com um número aleatório por navegador.
// Não guarda nome, e-mail, IP nem o que a pessoa digita. O relatório sai das tabelas nav_paginas e nav_cliques.

const PARADO = 5 * 60000 // sem mexer na página por este tempo, o relógio para
const ROBO = /bot|crawl|spider|headless|lighthouse|preview/i

interface Clique { id: string; alvo: string; destino: string | null; segundo: number }
interface Pagina { id: string; caminho: string; ms: number; desde: number | null; enviada: boolean; cliques: Clique[] }

let atual: Pagina | null = null
let ultimaAcao = 0

const ligado = () =>
  (/(^|\.)milenapina\.com\.br$/.test(window.location.hostname) || import.meta.env.VITE_NAVEGACAO === 'true')
  && !navigator.webdriver && !ROBO.test(navigator.userAgent)

const semStorage: Record<string, string> = {}
function numero(area: 'localStorage' | 'sessionStorage', chave: string) {
  try {
    const s = window[area]
    let v = s.getItem(chave)
    if (!v) s.setItem(chave, (v = crypto.randomUUID()))
    return v
  } catch { return (semStorage[chave] ||= crypto.randomUUID()) }
}

const aparelho = () => {
  const ua = navigator.userAgent
  if (/iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'tablet'
  return /iPhone|Android|Mobile/i.test(ua) ? 'celular' : 'computador'
}

/** Soma o tempo em que a página ficou visível e em uso desde a última conta. */
function contar(p: Pagina) {
  if (p.desde === null) return
  const agora = Date.now()
  p.ms += Math.max(0, Math.min(agora, ultimaAcao + PARADO) - p.desde)
  p.desde = agora
}

function enviar(p: Pagina) {
  contar(p)
  const cliques = p.cliques.splice(0, 50)
  p.enviada = true
  fetch(`${SUPABASE_URL}/rest/v1/rpc/registrar_navegacao`, {
    method: 'POST',
    keepalive: true, // termina o envio mesmo se a pessoa sair do site
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      _id: p.id, _visitante: numero('localStorage', 'pina-visitante'), _sessao: numero('sessionStorage', 'pina-sessao'),
      _pagina: p.caminho, _segundos: Math.round(p.ms / 1000), _aparelho: aparelho(), _origem: origemDaVisita(), _cliques: cliques,
    }),
  }).then((r) => { if (r.status >= 500) p.cliques.unshift(...cliques) }, () => { p.cliques.unshift(...cliques) })
}

const limpar = (s: string) => s.replace(/\s+/g, ' ').trim().replace(/\S+@\S+/g, '[e-mail]').replace(/\d[\d.\-/ ]{6,}\d/g, '[número]').slice(0, 80)

function clique(e: MouseEvent) {
  ultimaAcao = Date.now()
  if (!atual || !(e.target instanceof Element)) return
  const el = e.target.closest('a, button, summary, [role="button"]') || e.target.closest('img')
  if (!el) return
  contar(atual)
  let destino: string | null = null
  if (el instanceof HTMLAnchorElement && el.href) {
    // só o endereço, sem a mensagem do WhatsApp nem códigos de acesso; do YouTube fica o vídeo
    const u = new URL(el.href)
    const v = /youtube\.com$/.test(u.hostname) && u.searchParams.get('v')
    destino = u.origin === window.location.origin ? u.pathname + (/^#[a-z-]+$/.test(u.hash) ? u.hash : '')
      : u.protocol === 'mailto:' ? 'e-mail' : `${u.hostname}${u.pathname}${v ? `?v=${v}` : ''}`
  }
  const img = el instanceof HTMLImageElement ? el : el.querySelector('img')
  const alvo = limpar(el.getAttribute('aria-label') || el.textContent || img?.alt || '') || 'sem texto'
  atual.cliques.push({ id: crypto.randomUUID(), alvo, destino: destino?.slice(0, 200) || null, segundo: Math.round(atual.ms / 1000) })
  const p = atual
  window.setTimeout(() => { if (p === atual && p.cliques.length) enviar(p) }, 800)
}

/** Usar uma vez, no App. */
export function useNavegacao() {
  const { pathname } = useLocation()

  useEffect(() => {
    if (!ligado()) return
    const agora = Date.now()
    ultimaAcao = agora
    const p: Pagina = { id: crypto.randomUUID(), caminho: pathname, ms: 0, desde: document.hidden ? null : agora, enviada: false, cliques: [] }
    atual = p
    const inicio = window.setTimeout(() => enviar(p), 500)
    const pulso = window.setInterval(() => { if (p.desde !== null && Date.now() < ultimaAcao + PARADO) enviar(p) }, 15000)
    return () => {
      window.clearTimeout(inicio)
      window.clearInterval(pulso)
      // redirecionamento imediato (ex.: /inquietacoes) não conta como página vista
      if (p.enviada || p.cliques.length || Date.now() - agora > 300) enviar(p)
      if (atual === p) atual = null
    }
  }, [pathname])

  useEffect(() => {
    if (!ligado()) return
    const acao = () => {
      if (atual && Date.now() > ultimaAcao + PARADO) contar(atual) // descarta o tempo parado
      ultimaAcao = Date.now()
    }
    const sair = () => { if (atual && atual.desde !== null) { enviar(atual); atual.desde = null } }
    const voltar = () => { if (atual && atual.desde === null) { atual.desde = Date.now(); ultimaAcao = Date.now() } }
    const visivel = () => (document.hidden ? sair() : voltar())
    const eventos = ['scroll', 'mousemove', 'touchstart', 'keydown'] as const
    eventos.forEach((n) => window.addEventListener(n, acao, { passive: true }))
    document.addEventListener('click', clique, true)
    document.addEventListener('visibilitychange', visivel)
    window.addEventListener('pagehide', sair)
    window.addEventListener('pageshow', voltar)
    return () => {
      eventos.forEach((n) => window.removeEventListener(n, acao))
      document.removeEventListener('click', clique, true)
      document.removeEventListener('visibilitychange', visivel)
      window.removeEventListener('pagehide', sair)
      window.removeEventListener('pageshow', voltar)
    }
  }, [])
}
