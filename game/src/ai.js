// ai.js — team brains: support runs, pressing, marking, GK positioning and diving saves.
// The same code drives Sharks, Raven teammates, and both sides in ATTRACT mode.
import { PITCH, GOAL, PHYS, FORMATION, STRIKER_SPOT } from './config.js';
import { steerPlayer } from './players.js';

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// Where an outfielder should stand when their team has the ball: spread out, one
// making a run ahead of the ball. When defending: goal-side of the ball, compact.
export function supportSpot(p, idx, ball, hasBall, attackDir) {
  const base = FORMATION[idx % FORMATION.length];
  const fx = attackDir === 1 ? base.x : 1 - base.x;
  let x = PITCH.x + PITCH.w * fx;
  let y = PITCH.y + PITCH.h * base.y;
  if (hasBall) {
    // One winger stretches wide, the striker pushes past the ball.
    if (idx === 2) x = PITCH.x + PITCH.w * (attackDir === 1 ? 0.82 : 0.18);
    if (idx === 3) { x = ball.x + attackDir * 90; y = ball.y * 0.4 + PITCH.y + PITCH.h * 0.3; }
  } else {
    // Goal-side: between ball and own goal, shifted toward the ball's lane,
    // spread across the width so defenders never pile on one spot.
    const ownGoalX = attackDir === 1 ? PITCH.x : PITCH.x + PITCH.w;
    x = ownGoalX + (ball.x - ownGoalX) * 0.45;
    const lane = PITCH.y + PITCH.h * (0.15 + 0.7 * (idx / 3));
    y = lane * 0.55 + ball.y * 0.45;
    y = clamp(y, PITCH.y + 24, PITCH.y + PITCH.h - 24);
  }
  return { x, y };
}

// Opponent pressing: the two nearest outfielders chase the ball carrier, the rest
// drop goal-side and mark the nearest Raven. Returns true when this player presses.
export function pressTarget(p, players, ball, teamKey, diff) {
  const sorted = [...players].sort((a, b) =>
    ((a.x - ball.x) ** 2 + (a.y - ball.y) ** 2) - ((b.x - ball.x) ** 2 + (b.y - ball.y) ** 2));
  const rank = sorted.indexOf(p);
  const pressCount = diff.press > 1.1 ? 3 : 2;
  if (rank < pressCount) return { x: ball.x, y: ball.y, press: true };
  return null;
}

// Goalkeeper: hold the line a few steps out, track the ball's lane, and dive when a
// fast shot is heading for the goal. Dive is a burst toward the ball's line.
export function stepGoalkeeper(gk, ball, attackDir, diff, state, teamKey) {
  const goalX = attackDir === 1 ? PITCH.x : PITCH.x + PITCH.w;
  const lineX = goalX + (attackDir === 1 ? 16 : -16);
  const targetY = PITCH.y + PITCH.h / 2 + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.42;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const headingGoal = attackDir === 1 ? ball.vx < -4 : ball.vx > 4;
  const nearGoal = attackDir === 1
    ? ball.x < PITCH.x + PITCH.w * 0.45 : ball.x > PITCH.x + PITCH.w * 0.55;
  if (gk.dive <= 0 && ballSpeed > 7.5 && headingGoal && nearGoal && ball.z < 26) {
    // Reflex check: better GKs dive more often. A dive that misses is a goal.
    if (Math.random() < 0.55 * diff.gk) {
      gk.dive = 14;
      gk.diveX = (attackDir === 1 ? 1 : -1) * 1.4;
      gk.diveY = clamp((ball.y - gk.y) * 0.22, -4.5, 4.5);
      state.stats.saves[teamKey]++;
    }
  }
  if (gk.dive <= 0) steerPlayer(gk, lineX, clamp(targetY, PITCH.y + 60, PITCH.y + PITCH.h - 60), PHYS.gkMax);
}

