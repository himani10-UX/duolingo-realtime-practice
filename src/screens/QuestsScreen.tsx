import { useEffect, useState } from 'react'
import { Cat } from '../components/Cat'
import { Chest } from '../components/Chest'
import { Icon } from '../components/Icon'
import { QUEST_POINTS } from '../components/Reward'

const daily = [
  { title: 'Complete 2 lessons', goal: 2, colour: '#a5562a' },
  { title: 'Spend 5 minutes learning', goal: 5, colour: '#1cb0f6' },
  { title: 'Score 80% in 3 lessons', goal: 3, colour: '#ff6b35' },
]

function Bar({ value, goal, green }: { value: number; goal: number; green?: boolean }) {
  // Starts empty and fills up, so that progress is easy to notice.
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const timer = setTimeout(() => setShown(value), 150)
    return () => clearTimeout(timer)
  }, [value])
  return <div className={green ? 'bar green' : 'bar'}><i style={{ width: `${(shown / goal) * 100}%` }} /><b>{value} / {goal}</b></div>
}

export function QuestsScreen({ done, onOpenMap }: { done: boolean; onOpenMap: () => void }) {
  const [today] = useState(() => new Date())
  const month = today.toLocaleDateString('en', { month: 'long' })
  const left = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate() - today.getDate()
  const time = left === 0 ? 'Last day' : `${left} ${left === 1 ? 'day' : 'days'}`

  return (
    <div className="quests">
      <header className="quest-top">
        <h1>{month} Quest</h1>
        <span className="time"><Icon name="Clock" size={18} /> {time}</span>
        <Cat />
        <div className="quest-points">Earn 40 Quest Points<Bar value={23 + (done ? QUEST_POINTS : 0)} goal={40} /></div>
      </header>

      <div className="quest-heading"><h2>Real-life quest</h2><span className="time"><Icon name="Clock" size={18} /> {time}</span></div>
      <section className="real-quest">
        <div className="quest-row">
          <div>
            <h3>{done ? 'You used Japanese in real life!' : 'Use Japanese in real life'}</h3>
            <p>Visit a café, event or meet-up near you.</p>
            <Bar value={done ? 1 : 0} goal={1} green />
          </div>
          <Chest colour="#ce82ff" open={done} />
        </div>
        <button type="button" className="button primary" onClick={onOpenMap}>Practise Japanese nearby</button>
      </section>

      <div className="quest-heading"><h2>Daily quests</h2></div>
      {daily.map((quest) => (
        <div key={quest.title} className="quest-row daily">
          <div><h3>{quest.title}</h3><Bar value={0} goal={quest.goal} /></div>
          <Chest colour={quest.colour} />
        </div>
      ))}
    </div>
  )
}
