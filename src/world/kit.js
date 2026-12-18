/* Shared materials and small geometry helpers for the clay diorama. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0, ...o });
const glow = (color, power) => {
  const m = new THREE.MeshStandardMaterial({ color: 0x0a0a14, emissive: color, emissiveIntensity: power, roughness: 0.5 });
  m.userData.power = power;
  return m;
};

export const M = {
  white: std(0xf3f5f8), bone: std(0xe3e8ee), mist: std(0xc3d0dc), slate: std(0x7c8ba0),
  ink: std(0x191d38, { roughness: 0.55 }), navy: std(0x2b3360, { roughness: 0.6 }),
  steel: std(0xb4bfca, { metalness: 0.75, roughness: 0.34 }),
  dark: std(0x3a4252, { metalness: 0.6, roughness: 0.42 }),
  red: std(0xd9483f, { roughness: 0.5 }), blue: std(0x2f7fd6, { roughness: 0.5 }),
  sand: std(0xdcb78c), paper: std(0xfaf3e4), brass: std(0xc08a45, { metalness: 0.65, roughness: 0.4 }),
  wood: std(0x9a6a48), leaf: std(0x86ad93), leaf2: std(0x6b9a86), skin: std(0xe9b891),
  yellow: std(0xf0b23c, { roughness: 0.5 }), cloud: std(0xffffff, { roughness: 1 }),
  glass: new THREE.MeshStandardMaterial({ color: 0xbfe4ff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false }),
  gBlue: glow(0x2a8bff, 2.2), gCyan: glow(0x57cdff, 2.4), gRed: glow(0xff4d55, 2.2),
  gWarm: glow(0xffb765, 1.8), gWhite: glow(0xdff0ff, 1.6),
};

const cache = new Map();
const cached = (key, make) => cache.get(key) ?? (cache.set(key, make()), cache.get(key));

export function mesh(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = !mat.transparent;
  parent?.add(m);
  return m;
}
export const box = (w, h, d, mat, x, y, z, parent, r = Math.min(w, h, d) * 0.12) =>
  mesh(cached(`b${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, 0.18))), mat, x, y, z, parent);
export const cyl = (rt, rb, h, mat, x, y, z, parent, seg = 28) =>
  mesh(cached(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg)), mat, x, y, z, parent);
export const ball = (r, mat, x, y, z, parent, seg = 22) =>
  mesh(cached(`s${r},${seg}`, () => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7))), mat, x, y, z, parent);
export const torus = (r, t, mat, x, y, z, parent, seg = 64) =>
  mesh(cached(`t${r},${t},${seg}`, () => new THREE.TorusGeometry(r, t, 12, seg)), mat, x, y, z, parent);
export const capsule = (r, l, mat, x, y, z, parent) =>
  mesh(cached(`p${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 6, 16)), mat, x, y, z, parent);
export const group = (x = 0, y = 0, z = 0, parent) => {
  const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g;
};
/** Mark a subtree as animated so bake() leaves it alone. */
export const live = (o) => { o.userData.live = true; return o; };
/** Objects only the lens can see. */
export const hidden = (o) => { live(o); o.traverse((c) => { c.layers.set(1); c.castShadow = false; }); return o; };

/** Merge every static mesh below `root` into one mesh per material. */
export function bake(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), by = new Map(), gone = [];
  (function walk(o) {
    if (o.userData.live) return;
    if (o.isMesh && !o.isInstancedMesh) {
      let g = o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
      if (g.index) g = g.toNonIndexed();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      if (!by.has(o.material)) by.set(o.material, []);
      by.get(o.material).push(g); gone.push(o);
    }
    [...o.children].forEach(walk);
  })(root);
  gone.forEach((o) => o.parent && o.children.length === 0 && o.removeFromParent());
  gone.forEach((o) => { if (o.parent) { o.geometry = new THREE.BufferGeometry(); o.visible = true; } });
  for (const [mat, list] of by) mesh(mergeVertices(mergeGeometries(list)), mat, 0, 0, 0, root);
  return root;
}

export function instanced(geo, mat, count, parent, shadow = true) {
  const m = new THREE.InstancedMesh(geo, mat, count);
  m.castShadow = m.receiveShadow = shadow; m.frustumCulled = false;
  m.userData.live = true; parent?.add(m); return m;
}

