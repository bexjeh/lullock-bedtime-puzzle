// Lullock's local screenshot + playtest tool (dev only, not part of the entry).
// Serves game/ on localhost, drives headless Chromium over CDP, and:
//   node tools/shots.mjs --shots   take the screenshots listed in shots.json
//   node tools/shots.mjs --play    play the real game end to end and report
// Screenshots are 1280x800 JPEGs (long side 1280, short side 800, under 256 KiB).
// A capture over the 256 KiB cap fails loudly here, so a bad shot never
// reaches the dossier.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const CHROME = '/opt/meta-chromium/chrome';
const PORT = 9333;
const GAME_PORT = 8901;
const REPO = new URL('..', import.meta.url).pathname;
const SHOT_MAX_BYTES = 262144;

// This Chromium build refuses to start without a Hatch WebGL domain policy:
// a file plus its SHA-256. A local game needs no WebGL origins, so the
// all-origins policy is the honest minimal one for screenshots.
const POLICY_PATH = '/tmp/webgl-policy.txt';
writeFileSync(POLICY_PATH, 'hatch-webgl-all-origins-v1\n');
const POLICY_SHA = createHash('sha256').update('hatch-webgl-all-origins-v1\n').digest('hex');

const mode = process.argv[2] === '--play' ? 'play' : 'shots';

function parseArgs() {
  return { mode };
}

async function getWsUrl() {
  for (let i = 0; i < 150; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      const j = await res.json();
      return j.webSocketDebuggerUrl;
    } catch {
      await sleep(200);
    }
  }
  throw new Error('chromium did not open its debugging port');
}

function cdp(ws) {
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id !== undefined && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) reject(new Error(JSON.stringify(m.error)));
      else resolve(m.result);
    }
  };
  return {
    send(method, params = {}, sessionId) {
      return new Promise((resolve, reject) => {
        const mid = ++id;
        pending.set(mid, { resolve, reject });
        const msg = { id: mid, method, params };
        if (sessionId) msg.sessionId = sessionId;
        ws.send(JSON.stringify(msg));
      });
    },
  };
}

