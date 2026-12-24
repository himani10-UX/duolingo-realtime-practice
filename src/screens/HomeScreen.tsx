import { Cat } from '../components/Cat'
import { Icon, type IconName } from '../components/Icon'

// The path curves from right to left, like the real Duolingo home screen.
const steps: { icon: IconName; shift: number; state: 'done' | 'now' | 'locked' }[] = [
  { icon: 'Film', shift: 73, state: 'done' },
  { icon: 'Book', shift: 47, state: 'done' },
  { icon: 'Headphones', shift: 0, state: 'done' },
  { icon: 'Dumbbell', shift: -47, state: 'done' },
  { icon: 'Repeat', shift: -73, state: 'now' },
  { icon: 'Lock', shift: -47, state: 'locked' },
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
        <div className="path">
          <div className="path-friend" aria-hidden="true">
            <Cat />
            <div><Icon name="Star" size={22} /><Icon name="Star" size={22} /><Icon name="Star" size={22} /></div>
          </div>
          {steps.map((step, i) => (
            <div key={i} className={`lesson ${step.state}`} style={{ transform: `translateX(${step.shift}px)` }}>
              {step.state === 'now' && (
                <svg className="lesson-ring" viewBox="0 0 104 104" aria-hidden="true">
                  <circle cx="52" cy="52" r="48" pathLength="120" />
                </svg>
              )}
              <span><Icon name={step.icon} size={36} /></span>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
