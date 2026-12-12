import { appConfig } from '../config/appConfig'
import { gameConfig } from '../config/gameConfig'
import { allowed, nextAnswer } from '../games/word/engine'
import type { Difficulty } from '../games/tic/engine'

export type Source = 'Snoopy' | 'Tic-tac-toe' | 'Flappy Snoopy' | 'Wordle'
export type Result = 'wins' | 'losses' | 'draws'
export type LilyDetails = {
  difficulty?: Difficulty
  milestone?: number
  answer?: string
  guesses?: number
}
export type Lily = { id: string; source: Source; at: number; details?: LilyDetails }
export type Puzzle = { id: string; answer: string; guesses: string[] }
type Totals = { total: number; wins: number; losses: number; draws: number }
const totals = (): Totals => ({ total: 0, wins: 0, losses: 0, draws: 0 })
export function freshProgress() {
  return {
    version: 1 as const,
    lilies: [] as Lily[],
    lilyCount: 0,
    tic: {
      ...totals(),
      byDifficulty: { Easy: totals(), Medium: totals(), Hard: totals() },
      matches: [] as string[],
    },
    flappy: { high: 0, totalRuns: 0, passed: 0, lilies: 0, runs: {} as Record<string, number> },
    word: {
      played: 0,
      wins: 0,
      losses: 0,
      streak: 0,
      maxStreak: 0,
      distribution: [0, 0, 0, 0, 0, 0],
      history: [] as string[],
      puzzle: null as Puzzle | null,
    },
    audio: {
      music: true,
      effects: true,
      musicVolume: appConfig.musicVolume,
      effectsVolume: appConfig.effectsVolume,
    },
  }
}
export type Progress = ReturnType<typeof freshProgress>
const integer = (x: unknown): x is number =>
  typeof x === 'number' && Number.isSafeInteger(x) && x >= 0
const object = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x)
function strings(x: unknown): string[] {
  return Array.isArray(x) ? x.filter((s) => typeof s === 'string') : []
}
function loadNumbers(target: Record<string, unknown>, source: Record<string, unknown>) {
  for (const k of Object.keys(target))
    if (typeof target[k] === 'number' && integer(source[k])) target[k] = source[k]
}
export function parseProgress(raw: string | null): Progress {
  const p = freshProgress()
  try {
    const s: unknown = JSON.parse(raw || 'null')
    if (!object(s) || s.version !== 1) return p
    if (Array.isArray(s.lilies)) {
      const seen = new Set<string>()
      p.lilies = s.lilies.filter((l) => {
        if (
          !object(l) ||
          typeof l.id !== 'string' ||
          seen.has(l.id) ||
          !integer(l.at) ||
          l.at > 8.64e15 ||
          !['Snoopy', 'Tic-tac-toe', 'Flappy Snoopy', 'Wordle'].includes(String(l.source))
        )
          return false
        seen.add(l.id)
        return true
      })
      p.lilyCount = p.lilies.length
    }
    if (object(s.tic)) {
      loadNumbers(p.tic, s.tic)
      p.tic.matches = strings(s.tic.matches)
      const by = s.tic.byDifficulty
      if (object(by))
        for (const d of ['Easy', 'Medium', 'Hard'] as const)
          if (object(by[d])) loadNumbers(p.tic.byDifficulty[d], by[d])
    }
    if (object(s.flappy)) {
      loadNumbers(p.flappy, s.flappy)
      if (object(s.flappy.runs))
        p.flappy.runs = Object.fromEntries(
          Object.entries(s.flappy.runs).filter(([, v]) => integer(v)),
        ) as Record<string, number>
    }
    if (object(s.word)) {
      loadNumbers(p.word, s.word)
      p.word.history = strings(s.word.history)
      if (
        Array.isArray(s.word.distribution) &&
        s.word.distribution.length === 6 &&
        s.word.distribution.every(integer)
      )
        p.word.distribution = s.word.distribution
      const q = s.word.puzzle
      if (
        object(q) &&
        typeof q.id === 'string' &&
        typeof q.answer === 'string' &&
        allowed.has(q.answer) &&
        Array.isArray(q.guesses) &&
        q.guesses.length <= 6 &&
        q.guesses.every((w) => allowed.has(w))
      ) {
        p.word.puzzle = { id: q.id, answer: q.answer, guesses: [...q.guesses] }
      }
    }
    if (object(s.audio)) {
      for (const k of ['music', 'effects'] as const)
        if (typeof s.audio[k] === 'boolean') p.audio[k] = s.audio[k]
      for (const k of ['musicVolume', 'effectsVolume'] as const)
        if (typeof s.audio[k] === 'number' && Number.isFinite(s.audio[k]))
          p.audio[k] = Math.max(0, Math.min(1, s.audio[k]))
    }
  } catch {
    /* Missing or unreadable saves open a fresh meadow. */
  }
  return p
}
export const uid = () =>
  globalThis.crypto?.randomUUID?.() ??
  Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
export function giveLily(p: Progress, id: string, source: Source, details?: LilyDetails) {
  if (p.lilies.some((l) => l.id === id)) return false
  p.lilies.push({ id, source, at: Date.now(), ...(details && { details }) })
  p.lilyCount = p.lilies.length
  return true
}
export function finishMatch(p: Progress, id: string, result: Result, difficulty: Difficulty) {
  if (p.tic.matches.includes(id)) return false
  p.tic.matches.push(id)
  for (const stats of [p.tic, p.tic.byDifficulty[difficulty]]) {
    stats.total++
    stats[result]++
  }
  return result === 'wins' && giveLily(p, 'tic-' + id, 'Tic-tac-toe', { difficulty })
}
export function startRun(p: Progress, id: string) {
  if (Object.hasOwn(p.flappy.runs, id)) return
  p.flappy.runs[id] = 0
  p.flappy.totalRuns++
}
export function passPipe(p: Progress, id: string, score: number) {
  const prev = p.flappy.runs[id]
  if (prev === undefined || score !== prev + 1) return false
  p.flappy.runs[id] = score
  p.flappy.passed++
  p.flappy.high = Math.max(p.flappy.high, score)
  if (score % gameConfig.lilyEvery) return false
  const earned = giveLily(p, 'flight-' + id + '-' + score, 'Flappy Snoopy', { milestone: score })
  if (earned) p.flappy.lilies++
  return earned
}
export const puzzleDone = (q: Puzzle) => q.guesses.includes(q.answer) || q.guesses.length === 6
export function openPuzzle(p: Progress, replaceId?: string) {
  const current = p.word.puzzle
  if (current && current.id !== replaceId) return
  const { answer, reset } = nextAnswer(p.word.history)
  p.word.history = [...(reset ? [] : p.word.history), answer]
  p.word.puzzle = { id: uid(), answer, guesses: [] }
}
export function submitWord(p: Progress, id: string, row: number, guess: string) {
  const q = p.word.puzzle
  if (!q || q.id !== id || puzzleDone(q) || q.guesses.length !== row || !allowed.has(guess))
    return false
  q.guesses.push(guess)
  if (!puzzleDone(q)) return false
  p.word.played++
  if (guess === q.answer) {
    p.word.wins++
    p.word.streak++
    p.word.distribution[row]++
    p.word.maxStreak = Math.max(p.word.maxStreak, p.word.streak)
    return giveLily(p, 'word-' + id, 'Wordle', { answer: q.answer, guesses: row + 1 })
  }
  p.word.losses++
  p.word.streak = 0
  return false
}