// One AI step for a single outfielder. controlled is the human player (skip it).
export function stepOutfieldAI(p, idx, team, foes, ball, hasBall, attackDir, diff, state) {
  if (p.role === 'GK') return;
  const dBall = Math.hypot(p.x - ball.x, p.y - ball.y);
  // The ball carrier dribbles upfield: aim at a point just beyond the ball toward
  // the goal, so the carrier stays behind the ball and pushes it forward instead
  // of drifting back to a formation spot and stalling the attack.
  if (dBall < 24 && ball.lastTouch === team.key) {
    const goalX = attackDir === 1 ? PITCH.x + PITCH.w : PITCH.x;
    const goalY = PITCH.y + PITCH.h / 2;
    const gx = goalX - ball.x, gy = goalY - ball.y;
    const gd = Math.hypot(gx, gy) || 1;
    const foe = foes.reduce((a, b) =>
      Math.hypot(a.x - p.x, a.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? a : b);
    const veer = Math.hypot(foe.x - p.x, foe.y - p.y) < 50 ? (p.y < foe.y ? -70 : 70) : 0;
    steerPlayer(p, ball.x + (gx / gd) * 30, ball.y + (gy / gd) * 30 + veer, PHYS.playerMax * diff.aiSpeed);
    return;
  }
  const press = pressTarget(p, team.players, ball, team.key, diff);
  if (press) {
    steerPlayer(p, press.x, press.y, PHYS.playerMax * diff.aiSpeed);
    return;
  }
  const spot = supportSpot(p, idx, ball, hasBall, attackDir);
  steerPlayer(p, spot.x, spot.y, PHYS.playerMax * 0.85 * diff.aiSpeed);
}

// When the AI has the ball: dribble upfield, pass to the team-mate with the most
// space (preferring one ahead, through a clear lane), or shoot from range.
// Called on a cooldown so the AI does not shoot every frame.
export function aiWithBall(p, team, foes, ball, attackDir, diff, state) {
  const goalX = attackDir === 1 ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = PITCH.y + PITCH.h / 2;
  const distGoal = Math.hypot(goalX - ball.x, goalY - ball.y);
  const nearestFoe = Math.min(...foes.map(f => Math.hypot(f.x - ball.x, f.y - ball.y)));
  if (p.kickCooldown > 0) return;
  // Shoot when close, or from distance when a lane is open.
  if (distGoal < 320 || (distGoal < 420 && nearestFoe > 70 && Math.random() < 0.03)) {
    state.shoot(p, goalX, goalY + (Math.random() - 0.5) * diff.aiShotErr * 2, 0.55 + Math.random() * 0.4);
    p.kickCooldown = 50;
    return;
  }
  // Pass when pressed, or to a team-mate ahead in space. Pick the mate whose
  // nearest opponent is farthest away, breaking ties toward the one furthest ahead.
  if (nearestFoe < 46 || Math.random() < 0.004) {
    const mates = team.players.filter(m => m !== p && m.role === 'OUT');
    let best = null, bestScore = -Infinity;
    for (const m of mates) {
      const foeDist = Math.min(...foes.map(f => Math.hypot(f.x - m.x, f.y - m.y)));
      const ahead = (m.x - ball.x) * attackDir;
      // Lane check: no foe within 26px of the pass line.
      let blocked = false;
      for (const f of foes) {
        const t = Math.max(0, Math.min(1, ((f.x - ball.x) * (m.x - ball.x) + (f.y - ball.y) * (m.y - ball.y)) / (((m.x - ball.x) ** 2 + (m.y - ball.y) ** 2) || 1)));
        const px = ball.x + (m.x - ball.x) * t, py = ball.y + (m.y - ball.y) * t;
        if (Math.hypot(f.x - px, f.y - py) < 26) { blocked = true; break; }
      }
      const score = foeDist + Math.max(0, ahead) * 0.4 - (blocked ? 120 : 0);
      if (score > bestScore) { bestScore = score; best = m; }
    }
    if (best) {
      state.pass(p, best, Math.random() < 0.35);
      p.kickCooldown = 45;
    }
  }
}
