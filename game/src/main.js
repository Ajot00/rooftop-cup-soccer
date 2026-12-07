// main.js — boot, fixed-timestep loop and the state machine (menu / play / goal /
// setpiece / halftime / fulltime). Wires every module into one shared state object G.
import { W, H, PITCH, PHYS, DIFFICULTY, LENGTHS } from './config.js';
import { makeBall, stepBall, kickBall } from './ball.js';
import { makeTeam, stepPlayer, steerPlayer, dribbleContact, nearestPlayer } from './players.js';
import { makeWeather, stepWeather, placePuddles } from './weather.js';
import { makeCrowd, stepCrowd, crowdCheer } from './crowd.js';
import { makeCommentary, say, sayNeutral } from './commentary.js';
import { makeStats, startMatch, stepMatch, resetPositions } from './match.js';
import { stepGoalkeeper, stepOutfieldAI, aiWithBall } from './ai.js';
import { doPass, checkInterception } from './passing.js';
import { makeCharge, startCharge, stepCharge, doShoot } from './shooting.js';
import { bindScoreboard, updateScoreboard } from './scoreboard.js';
import { makeInput, bindInput, moveVector, passTowardPointer } from './input.js';
import { makeAudio, attachAudio, toggleMute } from './audio.js';
import { render } from './render.js';
import { startAttract, exposeMatch } from './demo.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;

const G = {
  frame: 0, phase: 'menu', paused: false,
  ravens: makeTeam('ravens', 1), sharks: makeTeam('sharks', -1),
  ball: makeBall(), weather: makeWeather(), crowd: makeCrowd(),
  commentary: makeCommentary(), stats: makeStats(),
  score: { ravens: 0, sharks: 0 }, minute: 0, halfDone: false,
  matchLength: 90, lengthLabel: '90s', diffKey: 'rooftop',
  attract: false, possession: null, setPiece: null,
  goalScorerText: '', lastGoal: null, lastSetPiece: null,
  charge: makeCharge(), audioState: makeAudio(),
  controlled: null, phaseTimer: 0,
};
G.diff = DIFFICULTY[G.diffKey];
G.diffLabel = G.diff.label;
G.controlled = nearestPlayer(G.ravens, G.ball);
placePuddles(G.weather);
attachAudio(G);

// Verbs the AI and input layers call: one place where a pass or shot happens.
G.pass = (passer, target, through) => {
  if (Math.hypot(G.ball.x - passer.x, G.ball.y - passer.y) > 26) return;
  doPass(G.ball, passer, target, through, G.stats);
  G.audio.kick();
  passer.kickCooldown = 30;
};
G.shoot = (shooter, tx, ty, charge) => {
  if (Math.hypot(G.ball.x - shooter.x, G.ball.y - shooter.y) > 26) return;
  const superShot = G.crowd.roar >= 100 && charge > 0.85;
  doShoot(G.ball, shooter, tx, ty, charge, superShot, G.stats);
  crowdCheer(G.crowd, 6, null); // every shot lifts the crowd a little
  if (superShot) { G.crowd.roar = 20; say(G.commentary, 'super'); }
  G.audio.kick();
  shooter.kickCooldown = 40;
};
G.onAttractStart = () => { startMatch(G); };

const input = makeInput();
const hud = bindScoreboard();
let lastTime = 0, acc = 0, mouseDownAt = 0;
const STEP = 1000 / 60;

function kickOff() {
  G.attract = false;
  startMatch(G);
}

