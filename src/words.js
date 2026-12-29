// Thousands of tiny sentences, drawn as one mesh. All movement happens in the shaders.
import * as THREE from 'three';

export function makeAtlas(lines) {
  const rows = Math.min(32, lines.length), c = document.createElement('canvas'), g = c.getContext('2d'), width = [];
  c.width = 2048; c.height = rows * 128; g.scale(2, 2); g.fillStyle = '#fff'; g.textBaseline = 'middle';
  for (let i = 0; i < rows; i++) {
    let size = 46; do { g.font = `${size}px "Nanum Pen Script", cursive`; } while (g.measureText(lines[i]).width > 1010 && size-- > 12);
    width[i] = (g.measureText(lines[i]).width + 8) / 1024; g.fillText(lines[i], 4, i * 64 + 33);
  }
  const map = new THREE.CanvasTexture(c); map.anisotropy = 8;
  return { map, rows, width };
}

// list: [{ key: number | [x, y, z], ... }], every key becomes a per-word attribute
function geometry(list, atlas) {
  const geo = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(1, 1);
  geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv); geo.instanceCount = list.length;
  list.forEach((w, i) => { const row = i % atlas.rows; w.iRow = [row / atlas.rows, atlas.width[row], atlas.width[row] * 16]; });
  for (const key of Object.keys(list[0])) {
    const n = Array.isArray(list[0][key]) ? list[0][key].length : 1, data = new Float32Array(list.length * n);
    list.forEach((w, i) => { if (n === 1) data[i] = w[key]; else data.set(w[key], i * n); });
    geo.setAttribute(key, new THREE.InstancedBufferAttribute(data, n));
  }
  return geo;
}
const HEAD = 'attribute vec3 iRow; varying vec2 vUv; varying vec4 vColor; uniform float uTime; uniform float uDim;\n';
const FRAGMENT = `uniform sampler2D uMap; varying vec2 vUv; varying vec4 vColor;
void main() { float a = texture2D(uMap, vUv, -.7).a * vColor.a; if (a < .02) discard; gl_FragColor = vec4(vColor.rgb, a); }`;

export function makeWords(list, atlas, uniforms, attributes, main, additive) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uMap: { value: atlas.map }, uTime: { value: 0 }, uDim: { value: 1 }, ...uniforms }, fragmentShader: FRAGMENT,
    vertexShader: `${HEAD}${attributes}\nvoid main() { vUv = vec2(uv.x * iRow.y, 1. - iRow.x - (1. - uv.y) / ${atlas.rows}.); vec2 q = position.xy * vec2(iRow.z, 1.);\n${main}\n}`,
  });
  const mesh = new THREE.Mesh(geometry(list, atlas), material); mesh.frustumCulled = false; return mesh;
}
