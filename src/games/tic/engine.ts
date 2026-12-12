export type Mark = 'woodstock' | 'snoopy'
export type Difficulty = 'Easy' | 'Medium' | 'Hard'
export type Board = (Mark | null)[]
export const opposite = (mark: Mark): Mark => (mark === 'woodstock' ? 'snoopy' : 'woodstock')
export const emptyBoard = (): Board => Array<Mark | null>(9).fill(null)
const lines = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
]
export const winningLine = (board: Board) =>
  lines.find(([a, b, c]) => board[a] && board[a] === board[b] && board[b] === board[c])
const moves = (board: Board) => [4, 0, 2, 6, 8, 1, 3, 5, 7].filter((i) => !board[i])

export function place(board: Board, index: number, mark: Mark) {
  if (index < 0 || index > 8 || !Number.isInteger(index) || board[index] || winningLine(board))
    return board
  const next = [...board]
  next[index] = mark
  return next
}
function minimax(board: Board, turn: Mark, me: Mark, depth: number): number {
  const win = winningLine(board)
  if (win) return board[win[0]] === me ? 10 - depth : depth - 10
  const choices = moves(board)
  if (!choices.length) return 0
  const scores = choices.map((i) => minimax(place(board, i, turn), opposite(turn), me, depth + 1))
  return turn === me ? Math.max(...scores) : Math.min(...scores)
}
export function chooseMove(board: Board, me: Mark, level: Difficulty, random = Math.random) {
  const legal = moves(board)
  if (!legal.length || winningLine(board)) return -1
  const sample = () => legal[Math.floor(random() * legal.length)]
  if (level === 'Easy') return sample()
  if (level === 'Medium') {
    for (const mark of [me, opposite(me)]) {
      const decisive = legal.find((i) => winningLine(place(board, i, mark)))
      if (decisive !== undefined) return decisive
    }
    return random() < 0.65 ? legal[0] : sample()
  }
  let best = -Infinity,
    move = legal[0]
  for (const i of legal) {
    const score = minimax(place(board, i, me), opposite(me), me, 0)
    if (score > best) {
      best = score
      move = i
    }
  }
  return move
}
