import { useLayoutEffect, useRef, useState } from 'react'

export type Dialogue = { text: string; id: number }

function paginate(text: string, fits: (text: string) => boolean) {
  if (fits(text)) return [text]
  const characters = Array.from(text)
  const pages: string[] = []
  let start = 0
  while (start < characters.length) {
    let low = start + 1,
      high = characters.length,
      end = low
    while (low <= high) {
      const middle = Math.floor((low + high) / 2)
      if (fits(characters.slice(start, middle).join(''))) {
        end = middle
        low = middle + 1
      } else high = middle - 1
    }
    if (end < characters.length && !/\s/.test(characters[end])) {
      let boundary = end
      while (boundary > start && !/\s/.test(characters[boundary - 1])) boundary--
      if (boundary > start) end = boundary
    }
    pages.push(characters.slice(start, end).join(''))
    start = end
  }
  return pages
}

export function DialogueBubble({ message }: { message: Dialogue | null }) {
  const [selected, setSelected] = useState(message)
  const [pages, setPages] = useState<string[]>([])
  const [offset, setOffset] = useState(0)
  const [dismissed, setDismissed] = useState<number>()
  const measure = useRef<HTMLDivElement>(null)
  const sample = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (selected && pages.length > 1 && selected.id !== dismissed) return
    if (message !== selected) {
      setOffset(0)
      setSelected(message)
    }
  }, [message, selected, pages.length, dismissed])

  useLayoutEffect(() => {
    if (!selected) return
    const frame = measure.current!,
      text = sample.current!
    let active = true
    const update = () => {
      if (!active || !frame.clientWidth || !frame.clientHeight) return
      const available = frame.clientHeight - 14
      const fits = (part: string, limit: number) => {
        text.textContent = part
        return text.getBoundingClientRect().height <= limit
      }
      frame.classList.remove('is-paged')
      if (fits(selected.text, available)) {
        setPages([selected.text])
        return
      }
      frame.classList.add('is-paged')
      const controlsHeight = parseFloat(
        getComputedStyle(frame).getPropertyValue('--page-controls-height'),
      )
      setPages(paginate(selected.text, (part) => fits(part, available - controlsHeight)))
    }
    update()
    void document.fonts.ready.then(update)
    const resize = new ResizeObserver(update)
    resize.observe(frame, { box: 'border-box' })
    return () => {
      active = false
      resize.disconnect()
    }
  }, [selected])

  if (!selected || selected.id === dismissed) return null
  let position = 0
  const index = pages.findIndex((page) => {
    position += page.length
    return position > offset
  })
  return (
    <>
      <div className="bubble-measure" aria-hidden="true" ref={measure}>
        <div ref={sample} />
      </div>
      {index >= 0 && (
        <div className={'bubble' + (pages.length > 1 ? ' is-paged' : '')} key={selected.id}>
          <div className="bubble-text" role="status">
            {pages[index]}
          </div>
          {pages.length > 1 && (
            <div className="bubble-controls">
              <span>
                {index + 1} / {pages.length}
              </span>
              <button
                onClick={() => {
                  if (index + 1 < pages.length) setOffset(position)
                  else {
                    setDismissed(selected.id)
                    setOffset(0)
                    setSelected(message?.id === selected.id ? null : message)
                  }
                }}
              >
                {index + 1 < pages.length ? 'Next ›' : 'Done'}
              </button>
            </div>
          )}
        </div>
      )}
    </>
  )
}
