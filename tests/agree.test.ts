import assert from 'node:assert/strict'
import { test } from 'node:test'
import { flip, pips, points, startBoard, type Board } from '../src/engine/board.ts'
import { applyStep, legalBoards, nextSteps } from '../src/engine/moves.ts'
import { rollWith, seeded } from './helpers.ts'

/** Second move generator, written as plainly as possible: a list of checkers, every order, every try. */
function bruteForce(b: Board, dice: number[]): Set<string> {
  type Side = { mine: number[]; theirs: number[] }
  const start: Side = { mine: [], theirs: [] }
  for (let i = 0; i <= 25; i++) {
    for (let k = 0; k < Math.abs(b[i]); k++) (b[i] > 0 ? start.mine : start.theirs).push(i)
  }
  const found: { used: number[]; side: Side }[] = []
  const visited = new Set<string>()
  const walk = (side: Side, left: number[], used: number[]) => {
    const place = [used, [...side.mine].sort(), [...side.theirs].sort()].join('|')
    if (visited.has(place)) return
    visited.add(place)
    found.push({ used, side })
    left.forEach((die, d) => {
      const rest = left.filter((_, i) => i !== d)
      for (const from of new Set(side.mine)) {
        if (side.mine.includes(25) && from !== 25) continue
        const to = from - die
        if (to <= 0) {
          const highest = Math.max(...side.mine)
          if (highest > 6 || (to < 0 && from !== highest)) continue
        } else if (side.theirs.filter((p) => p === to).length > 1) continue
        const mine = [...side.mine]
        mine.splice(mine.indexOf(from), 1)
        if (to > 0) mine.push(to)
        const theirs = to > 0 ? side.theirs.map((p) => (p === to ? 0 : p)) : side.theirs
        walk({ mine, theirs }, rest, [...used, die])
      }
    })
  }
  const same = dice.every((d) => d === dice[0])
  walk(start, dice, [])
  const most = found.reduce((n, f) => Math.max(n, f.used.length), 0)
  let best = found.filter((f) => f.used.length === most)
  if (most === 1 && dice.length === 2 && !same) {
    const high = best.filter((f) => f.used[0] === Math.max(...dice))
    if (high.length) best = high
  }
  if (most === 0) return new Set()
  return new Set(
    best.map(({ side }) => {
      const r = new Int8Array(28)
      side.mine.forEach((p) => r[p]++)
      side.theirs.forEach((p) => r[p]--)
      r[26] = 15 - side.mine.length
      r[27] = 15 - side.theirs.length
      return r.join()
    }),
  )
}

function followSteps(b: Board, dice: number[], out = new Set<string>(), moved = false, visited = new Set<string>()) {
  const place = `${b.join()}|${dice.join()}`
  if (visited.has(place)) return out
  visited.add(place)
  const steps = nextSteps(b, dice)
  if (!steps.length && moved) out.add(b.join())
  for (const step of steps) {
    const rest = [...dice]
    rest.splice(rest.indexOf(step.die), 1)
    followSteps(applyStep(b, step), rest, out, true, visited)
  }
  return out
}

const sorted = (s: Iterable<string>) => [...s].sort()

test('three ways of finding the legal moves agree on random positions', () => {
  const random = seeded(7)
  const seen = { doubles: 0, bar: 0, bearing: 0, none: 0, single: 0 }
  let b = startBoard()
  for (let i = 0; i < 6000; i++) {
    const dice = rollWith(random)
    const fast = legalBoards(b, dice)
    const keys = fast.map((x) => x.join())
    assert.equal(new Set(keys).size, keys.length, 'no duplicates')
    const plain = sorted(bruteForce(b, dice))
    assert.deepEqual(sorted(keys), plain, `legalBoards, ${b.join()} with ${dice}`)
    assert.deepEqual(sorted(followSteps(b, dice)), plain, `nextSteps, ${b.join()} with ${dice}`)
    if (dice.length === 4) seen.doubles++
    if (b[25]) seen.bar++
    if (b[26]) seen.bearing++
    if (!fast.length) seen.none++
    if (fast.length && dice.length === 2 && pips(b) - pips(fast[0]) <= Math.max(...dice)) seen.single++
    const next = fast.length ? fast[Math.floor(random() * fast.length)] : b
    b = points(next) ? startBoard() : flip(next)
  }
  for (const [kind, n] of Object.entries(seen)) assert.ok(n > 50, `enough positions of kind ${kind}: ${n}`)
})
