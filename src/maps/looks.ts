import type { Map } from 'maplibre-gl'
import { DAY, type Look, NIGHT } from '../utils/looks'

export type Idea = Look & { id: string; name: string; idea: string; good: string; careful: string; building?: string }

// Numbers 1 and 4 are in the app. The other two are kept here for comparing.
export const ideas: Idea[] = [
  {
    id: 'calm', name: '1. Only what matters', idea: 'Main roads, parks and lakes. No buildings and no small streets.',
    good: 'The calmest one. Pins are the first thing you see.', careful: 'Less help for the last few steps to a place.',
    ...DAY,
  },
  {
    id: 'world', name: '2. Little green world', idea: 'The same green land and blue water as the globe.',
    good: 'Feels most like Duolingo. The globe and the map become one world.', careful: 'Green meet-up pins stand out a little less.',
    land: '#c5ec95', water: '#6fd0fb', park: '#a3dc68', road: '#ffffff', roadEdge: '#a2d06c', roadSize: 1.7, small: '#dcf5bd', text: '#4a6b26', halo: '#e6f8d0',
  },
  {
    id: 'toy', name: '3. Toy city', idea: 'Tilted, with chunky buildings you can move around.',
    good: 'The most playful, and it feels like a real place.', careful: 'Heavier for older phones. Tall buildings can feel busy.',
    land: '#dfe7f3', water: '#84d8ff', park: '#b5e48c', road: '#ffffff', roadEdge: '#bccbe0', roadSize: 1.3, small: '#f3f7fc', building: '#b9cbe6', text: '#51627c', halo: '#eef3fa',
  },
  {
    id: 'night', name: '4. Night quest', idea: 'Deep purple, like the top of the Quests screen.',
    good: 'The strongest contrast. White cards and bright pins glow.', careful: 'Darker than the rest of the app, and harder to see in sunlight.',
    ...NIGHT,
  },
]

// Buildings that stand up, for the toy city.
export function addBuildings(map: Map, colour: string) {
  map.setLight({ anchor: 'viewport', color: '#ffffff', intensity: 0.22 })
  map.addLayer({
    id: 'toy-buildings', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 13.5,
    paint: {
      'fill-extrusion-color': colour, 'fill-extrusion-opacity': 0.9,
      'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13.5, 0, 14.5, ['*', 1.1, ['coalesce', ['get', 'render_height'], 5]]],
    },
  }, 'names-landmarks')
}
