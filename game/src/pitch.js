// pitch.js — the rooftop court itself: dusk sky, Jakarta skyline, floodlights,
// marked pitch (centre circle, boxes, spots, halfway line), both goals with nets,
// and the puddle patches the monsoon leaves behind.
import { PITCH, GOAL, W, H } from './config.js';
import { drawPuddles } from './weather.js';

export function drawBackdrop(ctx, t) {
  // Dusk gradient: deep indigo sky down to a warm horizon glow.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1b1740');
  sky.addColorStop(0.45, '#3b2a5e');
  sky.addColorStop(1, '#7c3f58');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // Skyline silhouettes with lit windows, drawn in the frame around the pitch.
  const buildings = [
    { x: 0, w: 90, h: 46 }, { x: 92, w: 60, h: 66 }, { x: 154, w: 110, h: 38 },
    { x: 266, w: 70, h: 58 }, { x: 338, w: 96, h: 42 }, { x: 436, w: 64, h: 70 },
    { x: 502, w: 120, h: 36 }, { x: 624, w: 72, h: 62 }, { x: 698, w: 104, h: 40 },
    { x: 804, w: 66, h: 68 }, { x: 872, w: 118, h: 44 }, { x: 992, w: 74, h: 60 },
    { x: 1068, w: 100, h: 38 }, { x: 1170, w: 110, h: 56 },
  ];
  for (const b of buildings) {
    ctx.fillStyle = '#14102e';
    ctx.fillRect(b.x, 84 - b.h, b.w, b.h);
    // Lit windows: a fixed pseudo-random pattern from the building index.
    ctx.fillStyle = 'rgba(253,230,138,0.85)';
    for (let wy = 0; wy < 3; wy++) {
      for (let wx = 0; wx < Math.floor(b.w / 18); wx++) {
        if ((wx * 7 + wy * 3 + b.x) % 5 === 0) {
          ctx.fillRect(b.x + 8 + wx * 18, 84 - b.h + 8 + wy * 16, 6, 8);
        }
      }
    }
  }
  // Floodlight towers at the four pitch corners, glowing in the rain.
  const towers = [
    [PITCH.x - 26, PITCH.y - 8], [PITCH.x + PITCH.w + 26, PITCH.y - 8],
    [PITCH.x - 26, PITCH.y + PITCH.h + 8], [PITCH.x + PITCH.w + 26, PITCH.y + PITCH.h + 8],
  ];
  for (const [tx, ty] of towers) {
    ctx.strokeStyle = '#3f3f46'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx, ty - 34); ctx.stroke();
    const glow = ctx.createRadialGradient(tx, ty - 40, 2, tx, ty - 40, 46);
    glow.addColorStop(0, 'rgba(255,244,190,0.9)');
    glow.addColorStop(1, 'rgba(255,244,190,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(tx, ty - 40, 46, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(tx - 12, ty - 46, 24, 10);
  }
}

export function drawPitch(ctx, puddles) {
  // Mowed stripes, alternating greens, then crisp white markings.
  const stripeW = PITCH.w / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3c';
    ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW + 1, PITCH.h);
  }
  drawPuddles(ctx, puddles);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 3, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes + six-yard boxes + penalty spots, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 130), PITCH.y + 66, 130, PITCH.h - 132);
    ctx.strokeRect(Math.min(x0, x0 + dir * 56), PITCH.y + 122, 56, PITCH.h - 244);
    ctx.beginPath();
    ctx.arc(x0 + dir * 92, PITCH.y + PITCH.h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cy = side === 0 ? PITCH.y : PITCH.y;
    ctx.beginPath();
    ctx.arc(x0, PITCH.y, 14, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x0, PITCH.y + PITCH.h, 14, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
    ctx.stroke();
  }
}

export function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.h / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? -1 : 1;
    // Net: white mesh box behind the goal line.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(gx, gx + dir * GOAL.depth), cy - GOAL.half, GOAL.depth, GOAL.half * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + dir * (GOAL.depth * i) / 4, cy - GOAL.half);
      ctx.lineTo(gx + dir * (GOAL.depth * i) / 4, cy + GOAL.half);
      ctx.stroke();
    }
    // Posts + crossbar: thick white, so both goals read at a glance.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, cy - GOAL.half); ctx.lineTo(gx + dir * GOAL.depth, cy - GOAL.half);
    ctx.lineTo(gx + dir * GOAL.depth, cy + GOAL.half); ctx.lineTo(gx, cy + GOAL.half);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(gx, cy - GOAL.half, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(gx, cy + GOAL.half, 4, 0, Math.PI * 2); ctx.fill();
  }
}
