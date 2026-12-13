import type { Session, User } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from './supabase'

export type AccountRole = 'masyarakat' | 'pemerintah'

interface Profile {
  id: string
  nama_tampilan: string
  role: AccountRole
  instansi: string | null
}

interface AuthContextValue {
  sessionReady: boolean
  user: User | null
  profile: Profile | null
  profileLoading: boolean
  retryProfile: () => void
  changeName: (name: string) => Promise<void>
}

const profileColumns = 'id, nama_tampilan, role, instansi'
const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [sessionReady, setSessionReady] = useState(!supabase)
  const [loaded, setLoaded] = useState<{ id: string; profile: Profile | null } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const user = session?.user ?? null
  const id = user?.id

  useEffect(() => {
    const client = supabase
    if (!client) return
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setSessionReady(true)
    })
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    const client = supabase
    if (!client || !id) return
    const controller = new AbortController()
    async function readProfile() {
      if (!client || !id) return
      try {
        const { data, error } = await client.from('profiles').select(profileColumns)
          .eq('id', id).abortSignal(controller.signal).maybeSingle<Profile>()
        if (!controller.signal.aborted) setLoaded({ id, profile: error ? null : data })
      } catch {
        if (!controller.signal.aborted) setLoaded({ id, profile: null })
      }
    }
    void readProfile()
    return () => controller.abort()
  }, [id, attempt])

  async function changeName(name: string) {
    if (!supabase || !id) throw new Error('Masuk dulu untuk menyimpan profil.')
    const { data, error } = await supabase.from('profiles').update({ nama_tampilan: name })
      .eq('id', id).select(profileColumns).single<Profile>()
    if (error) throw error
    setLoaded({ id, profile: data })
  }

  function retryProfile() {
    setLoaded(null)
    setAttempt((value) => value + 1)
  }

  const currentProfile = id && loaded?.id === id ? loaded : null
  return <AuthContext.Provider value={{
    sessionReady, user, profile: currentProfile?.profile ?? null,
    profileLoading: Boolean(id && !currentProfile), retryProfile, changeName,
  }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('AuthProvider belum tersedia.')
  return auth
}
