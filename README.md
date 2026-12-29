[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/yyf947815-jpg/hammer-house-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/yyf947815-jpg/hammer-house-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

# Hammer & House

A complete curling duel against the Aurora AI skip, built for the
make.fun "Make the best curling game" bounty.

- 4 ends, 8 stones a side, real scoring: only the team closest to the
  button scores, hammer passes to the team that did not score, blank
  ends keep the hammer, hog-line rule enforced.
- Physics with late curl, sweeping that stretches and straightens the
  slide, elastic takeouts, guards, freezes and draws.
- The AI skip reads the house and test-throws candidate deliveries
  through the same physics simulation before choosing its call.
- All art is drawn in canvas, all sound is synthesized with WebAudio.
  No network requests, no external assets.

## Play

Serve the folder and open the game:

```sh
node serve.ts        # or any static server
```

Then open http://localhost:3000 in a browser.

Controls: aim with the pointer, press and hold the stone, pull back to
set power (the line locks, so you can see the angle), release to
throw. While the stone slides, hold to sweep. Mouse and touch both
work; the game fits phones, tablets and desktops.

## Development

- `main.ts` - the entire game: physics, AI, rendering, sound, UI.
- `serve.ts` - a tiny static server (node serve.ts).
- `index.html` - page shell that loads main.ts as an ES module.

No build step, no dependencies.

## License

MIT
