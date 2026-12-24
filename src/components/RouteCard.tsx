import type { Listing, Position } from '../types'
import { travelTime } from '../utils/route'
import { Dots } from './Dots'
import { Icon, kindIcon } from './Icon'

type Props = { item: Listing; me: Position; state: 'loading' | 'ready' | 'rough'; onClose: () => void }

// Shown under the map while a route is highlighted.
export function RouteCard({ item, me, state, onClose }: Props) {
  return (
    <section className="route-card" aria-label="Route">
      <span className={`badge ${item.kind}`}><Icon name={kindIcon[item.kind]} size={26} /></span>
      <div className="place-text" role="status">
        <strong>{travelTime(me, item.place.position)}</strong>
        <span>to {item.title}</span>
        <small>{state === 'loading' ? <>Finding the way<Dots /></> : state === 'rough' ? 'Couldn’t load the roads. This is only the direction.' : 'Estimated time'}</small>
      </div>
      <button type="button" className="round-button" aria-label="Close route" onClick={onClose}><Icon name="Close" size={18} /></button>
    </section>
  )
}
