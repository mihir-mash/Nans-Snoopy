import { useEffect, useRef, useState } from 'react'
import { animation } from '../config/animationConfig'
import { useProgress } from '../state/store'
import { Back, Sprite } from './parts'
import { appConfig } from '../config/appConfig'
export function Collection({ back }: { back: () => void }) {
  const { lilies } = useProgress(),
    [page, setPage] = useState(0),
    size = 4,
    pages = Math.ceil(lilies.length / size)
  const [closing, setClosing] = useState(false),
    timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  function leave() {
    if (closing) return
    setClosing(true)
    timer.current = window.setTimeout(
      back,
      matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : animation.screenChange,
    )
  }
  const flowers = lilies
    .slice(Math.max(0, lilies.length - (page + 1) * size), lilies.length - page * size)
    .reverse()
  return (
    <section
      className={'game-window framed active-screen collection' + (closing ? ' closing' : '')}
    >
      <header className="window-bar">
        <h2>
          <Sprite name="lily" /> Lily collection
        </h2>
        <Back onClick={leave} />
      </header>
      <div className="collection-body">
        <div className="album-heading">
          <span className="album-flower">
            <Sprite name="lily" />
          </span>
          <div>
            <h3>{appConfig.recipient}’s lilies</h3>
            <p>
              {lilies.length} {lilies.length === 1 ? 'flower' : 'flowers'} collected
            </p>
          </div>
        </div>
        {!lilies.length ? (
          <div className="empty-album">
            <Sprite name="give" />
            <h3>Your first lily is waiting.</h3>
            <p>Rub Snoopy’s head until he holds a heart, then tap him to collect your flower.</p>
          </div>
        ) : (
          <>
            <div className="flower-pages">
              {flowers.map((f) => (
                <article key={f.id}>
                  <Sprite name="lily" />
                  <div>
                    <strong>{f.source === 'Snoopy' ? 'From Snoopy' : f.source}</strong>
                    <time dateTime={new Date(f.at).toISOString()}>
                      {new Date(f.at).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </time>
                  </div>
                </article>
              ))}
            </div>
            <div className="pagination">
              <button disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                ←
              </button>
              <span>
                Page {page + 1} of {pages}
              </span>
              <button disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>
                →
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