const roundRect = (w, d, r) => {
  const s = new THREE.Shape(), x = -w / 2, y = -d / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + d - r); s.quadraticCurveTo(x + w, y + d, x + w - r, y + d);
  s.lineTo(x + r, y + d); s.quadraticCurveTo(x, y + d, x, y + d - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
};
export function slab(w, d, h, r, mat, y, parent) {
  const g = new THREE.ExtrudeGeometry(roundRect(w, d, r), { depth: h, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3, curveSegments: 14 });
  g.rotateX(-Math.PI / 2);
  return mesh(g, mat, 0, y - h - 0.08, 0, parent);
}
/** Layered floating slab. Top surface sits at y = 0. */
export function island(w, d, top, parent, r = 1.6) {
  const g = group(0, 0, 0, parent);
  slab(w, d, 0.32, r, top, 0, g);
  slab(w - 0.3, d - 0.3, 0.5, r, M.mist, -0.46, g);
  slab(w - 0.1, d - 0.1, 0.16, r, M.ink, -1.1, g);
  slab(w - 1.2, d - 1.2, 0.7, r, M.slate, -1.4, g);
  slab(w - 3.2, d - 3.2, 0.9, r * 0.8, M.navy, -2.2, g);
  for (const [x, z, l] of [[-0.28, -0.2, 1.4], [0.22, 0.26, 2], [0.3, -0.24, 1], [-0.16, 0.28, 0.8], [0, 0, 1.6]])
    { box(0.5, l, 0.5, M.navy, x * w, -3.1 - l / 2, z * d, g); box(0.2, 0.12, 0.2, M.gCyan, x * w, -3.2 - l, z * d, g); }
  return g;
}

export function person(parent, x, z, { body = M.blue, hat = M.yellow, s = 1, ry = 0 } = {}) {
  const g = group(x, 0, z, parent); g.scale.setScalar(s); g.rotation.y = ry;
  for (const k of [-1, 1]) { capsule(0.055, 0.22, M.ink, k * 0.08, 0.17, 0, g); const a = capsule(0.045, 0.2, body, k * 0.19, 0.52, 0.02, g); a.rotation.z = k * 0.25; }
  capsule(0.13, 0.2, body, 0, 0.52, 0, g);
  ball(0.12, M.skin, 0, 0.87, 0, g);
  if (hat) { const h = mesh(cached('hat', () => new THREE.SphereGeometry(0.14, 18, 10, 0, 7, 0, Math.PI / 2)), hat, 0, 0.89, 0, g); h.scale.y = 0.9; cyl(0.17, 0.17, 0.02, hat, 0, 0.89, 0.02, g); }
  return g;
}
export function robot(parent, x, z, { s = 1, ry = 0 } = {}) {
  const g = group(x, 0, z, parent); g.scale.setScalar(s); g.rotation.y = ry;
  cyl(0.15, 0.19, 0.12, M.ink, 0, 0.08, 0, g); cyl(0.05, 0.05, 0.14, M.steel, 0, 0.2, 0, g);
  box(0.32, 0.38, 0.24, M.white, 0, 0.46, 0, g, 0.08); box(0.14, 0.05, 0.02, M.gCyan, 0, 0.5, 0.125, g);
  box(0.3, 0.22, 0.24, M.white, 0, 0.82, 0, g, 0.08); box(0.22, 0.09, 0.02, M.ink, 0, 0.83, 0.12, g);
  for (const k of [-1, 1]) { ball(0.022, M.gCyan, k * 0.055, 0.83, 0.135, g, 10); const a = capsule(0.04, 0.22, M.steel, k * 0.22, 0.46, 0.02, g); a.rotation.z = k * 0.2; }
  cyl(0.01, 0.01, 0.12, M.ink, 0, 0.98, 0, g, 8); ball(0.03, M.gRed, 0, 1.05, 0, g, 10);
  return g;
}
export function tree(parent, x, z, s = 1, kind = 0) {
  const g = group(x, 0, z, parent); g.scale.setScalar(s);
  cyl(0.05, 0.07, 0.4, M.wood, 0, 0.2, 0, g, 10);
  if (kind) { cyl(0.02, 0.42, 0.7, M.leaf2, 0, 0.7, 0, g, 18); cyl(0.02, 0.32, 0.6, M.leaf2, 0, 1.08, 0, g, 18); }
  else { ball(0.36, M.leaf, 0, 0.68, 0, g); ball(0.24, M.leaf, 0.22, 0.56, 0.1, g); ball(0.2, M.leaf, -0.2, 0.54, -0.08, g); }
  return g;
}
export function gear(R, teeth, h, mat, parent) {
  const s = new THREE.Shape(), n = teeth * 4, ri = R * 0.84;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, r = i % 4 === 1 || i % 4 === 2 ? R : ri;
    i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2, p = new THREE.Path();
    p.absarc(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, R * 0.17, 0, 7, true); s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 12 });
  g.translate(0, 0, -h / 2);
  const o = live(group(0, 0, 0, parent)); mesh(g, mat, 0, 0, 0, o);
  const c = cyl(R * 0.2, R * 0.2, h + 0.16, M.dark, 0, 0, 0, o); c.rotation.x = Math.PI / 2;
  return o;
}
export const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
export { THREE };
