export function About() {
  return (
    <div className="about">
      <details>
        <summary>Rules in short</summary>
        <p>
          You play white and move from the top right around to the bottom right. Tap a checker, then a marked place. Both
          dice must be played if possible, and doubles are played four times. A checker alone on a point can be hit and
          has to enter again from the bar. Once all your checkers are in the bottom right quarter, bear them off. Winning
          before the opponent has borne off a single checker is mars and counts 2 points.
        </p>
      </details>
    </div>
  )
}
