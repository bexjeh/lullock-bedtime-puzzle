// The rotating puzzle: the ring turns only where the player leads it, and
// never faster than a slow walk. Its velocity eases toward what the player
// asks for, so it always stops gently where it is left. A light settles
// when the player brings it to the cradle at the top of the ring and the
// ring has almost stopped — and the cradle pulls the ring slower as a light
// draws near, so the moment is easy to catch.
import {
  CAPTURE_ARC_DEG,
  MAX_TURN_DEG_PER_SEC,
  PULL_ARC_DEG,
  PULL_SPEED_DEG_PER_SEC,
  SETTLE_STILL_DEG_PER_SEC,
} from './config.js';
import { nextMote } from './state.js';

/** Smallest signed gap between two angles, in degrees, in (-180, 180]. */
export function angleGapDeg(fromDeg, toDeg) {
  let gap = (toDeg - fromDeg) % 360;
  if (gap > 180) gap -= 360;
  if (gap <= -180) gap += 360;
  return gap;
}

/** Where a light sits on the screen, given the ring's turn. 0 deg is east, -90 deg is the top. */
export function moteWorldAngleDeg(state, mote) {
  return mote.angleDeg + state.angleDeg;
}

/** The cradle sits at the top of the ring. */
export const CRADLE_ANGLE_DEG = -90;

/** How quickly the ring's velocity follows a new command, in seconds. */
const EASE_SECONDS = 0.25;

/** How long a light that just came home keeps its soft shimmer, in seconds. */
const SETTLE_SHIMMER_SECONDS = 2.5;

/**
 * The cradle's pull, as a top speed: outside the pull arc the ring may turn
 * at full pace; inside it the cap ramps smoothly down to a crawl at the
 * cradle itself, so the slowdown is gradual and there is no sudden step
 * in speed as a light draws near.
 */
function pullSpeedCapDegPerSec(distanceDeg) {
  if (distanceDeg >= PULL_ARC_DEG) return MAX_TURN_DEG_PER_SEC;
  const t = distanceDeg / PULL_ARC_DEG; // 1 at the edge of the pull, 0 at the cradle
  return PULL_SPEED_DEG_PER_SEC + (MAX_TURN_DEG_PER_SEC - PULL_SPEED_DEG_PER_SEC) * t;
}

/**
 * The shimmer of a light that has just come home, 1 at the settle moment
 * fading to 0, so the eye catches each homecoming without any flash.
 */
export function settleGlow(state, mote) {
  if (!mote.settled || mote.settledAtSec === null) return 0;
  const age = state.timeSec - mote.settledAtSec;
  if (age < 0 || age >= SETTLE_SHIMMER_SECONDS) return 0;
  return 1 - age / SETTLE_SHIMMER_SECONDS;
}

/**
 * Advance the ring one fixed step toward its commanded velocity.
 * Returns 'settled' when a light has just come home, else null.
 */
export function stepPuzzle(state, dt) {
  // Ease the velocity toward the command, so the ring never starts or stops abruptly.
  const k = 1 - Math.exp(-dt / EASE_SECONDS);
  state.velocityDegPerSec += (state.commandedVelocityDegPerSec - state.velocityDegPerSec) * k;
  // The cradle's pull: a light near the top slows the ring to a crawl.
  let speedCap = MAX_TURN_DEG_PER_SEC;
  const mote = nextMote(state);
  if (mote) {
    const distance = Math.abs(angleGapDeg(moteWorldAngleDeg(state, mote), CRADLE_ANGLE_DEG));
    speedCap = Math.min(speedCap, pullSpeedCapDegPerSec(distance));
  }
  const v = Math.max(-speedCap, Math.min(speedCap, state.velocityDegPerSec));
  state.angleDeg = (state.angleDeg + v * dt + 360) % 360;
  state.turnSpeedDegPerSec = Math.abs(v);

  if (!mote) return null;
  const worldAngle = moteWorldAngleDeg(state, mote);
  const distance = Math.abs(angleGapDeg(worldAngle, CRADLE_ANGLE_DEG));
  if (distance <= CAPTURE_ARC_DEG && state.turnSpeedDegPerSec <= SETTLE_STILL_DEG_PER_SEC) {
    mote.settled = true;
    mote.settledAtSec = state.timeSec;
    state.settledCount += 1;
    state.commandedVelocityDegPerSec = 0;
    return 'settled';
  }
  return null;
}

/** How far the next light still has to travel to reach the cradle, in degrees. */
export function distanceToCradleDeg(state) {
  const mote = nextMote(state);
  if (!mote) return 0;
  return Math.abs(angleGapDeg(moteWorldAngleDeg(state, mote), CRADLE_ANGLE_DEG));
}
