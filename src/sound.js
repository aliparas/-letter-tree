// All sounds are made by the browser, there are no audio files except your voice notes.
let at = null; const now = () => at ?? ctx.currentTime;      // at: the moment being rendered, when the reel makes its soundtrack
let ctx, out, room, noise, wind, on = true, writing = null, level = 0, step = 0, next = 0;

export function wake() {
  if (at !== null) return;
  if (ctx) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC(); setup(); setInterval(play, 90);
  document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume()));
}
function setup() {
  out = ctx.createGain(); out.gain.value = on ? 1 : 0; out.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  // a quiet wind that slowly rises and falls
  const src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), slow = ctx.createOscillator(), amount = ctx.createGain(); wind = ctx.createGain();
  src.buffer = noise; src.loop = true; lp.type = 'lowpass'; lp.frequency.value = 340; slow.frequency.value = 0.09; amount.gain.value = 170;
  slow.connect(amount).connect(lp.frequency); wind.gain.setValueAtTime(0, now()); wind.gain.linearRampToValueAtTime(0.05, now() + 3);
  src.connect(lp).connect(wind).connect(out); src.start(); slow.start();
  // a soft room for the music
  const conv = ctx.createConvolver(), ir = ctx.createBuffer(2, ctx.sampleRate * 3, ctx.sampleRate); for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 3; }
  conv.buffer = ir; room = ctx.createGain(); const wet = ctx.createGain(); wet.gain.value = 0.5; room.connect(out); room.connect(conv).connect(wet).connect(out); next = now() + 0.4;
}
export function toggle() { on = !on; if (ctx) out.gain.setTargetAtTime(on ? 1 : 0, now(), 0.08); return on; }
export function duck(yes) { if (ctx) { wind.gain.setTargetAtTime(yes ? 0.012 : 0.05, now(), 0.3); room.gain.setTargetAtTime(yes ? 0.15 : 1, now(), 0.3); } }

// a short piece of filtered noise
function hiss(at, dur, type, freq, vol, attack = 0.003, q = 0.8, to = freq) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise;
  f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, at); f.frequency.exponentialRampToValueAtTime(to, at + dur);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  s.connect(f).connect(g).connect(out); s.start(at, Math.random() * 3); s.stop(at + dur + 0.02);
}
function tone(at, freq, vol, dur, to = freq) {
  const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(freq, at); o.frequency.exponentialRampToValueAtTime(to, at + dur);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(out); o.start(at); o.stop(at + dur + 0.02);
}
export function crack() {
  if (!ctx) return; const t = now();
  hiss(t, 0.05, 'highpass', 2600, 0.5); tone(t, 210, 0.35, 0.12, 70);                          // the first crack
  hiss(t + 0.16, 0.09, 'bandpass', 1900, 0.9); tone(t + 0.16, 150, 0.4, 0.16, 50);               // it gives way
  for (let i = 0; i < 9; i++) hiss(t + 0.24 + Math.random() * 0.55, 0.025, 'highpass', 3000 + Math.random() * 3500, 0.12);   // crumbs
}
export function shimmer() { if (ctx) [587, 740, 880, 1175, 1480].forEach((f, i) => tone(now() + i * 0.09, f, 0.045, 1.8)); }
export function paper(vol = 0.16) { if (!ctx) return; const t = now(); hiss(t, 0.42, 'bandpass', 1500, vol, 0.12, 0.7, 4200); hiss(t + 0.2, 0.2, 'highpass', 5000, vol * 0.5, 0.05); }
export function knock() { if (ctx) { tone(now(), 170, 0.22, 0.09, 110); tone(now() + 0.12, 170, 0.18, 0.09, 110); } }
export function scratch() { // called for each written letter, a pen stroke every now and then
  if (!ctx) return; const t = now(); if (writing && t < writing) return;
  const d = 0.05 + Math.random() * 0.07; writing = t + d + Math.random() * 0.05; hiss(t, d, 'bandpass', 3200 + Math.random() * 1800, 0.028, 0.015, 1.4);
}

