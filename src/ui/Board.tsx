import { useState, type CSSProperties } from 'react'
import { BAR, OFF, OPP_BAR, OPP_OFF } from '../engine/board.ts'
import { allowedSteps, reduce, viewFrom, type Side, type State } from '../game/state.ts'
import { Die } from './Die.tsx'

const TOP = [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24]
const BOTTOM = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]
const OFF_TARGET = 0

type Move = { from: number; to: number }

/** Where one checker can go, also with several dice, and the single steps that take it there. */
function targetsOf(state: State, from: number): Map<number, Move[]> {
  const found = new Map<number, Move[]>()
  const walk = (s: State, at: number, path: Move[]) => {
    const steps = allowedSteps(s).filter((step) => step.from === at)
    for (const { to } of steps) {
      const next = [...path, { from: at, to }]
      if (!found.has(to)) found.set(to, next)
      if (to !== OFF_TARGET) walk(reduce(s, { type: 'step', from: at, to }), to, next)
    }
  }
  walk(state, from, [])
  return found
}

function Checkers({ count, side, fresh }: { count: number; side: Side; fresh: boolean }) {
  // More than five checkers slide over each other so that the stack keeps its height.
  const gap = count > 5 ? 4 / (count - 1) : 1
  return Array.from({ length: count }, (_, i) => (
    <span
      key={i}
      className={`checker side-${side}${fresh && i === count - 1 ? ' fresh' : ''}`}
      style={{ '--at': i * gap, '--n': i } as CSSProperties}
    >
      {i === count - 1 && count > 5 ? count : null}
    </span>
  ))
}

type Props = {
  state: State
  names: [string, string]
  /** False while the computer plays. */
  active: boolean
  onMoves: (moves: Move[]) => void
}

export function Board({ state, names, active, onMoves }: Props) {
  const [picked, setPicked] = useState<number | null>(null)
  const board = viewFrom(state)
  const sources = new Set(active ? allowedSteps(state).map((s) => s.from) : [])
  const only = sources.size === 1 ? [...sources][0] : null
  const selected = picked !== null && sources.has(picked) ? picked : only
  const targets = selected === null ? new Map<number, Move[]>() : targetsOf(state, selected)

  /** Between the numbers on screen and the numbers of the side to move. */
  const turned = (point: number) => (state.turn === 0 ? point : 25 - point)

  const tap = (own: number) => {
    const path = targets.get(own)
    if (path) {
      onMoves(path)
      setPicked(null)
    } else setPicked(sources.has(own) && own !== selected ? own : null)
  }

  const spot = (own: number, label: string, className: string, side: Side, count: number, extra = '') => {
    const isSource = sources.has(own)
    const isTarget = targets.has(own)
    const hint = selected === own ? ', selected' : isTarget ? ', move here' : isSource ? ', can move' : ''
    const classes = [
      className,
      isSource && 'source',
      isTarget && 'target',
      selected === own && 'selected',
    ].filter(Boolean)
    return (
      <button
        key={className + label}
        type="button"
        className={classes.join(' ')}
        aria-label={`${label}, ${count ? `${count} ${names[side]}` : 'empty'}${hint}`}
        disabled={!isSource && !isTarget}
        onClick={() => tap(own)}
        data-spot={own}
      >
        {extra ? <span className="number">{extra}</span> : null}
        <Checkers count={count} side={side} fresh={own < BAR && own > 0 && state.lastTo.includes(own)} />
      </button>
    )
  }

  const point = (shown: number, place: string) => {
    const n = board[shown]
    return spot(turned(shown), `Point ${turned(shown)}`, `point ${place} ${shown % 2 ? 'odd' : 'even'}`, n < 0 ? 1 : 0, Math.abs(n))
  }

  /** The bar and the tray belong to one side and can only be used in its turn. */
  const owned = (side: Side, own: number, label: string, className: string, count: number) =>
    side === state.turn ? (
      spot(own, label, className, side, count)
    ) : (
      <div key={className} className={className} role="img" aria-label={`${label}, ${count} ${names[side]}`}>
        <Checkers count={count} side={side} fresh={false} />
      </div>
    )

  const half = (points: number[], place: 'top' | 'bottom', side: Side) => (
    <div className={`half ${place}`}>
      {points.slice(0, 6).map((p) => point(p, place))}
      {place === 'top'
        ? owned(0, BAR, 'Bar', 'bar top', board[BAR])
        : owned(1, BAR, 'Bar', 'bar bottom', -board[OPP_BAR])}
      {points.slice(6).map((p) => point(p, place))}
      {owned(side, OFF_TARGET, 'Borne off', `tray ${place}`, board[side === 0 ? OFF : OPP_OFF])}
    </div>
  )

  const { dice, left, openingDice, phase } = state
  const rolled = dice && phase === 'move' ? (dice[0] === dice[1] ? Array(4).fill(dice[0]) : dice) : []
  const unused = [...left]
  const isUsed = (die: number) => {
    const i = unused.indexOf(die)
    if (i >= 0) unused.splice(i, 1)
    return i < 0
  }

  /** The player at the bottom rolls on the right, the other side on the left. */
  const diceOf = (side: Side) => {
    if (openingDice) return <Die face={openingDice[side]} side={side} />
    if (side !== state.turn) return null
    return rolled.map((face, i) => <Die key={i} face={face} side={side} used={isUsed(face)} />)
  }

  return (
    <div className="board" onKeyDown={(e) => e.key === 'Escape' && setPicked(null)}>
      {half(TOP, 'top', 1)}
      <div className="middle">
        <div className="dice">{diceOf(1)}</div>
        <div />
        <div className="dice">{diceOf(0)}</div>
      </div>
      {half(BOTTOM, 'bottom', 0)}
    </div>
  )
}
