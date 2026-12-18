/* ENXUA world: scroll flies one camera through five connected dioramas. */
import { THREE, M, mesh, ball, group, live, instanced, rng } from './kit.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Stage } from './stage.js';
import { hub, gate, factory, data, globe } from './islands.js';

const canvas = document.getElementById('world-canvas');
const chapters = [...document.querySelectorAll('[data-chapter]')];
const body = document.body;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const ready = () => { window.__worldReady = true; window.dispatchEvent(new Event('world:ready')); };

/* ---- camera route: [chapter position, camera xyz, look-at xyz] ----
   n.0 = establishing shot, n.3-n.7 = dive, (n+1).0 = next establishing. */
const P = { gate: [-17, 0, 15], factory: [19, 1, 13], data: [18, 2.5, -19], globe: [-19, 3, -18] };
const at = (n, x, y, z) => [P[n][0] + x, P[n][1] + y, P[n][2] + z];
const ROUTE = [
  [0.00, [58, 44, 84], [0, 0.5, 0]],
  [0.55, [40, 33, 70], [-1, 1, 1]],
  [1.00, at('gate', 12, 22, 34), at('gate', 0, 1, 0)],
  [1.35, at('gate', 3, 12, 23), at('gate', -1.5, 1.4, 0)],
  [1.75, at('gate', 9, 8, 18), at('gate', 1.2, 1.4, 0)],
  [2.05, at('factory', 10, 24, 34), at('factory', 0, 1.6, 0)],
  [2.40, at('factory', 9, 14, 25), at('factory', 0, 1.4, -0.5)],
  [2.78, at('factory', 11, 8.5, 17), at('factory', 1.6, 1.4, -0.4)],
  [3.05, at('data', 12, 22, 36), at('data', 0, 2, 0)],
  [3.40, at('data', 11, 12, 23), at('data', 0, 2.2, 0)],
  [3.78, at('data', 6, 7, 18), at('data', 0, 2.5, 0)],
  [4.05, at('globe', 16, 20, 36), at('globe', 0, 3.5, 0)],
  [4.40, at('globe', 10, 12, 33), at('globe', 0, 3.8, 0)],
  [4.78, at('globe', -2, 9, 28), at('globe', 0, 4.1, 0)],
  [5.15, [50, 68, 108], [0, 0, -1]],
  [5.80, [76, 68, 96], [0, 0, -1]],
  [6.40, [60, 34, 92], [0, 1, 0]],
  [7.00, [66, 24, 84], [0, 2, 0]],
];
function route(u, k, out) {
  const n = ROUTE.length; let i = 0; while (i < n - 2 && u > ROUTE[i + 1][0]) i++;
  const a = ROUTE[i], b = ROUTE[i + 1], h = b[0] - a[0], s = clamp((u - a[0]) / h), s2 = s * s, s3 = s2 * s;
  const slope = (j, c) => { const p = ROUTE[Math.max(0, j - 1)], q = ROUTE[Math.min(n - 1, j + 1)]; return p === q ? 0 : (q[k][c] - p[k][c]) / (q[0] - p[0]); };
  const v = [0, 1, 2].map((c) => (2 * s3 - 3 * s2 + 1) * a[k][c] + (s3 - 2 * s2 + s) * h * slope(i, c) + (3 * s2 - 2 * s3) * b[k][c] + (s3 - s2) * h * slope(i + 1, c));
  return out.set(...v);
}

