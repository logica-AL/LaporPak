import { useEffect, useRef, useState } from 'react'
import { createCityMap } from './mapBase'
import type { Coordinates } from './reportWrite'

const cityCenter: Coordinates = { latitude: -7.2756, longitude: 112.755 }

export default function LocationPicker({ previous, onSelect }: {
  previous: Coordinates | null
  onSelect: (point: Coordinates) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const [point, setPoint] = useState(previous ?? cityCenter)

  useEffect(() => {
    if (!container.current) return
    const center = previous ?? cityCenter
    const map = createCityMap(container.current, [center.latitude, center.longitude], previous ? 16 : 13)
    map.on('moveend', () => {
      const { lat, lng } = map.getCenter().wrap()
      setPoint({ latitude: lat, longitude: lng })
    })
    const observer = new ResizeObserver(() => map.invalidateSize())
    observer.observe(container.current)
    return () => {
      observer.disconnect()
      map.remove()
    }
  }, [previous])

  return <>
    <p>Geser peta hingga penanda tengah tepat pada lokasi kerusakan.</p>
    <div className="pin-picker">
      <div ref={container} className="map-canvas" role="region" aria-label="Peta pilih lokasi aduan" />
      <span className="fixed-pin" aria-hidden="true" />
    </div>
    <p className="small" aria-live="polite">Koordinat: {point.latitude.toFixed(6)}, {point.longitude.toFixed(6)}</p>
    <button className="primary-action" type="button" onClick={() => onSelect(point)}>Pilih Lokasi Ini</button>
  </>
}
