import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { animation } from '../config/animationConfig'
import { vaseArt } from '../config/vaseHotspots'
import { useProgress } from '../state/store'
import type { Lily } from '../state/progress'
import { Back, Sprite } from './parts'
import { lilyMemory, vaseCapacity, vaseCount, vaseFlowers } from './lilyCollection'
import './collection.css'

type Arrival = { id: number; vase: number; previous: number }
function Vase({
  index,
  flowers,
  arrival,
  selected,
  select,
}: {
  index: number
  flowers: Lily[]
  arrival?: Arrival
  selected?: string
  select: (flower: Lily, button: HTMLButtonElement) => void
}) {
  const fill = flowers.length
  const art = vaseArt[fill]
  const previous = arrival && arrival.previous >= 0 ? vaseArt[arrival.previous] : undefined
  const effect = arrival
    ? fill === vaseCapacity
      ? ' complete'
      : previous
        ? ' filling'
        : ' arriving'
    : ''
  return (
    <div
      className="vase-slot"
      role="group"
      aria-label={`Vase ${index + 1}, ${fill} of ${vaseCapacity} lilies`}
    >
      <div className={'vase-display' + (fill === vaseCapacity ? ' full' : '')}>
        <div
          className={'vase-illustration' + effect}
          key={arrival?.id ?? 'still'}
          aria-hidden="true"
        >
          {previous && (
            <img className="pixel vase-previous" src={previous.src} style={previous.image} alt="" />
          )}
          <img
            className="pixel vase-current"
            src={art.src}
            style={art.image}
            alt=""
            draggable={false}
          />
        </div>
        {flowers.map((flower, slot) => (
          <button
            key={flower.id}
            type="button"
            className="flower-hotspot"
            style={art.hotspots[slot]}
            aria-label={`Lily ${index * vaseCapacity + slot + 1}, ${flower.source}`}
            aria-pressed={selected === flower.id}
            onClick={(event) => select(flower, event.currentTarget)}
          >
            <span aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  )
}

export function Collection({ back }: { back: () => void }) {
  const { lilies } = useProgress()
  const [first, setFirst] = useState(0)
  const [perPage, setPerPage] = useState(1)
  const [selected, setSelected] = useState<Lily>()
  const [arrival, setArrival] = useState<Arrival>()
  const [closing, setClosing] = useState(false)
  const timer = useRef(0)
  const stage = useRef<HTMLDivElement>(null)
  const hotButton = useRef<HTMLButtonElement>(null)
  const previousTotal = useRef(lilies.length)
  const totalVases = vaseCount(lilies.length)
  const lastPage = Math.ceil(totalVases / perPage) - 1
  const page = Math.min(lastPage, Math.floor(first / perPage))

  useLayoutEffect(() => {
    const shelf = stage.current!
    const size = () => setPerPage(Math.max(1, Math.min(4, Math.floor(shelf.clientWidth / 140))))
    const observer = new ResizeObserver(size)
    observer.observe(shelf)
    size()
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    const oldTotal = previousTotal.current
    previousTotal.current = lilies.length
    if (lilies.length <= oldTotal) return
    const vase = totalVases - 1
    const oldVases = vaseCount(oldTotal)
    setArrival({
      id: lilies.length,
      vase,
      previous: vase >= oldVases ? -1 : oldTotal - vase * vaseCapacity,
    })
    // Follow the newest vase when the visitor was already on the final shelf.
    if (page === Math.ceil(oldVases / perPage) - 1 && page < lastPage) setFirst(vase)
  }, [lilies.length, lastPage, page, perPage, totalVases])

  useEffect(() => {
    if (!arrival) return
    const finish = window.setTimeout(() => setArrival(undefined), 500)
    return () => clearTimeout(finish)
  }, [arrival])

  useEffect(() => () => clearTimeout(timer.current), [])
  function leave() {
    if (closing) return
    setClosing(true)
    timer.current = window.setTimeout(
      back,
      matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : animation.screenChange,
    )
  }
  function select(flower: Lily, button: HTMLButtonElement) {
    hotButton.current = button
    setFirst(Math.floor(lilies.indexOf(flower) / vaseCapacity))
    setSelected(selected?.id === flower.id ? undefined : flower)
  }
  function closeMemory() {
    setSelected(undefined)
    hotButton.current?.focus()
  }
  function changePage(next: number) {
    setSelected(undefined)
    setFirst(next * perPage)
  }

  const start = page * perPage
  const indices = Array.from(
    { length: Math.min(perPage, totalVases - start) },
    (_, slot) => start + slot,
  )
  const memory = selected && lilyMemory(selected)
  const earned = selected && new Date(selected.at)
  return (
    <section
      className={'game-window framed active-screen collection' + (closing ? ' closing' : '')}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && selected) closeMemory()
      }}
    >
      <header className="window-bar">
        <h2>
          <Sprite name="lily" /> Lily collection
        </h2>
        <Back onClick={leave} />
      </header>
      <div className="collection-body">
        <p className="collection-total" aria-live="polite">
          <strong>{lilies.length}</strong> {lilies.length === 1 ? 'lily' : 'lilies'} collected
        </p>
        <div
          className="vase-shelf"
          ref={stage}
          style={{ '--vases': indices.length } as CSSProperties}
        >
          {indices.map((index) => (
            <Vase
              key={index}
              index={index}
              flowers={vaseFlowers(lilies, index)}
              arrival={arrival?.vase === index ? arrival : undefined}
              selected={selected?.id}
              select={select}
            />
          ))}
          {selected && memory && earned && (
            <section className="lily-memory" key={selected.id} aria-label="Lily memory">
              <button className="memory-close" aria-label="Close lily memory" onClick={closeMemory}>
                {'×'}
              </button>
              <div role="status">
                <p>{memory.message}</p>
                <div className="memory-details">
                  <time dateTime={earned.toISOString()}>
                    {earned.toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </time>
                  {memory.notes.map((note) => (
                    <span key={note}>{note}</span>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>
        {!lilies.length && <p className="collection-empty">Your first lily is waiting.</p>}
        {lastPage > 0 && (
          <nav className="pagination" aria-label="Vase pages">
            <button
              aria-label="Previous shelf page"
              disabled={page === 0}
              onClick={() => changePage(page - 1)}
            >
              {'←'}
            </button>
            <span>
              Page {page + 1} of {lastPage + 1}
            </span>
            <button
              aria-label="Next shelf page"
              disabled={page === lastPage}
              onClick={() => changePage(page + 1)}
            >
              {'→'}
            </button>
          </nav>
        )}
      </div>
    </section>
  )
}
