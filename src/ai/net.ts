import { BAR, CHECKERS, OFF, OPP_BAR, OPP_OFF, type Board } from '../engine/board.ts'

/** 24 points with 4 numbers per side, then bar and borne off for each side. */
export const INPUTS = 196
/** Chance to win, to win by mars, to lose by mars. */
export const OUTPUTS = 3

export type Weights = Float32Array | Float64Array
export type Outcome = number[]

/** The same outcome from the opponent's side. */
export function otherSide([win, winMars, loseMars]: Outcome): Outcome {
  return [1 - win, loseMars, winMars]
}

export function weightCount(hidden: number): number {
  return INPUTS * hidden + hidden + OUTPUTS * hidden + OUTPUTS
}

export function randomWeights(hidden: number, random: () => number = Math.random): Float32Array {
  const w = new Float32Array(weightCount(hidden))
  const range = Math.sqrt(6 / 40) // about 40 of the inputs are not zero
  for (let i = 0; i < INPUTS * hidden; i++) w[i] = (random() * 2 - 1) * range
  const out = INPUTS * hidden + hidden
  for (let i = 0; i < OUTPUTS * hidden; i++) w[out + i] = ((random() * 2 - 1) * 0.5) / Math.sqrt(hidden)
  return w
}

const at = new Int32Array(INPUTS)
const value = new Float64Array(INPUTS)

/** Writes the inputs that are not zero to `at` and `value` and returns how many there are. */
function gather(b: Board): number {
  let n = 0
  const put = (i: number, v: number) => {
    at[n] = i
    value[n++] = v
  }
  for (let point = 1; point <= 24; point++) {
    const count = b[point]
    if (count === 0) continue
    const size = count > 0 ? count : -count
    const base = (point - 1) * 8 + (count > 0 ? 0 : 4)
    put(base + (size > 2 ? 2 : size - 1), 1)
    if (size > 3) put(base + 3, (size - 3) / 2)
  }
  if (b[BAR]) put(192, b[BAR] / 2)
  if (b[OPP_BAR]) put(193, -b[OPP_BAR] / 2)
  if (b[OFF]) put(194, b[OFF] / CHECKERS)
  if (b[OPP_OFF]) put(195, b[OPP_OFF] / CHECKERS)
  return n
}

export function encode(b: Board): Float64Array {
  const x = new Float64Array(INPUTS)
  const n = gather(b)
  for (let i = 0; i < n; i++) x[at[i]] = value[i]
  return x
}

/** A net with one hidden layer. It judges a board for the player about to roll. */
export class Net {
  readonly hidden: number
  private readonly w: Weights
  private readonly layer: Float64Array
  private readonly out = new Float64Array(OUTPUTS)

  constructor(weights: Weights) {
    this.hidden = (weights.length - OUTPUTS) / (INPUTS + 1 + OUTPUTS)
    if (!Number.isInteger(this.hidden) || this.hidden < 1) throw new Error('These are not net weights')
    this.w = weights
    this.layer = new Float64Array(this.hidden)
  }

  private forward(b: Board): number {
    const { w, hidden, layer, out } = this
    const n = gather(b)
    const bias = INPUTS * hidden
    for (let h = 0; h < hidden; h++) layer[h] = w[bias + h]
    for (let i = 0; i < n; i++) {
      const row = at[i] * hidden
      const v = value[i]
      if (v === 1) for (let h = 0; h < hidden; h++) layer[h] += w[row + h]
      else for (let h = 0; h < hidden; h++) layer[h] += v * w[row + h]
    }
    let k = bias + hidden
    const outBias = k + OUTPUTS * hidden
    for (let o = 0; o < OUTPUTS; o++) {
      let sum = w[outBias + o]
      for (let h = 0; h < hidden; h++, k++) if (layer[h] > 0) sum += layer[h] * w[k]
      out[o] = 1 / (1 + Math.exp(-sum))
    }
    return n
  }

  predict(b: Board): Outcome {
    this.forward(b)
    return [...this.out]
  }

  /** Expected points, with mars counting double: from -2 to 2. */
  evaluate(b: Board): number {
    this.forward(b)
    return 2 * this.out[0] - 1 + this.out[1] - this.out[2]
  }

  /** One step of gradient descent on the cross-entropy between prediction and target. */
  learn(b: Board, target: ArrayLike<number>, rate: number): void {
    const { w, hidden, layer, out } = this
    const n = this.forward(b)
    const bias = INPUTS * hidden
    const top = bias + hidden
    const outBias = top + OUTPUTS * hidden
    const e0 = rate * (out[0] - target[0])
    const e1 = rate * (out[1] - target[1])
    const e2 = rate * (out[2] - target[2])
    for (let h = 0; h < hidden; h++) {
      const a = layer[h]
      if (a <= 0) {
        layer[h] = 0
        continue
      }
      const k0 = top + h
      const k1 = k0 + hidden
      const k2 = k1 + hidden
      const back = e0 * w[k0] + e1 * w[k1] + e2 * w[k2]
      w[k0] -= e0 * a
      w[k1] -= e1 * a
      w[k2] -= e2 * a
      w[bias + h] -= back
      layer[h] = back // from here on: how much each input weight has to change
    }
    w[outBias] -= e0
    w[outBias + 1] -= e1
    w[outBias + 2] -= e2
    for (let i = 0; i < n; i++) {
      const row = at[i] * hidden
      const v = value[i]
      for (let h = 0; h < hidden; h++) w[row + h] -= layer[h] * v
    }
  }
}
