// match.js — the match engine: clock, halves, goals, kickoffs, throw-ins, corners,
// goal kicks, full-time and the stats table. Street rules: no offside, ever.
import { PITCH, GOAL, MATCH_MINUTES, HALF_MINUTES } from './config.js';
import { makeBall } from './ball.js';
import { say, sayCustom } from './commentary.js';
import { crowdCheer } from './crowd.js';

export function makeStats() {
  return {
    shots: { ravens: 0, sharks: 0 },
    passes: { ravens: 0, sharks: 0 },
    saves: { ravens: 0, sharks: 0 },
    possessionTicks: { ravens: 0, sharks: 0 },
    possessionPct: { ravens: 50, sharks: 50 },
  };
}

export function resetPositions(G) {
  // Kickoff formation: both teams on their own half, ball dead centre.
  const place = (team, attackDir) => {
    // Index 0 is the GK: parked a step off his own goal line.
    const spots = team === 'ravens'
      ? [[0.06, 0.5], [0.28, 0.22], [0.28, 0.78], [0.55, 0.3], [0.55, 0.7]]
      : [[0.94, 0.5], [0.72, 0.22], [0.72, 0.78], [0.45, 0.3], [0.45, 0.7]];
    return spots;
  };
  for (const side of [['ravens', G.ravens], ['sharks', G.sharks]]) {
    const [key, players] = side;
    const spots = place(key, key === 'ravens' ? 1 : -1);
    players.forEach((p, i) => {
      const [fx, fy] = spots[i];
      p.x = PITCH.x + PITCH.w * fx;
      p.y = PITCH.y + PITCH.h * fy;
      p.vx = 0; p.vy = 0; p.dive = 0; p.stamina = 100;
      p.homeX = p.x; p.homeY = p.y;
    });
  }
  G.ball = makeBall();
  G.possession = null;
  G.setPiece = null;
}

export function startMatch(G) {
  G.score = { ravens: 0, sharks: 0 };
  G.stats = makeStats();
  G.minute = 0;
  G.phase = 'play';
  G.phaseTimer = 0;
  G.halfDone = false;
  G.lastGoal = null;
  G.lastSetPiece = null;
  resetPositions(G);
  say(G.commentary, 'kickoff');
}

// One fixed step of match flow: clock, goal-line decisions, phase timers.
export function stepMatch(G, dtSteps) {
  if (G.phase === 'play') {
    G.minute += (MATCH_MINUTES / (G.matchLength * 60)) * dtSteps;
    // Possession tally: whoever last touched the ball owns the clock, but only
    // while a player is actually near the ball (a loose rolling ball is nobody's).
    if (G.ball.lastTouch) {
      const near = [...G.ravens, ...G.sharks].some(
        p => Math.hypot(p.x - G.ball.x, p.y - G.ball.y) < 34);
      if (near) G.stats.possessionTicks[G.ball.lastTouch]++;
    }
    if (G.minute >= HALF_MINUTES && !G.halfDone) {
      G.halfDone = true;
      G.phase = 'halftime'; G.phaseTimer = 180;
      say(G.commentary, 'halftime');
      G.audio.whistle();
      return;
    }
    if (G.minute >= MATCH_MINUTES) { endMatch(G); return; }
    checkBallOut(G);
  } else if (G.phase === 'goal' || G.phase === 'setpiece') {
    G.phaseTimer -= dtSteps;
    if (G.phaseTimer <= 0) {
      if (G.phase === 'goal') { resetPositions(G); G.phase = 'play'; }
      else { G.phase = 'play'; G.setPiece = null; }
    }
  } else if (G.phase === 'halftime') {
    G.phaseTimer -= dtSteps;
    if (G.phaseTimer <= 0) { resetPositions(G); G.phase = 'play'; }
  }
  // Possession percentages, recomputed live for the result screen.
  const t = G.stats.possessionTicks;
  const total = t.ravens + t.sharks;
  if (total > 0) {
    G.stats.possessionPct.ravens = Math.round((t.ravens / total) * 100);
    G.stats.possessionPct.sharks = 100 - G.stats.possessionPct.ravens;
  }
}

