export const brl = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** 1990 -> "19,90", para campos de formulário. */
export const reais = (c: number | null | undefined) => (c ? (c / 100).toFixed(2).replace('.', ',') : '')

/** "19,90", "19.90" ou "1.234,50" -> número. Vazio ou inválido -> null. */
export const numero = (s: string) => {
  const t = s.trim()
  const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/\.(?=\d{3}(\.|$))/g, ''))
  return n > 0 ? n : null
}
export const cents = (s: string) => { const n = numero(s); return n ? Math.round(n * 100) || null : null }

export const dataBR = (iso: string) =>
  new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })

export const STATUS_LABEL: Record<string, string> = {
  aguardando_pagamento: 'Aguardando pagamento',
  pago: 'Pago',
  em_producao: 'Em produção',
  enviado: 'Enviado',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
}

export const RAZAO_SOCIAL = 'Milena Pina Ltda'
export const CNPJ = '53.917.327/0001-99'

export const WA_NUMBER = '5519978131829'
export const wa = (msg: string) => `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`
