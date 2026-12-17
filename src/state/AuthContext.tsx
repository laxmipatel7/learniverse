import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { isSupabaseConfigured, requireSupabase } from '../lib/supabase/client'

type AuthContextValue = {
  configured: boolean
  loading: boolean
  session: Session | null
  user: User | null
  error: string | null
  signUp: (displayName: string, email: string, password: string) => Promise<boolean>
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  sendPasswordReset: (email: string) => Promise<void>
  updatePassword: (password: string) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!isSupabaseConfigured) return
    const client = requireSupabase()
    let active = true
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return
      setSession(nextSession)
      setLoading(false)
      setError(null)
    })
    void client.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return
      if (sessionError) setError(sessionError.message)
      setSession(data.session)
      setLoading(false)
    }).catch((sessionError: unknown) => {
      if (!active) return
      setError(sessionError instanceof Error ? sessionError.message : 'Could not restore the Supabase session.')
      setLoading(false)
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const signUp = useCallback(async (displayName: string, email: string, password: string) => {
    const client = requireSupabase()
    const { data, error: authError } = await client.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: displayName.trim() },
        emailRedirectTo: `${window.location.origin}/`,
      },
    })
    if (authError) throw authError
    return !data.session
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    const { error: authError } = await requireSupabase().auth.signInWithPassword({ email, password })
    if (authError) throw authError
  }, [])

  const signOut = useCallback(async () => {
    const { error: authError } = await requireSupabase().auth.signOut()
    if (authError) throw authError
  }, [])

  const sendPasswordReset = useCallback(async (email: string) => {
    const { error: authError } = await requireSupabase().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (authError) throw authError
  }, [])

  const updatePassword = useCallback(async (password: string) => {
    const { error: authError } = await requireSupabase().auth.updateUser({ password })
    if (authError) throw authError
  }, [])

  const value = useMemo<AuthContextValue>(() => ({
    configured: isSupabaseConfigured,
    loading,
    session,
    user: session?.user ?? null,
    error,
    signUp,
    signIn,
    signOut,
    sendPasswordReset,
    updatePassword,
  }), [error, loading, session, signIn, signOut, signUp, sendPasswordReset, updatePassword])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider.')
  return context
}
