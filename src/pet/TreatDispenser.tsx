import {
  useEffect,
  useRef,
  useState,
  type RefObject,
  type PointerEvent as ReactPointer,
} from 'react'
import { petConfig as c } from '../config/petConfig'
import { Icon } from '../ui/parts'
import type { Mood, PetEvent } from './machine'
type Treat = {
  id: number
  x: number
  y: number
  near: boolean
  dwelled: boolean
  entered: number
  withdrawn: boolean
}

type DispenserProps = {
  actor: RefObject<HTMLButtonElement | null>
  owner: RefObject<number | null>
  mood: Mood
  active: boolean
  send: (action: PetEvent) => void
  setNear: (near: boolean) => void
}
export function TreatDispenser({ actor, owner, mood, active, send, setNear }: DispenserProps) {
  const house = useRef<HTMLButtonElement>(null)
  const [treat, setTreat] = useState<Treat | null>(null),
    drag = useRef<Treat | null>(null)
  useEffect(() => {
    function cancel() {
      const pointer = drag.current?.id
      if (pointer === undefined) return
      drag.current = null
      owner.current = null
      if (house.current?.hasPointerCapture(pointer)) house.current.releasePointerCapture(pointer)
      setTreat(null)
      setNear(false)
    }
    if (!active) cancel()
    window.addEventListener('blur', cancel)
    return () => window.removeEventListener('blur', cancel)
  }, [active, owner, setNear])
  function mouth(x: number, y: number) {
    const b = actor.current!.getBoundingClientRect()
    const mx = b.left + b.width * (mood === 'idle' ? 0.79 : 0.19),
      my = b.top + b.height * (mood === 'sleeping' ? 0.39 : 0.3)
    return {
      distance: Math.hypot(x - mx, y - my),
      radius: Math.max(19, b.height * c.mouthRadius),
      height: b.height,
    }
  }
  function startTreat(e: ReactPointer<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0 || owner.current !== null) return
    owner.current = e.pointerId
    send('activity')
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      near: false,
      dwelled: false,
      entered: 0,
      withdrawn: false,
    }
    setTreat({ ...drag.current })
  }
  function moveTreat(e: ReactPointer<HTMLButtonElement>) {
    const t = drag.current
    if (!t || t.id !== e.pointerId) return
    const { distance, radius, height } = mouth(e.clientX, e.clientY)
    const near = distance < radius
    if (near && !t.near) t.entered = performance.now()
    if (t.near && performance.now() - t.entered >= 110) t.dwelled = true
    if (t.dwelled && distance > radius + height * c.teaseWithdrawal) t.withdrawn = true
    if (t.near !== near) setNear(near)
    Object.assign(t, { x: e.clientX, y: e.clientY, near })
    setTreat({ ...t })
  }
  function endTreat(e: ReactPointer<HTMLButtonElement>, cancel = false) {
    if (drag.current?.id !== e.pointerId) return
    moveTreat(e)
    const t = drag.current!,
      feed = !cancel && t.near
    if (feed) send('feed')
    else if (!cancel && t.withdrawn) send('tease')
    const end = house.current!.getBoundingClientRect()
    const crumb = document.createElement('img')
    crumb.src = '/ui/bone.png'
    crumb.alt = ''
    crumb.className = 'drag-biscuit pixel'
    crumb.style.left = t.x + 'px'
    crumb.style.top = t.y + 'px'
    document.body.appendChild(crumb)
    const anim = crumb.animate(
      [
        { transform: 'translate(-50%,-50%)' },
        {
          transform: feed
            ? 'translate(-50%,-50%) scale(0)'
            : 'translate(' +
              (end.left + end.width / 2 - t.x) +
              'px,' +
              (end.top + end.height / 2 - t.y) +
              'px) scale(.4)',
          opacity: 0,
        },
      ],
      { duration: 230 },
    )
    anim.onfinish = () => crumb.remove()
    drag.current = null
    owner.current = null
    setTreat(null)
    setNear(false)
  }
  return (
    <>
      <button
        ref={house}
        className="treat-house"
        aria-label="Treat dispenser. Drag a biscuit to Snoopy or press Enter to feed him."
        onPointerDown={startTreat}
        onPointerMove={moveTreat}
        onPointerUp={(e) => endTreat(e)}
        onPointerCancel={(e) => endTreat(e, true)}
        onLostPointerCapture={(e) => endTreat(e, true)}
        onClick={(e) => {
          if (e.detail === 0 && owner.current === null) send('feed')
        }}
      >
        <img className="pixel" src="/ui/treat-house.png" draggable={false} alt="" />
        <span>
          <Icon name="bone" size={14} /> Treats
        </span>
      </button>
      {treat && (
        <img
          src="/ui/bone.png"
          alt=""
          className={'drag-biscuit pixel ' + (treat.near ? 'near' : '')}
          style={{ left: treat.x, top: treat.y }}
        />
      )}
    </>
  )
}
