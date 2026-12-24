import type { Position } from '../types'
import { distanceInKm } from './format'

// ASSUMPTIONS, until we have real travel times. Change them here and the whole app follows.
const ROADS_ARE_LONGER = 1.4 // roads bend, so a trip is about 40% longer than a straight line
const WALK_UP_TO_KM = 2 // closer than this, people walk
const WALKING_SPEED = 4.8 // km an hour
const AUTO_SPEED = 18 // km an hour, in normal Bangalore traffic

const walks = (from: Position, to: Position) => distanceInKm(from, to) < WALK_UP_TO_KM

// "About 7 min walk" or "About 35 min by auto"
export function travelTime(from: Position, to: Position) {
  const km = distanceInKm(from, to)
  if (km < 0.05) return 'Right here'
  const onFoot = walks(from, to)
  const exact = ((km * ROADS_ARE_LONGER) / (onFoot ? WALKING_SPEED : AUTO_SPEED)) * 60
  const minutes = exact < 10 ? Math.max(1, Math.round(exact)) : Math.round(exact / 5) * 5
  return `About ${minutes} min ${onFoot ? 'walk' : 'by auto'}`
}

// The way along real roads, from a free OpenStreetMap service. The starting point is
// rounded to about 100 metres, so nobody's exact location is sent.
export async function findRoute(from: Position, to: Position, signal: AbortSignal): Promise<Position[]> {
  const way = walks(from, to) ? 'routed-foot/route/v1/foot' : 'routed-car/route/v1/driving'
  const start = from.map((number) => number.toFixed(3)).join(',')
  const response = await fetch(`https://routing.openstreetmap.de/${way}/${start};${to.join(',')}?overview=full&geometries=geojson`, { signal })
  if (!response.ok) throw new Error('No route')
  const { routes } = await response.json()
  if (!routes?.length) throw new Error('No route')
  return [from, ...(routes[0].geometry.coordinates as Position[]), to]
}
