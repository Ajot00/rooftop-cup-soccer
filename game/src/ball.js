// ball.js — ball physics: rolls with friction, drags in puddles, bends in wind,
// rises on charged shots (z height + shadow), leaves a trail so a pass reads at speed.
import { BALL_R, PITCH, PHYS } from './config.js';

export function makeBall() {
  return {
    x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2,
    vx: 0, vy: 0, z: 0, vz: 0, spin: 0,
    trail: [], lastTouch: null, rolling: false,
  };
}

export function ballInPuddle(ball, puddles) {
  for (const p of puddles) {
    const dx = ball.x - p.x, dy = ball.y - p.y;
    if (dx * dx + dy * dy < p.r * p.r) return true;
  }
  return false;
}

// One fixed step. wind is {x, y, strength}; puddles slow the ball, rain slicks it.
export function stepBall(ball, weather, puddles) {
  const speed = Math.hypot(ball.vx, ball.vy);
  let friction = PHYS.ballFriction + weather.rain * 0.004;
  if (ballInPuddle(ball, puddles)) friction = PHYS.puddleDrag;
  ball.vx *= friction; ball.vy *= friction;
  // Wind bends long balls: only matters while the ball is moving fast.
  if (speed > 5 && weather.gust > 0.2) {
    ball.vx += weather.gustX * 0.03 * weather.gust;
    ball.vy += weather.gustY * 0.03 * weather.gust;
  }
  ball.x += ball.vx; ball.y += ball.vy;
  // Rising shot: z is height, gravity pulls it back down.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz; ball.vz -= 0.45;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }
  if (speed < 0.08 && ball.z === 0) { ball.vx = 0; ball.vy = 0; }
  ball.rolling = speed > 0.4;
  ball.trail.unshift({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 18) ball.trail.pop();
  ball.spin += speed * 0.02;
}

export function kickBall(ball, tx, ty, power, rise, team) {
  const dx = tx - ball.x, dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * power; ball.vy = (dy / d) * power;
  ball.vz = rise; ball.lastTouch = team;
  ball.trail.length = 0;
}

export function drawBall(ctx, ball) {
  // Shadow sits on the ground; the ball floats above it while a shot rises.
  const shadowScale = Math.max(0.45, 1 - ball.z / 90);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, BALL_R * shadowScale + 2, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Motion trail: fading white dots behind a fast ball so it reads at speed.
  for (let i = 0; i < ball.trail.length; i++) {
    const t = ball.trail[i];
    const a = 0.5 * (1 - i / ball.trail.length);
    if (a <= 0.02) continue;
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.beginPath(); ctx.arc(t.x, t.y - t.z, BALL_R * 0.7, 0, Math.PI * 2); ctx.fill();
  }
  const by = ball.y - ball.z;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(ball.x, by, BALL_R, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#111827'; ctx.lineWidth = 1.5; ctx.stroke();
  // Classic pentagon patches, rotated by spin so rolling is visible.
  ctx.fillStyle = '#111827';
  ctx.beginPath(); ctx.arc(ball.x, by, 2.6, 0, Math.PI * 2); ctx.fill();
  for (let k = 0; k < 3; k++) {
    const a = ball.spin + (k * Math.PI * 2) / 3;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 5, by + Math.sin(a) * 5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}
