// The envelope and the sheet of paper, as small 3D models. An envelope is 1 wide and 0.68 high.
import * as THREE from 'three';

const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const mix = (a, b, k) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;
const WAX = 'M0-20C9-23 17-15 19-7 24 2 19 14 11 18 3 23-9 21-15 15-23 8-22-6-15-13-11-19-6-19 0-20Z', HEART = 'M0 7C-11-1-6-8 0-3 6-8 11-1 0 7Z';
const waxMap = canvas(256, 256, (g) => {
  g.translate(128, 128); g.scale(5.2, 5.2); g.fillStyle = '#a92c36'; g.fill(new Path2D(WAX)); g.strokeStyle = '#e0727a'; g.lineWidth = 1.4; g.lineCap = 'round'; g.stroke(new Path2D('M-14-11C-9-17-3-17 3-18'));
  g.fillStyle = '#c23b44'; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.fill(); g.strokeStyle = '#8c1f2b'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, 13, 3.1, 5.6); g.stroke(); g.fillStyle = '#8c1f2b'; g.fill(new Path2D(HEART));
});
const plane = (w, h, options) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, ...options }));

THREE.ShaderChunk.map_fragment = THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv )', 'texture2D( map, vMapUv, - 0.6 )');      // crisper pictures

export function makeEnvelope(letter, opened) {
  const c = letter.color, dark = mix(c, '#7a4a20', 0.14), deep = mix(c, '#6a4426', 0.3), group = new THREE.Group();
  const back = plane(1, 0.68, { color: deep });
  const paper = plane(0.87, 0.56, { map: canvas(256, 165, (g, w, h) => { g.fillStyle = '#fffaf0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a3aac2'; g.lineWidth = 2; for (const [y, x] of [[22, 190], [38, 215]]) { g.beginPath(); g.moveTo(24, y); g.lineTo(x, y); g.stroke(); } }) });
  const front = plane(1, 0.68, { alphaTest: 0.5, map: canvas(768, 522, (g, w, h) => {
    g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.lineTo(w / 2, 246); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = mix(c, '#7a4a20', 0.06); g.strokeStyle = '#00000020'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, h); g.lineTo(w / 2, 215); g.lineTo(w, h); g.fill(); g.stroke();
    g.fillStyle = '#3a3346'; g.textAlign = 'center'; letter.label.forEach((t, i) => { let s = 98; do { g.font = `${s}px "Nanum Pen Script", cursive`; } while (g.measureText(t).width > w - 60 && s-- > 30); g.fillText(t, w / 2, 392 + i * 78); });
  }) });
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0, -0.32, 0, 0.5, 0, 0], 3));
  const flap = new THREE.Mesh(tri, new THREE.MeshBasicMaterial({ color: dark, side: THREE.DoubleSide })); flap.position.y = 0.34;
  const seal = plane(0.27, 0.27, { map: waxMap, transparent: true }); seal.position.set(0, 0.055, 0.03);
  back.position.z = -0.012; paper.position.set(0, 0.01, -0.006); front.position.z = 0.004;
  group.add(back, paper, front, flap, seal);
  const parts = [back, paper, front, flap, seal], base = parts.map((p) => p.material.color.clone());
  const env = {
    group, paper, seal,
    open(k) { flap.rotation.x = -Math.PI * k; flap.position.z = k < 0.5 ? 0.014 : -0.014; flap.material.color.set(k < 0.5 ? dark : deep); base[3].copy(flap.material.color); env.tint(env.light); },
    light: 1, tint(l) { env.light = l; parts.forEach((p, i) => p.material.color.copy(base[i]).multiplyScalar(l)); },
    letterOut(k) { paper.position.y = 0.01 + k * 0.52; },
  };
  env.open(opened ? 1 : 0); env.letterOut(opened ? 0.36 : 0); seal.visible = !opened;
  return env;
}

// The wax breaks into pieces that fall away.
export function breakSeal(env, scene) {
  const N = 9, R = (a, b) => a + Math.random() * (b - a), at = env.seal.getWorldPosition(new THREE.Vector3()), size = env.group.scale.x * 0.27, cx = R(-0.06, 0.06), cy = R(-0.06, 0.06), bits = [];
  const edges = Array.from({ length: N }, (_, i) => { const a = ((i + R(-0.28, 0.28)) / N) * 6.2832, b = a + R(-0.28, 0.28); return { a, near: [cx + Math.cos(b) * 0.19, cy + Math.sin(b) * 0.19], far: [Math.cos(a) * 0.72, Math.sin(a) * 0.72] }; });
  const add = (points, a, speed, crumb) => {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), geo = new THREE.ShapeGeometry(shape), p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) + 0.5, p.getY(i) + 0.5);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial(crumb ? { color: '#b5323c', side: THREE.DoubleSide, transparent: true } : { map: waxMap, transparent: true, side: THREE.DoubleSide }));
    m.scale.setScalar(size); m.position.copy(at); m.position.z += 0.06; m.renderOrder = 9; scene.add(m);
    bits.push({ m, a, v: new THREE.Vector3(Math.cos(a) * speed, Math.sin(a) * speed + 2.4, R(0.5, 3)), r: new THREE.Vector3(R(-7, 7), R(-7, 7), R(-6, 6)), start: m.position.clone() });
  };
  edges.forEach((e, i) => { const n = edges[(i + 1) % N]; add([[cx, cy], e.near, e.far, n.far, n.near], e.a + 0.35, R(1, 3.4)); });
  for (let i = 0; i < 22; i++) { const s = R(0.02, 0.05); add([[-s, -s * 0.6], [s, -s], [s * 0.7, s], [-s * 0.6, s * 0.7]], R(0, 6.28), R(1.5, 5.5), true); }
  env.seal.visible = false; let t = 0;
  return (dt) => { // called every frame, returns false when finished
    t += dt;
    for (const b of bits) {
      if (t < 0.16) { b.m.position.copy(b.start).add(new THREE.Vector3(Math.cos(b.a), Math.sin(b.a), 0).multiplyScalar(size * 0.03)); continue; }
      b.v.y -= 13 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += b.r.x * dt; b.m.rotation.y += b.r.y * dt; b.m.rotation.z += b.r.z * dt; b.m.material.opacity = Math.min(1, (1.7 - t) * 2);
    }
    if (t > 1.7) bits.forEach(({ m }) => { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); });
    return t <= 1.7;
  };
}

