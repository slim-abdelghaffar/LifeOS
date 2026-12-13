import type { Session } from '@supabase/supabase-js'
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { ensureStarterData, ensureStarterTrackers } from './seed'
import { supabase, supabaseConfigured } from './supabase'
import { clearLocal, getSyncStatus, setSyncUser, startAutoSync, syncNow } from './sync'

type Phase = 'loading' | 'signedOut' | 'mfa' | 'ready'
type Ctx = {
  phase: Phase
  session: Session | null
  signIn: (email: string, password: string) => Promise<string | null>
  verifyMfa: (code: string) => Promise<string | null>
  signOut: (wipe?: boolean) => Promise<void>
}
const AuthCtx = createContext<Ctx>(null!)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [phase, setPhase] = useState<Phase>(supabaseConfigured ? 'loading' : 'signedOut')

  const evaluate = useCallback(async (s: Session | null) => {
    setSession(s)
    if (!s) {
      setSyncUser(null)
      setPhase('signedOut')
      return
    }
    const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (data && data.nextLevel === 'aal2' && data.currentLevel !== 'aal2') {
      setPhase('mfa')
      return
    }
    setSyncUser(s.user.id)
    startAutoSync()
    setPhase('ready')
    await syncNow()
    // Starter data only once the server copy is known (avoids duplicates on a second device).
    if (getSyncStatus().state === 'idle') {
      await ensureStarterData()
      await ensureStarterTrackers(localStorage.getItem('lifeos.lang') ?? 'ar')
      await syncNow()
    }
  }, [])

  useEffect(() => {
    if (!supabaseConfigured) return
    supabase.auth.getSession().then(({ data }) => evaluate(data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'MFA_CHALLENGE_VERIFIED') {
        setTimeout(() => void evaluate(s), 0)
      } else if (s) setSession(s)
    })
    return () => sub.subscription.unsubscribe()
  }, [evaluate])

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return error ? error.message : null
  }

  const verifyMfa = async (code: string) => {
    const { data: f, error: e1 } = await supabase.auth.mfa.listFactors()
    if (e1) return e1.message
    const factor = f.totp.find((x) => x.status === 'verified')
    if (!factor) return 'No 2FA factor'
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code })
    return error ? error.message : null
  }

  const signOut = async (wipe = true) => {
    await supabase.auth.signOut()
    if (wipe) await clearLocal()
  }

  return <AuthCtx.Provider value={{ phase, session, signIn, verifyMfa, signOut }}>{children}</AuthCtx.Provider>
}

export const useAuth = () => useContext(AuthCtx)
