/* ============================================================
   ENXUA site — interactions
   1. Hero canvas: city flythrough
      (perspective camera driving through a stylized city:
       buildings streaming past, data lines and pulses on the
       road — original Canvas 2D implementation)
   2. Flow: scroll-driven accordion (bottom-left)
   3. Reveal-on-scroll animations
   ============================================================ */

/* ---------- 1. Hero city flythrough ---------- */
(function heroFlythrough() {
  const canvas = document.getElementById('hero-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const INK = '5, 4, 25';
  const BLUE = '14, 148, 251';
  const RED = '255, 77, 103';
  const CYAN = '87, 205, 255';
  const PRIMARY = '57, 50, 220';

  const FAR = 46;          // draw distance (world units)
  const NEAR = 1.1;
  const CAM_H = 2.4;       // camera height above the ground
  const SPEED = 0.05;      // forward units per frame

  let W, H, DPR, f, horizon;
  let buildings = [], figures = [], pulses = [];
  let camZ = 0, camX = 0, mouseX = 0, mouseY = 0;

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const makeBuilding = (z) => {
    const side = Math.random() < 0.5 ? -1 : 1;
    return {
      x: side * rand(4.6, 15),
      z,
      w: rand(1.6, 3.6),
      d: rand(1.6, 3),
      h: rand(1.6, 9),
      win: Math.random() < 0.65,
      seed: Math.random() * 100,
    };
  };

  function buildScene() {
    f = H * 0.95;
    horizon = H * 0.42;
    buildings = [];
    for (let i = 0; i < 46; i++) buildings.push(makeBuilding(rand(NEAR + 1, FAR)));
    figures = [];
    for (let i = 0; i < 5; i++) {
      figures.push({
        x: (Math.random() < 0.5 ? -1 : 1) * rand(3.5, 4.2),
        z: rand(12, FAR),
        phase: rand(0, Math.PI * 2),
      });
    }
    pulses = [
      { x: -3, z: rand(2, FAR), v: 0.22, color: CYAN },
      { x: -3, z: rand(2, FAR), v: 0.3, color: BLUE },
      { x: 3, z: rand(2, FAR), v: 0.26, color: RED },
      { x: 3, z: rand(2, FAR), v: 0.34, color: CYAN },
      { x: 0, z: rand(2, FAR), v: 0.4, color: PRIMARY },
    ];
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    buildScene();
    if (W > 0) draw();
  }

  window.addEventListener('pointermove', (e) => {
    mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
    mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
  });

  /* perspective projection: world (x, height y, depth rel) → screen */
  const proj = (x, y, rel) => {
    const s = f / rel;
    return {
      x: W / 2 + (x - camX) * s,
      y: horizon + mouseY * 14 + (CAM_H - y) * s,
      s,
    };
  };
  const fog = (rel) => clamp(1 - rel / FAR, 0, 1);

  function drawBox(b, rel) {
    const fg = fog(rel);
    if (fg <= 0.02) return;
    const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2;
    const zN = rel, zF = rel + b.d;

    const quad = (pts, fill) => {
      ctx.fillStyle = fill;
      ctx.strokeStyle = `rgba(${INK}, ${(0.3 * fg).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };

    // visible side face (toward the road)
    const sideX = b.x > camX ? x0 : x1;
    quad(
      [proj(sideX, 0, zN), proj(sideX, b.h, zN), proj(sideX, b.h, zF), proj(sideX, 0, zF)],
      `rgba(${INK}, ${(0.03 + 0.08 * fg).toFixed(3)})`
    );
    // top face (visible only when the camera is above the roof)
    if (b.h < CAM_H) {
      quad(
        [proj(x0, b.h, zN), proj(x1, b.h, zN), proj(x1, b.h, zF), proj(x0, b.h, zF)],
        `rgba(${INK}, ${(0.02 + 0.04 * fg).toFixed(3)})`
      );
    }
    // front face
    quad(
      [proj(x0, 0, zN), proj(x1, 0, zN), proj(x1, b.h, zN), proj(x0, b.h, zN)],
      `rgba(${INK}, ${(0.05 + 0.13 * fg).toFixed(3)})`
    );

    // windows on near buildings
    if (b.win && rel < 15) {
      const cols = Math.min(4, Math.floor(b.w / 0.7));
      const rows = Math.min(8, Math.floor(b.h / 0.9));
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          // deterministic per-window on/off
          const on = Math.sin(b.seed * 13 + c * 7 + r * 3) > 0.15;
          if (!on) continue;
          const wx = x0 + ((c + 0.5) / cols) * b.w;
          const wy = ((r + 0.5) / rows) * b.h;
          const p = proj(wx, wy, zN);
          const wpx = Math.max(1.2, 0.18 * p.s);
          const accent = Math.sin(b.seed * 29 + c * 11 + r * 5) > 0.86;
          ctx.fillStyle = accent
            ? `rgba(${PRIMARY}, ${(0.55 * fg).toFixed(3)})`
            : `rgba(${INK}, ${(0.28 * fg).toFixed(3)})`;
          ctx.fillRect(p.x - wpx / 2, p.y - wpx * 0.7, wpx, wpx * 1.4);
        }
      }
    }

    // antenna + blinking beacon on tall towers
    if (b.h > 6.4) {
      const ax = (x0 + x1) / 2;
      const p0 = proj(ax, b.h, zN + b.d / 2);
      const p1 = proj(ax, b.h + 0.9, zN + b.d / 2);
      ctx.strokeStyle = `rgba(${INK}, ${(0.5 * fg).toFixed(3)})`;
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      const blink = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.05 + b.seed));
      ctx.fillStyle = `rgba(${PRIMARY}, ${(blink * fg).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(p1.x, p1.y, Math.max(1.4, 0.05 * p1.s), 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawFigure(fig, rel) {
    // roadside figures pass by; fade before they get too close
    const fg = fog(rel) * clamp((rel - 8) / 4, 0, 1);
    if (fg <= 0.03) return;
    const p = proj(fig.x, 0, rel);
    const u = 1.5 * (f / rel);                     // person height in px
    const bob = Math.sin(t * 0.08 + fig.phase) * u * 0.02;
    ctx.strokeStyle = `rgba(${INK}, ${(0.7 * fg).toFixed(3)})`;
    ctx.fillStyle = `rgba(${INK}, ${(0.7 * fg).toFixed(3)})`;
    ctx.lineWidth = Math.max(1, u * 0.07);
    ctx.lineCap = 'round';
    // shadow
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, u * 0.16, u * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
    // legs / torso
    ctx.beginPath();
    ctx.moveTo(p.x - u * 0.07, p.y); ctx.lineTo(p.x, p.y - u * 0.35);
    ctx.moveTo(p.x + u * 0.07, p.y); ctx.lineTo(p.x, p.y - u * 0.35);
    ctx.moveTo(p.x, p.y - u * 0.35); ctx.lineTo(p.x, p.y - u * 0.72 + bob);
    // arms
    ctx.moveTo(p.x, p.y - u * 0.62 + bob); ctx.lineTo(p.x - u * 0.14, p.y - u * 0.45);
    ctx.moveTo(p.x, p.y - u * 0.62 + bob); ctx.lineTo(p.x + u * 0.14, p.y - u * 0.45);
    ctx.stroke();
    // head + light helmet
    ctx.beginPath();
    ctx.arc(p.x, p.y - u * 0.82 + bob, u * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(252, 252, 252, ${(0.9 * fg).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y - u * 0.84 + bob, u * 0.09, Math.PI, 0);
    ctx.fill();
  }

  let t = 0;
  function draw() {
    ctx.clearRect(0, 0, W, H);
    camX += (mouseX * 1.3 - camX) * 0.05;

    /* faint horizon line */
    ctx.strokeStyle = `rgba(${INK}, 0.08)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, horizon + mouseY * 14);
    ctx.lineTo(W, horizon + mouseY * 14);
    ctx.stroke();

    /* ground: lines along the direction of travel */
    for (let x = -16; x <= 16; x += 4) {
      if (x === 0) continue;
      const a = proj(x, 0, NEAR + 0.3);
      const b = proj(x, 0, FAR);
      ctx.strokeStyle = `rgba(${INK}, 0.05)`;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }

    /* cross lines sweep past — the strongest motion cue */
    const firstLine = Math.ceil((camZ + NEAR) / 2) * 2;
    for (let zw = firstLine; zw < camZ + FAR; zw += 2) {
      const rel = zw - camZ;
      if (rel < NEAR + 0.1) continue;
      const a = proj(-16, 0, rel);
      const b = proj(16, 0, rel);
      ctx.strokeStyle = `rgba(${INK}, ${(0.09 * fog(rel)).toFixed(3)})`;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }

    /* road edges: colored data lines */
    for (const lane of [{ x: -3, c: BLUE, a: 0.4 }, { x: 3, c: RED, a: 0.32 }]) {
      const a = proj(lane.x, 0, NEAR + 0.2);
      const b = proj(lane.x, 0, FAR);
      ctx.strokeStyle = `rgba(${lane.c}, ${lane.a})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }

    /* centre lane dashes */
    for (let zw = firstLine; zw < camZ + FAR; zw += 2) {
      const rel = zw - camZ;
      if (rel < NEAR + 0.1) continue;
      const a = proj(0, 0, rel);
      const b = proj(0, 0, Math.min(rel + 0.9, FAR));
      ctx.strokeStyle = `rgba(${INK}, ${(0.22 * fog(rel)).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, 2.4 * fog(rel));
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }

    /* buildings, far → near */
    const order = buildings
      .map((b) => ({ b, rel: b.z - camZ }))
      .filter((o) => o.rel > NEAR && o.rel < FAR)
      .sort((a, b2) => b2.rel - a.rel);
    for (const o of order) drawBox(o.b, o.rel);

    /* figures by the road */
    for (const fig of figures) drawFigure(fig, fig.z - camZ);

    /* data pulses racing along the lanes */
    for (const p of pulses) {
      p.z += p.v;
      if (p.z - camZ > FAR) p.z = camZ + rand(NEAR + 1, 6);
      const rel = p.z - camZ;
      if (rel <= NEAR) continue;
      const pos = proj(p.x, 0.06, rel);
      const r = clamp(160 / rel, 3, 26);
      const grad = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, r);
      grad.addColorStop(0, `rgba(${p.color}, 0.7)`);
      grad.addColorStop(1, `rgba(${p.color}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(${p.color}, 0.95)`;
      ctx.beginPath(); ctx.arc(pos.x, pos.y, Math.max(1.6, r * 0.16), 0, Math.PI * 2); ctx.fill();
    }
  }

  function step() {
    t += 1;
    camZ += SPEED;
    /* recycle what has fallen behind the camera */
    for (const b of buildings) {
      if (b.z - camZ < NEAR) {
        Object.assign(b, makeBuilding(camZ + FAR - rand(0, 3)));
      }
    }
    for (const fig of figures) {
      if (fig.z - camZ < NEAR) {
        fig.z = camZ + FAR - rand(0, 4);
        fig.x = (Math.random() < 0.5 ? -1 : 1) * rand(3.5, 4.2);
      }
    }
    draw();
    requestAnimationFrame(step);
  }

  resize();
  window.addEventListener('resize', resize);
  step();

  /* fade the canvas in (hero copy flies in when the loader clears) */
  setTimeout(() => canvas.classList.add('is-ready'), 150);
})();

/* ---------- 1b. Loader: logo intro, then reveal the page ---------- */
(function loader() {
  const el = document.getElementById('loader');
  const finish = () => {
    if (el && !el.classList.contains('loader--done')) {
      el.classList.add('loader--done');
      setTimeout(() => el.remove(), 700);
    }
    document.body.classList.remove('is-loading');
    const hero = document.querySelector('.hero');
    if (hero) hero.classList.add('show');
  };
  if (!el) { finish(); return; }

  const start = performance.now();
  const MIN_SHOW = 1100;
  if (document.readyState === 'complete') {
    setTimeout(finish, MIN_SHOW);
  } else {
    window.addEventListener('load', () => {
      setTimeout(finish, Math.max(0, MIN_SHOW - (performance.now() - start)));
    });
    // safety net if the load event stalls (e.g. a slow font)
    setTimeout(finish, 3000);
  }
})();

/* ---------- 1c. Header turns white over dark sections ---------- */
(function headerTheme() {
  const header = document.querySelector('.header');
  if (!header) return;
  const darks = ['.cta-section', '.footer']
    .map((s) => document.querySelector(s))
    .filter(Boolean);

  function check() {
    const hb = header.offsetHeight;
    const over = darks.some((d) => {
      const r = d.getBoundingClientRect();
      return r.top < hb && r.bottom > 0;
    });
    header.classList.toggle('header--white', over);
  }

  window.addEventListener('scroll', check, { passive: true });
  window.addEventListener('resize', check);
  check();
})();

/* ---------- 2. Flow: scroll-driven accordion (bottom-left) ---------- */
(function flowSteps() {
  const flow = document.getElementById('flow');
  const steps = [...document.querySelectorAll('.flow__step')];
  const fills = steps.map((s) => s.querySelector('.flow__track-fill'));
  const heroHint = document.querySelector('.hero__scroll-hint');
  const heroContent = document.querySelector('.hero__content');
  if (!flow || !steps.length) return;

  function update() {
    const rect = flow.getBoundingClientRect();
    const total = rect.height - window.innerHeight;
    const progress = Math.min(1, Math.max(0, -rect.top / total));

    // the scroll hint disappears as soon as scrolling starts
    if (heroHint) heroHint.style.opacity = window.scrollY > 80 ? '0' : '1';

    // hero copy lifts and fades once the flow takes over,
    // so it never collides with the step cards (esp. on mobile)
    if (heroContent) {
      const fade = Math.min(1, progress * 5);
      heroContent.style.opacity = String(1 - fade);
      heroContent.style.transform = `translateY(${-40 * fade}px)`;
    }

    // one segment per step; the track bar fills within the segment
    const pos = Math.min(progress * steps.length, steps.length - 0.0001);
    const idx = Math.floor(pos);
    const within = pos - idx;

    steps.forEach((s, i) => s.classList.toggle('flow__step--active', i === idx));
    fills.forEach((f, i) => {
      if (!f) return;
      f.style.transform = `scaleY(${i < idx ? 1 : i === idx ? within : 0})`;
    });
  }

  // clicking a collapsed step scrolls to its segment
  const vh = () => window.innerHeight;
  steps.forEach((s, i) => {
    s.querySelector('.flow__header').addEventListener('click', () => {
      const total = flow.offsetHeight - vh();
      const target = flow.offsetTop + (i / steps.length) * total + total * 0.02;
      window.scrollTo({ top: target, behavior: 'smooth' });
    });
  });

  // scroll listener + rAF loop: covers every way the page can move
  // (wheel, keyboard, anchor jumps, programmatic scrolling)
  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  let lastY = -1;
  function tick() {
    if (window.scrollY !== lastY) {
      lastY = window.scrollY;
      update();
    }
    requestAnimationFrame(tick);
  }
  update();
  tick();
})();

/* ---------- 2b. Features: 400vh scroll-driven item reveal ---------- */
(function featuresScroll() {
  const section = document.querySelector('.features');
  const items = [...document.querySelectorAll('.feature-item')];
  if (!section || !items.length) return;

  function update() {
    // static layout below 1200px: everything stays visible via CSS
    if (window.innerWidth <= 1200) return;
    const rect = section.getBoundingClientRect();
    const total = rect.height - window.innerHeight;
    const progress = Math.min(1, Math.max(0, -rect.top / total));

    // items appear one by one across the pinned scroll range
    items.forEach((item, i) => {
      item.classList.toggle('is-shown', progress >= 0.12 + i * 0.17);
    });
  }

  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  let lastY = -1;
  function tick() {
    if (window.scrollY !== lastY) {
      lastY = window.scrollY;
      update();
    }
    requestAnimationFrame(tick);
  }
  update();
  requestAnimationFrame(tick);
})();

/* ---------- 3. Reveal-on-scroll ---------- */
(function reveals() {
  const els = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15 }
  );
  els.forEach((el) => io.observe(el));
})();
