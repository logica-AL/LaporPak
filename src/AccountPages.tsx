import { useRef, useState, type FormEvent, type PointerEvent, type ReactNode } from 'react'
import { Link, NavLink, Navigate, useLocation, useNavigate } from 'react-router-dom'
import AppIcon from './AppIcon'
import { useAuth, type AccountRole } from './auth'
import { supabase } from './supabase'

function accountHome(role: AccountRole) {
  return role === 'pemerintah' ? '/pemerintah' : '/'
}

export function AccountShell({ title, children }: { title: string; children: ReactNode }) {
  return <main className="shell account"><h1>{title}</h1>{children}</main>
}

export function RequireRole({ role, children }: { role?: AccountRole; children: ReactNode }) {
  const { sessionReady, user, profile, profileLoading, retryProfile } = useAuth()
  const { pathname } = useLocation()
  if (!sessionReady || profileLoading) return <AccountShell title="Memuat akun"><p role="status">Tunggu sebentar…</p></AccountShell>
  if (!user) return <Navigate to="/login" state={{ from: pathname }} replace />
  if (!profile) return <AccountShell title="Profil belum dapat dimuat">
    <p role="alert">Periksa koneksi untuk memuat kembali profilmu.</p>
    <button className="secondary-action" type="button" onClick={retryProfile}>Coba Lagi</button>
    <Link className="secondary-action account-back" to="/keluar">Keluar</Link>
  </AccountShell>
  if (profile.account_state !== 'active') return <Navigate replace to="/saya" />
  if (role && profile.role !== role) return <AccountShell title="Akses dibatasi">
    <p>Halaman ini tersedia untuk akun {role}.</p><Link className="secondary-action" to={accountHome(profile.role)}>Kembali</Link>
  </AccountShell>
  return children
}

export function AccountNav({ avatar = false }: { avatar?: boolean }) {
  const { pathname } = useLocation()
  if (!avatar && pathname !== '/') return <NavLink to="/saya">Saya</NavLink>
  return <NavLink to="/saya" className="header-account" aria-label="Buka halaman Saya"><AccountAvatar /></NavLink>
}

function AccountAvatar() {
  const { profile, avatarUrl } = useAuth()
  const name = profile?.account_state === 'active' ? profile.nama_tampilan.trim() : ''
  const initials = name.split(/\s+/).slice(0, 2)
    .map((word) => Array.from(word)[0]).join('').toLocaleUpperCase('id-ID')
  return <span className="account-avatar" aria-hidden="true">
    {avatarUrl ? <img src={avatarUrl} alt="" /> : initials || <AppIcon name="account" />}
  </span>
}

export function AccountMenu() {
  return <nav className="account-actions account-menu" aria-label="Menu warga">
    <NavLink className="secondary-action" end to="/kontribusi-saya">Kontribusi Saya</NavLink>
    <NavLink className="secondary-action" end to="/profil">Profil</NavLink>
    <NavLink className="secondary-action" to="/faq">Bantuan &amp; FAQ</NavLink>
  </nav>
}

