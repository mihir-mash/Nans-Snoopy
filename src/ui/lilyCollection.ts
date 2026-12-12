import templates from '../content/lilyMemories.json'
import type { Lily } from '../state/progress'

export const vaseCapacity = 5
export const vaseCount = (count: number) => Math.max(1, Math.ceil(count / vaseCapacity))

export function vaseFlowers(lilies: Lily[], index: number) {
  const start = index * vaseCapacity
  return lilies.slice(start, start + vaseCapacity)
}

export function lilyMemory(lily: Lily) {
  const details = lily.details
  let message = templates[lily.source]
  const notes: string[] = []
  if (lily.source === 'Flappy Snoopy') {
    // Original Flappy awards already stored the milestone in their reward ID.
    const score = details?.milestone ?? Number(/^flight-.+-([1-9]\d*)$/.exec(lily.id)?.[1])
    if (Number.isSafeInteger(score) && score > 0)
      message = templates.flappyMilestone.replace('{points}', String(score))
  }
  if (
    lily.source === 'Tic-tac-toe' &&
    details?.difficulty &&
    ['Easy', 'Medium', 'Hard'].includes(details.difficulty)
  )
    notes.push(details.difficulty + ' difficulty')
  if (lily.source === 'Wordle') {
    if (typeof details?.answer === 'string' && /^[a-z]{5}$/i.test(details.answer))
      notes.push(details.answer.toUpperCase())
    const guesses = details?.guesses
    if (typeof guesses === 'number' && Number.isInteger(guesses) && guesses >= 1 && guesses <= 6)
      notes.push(guesses === 1 ? '1 guess' : `${guesses} guesses`)
  }
  return { message, notes }
}
