/* Who wrote the Ḥatäta — interactions
   GSAP + ScrollTrigger + Lenis + Swiper, modelled on the reference site's motion. */
(function () {
  // if the animation library is missing, show the plain page instead of a stuck intro
  if (!window.gsap || !window.ScrollTrigger || !window.CustomEase) {
    const overlay = document.querySelector('.intro-imgs');
    if (overlay) overlay.style.display = 'none';
    document.body.classList.remove('is-loading');
    document.documentElement.classList.add('no-motion');
    return;
  }
  gsap.registerPlugin(CustomEase, ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  const sharpInOut = CustomEase.create('sharpInOut', 'M0,0 C0.75,0 0.25,1 1,1');
  const softSpin = CustomEase.create('softSpin', 'M0,0 C0.75,0.02 0.25,0.98 1,1');
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const remToPx = (r) => r * parseFloat(getComputedStyle(document.documentElement).fontSize);

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  /* ---------- Smooth scroll ---------- */
  let lenis = null;
  if (!reduceMotion && window.Lenis) {
    lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
    window.__lenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }

  // Anchor links go through Lenis
  $$('a[href^="#"]:not([data-play])').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      const target = id === '#top' ? 0 : $(id);
      if (target === null) return;
      e.preventDefault();
      if (document.body.classList.contains('menu-open')) toggleMenu(false);
      if (lenis) lenis.scrollTo(target, { offset: id === '#top' ? 0 : -remToPx(4), duration: 1.4, easing: gsap.parseEase('sharpInOut') });
      else window.scrollTo({ top: id === '#top' ? 0 : target.getBoundingClientRect().top + scrollY - remToPx(4), behavior: 'smooth' });
    });
  });

  /* ---------- Line splitting for mask reveals ---------- */
  function splitLines(el) {
    const text = el.textContent.trim();
    const words = text.split(/\s+/);
    el.innerHTML = words.map((w) => `<span class="w">${w}</span>`).join(' ');
    const spans = $$('.w', el);
    const lines = [];
    let top = null;
    spans.forEach((s) => {
      if (s.offsetTop !== top) { lines.push([]); top = s.offsetTop; }
      lines[lines.length - 1].push(s.textContent);
    });
    el.innerHTML = lines.map((l) => `<span class="line"><span>${l.join(' ')}</span></span>`).join('');
  }

  /* ---------- Hero reveal (runs after intro) ---------- */
  const heroParts = () => [$('.intro h1'), $('.intro h2'), ...$$('.intro__info .mask > *')];
  function prepHero() {
    gsap.set('.header', { autoAlpha: 0 });
    gsap.set('.intro__hero', { autoAlpha: 0 });   // shown only once the intro image has landed on it
    gsap.set(heroParts(), { yPercent: 115 });
    gsap.set('.intro__info-line', { scaleX: 0 });
    gsap.set('.intro__head .label', { autoAlpha: 0, y: 12 });
  }
  /* Hero: the two candidates share the frame; the divider drifts, or follows the pointer */
  function startDuo() {
    const duo = $('[data-duo]');
    if (!duo || duo.classList.contains('is-live')) return;
    duo.classList.add('is-live');
    if (reduceMotion) { duo.style.setProperty('--split', '50%'); return; }
    let drift = null;
    const startDrift = () => {
      drift = gsap.timeline({ repeat: -1, yoyo: true })
        .to(duo, { '--split': '30%', duration: 3.2, ease: 'sine.inOut' })
        .to(duo, { '--split': '70%', duration: 6.4, ease: 'sine.inOut' })
        .to(duo, { '--split': '50%', duration: 3.2, ease: 'sine.inOut' });
    };
    gsap.fromTo(duo, { '--split': '100%' }, { '--split': '50%', duration: 1.4, ease: sharpInOut, onComplete: startDrift });
    ScrollTrigger.create({
      trigger: '.intro', start: 'top top', end: 'bottom top',
      onLeave: () => drift && drift.pause(),
      onEnterBack: () => drift && drift.resume()
    });
    duo.addEventListener('pointermove', (e) => {
      if (drift) drift.pause();
      const r = duo.getBoundingClientRect();
      const pct = Math.min(75, Math.max(25, ((e.clientX - r.left) / r.width) * 100));
      gsap.to(duo, { '--split': pct + '%', duration: 0.5, ease: 'power3.out', overwrite: 'auto' });
    });
    duo.addEventListener('pointerleave', () => {
      gsap.to(duo, { '--split': '50%', duration: 0.9, ease: 'power2.inOut', overwrite: 'auto', onComplete: () => drift && drift.restart() });
    });
  }

  function revealHero() {
    const tl = gsap.timeline();
    tl.add(startDuo, 0.6);
    tl.to('.header', { autoAlpha: 1, duration: .6, ease: 'power2.out' }, 0)
      .to('.intro__head .label', { autoAlpha: 1, y: 0, duration: .6, ease: 'power2.out' }, 0)
      .to([$('.intro h1'), $('.intro h2')], { yPercent: 0, duration: 1, ease: sharpInOut, stagger: .12 }, .05)
      .to('.intro__info-line', { scaleX: 1, duration: 1, ease: sharpInOut }, .3)
      .to($$('.intro__info .mask > *'), { yPercent: 0, duration: .9, ease: sharpInOut, stagger: .08 }, .45);
    return tl;
  }

  function goToHash() {
    const id = location.hash && location.hash.slice(1);
    const el = id && document.getElementById(id);
    if (!el) return;
    requestAnimationFrame(() => {
      ScrollTrigger.refresh();
      const zone = el.parentElement && el.parentElement.classList.contains('pin-spacer') ? el.parentElement : el;
      const y = zone.getBoundingClientRect().top + scrollY - (zone === el ? remToPx(4) : 0);
      if (lenis) lenis.scrollTo(y, { immediate: true }); else window.scrollTo(0, y);
    });
  }

  function finishIntro() {
    gsap.set('.intro__hero', { autoAlpha: 1 });
    setTimeout(startDuo, 400);
    const overlay = $('.intro-imgs');
    if (overlay) overlay.style.display = 'none';
    document.body.classList.remove('is-loading');
    if (lenis) lenis.start();
    ScrollTrigger.refresh();
  }

  /* ---------- Intro: images form a circle, spin, collapse into the hero ---------- */
  function runIntro() {
    const overlay = $('.intro-imgs');
    if (reduceMotion || !overlay) { finishIntro(); goToHash(); return; }
    // the intro plays once per visit; coming back from the gallery goes straight in
    let seen = false;
    try { seen = sessionStorage.getItem('hatata-intro') === '1'; } catch (e) {}
    if (seen) {
      prepHero();
      overlay.style.display = 'none';
      finishIntro();
      revealHero();
      goToHash();
      return;
    }
    try { sessionStorage.setItem('hatata-intro', '1'); } catch (e) {}
    prepHero();
    window.scrollTo(0, 0);

    const list = $('.intro-imgs__list');
    const items = $$('.intro-imgs__item');
    const main = $('.intro-main-img');
    const copy = $('.intro-imgs__copy');
    const heroImg = $('.intro__hero img');

    const vw = innerWidth, vh = innerHeight, cx = vw / 2, cy = vh / 2;
    const k = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    const isMobile = vw < 600;
    const rx = isMobile ? vw * .36 : Math.min(vw * .22, 330 * k);
    const ry = isMobile ? vh * .26 : Math.min(vh * .3, 285 * k);
    const circleSize = isMobile ? vw * .24 : Math.min(170 * k, vw * .12);
    const stackSize = isMobile ? vw * .42 : Math.min(220 * k, vw * .16);

    list.style.height = list.getBoundingClientRect().height + 'px';
    const start = items.map((el) => el.getBoundingClientRect());
    items.forEach((el, i) => gsap.set(el, {
      position: 'fixed', top: 0, left: 0, margin: 0,
      x: start[i].left, y: start[i].top, width: start[i].width, height: start[i].height,
      scale: 1, transformOrigin: '0 0', force3D: true,
      zIndex: el === main ? 2 : 1
    }));

    // intro starts slightly hidden then slides up
    gsap.set(items, { autoAlpha: 0, yPercent: 30 });
    gsap.set(copy, { autoAlpha: 0, y: 20 });

    const onCircle = (i, r, size, rot) => {
      const a = ((-90 - i * 36 + rot) * Math.PI) / 180;
      return { x: cx + rx * r * Math.cos(a) - size / 2, y: cy + ry * r * Math.sin(a) - size / 2, w: size, h: size };
    };
    const spin = { p: 0, rot: 0, r: 1, size: circleSize };
    const apply = () => items.forEach((el, i) => {
      const c = onCircle(i, spin.r, spin.size, spin.rot), s = start[i];
      gsap.set(el, {
        x: s.left + (c.x - s.left) * spin.p,
        y: s.top + (c.y - s.top) * spin.p,
        scale: (s.width + (c.w - s.width) * spin.p) / s.width
      });
    });

    const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } });
    tl.to(items, { autoAlpha: 1, yPercent: 0, duration: .8, ease: 'power3.out', stagger: .05 }, 0)
      .to(copy, { autoAlpha: 1, y: 0, duration: .8, ease: 'power3.out' }, .2)
      .addLabel('form', 0.8)
      .to(spin, { p: 1, duration: 1.1, ease: sharpInOut, onUpdate: apply }, 'form')
      .to(spin, { rot: 14, duration: 1.1, ease: 'none' }, 'form')
      .addLabel('spin', 'form+=1.1')
      .to(spin, { rot: '+=150', duration: 1.2, ease: softSpin, onUpdate: apply }, 'spin')
      .addLabel('shrink', 'spin+=1.2')
      .to(spin, { rot: '+=140', duration: 1.0, ease: softSpin, onUpdate: apply }, 'shrink')
      .to(spin, { r: 0, size: stackSize, duration: 1.0, ease: 'power2.inOut' }, 'shrink')
      .to(copy, { autoAlpha: 0, duration: .4 }, 'shrink+=.3')
      .addLabel('collapse', 'shrink+=1.0')
      .set(items.filter((el) => el !== main), { autoAlpha: 0 }, 'collapse')
      .set(overlay, { backgroundColor: 'transparent' }, 'collapse+=.05')
      .to('.intro-skip', { autoAlpha: 0, duration: 0.3 }, 'collapse')
      .add(() => {
        const r = heroImg.getBoundingClientRect();
        // hand the main image over from a scaled layer to a real box for the final expand
        const sc = gsap.getProperty(main, 'scale');
        const mw = main.offsetWidth * sc;
        gsap.set(main, { width: mw, height: mw, scale: 1 });
        gsap.to(main, { x: r.left, y: r.top, width: r.width, height: r.height, duration: 1.2, ease: sharpInOut });
      }, 'collapse+=.05')
      .add(() => revealHero(), 'collapse+=.65')
      .add(finishIntro, 'collapse+=1.3');

    // loading counter, 1 → 100, tied to the intro's progress
    const countEl = $('.intro-count__num');
    const countBox = $('.intro-count');
    const countBar = $('.intro-count__bar i');
    const doneAt = tl.labels.collapse || tl.duration();
    tl.eventCallback('onUpdate', () => {
      if (!countEl) return;
      const pct = Math.max(1, Math.min(100, Math.round(1 + (tl.time() / doneAt) * 99)));
      countEl.textContent = String(pct).padStart(3, '0');
      if (countBar) countBar.style.transform = 'scaleX(' + (pct / 100) + ')';
    });
    if (countBox) tl.to(countBox, { autoAlpha: 0, y: -16, duration: 0.45, ease: 'power2.in' }, 'collapse');

    // tap, click or press a key to skip
    let skipped = false;
    const skip = () => { if (skipped) return; skipped = true; tl.progress(1); removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (['Escape', 'Enter', ' ', 'ArrowDown'].includes(e.key)) skip(); };
    overlay.addEventListener('click', skip);
    addEventListener('keydown', onKey);
  }

  /* ---------- Scroll reveals ---------- */
  function initReveals() {
    $$('.split').forEach((el) => {
      splitLines(el);
      gsap.from($$('.line > span', el), {
        yPercent: 110, duration: 1.1, ease: sharpInOut, stagger: .08,
        scrollTrigger: { trigger: el, start: 'top 88%' }
      });
    });
    $$('.reveal-up').forEach((el) => {
      gsap.from(el, { y: 28, autoAlpha: 0, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 92%' } });
    });
    // Hero image parallax
    gsap.to('.intro__hero img', {
      scale: 1.12, yPercent: 6, ease: 'none',
      scrollTrigger: { trigger: '.intro', start: 'top top', end: 'bottom top', scrub: true }
    });
    // Image clip reveals
    $$('.case-card__img, .verdict__img').forEach((el) => {
      gsap.fromTo(el, { clipPath: 'inset(100% 0% 0% 0%)' }, {
        clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: sharpInOut,
        scrollTrigger: { trigger: el, start: 'top 90%' }
      });
    });
    $$('.verdict__img img').forEach((img, i) => {
      gsap.fromTo(img, { yPercent: i ? 10 : -10, scale: 1.15 }, {
        yPercent: i ? -10 : 10, ease: 'none',
        scrollTrigger: { trigger: '.verdict', start: 'top bottom', end: 'bottom top', scrub: true }
      });
    });
    // Timeline rows
    $$('.tl-item').forEach((row, i) => {
      gsap.from(row, { autoAlpha: 0, y: 20, duration: .7, ease: 'power3.out', delay: i * .04, scrollTrigger: { trigger: row, start: 'top 95%' } });
    });
    // References rows
    gsap.from('.ref', { autoAlpha: 0, y: 16, duration: .6, ease: 'power3.out', stagger: .05, scrollTrigger: { trigger: '.ref-list', start: 'top 85%' } });
    // Footer wordmark rises
    gsap.from('.footer__mark', { yPercent: 60, ease: 'none', scrollTrigger: { trigger: '.footer', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  }

  /* ---------- Scenes: one idea per screen, driven by scroll ---------- */
  function wrapWords(el) {
    // wrap every word in a span, keeping nested elements (e.g. the highlighted line)
    const walk = (node) => {
      Array.from(node.childNodes).forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) frag.appendChild(document.createTextNode(part));
            else { const w = document.createElement('span'); w.className = 'w'; w.textContent = part; frag.appendChild(w); }
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) walk(n);
      });
    };
    walk(el);
  }

  function countUp(el) {
    if (!el) return;
    const target = +el.dataset.value || +el.textContent || 0;
    el.dataset.value = target;
    const o = { v: 0 };
    gsap.to(o, { v: target, duration: 0.7, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(o.v); } });
  }

  function initScenes() {
    // top progress bar
    gsap.to('.progress span', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

    $$('[data-words]').forEach(wrapWords);
    const cards = $$('.deck__card');
    const recs = $$('.deck__rec');
    const steps = $$('.how__step');

    if (reduceMotion) {
      gsap.set('.browser', { opacity: 1, scale: 1 });
      gsap.set(recs, { opacity: 1, scale: 1 });
      steps.forEach((s) => s.classList.add('is-on'));
      gsap.set('.why__text .w', { opacity: 1 });
      $$('.tech').forEach((el) => el.classList.add('is-on'));
      $('.why__hl') && $('.why__hl').style.setProperty('--hl', 1);
      gsap.set('.gwin', { scale: 1 });
      gsap.set(['.gwin__shade', '.gwin__copy > *'], { opacity: 1, y: 0 });
      return;
    }

    /* 01 — How: a stacked deck fans out, gains recordings, then settles into a website */
    const stage = $('.how__stage');
    const deck = $('.deck');
    const frame = $('.how__frame') || { offsetLeft: 0, offsetTop: 0 };
    const centre = (card) => {
      const cx = frame.offsetLeft + deck.offsetLeft + card.offsetLeft + card.offsetWidth / 2;
      const cy = frame.offsetTop + deck.offsetTop + card.offsetTop + card.offsetHeight / 2;
      return { dx: stage.clientWidth / 2 - cx, dy: stage.clientHeight / 2 - cy, w: card.offsetWidth };
    };
    cards.forEach((c, i) => { c.style.zIndex = 20 - i; });
    gsap.set(steps[0], { className: 'how__step is-on' });
    ScrollTrigger.create({ trigger: '.scene--how', start: 'top 60%', once: true, onEnter: () => countUp($('.how__num', steps[0])) });

    gsap.from('.how__text > *', {
      y: 40, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.1,
      scrollTrigger: { trigger: '.scene--how', start: 'top 70%' }
    });

    // "Built with": the technologies light up as the slides settle into the website
    const techs = $$('.tech');
    const locEl = $('[data-loc]');
    let loc = 2886;
    let lastP = 0;
    const paintBuilt = (p) => {
      lastP = p;
      const t = Math.min(1, Math.max(0, (p - 0.58) / 0.32));
      const n = Math.ceil(t * techs.length);
      techs.forEach((el, i) => el.classList.toggle('is-on', i < n));
      if (locEl) locEl.textContent = Math.round(t * loc).toLocaleString('en-GB');
    };
    // count the site's own files so the number is always exact
    Promise.all(['index.html', 'style.css', 'main.js', 'gallery.html', 'gallery.css', 'gallery.js', 'serve.py']
      .map((f) => fetch(f, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : '')).then((x) => (x ? x.split('\n').length : 0))))
      .then((n) => { const sum = n.reduce((a, b) => a + b, 0); if (sum > 500) loc = sum; paintBuilt(lastP); })
      .catch(() => {});
    paintBuilt(0);

    const how = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      scrollTrigger: {
        trigger: '.scene--how', start: 'top top', end: '+=230%', pin: true, scrub: 0.8,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const p = self.progress;
          const on = p < 0.3 ? 0 : p < 0.58 ? 1 : 2;
          steps.forEach((s, i) => {
            const was = s.classList.contains('is-on');
            s.classList.toggle('is-on', i <= on);
            if (i <= on && !was) countUp($('.how__num', s));
          });
          paintBuilt(p);
        }
      }
    });
    how.fromTo(cards, {
      x: (i, c) => centre(c).dx + (i - 4) * 2,
      y: (i, c) => centre(c).dy - (i - 4) * 2,
      rotation: (i) => (i - 4) * 1.2,
      scale: 1.9
    }, {
      x: (i, c) => centre(c).dx + (i - 4) * centre(c).w * 0.32,
      y: (i, c) => centre(c).dy + Math.abs(i - 4) * 10,
      rotation: (i) => (i - 4) * 5,
      scale: 1.35, duration: 1
    })
      .to(recs, { opacity: 1, scale: 1, duration: 0.5, stagger: 0.05, ease: 'back.out(2)' }, 1.05)
      .to('.browser', { opacity: 1, scale: 1, duration: 0.8 }, 1.9)
      .to(cards, { x: 0, y: 0, rotation: 0, scale: 1, duration: 1.3, stagger: 0.04 }, 1.9)
      .to({}, { duration: 0.4 });

    /* 02 — Why: the sentence lights up word by word, then the key line is underlined */
    const words = $$('.why__text .w');
    const hl = $('.why__hl');
    const why = gsap.timeline({
      scrollTrigger: { trigger: '.scene--why', start: 'top top', end: '+=170%', pin: true, scrub: 0.6 }
    });
    why.from('.scene--why .kicker', { opacity: 0, y: 20, duration: 0.3 })
      .to(words, { opacity: 1, duration: 0.4, stagger: 0.12, ease: 'none' })
      .fromTo(hl, { '--hl': 0 }, { '--hl': 1, duration: 0.9, ease: 'power2.inOut' })
      .to({}, { duration: 0.5 });

    /* 03 — Gallery: the window opens to full screen, then the call to action arrives */
    const gal = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      scrollTrigger: { trigger: '.scene--gallery', start: 'top top', end: '+=170%', pin: true, scrub: 0.8 }
    });
    gal.fromTo('.gwin', { scale: 0.56 }, { scale: 1, duration: 1.2, force3D: true })
      .to('.gwin img', { scale: 1, duration: 1.2 }, 0)
      .to('.gwin__shade', { opacity: 1, duration: 0.5 }, 1)
      .to('.gwin__copy > *', { opacity: 1, y: 0, duration: 0.5, stagger: 0.12, ease: 'power3.out' }, 1.1)
      .to({}, { duration: 0.6 });

    /* 04 — Watch: the player and chapters rise in */
    if ($('.player')) {
    gsap.from('.player', {
      y: 80, opacity: 0, duration: 1.2, ease: 'power3.out', clearProps: 'transform,opacity',
      scrollTrigger: { trigger: '.player-slot', start: 'top 90%' }
    });
    gsap.from('.chapters li', {
      y: 30, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.05,
      scrollTrigger: { trigger: '.chapters', start: 'top 95%' }
    });
    }
  }

  /* ---------- Page transition into the gallery ---------- */
  function initTransitions() {
    const curtain = $('.curtain');
    if (!curtain) return;
    $$('a[href="gallery.html"]').forEach((a) => {
      a.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        if (lenis) lenis.stop();
        gsap.timeline()
          .set(curtain, { display: 'flex' })
          .fromTo(curtain, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.7, ease: sharpInOut })
          .fromTo('.curtain__text', { yPercent: 110 }, { yPercent: 0, duration: 0.5, ease: 'power3.out' }, 0.35)
          .add(() => { location.href = a.href; }, 0.95);
      });
    });
    // coming back with the browser's back button: never leave the curtain down
    addEventListener('pageshow', (e) => {
      if (!e.persisted) return;
      gsap.set(curtain, { display: 'none', clearProps: 'clipPath' });
      if (lenis) lenis.start();
    });
  }

  /* ---------- Magnetic buttons (desktop) ---------- */
  function initMagnetic() {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches || reduceMotion) return;
    $$('.button, .nav-link--pill, .scroll-down').forEach((b) => {
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * 0.22, y: (e.clientY - r.top - r.height / 2) * 0.3, duration: 0.4, ease: 'power3.out' });
      });
      b.addEventListener('pointerleave', () => gsap.to(b, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.4)' }));
    });
  }

  /* ---------- Cursor ---------- */
  function initCursor() {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches || reduceMotion) return;
    const c = $('.cursor');
    const label = $('.cursor__label');
    const xTo = gsap.quickTo(c, 'x', { duration: 0.35, ease: 'power3.out' });
    const yTo = gsap.quickTo(c, 'y', { duration: 0.35, ease: 'power3.out' });
    addEventListener('pointermove', (e) => { c.classList.add('is-on'); xTo(e.clientX); yTo(e.clientY); });
    document.addEventListener('pointerleave', () => c.classList.remove('is-on'));
    document.addEventListener('pointerover', (e) => {
      const tagged = e.target.closest('[data-cursor]');
      const link = e.target.closest('a, button, [role="slider"]');
      c.classList.toggle('is-label', !!tagged);
      c.classList.toggle('is-link', !tagged && !!link);
      label.textContent = tagged ? tagged.dataset.cursor : '';
    });
  }

  /* ---------- "Now reading" status + active nav ---------- */
  function initStatus() {
    const valueEl = $('[data-status]');
    const links = $$('.nav-link');
    let current = valueEl.textContent;
    const setStatus = (name, id) => {
      links.forEach((l) => l.classList.toggle('is-active', id && l.getAttribute('href') === '#' + id));
      if (name === current) return;
      current = name;
      gsap.timeline()
        .to(valueEl, { yPercent: -100, autoAlpha: 0, duration: .25, ease: 'power2.in' })
        .add(() => { valueEl.textContent = name; })
        .fromTo(valueEl, { yPercent: 100, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: .35, ease: 'power2.out' });
    };
    $$('[data-section]').forEach((sec) => {
      // pinned scenes are wrapped in a pin-spacer that carries their full scroll length
      const zone = sec.parentElement && sec.parentElement.classList.contains('pin-spacer') ? sec.parentElement : sec;
      ScrollTrigger.create({
        trigger: zone, start: 'top 50%', end: 'bottom 50%',
        onToggle: (self) => self.isActive && setStatus(sec.dataset.section, sec.id)
      });
    });
  }

  /* ---------- Timeline: highlight the row at the centre of the screen ---------- */
  function initTimeline() {
    const rows = $$('.tl-item');
    if (!rows.length) return;
    rows.forEach((row) => {
      ScrollTrigger.create({
        trigger: row, start: 'top 55%', end: 'bottom 55%',
        onToggle: (self) => {
          if (self.isActive) { rows.forEach((r) => r.classList.remove('is-active')); row.classList.add('is-active'); }
        }
      });
    });
    ScrollTrigger.create({ trigger: '.timeline__list', start: 'top 55%', end: 'bottom 55%', onLeave: clear, onLeaveBack: clear });
    function clear() { rows.forEach((r) => r.classList.remove('is-active')); }
  }

  /* ---------- Sliders ---------- */
  function initSliders() {
    if ($('.cases-slider')) new Swiper('.cases-slider', {
      slidesPerView: 1.08,
      spaceBetween: remToPx(1.25),
      speed: 700,
      grabCursor: true,
      navigation: { nextEl: '.cases-next', prevEl: '.cases-prev' },
      pagination: { el: '.cases-slider .swiper-pagination', type: 'progressbar' },
      breakpoints: { 700: { slidesPerView: 2 }, 1100: { slidesPerView: 3 } }
    });
  }

  /* ---------- Presentation player: one video per slide, chained ---------- */
  const CHAPTERS = [
    'Who wrote the Ḥatäta', 'The story in seven dates', 'What is at stake', 'The case for Giusto',
    'Why that case is weaker', 'The case for Zera Yacob', 'Zera Yacob wrote it, Giusto handled it',
    'Why it matters', 'References'
  ];
  const durations = [53, 112, 80, 99, 107, 100, 89, 103, 10]; // refined from metadata at runtime
  const fmt = (t) => { t = Math.max(0, Math.round(t || 0)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  let player = null;

  function initPlayer() {
    const el = $('[data-player]');
    if (!el) return;
    const video = $('.player__video', el);
    const slot = $('.player-slot');
    const fill = $('.player__progress-fill', el);
    const progress = $('.player__progress', el);
    const segs = $$('.segment');
    const chapters = $$('.chapter');
    let current = 0;
    let miniDismissed = false;

    function paintDurations() {
      $$('[data-dur]').forEach((n) => { n.textContent = fmt(durations[+n.dataset.dur - 1]); });
      segs.forEach((s, i) => { s.style.flexGrow = Math.max(durations[i], 20); });
      const total = durations.reduce((a, b) => a + b, 0);
      $$('[data-total-time]').forEach((n) => { n.textContent = Math.floor(total / 60) + ' min'; });
    }
    paintDurations();

    // read real durations without downloading the files
    durations.forEach((_, i) => {
      const probe = document.createElement('video');
      probe.preload = 'metadata';
      probe.src = `video/slide-${i + 1}.mp4`;
      probe.addEventListener('loadedmetadata', () => {
        if (isFinite(probe.duration)) { durations[i] = probe.duration; paintDurations(); }
        probe.removeAttribute('src'); probe.load();
      }, { once: true });
    });

    function setUiChapter(i) {
      $$('[data-chapter-name]').forEach((n) => { n.textContent = CHAPTERS[i]; });
      $$('[data-chapter-num]').forEach((n) => { n.textContent = String(i + 1).padStart(2, '0'); });
      chapters.forEach((c, j) => c.classList.toggle('is-active', j === i));
      segs.forEach((s, j) => s.classList.toggle('is-done', j < i));
      segs.forEach((s, j) => { if (j >= i) $('span', s).style.width = '0%'; });
      chapters.forEach((c, j) => { $('.chapter__bar span', c).style.width = j < i ? '100%' : '0%'; });
      syncWatchButtons();
    }

    function load(i, autoplay) {
      current = Math.max(0, Math.min(CHAPTERS.length - 1, i));
      video.src = `video/slide-${current + 1}.mp4`;
      video.poster = `img/slide-${current + 1}.jpg`;
      setUiChapter(current);
      if (autoplay) play();
    }
    function play() {
      el.classList.add('has-started');
      const pr = video.play();
      if (pr && pr.catch) pr.catch(() => {});
    }
    function toggle() { video.paused ? play() : video.pause(); }

    function syncWatchButtons() {
      $$('.watch').forEach((b) => {
        b.classList.toggle('is-playing', !video.paused && +b.dataset.play === current + 1);
      });
    }

    video.addEventListener('play', () => { el.classList.remove('is-paused'); syncWatchButtons(); updateMini(); });
    video.addEventListener('pause', () => { el.classList.add('is-paused'); syncWatchButtons(); });
    video.addEventListener('loadedmetadata', () => {
      if (isFinite(video.duration)) { durations[current] = video.duration; paintDurations(); }
      $('[data-dur-cur]', el).textContent = fmt(video.duration);
    });
    video.addEventListener('timeupdate', () => {
      const pct = video.duration ? (video.currentTime / video.duration) * 100 : 0;
      fill.style.width = pct + '%';
      $('span', segs[current]).style.width = pct + '%';
      $('.chapter__bar span', chapters[current]).style.width = pct + '%';
      $('[data-cur]', el).textContent = fmt(video.currentTime);
    });
    video.addEventListener('ended', () => {
      if (current < CHAPTERS.length - 1) load(current + 1, true);
      else { el.classList.add('is-paused'); syncWatchButtons(); }
    });
    el.classList.add('is-paused');

    video.addEventListener('click', toggle);
    $('.player__big', el).addEventListener('click', play);
    $('.pc-play', el).addEventListener('click', toggle);
    $('.pc-prev', el).addEventListener('click', () => (video.currentTime > 3 ? (video.currentTime = 0) : load(current - 1, true)));
    $('.pc-next', el).addEventListener('click', () => load(current + 1, true));
    $('.pc-mute', el).addEventListener('click', (e) => {
      video.muted = !video.muted;
      e.currentTarget.textContent = video.muted ? 'Sound off' : 'Sound on';
    });
    $('.pc-fs', el).addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (el.requestFullscreen) el.requestFullscreen();
      else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
    });
    const seek = (clientX) => {
      const r = progress.getBoundingClientRect();
      if (video.duration) video.currentTime = Math.min(1, Math.max(0, (clientX - r.left) / r.width)) * video.duration;
    };
    let dragging = false;
    progress.addEventListener('pointerdown', (e) => { dragging = true; progress.setPointerCapture(e.pointerId); seek(e.clientX); });
    progress.addEventListener('pointermove', (e) => { if (dragging) seek(e.clientX); });
    progress.addEventListener('pointerup', () => { dragging = false; });
    progress.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') video.currentTime += 5;
      if (e.key === 'ArrowLeft') video.currentTime -= 5;
    });

    // Space / K toggles, J / L skip, when the player is on screen or mini
    document.addEventListener('keydown', (e) => {
      if (/input|textarea|select/i.test(document.activeElement.tagName)) return;
      if (!el.classList.contains('has-started') && !inView) return;
      if (!(inView || el.classList.contains('is-mini'))) return;
      if (e.code === 'Space' || e.key === 'k') { e.preventDefault(); toggle(); }
      if (e.key === 'l') video.currentTime += 10;
      if (e.key === 'j') video.currentTime -= 10;
    });

    // Mini player while you scroll the rest of the page
    let inView = true;
    function updateMini() {
      const mini = !inView && !video.paused && !miniDismissed && !document.fullscreenElement;
      el.classList.toggle('is-mini', mini);
    }
    new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio > 0.25;
      if (inView) miniDismissed = false;
      updateMini();
    }, { threshold: [0, 0.25, 0.5] }).observe(slot);
    $('.player__mini-close', el).addEventListener('click', (e) => { e.stopPropagation(); miniDismissed = true; video.pause(); updateMini(); });
    $('.player__mini-back', el).addEventListener('click', (e) => { e.stopPropagation(); goToPlayer(); });

    function goToPlayer() {
      const target = $('#watch');
      if (lenis) lenis.scrollTo(target, { offset: -remToPx(4), duration: 1.4, easing: gsap.parseEase('sharpInOut') });
      else target.scrollIntoView({ behavior: 'smooth' });
    }

    // Every [data-play] button: load that slide and play it (stay in the click gesture so audio is allowed)
    $$('[data-play]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const i = +btn.dataset.play - 1;
        if (i === current && el.classList.contains('has-started')) {
          if (btn.classList.contains('watch') && !video.paused) { video.pause(); return; }
          play();
        } else load(i, true);
        miniDismissed = false;
        const fromPlayerSection = btn.closest('#watch');
        if (!fromPlayerSection) goToPlayer();
      });
    });

    player = { load, play, video };
  }

  /* ---------- Mobile menu ---------- */
  let menuTl = null, menuOpen = false;
  function buildMenu() {
    const menu = $('.mobile-menu');
    const [l1, l2, l3] = [$('.btn-burger__line--1'), $('.btn-burger__line--2'), $('.btn-burger__line--3')];
    const links = $$('.mobile-menu__link');
    gsap.set(menu, { autoAlpha: 0, clipPath: 'inset(0% 0% 100% 0%)' });
    gsap.set(links, { yPercent: 120 });
    const r1 = l1.getBoundingClientRect(), r2 = l2.getBoundingClientRect(), r3 = l3.getBoundingClientRect();
    const mid = r2.top + r2.height / 2;
    const tl = gsap.timeline({ paused: true });
    tl.to(l1, { y: mid - (r1.top + r1.height / 2), rotation: 45, duration: .35 }, 0)
      .to(l2, { scaleX: 0, opacity: 0, duration: .25 }, 0)
      .to(l3, { y: mid - (r3.top + r3.height / 2), rotation: -45, duration: .35 }, 0)
      .set(menu, { autoAlpha: 1 }, 0)
      .to(menu, { clipPath: 'inset(0% 0% 0% 0%)', duration: .55, ease: sharpInOut }, 0)
      .to(links, { yPercent: 0, duration: .5, ease: sharpInOut, stagger: .06 }, .25)
      .fromTo('.mobile-menu__legal', { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: .45 }, .5);
    return tl;
  }
  function toggleMenu(force) {
    if (!menuTl) menuTl = buildMenu();
    menuOpen = typeof force === 'boolean' ? force : !menuOpen;
    document.body.classList.toggle('menu-open', menuOpen);
    $('.btn-burger').setAttribute('aria-expanded', String(menuOpen));
    if (lenis) menuOpen ? lenis.stop() : lenis.start();
    menuOpen ? menuTl.timeScale(1).play() : menuTl.timeScale(1.4).reverse();
  }
  $('.btn-burger').addEventListener('click', () => toggleMenu());

  /* ---------- Decode the scroll-story images ahead of time, so the first scroll never stutters ---------- */
  function predecode() {
    $$('.deck__card img, .gwin img, .duo img').forEach((img) => {
      img.loading = 'eager';
      if (img.decode) img.decode().catch(() => {});
    });
  }

  /* ---------- Boot ---------- */
  window.addEventListener('load', () => {
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
      // run each part on its own so one failure can never freeze the page
      [initSliders, initReveals, initScenes, initCursor, initTransitions, initMagnetic, initStatus, initTimeline, initPlayer, predecode, runIntro].forEach((fn) => {
        try { fn(); } catch (err) { console.error(fn.name, err); if (fn === runIntro) finishIntro(); }
      });
      // safety net: never leave the intro covering the page
      setTimeout(() => { if (document.body.classList.contains('is-loading')) finishIntro(); }, 12000);
    });
  });
})();
