import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'

interface AuthCtx {
  session: Session | null
  loading: boolean
  isAdmin: boolean
  /** Entrou pelo Google e ainda não informou CPF ou não aceitou os termos. */
  incompleto: boolean
  recarregarPerfil: () => void
}
const Ctx = createContext<AuthCtx>({ session: null, loading: true, isAdmin: false, incompleto: false, recarregarPerfil: () => {} })

/** Login com Google. Ao voltar, páginas protegidas mandam quem não tem CPF para /completar-cadastro. */
export function entrarComGoogle(volta: string) {
  return supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${window.location.origin}${volta.startsWith('/') ? volta : '/minha-conta'}` },
  })
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [incompleto, setIncompleto] = useState(false)
  const [perfilOk, setPerfilOk] = useState(false)
  const [versao, setVersao] = useState(0)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false) })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const uid = session?.user.id
  useEffect(() => {
    if (!uid) { setIsAdmin(false); setIncompleto(false); setPerfilOk(true); return }
    setPerfilOk(false)
    Promise.all([
      supabase.from('user_roles').select('role').eq('user_id', uid),
      supabase.from('profiles').select('cpf,termos_aceitos_em').eq('id', uid).maybeSingle(),
    ]).then(([r, p]) => {
      setIsAdmin(!!r.data?.some((x) => x.role === 'admin'))
      setIncompleto(!!p.data && (!p.data.cpf || !p.data.termos_aceitos_em))
      setPerfilOk(true)
    })
  }, [uid, versao])

  return (
    <Ctx.Provider value={{ session, loading: loading || !perfilOk, isAdmin, incompleto, recarregarPerfil: () => setVersao((v) => v + 1) }}>
      {children}
    </Ctx.Provider>
  )
}

export const useAuth = () => useContext(Ctx)