// ── the letter: 3 wide, 4 high, folded in three ──
const PW = 1080, PH = 1440;
export function makeSheet(letter) {
  const lines = [];
  const text = canvas(PW, PH, (g) => {
    g.fillStyle = '#7d6b56'; g.font = 'italic 44px Newsreader, serif'; g.textBaseline = 'alphabetic'; g.fillText(letter.label.join(' '), 96, 128);
    let size = 92, rows;
    const lay = () => {
      g.font = `${size}px "Nanum Pen Script", cursive`; rows = []; let y = 176 + size * 0.75;
      for (const p of letter.text) { let line = ''; for (const w of p.split(/\s+/)) { const next = line ? `${line} ${w}` : w; if (line && g.measureText(next).width > PW - 192) { rows.push([line, y]); y += size * 1.02; line = w; } else line = next; } rows.push([line, y]); y += size * 1.45; }
      return y - size * 1.2;
    };
    while (lay() > PH - 70 && size > 34) size -= 2;
    g.fillStyle = '#33426e'; for (const [t, y] of rows) { g.fillText(t, 96, y); lines.push({ low: y + size * 0.34, high: y - size * 0.75, end: 96 + g.measureText(t).width, count: t.length }); }
  });
  const paper = canvas(540, 720, (g, w, h) => {
    g.fillStyle = '#fbf3e1'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(122,74,32,${Math.random() * 0.045})`; g.fillRect(Math.random() * w, Math.random() * h, Math.random() * 5, 1); }
    for (const k of [1 / 3, 2 / 3]) { const s = g.createLinearGradient(0, h * k - 2, 0, h * k + 26); s.addColorStop(0, '#7a4a2000'); s.addColorStop(0.08, '#7a4a2038'); s.addColorStop(1, '#7a4a2000'); g.fillStyle = s; g.fillRect(0, h * k - 2, w, 28); }
  });
  const uniforms = { uPaper: { value: paper }, uText: { value: text }, uTop: { value: 150 }, uLow: { value: 150 }, uX: { value: 0 }, uGone: { value: 0 }, uLight: { value: 1 }, uAlpha: { value: 1 }, uTitle: { value: 0 } };
  const material = new THREE.ShaderMaterial({ uniforms, side: THREE.DoubleSide, transparent: true,
    vertexShader: 'varying vec2 vUv; varying float vShade; void main() { vUv = uv; vec3 n = normalize(mat3(modelMatrix) * normal); vShade = .72 + .28 * abs(n.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D uPaper, uText; uniform float uTop, uLow, uX, uGone, uLight, uAlpha, uTitle; varying vec2 vUv; varying float vShade;
      void main() { vec3 c = texture2D(uPaper, vUv).rgb; vec4 t = texture2D(uText, vUv, -.6); float y = (1. - vUv.y) * ${PH}., x = vUv.x * ${PW}.;
        float on = y < 150. ? uTitle : y < uTop ? 1. : y < uLow ? step(x, uX) : 0.; vec2 cell = floor(vec2(x / 80., y / 34.)); float r = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        if (!gl_FrontFacing) on = 0.; if (y >= 150.) on *= 1. - smoothstep(r * .8, r * .8 + .2, uGone); c = mix(c, t.rgb / max(t.a, .001), t.a * on); gl_FragColor = vec4(c * vShade * uLight, uAlpha); }` });
  const third = (v0) => { const geo = new THREE.PlaneGeometry(3, 4 / 3), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, v0 + uv.getY(i) / 3); return new THREE.Mesh(geo, material); };
  const group = new THREE.Group(), top = new THREE.Group(), low = new THREE.Group(), a = third(2 / 3), b = third(0);
  a.position.y = 2 / 3; b.position.y = -2 / 3; top.position.y = 2 / 3; low.position.y = -2 / 3; top.add(a); low.add(b); group.add(third(1 / 3), top, low); group.traverse((o) => { if (o.isMesh) o.renderOrder = 4; });      // on a group it would be drawn over the flying words
  const total = lines.reduce((n, l) => n + l.count, 0);
  const sheet = {
    group, uniforms, total,
    fold(k) { top.rotation.x = (1 - Math.min(1, k * 1.6)) * 3.1; low.rotation.x = -(1 - Math.max(0, Math.min(1, k * 1.6 - 0.6))) * 3.12; top.position.z = 0.004; low.position.z = 0.008; },
    // how many letters have been written
    write(n) { uniforms.uTitle.value = 1; let top = 150; for (const l of lines) { if (n < l.count) { uniforms.uTop.value = top; uniforms.uLow.value = l.low; uniforms.uX.value = 96 + (l.end - 96) * (n / l.count); return; } n -= l.count; top = l.low; } uniforms.uTop.value = PH; },
    dispose() { group.removeFromParent(); group.traverse((o) => o.geometry?.dispose()); material.dispose(); text.dispose(); paper.dispose(); },
  };
  sheet.fold(0); return sheet;
}
