import '@fontsource/newsreader/latin-400.css';
import '@fontsource/newsreader/latin-400-italic.css';
import '@fontsource/nanum-pen-script/latin-400.css';
import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { intro, letters, to, treeWords } from './letters.js';
import { makeTree } from './tree.js';
import { loadPhoto, makeMemory, makePuff } from './memory.js';
import { breakSeal, makeEnvelope, makeSheet } from './paper.js';
import * as liveSound from './sound.js';

// ── reel mode, only on this computer: the page plays itself in a 9:16 frame. See REEL.md ──
const mode = import.meta.env.DEV ? new URLSearchParams(location.search).get('reel') : null, reel = mode !== null, capture = mode === 'capture';
const app = { t: 0, events: [], stage: 458, write: 33, pictures: 1 };      // stage: how much of the frame the scene gets above the code editor
if (reel) document.documentElement.classList.add('reel');
const sound = capture ? new Proxy({}, { get: (_, name) => (...args) => { app.events.push([app.t, name, ...args]); return true; } }) : liveSound;
const tall = () => (reel ? app.stage : innerHeight);      // height of the scene

const $ = (id) => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
// The animations are the point of this site, so they always play. Add ?calm to the address to skip them.
const calm = new URLSearchParams(location.search).has('calm'), N = letters.length, nameOf = (l) => l.label.join(' ');
await Promise.all(['40px "Nanum Pen Script"', 'italic 40px Newsreader'].map((f) => document.fonts.load(f)));
document.title = `A tree for ${to}`; $('intro').querySelector('h1').append(...intro.map((t) => make('span', '', t)));

// ── which letters were opened, remembered on this device. Add ?reset to the address to seal them again ──
const KEY = 'letter-tree'; let opened = new Set();
try { if (new URLSearchParams(location.search).has('reset')) { localStorage.removeItem(KEY); history.replaceState(null, '', location.pathname); } opened = new Set((!reel && JSON.parse(localStorage.getItem(KEY))) || []); } catch { /* storage is off */ }
const remember = (l) => { opened.add(nameOf(l)); if (reel) return; try { localStorage.setItem(KEY, JSON.stringify([...opened])); } catch { /* storage is off */ } };
function opensAt(l) { if (!l.opensOn) return 0; const [, y, m, d] = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(l.opensOn) || [], date = new Date(y, m - 1, d); return date.getDate() === +d && date.getMonth() === m - 1 ? date.getTime() : NaN; }
const locked = (l) => !reel && !(Date.now() >= opensAt(l));
function timeLeft(l) {
  const at = opensAt(l); if (Number.isNaN(at)) return 'check opensOn';
  const now = new Date(), days = Math.round((at - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5), hours = Math.floor((at - now) / 36e5), minutes = Math.ceil((at - now) / 6e4);
  return days > 1 ? `in ${days} days` : hours >= 6 ? 'tomorrow' : hours >= 1 ? `in ${hours} hour${hours > 1 ? 's' : ''}` : `in ${minutes} minute${minutes > 1 ? 's' : ''}`;
}

// ── scene ──
let renderer; try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); } catch (e) { $('seed').querySelector('span').textContent = 'This needs a browser with 3D graphics turned on.'; throw e; }
$('scene').append(renderer.domElement);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 1, 400);
{ const c = document.createElement('canvas'); c.width = 4; c.height = 512; const g = c.getContext('2d'), d = g.createLinearGradient(0, 0, 0, 512); ['#05060f', '#0b1024', '#1b1730', '#0a0810'].forEach((s, i) => d.addColorStop(i / 3, s)); g.fillStyle = d; g.fillRect(0, 0, 4, 512); scene.background = new THREE.CanvasTexture(c); scene.background.colorSpace = THREE.SRGBColorSpace; }
{ const p = []; for (let i = 0; i < 420; i++) { const a = Math.random() * 6.28, y = Math.random() * 1.1 - 0.15; p.push(Math.cos(a) * 160, y * 130, Math.sin(a) * 160); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, color: '#aab4dd', transparent: true, opacity: 0.6 }))); }
const glowMap = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), d = g.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = Math.max(0, 1 - Math.hypot((i % 256) - 127.5, (i >> 8) - 127.5) / 126) ** 3.2 * 255; d.data.set([255, 255, 255, Math.floor(v + Math.random() * Math.min(1, v * 8))], i * 4); } g.putImageData(d, 0, 0); return new THREE.CanvasTexture(c); })();
const glow = (color, size, opacity) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(size); scene.add(s); return s; };
const tree = makeTree(treeWords, N); scene.add(tree.group);
const seedling = glow('#ffd79a', 2.4, 1); seedling.position.set(0, 0.35, 0);
// the seed is two halves of a shell. They break apart when the tree starts
const shell = new THREE.Group(), halves = [-1, 1].map((side) => {
  const c = document.createElement('canvas'); c.width = 200; c.height = 256; const g = c.getContext('2d'), zig = [[100, 0], [88, 44], [112, 84], [90, 128], [110, 172], [94, 214], [100, 256]];
  g.beginPath(); zig.forEach(([x, y]) => g.lineTo(x, y)); g.lineTo(side < 0 ? 0 : 200, 256); g.lineTo(side < 0 ? 0 : 200, 0); g.clip();
  const f = g.createRadialGradient(72, 92, 8, 100, 140, 130); f.addColorStop(0, '#f3c27c'); f.addColorStop(0.45, '#b9783c'); f.addColorStop(1, '#5b3318'); g.fillStyle = f; g.fill(new Path2D('M100 6C150 56 186 112 180 168C174 224 138 250 100 250S26 224 20 168C14 112 50 56 100 6Z'));
  g.strokeStyle = '#6b3d1c'; g.lineWidth = 3; for (const k of [-46, -24, 24, 46]) { g.beginPath(); g.moveTo(100 + k * 0.4, 44); g.quadraticCurveTo(100 + k * 1.7, 140, 100 + k * 0.5, 232); g.stroke(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.92).translate(0, 0.46, 0), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide })); shell.add(m); return m;
}); shell.position.set(0, 0.06, 0.4); shell.renderOrder = 3; scene.add(shell);
const stageGlow = glow('#ffc37a', 9, 0);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.36, 0.4, 0.86);
composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloomPass); composer.addPass(new OutputPass());

