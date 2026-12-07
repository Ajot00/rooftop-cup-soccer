// stamina.js — sprint drains stamina, standing still restores it.
// A tired player is slower, so stamina shapes every run you make.
export const STAMINA_MAX = 100;
export const DRAIN = 0.55;   // per step while sprinting
export const RECOVER = 0.22; // per step while not sprinting
export const TIRED_BELOW = 25;

export function makeStamina() { return STAMINA_MAX; }

export function stepStamina(player, sprinting) {
  if (sprinting && player.stamina > 0) {
    player.stamina = Math.max(0, player.stamina - DRAIN);
  } else {
    player.stamina = Math.min(STAMINA_MAX, player.stamina + RECOVER);
  }
}

// Speed factor: full pace above 25 stamina, down to 55% when empty.
export function paceFactor(player) {
  if (player.stamina > TIRED_BELOW) return 1;
  return 0.55 + 0.45 * (player.stamina / TIRED_BELOW);
}

export function drawStaminaBar(ctx, player) {
  const w = 26, h = 4;
  const x = player.x - w / 2, y = player.y + 15;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  const frac = player.stamina / STAMINA_MAX;
  ctx.fillStyle = frac > 0.5 ? '#4ade80' : frac > 0.25 ? '#facc15' : '#ef4444';
  ctx.fillRect(x, y, w * frac, h);
}
