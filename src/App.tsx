import { useCallback, useEffect, useReducer, useState } from 'react'
import { diceName, rollTwo } from './game/dice.ts'
import { canEndTurn, canUndo, newMatch, reduce, type Mode, type State } from './game/state.ts'
import { load, save } from './game/storage.ts'
import { Board } from './ui/Board.tsx'
import { NewMatch } from './ui/NewMatch.tsx'
import { About } from './ui/About.tsx'
import { useComputer, useNet } from './ui/useComputer.ts'
import { useRolling } from './ui/useRolling.ts'
import './App.css'

const OPPONENT: Record<Mode, string> = { easy: 'Computer', hard: 'Computer', two: 'Black' }

function status(s: State, [me, other]: [string, string], rolling: boolean) {
  const alone = s.mode !== 'two'
  const mine = s.turn === 0
  const who = mine ? me : other
  const have = (verb: string, third: string) => (mine && alone ? `You ${verb}` : `${who} ${third}`)
  if (rolling) return s.openingDice ? 'Rolling to see who starts…' : `${have('roll', 'rolls')}…`
  switch (s.phase) {
    case 'opening':
      return s.openingDice
        ? `Both rolled ${s.openingDice[0]}. Roll again.`
        : 'Each side rolls one die. The higher one starts.'
    case 'roll':
      if (s.openingDice) return `${s.openingDice[0]} against ${s.openingDice[1]}: ${have('start', 'starts')}.`
      return mine && alone ? 'Your turn.' : `${who} to roll.`
    case 'move':
      return (
        <>
          {have('rolled', 'rolled')} <strong lang="tr">{diceName(s.dice![0], s.dice![1])}</strong>.
          {s.stuck ? ' No legal move.' : null}
        </>
      )
    case 'gameOver':
      return s.won === 2 ? `Mars! ${have('win', 'wins')} 2 points.` : `${have('win', 'wins')} the game.`
    case 'matchOver':
      return `${s.won === 2 ? 'Mars! ' : ''}${have('win', 'wins')} the ${s.target === 1 ? 'game' : 'match'}.`
  }
}

export default function App() {
  const [saved] = useState(load)
  const [state, dispatch] = useReducer(reduce, saved ?? newMatch('hard', 5))
  const [choosing, setChoosing] = useState(saved === null)
  const [said, setSaid] = useState('')
  const net = useNet()

  useEffect(() => {
    if (!choosing) save(state)
  }, [state, choosing])
  const announce = useCallback((text: string) => setSaid(text), [])
  const rolling = useRolling(state)
  useComputer(state, net, choosing || rolling, dispatch, announce)

  const names: [string, string] = [state.mode === 'two' ? 'White' : 'You', OPPONENT[state.mode]]
  const active = !choosing && !rolling && (state.mode === 'two' || state.turn === 0)
  const noNet = state.mode === 'hard' && net === 'failed'

  let main: { label: string; run: () => void; ready: boolean }
  if (state.phase === 'opening') main = { label: 'Roll', run: () => dispatch({ type: 'opening', dice: rollTwo() }), ready: !rolling }
  else if (state.phase === 'roll') main = { label: 'Roll', run: () => dispatch({ type: 'roll', dice: rollTwo() }), ready: active }
  else if (state.phase === 'move') main = { label: state.stuck && active ? 'Pass' : 'End turn', run: () => dispatch({ type: 'endTurn' }), ready: active && canEndTurn(state) }
  else if (state.phase === 'gameOver') main = { label: 'Next game', run: () => dispatch({ type: 'nextGame' }), ready: true }
  else main = { label: 'New match', run: () => setChoosing(true), ready: true }

  return (
    <main>
      <header>
        <a href="https://dongtaes.github.io/">← Arda Atalay</a>
        <h1>Tavla</h1>
      </header>

      {choosing ? (
        <NewMatch
          mode={state.mode}
          target={state.target}
          netFailed={net === 'failed'}
          canClose={saved !== null || state.phase !== 'opening'}
          onClose={() => setChoosing(false)}
          onStart={(mode, target) => {
            dispatch({ type: 'start', mode, target })
            setChoosing(false)
          }}
        />
      ) : (
        <>
          <div className="score">
            <span className={state.turn === 0 ? 'on' : ''}>
              <i className="checker side-0" /> {names[0]} <b>{state.score[0]}</b>
            </span>
            <span className={state.turn === 1 ? 'on' : ''}>
              <b>{state.score[1]}</b> {names[1]} <i className="checker side-1" />
            </span>
          </div>

          <Board
            state={state}
            names={names}
            active={active}
            rolling={rolling}
            onMoves={(moves) => moves.forEach((m) => dispatch({ type: 'step', ...m }))}
          />

          <p className="status" role="status">
            {status(state, names, rolling)}
          </p>
          {noNet ? (
            <p className="problem" role="alert">
              The neural net could not be loaded.{' '}
              <button type="button" onClick={() => dispatch({ type: 'mode', mode: 'easy' })}>
                Play on against Easy
              </button>
            </p>
          ) : null}

          <div className="controls">
            <button type="button" className="main" disabled={!main.ready} onClick={main.run}>
              {main.label}
            </button>
            <button type="button" disabled={!active || !canUndo(state)} onClick={() => dispatch({ type: 'undo' })}>
              Undo
            </button>
            {state.phase === 'matchOver' ? null : (
              <button type="button" className="quiet" onClick={() => setChoosing(true)}>
                New match
              </button>
            )}
          </div>
          <p className="unseen" aria-live="polite">
            {said}
          </p>
        </>
      )}
      <About />
    </main>
  )
}