// ── letters on their threads ──
const threads = new THREE.Group(); scene.add(threads);
const items = letters.map((letter, i) => {
  const swing = new THREE.Group(), env = makeEnvelope(letter, opened.has(nameOf(letter)) && !locked(letter)); swing.add(env.group); threads.add(swing);
  const thread = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, -1, 0)]), new THREE.LineBasicMaterial({ color: '#e8b87a', transparent: true, opacity: 0.55 })); swing.add(thread);
  const light = glow('#ffb060', 3.4, 0.12), button = make('button'), when = make('span'); button.type = 'button'; button.append(when); button.onclick = () => tap(i); $('pins').append(button);
  return { letter, swing, env, thread, light, button, when, show: 0, drop: 0, length: 1, p: i * 1.9, away: false };
});
const groupOf = [];        // which part of the crown belongs to which letter
function hang() {
  const narrow = !reel && camera.aspect < 0.95, size = narrow ? 1.75 : 1.95;
  items.forEach((it, i) => {
    let x, y, z = 3;
    if (narrow) { const row = Math.floor(i / 2), rows = Math.ceil(N / 2), side = i % 2 ? 1 : -1, inner = row % 2; x = side * (inner ? 1.45 : 2.45); y = 5.2 - row * (3.9 / Math.max(2, rows)) * 1.28 + (i % 2) * 0.2; z = inner ? 4 : 3; }
    else { const k = N > 1 ? i / (N - 1) : 0.5; x = (k - 0.5) * 9.6; if (Math.abs(x) < 1.15) x = 1.15 * (x < 0 ? -1 : 1); y = [4.5, 2.2, 4, 2.4, 4.6, 2.1][i % 6]; z = 2.6 + (i % 2) * 0.8; }
    const b = tree.branchAbove(x * 0.8, 7.4), top = V(x * 0.86 + b[0] * 0.14, Math.max(y + 2.1, b[1]), z * 0.7 + b[2] * 0.3);
    it.swing.position.copy(top); it.length = Math.hypot(top.x - x, top.y - y, top.z - z) - size * 0.34; it.lean = Math.atan2(x - top.x, top.y - y); it.pitch = -Math.atan2(z - top.z, top.y - y);
    if (!it.away) it.env.group.position.set(0, -it.length - size * 0.34, 0); it.size = size;      // not the one in your hands it.thread.scale.y = it.length;
  });
  [...items.keys()].sort((a, b) => items[a].env.group.getWorldPosition(V()).x - items[b].env.group.getWorldPosition(V()).x).forEach((i, k) => { groupOf[i] = k; });
}
function label() { items.forEach(({ letter, button, when }) => { const shut = locked(letter), t = shut ? timeLeft(letter) : ''; if (when.textContent !== t) when.textContent = t; button.setAttribute('aria-label', `${nameOf(letter)}${shut ? `, locked, ${t}` : opened.has(nameOf(letter)) ? ', already opened' : ', sealed'}`); }); }
label(); setInterval(label, 15000);

