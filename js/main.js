/* ============================================================
   ENXUA site - shared page behaviour
   1. Loader (the home page also waits for the 3D world)
   2. Header colour over dark sections
   3. Mobile menu
   4. Reveal-on-scroll animations
   The 3D world itself lives in src/world (built to js/world.js).
   ============================================================ */

/* ---------- 1. Loader: logo intro, then reveal the page ---------- */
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
  const settle = () => setTimeout(finish, Math.max(0, MIN_SHOW - (performance.now() - start)));
  if (document.getElementById('world-canvas')) {
    // home: hold the loader until the first 3D frame is on screen
    if (window.__worldReady) settle();
    else window.addEventListener('world:ready', settle, { once: true });
    setTimeout(finish, 9000);
  } else if (document.readyState === 'complete') {
    settle();
  } else {
    window.addEventListener('load', () => {
      setTimeout(finish, Math.max(0, MIN_SHOW - (performance.now() - start)));
    });
    // safety net if the load event stalls (e.g. a slow font)
    setTimeout(finish, 3000);
  }
})();

/* ---------- 2. Header turns white over dark sections ---------- */
(function headerTheme() {
  const header = document.querySelector('.header');
  if (!header) return;
  const darks = ['.cta-section', '.footer']
    .map((s) => document.querySelector(s))
    .filter(Boolean);

  function check() {
    const hb = header.offsetHeight;
    // above the first solid section the 3D world decides (body[data-tone])
    const faq = document.getElementById('faq');
    const inWorld = document.body.dataset.tone === 'dark' && faq && faq.getBoundingClientRect().top > hb;
    const over = inWorld || darks.some((d) => {
      const r = d.getBoundingClientRect();
      return r.top < hb && r.bottom > 0;
    });
    header.classList.toggle('header--white', over);
  }

  window.addEventListener('scroll', check, { passive: true });
  window.addEventListener('resize', check);
  window.addEventListener('world:tone', check);
  check();
})();

/* ---------- 3. Mobile menu ---------- */
(function mobileMenu() {
  const header = document.querySelector('.header');
  const burger = document.querySelector('.header__burger');
  if (!header || !burger) return;
  const set = (open) => {
    header.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
  };
  burger.addEventListener('click', () => set(!header.classList.contains('is-open')));
  header.querySelectorAll('.header__link').forEach((a) => a.addEventListener('click', () => set(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
})();

/* ---------- 4. Reveal-on-scroll ---------- */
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
