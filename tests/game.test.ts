import assert from 'node:assert/strict'
import { test } from 'node:test'
import { diceName, rollDie } from '../src/game/dice.ts'
import { allowedSteps, canEndTurn, canUndo, newMatch, reduce, viewFrom, type State } from '../src/game/state.ts'
import { parse } from '../src/game/storage.ts'
import { targetsOf } from '../src/game/targets.ts'
import { startBoard, flip } from '../src/engine/board.ts'
import { position, seeded } from './helpers.ts'

const playing = (over: Partial<State> = {}): State => ({
  ...reduce(newMatch('hard', 5), { type: 'opening', dice: [5, 2] }),
  ...over,
})
const boardOf = (b: Int8Array) => [...b]

test('a tie in the opening roll is rolled again, the higher die starts', () => {
  const start = newMatch('easy', 5)
  const tie = reduce(start, { type: 'opening', dice: [3, 3] })
  assert.equal(tie.phase, 'opening')
  assert.deepEqual(tie.openingDice, [3, 3])
  assert.equal(reduce(tie, { type: 'opening', dice: [2, 5] }).turn, 1)
  const mine = reduce(tie, { type: 'opening', dice: [6, 5] })
  assert.equal(mine.turn, 0)
  assert.equal(mine.phase, 'roll', 'the starter rolls both dice again')
  assert.deepEqual(mine.board, boardOf(startBoard()))
})

test('doubles give four steps', () => {
  assert.deepEqual(reduce(playing(), { type: 'roll', dice: [4, 4] }).left, [4, 4, 4, 4])
  assert.deepEqual(reduce(playing(), { type: 'roll', dice: [6, 5] }).left, [6, 5])
})

test('steps, undo and end of turn', () => {
  const rolled = reduce(playing(), { type: 'roll', dice: [3, 1] })
  assert.equal(canEndTurn(rolled), false)
  assert.equal(reduce(rolled, { type: 'endTurn' }), rolled, 'cannot end while a step is possible')
  assert.equal(reduce(rolled, { type: 'undo' }), rolled)
  const one = reduce(rolled, { type: 'step', from: 8, to: 5 })
  assert.deepEqual(one.left, [1])
  assert.equal(canUndo(one), true)
  const two = reduce(one, { type: 'step', from: 6, to: 5 })
  assert.equal(two.board[5], 2)
  assert.equal(canEndTurn(two), true)
  assert.deepEqual(reduce(reduce(two, { type: 'undo' }), { type: 'undo' }), rolled)
  const ended = reduce(two, { type: 'endTurn' })
  assert.equal(ended.turn, 1)
  assert.equal(ended.phase, 'roll')
  assert.equal(canUndo(ended), false)
  assert.deepEqual(ended.board, boardOf(flip(Int8Array.from(two.board))))
})

test('landing marks stay until the next side moves', () => {
  let s = reduce(playing(), { type: 'roll', dice: [3, 1] })
  s = reduce(s, { type: 'step', from: 8, to: 5 })
  s = reduce(s, { type: 'step', from: 5, to: 4 })
  assert.deepEqual(s.lastTo, [4], 'a checker that moves on takes its mark along')
  s = reduce(reduce(s, { type: 'endTurn' }), { type: 'roll', dice: [6, 5] })
  assert.deepEqual(s.lastTo, [21])
  assert.deepEqual(reduce(s, { type: 'step', from: 24, to: 18 }).lastTo, [18])
})

test('impossible and repeated actions change nothing', () => {
  const start = playing()
  assert.equal(reduce(start, { type: 'step', from: 8, to: 5 }), start, 'no step before the roll')
  const rolled = reduce(start, { type: 'roll', dice: [3, 1] })
  assert.equal(reduce(rolled, { type: 'roll', dice: [6, 6] }), rolled, 'no second roll')
  assert.equal(reduce(rolled, { type: 'step', from: 8, to: 2 }), rolled)
  assert.equal(reduce(rolled, { type: 'step', from: 12, to: 9 }), rolled)
  assert.equal(reduce(rolled, { type: 'opening', dice: [1, 2] }), rolled)
  assert.equal(reduce(rolled, { type: 'nextGame' }), rolled)
})

test('closed out on the bar: nothing to play, the turn can end', () => {
  const closed = position({ 13: 5, 19: -2, 20: -2, 21: -2, 22: -2, 23: -2, 24: -2 }, { bar: 1 })
  const s = reduce(playing({ board: boardOf(closed) }), { type: 'roll', dice: [6, 5] })
  assert.deepEqual(allowedSteps(s), [])
  assert.equal(s.stuck, true)
  assert.equal(canEndTurn(s), true)
  assert.equal(reduce(s, { type: 'endTurn' }).turn, 1)
})

test('stuck is about the roll, not about having finished', () => {
  const s = reduce(playing(), { type: 'roll', dice: [3, 1] })
  assert.equal(s.stuck, false)
  const done = reduce(reduce(s, { type: 'step', from: 8, to: 5 }), { type: 'step', from: 6, to: 5 })
  assert.equal(done.stuck, false)
})

const lastChecker = (oppOff: number) => {
  const b = position({ 1: 1 }, { off: 14, oppOff })
  b[20] = -(15 - oppOff)
  return boardOf(b)
}

