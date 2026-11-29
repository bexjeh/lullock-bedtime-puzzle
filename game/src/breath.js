// The closing breathing cue: slow breaths in and out, three of them.
// Inhale 4 s, a short hold, exhale 6 s. No numbers are ever shown — the
// circle itself is the pace, and three small dots count the breaths.
import {
  BREATH_CYCLES,
  BREATH_HOLD_SEC,
  BREATH_IN_SEC,
  BREATH_OUT_SEC,
} from './config.js';

export function createBreath() {
  return { cycle: 0, part: 'in', t: 0, done: false };
}

/** Advance the cue one step. Returns the part to show: 'in', 'hold' or 'out'. */
export function stepBreath(breath, dt) {
  if (breath.done) return breath.part;
  breath.t += dt;
  const limit = breath.part === 'in' ? BREATH_IN_SEC : breath.part === 'hold' ? BREATH_HOLD_SEC : BREATH_OUT_SEC;
  if (breath.t >= limit) {
    breath.t = 0;
    if (breath.part === 'in') breath.part = 'hold';
    else if (breath.part === 'hold') breath.part = 'out';
    else {
      breath.cycle += 1;
      if (breath.cycle >= BREATH_CYCLES) {
        breath.done = true;
        return 'done';
      }
      breath.part = 'in';
    }
  }
  return breath.part;
}

/** The circle's fullness, 0 (small, empty lungs) to 1 (full), for the current part. */
export function breathFullness(breath) {
  if (breath.part === 'in') return Math.min(1, breath.t / BREATH_IN_SEC);
  if (breath.part === 'hold') return 1;
  if (breath.part === 'out') return Math.max(0, 1 - breath.t / BREATH_OUT_SEC);
  return 0;
}

/** How many breaths are finished, for the progress dots under the circle. */
export function breathsDone(breath) {
  return breath.done ? BREATH_CYCLES : breath.cycle;
}

/**
 * How far through the whole cue the session is, 0 at the first inhale and
 * 1 when the last exhale ends — for the faint ring that traces the cue.
 */
export function breathOverallProgress(breath) {
  if (breath.done) return 1;
  const partLength =
    breath.part === 'in' ? BREATH_IN_SEC : breath.part === 'hold' ? BREATH_HOLD_SEC : BREATH_OUT_SEC;
  const partDone = Math.min(1, breath.t / partLength);
  const partIndex = breath.part === 'in' ? 0 : breath.part === 'hold' ? 1 : 2;
  return Math.min(1, (breath.cycle * 3 + partIndex + partDone) / (BREATH_CYCLES * 3));
}

/** The words shown with the circle, in plain language. */
export function breathWords(breath) {
  if (breath.part === 'in') return 'breathe in';
  if (breath.part === 'hold') return 'hold, softly';
  if (breath.part === 'out') return 'breathe out';
  return '';
}
