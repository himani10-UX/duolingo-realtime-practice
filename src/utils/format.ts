import type { Position } from '../types'

export function distanceInKm([lng1, lat1]: Position, [lng2, lat2]: Position) {
  const rad = Math.PI / 180
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(a))
}

export function formatDate(iso: string) {
  const date = new Date(iso)
  const day = date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
  const time = date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
  return `${day}, ${time}`
}

export const formatDistance = (km: number) => (km < 0.05 ? 'Right here' : `${km.toFixed(1)} km`)