bindInput(input, canvas, G, {
  onEnter: () => {
    if (G.phase === 'menu' || G.phase === 'fulltime') kickOff();
    else if (G.phase === 'play') { /* already playing */ }
  },
  onPause: () => { if (G.phase === 'play') G.paused = !G.paused; },
  onAttract: () => {
    if (G.phase === 'menu' || G.phase === 'fulltime') startAttract(G);
    else { G.attract = !G.attract; }
  },
  onMute: () => { toggleMute(G.audioState); },
  onCycleDiff: () => {
    const keys = Object.keys(DIFFICULTY);
    G.diffKey = keys[(keys.indexOf(G.diffKey) + 1) % keys.length];
    G.diff = DIFFICULTY[G.diffKey]; G.diffLabel = G.diff.label;
  },
  onLength: (s) => {
    if (LENGTHS.includes(s)) { G.matchLength = s; G.lengthLabel = `${s}s`; }
  },
  onPassKey: () => {
    if (G.phase !== 'play' || G.paused) return;
    const p = G.controlled;
    const mates = G.ravens.filter(m => m !== p);
    let best = null, bd = Infinity;
    for (const m of mates) {
      const d = (m.x - p.x) ** 2 + (m.y - p.y) ** 2;
      const ahead = (m.x - p.x) > -20;
      if (ahead && d < bd) { bd = d; best = m; }
    }
    if (best) G.pass(p, best, Math.random() < 0.3);
  },
  onShootKeyDown: () => {
    if (G.phase !== 'play' || G.paused) return;
    startCharge(G.charge, input.mouse.x, input.mouse.y);
  },
  onShootKeyUp: () => {
    if (!G.charge.charging) return;
    const c = G.charge.power;
    G.charge.charging = false;
    if (G.phase !== 'play' || G.paused) return;
    G.shoot(G.controlled, input.mouse.x, input.mouse.y, Math.max(0.25, c));
  },
  onMouseDown: (x, y) => {
    if (G.phase === 'menu') { kickOff(); return; }
    if (G.phase === 'fulltime') { kickOff(); return; }
    if (G.phase !== 'play' || G.paused) return;
    mouseDownAt = performance.now();
    startCharge(G.charge, x, y);
  },
  onMouseUp: (x, y) => {
    if (!G.charge.charging) return;
    const c = G.charge.power;
    const quick = performance.now() - mouseDownAt < 220;
    G.charge.charging = false;
    if (G.phase !== 'play' || G.paused) return;
    // Quick click = pass toward the pointer; a hold = charged shot.
    if (quick) { passTowardPointer(G, x, y); return; }
    G.shoot(G.controlled, x, y, Math.max(0.25, c));
  },
  onClick: (x, y) => {
    // Click is handled in onMouseUp (quick = pass, hold = shoot); nothing here.
  },
});

// Menu buttons (DOM, beside the canvas) — same actions as the keys.
document.getElementById('btn-play').addEventListener('click', kickOff);
document.getElementById('btn-attract').addEventListener('click', () => startAttract(G));
document.getElementById('btn-mute').addEventListener('click', () => toggleMute(G.audioState));

function humanStep() {
  const p = G.controlled;
  const mv = moveVector(input);
  if (mv) {
    const sprint = input.keys.has('sprint');
    const max = (sprint ? PHYS.sprintMax : PHYS.playerMax);
    steerPlayer(p, p.x + mv.x * 60, p.y + mv.y * 60, max);
    p.sprinting = sprint;
  } else {
    p.vx *= 0.8; p.vy *= 0.8;
    p.sprinting = false;
  }
}

function teamStep(team, foes, attackDir, isHumanTeam) {
  const hasBall = G.ball.lastTouch === team.key;
  team.players.forEach((p, i) => {
    if (p.role === 'GK') { stepGoalkeeper(p, G.ball, attackDir, G.diff, G, team.key); return; }
    // The human drives the controlled Raven; in ATTRACT the AI drives everyone,
    // so both teams play the same code and the match stays balanced.
    if (isHumanTeam && !G.attract && p === G.controlled) return;
    stepOutfieldAI(p, i, team, foes, G.ball, hasBall, attackDir, G.diff, G);
  });
  // Whoever has the ball decides: dribble, pass or shoot. The human-controlled
  // Raven is driven by the human instead — unless ATTRACT is on, when the AI
  // drives everyone and this call runs for the controlled player too.
  const carrier = team.players.find(p =>
    (G.attract || p !== G.controlled)
    && Math.hypot(p.x - G.ball.x, p.y - G.ball.y) < 24 && G.ball.z < 14);
  if (carrier && G.ball.lastTouch === team.key) {
    aiWithBall(carrier, team, foes, G.ball, attackDir, G.diff, G);
  }
}

