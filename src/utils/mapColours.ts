import type { Map } from 'maplibre-gl'
import { type Look, paint } from './looks'

// The only places the map names itself: big ones people use to find their way.
const LANDMARKS = ['park', 'stadium', 'museum', 'attraction', 'monument', 'castle', 'zoo']

// Turns the plain Positron map into ours: Duolingo colours, plus the names of places.
export function styleMap(map: Map, look: Look) {
  map.setProjection({ type: 'globe' })

  // A clean, bright globe that fades to a quiet city map, so our pins stand out.
  const layers = map.getStyle().layers
  for (const { id, minzoom = 0, maxzoom = 24 } of layers) {
    if (id !== 'background' && id !== 'water') map.setLayerZoomRange(id, Math.max(minzoom, Math.min(3, maxzoom)), maxzoom)
  }
  // The sea is drawn twice from far away. The top one sits slightly lower, which gives the land a thick edge.
  map.addLayer({
    id: 'sea', type: 'fill', source: 'openmaptiles', 'source-layer': 'water', maxzoom: 5,
    paint: { 'fill-color': '#84d8ff', 'fill-translate': [0, 5], 'fill-translate-anchor': 'viewport', 'fill-antialias': false },
  }, layers[layers.findIndex(({ id }) => id === 'water') + 1]?.id)
  map.setPaintProperty('landcover_wood', 'fill-opacity', ['interpolate', ['linear'], ['zoom'], 6, 0, 10, 0.6])

  // Names of stations and landmarks. Shops, schools and other cafés are left out, so our pins are easy to find.
  const addNames = (id: string, minzoom: number, filter: unknown[], icon: unknown) =>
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
    })
  const kind = ['get', 'class']
  addNames('names-landmarks', 14, ['in', kind, ['literal', LANDMARKS]], ['coalesce', ['image', kind], ['image', 'dot_11']])
  addNames('names-stations', 13, ['==', kind, 'railway'], 'railway_metro_11')

  paint(map, look)

  // The icons load a moment after the map, so wait for them.
  const whenReady = () => {
    if (!map.listImages().length) return
    map.off('styledata', whenReady)
    greyIcons(map)
  }
  map.on('styledata', whenReady)
  whenReady()
}

// The small icons next to the names come in colour, so turn them grey too.
function greyIcons(map: Map) {
  for (const id of map.listImages()) {
    const image = map.getImage(id)
    if (!image?.data || image.sdf) continue
    const { width, height } = image.data
    const pixels = new Uint8Array(image.data.data)
    for (let i = 0; i < pixels.length; i += 4) {
      const grey = pixels[i] * 0.3 + pixels[i + 1] * 0.59 + pixels[i + 2] * 0.11
      // Lighter than a plain grey copy, so they stay in the background.
      pixels.fill(Math.min(255, grey * 0.7 + 60), i, i + 3)
    }
    map.updateImage(id, { width, height, data: pixels })
  }
}
