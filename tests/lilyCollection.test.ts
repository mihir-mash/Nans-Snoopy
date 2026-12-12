import { describe, expect, it } from 'vitest'
import {
  finishMatch,
  freshProgress,
  giveLily,
  parseProgress,
  passPipe,
  startRun,
  submitWord,
  type Lily,
} from '../src/state/progress'
import { vaseArt } from '../src/config/vaseHotspots'
import { lilyMemory, vaseCount, vaseFlowers } from '../src/ui/lilyCollection'

describe('vase collection', () => {
  it.each([0, 1, 4, 5, 6, 9, 10, 11, 25, 26, 100])(
    'groups %i stored rewards in acquisition order',
    (count) => {
      const lilies: Lily[] = Array.from({ length: count }, (_, i) => ({
        id: String(i),
        source: 'Snoopy',
        at: i,
      }))
      const vases = Array.from({ length: vaseCount(count) }, (_, i) => vaseFlowers(lilies, i))
      expect(vases.flat()).toEqual(lilies)
      expect(vases.map((vase) => vase.length)).toEqual(
        count ? [...Array(Math.floor(count / 5)).fill(5), ...(count % 5 ? [count % 5] : [])] : [0],
      )
      for (const vase of vases) {
        expect(vaseArt[vase.length].hotspots).toHaveLength(vase.length)
        expect(vaseArt[vase.length].src).toMatch(
          new RegExp(`vase_${vase.length || 'empty'}\\.png$`),
        )
      }
    },
  )

  it('reads existing flowers losslessly and records new game details once', () => {
    const old = { id: 'old-gift', at: 1690000000000, source: 'Snoopy' }
    const save = parseProgress(JSON.stringify({ ...freshProgress(), lilies: [old] }))
    expect(save.lilies).toEqual([old])
    expect(giveLily(save, old.id, 'Snoopy')).toBe(false)
    expect(finishMatch(save, 'match', 'wins', 'Medium')).toBe(true)
    expect(finishMatch(save, 'match', 'wins', 'Medium')).toBe(false)
    startRun(save, 'run')
    for (let score = 1; score <= 64; score++) passPipe(save, 'run', score)
    expect(passPipe(save, 'run', 64)).toBe(false)
    save.word.puzzle = { id: 'puzzle', answer: 'apple', guesses: ['crane'] }
    expect(submitWord(save, 'puzzle', 1, 'apple')).toBe(true)
    expect(submitWord(save, 'puzzle', 1, 'apple')).toBe(false)
    const restored = parseProgress(JSON.stringify(save))
    expect(restored.lilyCount).toBe(5)
    expect(restored.lilies.map((lily) => lily.details)).toEqual([
      undefined,
      { difficulty: 'Medium' },
      { milestone: 32 },
      { milestone: 64 },
      { answer: 'apple', guesses: 2 },
    ])
    expect(lilyMemory(restored.lilies[4]).notes).toEqual(['APPLE', '2 guesses'])
  })

  it('uses legacy evidence when available and leaves unknown historical details out', () => {
    expect(
      lilyMemory({ id: 'flight-old-run-96', source: 'Flappy Snoopy', at: 1 }).message,
    ).toContain('96 points')
    expect(lilyMemory({ id: 'old-run', source: 'Flappy Snoopy', at: 1 }).message).not.toContain(
      'points',
    )
    expect(lilyMemory({ id: 'old-wordle', source: 'Wordle', at: 1 }).notes).toEqual([])
    expect(lilyMemory({ id: 'old-tic', source: 'Tic-tac-toe', at: 1 }).notes).toEqual([])
  })
})
