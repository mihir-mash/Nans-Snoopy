import messages from './dialogues.json'
import { appConfig } from '../config/appConfig'
export type DialogueKey = keyof typeof messages
type Counters = Partial<Record<DialogueKey, number>>
export function getLine(
  key: DialogueKey,
  counters: Counters,
  content: Record<DialogueKey, string | string[]> = messages,
) {
  const lines = content[key]
  const personalize = (line: string) =>
    line.replaceAll('{name}', appConfig.recipient).replaceAll('{nickname}', appConfig.nickname)
  if (typeof lines === 'string') return personalize(lines)
  if (!lines?.length) return ''
  const n = counters[key]
  const index = typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n % lines.length : 0
  counters[key] = (index + 1) % lines.length
  return personalize(lines[index])
}
const storageKey = 'nans-meadow.dialogue.v1'
let counters: Counters = {}
export function say(key: DialogueKey) {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || '{}')
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) counters = stored
  } catch {
    /* Use in-session ordering when storage is unavailable. */
  }
  const line = getLine(key, counters)
  try {
    localStorage.setItem(storageKey, JSON.stringify(counters))
  } catch {
    /* Session fallback. */
  }
  return line
}
