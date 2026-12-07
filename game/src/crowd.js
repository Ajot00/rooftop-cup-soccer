// crowd.js — the rooftop crowd: dots in the stands that jump on goals, a roar meter
// that fills with every shot on target and every save, and a ROAR banner when the
// ball crosses the line. A full meter charges your super shot.
import { PITCH } from './config.js';

export function makeCrowd() {
  const dots = [];
  // Two stands: a strip above the pitch frame and one below it.
  for (let i = 0; i < 260; i++) {
    dots.push({
      x: 60 + Math.random() * 1160,
      y: Math.random() < 0.5 ? 62 + Math.random() * 14 : 446 + Math.random() * 22,
      c: ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e5e7eb'][i % 6],
      jump: 0, phase: Math.random() * Math.PI * 2,
    });
  }
  return { dots, roar: 35, banner: 0, bannerText: '', excitement: 0 };
}

export function crowdCheer(crowd, amount, text) {
  crowd.roar = Math.min(100, crowd.roar + amount);
  crowd.excitement = 1;
  if (text) { crowd.banner = 150; crowd.bannerText = text; }
  for (const d of crowd.dots) d.jump = 10 + Math.random() * 14;
}

export function stepCrowd(crowd) {
  crowd.roar = Math.max(8, crowd.roar - 0.02);
  crowd.excitement = Math.max(0, crowd.excitement - 0.01);
  if (crowd.banner > 0) crowd.banner--;
  for (const d of crowd.dots) {
    if (d.jump > 0) d.jump *= 0.9;
  }
}

export function drawCrowd(ctx, crowd, t) {
  for (const d of crowd.dots) {
    const bounce = d.jump > 0.5 ? -Math.abs(Math.sin(t / 90 + d.phase)) * d.jump * 0.5 : 0;
    ctx.fillStyle = d.c;
    ctx.beginPath(); ctx.arc(d.x, d.y + bounce, 2.6, 0, Math.PI * 2); ctx.fill();
  }
}

// ROAR banner: big centred text that erupts over the pitch on a goal.
export function drawRoarBanner(ctx, crowd) {
  if (crowd.banner <= 0) return;
  const a = Math.min(1, crowd.banner / 40);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(10,10,20,0.72)';
  const w = 560, h = 64;
  ctx.fillRect(640 - w / 2, 190 - h / 2, w, h);
  ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
  ctx.strokeRect(640 - w / 2, 190 - h / 2, w, h);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(crowd.bannerText, 640, 192);
  ctx.restore();
}
