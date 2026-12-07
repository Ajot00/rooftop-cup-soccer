// render.js — draw orchestration: backdrop, pitch, goals, players, ball, weather,
// crowd, banners and the menu / half-time / full-time overlays. One pass, fixed order.
import { drawBackdrop, drawPitch, drawGoals } from './pitch.js';
import { drawBall } from './ball.js';
import { drawPlayer } from './players.js';
import { drawRain, drawGustArrow } from './weather.js';
import { drawCrowd, drawRoarBanner } from './crowd.js';
import { drawChargeBar } from './shooting.js';
import { drawPassOptions } from './passing.js';
import { TEAMS } from './config.js';

export function render(ctx, G) {
  drawBackdrop(ctx, G.frame);
  drawPitch(ctx, G.weather.puddles);
  drawGoals(ctx);
  drawCrowd(ctx, G.crowd, G.frame);
  // Players: defenders first so the ball carrier draws on top.
  const all = [...G.ravens, ...G.sharks].sort((a, b) => a.y - b.y);
  for (const p of all) {
    const team = TEAMS[p.team];
    const controlled = !G.attract && p === G.controlled;
    drawPlayer(ctx, p, team, controlled, true);
  }
  drawBall(ctx, G.ball);
  drawChargeBar(ctx, G.controlled, G.charge, G.crowd.roar >= 100);
  if (G.phase === 'play' && G.possession === 'ravens') {
    drawPassOptions(ctx, G.controlled, G.ravens);
  }
  if (G.phase === 'setpiece' && G.setPiece) {
    const mates = G.setPiece.team === 'ravens' ? G.ravens : G.sharks;
    drawPassOptions(ctx, G.setPiece.taker, mates);
  }
  drawRain(ctx, G.weather);
  drawGustArrow(ctx, G.weather);
  // The ROAR banner only over live play: the goal card and the full-time screen
  // already announce those moments, and the two texts must never overlap.
  if (G.phase === 'play') drawRoarBanner(ctx, G.crowd);
  if (G.phase === 'menu') drawMenu(ctx, G);
  if (G.phase === 'halftime') drawCentreCard(ctx, 'HALF TIME', `${G.score.ravens} – ${G.score.sharks}`, 'Second half starts in the rain…');
  if (G.phase === 'fulltime') drawFullTime(ctx, G);
  if (G.phase === 'goal') drawCentreCard(ctx, 'GOAL!', `${G.score.ravens} – ${G.score.sharks}`, G.goalScorerText);
  if (G.paused) drawCentreCard(ctx, 'PAUSED', 'Press P to resume', 'Rooftop Cup');
}

function drawCentreCard(ctx, title, line1, line2) {
  ctx.fillStyle = 'rgba(8,10,24,0.78)';
  ctx.fillRect(340, 150, 600, 170);
  ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3;
  ctx.strokeRect(340, 150, 600, 170);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(title, 640, 195);
  ctx.font = 'bold 34px sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText(line1, 640, 248);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#e5e7eb';
  ctx.fillText(line2, 640, 288);
}

function drawMenu(ctx, G) {
  ctx.fillStyle = 'rgba(8,10,24,0.72)';
  ctx.fillRect(0, 84, 1280, 352);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('ROOFTOP CUP', 640, 160);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Monsoon 5v5 street soccer on a Jakarta rooftop', 640, 200);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#e5e7eb';
  ctx.fillText('Ravens (red) vs Sharks (teal) — 90-second match, two halves, full-time stats', 640, 232);
  ctx.fillText('WASD / arrows move · Space pass · hold mouse or J to charge a shot · Shift sprint', 640, 262);
  ctx.fillText('Click to pass toward the pointer · P pause · A attract mode · M mute', 640, 290);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#4ade80';
  ctx.fillText(`Match: ${G.lengthLabel}   ·   Difficulty: ${G.diffLabel}   ·   1 / 2 / 3 change length, Q cycles difficulty`, 640, 330);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('Press ENTER or click PLAY to kick off — or press A to watch the AI play', 640, 378);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#9ca3af';
  ctx.fillText('Street rules: no offside. Rain slicks the pitch, puddles slow the ball, wind bends long balls.', 640, 410);
}

function drawFullTime(ctx, G) {
  ctx.fillStyle = 'rgba(8,10,24,0.82)';
  ctx.fillRect(0, 84, 1280, 352);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText('FULL TIME', 640, 150);
  const winner = G.score.ravens > G.score.sharks ? 'Ravens win the Rooftop Cup!'
    : G.score.sharks > G.score.ravens ? 'Sharks take the Rooftop Cup!'
    : 'A draw under the floodlights — honours shared.';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(`Ravens ${G.score.ravens} – ${G.score.sharks} Sharks`, 640, 205);
  ctx.font = '24px sans-serif';
  ctx.fillStyle = '#e5e7eb';
  ctx.fillText(winner, 640, 242);
  // Stats table: shots, possession, passes, saves.
  const s = G.stats;
  const rows = [
    ['Shots', s.shots.ravens, s.shots.sharks],
    ['Possession', `${s.possessionPct.ravens}%`, `${s.possessionPct.sharks}%`],
    ['Passes', s.passes.ravens, s.passes.sharks],
    ['Saves', s.saves.ravens, s.saves.sharks],
  ];
  ctx.font = '22px sans-serif';
  let y = 285;
  for (const [label, a, b] of rows) {
    ctx.fillStyle = '#9ca3af';
    ctx.fillText(label, 640, y);
    ctx.fillStyle = '#f87171';
    ctx.textAlign = 'right';
    ctx.fillText(String(a), 560, y);
    ctx.fillStyle = '#2dd4bf';
    ctx.textAlign = 'left';
    ctx.fillText(String(b), 720, y);
    ctx.textAlign = 'center';
    y += 30;
  }
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Press ENTER to play again', 640, 415);
}
