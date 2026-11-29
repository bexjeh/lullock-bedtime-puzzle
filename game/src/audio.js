// The sound: a very soft low pad that plays underneath the whole session,
// a gentle chime when a light comes home, and a low swell with each breath.
// Everything quiets as the night deepens. Sound starts only after the
// player's first gesture, and never throws when audio is unavailable.
export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    padNodes: null,
    enabled: false,
  };

  function ensure() {
    if (audio.ctx) return true;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      audio.ctx = new Ctx();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0;
      audio.master.connect(audio.ctx.destination);
      audio.enabled = true;
      return true;
    } catch {
      return false;
    }
  }

  /** Begin the pad after a gesture. Safe to call repeatedly. */
  function begin() {
    if (!ensure() || audio.padNodes) return;
    try {
      if (audio.ctx.state === 'suspended') void audio.ctx.resume();
      const padGain = audio.ctx.createGain();
      padGain.gain.value = 0.05;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      // A very slow swell on the filter, so the pad itself breathes almost
      // imperceptibly underneath the session — one rise and fall per 20 s.
      const lfo = audio.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.05;
      const lfoGain = audio.ctx.createGain();
      lfoGain.gain.value = 60;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
      // A warm low chord: root, fifth, and the octave above the root, soft.
      const oscA = audio.ctx.createOscillator();
      oscA.type = 'sine';
      oscA.frequency.value = 110;
      const oscB = audio.ctx.createOscillator();
      oscB.type = 'sine';
      oscB.frequency.value = 164.81;
      const oscC = audio.ctx.createOscillator();
      oscC.type = 'sine';
      oscC.frequency.value = 220;
      const gainC = audio.ctx.createGain();
      gainC.gain.value = 0.4;
      oscA.connect(filter);
      oscB.connect(filter);
      oscC.connect(gainC);
      gainC.connect(filter);
      filter.connect(padGain);
      padGain.connect(audio.master);
      oscA.start();
      oscB.start();
      oscC.start();
      audio.padNodes = { padGain, lfo };
      fadeTo(0.5);
    } catch {
      // Silence is a valid lullaby: the game plays on without sound.
    }
  }

  /** Fade the whole mix toward a level between 0 (silent) and 1 (full). */
  function fadeTo(level) {
    if (!audio.ctx || !audio.master) return;
    try {
      const target = 0.35 * level;
      audio.master.gain.setTargetAtTime(target, audio.ctx.currentTime, 1.2);
    } catch {
      // Ignore: the pad simply keeps its level.
    }
  }

  /**
   * A soft chime, one note per light. Each later light rings a little lower
   * and a little quieter, so the sound itself winds down with the night.
   */
  function chime(lightIndex) {
    if (!ensure()) return;
    try {
      const freq = [523.25, 466.16, 392.0][lightIndex % 3];
      const peak = [0.22, 0.19, 0.15][lightIndex % 3];
      const osc = audio.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = audio.ctx.createGain();
      const now = audio.ctx.currentTime;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peak, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
      osc.connect(gain);
      gain.connect(audio.master);
      osc.start(now);
      osc.stop(now + 3);
    } catch {
      // Ignore: the light still settles, quietly.
    }
  }

  /** A low swell that follows one breath in or out. */
  function breathSwell(rising) {
    if (!ensure()) return;
    try {
      const osc = audio.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 98;
      const gain = audio.ctx.createGain();
      const now = audio.ctx.currentTime;
      const dur = rising ? 4 : 6;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.12, now + dur * 0.7);
      gain.gain.linearRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(audio.master);
      osc.start(now);
      osc.stop(now + dur + 0.1);
    } catch {
      // Ignore: the breath still shows, quietly.
    }
  }

  /** Rest the sound while the tab is hidden; the session waits unheard. */
  function rest() {
    if (!audio.ctx) return;
    try {
      if (audio.ctx.state === 'running') void audio.ctx.suspend();
    } catch {
      // Ignore: the pad simply keeps playing softly.
    }
  }

  /** Wake the sound when the tab returns. */
  function wake() {
    if (!audio.ctx) return;
    try {
      if (audio.ctx.state === 'suspended') void audio.ctx.resume();
    } catch {
      // Ignore: the session continues, quietly for now.
    }
  }

  return { begin, fadeTo, chime, breathSwell, rest, wake };
}
