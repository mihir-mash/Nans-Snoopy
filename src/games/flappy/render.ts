import { assets, sprite } from '../../config/assetManifest'
import { gameConfig } from '../../config/gameConfig'
import { backgroundIndex, birdX, photoIndex, type Flight, type Pipe } from './engine'
const c = gameConfig.flappy
export class FlightArt {
  images = new Map<string, HTMLImageElement>()
  constructor() {
    for (const url of [
      ...assets.backgrounds.flatMap((b) => b.layers),
      sprite('fly'),
      sprite('crash'),
    ])
      this.load(url)
    this.prepare(0)
  }
  load(url: string) {
    if (this.images.has(url)) return
    const im = new Image()
    im.decoding = 'async'
    im.src = url
    this.images.set(url, im)
    void im.decode().catch(() => undefined)
  }
  prepare(index: number, width = 800) {
    const first = Math.max(0, index - 2)
    const count = Math.ceil(width / c.spacing) + 6
    const needed = new Set(
      Array.from({ length: count }, (_, i) => assets.photos[photoIndex(first + i)]),
    )
    for (const src of assets.photos) if (!needed.has(src)) this.images.delete(src)
    needed.forEach((src) => this.load(src))
  }
  get(src: string) {
    const im = this.images.get(src)
    return im?.complete && im.naturalWidth ? im : null
  }
}
function background(ctx: CanvasRenderingContext2D, art: FlightArt, f: Flight, index: number) {
  const layers = assets.backgrounds[index].layers,
    tile = (576 * c.height) / 324
  ctx.imageSmoothingEnabled = false
  layers.forEach((url, i) => {
    const im = art.get(url)
    if (!im) return
    const offset = (f.distance * (i === 0 ? 0.025 : i * 0.12)) % tile
    for (let x = -offset; x < f.width; x += tile) ctx.drawImage(im, x, 0, tile + 0.5, c.height)
  })
}
function pipePart(
  ctx: CanvasRenderingContext2D,
  im: HTMLImageElement | null,
  x: number,
  y: number,
  h: number,
  top: boolean,
) {
  const w = c.pipeWidth,
    cap = 16
  const path = new Path2D()
  path.rect(x, y, w, h)
  path.rect(x - 5, top ? y + h - cap : y, w + 10, cap)
  ctx.fillStyle = '#718d70'
  ctx.fill(path)
  ctx.save()
  ctx.clip(path)
  if (im) {
    // One photographic surface across the body and cap, cropped with a cover scale.
    const scale = Math.max((w + 10) / im.width, h / im.height)
    const iw = im.width * scale,
      ih = im.height * scale
    ctx.imageSmoothingEnabled = true
    ctx.drawImage(im, x + w / 2 - iw / 2, y + (h - ih) * 0.38, iw, ih)
  }
  ctx.fillStyle = 'rgba(42,54,44,.22)'
  ctx.fillRect(x + w - 5, y, 5, h)
  ctx.restore()
  ctx.strokeStyle = '#394b41'
  ctx.lineWidth = 2
  ctx.strokeRect(x, y, w, Math.max(0, h))
  ctx.strokeRect(x - 5, top ? y + h - cap : y, w + 10, cap)
}
export function render(
  ctx: CanvasRenderingContext2D,
  art: FlightArt,
  f: Flight,
  pixelRatio: number,
  transition: number,
  crashed: boolean,
  showBird: boolean,
) {
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
  ctx.fillStyle = '#9dc9e8'
  ctx.fillRect(0, 0, f.width, c.height)
  const bg = backgroundIndex(f.score)
  if (transition < 1) background(ctx, art, f, (bg + 3) % 4)
  ctx.globalAlpha = transition
  background(ctx, art, f, bg)
  ctx.globalAlpha = 1
  for (const p of f.pipes) drawPipe(p)
  function drawPipe(p: Pipe) {
    if (p.x > f.width + 6) return
    const im = art.get(assets.photos[photoIndex(p.index)]),
      top = p.center - p.gap / 2,
      bottom = p.center + p.gap / 2
    pipePart(ctx, im, p.x, -2, top + 2, true)
    pipePart(ctx, im, p.x, bottom, c.height - bottom + 2, false)
  }
  ctx.fillStyle = '#718d70'
  ctx.fillRect(0, c.height - 5, f.width, 5)
  const im = art.get(sprite(crashed ? 'crash' : 'fly'))
  if (im && showBird) {
    ctx.save()
    ctx.translate(birdX(f.width), f.y)
    ctx.rotate(crashed ? 0 : f.angle)
    ctx.imageSmoothingEnabled = false
    const h = crashed ? (c.birdWidth * im.height) / im.width : c.birdHeight
    ctx.drawImage(im, -c.birdWidth / 2, -h / 2, c.birdWidth, h)
    ctx.restore()
  }
}
