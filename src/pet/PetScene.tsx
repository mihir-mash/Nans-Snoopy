import { useEffect, useRef, useState, type PointerEvent as ReactPointer } from 'react'
import { animation as a } from '../config/animationConfig'
import { petConfig as c } from '../config/petConfig'
import { sprite, type SpriteName } from '../config/assetManifest'
import { say } from '../content/dialogue'
import { giveLily, uid } from '../state/progress'
import { commit } from '../state/store'
import { setSnoring, sfx } from '../state/audio'
import { celebrate, Icon, Sprite } from '../ui/parts'
import { Landscape } from './Landscape'
import { DialogueBubble, type Dialogue } from './DialogueBubble'
import { TreatDispenser } from './TreatDispenser'
import {
  bodyIntent,
  type BodyIntent,
  moveGesture,
  newPet,
  transition,
  type Gesture,
  type Mood,
  type PetEvent,
} from './machine'

const faces: Record<Mood, SpriteName> = {
  sleeping: 'sleep1',
  standing: 'stand',
  idle: 'sit',
  hurt: 'hurt',
  petting: 'blink',
  loving: 'love',
  giving: 'give',
  happy: 'happy',
  sad: 'sad',
}
const moodLabel: Record<Mood, string> = {
  sleeping: 'Sleeping',
  standing: 'Awake',
  idle: 'Resting',
  hurt: 'Startled',
  petting: 'Being petted',
  loving: 'Feeling loved',
  giving: 'Giving a lily',
  happy: 'Happy',
  sad: 'Missing his treat',
}
const hints: Record<Mood, string> = {
  sleeping: 'Tap Snoopy to wake him up.',
  standing: 'Rub his head, hold his body to move him, or offer a treat.',
  idle: 'Rub his head to keep him company.',
  hurt: 'Try a gentle head rub.',
  petting: 'Keep rubbing his head…',
  loving: 'Tap his heart to receive a lily.',
  giving: 'A flower for your collection.',
  happy: 'There are more biscuits in the tin.',
  sad: 'Drag a biscuit to his mouth.',
}
const scales: Record<Mood, number> = {
  sleeping: 1.19,
  standing: 1,
  idle: 0.9,
  hurt: 0.48,
  petting: 1,
  loving: 0.96,
  giving: 1.04,
  happy: 1.02,
  sad: 0.94,
}
type PetPointer = Gesture & {
  startX: number
  startY: number
  bounds: DOMRect
  mode: 'head' | 'body' | 'wake' | 'reward' | 'locked'
  intent: BodyIntent
  offsetX: number
  offsetY: number
}
const clamp = (value: number) => Math.min(1, Math.max(0, value))

