import type { CSSProperties } from 'react'

const SPOTS: Record<number, [number, number][]> = {
  1: [[2, 2]],
  2: [[1, 1], [3, 3]],
  3: [[1, 1], [2, 2], [3, 3]],
  4: [[1, 1], [1, 3], [3, 1], [3, 3]],
  5: [[1, 1], [1, 3], [2, 2], [3, 1], [3, 3]],
  6: [[1, 1], [1, 2], [1, 3], [3, 1], [3, 2], [3, 3]],
}

/** Where each face sits on the cube, as turns around the x and y axis. Opposite faces add up to 7. */
const PLACE: Record<number, [number, number]> = {
  1: [0, 0],
  2: [0, 90],
  3: [90, 0],
  4: [-90, 0],
  5: [0, -90],
  6: [0, 180],
}

/** How long a roll takes, in milliseconds. */
export const ROLL_TIME = 950

function Face({ face, corner = 8 }: { face: number; corner?: number }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <rect x="1" y="1" width="38" height="38" rx={corner} />
      {SPOTS[face].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x * 10} cy={y * 10} r="3.6" />
      ))}
    </svg>
  )
}

type Props = { face: number; side: 0 | 1; used?: boolean; rolling?: boolean; second?: boolean }

export function Die({ face, side, used = false, rolling = false, second = false }: Props) {
  const className = `die side-${side}${used ? ' used' : ''}`
  if (!rolling) {
    return (
      <span className={className}>
        <Face face={face} />
      </span>
    )
  }
  // Turning the cube back by the place of a face brings that face to the front.
  const [x, y] = PLACE[face]
  const style = {
    '--x': `${-x}deg`,
    '--y': `${-y}deg`,
    '--time': `${second ? ROLL_TIME : ROLL_TIME * 0.84}ms`,
  } as CSSProperties
  return (
    <span className={`${className} rolling${second ? ' second' : ''}`} style={style}>
      <span className="cube">
        {Object.entries(PLACE).map(([f, [fx, fy]]) => (
          <span key={f} className="face" style={{ '--x': `${fx}deg`, '--y': `${fy}deg` } as CSSProperties}>
            <Face face={Number(f)} corner={4} />
          </span>
        ))}
      </span>
    </span>
  )
}
