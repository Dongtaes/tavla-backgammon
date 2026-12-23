import { isState, type State } from './state.ts'

const KEY = 'tavla-match'

export function parse(text: string | null): State | null {
  try {
    const data: unknown = JSON.parse(text ?? 'null')
    return isState(data) ? data : null
  } catch {
    return null
  }
}

/** Private windows can refuse storage. The game then works without saving. */
export function save(state: State): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // nothing to do
  }
}

export function load(): State | null {
  try {
    return parse(localStorage.getItem(KEY))
  } catch {
    return null
  }
}
