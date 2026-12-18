/* The five dioramas: hub cube, analog->digital gate, smart factory,
   data core, global node. Each returns { root, update(t, dt, focus) }. */
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { THREE, M, mesh, box, cyl, ball, torus, capsule, group, live, hidden, bake, instanced, island, person, robot, tree, gear, rng } from './kit.js';
import { LAND, LAND_W, LAND_H } from './land.js';
import logoSvg from '../../assets/logo.svg';

const TAU = Math.PI * 2;
const tmp = new THREE.Object3D();
const put = (inst, i, x, y, z, sx = 1, sy = sx, sz = sx, ry = 0) => {
  tmp.position.set(x, y, z); tmp.rotation.set(0, ry, 0); tmp.scale.set(sx, sy, sz); tmp.updateMatrix(); inst.setMatrixAt(i, tmp.matrix);
};
const smooth = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
export const unit = new THREE.BoxGeometry(1, 1, 1);

function logoGeometry(size, depth) {
  const shapes = new SVGLoader().parse(logoSvg).paths.flatMap((p) => SVGLoader.createShapes(p));
  const g = new THREE.ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: false, curveSegments: 3 });
  g.computeBoundingBox();
  const b = g.boundingBox, s = size / (b.max.x - b.min.x);
  g.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, 0);
  g.scale(s, -s, depth);
  // the Y flip inverts winding: swap two vertices of every triangle
  const a = g.attributes.position.array;
  for (let i = 0; i < a.length; i += 9) for (let k = 0; k < 3; k++) { const v = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = v; }
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); g.computeVertexNormals();
  return g;
}

/* ---------- Hub: a blank block. The lens shows what is inside. ---------- */
export function hub() {
  const root = group();
  const st = group(0, 0, 0, root);
  cyl(5.4, 5.4, 0.4, M.white, 0, -0.2, 0, st, 72); cyl(5.2, 5.0, 0.5, M.mist, 0, -0.65, 0, st, 72);
  cyl(5.1, 5.1, 0.16, M.ink, 0, -0.98, 0, st, 72); cyl(4.4, 3.2, 1.2, M.slate, 0, -1.66, 0, st, 72); cyl(2.6, 1.4, 1.6, M.navy, 0, -3.0, 0, st, 48);
  cyl(0.5, 0.2, 1.6, M.navy, 0, -4.5, 0, st); ball(0.22, M.gCyan, 0, -5.4, 0, st);
  for (const [r, t, m] of [[4.7, 0.05, M.gBlue], [3.5, 0.03, M.gCyan]]) { const o = torus(r, t, m, 0, 0.02, 0, st, 96); o.rotation.x = Math.PI / 2; }
  cyl(2.9, 3.1, 0.3, M.bone, 0, 0.15, 0, st, 64); cyl(2.3, 2.5, 0.28, M.ink, 0, 0.42, 0, st, 64); cyl(1.7, 1.7, 0.06, M.gBlue, 0, 0.58, 0, st, 48);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + Math.PI / 4; box(0.5, 1.1, 0.5, M.white, Math.cos(a) * 3.9, 0.55, Math.sin(a) * 3.9, st); box(0.3, 0.1, 0.3, M.gCyan, Math.cos(a) * 3.9, 1.14, Math.sin(a) * 3.9, st); }
  for (const [a, k] of [[0.5, 0], [2.1, 1], [3.7, 0], [5.3, 1]]) tree(st, Math.cos(a) * 4.4, Math.sin(a) * 4.4, 0.8, k);
  person(st, 2.6, 3.4, { ry: -0.7, hat: null, body: M.red }); person(st, 3.1, 3.1, { ry: -0.7, hat: null }); person(st, -3.3, 2.9, { ry: 0.8, hat: null, body: M.slate });
  bake(st);

  const cube = live(group(0, 3.5, 0, root));
  box(3.7, 3.7, 3.7, M.white, 0, 0, 0, cube, 0.2);
  const lg = logoGeometry(2.7, 0.07);
  for (let i = 0; i < 4; i++) { const f = mesh(lg, M.ink, 0, 0, 0, cube); f.rotation.y = (i * Math.PI) / 2; f.position.set(Math.sin(f.rotation.y) * 1.84, 0, Math.cos(f.rotation.y) * 1.84); }
  const ring = live(group(0, 3.5, 0, root));
  torus(3.5, 0.045, M.ink, 0, 0, 0, ring, 120); ball(0.17, M.gRed, 3.5, 0, 0, ring);
  const ring2 = live(group(0, 3.5, 0, root));
  torus(3.9, 0.025, M.gBlue, 0, 0, 0, ring2, 120); ball(0.12, M.gCyan, -3.9, 0, 0, ring2);

  const inside = live(group(0, 3.5, 0, root));
  const g1 = gear(1.05, 14, 0.2, M.gBlue, inside), g2 = gear(0.66, 9, 0.2, M.gCyan, inside), g3 = gear(0.5, 8, 0.2, M.gWhite, inside);
  g1.position.set(-0.45, 0.2, 0.5); g2.position.set(1.0, -0.58, 0.5); g3.position.set(0.62, 0.98, 0.5);
  const core = mesh(new THREE.IcosahedronGeometry(0.6, 0), M.gRed, 0, 0, -0.5, inside);
  const r = rng(7), bits = instanced(unit, M.gCyan, 90, inside, false);
  for (let i = 0; i < 90; i++) { const s = 0.04 + r() * 0.1; put(bits, i, (r() - 0.5) * 3.2, (r() - 0.5) * 3.2, (r() - 0.5) * 3.2, s); }
  hidden(inside);

  return { root, update(t) {
    const y = 3.5 + Math.sin(t * 0.7) * 0.14; for (const o of [cube, ring, ring2, inside]) o.position.y = y;
    cube.rotation.y = inside.rotation.y = t * 0.09 + 0.4;
    ring.rotation.set(1.25, t * 0.25, 0); ring2.rotation.set(1.9, -t * 0.18, 0.3);
    g1.rotation.z = t * 0.6; g2.rotation.z = -t * 0.93; g3.rotation.z = -t * 1.05; core.rotation.set(t, t * 0.7, 0);
  } };
}

