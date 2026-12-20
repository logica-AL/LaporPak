import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AccountMenu, AccountShell } from './AccountPages'
import { ENTRY_LABELS, formatDate, STATUSES, type Status } from './reports'
import { supabase } from './supabase'

interface Contribution {
  entry_id: string
  report_id: string
  code: string
  title: string
  status: Status
  kind: 'laporan_awal' | 'update_warga'
  note: string
  created_at: string
}

async function loadContributions(signal: AbortSignal) {
  if (!supabase) throw new Error('Supabase belum terhubung.')
  const pageSize = 100
  const rows: Contribution[] = []
  for (let from = 0; !signal.aborted; from += pageSize) {
    const { data, error } = await supabase.rpc('list_my_contributions')
      .order('created_at', { ascending: false }).order('entry_id').range(from, from + pageSize - 1).abortSignal(signal)
    if (error) throw error
    const page = (data ?? []) as Contribution[]
    rows.push(...page)
    if (page.length < pageSize) return rows
  }
  throw signal.reason
}

type Action = { entryId: string; kind: 'edit' | 'delete' }

export default function ContributionsPage({ onChanged }: { onChanged: () => void }) {
  const [rows, setRows] = useState<Contribution[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [action, setAction] = useState<Action | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    void loadContributions(controller.signal).then((items) => {
      if (!controller.signal.aborted) setRows(items)
    }, () => {
      if (!controller.signal.aborted) setLoadError(true)
    })
    return () => controller.abort()
  }, [attempt])

  function reload() {
    setLoadError(false)
    setAttempt((value) => value + 1)
  }

  function openAction(item: Contribution, kind: Action['kind']) {
    setAction({ entryId: item.entry_id, kind })
    setNote(item.note)
    setNotice('')
    setError('')
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!action || !supabase || busy) return
    const deleting = action.kind === 'delete'
    const trimmed = note.trim()
    if (!deleting && !trimmed) {
      setError('Catatan wajib diisi.')
      return
    }

    setBusy(true)
    setError('')
    try {
      const { error: resultError } = await supabase.rpc('change_my_report_update', {
        p_entry_id: action.entryId, p_note: deleting ? null : trimmed, p_delete: deleting,
      })
      if (resultError) {
        if (resultError.message === 'lapor_report_closed' || resultError.message === 'lapor_update_unavailable') {
          setError('Update sudah tidak bisa diubah. Periksa kembali status laporan.')
          reload()
          return
        }
        throw resultError
      }
      setRows((previous) => previous?.flatMap((item) => {
        if (item.entry_id !== action.entryId) return [item]
        return deleting ? [] : [{ ...item, note: trimmed }]
      }) ?? null)
      setAction(null)
      setNotice(deleting ? 'Update terhapus.' : 'Catatan berhasil disimpan.')
      reload()
      onChanged()
    } catch {
      setError('Perubahan belum tersimpan. Silakan coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  return <AccountShell title="Kontribusi Saya">
    <AccountMenu />
    <p>Lihat laporan dan update yang pernah kamu kirim.</p>
    {notice && <p className="report-notice" role="status">{notice}</p>}
    {error && <p className="report-error" role="alert">{error}</p>}
    {loadError && <section className="card account-form">
      <p role="alert">Kontribusi belum bisa dimuat.</p>
      <button type="button" className="secondary-action" onClick={reload}>Coba lagi</button>
    </section>}
    {!rows && !loadError && <p role="status">Memuat kontribusi…</p>}
    {rows?.length === 0 && <section className="card account-form">
      <h2>Belum ada kontribusi</h2>
      <Link className="primary-action" to="/lapor">Buat laporan pertama</Link>
    </section>}
    {rows && rows.length > 0 && <ul className="contribution-list">
      {rows.map((item) => {
        const editing = action?.entryId === item.entry_id
        const editable = item.kind === 'update_warga' && item.status !== 'diselesaikan'
        return <li key={item.entry_id} className="card">
          <div className="card-meta">
            <span className="report-code">{item.code}</span>
            <span className={`status ${item.status}`}>{STATUSES[item.status].label}</span>
          </div>
          <h2>{item.title}</h2>
          <p className="small">{ENTRY_LABELS[item.kind]} · {formatDate.format(new Date(item.created_at))} WIB</p>
          <p className="contribution-note">{item.note}</p>
          <Link className="secondary-action" to={`/laporan/${item.report_id}`}>Lihat jurnal</Link>
          {editable && !editing && <div className="account-actions contribution-actions">
            <button type="button" className="secondary-action" disabled={busy} onClick={() => openAction(item, 'edit')}>Edit catatan</button>
            <button type="button" className="secondary-action danger-action" disabled={busy} onClick={() => openAction(item, 'delete')}>Hapus update</button>
          </div>}
          {editable && editing && <form className="account-form" onSubmit={(event) => void save(event)}>
            {action.kind === 'delete'
              ? <p>Hapus update ini dari jurnal? Laporan awal tetap tersedia.</p>
              : <label>Catatan update<textarea value={note} onChange={(event) => setNote(event.target.value)}
                rows={3} disabled={busy} required /></label>}
            <div className="account-actions">
              <button type="submit" className="primary-action" disabled={busy}>
                {busy ? 'Memproses…' : action.kind === 'delete' ? 'Ya, hapus update' : 'Simpan perubahan'}
              </button>
              <button type="button" className="secondary-action" disabled={busy}
                onClick={() => { setAction(null); setError('') }}>Batal</button>
            </div>
          </form>}
        </li>
      })}
    </ul>}
  </AccountShell>
}
