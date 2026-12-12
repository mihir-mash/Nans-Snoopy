import { test, expect } from 'vitest'
import { backgroundIndex, birdX, flap, newFlight, step } from '../src/games/flappy/engine'
import { gameConfig } from '../src/config/gameConfig'

test('a continuous flight crosses 128 real pipe pairs and returns to the first sky', () => {
  const flight = newFlight(640),
    skies: number[] = []
  let seed = 12
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let tick = 0; tick < 48000 && flight.score < 128 && !flight.dead; tick++) {
    const bx = birdX(flight.width)
    const next = flight.pipes.find((p) => p.x + gameConfig.flappy.pipeWidth + 20 > bx)
    const target = next?.center ?? 240
    if (flight.vy >= 0 && flight.y > target + 14) flap(flight)
    const old = flight.score
    step(flight, 1 / 120, random)
    if (flight.score !== old && flight.score % 32 === 0) skies.push(backgroundIndex(flight.score))
  }
  expect(flight.dead).toBe(false)
  expect(flight.score).toBe(128)
  expect(skies).toEqual([1, 2, 3, 0])
})
