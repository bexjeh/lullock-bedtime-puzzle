// Boot and the one loop: input is read every frame, the session advances in
// fixed 1/60 s steps, and the renderer paints what is there. The session
// moves through title, play, breathing cue and good night — never hurried,
// never scored. The tab title follows the phase, quietly, so a player
// glancing at their tabs sees where the night is.
//
// ?seed=N fixes the night's layout. ?shot=start|dim|breath|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { DEFAULT_SEED, MAX_TURN_DEG_PER_SEC, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createBreath, stepBreath } from './breath.js';
import { ACTION_BEGIN, ACTION_CONFIRM, createInput } from './input.js';
import { angleGapDeg, stepPuzzle } from './puzzle.js';
import { SCREEN_BREATH, SCREEN_END, SCREEN_PLAY, SCREEN_TITLE, createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { createState, dimProgress, resetState } from './state.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : DEFAULT_SEED;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createState(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

const TITLE_BASE = 'Lullock — a slow puzzle for falling asleep';

function runShot(name) {
  const scene = stageShot(name, state);
  let painted = 0;
  function paint() {
    renderer.draw(state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let last = performance.now();
  let accumulator = 0;
  let lastBreathPart = 'in';

  // Screen readers hear the session change, and each light coming home.
  function announce(message) {
    status.textContent = message;
  }

  function beginSession() {
    resetState(state);
    state.phase = 'play';
    screen = SCREEN_PLAY;
    document.title = `${TITLE_BASE} — playing`;
    audio.begin();
    audio.fadeTo(1 - dimProgress(state) * 0.7);
    announce('Playing. Bring each light to the cradle at the top.');
  }

  function beginBreath() {
    state.phase = 'breath';
    state.breath = createBreath();
    lastBreathPart = 'in';
    screen = SCREEN_BREATH;
    document.title = `${TITLE_BASE} — breathe`;
    announce('All three lights are home. Breathe in, slowly.');
  }

  function endSession() {
    state.phase = 'end';
    screen = SCREEN_END;
    document.title = `${TITLE_BASE} — good night`;
    audio.fadeTo(0.25);
    announce('Good night.');
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_BEGIN && screen === SCREEN_TITLE) {
      beginSession();
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) beginSession();
      else if (screen === SCREEN_END) beginSession();
    }
  }

  function step() {
    state.timeSec += STEP;
    if (screen === SCREEN_PLAY) {
      // Steering: a held arrow key turns the ring at its gentle pace; a drag
      // leads the ring where the hand goes; anything else lets it rest.
      const held = input.heldDirection();
      const dragDeg = input.takeDragDeg();
      if (input.isDragging()) {
        if (state.dragTargetDeg === null) state.dragTargetDeg = state.angleDeg;
        state.dragTargetDeg += dragDeg;
        const gap = angleGapDeg(state.angleDeg, state.dragTargetDeg);
        state.commandedVelocityDegPerSec = Math.max(
          -MAX_TURN_DEG_PER_SEC,
          Math.min(MAX_TURN_DEG_PER_SEC, gap * 2),
        );
      } else {
        state.dragTargetDeg = null;
        state.commandedVelocityDegPerSec = held * MAX_TURN_DEG_PER_SEC;
      }
      const event = stepPuzzle(state, STEP);
      if (event === 'settled') {
        audio.chime(state.settledCount - 1);
        audio.fadeTo(1 - dimProgress(state) * 0.7);
        if (state.settledCount === 1) announce('One light home. The night deepens.');
        else if (state.settledCount === 2) announce('Two lights home. Nearly time to rest.');
        else beginBreath();
      }
    } else if (screen === SCREEN_BREATH) {
      const part = stepBreath(state.breath, STEP);
      if (part !== lastBreathPart) {
        if (part === 'in') {
          audio.breathSwell(true);
          announce('Breathe in.');
        } else if (part === 'out') {
          audio.breathSwell(false);
          announce('Breathe out.');
        }
        lastBreathPart = part;
      }
      if (state.breath.done) endSession();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const frameSec = Math.min((now - last) / 1000, MAX_FRAME);
    accumulator += frameSec;
    last = now;
    handleActions();
    // The title and good-night screens rest, but their stars still twinkle.
    if (screen === SCREEN_TITLE || screen === SCREEN_END) state.timeSec += frameSec;
    while (accumulator >= STEP && (screen === SCREEN_PLAY || screen === SCREEN_BREATH)) {
      step();
      accumulator -= STEP;
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_END) accumulator = 0;
    renderer.draw(state, screen);
  }

  // Leaving the tab rests the session rather than letting it run unseen,
  // and the sound rests with it until the tab comes back.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      accumulator = 0;
      audio.rest();
    } else {
      audio.wake();
    }
  });

  announce('Lullock. A slow puzzle for falling asleep. Press space or click to begin.');
  // A read-only handle for local testing (screenshot and playtest scripts).
  window.__lullock = { state, screen: () => screen };
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
