// The words of a letter leave the page and rebuild its photo. Later they fly home and become blossoms.
import * as THREE from 'three';
import { makeAtlas, makeWords } from './words.js';

const N = 160;
const loaded = new Map();
export const loadPhoto = (src) => { if (!loaded.has(src)) loaded.set(src, readPhoto(src)); return loaded.get(src); };
const readPhoto = (src) => new Promise((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src; });

// short pieces of the letter, two to five words each
function pieces(text) {
  const out = [];
  for (const line of text) { const w = line.split(/\s+/).filter(Boolean); for (let i = 0; i < w.length;) { const n = Math.min(w.length - i, 3 + (out.length % 3)); out.push(w.slice(i, i + n).join(' ')); i += n; } }
  return out.length ? out : ['...'];
}

// place: { page, pageRight, pageUp, pageSize, mouth, photo, radius }. The page is inside the envelope, the mouth is its opening
export function makeMemory(letter, image, homes, place) {
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true });
  const big = document.createElement('canvas'); big.width = big.height = 512; const b = big.getContext('2d');
  if (image) { const s = Math.min(image.width, image.height) || 1, x = (image.width - s) / 2, y = (image.height - s) / 2; for (const [ctx, size] of [[g, N], [b, 512]]) ctx.drawImage(image, x, y, s, s, 0, 0, size, size); } else heart(g, b);
  const px = g.getImageData(0, 0, N, N).data, rows = 128, cols = 30, list = [], R = place.radius, rnd = Math.random, col = new THREE.Color();
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const u = (x + rnd()) / cols, v = (y + 0.5) / rows; if (Math.hypot(u - 0.5, v - 0.5) > 0.495) continue;
    const i = (Math.min(N - 1, Math.floor(v * N)) * N + Math.min(N - 1, Math.floor(u * N))) * 4;
    col.setRGB(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255, THREE.SRGBColorSpace); const light = col.r * 0.3 + col.g * 0.6 + col.b * 0.1;
    const across = rnd() - 0.5, down = rnd() - 0.5, home = homes[Math.floor(rnd() * homes.length)];
    const from = place.page.clone().addScaledVector(place.pageRight, across * place.pageSize.x * 0.75).addScaledVector(place.pageUp, down * place.pageSize.y * 0.8);
    list.push({ iPage: from.toArray(), iAcross: across, iTarget: [(u - 0.5) * 2 * R, (0.5 - v) * 2 * R, light * R * 0.16], iHome: home, iSeed: rnd(), iDelay: Math.min(1, (0.5 - down) * 0.75 + rnd() * 0.25), iColor: [col.r * 1.15 + 0.035, col.g * 1.15 + 0.03, col.b * 1.15 + 0.055] });
  }
  const atlas = makeAtlas(pieces(letter.text)), form = { value: 0 }, fall = { value: 0 }, pointer = { value: new THREE.Vector3(99, 99, 0) };
  const mesh = makeWords(list, atlas, { uForm: form, uFall: fall, uPointer: pointer, uMouth: { value: place.mouth }, uRight: { value: place.pageRight.clone().multiplyScalar(place.pageSize.x) }, uPhoto: { value: place.photo }, uR: { value: R } },
    `attribute vec3 iPage, iTarget, iHome, iColor; attribute float iSeed, iDelay, iAcross; uniform float uForm, uFall, uR; uniform vec3 uMouth, uRight, uPhoto, uPointer;
    vec3 target() {
      vec3 t = iTarget; t.z += sin(uTime * .9 + t.y * 1.7 + t.x) * .05; vec2 d = t.xy - uPointer.xy; float k = exp(-dot(d, d) / (uR * uR * .035)) * uPointer.z;
      t.xy += normalize(d + .001) * k * uR * .10; t.z += k * uR * (.25 + iSeed * .35); return uPhoto + t;
    }
    vec3 path(float t) {
      float a = floor(iSeed * 2.) * 3.1416 + (iSeed * 37. - floor(iSeed * 37.)) * .7 + t * 8.; vec3 axis = mix(uMouth, uPhoto - vec3(0., uR * .55, 0.), smoothstep(.06, .8, t));
      float r = uR * (.02 + t * t * .75); vec3 h = axis + vec3(cos(a) * r, sin(iSeed * 91.) * .12 * uR, sin(a) * r * .55);
      vec3 mouth = uMouth + uRight * iAcross * .5;       // first up and out of the envelope, then the spiral
      return mix(mix(mix(iPage, mouth, smoothstep(0., .14, t)), h, smoothstep(.1, .32, t)), target(), smoothstep(.55, 1., t));
    }`, `
    float t = clamp((uForm * 1.6 - iDelay * .9) / .7, 0., 1.), f = clamp((uFall * 1.5 - (iSeed * .6 + (uR + iTarget.y) / uR * .1)) / .7, 0., 1.), fe = f * f * (3. - 2. * f);
    vec3 p = path(t), tangent = path(min(1., t + .015)) - path(t - .001);
    vec3 r = mix(normalize(tangent + vec3(.0001, 0., 0.)), vec3(1., 0., 0.), max(smoothstep(.75, 1., t), 1. - smoothstep(0., .08, t)));
    vec3 q2 = mix(p, iHome, fe) + vec3(sin(iSeed * 60.) * 2., -1.2 - iSeed * 2.4, cos(iSeed * 40.) * 1.4 + 1.) * sin(f * 3.1416);
    float spin = f * (1. - f) * 14. * (iSeed - .5); r = normalize(r + vec3(cos(spin) - 1., sin(spin), 0.));
    vec3 n = normalize(cameraPosition - q2); r = normalize(r - n * dot(r, n)); vec3 u = normalize(cross(n, r));
    float s = mix(mix(uR * .017, uR * .0205, smoothstep(.3, 1., t)), .085, fe);
    gl_Position = projectionMatrix * viewMatrix * vec4(q2 + (r * q.x + u * q.y) * s, 1.);
    vec3 gold = mix(vec3(1., .74, .36), vec3(1., .5, .68), step(.72, iSeed)) * (.6 + iSeed * .75), c = mix(mix(vec3(.2, .26, .62), gold, smoothstep(.07, .17, t)), iColor, smoothstep(.5, .95, t));
    vColor = vec4(mix(c, vec3(1., .3, .52) * (.35 + iSeed * .4), smoothstep(.1, .8, f)), smoothstep(0., .04, t) * (1. - smoothstep(.88, 1., f)));`);
  mesh.renderOrder = 6;
  // the real photo, faint, behind the words
  b.globalCompositeOperation = 'destination-in'; const edge = b.createRadialGradient(256, 256, 215, 256, 256, 254); edge.addColorStop(0, '#000'); edge.addColorStop(1, '#0000'); b.fillStyle = edge; b.fillRect(0, 0, 512, 512);
  const map = new THREE.CanvasTexture(big); map.colorSpace = THREE.SRGBColorSpace;
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, R * 2), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthWrite: false }));
  photo.position.copy(place.photo); photo.position.z -= 0.12; photo.renderOrder = 5;
  const group = new THREE.Group(); group.add(photo, mesh);
  return { group, form, fall, pointer, photo, set(time) { mesh.material.uniforms.uTime.value = time; }, dispose() { group.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); atlas.map.dispose(); map.dispose(); photo.geometry.dispose(); photo.material.dispose(); } };
}
// When an envelope opens, words pour out of it, swirl, and settle on the letter as ink.
// place: { page, mouth, right, size, sheet, sheetSize }
export function makePuff(letter, place) {
  const list = [], rnd = Math.random, n = 110;
  for (let i = 0; i < n; i++) {
    const across = rnd() - 0.5, row = Math.floor(rnd() * 13), gold = new THREE.Color(rnd() < 0.7 ? '#ffd48a' : '#ff9cc0');
    list.push({ iFrom: place.page.clone().addScaledVector(place.right, across * place.size * 0.7).toArray(), iTo: [place.sheet.x + (rnd() - 0.5) * place.sheetSize * 2.1, place.sheet.y + place.sheetSize * (1.35 - row * 0.24), place.sheet.z + 0.06 + rnd() * 0.05], iAcross: across, iSeed: rnd(), iColor: gold.toArray() });
  }
  const atlas = makeAtlas(pieces(letter.text)), out = { value: 0 };
  const mesh = makeWords(list, atlas, { uOut: out, uMouth: { value: place.mouth }, uS: { value: place.size } }, `attribute vec3 iFrom, iTo, iColor; attribute float iAcross, iSeed; uniform float uOut, uS; uniform vec3 uMouth;
    vec3 path(float t) {
      float a = iSeed * 40. + t * 5.; vec3 m = uMouth + vec3(iAcross * uS * .55, 0., 0.);
      vec3 cloud = uMouth + vec3(iAcross * uS * 1.5 + cos(a) * uS * .16, uS * (.06 + fract(iSeed * 17.) * .42), 0.);
      cloud.z = iTo.z + .3 + sin(a) * .2;       // in front of the paper
      return mix(mix(mix(iFrom, m, smoothstep(0., .16, t)), cloud, smoothstep(.1, .5, t)), iTo, smoothstep(.6, .88, t));
    }`, `
    float t = clamp((uOut * 1.5 - iSeed * .5), 0., 1.); vec3 p = path(t), r = path(min(1., t + .02)) - path(t - .002) + vec3(.0001, 0., 0.);
    r = mix(normalize(r), vec3(1., 0., 0.), max(smoothstep(.62, .84, t), 1. - smoothstep(.02, .12, t))); vec3 n = normalize(cameraPosition - p); r = normalize(r - n * dot(r, n)); vec3 u = normalize(cross(n, r));
    gl_Position = projectionMatrix * viewMatrix * vec4(p + (r * q.x + u * q.y) * uS * mix(.034, .05, smoothstep(0., .3, t)), 1.);
    vColor = vec4(mix(iColor, vec3(.05, .07, .2), smoothstep(.72, .86, t)), smoothstep(0., .03, t) * (1. - smoothstep(.93, 1., t)));`);
  mesh.renderOrder = 7; return { mesh, out, dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); atlas.map.dispose(); } };
}
function heart(small, large) { // when a letter has no photo
  for (const [g, s] of [[small, N], [large, 512]]) { g.fillStyle = '#160b18'; g.fillRect(0, 0, s, s); g.fillStyle = '#ff6f91'; g.beginPath(); g.moveTo(s * 0.5, s * 0.8); g.bezierCurveTo(s * 0.02, s * 0.5, s * 0.2, s * 0.12, s * 0.5, s * 0.36); g.bezierCurveTo(s * 0.8, s * 0.12, s * 0.98, s * 0.5, s * 0.5, s * 0.8); g.fill(); }
}
