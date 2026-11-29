// The session's state: one ring, three lights, a night that deepens.
// Phases: title -> play -> breath -> end. There is no score, no timer and no
// fail state — progress is only how dark the night has grown.
import { MOTE_BASE_ANGLES, MOTE_COUNT, STAR_COUNT } from './config.js';
import { createRandom } from './random.js';

export function createState(seed) {
  const rng = createRandom(seed);
  // The lights rest at seeded angles around the ring, spread apart so each
  // turn is a short, unhurried walk.
  const motes = [];
  for (let i = 0; i < MOTE_COUNT; i += 1) {
    const jitter = rng.range(-18, 18);
    motes.push({ angleDeg: MOTE_BASE_ANGLES[i] + jitter, settled: false, settledAtSec: null, order: i });
  }
  // Soft stars, fixed by the same seed.
  const stars = [];
  for (let i = 0; i < STAR_COUNT; i += 1) {
    stars.push({
      x: rng.next(),
      y: rng.next() * 0.85,
      r: rng.range(0.6, 1.8),
      twinkle: rng.range(0.2, 0.9),
      phase: rng.range(0, Math.PI * 2),
    });
  }
  return {
    seed,
    rng,
    angleDeg: 0,
    // The ring turns at a commanded velocity (degrees per second) and eases
    // toward it, so it always stops gently where the player leaves it.
    velocityDegPerSec: 0,
    commandedVelocityDegPerSec: 0,
    dragTargetDeg: null,
    turnSpeedDegPerSec: 0,
    motes,
    stars,
    settledCount: 0,
    phase: 'title',
    breath: { cycle: 0, part: 'in', t: 0 },
    timeSec: 0,
  };
}

/** How far the night has deepened, 0 at the start, 1 when the last light settles. */
export function dimProgress(state) {
  return state.settledCount / MOTE_COUNT;
}

/** The next light to bring home, or null when all three have settled. */
export function nextMote(state) {
  for (const mote of state.motes) {
    if (!mote.settled) return mote;
  }
  return null;
}

/** True once every light has come home and the breathing cue may begin. */
export function lightsHome(state) {
  return state.settledCount >= MOTE_COUNT;
}

export function resetState(state) {
  const fresh = createState(state.seed);
  Object.assign(state, fresh);
}
