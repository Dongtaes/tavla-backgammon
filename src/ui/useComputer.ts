import { useEffect, useState } from 'react'
import { flip, type Board } from '../engine/board.ts'
import type { Step } from '../engine/moves.ts'
import { botScore } from '../ai/bot.ts'
import { chooseAhead, chooseBoard, stepsTo } from '../ai/choose.ts'
import { Net } from '../ai/net.ts'
import { rollTwo } from '../game/dice.ts'
import { allowedSteps, type Action, type State } from '../game/state.ts'

export type NetStatus = Net | 'loading' | 'failed'

/** Loads the trained weights. */
export function useNet(): NetStatus {
  const [net, setNet] = useState<NetStatus>('loading')
  useEffect(() => {
    let gone = false
    fetch(`${import.meta.env.BASE_URL}net.bin`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((data) => new Net(new Float32Array(data)))
      .catch((): NetStatus => 'failed')
      .then((result) => {
        if (!gone) setNet(result)
      })
    return () => {
      gone = true
    }
  }, [])
  return net
}

function nextStep(state: State, net: NetStatus): Step | null {
  const b: Board = Int8Array.from(state.board)
  const target =
    state.mode === 'hard' && net instanceof Net
      ? chooseAhead(b, state.left, (after) => -net.evaluate(flip(after)))
      : chooseBoard(b, state.left, botScore)
  return target ? (stepsTo(b, state.left, target)[0] ?? null) : null
}

/** Plays the computer's turn, one visible step at a time. It only depends on the state, so it survives a reload. */
export function useComputer(
  state: State,
  net: NetStatus,
  paused: boolean,
  dispatch: (action: Action) => void,
  announce: (text: string) => void,
) {
  useEffect(() => {
    const waiting = state.mode === 'hard' && !(net instanceof Net)
    if (paused || state.mode === 'two' || state.turn !== 1 || waiting) return
    let act: () => void
    let delay = 650
    if (state.phase === 'roll') {
      act = () => dispatch({ type: 'roll', dice: rollTwo() })
      if (state.openingDice) delay = 1600
    } else if (state.phase === 'move' && allowedSteps(state).length > 0) {
      act = () => {
        const step = nextStep(state, net)
        if (!step) return
        announce(`Computer: ${step.from === 25 ? 'bar' : step.from} to ${step.to === 0 ? 'off' : step.to}`)
        dispatch({ type: 'step', from: step.from, to: step.to })
      }
    } else if (state.phase === 'move') {
      act = () => dispatch({ type: 'endTurn' })
      delay = state.stuck ? 1800 : 500
    } else return
    const timer = setTimeout(act, delay)
    return () => clearTimeout(timer)
  }, [state, net, paused, dispatch, announce])
}
