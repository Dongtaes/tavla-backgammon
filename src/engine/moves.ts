import { BAR, OFF, OPP_BAR, type Board } from './board.ts'

/** One checker moved by one die. `to` is 0 when the checker is borne off. */
export type Step = { from: number; to: number; die: number }

export function highestPoint(b: Board): number {
  let i = BAR
  while (i > 0 && b[i] <= 0) i--
  return i
}

/** `highest` is the player's checker furthest from home. */
function canStep(b: Board, from: number, die: number, highest: number): boolean {
  if (b[from] <= 0 || (highest === BAR && from !== BAR)) return false
  const to = from - die
  if (to > 0) return b[to] >= -1
  return highest <= 6 && (to === 0 || from === highest)
}

export function applyStep(b: Board, { from, to }: Step): Board {
  const r = b.slice()
  r[from]--
  if (to === 0) {
    r[OFF]++
  } else if (r[to] === -1) {
    r[to] = 1
    r[OPP_BAR]--
  } else {
    r[to]++
  }
  return r
}

function stepsWith(b: Board, die: number): Step[] {
  const highest = highestPoint(b)
  const steps: Step[] = []
  for (let from = highest; from > 0; from--) {
    if (canStep(b, from, die, highest)) steps.push({ from, to: Math.max(0, from - die), die })
  }
  return steps
}

function without(dice: number[], die: number): number[] {
  const i = dice.indexOf(die)
  return dice.filter((_, k) => k !== i)
}

/** How many of the dice can be played at best. */
function mostDice(b: Board, dice: number[]): number {
  let best = 0
  for (const die of new Set(dice)) {
    const rest = without(dice, die)
    for (const step of stepsWith(b, die)) {
      best = Math.max(best, 1 + mostDice(applyStep(b, step), rest))
      if (best === dice.length) return best
    }
  }
  return best
}

/**
 * The single steps allowed now. A step is left out if it would waste a die
 * that could still be played, or if it plays the lower of two dice when only
 * one of them can be used.
 */
export function nextSteps(b: Board, dice: number[]): Step[] {
  const most = mostDice(b, dice)
  if (most === 0) return []
  const steps = [...new Set(dice)].flatMap((die) =>
    stepsWith(b, die).filter((step) => 1 + mostDice(applyStep(b, step), without(dice, die)) === most),
  )
  if (most > 1 || dice.length === 1) return steps
  const highest = Math.max(...steps.map((s) => s.die))
  return steps.filter((s) => s.die === highest)
}

// Random factors that turn a board into a number, to spot equal boards quickly.
const KEYS = Float64Array.from({ length: 28 }, () => Math.floor(Math.random() * 2 ** 44))

function key(b: Board): number {
  let k = 0
  for (let i = 0; i < 28; i++) k += b[i] * KEYS[i]
  return k
}

/** Every different board the player can reach with the dice. Empty if no move is possible. */
export function legalBoards(b: Board, dice: number[]): Board[] {
  const orders = dice.length === 2 && dice[0] !== dice[1] ? [dice, [dice[1], dice[0]]] : [dice]
  let most = 1
  let highestDie = 0
  let found: Board[] = []
  let seen = new Set<number>()

  for (const order of orders) {
    const walk = (board: Board, used: number, start: number) => {
      const highest = highestPoint(board)
      let moved = false
      if (used < order.length) {
        const die = order[used]
        // With doubles the order of steps does not matter, so only go from high to low.
        for (let from = Math.min(highest, start); from > 0; from--) {
          if (!canStep(board, from, die, highest)) continue
          moved = true
          walk(applyStep(board, { from, to: Math.max(0, from - die), die }), used + 1, orders.length > 1 ? BAR : from)
        }
      }
      if (moved || used < most) return
      const better = used > most || (used === 1 && order[0] > highestDie)
      if (used === 1 && !better && order[0] < highestDie) return
      if (better) {
        most = used
        highestDie = order[0]
        found = []
        seen = new Set()
      }
      const k = key(board)
      if (seen.has(k)) return
      seen.add(k)
      found.push(board)
    }
    walk(b, 0, BAR)
  }
  return found
}