function step() {
  G.frame++;
  stepWeather(G.weather, G.minute);
  stepCrowd(G.crowd);
  if (G.phase === 'menu' || G.paused) return;
  stepMatch(G, 1);
  if (G.phase === 'fulltime') return;
  if (G.phase === 'goal' || G.phase === 'setpiece' || G.phase === 'halftime') {
    stepBall(G.ball, G.weather, G.weather.puddles);
    return;
  }
  // Set-piece taker: after the setup beat, pass or shoot into play.
  if (G.setPiece && G.setPiece.timer > 0) {
    G.setPiece.timer--;
    if (G.setPiece.timer === 0) {
      const sp = G.setPiece;
      const mates = (sp.team === 'ravens' ? G.ravens : G.sharks)
        .filter(m => m !== sp.taker && m.role === 'OUT');
      const target = mates[Math.floor(Math.random() * mates.length)];
      if (sp.kind === 'corner' && Math.random() < 0.4) {
        // Corner swung into the box: aim at the goal mouth, not midfield.
        const atkRight = sp.team === 'ravens';
        const gx = atkRight ? PITCH.x + PITCH.w : PITCH.x;
        G.shoot(sp.taker, gx, PITCH.y + PITCH.h / 2 + (Math.random() - 0.5) * 60, 0.7);
      } else if (target) {
        G.pass(sp.taker, target, sp.kind === 'corner');
      }
      G.setPiece = null;
    }
  }
  // Control: the human drives the controlled Raven; in ATTRACT the AI drives
  // everyone through teamStep below, so both sides play the same code.
  if (!G.attract) humanStep();
  // Switch control to the Raven nearest the ball; possession follows the last touch.
  G.controlled = nearestPlayer(G.ravens, G.ball);
  if (G.ball.lastTouch) G.possession = G.ball.lastTouch;
  // AI for both teams (skips the controlled Raven, driven above).
  teamStep({ key: 'ravens', players: G.ravens }, G.sharks, 1, true);
  teamStep({ key: 'sharks', players: G.sharks }, G.ravens, -1, false);
  // Move everyone, then the ball.
  for (const p of [...G.ravens, ...G.sharks]) stepPlayer(p, p.sprinting);
  // Separation: players never pile on one spot — push overlapping pairs apart
  // so the ball carrier can break out of a scrum instead of getting stuck.
  const allPlayers = [...G.ravens, ...G.sharks];
  for (let i = 0; i < allPlayers.length; i++) {
    for (let j = i + 1; j < allPlayers.length; j++) {
      const a = allPlayers[i], b = allPlayers[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.1 && d < 24) {
        const push = (24 - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
  stepBall(G.ball, G.weather, G.weather.puddles);
  // Dribbling contacts + interceptions.
  for (const p of [...G.ravens, ...G.sharks]) {
    if (dribbleContact(p, G.ball)) {
      if (G.ball.lastTouch !== p.team && Math.hypot(G.ball.vx, G.ball.vy) < 4) {
        G.ball.lastTouch = p.team;
        G.possession = p.team;
      }
    }
  }
  checkInterception(G.ball, G.sharks);
  checkInterception(G.ball, G.ravens);
  // Shot near-miss commentary: fast ball crossing the goal line outside the mouth.
  if (Math.hypot(G.ball.vx, G.ball.vy) > 9 && G.frame % 120 === 0) {
    // (kept light: real near-miss lines fire from the goal-kick path in match.js)
  }
  // Keep the ticker alive during long spells of open play.
  if (G.phase === 'play' && G.frame % 1500 === 0) sayNeutral(G.commentary);
  stepCharge(G.charge);
}

function loop(t) {
  requestAnimationFrame(loop);
  if (!lastTime) lastTime = t;
  acc += Math.min(100, t - lastTime);
  lastTime = t;
  let n = 0;
  while (acc >= STEP && n < 4) { step(); acc -= STEP; n++; }
  render(ctx, G);
  updateScoreboard(hud, G);
  exposeMatch(G);
}

requestAnimationFrame(loop);
