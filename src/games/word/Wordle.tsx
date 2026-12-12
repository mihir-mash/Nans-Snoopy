import { useEffect, useRef, useState } from 'react'
import { Back, celebrate, Icon, Modal, Sprite } from '../../ui/parts'
import { commit, useProgress } from '../../state/store'
import { openPuzzle, puzzleDone, submitWord } from '../../state/progress'
import { allowed, grade, keyboardColors } from './engine'
import { animation } from '../../config/animationConfig'
import { sfx } from '../../state/audio'
import { say } from '../../content/dialogue'
export function Wordle({ back }: { back: () => void }) {
  const { word } = useProgress(),
    q = word.puzzle
  const [typed, setTyped] = useState(''),
    [notice, setNotice] = useState(''),
    [invalid, setInvalid] = useState(0)
  const [reveal, setReveal] = useState(-1),
    [offer, setOffer] = useState(false),
    [line, setLine] = useState('')
  const locked = useRef(false),
    alive = useRef(true),
    timer = useRef(0),
    grid = useRef<HTMLDivElement>(null)
  useEffect(() => {
    alive.current = true
    void commit((p) => openPuzzle(p))
    return () => {
      alive.current = false
      clearTimeout(timer.current)
    }
  }, [])
  const qid = q?.id
  useEffect(() => {
    setLine('')
    setNotice('')
    setTyped('')
    setReveal(-1)
    locked.current = false
    clearTimeout(timer.current)
  }, [qid])
  const done = q && puzzleDone(q),
    won = q?.guesses.includes(q.answer)
  const keys = keyboardColors(
    q?.guesses.slice(0, reveal < 0 ? undefined : reveal) || [],
    q?.answer || '',
  )
  function input(key: string) {
    if (!q || done || locked.current || offer) return
    setNotice('')
    if (key === 'BACKSPACE') {
      setTyped((w) => w.slice(0, -1))
      return
    }
    if (key === 'ENTER') {
      if (typed.length !== 5 || !allowed.has(typed)) {
        setNotice(typed.length !== 5 ? 'Enter five letters.' : 'That word isn’t in the list.')
        setInvalid((n) => n + 1)
        return
      }
      const row = q.guesses.length,
        win = typed === q.answer,
        loss = !win && row === 5
      locked.current = true
      setReveal(row)
      setTyped('')
      void commit((p) => submitWord(p, q.id, row, typed)).then((earned) => {
        if (!alive.current) return
        timer.current = window.setTimeout(
          () => {
            setReveal(-1)
            locked.current = false
            if (win || loss) {
              setLine(say(win ? 'wordleWin' : 'wordleLose'))
              sfx(win ? 'win' : 'lose')
            }
            if (earned) celebrate(grid.current)
          },
          animation.tileFlip + 4 * animation.tileStagger,
        )
      })
      return
    }
    if (/^[A-Z]$/.test(key)) {
      grid.current?.focus({ preventScroll: true })
      setTyped((w) => (w + key.toLowerCase()).slice(0, 5))
    }
  }
  const latest = useRef(input)
  latest.current = input
  useEffect(() => {
    const keydown = (e: KeyboardEvent) => {
      if (e.metaKey || e.altKey || e.ctrlKey || e.repeat || document.querySelector('dialog[open]'))
        return
      if (e.key === 'Enter' && (e.target as Element).closest('button:not(.word-key)')) return
      if (/^[a-z]$/i.test(e.key) || e.key === 'Enter' || e.key === 'Backspace') {
        e.preventDefault()
        latest.current(e.key.toUpperCase())
      }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [])
  const next = () => {
    if (q) void commit((p) => openPuzzle(p, q.id))
    setOffer(false)
  }
  return (
    <section className="game-window framed active-screen word-game">
      <header className="window-bar">
        <h2>
          <Icon name="words" size={26} /> Unlimited Wordle
        </h2>
        <Back onClick={back} />
      </header>
      <div className="word-body">
        <div className="word-top">
          <span>{word.streak} win streak</span>
          <button
            className="text-button"
            onClick={() => {
              if (!locked.current) {
                if (done || !q?.guesses.length) next()
                else setOffer(true)
              }
            }}
          >
            New puzzle ↻
          </button>
        </div>
        <div className="word-center">
          <div className="word-friend">
            <Sprite name={done && reveal < 0 ? (won ? 'happy' : 'sad') : 'think'} />
          </div>
          <div className="word-grid" tabIndex={-1} aria-label="Word puzzle" ref={grid}>
            {Array.from({ length: 6 }, (_, row) => {
              const guess = q?.guesses[row],
                entry = guess || (row === q?.guesses.length ? typed : ''),
                colors = guess && q ? grade(guess, q.answer) : null
              return (
                <div
                  key={row === q?.guesses.length ? row + '-' + invalid : row}
                  className={
                    'word-row ' +
                    (row === q?.guesses.length && notice ? 'shake ' : '') +
                    (won && done && reveal < 0 && row === q!.guesses.length - 1 ? 'solved' : '')
                  }
                >
                  {Array.from({ length: 5 }, (_, col) => (
                    <div
                      key={col}
                      aria-label={
                        entry[col] ? entry[col] + ' ' + (colors?.[col] || 'typed') : 'empty'
                      }
                      className={
                        'tile ' + (colors?.[col] || '') + (reveal === row ? ' reveal' : '')
                      }
                      style={{ '--step': col } as React.CSSProperties}
                    >
                      <span key={entry[col]}>{entry[col]?.toUpperCase()}</span>
                    </div>
                  ))}
                </div>
              )
            })}
          </div>
        </div>
        <p className="word-feedback" role="status">
          {done && reveal < 0 && line && <strong>{line} </strong>}
          {notice ||
            (done && reveal < 0
              ? won
                ? 'Solved! A lily for your collection.'
                : 'The word was ' + q!.answer.toUpperCase() + '.'
              : 'Guess the five-letter word.')}
        </p>
        <div className="keyboard">
          {[
            'QWERTYUIOP'.split(''),
            'ASDFGHJKL'.split(''),
            ['ENTER', ...'ZXCVBNM', 'BACKSPACE'],
          ].map((row, i) => (
            <div key={i}>
              {row.map((k) => (
                <button
                  key={k}
                  className={
                    'word-key ' + (keys[k.toLowerCase()] || '') + (k.length > 1 ? ' long' : '')
                  }
                  aria-label={k}
                  onClick={() => input(k)}
                >
                  {k === 'BACKSPACE' ? '⌫' : k === 'ENTER' ? 'Enter' : k}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
      {offer && (
        <Modal title="Start a new puzzle?" close={() => setOffer(false)}>
          <p>Your current guesses will be replaced.</p>
          <div className="modal-actions">
            <button className="action" onClick={() => setOffer(false)}>
              Keep playing
            </button>
            <button className="action" onClick={next}>
              New puzzle
            </button>
          </div>
        </Modal>
      )}
    </section>
  )
}
