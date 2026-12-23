# Tavla

Turkish backgammon in the browser, against a neural net that learned the game by playing itself.

**[Play it here](https://dongtaes.github.io/tavla-backgammon/)**

## The opponent

The net started from random weights and was given only the rules. It played 1.2 million games against itself in 16 minutes on a laptop CPU, and after each game moved its guesses toward what happened next (temporal-difference learning, as in Tesauro's TD-Gammon). It has seen no human games and no strategy hints.

- **Input:** 196 numbers that describe the board for the player to move.
- **Net:** one hidden layer with 128 units, about 25,000 weights, 100 KB.
- **Output:** the chance to win, to win by mars, and to lose by mars.
- **Move choice:** the five best-looking moves are checked against all 21 rolls the other side could throw.
- **Dice:** they come from the browser's secure random source. The net sees only the board and its own dice.

Everything is plain TypeScript, including backpropagation (`src/ai/net.ts`). The game, the training and the tests share one rules engine, so the net cannot learn different rules from the ones on screen.

### How strong is it?

Measured over 10,000 games each, sides alternating, with 95% margins:

| Player | Against | Wins | Points per game |
| --- | --- | --- | --- |
| **Hard** (net, looking ahead) | Easy | 78.4% ± 0.8 | +0.75 ± 0.02 |
| Net, without looking ahead | Easy | 74.5% ± 0.9 | +0.64 ± 0.02 |
| Easy | Random moves | 99.6% ± 0.1 | +1.92 ± 0.01 |

The Easy opponent is a hand-written strategy that values safe checkers, blocks and the race. It is a beginner-level yardstick, not a strong program. The net has not been tested against GNU Backgammon.

## Rules

Standard tavla: no doubling cube, mars counts 2 points, matches go to 5. If only one die can be played, it has to be the higher one when there is a choice. The last winner starts the next game.

The move generator is tested against a second, deliberately simple one on thousands of random positions.

## Run it

Needs Node 22.18 or newer.

```bash
npm install
npm run dev        # play locally
npm test           # rules, net and match tests
npm run train 1200000 128 train/out    # games, hidden units, folder for the weights
npm run strength net:public/net.bin bot 10000
```

```
src/engine/   rules and legal moves
src/ai/       net, hand-written player, move choice
src/game/     match state, dice, saving
src/ui/       React components
train/        self-play training and strength test
```
