import type { Session, User } from '@supabase/supabase-js'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from './supabase'

export type AccountRole = 'masyarakat' | 'pemerintah'

interface Profile {
  id: string
  nama_tampilan: string
  role: AccountRole
  instansi: string | null
  account_state: 'active' | 'blocked' | 'removed'
  verified_at: string | null
  admin_enabled: boolean
}

interface AuthContextValue {
  sessionReady: boolean
  user: User | null
  profile: Profile | null
  profileLoading: boolean
  retryProfile: () => void
  changeName: (name: string) => Promise<void>
  avatarUrl: string | null
  changeAvatar: (file: File) => Promise<void>
}

const profileColumns = 'id, nama_tampilan, role, instansi, account_state, verified_at, admin_enabled'
const AuthContext = createContext<AuthContextValue | null>(null)
const avatarPath = (id: string) => `${id}/avatar.jpg`

async function avatarJpeg(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
    throw new Error('Pilih JPG, PNG, atau WebP maksimal 5 MB.')
  }
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error('Foto tidak dapat dibaca.') })
  try {
    const size = Math.min(bitmap.width, bitmap.height)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 384
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Foto tidak dapat diproses.')
    ctx.fillStyle = '#fcf7ef'
    ctx.fillRect(0, 0, 384, 384)
    ctx.drawImage(bitmap, (bitmap.width - size) / 2, (bitmap.height - size) / 2, size, size, 0, 0, 384, 384)
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Foto tidak dapat diproses.'))
    }, 'image/jpeg', .86))
  } finally { bitmap.close() }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [sessionReady, setSessionReady] = useState(!supabase)
  const [loaded, setLoaded] = useState<{ id: string; profile: Profile | null } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [avatar, setAvatar] = useState<{ id: string; url: string } | null>(null)
  const [avatarRevision, setAvatarRevision] = useState(0)
  const user = session?.user ?? null
  const id = user?.id
  const currentProfile = id && loaded?.id === id ? loaded : null
  const activeId = currentProfile?.profile?.account_state === 'active' ? currentProfile.profile.id : undefined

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

  useEffect(() => {
    if (!supabase || !activeId) return
    let url: string | undefined
    let disposed = false
    void supabase.storage.from('profile-avatars').download(avatarPath(activeId), {}, { cache: 'no-store' })
      .then(({ data, error }) => {
        if (disposed) return
        if (error || !data) { setAvatar(null); return }
        url = URL.createObjectURL(data)
        setAvatar({ id: activeId, url })
      }).catch(() => { if (!disposed) setAvatar(null) })
    return () => { disposed = true; if (url) URL.revokeObjectURL(url) }
  }, [activeId, avatarRevision])

  async function changeAvatar(file: File) {
    if (!supabase || !activeId) throw new Error('Akun aktif diperlukan untuk mengubah foto.')
    const photo = await avatarJpeg(file)
    const { error } = await supabase.storage.from('profile-avatars').upload(avatarPath(activeId), photo, {
      upsert: true, contentType: 'image/jpeg', cacheControl: '0',
    })
    if (error) throw new Error('Foto belum tersimpan. Silakan coba lagi.')
    setAvatarRevision((value) => value + 1)
  }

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

  return <AuthContext.Provider value={{
    sessionReady, user, profile: currentProfile?.profile ?? null,
    profileLoading: Boolean(id && !currentProfile), retryProfile, changeName, changeAvatar,
    avatarUrl: activeId && avatar?.id === activeId ? avatar.url : null,
  }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('AuthProvider belum tersedia.')
  return auth
}