// ── camera ──
const CENTER = 5.7, view = { dist: 22, yaw: 0, drag: 0, x: 0, tx: 0, y: 0, ty: 0, zoom: 0, focus: 0.9, mag: 1, magTo: 1, px: 0, pxTo: 0, py: 0, pyTo: 0 };
const half = (z) => (view.dist - z) * Math.tan((camera.fov * Math.PI) / 360);      // half the visible height at depth z
function frameView() {
  const w = innerWidth, h = tall(); camera.aspect = w / h; view.dist = Math.max(19.5, 3 + (reel ? 6.3 : 3.75) / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect));
  if (reel) camera.setViewOffset(w, h, 0, 0, w, innerHeight); camera.updateProjectionMatrix();
}
function resize() {
  const w = innerWidth, h = innerHeight; frameView();
  renderer.setPixelRatio(ratio()); renderer.setSize(w, h); composer.setPixelRatio(ratio()); composer.setSize(w, h); bloomPass.setSize(w * ratio() * 0.5, h * ratio() * 0.5);
  hang(); $('seed').style.setProperty('--y', `${(0.5 + (CENTER - 0.35) / (2 * half(0))) * tall() - 30}px`);
}
// more pixels than the screen has, which also smooths the edges. A slow computer gets fewer, but never less than the screen itself
let quality = 0; const sharp = () => [...new Set([1.5, 1.25, 1].map((k) => Math.min(2, Math.max(1, devicePixelRatio) * k)))], ratio = () => (capture ? devicePixelRatio : sharp()[Math.min(quality, sharp().length - 1)]);
addEventListener('resize', resize);
// ── coming closer: the mouse wheel, a trackpad, or two fingers. It zooms towards the place you point at ──
const reachAt = (mag) => (view.dist / mag - 3) * Math.tan((camera.fov * Math.PI) / 360);
const pan = (x, y) => { const k = 1 - 1 / view.magTo; view.pxTo = clamp(x, -9 * k, 9 * k); view.pyTo = clamp(y, -8 * k, 7.5 * k); };
function closer(factor, clientX, clientY) {
  if (phase !== 'free' || current) return; const was = reachAt(view.magTo); view.magTo = clamp(view.magTo * factor, 1, 3); const d = was - reachAt(view.magTo);
  pan(view.pxTo + ((clientX / innerWidth) * 2 - 1) * d * camera.aspect, view.pyTo + (1 - (clientY / innerHeight) * 2) * d);
}
addEventListener('wheel', (e) => { e.preventDefault(); closer(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -160, 160) * (e.ctrlKey ? 0.01 : 0.0022)), e.clientX, e.clientY); }, { passive: false });
const fingers = new Map(); let spread = 0;
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { fingers.set(e.pointerId, e); spread = 0; } });
addEventListener('pointermove', (e) => {
  if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, e); if (fingers.size !== 2) return; held = null;
  const [a, b] = [...fingers.values()], now = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (spread) closer(now / spread, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2); spread = now;
});
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => { fingers.delete(e.pointerId); spread = 0; });
let held = null; const pointer = { x: 99, y: 99, on: 0 };
addEventListener('pointerdown', (e) => { held = { x: e.clientX, y: e.clientY, drag: view.drag, px: view.pxTo, py: view.pyTo }; aim(e); if (phase === 'grow' && time - planted > 0.6) haste = 5; });
addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { view.tx = (e.clientX / innerWidth) * 2 - 1; view.ty = (e.clientY / innerHeight) * 2 - 1; } if (held && !current) { // from far away a drag turns the tree, from close by it moves the picture
    if (view.magTo > 1.05) { const h = reachAt(view.magTo); pan(held.px - ((e.clientX - held.x) / innerWidth) * 2 * h * camera.aspect, held.py + ((e.clientY - held.y) / innerHeight) * 2 * h); } else view.drag = held.drag + ((e.clientX - held.x) / innerWidth) * 2.4;
  } aim(e); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => { held = null; if (e.pointerType !== 'mouse') pointer.on = 0; });
function aim(e) { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = 1 - (e.clientY / innerHeight) * 2; pointer.on = 1; }

// ── tweens, all on one clock ──
let time = 0; const tweens = new Set();
const ease = (x) => x * x * x * (x * (x * 6 - 15) + 10), out = (x) => 1 - (1 - x) ** 3, back = (x) => 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;
const tween = (seconds, step, curve = ease) => new Promise((done) => { tweens.add({ from: time, seconds: calm ? 0.01 : seconds, step, curve, done }); });
const fall = (x) => { if (x < 0.36) return (x / 0.36) ** 2; const u = (x - 0.36) / 0.64; return 1 - 0.2 * Math.exp(-4 * u) * Math.abs(Math.sin(u * 9.42)) * (1 - u); };      // falls, then bounces on its thread
const wait = (s) => tween(s, () => {});
let hintTimer; function hint(text, stay) { $('hint').textContent = text; $('hint').classList.toggle('on', !!text); clearTimeout(hintTimer); if (text && !stay) hintTimer = setTimeout(() => $('hint').classList.remove('on'), 5200); }

