import type { Listing, Position } from '../types'
import { distanceInKm, formatDate, formatDistance } from '../utils/format'
import { Icon, kindIcon } from './Icon'

type Props = {
  item: Listing
  joined: boolean
  me: Position | null
  onToggleJoin: () => void
  onMeetHere: () => void
  onCancel: () => void
  onArrive: () => void
}

export function ListingDetails({ item, joined, me, onToggleJoin, onMeetHere, onCancel, onArrive }: Props) {
  const going = (item.going ?? 0) + (joined ? 1 : 0)
  const distance = me ? distanceInKm(me, item.place.position) : 0
  return (
    <>
      <header className="details-head">
        <span className={`badge big ${item.kind}`}><Icon name={kindIcon[item.kind]} size={32} /></span>
        <div>
          <p className="eyebrow">{item.category}</p>
          <h1>{item.title}</h1>
        </div>
      </header>

      <div className="tags">
        <span className="tag">{item.skill}</span>
        <span className="tag">{item.level}</span>
      </div>

      <ul className="facts">
        {item.date && <li><Icon name="Clock" /> {formatDate(item.date)}</li>}
        <li>
          <Icon name="Pin" />
          <span>{item.place.name !== item.title && `${item.place.name}, `}{item.place.area}
            {me && distance >= 0.05 && <small> · about {formatDistance(distance)} in a straight line</small>}
          </span>
        </li>
        <li><Icon name="People" /> {item.kind === 'cafe' ? `${item.visits} Japanese learners visited` : `${going} going`}</li>
      </ul>

      <h2>What you can do</h2>
      <p>{item.about}</p>

      <h2>Phrases to practise first</h2>
      <ul className="phrases">
        {item.phrases.map((phrase) => (
          <li key={phrase.text}>
            <strong lang="ja">{phrase.text}</strong>
            <span>{phrase.sound}</span>
            <small>{phrase.meaning}</small>
          </li>
        ))}
      </ul>

      <p className="sample-note">Sample data for this prototype.</p>

      <div className="sheet-actions">
        {(item.kind === 'cafe' || item.mine || joined) && (
          <button type="button" className="button primary" onClick={onArrive}>I’m here</button>
        )}
        {item.kind === 'cafe' ? (
          <button type="button" className="button" onClick={onMeetHere}>Start a meet-up here</button>
        ) : item.mine ? (
          <button type="button" className="button" onClick={onCancel}>Cancel meet-up</button>
        ) : (
          <button type="button" className={joined ? 'button' : 'button primary'} onClick={onToggleJoin}>
            {joined ? 'I can’t go' : item.kind === 'meetup' ? 'Join meet-up' : 'I’m going'}
          </button>
        )}
      </div>
    </>
  )
}
