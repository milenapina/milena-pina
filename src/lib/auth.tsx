import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'

interface AuthCtx { session: Session | null; loading: boolean; isAdmin: boolean }
const Ctx = createContext<AuthCtx>({ session: null, loading: true, isAdmin: false })

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setLoading(false) })
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) { setIsAdmin(false); return }
    supabase.from('user_roles').select('role').eq('user_id', session.user.id)
      .then(({ data }) => setIsAdmin(!!data?.some((r) => r.role === 'admin')))
  }, [session])

  return <Ctx.Provider value={{ session, loading, isAdmin }}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)
