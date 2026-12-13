import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Route, Routes, useParams, useSearchParams } from 'react-router-dom'
import ReportMap from './ReportMap'
import { demoData, demoMode, loadPublicData, type PublicData } from './publicData'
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

function PublicView({ reports, entries, mapView }: { reports: Report[]; entries: Entry[]; mapView: boolean }) {
  const [params, setParams] = useSearchParams()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const query = params.get('q') ?? ''
  const category = params.get('kategori') ?? ''
  const status = params.get('status') ?? ''
  const feed = !mapView && params.get('tab') === 'kabar'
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
      <div className="page-heading">
        <h1>{mapView ? 'Peta laporan' : 'Aduan publik'}</h1>
        <p>{mapView ? 'Lihat lokasi dan perkembangan laporan fasilitas umum.' : 'Cari laporan fasilitas umum dan baca perkembangan terbaru.'}</p>
      </div>
      {mapView && <div className="counts" aria-label="Jumlah laporan per status">
        {Object.entries(STATUSES).map(([key, info]) => (
          <div key={key} className="count">
            <strong>{reports.filter((report) => report.status === key).length}</strong>
            <span><i style={{ background: info.pin }} />{info.label}</span>
          </div>
        ))}
      </div>}
      {!mapView && <nav className="tabs" aria-label="Tampilan aduan">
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
  const report = reports.find((item) => item.id === id)
  if (!report) return <Missing title="Laporan tidak ditemukan" />
  const journal = entries.filter((entry) => entry.reportId === id)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
  return (
    <main className="shell detail">
      <Link className="text-link" to="/aduan">← Daftar Aduan</Link>
      <div className="page-heading">
        <div className="card-meta"><span className="report-code">{report.code}</span><StatusBadge status={report.status} /></div>
        <h1>{report.title}</h1>
        <p>{report.location} · {report.residents} warga</p>
      </div>
      <h2>Jurnal Perkembangan</h2>
      <section className="journal" aria-label="Jurnal Perkembangan">
        {journal.map((entry) => <article key={entry.id} className="card">
          <p className="small">{ENTRY_LABELS[entry.type]} · {formatDate.format(new Date(entry.createdAt))} WIB</p>
          <h3>{entry.author}</h3><p>{entry.note}</p>
        </article>)}
        {!journal.length && <p>Belum ada entri jurnal.</p>}
      </section>
    </main>
  )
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

  return (
    <>
      <header className="site-header"><div className="shell navbar">
        <Link className="brand" to="/">Lapor Pak</Link>
        <nav aria-label="Navigasi utama">
          <NavLink end to="/">Peta</NavLink>
          <NavLink to="/aduan">Daftar Aduan</NavLink>
        </nav>
      </div></header>
      {demoMode && <div className="shell"><div className="notice">Pratinjau lokal · data contoh</div></div>}
      {failed && <main className="shell empty" role="alert">
        <h1>Aduan belum dapat dimuat</h1>
        <p>Periksa koneksi lalu coba lagi.</p>
        <button type="button" className="text-link" onClick={retry}>Coba Lagi</button>
      </main>}
      {!failed && !data && <main className="shell empty" role="status">Memuat laporan…</main>}
      {data && <Routes>
        <Route path="/" element={<PublicView {...data} mapView />} />
        <Route path="/aduan" element={<PublicView {...data} mapView={false} />} />
        <Route path="/laporan/:id" element={<ReportDetail {...data} />} />
        <Route path="*" element={<Missing />} />
      </Routes>}
    </>
  )
}
