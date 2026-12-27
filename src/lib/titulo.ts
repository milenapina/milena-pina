import { useEffect } from 'react'

const PADRAO = 'Pina · Arte de Milena Pina'

/** Título da aba. O que aparece ao enviar o link vem do HTML gerado no build (vite.config.ts). */
export function useTitulo(t?: string) {
  useEffect(() => {
    document.title = t ? `${t} · Pina` : PADRAO
    return () => { document.title = PADRAO }
  }, [t])
}
