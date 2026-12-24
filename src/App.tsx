import { useState } from 'react'
import { TabBar, type Tab } from './components/TabBar'
import { HomeScreen } from './screens/HomeScreen'
import { MapScreen } from './screens/MapScreen'
import { QuestsScreen } from './screens/QuestsScreen'

export default function App() {
  const [tab, setTab] = useState<Tab>('home')
  const [mapOpen, setMapOpen] = useState(false)
  // Not saved on purpose: refreshing the page starts the demo again.
  const [questDone, setQuestDone] = useState(false)

  return (
    <>
      <main className="app">
        {mapOpen ? (
          <MapScreen onBack={() => setMapOpen(false)} onArrive={() => { setQuestDone(true); setMapOpen(false) }} />
        ) : (
          <div className="home">
            {tab === 'home' ? <HomeScreen /> : <QuestsScreen done={questDone} onOpenMap={() => setMapOpen(true)} />}
            <TabBar tab={tab} questWaiting={!questDone} onTab={setTab} />
          </div>
        )}
      </main>
      <p className="concept-note">Concept project, not affiliated with Duolingo.</p>
    </>
  )
}
