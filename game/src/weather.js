// weather.js — the monsoon. Rain ramps up in the second half, puddles dot the pitch
// and drag the ball, and wind gusts arrive with an on-screen arrow that bends long balls.
import { PITCH } from './config.js';

export function makeWeather() {
  return {
    rain: 0.35, // 0..1 intensity
    drops: [],
    puddles: [],
    gust: 0, gustX: 1, gustY: 0, gustTimer: 0, gustShow: 0,
  };
}

export function placePuddles(weather) {
  // Fixed puddle spots, seeded by position (not random per frame) so the pitch is stable.
  weather.puddles = [
    { x: PITCH.x + PITCH.w * 0.24, y: PITCH.y + PITCH.h * 0.68, r: 34 },
    { x: PITCH.x + PITCH.w * 0.52, y: PITCH.y + PITCH.h * 0.26, r: 28 },
    { x: PITCH.x + PITCH.w * 0.76, y: PITCH.y + PITCH.h * 0.74, r: 40 },
    { x: PITCH.x + PITCH.w * 0.66, y: PITCH.y + PITCH.h * 0.45, r: 24 },
  ];
}

// minute 0..90: rain grows after half-time; gusts roll in every ~12 seconds.
export function stepWeather(weather, minute) {
  weather.rain = Math.min(1, 0.35 + Math.max(0, minute - 45) * 0.012);
  weather.gustTimer--;
  if (weather.gustTimer <= 0) {
    weather.gustTimer = 600 + Math.floor(Math.random() * 240);
    const ang = Math.random() * Math.PI * 2;
    weather.gustX = Math.cos(ang); weather.gustY = Math.sin(ang);
    weather.gust = 0.5 + Math.random() * 0.5;
    weather.gustShow = 180; // 3 seconds of on-screen arrow
  }
  if (weather.gustShow > 0) weather.gustShow--;
  else weather.gust = Math.max(0, weather.gust - 0.01);
  // Rain streaks: recycle a fixed pool so the effect costs nothing.
  if (weather.drops.length < 90) {
    for (let i = 0; i < 6; i++) {
      weather.drops.push({
        x: Math.random() * 1280, y: Math.random() * 480,
        len: 8 + Math.random() * 8, speed: 9 + Math.random() * 5,
      });
    }
  }
  for (const d of weather.drops) {
    d.y += d.speed; d.x -= d.speed * 0.25;
    if (d.y > 480) { d.y = -10; d.x = Math.random() * 1280; }
  }
}

export function drawPuddles(ctx, puddles) {
  for (const p of puddles) {
    ctx.fillStyle = 'rgba(20,40,80,0.35)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(180,220,255,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
}

export function drawRain(ctx, weather) {
  ctx.strokeStyle = `rgba(200,220,255,${0.25 + weather.rain * 0.35})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const d of weather.drops) {
    ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - d.len * 0.25, d.y + d.len);
  }
  ctx.stroke();
}

// Wind-gust arrow, top-right of the pitch, visible while a gust blows.
export function drawGustArrow(ctx, weather) {
  if (weather.gustShow <= 0) return;
  const cx = PITCH.x + PITCH.w - 90, cy = PITCH.y + 26;
  const ang = Math.atan2(weather.gustY, weather.gustX);
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(ang);
  ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(18, 0); ctx.stroke();
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.moveTo(26, 0); ctx.lineTo(12, -7); ctx.lineTo(12, 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('WIND GUST', cx, cy + 20);
}
