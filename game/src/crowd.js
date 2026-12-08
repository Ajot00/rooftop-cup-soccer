// crowd.js — the rooftop crowd: little fans in the stands that jump with arms
// up on goals, a roar meter that fills with every shot on target and every
// save, and a ROAR banner when the ball crosses the line. A full meter charges
// your super shot.
//
// Placement matters: the DOM HUD covers the top 72px and bottom 40px of the
// frame, so the old strips (y 62-76 / 446-468) sat underneath it and were
// invisible. The stands now live where the canvas actually shows: packed
// rows behind each goal, plus one row of heads peeking over the far touchline
// just below the HUD.
import { PITCH } from './config.js';

export function makeCrowd() {
  const dots = [];
  const cols = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e5e7eb'];
  let i = 0;
  const push = (x, y, zone) => dots.push({
    x, y, c: cols[i++ % cols.length],
    jump: 0, phase: Math.random() * Math.PI * 2, zone,
  });
  // Left stand: 3 columns behind the left goal (net ends at x = 54; the
  // floodlight pole stands at x = 44, so columns stop at 40).
  for (let r = 0; r < 22; r++) {
    const y = 100 + r * 15 + (Math.random() * 4 - 2);
    for (const x of [10, 25, 40]) push(x + (Math.random() * 4 - 2), y, 'side');
  }
  // Right stand: 3 columns behind the right goal (net starts at x = 1226;
  // floodlight pole at x = 1236, so columns start at 1242).
  for (let r = 0; r < 22; r++) {
    const y = 100 + r * 15 + (Math.random() * 4 - 2);
    for (const x of [1242, 1256, 1270]) push(x + (Math.random() * 4 - 2), y, 'side');
  }
  // Far-touchline heads: one row just below the HUD, above the pitch.
  for (let k = 0; k < 46; k++) {
    push(90 + k * 24 + (Math.random() * 6 - 3), 78, 'top');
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
    const excited = d.jump > 0.5;
    if (d.zone === 'top') {
      // Head + shoulders peeking over the far touchline, below the HUD.
      // No vertical bounce here: rising would slide under the HUD.
      ctx.fillStyle = d.c;
      ctx.beginPath(); ctx.arc(d.x, d.y - 2, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(d.x - 4.5, d.y + 1, 9, 5);
      if (excited) {
        // Arms thrown up (short, so they stay below the HUD).
        ctx.strokeStyle = d.c; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(d.x - 4, d.y + 2); ctx.lineTo(d.x - 7, d.y - 5);
        ctx.moveTo(d.x + 4, d.y + 2); ctx.lineTo(d.x + 7, d.y - 5);
        ctx.stroke();
      }
      continue;
    }
    // Side stands: a little fan — head + body — jumping with arms up on goals.
    const bounce = excited ? -Math.abs(Math.sin(t / 90 + d.phase)) * d.jump * 0.5 : 0;
    const y = d.y + bounce;
    ctx.fillStyle = d.c;
    ctx.beginPath(); ctx.arc(d.x, y - 6, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(d.x - 3.5, y - 3, 7, 9);
    if (excited) {
      ctx.strokeStyle = d.c; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(d.x - 3, y - 2); ctx.lineTo(d.x - 7, y - 10);
      ctx.moveTo(d.x + 3, y - 2); ctx.lineTo(d.x + 7, y - 10);
      ctx.stroke();
    }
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
