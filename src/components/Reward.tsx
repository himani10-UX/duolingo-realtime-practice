import { Chest } from './Chest'
import { Confetti } from './Confetti'

export const QUEST_POINTS = 10

export function Reward({ place, onDone }: { place: string; onDone: () => void }) {
  return (
    <div className="celebration reward" role="dialog" aria-label="Quest complete">
      <Confetti />
      <Chest open colour="#ce82ff" />
      <h1>Quest complete!</h1>
      <p>You used Japanese in real life at {place}.</p>
      <p className="points">+{QUEST_POINTS} quest points</p>
      <button type="button" className="button primary" onClick={onDone} autoFocus>Continue</button>
    </div>
  )
}
