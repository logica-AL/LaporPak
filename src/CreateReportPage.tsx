import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import LocationPicker from './LocationPicker'
import { STATUSES, type Report } from './reports'
import {
  addReportUpdate, createReport, findCandidates, newPhotoPath, photoError,
  reportCategories, uploadPhoto, type Candidate, type Coordinates, type DraftFields, type ReportCategory,
} from './reportWrite'

interface PhotoDraft { file: File; path: string }
const emptyDraft: DraftFields = { category: 0, title: '', location: '', note: '' }

function PhotoInput({ photo, onChange }: { photo: PhotoDraft | null; onChange: (file: File | null) => void }) {
  const [preview, setPreview] = useState<string | null>(null)
  useEffect(() => {
    if (!photo) return
    const url = URL.createObjectURL(photo.file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])
  return <div>
    <label>Foto kondisi<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => onChange(event.target.files?.[0] ?? null)} /></label>
    <p className="small">JPG, PNG, atau WebP. Maksimal 5 MB.</p>
    {photo && preview && <img className="report-photo" src={preview} alt="Pratinjau foto kondisi aduan" />}
  </div>
}

export default function CreateReportPage({ existing, onSaved }: { existing?: Report; onSaved: () => void }) {
  const navigate = useNavigate()
  const [point, setPoint] = useState<Coordinates | null>(null)
  const [locating, setLocating] = useState(!existing)
  const [draft, setDraft] = useState(emptyDraft)
  const [photo, setPhoto] = useState<PhotoDraft | null>(null)
  const [uploadedPath, setUploadedPath] = useState<string | null>(null)
  const [categories, setCategories] = useState<ReportCategory[] | null>(null)
  const [categoryError, setCategoryError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [merging, setMerging] = useState<Candidate | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (existing) return
    const controller = new AbortController()
    void reportCategories(controller.signal).then((list) => {
      if (!controller.signal.aborted) setCategories(list)
    }, () => {
      if (!controller.signal.aborted) setCategoryError(true)
    })
    return () => controller.abort()
  }, [existing, attempt])

  function changePhoto(file: File | null) {
    const message = file ? photoError(file) : ''
    setError(message)
    setPhoto(file && !message ? { file, path: newPhotoPath(file) } : null)
  }

  async function save(allowNearby: boolean, targetId?: string) {
    if (!photo) throw new Error('lapor_photo_required')
    if (uploadedPath !== photo.path) {
      await uploadPhoto(photo.file, photo.path)
      setUploadedPath(photo.path)
    }
    const id = targetId
      ? await addReportUpdate(targetId, draft.note, photo.path)
      : await createReport(draft, point!, photo.path, allowNearby)
    onSaved()
    navigate(`/laporan/${id}`, { replace: true, state: { notice: targetId ? 'Update berhasil dikirim.' : 'Aduan berhasil dibuat.' } })
  }

  async function submit(allowNearby: boolean, targetId?: string) {
    if (busy) return
    setError('')
    if (!photo || !draft.note.trim() || (!targetId && (!point || !draft.category || !draft.title.trim() || !draft.location.trim()))) {
      setError(!photo ? 'Lampirkan satu foto kondisi yang valid.' : 'Lengkapi semua isian wajib.')
      return
    }
    setBusy(true)
    try {
      if (!targetId && !allowNearby) {
        const results = await findCandidates(draft.category, point!)
        setCandidates(results)
        if (results.length) return
      }
      await save(allowNearby, targetId)
    } catch (cause) {
      const message = typeof cause === 'object' && cause && 'message' in cause ? cause.message : ''
      if (message === 'lapor_similar_found' && point) {
        try { setCandidates(await findCandidates(draft.category, point)) } catch { setError('Pemeriksaan laporan serupa gagal. Coba lagi.') }
      } else {
        setError(message === 'lapor_report_closed'
          ? 'Laporan ini sudah diselesaikan atau sudah tidak tersedia.'
          : message === 'lapor_category_inactive'
            ? 'Kategori ini sudah tidak aktif. Pilih kategori yang baru.'
            : 'Aduan belum tersimpan. Isian dan foto tetap tersedia. Coba lagi.')
        if (message === 'lapor_category_inactive') {
          setDraft((previous) => ({ ...previous, category: 0 }))
          setCandidates([])
          setAttempt((value) => value + 1)
        }
      }
    } finally {
      setBusy(false)
    }
  }

  const title = existing || merging ? 'Tambahkan Update Kondisi' : locating ? 'Pilih Lokasi Kerusakan' : 'Lengkapi Laporan'
  return <main className="shell detail report-write">
    <div className="page-heading"><h1>{title}</h1></div>
    {locating ? <LocationPicker previous={point} onSelect={(chosen) => { setPoint(chosen); setLocating(false) }} /> : <>
      {(existing || merging) && <p className="report-target">{(existing ?? merging)?.code} · {(existing ?? merging)?.title}</p>}
      {error && <p className="account-error report-error" role="alert">{error}</p>}
      <form className="card account-form" onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        void submit(false, (existing ?? merging)?.id)
      }}>
        <fieldset disabled={busy || (!existing && !merging && candidates.length > 0)}>
          {!existing && !merging && <>
            <label>Kategori<select value={draft.category || ''} onChange={(event) => setDraft({ ...draft, category: Number(event.target.value) })} required>
              <option value="">Pilih kategori</option>
              {categories?.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select></label>
            {!categories && !categoryError && <p role="status">Memuat kategori…</p>}
            {categoryError && <div>
              <p role="alert">Kategori belum bisa dimuat.</p>
              <button className="text-link" type="button" onClick={() => {
                setCategoryError(false); setAttempt((value) => value + 1)
              }}>Coba Lagi</button>
            </div>}
            <label>Judul<input value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} required /></label>
            <label>Nama jalan atau area<input value={draft.location} onChange={(event) => setDraft({ ...draft, location: event.target.value })} required /></label>
            <div className="report-coordinates">
              <p className="small">Koordinat: {point?.latitude.toFixed(6)}, {point?.longitude.toFixed(6)}</p>
              <button className="text-link" type="button" onClick={() => { setLocating(true); setCandidates([]) }}>Ubah Lokasi</button>
            </div>
          </>}
          <label>{existing || merging ? 'Catatan perkembangan' : 'Deskripsi kondisi'}<textarea rows={4} value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} required /></label>
          <PhotoInput photo={photo} onChange={changePhoto} />
          <button className="primary-action" type="submit" disabled={busy || (!existing && !merging && !categories?.length)}>
            {busy ? 'Memproses…' : existing || merging ? 'Kirim Update' : 'Lanjut'}
          </button>
        </fieldset>
      </form>
      {merging && <button className="text-link" type="button" disabled={busy} onClick={() => setMerging(null)}>Kembali ke Laporan Serupa</button>}
      {existing && <Link className="text-link" to={`/laporan/${existing.id}`}>Kembali ke Detail Laporan</Link>}
    </>}
    {!locating && !existing && !merging && candidates.length > 0 && <section className="card similar" aria-labelledby="similar-heading">
      <h2 id="similar-heading">Laporan Serupa</h2>
      <p>Laporan aktif berkategori sama dalam radius 30 meter.</p>
      <div className="journal">
        {candidates.map((item) => <article className="card" key={item.id}>
          <div className="card-meta">
            <span className="report-code">{item.code} · {Math.round(item.distance_m)} m</span>
            <span className={`status ${item.status}`}>{STATUSES[item.status].label}</span>
          </div>
          <h3>{item.title}</h3><p>{item.location}</p>
          <button className="text-link" type="button" disabled={busy} onClick={() => { setError(''); setMerging(item) }}>Tambahkan Update ke Laporan Ini</button>
        </article>)}
      </div>
      <div className="account-actions similar-actions">
        <button className="primary-action" type="button" disabled={busy} onClick={() => void submit(true)}>Tetap Buat Laporan Baru</button>
        <button className="text-link" type="button" disabled={busy} onClick={() => setCandidates([])}>Kembali ke Formulir</button>
      </div>
    </section>}
  </main>
}
