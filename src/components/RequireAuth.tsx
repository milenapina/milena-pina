import { Navigate, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from '../lib/auth'

export default function RequireAuth({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { session, loading, isAdmin, incompleto } = useAuth()
  const loc = useLocation()
  if (loading) return <div className="wrap pad app">Carregando…</div>
  if (!session) return <Navigate to={`/entrar?volta=${encodeURIComponent(loc.pathname)}`} replace />
  if (incompleto) return <Navigate to={`/completar-cadastro?volta=${encodeURIComponent(loc.pathname)}`} replace />
  if (admin && !isAdmin) return <div className="wrap pad app"><h2>Acesso restrito</h2></div>
  return <>{children}</>
}
