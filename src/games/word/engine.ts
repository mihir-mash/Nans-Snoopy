import words from '../../content/guesses.txt?raw'
import curated from '../../content/answers.txt?raw'
export const allowed = new Set(words.trim().split(/\s+/))
export const answers = [...new Set(curated.trim().split(/\s+/))].filter((w) => allowed.has(w))
export type Color = 'correct' | 'present' | 'absent'
export function grade(guess: string, answer: string): Color[] {
  const result: Color[] = Array(5).fill('absent')
  const remaining: Record<string, number> = {}
  for (let i = 0; i < 5; i++) {
    if (guess[i] === answer[i]) result[i] = 'correct'
    else remaining[answer[i]] = (remaining[answer[i]] || 0) + 1
  }
  for (let i = 0; i < 5; i++) {
    if (result[i] === 'correct' || !remaining[guess[i]]) continue
    result[i] = 'present'
    remaining[guess[i]]--
  }
  return result
}
export function nextAnswer(history: string[], random = Math.random) {
  const used = new Set(history)
  const pool = answers.filter((w) => !used.has(w))
  const candidates = pool.length ? pool : answers.filter((w) => w !== history.at(-1))
  return { answer: candidates[Math.floor(random() * candidates.length)], reset: !pool.length }
}
export function keyboardColors(guesses: string[], answer: string) {
  const colors: Record<string, Color> = {}
  const rank = { absent: 1, present: 2, correct: 3 }
  guesses.forEach((guess) =>
    grade(guess, answer).forEach((color, i) => {
      if (rank[color] > (rank[colors[guess[i]]] || 0)) colors[guess[i]] = color
    }),
  )
  return colors
}
