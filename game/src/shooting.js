// shooting.js — charged shots. Hold to charge (the bar fills, the shot gets faster
// and higher), release to shoot toward the pointer or the goal. A full roar meter
// turns a charged shot into a SUPER SHOT: faster, higher, and it bends the net.
import { PHYS } from './config.js';
import { kickBall } from './ball.js';

export const CHARGE_TIME = 48; // steps (0.8s) to full charge

export function makeCharge() { return { charging: false, power: 0, x: 0, y: 0 }; }

export function startCharge(charge, x, y) {
  charge.charging = true; charge.power = 0; charge.x = x; charge.y = y;
}

export function stepCharge(charge) {
  if (charge.charging && charge.power < 1) charge.power += 1 / CHARGE_TIME;
}

// Release a shot. charge 0..1 scales speed and rise; super adds both and a roar spike.
export function doShoot(ball, shooter, tx, ty, charge, superShot, stats) {
  const power = PHYS.shotBase + charge * (PHYS.shotMax - PHYS.shotBase)
    + (superShot ? 3.5 : 0);
  const rise = charge * 5.5 + (superShot ? 3 : 0);
  kickBall(ball, tx, ty, power, rise, shooter.team);
  stats.shots[shooter.team]++;
  return { power, rise, super: superShot };
}

export function drawChargeBar(ctx, shooter, charge, superReady) {
  if (!charge.charging) return;
  const w = 54, h = 8;
  const x = shooter.x - w / 2, y = shooter.y - 26;
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  const frac = charge.power;
  ctx.fillStyle = superReady ? '#facc15' : frac > 0.66 ? '#ef4444' : frac > 0.33 ? '#fb923c' : '#4ade80';
  ctx.fillRect(x, y, w * frac, h);
  if (superReady && frac > 0.9) {
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SUPER SHOT!', shooter.x, y - 6);
  }
}
