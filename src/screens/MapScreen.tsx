import { useEffect, useMemo, useRef, useState } from 'react'
import { LngLatBounds, Map as MapLibre, Marker, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { createRoot, type Root } from 'react-dom/client'
import { Celebration } from '../components/Celebration'
import { Reward } from '../components/Reward'
import { Carousel } from '../components/Carousel'
import { createCat, type CatGuide } from '../components/catMarker'
import { CreateMeetup } from '../components/CreateMeetup'
import { Icon, kindIcon } from '../components/Icon'
import { ListingDetails } from '../components/ListingDetails'
import { Sheet } from '../components/Sheet'
import { BANGALORE, getListings } from '../data/api'
import type { Kind, Listing, Place, Position } from '../types'
import { distanceInKm } from '../utils/format'
import { styleMap } from '../utils/mapColours'
import { spread } from '../utils/spread'
import { load, save } from '../utils/storage'

// MapLibre prepares map tiles in the background, using this helper file.
setWorkerUrl(workerUrl)

type Stage = 'finding' | 'flying' | 'nearby' | 'faraway' | 'blocked'
type Panel =
  | { type: 'details'; id: string }
  | { type: 'create'; place?: Place }
  | null
type Pin = { marker: Marker; root: Root; button: HTMLElement }

// Space covered by the filters above and the cards below.
const BROWSE = { top: 140, bottom: 230, left: 0, right: 0 }
const FILTERS: { kind: Kind; label: string; one: string; many: string }[] = [
  { kind: 'event', label: 'Events', one: 'event', many: 'events' },
  { kind: 'cafe', label: 'Cafés', one: 'café', many: 'cafés' },
  { kind: 'meetup', label: 'Meet-ups', one: 'meet-up', many: 'meet-ups' },
]
const samples = getListings()

export function MapScreen({ onBack, onArrive }: { onBack: () => void; onArrive: () => void }) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibre | null>(null)
  const stopSpin = useRef(() => {})
  const pins = useRef(new Map<string, Pin>())
  const catPin = useRef<Marker | null>(null)
  const guide = useRef<CatGuide | null>(null)
  // Goes up with every new trip, so an older, slower one can't take over.
  const trip = useRef(0)

  const [stage, setStage] = useState<Stage>('finding')
  const [slow, setSlow] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [me, setMe] = useState<Position | null>(null)
  const [kind, setKind] = useState<Kind | null>(null)
  const [thisWeek, setThisWeek] = useState(false)
  const [panel, setPanel] = useState<Panel>(null)
  const [arrived, setArrived] = useState<Listing | null>(null)
  const [celebrating, setCelebrating] = useState<Listing | null>(null)
  const [joined, setJoined] = useState<string[]>(() => load('nearby-joined', []))
  const [mine, setMine] = useState<Listing[]>(() => load('nearby-mine', []))
  useEffect(() => save('nearby-joined', joined), [joined])
  useEffect(() => save('nearby-mine', mine), [mine])

  const everything = useMemo(
    () => [...samples, ...mine.filter((item) => new Date(item.date!) > new Date())],
    [mine],
  )
  const visible = useMemo(() => {
    const weekEnd = Date.now() + 7 * 86400000
    const from = me ?? BANGALORE
    return everything
      .filter((item) => (!kind || item.kind === kind) && (!thisWeek || !item.date || new Date(item.date).getTime() < weekEnd))
      .sort((a, b) => distanceInKm(from, a.place.position) - distanceInKm(from, b.place.position))
  }, [everything, kind, thisWeek, me])

  const selected = panel?.type === 'details' ? everything.find((item) => item.id === panel.id) : undefined
  const selectedId = selected?.id
  const landed = stage === 'nearby'

  // Make the map once.
  useEffect(() => {
    const element = container.current!
    const pinStore = pins.current
    const map = new MapLibre({
      container: element,
      style: 'https://tiles.openfreemap.org/styles/positron',
      center: [78, 15],
      zoom: 0.9,
      attributionControl: { compact: true },
    })
    mapRef.current = map
    // Keep the globe clear of the card below.
    map.setPadding({ top: 40, bottom: 210, left: 0, right: 0 })

    let loaded = false
    map.on('style.load', () => {
      loaded = true
      setFailed(false)
      styleMap(map)
    })
    map.on('error', (event) => {
      console.error(event.error)
      if (!loaded) setFailed(true)
    })

    // Turn the globe slowly until someone touches it.
    let frame = 0
    let last = performance.now()
    const spin = (now: number) => {
      const { lng, lat } = map.getCenter()
      map.setCenter([lng + Math.min(now - last, 50) * 0.006, lat])
      last = now
      frame = requestAnimationFrame(spin)
    }
    const stop = () => cancelAnimationFrame(frame)
    stopSpin.current = stop
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) frame = requestAnimationFrame(spin)
    element.addEventListener('pointerdown', stop)
    element.addEventListener('wheel', stop, { passive: true })
    element.addEventListener('keydown', stop)

    return () => {
      stop()
      trip.current += 1
      element.removeEventListener('pointerdown', stop)
      element.removeEventListener('wheel', stop)
      element.removeEventListener('keydown', stop)
      pinStore.clear()
      catPin.current = null
      guide.current = null
      map.remove()
    }
  }, [])

  // Draw one pin for every place. Pins that would overlap move apart,
  // and return to their exact spots as you zoom in.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !landed) return
    const store = pins.current

    for (const [id, pin] of store) {
      if (visible.some((item) => item.id === id)) continue
      pin.marker.remove()
      setTimeout(() => pin.root.unmount())
      store.delete(id)
    }
    // Places grow out of the ground one by one: cafés, then events, then meet-ups.
    const order = ['cafe', 'event', 'meetup']
    const arriving = visible.filter((item) => !store.has(item.id)).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
    const wait = store.size ? 0 : 500
    arriving.forEach((item, index) => {
      const element = document.createElement('div')
      element.className = 'pin-spot'
      const button = document.createElement('button')
      button.type = 'button'
      element.append(button)
      button.className = `pin ${item.kind}`
      button.setAttribute('aria-label', item.title)
      button.addEventListener('click', (event) => {
        event.stopPropagation()
        setActiveId(item.id)
      })
      const root = createRoot(button)
      root.render(<span className="pin-face" style={{ animationDelay: `${wait + index * 110}ms` }}><Icon name={kindIcon[item.kind]} size={24} /></span>)
      const marker = new Marker({ element }).setLngLat(item.place.position).addTo(map)
      store.set(item.id, { marker, root, button })
    })

    const arrange = () => {
      const catSpot = me && map.project(me)
      const moves = spread(visible.map((item) => map.project(item.place.position)), catSpot ? [{ x: catSpot.x, y: catSpot.y - 28 }] : [], 45)
      visible.forEach((item, i) => {
        const pin = store.get(item.id)
        if (!pin) return
        const { x, y } = moves[i]
        pin.button.style.transform = `translate(${x}px, ${y}px)`
      })
    }
    arrange()
    map.on('zoom', arrange)
    map.on('moveend', arrange)
    return () => {
      map.off('zoom', arrange)
      map.off('moveend', arrange)
    }
  }, [visible, landed, me])

  // Show everything that matches the filters.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !landed || !visible.length) return
    const bounds = new LngLatBounds()
    visible.forEach((item) => bounds.extend(item.place.position))
    if (me && distanceInKm(me, BANGALORE) < 15) bounds.extend(me)
    map.fitBounds(bounds, { padding: 44, maxZoom: 14, duration: 900 })
    const counts = FILTERS.map(({ kind: type, one, many }) => {
      const count = visible.filter((item) => item.kind === type).length
      return count ? `${count} ${count === 1 ? one : many}` : ''
    }).filter(Boolean)
    guide.current?.say(`I found ${counts.join(', ')}!`)
    guide.current?.look(0, 0)
    // Only when the filters or your location change, not when a meet-up is added.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, thisWeek, landed, me])

  // Highlight the chosen place, move the map to it, and have the cat look that way.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !landed) return
    const focusId = selectedId ?? activeId
    for (const [id, pin] of pins.current) pin.marker.getElement().classList.toggle('selected', id === focusId)
    const item = everything.find((entry) => entry.id === focusId)
    if (!item) return
    const padding = selectedId ? { top: 70, bottom: map.getContainer().clientHeight * 0.66, left: 0, right: 0 } : BROWSE
    map.easeTo({ center: item.place.position, zoom: Math.max(map.getZoom(), 15.5), padding, duration: 700 })
    if (me) {
      const [from, to] = [map.project(me), map.project(item.place.position)]
      guide.current?.look(to.x - from.x, to.y - from.y)
      guide.current?.say(`${distanceInKm(me, item.place.position).toFixed(1)} km that way!`)
    }
  }, [activeId, selectedId, landed, everything, me])

  function flyTo(position: Position, zoom: number, onLand: (map: MapLibre) => void) {
    const map = mapRef.current
    if (!map) return
    const thisTrip = ++trip.current
    stopSpin.current()
    map.stop()
    setStage('flying')
    map.once('moveend', () => {
      if (thisTrip === trip.current) onLand(map)
    })
    map.flyTo({ center: position, zoom, duration: 4000, padding: BROWSE })
  }

  const showBangalore = () => flyTo(BANGALORE, 12, () => setStage('nearby'))

  // On a second try, a browser that still won't share a location opens the Bangalore map
  // (without the cat, because we don't know where they are), so nobody gets stuck.
  function findMe(secondTry = false) {
    setPanel(null)
    setActiveId(null)
    setSlow(false)
    const giveUp = () => (secondTry ? showBangalore() : setStage('blocked'))
    if (!navigator.geolocation || !window.isSecureContext) return giveUp()
    const thisTrip = ++trip.current
    setStage('finding')
    setTimeout(() => {
      if (thisTrip !== trip.current) return
      if (secondTry) showBangalore()
      else setSlow(true)
    }, 7000)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (thisTrip !== trip.current) return
        const here: Position = [coords.longitude, coords.latitude]
        const isNearby = distanceInKm(here, BANGALORE) < 40
        catPin.current?.remove()
        guide.current = null
        flyTo(here, 13, (map) => {
          guide.current = createCat()
          catPin.current = new Marker({ element: guide.current.element, anchor: 'bottom' }).setLngLat(here).addTo(map)
          setMe(isNearby ? here : null)
          setStage(isNearby ? 'nearby' : 'faraway')
        })
      },
      () => {
        if (thisTrip === trip.current) giveUp()
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    )
  }

  // They already asked for "nearby", so look for them straight away.
  useEffect(() => {
    const timer = setTimeout(() => findMe(), 1200)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function toggleJoin(item: Listing) {
    if (joined.includes(item.id)) return setJoined(joined.filter((id) => id !== item.id))
    setJoined([...joined, item.id])
    setCelebrating(item)
  }

  function create(item: Listing) {
    setMine([...mine, item])
    setKind(null)
    setThisWeek(false)
    setActiveId(item.id)
    setPanel({ type: 'details', id: item.id })
    setCelebrating(item)
  }

  function cancel(item: Listing) {
    if (!window.confirm(`Cancel “${item.title}”?`)) return
    setPanel(null)
    setActiveId(null)
    setMine(mine.filter((entry) => entry.id !== item.id))
  }

  const isGoing = (item: Listing) => !!item.mine || joined.includes(item.id)
  const card = {
    finding: ['Finding you…', 'Choose Allow to see what’s around you.'],
    faraway: ['Nothing here yet', 'Our sample places are only in Bangalore for now.'],
    blocked: ['We couldn’t find you', 'Turn on location to see what’s around you.'],
    flying: null,
    nearby: null,
  }[stage]

  return (
    <>
      <div ref={container} className="map" />

      <div className="map-top">
        <button type="button" className="round-button" aria-label="Back to quests" onClick={onBack}><Icon name="Close" size={20} /></button>
        {landed && <p className="map-title"><span className="flag-jp" role="img" aria-label="Japanese" /> Practise Japanese nearby</p>}
      </div>
      {landed && !panel && (
        <div className="filters">
          <div className="chips" role="group" aria-label="Show">
            {FILTERS.map((filter) => (
              <button key={filter.kind} type="button" className={`chip ${filter.kind}`} aria-pressed={kind === filter.kind}
                onClick={() => { setKind(kind === filter.kind ? null : filter.kind); setActiveId(null) }}>
                <Icon name={kindIcon[filter.kind]} size={20} />{filter.label}
              </button>
            ))}
          </div>
          {kind !== 'cafe' && (
            <div className="when" role="group" aria-label="When">
              <button type="button" aria-pressed={thisWeek} onClick={() => { setThisWeek(true); setActiveId(null) }}>This week</button>
              <button type="button" aria-pressed={!thisWeek} onClick={() => { setThisWeek(false); setActiveId(null) }}>This month</button>
            </div>
          )}
        </div>
      )}

      {failed && <p className="map-message" role="alert">The map couldn’t load. Check your internet and refresh.</p>}

      <div className="map-bottom">
        {landed && (
          <div className="map-tools">
            <button type="button" className="button" onClick={() => setPanel({ type: 'create' })}><Icon name="Plus" size={16} /> Create meet-up</button>
            <button type="button" className="round-button gps" aria-label="Go to my location" onClick={() => findMe()}>
              <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">
                <path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                <circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor" strokeWidth="3" /><circle cx="12" cy="12" r="2.5" fill="currentColor" />
              </svg>
            </button>
          </div>
        )}
        <div aria-live="polite">
          {card && (
            <section className="card" key={stage}>
              <h1>{card[0]}</h1>
              <p>{card[1]}</p>
              {(stage === 'blocked' || (stage === 'finding' && slow)) && <button type="button" className="button primary" onClick={() => findMe(true)}>Locate me</button>}
              {stage === 'faraway' && <button type="button" className="button primary" onClick={showBangalore}>See Bangalore</button>}
            </section>
          )}
        </div>
      </div>

      {landed && !panel && (
        <Carousel key={`${kind}-${thisWeek}`} items={visible} activeId={activeId} me={me} isGoing={isGoing}
          onActive={setActiveId} onOpen={(id) => { setActiveId(id); setPanel({ type: 'details', id }) }} />
      )}

      {selected && (
        <Sheet key={selected.id} label={selected.title} onClose={() => setPanel(null)}>
          <ListingDetails item={selected} me={me} joined={joined.includes(selected.id)} onToggleJoin={() => toggleJoin(selected)}
            onMeetHere={() => setPanel({ type: 'create', place: selected.place })} onCancel={() => cancel(selected)} onArrive={() => setArrived(selected)} />
        </Sheet>
      )}
      {panel?.type === 'create' && (
        <Sheet label="Create a meet-up" onClose={() => setPanel(null)}><CreateMeetup place={panel.place} onCreate={create} /></Sheet>
      )}
      {arrived && <Reward place={arrived.place.name} onDone={onArrive} />}
      {celebrating && <Celebration item={celebrating} onDone={() => setCelebrating(null)} />}
    </>
  )
}
