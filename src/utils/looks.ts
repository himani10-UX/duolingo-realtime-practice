import type { Map } from 'maplibre-gl'

export type Look = {
  land: string; water: string; park: string
  road: string; roadEdge: string; roadSize: number
  small?: string // small streets, left out when missing
  fewRoads?: boolean // only the biggest roads show from far away
  text: string; halo: string
}

// "Only what matters": the normal map.
export const DAY: Look = {
    land: '#f3e6c9', water: '#a5dcf5', park: '#cfe5b4', road: '#ffffff', roadEdge: '#dcc99f', roadSize: 1.5, text: '#6d675b', halo: '#fbf4e4', fewRoads: true,
  }

// "Night quest": the map in dark mode.
export const NIGHT: Look = {
    land: '#4b2d86', water: '#3a76c9', park: '#4c5f94', road: '#8a68c9', roadEdge: '#3c2170', roadSize: 1.4, small: '#5f3f9f', fewRoads: true, text: '#e4d6ff', halo: '#3c2170',
  }

const MAIN = ['highway_major_inner', 'highway_motorway_inner', 'highway_motorway_bridge_inner', 'tunnel_motorway_inner', 'highway_major_subtle', 'highway_motorway_subtle']
const EDGES = ['highway_major_casing', 'highway_motorway_casing', 'highway_motorway_bridge_casing', 'tunnel_motorway_casing']

// Paints the map in one look. It can be called again at any time to change the look.
export function paint(map: Map, look: Look) {
  // Far away it is always the bright green globe, which turns into this look as you come closer.
  map.setPaintProperty('background', 'background-color', ['interpolate', ['linear'], ['zoom'], 2, '#89e219', 8, look.land])
  map.setPaintProperty('water', 'fill-color', ['interpolate', ['linear'], ['zoom'], 2, '#61b800', 4, '#84d8ff', 8, look.water])
  map.setPaintProperty('waterway', 'line-color', look.water)
  map.setPaintProperty('park', 'fill-color', look.park)
  map.setPaintProperty('landcover_wood', 'fill-color', look.park)

  const wide = (from: number, to: number) => ['interpolate', ['exponential', 1.3], ['zoom'], 10, from * look.roadSize, 20, to * look.roadSize] as never
  for (const id of MAIN) map.setPaintProperty(id, 'line-color', look.road)
  for (const id of EDGES) map.setPaintProperty(id, 'line-color', look.roadEdge)
  map.setPaintProperty('highway_major_inner', 'line-width', wide(1.6, 20))
  map.setPaintProperty('highway_major_casing', 'line-width', wide(2.6, 23))
  const biggest = ['step', ['zoom'], ['match', ['get', 'class'], ['primary', 'trunk'], 1, 0], 12.8, 1] as never
  for (const id of ['highway_major_inner', 'highway_major_casing']) map.setPaintProperty(id, 'line-opacity', look.fewRoads ? biggest : 1)

  const show = (id: string, on: boolean) => map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none')
  for (const { id, type } of map.getStyle().layers) {
    // Borders, railway lines and buildings are left out, because nobody needs them to find a place.
    if (/^(boundary|railway|landuse|aeroway|building|highway-shield|road_shield|highway_path)/.test(id)) show(id, false)
    if (type !== 'symbol') continue
    map.setPaintProperty(id, 'text-color', look.text)
    map.setPaintProperty(id, 'text-halo-color', look.halo)
    map.setPaintProperty(id, 'text-halo-width', 1.5)
  }
  for (const id of ['highway_minor', 'highway-name-minor', 'highway-name-path']) show(id, !!look.small)
  if (look.small) map.setPaintProperty('highway_minor', 'line-color', look.small)
}
