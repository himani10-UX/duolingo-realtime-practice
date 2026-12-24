import { Cat } from '../components/Cat'
import { Icon, type IconName } from '../components/Icon'

const steps: { icon: IconName; shift: number; state: 'done' | 'now' | 'locked' }[] = [
  { icon: 'Check', shift: 0, state: 'done' },
  { icon: 'Check', shift: -48, state: 'done' },
  { icon: 'Star', shift: 0, state: 'now' },
  { icon: 'Lock', shift: 48, state: 'locked' },
  { icon: 'Lock', shift: 0, state: 'locked' },
]

export function HomeScreen() {
  return (
    <>
      <header className="home-stats">
        <span className="avatar"><Cat /></span>
        <span className="stat"><span className="flag-jp" role="img" aria-label="Japanese" /> 10</span>
        <span className="stat faded"><Icon name="Flame" size={28} /> 12</span>
        <span className="super">SUPER</span>
      </header>
      <div className="home-scroll">
        <div className="unit">
          <div><p>Japanese</p><h1>Order at a café</h1></div>
          <span><Icon name="Notes" size={32} /></span>
        </div>
        {steps.map((step, i) => (
          <div key={i} className={`lesson ${step.state}`} style={{ transform: `translateX(${step.shift}px)` }}><span><Icon name={step.icon} size={34} /></span></div>
        ))}
      </div>
    </>
  )
}