test('winning gives a point, mars gives two, the winner starts the next game', () => {
  const win = (oppOff: number, turn: 0 | 1, score: [number, number]) => {
    const s = reduce(playing({ board: lastChecker(oppOff), turn, score }), { type: 'roll', dice: [2, 1] })
    return reduce(s, { type: 'step', from: 1, to: 0 })
  }
  const plain = win(3, 0, [1, 2])
  assert.equal(plain.phase, 'gameOver')
  assert.deepEqual(plain.score, [2, 2])
  assert.equal(plain.won, 1)
  assert.deepEqual(win(0, 1, [1, 2]).score, [1, 4])
  assert.equal(win(0, 1, [1, 2]).won, 2)

  const next = reduce(win(0, 1, [1, 2]), { type: 'nextGame' })
  assert.equal(next.turn, 1)
  assert.equal(next.phase, 'roll')
  assert.deepEqual(next.score, [1, 4])
  assert.deepEqual(next.board, boardOf(startBoard()))

  const match = win(0, 0, [4, 2])
  assert.equal(match.phase, 'matchOver')
  assert.deepEqual(match.score, [6, 2])
  assert.equal(reduce(match, { type: 'nextGame' }), match)
  assert.equal(canUndo(match), false)
})

test('a single game ends after one game', () => {
  const s = reduce(playing({ board: lastChecker(3), target: 1 }), { type: 'roll', dice: [2, 1] })
  assert.equal(reduce(s, { type: 'step', from: 1, to: 0 }).phase, 'matchOver')
})

test('the board is always shown from the first player\'s side', () => {
  const s = playing({ turn: 1 })
  const moved = reduce(reduce(s, { type: 'roll', dice: [6, 5] }), { type: 'step', from: 24, to: 18 })
  const shown = viewFrom(moved)
  assert.equal(shown[1], -1)
  assert.equal(shown[7], -1)
})

test('a saved match comes back the same in the middle of a turn', () => {
  const s = reduce(reduce(playing(), { type: 'roll', dice: [3, 1] }), { type: 'step', from: 8, to: 5 })
  const back = parse(JSON.stringify(s))
  assert.deepEqual(back, s)
  assert.equal(reduce(back!, { type: 'step', from: 6, to: 5 }).board[5], 2)
})

test('broken or foreign saves are ignored', () => {
  const s = playing()
  const bad = [
    null,
    '',
    '{',
    '[]',
    'null',
    '{}',
    JSON.stringify({ ...s, version: 0 }),
    JSON.stringify({ ...s, board: s.board.slice(1) }),
    JSON.stringify({ ...s, board: s.board.map(() => 15) }),
    JSON.stringify({ ...s, board: s.board.map(() => 'x') }),
    JSON.stringify({ ...s, mode: 'online' }),
    JSON.stringify({ ...s, phase: 'move', dice: null }),
    JSON.stringify({ ...s, phase: 'move', dice: [7, 1], left: [7, 1] }),
    JSON.stringify({ ...s, score: [1] }),
    JSON.stringify({ ...s, before: [{}] }),
  ]
  for (const text of bad) assert.equal(parse(text), null, String(text).slice(0, 60))
})

test('dice are fair and named in Turkish', () => {
  const counts = [0, 0, 0, 0, 0, 0, 0]
  for (let i = 0; i < 60000; i++) counts[rollDie()]++
  assert.equal(counts[0], 0)
  for (let face = 1; face <= 6; face++) assert.ok(Math.abs(counts[face] - 10000) < 500, `${face}: ${counts[face]}`)
  assert.equal(diceName(6, 5), 'şeş beş')
  assert.equal(diceName(5, 6), 'şeş beş')
  assert.equal(diceName(6, 6), 'düşeş')
  assert.equal(diceName(1, 1), 'hepyek')
  const all = new Set<string>()
  for (let a = 1; a <= 6; a++) for (let b = 1; b <= a; b++) all.add(diceName(a, b))
  assert.equal(all.size, 21)
})

test('whole matches played through the state end properly', () => {
  const random = seeded(21)
  const die = () => 1 + Math.floor(random() * 6)
  for (let match = 0; match < 15; match++) {
    let s = newMatch('two', 5)
    for (let i = 0; s.phase !== 'matchOver'; i++) {
      assert.ok(i < 20000)
      const steps = allowedSteps(s)
      const before = s
      if (s.phase === 'opening') s = reduce(s, { type: 'opening', dice: [die(), die()] })
      else if (s.phase === 'gameOver') s = reduce(s, { type: 'nextGame' })
      else if (s.phase === 'roll') s = reduce(s, { type: 'roll', dice: [die(), die()] })
      else if (steps.length) s = reduce(s, { type: 'step', ...steps[Math.floor(random() * steps.length)] })
      else s = reduce(s, { type: 'endTurn' })
      if (before.phase !== 'opening') assert.notEqual(s, before)
      if (i % 25 === 0) assert.deepEqual(parse(JSON.stringify(s)), s)
    }
    assert.ok(Math.max(...s.score) >= 5 && Math.min(...s.score) < 5)
  }
})

test('targets of a checker: direct steps first, then several dice at once', () => {
  const roll = (board: Int8Array, dice: [number, number]) =>
    reduce(playing({ board: boardOf(board) }), { type: 'roll', dice })
  const open = targetsOf(roll(startBoard(), [6, 5]), 24)
  assert.deepEqual([...open.keys()].sort((a, b) => a - b), [13, 18])
  assert.equal(open.get(13)!.length, 2)
  assert.deepEqual([...targetsOf(roll(startBoard(), [1, 1]), 8).keys()].sort((a, b) => a - b), [4, 5, 6, 7])
  // Bearing off with the 6 must not also spend the 5.
  const home = position({ 6: 1, 1: 2 })
  assert.deepEqual(targetsOf(roll(home, [5, 6]), 6).get(0), [{ from: 6, to: 0 }])
  assert.deepEqual(targetsOf(roll(home, [6, 5]), 6).get(0), [{ from: 6, to: 0 }])
})
