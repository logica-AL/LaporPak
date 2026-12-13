import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useParams, useSearchParams } from 'react-router-dom'
import ReportMap from './ReportMap'
import CreateReportPage from './CreateReportPage'
import { useAuth } from './auth'
import { reportPhotos } from './reportWrite'
import { demoData, loadPublicData, type PublicData } from './publicData'
import { demoMode } from './supabase'
import { AccountNav, Credentials, LogoutPage, ProfilePage, RequireRole } from './AccountPages'
import { ENTRY_LABELS, formatDate, STATUSES, type Entry, type Report } from './reports'

function StatusBadge({ status }: { status: Report['status'] }) {
  return <span className={`status ${status}`}>{STATUSES[status].label}</span>
}

function ReportCard({ report }: { report: Report }) {
  return (
    <article className="card">
      <div className="card-meta"><span className="report-code">{report.code}</span><StatusBadge status={report.status} /></div>
      <h3>{report.title}</h3>
      <p>{report.location}</p>
      <p className="small">{report.category} · {report.residents} warga</p>
      <Link className="text-link" to={`/laporan/${report.id}`}>Lihat detail jurnal <span aria-hidden="true">→</span></Link>
    </article>
  )
}

function PublicView({ reports, entries, mapView, staff = false }: { reports: Report[]; entries: Entry[]; mapView: boolean; staff?: boolean }) {
  const [params, setParams] = useSearchParams()
  const { profile } = useAuth()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const query = params.get('q') ?? ''
  const category = params.get('kategori') ?? ''
  const status = params.get('status') ?? ''
  const feed = !mapView && !staff && params.get('tab') === 'kabar'
  const categories = useMemo(() => [...new Set(reports.map((item) => item.category))].sort(), [reports])
  const filtered = useMemo(() => reports.filter((report) => (
    (!category || report.category === category) &&
    (!status || report.status === status) &&
    `${report.title} ${report.location}`.toLocaleLowerCase('id-ID').includes(query.trim().toLocaleLowerCase('id-ID'))
  )), [reports, query, category, status])
  const selected = filtered.find((report) => report.id === selectedId) ?? filtered[0]
  const select = useCallback((report: Report) => setSelectedId(report.id), [])
  const visibleReports = new Map(filtered.map((report) => [report.id, report]))
  const news = feed ? entries.filter((entry) => visibleReports.has(entry.reportId))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)) : []

  function filter(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  return (
    <main className="shell">
      <div className="page-heading report-heading">
        <div><h1>{staff ? 'Dashboard Pemerintah' : mapView ? 'Peta laporan' : 'Aduan publik'}</h1>
        <p>{staff ? 'Antrean laporan fasilitas umum.' : mapView ? 'Lihat lokasi dan perkembangan laporan fasilitas umum.' : 'Cari laporan fasilitas umum dan baca perkembangan terbaru.'}</p></div>
        {mapView && profile?.role !== 'pemerintah' && <Link className="primary-action" to="/lapor">+ Lapor Kerusakan</Link>}
      </div>
      {(mapView || staff) && <div className="counts" aria-label="Jumlah laporan per status">
        {Object.entries(STATUSES).map(([key, info]) => (
          <div key={key} className="count">
            <strong>{reports.filter((report) => report.status === key).length}</strong>
            <span><i style={{ background: info.pin }} />{info.label}</span>
          </div>
        ))}
      </div>}
      {!mapView && !staff && <nav className="tabs" aria-label="Tampilan aduan">
        <button type="button" aria-pressed={!feed} onClick={() => filter('tab', '')}>Daftar Aduan</button>
        <button type="button" aria-pressed={feed} onClick={() => filter('tab', 'kabar')}>Kabar Terbaru</button>
      </nav>}
      <section className="filters" aria-label="Filter laporan">
        <label>Cari laporan<input type="search" placeholder="Judul atau nama jalan" value={query} onChange={(event) => filter('q', event.target.value)} /></label>
        <label>Kategori<select value={category} onChange={(event) => filter('kategori', event.target.value)}>
          <option value="">Semua kategori</option>
          {categories.map((value) => <option key={value}>{value}</option>)}
        </select></label>
        <label>Status<select value={status} onChange={(event) => filter('status', event.target.value)}>
          <option value="">Semua status</option>
          {Object.entries(STATUSES).map(([value, info]) => <option key={value} value={value}>{info.label}</option>)}
        </select></label>
      </section>
      {mapView && (
        <div className="map-layout">
          <ReportMap reports={filtered} onSelect={select} />
          {selected && <aside className="map-panel" aria-label="Ringkasan titik laporan">
            <ReportCard report={selected} />
            <label>Pilih titik laporan<select value={selected.id} onChange={(event) => {
              const report = filtered.find((item) => item.id === event.target.value)
              if (report) select(report)
            }}>
              {filtered.map((report) => <option value={report.id} key={report.id}>{report.code} · {report.title}</option>)}
            </select></label>
          </aside>}
        </div>
      )}
      {!mapView && !feed && <div className="cards">{filtered.map((report) => <ReportCard key={report.id} report={report} />)}</div>}
      {feed && <section className="journal" aria-label="Kabar Terbaru">
        {news.map((entry) => {
          const report = visibleReports.get(entry.reportId)!
          return <article className="card" key={entry.id}>
            <p className="small">{ENTRY_LABELS[entry.type]} · {formatDate.format(new Date(entry.createdAt))} WIB</p>
            <h3><Link to={`/laporan/${report.id}`}>{report.title}</Link></h3>
            <p className="byline">{entry.author}</p><p>{entry.note}</p>
          </article>
        })}
      </section>}
      {(!filtered.length || (feed && !news.length)) && <div className="empty">
        <h2>{query || category || status ? 'Tidak ada hasil yang cocok' : 'Belum ada laporan untuk ditampilkan'}</h2>
        {(query || category || status) && <button className="text-link" type="button" onClick={() => setParams(feed ? { tab: 'kabar' } : {})}>Atur Ulang Filter</button>}
      </div>}
    </main>
  )
}

