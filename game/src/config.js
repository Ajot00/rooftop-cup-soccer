// config.js — every number that tunes Rooftop Cup lives here, nowhere else.
// Pitch is a rooftop court in Jakarta at dusk: 1280x480 frame, goals left/right.
export const W = 1280;
export const H = 480;
export const PITCH = { x: 70, y: 84, w: 1140, h: 352 };
export const GOAL = { depth: 16, half: 52 }; // goal mouth half-height, centred on pitch midline
export const PLAYER_R = 11;
export const BALL_R = 9; // big enough to read at speed and at 300px wide
export const MATCH_MINUTES = 90;
export const LENGTHS = [90, 180, 300]; // real seconds per full match, menu choice
export const HALF_MINUTES = 45;

// Teams: Rooftop Ravens (you, red, attack right) vs Skyline Sharks (teal, attack left).
export const TEAMS = {
  ravens: {
    name: 'Ravens', full: 'Rooftop Ravens', kit: '#e23b3b', trim: '#ffffff',
    shorts: '#7a1010', sock: '#e23b3b', attack: 1, gkKit: '#f5c542',
  },
  sharks: {
    name: 'Sharks', full: 'Skyline Sharks', kit: '#0fb5a6', trim: '#062a28',
    shorts: '#075e57', sock: '#0fb5a6', attack: -1, gkKit: '#ff8c1a',
  },
};

// Difficulty scales AI pressing, GK reflex and opponent shot error.
export const DIFFICULTY = {
  street: { label: 'Street', press: 0.75, gk: 0.75, aiShotErr: 26, aiSpeed: 0.92 },
  rooftop: { label: 'Rooftop', press: 1.0, gk: 1.0, aiShotErr: 18, aiSpeed: 1.0 },
  monsoon: { label: 'Monsoon', press: 1.25, gk: 1.2, aiShotErr: 12, aiSpeed: 1.08 },
};

// Formation spots (fractions of pitch, relative to own goal) for the 4 outfielders.
export const FORMATION = [
  { x: 0.30, y: 0.22 }, // right back
  { x: 0.30, y: 0.78 }, // left back
  { x: 0.58, y: 0.30 }, // right wing
  { x: 0.58, y: 0.70 }, // left wing
];
export const STRIKER_SPOT = { x: 0.78, y: 0.5 };

// Physics tuning: exponential ball friction per 60fps step, kick powers in px/step.
export const PHYS = {
  ballFriction: 0.988, ballFrictionRain: 0.992, puddleDrag: 0.94,
  playerAccel: 0.55, playerMax: 3.4, sprintMax: 4.6, gkMax: 3.1,
  passSpeed: 7.2, throughSpeed: 8.6, shotBase: 9.5, shotMax: 15.5,
  dribblePush: 0.9, tackleRange: 15, kickRange: 20, controlRange: 15,
};
