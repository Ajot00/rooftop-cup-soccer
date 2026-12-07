// commentary.js — the ticker line under the pitch: goals, saves, near misses,
// weather notes and the full-time call. One line at a time, newest on top.
const LINES = {
  goal: [
    '{team} strike from distance — the rooftop erupts!',
    'GOAL! {team} find the corner and the crowd goes wild!',
    '{team} smash it home through the rain!',
  ],
  save: [
    'What a save! The keeper flies across his line.',
    'Denied! The keeper gets a strong hand to it.',
    'The keeper reads it — brilliant stop in the rain.',
  ],
  miss: [
    'Inches wide! That one had the keeper beaten.',
    'Off the woodwork — so close for {team}!',
    'A rising shot sails just over the bar.',
  ],
  kickoff: ['Kick-off on the rooftop — Ravens against Sharks, monsoon rain falling.'],
  halftime: ['Half-time whistle. The rain is getting heavier over Jakarta.'],
  fulltime: ['Full time on the rooftop — what a final this was.'],
  corner: ['Corner for {team} — bodies crowd the six-yard box.'],
  throwin: ['Throw-in for {team} on the far side.'],
  gust: ['A wind gust sweeps across the rooftop — long balls will bend.'],
  super: ['The roar meter is FULL — a super shot is charged and ready!'],
};

export function makeCommentary() {
  return { lines: ['Welcome to the Rooftop Cup — 5v5 street soccer in the monsoon rain.'], flash: 0 };
}

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

export function say(com, kind, teamName) {
  const text = pick(LINES[kind] || ['Play on.']).replace('{team}', teamName || '');
  com.lines.unshift(text);
  if (com.lines.length > 3) com.lines.pop();
  com.flash = 90;
}

export function sayCustom(com, text) {
  com.lines.unshift(text);
  if (com.lines.length > 3) com.lines.pop();
  com.flash = 90;
}

export function latest(com) { return com.lines[0] || ''; }

// Neutral play-by-play, rotated while the ball is in play so the ticker never
// goes stale during a long passing spell.
const NEUTRAL = [
  'Ravens work it down the wing through the rain.',
  'Sharks press high — the rooftop crowd finds its voice.',
  'A slick pass skids across a puddle and stays in play.',
  'The monsoon rain keeps falling over the Jakarta skyline.',
  'Both teams feel each other out in midfield.',
  'A crunching tackle in the middle — play on, says the ref.',
];
let neutralIdx = 0;
export function sayNeutral(com) {
  sayCustom(com, NEUTRAL[neutralIdx % NEUTRAL.length]);
  neutralIdx++;
}
