import { useEffect, useRef, type ReactNode } from 'react'
import { sprite, type SpriteName } from '../config/assetManifest'
import { animation } from '../config/animationConfig'

export function Icon({
  name,
  size = 18,
  className = '',
}: {
  name: string
  size?: number
  className?: string
}) {
  return (
    <img
      className={'pixel icon ' + className}
      src={'/ui/' + name + '.png'}
      alt=""
      draggable={false}
      style={{ width: size, height: size }}
    />
  )
}
export function Sprite({ name, className = '' }: { name: SpriteName; className?: string }) {
  return <img src={sprite(name)} className={'pixel sprite ' + className} alt="" draggable={false} />
}
export function Back({ onClick }: { onClick: () => void }) {
  return (
    <button className="back-button" onClick={onClick} aria-label="Back to Snoopy">
      <Icon name="arrow" size={11} /> Meadow
    </button>
  )
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section className="modal-paper">
        <header>
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            ×
          </button>
        </header>
        {children}
      </section>
    </dialog>
  )
}
export function celebrate(origin?: Element | null) {
  const target = document.querySelector<HTMLElement>('[data-collection]')
  const dest = target?.getBoundingClientRect()
  const from =
    origin?.getBoundingClientRect() ||
    document.querySelector('.active-screen')?.getBoundingClientRect()
  if (!from) return
  const item = document.createElement('img')
  item.src = sprite('lily')
  item.alt = ''
  item.className = 'flying-lily pixel'
  const x = from.left + from.width / 2 - 18,
    y = from.top + from.height * 0.45 - 25
  item.style.left = x + 'px'
  item.style.top = y + 'px'
  document.body.appendChild(item)
  const dx = dest?.width ? dest.left + dest.width * 0.25 - x : 40
  const dy = dest?.height ? dest.top + dest.height / 2 - y : -85
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const flight = item.animate(
    reduced
      ? [{ opacity: 1 }, { opacity: 0 }]
      : [
          { transform: 'translate(0,0) scale(.65)', opacity: 0 },
          { transform: 'translate(0,-24px) scale(1.12)', opacity: 1, offset: 0.24 },
          { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.35)', opacity: 0.6 },
        ],
    { duration: reduced ? 180 : animation.lilyFlight, easing: 'ease-in-out' },
  )
  flight.onfinish = () => {
    item.remove()
    target?.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.045)' }, { transform: 'scale(1)' }],
      { duration: 280 },
    )
  }
  flight.oncancel = () => item.remove()
}
