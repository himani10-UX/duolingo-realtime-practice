import type { Listing } from '../types'
import { formatDate } from '../utils/format'
import { Cat } from './Cat'
import { Confetti } from './Confetti'

export function Celebration({ item, onDone }: { item: Listing; onDone: () => void }) {
  return (
    <div className="celebration" role="dialog" aria-label="You’re going">
      <Confetti />
      <Cat />
      <h1>{item.mine ? 'Your meet-up is on the map!' : 'You’re going!'}</h1>
      <p>{item.title}<br />{item.date && formatDate(item.date)}</p>
      <button type="button" className="button primary" onClick={onDone} autoFocus>Continue</button>
    </div>
  )
}
