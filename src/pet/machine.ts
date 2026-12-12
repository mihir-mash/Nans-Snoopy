import { petConfig as c } from '../config/petConfig'
import type { DialogueKey } from '../content/dialogue'
export type Mood =
  | 'sleeping'
  | 'standing'
  | 'idle'
  | 'hurt'
  | 'petting'
  | 'loving'
  | 'giving'
  | 'happy'
  | 'sad'
export type PetEvent =
  | 'tap'
  | 'rub'
  | 'finishRub'
  | 'release'
  | 'feed'
  | 'tease'
  | 'tick'
  | 'activity'
export type Pet = {
  mood: Mood
  first: boolean
  last: number
  until: number
  event: DialogueKey | null
  serial: number
}
export const newPet = (): Pet => ({
  mood: 'sleeping',
  first: true,
  last: 0,
  until: 0,
  event: null,
  serial: 0,
})
export function transition(p: Pet, action: PetEvent, now: number): Pet {
  const change = (mood: Mood, event: DialogueKey | null, duration = 0): Pet => ({
    ...p,
    mood,
    event,
    serial: p.serial + 1,
    last: action === 'tick' ? p.last : now,
    until: duration ? now + duration : 0,
  })
  if (p.mood === 'sleeping') {
    if (!['tap', 'rub', 'feed'].includes(action)) return p
    return {
      ...change('standing', p.first ? 'firstWakeUp' : 'wakeUp', p.first ? c.firstGreeting : 0),
      first: false,
    }
  }
  if (action === 'tick') {
    if (p.until && now >= p.until) return change('standing', null)
    if (p.until || !['idle', 'standing'].includes(p.mood)) return p
    if (now - p.last >= c.sleepAfter) return change('sleeping', 'sleeping')
    if (p.mood === 'standing' && now - p.last >= c.idleAfter) return change('idle', 'idle')
    return p
  }
  if (p.until) return p
  if (p.mood === 'loving') return action === 'tap' ? change('giving', 'lily', c.lilyTime) : p
  if (action === 'activity') return { ...p, last: now }
  if (action === 'finishRub' && p.mood === 'petting') return change('loving', 'loving')
  if (action === 'release') return p.mood === 'petting' ? change('standing', null) : p
  if (action === 'rub') return p.mood === 'petting' ? p : change('petting', 'petting')
  if (action === 'tap') return change('hurt', 'hurt', c.hurtTime)
  if (action === 'feed') return change('happy', 'fed', c.reactionTime)
  if (action === 'tease') return change('sad', 'teased', c.reactionTime)
  return p
}
export type Gesture = {
  id: number
  x: number
  y: number
  start: number
  last: number
  distance: number
  headDistance: number
  rubbing: number
  moved: boolean
}
export function moveGesture(g: Gesture, x: number, y: number, head: boolean, now: number) {
  const distance = Math.hypot(x - g.x, y - g.y)
  if (distance < 1.2) return false
  const dt = now - g.last
  g.distance += distance
  g.moved ||= g.distance >= c.tapDistance
  if (!head || dt > c.rubGap) {
    g.rubbing = 0
    g.headDistance = 0
  }
  if (head) {
    g.headDistance += distance
    if (dt <= c.rubGap) g.rubbing += dt
  }
  g.x = x
  g.y = y
  g.last = now
  return head && g.headDistance >= c.rubDistance
}