/* ---- light per chapter ---- */
const c = (h) => new THREE.Color(h);
const MOOD = [
  { u: 0, top: c(0xa9cbe4), bot: c(0xeaf2f7), sun: c(0xfff2e0), si: 3.0, hemi: 0.75, env: 0.42, night: 0 },
  { u: 1.35, top: c(0xeec6a4), bot: c(0xfbeee0), sun: c(0xffdcb0), si: 3.1, hemi: 0.7, env: 0.4, night: 0.05 },
  { u: 2.4, top: c(0xa5c6dd), bot: c(0xe9f1f5), sun: c(0xffffff), si: 3.0, hemi: 0.8, env: 0.45, night: 0 },
  { u: 3.3, top: c(0x050419), bot: c(0x1d2560), sun: c(0x7f9cff), si: 1.0, hemi: 0.32, env: 0.14, night: 1 },
  { u: 4.4, top: c(0x040a24), bot: c(0x1f4d8c), sun: c(0xb9d2ff), si: 1.9, hemi: 0.42, env: 0.2, night: 0.8 },
  { u: 5.2, top: c(0xc3d6ea), bot: c(0xfcfcfc), sun: c(0xfff0de), si: 3.0, hemi: 0.8, env: 0.45, night: 0 },
  { u: 6.0, top: c(0xc9d9ea), bot: c(0xfcfcfc), sun: c(0xfff0de), si: 3.0, hemi: 0.8, env: 0.45, night: 0 },
  { u: 6.4, top: c(0x050419), bot: c(0x232a6e), sun: c(0x8aa4ff), si: 1.1, hemi: 0.34, env: 0.15, night: 1 },
  { u: 7, top: c(0x050419), bot: c(0x232a6e), sun: c(0x8aa4ff), si: 1.1, hemi: 0.34, env: 0.15, night: 1 },
];

/* set by start(): flies the camera straight to wherever the page was just scrolled */
let travel = null;

