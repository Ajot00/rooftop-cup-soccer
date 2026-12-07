// demo.js — ATTRACT auto-play: the AI controls BOTH teams on the real match engine,
// real clock, real goals. It is a menu feature (press A or click ATTRACT), and it
// exposes window.__match so a screenshot driver can poll real game state.
// No scene selection, no staged frames: the driver photographs live moments.
export function startAttract(G) {
  G.attract = true;
  G.matchLength = 90;
  G.lengthLabel = '90s';
  startMatchIfReady(G);
}

export function stopAttract(G) {
  G.attract = false;
}

function startMatchIfReady(G) {
  // main.js owns startMatch; demo only flips the mode and asks for a kickoff.
  if (G.onAttractStart) G.onAttractStart();
}

// Attract brain for the Ravens' controlled player: chase the ball, dribble upfield,
// shoot when in range, pass when pressed. Same verbs a human uses.
export function attractControl(G, dt) {
  const p = G.controlled;
  const ball = G.ball;
  const d = Math.hypot(ball.x - p.x, ball.y - p.y);
  const goalX = 1210, goalY = 260;
  const distGoal = Math.hypot(goalX - ball.x, goalY - ball.y);
  if (d < 22 && p.kickCooldown <= 0) {
    if (distGoal < 300) {
      G.shoot(p, goalX, goalY + (Math.random() - 0.5) * 40, 0.6 + Math.random() * 0.4);
      p.kickCooldown = 60;
      return { x: 0, y: 0, sprint: false };
    }
    const mates = G.ravens.filter(m => m !== p && m.role === 'OUT');
    const target = mates[Math.floor(Math.random() * mates.length)];
    if (target && Math.random() < 0.5) {
      G.pass(p, target, Math.random() < 0.4);
      p.kickCooldown = 50;
      return { x: 0, y: 0, sprint: false };
    }
  }
  // Chase the ball, sprinting when far away.
  const dx = ball.x - p.x, dy = ball.y - p.y;
  const dist = Math.hypot(dx, dy) || 1;
  return { x: dx / dist, y: dy / dist, sprint: dist > 200 };
}

// What the screenshot driver polls: real score, clock, phase and event stamps.
export function exposeMatch(G) {
  window.__match = {
    phase: G.phase,
    frame: G.frame,
    score: [G.score.ravens, G.score.sharks],
    clock: G.minute,
    minute: Math.floor(G.minute),
    roar: Math.round(G.crowd.roar),
    rain: Math.round(G.weather.rain * 100),
    attract: G.attract,
    ballX: Math.round(G.ball.x),
    ballY: Math.round(G.ball.y),
    controlled: G.controlled ? [Math.round(G.controlled.x), Math.round(G.controlled.y)] : null,
    lastGoal: G.lastGoal || null,
    lastSetPiece: G.lastSetPiece || null,
    shots: [G.stats.shots.ravens, G.stats.shots.sharks],
    possession: [G.stats.possessionPct.ravens, G.stats.possessionPct.sharks],
    passes: [G.stats.passes.ravens, G.stats.passes.sharks],
    saves: [G.stats.saves.ravens, G.stats.saves.sharks],
  };
}
