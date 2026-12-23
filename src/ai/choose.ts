import { flip, points, type Board } from '../engine/board.ts'
import { applyStep, legalBoards, nextSteps, type Step } from '../engine/moves.ts'

/** Judges a board for the player who just moved. */
export type Score = (after: Board) => number

const WON = 1000

function judged(after: Board, score: Score): number {
  const won = points(after)
  return won ? won * WON : score(after)
}

export function chooseBoard(b: Board, dice: number[], score: Score): Board | null {
  let best: Board | null = null
  let bestScore = -Infinity
  for (const after of legalBoards(b, dice)) {
    const s = judged(after, score)
    if (s > bestScore) {
      best = after
      bestScore = s
    }
  }
  return best
}

const ROLLS: { dice: number[]; weight: number }[] = []
for (let a = 1; a <= 6; a++) {
  for (let c = 1; c <= a; c++) ROLLS.push(a === c ? { dice: [a, a, a, a], weight: 1 } : { dice: [a, c], weight: 2 })
}

/** The board's worth after the opponent's best answer to every roll. `score` must be in expected points. */
function aheadScore(after: Board, score: Score): number {
  const won = points(after)
  if (won) return won
  const theirs = flip(after)
  let sum = 0
  for (const { dice, weight } of ROLLS) {
    let best = -Infinity
    const answers = legalBoards(theirs, dice)
    for (const answer of answers.length ? answers : [theirs]) {
      best = Math.max(best, points(answer) || score(answer))
    }
    sum += weight * best
  }
  return -sum / 36
}

/** Like `chooseBoard`, but the best few moves are judged again by looking at every possible answer. */
export function chooseAhead(b: Board, dice: number[], score: Score, width = 5): Board | null {
  const candidates = legalBoards(b, dice)
    .map((after) => ({ after, s: judged(after, score) }))
    .sort((x, y) => y.s - x.s)
    .slice(0, width)
  if (candidates.length < 2) return candidates[0]?.after ?? null
  let best = candidates[0].after
  let bestScore = -Infinity
  for (const { after } of candidates) {
    const s = aheadScore(after, score)
    if (s > bestScore) {
      best = after
      bestScore = s
    }
  }
  return best
}

/** The single steps that lead from one board to another with these dice. */
export function stepsTo(b: Board, dice: number[], target: Board): Step[] {
  const goal = target.join()
  const seen = new Set<string>()
  const search = (board: Board, left: number[]): Step[] | null => {
    const place = board.join()
    if (place === goal) return []
    if (seen.has(`${place}|${left}`)) return null
    seen.add(`${place}|${left}`)
    for (const step of nextSteps(board, left)) {
      const rest = [...left]
      rest.splice(rest.indexOf(step.die), 1)
      const found = search(applyStep(board, step), rest)
      if (found) return [step, ...found]
    }
    return null
  }
  return search(b, dice) ?? []
}
