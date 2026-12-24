// The only file that knows where the content comes from.
// To use real data later, change getListings() to fetch it and keep the same shape.
import type { Kind, Listing, Phrase, Place, Position, Skill } from '../types'
import sample from './sample.json'

const places = sample.places as unknown as Record<string, Place>
const phrases = sample.phrases as Record<string, Phrase[]>

// Sample dates are stored as "Saturday, next week" so that the demo never goes out of date.
function upcoming(weekday: number, week: number, time: string) {
  const [hours, minutes] = time.split(':').map(Number)
  const date = new Date()
  const daysAhead = ((weekday - date.getDay() + 7) % 7 || 7) + week * 7
  date.setDate(date.getDate() + daysAhead)
  date.setHours(hours, minutes, 0, 0)
  return date.toISOString()
}

export function getListings(): Listing[] {
  return sample.listings.map(({ weekday, week, time, place, phrases: topic, ...item }) => ({
    ...item,
    kind: item.kind as Kind,
    skill: item.skill as Skill,
    place: places[place],
    phrases: phrases[topic],
    date: time === undefined ? undefined : upcoming(weekday!, week!, time),
  }))
}

// Meet-ups can only be made at these public places.
export const publicPlaces: Place[] = Object.values(places)
export const meetupPhrases = phrases.meet
export const BANGALORE: Position = [77.5946, 12.9716]
