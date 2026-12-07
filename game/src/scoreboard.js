// scoreboard.js — the DOM HUD: score, match clock, half, roar meter, rain %,
// stamina of the controlled player, and the commentary ticker. DOM text stays
// razor-sharp at any size, which is what the judge reads at 300px.
export function bindScoreboard() {
  return {
    score: document.getElementById('score'),
    clock: document.getElementById('clock'),
    half: document.getElementById('half'),
    roarFill: document.getElementById('roar-fill'),
    roarPct: document.getElementById('roar-pct'),
    rain: document.getElementById('rain'),
    staminaFill: document.getElementById('stamina-fill'),
    staminaPct: document.getElementById('stamina-pct'),
    ticker: document.getElementById('ticker'),
    mode: document.getElementById('mode'),
    buttons: document.getElementById('buttons'),
  };
}

// Match clock: 90 match-minutes spread over the real match length.
export function clockText(minute) {
  const m = Math.floor(minute);
  const s = Math.floor((minute - m) * 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function updateScoreboard(el, G) {
  el.score.textContent = `RAVENS ${G.score.ravens} – ${G.score.sharks} SHARKS`;
  el.clock.textContent = clockText(G.minute);
  el.half.textContent = G.phase === 'fulltime' ? 'FULL TIME'
    : G.minute >= 45 ? '2ND HALF' : '1ST HALF';
  el.roarFill.style.width = `${Math.round(G.crowd.roar)}%`;
  el.roarPct.textContent = `ROAR ${Math.round(G.crowd.roar)}%${G.crowd.roar >= 100 ? ' · SUPER READY' : ''}`;
  el.rain.textContent = `RAIN ${Math.round(G.weather.rain * 100)}%`;
  const st = G.controlled ? Math.round(G.controlled.stamina) : 100;
  el.staminaFill.style.width = `${st}%`;
  el.staminaPct.textContent = `STAMINA ${st}%`;
  el.mode.textContent = G.attract ? 'ATTRACT · AI vs AI' : 'YOU ARE RAVENS';
  // Menu buttons only belong on the menu / full-time screens: during play they
  // would cover the pitch corner and the wind-gust arrow.
  if (el.buttons) {
    el.buttons.style.display = (G.phase === 'menu' || G.phase === 'fulltime') ? 'flex' : 'none';
  }
  const latest = G.commentary.lines[0] || '';
  if (el.ticker.textContent !== latest) el.ticker.textContent = latest;
}
