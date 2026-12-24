// A page for comparing globe ideas. It only exists on the laptop: the published site never includes it.
import { useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { Map as MapLibre, Marker, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import '@fontsource-variable/nunito'
import '../styles/base.css'
import './globes.css'
import { Cat } from '../components/Cat'
import { Icon, kindIcon } from '../components/Icon'
import type { Kind } from '../types'

setWorkerUrl(workerUrl)

type Look = { id: string; name: string; idea: string; land: string; edge: string; sea: string; pins?: boolean }
const looks: Look[] = [
  { id: 'toy', name: '1. Toy globe', idea: 'Thick and chunky, like a Duolingo button.', land: '#58cc02', edge: '#46a302', sea: '#1cb0f6' },
  { id: 'sky', name: '2. Little world', idea: 'Soft sky and clouds, with places popping up.', land: '#89e219', edge: '#61b800', sea: '#84d8ff', pins: true },
  { id: 'night', name: '3. Night quest', idea: 'Purple like the Quests screen, with stars.', land: '#ce82ff', edge: '#8f4fc9', sea: '#4b2a86' },
]
const spots: [Kind, number, number][] = [
  ['cafe', 139, 36], ['event', 77, 20], ['meetup', 2, 47], ['event', -74, 41], ['cafe', -47, -20],
  ['meetup', 134, -25], ['cafe', 28, 8], ['event', 100, 60], ['meetup', -105, 55], ['event', 25, -28],
]

function Globe({ look }: { look: Look }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const map = new MapLibre({
      container: box.current!, style: 'https://tiles.openfreemap.org/styles/positron',
      center: [85, 18], zoom: 1.05, attributionControl: { compact: true }, scrollZoom: false,
    })
    map.on('style.load', () => {
      map.setProjection({ type: 'globe' })
      for (const layer of map.getStyle().layers) if (!['background', 'water'].includes(layer.id)) map.setLayoutProperty(layer.id, 'visibility', 'none')
      map.setPaintProperty('background', 'background-color', look.land)
      // The sea is drawn twice, the top one slightly lower, so the land gets a thick edge.
      map.setPaintProperty('water', 'fill-color', look.edge)
      map.addLayer({ id: 'sea', type: 'fill', source: 'openmaptiles', 'source-layer': 'water', paint: { 'fill-color': look.sea, 'fill-translate': [0, 5], 'fill-translate-anchor': 'viewport', 'fill-antialias': false } })
    })
    if (look.pins) spots.forEach(([kind, lng, lat], i) => {
      const element = document.createElement('div')
      element.className = 'globe-pin'
      createRoot(element).render(<span className={`badge ${kind}`} style={{ animationDelay: `${i * 0.25}s` }}><Icon name={kindIcon[kind]} size={18} /></span>)
      new Marker({ element, opacityWhenCovered: '0' }).setLngLat([lng, lat]).addTo(map)
    })
    // Fold the map credits into their (i) button.
    map.once('load', () => {
      const credits = box.current?.querySelector('.maplibregl-ctrl-attrib')
      credits?.classList.remove('maplibregl-compact-show')
      credits?.removeAttribute('open')
    })
    let frame = 0
    let last = performance.now()
    const spin = (now: number) => {
      const { lng, lat } = map.getCenter()
      map.setCenter([lng + Math.min(now - last, 50) * 0.008, lat])
      last = now
      frame = requestAnimationFrame(spin)
    }
    const stop = () => cancelAnimationFrame(frame)
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) frame = requestAnimationFrame(spin)
    map.on('mousedown', stop)
    map.on('touchstart', stop)
    return () => { stop(); map.remove() }
  }, [look])

  return (
    <article>
      <div className={`globe-phone ${look.id}`}>
        {look.id === 'night' && Array.from({ length: 26 }, (_, i) => <i key={i} className="star" style={{ left: `${(i * 37) % 96 + 2}%`, top: `${(i * 23) % 70 + 2}%`, scale: `${0.5 + (i % 3) * 0.4}`, animationDelay: `${(i % 7) * 0.4}s` }} />)}
        {look.id === 'sky' && <i className="sun" />}
        <i className="ball-back" />
        <div ref={box} className="globe-map" />
        <i className="ball-shade" />
        {look.id === 'sky' && <><i className="cloud a" /><i className="cloud b" /><i className="cloud c" /></>}
        {look.id === 'night' && <div className="orbit"><Cat /></div>}
        <section className="card"><h1>Finding you…</h1><p>Choose Allow to see what’s around you.</p></section>
      </div>
      <h2>{look.name}</h2>
      <p>{look.idea}</p>
    </article>
  )
}

createRoot(document.getElementById('root')!).render(<div className="globes">{looks.map((look) => <Globe key={look.id} look={look} />)}</div>)
