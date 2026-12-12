import { useEffect, useState } from 'react'
import { appConfig } from './config/appConfig'
import { gameConfig } from './config/gameConfig'
import { preloadSprites } from './config/assetManifest'
import { PetScene } from './pet/PetScene'
import { TicTacToe } from './games/tic/TicTacToe'
import { Wordle } from './games/word/Wordle'
import { Flappy } from './games/flappy/Flappy'
import { Collection } from './ui/Collection'
import { Icon, Modal, Sprite } from './ui/parts'
import { commit, useProgress } from './state/store'
import { installAudio, syncAudio } from './state/audio'

type Screen = 'home' | 'tic' | 'flight' | 'word' | 'flowers'
const games = [
  { key: 'tic', name: 'Tic-tac-toe', small: 'Tic-tac-toe', sub: 'Three in a row', icon: 'board' },
  {
    key: 'flight',
    name: 'Flappy Snoopy',
    small: 'Flappy',
    sub: 'A photo-filled flight',
    icon: 'fly',
  },
  { key: 'word', name: 'Wordle', small: 'Wordle', sub: 'Unlimited word puzzles', icon: 'words' },
] as const
export default function App() {
  const [screen, setScreen] = useState<Screen>('home'),
    [modal, setModal] = useState<'guide' | 'audio' | null>(null)
  const data = useProgress()
  useEffect(() => {
    if (screen === 'home') return
    const panel = document.querySelector<HTMLElement>('.game-window')
    if (panel) {
      panel.tabIndex = -1
      panel.focus({ preventScroll: true })
    }
  }, [screen])
  useEffect(() => {
    void preloadSprites()
    return installAudio()
  }, [])
  useEffect(() => {
    syncAudio()
  }, [data.audio.music, data.audio.effects, data.audio.musicVolume, data.audio.effectsVolume])
  useEffect(() => {
    const update = () => document.documentElement.classList.toggle('backgrounded', document.hidden)
    update()
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])
  const home = () => setScreen('home'),
    guide = () => setModal('guide')
  const isSafari =
    /iPhone|iPad|iPod/.test(navigator.userAgent) &&
    /Safari/.test(navigator.userAgent) &&
    !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent) &&
    !matchMedia('(display-mode: standalone)').matches
  return (
    <main className={'app ' + (screen === 'home' ? 'at-home' : 'in-game')}>
      <header className="app-head">
        <div className="brand">
          <div className="brand-icon">
            <Icon name="house" size={43} />
          </div>
          <div>
            <h1>{appConfig.name}</h1>
            <p>
              Virtual pet <b>✦</b> Mini arcade
            </p>
          </div>
        </div>
        <button className="guide-button" aria-label="How to play" onClick={guide}>
          <Icon name="question" size={13} />
          <span>How to play</span>
        </button>
      </header>
      <div className="console">
        <div className="main-window">
          <PetScene active={screen === 'home'} paused={!!modal} guide={guide} />
          {screen === 'tic' && <TicTacToe back={home} />}
          {screen === 'word' && <Wordle back={home} />}
          {screen === 'flight' && <Flappy back={home} blocked={!!modal} />}
          {screen === 'flowers' && <Collection back={home} />}
        </div>
        <aside className="side">
          <section className="arcade framed">
            <h2>
              <Icon name="pad" size={25} />
              <span>Mini arcade</span>
            </h2>
            <div className="game-list">
              {games.map((g) => (
                <button
                  key={g.key}
                  className={'game-link game-' + g.key}
                  aria-label={'Play ' + g.name}
                  aria-current={screen === g.key ? 'page' : undefined}
                  onClick={() => setScreen(g.key)}
                >
                  <span className="game-icon">
                    {g.icon === 'fly' ? <Sprite name="fly" /> : <Icon name={g.icon} size={42} />}
                  </span>
                  <span className="game-name">
                    <strong>{g.name}</strong>
                    <small>{g.sub}</small>
                  </span>
                  <span className="mobile-name">{g.small}</span>
                  <Icon name="arrow" size={10} />
                </button>
              ))}
            </div>
          </section>
          <button
            className="collection-link framed"
            data-collection
            aria-label={
              'Lily collection, ' + data.lilyCount + (data.lilyCount === 1 ? ' lily' : ' lilies')
            }
            onClick={() => setScreen('flowers')}
          >
            <span className="lily-stamp">
              <Sprite name="lily" />
            </span>
            <span className="collection-label">
              <strong>Lily collection</strong>
              <small>
                {data.lilyCount} {data.lilyCount === 1 ? 'lily' : 'lilies'} collected
              </small>
            </span>
            <span className="mobile-name">Lilies · {data.lilyCount}</span>
            <Icon name="arrow" size={10} />
          </button>
          <section className="sound-panel framed">
            <h2>
              <Icon name="volume" size={18} /> Sound
            </h2>
            <div className="sound-controls">
              {(['music', 'effects'] as const).map((k) => (
                <button
                  key={k}
                  aria-label={
                    (k === 'music' ? 'Music' : 'Sound effects') + (data.audio[k] ? ' on' : ' off')
                  }
                  aria-pressed={data.audio[k]}
                  onClick={() =>
                    void commit((p) => {
                      p.audio[k] = !p.audio[k]
                    })
                  }
                >
                  <Icon name={k === 'music' ? 'music' : 'volume'} size={14} />
                  <span>{k === 'music' ? 'Music' : 'SFX'}</span>
                  <i className={'switch ' + (data.audio[k] ? 'on' : '')} />
                </button>
              ))}
            </div>
            <button
              className="audio-adjust"
              aria-label="Adjust volume"
              title="Adjust volume"
              onClick={() => setModal('audio')}
            >
              ≡
            </button>
          </section>
        </aside>
      </div>
      <footer className="app-foot">
        <span>
          <Icon name="heart" size={15} /> Made for {appConfig.recipient}
        </span>
      </footer>
      {modal === 'guide' && (
        <Modal title="Care guide" close={() => setModal(null)}>
          <div className="guide-intro">
            <Sprite name="sit" />
            <p>Spend a little time with Snoopy in the meadow.</p>
          </div>
          <dl className="guide-list">
            <div>
              <dt>Wake him</dt>
              <dd>Tap Snoopy when he’s sleeping.</dd>
            </div>
            <div>
              <dt>Pet him</dt>
              <dd>
                Rub his head for five seconds. When he holds a heart, tap it to collect a lily.
              </dd>
            </div>
            <div>
              <dt>Move him</dt>
              <dd>Hold his body briefly, then drag him to another spot on the grass.</dd>
            </div>
            <div>
              <dt>Feed him</dt>
              <dd>
                Drag a biscuit from the red treat house to his mouth. Pull it away to tease him.
              </dd>
            </div>
            <div>
              <dt>Play together</dt>
              <dd>Win a board game or pass {gameConfig.lilyEvery} photo pipes to earn a lily.</dd>
            </div>
          </dl>
          <details>
            <summary>Mini arcade controls</summary>
            <p>
              <b>Tic-tac-toe.</b> Choose a character and difficulty. Woodstock always opens. Line up
              three markers to win.
            </p>
            <p>
              <b>Flappy Snoopy.</b> Tap or press Space to flap through the gaps. Press P to pause.
            </p>
            <p>
              <b>Wordle.</b> Guess a five-letter word in six tries. Green means the right spot,
              yellow means another spot, and grey means no remaining match.
            </p>
          </details>
          <details>
            <summary>Keyboard controls</summary>
            <p>
              Tab to Snoopy and press Enter to wake or tap him. Hold R while focused to pet him.
              Press Enter on the treat house to feed him.
            </p>
          </details>
          {isSafari && (
            <details>
              <summary>Install on iPhone</summary>
              <p>
                In Safari, tap Share, then Add to Home Screen. Enable Open as Web App if shown, then
                tap Add.
              </p>
            </details>
          )}
        </Modal>
      )}
      {modal === 'audio' && (
        <Modal title="Sound settings" close={() => setModal(null)}>
          {(['music', 'effects'] as const).map((k) => (
            <label className="volume-row" key={k}>
              <span>
                {k === 'music' ? 'Music' : 'Sound effects'}{' '}
                <b>
                  {Math.round(data.audio[k === 'music' ? 'musicVolume' : 'effectsVolume'] * 100)}%
                </b>
              </span>
              <input
                type="range"
                min="0"
                max="100"
                value={Math.round(
                  data.audio[k === 'music' ? 'musicVolume' : 'effectsVolume'] * 100,
                )}
                onChange={(e) => {
                  const v = Number(e.target.value) / 100
                  void commit((p) => {
                    p.audio[k === 'music' ? 'musicVolume' : 'effectsVolume'] = v
                  })
                }}
              />
            </label>
          ))}
        </Modal>
      )}
    </main>
  )
}
