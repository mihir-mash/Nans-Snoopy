import { gameConfig } from '../../config/gameConfig'
const c = gameConfig.flappy
export const photoIndex = (pair: number) => pair % 32
export const backgroundIndex = (passed: number) => Math.floor(passed / 32) % 4
export type Pipe = { x: number; center: number; gap: number; index: number; passed: boolean }
export type Flight = {
  width: number
  y: number
  vy: number
  angle: number
  distance: number
  score: number
  next: number
  pipes: Pipe[]
  dead: boolean
}
export const birdX = (width: number) => Math.min(128, width * 0.26)
export const speedAt = (score: number) => Math.min(c.maxSpeed, c.speed + score * 0.65)
export const gapAt = (score: number) => Math.max(c.minGap, c.gap - score * 0.48)
export function newFlight(width: number): Flight {
  return {
    width,
    y: c.height * 0.48,
    vy: 0,
    angle: 0,
    distance: 0,
    score: 0,
    next: 0,
    pipes: [],
    dead: false,
  }
}
export function flap(f: Flight) {
  if (!f.dead) f.vy = c.flap
}
export function step(f: Flight, dt: number, random = Math.random) {
  if (f.dead) return
  const dx = speedAt(f.score) * dt
  f.distance += dx
  f.vy += c.gravity * dt
  f.y += f.vy * dt
  f.angle += (Math.max(-0.3, Math.min(0.65, f.vy / 490)) - f.angle) * (1 - Math.exp(-12 * dt))
  if (f.y < 15) {
    f.y = 15
    f.vy = Math.max(0, f.vy)
  }
  const last = f.pipes.at(-1)
  let x = last ? last.x + c.spacing : birdX(f.width) + 250
  let previous = last?.center ?? c.height * 0.48
  while (x < f.width + c.spacing) {
    const gap = gapAt(f.score),
      margin = gap / 2 + 50
    const center = Math.max(margin, Math.min(c.height - margin, previous + (random() - 0.5) * 128))
    f.pipes.push({ x, center, gap, index: f.next++, passed: false })
    previous = center
    x += c.spacing
  }
  const bx = birdX(f.width),
    rx = c.birdWidth * 0.33,
    ry = c.birdHeight * 0.33
  if (f.y + ry >= c.height - 5) f.dead = true
  for (const pipe of f.pipes) {
    pipe.x -= dx
    const overlaps = (left: number, right: number, top: number, bottom: number) =>
      bx + rx > left && bx - rx < right && f.y + ry > top && f.y - ry < bottom
    const upper = pipe.center - pipe.gap / 2,
      lower = pipe.center + pipe.gap / 2,
      r = pipe.x + c.pipeWidth
    if (
      overlaps(pipe.x, r, 0, upper) ||
      overlaps(pipe.x, r, lower, c.height) ||
      overlaps(pipe.x - 5, r + 5, upper - 16, upper) ||
      overlaps(pipe.x - 5, r + 5, lower, lower + 16)
    )
      f.dead = true
    if (!f.dead && !pipe.passed && pipe.x + c.pipeWidth + 5 < bx - rx) {
      pipe.passed = true
      f.score++
    }
  }
  f.pipes = f.pipes.filter((p) => p.x + c.pipeWidth + 6 > 0)
}
