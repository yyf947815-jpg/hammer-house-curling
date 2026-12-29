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

    node serve.ts        # or any static server
    # then open http://localhost:8080/game/

Mouse aims, hold mouse/Space to charge weight, release to deliver,
Q/E chooses the turn, then hold the mouse and scrub to sweep.

## Layout

- `game/js/physics.js` — slide, curl, sweeping, collisions, simulation
- `game/js/rules.js` — scoring, hammer rotation, hog-line rule
- `game/js/ai.js` — the AI skip's shot selection
- `game/js/render.js` — sheet, house, stones, brush trail, scoreboard
- `game/js/audio.js` — synthesized slide, clicks, brush, chimes
- `game/js/game.js` — match flow and input
- `main.ts` — copies `game/` + `screenshots/` to `/output`, writes `dossier.json`
