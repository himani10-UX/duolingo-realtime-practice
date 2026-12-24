import { useState, type FormEvent } from 'react'
import type { Listing, Place } from '../types'
import { meetupPhrases, publicPlaces } from '../data/api'

const pad = (value: number) => String(value).padStart(2, '0')
const toDay = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export function CreateMeetup({ place, onCreate }: { place?: Place; onCreate: (item: Listing) => void }) {
  const [error, setError] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const title = String(form.get('title')).trim()
    const when = new Date(`${form.get('day')}T${form.get('time')}`)
    if (!title) return setError('Give your meet-up a name.')
    if (!(when.getTime() > Date.now())) return setError('Choose a date and time that hasn’t passed.')
    onCreate({
      id: `mine-${Date.now()}`,
      kind: 'meetup',
      category: 'Meet-up',
      title,
      about: String(form.get('about')).trim() || 'Practise speaking together. Mistakes welcome.',
      skill: 'Speak',
      level: String(form.get('level')),
      place: publicPlaces.find((option) => option.name === form.get('place'))!,
      phrases: meetupPhrases,
      date: when.toISOString(),
      going: 1,
      mine: true,
    })
  }

  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)

  return (
    <form className="form" onSubmit={submit}>
      <h1>Create a meet-up</h1>
      <p>Anyone learning Japanese can join.</p>
      <label>Name<input name="title" required maxLength={40} placeholder="Coffee and Japanese" /></label>
      <label>Public place
        <select name="place" defaultValue={place?.name}>
          {publicPlaces.map((option) => <option key={option.name}>{option.name}</option>)}
        </select>
      </label>
      <div className="form-pair">
        <label>Date<input name="day" type="date" required min={toDay(new Date())} defaultValue={toDay(tomorrow)} /></label>
        <label>Time<input name="time" type="time" required defaultValue="17:00" /></label>
      </div>
      <label>Level
        <select name="level"><option>Beginner</option><option>Intermediate</option><option>All levels</option></select>
      </label>
      <label>What will you do? (optional)<textarea name="about" rows={2} maxLength={120} /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="sheet-actions"><button className="button primary">Create meet-up</button></div>
    </form>
  )
}
