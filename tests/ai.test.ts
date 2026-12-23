import assert from 'node:assert/strict'
import { test } from 'node:test'
import { botScore } from '../src/ai/bot.ts'
import { chooseAhead, chooseBoard, stepsTo } from '../src/ai/choose.ts'
import { encode, INPUTS, Net, otherSide, randomWeights } from '../src/ai/net.ts'
import { flip, points, startBoard, type Board } from '../src/engine/board.ts'
import { applyStep, legalBoards } from '../src/engine/moves.ts'
import { position, rollWith, seeded } from './helpers.ts'

test('the start board is encoded point by point', () => {
  const x = encode(startBoard())
  assert.equal(x.length, INPUTS)
  const own = (point: number) => [...x.slice((point - 1) * 8, (point - 1) * 8 + 4)]
  const theirs = (point: number) => [...x.slice((point - 1) * 8 + 4, (point - 1) * 8 + 8)]
  assert.deepEqual(own(24), [0, 1, 0, 0])
  assert.deepEqual(own(6), [0, 0, 1, 1])
  assert.deepEqual(own(8), [0, 0, 1, 0])
  assert.deepEqual(theirs(1), [0, 1, 0, 0])
  assert.deepEqual([...x.slice(192)], [0, 0, 0, 0])
  const y = encode(position({ 3: 1 }, { bar: 1, oppBar: 2, off: 13, oppOff: 13 }))
  assert.deepEqual([...y.slice(16, 20)], [1, 0, 0, 0])
  assert.deepEqual([...y.slice(192)], [0.5, 1, 13 / 15, 13 / 15])
})

test('learning follows the true gradient', () => {
  const random = seeded(3)
  const weights = Float64Array.from(randomWeights(6, random))
  const b = position({ 24: 1, 13: 4, 6: 5, 5: 3, 1: -2, 12: -6, 19: -4 }, { bar: 1, oppBar: 1 })
  const target = [0.8, 0.3, 0.1]
  const loss = (w: Float64Array) => {
    const p = new Net(w).predict(b)
    return -target.reduce((sum, t, i) => sum + t * Math.log(p[i]) + (1 - t) * Math.log(1 - p[i]), 0)
  }
  const learned = weights.slice()
  new Net(learned).learn(b, target, 1)
  let moved = 0
  for (let i = 0; i < weights.length; i++) {
    const up = weights.slice()
    const down = weights.slice()
    up[i] += 1e-5
    down[i] -= 1e-5
    const slope = (loss(up) - loss(down)) / 2e-5
    assert.ok(Math.abs(weights[i] - learned[i] - slope) < 1e-6, `weight ${i}`)
    if (Math.abs(slope) > 1e-9) moved++
  }
  assert.ok(moved > 50)
})

test('repeated learning reaches the target', () => {
  const net = new Net(randomWeights(16, seeded(1)))
  for (let i = 0; i < 500; i++) net.learn(startBoard(), [0.9, 0.4, 0.05], 0.02)
  net.predict(startBoard()).forEach((p, i) => assert.ok(Math.abs(p - [0.9, 0.4, 0.05][i]) < 0.02))
  assert.ok(Math.abs(net.evaluate(startBoard()) - (2 * 0.9 - 1 + 0.4 - 0.05)) < 0.06)
})

test('a result seen from the other side', () => {
  assert.deepEqual(otherSide([0.75, 0.25, 0.125]), [0.25, 0.125, 0.25])
})

test('a winning move is taken, mars before a plain win', () => {
  const b = position({ 2: 1, 1: 1 }, { off: 13, oppOff: 0 })
  b[20] = -15
  const flat = () => 0
  assert.equal(points(chooseBoard(b, [2, 1], flat)!), 2)
  assert.equal(points(chooseAhead(b, [2, 1], flat)!), 2)
  assert.equal(chooseBoard(position({ 13: 5, 21: -2, 23: -2 }, { bar: 1 }), [4, 2], flat), null)
})

test('steps lead to the chosen board', () => {
  const random = seeded(5)
  let b = startBoard()
  for (let i = 0; i < 500; i++) {
    const dice = rollWith(random)
    const boards = legalBoards(b, dice)
    if (boards.length) {
      const target = boards[Math.floor(random() * boards.length)]
      const end = stepsTo(b, dice, target).reduce(applyStep, b)
      assert.equal(end.join(), target.join())
      b = target
    }
    b = points(b) ? startBoard() : flip(b)
  }
})

type Choose = (b: Board, dice: number[]) => Board | null

function winsOf(first: Choose, second: Choose, games: number, random: () => number): number {
  let wins = 0
  for (let game = 0; game < games; game++) {
    let b = startBoard()
    for (let turn = game % 2; ; turn = 1 - turn) {
      const next = (turn === 0 ? first : second)(b, rollWith(random)) ?? b
      if (points(next)) {
        if (turn === 0) wins++
        break
      }
      b = flip(next)
    }
  }
  return wins
}

test('the hand-written player beats random play', () => {
  const random = seeded(9)
  const anyMove: Choose = (b, dice) => {
    const boards = legalBoards(b, dice)
    return boards.length ? boards[Math.floor(random() * boards.length)] : null
  }
  const wins = winsOf((b, dice) => chooseBoard(b, dice, botScore), anyMove, 500, random)
  assert.ok(wins >= 450, `${wins} of 500`)
})