function start() {
  const tier = coarse || (navigator.hardwareConcurrency || 8) <= 4 ? 0 : 1;
  // Software rendering (search crawlers, some remote desktops) runs this at ~3 fps: throw, so the light fallback shows instead.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info'), gpu = String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu)) { renderer.dispose(); throw new Error(`software rendering (${gpu})`); }
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(22, 1, 2, 420);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();

  const sky = { top: { value: c(0xffffff) }, bot: { value: c(0xffffff) }, night: { value: 0 }, h: { value: 1 } };
  const dome = mesh(new THREE.SphereGeometry(200, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: sky, toneMapped: false,
    vertexShader: 'varying vec4 vP; varying vec3 vD; void main(){ vD = normalize(position); vP = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = vP; }',
    fragmentShader: `varying vec4 vP; varying vec3 vD; uniform vec3 top, bot; uniform float night;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      void main(){ float y = vP.y / vP.w * .5 + .5; vec3 k = mix(bot, top, smoothstep(0., 1., y));
        vec2 g = vec2(atan(vD.z, vD.x) * 60., vD.y * 60.), i = floor(g), f = fract(g) - .5; float s = h(i);
        k += step(.93, s) * smoothstep(.12, .0, length(f + vec2(h(i + 3.) - .5, h(i + 7.) - .5) * .6)) * night * .8; gl_FragColor = vec4(k, 1.); }`,
  }), 0, 0, 0, scene);
  dome.castShadow = dome.receiveShadow = false; dome.frustumCulled = false; dome.renderOrder = -1;
  scene.fog = new THREE.Fog(0xffffff, 70, 190);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x8fa3c4, 1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.mapSize.set(tier ? 2048 : 1024, tier ? 2048 : 1024); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; sun.shadow.radius = 5;
  scene.add(sun, sun.target);

  /* islands + the conduits that join them */
  const world = group(0, 0, 0, scene), isles = {};
  isles.hub = hub(); world.add(isles.hub.root);
  for (const [k, make] of Object.entries({ gate, factory, data, globe })) { isles[k] = make(); isles[k].root.position.set(...P[k]); world.add(isles[k].root); }
  const pulses = [];
  const link = (a, b, dip, mat) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = A.clone().lerp(B, 0.5); m.y = Math.min(A.y, B.y) - dip;
    const curve = new THREE.QuadraticBezierCurve3(A, m, B);
    mesh(new THREE.TubeGeometry(curve, 60, 0.2, 10), M.ink, 0, 0, 0, world); for (const s of [-1, 1]) { const t = mesh(new THREE.TubeGeometry(curve, 60, 0.045, 6), mat, 0, 0.2, s * 0.02, world); t.castShadow = false; }
    for (let i = 0; i < 4; i++) pulses.push({ curve, o: i / 4, m: ball(0.2, i % 2 ? M.gWhite : mat, 0, 0, 0, world, 12) });
  };
  for (const k of ['gate', 'factory', 'data', 'globe']) { const p = P[k], l = Math.hypot(p[0], p[2]), e = 7.2; link([(p[0] / l) * 4.6, -0.8, (p[2] / l) * 4.6], [p[0] - (p[0] / l) * e, p[1] - 0.9, p[2] - (p[2] / l) * e], 1.6, k === 'gate' ? M.gWarm : k === 'factory' ? M.gRed : M.gCyan); }
  link([-9.6, -0.9, 16], [10.4, 0, 14], 2, M.gBlue); link([19, 0, 6.4], [18, 1.6, -11.6], 2, M.gCyan); link([10.6, 1.6, -19], [-12, 2, -18], 2, M.gBlue);

  /* clay clouds */
  const r = rng(11), puffs = []; for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 22 + r() * 44, x = Math.cos(a) * d, z = Math.sin(a) * d - 6, y = -9 - r() * 9, s = 1.4 + r() * 2.2, n = 4 + Math.floor(r() * 3); for (let k = 0; k < n; k++) puffs.push([x + (k - n / 2) * s * 1.05, y + r() * s * 0.4, z + (r() - 0.5) * s, s * (0.65 + 0.5 * Math.sin(((k + 0.6) / n) * 3.1)), i]); }
  const clouds = instanced(new THREE.SphereGeometry(1, 20, 14), M.cloud, puffs.length, world, false), tmp = new THREE.Object3D();

  const stage = new Stage(renderer, scene, camera, tier);
  stage.onXray = (on) => { dome.visible = clouds.visible = !on; };

  /* sizes */
  let W = 1, H = 1, dpr = Math.min(devicePixelRatio || 1, tier ? 1.5 : 1.25), mobile = false;
  function resize(force) {
    const w = innerWidth, h = canvas.clientHeight || innerHeight; if (!force && w === W && (coarse ? Math.abs(h - H) < 140 : h === H)) return;
    W = w; H = h; mobile = W < 821; camera.aspect = W / H; stage.resize(W, H, dpr);
  }
  addEventListener('resize', () => resize());

  const faq = document.getElementById('faq'), cta = document.getElementById('cta');
  /* scroll -> route position */
  function scrollU() {
    const y = scrollY, n = chapters.length; let u = 0;
    for (let i = 0; i < n; i++) { const el = chapters[i], top = el.offsetTop, hh = el.offsetHeight; if (y >= top && el.dataset.chapter !== '6') u = +el.dataset.chapter + clamp((y - top) / hh); }
    // the FAQ hides the change from day to night; the CTA then opens on the night view
    if (faq && cta && y > faq.offsetTop) { const end = cta.offsetTop - H; u = y < end ? 6 + 0.4 * clamp((y - faq.offsetTop) / Math.max(1, end - faq.offsetTop)) : 6.4 + 0.6 * clamp((y - end) / (H * 1.3)); }
    return u;
  }

  /* lens follows the pointer; drifts alone until someone takes it */
  const lens = { x: 0, y: 0, tx: 0, ty: 0, r: 0, held: false, over: true, last: -99 };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; lens.held = true; lens.tx = e.clientX; lens.ty = e.clientY; lens.over = !e.target.closest?.('a,button,input,textarea,details,.header,.lang-switch,.contact-form,.about-bento,.footer'); }, { passive: true });
  addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') return; lens.held = true; lens.tx = e.clientX; lens.ty = e.clientY; lens.last = clock; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { lens.held = false; });

  const pos = new THREE.Vector3(), look = new THREE.Vector3(), tmpC = c(0), marks = [...document.querySelectorAll('[data-scene]')], pins = [...document.querySelectorAll('[data-pin]')], unseen = document.querySelector('.hero__unseen');
  const solid = [...document.querySelectorAll('[data-solid]')];
  const scenes = document.querySelector('.scenes'), veil = document.querySelector('.world__veil'), HOP = 1;
  let hop = null, ox = 0, oy = 0;
  /* remember the current shot and light; frame() blends from them to the new scene without passing the ones between */
  travel = () => { if (!reduced) hop = { t: 0, pos: camera.position.clone(), look: look.clone(), ox, oy, top: sky.top.value.clone(), bot: sky.bot.value.clone(), sun: sun.color.clone(), night: sky.night.value, si: sun.intensity, hemi: hemi.intensity, env: scene.environmentIntensity }; };
  let u = scrollU(), mx = 0, my = 0, clock = 0, tone = '', active = -1, prev = performance.now(), slow = 0, frames = 0;

  function frame(now, forced, pinned) {
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now; clock += reduced ? 0 : dt;
    resize();
    const target = scrollU(), covered = solid.some((el) => { const q = el.getBoundingClientRect(); return q.top <= 0 && q.bottom >= H - 1; });
    if (pinned != null) u = pinned; else if (reduced) u = target < 0.5 ? 0.2 : Math.floor(target) + (target >= 6 ? 0.6 : 0.5); else u = covered || hop?.t === 0 || Math.abs(target - u) > 1.5 ? target : u + (target - u) * (1 - Math.exp(-5.5 * dt));
    const t = clock;
    if (hop && (hop.t += dt) >= HOP) hop = null;
    const from = hop ? 1 - smooth(0, HOP, hop.t) : 0, blend = (v, w) => v + (w - v) * from;

    let k = 0; while (k < MOOD.length - 2 && u > MOOD[k + 1].u) k++;
    const a = MOOD[k], b = MOOD[k + 1], s = smooth(a.u, b.u, u), mix = (n) => { const v = a[n] + (b[n] - a[n]) * s; return hop ? blend(v, hop[n]) : v; }, night = mix('night');
    sky.top.value.lerpColors(a.top, b.top, s); sky.bot.value.lerpColors(a.bot, b.bot, s); if (hop) { sky.top.value.lerp(hop.top, from); sky.bot.value.lerp(hop.bot, from); } sky.night.value = night;
    sun.color.lerpColors(a.sun, b.sun, s); if (hop) sun.color.lerp(hop.sun, from); sun.intensity = mix('si'); hemi.intensity = mix('hemi'); scene.environmentIntensity = mix('env');
    scene.fog.color.copy(tmpC.lerpColors(sky.bot.value, sky.top.value, 0.4));
    for (const m of Object.values(M)) if (m.userData.power) m.emissiveIntensity = m.userData.power * (0.55 + night * 0.75);
    stage.bloom.strength = 0.1 + night * 0.4; stage.bloom.threshold = 1.05 - night * 0.3;

    /* camera */
    route(u, 1, pos); route(u, 2, look);
    if (!lens.held && !coarse) { mx *= 0.97; my *= 0.97; } else { mx += (((lens.tx / W) * 2 - 1) - mx) * 0.04; my += (((lens.ty / H) * 2 - 1) - my) * 0.04; }
    const dist = pos.distanceTo(look); if (!coarse && !reduced) { pos.x += mx * dist * 0.035; pos.y -= my * dist * 0.025; }
    const wide = W / H, over = u < 0.9 || u > 4.95;
    if (wide < 1.5) pos.sub(look).multiplyScalar(Math.min(mobile ? (u > 4.95 ? 2.35 : over ? 1.75 : 1.5) : 1.3, 1.5 / wide)).add(look);
    /* contact: stand back far enough for every island to fit inside the window beside (above, on phones) the form */
    const back = smooth(6.05, 6.4, u); if (back) { pos.sub(look); pos.y *= 1 + back * (mobile ? 0.9 : 0.45); pos.multiplyScalar(1 + back * (mobile ? 0.35 : 0.95)).add(look); }
    /* the text sits on its own card there, so lift the veil and light the islands up */
    if (veil) veil.style.opacity = 1 - back; sun.intensity *= 1 + 1.3 * back; hemi.intensity *= 1 + 1.6 * back;
    const reach = pos.distanceTo(look);
    if (hop) { const far = pos.distanceTo(hop.pos); pos.lerp(hop.pos, from); look.lerp(hop.look, from); pos.y += Math.sin(Math.PI * from) * far * 0.16; }
    camera.position.copy(pos); camera.lookAt(look); dome.position.copy(pos);
    const heroK = smooth(0.95, 0.4, u), endK = smooth(4.85, 5.2, u), side = 1 - Math.max(heroK, endK);
    ox = mobile ? 0 : -W * (0.185 * side + 0.2 * heroK + 0.21 * endK * smooth(5.99, 5.8, u)) + (mobile ? 0 : W * 0.24 * back); oy = mobile ? H * (u > 5.9 ? 0.23 * back : 0.17 - 0.045 * endK) : H * (0.05 * heroK - 0.02 + 0.1 * back);
    if (hop) { ox = blend(ox, hop.ox); oy = blend(oy, hop.oy); }
    camera.setViewOffset(W, H, ox, oy, W, H); camera.updateMatrixWorld();
    scene.fog.near = reach * (1.1 + 0.5 * smooth(6.05, 6.4, u)); scene.fog.far = reach * 2.6 + 60;

    /* sun + a shadow frustum that tracks the subject */
    const ext = over ? 34 : 15, sc = sun.shadow.camera; sun.target.position.copy(look).setY(0); sun.position.copy(sun.target.position).add(tmp.position.set(-22, 38, 20)); sun.target.updateMatrixWorld();
    if (sc.right !== ext) { sc.left = sc.bottom = -ext; sc.right = sc.top = ext; sc.near = 1; sc.far = 110; sc.updateProjectionMatrix(); }

    isles.hub.update(t);
    const near = (n) => over || Math.abs(u - n - 0.4) < 1.1;
    if (near(1)) isles.gate.update(t, dt, u - 1); if (near(2)) isles.factory.update(t, dt, u - 2); if (near(3)) isles.data.update(t, dt, u - 3, night); if (near(4)) isles.globe.update(t, dt, u - 4);
    ['gate', 'factory', 'data', 'globe'].forEach((n, i) => { isles[n].root.position.y = P[n][1] + Math.sin(t * 0.5 + i * 1.7) * 0.12; });
    for (const p of pulses) { p.curve.getPoint((p.o + t * 0.12) % 1, p.m.position); p.m.position.y += 0.2; }
    puffs.forEach((p, i) => { tmp.position.set(p[0] + Math.sin(t * 0.08 + p[4]) * 2, p[1], p[2]); tmp.scale.setScalar(p[3]); tmp.updateMatrix(); clouds.setMatrixAt(i, tmp.matrix); }); clouds.instanceMatrix.needsUpdate = true;

    /* lens */
    const inWorld = u < 5.98; let show = inWorld && !reduced;
    if (coarse ? t - lens.last < 4 : lens.held) show = show && (coarse || lens.over);
    else { lens.tx = W * (mobile ? 0.5 : 0.66) + Math.sin(t * 0.5) * W * (mobile ? 0.2 : 0.13); lens.ty = H * (mobile ? 0.3 : 0.5) + Math.sin(t * 0.83) * H * 0.13; }
    const f = forced ? 1 : 1 - Math.exp(-9 * dt); lens.x += (lens.tx - lens.x) * f; lens.y += (lens.ty - lens.y) * f;
    lens.r += ((show ? Math.min(W, H) * (mobile ? (u > 4.95 ? 0.11 : 0.135) : 0.17) : 0) - lens.r) * (forced ? 1 : 1 - Math.exp(-7 * dt)); Object.assign(stage.lens, { x: lens.x, y: lens.y, r: lens.r });
    if (unseen && u < 1) { const q = unseen.getBoundingClientRect(); unseen.style.setProperty('--lx', `${lens.x - q.left}px`); unseen.style.setProperty('--ly', `${lens.y - q.top}px`); unseen.style.setProperty('--lr', `${lens.r}px`); }

    /* pins over islands during the vision chapter */
    if (u > 4.9 && u < 6.2) pins.forEach((el) => { const n = el.dataset.pin, v = tmp.position.set(P[n][0], P[n][1] + (n === 'globe' ? 10.5 : 6.5), P[n][2]).project(camera);
      /* keep the whole tag on screen, its stem still on the island; fade it once the island is too far out */
      const half = el.offsetWidth / 2, at = (v.x * 0.5 + 0.5) * W, x = Math.max(half + 8, Math.min(W - half - 8, at)), off = at - x;
      el.style.opacity = (1 - smooth(half * 0.4, half * 0.8, Math.abs(off))).toFixed(2); el.style.setProperty('--tip', `${off.toFixed(1)}px`);
      el.style.transform = `translate(${x.toFixed(1)}px, ${((0.5 - v.y * 0.5) * H).toFixed(1)}px) translate(-50%, -100%)`; });

    /* chrome follows the light */
    const dark = u > 2.86 && u < 4.9 ? 'dark' : u > 6.12 ? 'dark' : 'light'; if (dark !== tone) { tone = dark; body.dataset.tone = dark; window.dispatchEvent(new Event('world:tone')); }
    body.classList.toggle('past-world', target > 5.85); const idx = Math.floor(target + 0.08); if (idx !== active) { active = idx; marks.forEach((el) => { if (+el.dataset.scene === idx) el.setAttribute('aria-current', 'true'); else el.removeAttribute('aria-current'); }); }
    scenes?.style.setProperty('--at', clamp(target - idx).toFixed(3));
    chapters.forEach((el) => { const n = +el.dataset.chapter; el.toggleAttribute('data-on', n === 0 ? target < 0.3 : n === 5 ? target >= 4.92 : target > n - 0.08 && target < n + 0.6); });

    /* skip drawing while an opaque section covers the screen */
    if (!covered || pinned != null) stage.render(t);

    /* step resolution down when the GPU cannot keep up */
    if (!forced && ++frames > 40) { slow = slow * 0.95 + ((now - last) > 26 ? 1 : 0) * 0.05; if (slow > 0.6 && dpr > 0.7) { dpr = Math.max(0.7, dpr - 0.2); slow = 0; frames = 0; resize(true); } } last = now;
  }
  let last = performance.now();

  resize(true);
  for (const i of Object.values(isles)) i.update(0, 0, 0, 0);
  frame(performance.now(), true);
  canvas.classList.add('is-ready'); ready();
  const loop = (n) => { frame(n); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  window.__world = { jump(v, time = 3, lx, ly) { clock = time; if (lx != null) { lens.held = true; lens.over = true; lens.tx = lx; lens.ty = ly; } frame(performance.now(), true, v); }, info: renderer.info, get dpr() { return dpr; }, get lensR() { return stage.lens.r; }, get settled() { return !hop && Math.abs(scrollU() - u) < 0.004; } };
}

document.querySelectorAll('[data-goto]').forEach((el) => el.addEventListener('click', (e) => {
  const ch = chapters.find((x) => x.dataset.chapter === el.dataset.goto); if (!ch) return; e.preventDefault();
  travel?.(); scrollTo({ top: ch.offsetTop + (body.classList.contains('no-webgl') ? 0 : ch.offsetHeight * 0.3), behavior: 'instant' });
}));
try { start(); } catch (err) { console.error('3D world unavailable:', err); body.classList.add('no-webgl'); ready(); }