function ReportDetail({ reports, entries }: { reports: Report[]; entries: Entry[] }) {
  const { id } = useParams()
  const { state } = useLocation()
  const { profile } = useAuth()
  const report = reports.find((item) => item.id === id)
  const reportId = report?.id
  const [photos, setPhotos] = useState<{ reportId: string; urls: Record<string, string> } | null>(null)

  useEffect(() => {
    if (demoMode || !reportId) return
    let current = true
    void reportPhotos(reportId).then((urls) => {
      if (current) setPhotos({ reportId, urls })
    }, () => {})
    return () => { current = false }
  }, [reportId, entries])

  if (!report) return <Missing title="Laporan tidak ditemukan" />
  const journal = entries.filter((entry) => entry.reportId === id)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
  return (
    <main className="shell detail">
      <Link className="text-link" to="/aduan">← Daftar Aduan</Link>
      {typeof state?.notice === 'string' && <p className="report-notice" role="status">{state.notice}</p>}
      <div className="page-heading">
        <div className="card-meta"><span className="report-code">{report.code}</span><StatusBadge status={report.status} /></div>
        <h1>{report.title}</h1>
        <p>{report.location} · {report.residents} warga</p>
        {report.status !== 'diselesaikan' && profile?.role !== 'pemerintah' &&
          <Link className="text-link" to={`/laporan/${report.id}/update`}>Tambahkan Update Kondisi</Link>}
      </div>
      <h2>Jurnal Perkembangan</h2>
      <section className="journal" aria-label="Jurnal Perkembangan">
        {journal.map((entry) => <article key={entry.id} className="card">
          <p className="small">{ENTRY_LABELS[entry.type]} · {formatDate.format(new Date(entry.createdAt))} WIB</p>
          <h3>{entry.author}</h3><p>{entry.note}</p>
          {photos?.reportId === reportId && photos?.urls[entry.id] &&
            <img className="report-photo" src={photos.urls[entry.id]} alt="Bukti foto kondisi pada entri jurnal" loading="lazy" />}
        </article>)}
        {!journal.length && <p>Belum ada entri jurnal.</p>}
      </section>
    </main>
  )
}

function UpdateRoute({ reports, onSaved }: { reports: Report[]; onSaved: () => void }) {
  const { id } = useParams()
  const report = reports.find((item) => item.id === id)
  if (!report) return <Missing title="Laporan tidak ditemukan" />
  if (report.status === 'diselesaikan') return <Missing title="Laporan ini sudah diselesaikan" />
  return <CreateReportPage key={report.id} existing={report} onSaved={onSaved} />
}

function Missing({ title = 'Halaman tidak ditemukan' }: { title?: string }) {
  return <main className="shell empty"><h1>{title}</h1><Link className="text-link" to="/">Kembali ke Peta</Link></main>
}

export default function App() {
  const [data, setData] = useState<PublicData | null>(demoMode ? demoData : null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (demoMode) return
    const controller = new AbortController()
    void loadPublicData(controller.signal).then((result) => {
      if (!controller.signal.aborted) setData(result)
    }, () => {
      if (!controller.signal.aborted) setFailed(true)
    })
    return () => controller.abort()
  }, [attempt])

  function retry() {
    setFailed(false)
    setAttempt((value) => value + 1)
  }

  function refreshReports() {
    setData(null)
    retry()
  }

  function publicPage(render: (publicData: PublicData) => React.ReactNode) {
    if (failed) return <main className="shell empty" role="alert">
      <h1>Aduan belum dapat dimuat</h1>
      <p>Periksa koneksi lalu coba lagi.</p>
      <button type="button" className="text-link" onClick={retry}>Coba Lagi</button>
    </main>
    return data ? render(data) : <main className="shell empty" role="status">Memuat laporan…</main>
  }

  return (
    <>
      <header className="site-header"><div className="shell navbar">
        <Link className="brand" to="/">Lapor Pak</Link>
        <nav aria-label="Navigasi utama">
          <NavLink end to="/">Peta</NavLink>
          <NavLink to="/aduan">Daftar Aduan</NavLink>
          <AccountNav />
        </nav>
      </div></header>
      {demoMode && <div className="shell"><div className="notice">Pratinjau lokal · data contoh</div></div>}
      <Routes>
        <Route path="/" element={publicPage((result) => <PublicView {...result} mapView />)} />
        <Route path="/aduan" element={publicPage((result) => <PublicView {...result} mapView={false} />)} />
        <Route path="/laporan/:id" element={publicPage((result) => <ReportDetail {...result} />)} />
        <Route path="/lapor" element={<RequireRole role="masyarakat"><CreateReportPage onSaved={refreshReports} /></RequireRole>} />
        <Route path="/laporan/:id/update" element={<RequireRole role="masyarakat">
          {publicPage((result) => <UpdateRoute reports={result.reports} onSaved={refreshReports} />)}
        </RequireRole>} />
        <Route path="/login" element={<Credentials key="login" />} />
        <Route path="/register" element={<Credentials register key="register" />} />
        <Route path="/keluar" element={<LogoutPage />} />
        <Route path="/kontribusi-saya" element={<RequireRole role="masyarakat"><ProfilePage /></RequireRole>} />
        <Route path="/pemerintah" element={<RequireRole role="pemerintah">
          {publicPage((result) => <PublicView {...result} staff mapView={false} />)}
        </RequireRole>} />
        <Route path="*" element={<Missing />} />
      </Routes>
    </>
  )
}