/* ---------- 01 Gate: paper goes in, code comes out ---------- */
export function gate() {
  const root = group(), st = group(0, 0, 0, root), r = rng(21);
  island(15, 11, M.bone, st);
  box(6.6, 0.1, 9.8, M.sand, -3.8, 0.03, 0, st, 0.04); box(6.6, 0.1, 9.8, M.white, 3.8, 0.03, 0, st, 0.04);
  // belt
  box(13.4, 0.5, 1.5, M.dark, 0, 0.42, 1.2, st, 0.12); box(13.2, 0.06, 1.2, M.ink, 0, 0.69, 1.2, st, 0.02);
  for (let i = 0; i < 7; i++) for (const z of [0.6, 1.8]) box(0.16, 0.4, 0.16, M.steel, -6 + i * 2, 0.2, z, st);
  // gate
  for (const z of [-0.35, 2.75]) { box(1.3, 4, 0.75, M.navy, 0, 2, z, st, 0.12); box(0.1, 3.2, 0.1, M.gCyan, 0.68, 2, z + (z < 0 ? 0.3 : -0.3), st); box(0.1, 3.2, 0.1, M.gWarm, -0.68, 2, z + (z < 0 ? 0.3 : -0.3), st); }
  box(1.3, 0.85, 3.85, M.navy, 0, 4.1, 1.2, st, 0.12); box(0.06, 0.16, 2.2, M.gCyan, 0.67, 4.05, 1.2, st); box(0.06, 0.16, 2.2, M.gWarm, -0.67, 4.05, 1.2, st);
  // analog: filing cabinets, paper towers, desk
  for (let i = 0; i < 4; i++) {
    const x = -7 + i * 1.35, h = 2.5; box(1.2, h, 1.1, i % 2 ? M.wood : M.slate, x, h / 2, -4.1, st, 0.06);
    for (let k = 0; k < 3; k++) { const out = r() > 0.6 ? 0.45 : 0.04; box(1.02, 0.66, 0.5, i % 2 ? M.sand : M.mist, x, 0.48 + k * 0.78, -3.8 + out, st, 0.04); box(0.3, 0.07, 0.08, M.brass, x, 0.5 + k * 0.78, -3.53 + out, st); if (out > 0.2) box(0.8, 0.5, 0.3, M.paper, x, 0.68 + k * 0.78, -3.72 + out, st, 0.02); }
    for (let k = 0; k < 5; k++) { const p = box(0.9, 0.09, 0.7, M.paper, x + (r() - 0.5) * 0.15, h + 0.06 + k * 0.1, -4.1, st, 0.01); p.rotation.y = (r() - 0.5) * 0.5; }
  }
  for (const [x, z, n] of [[-6.4, 3.8, 17], [-5.2, 4.1, 10], [-3.2, 3.9, 23], [-6.3, -1.5, 9], [-2.1, 4.2, 7]])
    for (let k = 0; k < n; k++) { const p = box(0.95, 0.085, 0.72, k % 6 === 4 ? M.sand : M.paper, x + (r() - 0.5) * 0.12, 0.13 + k * 0.1, z, st, 0.01); p.rotation.y = (r() - 0.5) * 0.45; }
  person(st, -4.3, 3.1, { ry: 2.9, hat: null, body: M.red }); person(st, -5.9, 2.7, { ry: 1.2, hat: null, body: M.slate });
  // gear wall
  box(4.2, 0.3, 0.7, M.wood, -4.2, 0.2, -1.9, st); box(0.25, 3.2, 0.25, M.wood, -5.7, 1.7, -2.05, st); box(0.25, 3.2, 0.25, M.wood, -2.6, 1.7, -2.05, st);
  // digital side props
  for (let i = 0; i < 3; i++) { box(0.9, 2.4 + i * 0.5, 0.9, M.white, 2.3 + i * 1.5, 1.2 + i * 0.25, -4.3, st); for (let k = 0; k < 6; k++) box(0.62, 0.05, 0.03, k % 3 ? M.gCyan : M.gBlue, 2.3 + i * 1.5, 0.5 + k * 0.34, -3.84, st); }
  robot(st, 2.6, 3.4, { ry: -2.6, s: 1.1 }); robot(st, 5.6, 3.5, { ry: -3.5, s: 1.1 });
  tree(st, 6.8, 4.4, 1, 1); tree(st, -0.2, 4.6, 0.9, 0); tree(st, 6.8, -4.6, 1.1, 0);
  bake(st);

  const G = [gear(1.15, 14, 0.24, M.brass, root), gear(0.72, 9, 0.24, M.steel, root), gear(0.5, 7, 0.24, M.red, root)];
  G[0].position.set(-4.9, 1.95, -1.7); G[1].position.set(-3.18, 2.6, -1.7); G[2].position.set(-2.35, 1.75, -1.7);

  const N = 9, items = [];
  for (let i = 0; i < N; i++) {
    const g = live(group(0, 0.74, 1.2, root)), a = group(0, 0, 0, g), b = group(0, 0, 0, g);
    for (let k = 0; k < 6; k++) { const p = box(0.8, 0.085, 0.62, k === 5 ? M.sand : M.paper, (r() - 0.5) * 0.1, 0.05 + k * 0.1, 0, a, 0.01); p.rotation.y = (r() - 0.5) * 0.5; }
    box(0.56, 0.56, 0.56, i % 3 ? M.blue : M.white, 0, 0.36, 0, b, 0.08); box(0.6, 0.07, 0.6, M.gCyan, 0, 0.36, 0, b, 0.02);
    items.push({ g, a, b, o: (i / N) * 13.2 });
  }
  // code field: a living bar grid
  const C = 9, D = 6, bars = instanced(unit, M.white, C * D, root), caps = instanced(unit, M.gBlue, C * D, root, false);
  // only the lens sees the code stream inside the gate
  const ins = live(group(0, 0, 0, root)), bits = instanced(unit, M.gCyan, 120, ins, false), seeds = Array.from({ length: 120 }, () => [r(), r(), r(), r()]);
  hidden(ins);
  return { root, update(t) {
    G[0].rotation.z = t * 0.35; G[1].rotation.z = -t * 0.545 + 0.2; G[2].rotation.z = t * 0.7;
    for (const it of items) {
      const x = ((it.o + t * 0.55) % 13.2) - 6.6; it.g.position.x = x;
      const k = smooth(-0.35, 0.35, x), edge = smooth(6.6, 6.1, Math.abs(x));
      it.a.visible = k < 0.99; it.b.visible = k > 0.01; it.a.scale.setScalar(Math.max(0.001, (1 - k) * edge)); it.b.scale.setScalar(Math.max(0.001, k * edge)); it.b.rotation.y = (1 - k) * 3;
    }
    for (let i = 0; i < C; i++) for (let j = 0; j < D; j++) {
      const h = 0.35 + (Math.sin(i * 0.7 + t * 1.1) + Math.sin(j * 1.1 - t * 0.8 + i * 0.3) + 2) * 0.36, n = i * D + j, x = 1.7 + i * 0.58, z = -2.95 + j * 0.5;
      put(bars, n, x, h / 2 + 0.08, z, 0.42, h, 0.36); put(caps, n, x, h + 0.1, z, 0.42, 0.04, 0.36);
    }
    bars.instanceMatrix.needsUpdate = caps.instanceMatrix.needsUpdate = true;
    seeds.forEach((s, i) => { const x = ((s[0] * 12 + t * (0.8 + s[3] * 1.6)) % 12) - 6; put(bits, i, x, 1 + s[1] * 1.8, 0.4 + s[2] * 1.6, 0.05 + s[3] * 0.09); });
    bits.instanceMatrix.needsUpdate = true;
  } };
}