function checkBallOut(G) {
  const b = G.ball;
  const cy = PITCH.y + PITCH.h / 2;
  const inMouth = b.y > cy - GOAL.half && b.y < cy + GOAL.half;
  // Goal: ball fully crosses the goal line inside the mouth and under the bar
  // (z < 34 is under the crossbar; higher than that is over the bar, a goal kick).
  if (b.x < PITCH.x - 2 && inMouth && b.z < 34) return doGoal(G, 'sharks');
  if (b.x > PITCH.x + PITCH.w + 2 && inMouth && b.z < 34) return doGoal(G, 'ravens');
  // Behind the goal line outside the mouth: corner or goal kick.
  if (b.x < PITCH.x - 2 || b.x > PITCH.x + PITCH.w + 2) {
    const crossedLeft = b.x < PITCH.x;
    const last = b.lastTouch;
    // Last touch by the DEFENDER (the team whose goal it is) -> corner to the
    // attacker; last touch by the ATTACKER -> goal kick to the defender.
    const isCorner = (crossedLeft && last === 'ravens') || (!crossedLeft && last === 'sharks');
    if (isCorner) setupSetPiece(G, 'corner', crossedLeft ? 'sharks' : 'ravens');
    else setupSetPiece(G, 'goalkick', crossedLeft ? 'ravens' : 'sharks');
    return;
  }
  // Over the touchline: throw-in to the other team.
  if (b.y < PITCH.y - 2 || b.y > PITCH.y + PITCH.h + 2) {
    const team = b.lastTouch === 'ravens' ? 'sharks' : 'ravens';
    setupSetPiece(G, 'throwin', team);
  }
}

function doGoal(G, team) {
  G.score[team]++;
  G.phase = 'goal'; G.phaseTimer = 150;
  G.goalScorerText = team === 'ravens'
    ? 'Ravens strike — the rooftop erupts!' : 'Sharks silence the home crowd.';
  G.lastGoal = { team, at: G.frame };
  const name = team === 'ravens' ? 'Ravens' : 'Sharks';
  say(G.commentary, 'goal', name);
  crowdCheer(G.crowd, 45, 'GOAL! ' + name.toUpperCase());
  G.audio.cheer();
  G.ball.vx = 0; G.ball.vy = 0;
}

function setupSetPiece(G, kind, team) {
  const b = G.ball;
  const takerTeam = team === 'ravens' ? G.ravens : G.sharks;
  const taker = takerTeam.find(p => p.role === 'OUT') || takerTeam[0];
  if (kind === 'corner') {
    const cornerLeft = b.x < PITCH.x + PITCH.w / 2;
    b.x = cornerLeft ? PITCH.x + 14 : PITCH.x + PITCH.w - 14;
    b.y = b.y < PITCH.y + PITCH.h / 2 ? PITCH.y + 14 : PITCH.y + PITCH.h - 14;
    say(G.commentary, 'corner', team === 'ravens' ? 'Ravens' : 'Sharks');
  } else if (kind === 'throwin') {
    b.x = Math.max(PITCH.x + 20, Math.min(PITCH.x + PITCH.w - 20, b.x));
    b.y = b.y < PITCH.y + PITCH.h / 2 ? PITCH.y + 10 : PITCH.y + PITCH.h - 10;
    say(G.commentary, 'throwin', team === 'ravens' ? 'Ravens' : 'Sharks');
  } else {
    // Goal kick: ball on the edge of the six-yard box, taker beside it.
    const ownLeft = team === 'ravens';
    b.x = ownLeft ? PITCH.x + 70 : PITCH.x + PITCH.w - 70;
    b.y = PITCH.y + PITCH.h / 2;
  }
  b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0;
  taker.x = b.x + (kind === 'corner' ? (b.x < PITCH.x + PITCH.w / 2 ? 16 : -16) : 0);
  taker.y = b.y + 18;
  G.setPiece = { kind, team, taker, timer: 90 };
  G.phase = 'setpiece'; G.phaseTimer = 90;
  G.lastSetPiece = { kind, team, at: G.frame };
}

export function endMatch(G) {
  G.phase = 'fulltime';
  G.minute = MATCH_MINUTES;
  say(G.commentary, 'fulltime');
  crowdCheer(G.crowd, 30, 'FULL TIME');
  G.audio.whistleLong();
}
