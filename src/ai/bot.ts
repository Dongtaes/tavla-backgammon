import { BAR, flip, OFF, OPP_BAR, pips, type Board } from '../engine/board.ts'

// Rolls out of 36 that hit a checker this many points away, ignoring blocked points.
const SHOTS = [0, 11, 12, 14, 15, 15, 17, 6, 6, 5, 3, 2, 3]
// What a made point in or near home is worth, by point number.
const POINT_VALUE = [0, 1, 2, 4, 6, 7, 5, 4, 1.5]

/** Hand-written judgement of a board for the player who just moved. Higher is better. */
export function botScore(b: Board): number {
  const race = pips(flip(b)) - pips(b)
  let lastOpponent = 0
  while (lastOpponent <= 24 && b[lastOpponent] >= 0) lastOpponent++
  let highest = 24
  while (highest > 0 && b[highest] <= 0) highest--
  let score = race * 0.35 + b[OFF] * 4

  // Once the sides have passed each other only the race counts.
  if (highest < lastOpponent && b[OPP_BAR] === 0) {
    for (let i = 7; i <= 24; i++) if (b[i] > 0) score -= b[i] * (i - 6) * 0.5
    return score
  }

  let homePoints = 0
  let run = 0
  for (let i = 1; i <= 24; i++) {
    if (b[i] >= 2) {
      run++
      if (i <= 6) homePoints++
      score += POINT_VALUE[i] ?? 0
      if (i >= 19) score += i === 20 || i === 21 ? 4 : 2 // a safe place in the opponent's home
      if (run >= 3) score += run * 1.5
      if (b[i] > 4) score -= (b[i] - 4) * 1.2
    } else {
      run = 0
      if (b[i] === 1) score -= hitChance(b, i) * (6 + (BAR - i) * 0.7)
    }
  }
  return score - b[OPP_BAR] * (3 + homePoints * 2.5)
}

/** Rough chance that the opponent hits the single checker on this point. */
function hitChance(b: Board, point: number): number {
  let miss = 1
  for (let from = Math.max(0, point - 12); from < point; from++) {
    if (b[from] < 0) miss *= 1 - SHOTS[point - from] / 36
  }
  return 1 - miss
}
