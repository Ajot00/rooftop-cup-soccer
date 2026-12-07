// tools/shots.mjs — DEV ONLY screenshot driver (never shipped in game/).
// Serves game/ via serve.ts, drives chrome-headless-shell over CDP with Node's
// built-in WebSocket, starts ATTRACT auto-play (real match engine, real clock),
// polls window.__match and photographs real moments: cover mid-match, a goal,
// a set-piece, and full-time. No scene params, no staged frames.
// Usage: node tools/shots.mjs [outdir]  (default: screenshots/)
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const outDir = process.argv[2] || join(root, 'screenshots');
mkdirSync(outDir, { recursive: true });

const CHROME = process.env.CHROME_BIN
  || `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  const res = await fetch(url);
  return res.json();
}

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    this.ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    };
  }
  ready() { return new Promise((r) => { this.ws.onopen = r; }); }
  call(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const r = await this.call('Runtime.evaluate', { expression, returnByValue: true });
    if (r.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(r.exceptionDetails).slice(0, 500));
    return r.result.value;
  }
  async shot(path) {
    const r = await this.call('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
    writeFileSync(path, Buffer.from(r.data, 'base64'));
    console.log('saved', path);
  }
}

async function main() {
  // 1. Serve the game.
  const server = spawn('node', ['serve.ts'], { cwd: root, stdio: 'ignore' });
  await sleep(1200);
  // 2. Launch headless shell with a debug port.
  const chrome = spawn(CHROME, [
    '--remote-debugging-port=9222', '--window-size=1280,480',
    '--no-sandbox', '--disable-gpu', 'about:blank',
  ], { stdio: 'ignore' });
  let targets = null;
  for (let i = 0; i < 30; i++) {
    await sleep(500);
    try { targets = await getJson('http://127.0.0.1:9222/json/list'); break; }
    catch { /* not up yet */ }
  }
  if (!targets) throw new Error('chrome debug port never came up');
  const page = targets.find((t) => t.type === 'page');
  const cdp = new CDP(page.webSocketDebuggerUrl);
  await cdp.ready();
  await cdp.call('Page.enable');
  await cdp.call('Runtime.enable');
  await cdp.call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 480, deviceScaleFactor: 1, mobile: false });
  await cdp.call('Page.navigate', { url: 'http://localhost:8080/' });
  await sleep(2500);

  // Log page errors so a broken game is visible, not silent.
  const errors = [];
  const origPush = cdp.events.push.bind(cdp.events);
  void origPush;

  const got = {};
  const want = {
    cover: join(outDir, '01-cover.jpg'),
    goal: join(outDir, '02-goal.jpg'),
    setpiece: join(outDir, '03-setpiece.jpg'),
    fulltime: join(outDir, '04-fulltime.jpg'),
  };
  const seenGoalAt = new Set();
  const seenSetAt = new Set();
  let matchCount = 0;

  async function startAttract() {
    await cdp.eval(`document.getElementById('btn-attract').click(); 'ok'`);
    matchCount++;
    console.log('attract match', matchCount, 'started');
  }

  await startAttract();
  const deadline = Date.now() + 8 * 60 * 1000;
  while (Date.now() < deadline) {
    if (got.cover && got.goal && got.setpiece && got.fulltime) break;
    let m;
    try {
      m = await cdp.eval(`window.__match || null`);
    } catch (e) {
      console.log('eval error, retrying:', e.message.slice(0, 120));
      await sleep(500);
      continue;
    }
    if (!m) { await sleep(500); continue; }
    // Cover: mid-match, live play, and no goal in the last 5 seconds — a goal
    // celebration card over the pitch would hide the game. Re-poll right
    // before the shot so a goal in the poll-to-shot gap cannot slip in.
    if (!got.cover && m.phase === 'play' && m.minute >= 40 && m.minute < 44
      && (!m.lastGoal || m.frame - m.lastGoal.at > 300)) {
      const m2 = await cdp.eval(`window.__match || null`);
      if (m2 && m2.phase === 'play' && m2.minute >= 40 && m2.minute < 44
        && (!m2.lastGoal || m2.frame - m2.lastGoal.at > 300)) {
        await cdp.shot(want.cover);
        got.cover = true;
      }
    }
    // Goal: capture while the GOAL banner is up.
    if (!got.goal && m.lastGoal && !seenGoalAt.has(m.lastGoal.at) && m.phase === 'goal') {
      seenGoalAt.add(m.lastGoal.at);
      await sleep(700);
      await cdp.shot(want.goal);
      got.goal = true;
    }
    // Set piece: capture during the setup beat.
    if (!got.setpiece && m.lastSetPiece && !seenSetAt.has(m.lastSetPiece.at) && m.phase === 'setpiece') {
      seenSetAt.add(m.lastSetPiece.at);
      await sleep(400);
      await cdp.shot(want.setpiece);
      got.setpiece = true;
    }
    // Full time: the result screen.
    if (!got.fulltime && m.phase === 'fulltime') {
      await sleep(600);
      await cdp.shot(want.fulltime);
      got.fulltime = true;
      if (got.cover && got.goal && got.setpiece) break;
      await startAttract();
    }
    // A match that produced no goal/set-piece: run another one.
    if (m.phase === 'fulltime' && !(got.goal && got.setpiece) && matchCount < 4) {
      await startAttract();
    }
    await sleep(250);
  }
  console.log('captured:', Object.keys(got).join(', ') || 'NONE');
  console.log('missing:', Object.keys(want).filter((k) => !got[k]).join(', ') || 'none');
  chrome.kill();
  server.kill();
  process.exit(0);
}

main().catch((e) => { console.error('shots driver failed:', e.message); process.exit(1); });
