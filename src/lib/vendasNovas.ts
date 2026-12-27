import { useEffect, useState } from 'react'
import { supabase } from './supabase'

const EVENTO = 'pina-vendas-vistas'
export const avisarVendasVistas = () => window.dispatchEvent(new Event(EVENTO))

/** Quantas vendas pagas o admin ainda não viu. Confere a cada minuto e ao voltar para a aba. */
export function useVendasNovas(isAdmin: boolean) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!isAdmin) { setN(0); return }
    const conferir = () => {
      if (document.hidden) return
      supabase.from('orders').select('id', { count: 'exact', head: true }).not('paid_at', 'is', null).is('visto_admin_em', null)
        .then(({ count, error }) => { if (!error) setN(count || 0) })
    }
    conferir()
    const t = window.setInterval(conferir, 60000)
    window.addEventListener(EVENTO, conferir)
    document.addEventListener('visibilitychange', conferir)
    return () => {
      window.clearInterval(t)
      window.removeEventListener(EVENTO, conferir)
      document.removeEventListener('visibilitychange', conferir)
    }
  }, [isAdmin])
  return n
}