/* ---------- 02 Factory: hub-wheel inspection line, roof lifts open ---------- */
function wheelGeometry() {
  const p = [[0.12, -0.1], [0.5, -0.1], [0.52, 0], [0.5, 0.06], [0.3, 0.08], [0.26, 0.22], [0.2, 0.26], [0.12, 0.26], [0.12, -0.1]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(p, 36);
}
function arm(parent, x, z, ry, mat) {
  const base = live(group(x, 0, z, parent)); base.rotation.y = ry;
  cyl(0.5, 0.58, 0.3, M.ink, 0, 0.15, 0, base);
  const turn = group(0, 0.3, 0, base); cyl(0.36, 0.42, 0.45, mat, 0, 0.2, 0, turn);
  const s = group(0, 0.55, 0, turn); const j = cyl(0.24, 0.24, 0.6, M.ink, 0, 0, 0, s); j.rotation.x = Math.PI / 2;
  box(0.34, 1.5, 0.36, mat, 0, 0.75, 0, s, 0.1);
  const e = group(0, 1.5, 0, s); const j2 = cyl(0.2, 0.2, 0.52, M.ink, 0, 0, 0, e); j2.rotation.x = Math.PI / 2;
  box(1.3, 0.26, 0.28, mat, 0.6, 0, 0, e, 0.09);
  const w = group(1.28, 0, 0, e); ball(0.16, M.ink, 0, 0, 0, w); cyl(0.07, 0.07, 0.34, M.steel, 0, -0.2, 0, w); box(0.34, 0.07, 0.26, M.ink, 0, -0.38, 0, w); for (const k of [-1, 1]) box(0.05, 0.2, 0.2, M.steel, k * 0.15, -0.48, 0, w);
  return (t) => {
    const a = (Math.sin(t) + Math.sin(t * 2) * 0.18) * 0.5 + 0.5, dip = Math.pow(Math.abs(Math.cos(t)), 6) * 0.16;
    turn.rotation.y = -0.65 + a * 1.3; s.rotation.z = -0.28 - dip; e.rotation.z = -0.12 - dip * 0.6; w.rotation.z = 0.4 + dip * 1.6;
  };
}
export function factory() {
  const root = group(), st = group(0, 0, 0, root), r = rng(5);
  island(17, 13, M.white, st);
  box(13, 0.14, 8.4, M.bone, 0, 0.05, -0.8, st, 0.04);
  for (const z of [-4.6, 3]) for (let i = 0; i < 11; i++) box(0.62, 0.02, 0.1, M.yellow, -6 + i * 1.2, 0.13, z === 3 ? 2.95 : -4.55, st, 0.01);
  // cutaway shell: back + left walls
  box(13.2, 3.5, 0.3, M.white, 0, 1.8, -5.1, st, 0.05); box(0.3, 3.5, 8.6, M.white, -6.6, 1.8, -0.9, st, 0.05);
  for (let i = 0; i < 8; i++) { box(1.1, 1.0, 0.1, M.ink, -5.3 + i * 1.52, 2.3, -4.96, st, 0.03); box(0.98, 0.88, 0.1, i % 3 === 1 ? M.gWarm : M.gWhite, -5.3 + i * 1.52, 2.3, -4.93, st, 0.02); }
  for (const x of [-6.4, -2.1, 2.1, 6.4]) box(0.26, 3.7, 0.26, M.dark, x, 1.85, 3.3, st, 0.04);
  box(13.1, 0.28, 0.28, M.dark, 0, 3.72, 3.3, st, 0.04); for (const x of [-6.4, -2.1, 2.1, 6.4]) box(0.2, 0.22, 8.4, M.dark, x, 3.72, -0.9, st, 0.04);
  // line
  const LZ = -0.2;
  box(12.4, 0.16, 1.5, M.dark, 0, 0.86, LZ, st, 0.05); box(12.3, 0.05, 1.2, M.ink, 0, 0.95, LZ, st, 0.02);
  for (const z of [-0.8, 0.8]) box(12.4, 0.14, 0.08, M.red, 0, 0.98, LZ + z, st, 0.03);
  for (let i = 0; i < 9; i++) for (const z of [-0.6, 0.6]) box(0.14, 0.8, 0.14, M.steel, -5.8 + i * 1.45, 0.45, LZ + z, st, 0.03);
  // inspection station
  const X = 2.2;
  for (const z of [-1.1, 1.1]) box(0.36, 2.6, 0.3, M.navy, X, 1.35, LZ + z, st, 0.06);
  box(1.1, 0.5, 2.6, M.navy, X, 2.75, LZ, st, 0.1); const halo = torus(0.6, 0.06, M.gCyan, X, 2.2, LZ, st, 48); halo.rotation.x = Math.PI / 2; cyl(0.2, 0.26, 0.4, M.ink, X, 2.35, LZ, st);
  box(1.9, 1.2, 0.12, M.ink, X + 0.2, 3.0, LZ + 1.5, st, 0.05).rotation.x = -0.12; box(1.7, 1.0, 0.04, M.navy, X + 0.2, 3.0, LZ + 1.565, st, 0.02).rotation.x = -0.12;
  for (let i = 0; i < 6; i++) box(0.14, 0.14 + r() * 0.5, 0.03, i === 4 ? M.gRed : M.gCyan, X - 0.4 + i * 0.24, 2.85, LZ + 1.62, st, 0.01);
  // control desk, pallets, people
  box(2.4, 0.9, 0.8, M.slate, -3.8, 0.5, -4.2, st); for (let i = 0; i < 3; i++) { box(0.7, 0.5, 0.06, M.ink, -4.6 + i * 0.8, 1.3, -4.3, st); box(0.6, 0.4, 0.04, i === 1 ? M.gBlue : M.gCyan, -4.6 + i * 0.8, 1.3, -4.26, st); }
  for (const [x, z, n] of [[4.8, -3.8, 5], [6, -3.7, 3], [7.4, 1.4, 4], [7.4, -1.2, 2]]) { box(1.1, 0.14, 1.1, M.wood, x, 0.17, z, st, 0.02); for (let k = 0; k < n; k++) box(0.5, 0.5, 0.5, k % 2 ? M.sand : M.blue, x - 0.26 + (k % 2) * 0.54, 0.5 + (k >> 2) * 0.52, z - 0.26 + ((k >> 1) % 2) * 0.54, st, 0.05); }
  person(st, 0.6, 2, { ry: 3.0 }); person(st, 3.6, 2.2, { ry: 3.6, body: M.red }); person(st, -4, -3.4, { ry: 3.1 }); person(st, 5.6, 4.9, { ry: 0.4, body: M.navy });
  tree(st, -7.5, 5.2, 1.1, 0); tree(st, -6.3, 5.6, 0.8, 1); tree(st, 7.6, 5.3, 1, 1); tree(st, -7.8, -5.4, 1, 1);
  // chimneys
  for (const [x, h] of [[-7.5, 4.8], [-7.5, 3.9]]) { const z = h > 4 ? -3.4 : -2.3; cyl(0.34, 0.42, h, M.white, x, h / 2, z, st); cyl(0.36, 0.36, 0.3, M.red, x, h - 0.4, z, st); }
  bake(st);

  // sawtooth roof with solar panels
  const roof = live(group(0, 0, 0, root)), rs = group(0, 0, 0, roof);
  for (let i = 0; i < 4; i++) {
    const x = -4.95 + i * 3.3, sh = new THREE.Shape([new THREE.Vector2(-1.62, 0), new THREE.Vector2(1.62, 0), new THREE.Vector2(1.62, 1.35), new THREE.Vector2(-1.62, 0.2)]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 8.7, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 }); g.translate(0, 0, -4.35);
    mesh(g, M.white, x, 3.95, -0.9, rs);
    for (let k = 0; k < 3; k++) { const p = box(2.5, 0.07, 2.3, M.navy, x - 0.08, 4.84, -3.6 + k * 2.7, rs, 0.02); p.rotation.z = 0.341; }
    box(0.05, 0.85, 8, M.gWhite, x + 1.67, 4.6, -0.9, rs, 0.01);
  }
  bake(rs);

  const arms = [arm(root, -3.6, -2.2, -1.57, M.red), arm(root, -0.6, -2.2, -1.57, M.blue), arm(root, 5.0, 1.8, 1.57, M.red)];
  const N = 8, wg = wheelGeometry(), bolt = new THREE.CylinderGeometry(0.045, 0.045, 0.16, 8), wheels = [];
  for (let i = 0; i < N; i++) {
    const g = live(group(0, 1.08, LZ, root)); mesh(wg, M.steel, 0, 0, 0, g);
    for (let k = 0; k < 5; k++) mesh(bolt, M.ink, Math.cos((k / 5) * TAU) * 0.38, 0.1, Math.sin((k / 5) * TAU) * 0.38, g);
    const ng = i === 2; const ringg = live(group(0, 0.05, 0, g)); const o = torus(0.62, 0.035, ng ? M.gRed : M.gCyan, 0, 0, 0, ringg, 40); o.rotation.x = Math.PI / 2;
    if (ng) { box(0.5, 0.035, 0.035, M.gRed, 0, 0.35, 0, ringg).rotation.y = 0.78; box(0.5, 0.035, 0.035, M.gRed, 0, 0.35, 0, ringg).rotation.y = -0.78; }
    hidden(ringg); wheels.push({ g, o: (i / N) * 12 });
  }
  const agv = [0, 0.5].map((o) => { const g = live(group(0, 0.1, 0, root)); box(1.1, 0.26, 0.8, M.ink, 0, 0.22, 0, g); box(0.9, 0.05, 0.6, M.gCyan, 0, 0.37, 0, g); box(0.7, 0.5, 0.55, M.sand, 0, 0.66, 0, g); return { g, o }; });
  const beam = live(mesh(new THREE.CylinderGeometry(0.16, 0.6, 1.1, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0x57cdff, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }), X, 1.62, LZ, root)); beam.castShadow = false;
  return { root, update(t, dt, f) {
    const open = smooth(0.12, 0.5, f); roof.position.set(0, open * 7.5, -open * 3); roof.rotation.x = -open * 0.35; roof.visible = open < 0.995;
    arms.forEach((a, i) => a(t * 0.9 + i * 1.9));
    for (const w of wheels) {
      const raw = (w.o + t * 0.6) % 12, x = raw - 6; w.g.position.x = x; w.g.scale.setScalar(Math.max(0.001, smooth(6, 5.6, Math.abs(x)))); w.g.rotation.y = smooth(1.4, 3, x) * TAU;
    }
    beam.material.opacity = 0.16 + Math.sin(t * 5) * 0.05;
    for (const a of agv) { const u = (a.o + t * 0.03) % 1; const P = path(u, 7.5, 4.3, 0.55); a.g.position.set(P[0], 0.1, P[1]); a.g.rotation.y = P[2]; }
  } };
}
/* back-and-forth lane in front of the factory */
function path(u, w, z, gap) { const k = u < 0.5 ? u * 2 : 2 - u * 2; return [-w + 1 + k * (w * 2 - 2), z + (u < 0.5 ? gap : -gap), u < 0.5 ? 0 : Math.PI]; }

