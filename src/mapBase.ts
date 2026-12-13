import { map, tileLayer } from 'leaflet'

export function createCityMap(container: HTMLElement, center: [number, number] = [-7.2756, 112.755], zoom = 13) {
  const cityMap = map(container, { scrollWheelZoom: false }).setView(center, zoom)
  tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  }).addTo(cityMap)
  return cityMap
}
