import type { Kind, Listing, Position } from '../types'

// Small neighbourhoods that sit next to each other count as one area on the map.
// Any area that is not listed here simply uses its own name.
const PART_OF: Record<string, string> = {
  'MG Road': 'Central Bangalore',
  'Church Street': 'Central Bangalore',
  'Residency Road': 'Central Bangalore',
}

export type Zone = { name: string; items: Listing[]; position: Position }

// Areas with two or more places. A place on its own stays a normal pin.
export function findZones(items: Listing[]): Zone[] {
  const groups = new Map<string, Listing[]>()
  for (const item of items) {
    const name = PART_OF[item.place.area] ?? item.place.area
    groups.set(name, [...(groups.get(name) ?? []), item])
  }
  return [...groups]
    .filter(([, group]) => group.length > 1)
    .map(([name, group]) => {
      const middle = (axis: 0 | 1) => group.reduce((sum, item) => sum + item.place.position[axis], 0) / group.length
      return { name, items: group, position: [middle(0), middle(1)] as Position }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

export const countKinds = (items: Listing[]) =>
  (['event', 'cafe', 'meetup'] as Kind[])
    .map((kind) => ({ kind, count: items.filter((item) => item.kind === kind).length }))
    .filter(({ count }) => count)
