import { appConfig } from '../../config/appConfig'
import { useEffect, useRef, useState } from 'react'
import { Back, Icon, Sprite, celebrate } from '../../ui/parts'
import {
  chooseMove,
  emptyBoard,
  opposite,
  place,
  winningLine,
  type Mark,
  type Difficulty,
  type Board,
} from './engine'
import { gameConfig } from '../../config/gameConfig'
import { finishMatch, uid, type Result } from '../../state/progress'
import { commit, useProgress } from '../../state/store'
import { sfx } from '../../state/audio'
import { say } from '../../content/dialogue'
export function TicTacToe({ back }: { back: () => void }) {
  const [difficulty, setDifficulty] = useState<Difficulty>('Easy'),
    [player, setPlayer] = useState<Mark>('woodstock')
  const [board, setBoard] = useState(emptyBoard),
    [turn, setTurn] = useState<Mark>('woodstock')
  const [result, setResult] = useState<Result | null>(null),
    [line, setLine] = useState('')
  const match = useRef(uid()),
    grid = useRef<HTMLDivElement>(null),
    visible = useRef(true)
  const data = useProgress(),
    win = winningLine(board)
  useEffect(() => {
    visible.current = true
    return () => {
      visible.current = false
    }
  }, [])
  function reset() {
    match.current = uid()
    setBoard(emptyBoard())
    setTurn('woodstock')
    setResult(null)
    setLine('')
  }
  function play(old: Board, i: number, mark: Mark) {
    const next = place(old, i, mark)
    if (next === old) return
    setBoard(next)
    const won = winningLine(next)
    if (!won && next.includes(null)) {
      setTurn(opposite(mark))
      return
    }
    const outcome = won ? (mark === player ? 'wins' : 'losses') : 'draws'
    setResult(outcome)
    setLine(
      say(
        outcome === 'wins'
          ? 'ticTacToeWin'
          : outcome === 'losses'
            ? 'ticTacToeLose'
            : 'ticTacToeDraw',
      ),
    )
    sfx(outcome === 'wins' ? 'win' : outcome === 'losses' ? 'lose' : 'pet')
    const matchId = match.current
    void commit((p) => finishMatch(p, matchId, outcome, difficulty)).then((earned) => {
      if (earned && visible.current) celebrate(grid.current)
    })
  }
  useEffect(() => {
    if (turn === player || result) return
    let timer = 0
    const schedule = () => {
      clearTimeout(timer)
      if (!document.hidden)
        timer = window.setTimeout(
          () => play(board, chooseMove(board, turn, difficulty), turn),
          gameConfig.computerDelay,
        )
    }
    schedule()
    document.addEventListener('visibilitychange', schedule)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', schedule)
    }
  }, [turn, player, board, result, difficulty])
  const opponent = player === 'snoopy' ? 'Woodstock' : 'Snoopy'
  const stats = data.tic.byDifficulty[difficulty]
  return (
    <section className="game-window framed active-screen tic-game">
      <header className="window-bar">
        <h2>
          <Icon name="board" size={27} /> Tic-tac-toe
        </h2>
        <Back onClick={back} />
      </header>
      <div className="tic-body">
        <div className="tic-options">
          <div>
            <h3>Play as</h3>
            <div className="characters">
              {(['woodstock', 'snoopy'] as const).map((m) => (
                <button
                  key={m}
                  aria-pressed={m === player}
                  onClick={() => {
                    if (m !== player) {
                      setPlayer(m)
                      reset()
                    }
                  }}
                >
                  <Sprite name={m} />
                  {m === 'snoopy' ? 'Snoopy' : 'Woodstock'}
                </button>
              ))}
            </div>
          </div>
          <div>
            <h3>Difficulty</h3>
            <div className="segments">
              {(['Easy', 'Medium', 'Hard'] as const).map((d) => (
                <button
                  key={d}
                  aria-pressed={difficulty === d}
                  onClick={() => {
                    if (d !== difficulty) {
                      setDifficulty(d)
                      reset()
                    }
                  }}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
          <div className="tic-record">
            <h3>{difficulty} record</h3>
            <p>
              {stats.wins} won · {stats.losses} lost · {stats.draws} drawn
            </p>
          </div>
        </div>
        <div className="tic-play">
          <strong className="turn-label" role="status">
            {result === 'wins'
              ? 'You won a lily!'
              : result === 'losses'
                ? opponent + ' wins!'
                : result === 'draws'
                  ? 'It’s a draw'
                  : turn === player
                    ? 'Your turn, ' + appConfig.nickname + '!'
                    : 'Computer’s turn…'}
          </strong>
          <div ref={grid} className="tic-board">
            {board.map((m, i) => (
              <button
                key={i}
                aria-label={'Square ' + (i + 1) + (m ? ', ' + m : ', empty')}
                disabled={!!m || !!result || turn !== player}
                className={win?.includes(i) ? 'winner' : ''}
                onClick={() => play(board, i, player)}
              >
                {m && <Sprite name={m} />}
              </button>
            ))}
          </div>
          <button className="action" onClick={reset}>
            {result ? 'Play again' : 'Restart match'}
          </button>
        </div>
      </div>
      <footer className="game-note">
        <Sprite
          name={
            result === 'wins'
              ? 'happy'
              : result === 'losses'
                ? 'sad'
                : result === 'draws'
                  ? 'sit'
                  : 'snoopy'
          }
        />
        <span>{result ? line : 'Get three of your character in a row.'}</span>
      </footer>
    </section>
  )
}
