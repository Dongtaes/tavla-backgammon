export function About() {
  return (
    <div className="about">
      <details>
        <summary>How the opponent works</summary>
        <p>
          Hard is a small neural net. It began with random weights, was told only the rules, and played about 480,000 games
          against itself to learn what a good position looks like. In a test of 10,000 games it won 72% against Easy,
          which follows hand-written rules, even without looking ahead. It runs in your browser and sees only the board and its own dice.
        </p>
        <p>
          <a href="https://github.com/Dongtaes/tavla-backgammon">Code and training on GitHub</a>
        </p>
      </details>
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
