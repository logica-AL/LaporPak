import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AccountShell } from './AccountPages'
import { useAuth, type AccountRole } from './auth'
import { supabase } from './supabase'

type Action = 'verify' | 'block' | 'unblock' | 'remove'
type ManagedAccount = {
  id: string
  name: string
  email: string | null
  role: AccountRole
  state: 'active' | 'blocked'
  verified_at: string | null
}
const actionLabel: Record<Action, string> = {
  verify: 'Verifikasi', block: 'Blokir', unblock: 'Buka blokir', remove: 'Hapus akses',
}

export function AdminAccountsPage() {
  const { profile } = useAuth()
  const [accounts, setAccounts] = useState<ManagedAccount[]>([])
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [offset, setOffset] = useState(0)
  const [revision, setRevision] = useState(0)
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [confirmation, setConfirmation] = useState<{ account: ManagedAccount; action: Action } | null>(null)
  const [busy, setBusy] = useState(false)
  const isAdmin = Boolean(profile?.admin_enabled)

  useEffect(() => {
    if (!supabase || !isAdmin) return
    const controller = new AbortController()
    async function load() {
      if (!supabase) return
      setLoading(true)
      setError('')
      const { data, error: failure } = await supabase.rpc('list_lapor_accounts', {
        p_query: query, p_filter: filter, p_offset: offset,
      }).abortSignal(controller.signal)
      if (controller.signal.aborted) return
      const result = (data ?? []) as ManagedAccount[]
      setAccounts(result.slice(0, 20))
      setMore(result.length > 20)
      setLoading(false)
      if (failure) setError(failure.code === '42501'
        ? 'Verifikasi sesi dengan kode autentikator sebelum membuka data akun.'
        : 'Daftar akun belum dapat dimuat. Silakan coba lagi.')
    }
    void load()
    return () => controller.abort()
  }, [isAdmin, filter, query, offset, revision])

  async function moderate() {
    if (!supabase || !confirmation || busy) return
    const { account, action } = confirmation
    setBusy(true)
    setMessage('')
    setError('')
    try {
      const { error: failure } = await supabase.rpc('moderate_lapor_account', { p_target: account.id, p_action: action })
      if (failure) throw failure
      setConfirmation(null)
      setMessage('Perubahan akun berhasil disimpan.')
      if (offset && accounts.length === 1 && action !== 'verify') setOffset(Math.max(0, offset - 20))
      setRevision((value) => value + 1)
    } catch {
      setError('Perubahan akun belum tersimpan. Coba muat ulang daftar dan periksa sesi autentikator.')
    } finally { setBusy(false) }
  }

  if (!isAdmin) return <AccountShell title="Kanal Admin">
    <p>Akses kanal ini memerlukan izin admin.</p><Link className="secondary-action" to="/saya">Kembali ke Saya</Link>
  </AccountShell>

  return <main className="shell admin-page">
    <div className="page-heading"><h1>Kanal Admin</h1><p>Verifikasi identitas akun dan kelola akses ke Lapor Pak.</p></div>
    <Link className="secondary-action" to="/keamanan-akun">Verifikasi sesi admin</Link>
    <form className="card aduan-filters" onSubmit={(event) => {
      event.preventDefault()
      setOffset(0)
      setQuery(String(new FormData(event.currentTarget).get('query') ?? '').trim())
    }}>
      <label>Cari akun<input name="query" type="search" placeholder="Nama atau email" maxLength={120} /></label>
      <label>Status<select value={filter} onChange={(event) => { setOffset(0); setFilter(event.target.value) }}>
        <option value="all">Semua akun</option><option value="pending">Belum terverifikasi</option>
        <option value="verified">Terverifikasi</option><option value="blocked">Diblokir</option>
      </select></label>
      <button type="submit" className="primary-action">Cari</button>
    </form>
    {loading && <p role="status">Memuat daftar akun…</p>}
    {error && <p className="report-error" role="alert">{error}</p>}
    {message && <p className="report-notice" role="status">{message}</p>}
    {!loading && !error && accounts.length === 0 && <p>Tidak ada akun dalam hasil ini.</p>}
    {confirmation && <section className="card account-form moderation-confirmation" aria-label="Konfirmasi tindakan">
      <h2>{actionLabel[confirmation.action]} {confirmation.account.name}?</h2>
      <p>{confirmation.action === 'remove'
        ? 'Akses akun di aplikasi akan dihapus secara permanen dan nama di jurnal disamarkan. Jurnal laporan tetap tersimpan.'
        : 'Perubahan akan dicatat dalam riwayat admin.'}</p>
      <div className="account-actions">
        <button type="button" className="primary-action" disabled={busy} onClick={() => void moderate()}>
          {busy ? 'Memproses…' : actionLabel[confirmation.action]}
        </button>
        <button type="button" className="secondary-action" disabled={busy} onClick={() => setConfirmation(null)}>Batal</button>
      </div>
    </section>}
    {!loading && <ul className="admin-accounts">{accounts.map((account) =>
      <li className="card" key={account.id}>
        <div className="card-meta">
          <h2>{account.name}</h2>
          <span className="report-code">{account.state === 'blocked' ? 'Diblokir' : account.verified_at ? 'Terverifikasi' : 'Belum terverifikasi'}</span>
        </div>
        <p>{account.email ?? 'Email tidak tersedia'} · {account.role === 'pemerintah' ? 'Petugas' : 'Warga'}</p>
        <div className="account-actions">
          {!account.verified_at && account.state === 'active' && <button className="secondary-action" disabled={busy}
            onClick={() => setConfirmation({ account, action: 'verify' })}>Verifikasi</button>}
          <button className="secondary-action" disabled={busy}
            onClick={() => setConfirmation({ account, action: account.state === 'active' ? 'block' : 'unblock' })}>
            {account.state === 'active' ? 'Blokir' : 'Buka blokir'}
          </button>
          <button className="secondary-action danger-action" disabled={busy}
            onClick={() => setConfirmation({ account, action: 'remove' })}>Hapus akses</button>
        </div>
      </li>
    )}</ul>}
    {!loading && (offset > 0 || more) && <div className="account-actions">
      <button className="secondary-action" type="button" disabled={!offset || busy} onClick={() => setOffset(offset - 20)}>Sebelumnya</button>
      <button className="secondary-action" type="button" disabled={!more || busy} onClick={() => setOffset(offset + 20)}>Berikutnya</button>
    </div>}
  </main>
}

