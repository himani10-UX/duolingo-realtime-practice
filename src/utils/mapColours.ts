import type { Map } from 'maplibre-gl'

const FOOD = ['cafe', 'restaurant', 'fast_food', 'bar', 'beer', 'bakery', 'ice_cream']
const TRANSPORT = ['railway', 'bus', 'aerialway', 'ferry', 'entrance']

// Turns the plain Positron map into ours: Duolingo colours, plus the names of places.
export function styleMap(map: Map) {
  map.setProjection({ type: 'globe' })

  // A clean, bright globe that fades to a quiet city map, so our pins stand out.
  const layers = map.getStyle().layers
  for (const { id, minzoom = 0, maxzoom = 24 } of layers) {
    if (id !== 'background' && id !== 'water') map.setLayerZoomRange(id, Math.max(minzoom, Math.min(3, maxzoom)), maxzoom)
  }
  map.setPaintProperty('background', 'background-color', ['interpolate', ['linear'], ['zoom'], 2, '#89e219', 8, '#f7f7f7'])
  // The sea is drawn twice from far away. The top one sits slightly lower, which gives the land a thick edge.
  map.setPaintProperty('water', 'fill-color', ['interpolate', ['linear'], ['zoom'], 2, '#61b800', 4, '#84d8ff', 8, '#c8ecff'])
  map.addLayer({
    id: 'sea', type: 'fill', source: 'openmaptiles', 'source-layer': 'water', maxzoom: 5,
    paint: { 'fill-color': '#84d8ff', 'fill-translate': [0, 5], 'fill-translate-anchor': 'viewport', 'fill-antialias': false },
  }, layers[layers.findIndex(({ id }) => id === 'water') + 1]?.id)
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
