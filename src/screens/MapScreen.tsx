import { useEffect, useMemo, useRef, useState } from 'react'
import { type GeoJSONSource, LngLatBounds, Map as MapLibre, Marker, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { createRoot, type Root } from 'react-dom/client'
import { Celebration } from '../components/Celebration'
import { Reward } from '../components/Reward'
import { Carousel } from '../components/Carousel'
import { createCat, type CatGuide } from '../components/catMarker'
import { CreateMeetup } from '../components/CreateMeetup'
import { SkyBehind, SkyInFront } from '../components/GlobeSky'
import { Dots } from '../components/Dots'
import { Icon, kindIcon } from '../components/Icon'
import { RouteCard } from '../components/RouteCard'
import { ListingDetails } from '../components/ListingDetails'
import { Sheet } from '../components/Sheet'
import { BANGALORE, getListings } from '../data/api'
import type { Kind, Listing, Place, Position } from '../types'
import { distanceInKm, formatDate, formatDay, learners } from '../utils/format'
import { findRoute, travelTime } from '../utils/route'
import { DAY, NIGHT, paint } from '../utils/looks'
import { styleMap } from '../utils/mapColours'
import { spread, spreadBoxes } from '../utils/spread'
import { countKinds, findZones, type Zone } from '../utils/zones'
import { load, save } from '../utils/storage'

// MapLibre prepares map tiles in the background, using this helper file.
setWorkerUrl(workerUrl)

type Stage = 'finding' | 'flying' | 'nearby' | 'faraway' | 'blocked'
type Panel =
  | { type: 'details'; id: string }
  | { type: 'create'; place?: Place }
  | null
type Bubble = { marker: Marker; root: Root; button: HTMLElement; zone: Zone }
type Pin = { marker: Marker; root: Root; button: HTMLElement; wait: number }

// Space covered by the filters above and the cards below.
const BROWSE = { top: 140, bottom: 230, left: 0, right: 0 }
const FILTERS: { kind: Kind; label: string; one: string; many: string }[] = [
  { kind: 'event', label: 'Events', one: 'event', many: 'events' },
  { kind: 'cafe', label: 'Cafés', one: 'café', many: 'cafés' },
  { kind: 'meetup', label: 'Meet-ups', one: 'meet-up', many: 'meet-ups' },
]
// Further out than this, places in the same area join into one bubble.
const BUBBLES_BELOW = 12.5
const ZONE = 'zone:'
// The mascot's own spot: on the right of the screen, just above the location button.
const catSpot = (map: MapLibre): [number, number] => [map.getContainer().clientWidth - 45, map.getContainer().clientHeight - 240]
// "2 events, 3 cafés"
const describe = (items: Listing[]) =>
  countKinds(items).map(({ kind, count }) => {
    const { one, many } = FILTERS.find((filter) => filter.kind === kind)!
    return `${count} ${count === 1 ? one : many}`
  }).join(', ')
const samples = getListings()
const phoneMode = matchMedia('(prefers-color-scheme: dark)')

export function MapScreen({ onBack, onArrive }: { onBack: () => void; onArrive: () => void }) {
  const container = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibre | null>(null)
  const stopSpin = useRef(() => {})
  const pins = useRef(new Map<string, Pin>())
  const bubbles = useRef(new Map<string, Bubble>())
  const catPin = useRef<Marker | null>(null)
  const guide = useRef<CatGuide | null>(null)
  const youPin = useRef<Marker | null>(null)
  // Sends the mascot back to its spot on the right.
  const sendHome = useRef(() => {})
  const stopWaiting = useRef(() => {})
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
  const [routeId, setRouteId] = useState<string | null>(null)
  const [way, setWay] = useState<{ points: Position[]; rough: boolean } | null>(null)
  const [arrived, setArrived] = useState<Listing | null>(null)
  const [celebrating, setCelebrating] = useState<Listing | null>(null)
  // Dark mode follows the phone until someone taps the button. After that it remembers their choice.
  const [phoneDark, setPhoneDark] = useState(() => phoneMode.matches)
  const [chosenDark, setChosenDark] = useState<boolean | null>(() => load('nearby-dark', null))
  const dark = chosenDark ?? phoneDark
  const darkNow = useRef(dark)
  const styled = useRef(false)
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
  const where = useRef(me)
  useEffect(() => {
    latest.current = visible
    joinedNow.current = joined
    where.current = me
  }, [visible, joined, me])

  const selected = panel?.type === 'details' ? everything.find((item) => item.id === panel.id) : undefined
  const selectedId = selected?.id
  const destination = everything.find((item) => item.id === routeId)
  // The route shows on the details screen too, in the strip of map above the panel.
  const goal = (selected ?? destination)?.place.position
  const target = goal && me && distanceInKm(me, goal) >= 0.05 ? goal : undefined
  const landed = stage === 'nearby'
  const onGlobe = !hasLeft && (stage === 'finding' || stage === 'blocked')

  // Make the map once.
  useEffect(() => {
    const element = container.current!
    const pinStore = pins.current
    const bubbleStore = bubbles.current
    const map = new MapLibre({
      container: element,
      style: 'https://tiles.openfreemap.org/styles/positron',
      center: [78, 15],
      zoom: 0.75,
      attributionControl: { compact: true },
    })
    mapRef.current = map
    // Keep the map credits closed behind the small "i" until someone taps it.
    const credits = element.querySelector('.maplibregl-ctrl-attrib')
    credits?.classList.add('maplibregl-compact')
    credits?.classList.remove('maplibregl-compact-show')
    credits?.removeAttribute('open')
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
      styled.current = true
      styleMap(map, darkNow.current ? NIGHT : DAY)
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
      styled.current = false
      element.removeEventListener('pointerdown', stop)
      element.removeEventListener('wheel', stop)
      element.removeEventListener('keydown', stop)
      pinStore.clear()
      bubbleStore.clear()
      catPin.current = null
      guide.current = null
      youPin.current = null
      map.remove()
    }
  }, [])

  useEffect(() => {
    const follow = () => setPhoneDark(phoneMode.matches)
    phoneMode.addEventListener('change', follow)
    return () => phoneMode.removeEventListener('change', follow)
  }, [])
  useEffect(() => {
    darkNow.current = dark
    container.current?.classList.toggle('night', dark)
    if (mapRef.current && styled.current) paint(mapRef.current, dark ? NIGHT : DAY)
  }, [dark])
  function switchDark() {
    setChosenDark(!dark)
    save('nearby-dark', !dark)
  }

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
      button.setAttribute('aria-label', item.date ? `${item.title}, ${formatDate(item.date)}` : item.title)
      button.addEventListener('click', (event) => {
        event.stopPropagation()
        setRouteId(null)
        setActiveId(item.id)
      })
      const root = createRoot(button)
      const marker = new Marker({ element }).setLngLat(item.place.position).addTo(map)
      store.set(item.id, { marker, root, button, wait: wait + index * 110 })
    })

    // One bubble for every area that has several places.
    const areas = bubbles.current
    const zones = findZones(visible)
    for (const [name, bubble] of areas) {
      if (zones.some((zone) => zone.name === name)) continue
      bubble.marker.remove()
      setTimeout(() => bubble.root.unmount())
      areas.delete(name)
    }
    for (const zone of zones) {
      const known = areas.get(zone.name)
      if (known) {
        known.zone = zone
        known.marker.setLngLat(zone.position)
        continue
      }
      const element = document.createElement('div')
      element.className = 'zone-spot tucked'
      const button = document.createElement('button')
      button.type = 'button'
      button.className = 'zone'
      button.addEventListener('click', (event) => {
        event.stopPropagation()
        openZone(zone.name)
      })
      element.append(button)
      const marker = new Marker({ element }).setLngLat(zone.position).addTo(map)
      areas.set(zone.name, { marker, root: createRoot(button), button, zone })
    }

    // Always the same order, so moving the mascot never moves a pin.
    const steady = [...visible].sort((a, b) => a.id.localeCompare(b.id))
    const point = (position: Position) => {
      const { x, y } = map.project(position)
      return { x, y }
    }
    const arrange = () => {
      // Names appear only when you are close enough for them to fit.
      map.getContainer().classList.toggle('close-up', map.getZoom() >= 14.5)
      const joinedUp = map.getZoom() < BUBBLES_BELOW
      const inside = new Set(joinedUp ? zones.flatMap((zone) => zone.items.map((item) => item.id)) : [])
      for (const [id, pin] of store) pin.marker.getElement().classList.toggle('tucked', inside.has(id))
      for (const [, bubble] of areas) bubble.marker.getElement().classList.toggle('tucked', !joinedUp)
      const visitingZone = visiting.current?.startsWith(ZONE) ? visiting.current.slice(ZONE.length) : null
      // The bubble under the mascot has opened or gone, so it goes back to its spot.
      if (visitingZone && (!joinedUp || !areas.has(visitingZone))) sendHome.current()

      if (joinedUp) {
        const single = steady.filter((item) => !inside.has(item.id))
        const homes = [
          ...zones.map((zone) => {
            const { button } = areas.get(zone.name)!
            return { ...point(zone.position), width: button.offsetWidth + 8, height: button.offsetHeight + 10 }
          }),
          ...single.map((item) => ({ ...point(item.place.position), width: 76, height: 68 })),
        ]
        const moves = spreadBoxes(homes)
        zones.forEach((zone, i) => {
          const { x, y } = moves[i]
          areas.get(zone.name)!.button.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`
          // A mascot on this bubble, or on a place inside it, stands on top of the bubble.
          const guest = visiting.current === ZONE + zone.name ? zone.position : zone.items.find((item) => item.id === visiting.current)?.place.position
          if (!guest) return
          const [middle, from] = [point(zone.position), point(guest)]
          catPin.current?.setOffset([middle.x + x - from.x, middle.y + y - from.y - 24])
        })
        single.forEach((item, i) => {
          const { x, y } = moves[zones.length + i]
          store.get(item.id)!.button.style.transform = `translate(${x}px, ${y}px)`
          if (visiting.current === item.id) catPin.current?.setOffset([x, y - 20])
        })
        for (const id of inside) store.get(id)!.button.style.transform = ''
        return
      }
      // Dates are wide, so pins need more room sideways than up and down.
      const WIDER = 1.55
      const homes = steady.map((item) => map.project(item.place.position))
      const moves = spread(homes.map(({ x, y }) => ({ x: x / WIDER, y })), 50).map(({ x, y }) => ({ x: x * WIDER, y }))
      steady.forEach((item, i) => {
        const pin = store.get(item.id)
        if (!pin) return
        const { x, y } = moves[i]
        pin.button.style.transform = `translate(${x}px, ${y}px)`
        // The mascot stands on top of the pin and stays with it at every zoom.
        if (visiting.current === item.id) catPin.current?.setOffset([x, y - 20])
      })
      if (visiting.current && !visiting.current.startsWith(ZONE) && !store.has(visiting.current)) {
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

  // What each pin shows: its kind, the day (cafés have none, they are always there),
  // a tick when you are going, and its name when you zoom in.
  useEffect(() => {
    if (!landed) return
    for (const item of visible) {
      const pin = pins.current.get(item.id)
      const going = !!item.mine || joined.includes(item.id)
      pin?.root.render(
        <>
          <span className="pin-face" style={{ animationDelay: `${pin.wait}ms` }}><Icon name={kindIcon[item.kind]} size={24} /></span>
          <span className="pin-notes" style={{ animationDelay: `${pin.wait + 350}ms` }}>
            {item.date && <span className="pin-day">{formatDay(item.date)}</span>}
            <span className="pin-name">{item.place.name}</span>
          </span>
          {going && <span className="pin-tick" style={{ animationDelay: `${pin.wait + 350}ms` }}><Icon name="Check" size={12} /></span>}
        </>,
      )
    }
    // Each bubble shows its area and how many of each kind are inside.
    for (const [name, { root, button, zone }] of bubbles.current) {
      const counts = countKinds(zone.items)
      button.setAttribute('aria-label', `${name}: ${describe(zone.items)}. Zoom in`)
      root.render(
        <span className="zone-face">
          <strong>{name}</strong>
          <span>{counts.map(({ kind: type, count }) => <span key={type} className={`zone-count ${type}`}><i><Icon name={kindIcon[type]} size={14} /></i>{count}</span>)}</span>
          {zone.items.some((item) => item.mine || joined.includes(item.id)) && <span className="pin-tick"><Icon name="Check" size={12} /></span>}
        </span>,
      )
    }
    // The bubbles have their real size only now, so make room for them.
    requestAnimationFrame(() => rearrange.current())
  }, [visible, landed, joined])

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
    sendHome.current()
    // The extra space at the bottom keeps every pin clear of the mascot.
    // Short screens need that space for the map instead.
    const short = map.getContainer().clientHeight < 750
    const [top, bottom] = short ? [104, 24] : [78, 108]
    map.fitBounds(bounds, { padding: { top, left: 64, right: 64, bottom }, maxZoom: 14, duration: 900 })
    guide.current?.say(`I found ${describe(visible)}!`)
    guide.current?.look(0, 0)
    // Only when the filters or your location change, not when a meet-up is added.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, thisWeek, landed, me])

  // A blue dot shows where you are.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !me) return
    if (!youPin.current) {
      const element = document.createElement('div')
      element.className = 'you-dot'
      element.setAttribute('role', 'img')
      element.setAttribute('aria-label', 'You are here')
      youPin.current = new Marker({ element }).setLngLat(me).addTo(map)
    }
    youPin.current.setLngLat(me)
  }, [me])

  // Highlight the chosen place, move the map to it, and have the cat look that way.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !landed) return
    const focusId = selectedId ?? routeId ?? activeId
    for (const [id, pin] of pins.current) pin.marker.getElement().classList.toggle('selected', id === focusId)
    const item = everything.find((entry) => entry.id === focusId)
    // Dropping the mascot on a pin shows its information without moving the map.
    const dropped = justDropped.current
    justDropped.current = false
    if (!item || dropped || target) return
    const padding = selectedId ? { top: 70, bottom: map.getContainer().clientHeight * 0.66, left: 0, right: 0 } : BROWSE
    map.easeTo({ center: item.place.position, zoom: Math.max(map.getZoom(), 15.5), padding, duration: 700 })
    if (me && visiting.current !== item.id) {
      const from = map.project(catPin.current?.getLngLat() ?? me)
      const to = map.project(item.place.position)
      guide.current?.look(to.x - from.x, to.y - from.y)
      guide.current?.tell({
        title: travelTime(me, item.place.position),
        lines: [],
        actions: distanceInKm(me, item.place.position) < 0.05 ? [] : [{ label: 'Show the way', onTap: () => showWay(item.id) }],
      })
    }
  }, [activeId, selectedId, routeId, target, landed, everything, me])

  // The mascot stays quiet while a panel is open.
  useEffect(() => {
    container.current?.classList.toggle('reading', !!panel)
    // Only the place you are going to stays, so nothing covers the route.
    container.current?.classList.toggle('on-route', !!target)
  }, [panel, target])

  // Ask for the way from you to the chosen place.
  useEffect(() => {
    if (!me || !target) return
    const asking = new AbortController()
    const timer = setTimeout(() => asking.abort(), 8000)
    let left = false
    findRoute(me, target, asking.signal)
      .then((points) => { if (!left) setWay({ points, rough: false }) })
      .catch(() => { if (!left) setWay({ points: [me, target], rough: true }) })
      .finally(() => clearTimeout(timer))
    return () => {
      left = true
      asking.abort()
      clearTimeout(timer)
      setWay(null)
    }
  }, [target, me])

  // Fit you, the place and the way between them into the part of the map you can see.
  const inDetails = !!selectedId
  useEffect(() => {
    const map = mapRef.current
    if (!map || !me || !target) return
    const bounds = new LngLatBounds()
    for (const point of way?.points ?? [me, target]) bounds.extend(point)
    map.setPadding(inDetails ? { top: 70, bottom: map.getContainer().clientHeight * 0.66, left: 0, right: 0 } : BROWSE)
    map.fitBounds(bounds, {
      padding: inDetails ? { top: 34, left: 60, right: 60, bottom: 46 } : { top: 24, left: 50, right: 50, bottom: 112 },
      maxZoom: 16,
      duration: 900,
    })
  }, [way, target, me, inDetails])

  // Highlight the way, drawn from start to finish.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !way) return
    const { points, rough } = way
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const line = (part: Position[]) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: part } })
    map.addSource('route', { type: 'geojson', data: line(calm ? points : points.slice(0, 2)) })
    const layout = { 'line-cap': 'round', 'line-join': 'round' } as const
    map.addLayer({ id: 'route-edge', type: 'line', source: 'route', layout, paint: { 'line-color': '#fff', 'line-width': 12 } })
    map.addLayer({ id: 'route', type: 'line', source: 'route', layout, paint: { 'line-color': '#1cb0f6', 'line-width': 7, ...(rough && { 'line-dasharray': [0.1, 1.8] }) } })
    let frame = 0
    const start = performance.now()
    const grow = (now: number) => {
      const done = Math.max(0, Math.min((now - start) / 1400, 1))
      const source = map.getSource('route') as GeoJSONSource | undefined
      source?.setData(line(points.slice(0, Math.max(2, Math.ceil(points.length * done)))))
      if (done < 1) frame = requestAnimationFrame(grow)
    }
    if (!calm) frame = requestAnimationFrame(grow)
    return () => {
      cancelAnimationFrame(frame)
      if (!mapRef.current?.style) return
      for (const id of ['route', 'route-edge']) if (map.getLayer(id)) map.removeLayer(id)
      if (map.getSource('route')) map.removeSource('route')
    }
  }, [way])

  // Zoom in until the bubble opens into its pins.
  function openZone(name: string) {
    const map = mapRef.current
    const zone = bubbles.current.get(name)?.zone
    if (!map || !zone) return
    sendHome.current()
    setActiveId(null)
    const bounds = new LngLatBounds()
    zone.items.forEach((item) => bounds.extend(item.place.position))
    map.fitBounds(bounds, { padding: { top: 82, left: 76, right: 76, bottom: 112 }, maxZoom: 15, duration: 900 })
    guide.current?.say(`${zone.items.length} places in ${name}`)
  }

  function showWay(id: string) {
    sendHome.current()
    guide.current?.say('This way!')
    setPanel(null)
    setActiveId(id)
    setRouteId(id)
  }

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

  // The mascot waits on the right, so it never covers a place. Drop it on a pin to
  // read about that place, or on an empty spot to look around from there.
  function placeCat(map: MapLibre) {
    stopWaiting.current()
    catPin.current?.remove()
    visiting.current = null
    const cat = createCat()
    const marker = new Marker({ element: cat.element, anchor: 'bottom', draggable: true }).setLngLat(map.unproject(catSpot(map))).addTo(map)
    const feet = () => map.project(marker.getLngLat()).add(marker.getOffset())
    let waiting = true
    const stay = () => { if (waiting) marker.setLngLat(map.unproject(catSpot(map))) }
    const goHome = () => {
      waiting = true
      visiting.current = null
      marker.setOffset([0, 0])
      cat.element.classList.add('waiting')
      stay()
    }
    map.on('move', stay)
    map.on('resize', stay)
    stopWaiting.current = () => {
      map.off('move', stay)
      map.off('resize', stay)
    }
    // The closest pin that the mascot is touching, with its feet or its body.
    const pinUnder = (except?: string | null) => {
      const frame = map.getContainer().getBoundingClientRect()
      const { x: footX, y: footY } = feet()
      let best: { id: string; distance: number } | null = null
      for (const [id, { button, marker: pin }] of pins.current) {
        if (id === except || pin.getElement().classList.contains('tucked')) continue
        const box = button.getBoundingClientRect()
        const [x, y] = [box.left + box.width / 2 - frame.left, box.top + box.height / 2 - frame.top]
        const distance = Math.min(Math.hypot(x - footX, y - footY), Math.hypot(x - footX, y - footY + 32))
        if (distance < 30 && (!best || distance < best.distance)) best = { id, distance }
      }
      return best?.id ?? null
    }
    // The area bubble that the mascot is touching.
    const zoneUnder = () => {
      const frame = map.getContainer().getBoundingClientRect()
      const { x, y } = feet()
      for (const [name, { button, marker: spot }] of bubbles.current) {
        if (spot.getElement().classList.contains('tucked')) continue
        const box = button.getBoundingClientRect()
        const [left, top] = [box.left - frame.left, box.top - frame.top]
        if (x > left && x < left + box.width && y > top - 6 && y - 40 < top + box.height) return name
      }
      return null
    }
    const highlight = (id: string | null, area: string | null = null) => {
      for (const [name, { marker: spot }] of bubbles.current) spot.getElement().classList.toggle('selected', name === area)
      for (const [key, pin] of pins.current) pin.marker.getElement().classList.toggle('selected', key === id)
    }
    const leave = () => {
      waiting = false
      cat.element.classList.remove('waiting')
      visiting.current = null
    }
    // On a pin, the mascot stands a little above the real spot. This makes the spot
    // you see its real one, so it never jumps when you pick it up.
    const settle = () => {
      const spot = feet()
      marker.setOffset([0, 0])
      marker.setLngLat(map.unproject(spot))
    }
    // Slide the map down if the speech bubble would cover the filters.
    const keepClear = () => {
      const filters = map.getContainer().parentElement?.querySelector('.filters')?.getBoundingClientRect()
      const bubbleHeight = cat.element.querySelector<HTMLElement>('.cat-says')!.offsetHeight + 8
      const hidden = (filters?.bottom ?? 0) + 10 - (cat.element.getBoundingClientRect().top - bubbleHeight)
      if (hidden > 0) map.panBy([0, -hidden], { duration: 400 })
    }
    const drop = (byHand: boolean, except?: string | null) => {
      const id = pinUnder(except)
      const item = latest.current.find((entry) => entry.id === id)
      cat.look(0, 0)
      const [now, spot] = [feet(), catSpot(map)]
      if (!item && byHand && Math.hypot(now.x - spot[0], now.y - spot[1]) < 50) {
        highlight(null)
        setActiveId(null)
        return goHome()
      }
      const area = item ? null : zoneUnder()
      const zone = area && except !== ZONE + area ? bubbles.current.get(area)?.zone : null
      if (zone) {
        visiting.current = ZONE + zone.name
        marker.setLngLat(zone.position)
        highlight(null)
        setActiveId(null)
        setRouteId(null)
        rearrange.current()
        const next = zone.items.flatMap((entry) => entry.date ?? []).sort()[0]
        cat.tell({
          title: zone.name,
          lines: [describe(zone.items), next ? `Next one: ${formatDay(next)}` : 'Always open to visit'],
          actions: [{ label: 'Look closer', onTap: () => openZone(zone.name) }],
        })
        keepClear()
        return
      }
      movedByHand.current = true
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
      setRouteId(null)
      marker.setLngLat(item.place.position)
      rearrange.current()
      highlight(item.id)
      setActiveId(item.id)
      // You have not moved, only the mascot has. A fresh copy redraws the cards.
      setMe((spot) => spot && [...spot])
      const { one } = FILTERS.find((filter) => filter.kind === item.kind)!
      const going = (item.going ?? 0) + (joinedNow.current.includes(item.id) ? 1 : 0)
      cat.tell({
        title: item.title,
        lines: [
          item.date ? formatDate(item.date) : `${one[0].toUpperCase()}${one.slice(1)} in ${item.place.area}`,
          `${item.level} · ${item.date ? `${learners(going)} going` : `${learners(item.visits ?? 0)} visited`}`,
          ...(where.current ? [travelTime(where.current, item.place.position)] : []),
        ],
        actions: [
          { label: 'Show the way', onTap: () => showWay(item.id) },
          { label: 'See more', onTap: () => setPanel({ type: 'details', id: item.id }) },
        ],
      })
      keepClear()
    }
    marker.on('dragstart', () => { leave(); cat.lift() })
    marker.on('drag', () => {
      const id = pinUnder()
      highlight(id, id ? null : zoneUnder())
    })
    marker.on('dragend', () => { settle(); cat.drop(); drop(true) })
    cat.onNudge((x, y) => {
      const from = visiting.current
      leave()
      settle()
      const spot = feet()
      marker.setLngLat(map.unproject([spot.x + x, spot.y + y]))
      drop(false, from)
    })
    goHome()
    sendHome.current = goHome
    guide.current = cat
    catPin.current = marker
  }

  const showBangalore = () =>
    flyTo(BANGALORE, 12, (map) => {
      placeCat(map)
      setMe(BANGALORE)
      setStage('nearby')
    })

  // On a second try, a browser that still won't share a location opens the middle
  // of Bangalore, and the mascot can be moved to the right spot. Nobody gets stuck.
  function findMe(secondTry = false) {
    setPanel(null)
    setRouteId(null)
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
          placeCat(map)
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
    finding: ['Finding you', 'Choose Allow to see what’s around you.'],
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
      {landed && !panel && !destination && (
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
          <button type="button" className="round-button dark-switch" aria-label="Dark map" aria-pressed={dark} onClick={switchDark}>
            <span key={String(dark)}><Icon name={dark ? 'Sun' : 'Moon'} size={24} /></span>
          </button>
        </div>
      )}

      {failed && <p className="map-message" role="alert">The map couldn’t load. Check your internet and refresh.</p>}

      <div className="map-bottom">
        {landed && (
          <div className="map-tools">
            {kind === 'meetup' && !destination && (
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
              <h1>{card[0]}{stage === 'finding' && <Dots />}</h1>
              <p>{card[1]}</p>
              {(stage === 'blocked' || (stage === 'finding' && slow)) && <button type="button" className="button primary" onClick={() => findMe(true)}>Locate me</button>}
              {stage === 'faraway' && <button type="button" className="button primary" onClick={showBangalore}>See Bangalore</button>}
            </section>
          )}
        </div>
      </div>

      {landed && !panel && destination && me && <RouteCard item={destination} me={me} state={!way ? 'loading' : way.rough ? 'rough' : 'ready'} onClose={() => setRouteId(null)} />}
      {landed && !panel && !destination && (
        <Carousel key={`${kind}-${thisWeek}-${me}`} items={visible} activeId={activeId} me={me} isGoing={isGoing}
          onActive={setActiveId} onOpen={(id) => { setActiveId(id); setPanel({ type: 'details', id }) }} />
      )}

      {selected && (
        <Sheet key={selected.id} label={selected.title} onClose={() => setPanel(null)}>
          <ListingDetails item={selected} me={me} joined={joined.includes(selected.id)} onToggleJoin={() => toggleJoin(selected)}
            onMeetHere={() => setPanel({ type: 'create', place: selected.place })} onCancel={() => cancel(selected)} onArrive={() => setArrived(selected)}
            onRoute={() => showWay(selected.id)} />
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
