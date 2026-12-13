import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth, type AccountRole } from './auth'
import { supabase } from './supabase'

function accountHome(role: AccountRole) {
  return role === 'pemerintah' ? '/pemerintah' : '/'
}

function AccountShell({ title, children }: { title: string; children: ReactNode }) {
  return <main className="shell account"><h1>{title}</h1>{children}</main>
}

export function RequireRole({ role, children }: { role: AccountRole; children: ReactNode }) {
  const { sessionReady, user, profile, profileLoading, retryProfile } = useAuth()
  const { pathname } = useLocation()
  if (!sessionReady || profileLoading) return <AccountShell title="Memuat akun"><p role="status">Tunggu sebentar…</p></AccountShell>
  if (!user) return <Navigate to="/login" state={{ from: pathname }} replace />
  if (!profile) return <AccountShell title="Profil belum dapat dimuat">
    <p role="alert">Periksa koneksi untuk memuat kembali profilmu.</p>
    <button className="text-link" type="button" onClick={retryProfile}>Coba Lagi</button>
    <Link className="text-link account-back" to="/keluar">Keluar</Link>
  </AccountShell>
  if (profile.role !== role) return <AccountShell title="Akses dibatasi">
    <p>Halaman ini tersedia untuk akun {role}.</p><Link className="text-link" to={accountHome(profile.role)}>Kembali</Link>
  </AccountShell>
  return children
}

export function AccountNav() {
  const { sessionReady, user, profile } = useAuth()
  if (!sessionReady) return null
  if (!user) return <Link to="/login">Masuk</Link>
  return <>
    {profile?.role === 'masyarakat' && <Link to="/kontribusi-saya">Profil</Link>}
    {profile?.role === 'pemerintah' && <Link to="/pemerintah">Dashboard</Link>}
    <Link to="/keluar">Keluar</Link>
  </>
}

export function Credentials({ register = false }: { register?: boolean }) {
  const { sessionReady, user, profile, profileLoading } = useAuth()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const title = register ? 'Daftar Akun Warga' : 'Masuk'
  const { state } = useLocation()
  const requested = typeof state?.from === 'string' ? state.from : ''
  if (sessionReady && user && !profileLoading) {
    const isResidentAction = requested === '/lapor' || /^\/laporan\/[a-z0-9-]+\/update$/i.test(requested)
    const destination = profile?.role === 'masyarakat' && isResidentAction
      ? requested
      : profile ? accountHome(profile.role) : '/kontribusi-saya'
    return <Navigate to={destination} replace />
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return
    const fields = new FormData(event.currentTarget)
    const email = String(fields.get('email') ?? '').trim()
    const password = String(fields.get('password') ?? '')
    const name = String(fields.get('name') ?? '').trim()
    setError('')
    setMessage('')
    if (register && !name) {
      setError('Nama tampilan wajib diisi.')
      return
    }
    if (register && (password.length < 8 || password !== fields.get('confirmation'))) {
      setError('Gunakan kata sandi minimal 8 karakter dan isi konfirmasinya dengan benar.')
      return
    }
    setPending(true)
    try {
      if (register) {
        const { data, error: resultError } = await supabase.auth.signUp({
          email, password, options: { data: { nama_tampilan: name } },
        })
        if (resultError) {
          setError(resultError.code === 'user_already_exists' || resultError.code === 'email_exists'
            ? 'Email sudah terdaftar. Silakan masuk.'
            : 'Pendaftaran belum berhasil. Periksa isian atau coba lagi.')
        } else if (!data.session) {
          setMessage('Periksa email untuk konfirmasi akun jika diminta, lalu masuk.')
        }
      } else {
        const { error: resultError } = await supabase.auth.signInWithPassword({ email, password })
        if (resultError) {
          setError(resultError.code === 'email_not_confirmed'
            ? 'Konfirmasi alamat email sebelum masuk.'
            : resultError.code === 'invalid_credentials' || resultError.status === 400
              ? 'Email atau kata sandi tidak sesuai.'
              : 'Masuk belum berhasil. Silakan coba lagi.')
        }
      }
    } catch {
      setError('Koneksi bermasalah. Silakan coba lagi.')
    } finally {
      setPending(false)
    }
  }

  return <AccountShell title={title}>
    {!supabase && <p role="status">Hubungkan Supabase untuk memakai akun Lapor Pak.</p>}
    <form className="card account-form" onSubmit={submit}>
      <fieldset disabled={!supabase || !sessionReady || pending || Boolean(user)}>
        {register && <label>Nama tampilan<input name="name" autoComplete="nickname" required /></label>}
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Kata sandi<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 8 : undefined} required /></label>
        {register && <label>Ulangi kata sandi<input name="confirmation" type="password" autoComplete="new-password" required /></label>}
        {error && <p className="account-error" role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        <button className="primary-action" type="submit">{pending ? 'Memproses…' : title}</button>
      </fieldset>
    </form>
    <Link className="text-link" to={register ? '/login' : '/register'} state={state}>{register ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}</Link>
  </AccountShell>
}

export function ProfilePage() {
  const { user, profile, changeName } = useAuth()
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = String(new FormData(event.currentTarget).get('name') ?? '').trim()
    setSaved(false)
    setError('')
    if (!name) {
      setError('Nama tampilan wajib diisi.')
      return
    }
    setBusy(true)
    try {
      await changeName(name)
      setSaved(true)
    } catch {
      setError('Profil gagal disimpan. Silakan coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return <AccountShell title="Profil Masyarakat">
    <form className="card account-form" onSubmit={submit}>
      <fieldset disabled={busy}>
        <label>Nama tampilan<input key={profile?.nama_tampilan} name="name" defaultValue={profile?.nama_tampilan} autoComplete="nickname" required /></label>
        <label>Email<input name="email" type="email" value={user?.email ?? ''} readOnly /></label>
        {error && <p className="account-error" role="alert">{error}</p>}
        {saved && <p role="status">Nama tampilan berhasil disimpan.</p>}
        <button className="primary-action" type="submit">{busy ? 'Menyimpan…' : 'Simpan Perubahan'}</button>
      </fieldset>
    </form>
  </AccountShell>
}

export function LogoutPage() {
  const { sessionReady, user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  if (sessionReady && !user) return <Navigate to="/" replace />

  async function logout() {
    if (!supabase) return
    setPending(true)
    setError('')
    try {
      const { error: resultError } = await supabase.auth.signOut({ scope: 'local' })
      if (resultError) throw resultError
      navigate('/', { replace: true })
    } catch {
      setError('Sesi belum berhasil diakhiri. Silakan coba lagi.')
    } finally {
      setPending(false)
    }
  }

  return <AccountShell title="Keluar dari akun?">
    <div className="card account-form">
      {error && <p className="account-error" role="alert">{error}</p>}
      <div className="account-actions">
        <button className="primary-action" type="button" disabled={pending || !sessionReady} onClick={logout}>
          {pending ? 'Memproses…' : error ? 'Coba Lagi' : 'Ya, Keluar'}
        </button>
        <button type="button" className="text-link" disabled={pending} onClick={() => {
          if (location.key === 'default') navigate('/')
          else navigate(-1)
        }}>Batal</button>
      </div>
    </div>
  </AccountShell>
}
