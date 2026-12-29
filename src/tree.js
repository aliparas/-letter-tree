// The tree: bark, blossoms and fallen petals, all made of your words.
import * as THREE from 'three';
import { makeAtlas, makeWords } from './words.js';

let seed = 779;      // the same tree every time
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const between = (a, b) => a + rnd() * (b - a), V = (x, y, z) => new THREE.Vector3(x, y, z), rgb = (c, k = 1) => new THREE.Color(c).multiplyScalar(k).toArray();
export const HEIGHT = 11.5;

export function makeTree(treeWords, groups) {
  const atlas = makeAtlas(treeWords), bark = [], tips = [];
  const gold = new THREE.Color('#ffe0a0'), brown = new THREE.Color('#c98a4b');
  function grow(from, heading, length, radius, level, travelled) {
    const steps = Math.max(3, Math.round(length * 5)), bend = V(between(-0.35, 0.35), between(-0.05, 0.25), between(-0.35, 0.35)), dir = heading.clone();
    let at = from.clone();
    for (let i = 0; i < steps; i++) {
      dir.addScaledVector(bend, 1 / steps).normalize(); at = at.clone().addScaledVector(dir, length / steps); travelled += length / steps;
      for (let j = 0, m = Math.max(2, Math.round(radius * 50)); j < m; j++) {
        const a = between(0, 6.28), side = dir.clone().add(V(between(-0.12, 0.12), 0, 0)).normalize();
        bark.push({ iPos: [at.x + Math.cos(a) * radius, at.y, at.z + Math.sin(a) * radius], iCore: at.toArray(), iRight: side.toArray(), iSize: between(0.055, 0.1), iBorn: travelled + between(-0.12, 0.12), iColor: brown.clone().lerp(gold, rnd() * 0.8).multiplyScalar(between(0.3, 0.85)).toArray() });
      }
    }
    if (level === 0) { tips.push({ at, travelled }); return; }
    for (let i = 0, m = level > 3 ? 3 : 2 + (rnd() < 0.5); i < m; i++) {
      const a = (i / m) * 6.28 + between(-0.5, 0.5), spread = between(0.45, 0.85);
      grow(at, dir.clone().add(V(Math.cos(a) * spread, between(-0.12, 0.3), Math.sin(a) * spread)).normalize(), length * between(0.68, 0.84), radius * 0.62, level - 1, travelled);
    }
  }
  grow(V(0, 0, 0), V(0.05, 1, 0), 3.1, 0.34, 5, 0);
  const longest = Math.max(...tips.map((t) => t.travelled)); bark.forEach((w) => { w.iBorn = Math.max(0, w.iBorn / longest); });

  // the crown is shared out from left to right, one part for each letter
  tips.sort((a, b) => a.at.x - b.at.x).forEach((t, i) => { t.group = Math.min(groups - 1, Math.floor((i / tips.length) * groups)); });
  const blossoms = [], homes = Array.from({ length: groups }, () => []);
  for (const { at, group } of tips) for (let i = 0; i < 44; i++) {
    const p = [at.x + between(-0.78, 0.78), at.y + between(-0.62, 0.62), at.z + between(-0.78, 0.78)], a = between(-0.5, 0.5);
    homes[group].push(p);
    blossoms.push({ iPos: p, iRight: [Math.cos(a), Math.sin(a), between(-0.4, 0.4)], iSize: between(0.055, 0.115), iGroup: i < 5 ? -1 : group, iBorn: rnd(), iColor: rgb(rnd() < 0.75 ? '#ff8fb8' : '#ffd9e6', between(0.12, 0.6)) });
  }
  // green leaves unfold from the end of every twig, the lowest twigs first
  const leaves = [], ys = tips.map((t) => t.at.y), low = Math.min(...ys), high = Math.max(...ys);
  for (const { at, group } of tips) for (let i = 0; i < 26; i++) {
    const p = [at.x + between(-0.8, 0.8), at.y + between(-0.6, 0.62), at.z + between(-0.8, 0.8)], a = between(-0.9, 0.9);
    leaves.push({ iPos: p, iTip: at.toArray(), iRight: [Math.cos(a), Math.sin(a), between(-0.4, 0.4)], iSize: between(0.07, 0.125), iGroup: group, iBorn: ((at.y - low) / (high - low)) * 0.62 + rnd() * 0.38, iColor: rgb(['#8fd07a', '#5fae72', '#c4e08a'][Math.floor(rnd() * 3)], between(0.12, 0.5)) });
  }
  // a few leaves are shaken loose when a letter drops
  const shed = [];
  for (let g = 0; g < groups; g++) for (let i = 0; i < 16; i++) shed.push({ iPos: [between(-0.9, 0.9), between(-0.3, 0.7), between(-0.5, 0.5)], iSize: between(0.07, 0.12), iGroup: g, iBorn: rnd(), iColor: rgb(rnd() < 0.7 ? '#9fdc86' : '#dcee9c', between(0.4, 0.9)) });
  const ground = [];
  for (let i = 0; i < 520; i++) { const a = between(0, 6.28), r = between(0.4, 7.5) ; ground.push({ iPos: [Math.cos(a) * r, 0.03, Math.sin(a) * r], iRight: [Math.cos(a * 7), 0, Math.sin(a * 7)], iSize: between(0.06, 0.11), iBorn: r / 7.5, iColor: rgb('#ff8fb8', between(0.12, 0.5)) }); }
  const petals = [];
  for (let i = 0; i < 260; i++) { const t = tips[Math.floor(rnd() * tips.length)].at; petals.push({ iPos: [t.x, t.y, t.z], iSize: between(0.06, 0.11), iBorn: rnd(), iColor: rgb(rnd() < 0.7 ? '#ff9cc0' : '#ffe3ec', between(0.35, 0.9)) }); }

  const grown = { value: 0 }, bloom = { value: new Float32Array(16) }, full = { value: 0 }, leaf = { value: 0 }, drops = { value: Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, 0, -99)) };
  const SWAY = 'vec3 sway(vec3 p) { float k = p.y * p.y * .0011; return p + vec3(sin(uTime * .7 + p.y * .25) , 0., cos(uTime * .53 + p.x * .2) * .6) * k; }\n';
  const FACE = 'vec3 n = normalize(cameraPosition - p), r = normalize(iRight - n * dot(iRight, n) * .85), u = normalize(cross(n, r));\n';
  const parts = [
    makeWords(bark, atlas, { uGrown: grown }, `attribute vec3 iPos, iCore, iRight, iColor; attribute float iSize, iBorn; uniform float uGrown;\n${SWAY}`, `
      // the front of the growth climbs from the seed to the last twig. Behind it the wood slowly gets thicker
      float age = uGrown * 1.3 - iBorn, k = clamp(age / .05, 0., 1.), e = 1. - pow(1. - k, 3.), thick = .16 + .84 * smoothstep(0., .3, age);
      vec3 p = sway(mix(iCore, iPos, thick) - iRight * (1. - e) * .45); ${FACE}
      gl_Position = projectionMatrix * viewMatrix * vec4(p + (r * q.x + u * q.y) * iSize * (.55 + .45 * thick), 1.);
      float hot = (1. - smoothstep(0., .11, age)) * step(uGrown, .9999);
      vColor = vec4((iColor + vec3(1., .78, .42) * hot * 1.1) * uDim, step(0., age) * smoothstep(0., .25, k));`, true),
    makeWords(leaves, atlas, { uLeaf: leaf, uBloom: bloom }, `attribute vec3 iPos, iTip, iRight, iColor; attribute float iSize, iBorn, iGroup; uniform float uLeaf, uBloom[16];\n${SWAY}`, `
      float k = clamp((uLeaf * 1.3 - iBorn) / .3, 0., 1.), j = k - 1., e = 1. + 2.2 * j * j * j + 1.2 * j * j, pink = uBloom[int(iGroup + .5)];
      vec3 p = sway(mix(iTip, iPos, e)); p += vec3(sin(uTime * 1.5 + iBorn * 40.), cos(uTime * 1.2 + iBorn * 50.), 0.) * .03; ${FACE}
      gl_Position = projectionMatrix * viewMatrix * vec4(p + (r * q.x + u * q.y) * iSize * max(e, 0.), 1.);
      vColor = vec4(iColor * (1. + (1. - k) * 2.2) * (1. - pink * .8) * uDim, step(.01, k));`, true),
    makeWords(shed, atlas, { uDrops: drops }, 'attribute vec3 iPos, iColor; attribute float iSize, iBorn, iGroup; uniform vec4 uDrops[16];', `
      vec4 d = uDrops[int(iGroup + .5)]; float t = (uTime - d.w) / (2.6 + iBorn * 1.8), a = uTime * (2. + iBorn * 2.) + iBorn * 40.;
      vec3 p = d.xyz + iPos + vec3(sin(a) * .5 * t, -d.y * t * (.5 + .5 * t), cos(a * .7) * .4 * t), r = vec3(cos(a), sin(a * .7) * .7, 0.), u = vec3(-sin(a * .7) * .7, cos(a), 0.);
      gl_Position = projectionMatrix * viewMatrix * vec4(p + (r * q.x + u * q.y) * iSize, 1.);
      vColor = vec4(iColor * uDim, step(0., t) * step(t, 1.) * (1. - smoothstep(.8, 1., t)));`, false),
    makeWords(blossoms, atlas, { uLeaf: leaf, uBloom: bloom }, `attribute vec3 iPos, iRight, iColor; attribute float iSize, iBorn, iGroup; uniform float uLeaf, uBloom[16];\n${SWAY}`, `
      float b = iGroup < 0. ? smoothstep(.6, 1., uLeaf) : uBloom[int(iGroup + .5)], k = clamp(b * 1.6 - iBorn * .6, 0., 1.), e = k * (1. + sin(k * 3.1416) * .5);
      vec3 p = sway(iPos); p += vec3(sin(uTime * 1.3 + iBorn * 40.), cos(uTime * 1.1 + iBorn * 50.), 0.) * .025; ${FACE}
      gl_Position = projectionMatrix * viewMatrix * vec4(p + (r * q.x + u * q.y) * iSize * e, 1.);
      vColor = vec4(iColor * (1. + (1. - k) * 2.) * uDim, step(.01, k));`, true),
    makeWords(ground, atlas, { uGrown: grown, uFull: full }, 'attribute vec3 iPos, iRight, iColor; attribute float iSize, iBorn; uniform float uGrown, uFull;', `
      float k = smoothstep(iBorn * .6, iBorn * .6 + .3, uGrown); vec3 r = normalize(iRight), u = normalize(cross(vec3(0., 1., 0.), r));
      gl_Position = projectionMatrix * viewMatrix * vec4(iPos + (r * q.x + u * q.y) * iSize * k, 1.); vColor = vec4(iColor * (.55 + uFull) * uDim, k);`, true),
    makeWords(petals, atlas, { uFull: full }, 'attribute vec3 iPos, iColor; attribute float iSize, iBorn; uniform float uFull;', `
      float t = fract(uTime * (.035 + iBorn * .03) + iBorn * 7.), a = uTime * (.6 + iBorn) + iBorn * 40.;
      vec3 p = vec3(iPos.x + sin(a * .6) * .7 + t * 1.6, iPos.y * (1. - t), iPos.z + cos(a * .5) * .6), r = vec3(cos(a), sin(a * .7) * .7, 0.), u = vec3(-sin(a * .7) * .7, cos(a), 0.);
      gl_Position = projectionMatrix * viewMatrix * vec4(p + (r * q.x + u * q.y) * iSize, 1.);
      vColor = vec4(iColor * uDim, step(iBorn, uFull) * smoothstep(0., .08, t) * (1. - smoothstep(.93, 1., t)));`, false),
  ];
  const group = new THREE.Group(); group.add(...parts);
  // the letters hang from a real branch, the closest one above them
  const branchAbove = (x, y) => bark.reduce((best, w) => { const d = Math.abs(w.iPos[0] - x) * 1.6 + Math.abs(w.iPos[1] - y) + Math.abs(w.iPos[2] - 1.6) * 0.5; return d < best.d ? { d, p: w.iPos } : best; }, { d: 1e9 }).p;
  return { group, homes, grown, leaf, drops, bloom, full, branchAbove, set(time, dim) { for (const p of parts) { p.material.uniforms.uTime.value = time; p.material.uniforms.uDim.value = dim; } } };
}