export function MyAccountPage() {
  const { sessionReady, user, profile, profileLoading, retryProfile } = useAuth()
  const loading = !sessionReady || profileLoading
  const guest = sessionReady && !user
  const name = profile?.nama_tampilan.trim() || (profile?.role === 'pemerintah' ? 'Petugas' : 'Warga')
  const active = profile?.account_state === 'active'

  return <main className="shell my-account">
    <h1>Saya</h1>
    <section className="account-identity" aria-label="Ringkasan akun" aria-busy={loading}>
      <div className="account-identity-content">
        {loading && <p role="status">Memuat akun…</p>}
        {guest && <>
          <h2>Selamat datang</h2>
          <p>Masuk untuk melapor dan mengikuti perkembangan aduanmu.</p>
          <Link className="account-sign-in" to="/login">Masuk <AppIcon name="arrow" /></Link>
        </>}
        {profile && active && <>
          <AccountAvatar />
          <h2>{name}</h2>
          <p>{profile.role === 'pemerintah' ? profile.instansi || 'Petugas' : 'Akun warga'}</p>
          <p className="account-verification">{profile.verified_at ? 'Terverifikasi' : 'Belum terverifikasi'}</p>
        </>}
        {profile && !active && <>
          <h2>{profile.account_state === 'blocked' ? 'Akun diblokir' : 'Akun telah dihapus dari Lapor Pak'}</h2>
          <p role="alert">Akses ke fitur akun dibatasi.</p>
        </>}
        {!loading && user && !profile && <>
          <h2>Profil belum bisa dimuat</h2>
          <p role="alert">Periksa koneksi lalu coba lagi.</p>
          <button className="account-sign-in" type="button" onClick={retryProfile}>Coba lagi</button>
        </>}
      </div>
      <div className="account-coordinate" aria-hidden="true"><span><AppIcon name="pin" /></span></div>
    </section>

    <nav className="account-links" aria-label="Aksi akun">
      {active && profile.role === 'masyarakat' && <AccountAction featured to="/kontribusi-saya" icon="news"
        title="Kontribusi Saya" description="Lihat laporan dan update yang kamu kirim." />}
      {active && profile.role === 'pemerintah' && <AccountAction featured to="/pemerintah" icon="list"
        title="Dashboard Petugas" description="Buka antrean laporan dan catat tindak lanjut." />}
      <div className="account-link-group">
        {guest && <AccountAction to="/register" icon="userPlus" title="Daftar akun warga"
          description="Buat akun untuk mengirim laporan." />}
        {active && <AccountAction to="/profil" icon="account" title="Profil"
          description="Lihat email dan kelola foto profil." />}
        {active && (profile.role === 'pemerintah' || profile.admin_enabled) && <AccountAction to="/keamanan-akun" icon="account"
          title="Keamanan akun" description="Ganti kata sandi dan siapkan autentikator." />}
        {active && profile.admin_enabled && <AccountAction to="/admin" icon="list"
          title="Kanal Admin" description="Verifikasi dan kelola akses akun." />}
        <AccountAction to="/faq" icon="help" title="Bantuan & FAQ" description="Cara melapor dan memantau status." />
      </div>
      {sessionReady && user && <Link className="account-sign-out" to="/keluar"><AppIcon name="logout" /> Keluar</Link>}
    </nav>
  </main>
}

function AccountAction({ to, icon, title, description, featured = false }: {
  to: string; icon: 'news' | 'list' | 'userPlus' | 'account' | 'help';
  title: string; description: string; featured?: boolean;
}) {
  return <Link className={featured ? 'account-link account-link-featured' : 'account-link'} to={to}>
    <span className="account-link-icon"><AppIcon name={icon} /></span>
    <span className="account-link-copy"><strong>{title}</strong><span>{description}</span></span>
    <span className="account-link-arrow"><AppIcon name={featured ? 'arrow' : 'chevron'} /></span>
  </Link>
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
    const isResidentAction = ['/lapor', '/kontribusi-saya', '/profil'].includes(requested) || /^\/laporan\/[a-z0-9-]+\/update$/i.test(requested)
    const destination = profile?.account_state && profile.account_state !== 'active' ? '/saya'
      : profile?.role === 'masyarakat' && isResidentAction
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
    <Link className="secondary-action" to={register ? '/login' : '/register'} state={state}>{register ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}</Link>
  </AccountShell>
}

