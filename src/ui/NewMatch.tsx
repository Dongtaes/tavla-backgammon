import { useState } from 'react'
import type { Mode } from '../game/state.ts'

const OPPONENTS: { mode: Mode; name: string; text: string }[] = [
  { mode: 'hard', name: 'Hard', text: 'A neural net that taught itself tavla' },
  { mode: 'easy', name: 'Easy', text: 'A few hand-written rules' },
  { mode: 'two', name: 'Two players', text: 'Take turns on this screen' },
]
const LENGTHS = [
  { target: 5, name: 'First to 5 points' },
  { target: 1, name: 'Single game' },
]

type Props = {
  mode: Mode
  target: number
  netFailed: boolean
  canClose: boolean
  onClose: () => void
  onStart: (mode: Mode, target: number) => void
}

export function NewMatch({ netFailed, canClose, onClose, onStart, ...current }: Props) {
  const [picked, setMode] = useState(current.mode)
  const [target, setTarget] = useState(current.target)
  const mode = netFailed && picked === 'hard' ? 'easy' : picked

  return (
    <form
      className="new-match"
      onSubmit={(e) => {
        e.preventDefault()
        onStart(mode, target)
      }}
    >
      <fieldset>
        <legend>Opponent</legend>
        {OPPONENTS.map((o) => (
          <label key={o.mode}>
            <input
              type="radio"
              name="mode"
              checked={mode === o.mode}
              disabled={o.mode === 'hard' && netFailed}
              onChange={() => setMode(o.mode)}
            />
            <span>
              <strong>{o.name}</strong>
              <small>{o.mode === 'hard' && netFailed ? 'Not available, the net could not be loaded' : o.text}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Length</legend>
        {LENGTHS.map((l) => (
          <label key={l.target}>
            <input type="radio" name="target" checked={target === l.target} onChange={() => setTarget(l.target)} />
            <span>
              <strong>{l.name}</strong>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="controls">
        <button type="submit" className="main">
          Start
        </button>
        {canClose ? (
          <button type="button" onClick={onClose}>
            Back to the game
          </button>
        ) : null}
      </div>
    </form>
  )
}