// ── growing the tree ──
let phase = 'intro', dim = 1, dimTo = 1, haste = 1, planted = 0;      // tapping while it grows hurries it up
const blooming = () => items.filter((it) => opened.has(nameOf(it.letter)) && !locked(it.letter)).length / Math.max(1, items.filter((it) => !locked(it.letter)).length);
$('seed').onclick = async () => {
  if (phase !== 'intro') return; phase = 'grow'; planted = time; sound.wake(); $('intro').classList.add('gone'); $('intro').inert = true; $('sound').hidden = false;
  // 1. the camera comes down to the seed. It trembles and breaks open
  const z0 = view.zoom, f0 = view.focus; tween(1.5, (k) => { view.zoom = z0 + (1 - z0) * k; view.focus = f0 + (0.9 - f0) * k; }); await tween(1.15, (k, t) => { shell.rotation.z = Math.sin(t * 46) * 0.13 * t; shell.scale.setScalar(1 + t * 0.12); seedling.scale.setScalar(2.4 + k * 1.4); });
  sound.crack(); sound.grow(); shell.rotation.z = 0;
  tween(1.1, (k, t) => { halves.forEach((m, i) => { const s = i ? 1 : -1; m.rotation.z = -s * k * 1.25; m.position.set(s * k * 0.34, Math.sin(Math.min(1, t * 1.3) * Math.PI) * 0.12, 0); }); }, out);
  tween(1.6, (k) => { seedling.material.opacity = 1 - k; seedling.scale.setScalar(3.8 + k * 6); });
  // 2. a shoot climbs out, becomes the trunk, and splits into branch after branch. The camera follows it up
  await tween(5.4, (k, t) => { tree.grown.value = t; view.focus = 0.9 + 5.2 * clamp(t * 1.5); view.zoom = 1 - ease(clamp((t - 0.06) / 0.74)); halves.forEach((m) => { m.material.opacity = 1 - clamp(t * 2.5 - 0.8); }); }, (x) => x);
  shell.visible = false;
  // 3. leaves unfold on every twig
  sound.leaves(); await tween(2.7, (k) => { tree.leaf.value = k; }, (x) => x);
  // 4. the letters drop out of the leaves, each on its own thread
  sound.fuller(blooming()); tween(1.5, (k) => { tree.full.value = k * blooming(); });
  await Promise.all(items.map(async (it, i) => {
    await wait(i * 0.34); sound.drop(i); tree.drops.value[i].set(it.swing.position.x, it.swing.position.y, it.swing.position.z, time);
    tween(0.4, (k) => { it.show = k; }, out); wait(0.5).then(() => { it.kick = time; });
    await tween(1.5, (k) => { it.drop = k; }, fall);
    if (opened.has(nameOf(it.letter)) && !locked(it.letter)) tween(1.6, (k) => { tree.bloom.value[groupOf[i]] = k; }, out);
  }));
  phase = 'free'; if (!reel) haste = 1; $('pins').classList.add('on');
  hint(N === 1 ? 'One letter hangs in it. Open it when you need it.' : `${['', '', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'][N] || N} letters hang in it. Open one when you need it.`);
  app.onFree?.();
};
$('sound').onclick = () => { const on = sound.toggle(); $('sound').textContent = on ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', on); };

// ── opening a letter ──
let current = null; const running = new Set();
function tap(i) {
  if (current || phase !== 'free') return; const { letter } = items[i];
  if (locked(letter)) { sound.knock(); items[i].kick = time; const at = opensAt(letter); return hint(Number.isNaN(at) ? `Check opensOn for “${nameOf(letter)}”. It should look like 2027-01-10.` : `Not yet. This one opens on ${new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.`); }
  history.pushState({ letter: i }, ''); show(i);
}
const nextTap = (text, me) => new Promise((r) => { const b = $('next'); b.textContent = text; b.hidden = false; b.focus({ preventScroll: true }); app.onPrompt?.(text); me.press = b.onclick = () => { b.hidden = true; me.press = null; b.onclick = null; r(); }; });
$('scene').addEventListener('click', () => current?.press?.());       // tapping anywhere works too
$('back').onclick = () => history.back();

async function show(i) {
  const it = items[i], { letter, env } = it, again = opened.has(nameOf(letter)), me = current = { i, stop: [] }, gone = () => current !== me || me.leaving;
  phase = 'letter'; it.away = true; view.magTo = 1; view.pxTo = view.pyTo = 0; dimTo = 0.34; hint(''); $('pins').classList.remove('on'); $('pins').inert = true; $('stage').hidden = false; $('stage').setAttribute('aria-label', nameOf(letter)); $('next').hidden = true; $('caption').classList.remove('on'); $('back').focus({ preventScroll: true });
  const photo = loadPhoto(letter.photo || ''), sheet = me.sheet = makeSheet(letter), Z = 9, h = half(Z), w = h * camera.aspect;
  // the thread lets go, the envelope falls a little and then comes to you
  scene.attach(env.group); const p0 = env.group.position.clone(), q0 = env.group.quaternion.clone(), s0 = env.group.scale.x, size = Math.min(w * 1.62, h * 1.05), target = V(0, CENTER - h * 0.06, Z), flat = new THREE.Quaternion();
  sound.paper(0.07); it.thread.visible = false;
  await tween(1.25, (k, t) => { env.group.position.lerpVectors(p0, target, k); env.group.position.y -= Math.sin(Math.min(1, t * 1.6) * Math.PI) * 0.9; env.group.quaternion.slerpQuaternions(q0, flat, k); env.group.rotation.z += Math.sin(t * Math.PI * 2) * 0.12 * (1 - t); env.group.scale.setScalar(s0 + (size - s0) * k); env.tint(0.8 - 0.04 * k); }); if (gone()) return;
  if (!again) {
    await nextTap('Break the seal', me); if (gone()) return;
    remember(letter); sound.crack(); navigator.vibrate?.([12, 130, 30]); if (calm) env.seal.visible = false; else running.add(breakSeal(env, scene)); $('back').focus({ preventScroll: true }); await wait(0.42); if (gone()) return;
    sound.paper(0.1); await tween(0.95, (k, t) => { env.open(k); env.group.scale.setScalar(size * (1 + Math.sin(t * Math.PI) * 0.05)); }); if (gone()) return;
  }
  sound.shimmer(); stageGlow.position.copy(target).setZ(Z - 1); tween(0.8, (k) => { stageGlow.material.opacity = 0.22 * k; stageGlow.scale.setScalar(size * 2.2); });
  // words pour out of the open envelope, and the letter comes up behind them
  const Zr = Z + 1, hr = half(Zr), wr = hr * camera.aspect, readS = Math.min((wr * 1.8) / 3, (hr * 1.66) / 4);
  if (!calm) { const puff = me.puff = makePuff(letter, { page: V(target.x, target.y - size * 0.05, Z - size * 0.002), mouth: V(target.x, target.y + size * 0.34, Z), right: V(1, 0, 0), size, sheet: V(0, CENTER + hr * 0.1, Zr), sheetSize: readS }); scene.add(puff.mesh); sound.burst(); tween(4, (k) => { puff.out.value = k; }, (x) => x).then(() => { puff.dispose(); me.puff = null; }); await wait(0.75); if (gone()) return; }
  sound.paper(0.15); const from = again ? 0.36 : 0; await tween(0.6, (k) => env.letterOut(from + (1 - from) * k)); if (gone()) return;
  // the folded sheet takes the place of the paper in the envelope, comes forward and opens
  const start = env.paper.getWorldPosition(V()), Z2 = Z + 1, h2 = half(Z2), w2 = h2 * camera.aspect, read = Math.min((w2 * 1.8) / 3, (h2 * 1.66) / 4), readAt = V(0, CENTER + h2 * 0.1, Z2); scene.add(sheet.group);
  env.paper.visible = false; const e0 = env.group.position.clone(); sheet.group.scale.setScalar((size * 0.87) / 3); sheet.group.position.copy(start);
  tween(0.8, (k) => { env.group.position.set(e0.x, e0.y - k * h * 2.6, e0.z - k); }, (x) => x * x).then(() => { if (!me.leaving) env.group.visible = false; }); const s1 = sheet.group.scale.x;
  wait(0.35).then(() => sound.paper()); tween(1.35, (k, t) => sheet.fold(clamp(t * 1.35 - 0.35)));
  await tween(calm ? 0.01 : 1.35, (k) => { sheet.group.position.lerpVectors(start, readAt, k); sheet.group.scale.setScalar(s1 + (read - s1) * k); sheet.uniforms.uLight.value = 0.8; }); if (gone()) return;
  if (me.puff) { await wait(0.85); if (gone()) return; }      // the words land first
  $('text').replaceChildren(...letter.text.map((t) => make('p', '', t)));
  if (again) sheet.write(1e9); else {
    let fast = false; me.press = () => { fast = true; }; let n = 0;      // tap to skip the writing
    await new Promise((done) => { running.add((dt) => { if (gone() || fast || calm || n >= sheet.total) { sheet.write(1e9); done(); return false; } n += dt * app.write; sheet.write(n); sound.scratch(); return true; }); }); me.press = null; if (gone()) return;
  }
  await nextTap('Let the words fly', me); if (gone()) return;

  // ── the letter goes back into its envelope, and its words burst out ──
  const image = await photo; if (gone()) return; $('back').focus({ preventScroll: true });
  const PZ = 4, hp = half(PZ), wp = hp * camera.aspect, R = Math.min(wp * 0.93, hp * 0.53), photoAt = V(0, CENTER + hp * 0.93 - R - hp * (camera.aspect < 0.95 ? 0.1 : 0), PZ), es = Math.min(half(7.5) * camera.aspect * 1.25, half(7.5) * 0.66), pageAt = V(0, CENTER - half(7.5) * 0.57, 7.5), tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.32, 0, 0));
  const up = V(0, 1, 0).applyQuaternion(tilt), right = V(1, 0, 0).applyQuaternion(tilt), face = V(0, 0, 1).applyQuaternion(tilt), inside = (y, z = -0.006) => pageAt.clone().addScaledVector(up, y * es).addScaledVector(face, z * es);
  const memory = me.memory = makeMemory(letter, image, tree.homes[groupOf[i]], { page: inside(-0.02, -0.001), pageRight: right, pageUp: up, pageSize: { x: es * 0.85, y: es * 0.4 }, mouth: inside(0.36, 0.01), photo: photoAt, radius: R }); scene.add(memory.group);
  // the envelope comes back with its flap open, and the letter folds itself up above it
  sound.paper(0.1); dimTo = 0.13; tween(1.6, (k) => { stageGlow.position.lerpVectors(target, pageAt, k).setZ(6.6); stageGlow.material.opacity = 0.22 + k * 0.1; });
  const below = pageAt.clone().setY(pageAt.y - half(7.5) * 1.2), above = inside(0.62), pocket = inside(-0.06); env.open(1); env.paper.visible = false; env.group.visible = true; env.group.quaternion.copy(tilt);
  tween(1.2, (k) => { if (me.leaving) return; env.group.position.lerpVectors(below, pageAt, k); env.group.scale.setScalar(es); env.tint(0.8); }, out);
  await tween(1.5, (k, t) => { sheet.fold(1 - clamp(t * 1.5)); sheet.group.position.lerpVectors(readAt, above, k); sheet.group.quaternion.slerpQuaternions(flat, tilt, k); sheet.group.scale.setScalar(read + ((es * 0.87) / 3 - read) * k); sheet.group.scale.z *= 1 - 0.92 * clamp(t * 1.5); }); if (gone()) return;
  sound.paper(0.12); await tween(0.6, (k) => { sheet.group.position.lerpVectors(above, pocket, k); }); if (gone()) return;
  env.group.attach(sheet.group); me.inside = true;
  // it trembles, light comes out, and then the words
  const shake = (amount) => { if (me.leaving) return; env.group.quaternion.copy(tilt); env.group.rotateZ(Math.sin(time * 38) * amount); env.group.position.copy(pageAt).addScaledVector(up, Math.abs(Math.sin(time * 21)) * amount * es * 0.5); };
  sound.shimmer(); await tween(0.75, (k, t) => { shake(0.05 * t); stageGlow.material.opacity = 0.32 + 0.35 * t; stageGlow.scale.setScalar(es * (2.2 + t)); }); if (gone()) return;
  sound.burst(); sound.rush(); tween(3.2, (k, t) => { shake(0.045 * (1 - t)); if (!me.leaving) stageGlow.material.opacity = 0.67 - 0.45 * t; });
  tween(6.2, (k, t) => { if (!me.leaving) memory.photo.material.opacity = clamp(t * 4 - 3) * 0.42; });
  await tween(5.6, (k) => { memory.form.value = k; }, (x) => x); if (gone()) return;
  const down = pageAt.clone().setY(pageAt.y - half(7.5) * 1.2); tween(1.2, (k) => { if (!me.leaving) env.group.position.lerpVectors(pageAt, down, k); }).then(() => { if (!me.leaving) env.group.visible = false; });      // empty now, it makes room for the caption
  $('caption').textContent = letter.caption || ''; $('caption').style.setProperty('--y', `${(0.5 - (photoAt.y - R * 1.1 - CENTER) / (2 * hp)) * tall()}px`); $('caption').classList.add('on'); app.onMemory?.();
  if (letter.voice && !reel) $('extra').append(voiceNote(letter.voice, me));
}

