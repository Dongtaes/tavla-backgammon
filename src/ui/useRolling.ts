import { useEffect, useState } from 'react'
import type { State } from '../game/state.ts'
import { ROLL_TIME } from './Die.tsx'

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** True while the dice of a new roll are still tumbling. Dice that were there on load do not roll again. */
export function useRolling(state: State): boolean {
  const dice = state.openingDice ?? state.dice
  const [landed, setLanded] = useState(dice)
  const rolling = dice !== null && dice !== landed && !calm()
  useEffect(() => {
    if (!rolling) return
    const timer = setTimeout(() => setLanded(dice), ROLL_TIME)
    return () => clearTimeout(timer)
  }, [rolling, dice])
  return rolling
}
