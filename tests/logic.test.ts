import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import {
  chooseMove,
  emptyBoard,
  opposite,
  place,
  winningLine,
  type Board,
  type Mark,
} from '../src/games/tic/engine'
import { grade, keyboardColors, answers, allowed, nextAnswer } from '../src/games/word/engine'
import {
  backgroundIndex,
  birdX,
  flap,
  gapAt,
  newFlight,
  photoIndex,
  speedAt,
  step,
} from '../src/games/flappy/engine'
import {
  freshProgress,
  giveLily,
  finishMatch,
  openPuzzle,
  parseProgress,
  passPipe,
  startRun,
  submitWord,
} from '../src/state/progress'
import { getLine } from '../src/content/dialogue'
import { bodyIntent, moveGesture, newPet, transition, type Gesture } from '../src/pet/machine'
import { petConfig } from '../src/config/petConfig'
import { assets } from '../src/config/assetManifest'
import { gameConfig } from '../src/config/gameConfig'

describe('supplied assets', () => {
  it('maps every original file, including references and optional audio, with exact path casing', () => {
    function walk(dir: string): string[] {
      return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? walk(join(dir, e.name)) : join(dir, e.name),
      )
    }
    const files = walk('public/assets')
      .map((f) => '/' + relative('public', f).replaceAll('\\', '/'))
      .sort()
    const listed = [
      ...Object.values(assets.sprites).map((s) => s.original),
      ...assets.home.layers,
      assets.home.preview,
      ...assets.backgrounds.flatMap((g) => [...g.layers, ...g.reference]),
      ...assets.photos,
      ...assets.vases,
      ...Object.values(assets.audio),
    ].sort()
    expect(listed).toEqual(files)
    for (const s of Object.values(assets.sprites))
      expect(readFileSync('public' + s.src).length).toBeGreaterThan(0)
  })
})
describe('tic-tac-toe', () => {
  it.each(['snoopy', 'woodstock'] as const)(
    'hard never loses as %s against any sequence of legal moves',
    (cpu) => {
      let completed = 0
      function explore(board: Board, mark: Mark) {
        const win = winningLine(board)
        if (win) {
          expect(board[win[0]]).toBe(cpu)
          completed++
          return
        }
        if (board.every(Boolean)) {
          completed++
          return
        }
        const legal =
          mark === cpu ? [chooseMove(board, mark, 'Hard')] : board.flatMap((m, i) => (m ? [] : [i]))
        for (const i of legal) explore(place(board, i, mark), opposite(mark))
      }
      explore(emptyBoard(), 'woodstock')
      expect(completed).toBeGreaterThan(20)
    },
  )
  it('medium wins first, blocks next, and rejects occupied cells', () => {
    const b: Board = ['woodstock', 'woodstock', null, 'snoopy', 'snoopy', null, null, null, null]
    expect(chooseMove(b, 'snoopy', 'Medium')).toBe(5)
    b[4] = null
    expect(chooseMove(b, 'snoopy', 'Medium')).toBe(2)
    expect(place(b, 0, 'snoopy')).toBe(b)
  })
})
describe('word puzzles', () => {
  it('consumes duplicate letters after exact matches', () => {
    expect(grade('allee', 'apple')).toEqual(['correct', 'present', 'absent', 'absent', 'correct'])
    expect(grade('belle', 'level')).toEqual(['absent', 'correct', 'present', 'present', 'present'])
    expect(grade('eerie', 'sheep')).toEqual(['present', 'present', 'absent', 'absent', 'absent'])
    expect(keyboardColors(['allee', 'eerie'], 'apple').e).toBe('correct')
  })
  it('uses local, validated answers without repeats before exhaustion', () => {
    expect(answers.length).toBeGreaterThan(1000)
    expect(allowed.size).toBeGreaterThan(5000)
    expect(nextAnswer(answers.slice(0, -1)).answer).toBe(answers.at(-1))
    const cycle = nextAnswer(answers)
    expect(cycle.reset).toBe(true)
    expect(cycle.answer).not.toBe(answers.at(-1))
  })
  it('saves an unfinished game and awards a solved result atomically once', () => {
    const p = freshProgress()
    openPuzzle(p)
    const q = p.word.puzzle!
    q.answer = 'apple'
    submitWord(p, q.id, 0, 'zzzzz')
    expect(q.guesses).toHaveLength(0)
    submitWord(p, q.id, 0, 'crane')
    const restored = parseProgress(JSON.stringify(p))
    openPuzzle(restored)
    expect(restored.word.puzzle).toEqual(q)
    expect(submitWord(restored, q.id, 1, 'apple')).toBe(true)
    expect(submitWord(restored, q.id, 1, 'apple')).toBe(false)
    expect(restored.word.distribution).toEqual([0, 1, 0, 0, 0, 0])
    expect(restored.word.streak).toBe(1)
    expect(restored.lilyCount).toBe(1)
  })
  it('records an exhausted puzzle and resets the streak', () => {
    const p = freshProgress()
    openPuzzle(p)
    const q = p.word.puzzle!
    q.answer = 'apple'
    p.word.streak = 3
    for (let i = 0; i < 6; i++) submitWord(p, q.id, i, 'crane')
    expect(p.word.losses).toBe(1)
    expect(p.word.streak).toBe(0)
    expect(p.lilies).toHaveLength(0)
  })
})
describe('meadow and dialogue', () => {
  it('requires a body hold and real movement before committing to a drag', () => {
    const { dragHold, dragDistance } = petConfig
    expect(bodyIntent('pending', dragDistance - 1, dragHold + 5)).toBe('pending')
    expect(bodyIntent('pending', dragDistance, dragHold - 1)).toBe('cancelled')
    expect(bodyIntent('cancelled', dragDistance + 1, dragHold + 5)).toBe('cancelled')
    expect(bodyIntent('pending', dragDistance, dragHold)).toBe('drag')
    expect(bodyIntent('drag', 0, dragHold)).toBe('drag')
  })
  it('preserves the rub through a short excursion without counting time outside the head', () => {
    const g: Gesture = {
      id: 1,
      x: 10,
      y: 10,
      start: 0,
      last: 0,
      distance: 0,
      headDistance: 0,
      rubbing: 0,
      moved: false,
    }
    moveGesture(g, 25, 10, true, 100)
    moveGesture(g, 10, 10, true, 200)
    moveGesture(g, 25, 50, false, 300)
    moveGesture(g, 25, 10, true, 400)
    expect(g.rubbing).toBe(100)
    moveGesture(g, 10, 10, true, 500)
    expect(g.rubbing).toBe(200)
  })
  it('sleeps until a direct interaction, then protects the first greeting', () => {
    let p = newPet()
    expect(transition(p, 'tick', 120000)).toBe(p)
    p = transition(p, 'tap', 120001)
    expect(getLine(p.event!, {})).toBe('Happy Birthday Anouk!')
    expect(p.mood).toBe('standing')
    expect(transition(p, 'tap', 120002)).toBe(p)
    p = transition(p, 'tick', 124001)
    p = transition(p, 'tick', 130001)
    expect(p.mood).toBe('idle')
    p = transition(p, 'tick', 180001)
    expect(p.mood).toBe('sleeping')
    expect(transition(p, 'tap', 180010).event).toBe('wakeUp')
  })
  it('recognizes actual head movement and excludes a stationary hold or body drag', () => {
    const g = {
      id: 1,
      x: 10,
      y: 10,
      start: 0,
      last: 0,
      distance: 0,
      headDistance: 0,
      rubbing: 0,
      moved: false,
    }
    expect(moveGesture(g, 10, 10, true, 5000)).toBe(false)
    expect(g.rubbing).toBe(0)
    expect(moveGesture(g, 35, 10, false, 5100)).toBe(false)
    expect(moveGesture(g, 10, 10, true, 5200)).toBe(true)
    expect(g.moved).toBe(true)
    moveGesture(g, 30, 10, true, 5900)
    expect(g.rubbing).toBe(0)
  })
  it('keeps loving available and inhibits duplicate lily clicks', () => {
    let p = transition(newPet(), 'tap', 0)
    p = transition(p, 'tick', 4000)
    p = transition(p, 'rub', 4500)
    expect(p.mood).toBe('petting')
    p = transition(p, 'finishRub', 9900)
    expect(p.mood).toBe('loving')
    expect(transition(p, 'release', 9901)).toBe(p)
    expect(transition(p, 'tick', 100000)).toBe(p)
    p = transition(p, 'tap', 100001)
    expect(p.event).toBe('lily')
    expect(transition(p, 'tap', 100002)).toBe(p)
  })
  it('cycles independently and handles an empty category', () => {
    const counters = {}
    expect(getLine('hurt', counters)).toBe('Ouch nans!')
    expect(getLine('sleeping', counters)).toBe('')
    expect(getLine('petting', counters)).toBe('Hehehe')
    expect(getLine('hurt', counters)).toBe('What was that for?')
    expect(getLine('hurt', counters)).toBe('Ouch nans!')
  })
})
describe('flights', () => {
  it('rotates all photos and four skies on passage', () => {
    for (let i = 0; i < 256; i++)
      expect(assets.photos[photoIndex(i)].split('/').at(-1)).toBe(
        String((i % 32) + 1).padStart(2, '0') + '.jpeg',
      )
    expect([0, 31, 32, 63, 64, 95, 96, 127, 128].map(backgroundIndex)).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3, 0,
    ])
    const f = newFlight(1000)
    f.next = 32
    step(f, 0.001)
    expect(backgroundIndex(f.score)).toBe(0)
  })
  it('tilts and falls, scores once per pair and freezes on impact', () => {
    const f = newFlight(600)
    flap(f)
    step(f, 1 / 120)
    expect(f.y).toBeLessThan(480 * 0.48)
    f.pipes[0].x = birdX(f.width) - 120
    step(f, 1 / 120)
    expect(f.score).toBe(1)
    step(f, 1 / 120)
    expect(f.score).toBe(1)
    f.y = 479
    step(f, 1 / 120)
    expect(f.dead).toBe(true)
    const after = f.y
    step(f, 0.02)
    expect(f.y).toBe(after)
    expect(speedAt(99999)).toBe(gameConfig.flappy.maxSpeed)
    expect(gapAt(99999)).toBe(gameConfig.flappy.minGap)
  })
  it('detects wider pipe caps', () => {
    const f = newFlight(600)
    step(f, 0)
    f.y = 200
    f.pipes[0] = {
      x: birdX(f.width) + gameConfig.flappy.birdWidth * 0.33 + 3,
      center: 300,
      gap: 190,
      index: 0,
      passed: false,
    }
    step(f, 0)
    expect(f.dead).toBe(true)
  })
})
describe('versioned progress', () => {
  it('recovers malformed storage fields without losing valid sections', () => {
    expect(parseProgress('{').lilyCount).toBe(0)
    const p = parseProgress(
      JSON.stringify({
        version: 1,
        lilies: [null, { id: 'a', at: 1, source: 'Snoopy' }, { id: 'a', at: 1, source: 'Snoopy' }],
        word: { puzzle: { id: 'x', answer: 5, guesses: 77 } },
        tic: { total: -1 },
        audio: { effectsVolume: 25 },
      }),
    )
    expect(p.lilyCount).toBe(1)
    expect(p.word.puzzle).toBe(null)
    expect(p.tic.total).toBe(0)
    expect(p.audio.effectsVolume).toBe(1)
  })
  it('stores provenance, counts, match results and unique milestone rewards', () => {
    const p = freshProgress()
    giveLily(p, 'pet-1', 'Snoopy')
    giveLily(p, 'pet-1', 'Snoopy')
    finishMatch(p, 'm', 'wins', 'Medium')
    finishMatch(p, 'm', 'wins', 'Medium')
    finishMatch(p, 'd', 'draws', 'Easy')
    finishMatch(p, 'l', 'losses', 'Hard')
    startRun(p, 'r')
    startRun(p, 'r')
    for (let i = 1; i <= 128; i++) {
      passPipe(p, 'r', i)
      passPipe(p, 'r', i)
    }
    const restored = parseProgress(JSON.stringify(p))
    expect(restored.lilyCount).toBe(6)
    expect(restored.tic.total).toBe(3)
    expect(restored.tic.byDifficulty.Medium.wins).toBe(1)
    expect(restored.flappy).toMatchObject({ totalRuns: 1, passed: 128, high: 128, lilies: 4 })
    expect(restored.lilies.every((l) => l.at > 0 && l.source)).toBe(true)
  })
})
