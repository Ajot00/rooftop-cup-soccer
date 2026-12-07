// input.js — keyboard + mouse. WASD/arrows move, Space passes, Shift sprints,
// J or holding the mouse charges a shot toward the pointer, click passes toward
// the pointer. Enter starts, P pauses, A toggles attract, M mutes, 1/2/3 set length.
import { PHYS } from './config.js';
import { bestPassTarget } from './passing.js';

export function makeInput() {
  return {
    keys: new Set(), mouse: { x: 640, y: 240, down: false, clicked: false },
    chargeHeld: false,
  };
}

export function bindInput(input, canvas, G, callbacks) {
  const keymap = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint', Space: 'pass', KeyJ: 'shoot',
  };
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') e.preventDefault();
    const action = keymap[e.code];
    if (action) input.keys.add(action);
    if (e.repeat) return;
    if (e.code === 'Enter') callbacks.onEnter();
    if (e.code === 'KeyP') callbacks.onPause();
    if (e.code === 'KeyA') callbacks.onAttract();
    if (e.code === 'KeyM') callbacks.onMute();
    if (e.code === 'KeyQ') callbacks.onCycleDiff();
    if (e.code === 'Digit1') callbacks.onLength(90);
    if (e.code === 'Digit2') callbacks.onLength(180);
    if (e.code === 'Digit3') callbacks.onLength(300);
    if (e.code === 'Space') callbacks.onPassKey();
    if (e.code === 'KeyJ') callbacks.onShootKeyDown();
  });
  window.addEventListener('keyup', (e) => {
    const action = keymap[e.code];
    if (action) input.keys.delete(action);
    if (e.code === 'KeyJ') callbacks.onShootKeyUp();
  });
  const toGame = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  };
  canvas.addEventListener('mousemove', (e) => {
    const p = toGame(e);
    input.mouse.x = p.x; input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toGame(e);
    input.mouse.x = p.x; input.mouse.y = p.y;
    input.mouse.down = true;
    callbacks.onMouseDown(p.x, p.y);
  });
  window.addEventListener('mouseup', () => {
    if (input.mouse.down) callbacks.onMouseUp(input.mouse.x, input.mouse.y);
    input.mouse.down = false;
  });
  canvas.addEventListener('click', (e) => {
    const p = toGame(e);
    callbacks.onClick(p.x, p.y);
  });
}

// Movement vector from held keys, normalised.
export function moveVector(input) {
  let x = 0, y = 0;
  if (input.keys.has('left')) x -= 1;
  if (input.keys.has('right')) x += 1;
  if (input.keys.has('up')) y -= 1;
  if (input.keys.has('down')) y += 1;
  if (x === 0 && y === 0) return null;
  const d = Math.hypot(x, y);
  return { x: x / d, y: y / d };
}

// Click-to-pass: pass toward the pointer, picking the best team-mate that way.
export function passTowardPointer(G, px, py) {
  const p = G.controlled;
  const mates = G.ravens.filter(m => m !== p);
  const target = bestPassTarget(p, mates, px - p.x, py - p.y);
  if (!target) return false;
  const through = Math.hypot(px - p.x, py - p.y) > 180;
  G.pass(p, target, through);
  return true;
}
