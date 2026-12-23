// How strong is a player? Usage: node train/strength.ts net:public/net.bin bot [games]
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads'
import { game, player } from './play.ts'

const THREADS = 8

if (isMainThread) {
  const [first = 'net:public/net.bin', second = 'bot', games = '10000'] = process.argv.slice(2)
  const each = Math.ceil(Number(games) / THREADS / 2) * 2
  const results = await Promise.all(
    Array.from(
      { length: THREADS },
      () =>
        new Promise<number[]>((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url), { workerData: { first, second, each } })
          worker.once('message', resolve).once('error', reject)
        }),
    ),
  )
  const all = results.flat()
  const n = all.length
  const wins = all.filter((p) => p > 0).length / n
  const mean = all.reduce((a, b) => a + b, 0) / n
  const spread = Math.sqrt(all.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1))
  const mars = (sign: number) => ((100 * all.filter((p) => p === 2 * sign).length) / n).toFixed(1)
  console.log(
    `${first} vs ${second}, ${n} games: wins ${(100 * wins).toFixed(1)}% ± ${(196 * Math.sqrt((wins * (1 - wins)) / n)).toFixed(1)}, ` +
      `points per game ${mean.toFixed(3)} ± ${((1.96 * spread) / Math.sqrt(n)).toFixed(3)}, mars won ${mars(1)}% lost ${mars(-1)}%`,
  )
} else {
  const { first, second, each } = workerData as { first: string; second: string; each: number }
  const a = player(first)
  const b = player(second)
  parentPort!.postMessage(Array.from({ length: each }, (_, i) => game(a, b, i % 2 === 0)))
}