async function main() {
  parseArgs();
  // Screenshots and playtests run over file:// (with --allow-file-access-from-
  // files for the ES modules): this Chromium blocks HTTP navigations to the
  // local server from a public page (ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS).
  const chrome = spawn(CHROME, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
    '--allow-file-access-from-files',
    `--hatch-webgl-allowed-domains-file=${POLICY_PATH}`,
    `--hatch-webgl-allowed-domains-sha256=${POLICY_SHA}`,
    `--remote-debugging-port=${PORT}`, '--window-size=1280,800', 'about:blank',
  ], { stdio: 'ignore' });

  let exitCode = 0;
  try {
    console.log('waiting for chrome debug port…');
    const wsUrl = await getWsUrl();
    console.log('debug port open');
    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = (ev) => rej(new Error(`websocket error: ${ev.message || 'no message'}`)); });
    console.log('websocket open');
    const c = cdp(ws);
    const gameUrl = (query) => `file://${REPO}game/index.html${query}`;
    const shots = mode === 'shots'
      ? JSON.parse(readFileSync(`${REPO}shots.json`, 'utf-8'))
      : null;
    const firstUrl = mode === 'shots' ? gameUrl(shots[0].query) : gameUrl('?seed=7');
    // Open the target directly on the game URL: navigating here from
    // about:blank is blocked by Chrome's local-network access checks.
    const { targetId } = await c.send('Target.createTarget', { url: firstUrl });
    const { sessionId } = await c.send('Target.attachToTarget', { targetId, flatten: true });
    const s = { send(method, params = {}) { return c.send(method, params, sessionId); } };
    const errors = [];
    ws.addEventListener('message', (ev) => {
      try {
        const m = JSON.parse(ev.data);
        if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text);
        if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
          errors.push(m.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
        }
      } catch { /* ignore parse noise */ }
    });
    await s.send('Page.enable');
    await s.send('Runtime.enable');
    await s.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

    const evalJs = async (expr) => {
      const r = await s.send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.text || r.exceptionDetails.exception?.description || 'evaluate failed');
      return r.result.value;
    };
    const navigate = async (url) => {
      await s.send('Page.navigate', { url });
      await sleep(1200);
    };
    const waitFor = async (expr, timeoutSec, label) => {
      const deadline = Date.now() + timeoutSec * 1000;
      while (Date.now() < deadline) {
        try {
          if (await evalJs(expr)) return true;
        } catch { /* not ready yet */ }
        await sleep(500);
      }
      throw new Error(`timeout waiting for ${label}`);
    };
    const mouse = async (type, x, y) => {
      await s.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    };

    if (mode === 'shots') {
      for (let i = 0; i < shots.length; i += 1) {
        const shot = shots[i];
        if (i > 0) {
          await navigate(gameUrl(shot.query));
        } else {
          await sleep(1200);
        }
        await waitFor('window.__shotReady === true', 20, `${shot.name} ready`);
        const snap = await s.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
        const buf = Buffer.from(snap.data, 'base64');
        if (buf.length > SHOT_MAX_BYTES) {
          throw new Error(`${shot.name} is ${buf.length} bytes, over the 256 KiB cap — retake it darker or simpler`);
        }
        writeFileSync(`${REPO}screenshots/${shot.name}`, buf);
        console.log(`${shot.name}: ${buf.length} bytes`);
      }
      console.log('js errors:', errors.length ? errors : 'none');
    } else {
      // Playtest: the real game, driven by real input, then fast-forwarded
      // through the remaining lights to check the breathing cue and the end.
      await waitFor('typeof window.__lullock !== "undefined"', 20, 'game to boot');
      await sleep(1500);
      console.log('screen at load:', await evalJs('window.__lullock.screen()'));
      // Click the canvas to begin.
      await mouse('mousePressed', 640, 400);
      await mouse('mouseReleased', 640, 400);
      await sleep(1000);
      console.log('screen after click:', await evalJs('window.__lullock.screen()'));
      // Drag smoke test: sweep the pointer in an arc around the ring centre
      // (640, 448) and check the ring actually follows the hand.
      const angleBefore = await evalJs('window.__lullock.state.angleDeg');
      await mouse('mousePressed', 640, 248);
      for (const [x, y] of [[740, 276], [810, 348], [840, 448], [810, 548], [740, 620], [640, 648]]) {
        await s.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, button: 'left', clickCount: 1 });
        await sleep(150);
      }
      await mouse('mouseReleased', 640, 648);
      await sleep(2500);
      const angleAfter = await evalJs('window.__lullock.state.angleDeg');
      const turned = ((angleAfter - angleBefore + 540) % 360) - 180;
      console.log(`drag test: ring turned ${turned.toFixed(1)} degrees (before ${angleBefore.toFixed(1)}, after ${angleAfter.toFixed(1)})`);
      if (Math.abs(turned) < 1) throw new Error('drag did not turn the ring');
      // Settle all three lights the way a player would: hold the arrow key
      // that turns the ring the short way round, and let go when the next
      // light draws near the cradle, so the ring eases to a stop and it settles.
      const gapExpr = `(() => {
        const st = window.__lullock.state;
        const next = st.motes.find((m) => !m.settled);
        if (!next) return null;
        const world = (next.angleDeg + st.angleDeg + 360) % 360;
        let gap = (270 - world + 360) % 360;
        if (gap > 180) gap -= 360;
        return gap;
      })()`;
      const keyCode = (key) => (key === 'ArrowRight' ? 39 : 37);
      for (let settled = 0; settled < 3; settled += 1) {
        let holding = null;
        const deadline = Date.now() + 90000;
        let released = false;
        while (Date.now() < deadline) {
          const gap = await evalJs(gapExpr);
          if (gap === null) { released = true; break; }
          if (Math.abs(gap) < 12) {
            if (holding) {
              await s.send('Input.dispatchKeyEvent', { type: 'keyUp', key: holding, code: holding, windowsVirtualKeyCode: keyCode(holding) });
              holding = null;
            }
            released = true;
            console.log(`light ${settled + 1}: released the key ${gap.toFixed(1)} degrees from the cradle`);
            break;
          }
          const want = gap > 0 ? 'ArrowRight' : 'ArrowLeft';
          if (holding !== want) {
            if (holding) await s.send('Input.dispatchKeyEvent', { type: 'keyUp', key: holding, code: holding, windowsVirtualKeyCode: keyCode(holding) });
            await s.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: want, code: want, windowsVirtualKeyCode: keyCode(want) });
            holding = want;
          }
          await sleep(300);
        }
        if (holding) await s.send('Input.dispatchKeyEvent', { type: 'keyUp', key: holding, code: holding, windowsVirtualKeyCode: keyCode(holding) });
        if (!released) throw new Error(`light ${settled + 1} never drew near the cradle`);
        await waitFor(`window.__lullock.state.settledCount >= ${settled + 1}`, 30, `light ${settled + 1} to settle`);
        console.log(`light ${settled + 1} settled; settledCount:`, await evalJs('window.__lullock.state.settledCount'));
      }
      await waitFor('window.__lullock.screen() === "breath"', 60, 'breathing cue');
      console.log('breathing cue reached; breath part:', await evalJs('window.__lullock.state.breath.part'));
      await waitFor('window.__lullock.screen() === "end"', 60, 'good night');
      console.log('end screen reached: PASS');
      console.log('js errors:', errors.length ? errors : 'none');
    }
    await c.send('Target.closeTarget', { targetId });
    ws.close();
  } catch (e) {
    console.error('ERROR:', e && e.stack ? e.stack : e);
    exitCode = 1;
  } finally {
    chrome.kill();
    process.exit(exitCode);
  }
}

main();
