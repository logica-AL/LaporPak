import { useEffect, useRef, useState, type RefObject } from 'react'
import { divIcon, layerGroup, marker, type LayerGroup, type Map as LeafletMap, type Marker } from 'leaflet'
import AppIcon from './AppIcon'
import { STATUSES, type Report } from './reports'
import { createCityMapWithTiles } from './mapBase'

function centerReports(mapRef: RefObject<LeafletMap | null>, reports: Report[]) {
  const map = mapRef.current
  if (!map) return
  if (reports.length) {
    map.fitBounds(reports.map(({ latitude, longitude }) => [latitude, longitude]),
      { padding: [45, 45], maxZoom: 15, animate: false })
  } else {
    map.setView([-7.2756, 112.755], 13, { animate: false })
  }
}

export default function ReportMap({ reports, selectedId, onSelect }: {
  reports: Report[]
  selectedId?: string
  onSelect: (report: Report) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const activeMap = useRef<LeafletMap | null>(null)
  const markers = useRef<LayerGroup | null>(null)
  const markerNodes = useRef(new Map<string, Marker>())
  const [mapUnavailable, setMapUnavailable] = useState(false)

  useEffect(() => {
    if (!container.current) return
    const { map, tiles } = createCityMapWithTiles(container.current)
    markers.current = layerGroup().addTo(map)
    activeMap.current = map
    const tileError = () => setMapUnavailable(true)
    const tileReady = () => setMapUnavailable(false)
    tiles.on('tileerror', tileError).on('tileload', tileReady)
    const resize = new ResizeObserver(() => map.invalidateSize())
    resize.observe(container.current)
    return () => {
      resize.disconnect()
      tiles.off('tileerror', tileError).off('tileload', tileReady)
      map.remove()
      activeMap.current = null
      markers.current = null
    }
  }, [])

  useEffect(() => {
    const layer = markers.current
    if (!layer) return
    layer.clearLayers()
    markerNodes.current.clear()
    for (const report of reports) {
      const status = STATUSES[report.status]
      const badge = document.createElement('span')
      badge.className = 'report-pin-badge'
      badge.style.setProperty('--pin-status', status.pin)
      const label = document.createElement('span')
      label.textContent = `${report.code} · ${status.label}`
      const point = marker([report.latitude, report.longitude], {
        icon: divIcon({ className: 'report-pin', html: badge, iconSize: [44, 44] }),
      }).addTo(layer).bindTooltip(label, { direction: 'top', offset: [0, -16] })
      point.on('click', () => onSelect(report))
      const element = point.getElement()
      element?.setAttribute('aria-label', `${report.code} · ${report.title} · ${status.label}`)
      element?.addEventListener('keydown', (event) => {
        if (event.key !== ' ') return
        event.preventDefault()
        event.stopPropagation()
        onSelect(report)
      })
      markerNodes.current.set(report.id, point)
    }
    centerReports(activeMap, reports)
  }, [reports, onSelect])

  useEffect(() => {
    for (const [id, point] of markerNodes.current) {
      const selected = id === selectedId
      const element = point.getElement()
      element?.classList.toggle('report-pin-active', selected)
      element?.setAttribute('aria-pressed', String(selected))
      point.setZIndexOffset(selected ? 1000 : 0)
    }
    const point = selectedId ? markerNodes.current.get(selectedId) : undefined
    if (point) activeMap.current?.panInside(point.getLatLng(), { padding: [45, 45], animate: false })
  }, [selectedId, reports])

  return <div className="report-map">
    <div ref={container} className="map-canvas" role="region" aria-label="Peta titik laporan" />
    <button className="round-action recenter-map" type="button" aria-label="Pusatkan peta"
      onClick={() => centerReports(activeMap, reports)}><AppIcon name="locate" /></button>
    {mapUnavailable && <p className="map-fallback" role="status">Peta dasar belum tersedia. Titik laporan tetap bisa dipilih.</p>}
  </div>
}
