// The painting: a bright dusk sky over low dunes, a waxing moon, one bold
// slow ring of light. The scene deepens as lights settle — the sky darkens,
// the horizon's warmth fades, the house window dims, the moon waxes — but
// the moon and the lights themselves stay luminous, so the page is always
// readable in the dark. A player who asks the system for reduced motion
// gets a still night: no twinkle, no pulse.
import {
  CRADLE,
  CRADLE_GLOW_ARC_DEG,
  MOTE_COLORS,
  MOTE_GLOW_RADIUS,
  MOTE_RADIUS,
  MOTE_SETTLED_RADIUS,
  RING_CENTRE_Y_FRAC,
  RING_RADIUS_FRAC,
  RING_SLOTS,
  RING_TRACK_WIDTH,
} from './config.js';
import { dimProgress } from './state.js';
import { breathFullness, breathOverallProgress, breathWords, breathsDone } from './breath.js';
import { CRADLE_ANGLE_DEG, distanceToCradleDeg, moteWorldAngleDeg, settleGlow } from './puzzle.js';
import { degToRad, paintHomeLights, paintHorizon, paintMoon, paintSky, paintStars } from './scene.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_BREATH = 'breath';
export const SCREEN_END = 'end';

const REDUCED_MOTION =
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: rect.width, h: rect.height };
  }

  function ringGeometry(w, h) {
    return {
      cx: w / 2,
      cy: h * RING_CENTRE_Y_FRAC,
      radius: Math.min(w, h) * RING_RADIUS_FRAC,
    };
  }

  /** The ring's track and petal marks, at the given strength. */
  function drawRingTrack(w, h, dim, strength) {
    const { cx, cy, radius } = ringGeometry(w, h);
    ctx.strokeStyle = `rgba(232, 222, 190, ${(0.5 - dim * 0.12) * strength})`;
    ctx.lineWidth = RING_TRACK_WIDTH;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    // Eight quiet petal marks around the ring.
    for (let i = 0; i < RING_SLOTS; i += 1) {
      const a = degToRad((i * 360) / RING_SLOTS);
      const x = cx + Math.cos(a) * radius;
      const y = cy + Math.sin(a) * radius;
      ctx.fillStyle = `rgba(232, 222, 190, ${(0.45 - dim * 0.1) * strength})`;
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** One light on the ring, with its glow. */
  function drawMote(state, w, h, mote, index, alphaScale) {
    const { cx, cy, radius } = ringGeometry(w, h);
    const worldAngle = moteWorldAngleDeg(state, mote);
    const a = degToRad(worldAngle);
    const x = cx + Math.cos(a) * radius;
    const y = cy + Math.sin(a) * radius;
    const isNext = !mote.settled && state.motes.findIndex((m) => !m.settled) === index;
    const pulse = REDUCED_MOTION || !isNext ? 1 : 0.75 + 0.25 * Math.sin(state.timeSec * 1.4);
    const shimmer = settleGlow(state, mote);
    const glowR = MOTE_GLOW_RADIUS * pulse * (1 + shimmer * 0.6);
    const glow = ctx.createRadialGradient(x, y, 2, x, y, glowR);
    glow.addColorStop(0, MOTE_COLORS[index % MOTE_COLORS.length]);
    glow.addColorStop(1, 'rgba(255, 217, 168, 0)');
    ctx.globalAlpha = (mote.settled ? 0.95 : 0.9 * pulse) * alphaScale;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = MOTE_COLORS[index % MOTE_COLORS.length];
    ctx.beginPath();
    ctx.arc(x, y, mote.settled ? MOTE_SETTLED_RADIUS : MOTE_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawRing(state, w, h, dim, screen) {
    const { cx, cy, radius } = ringGeometry(w, h);
    drawRingTrack(w, h, dim, 1);
    // A faint dotted arc from the next light toward the cradle, so the way
    // home is always visible at a glance — it fades out as the light draws
    // near, leaving the settle moment uncluttered.
    const nextIndex = state.motes.findIndex((m) => !m.settled);
    if (nextIndex !== -1 && screen === SCREEN_PLAY) {
      const next = state.motes[nextIndex];
      const from = moteWorldAngleDeg(state, next);
      let gap = CRADLE_ANGLE_DEG - from;
      gap = ((gap + 540) % 360) - 180; // shortest signed way, in (-180, 180]
      const distance = Math.abs(gap);
      if (distance > 15) {
        const step = gap > 0 ? 7 : -7;
        ctx.fillStyle = `rgba(232, 201, 126, ${0.45 * Math.min(1, distance / 60)})`;
        for (let d = step; Math.abs(d) < distance - 4; d += step) {
          const a = degToRad(from + d);
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // The cradle at the top: a small cup that catches the lights. It glows
    // warmer as the next light draws near, so the moment to let go is visible.
    const cradleX = cx + Math.cos(degToRad(CRADLE_ANGLE_DEG)) * radius;
    const cradleY = cy + Math.sin(degToRad(CRADLE_ANGLE_DEG)) * radius;
    const nearness = Math.max(0, 1 - distanceToCradleDeg(state) / CRADLE_GLOW_ARC_DEG);
    if (nearness > 0 && screen === SCREEN_PLAY) {
      const halo = ctx.createRadialGradient(cradleX, cradleY, 4, cradleX, cradleY, 48);
      halo.addColorStop(0, `rgba(232, 201, 126, ${0.55 * nearness})`);
      halo.addColorStop(1, 'rgba(232, 201, 126, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cradleX, cradleY, 48, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = CRADLE;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cradleX, cradleY, 15, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    // The lights, riding the ring. A light that has just come home keeps a
    // soft shimmer for a couple of seconds, so each homecoming is seen.
    state.motes.forEach((mote, index) => {
      drawMote(state, w, h, mote, index, 1);
    });
    paintHomeLights(ctx, state, w, h);
  }

  /** The ring at rest, faint, for the breathing cue and good night. */
  function drawRestingRing(state, w, h, dim) {
    drawRingTrack(w, h, dim, 0.35);
    state.motes.forEach((mote, index) => {
      drawMote(state, w, h, mote, index, 0.7);
    });
  }

  function drawText(text, x, y, size, alpha, italic) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#f5ead2';
    ctx.font = `${italic ? 'italic ' : ''}${size}px Georgia, 'Times New Roman', serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.globalAlpha = 1;
  }

  function drawHint(text, x, y, alpha) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#d9d2bd';
    ctx.font = '15px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.globalAlpha = 1;
  }

  function drawBreathDots(state, w, h) {
    const done = breathsDone(state.breath);
    for (let i = 0; i < 3; i += 1) {
      const x = w / 2 + (i - 1) * 26;
      const y = h * 0.46 + Math.min(w, h) * 0.21;
      if (i < done) {
        ctx.fillStyle = 'rgba(207, 227, 255, 0.9)';
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(207, 227, 255, 0.5)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function draw(state, screen) {
    const { w, h } = resize();
    const dim = dimProgress(state);
    paintSky(ctx, w, h, dim);
    paintStars(ctx, state, w, h, dim);
    paintMoon(ctx, w, h, dim);
    paintHorizon(ctx, w, h, dim);

    if (screen === SCREEN_BREATH) {
      // The puzzle rests behind the cue: the ring faint, its lights home.
      drawRestingRing(state, w, h, dim);
      const fullness = breathFullness(state.breath);
      const r = Math.min(w, h) * (0.1 + 0.16 * fullness);
      const glow = ctx.createRadialGradient(w / 2, h * 0.46, r * 0.3, w / 2, h * 0.46, r * 1.8);
      glow.addColorStop(0, 'rgba(207, 227, 255, 0.34)');
      glow.addColorStop(1, 'rgba(207, 227, 255, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.46, r * 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(207, 227, 255, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(w / 2, h * 0.46, r, 0, Math.PI * 2);
      ctx.stroke();
      // A faint ring tracing the whole cue, so the three breaths feel
      // like one slow passage rather than three separate circles.
      const progress = breathOverallProgress(state.breath);
      if (progress > 0 && progress < 1) {
        ctx.strokeStyle = 'rgba(207, 227, 255, 0.4)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(w / 2, h * 0.46, r + 10, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
        ctx.stroke();
      }
      drawText(breathWords(state.breath), w / 2, h * 0.46, 30, 0.95, true);
      drawBreathDots(state, w, h);
      drawHint('slow breaths, in and out', w / 2, h * 0.8, 0.65);
      return;
    }

    if (screen === SCREEN_END) {
      // Good night over the resting ring: the three lights home at the
      // cradle, the moon nearly full, the house dark.
      drawRestingRing(state, w, h, dim);
      paintHomeLights(ctx, state, w, h);
      drawText('Good night.', w / 2, h * 0.44, 36, 0.95, true);
      drawHint('press space, or click, to begin again', w / 2, h * 0.56, 0.65);
      return;
    }

    drawRing(state, w, h, dim, screen);
    if (screen === SCREEN_TITLE) {
      drawText('Lullock', w / 2, h * 0.1, 52, 0.96, true);
      drawText('a slow puzzle for falling asleep', w / 2, h * 0.1 + 40, 18, 0.8, true);
      drawHint('drag the ring, or use the arrow keys — bring each light home', w / 2, h * 0.9, 0.75);
      drawHint('click or press space to begin', w / 2, h * 0.9 + 24, 0.6);
    } else {
      const remaining = state.motes.filter((m) => !m.settled).length;
      if (remaining === 3) drawHint('bring each light to the cradle at the top', w / 2, h * 0.9, 0.65);
      else if (remaining === 2) drawHint('one light home — the night deepens', w / 2, h * 0.9, 0.65);
      else if (remaining === 1) drawHint('one light left — nearly time to rest', w / 2, h * 0.9, 0.65);
    }
  }

  return { draw };
}
