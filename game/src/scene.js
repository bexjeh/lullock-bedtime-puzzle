// The night itself: the sky, the stars, the moon and the horizon below.
// Everything here is scenery, not puzzle — it carries the session's arc:
// a bright warm dusk at the start, deepening step by step into dark night
// as the lights come home. A player who asks the system for reduced motion
// gets a still night: no twinkle, no pulse.
import { HORIZON_GLOW, MOON, MOON_RADIUS_FRAC, MOTE_COLORS, SKY_END, SKY_START } from './config.js';

const REDUCED_MOTION =
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

/** The sky's colour at a given depth of night, 0 at dusk, 1 at midnight. */
export function skyColor(dim) {
  const r = Math.round(lerp(SKY_START[0], SKY_END[0], dim));
  const g = Math.round(lerp(SKY_START[1], SKY_END[1], dim));
  const b = Math.round(lerp(SKY_START[2], SKY_END[2], dim));
  return `rgb(${r}, ${g}, ${b})`;
}

/** The deep dusk gradient, with the last warm light low on the horizon. */
export function paintSky(ctx, w, h, dim) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, skyColor(dim));
  grad.addColorStop(0.62, skyColor(Math.min(1, dim + 0.12)));
  grad.addColorStop(1, skyColor(Math.min(1, dim + 0.25)));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // The warm band of evening, strongest at the start, gone by midnight.
  const warmth = 1 - dim;
  if (warmth > 0.02) {
    const glow = ctx.createRadialGradient(
      w * 0.5, h * 0.98, 0,
      w * 0.5, h * 0.98, Math.max(w, h) * 0.75,
    );
    glow.addColorStop(0, `rgba(${HORIZON_GLOW[0]}, ${HORIZON_GLOW[1]}, ${HORIZON_GLOW[2]}, ${0.22 * warmth})`);
    glow.addColorStop(0.55, `rgba(${HORIZON_GLOW[0]}, ${HORIZON_GLOW[1]}, ${HORIZON_GLOW[2]}, ${0.07 * warmth})`);
    glow.addColorStop(1, `rgba(${HORIZON_GLOW[0]}, ${HORIZON_GLOW[1]}, ${HORIZON_GLOW[2]}, 0)`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }
}

export function paintStars(ctx, state, w, h, dim) {
  for (const star of state.stars) {
    const twinkle = REDUCED_MOTION ? 1 : 0.55 + 0.45 * Math.sin(state.timeSec * star.twinkle + star.phase);
    const alpha = Math.max(0.3, 1 - dim * 0.35) * twinkle;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#e8ecff';
    ctx.beginPath();
    ctx.arc(star.x * w, star.y * h, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Where the moon hangs, and how big it is, shared by every screen. */
export function moonGeometry(w, h) {
  return { x: w * 0.16, y: h * 0.17, r: Math.min(w, h) * MOON_RADIUS_FRAC };
}

/**
 * The moon, waxing as the night deepens: a thin crescent at dusk, nearly
 * full by good night, so the moon itself tells how far the session has gone.
 */
export function paintMoon(ctx, w, h, dim) {
  const { x: mx, y: my, r } = moonGeometry(w, h);
  const glow = ctx.createRadialGradient(mx, my, r * 0.4, mx, my, r * 3.4);
  glow.addColorStop(0, 'rgba(242, 216, 160, 0.4)');
  glow.addColorStop(1, 'rgba(242, 216, 160, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(mx, my, r * 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = MOON;
  ctx.beginPath();
  ctx.arc(mx, my, r, 0, Math.PI * 2);
  ctx.fill();
  // The shadow bite slides off the moon as the night deepens: a thin
  // crescent at dusk, a waxing gibbous mid-session, and a full moon by
  // good night, when the bite has slid clear off the disc (drawn only
  // while it still overlaps the moon at all).
  const biteOffset = 0.45 + dim * 1.45;
  if (biteOffset < 1.8) {
    ctx.fillStyle = skyColor(dim);
    ctx.beginPath();
    ctx.arc(mx + r * biteOffset, my - r * 0.2 * biteOffset, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * The ground the night rests on: two soft dune ridges and one small house
 * asleep on the far ridge, its single window warm at dusk and dimming with
 * the night. The ridges are drawn as long gentle sine curves, so they read
 * as hills at any size and never fight the ring above them.
 */
export function paintHorizon(ctx, w, h, dim) {
  const ridge = (baseY, amp, shade) => {
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) {
      const y = baseY + Math.sin((x / w) * Math.PI * 1.6 + 0.6) * amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  };
  // The far ridge is a little lighter than the sky behind it; the near
  // ridge is darker still, so the two read as depth, not as a flat band.
  const far = `rgb(${Math.round(lerp(30, 6, dim))}, ${Math.round(lerp(34, 8, dim))}, ${Math.round(lerp(66, 16, dim))})`;
  const near = `rgb(${Math.round(lerp(22, 4, dim))}, ${Math.round(lerp(25, 6, dim))}, ${Math.round(lerp(50, 12, dim))})`;
  ridge(h * 0.9, h * 0.022, far);
  ridge(h * 0.95, h * 0.018, near);
  // The sleeping house on the far ridge, right of centre: a small dark
  // shape with one warm window that dims as the night deepens.
  const hx = w * 0.8;
  const hy = h * 0.9 + Math.sin((hx / w) * Math.PI * 1.6 + 0.6) * h * 0.022;
  const hw = Math.min(w, h) * 0.045;
  const hh = hw * 0.62;
  ctx.fillStyle = near;
  ctx.fillRect(hx - hw / 2, hy - hh, hw, hh);
  ctx.beginPath();
  ctx.moveTo(hx - hw / 2 - 3, hy - hh);
  ctx.lineTo(hx, hy - hh - hw * 0.34);
  ctx.lineTo(hx + hw / 2 + 3, hy - hh);
  ctx.closePath();
  ctx.fill();
  const windowAlpha = 0.9 - dim * 0.75;
  ctx.fillStyle = `rgba(244, 200, 130, ${windowAlpha})`;
  ctx.fillRect(hx - hw * 0.14, hy - hh * 0.72, hw * 0.2, hw * 0.24);
}

/** Three small dots beside the moon: the lights that have come home. */
export function paintHomeLights(ctx, state, w, h) {
  const { x: mx, y: my, r } = moonGeometry(w, h);
  for (let i = 0; i < state.motes.length; i += 1) {
    const x = mx + (i - 1) * 26;
    const y = my + r * 1.55;
    ctx.fillStyle = state.motes[i].settled
      ? MOTE_COLORS[i % MOTE_COLORS.length]
      : 'rgba(232, 222, 190, 0.3)';
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}
