import { CHECKERS, flip, points, startBoard, type Board } from '../engine/board.ts'
import { applyStep, nextSteps, type Step } from '../engine/moves.ts'

export type Mode = 'easy' | 'hard' | 'two'
export type Side = 0 | 1
export type Phase = 'opening' | 'roll' | 'move' | 'gameOver' | 'matchOver'
type Before = { board: number[]; left: number[]; lastTo: number[] }

/** Everything about a match, as plain data that can be saved. Side 0 is the player at the bottom. */
export type State = {
  version: 1
  mode: Mode
  /** Points needed to win the match. */
  target: number
  score: [number, number]
  phase: Phase
  turn: Side
  /** Seen by the side whose turn it is, see engine/board.ts. */
  board: number[]
  openingDice: [number, number] | null
  dice: [number, number] | null
  /** Dice still to be played. */
  left: number[]
  /** The roll allowed no step at all. */
  stuck: boolean
  /** Earlier positions of this turn, for undo. */
  before: Before[]
  /** Points where checkers landed last, in this turn or the opponent's before it. */
  lastTo: number[]
  /** Points won in the game that just ended. */
  won: number
}

export type Action =
  | { type: 'start'; mode: Mode; target: number }
  | { type: 'mode'; mode: Mode }
  | { type: 'opening'; dice: [number, number] }
  | { type: 'roll'; dice: [number, number] }
  | { type: 'step'; from: number; to: number }
  | { type: 'undo' }
  | { type: 'endTurn' }
  | { type: 'nextGame' }

export function newMatch(mode: Mode, target: number): State {
  return {
    version: 1,
    mode,
    target,
    score: [0, 0],
    phase: 'opening',
    turn: 0,
    board: [...startBoard()],
    openingDice: null,
    dice: null,
    left: [],
    stuck: false,
    before: [],
    lastTo: [],
    won: 0,
  }
}

const toBoard = (s: State): Board => Int8Array.from(s.board)
const otherTurn = (side: Side): Side => (side === 0 ? 1 : 0)

export function allowedSteps(s: State): Step[] {
  return s.phase === 'move' ? nextSteps(toBoard(s), s.left) : []
}

export function canEndTurn(s: State): boolean {
  return s.phase === 'move' && allowedSteps(s).length === 0
}

export function canUndo(s: State): boolean {
  return s.phase === 'move' && s.before.length > 0
}

/** The board as the player at the bottom sees it. */
export function viewFrom(s: State): Board {
  return s.turn === 0 ? toBoard(s) : flip(toBoard(s))
}

/** Actions that are not possible right now return the same state. */
export function reduce(s: State, action: Action): State {
  switch (action.type) {
    case 'start':
      return newMatch(action.mode, action.target)

    case 'mode':
      return { ...s, mode: action.mode }

    case 'opening': {
      if (s.phase !== 'opening') return s
      const [mine, theirs] = action.dice
      if (mine === theirs) return { ...s, openingDice: action.dice }
      return { ...s, openingDice: action.dice, turn: mine > theirs ? 0 : 1, phase: 'roll' }
    }

    case 'roll': {
      if (s.phase !== 'roll') return s
      const [a, b] = action.dice
      const left = a === b ? [a, a, a, a] : [a, b]
      const stuck = nextSteps(toBoard(s), left).length === 0
      return { ...s, phase: 'move', openingDice: null, dice: action.dice, left, stuck, before: [] }
    }

    case 'step': {
      const step = allowedSteps(s).find((x) => x.from === action.from && x.to === action.to)
      if (!step) return s
      const after = applyStep(toBoard(s), step)
      const won = points(after)
      if (won) {
        const score: [number, number] = [...s.score]
        score[s.turn] += won
        const phase = score[s.turn] >= s.target ? 'matchOver' : 'gameOver'
        return { ...s, board: [...after], left: [], before: [], lastTo: [], score, won, phase }
      }
      const left = [...s.left]
      left.splice(left.indexOf(step.die), 1)
      const landed = s.before.length ? s.lastTo.filter((p) => p !== step.from) : []
      const lastTo = [...landed, step.to]
      return { ...s, board: [...after], left, lastTo, before: [...s.before, { board: s.board, left: s.left, lastTo: s.lastTo }] }
    }

    case 'undo': {
      if (!canUndo(s)) return s
      return { ...s, ...s.before[s.before.length - 1], before: s.before.slice(0, -1) }
    }

    case 'endTurn': {
      if (!canEndTurn(s)) return s
      const board = [...flip(toBoard(s))]
      const lastTo = s.stuck ? [] : s.lastTo.filter((p) => p > 0).map((p) => 25 - p)
      return { ...s, board, turn: otherTurn(s.turn), phase: 'roll', left: [], stuck: false, before: [], lastTo }
    }

    case 'nextGame': {
      if (s.phase !== 'gameOver') return s
      return { ...newMatch(s.mode, s.target), score: s.score, turn: s.turn, phase: 'roll' }
    }
  }
}

const isNumbers = (x: unknown, min: number, max: number): x is number[] =>
  Array.isArray(x) && x.every((n) => Number.isInteger(n) && n >= min && n <= max)

const isBoard = (x: unknown): x is number[] => {
  if (!isNumbers(x, -CHECKERS, CHECKERS) || x.length !== 28) return false
  let mine = x[26]
  let theirs = x[27]
  for (let i = 0; i <= 25; i++) {
    if (x[i] > 0) mine += x[i]
    else theirs -= x[i]
  }
  return mine === CHECKERS && theirs === CHECKERS && x[25] >= 0 && x[0] <= 0
}

const isDice = (x: unknown) => isNumbers(x, 1, 6) && x.length === 2

/** Checks data that was loaded from outside. */
export function isState(x: unknown): x is State {
  if (typeof x !== 'object' || x === null) return false
  const s = x as State
  return (
    s.version === 1 &&
    ['easy', 'hard', 'two'].includes(s.mode) &&
    (s.target === 1 || s.target === 5) &&
    isNumbers(s.score, 0, 10) &&
    s.score.length === 2 &&
    ['opening', 'roll', 'move', 'gameOver', 'matchOver'].includes(s.phase) &&
    (s.turn === 0 || s.turn === 1) &&
    isBoard(s.board) &&
    (s.openingDice === null || isDice(s.openingDice)) &&
    (s.dice === null ? s.phase !== 'move' : isDice(s.dice)) &&
    isNumbers(s.left, 1, 6) &&
    s.left.length <= 4 &&
    typeof s.stuck === 'boolean' &&
    isNumbers(s.lastTo, 0, 24) &&
    isNumbers([s.won], 0, 2) &&
    Array.isArray(s.before) &&
    s.before.every((b) => isBoard(b?.board) && isNumbers(b.left, 1, 6) && isNumbers(b.lastTo, 0, 24))
  )
}
