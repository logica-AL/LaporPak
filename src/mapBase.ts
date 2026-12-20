import { map, tileLayer } from 'leaflet'

export function createCityMapWithTiles(container: HTMLElement, center: [number, number] = [-7.2756, 112.755], zoom = 13) {
  const cityMap = map(container, { scrollWheelZoom: false }).setView(center, zoom)
  const tiles = tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19,
  }).addTo(cityMap)
  return { map: cityMap, tiles }
}

export function createCityMap(...options: Parameters<typeof createCityMapWithTiles>) {
  return createCityMapWithTiles(...options).map
}
