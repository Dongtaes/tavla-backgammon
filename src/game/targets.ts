import { allowedSteps, reduce, type State } from './state.ts'

export type Move = { from: number; to: number }

/**
 * Where one checker can go, also with several dice, and the single steps that
 * take it there. The path with the fewest dice wins.
 */
export function targetsOf(state: State, from: number): Map<number, Move[]> {
  const found = new Map<number, Move[]>()
  let front = [{ state, at: from, path: [] as Move[] }]
  while (front.length) {
    const next: typeof front = []
    for (const { state: s, at, path } of front) {
      for (const step of allowedSteps(s)) {
        if (step.from !== at || found.has(step.to)) continue
        const move = { from: at, to: step.to }
        found.set(step.to, [...path, move])
        if (step.to !== 0) next.push({ state: reduce(s, { type: 'step', ...move }), at: step.to, path: found.get(step.to)! })
      }
    }
    front = next
  }
  return found
}