export function ProfilePage() {
  const { user, profile, changeName, changeAvatar } = useAuth()
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [photoBusy, setPhotoBusy] = useState(false)
  const [photoMessage, setPhotoMessage] = useState('')
  const [photoError, setPhotoError] = useState('')

  async function savePhoto(file?: File) {
    if (!file) return
    setPhotoMessage('')
    setPhotoError('')
    setPhotoBusy(true)
    try {
      await changeAvatar(file)
      setPhotoMessage('Foto profil tersimpan.')
    } catch (cause) {
      setPhotoError(cause instanceof Error ? cause.message : 'Foto profil belum tersimpan.')
    } finally { setPhotoBusy(false) }
  }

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

  const resident = profile?.role === 'masyarakat'
  return <AccountShell title="Profil">
    {resident ? <AccountMenu /> : <Link className="secondary-action" to="/saya">Kembali ke Saya</Link>}
    <section className="card profile-photo" aria-label="Foto profil">
      <AccountAvatar />
      <div><h2>Foto profil</h2><p>JPG, PNG, atau WebP · Maksimal 5 MB</p></div>
      <label className="secondary-action profile-photo-picker">{photoBusy ? 'Menyimpan…' : 'Ganti foto'}
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={photoBusy} onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          void savePhoto(file)
        }} />
      </label>
      {photoError && <p role="alert" className="account-error">{photoError}</p>}
      {photoMessage && <p role="status">{photoMessage}</p>}
    </section>
    <form className="card account-form" onSubmit={submit}>
      <fieldset disabled={busy}>
        <label>Nama tampilan<input key={profile?.nama_tampilan} name="name" defaultValue={profile?.nama_tampilan} autoComplete="nickname" maxLength={100} readOnly={!resident} required /></label>
        <label>Email<input name="email" type="email" value={user?.email ?? ''} readOnly /></label>
        {error && <p className="account-error" role="alert">{error}</p>}
        {saved && <p role="status">Nama tampilan berhasil disimpan.</p>}
        {resident && <button className="primary-action" type="submit">{busy ? 'Menyimpan…' : 'Simpan Perubahan'}</button>}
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
  const [progress, setProgress] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [tapReady, setTapReady] = useState(false)
  const lane = useRef<HTMLSpanElement>(null)
  const thumb = useRef<HTMLSpanElement>(null)
  const gesture = useRef<{ id: number; from: number; distance: number } | null>(null)
  const dragged = useRef(false)
  if (sessionReady && !user) return <Navigate to="/" replace />

  async function logout() {
    if (!supabase || pending) return
    setPending(true)
    setError('')
    try {
      const { error: resultError } = await supabase.auth.signOut({ scope: 'local' })
      if (resultError) throw resultError
      navigate('/', { replace: true })
    } catch {
      setError('Sesi belum berhasil diakhiri. Silakan coba lagi.')
      setProgress(0)
      setTapReady(false)
    } finally {
      setPending(false)
    }
  }

  function startSwipe(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || !lane.current || !thumb.current) return
    dragged.current = false
    const grip = thumb.current.getBoundingClientRect()
    if (event.clientX < grip.left - 5 || event.clientX > grip.right + 5) return
    gesture.current = { id: event.pointerId, from: event.clientX, distance: lane.current.getBoundingClientRect().width }
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragging(true)
  }

  function moveSwipe(event: PointerEvent<HTMLButtonElement>) {
    const active = gesture.current
    if (!active || active.id !== event.pointerId) return
    const delta = event.clientX - active.from
    if (Math.abs(delta) > 7) dragged.current = true
    setProgress(Math.min(1, Math.max(0, delta / active.distance)))
  }

  function resetSwipe(event: PointerEvent<HTMLButtonElement>) {
    if (gesture.current?.id !== event.pointerId) return
    gesture.current = null
    setDragging(false)
    setProgress(0)
  }

  function endSwipe(event: PointerEvent<HTMLButtonElement>) {
    const active = gesture.current
    if (!active || active.id !== event.pointerId) return
    const delta = event.clientX - active.from
    const track = event.currentTarget.getBoundingClientRect()
    if (Math.abs(delta) > 7) dragged.current = true
    resetSwipe(event)
    if (dragged.current) setTapReady(false)
    if (delta >= active.distance * .9 && event.clientY >= track.top - 12 && event.clientY <= track.bottom + 12) {
      setProgress(1)
      void logout()
    }
  }

  return <main className="logout-screen" aria-labelledby="logout-title">
    <header className="logout-intro">
      <span className="logout-brand">Lapor Pak</span>
      <h1 id="logout-title">Keluar dari akun?</h1>
      <p>Kamu bisa masuk kembali kapan saja untuk melanjutkan kontribusimu.</p>
    </header>
    <div className="logout-art" aria-hidden="true">
      <img src={`${import.meta.env.BASE_URL}branding/lapor-pak-logo.webp`} alt="" />
    </div>
    <div className="logout-actions">
      {error && <p className="logout-error" role="alert">{error}</p>}
      <button className="logout-confirm" data-dragging={dragging} type="button" disabled={pending || !sessionReady}
        onPointerDown={startSwipe} onPointerMove={moveSwipe} onPointerUp={endSwipe}
        onPointerCancel={resetSwipe} onLostPointerCapture={resetSwipe}
        onClick={(event) => {
          if (event.detail > 0 && dragged.current) return
          if (tapReady) void logout()
          else setTapReady(true)
        }}>
        <span ref={lane} className="logout-swipe-lane" aria-hidden="true">
          <span ref={thumb} className="logout-confirm-icon" style={{ left: `${progress * 100}%` }}><AppIcon name="logout" /></span>
        </span>
        <span className="logout-confirm-label" aria-live="polite">
          {pending ? 'Sedang keluar…' : tapReady ? 'Konfirmasi keluar' : 'Geser untuk keluar'}
        </span>
        <span className="logout-chevron" aria-hidden="true"><AppIcon name="chevron" /></span>
      </button>
      <button type="button" className="logout-cancel" disabled={pending} onClick={() => {
        if (location.key === 'default') navigate('/saya', { replace: true })
        else navigate(-1)
      }}>Batal</button>
    </div>
  </main>
}
