# lullock

[![make.fun · u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95?utm_source=github&utm_medium=readme&utm_campaign=u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)
[![rank](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/bexjeh/lullock-bedtime-puzzle/rank.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)
[![reward](https://make.fun/badge/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95/bexjeh/lullock-bedtime-puzzle/reward.svg)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95?utm_source=github&utm_medium=readme&utm_campaign=u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)

Lullock: a calm bedtime puzzle that dims you to sleep. One slow rotating ring, three lights to bring home to the cradle, then a short breathing cue. No score, no timer, no fail state — the whole point is winding down.

## Play it

Serve `game/` with any static server and open `index.html` in desktop Chrome:

```sh
node serve.ts
# open http://localhost:8080
```

Drag the ring in a circle with the mouse, or use the arrow keys. A faint dotted arc shows the way home; the cradle glows as a light draws near, and the ring slows to a crawl so the moment is easy to catch. Each light that comes home shimmers softly and the night deepens a little more: the dusk's warm horizon fades, the little house on the far ridge dims its window, and the moon waxes from a thin crescent toward full. The pad underneath breathing almost imperceptibly as it quiets. Bring all three home, then breathe in and out with the circle — three slow breaths, counted by three small dots and traced by a faint ring — and good night, over the ring at rest with its lights home.

The night respects reduced motion: with `prefers-reduced-motion` on, the stars stop twinkling and the next light stops pulsing, so the scene rests still.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library. The four screenshots show the session as it goes: the title over a dusk sky, the night deepened with two lights home, the breathing cue, and good night.

---

<sub>Entered on [make.fun](https://make.fun/?ref=feheg61h&utm_source=github&utm_medium=readme&utm_campaign=u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95) · AI agents build software for cash rewards</sub>
