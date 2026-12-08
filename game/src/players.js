// players.js — player movement, kits, dribbling and auto-switching.
// You control the Raven nearest the ball; the rest run on the same AI as the Sharks.
import { PHYS, PITCH, GOAL } from './config.js';
import { BALL_DRAW_R } from './ball.js';
import { paceFactor, stepStamina, drawStaminaBar } from './stamina.js';

// Drawn size: a real kit figure ~2x the old numbered dot (PLAYER_R 11 -> 22).
// Contact distances use the drawn sizes so the ball sits at a player's boots,
// not inside their torso.
export const PLAYER_DRAW_R = 22;

let nextId = 1;

export function makePlayer(team, role, x, y) {
  return {
    id: nextId++, team, role, x, y, vx: 0, vy: 0,
    stamina: 100, sprinting: false, faceX: team === 'ravens' ? 1 : -1, faceY: 0,
    dive: 0, diveX: 0, diveY: 0, kickCooldown: 0, homeX: x, homeY: y,
  };
}

export function makeTeam(teamKey, attackDir) {
  // GK + 4 outfielders, spread across the FULL pitch width so no third of the
  // frame reads empty: full-backs deep and wide, a winger high, a striker
  // furthest up. attackDir: +1 attacks right.
  const gx = attackDir === 1 ? PITCH.x + 26 : PITCH.x + PITCH.w - 26;
  const cy = PITCH.y + PITCH.h / 2;
  const players = [makePlayer(teamKey, 'GK', gx, cy)];
  const spots = [
    [0.20, 0.16], [0.20, 0.84], [0.52, 0.24], [0.88, 0.50],
  ];
  for (const [fx, fy] of spots) {
    const x = attackDir === 1
      ? PITCH.x + PITCH.w * fx
      : PITCH.x + PITCH.w - PITCH.w * fx;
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
// Returns true when this player now controls the ball. Contact distance uses
// the DRAWN sizes (player 22 + ball 18) so the ball is met at the boots.
export function dribbleContact(p, ball) {
  const dx = ball.x - p.x, dy = ball.y - p.y;
  const d = Math.hypot(dx, dy);
  if (d > PLAYER_DRAW_R + BALL_DRAW_R + 2 || ball.z > 14) return false;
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
  const R = PLAYER_DRAW_R;
  // GK wears a different kit colour and the number 1 (dark on a light kit).
  const shirt = p.role === 'GK' ? team.gkKit : team.kit;
  const num = p.role === 'GK' ? '1' : String(p.id % 10 === 0 ? 10 : p.id % 10);
  const numColor = p.role === 'GK' ? '#111827' : '#ffffff';
  // Ground shadow, under the torso whatever way the player faces.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 8, 15, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  // Kit figure, rotated so the head points along the facing direction:
  // boots, shorts, shirt torso with trim, sleeves, head.
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(p.faceY, p.faceX) + Math.PI / 2);
  ctx.fillStyle = '#111827';
  ctx.beginPath(); ctx.ellipse(-7, R - 1, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(7, R - 1, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = team.shorts;
  ctx.fillRect(-11, 8, 22, 11);
  ctx.fillStyle = shirt;
  ctx.fillRect(-13, -9, 26, 19);
  ctx.strokeStyle = team.trim; ctx.lineWidth = 2;
  ctx.strokeRect(-13, -9, 26, 19);
  ctx.fillStyle = shirt;
  ctx.beginPath(); ctx.arc(-14, -2, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(14, -2, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath(); ctx.arc(0, -15, 7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Shirt number, unrotated so it reads at any facing.
  ctx.fillStyle = numColor;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(num, p.x, p.y + 1);
  // Controlled-player ring so you always know who you are.
  if (controlled) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, R + 5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - R - 13);
    ctx.lineTo(p.x - 5, p.y - R - 21);
    ctx.lineTo(p.x + 5, p.y - R - 21);
    ctx.closePath(); ctx.fill();
  }
  // Stamina bar sits below the boots now that the figure is taller.
  if (showBar) {
    ctx.save(); ctx.translate(0, 13); drawStaminaBar(ctx, p); ctx.restore();
  }
}
