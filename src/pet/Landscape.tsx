import { useEffect, useRef } from 'react'
import { assets } from '../config/assetManifest'

function ground(canvas: HTMLCanvasElement) {
  const r = canvas.getBoundingClientRect()
  if (!r.width || !r.height) return
  // Small original terrain tiles meet the supplied near-hill layer on one baseline.
  const w = (canvas.width = Math.ceil(r.width / 3)),
    h = (canvas.height = Math.ceil(r.height / 3))
  const ctx = canvas.getContext('2d')!
  let seed = 948
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const edge = (x: number) =>
    Math.floor(6 + 2 * Math.sin(x * 0.043) + 2 * Math.sin(x * 0.089 + 0.8))
  for (let x = 0; x < w; x++) {
    const y = edge(x)
    ctx.fillStyle = '#799d59'
    ctx.fillRect(x, y, 1, h - y)
    ctx.fillStyle = '#a0bc73'
    ctx.fillRect(x, y + 2, 1, h)
  }
  for (let i = 0; i < (w * h) / 47; i++) {
    const x = Math.floor(random() * w),
      y = Math.floor(random() * h)
    if (y < edge(x) + 3) continue
    ctx.fillStyle = random() > 0.6 ? '#b7cb82' : '#8cac66'
    ctx.fillRect(x, y, 2, 1)
    if (i % 4 === 0) ctx.fillRect(x + 2, y - 1, 1, 1)
  }
  for (let i = 0; i < w / 11; i++) {
    const x = Math.floor(random() * w),
      y = Math.floor(13 + random() * (h - 16))
    ctx.fillStyle = '#729b60'
    ctx.fillRect(x, y + 1, 1, 2)
    ctx.fillRect(x + 1, y + 2, 1, 1)
    if (i % 3 === 0) {
      ctx.fillStyle = '#e7ddaa'
      ctx.fillRect(x - 1, y, 3, 1)
      ctx.fillRect(x, y - 1, 1, 2)
      ctx.fillStyle = '#f4c675'
      ctx.fillRect(x, y, 1, 1)
    }
  }
}
export function Landscape() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const resize = new ResizeObserver(() => ground(canvas))
    resize.observe(canvas)
    return () => resize.disconnect()
  }, [])
  return (
    <div className="landscape" aria-hidden="true">
      <div className="mountains">
        {assets.home.layers.map((src, i) => (
          <div
            key={src}
            className={i === 4 ? 'cloud-layer' : ''}
            style={{ backgroundImage: 'url(' + src + ')' }}
          />
        ))}
      </div>
      <canvas ref={ref} className="grass pixel" />
    </div>
  )
}
