# Striker's Hour

A complete 5-a-side soccer game that plays offline in a desktop browser from its own
static files. Ember (red) vs Azure (blue), two minutes on the clock, under the floodlights.

## How to play

- **Move:** WASD or arrow keys — you control the Ember outfield player nearest the ball (gold ring).
- **Space:** shoot at the Azure goal. **X:** pass to the best-placed teammate.
- **Mouse click:** shoot toward the clicked spot on the pitch.
- **Enter:** kick off. **P:** pause. **M:** mute. **R:** play again at full time.

A goal flashes a banner and confetti; after a goal the conceding team kicks off. The match
ends at 0:00 and the full-time screen shows the result.

## How to serve

```sh
node serve.ts
```

Then open http://localhost:8080.

## How to build the dossier

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` into `out/` and writes `out/dossier.json`.

## Deterministic screenshots

`?shot=start|play|end&seed=N` stages a scene from a seeded match instead of running the
loop, so the same seed always gives the same frame (see `shots.json`).
