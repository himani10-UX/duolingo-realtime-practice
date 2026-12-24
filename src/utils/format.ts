import type { Position } from '../types'

export function distanceInKm([lng1, lat1]: Position, [lng2, lat2]: Position) {
  const rad = Math.PI / 180
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(a))
}

// "Sat, Dec 26"
export function formatDay(iso: string) {
  const date = new Date(iso)
  const part = (options: Intl.DateTimeFormatOptions) => date.toLocaleDateString('en-US', options)
  return `${part({ weekday: 'short' })}, ${part({ month: 'short' })} ${date.getDate()}`
}

// "Sat, Dec 26, 8:00 am"
export function formatDate(iso: string) {
  const time = new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
  return `${formatDay(iso)}, ${time}`
}

export const formatDistance = (km: number) => (km < 0.05 ? 'Right here' : `${km.toFixed(1)} km`)

// "1 learner", "12 learners"
export const learners = (count: number) => `${count} ${count === 1 ? 'learner' : 'learners'}`
