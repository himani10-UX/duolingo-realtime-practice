import { useState } from 'react'
import { Icon } from './Icon'

export type Tab = 'home' | 'quests'

const NavIcon = ({ name }: { name: 'home' | 'chest' | 'quests' | 'feed' | 'super' | 'more' }) => (
  <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
    {name === 'home' && <><path d="M6 14h20l-2 13a3 3 0 0 1-3 2H11a3 3 0 0 1-3-2z" fill="#ffc800" /><path d="M3 15 16 5l13 10" fill="none" stroke="#ff4b4b" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /><circle cx="16" cy="19" r="4" fill="#a5562a" /></>}
    {name === 'chest' && <><rect x="4" y="5" width="24" height="22" rx="2" fill="#a5562a" /><path d="M3 4h5v24H3zM24 4h5v24h-5zM8 13h16v4H8z" fill="#ffc800" /><rect x="12" y="11" width="8" height="9" rx="2" fill="#ffc800" /><circle cx="16" cy="15" r="2" fill="#a5562a" /></>}
    {name === 'quests' && <><path d="M4 7c4 1 5-3 8-3 2 0 2 2 4 2s2-2 4-2c3 0 4 4 8 3 1 8-2 16-12 19C6 23 3 15 4 7z" fill="#38b6ff" /><path d="M10 27h12" stroke="#1481cc" strokeWidth="4" strokeLinecap="round" /></>}
    {name === 'feed' && <><path d="M7 4h18a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4h-5l-4 4-4-4H7a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4z" fill="#ff86d0" /><path d="M16 22c-5-3-8-5-8-9 0-4 6-5 8-1 2-4 8-3 8 1 0 4-3 6-8 9z" fill="#fff" /></>}
    {name === 'super' && <><circle cx="17" cy="16" r="11" fill="#5a6cf0" /><path d="M9 8c5-5 14-4 18 3-6 5-13 4-18-3z" fill="#22d07a" /><circle cx="22" cy="16" r="4" fill="#fff" /><circle cx="23" cy="16" r="2" fill="#3b3b6d" /><path d="M2 17h5M4 23h4" stroke="#5a4cf0" strokeWidth="3" strokeLinecap="round" /></>}
    {name === 'more' && <><circle cx="16" cy="16" r="14" fill="#ce82ff" /><path d="M9 16h.01M16 16h.01M23 16h.01" stroke="#fff" strokeWidth="4" strokeLinecap="round" /></>}
  </svg>
)

export function TabBar({ tab, questWaiting, onTab }: { tab: Tab; questWaiting: boolean; onTab: (tab: Tab) => void }) {
  const [menu, setMenu] = useState(false)
  const open = (next: Tab) => { setMenu(false); onTab(next) }
  return (
    <>
      {menu && (
        <>
          <button type="button" className="dim" aria-label="Close menu" onClick={() => setMenu(false)} />
          <div className="more-menu">
            <div className="more-row"><svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true"><path d="m16 2 12 7v14l-12 7-12-7V9z" fill="#1cb0f6" /><path d="m16 9 6 3.500v7L16 23l-6-3.500v-7z" fill="#84d8ff" /></svg>Shop</div>
            <div className="more-row"><span style={{ color: '#a570ff' }}><Icon name="Film" size={34} /></span>Video Call</div>
            <div className="more-row"><svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true"><path d="M8 24 24 8" stroke="#afafaf" strokeWidth="4" /><path d="m5 17 10 10M17 5l10 10" stroke="#1cb0f6" strokeWidth="8" strokeLinecap="round" /></svg>Practice Hub</div>
          </div>
        </>
      )}
      <nav className="nav" aria-label="Main">
        <button type="button" aria-label="Learn" aria-current={tab === 'home' ? 'page' : undefined} className={!menu && tab === 'home' ? 'selected' : ''} onClick={() => open('home')}><NavIcon name="home" /></button>
        <span><NavIcon name="chest" /></span>
        <button type="button" aria-label={questWaiting ? 'Quests, new quest' : 'Quests'} aria-current={tab === 'quests' ? 'page' : undefined} className={!menu && tab === 'quests' ? 'selected' : ''} onClick={() => open('quests')}>
          <NavIcon name="quests" />{questWaiting && tab !== 'quests' && <i className="nav-dot" />}
        </button>
        {(['feed', 'super'] as const).map((name) => <span key={name}><NavIcon name={name} /></span>)}
        <button type="button" aria-label="More" aria-expanded={menu} className={menu ? 'selected' : ''} onClick={() => setMenu(!menu)}><NavIcon name="more" /></button>
      </nav>
    </>
  )
}
