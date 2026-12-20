import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AccountNav } from './AccountPages'
import AppIcon from './AppIcon'
import { reportPhotoPreviews } from './reportWrite'
import { ENTRY_LABELS, formatDate, STATUSES, type Entry, type Report } from './reports'

const categoryIcons = { Jalan: 'road', 'Fasilitas Umum': 'building', Lainnya: 'list' } as const
const PAGE_SIZE = 8
const jakartaDay = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'Asia/Jakarta' })

export function PublicActivity({ reports, entries, feed, search, categoryAndStatus, activeFilterCount, hasFilters, filterKey, changeFilter, reset }: {
  reports: Report[]
  entries: Entry[]
  feed: boolean
  search: ReactNode
  categoryAndStatus: ReactNode
  activeFilterCount: number
  hasFilters: boolean
  filterKey: string
  changeFilter: (name: string, value: string) => void
  reset: () => void
}) {
  const [pagination, setPagination] = useState({ filterKey, offset: 0 })
  const [photos, setPhotos] = useState<Record<string, string>>({})
  const [filtersOpen, setFiltersOpen] = useState(false)
  const { search: activitySearch } = useLocation()
  const heading = useRef<HTMLHeadingElement>(null)
  const sort = new URLSearchParams(activitySearch).get('urut') === 'warga' ? 'warga' : ''
  const filterCount = activeFilterCount + Number(!feed && Boolean(sort))
  const reportById = useMemo(() => new Map(reports.map((report) => [report.id, report])), [reports])
  const rows = useMemo(() => {
    if (feed) return entries.filter((entry) => reportById.has(entry.reportId))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map((entry) => ({ report: reportById.get(entry.reportId)!, entry }))

    const latest = new Map<string, Entry>()
    const created = new Map<string, number>()
    for (const entry of entries) {
      const prior = latest.get(entry.reportId)
      const time = Date.parse(entry.createdAt)
      if (!prior || time > Date.parse(prior.createdAt)) latest.set(entry.reportId, entry)
      if (entry.type === 'laporan_awal') created.set(entry.reportId, time)
    }
    return [...reports].sort((a, b) => (sort === 'warga' ? b.residents - a.residents : 0)
      || (created.get(b.id) ?? 0) - (created.get(a.id) ?? 0)
      || b.code.localeCompare(a.code, 'id', { numeric: true }))
      .map((report) => ({ report, entry: latest.get(report.id) }))
  }, [entries, feed, reportById, reports, sort])
  const pageKey = `${filterKey}:${sort}`
  const offset = pagination.filterKey === pageKey ? pagination.offset : 0
  const start = Math.min(offset, Math.max(0, Math.ceil(rows.length / PAGE_SIZE) - 1) * PAGE_SIZE)
  const visible = useMemo(() => rows.slice(start, start + PAGE_SIZE), [rows, start])

  useEffect(() => {
    const requested = new Map<string, Set<string>>()
    for (const { report, entry } of visible) {
      if (!entry) continue
      const ids = requested.get(report.id) ?? new Set<string>()
      ids.add(entry.id)
      requested.set(report.id, ids)
    }
    if (!requested.size) return
    let current = true
    void reportPhotoPreviews(requested).then((urls) => {
      if (current) setPhotos(urls)
    }).catch(() => {})
    return () => { current = false }
  }, [visible])

  function turnPage(offset: number) {
    setPagination({ filterKey: pageKey, offset })
    heading.current?.focus()
  }

  return <main id="konten-utama" tabIndex={-1} className="shell civic-page">
    <header className="activity-masthead">
      <AccountNav avatar />
      <div><h1>{feed ? 'Kabar terbaru' : 'Daftar aduan'}</h1><p><Link to="/" aria-label="Buka Peta Surabaya">Surabaya</Link></p></div>
      <button type="button" className="activity-switch" aria-label={feed ? 'Buka Aduan' : 'Buka Kabar'}
        onClick={() => { setFiltersOpen(false); changeFilter('tab', feed ? '' : 'kabar') }}>
        <AppIcon name={feed ? 'list' : 'news'} /><span>{feed ? 'Aduan' : 'Kabar'}</span>
      </button>
    </header>
    <section className="activity-search" aria-label="Cari dan saring laporan">
      <div className="activity-search-bar">
        {search}
        <button type="button" className="map-filter-button" aria-controls="activity-filters" aria-expanded={filtersOpen}
          aria-label={filterCount ? `Filter, ${filterCount} pilihan aktif` : 'Filter'}
          onClick={() => setFiltersOpen((open) => !open)}>
          <AppIcon name="filter" /> Filter{filterCount > 0 && <span className="activity-filter-count" aria-hidden="true">{filterCount}</span>}
        </button>
      </div>
      <div id="activity-filters" className="activity-filters" hidden={!filtersOpen}>
        {categoryAndStatus}
        {!feed && <label>Urutan<select value={sort} onChange={(event) => changeFilter('urut', event.target.value)}>
          <option value="">Terbaru</option><option value="warga">Warga terbanyak</option>
        </select></label>}
        {(hasFilters || filterCount > 0) && <button className="civic-clear" type="button" onClick={reset}>Atur ulang</button>}
        <button className="activity-filter-done" type="button" onClick={() => {
          setFiltersOpen(false)
          heading.current?.focus()
        }}>Lihat {rows.length} hasil</button>
      </div>
    </section>
    <section className="civic-results" aria-label={feed ? 'Kabar aduan' : 'Hasil pencarian aduan'}>
      <div className="civic-results-heading">
        <h2 ref={heading} tabIndex={-1} aria-live="polite">{rows.length} {feed ? 'pembaruan' : 'aduan'}</h2>
      </div>
      {visible.length ? <ul className={feed ? 'civic-feed' : 'civic-reports'}>
        {visible.map(({ report, entry }, index) => {
          const featured = index === 0 && start === 0
          const day = feed && entry ? jakartaDay.format(new Date(entry.createdAt)) : ''
          const previous = index > 0 ? visible[index - 1]?.entry : undefined
          return <li key={feed ? entry?.id : report.id} className={featured ? 'activity-feature' : undefined}>
            {day && (!previous || day !== jakartaDay.format(new Date(previous.createdAt))) && <p className="civic-day">{day}</p>}
            {feed && entry ? <NewsItem report={report} entry={entry} featured={featured}
              photo={photos[entry.id]} activitySearch={activitySearch} />
              : <ReportItem report={report} featured={featured} photo={entry ? photos[entry.id] : undefined} activitySearch={activitySearch} />}
          </li>
        })}
      </ul> : <div className="empty civic-empty">
        <h3>{hasFilters ? 'Tidak ada hasil yang cocok' : feed ? 'Belum ada kabar terbaru' : 'Belum ada laporan untuk ditampilkan'}</h3>
        {hasFilters && <p>Coba kata kunci atau pilihan filter lain.</p>}
      </div>}
      {rows.length > PAGE_SIZE && <nav className="civic-pagination" aria-label="Halaman hasil">
        <button type="button" className="secondary-action" disabled={start === 0}
          onClick={() => turnPage(start - PAGE_SIZE)}>Sebelumnya</button>
        <span>{start + 1}–{Math.min(start + PAGE_SIZE, rows.length)} dari {rows.length}</span>
        <button type="button" className="secondary-action" disabled={start + PAGE_SIZE >= rows.length}
          onClick={() => turnPage(start + PAGE_SIZE)}>Berikutnya</button>
      </nav>}
    </section>
  </main>
}

