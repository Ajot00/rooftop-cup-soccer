// passing.js — ground passes and through-balls. A pass travels: the ball is kicked
// toward a team-mate (or the space ahead of them) and the receiver is whoever it reaches.
import { PHYS } from './config.js';
import { kickBall } from './ball.js';

// Best team-mate in the direction of (dx, dy): ahead of the passer, closest to the line.
export function bestPassTarget(passer, mates, dx, dy) {
  let best = null, bestScore = -Infinity;
  for (const m of mates) {
    if (m === passer || m.role === 'GK') continue;
    const mx = m.x - passer.x, my = m.y - passer.y;
    const d = Math.hypot(mx, my);
    if (d < 20) continue;
    const dot = (mx * dx + my * dy) / (d * (Math.hypot(dx, dy) || 1));
    if (dot < 0.25) continue; // must be roughly in the chosen direction
    const score = dot * 2 - d / 400;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

// Ground pass to a team-mate's feet. Through-ball leads the runner instead.
export function doPass(ball, passer, target, through, stats) {
  const tx = through ? target.x + target.vx * 14 + (target.x - passer.x) * 0.25
    : target.x;
  const ty = through ? target.y + target.vy * 14 + (target.y - passer.y) * 0.25
    : target.y;
  const dist = Math.hypot(tx - ball.x, ty - ball.y);
  const power = through ? PHYS.throughSpeed : Math.min(PHYS.passSpeed, 4.5 + dist * 0.012);
  kickBall(ball, tx, ty, power, 0, passer.team);
  stats.passes[passer.team]++;
  return { target, through };
}

// A defender within the ball's path can intercept: if the ball passes close to a
// foe while rolling, the foe kills its speed and takes control.
export function checkInterception(ball, foes) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 2.5) return null;
  for (const f of foes) {
    const d = Math.hypot(f.x - ball.x, f.y - ball.y);
    if (d < 13) {
      ball.vx *= 0.15; ball.vy *= 0.15;
      ball.lastTouch = f.team;
      return f;
    }
  }
  return null;
}

// Pass-option arrows drawn during set pieces and while the ball is at a Raven's feet:
// short white arrows toward the two best team-mates, so the move is readable.
export function drawPassOptions(ctx, passer, mates) {
  const opts = mates.filter(m => m !== passer && m.role === 'OUT')
    .sort((a, b) => ((a.x - passer.x) ** 2 + (a.y - passer.y) ** 2)
      - ((b.x - passer.x) ** 2 + (b.y - passer.y) ** 2))
    .slice(0, 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  for (const m of opts) {
    const dx = m.x - passer.x, dy = m.y - passer.y;
    const d = Math.hypot(dx, dy) || 1;
    const ex = passer.x + (dx / d) * (d - 18), ey = passer.y + (dy / d) * (d - 18);
    ctx.beginPath(); ctx.moveTo(passer.x, passer.y); ctx.lineTo(ex, ey); ctx.stroke();
    const ang = Math.atan2(dy, dx);
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - Math.cos(ang - 0.45) * 9, ey - Math.sin(ang - 0.45) * 9);
    ctx.lineTo(ex - Math.cos(ang + 0.45) * 9, ey - Math.sin(ang + 0.45) * 9);
    ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
  }
}
