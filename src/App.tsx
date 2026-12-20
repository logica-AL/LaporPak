import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useParams, useSearchParams } from 'react-router-dom'
import AppIcon from './AppIcon'
import { AccountSecurityPage, AdminAccountsPage } from './AdminPages'
import ContributionsPage from './ContributionsPage'
import HelpPage from './HelpPage'
import { PublicActivity } from './PublicActivity'
import ReportMap from './ReportMap'
import CreateReportPage from './CreateReportPage'
import { useAuth } from './auth'
import { reportPhotos } from './reportWrite'
import { demoData, loadPublicData, type PublicData } from './publicData'
import { demoMode } from './supabase'
import { AccountNav, Credentials, LogoutPage, MyAccountPage, ProfilePage, RequireRole } from './AccountPages'
import { ENTRY_LABELS, formatDate, nextStaffStatus, REPORT_CATEGORIES, STATUSES, type Entry, type Report } from './reports'

function StatusBadge({ status }: { status: Report['status'] }) {
  return <span className={`status ${status}`}>{STATUSES[status].label}</span>
}

function ReportCard({ report }: { report: Report }) {
  return (
    <article className="report-list-card">
      <div className="card-meta"><span className="report-code">{report.code}</span><StatusBadge status={report.status} /></div>
      <h3>{report.title}</h3>
      <p className="report-list-location"><AppIcon name="pin" />{report.location}</p>
      <div className="report-list-footer"><span>{report.category} · {report.residents} warga</span>
        <Link to={`/laporan/${report.id}`} aria-label={`Buka jurnal ${report.code}: ${report.title}`}><span>Jurnal</span><AppIcon name="arrow" /></Link>
      </div>
    </article>
  )
}

function ReportProgress({ status }: { status: Report['status'] }) {
  const stages = Object.keys(STATUSES) as Report['status'][]
  const active = stages.indexOf(status)
  return <ol className="report-progress" aria-label="Tahapan penanganan">
    {['Dilaporkan', 'Ditangani', 'Selesai'].map((label, index) => <li key={label}
      className={index <= active ? 'reached' : undefined} aria-current={index === active ? 'step' : undefined}>
      {label}
    </li>)}
  </ol>
}

const STATUS_ICONS = { belum_ada_tindakan: 'clock', proses: 'progress', diselesaikan: 'check' } as const
const MAP_STATUS_LABELS = { belum_ada_tindakan: 'Menunggu', proses: 'Proses', diselesaikan: 'Selesai' } as const

