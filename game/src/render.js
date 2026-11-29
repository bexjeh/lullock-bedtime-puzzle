// The painting: a dusk sky, a warm moon, one slow ring of light. The scene
// deepens as lights settle, but the moon and the lights themselves stay
// luminous, so the page is always readable in the dark. A player who asks
// the system for reduced motion gets a still night: no twinkle, no pulse.
import { CRADLE, CRADLE_GLOW_ARC_DEG, MOON, MOTE_COLORS, RING_SLOTS, SKY_END, SKY_START } from './config.js';
import { dimProgress } from './state.js';
import { breathFullness, breathOverallProgress, breathWords, breathsDone } from './breath.js';
import { CRADLE_ANGLE_DEG, distanceToCradleDeg, moteWorldAngleDeg, settleGlow } from './puzzle.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_BREATH = 'breath';
export const SCREEN_END = 'end';

const REDUCED_MOTION =
  typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function skyColor(dim) {
  const r = Math.round(lerp(SKY_START[0], SKY_END[0], dim));
  const g = Math.round(lerp(SKY_START[1], SKY_END[1], dim));
  const b = Math.round(lerp(SKY_START[2], SKY_END[2], dim));
  return `rgb(${r}, ${g}, ${b})`;
}

function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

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

  function drawStars(state, w, h, dim) {
    for (const star of state.stars) {
      const twinkle = REDUCED_MOTION ? 1 : 0.55 + 0.45 * Math.sin(state.timeSec * star.twinkle + star.phase);
      const alpha = Math.max(0.25, (1 - dim * 0.45)) * twinkle;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#e8ecff';
      ctx.beginPath();
      ctx.arc(star.x * w, star.y * h, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawMoon(w, h, dim) {
    const mx = w * 0.16;
    const my = h * 0.17;
    const r = Math.min(w, h) * 0.055;
    const glow = ctx.createRadialGradient(mx, my, r * 0.4, mx, my, r * 3.2);
    glow.addColorStop(0, 'rgba(242, 216, 160, 0.35)');
    glow.addColorStop(1, 'rgba(242, 216, 160, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(mx, my, r * 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = MOON;
    ctx.beginPath();
    ctx.arc(mx, my, r, 0, Math.PI * 2);
    ctx.fill();
    // A soft shadow bite, so it reads as a crescent moon.
    ctx.fillStyle = skyColor(dim);
    ctx.beginPath();
    ctx.arc(mx + r * 0.45, my - r * 0.2, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRing(state, w, h, dim, screen) {
    const cx = w / 2;
    const cy = h * 0.56;
    const radius = Math.min(w, h) * 0.31;
    // The track.
    ctx.strokeStyle = `rgba(232, 222, 190, ${0.28 - dim * 0.08})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    // Eight quiet petal marks around the ring.
    for (let i = 0; i < RING_SLOTS; i += 1) {
      const a = degToRad((i * 360) / RING_SLOTS);
      const x = cx + Math.cos(a) * radius;
      const y = cy + Math.sin(a) * radius;
      ctx.fillStyle = `rgba(232, 222, 190, ${0.35 - dim * 0.1})`;
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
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
        ctx.fillStyle = `rgba(232, 201, 126, ${0.35 * Math.min(1, distance / 60)})`;
        for (let d = step; Math.abs(d) < distance - 4; d += step) {
          const a = degToRad(from + d);
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, 2, 0, Math.PI * 2);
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
      const halo = ctx.createRadialGradient(cradleX, cradleY, 4, cradleX, cradleY, 42);
      halo.addColorStop(0, `rgba(232, 201, 126, ${0.45 * nearness})`);
      halo.addColorStop(1, 'rgba(232, 201, 126, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cradleX, cradleY, 42, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = CRADLE;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cradleX, cradleY, 13, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
    // The lights, riding the ring. A light that has just come home keeps a
    // soft shimmer for a couple of seconds, so each homecoming is seen.
    state.motes.forEach((mote, index) => {
      const worldAngle = moteWorldAngleDeg(state, mote);
      const a = degToRad(worldAngle);
      const x = cx + Math.cos(a) * radius;
      const y = cy + Math.sin(a) * radius;
      const isNext = !mote.settled && state.motes.findIndex((m) => !m.settled) === index;
      const pulse = REDUCED_MOTION || !isNext ? 1 : 0.75 + 0.25 * Math.sin(state.timeSec * 1.4);
      const shimmer = settleGlow(state, mote);
      const glowR = 22 * pulse * (1 + shimmer * 0.6);
      const glow = ctx.createRadialGradient(x, y, 2, x, y, glowR);
      glow.addColorStop(0, MOTE_COLORS[index % MOTE_COLORS.length]);
      glow.addColorStop(1, 'rgba(255, 217, 168, 0)');
      ctx.globalAlpha = mote.settled ? 0.95 : 0.85 * pulse;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, glowR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = MOTE_COLORS[index % MOTE_COLORS.length];
      ctx.beginPath();
      ctx.arc(x, y, mote.settled ? 6 : 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });
    // Three small crescents beside the moon: the lights that have come home.
    for (let i = 0; i < state.motes.length; i += 1) {
      const x = w * 0.16 + (i - 1) * 26;
      const y = h * 0.17 + Math.min(w, h) * 0.085;
      ctx.fillStyle = state.motes[i].settled
        ? MOTE_COLORS[i % MOTE_COLORS.length]
        : 'rgba(232, 222, 190, 0.25)';
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    return { cx, cy, radius };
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
    ctx.font = '14px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    ctx.globalAlpha = 1;
  }

  function drawBreathDots(state, w, h) {
    const done = breathsDone(state.breath);
    for (let i = 0; i < 3; i += 1) {
      const x = w / 2 + (i - 1) * 24;
      const y = h * 0.46 + Math.min(w, h) * 0.21;
      if (i < done) {
        ctx.fillStyle = 'rgba(207, 227, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = 'rgba(207, 227, 255, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function draw(state, screen) {
    const { w, h } = resize();
    const dim = dimProgress(state);
    // The sky deepens with the night.
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, skyColor(dim));
    grad.addColorStop(1, skyColor(Math.min(1, dim + 0.25)));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (screen === SCREEN_BREATH || screen === SCREEN_END) {
      drawStars(state, w, h, dim);
      drawMoon(w, h, 1);
      if (screen === SCREEN_BREATH) {
        const fullness = breathFullness(state.breath);
        const r = Math.min(w, h) * (0.1 + 0.16 * fullness);
        const glow = ctx.createRadialGradient(w / 2, h * 0.46, r * 0.3, w / 2, h * 0.46, r * 1.8);
        glow.addColorStop(0, 'rgba(207, 227, 255, 0.30)');
        glow.addColorStop(1, 'rgba(207, 227, 255, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(w / 2, h * 0.46, r * 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(207, 227, 255, 0.8)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(w / 2, h * 0.46, r, 0, Math.PI * 2);
        ctx.stroke();
        // A faint ring tracing the whole cue, so the three breaths feel
        // like one slow passage rather than three separate circles.
        const progress = breathOverallProgress(state.breath);
        if (progress > 0 && progress < 1) {
          ctx.strokeStyle = 'rgba(207, 227, 255, 0.35)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(w / 2, h * 0.46, r + 10, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
          ctx.stroke();
        }
        drawText(breathWords(state.breath), w / 2, h * 0.46, 26, 0.92, true);
        drawBreathDots(state, w, h);
        drawHint('slow breaths, in and out', w / 2, h * 0.78, 0.6);
      } else {
        drawText('Good night.', w / 2, h * 0.44, 34, 0.95, true);
        drawHint('press space, or click, to begin again', w / 2, h * 0.56, 0.6);
      }
      return;
    }

    drawStars(state, w, h, dim);
    drawMoon(w, h, dim);
    drawRing(state, w, h, dim, screen);
    if (screen === SCREEN_TITLE) {
      drawText('Lullock', w / 2, h * 0.1, 44, 0.95, true);
      drawText('a slow puzzle for falling asleep', w / 2, h * 0.1 + 36, 17, 0.75, true);
      drawHint('drag the ring, or use the arrow keys — bring each light home', w / 2, h * 0.88, 0.7);
      drawHint('click or press space to begin', w / 2, h * 0.88 + 22, 0.55);
    } else {
      const remaining = state.motes.filter((m) => !m.settled).length;
      if (remaining === 3) drawHint('bring each light to the cradle at the top', w / 2, h * 0.88, 0.6);
      else if (remaining === 2) drawHint('one light home — the night deepens', w / 2, h * 0.88, 0.6);
      else if (remaining === 1) drawHint('one light left — nearly time to rest', w / 2, h * 0.88, 0.6);
    }
  }

  return { draw };
}
