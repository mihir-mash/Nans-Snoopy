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
import { TreatDispenser } from './TreatDispenser'
import { moveGesture, newPet, transition, type Gesture, type Mood, type PetEvent } from './machine'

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
  standing: 'Rub his head or drag him a treat.',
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
  const [line, setLine] = useState(''),
    lineUntil = useRef(0)
  const [frame, setFrame] = useState(false),
    [blink, setBlink] = useState(false)
  const [hearts, setHearts] = useState<Heart[]>([]),
    heartRef = useRef<Heart[]>([]),
    heartSerial = useRef(0),
    lastHeart = useRef(-999)
  const [near, setNear] = useState(false)
  const [visible, setVisible] = useState(!document.hidden)
  const scene = useRef<HTMLDivElement>(null),
    actor = useRef<HTMLButtonElement>(null)
  const gesture = useRef<Gesture | null>(null),
    skipUp = useRef(false),
    keyStroke = useRef<number | null>(null)
  const send = (type: PetEvent) => {
    const prev = live.current,
      next = transition(prev, type, clock.current)
    if (next === prev) return
    live.current = next
    setPet(next)
    if (next.serial === prev.serial) return
    const event = next.event
    setLine(event ? say(event) : '')
    lineUntil.current = clock.current + (event === 'firstWakeUp' ? c.firstGreeting : c.dialogueTime)
    if (next.mood === 'hurt') sfx('hit')
    if (next.mood === 'petting' || next.mood === 'happy') sfx('pet')
    if (next.mood === 'sad') sfx('lose')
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
    if (gesture.current && live.current.mood === 'petting' && now - gesture.current.last > c.rubGap)
      send('release')
    send('tick')
    const mood = live.current.mood
    setFrame(mood === 'sleeping' && Math.floor(now / a.sleepFrame) % 2 === 1)
    setBlink(
      mood === 'standing' &&
        live.current.event !== 'firstWakeUp' &&
        now > a.blinkEvery &&
        now % a.blinkEvery < a.blinkDuration,
    )
    if (lineUntil.current && now > lineUntil.current) {
      setLine('')
      lineUntil.current = 0
    }
    if (heartRef.current.some((h) => h.until <= now)) {
      heartRef.current = heartRef.current.filter((h) => h.until > now)
      setHearts(heartRef.current)
    }
  }
  useEffect(() => {
    const f = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [])
  useEffect(() => {
    if (!active || paused || !visible) {
      gesture.current = null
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
    const box = scene.current!.getBoundingClientRect()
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
  function down(e: ReactPointer<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    if (live.current.mood === 'sleeping' || live.current.mood === 'loving') {
      skipUp.current = true
      send('tap')
      return
    }
    send('activity')
    skipUp.current = false
    gesture.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      start: clock.current,
      last: clock.current,
      distance: 0,
      headDistance: 0,
      rubbing: 0,
      moved: false,
    }
  }
  function move(e: ReactPointer<HTMLButtonElement>) {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    const b = e.currentTarget.getBoundingClientRect(),
      x = e.clientX,
      y = e.clientY
    const head =
      x >= b.left - 4 && x <= b.right + 4 && y >= b.top - 2 && y < b.top + b.height * 0.54
    if (moveGesture(g, x, y, head, clock.current)) {
      send('rub')
      if (live.current.mood === 'petting') {
        heart(x, y)
        if (g.rubbing >= a.petting) {
          send('finishRub')
          for (let i = 0; i < 4; i++) heart(x + (i - 2) * 13, y - i * 4, true)
        }
      }
    } else if (!head && live.current.mood === 'petting') send('release')
  }
  function up(e: ReactPointer<HTMLButtonElement>, cancel = false) {
    if (skipUp.current) {
      skipUp.current = false
      return
    }
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    gesture.current = null
    if (!cancel && !g.moved && clock.current - g.start <= c.tapTime) send('tap')
    else send('release')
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
        <span className="mood-tag">
          <i />
          {moodLabel[mood]}
        </span>
      </header>
      <div className="meadow-scene" ref={scene}>
        <Landscape />
        <div className="pet-anchor" style={{ '--pose-scale': scales[mood] } as React.CSSProperties}>
          <div className="pet-shadow" />
          {line && (
            <div
              key={pet.serial}
              role="status"
              className="bubble"
              style={
                {
                  '--bubble-life': (pet.until ? pet.until - pet.last : c.dialogueTime) + 'ms',
                } as React.CSSProperties
              }
            >
              {line}
            </div>
          )}
          <button
            ref={actor}
            className={'actor ' + mood + (near ? ' mouth-near' : '')}
            aria-label={'Snoopy, ' + moodLabel[mood] + '. ' + hints[mood]}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={(e) => up(e)}
            onPointerCancel={(e) => up(e, true)}
            onClick={(e) => {
              if (e.detail === 0) send('tap')
            }}
            onKeyDown={(e) => {
              if (e.key.toLowerCase() !== 'r') return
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
            <span key={mood} className={'pet-motion pose-' + mood}>
              <Sprite name={face} />
            </span>
            {mood === 'sleeping' && (
              <span className="sleep-z" aria-hidden="true">
                z
              </span>
            )}
            {mood === 'loving' && <span className="heart-glow" aria-hidden="true" />}
          </button>
        </div>
        <TreatDispenser
          actor={actor}
          mood={mood}
          active={active && !paused && visible}
          send={send}
          setNear={setNear}
        />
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
      <footer className="care-strip">
        <span className="care-icon">
          <Icon name={mood === 'sleeping' ? 'moon' : 'paw'} size={23} />
        </span>
        <div>
          <strong>
            {mood === 'sleeping'
              ? 'Sound asleep'
              : mood === 'standing'
                ? 'Wide awake'
                : moodLabel[mood]}
          </strong>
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
