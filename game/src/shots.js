// The screenshot scenes behind ?shot=start|dim|breath|end. Each one plays the
// real session forward from a fresh night for a fixed number of steps,
// steered by a simple autopilot (turn the ring toward the next light, then
// hold still so it settles), so the frame is what a short session really
// looks like and the same seed always gives the same frame.
import { MAX_TURN_DEG_PER_SEC, STEP } from './config.js';
import { createBreath, stepBreath } from './breath.js';
import { CRADLE_ANGLE_DEG, angleGapDeg, distanceToCradleDeg, stepPuzzle } from './puzzle.js';
import { SCREEN_BREATH, SCREEN_END, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { nextMote, resetState } from './state.js';

const START_SECONDS = 3;
const DIM_SECONDS = 240;
const BREATH_SECONDS = 3.5;
const END_SECONDS = 60;

/** Turn the ring toward the next light until it settles; returns true when it did. */
function steerTowardLight(state, dt) {
  const mote = nextMote(state);
  if (!mote) return true;
  const worldAngle = mote.angleDeg + state.angleDeg;
  const gap = angleGapDeg(worldAngle, CRADLE_ANGLE_DEG);
  // Aim gently: the closer the light, the slower the ring turns.
  state.commandedVelocityDegPerSec = Math.max(
    -MAX_TURN_DEG_PER_SEC,
    Math.min(MAX_TURN_DEG_PER_SEC, gap * 0.5),
  );
  return stepPuzzle(state, dt) === 'settled';
}

/**
 * Set the session to the named scene (start, dim, breath or end; any other
 * name is start) and return the screen to draw over it.
 */
export function stageShot(name, state) {
  resetState(state);
  state.phase = 'play';
  if (name !== 'dim' && name !== 'breath' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      state.timeSec += STEP;
      stepPuzzle(state, STEP);
    }
    state.phase = 'title';
    return { screen: SCREEN_TITLE };
  }
  // Breath and good night need all three lights home; the dim scene stops
  // at two, so the third is still riding toward the cradle in its frame.
  const settleTarget = name === 'dim' ? 2 : 3;
  let settled = 0;
  for (let i = 0; i < DIM_SECONDS / STEP && settled < settleTarget; i += 1) {
    state.timeSec += STEP;
    if (steerTowardLight(state, STEP)) settled += 1;
  }
  if (name === 'breath') {
    // Drift into the breathing cue: all three lights home, first breath half drawn.
    state.phase = 'breath';
    state.breath = createBreath();
    for (let i = 0; i < BREATH_SECONDS / STEP; i += 1) {
      state.timeSec += STEP;
      stepBreath(state.breath, STEP);
    }
    return { screen: SCREEN_BREATH };
  }
  if (name === 'end') {
    // Good night: all three lights home, the breathing cue run to its end.
    state.phase = 'breath';
    state.breath = createBreath();
    for (let i = 0; i < END_SECONDS / STEP; i += 1) {
      state.timeSec += STEP;
      if (stepBreath(state.breath, STEP) === 'done') break;
    }
    state.phase = 'end';
    return { screen: SCREEN_END };
  }
  // Dim scene: two lights home, the third riding toward the cradle — steered
  // only to 30 degrees short of it, so it never settles in this frame.
  for (let i = 0; i < 8 / STEP; i += 1) {
    state.timeSec += STEP;
    const mote = nextMote(state);
    if (!mote) break;
    if (distanceToCradleDeg(state) <= 30) break;
    steerTowardLight(state, STEP);
  }
  return { screen: SCREEN_PLAY };
}
