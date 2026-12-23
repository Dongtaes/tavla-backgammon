import assert from 'node:assert/strict'
import { test } from 'node:test'
import { flip, pips, points, startBoard, type Board } from '../src/engine/board.ts'
import { applyStep, legalBoards, nextSteps } from '../src/engine/moves.ts'
import { count, position, rollWith, seeded } from './helpers.ts'

const froms = (b: Board, dice: number[]) =>
  nextSteps(b, dice)
    .map((s) => `${s.from}/${s.to}`)
    .sort()
const has = (boards: Board[], b: Board) => boards.some((x) => x.join() === b.join())

test('start board is symmetric, 167 pips and 15 checkers each', () => {
  const b = startBoard()
  assert.deepEqual(flip(b), b)
  assert.equal(pips(b), 167)
  assert.deepEqual(count(b), { mine: 15, theirs: 15 })
})

test('flip twice gives the same board, bar and borne off included', () => {
  const b = position({ 6: 3, 20: -4 }, { bar: 1, oppBar: 2 })
  assert.deepEqual(flip(flip(b)), b)
  assert.equal(flip(b)[25], 2)
  assert.equal(flip(b)[0], -1)
  assert.equal(flip(b)[26], b[27])
})

test('3-1 can make the 5 point', () => {
  const want = startBoard()
  want[8]--
  want[6]--
  want[5] = 2
  assert.ok(has(legalBoards(startBoard(), [3, 1]), want))
})

test('a blocked point cannot be entered, a single checker is hit', () => {
  const b = position({ 10: 1, 7: -2, 6: -1 }, { off: 14, oppOff: 12 })
  assert.deepEqual(froms(b, [3]), [])
  const after = applyStep(b, { from: 10, to: 6, die: 4 })
  assert.equal(after[6], 1)
  assert.equal(after[0], -1)
  assert.equal(b[6], -1, 'the original board is not changed')
})

test('a checker on the bar must enter first', () => {
  const b = position({ 13: 5, 6: 5 }, { bar: 1 })
  assert.deepEqual(froms(b, [4, 2]), ['25/21', '25/23'])
})

test('no step when the bar is blocked, even if other checkers could move', () => {
  const b = position({ 13: 5, 21: -2, 23: -2 }, { bar: 1 })
  assert.deepEqual(froms(b, [4, 2]), [])
  assert.deepEqual(legalBoards(b, [4, 2]), [])
})

test('both dice must be played when possible', () => {
  // The 6 is blocked at first, but can be played after the 5.
  const b = position({ 13: 1, 7: -2 }, { off: 14 })
  assert.deepEqual(froms(b, [6, 5]), ['13/8'])
  assert.deepEqual(legalBoards(b, [6, 5]).map(pips), [2])
})

test('a first step that would block the second die is not offered', () => {
  // The 1 can be played 24/23 or 7/6. After 7/6 the 6 has no move; after 24/23 it has 7/1.
  const b = position({ 24: 1, 7: 1, 18: -2, 17: -2 })
  assert.deepEqual(froms(b, [6, 1]), ['24/23', '7/1'])
})

test('if only one die can be played, it must be the higher one', () => {
  // 20/14 or 20/15 is possible, but from both 14 and 15 the other die is blocked at 9.
  const b = position({ 20: 1, 9: -2 }, { off: 14 })
  assert.deepEqual(froms(b, [6, 5]), ['20/14'])
  assert.equal(legalBoards(b, [6, 5]).length, 1)
  // With the 6 blocked as well, the 5 is played.
  const c = position({ 20: 1, 9: -2, 14: -2 }, { off: 14 })
  assert.deepEqual(froms(c, [6, 5]), ['20/15'])
})

test('bearing off: exact die, larger die only from the highest point', () => {
  const b = position({ 5: 2, 3: 1 })
  assert.deepEqual(froms(b, [5]), ['5/0'])
  assert.deepEqual(froms(b, [6]), ['5/0'])
  assert.deepEqual(froms(b, [4]), ['5/1'])
  assert.deepEqual(froms(b, [3]), ['3/0', '5/2'])
  assert.equal(applyStep(b, { from: 5, to: 0, die: 6 })[26], b[26] + 1)
})

test('no bearing off with a checker outside home or on the bar', () => {
  assert.deepEqual(froms(position({ 7: 1, 3: 2 }), [3]), ['7/4'])
  assert.deepEqual(froms(position({ 3: 2 }, { bar: 1 }), [3]), ['25/22'])
})

test('doubles are played up to four times', () => {
  const b = position({ 24: 1 }, { off: 14 })
  assert.equal(legalBoards(b, [2, 2, 2, 2])[0][16], 1)
  const blocked = position({ 24: 1, 18: -2 }, { off: 14 })
  assert.equal(legalBoards(blocked, [2, 2, 2, 2])[0][20], 1)
})

test('points: 1 for a win, 2 for mars, 0 while playing', () => {
  assert.equal(points(startBoard()), 0)
  assert.equal(points(position({ 20: -3 }, { off: 15 })), 1)
  assert.equal(points(position({ 20: -15 }, { off: 15 })), 2)
  assert.equal(points(position({ 20: -14 }, { off: 15, oppBar: 1 })), 2)
})

test('random games end and never lose a checker', () => {
  const random = seeded(11)
  for (let game = 0; game < 2000; game++) {
    let b = startBoard()
    let turns = 0
    for (;;) {
      assert.ok(++turns < 5000, 'the game ends')
      const boards = legalBoards(b, rollWith(random))
      const next = boards.length ? boards[Math.floor(random() * boards.length)] : b
      const { mine, theirs } = count(next)
      if (mine + next[26] !== 15 || theirs + next[27] !== 15) assert.fail(`checkers lost: ${next.join()}`)
      if (points(next)) break
      b = flip(next)
    }
  }
})