export function AccountSecurityPage() {
  const { profile } = useAuth()
  const [factor, setFactor] = useState<string | null>(null)
  const [qr, setQr] = useState('')
  const [assured, setAssured] = useState(false)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!supabase) return
    let alive = true
    void Promise.all([supabase.auth.mfa.listFactors(), supabase.auth.mfa.getAuthenticatorAssuranceLevel()])
      .then(([factors, assurance]) => {
        if (!alive) return
        if (factors.error || assurance.error) { setError('Keamanan akun belum terbaca. Muat ulang halaman.'); return }
        setFactor(factors.data.totp[0]?.id ?? null)
        setAssured(assurance.data.currentLevel === 'aal2')
        setReady(true)
      })
    return () => { alive = false }
  }, [])

  async function securityAction(task: () => Promise<void>, failure: string) {
    setBusy(true)
    setError('')
    setMessage('')
    try { await task() } catch { setError(failure) } finally { setBusy(false) }
  }

  function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const password = String(fields.get('password') ?? '')
    if (password.length < 14 || password !== fields.get('confirmation')) {
      setError('Gunakan sedikitnya 14 karakter dan ulangi kata sandi yang sama.')
      return
    }
    void securityAction(async () => {
      if (!supabase) return
      const result = await supabase.auth.updateUser({ password })
      if (result.error) throw result.error
      form.reset()
      setMessage('Kata sandi berhasil diperbarui.')
    }, 'Kata sandi belum berubah. Masuk kembali bila sesi sudah lama, lalu coba lagi.')
  }

  function enroll() {
    void securityAction(async () => {
      if (!supabase) return
      const result = await supabase.auth.mfa.enroll({ factorType: 'totp' })
      if (result.error) throw result.error
      setFactor(result.data.id)
      setQr(result.data.totp.qr_code)
    }, 'Autentikator belum dapat disiapkan.')
  }

  function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const code = String(new FormData(event.currentTarget).get('code') ?? '').trim()
    void securityAction(async () => {
      if (!supabase || !factor) return
      const result = await supabase.auth.mfa.challengeAndVerify({ factorId: factor, code })
      if (result.error) throw result.error
      setAssured(true)
      setQr('')
      setMessage('Sesi autentikator terverifikasi.')
    }, 'Kode belum dapat diverifikasi. Gunakan kode terbaru dari aplikasi autentikator.')
  }

  return <AccountShell title="Keamanan akun">
    <Link className="secondary-action" to="/saya">Kembali ke Saya</Link>
    {error && <p role="alert" className="report-error">{error}</p>}
    {message && <p role="status" className="report-notice">{message}</p>}
    <form className="card account-form" onSubmit={changePassword}>
      <h2>Ganti kata sandi</h2>
      <label>Kata sandi baru<input type="password" name="password" autoComplete="new-password" minLength={14} required /></label>
      <label>Ulangi kata sandi baru<input type="password" name="confirmation" autoComplete="new-password" minLength={14} required /></label>
      <button className="primary-action" disabled={busy} type="submit">Simpan kata sandi</button>
    </form>
    <section className="card account-form">
      <h2>Aplikasi autentikator</h2>
      {!ready && !error && <p role="status">Memuat pengaturan autentikator…</p>}
      {ready && !factor && <button className="secondary-action" type="button" disabled={busy} onClick={enroll}>Siapkan autentikator</button>}
      {qr && <><p>Pindai kode QR dengan aplikasi autentikator, lalu masukkan kode enam digitnya.</p>
        {qr.startsWith('data:image/svg+xml;') && <img className="authenticator-qr" src={qr} alt="Kode QR autentikator" />}
      </>}
      {factor && !assured && <form className="account-form" onSubmit={verify}>
        <label>Kode autentikator<input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required /></label>
        <button className="primary-action" disabled={busy} type="submit">Verifikasi sesi</button>
      </form>}
      {assured && <p>Sesi ini sudah menggunakan autentikator.</p>}
      {assured && profile?.admin_enabled && <Link className="secondary-action" to="/admin">Buka Kanal Admin</Link>}
    </section>
  </AccountShell>
}