// ── the song: slow chords, and a melody that gets fuller with every opened letter (0 to 1) ──
const BEAT = 60 / 66 / 2, CHORDS = [[41, 57, 60, 64], [38, 57, 60, 65], [46, 58, 62, 65], [48, 55, 60, 64]];
const TUNE = [[0, 72], [3, 76], [4, 77], [8, 81], [11, 79], [16, 77], [19, 74], [20, 72], [24, 69], [27, 72], [32, 74], [35, 77], [36, 82], [40, 81], [43, 77], [48, 79], [51, 76], [54, 74], [56, 72], [60, 67]];
export function fuller(k) { level = k; }
function note(at, midi, vol, dur, type = 'triangle') {
  const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(), hz = 440 * 2 ** ((midi - 69) / 12); o.type = type; o.frequency.value = hz; f.type = 'lowpass'; f.frequency.setValueAtTime(hz * 5, at); f.frequency.exponentialRampToValueAtTime(hz * 1.4, at + dur * 0.6);
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + (dur > 5 ? 2 : 0.012)); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); o.connect(f).connect(g).connect(room); o.start(at); o.stop(at + dur + 0.05);
}
function play() {
  if (at === null && ctx.state !== 'running') return; if (next < now()) next = now() + 0.05;
  while (next < now() + 0.3) {
    const chord = CHORDS[Math.floor(step / 16)], s = step % 16;
    if (s === 0) for (const n of chord.slice(1)) note(next, n, 0.022, BEAT * 18, 'sawtooth');
    if (s % 8 === 0) note(next, chord[0] + (s ? 7 : 0), 0.1, 2.6);
    TUNE.forEach(([at, n], i) => { if (at === step && (i * 7) % 20 < 5 + level * 15) { note(next, n, 0.11, 2.4); if (level > 0.7) note(next + 0.012, n + 12, 0.03, 1.8); } });
    if (level > 0.45 && step % 2) note(next, chord[1 + (((step - 1) / 2) % 3)] + 12, 0.022, 1);
    step = (step + 1) % 64; next += BEAT;
  }
}
export function grow() { if (!ctx) return; const t = now() + 0.1; hiss(t, 5, 'bandpass', 300, 0.09, 2.4, 0.6, 2600); [53, 57, 60, 65, 69, 72, 77, 81, 84].forEach((n, i) => note(t + 0.4 + i * 0.52, n, 0.09, 3)); }
export function rush() { if (!ctx) return; const t = now(); hiss(t, 3.2, 'bandpass', 500, 0.13, 1.3, 0.7, 3200); [65, 69, 72, 77, 81, 84, 89].forEach((n, i) => note(t + 0.3 + i * 0.33, n, 0.07, 3)); }
export function settle() { if (!ctx) return; const t = now(); hiss(t, 2.6, 'bandpass', 2600, 0.09, 0.5, 0.7, 400); [84, 81, 77, 72, 69, 65].forEach((n, i) => note(t + 0.2 + i * 0.28, n, 0.07, 3)); }

export function drop(i) { if (!ctx) return; const t = now(); hiss(t, 0.45, 'bandpass', 3800, 0.06, 0.05, 0.7, 1400); note(t + 0.4, [77, 81, 84, 86, 89, 93][i % 6], 0.09, 2.2); }
export function leaves() { if (!ctx) return; const t = now(); hiss(t, 2.8, 'bandpass', 2400, 0.07, 1.1, 0.7, 5200); [77, 81, 84, 89, 84, 89, 93].forEach((n, i) => note(t + 0.15 + i * 0.3, n, 0.05, 2.4)); }
export function burst() { if (!ctx) return; const t = now(); hiss(t, 1.1, 'bandpass', 900, 0.13, 0.12, 0.7, 4200); }
// the same sounds, rendered to a file for the reel. events: [[seconds, name, ...arguments]]
export async function render(events, seconds, all) {
  ctx = new OfflineAudioContext(2, Math.ceil(seconds * 48000), 48000); at = 0; setup(); const list = [...events];
  for (let t = 0; t < seconds; t += 0.05) { at = t; while (list.length && list[0][0] <= t) { const [when, name, ...args] = list.shift(); at = when; all[name](...args); at = t; } play(); }
  const done = await ctx.startRendering(); at = null; return done;
}
