import { useEffect, useRef } from 'react'
import type { Listing, Position } from '../types'
import { distanceInKm, formatDate, formatDistance, learners } from '../utils/format'
import { Icon, kindIcon } from './Icon'

const STEP = 282 // card width plus the gap between cards

type Props = {
  items: Listing[]
  activeId: string | null
  me: Position | null
  isGoing: (item: Listing) => boolean
  onActive: (id: string) => void
  onOpen: (id: string) => void
}

// Swiping these cards moves the map, and tapping a pin brings its card here.
export function Carousel({ items, activeId, me, isGoing, onActive, onOpen }: Props) {
  const strip = useRef<HTMLDivElement>(null)
  const timer = useRef(0)
  const opened = useRef(false)
  const index = items.findIndex((item) => item.id === activeId)

  useEffect(() => {
    // Jump straight to the right card when the cards first appear, then slide after that.
    if (index >= 0) strip.current?.scrollTo({ left: index * STEP, behavior: opened.current ? 'smooth' : 'instant' })
    opened.current = true
  }, [index])
  useEffect(() => () => clearTimeout(timer.current), [])

  function onScroll() {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      const item = items[Math.round((strip.current?.scrollLeft ?? 0) / STEP)]
      if (item && item.id !== activeId) onActive(item.id)
    }, 140)
  }

  return (
    <div className="carousel" ref={strip} onScroll={onScroll} role="group" aria-label="Places on the map">
      {items.map((item) => (
        <button key={item.id} type="button" className={`place-card ${item.kind} ${item.id === activeId ? 'active' : ''}`} onClick={() => onOpen(item.id)}>
          <span className="place-side">
            <span className={`badge ${item.kind}`}><Icon name={kindIcon[item.kind]} size={26} />{isGoing(item) && <span className="pin-tick"><Icon name="Check" size={12} /></span>}</span>
            {item.date && <span className={`tag ${isGoing(item) ? 'going' : ''}`}>{learners((item.going ?? 0) + (isGoing(item) && !item.mine ? 1 : 0))}<br />going</span>}
          </span>
          <span className="place-text">
            <strong>{item.title}</strong>
            <span>{item.date ? formatDate(item.date) : `${item.visits} learners visited`}</span>
            <span className="place-where"><span>{item.date ? item.place.name : item.place.area}</span>{me && ` · ${formatDistance(distanceInKm(me, item.place.position))}`}</span>
          </span>
        </button>
      ))}
    </div>
  )
}
