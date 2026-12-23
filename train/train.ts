// Trains the net by letting it play itself, starting from random weights.
// Usage: node train/train.ts [games] [hidden] [output folder]
//
// Progress is counted in games, not in time, so a laptop that goes to sleep
// only pauses the training.
//
// Eight threads play and learn at the same time on one shared set of weights.
// They sometimes overwrite each other's changes, which is harmless because
// every game only touches the weights a little.
import { mkdirSync, writeFileSync } from 'node:fs'
import { isMainThread, Worker, workerData } from 'node:worker_threads'
import { chooseBoard } from '../src/ai/choose.ts'
import { Net, otherSide, randomWeights, type Outcome } from '../src/ai/net.ts'
import { flip, points, startBoard, type Board } from '../src/engine/board.ts'
import { roll } from './play.ts'

const THREADS = 8
const FIRST_RATE = 0.02
const LAST_RATE = 0.0005
/** How much a position learns from the end of the game rather than from the net's own next guess. */
const LAMBDA = 0.7
const CHECKPOINTS = 10

type Shared = { weights: SharedArrayBuffer; games: SharedArrayBuffer; total: number }

function rateAt(progress: number): number {
  return FIRST_RATE * (LAST_RATE / FIRST_RATE) ** Math.min(1, progress)
}

function selfPlay(net: Net, rate: number): void {
  const score = (after: Board) => -net.evaluate(flip(after))
  const seen: Board[] = []
  let b = startBoard()
  let won = 0
  while (!won) {
    seen.push(b)
    const after = chooseBoard(b, roll(), score) ?? b
    won = points(after)
    b = flip(after)
  }
  // From the last position back to the first, each one learns from the one after it.
  let target: Outcome = [1, won === 2 ? 1 : 0, 0]
  for (let i = seen.length - 1; i >= 0; i--) {
    const guess = net.predict(seen[i])
    net.learn(seen[i], target, rate)
    target = otherSide(target.map((t, k) => LAMBDA * t + (1 - LAMBDA) * guess[k]))
  }
}

if (isMainThread) {
  const [total = '100000', hidden = '128', folder = 'train/out'] = process.argv.slice(2)
  mkdirSync(folder, { recursive: true })
  const first = randomWeights(Number(hidden))
  const buffer = new SharedArrayBuffer(first.byteLength)
  const weights = new Float32Array(buffer)
  weights.set(first)
  const games = new Int32Array(new SharedArrayBuffer(4))
  const start = Date.now()
  const shared: Shared = { weights: buffer, games: games.buffer as SharedArrayBuffer, total: Number(total) }
  const workers = Array.from(
    { length: THREADS },
    () =>
      new Promise<void>((resolve, reject) => {
        new Worker(new URL(import.meta.url), { workerData: shared }).once('error', reject).once('exit', () => resolve())
      }),
  )
  let saved = 0
  const save = () => {
    const name = `${folder}/net-${String(++saved).padStart(2, '0')}.bin`
    writeFileSync(name, new Uint8Array(weights.slice().buffer))
    console.log(`${name}: ${games[0]} games after ${Math.round((Date.now() - start) / 1000)} seconds`)
  }
  const timer = setInterval(() => {
    if (saved < CHECKPOINTS - 1 && games[0] >= ((saved + 1) * shared.total) / CHECKPOINTS) save()
  }, 500)
  await Promise.all(workers)
  clearInterval(timer)
  save()
} else {
  const { weights, games, total } = workerData as Shared
  const net = new Net(new Float32Array(weights))
  const counter = new Int32Array(games)
  // Taking a number before each game keeps the total exact.
  for (let n = Atomics.add(counter, 0, 1); n < total; n = Atomics.add(counter, 0, 1)) {
    selfPlay(net, rateAt(n / total))
  }
  Atomics.sub(counter, 0, 1)
}
