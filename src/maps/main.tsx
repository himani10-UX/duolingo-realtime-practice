// A page for comparing map ideas. It only exists on the laptop: the published site never includes it.
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { LngLatBounds, Map as MapLibre, Marker, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import '@fontsource-variable/nunito'
import '../styles/base.css'
import './maps.css'
import { Carousel } from '../components/Carousel'
import { Cat } from '../components/Cat'
import { Icon, kindIcon } from '../components/Icon'
import { getListings } from '../data/api'
import { formatDay } from '../utils/format'
import { styleMap } from '../utils/mapColours'
import { spreadBoxes } from '../utils/spread'
import { countKinds, findZones } from '../utils/zones'
import { addBuildings, type Idea, ideas } from './looks'

setWorkerUrl(workerUrl)

const items = getListings()
const zones = findZones(items)
const CAFE = items.find((item) => item.title === 'Harima')!
type View = 'city' | 'area' | 'place'
const views: [View, string][] = [['city', 'Whole city'], ['area', 'One area'], ['place', 'One café']]

function Phone({ look, view }: { look: Idea; view: View }) {
  const box = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibre | null>(null)

  useEffect(() => {
    const element = box.current!
    const map = new MapLibre({ container: element, style: 'https://tiles.openfreemap.org/styles/positron', center: [77.605, 12.95], zoom: 11, attributionControl: { compact: true } })
    mapRef.current = map
    map.on('style.load', () => { styleMap(map, look); map.setProjection({ type: 'mercator' }); if (look.building) addBuildings(map, look.building) })
    map.once('load', () => {
      const credits = element.querySelector('.maplibregl-ctrl-attrib')
      credits?.classList.remove('maplibregl-compact-show')
      credits?.removeAttribute('open')
    })

    const things = [
      ...zones.map((zone) => ({ far: true, near: false, position: zone.position, width: 132, height: 60, markup: (
        <span className="zone"><span className="zone-face"><strong>{zone.name}</strong><span>{countKinds(zone.items).map(({ kind, count }) => <span key={kind} className={`zone-count ${kind}`}><i><Icon name={kindIcon[kind]} size={14} /></i>{count}</span>)}</span></span></span>
      ) })),
      ...items.map((item) => ({ far: !zones.some((zone) => zone.items.includes(item)), near: true, position: item.place.position, width: 72, height: 64, markup: (
        <span className={`pin ${item.kind}`}>
          <span className="pin-face"><Icon name={kindIcon[item.kind]} size={24} /></span>
          <span className="pin-notes">{item.date && <span className="pin-day">{formatDay(item.date)}</span>}<span className="pin-name">{item.place.name}</span></span>
        </span>
      ) })),
    ].map((thing) => {
      const spot = document.createElement('div')
      spot.className = thing.near ? 'pin-spot' : 'zone-spot'
      const root = createRoot(spot)
      root.render(thing.markup)
      return { ...thing, spot, root, marker: new Marker({ element: spot }).setLngLat(thing.position).addTo(map) }
    })
    // Bubbles from far away, pins from close by, and nothing on top of anything else.
    const arrange = () => {
      const far = map.getZoom() < 12.5
      element.classList.toggle('close-up', map.getZoom() >= 14.5)
      const shown = things.filter((thing) => {
        const show = far ? thing.far : thing.near
        thing.spot.classList.toggle('tucked', !show)
        return show
      })
      const moves = spreadBoxes(shown.map(({ position, width, height }) => ({ ...map.project(position), width, height })))
      shown.forEach(({ marker }, i) => marker.setOffset([moves[i].x, moves[i].y]))
    }
    map.on('move', arrange)
    map.on('load', arrange)
    arrange()
    return () => { setTimeout(() => things.forEach(({ root }) => root.unmount())); map.remove() }
  }, [look])

  useEffect(() => {
    const map = mapRef.current!
    const padding = { top: 90, bottom: 170, left: 76, right: 76 }
    const pitch = look.building ? (view === 'city' ? 25 : 55) : 0
    if (view === 'place') map.easeTo({ center: CAFE.place.position, zoom: 15.6, pitch, bearing: look.building ? -20 : 0, padding: { top: 90, bottom: 150, left: 0, right: 0 }, duration: 900 })
    else {
      map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 })
      const bounds = new LngLatBounds()
      const inside = view === 'city' ? items : zones.find(({ name }) => name === 'Central Bangalore')!.items
      inside.forEach((item) => bounds.extend(item.place.position))
      map.fitBounds(bounds, { padding, pitch, bearing: 0, maxZoom: 14.3, duration: 900 })
    }
  }, [view, look])

  return (
    <article>
      <div className={`map-phone ${look.id}`}>
        <div ref={box} className={look.id === 'night' ? 'map night' : 'map'} />
        <div className="phone-top">
          <div className="map-title"><span className="flag-jp" />Practise Japanese nearby</div>
          <div className="phone-chips"><span className="chip event"><Icon name="Ticket" size={18} />Events</span><span className="chip cafe"><Icon name="Coffee" size={18} />Cafés</span><span className="chip meetup"><Icon name="People" size={18} />Meet-ups</span></div>
        </div>
        <span className="phone-cat"><Cat /></span>
        <Carousel items={view === 'place' ? [CAFE] : [items.find(({ kind }) => kind === 'event')!]} activeId={null} me={null} isGoing={() => false} onActive={() => {}} onOpen={() => {}} />
      </div>
      <h2>{look.name}</h2>
      <p>{look.idea}</p>
      <p><b>Good:</b> {look.good}</p>
      <p><b>Watch out:</b> {look.careful}</p>
    </article>
  )
}

function Page() {
  const [view, setView] = useState<View>('area')
  return (
    <>
      <div className="maps-bar"><div className="when">{views.map(([id, label]) => <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>)}</div></div>
      <div className="maps">{ideas.map((look) => <Phone key={look.id} look={look} view={view} />)}</div>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<Page />)
