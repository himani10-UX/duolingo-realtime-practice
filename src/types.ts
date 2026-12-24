export type Position = [number, number] // longitude, latitude
export type Kind = 'event' | 'cafe' | 'meetup'
export type Skill = 'Hear' | 'Speak' | 'Read'

export type Place = { name: string; area: string; position: Position }
export type Phrase = { text: string; sound: string; meaning: string }

export type Listing = {
  id: string
  kind: Kind
  title: string
  category: string // film, music, book club...
  about: string
  skill: Skill
  level: string
  place: Place
  phrases: Phrase[]
  date?: string // cafés have no date because they are always there
  going?: number
  visits?: number
  mine?: boolean
}
