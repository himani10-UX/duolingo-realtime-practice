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
import { SkyBehind, SkyInFront } from '../components/GlobeSky'
import { Icon, kindIcon } from '../components/Icon'
import { ListingDetails } from '../components/ListingDetails'
import { Sheet } from '../components/Sheet'
import { BANGALORE, getListings } from '../data/api'
import type { Kind, Listing, Place, Position } from '../types'
import { distanceInKm, formatDate } from '../utils/format'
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
  const rearrange = useRef(() => {})
  // Goes up with every new trip, so an older, slower one can't take over.
  const trip = useRef(0)
  // True when the mascot was moved by hand, so the map stays where it is.
  const movedByHand = useRef(false)
  // The place the mascot is standing on, if it was dropped on a pin.
  const visiting = useRef<string | null>(null)
  const justDropped = useRef(false)

  const [stage, setStage] = useState<Stage>('finding')
  const [slow, setSlow] = useState(false)
  const [hasLeft, setHasLeft] = useState(false)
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

  // The mascot stays on the map for a long time, so it reads the newest lists from here.
  const latest = useRef(visible)
  const joinedNow = useRef(joined)
  useEffect(() => {
    latest.current = visible
    joinedNow.current = joined
  }, [visible, joined])

  const selected = panel?.type === 'details' ? everything.find((item) => item.id === panel.id) : undefined
  const selectedId = selected?.id
  const landed = stage === 'nearby'
  const onGlobe = !hasLeft && (stage === 'finding' || stage === 'blocked')

  // Make the map once.
  useEffect(() => {
    const element = container.current!
    const pinStore = pins.current
    const map = new MapLibre({
      container: element,
      style: 'https://tiles.openfreemap.org/styles/positron',
      center: [78, 15],
      zoom: 0.75,
      attributionControl: { compact: true },
    })
    mapRef.current = map
    // Keep the globe clear of the card below.
    map.setPadding({ top: 40, bottom: 210, left: 0, right: 0 })

    // Tell the sky how big the globe looks, so the glow and the cat's path fit around it.
    const fitSky = () => {
      const distance = element.clientHeight * 1.5 // how far away the map's camera is
      const radius = (512 * 2 ** map.getZoom()) / (2 * Math.PI * Math.cos((map.getCenter().lat * Math.PI) / 180))
      const size = (2 * distance * radius) / Math.sqrt((distance + radius) ** 2 - radius ** 2)
      const { top = 0, bottom = 0 } = map.getPadding()
      const frame = element.parentElement!
      frame.style.setProperty('--globe', `${size}px`)
      frame.style.setProperty('--globe-y', `${(element.clientHeight + top - bottom) / 2}px`)
    }
    const fitSkyWhileFar = () => { if (map.getZoom() < 4) fitSky() }
    fitSky()
    map.on('move', fitSkyWhileFar)
    map.on('resize', fitSkyWhileFar)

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

    // Always the same order, so moving the mascot never moves a pin.
    const steady = [...visible].sort((a, b) => a.id.localeCompare(b.id))
    const arrange = () => {
      const moves = spread(steady.map((item) => map.project(item.place.position)), 45)
      steady.forEach((item, i) => {
        const pin = store.get(item.id)
        if (!pin) return
        const { x, y } = moves[i]
        pin.button.style.transform = `translate(${x}px, ${y}px)`
        // The mascot stands on top of the pin and stays with it at every zoom.
        if (visiting.current === item.id) catPin.current?.setOffset([x, y - 20])
      })
      if (visiting.current && !store.has(visiting.current)) {
        visiting.current = null
        catPin.current?.setOffset([0, 0])
      }
    }
    rearrange.current = arrange
    arrange()
    map.on('zoom', arrange)
    map.on('moveend', arrange)
    return () => {
      map.off('zoom', arrange)
      map.off('moveend', arrange)
    }
  }, [visible, landed])

  // Show everything that matches the filters.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !landed || !visible.length) return
    if (movedByHand.current) {
      movedByHand.current = false
      return
    }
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
    // Dropping the mascot on a pin shows its information without moving the map.
    const dropped = justDropped.current
    justDropped.current = false
    if (!item || dropped) return
    const padding = selectedId ? { top: 70, bottom: map.getContainer().clientHeight * 0.66, left: 0, right: 0 } : BROWSE
    map.easeTo({ center: item.place.position, zoom: Math.max(map.getZoom(), 15.5), padding, duration: 700 })
    if (me && visiting.current !== item.id) {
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
    setHasLeft(true)
    map.once('moveend', () => {
      if (thisTrip === trip.current) onLand(map)
    })
    map.flyTo({ center: position, zoom, duration: 4000, padding: BROWSE })
  }

  // Put the mascot on the map. Moving it measures every distance from its new spot.
  function placeCat(map: MapLibre, position: Position) {
    catPin.current?.remove()
    visiting.current = null
    const cat = createCat()
    const marker = new Marker({ element: cat.element, anchor: 'bottom', draggable: true }).setLngLat(position).addTo(map)
    // The closest pin that the mascot is touching, with its feet or its body.
    const pinUnder = (except?: string | null) => {
      const frame = map.getContainer().getBoundingClientRect()
      const feet = map.project(marker.getLngLat())
      let best: { id: string; distance: number } | null = null
      for (const [id, { button }] of pins.current) {
        if (id === except) continue
        const box = button.getBoundingClientRect()
        const [x, y] = [box.left + box.width / 2 - frame.left, box.top + box.height / 2 - frame.top]
        const distance = Math.min(Math.hypot(x - feet.x, y - feet.y), Math.hypot(x - feet.x, y - feet.y + 32))
        if (distance < 30 && (!best || distance < best.distance)) best = { id, distance }
      }
      return best?.id ?? null
    }
    const highlight = (id: string | null) => {
      for (const [key, pin] of pins.current) pin.marker.getElement().classList.toggle('selected', key === id)
    }
    const leave = () => {
      visiting.current = null
      marker.setOffset([0, 0])
    }
    const drop = (except?: string | null) => {
      const id = pinUnder(except)
      const item = latest.current.find((entry) => entry.id === id)
      movedByHand.current = true
      cat.look(0, 0)
      if (!item) {
        const { lng, lat } = marker.getLngLat()
        highlight(null)
        setActiveId(null)
        setMe([lng, lat])
        cat.say('Now showing what’s near me here!')
        return
      }
      visiting.current = item.id
      justDropped.current = true
      marker.setLngLat(item.place.position)
      rearrange.current()
      highlight(item.id)
      setActiveId(item.id)
      setMe([...item.place.position])
      const { one } = FILTERS.find((filter) => filter.kind === item.kind)!
      const going = (item.going ?? 0) + (joinedNow.current.includes(item.id) ? 1 : 0)
      cat.tell({
        title: item.title,
        lines: [
          item.date ? formatDate(item.date) : `${one[0].toUpperCase()}${one.slice(1)} in ${item.place.area}`,
          item.date ? `${going} going` : `${item.visits} learners visited`,
        ],
        onMore: () => setPanel({ type: 'details', id: item.id }),
      })
      // Slide the map down if the speech bubble would cover the filters.
      const filters = map.getContainer().parentElement?.querySelector('.filters')?.getBoundingClientRect()
      const bubbleHeight = cat.element.querySelector<HTMLElement>('.cat-says')!.offsetHeight + 8
      const hidden = (filters?.bottom ?? 0) + 10 - (cat.element.getBoundingClientRect().top - bubbleHeight)
      if (hidden > 0) map.panBy([0, -hidden], { duration: 400 })
    }
    marker.on('dragstart', () => { leave(); cat.lift() })
    marker.on('drag', () => highlight(pinUnder()))
    marker.on('dragend', () => { cat.drop(); drop() })
    cat.onNudge((x, y) => {
      const from = visiting.current
      const spot = map.project(marker.getLngLat())
      leave()
      marker.setLngLat(map.unproject([spot.x + x, spot.y + y]))
      drop(from)
    })
    guide.current = cat
    catPin.current = marker
  }

  const showBangalore = () =>
    flyTo(BANGALORE, 12, (map) => {
      placeCat(map, BANGALORE)
      setMe(BANGALORE)
      setStage('nearby')
    })

  // On a second try, a browser that still won't share a location opens the middle
  // of Bangalore, and the mascot can be moved to the right spot. Nobody gets stuck.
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
        movedByHand.current = false
        flyTo(here, 13, (map) => {
          placeCat(map, here)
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
    setKind('meetup')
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
      <SkyBehind away={!onGlobe} />
      <div ref={container} className="map" />
      <SkyInFront away={!onGlobe} />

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
            {kind === 'meetup' && (
              <button type="button" className="create" onClick={() => setPanel({ type: 'create' })}>
                <span>Create a meet-up</span><i><Icon name="Plus" size={22} /></i>
              </button>
            )}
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
        <Carousel key={`${kind}-${thisWeek}-${me}`} items={visible} activeId={activeId} me={me} isGoing={isGoing}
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
