// The guide cat. An original drawing, made from simple flat shapes.
export const cat = `
<svg viewBox="0 0 80 88" width="58" height="64" aria-hidden="true">
  <ellipse cx="40" cy="82" rx="20" ry="5" fill="#4b4b4b" opacity=".18"/>
  <path class="cat-tail" d="M61 66c13 1 15-9 11-16" fill="none" stroke="#e58600" stroke-width="8" stroke-linecap="round"/>
  <rect x="21" y="44" width="38" height="36" rx="17" fill="#ff9600"/>
  <ellipse cx="40" cy="67" rx="11" ry="11" fill="#ffd9a0"/>
  <path d="M11 30V9c0-5 5-6 8-3l11 10h20L61 6c3-3 8-2 8 3v21z" fill="#ff9600"/>
  <path d="M17 21v-8l8 7zM63 21v-8l-8 7z" fill="#ffb8b8"/>
  <rect x="9" y="15" width="62" height="42" rx="20" fill="#ff9600"/>
  <path d="M40 16v8M31 17v5M49 17v5" stroke="#e58600" stroke-width="4" stroke-linecap="round"/>
  <g class="cat-eyes">
    <ellipse cx="27" cy="36" rx="9" ry="10" fill="#fff"/><ellipse cx="53" cy="36" rx="9" ry="10" fill="#fff"/>
    <g class="cat-pupils">
      <ellipse cx="28" cy="37" rx="5" ry="6" fill="#4b4b4b"/><ellipse cx="52" cy="37" rx="5" ry="6" fill="#4b4b4b"/>
      <circle cx="30" cy="34" r="2" fill="#fff"/><circle cx="54" cy="34" r="2" fill="#fff"/>
    </g>
  </g>
  <rect x="36" y="43" width="8" height="5" rx="2.5" fill="#ff7878"/>
  <path d="M34 49q3 4 6 0q3 4 6 0" fill="none" stroke="#4b4b4b" stroke-width="2.5" stroke-linecap="round"/>
  <rect x="26" y="75" width="12" height="8" rx="4" fill="#ffb14d"/><rect x="42" y="75" width="12" height="8" rx="4" fill="#ffb14d"/>
</svg>`

const greetings = ['こんにちは！ Konnichiwa!', '行きましょう！ Let’s go!', 'がんばって！ You can do it!']

export type PlaceInfo = { title?: string; lines: string[]; actions: { label: string; onTap: () => void }[] }

export type CatGuide = {
  element: HTMLElement
  say: (text: string) => void
  // Keeps a place's information open until the mascot is moved.
  tell: (place: PlaceInfo) => void
  look: (x: number, y: number) => void
  lift: () => void
  drop: () => void
  onNudge: (move: (x: number, y: number) => void) => void
}

const ARROWS: Record<string, [number, number]> = { ArrowUp: [0, -24], ArrowDown: [0, 24], ArrowLeft: [-24, 0], ArrowRight: [24, 0] }

export function createCat(): CatGuide {
  const element = document.createElement('div')
  element.className = 'cat'
  // The map moves the outer element, so the bounce goes on the inner one.
  element.innerHTML = `<p class="cat-says" role="status" hidden></p><button type="button" class="cat-bounce" aria-label="Guide cat. Drag it onto a place, or use the arrow keys, to see what is there">${cat}</button>`
  const bubble = element.querySelector<HTMLElement>('.cat-says')!
  const pupils = element.querySelector<SVGGElement>('.cat-pupils')!
  const body = element.querySelector<HTMLElement>('.cat-bounce')!
  let timer = 0
  let next = 0

  // Slide the speech bubble sideways when the mascot is near the edge of the screen.
  const keepInside = () => {
    const screen = element.closest('.map')?.getBoundingClientRect()
    if (bubble.hidden || !screen) return
    const middle = element.getBoundingClientRect().left + element.offsetWidth / 2
    const room = bubble.offsetWidth / 2 + 10
    const shift = Math.max(screen.left + room - middle, Math.min(0, screen.right - room - middle))
    const most = bubble.offsetWidth / 2 - 20
    bubble.style.setProperty('--shift', `${Math.max(-most, Math.min(most, shift))}px`)
    requestAnimationFrame(keepInside)
  }
  const show = (...content: (Node | string)[]) => {
    clearTimeout(timer)
    bubble.replaceChildren(...content)
    if (!bubble.hidden) return
    bubble.hidden = false
    requestAnimationFrame(keepInside)
  }
  let place: PlaceInfo | null = null
  const tell = (info: PlaceInfo) => {
    place = info
    const make = (tag: string, text: string) => Object.assign(document.createElement(tag), { textContent: text })
    const buttons = info.actions.map(({ label, onTap }) => {
      const button = make('button', label) as HTMLButtonElement
      button.type = 'button'
      button.addEventListener('click', (event) => {
        event.stopPropagation()
        onTap()
      })
      return button
    })
    show(...(info.title ? [make('strong', info.title)] : []), ...info.lines.map((line) => make('span', line)), ...buttons)
  }
  const say = (text: string) => {
    place = null
    show(text)
    timer = window.setTimeout(() => { bubble.hidden = true }, 4500)
  }
  // Point the eyes towards a place on the map. (0, 0) looks straight ahead.
  const look = (x: number, y: number) => {
    const length = Math.hypot(x, y) || 1
    pupils.style.transform = `translate(${(x / length) * 3.5}px, ${(y / length) * 3.5}px)`
  }
  // Held up in the air while it is being moved, then it lands with a bounce.
  let justMoved = false
  const lift = () => {
    justMoved = true
    place = null
    clearTimeout(timer)
    bubble.hidden = true
    body.classList.remove('hop', 'dropped')
    body.classList.add('held')
  }
  const drop = () => {
    body.classList.remove('held')
    body.classList.add('dropped')
    setTimeout(() => { justMoved = false })
  }
  const onNudge = (move: (x: number, y: number) => void) =>
    body.addEventListener('keydown', (event) => {
      const step = ARROWS[event.key]
      if (!step) return
      event.preventDefault()
      event.stopPropagation()
      move(...step)
    })
  body.addEventListener('click', (event) => {
    event.stopPropagation()
    if (justMoved) return
    body.classList.remove('hop')
    void body.offsetWidth // restarts the hop
    body.classList.add('hop')
    if (place) tell(place)
    else say(greetings[next++ % greetings.length])
  })
  return { element, say, tell, look, lift, drop, onNudge }
}
