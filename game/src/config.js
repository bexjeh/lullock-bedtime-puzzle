// Lullock's constants: one slow rotating puzzle, three lights to bring home,
// then a short breathing cue. Everything here is gentle by construction —
// the ring never turns fast, the scene never jumps, nothing is timed or scored.
export const STEP = 1 / 60;
export const RING_SLOTS = 8;
export const MOTE_COUNT = 3;
// The lights' resting angles and the night's stars are laid out from here,
// so the whole night is tuned in one place.
export const MOTE_BASE_ANGLES = [100, 215, 330];
export const STAR_COUNT = 80;
// The ring's fastest turn, degrees per second: a full turn takes 24 s at least.
export const MAX_TURN_DEG_PER_SEC = 15;
// How close a light must be to the cradle (degrees) to settle, and how still
// the ring must be (degrees per second) when it does.
export const CAPTURE_ARC_DEG = 10;
export const SETTLE_STILL_DEG_PER_SEC = 2;
// Within this many degrees of the cradle the cradle's pull is felt; inside
// it the ring's top speed ramps smoothly down to a crawl (see puzzle.js).
export const PULL_ARC_DEG = 25;
export const PULL_SPEED_DEG_PER_SEC = 3;
// Within this many degrees the cradle glows, showing the moment to let go.
export const CRADLE_GLOW_ARC_DEG = 30;
// Breathing cue: slow breaths in and out, three of them, then good night.
export const BREATH_IN_SEC = 4;
export const BREATH_HOLD_SEC = 1;
export const BREATH_OUT_SEC = 6;
export const BREATH_CYCLES = 3;
// The sky deepens from a bright dusk indigo to near-black night as lights
// settle. The start is deliberately bright and warm — the opening frame
// must read as evening, not midnight — so the dimming arc is visible
// across the session, from the first screenshot to the last.
export const SKY_START = [62, 70, 128];
export const SKY_END = [8, 10, 24];
// The warm band of the last light, low on the horizon at dusk, fading out
// as the night deepens. It is what makes the opening frame glow.
export const HORIZON_GLOW = [244, 186, 132];
// The ring's geometry: a bold ring the eye finds at a glance, even shrunk
// small on a contact sheet. Its centre sits a little above the middle so
// the horizon below it has room to breathe.
export const RING_RADIUS_FRAC = 0.32;
export const RING_CENTRE_Y_FRAC = 0.55;
export const RING_TRACK_WIDTH = 3;
export const MOTE_RADIUS = 11;
export const MOTE_SETTLED_RADIUS = 8;
export const MOTE_GLOW_RADIUS = 36;
// The moon, high on the left: it waxes as the lights come home, a thin
// crescent at dusk and nearly full by good night, so the moon itself tells
// the session's progress.
export const MOON_RADIUS_FRAC = 0.062;
export const MOON = '#f2d8a0';
export const CRADLE = '#e8c97e';
export const MOTE_COLORS = ['#ffd9a8', '#cfe3ff', '#ffd6e8'];
export const DEFAULT_SEED = 7;
