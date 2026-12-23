import { points, flip, startBoard, type Board } from '../src/engine/board.ts'
import { botScore } from '../src/ai/bot.ts'
import { chooseAhead, chooseBoard } from '../src/ai/choose.ts'
import { Net } from '../src/ai/net.ts'
import { legalBoards } from '../src/engine/moves.ts'
import { readFileSync } from 'node:fs'

export type Player = (b: Board, dice: number[]) => Board | null

export function roll(): number[] {
  const a = 1 + Math.floor(Math.random() * 6)
  const b = 1 + Math.floor(Math.random() * 6)
  return a === b ? [a, a, a, a] : [a, b]
}

export function loadNet(path: string): Net {
  const file = readFileSync(path)
  return new Net(new Float32Array(new Uint8Array(file).buffer))
}

/** `random`, `bot`, `net:FILE`, or `ahead:FILE` for a net that looks one roll ahead. */
export function player(name: string): Player {
  if (name === 'random') {
    return (b, dice) => {
      const boards = legalBoards(b, dice)
      return boards[Math.floor(Math.random() * boards.length)] ?? null
    }
  }
  if (name === 'bot') return (b, dice) => chooseBoard(b, dice, botScore)
  const [kind, path] = name.split(':')
  const net = loadNet(path)
  const score = (after: Board) => -net.evaluate(flip(after))
  if (kind === 'net') return (b, dice) => chooseBoard(b, dice, score)
  if (kind === 'ahead') return (b, dice) => chooseAhead(b, dice, score)
  throw new Error(`Unknown player: ${name}`)
}

/** Plays one game and returns the points for `first`, negative if it lost. */
export function game(first: Player, second: Player, firstStarts: boolean): number {
  let b = startBoard()
  for (let firstMoves = firstStarts; ; firstMoves = !firstMoves) {
    const after = (firstMoves ? first : second)(b, roll()) ?? b
    const won = points(after)
    if (won) return firstMoves ? won : -won
    b = flip(after)
  }
}