type Heart = { id: number; x: number; y: number; drift: number; size: number; until: number }
export function PetScene({
  active,
  paused,
  guide,
}: {
  active: boolean
  paused: boolean
  guide: () => void
}) {
  const [pet, setPet] = useState(newPet),
    live = useRef(pet),
    clock = useRef(0)
  const [line, setLine] = useState<Dialogue | null>(null),
    lineUntil = useRef(0)
  const [frame, setFrame] = useState(false),
    [blink, setBlink] = useState(false)
  const [hearts, setHearts] = useState<Heart[]>([]),
    heartRef = useRef<Heart[]>([]),
    heartSerial = useRef(0),
    lastHeart = useRef(-999)
  const [near, setNear] = useState(false)
  const [visible, setVisible] = useState(!document.hidden)
  const meadowArea = useRef<HTMLDivElement>(null),
    anchor = useRef<HTMLDivElement>(null),
    actor = useRef<HTMLButtonElement>(null)
  const [position, setPosition] = useState({ x: 0.55, y: 0.38 })
  const [lifted, setLifted] = useState(false)
  const [landing, setLanding] = useState(0)
  const owner = useRef<number | null>(null)
  const gesture = useRef<PetPointer | null>(null),
    keyStroke = useRef<number | null>(null)
  const send = (type: PetEvent) => {
    const prev = live.current,
      next = transition(prev, type, clock.current)
    if (next === prev) return
    live.current = next
    setPet(next)
    if (next.serial === prev.serial) return
    const event = next.event
    const message = event && say(event)
    setLine(message ? { text: message, id: next.serial } : null)
    lineUntil.current = clock.current + (event === 'firstWakeUp' ? c.firstGreeting : c.dialogueTime)
    if (next.mood === 'hurt') sfx('hit')
    if (next.mood === 'petting' || next.mood === 'happy') sfx('pet')
    if (next.mood === 'sad') sfx('whimper')
    if (next.mood === 'giving') {
      sfx('win')
      const id = 'pet-' + uid()
      void commit((p) => giveLily(p, id, 'Snoopy')).then((earned) => {
        if (earned) celebrate(actor.current)
      })
    }
  }
  const tickRef = useRef<() => void>(() => {})
  tickRef.current = () => {
    const now = clock.current
    if (
      gesture.current &&
      live.current.mood === 'petting' &&
      performance.now() - (gesture.current.lastHead ?? gesture.current.start) > c.rubGap
    )
      send('release')
    if (owner.current === null && keyStroke.current === null) send('tick')
    const mood = live.current.mood
    setFrame(mood === 'sleeping' && Math.floor(now / a.sleepFrame) % 2 === 1)
    setBlink(
      mood === 'standing' &&
        live.current.event !== 'firstWakeUp' &&
        now > a.blinkEvery &&
        now % a.blinkEvery < a.blinkDuration,
    )
    if (lineUntil.current && now > lineUntil.current) {
      setLine(null)
      lineUntil.current = 0
    }
    if (heartRef.current.some((h) => h.until <= now)) {
      heartRef.current = heartRef.current.filter((h) => h.until > now)
      setHearts(heartRef.current)
    }
  }
  useEffect(() => {
    const f = () => setVisible(!document.hidden)
    const blur = () => cancelPointer()
    document.addEventListener('visibilitychange', f)
    window.addEventListener('blur', blur)
    return () => {
      document.removeEventListener('visibilitychange', f)
      window.removeEventListener('blur', blur)
    }
  }, [])
  useEffect(() => {
    if (!active || paused || !visible) {
      cancelPointer()
      keyStroke.current = null
      if (live.current.mood === 'petting') send('release')
      return
    }
    let last = performance.now()
    const timer = window.setInterval(() => {
      const now = performance.now()
      clock.current += now - last
      last = now
      tickRef.current()
    }, 55)
    return () => clearInterval(timer)
  }, [active, paused, visible])
  useEffect(() => {
    setSnoring(active && !paused && visible && pet.mood === 'sleeping')
    return () => setSnoring(false)
  }, [active, paused, visible, pet.mood])
  function heart(x: number, y: number, force = false) {
    if (!force && clock.current - lastHeart.current < a.heartEvery) return
    const box = anchor.current!.getBoundingClientRect()
    const h = {
      id: ++heartSerial.current,
      x: x - box.left,
      y: y - box.top,
      drift: Math.random() * 42 - 21,
      size: 12 + Math.random() * 12,
      until: clock.current + a.heartLifetime,
    }
    lastHeart.current = clock.current
    heartRef.current = [...heartRef.current.slice(-15), h]
    setHearts(heartRef.current)
  }
  function cancelPointer() {
    const g = gesture.current
    if (!g) return
    gesture.current = null
    owner.current = null
    if (actor.current?.hasPointerCapture(g.id)) actor.current.releasePointerCapture(g.id)
    setLifted(false)
    if (g.intent === 'drag') send('activity')
    else if (g.mode === 'head') send('release')
  }

  function down(e: ReactPointer<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0 || owner.current !== null || keyStroke.current !== null)
      return
    const bounds = e.currentTarget.getBoundingClientRect()
    const ground = anchor.current!.getBoundingClientRect()
    const current = live.current
    const mode =
      current.mood === 'sleeping'
        ? 'wake'
        : current.mood === 'loving'
          ? 'reward'
          : current.until
            ? 'locked'
            : e.clientY < bounds.top + bounds.height * 0.54
              ? 'head'
              : 'body'
    const now = performance.now()
    owner.current = e.pointerId
    gesture.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      startX: e.clientX,
      startY: e.clientY,
      start: now,
      last: now,
      distance: 0,
      headDistance: 0,
      rubbing: 0,
      moved: false,
      bounds,
      mode,
      intent: 'pending',
      offsetX: e.clientX - ground.left,
      offsetY: e.clientY - ground.bottom,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    send(mode === 'wake' ? 'tap' : 'activity')
  }

  function move(e: ReactPointer<HTMLButtonElement>) {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    const x = e.clientX,
      y = e.clientY,
      now = performance.now()
    const distance = Math.hypot(x - g.startX, y - g.startY)
    g.moved ||= distance >= c.tapDistance
    if (g.mode === 'body') {
      const intent = bodyIntent(g.intent, distance, now - g.start)
      if (intent === 'drag') {
        if (g.intent !== 'drag') setLifted(true)
        const area = meadowArea.current!.getBoundingClientRect()
        setPosition({
          x: clamp((x - g.offsetX - area.left) / Math.max(1, area.width)),
          y: clamp((y - g.offsetY - area.top) / Math.max(1, area.height)),
        })
      }
      g.intent = intent
      return
    }
    if (g.mode !== 'head' || live.current.mood === 'loving') return
    const b = g.bounds
    const slop = c.headSlop + (e.pointerType === 'touch' ? 4 : 0)
    const head =
      x >= b.left - slop &&
      x <= b.right + slop &&
      y >= b.top - slop &&
      y < b.top + b.height * 0.54 + slop
    if (moveGesture(g, x, y, head, now)) {
      send('rub')
      if (live.current.mood === 'petting') {
        heart(x, y)
        if (g.rubbing >= a.petting) {
          send('finishRub')
          for (let i = 0; i < 4; i++) heart(x + (i - 2) * 13, y - i * 4, true)
        }
      }
    } else if (g.headDistance === 0 && live.current.mood === 'petting') send('release')
  }

  function up(e: ReactPointer<HTMLButtonElement>, cancel = false) {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    const mood = live.current.mood
    const tap =
      !cancel &&
      !g.moved &&
      Math.hypot(e.clientX - g.startX, e.clientY - g.startY) < c.tapDistance &&
      g.intent === 'pending' &&
      performance.now() - g.start <= c.tapTime
    cancelPointer()
    if (g.intent === 'drag' && !cancel) setLanding((n) => n + 1)
    if (
      tap &&
      (g.mode === 'reward' ||
        ((g.mode === 'head' || g.mode === 'body') && mood !== 'loving' && mood !== 'petting'))
    )
      send('tap')
  }
  const mood = pet.mood,
    face =
      mood === 'sleeping' && frame ? 'sleep2' : mood === 'standing' && blink ? 'blink' : faces[mood]
  return (
    <section
      hidden={!active}
      className={'meadow-window framed ' + (active ? 'active-screen' : '')}
      aria-label="Snoopy’s meadow"
    >
      <header className="window-bar">
        <h2>
          <Icon name="sun" size={24} /> Snoopy’s meadow
        </h2>
      </header>
      <div
        className="meadow-scene"
        style={
          {
            '--pet-x': position.x,
            '--pet-y': position.y,
            '--pose-scale': scales[mood],
          } as React.CSSProperties
        }
      >
        <Landscape />
        <div className="meadow-travel" ref={meadowArea}>
          <div ref={anchor} className={'pet-anchor' + (lifted ? ' lifted' : '')}>
            <div className="pet-shadow" />
            <button
              ref={actor}
              className={'actor ' + mood + (near ? ' mouth-near' : '')}
              aria-label={'Snoopy, ' + moodLabel[mood] + '. ' + hints[mood]}
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={(e) => up(e)}
              onPointerCancel={(e) => up(e, true)}
              onLostPointerCapture={(e) => up(e, true)}
              onClick={(e) => {
                if (
                  e.detail === 0 &&
                  !(e.nativeEvent as PointerEvent).pointerType &&
                  owner.current === null &&
                  keyStroke.current === null
                )
                  send('tap')
              }}
              onKeyDown={(e) => {
                if (e.key.toLowerCase() !== 'r' || owner.current !== null) return
                e.preventDefault()
                if (keyStroke.current === null) keyStroke.current = clock.current
                send('rub')
                if (live.current.mood === 'petting') {
                  const b = e.currentTarget.getBoundingClientRect()
                  heart(b.left + b.width * 0.5, b.top + 8)
                  if (clock.current - keyStroke.current >= a.petting) send('finishRub')
                }
              }}
              onKeyUp={(e) => {
                if (e.key.toLowerCase() === 'r') {
                  keyStroke.current = null
                  send('release')
                }
              }}
              onBlur={() => {
                keyStroke.current = null
                send('release')
              }}
            >
              <span
                key={mood + landing}
                className={
                  'pet-motion pose-' + mood + (landing && mood === 'idle' ? ' landed' : '')
                }
              >
                <Sprite name={face} />
              </span>
              {mood === 'sleeping' && (
                <span className="sleep-z" aria-hidden="true">
                  z
                </span>
              )}
              {mood === 'loving' && <span className="heart-glow" aria-hidden="true" />}
            </button>
            {hearts.map((h) => (
              <img
                key={h.id}
                alt=""
                className="float-heart pixel"
                src={sprite('heart')}
                style={
                  {
                    left: h.x,
                    top: h.y,
                    width: h.size,
                    '--drift': h.drift + 'px',
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        </div>
        <DialogueBubble message={line} />
        <TreatDispenser
          actor={actor}
          owner={owner}
          mood={mood}
          active={active && !paused && visible}
          send={send}
          setNear={setNear}
        />
      </div>
      <footer className="care-strip">
        <span className="care-icon">
          <Icon name={mood === 'sleeping' ? 'moon' : 'paw'} size={23} />
        </span>
        <div>
          {mood !== 'idle' && (
            <strong>
              {mood === 'sleeping'
                ? 'Sound asleep'
                : mood === 'standing'
                  ? 'Wide awake'
                  : moodLabel[mood]}
            </strong>
          )}
          <p>{hints[mood]}</p>
        </div>
        <button className="care-guide" onClick={guide}>
          <Icon name="book" size={17} />
          <span>Care guide</span>
        </button>
      </footer>
    </section>
  )
}
