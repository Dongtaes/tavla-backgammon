/**
 * A board, always seen by the player to move. That player's checkers are
 * positive and travel from point 24 down to point 1.
 *
 *   1..24  points, the opponent's checkers are negative
 *   25     own checkers on the bar
 *   0      the opponent's checkers on the bar (negative)
 *   26, 27 checkers borne off, own and the opponent's
 */
export type Board = Int8Array

export const BAR = 25
export const OPP_BAR = 0
export const OFF = 26
export const OPP_OFF = 27
export const CHECKERS = 15

export function startBoard(): Board {
  const b = new Int8Array(28)
  b[24] = 2
  b[13] = 5
  b[8] = 3
  b[6] = 5
  b[1] = -2
  b[12] = -5
  b[17] = -3
  b[19] = -5
  return b
}

/** The same position seen by the other player. */
export function flip(b: Board): Board {
  const r = new Int8Array(28)
  for (let i = 0; i <= 25; i++) r[i] = -b[25 - i]
  r[OFF] = b[OPP_OFF]
  r[OPP_OFF] = b[OFF]
  return r
}

/** How far the player to move still has to travel. */
export function pips(b: Board): number {
  let sum = 0
  for (let i = 1; i <= BAR; i++) if (b[i] > 0) sum += i * b[i]
  return sum
}

/** Points won by the player who just moved: 0 while the game goes on, 2 for mars. */
export function points(b: Board): 0 | 1 | 2 {
  if (b[OFF] < CHECKERS) return 0
  return b[OPP_OFF] === 0 ? 2 : 1
}