/* ---------- 03 Data core: people and AI around one light ---------- */
export function data() {
  const root = group(), st = group(0, 0, 0, root), r = rng(99);
  island(15, 15, M.ink, st, 5);
  for (const [R, h, m] of [[6.4, 0.16, M.navy], [4.2, 0.34, M.slate], [2.9, 0.56, M.navy]]) cyl(R, R + 0.08, h, m, 0, h / 2, 0, st, 72);
  for (const [R, y, m] of [[6.3, 0.18, M.gBlue], [4.1, 0.36, M.gCyan], [2.8, 0.58, M.gBlue]]) { const o = torus(R, 0.035, m, 0, y, 0, st, 96); o.rotation.x = Math.PI / 2; }
  const leds = [];
  for (let i = 0; i < 15; i++) {
    const a = Math.PI * 0.92 + (i / 14) * Math.PI * 1.16, R = 5.5, g = group(Math.cos(a) * R, 0.16, Math.sin(a) * R, st); g.rotation.y = -a - Math.PI / 2;
    const h = 2.6 + (i % 3) * 0.5; box(0.96, h, 0.8, i % 4 === 2 ? M.white : M.navy, 0, h / 2, 0, g, 0.06); box(0.82, h - 0.3, 0.04, M.ink, 0, h / 2, 0.4, g, 0.02);
    g.updateMatrixWorld(true);
    for (let k = 0; k < Math.floor((h - 0.4) / 0.2); k++) for (let c = 0; c < 4; c++) leds.push([new THREE.Vector3(-0.27 + c * 0.18, 0.28 + k * 0.2, 0.43).applyMatrix4(g.matrixWorld), g.rotation.y, r()]);
  }
  // the pair: one human, one robot, reaching for the same light
  const base = group(0, 0.56, 0, st); person(base, -1.75, 0.55, { ry: 1.35, s: 1.75, hat: null, body: M.white }); robot(base, 1.75, 0.55, { ry: -1.35, s: 1.75 });
  for (const k of [-1, 1]) { const a = capsule(0.075, 0.62, k < 0 ? M.white : M.steel, k * 1.28, 1.72, 0.5, base); a.rotation.z = k * 1.15; }
  person(st, -3.4, 1.9, { ry: 2.2, hat: null }).position.y = 0.34; robot(st, 3.5, 1.6, { ry: -2.2 }).position.y = 0.34; person(st, 4.9, 2.9, { ry: -2.2, hat: null, body: M.red }).position.y = 0.16; robot(st, -4.9, 2.7, { ry: 2.2 }).position.y = 0.16;
  cyl(0.5, 0.7, 0.3, M.ink, 0, 0.7, 0.3, st); cyl(0.42, 0.42, 0.05, M.gCyan, 0, 0.87, 0.3, st);
  bake(st);
  const led = instanced(unit, M.gCyan, leds.length, root, false), col = new THREE.Color();
  leds.forEach(([p, ry], i) => put(led, i, p.x, p.y, p.z, 0.1, 0.05, 0.03, ry));
  const core = live(group(0, 2.9, 0.3, root));
  const nucleus = mesh(new THREE.IcosahedronGeometry(0.62, 1), M.gWhite, 0, 0, 0, core), shell = mesh(new THREE.IcosahedronGeometry(1.0, 1), M.glass, 0, 0, 0, core);
  const rings = [1.35, 1.6, 1.85].map((R, i) => torus(R, 0.03, [M.gBlue, M.gRed, M.gCyan][i], 0, 0, 0, core, 90));
  const lamp = new THREE.PointLight(0x66b8ff, 0, 16, 1.6); core.add(lamp);
  const N = 260, dots = instanced(unit, M.gBlue, N, root, false), seed = Array.from({ length: N }, () => [r() * TAU, r(), r(), 0.02 + r() * 0.055]);
  const ins = live(group(0, 2.9, 0.3, root)), web = new THREE.IcosahedronGeometry(2.6, 1), pts = web.attributes.position, seen = new Set();
  for (let i = 0; i < pts.count; i++) { const k = `${pts.getX(i).toFixed(1)},${pts.getY(i).toFixed(1)},${pts.getZ(i).toFixed(1)}`; if (!seen.has(k)) { seen.add(k); ball(0.1, seen.size % 5 ? M.gCyan : M.gRed, pts.getX(i), pts.getY(i), pts.getZ(i), ins, 10); } }
  const wire = new THREE.LineSegments(new THREE.WireframeGeometry(web), new THREE.LineBasicMaterial({ color: 0x57cdff })); ins.add(wire); hidden(ins);
  let last = -1;
  return { root, update(t, dt, f, night) {
    core.position.y = ins.position.y = 2.9 + Math.sin(t * 0.9) * 0.1; nucleus.rotation.y = t * 0.5; shell.rotation.y = -t * 0.3; ins.rotation.y = t * 0.15;
    const s = 1 + Math.sin(t * 2.2) * 0.04; nucleus.scale.setScalar(s); lamp.intensity = 14 + night * 60;
    rings.forEach((o, i) => o.rotation.set(1.2 + i * 0.5 + t * (0.3 + i * 0.1), t * (0.4 - i * 0.22), i));
    seed.forEach((q, i) => { const u = (q[1] + t * (0.05 + q[2] * 0.05)) % 1, R = 5.2 * (1 - u) ** 1.4 + 0.5, a = q[0] + u * 3.4; put(dots, i, Math.cos(a) * R, 0.5 + smooth(0.2, 1, u) * 2.4 + Math.sin(a * 3) * 0.12, 0.3 + Math.sin(a) * R, q[3]); });
    dots.instanceMatrix.needsUpdate = true;
    const tick = Math.floor(t * 5); if (tick !== last) { last = tick; leds.forEach((l, i) => { const v = Math.sin(l[2] * 90 + tick * (0.2 + l[2])); led.setColorAt(i, col.setScalar(v > -0.2 ? 1 : 0.1)); put(led, i, l[0].x, l[0].y, l[0].z, 0.1, v > -0.2 ? 0.05 : 0.012, 0.03, l[1]); }); led.instanceMatrix.needsUpdate = true; }
  } };
}

