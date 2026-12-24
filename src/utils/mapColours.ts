import type { Map } from 'maplibre-gl'

const FOOD = ['cafe', 'restaurant', 'fast_food', 'bar', 'beer', 'bakery', 'ice_cream']
const TRANSPORT = ['railway', 'bus', 'aerialway', 'ferry', 'entrance']

// Turns the plain Positron map into ours: Duolingo colours, plus the names of places.
export function styleMap(map: Map) {
  map.setProjection({ type: 'globe' })

  // A bright globe that fades to a quiet city map, so our pins stand out.
  map.setPaintProperty('background', 'background-color', ['interpolate', ['linear'], ['zoom'], 2, '#8ee000', 8, '#f7f7f7'])
  map.setPaintProperty('water', 'fill-color', ['interpolate', ['linear'], ['zoom'], 2, '#84d8ff', 8, '#c8ecff'])
  map.setPaintProperty('park', 'fill-color', '#c9f2a5')
  map.setPaintProperty('landcover_wood', 'fill-color', '#d7f5bd')
  map.setPaintProperty('landcover_wood', 'fill-opacity', ['interpolate', ['linear'], ['zoom'], 6, 0, 10, 0.6])
  map.setPaintProperty('landuse_residential', 'fill-color', '#f2f2f2')
  map.setPaintProperty('building', 'fill-color', '#ececec')

  // Names of cafés, buildings and stations. The map hides any that would overlap.
  const addNames = (id: string, minzoom: number, colour: string, filter: unknown[], icon: unknown) =>
    map.addLayer({
      id, type: 'symbol', source: 'openmaptiles', 'source-layer': 'poi', minzoom,
      filter: ['all', ['has', 'name'], filter] as never,
      layout: {
        'icon-image': icon as never,
        'icon-size': 0.9,
        'text-field': ['coalesce', ['get', 'name_en'], ['get', 'name']],
        'text-font': ['Noto Sans Regular'],
        'text-size': 12,
        'text-max-width': 8,
        'text-anchor': 'top',
        'text-offset': [0, 0.7],
        'text-optional': false,
        'symbol-sort-key': ['get', 'rank'],
      },
      paint: { 'text-color': colour, 'text-halo-color': '#fff', 'text-halo-width': 1.5 },
    })
  const kind = ['get', 'class']
  addNames('names-buildings', 14.5, '#5f5f5f', ['!', ['in', kind, ['literal', [...FOOD, ...TRANSPORT]]]], ['coalesce', ['image', kind], ['image', 'dot_11']])
  addNames('names-stations', 13, '#5a4fcf', ['==', kind, 'railway'], 'railway_metro_11')
  addNames('names-food', 14, '#a85800', ['in', kind, ['literal', FOOD]], ['coalesce', ['image', kind], ['image', 'restaurant']])
}
