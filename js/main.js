(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = matchMedia('(hover: hover)').matches;

  document.head.appendChild(Object.assign(document.createElement('link'), {
    rel: 'stylesheet', href: 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css'
  }));

  /* ---------- loader ---------- */
  document.body.classList.add('loading');
  const pctEl = $('#loader-pct');
  let pct = 0;
  const tick = setInterval(() => {
    pct = Math.min(pct + Math.random() * 12, window.__sceneReady ? 100 : 92);
    pctEl.textContent = Math.floor(pct);
    if (pct >= 100) finish();
  }, 90);
  function finish() {
    clearInterval(tick);
    pctEl.textContent = '100';
    setTimeout(() => {
      $('#loader').classList.add('done');
      document.body.classList.remove('loading');
      startTyping();
      revealVisible();
    }, 250);
  }
  // If the 3D scene can't load (old browser / blocked CDN), don't trap the visitor
  setTimeout(() => { window.__sceneReady = true; }, 3500);

  /* ---------- year ---------- */
  $('#year').textContent = new Date().getFullYear();

  /* ---------- nav ---------- */
  const nav = $('.nav');
  const bar = $('#progress-bar');
  const links = $$('[data-link]');
  const sections = links.map(a => $(a.getAttribute('href')));
  function onScroll() {
    const y = window.scrollY;
    nav.classList.toggle('scrolled', y > 30);
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
    const mid = y + innerHeight * 0.4;
    let active = 0;
    sections.forEach((s, i) => { if (s && s.offsetTop <= mid) active = i; });
    links.forEach((a, i) => a.classList.toggle('active', i === active));
  }
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const burger = $('#burger');
  const menu = $('#nav-links');
  burger.addEventListener('click', () => {
    const open = burger.getAttribute('aria-expanded') !== 'true';
    burger.setAttribute('aria-expanded', open);
    menu.classList.toggle('open', open);
    document.body.style.overflow = open ? 'hidden' : '';
  });
  $$('#nav-links a').forEach(a => a.addEventListener('click', () => {
    burger.setAttribute('aria-expanded', 'false');
    menu.classList.remove('open');
    document.body.style.overflow = '';
  }));

  /* ---------- reveal on scroll ---------- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  function revealVisible() {
    $$('.reveal').forEach((el, i) => {
      // stagger siblings a little
      const idx = [...el.parentElement.children].indexOf(el);
      el.style.transitionDelay = `${Math.min(idx, 6) * 70}ms`;
      io.observe(el);
    });
  }

  /* ---------- typed roles ---------- */
  const roles = ['Python Developer', 'Systems Engineer', 'Network Security Enthusiast', 'Full-Stack Builder', 'AR / VR Builder', 'AI / ML Learner'];
  function startTyping() {
    const el = $('#typed');
    if (reduceMotion) { el.textContent = roles[0]; return; }
    let r = 0, c = 0, del = false;
    (function step() {
      const word = roles[r];
      el.textContent = word.slice(0, c);
      if (!del && c === word.length) { del = true; return setTimeout(step, 1600); }
      if (del && c === 0) { del = false; r = (r + 1) % roles.length; }
      c += del ? -1 : 1;
      setTimeout(step, del ? 35 : 75);
    })();
  }

  /* ---------- counters ---------- */
  const cio = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target, end = +el.dataset.count, t0 = performance.now();
      (function run(now) {
        const p = Math.min((now - t0) / 1400, 1);
        el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(run);
      })(t0);
      cio.unobserve(el);
    });
  }, { threshold: 0.6 });
  $$('[data-count]').forEach(el => cio.observe(el));

  /* ---------- 3D tilt (cards + photo) ---------- */
  if (canHover && !reduceMotion) {
    $$('.tilt').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.style.transform = `rotateX(${(0.5 - y) * 12}deg) rotateY(${(x - 0.5) * 14}deg) translateZ(0)`;
        el.style.setProperty('--mx', `${x * 100}%`);
        el.style.setProperty('--my', `${y * 100}%`);
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });

    // magnetic buttons
    $$('.magnetic').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px, ${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });

    // cursor glow
    const glow = $('.cursor-glow');
    addEventListener('pointermove', e => {
      glow.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    }, { passive: true });
  }

  /* ---------- spotlight galleries ---------- */
  $$('.spotlight').forEach(card => {
    const img = $('.spot-img', card), cap = $('.spot-caption', card);
    const btns = $$('.spot-thumbs button', card);
    if (!img || !btns.length) return;
    let idx = 0, timer = null, userTook = false;
    const show = i => {
      if (i === idx) return;
      idx = i;
      const b = btns[i];
      btns.forEach(x => x.classList.toggle('active', x === b));
      img.classList.add('fade');
      const next = new Image();
      next.onload = () => { img.src = b.dataset.src; img.alt = b.getAttribute('aria-label'); cap.textContent = b.dataset.cap; img.classList.remove('fade'); };
      next.src = b.dataset.src;
    };
    const stop = () => { clearInterval(timer); timer = null; };
    const start = () => { if (!timer && !userTook && !reduceMotion) timer = setInterval(() => show((idx + 1) % btns.length), 3200); };
    btns.forEach((b, i) => {
      b.addEventListener('click', () => { userTook = true; stop(); show(i); });
      b.addEventListener('pointerenter', () => { if (canHover) { userTook = true; stop(); show(i); } });
    });
    new IntersectionObserver(([e]) => e.isIntersecting ? start() : stop(), { threshold: 0.35 }).observe(card);
  });

  /* ---------- 3D skill sphere ---------- */
  const words = ['Python', 'FastAPI', 'Flask', 'React', 'JavaScript', 'SQL', 'C++', 'Docker', 'Linux', 'Git',
    'MySQL', 'SQLite', 'Pandas', 'NumPy', 'TensorFlow', 'Streamlit', 'Chart.js', 'Wireshark', 'Pyshark',
    'TCP/IP', 'IDS', 'JWT', 'REST APIs', 'HTML/CSS', 'Bootstrap', 'Leaflet.js', 'Matplotlib', 'GitHub', 'three.js', 'WebXR', 'Vite'];
  const sphere = $('#tag-sphere');
  const tags = words.map((w, i) => {
    const s = document.createElement('span');
    s.textContent = w;
    if (i % 3 === 1) s.className = 'v';
    if (i % 3 === 2) s.className = 'p';
    sphere.appendChild(s);
    const y = 1 - (i / (words.length - 1)) * 2, r = Math.sqrt(1 - y * y), th = Math.PI * (3 - Math.sqrt(5)) * i;
    return { el: s, x: Math.cos(th) * r, y, z: Math.sin(th) * r };
  });
  let ax = 0.003, ay = 0.006, dragging = false, px = 0, py = 0, sphereVisible = false;
  new IntersectionObserver(([e]) => { sphereVisible = e.isIntersecting; }).observe(sphere);
  sphere.addEventListener('pointerdown', e => { dragging = true; px = e.clientX; py = e.clientY; sphere.setPointerCapture(e.pointerId); });
  sphere.addEventListener('pointermove', e => {
    if (!dragging) return;
    ay = (e.clientX - px) * 0.0025; ax = -(e.clientY - py) * 0.0025;
    px = e.clientX; py = e.clientY;
  });
  const stopDrag = () => { dragging = false; };
  sphere.addEventListener('pointerup', stopDrag);
  sphere.addEventListener('pointercancel', stopDrag);

  function renderSphere() {
    if (sphereVisible) {
      const R = sphere.clientWidth * 0.4;
      if (!dragging) { ax += (0.002 - ax) * 0.02; ay += (0.005 - ay) * 0.02; }
      const sx = Math.sin(ax), cx = Math.cos(ax), sy = Math.sin(ay), cy = Math.cos(ay);
      tags.forEach(t => {
        // rotate around X then Y
        let y = t.y * cx - t.z * sx, z = t.y * sx + t.z * cx;
        let x = t.x * cy + z * sy; z = -t.x * sy + z * cy;
        t.x = x; t.y = y; t.z = z;
        const scale = (z + 2) / 3;
        t.el.style.transform = `translate(-50%, -50%) translate3d(${x * R}px, ${y * R}px, 0) scale(${0.6 + scale * 0.6})`;
        t.el.style.opacity = 0.25 + scale * 0.75;
        t.el.style.zIndex = Math.round(scale * 100);
      });
    }
    requestAnimationFrame(renderSphere);
  }
  if (reduceMotion) { ax = 0; ay = 0; }
  renderSphere();

  /* ---------- contact form (Formspree, no reload) ---------- */
  const form = $('#contact-form');
  const status = $('#form-status');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const btn = form.querySelector('button');
    btn.disabled = true;
    status.className = 'form-status mono';
    status.textContent = 'sending…';
    try {
      const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error();
      form.reset();
      status.classList.add('ok');
      status.textContent = '✓ Message sent. I will reply soon!';
    } catch {
      status.classList.add('err');
      status.textContent = '✗ Something went wrong. Please email me directly.';
    } finally {
      btn.disabled = false;
    }
  });
})();