/* ---------- 04 Global node ---------- */
const onGlobe = (lat, lon, R) => { const p = (90 - lat) * Math.PI / 180, l = (lon + 180) * Math.PI / 180; return new THREE.Vector3(-R * Math.sin(p) * Math.cos(l), R * Math.cos(p), R * Math.sin(p) * Math.sin(l)); };
export function globe() {
  const root = group(), st = group(0, 0, 0, root), R = 3.5, Y = 5;
  const dish = M.bone.clone(); dish.side = THREE.DoubleSide;
  island(14, 12, M.white, st, 3);
  cyl(2.2, 2.5, 0.4, M.navy, 0, 0.2, 0, st, 64); cyl(1.0, 1.7, 0.8, M.ink, 0, 0.75, 0, st, 48); const b = torus(2.1, 0.04, M.gCyan, 0, 0.42, 0, st, 80); b.rotation.x = Math.PI / 2;
  for (const [x, z, h] of [[-5.4, -3.6, 4.2], [5.4, -3.4, 5.2], [5.5, 3.4, 3], [-5.5, 3.2, 3.6]]) {
    box(1.3, 0.3, 1.3, M.slate, x, 0.15, z, st); cyl(0.05, 0.26, h, M.steel, x, h / 2 + 0.2, z, st, 8); for (let k = 1; k < 4; k++) cyl(0.3 - k * 0.04, 0.3 - k * 0.04, 0.06, M.red, x, (h * k) / 4 + 0.2, z, st, 12);
    ball(0.11, M.gRed, x, h + 0.3, z, st); const d = mesh(new THREE.SphereGeometry(0.5, 20, 8, 0, TAU, 0, 0.9), dish, x + 0.3, h * 0.72, z, st); d.rotation.z = 1.9;
    box(0.8, 0.9, 0.7, M.navy, x + 0.1, 0.6, z + 0.9, st); for (let k = 0; k < 3; k++) box(0.5, 0.05, 0.03, M.gCyan, x + 0.1, 0.4 + k * 0.2, z + 1.26, st);
  }
  person(st, 2.6, 4.2, { ry: -2.6, hat: null, body: M.red }); person(st, 3.2, 4, { ry: -2.6, hat: null }); robot(st, -2.6, 4.2, { ry: 2.5 }); tree(st, -4, 4.7, 0.9, 0); tree(st, 4.6, 5, 0.8, 1); tree(st, 0.6, -4.8, 1, 1);
  bake(st);
  const g = live(group(0, Y, 0, root)); const tilt = 0.32; g.rotation.x = tilt;
  const sea = mesh(new THREE.SphereGeometry(R, 72, 48), new THREE.MeshStandardMaterial({ color: 0x23408f, roughness: 0.42, metalness: 0.15 }), 0, 0, 0, g);
  const raw = atob(LAND), cells = [], STEP = 2.6;
  for (let lat = -84; lat < 86; lat += STEP) { const n = Math.max(1, Math.round((360 / STEP) * Math.cos(lat * Math.PI / 180))); for (let i = 0; i < n; i++) { const lon = -180 + (i + 0.5) * (360 / n), x = Math.floor((lon + 180) / 2) % LAND_W, y = Math.min(LAND_H - 1, Math.floor((90 - lat) / 2)), k = y * LAND_W + x; if (raw.charCodeAt(k >> 3) >> (k & 7) & 1) cells.push([lat, lon]); } }
  const hex = new THREE.CylinderGeometry(0.082, 0.09, 0.12, 6); hex.rotateX(Math.PI / 2);
  const land = instanced(hex, M.white, cells.length, g); cells.forEach(([la, lo], i) => { tmp.position.copy(onGlobe(la, lo, R + 0.02)); tmp.scale.setScalar(1); tmp.rotation.set(0, 0, 0); tmp.lookAt(tmp.position.clone().multiplyScalar(2)); tmp.updateMatrix(); land.setMatrixAt(i, tmp.matrix); });
  const cities = [[36.8, 127.1], [35.7, 139.7], [1.3, 103.8], [22.3, 114.2], [28.6, 77.2], [25.2, 55.3], [52.5, 13.4], [51.5, -0.1], [40.7, -74], [37.8, -122.4], [-23.5, -46.6], [-33.9, 151.2], [-1.3, 36.8], [19.4, -99.1]];
  const up = new THREE.Vector3(0, 0, 1);
  cities.forEach(([la, lo], i) => { const p = onGlobe(la, lo, R), q = new THREE.Quaternion().setFromUnitVectors(up, p.clone().normalize()), n = group(0, 0, 0, g); n.position.copy(p); n.quaternion.copy(q); const s = i ? 1 : 1.8, c = cyl(0.02 * s, 0.02 * s, 0.5 * s, M.steel, 0, 0, 0.25 * s, n, 8); c.rotation.x = Math.PI / 2; ball(0.085 * s, i ? M.gCyan : M.gRed, 0, 0, 0.5 * s, n, 14); });
  const arcs = [], home = onGlobe(36.8, 127.1, R + 0.4);
  for (let i = 1; i < cities.length; i++) { const to = onGlobe(cities[i][0], cities[i][1], R + 0.25), d = home.distanceTo(to), m1 = home.clone().lerp(to, 0.25).normalize().multiplyScalar(R + 0.5 + d * 0.28), m2 = home.clone().lerp(to, 0.75).normalize().multiplyScalar(R + 0.5 + d * 0.28), c = new THREE.CubicBezierCurve3(home, m1, m2, to); const o = mesh(new THREE.TubeGeometry(c, 48, 0.016, 6), M.gBlue, 0, 0, 0, g); o.castShadow = false; arcs.push({ c, s: i * 0.37, dot: ball(0.06, M.gWhite, 0, 0, 0, g, 10) }); }
  const orbit = live(group(0, Y, 0, root)); torus(4.7, 0.02, M.steel, 0, 0, 0, orbit, 140);
  const sat = group(4.7, 0, 0, orbit); box(0.34, 0.34, 0.5, M.white, 0, 0, 0, sat); for (const k of [-1, 1]) box(0.04, 0.4, 0.9, M.navy, 0, 0, k * 0.78, sat); ball(0.08, M.gRed, 0, 0.26, 0, sat, 10);
  const ins = live(group(0, Y, 0, root)); const inner = mesh(new THREE.IcosahedronGeometry(1.5, 1), M.gBlue, 0, 0, 0, ins), heart = mesh(new THREE.IcosahedronGeometry(0.8, 0), M.gRed, 0, 0, 0, ins); inner.material = new THREE.MeshBasicMaterial({ color: 0x57cdff, wireframe: true }); hidden(ins);
  return { root, update(t) {
    g.rotation.y = 2.55 + Math.sin(t * 0.07) * 0.45; orbit.rotation.set(1.15, 0.25, t * 0.22); inner.rotation.y = -t * 0.3; heart.rotation.set(t * 0.5, t, 0);
    for (const a of arcs) a.dot.position.copy(a.c.getPoint((t * 0.22 + a.s) % 1));
  } };
}