function PublicView({ reports, entries, mapView, staff = false }: { reports: Report[]; entries: Entry[]; mapView: boolean; staff?: boolean }) {
  const [params, setParams] = useSearchParams()
  const { profile } = useAuth()
  const { state } = useLocation()
  const [selectedId, setSelectedId] = useState<string | null>(
    typeof state?.selectedReportId === 'string' ? state.selectedReportId : null,
  )
  const sheet = useRef<HTMLElement>(null)
  const indexHeading = useRef<HTMLHeadingElement>(null)
  const focusSheet = useRef(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const query = params.get('q') ?? ''
  const searchTerm = useDeferredValue(query.trim().toLocaleLowerCase('id-ID'))
  const category = params.get('kategori') ?? ''
  const status = params.get('status') ?? ''
  const prioritiseResidents = staff && params.get('urut') === 'warga'
  const feed = !mapView && !staff && params.get('tab') === 'kabar'
  const matching = useMemo(() => reports.filter((report) => (
    (!category || report.category === category) &&
    `${report.code} ${report.title} ${report.location}`.toLocaleLowerCase('id-ID').includes(searchTerm)
  )), [reports, searchTerm, category])
  const filtered = useMemo(() => status ? matching.filter((report) => status === report.status) : matching, [matching, status])
  const staffQueue = useMemo(() => {
    if (!staff) return filtered
    const created = new Map(entries.filter((entry) => entry.type === 'laporan_awal')
      .map((entry) => [entry.reportId, Date.parse(entry.createdAt)]))
    return [...filtered].sort((a, b) =>
      (prioritiseResidents ? b.residents - a.residents : 0)
      || (created.get(b.id) ?? 0) - (created.get(a.id) ?? 0)
      || b.code.localeCompare(a.code, 'id', { numeric: true }),
    )
  }, [entries, filtered, prioritiseResidents, staff])
  const selected = filtered.find((report) => report.id === selectedId)
  const select = useCallback((report: Report) => {
    if (sheet.current?.dataset.reportId === report.id) {
      sheet.current.focus({ preventScroll: true })
      sheet.current.scrollIntoView({ block: 'nearest' })
      return
    }
    focusSheet.current = true
    setSelectedId(report.id)
  }, [])
  const needsReset = Boolean(query || category || status)
  const empty = !filtered.length

  useEffect(() => {
    if (!selected) return
    if (focusSheet.current) sheet.current?.focus({ preventScroll: true })
    focusSheet.current = false
    if (window.matchMedia('(max-width: 759px)').matches) sheet.current?.scrollIntoView({ block: 'nearest' })
  }, [selected])

  function filter(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  function resetFilters() {
    const next = new URLSearchParams(params)
    for (const key of ['q', 'kategori', 'status']) next.delete(key)
    if (!mapView && !staff) next.delete('urut')
    setParams(next, { replace: true })
  }

  const searchInput = useRef<HTMLInputElement>(null)
  const search = <div className="report-search-field">
    <AppIcon name="search" />
    <input ref={searchInput} type="search" aria-label="Cari laporan" placeholder="Jalan, judul, atau kode"
      value={query} onChange={(event) => filter('q', event.target.value)} />
    {query && <button type="button" aria-label="Hapus kata pencarian" onClick={() => {
      filter('q', '')
      searchInput.current?.focus()
    }}><AppIcon name="close" /></button>}
  </div>
  const statusSelect = <label>Status<select value={status} onChange={(event) => filter('status', event.target.value)}>
    <option value="">Semua status</option>
    {Object.entries(STATUSES).map(([value, info]) => <option key={value} value={value}>{info.label}</option>)}
  </select></label>
  const categoryAndStatus = <>
    <label>Kategori<select value={category} onChange={(event) => filter('kategori', event.target.value)}>
      <option value="">Semua kategori</option>
      {REPORT_CATEGORIES.map((value) => <option key={value}>{value}</option>)}
    </select></label>
    {statusSelect}
  </>
  const counts = <section className="status-panel" aria-labelledby="status-panel-title">
    <div className="status-panel-heading">
      <h2 id="status-panel-title">Status laporan</h2>
      <button type="button" className="status-panel-all" aria-pressed={!status}
        onClick={() => { if (status) filter('status', '') }}>Semua</button>
    </div>
    <ul className="status-strip" aria-label="Saring laporan berdasarkan status">
      {(Object.keys(STATUSES) as Report['status'][]).map((key) => (
        <li key={key}>
          <button type="button" className={`status-summary ${key}`} aria-pressed={status === key}
            onClick={() => filter('status', status === key ? '' : key)}>
            <span className="status-summary-count">
              <span className="status-summary-icon"><AppIcon name={STATUS_ICONS[key]} /></span>
              <strong>{reports.filter((report) => report.status === key).length}</strong>
            </span>
            <span className="status-summary-label">{STATUSES[key].label}</span>
          </button>
        </li>
      ))}
    </ul>
  </section>
  const daftarSearch = new URLSearchParams([...params].filter(([key]) => ['q', 'status', 'kategori'].includes(key))).toString()

  if (mapView) return <main id="konten-utama" tabIndex={-1} className="shell civic-map explorer-page">
    <header className="map-cover-header">
      <Link className="civic-round-link" to={{ pathname: '/aduan', search: daftarSearch }} aria-label="Buka Daftar Aduan"><AppIcon name="list" /></Link>
      <h1>Peta</h1>
      <AccountNav avatar />
    </header>
    <div className="map-cover">
      <ReportMap reports={filtered} selectedId={selected?.id} onSelect={select} />
      {profile?.role !== 'pemerintah' && <Link className="civic-map-action" to="/lapor"><AppIcon name="plus" /> Tambah laporan</Link>}
    </div>
    <div className="map-cover-location"><h2>Surabaya</h2><p><AppIcon name="pin" /> {filtered.length} dari {reports.length} laporan</p></div>
    <div className="explorer-status" role="group" aria-label="Saring laporan berdasarkan status">
      {(Object.keys(STATUSES) as Report['status'][]).map((key) => {
        const total = matching.filter((report) => report.status === key).length
        return <button type="button" key={key} data-status={key} aria-pressed={status === key}
          aria-label={`${MAP_STATUS_LABELS[key]}, ${total} laporan (${STATUSES[key].label})`}
          onClick={() => filter('status', status === key ? '' : key)}>
          <strong>{total}</strong><span>{MAP_STATUS_LABELS[key]}</span>
        </button>
      })}
    </div>
    <section className="map-tools map-cover-tools" aria-label="Pencarian dan filter">
      {search}
      <button className="map-filter-button" type="button" aria-controls="map-filters" aria-expanded={filterOpen}
        onClick={() => setFilterOpen(!filterOpen)}><AppIcon name="filter" /> Filter{category || status ? ' aktif' : ''}</button>
      <div className="map-filter-fields" id="map-filters" hidden={!filterOpen}>
        {categoryAndStatus}
        {needsReset && <button className="secondary-action" type="button" onClick={resetFilters}>Atur ulang filter</button>}
      </div>
    </section>
    <section className="map-stage explorer-stage" aria-label="Daftar aduan pada peta">
      <aside className="explorer-results" aria-label="Laporan di peta">
      {selected && <section ref={sheet} tabIndex={-1} data-report-id={selected.id} className="report-sheet" aria-label="Laporan terpilih">
        <div className="sheet-top">
          <span className="report-code code-chip">{selected.code}</span>
          <StatusBadge status={selected.status} />
          <button type="button" className="round-action sheet-close" aria-label="Tutup detail aduan"
            onClick={() => { setSelectedId(null); indexHeading.current?.focus() }}><AppIcon name="close" /></button>
        </div>
        <h2>{selected.title}</h2>
        <p className="report-location"><AppIcon name="pin" />{selected.location}</p>
        <ReportProgress status={selected.status} />
        <Link className="journal-action" to={`/laporan/${selected.id}`} state={{ mapSearch: params.toString() }}>
          Buka jurnal laporan <AppIcon name="arrow" />
        </Link>
      </section>}
      <section className="explorer-index" aria-label="Daftar hasil di peta">
        <div className="explorer-index-heading">
          <h2 ref={indexHeading} tabIndex={-1} aria-live="polite">{filtered.length} laporan di peta</h2>
          {!empty && <Link to={{ pathname: '/aduan', search: daftarSearch }}>Lihat daftar <AppIcon name="arrow" /></Link>}
        </div>
        {empty ? <div className="explorer-index-empty">
          <p>{needsReset ? 'Tidak ada hasil yang cocok.' : 'Belum ada laporan untuk ditampilkan.'}</p>
          {needsReset && <button className="secondary-action" type="button" onClick={resetFilters}>Atur ulang filter</button>}
        </div> : <ul>{filtered.slice(0, 5).map((report) => <li key={report.id}>
          <button type="button" onClick={() => select(report)} aria-pressed={report.id === selected?.id}>
            <span className="explorer-index-pin"><AppIcon name={STATUS_ICONS[report.status]} /></span>
            <span><strong>{report.title}</strong><small>{report.location} · {STATUSES[report.status].label}</small></span>
            <AppIcon name="chevron" />
          </button>
        </li>)}</ul>}
      </section>
      </aside>
    </section>
  </main>

  if (!staff) return <PublicActivity filterKey={JSON.stringify([feed, query, category, status])}
    reports={filtered} entries={entries} feed={feed} search={search}
    categoryAndStatus={categoryAndStatus} activeFilterCount={Number(Boolean(category)) + Number(Boolean(status))}
    hasFilters={needsReset} changeFilter={filter} reset={resetFilters} />

  return <main className="shell list-page">
    <div className="aduan-heading">
      <h1>Dashboard Pemerintah</h1>
      <p>Antrean laporan fasilitas umum.</p>
    </div>
    {counts}
    <section className="aduan-filters" aria-label="Filter laporan">
      <div className="aduan-search">{search}</div>
      {categoryAndStatus}
    </section>
    <label className="staff-order">Urutkan antrean
      <select value={prioritiseResidents ? 'warga' : ''} onChange={(event) => filter('urut', event.target.value)}>
        <option value="">Laporan terbaru</option>
        <option value="warga">Jumlah warga terbanyak</option>
      </select>
    </label>
    <div className="cards">{staffQueue.map((report) => <ReportCard key={report.id} report={report} />)}</div>
    {empty && <div className="empty">
      <h2>{needsReset ? 'Tidak ada hasil yang cocok' : 'Belum ada laporan untuk ditampilkan'}</h2>
      {needsReset && <button className="secondary-action" type="button" onClick={resetFilters}>Atur ulang filter</button>}
    </div>}
  </main>
}

function ReportDetail({ reports, entries }: { reports: Report[]; entries: Entry[] }) {
  const { id } = useParams()
  const { state, hash } = useLocation()
  const { profile } = useAuth()
  const report = reports.find((item) => item.id === id)
  const reportId = report?.id
  const activitySearch = typeof state?.activitySearch === 'string' ? state.activitySearch : ''
  const fromNews = new URLSearchParams(activitySearch).get('tab') === 'kabar'
  const [photos, setPhotos] = useState<{ reportId: string; urls: Record<string, string> } | null>(null)

  useEffect(() => {
    if (demoMode || !reportId) return
    let current = true
    void reportPhotos(reportId).then((urls) => {
      if (current) setPhotos({ reportId, urls })
    }, () => {})
    return () => { current = false }
  }, [reportId, entries])

  useEffect(() => {
    if (!reportId || !hash.startsWith('#entri-')) return
    const target = document.getElementById(hash.slice(1))
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'start' })
  }, [hash, reportId, entries])

  if (!report) return <Missing title="Laporan tidak ditemukan" />
  const staffStatus = profile?.role === 'pemerintah' ? nextStaffStatus(report.status) : undefined
  const journal = entries.filter((entry) => entry.reportId === id)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
  return (
    <main className="shell detail journal-page">
      {typeof state?.mapSearch === 'string'
        ? <Link className="secondary-action" to={{ pathname: '/', search: state.mapSearch }} state={{ selectedReportId: report.id }}>← Kembali ke peta</Link>
        : <Link className="secondary-action" to={{ pathname: '/aduan', search: activitySearch }}>
          {fromNews ? '← Kabar terbaru' : '← Daftar Aduan'}
        </Link>}
      {typeof state?.notice === 'string' && <p className="report-notice" role="status">{state.notice}</p>}
      <header className="detail-header">
        <div className="card-meta"><span className="report-code code-chip">{report.code}</span><StatusBadge status={report.status} /></div>
        <h1>{report.title}</h1>
        <p className="report-location"><AppIcon name="pin" />{report.location}</p>
        <p className="detail-meta">{report.category} · {report.residents} warga</p>
        <ReportProgress status={report.status} />
        {report.status !== 'diselesaikan' && profile?.role !== 'pemerintah' &&
          <Link className="journal-action" to={`/laporan/${report.id}/update`}>Tambahkan update kondisi <AppIcon name="arrow" /></Link>}
        {staffStatus && <Link className="journal-action" to={`/pemerintah/laporan/${report.id}`}>
          {staffStatus === 'proses' ? 'Mulai penanganan' : 'Selesaikan laporan'} <AppIcon name="arrow" />
        </Link>}
      </header>
      <h2>Jurnal Perkembangan</h2>
      <section className="journal journal-timeline" aria-label="Jurnal Perkembangan">
        {journal.map((entry) => <article key={entry.id} id={`entri-${entry.id}`} tabIndex={-1} className="card">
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

function UpdateRoute({ reports, onSaved, staff = false }: { reports: Report[]; onSaved: () => void; staff?: boolean }) {
  const { id } = useParams()
  const report = reports.find((item) => item.id === id)
  if (!report) return <Missing title="Laporan tidak ditemukan" />
  if (report.status === 'diselesaikan') return <Missing title="Laporan ini sudah diselesaikan" />
  const staffStatus = staff ? nextStaffStatus(report.status) : undefined
  return staffStatus
    ? <CreateReportPage key={report.id} existing={report} staffStatus={staffStatus} onSaved={onSaved} />
    : <CreateReportPage key={report.id} existing={report} onSaved={onSaved} />
}

function Missing({ title = 'Halaman tidak ditemukan' }: { title?: string }) {
  return <main className="shell empty"><h1>{title}</h1><Link className="secondary-action" to="/">Kembali ke Peta</Link></main>
}

function MobileNav() {
  const { pathname, search, state } = useLocation()
  const journal = pathname.startsWith('/laporan/')
  const activeSearch = journal && typeof state?.activitySearch === 'string' ? state.activitySearch : search
  const isNews = (pathname === '/aduan' || journal) && new URLSearchParams(activeSearch).get('tab') === 'kabar'
  const accountCurrent = ['/saya', '/kontribusi-saya', '/profil', '/faq', '/login', '/register', '/keluar', '/keamanan-akun', '/admin'].includes(pathname)
    || pathname.startsWith('/pemerintah')
  return <nav className="mobile-nav" aria-label="Navigasi aplikasi">
    <NavLink end to="/"><AppIcon name="map" /> Peta</NavLink>
    <Link aria-current={(pathname === '/aduan' || journal) && !isNews ? 'page' : undefined}
      to="/aduan"><AppIcon name="list" /> Aduan</Link>
    <Link aria-current={isNews ? 'page' : undefined} to="/aduan?tab=kabar"><AppIcon name="news" /> Kabar</Link>
    <Link aria-current={accountCurrent ? 'page' : undefined} to="/saya">
      <AppIcon name="account" /> Saya
    </Link>
  </nav>
}

export default function App() {
  const { pathname } = useLocation()
  const publicLanding = pathname === '/' || pathname === '/aduan'
  const confirmingLogout = pathname === '/keluar'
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
    if (failed) return <main id={publicLanding ? 'konten-utama' : undefined} tabIndex={-1} className="shell empty" role="alert">
      <h1>Aduan belum dapat dimuat</h1>
      <p>Periksa koneksi lalu coba lagi.</p>
      <button type="button" className="secondary-action" onClick={retry}>Coba Lagi</button>
    </main>
    return data ? render(data) : <main id={publicLanding ? 'konten-utama' : undefined} tabIndex={-1} className="shell empty" role="status">Memuat laporan…</main>
  }

  return (
    <>
      {publicLanding && <a className="skip-content" href="#konten-utama">Lewati ke konten utama</a>}
      {!confirmingLogout && (!publicLanding || !data) && <header className="site-header"><div className="shell navbar">
        <Link className="brand" to="/"><img src={`${import.meta.env.BASE_URL}branding/lapor-pak-logo.webp`} alt="" width="44" height="44" /> Lapor Pak</Link>
        <nav aria-label="Navigasi utama">
          <NavLink end to="/">Peta</NavLink>
          <NavLink to="/aduan">Daftar Aduan</NavLink>
          <AccountNav />
        </nav>
      </div></header>}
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
        <Route path="/saya" element={<MyAccountPage />} />
        <Route path="/faq" element={<HelpPage />} />
        <Route path="/profil" element={<RequireRole><ProfilePage /></RequireRole>} />
        <Route path="/keamanan-akun" element={<RequireRole><AccountSecurityPage /></RequireRole>} />
        <Route path="/admin" element={<RequireRole><AdminAccountsPage /></RequireRole>} />
        <Route path="/kontribusi-saya" element={<RequireRole role="masyarakat"><ContributionsPage onChanged={refreshReports} /></RequireRole>} />
        <Route path="/pemerintah" element={<RequireRole role="pemerintah">
          {publicPage((result) => <PublicView {...result} staff mapView={false} />)}
        </RequireRole>} />
        <Route path="/pemerintah/laporan/:id" element={<RequireRole role="pemerintah">
          {publicPage((result) => <UpdateRoute reports={result.reports} onSaved={refreshReports} staff />)}
        </RequireRole>} />
        <Route path="*" element={<Missing />} />
      </Routes>
      {!confirmingLogout && <MobileNav />}
    </>
  )
}
