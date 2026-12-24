type Point = { x: number; y: number }

// Moves overlapping pins apart so that every one can be seen and tapped.
// Returns how far each pin has moved from its real spot.
export function spread(homes: Point[], gap: number): Point[] {
  const now = homes.map(({ x, y }, i) => ({ x: x + Math.cos(i * 2.4) * 2, y: y + Math.sin(i * 2.4) * 2 }))
  for (let round = 0; round < 140; round++) {
    now.forEach((a, i) => {
      if (round < 100) {
        a.x += (homes[i].x - a.x) * 0.04
        a.y += (homes[i].y - a.y) * 0.04
      }
      for (let j = i + 1; j < now.length; j++) {
        const b = now[j]
        const distance = Math.hypot(b.x - a.x, b.y - a.y) || 0.01
        if (distance >= gap) continue
        const push = (gap - distance) / 2 / distance
        const [dx, dy] = [(b.x - a.x) * push, (b.y - a.y) * push]
        a.x -= dx; a.y -= dy; b.x += dx; b.y += dy
      }
    })
  }
  return now.map((point, i) => ({ x: point.x - homes[i].x, y: point.y - homes[i].y }))
}

type Box = Point & { width: number; height: number }

// The same idea for things of different sizes: area bubbles next to single pins.
export function spreadBoxes(homes: Box[]): Point[] {
  const now = homes.map(({ x, y }) => ({ x, y }))
  for (let round = 0; round < 60; round++) {
    now.forEach((a, i) => {
      for (let j = i + 1; j < now.length; j++) {
        const b = now[j]
        // Keep their real order, so a place in the south never ends up in the north.
        const sideX = homes[j].x < homes[i].x ? -1 : 1
        const sideY = homes[j].y < homes[i].y ? -1 : 1
        const overX = (homes[i].width + homes[j].width) / 2 - (b.x - a.x) * sideX
        const overY = (homes[i].height + homes[j].height) / 2 - (b.y - a.y) * sideY
        if (overX <= 0 || overY <= 0) continue
        // Move apart in the direction that needs the smaller step.
        const axis = overX < overY ? 'x' : 'y'
        const step = (Math.min(overX, overY) / 2) * (axis === 'x' ? sideX : sideY)
        a[axis] -= step
        b[axis] += step
      }
    })
  }
  return now.map((point, i) => ({ x: point.x - homes[i].x, y: point.y - homes[i].y }))
}