function EvidencePhoto({ photo, category }: { photo?: string; category: string }) {
  const [failed, setFailed] = useState('')
  const icon = categoryIcons[category as keyof typeof categoryIcons] ?? 'pin'
  return <span className="civic-photo" aria-hidden="true">
    <AppIcon name={icon} />
    {photo && photo !== failed && <img src={photo} alt="" onError={() => setFailed(photo)} decoding="async" loading="lazy" />}
  </span>
}

function ReportItem({ report, photo, activitySearch, featured }: { report: Report; photo?: string; activitySearch: string; featured: boolean }) {
  return <article>
    <Link className={featured ? 'civic-report featured-report' : 'civic-report'}
      to={`/laporan/${report.id}`} state={{ activitySearch }} aria-label={`Buka jurnal ${report.code}: ${report.title}`}>
      <EvidencePhoto photo={photo} category={report.category} />
      <div className="civic-report-copy">
        <div className="civic-report-identity"><span className={`status ${report.status}`}>{STATUSES[report.status].label}</span>
          <span className="report-code">{report.code}</span></div>
        <h3>{report.title}</h3>
        <p><AppIcon name="pin" />{report.location}</p>
        <p className="civic-report-meta">{report.category} · {report.residents} warga</p>
        {featured && <span className="featured-report-cta">Buka jurnal <AppIcon name="arrow" /></span>}
      </div>
      {!featured && <span className="civic-open"><AppIcon name="arrow" /></span>}
    </Link>
  </article>
}

function NewsItem({ report, entry, featured, photo, activitySearch }: {
  report: Report; entry: Entry; featured: boolean; photo?: string; activitySearch: string
}) {
  return <article className={featured ? 'civic-news-feature' : 'civic-news-row'}>
    <Link to={{ pathname: `/laporan/${report.id}`, hash: `entri-${entry.id}` }} state={{ activitySearch }}
      className="civic-news-link" aria-label={`Buka jurnal ${report.code}: ${report.title}, ${ENTRY_LABELS[entry.type]}`}>
      <EvidencePhoto photo={photo} category={report.category} />
      <div className="civic-news-copy">
        <p className={`civic-entry-label ${entry.type}`}>{ENTRY_LABELS[entry.type]}</p>
        <h3>{report.title}</h3>
        <p className="civic-news-note">{entry.note}</p>
        <div className="civic-news-meta">
          <span>{entry.author}</span>
          <time dateTime={entry.createdAt}>{formatDate.format(new Date(entry.createdAt))} WIB</time>
        </div>
      </div>
      <span className="civic-open"><AppIcon name="arrow" /></span>
    </Link>
  </article>
}
