// audio.js — WebAudio synth only, no audio files. Kick thump, referee whistle,
// crowd swell on goals. Mute toggles everything; the context starts on first input.
export function makeAudio() {
  return { ctx: null, muted: false, noise: null };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    audio.ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    return null;
  }
  return audio.ctx;
}

function tone(audio, freq, dur, type, gain) {
  if (audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  osc.connect(g); g.connect(ctx.destination);
  osc.start(); osc.stop(ctx.currentTime + dur);
}

function noiseBurst(audio, dur, gain, lowpass) {
  if (audio.muted) return;
  const ctx = ensure(audio);
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = lowpass;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  src.connect(filter); filter.connect(g); g.connect(ctx.destination);
  src.start();
}

export function playKick(audio) { tone(audio, 140, 0.09, 'sine', 0.35); noiseBurst(audio, 0.06, 0.2, 900); }
export function playWhistle(audio) { tone(audio, 2350, 0.35, 'square', 0.12); tone(audio, 2450, 0.35, 'square', 0.08); }
export function playWhistleLong(audio) {
  tone(audio, 2350, 0.5, 'square', 0.12);
  setTimeout(() => tone(audio, 2350, 0.5, 'square', 0.12), 550);
  setTimeout(() => tone(audio, 2350, 0.9, 'square', 0.12), 1100);
}
export function playCheer(audio) { noiseBurst(audio, 1.6, 0.5, 2400); tone(audio, 520, 0.4, 'triangle', 0.1); }

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}

// Attach the four calls the match engine uses, so main.js stays thin.
export function attachAudio(G) {
  G.audio = {
    kick: () => playKick(G.audioState),
    whistle: () => playWhistle(G.audioState),
    whistleLong: () => playWhistleLong(G.audioState),
    cheer: () => playCheer(G.audioState),
  };
}
