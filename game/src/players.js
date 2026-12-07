// players.js — player movement, kits, dribbling and auto-switching.
// You control the Raven nearest the ball; the rest run on the same AI as the Sharks.
import { PLAYER_R, BALL_R, PHYS, PITCH, GOAL } from './config.js';
import { paceFactor, stepStamina, drawStaminaBar } from './stamina.js';

let nextId = 1;

export function makePlayer(team, role, x, y) {
  return {
    id: nextId++, team, role, x, y, vx: 0, vy: 0,
    stamina: 100, sprinting: false, faceX: team === 'ravens' ? 1 : -1, faceY: 0,
    dive: 0, diveX: 0, diveY: 0, kickCooldown: 0, homeX: x, homeY: y,
  };
}

export function makeTeam(teamKey, attackDir) {
  // GK + 4 outfielders, lined up on their own half. attackDir: +1 attacks right.
  const gx = attackDir === 1 ? PITCH.x + 26 : PITCH.x + PITCH.w - 26;
  const cy = PITCH.y + PITCH.h / 2;
  const players = [makePlayer(teamKey, 'GK', gx, cy)];
  const spots = [
    [0.30, 0.20], [0.30, 0.80], [0.55, 0.28], [0.55, 0.72],
  ];
  for (const [fx, fy] of spots) {
    const x = attackDir === 1
      ? PITCH.x + PITCH.w * fx * 0.85 + 30
      : PITCH.x + PITCH.w - PITCH.w * fx * 0.85 - 30;
    players.push(makePlayer(teamKey, 'OUT', x, PITCH.y + PITCH.h * fy));
  }
  return players;
}

// Steer a player toward (tx, ty) at up to maxSpeed, with acceleration and drag.
export function steerPlayer(p, tx, ty, maxSpeed) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 3) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const sp = Math.min(maxSpeed, d * 0.12);
  p.vx += (dx / d) * PHYS.playerAccel * paceFactor(p);
  p.vy += (dy / d) * PHYS.playerAccel * paceFactor(p);
  const s = Math.hypot(p.vx, p.vy);
  if (s > sp) { p.vx = (p.vx / s) * sp; p.vy = (p.vy / s) * sp; }
  if (s > 0.3) { p.faceX = p.vx / s; p.faceY = p.vy / s; }
}

export function stepPlayer(p, sprinting) {
  p.sprinting = sprinting && p.stamina > 0;
  stepStamina(p, p.sprinting);
  // Diving GKs get a burst in their dive direction, then recover.
  if (p.dive > 0) {
    p.x += p.diveX; p.y += p.diveY; p.dive--;
  } else {
    p.x += p.vx; p.y += p.vy;
  }
  p.vx *= 0.86; p.vy *= 0.86;
  // Keep players on the pitch (GKs may step a little into the goal mouth).
  const m = 14;
  p.x = Math.max(PITCH.x - GOAL.depth + 4, Math.min(PITCH.x + PITCH.w + GOAL.depth - 4, p.x));
  p.y = Math.max(PITCH.y + m, Math.min(PITCH.y + PITCH.h - m, p.y));
  if (p.kickCooldown > 0) p.kickCooldown--;
}

// Ball contact: a player running into the ball nudges it ahead (dribbling).
// Returns true when this player now controls the ball.
export function dribbleContact(p, ball) {
  const dx = ball.x - p.x, dy = ball.y - p.y;
  const d = Math.hypot(dx, dy);
  if (d > PLAYER_R + BALL_R + 2 || ball.z > 14) return false;
  if (d < 1) return true;
  const push = PHYS.dribblePush * (0.5 + Math.hypot(p.vx, p.vy) / 4);
  ball.vx += (dx / d) * push * 0.4;
  ball.vy += (dy / d) * push * 0.4;
  // Keep the ball glued ahead of a dribbling player instead of rolling away.
  const bs = Math.hypot(ball.vx, ball.vy);
  if (bs > 3.2) { ball.vx = (ball.vx / bs) * 3.2; ball.vy = (ball.vy / bs) * 3.2; }
  return true;
}

// The controlled Raven is always the one nearest the ball (auto-switch).
export function nearestPlayer(players, ball) {
  let best = players[0], bd = Infinity;
  for (const p of players) {
    const d = (p.x - ball.x) ** 2 + (p.y - ball.y) ** 2;
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

export function drawPlayer(ctx, p, team, controlled, showBar) {
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 9, 10, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  // Body: kit circle with trim ring, shorts wedge, number.
  ctx.fillStyle = team.kit;
  ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = team.trim; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = team.shorts;
  ctx.beginPath(); ctx.arc(p.x, p.y + 5, 7, 0.15 * Math.PI, 0.85 * Math.PI); ctx.fill();
  // Head.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath(); ctx.arc(p.x, p.y - 3, 4.6, 0, Math.PI * 2); ctx.fill();
  // Direction tick: where the player faces.
  ctx.strokeStyle = team.trim; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.faceX * 13, p.y + p.faceY * 13);
  ctx.stroke();
  // Shirt number, big enough to read at full size.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.id % 10 === 0 ? 10 : p.id % 10), p.x, p.y + 1);
  // GK wears a different kit colour.
  if (p.role === 'GK') {
    ctx.fillStyle = team.gkKit;
    ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER_R - 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.fillText('1', p.x, p.y + 1);
  }
  // Controlled-player ring so you always know who you are.
  if (controlled) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, PLAYER_R + 5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER_R - 13);
    ctx.lineTo(p.x - 5, p.y - PLAYER_R - 21);
    ctx.lineTo(p.x + 5, p.y - PLAYER_R - 21);
    ctx.closePath(); ctx.fill();
  }
  if (showBar) drawStaminaBar(ctx, p);
}
