type Point = { x: number; y: number }

// Moves overlapping pins apart so that every one can be seen and tapped.
// Returns how far each pin has moved from its real spot.
export function spread(homes: Point[], fixed: Point[], gap: number): Point[] {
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
      for (const block of fixed) {
        const distance = Math.hypot(a.x - block.x, a.y - block.y) || 0.01
        if (distance >= gap + 8) continue
        const push = (gap + 8 - distance) / distance
        a.x += (a.x - block.x) * push
        a.y += (a.y - block.y) * push
      }
    })
  }
  return now.map((point, i) => ({ x: point.x - homes[i].x, y: point.y - homes[i].y }))
}