function voiceNote(src, me) {
  const b = make('button', 'voice'), bar = make('i'), text = make('span', '', '▶  Voice note'), audio = new Audio(); b.type = 'button'; b.append(bar, text); audio.preload = 'metadata'; audio.src = src;
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, known = () => Number.isFinite(audio.duration);
  const idle = () => { text.textContent = `▶  Voice note${known() ? `, ${clock(Math.round(audio.duration))}` : ''}`; b.style.setProperty('--p', 0); sound.duck(false); };
  audio.onloadedmetadata = () => { if (audio.paused) idle(); }; audio.onended = idle; audio.onerror = () => { text.textContent = 'Voice note could not load'; b.disabled = true; sound.duck(false); };
  audio.ontimeupdate = () => { if (audio.paused) return; text.textContent = `❚❚  ${clock(audio.currentTime)}`; if (known()) b.style.setProperty('--p', audio.currentTime / audio.duration); };
  b.onclick = () => { if (audio.paused) { sound.duck(true); audio.play().catch(() => { if (!audio.error) idle(); }); } else { audio.pause(); text.textContent = '▶  Continue'; sound.duck(false); } };
  me.stop.push(() => { audio.pause(); sound.duck(false); }); return b;
}

// ── putting it back: the words become blossoms ──
async function hide() {
  const me = current; if (!me || me.leaving) return; me.leaving = true; me.press = null; me.stop.forEach((f) => f());
  const it = items[me.i], { env, letter } = it, was = opened.has(nameOf(letter)); $('stage').hidden = true; $('extra').replaceChildren(); $('text').replaceChildren(); dimTo = 1;
  const g0 = stageGlow.material.opacity, sheet = me.sheet, s = sheet.group.scale.x, y = sheet.group.position.y;
  if (me.puff) me.puff.mesh.visible = false; if (me.inside) sheet.group.visible = false;
  tween(0.8, (k) => { stageGlow.material.opacity = g0 * (1 - k); sheet.uniforms.uAlpha.value = 1 - k; sheet.group.scale.setScalar(s * (1 - k * 0.3)); sheet.group.position.y = y - k * 1.5; }).then(() => sheet.dispose());
  const group = groupOf[me.i], b0 = tree.bloom.value[group];
  // the envelope goes back to its thread
  const eGo = env.group.position.clone(), eScale = env.group.scale.x, eTurn = env.group.quaternion.clone(), level = new THREE.Quaternion(); env.paper.visible = env.group.visible = true; if (was) { env.open(1); env.letterOut(0.36); env.seal.visible = false; }
  const home = it.swing.localToWorld(V(0, -it.length - it.size * 0.34, 0)); if (eGo.y < CENTER - 6) eGo.set(home.x * 2, CENTER - 9, 5);
  const goBack = tween(1.3, (k) => { env.group.position.lerpVectors(eGo, home, k); env.group.quaternion.slerpQuaternions(eTurn, level, k); env.group.scale.setScalar(eScale + (it.size - eScale) * k); env.tint(0.76); }).then(() => { it.swing.add(env.group); env.group.position.set(0, -it.length - it.size * 0.34, 0); env.group.rotation.set(0, 0, 0); it.thread.visible = true; it.away = false; it.kick = time; });
  if (me.memory) {
    const { memory } = me, o = memory.photo.material.opacity; sound.settle(); tween(0.7, (k) => { memory.photo.material.opacity = o * (1 - k); });
    if (was) wait(1.7).then(() => tween(1.9, (k) => { tree.bloom.value[group] = Math.max(b0, k); }, out));
    await tween(3.8, (k) => { memory.fall.value = k; }, (x) => x); memory.dispose();
  } else { if (was) tween(1.6, (k) => { tree.bloom.value[group] = Math.max(b0, k); }, out); await goBack; }
  const f0 = tree.full.value, f1 = blooming(); sound.fuller(f1); tween(1.5, (k) => { tree.full.value = f0 + (f1 - f0) * k; });
  current = null; phase = 'free'; $('pins').inert = false; $('pins').classList.add('on'); app.onHome?.(); label(); it.button.focus({ preventScroll: true });
  if (was && f1 === 1 && f0 < 0.999) hint('Every letter is open. The whole tree is in bloom.');
}
addEventListener('popstate', hide); if (history.state?.letter !== undefined) history.replaceState(null, '');
addEventListener('keydown', (e) => {
  if (!current || current.leaving) return; if (e.key === 'Escape') { history.back(); return; } if (e.key !== 'Tab') return;
  const f = [...$('stage').querySelectorAll('button:not(:disabled):not([hidden])'), $('sound')], at = f.indexOf(document.activeElement); e.preventDefault(); f[(at + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
});

// ── every frame ──
resize(); const tmp = V(), corner = V(), cool = (rate, dt) => 1 - Math.exp(-dt * rate); let last = performance.now(), slow = 0, seen = 0;
function frame(now) {
  const real = Math.max(0, now - last) / 1000, dt = Math.min(0.1, real); last = now; time += dt * haste; app.t += dt; app.tick?.(dt);
  // slower computers get a lighter picture
  if (!capture && !document.hidden && real < 0.5 && ++seen > 40) { slow += (real - slow) * 0.03; if (slow > 0.047 && seen > 130) { seen = 40; slow = 0.02; if (quality === 1 && bloomPass.enabled) bloomPass.enabled = false; else if (quality < sharp().length - 1) { quality++; resize(); } } }
  for (const t of [...tweens]) { const x = clamp((time - t.from) / t.seconds); t.step(t.curve(x), x); if (x >= 1) { tweens.delete(t); t.done(); } }
  for (const f of [...running]) if (!f(dt)) running.delete(f);
  dim += (dimTo - dim) * cool(2.6, dt); tree.set(time, dim);
  view.x += (view.tx - view.x) * cool(3, dt); view.y += (view.ty - view.y) * cool(3, dt); if (!held) view.drag *= 1 - cool(0.5, dt);
  const yaw = current ? 0 : clamp(view.drag, -1.1, 1.1) + Math.sin(time * 0.16) * 0.1 + view.x * 0.1; view.yaw += (yaw - view.yaw) * cool(current ? 5 : 4, dt);
  for (const k of ['mag', 'px', 'py']) view[k] += (view[k + 'To'] - view[k]) * cool(7, dt);
  const near = (view.dist * (1 - 0.68 * view.zoom)) / view.mag, sx = Math.cos(view.yaw) * view.px, sz = -Math.sin(view.yaw) * view.px, eye = CENTER + (view.focus - CENTER) * view.zoom + view.py;
  camera.position.set(Math.sin(view.yaw) * near + sx, eye - (current ? 0 : (view.y * 0.5) / view.mag), Math.cos(view.yaw) * near + sz); camera.lookAt(sx, eye, sz); camera.updateMatrixWorld();
  if (phase === 'intro') shell.rotation.z = Math.sin(time * 1.7) * 0.05;
  if (phase === 'intro') seedling.scale.setScalar(2.4 + Math.sin(time * 2.2) * 0.4);
  items.forEach((it) => {
    const reach = it.length * it.drop, wind = it.kick ? Math.exp(-(time - it.kick) * 2.2) * Math.sin((time - it.kick) * 11) * 0.16 : 0;
    it.swing.rotation.set(it.pitch + Math.sin(time * 0.7 + it.p) * 0.025, Math.sin(time * 0.45 + it.p) * 0.24 + view.yaw * 0.7, it.lean + Math.sin(time * 0.9 + it.p) * 0.035 + wind);
    if (!it.away) { it.env.group.position.y = -reach - it.size * 0.34; it.env.group.scale.setScalar(Math.max(0.001, it.size * it.show)); it.env.tint(0.8 * (0.07 + 0.93 * clamp((dim - 0.13) / 0.87))); }
    it.thread.scale.y = Math.max(0.001, reach); it.thread.material.opacity = 0.55 * dim * Math.min(1, it.show);
    it.swing.updateMatrixWorld(); it.swing.localToWorld(tmp.set(0, -reach - it.size * 0.34, 0)); it.light.position.copy(tmp).setZ(tmp.z - 0.3); it.light.material.opacity = it.away ? 0 : 0.12 * dim * it.show;
    if (phase === 'free') { // a real button follows each envelope, for touch, mouse and keyboard
      corner.copy(tmp).project(camera); const px = (it.size * tall()) / (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(tmp)), s = it.button.style;
      s.width = `${px}px`; s.height = `${px * 0.68}px`; s.transform = `translate(${((corner.x + 1) / 2) * innerWidth - px / 2}px, ${((1 - corner.y) / 2) * innerHeight - px * 0.34}px)`;
    }
  });
  if (current?.memory) { const m = current.memory, d = half(m.photo.position.z); m.set(time); const u = m.pointer.value; u.z += ((current.leaving ? 0 : pointer.on) - u.z) * cool(5, dt); u.x += (pointer.x * d * camera.aspect - m.photo.position.x - u.x) * cool(9, dt); u.y += (CENTER + pointer.y * d - m.photo.position.y - u.y) * cool(9, dt); }
  if (app.pictures) composer.render();
}
if (!capture) renderer.setAnimationLoop(frame);
if (import.meta.env.DEV && reel) {
  await Promise.all(letters.map((l) => loadPhoto(l.photo || '')));
  Object.assign(app, { frame, start(t) { last = t; }, V, camera, tapped(i) { items[i].kick = time; }, view, tree, items, groupOf, seedling, shell, halves, sound, tween, wait, clamp, ease, out, frameView, show, hide, begin: () => $('seed').onclick(), hurry(k) { haste = k; }, current: () => current, dim(k) { dimTo = k; }, phase(p) { phase = p; }, render: (seconds) => liveSound.render(app.events, seconds, liveSound),
    where(i) { const r = items[i].button.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, seal() { const v = items[current.i].env.seal.getWorldPosition(V()).project(camera); return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight }; } });
  const load = import.meta.glob('./reel.js')['./reel.js'];      // a glob, so the site also works without the reel files
  if (load) (await load()).startReel(app, { capture, short: new URLSearchParams(location.search).has('short') });
}
