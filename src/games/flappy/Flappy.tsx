import { useEffect, useRef, useState } from 'react'
import { Back, celebrate, Icon, Sprite } from '../../ui/parts'
import { say } from '../../content/dialogue'
import { commit, snapshot, useProgress } from '../../state/store'
import { passPipe, startRun, uid } from '../../state/progress'
import { sfx } from '../../state/audio'
import { gameConfig } from '../../config/gameConfig'
import { assets } from '../../config/assetManifest'
import { backgroundIndex, flap, newFlight, step } from './engine'
import { FlightArt, render } from './render'
type Mode = 'ready' | 'playing' | 'paused' | 'over'
export function Flappy({ back, blocked }: { back: () => void; blocked: boolean }) {
  const data = useProgress(),
    [mode, setMode] = useState<Mode>('ready'),
    [score, setScore] = useState(0),
    [line, setLine] = useState(''),
    [reward, setReward] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null),
    world = useRef(newFlight(640)),
    art = useRef<FlightArt | null>(null)
  const status = useRef<Mode>('ready'),
    id = useRef(''),
    oldHigh = useRef(0),
    fade = useRef(1),
    raf = useRef(0),
    rewardTimer = useRef(0)
  const schedule = useRef<() => void>(() => {}),
    ratio = useRef(1),
    alive = useRef(true),
    notice = useRef<HTMLDivElement>(null)
  function change(m: Mode) {
    status.current = m
    setMode(m)
  }
  function paint() {
    const ctx = canvas.current?.getContext('2d')
    if (ctx && art.current)
      render(
        ctx,
        art.current,
        world.current,
        ratio.current,
        fade.current,
        status.current === 'over',
        status.current !== 'ready',
      )
  }
  function start() {
    if (status.current === 'playing') return
    if (status.current === 'paused') {
      change('playing')
      schedule.current()
      return
    }
    oldHigh.current = snapshot().flappy.high
    id.current = uid()
    const runId = id.current
    world.current = newFlight(world.current.width)
    fade.current = 1
    art.current?.prepare(0, world.current.width)
    setScore(0)
    setReward('')
    clearTimeout(rewardTimer.current)
    void commit((p) => startRun(p, runId))
    change('playing')
    flap(world.current)
    schedule.current()
  }
  function pause() {
    if (status.current === 'playing') {
      change('paused')
      cancelAnimationFrame(raf.current)
    }
  }
  function milestone(n: number) {
    const runId = id.current
    art.current?.prepare(n, world.current.width)
    if (backgroundIndex(n) !== backgroundIndex(n - 1)) fade.current = 0
    void commit((p) => passPipe(p, runId, n)).then((earned) => {
      if (!earned || !alive.current || id.current !== runId) return
      setReward(say('flappyReward'))
      sfx('win')
      celebrate(notice.current)
      clearTimeout(rewardTimer.current)
      rewardTimer.current = window.setTimeout(() => setReward(''), 2000)
    })
  }
  useEffect(() => {
    alive.current = true
    art.current = new FlightArt()
    setLine(say('flappyStart'))
    const sw = navigator.serviceWorker
    if (sw)
      void sw.ready
        .then((reg) => reg.active?.postMessage('cache-flight-photos'))
        .catch(() => undefined)
    const el = canvas.current!
    const fit = () => {
      const box = el.getBoundingClientRect()
      if (box.height <= 0 || box.width <= 0) return
      const width = (gameConfig.flappy.height * box.width) / box.height
      if (status.current === 'playing' && Math.abs(width - world.current.width) > 45) pause()
      world.current.width = width
      art.current?.prepare(world.current.score, width)
      const dpr = Math.min(devicePixelRatio || 1, 2)
      el.width = Math.round(box.width * dpr)
      el.height = Math.round(box.height * dpr)
      ratio.current = el.height / gameConfig.flappy.height
      paint()
    }
    const resize = new ResizeObserver(fit)
    resize.observe(el)
    fit()
    const initial = art.current
    Promise.all(
      assets.backgrounds[0].layers.map((src) =>
        initial.images
          .get(src)
          ?.decode()
          .catch(() => undefined),
      ),
    ).then(() => {
      if (alive.current) paint()
    })
    schedule.current = () => {
      cancelAnimationFrame(raf.current)
      let last = performance.now(),
        accumulator = 0
      const loop = (now: number) => {
        if (status.current !== 'playing') return
        const dt = Math.min(0.08, (now - last) / 1000)
        last = now
        accumulator += dt
        const f = world.current,
          old = f.score
        while (accumulator >= 1 / 120 && !f.dead) {
          step(f, 1 / 120)
          accumulator -= 1 / 120
        }
        if (f.score !== old) {
          setScore(f.score)
          milestone(f.score)
        }
        fade.current = Math.min(1, fade.current + dt * 1.5)
        if (f.dead) {
          change('over')
          sfx('lose')
          setLine(say(f.score > oldHigh.current ? 'flappyHighScore' : 'flappyLose'))
        }
        paint()
        if (!f.dead) raf.current = requestAnimationFrame(loop)
      }
      raf.current = requestAnimationFrame(loop)
    }
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || e.repeat) return
      if (e.code === 'Space' && !(e.target as Element).closest('button:not(.flight-play)')) {
        e.preventDefault()
        if (status.current === 'playing') flap(world.current)
        else start()
      } else if ((e.code === 'KeyP' || e.code === 'Escape') && status.current === 'playing') {
        e.preventDefault()
        pause()
      }
    }
    const visibility = () => {
      if (document.hidden) pause()
    }
    window.addEventListener('keydown', key)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      alive.current = false
      cancelAnimationFrame(raf.current)
      clearTimeout(rewardTimer.current)
      resize.disconnect()
      window.removeEventListener('keydown', key)
      document.removeEventListener('visibilitychange', visibility)
      art.current = null
    }
  }, [])
  useEffect(() => {
    if (blocked) pause()
  }, [blocked])
  return (
    <section className="game-window framed active-screen flight-game">
      <header className="window-bar">
        <h2>
          <Sprite name="fly" /> Flappy Snoopy
        </h2>
        <Back onClick={back} />
      </header>
      <div
        className="flight-field"
        tabIndex={0}
        ref={notice}
        aria-label="Flight area. Tap or press space to flap."
        onPointerDown={(e) => {
          if ((e.target as Element).closest('button')) return
          e.currentTarget.focus()
          if (status.current === 'playing') flap(world.current)
          else if (status.current === 'ready') start()
        }}
      >
        <canvas ref={canvas} />
        <div className="flight-hud">
          <strong>Score {score}</strong>
          <span>Best {data.flappy.high}</span>
          {mode === 'playing' && (
            <button onClick={pause} aria-label="Pause flight">
              Ⅱ
            </button>
          )}
        </div>
        {reward && (
          <div className="flight-reward" role="status">
            <Sprite name="lily" />
            {reward}
          </div>
        )}
        {mode !== 'playing' && (
          <div className={'flight-card ' + (mode === 'over' ? 'impact' : '')}>
            <Sprite name={mode === 'over' ? 'crash' : 'fly'} />
            <h3>
              {mode === 'ready'
                ? 'Ready for takeoff?'
                : mode === 'paused'
                  ? 'Flight paused'
                  : 'Back on the ground'}
            </h3>
            {mode !== 'paused' && line && <p className="game-line">{line}</p>}
            {mode === 'over' ? (
              <p>
                Score {score} · Best {data.flappy.high} · {Math.floor(score / gameConfig.lilyEvery)}{' '}
                lilies
              </p>
            ) : (
              <p>Tap or press Space to flap.</p>
            )}
            <button
              className="action flight-play"
              onClick={(e) => {
                start()
                e.currentTarget.closest<HTMLElement>('.flight-field')?.focus()
              }}
            >
              {mode === 'ready'
                ? 'Start flight'
                : mode === 'paused'
                  ? 'Resume flight'
                  : 'Fly again'}{' '}
              ▸
            </button>
          </div>
        )}
      </div>
      <footer className="flight-footer">
        <Icon name="sun" size={17} />
        <span>Sky {backgroundIndex(score) + 1} of 4</span>
        <span>
          <Sprite name="lily" /> A lily every {gameConfig.lilyEvery} points
        </span>
      </footer>
    </section>
  )
}
