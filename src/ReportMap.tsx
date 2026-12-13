import { useEffect, useRef } from 'react'
import { circleMarker, layerGroup, map, tileLayer, type LayerGroup, type Map } from 'leaflet'
import { STATUSES, type Report } from './reports'

export default function ReportMap({ reports, onSelect }: {
  reports: Report[]
  onSelect: (report: Report) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const activeMap = useRef<Map | null>(null)
  const markers = useRef<LayerGroup | null>(null)

  useEffect(() => {
    if (!container.current) return
    const instance = map(container.current, { scrollWheelZoom: false })
      .setView([-7.2756, 112.755], 13)
    tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(instance)
    markers.current = layerGroup().addTo(instance)
    activeMap.current = instance
    const resize = new ResizeObserver(() => instance.invalidateSize())
    resize.observe(container.current)
    return () => {
      resize.disconnect()
      instance.remove()
      activeMap.current = null
      markers.current = null
    }
  }, [])

  useEffect(() => {
    const layer = markers.current
    if (!layer) return
    layer.clearLayers()
    for (const report of reports) {
      const status = STATUSES[report.status]
      const label = document.createElement('span')
      label.textContent = `${report.code} · ${status.label}`
      circleMarker([report.latitude, report.longitude], {
        radius: 9, color: '#fff', weight: 3, fillColor: status.pin, fillOpacity: 1,
      }).addTo(layer).bindTooltip(label).on('click', () => onSelect(report))
    }
    if (reports.length) {
      activeMap.current?.fitBounds(
        reports.map(({ latitude, longitude }) => [latitude, longitude]),
        { padding: [40, 40], maxZoom: 15 },
      )
    }
  }, [reports, onSelect])

  return <div ref={container} className="map-canvas" role="region" aria-label="Peta titik laporan" />
}
