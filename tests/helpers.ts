import type { Board } from '../src/engine/board.ts'

type Extra = { bar?: number; oppBar?: number; off?: number; oppOff?: number }

/** Builds a board from `{ point: count }`, opponent checkers negative. Unplaced checkers count as borne off. */
export function position(points: Record<number, number>, extra: Extra = {}): Board {
  const b = new Int8Array(28)
  for (const [point, count] of Object.entries(points)) b[Number(point)] = count
  b[25] = extra.bar ?? 0
  b[0] = -(extra.oppBar ?? 0)
  const { mine, theirs } = count(b)
  b[26] = extra.off ?? 15 - mine
  b[27] = extra.oppOff ?? 15 - theirs
  return b
}

/** Checkers still in play. */
export function count(b: Board) {
  let mine = 0
  let theirs = 0
  for (let i = 0; i <= 25; i++) {
    if (b[i] > 0) mine += b[i]
    else theirs -= b[i]
  }
  return { mine, theirs }
}

/** Repeatable random numbers for tests. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function rollWith(random: () => number): number[] {
  const a = 1 + Math.floor(random() * 6)
  const b = 1 + Math.floor(random() * 6)
  return a === b ? [a, a, a, a] : [a, b]
}
