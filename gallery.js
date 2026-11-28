/* Gallery mode — the presentation hung in a round room.
   Scroll / drag / arrow keys walk round. Click a slide to look closer:
   its recorded talk plays on the wall, then the room walks you to the next one. */
import * as THREE from 'three';

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const fmt = (t) => { t = Math.max(0, Math.round(t || 0)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const SLIDES = [
  'Who wrote the Ḥatäta', 'The story in seven dates', 'What is at stake', 'The case for Giusto',
  'Why that case is weaker', 'The case for Zera Yacob', 'Zera Yacob wrote it, Giusto handled it',
  'Why it matters', 'References'
];
const DUR = [53, 112, 80, 99, 107, 100, 89, 103, 10];

// Items around the wall: an entrance card, the nine slides, and a "how it was made" card
const ITEMS = [
  { type: 'card', kicker: 'You are standing in', title: 'Who wrote the Ḥatäta', sub: 'Zera Yacob, Giusto da Urbino and the politics of authorship', foot: '9 slides · about 12 min of talk', caption: 'Who wrote the Ḥatäta?' },
  ...SLIDES.map((t, i) => ({ type: 'slide', n: i + 1, title: t, caption: t })),
  { type: 'card', kicker: 'About this website', title: 'I made this website', sub: 'From my Canva presentation to a room you can walk through', foot: 'Select to read', caption: 'I made this website', about: true }
];
const N = ITEMS.length;
const STEP = (Math.PI * 2) / N;

/* ---------- Renderer / scene ---------- */
const canvas = $('.room');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch (e) {
  document.body.classList.remove('is-loading');
  setView('list');
  throw e;
}
renderer.setPixelRatio(Math.min(1.75, devicePixelRatio));
let dirty = 3;            // frames still to draw; the room is only redrawn when something changes
renderer.outputColorSpace = THREE.SRGBColorSpace;

const BG = 0xf2f2f0;
const scene = new THREE.Scene();
scene.background = new THREE.Color(BG);
scene.fog = new THREE.Fog(BG, 10, 34);

const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 100);

const R = 13;          // room radius
const H = 7;           // wall height
const EYE = 1.75;
const ART_Y = 2.05;    // centre height of the slides
const HANG_R = R - 0.42;

scene.add(new THREE.HemisphereLight(0xffffff, 0xcfcdc6, 2.2));
const sun = new THREE.DirectionalLight(0xffffff, 0.6);
sun.position.set(0, 10, 0);
scene.add(sun);

// Wall, floor, ceiling
const wall = new THREE.Mesh(
  new THREE.CylinderGeometry(R, R, H, 160, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xe9e8e3, side: THREE.BackSide })
);
wall.position.y = H / 2;
scene.add(wall);

const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 120), new THREE.MeshBasicMaterial({ color: 0xd9d7d0 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const ceil = new THREE.Mesh(new THREE.CircleGeometry(R, 120), new THREE.MeshBasicMaterial({ color: 0xf6f5f2 }));
ceil.rotation.x = Math.PI / 2;
ceil.position.y = H;
scene.add(ceil);

// A soft skirting line where wall meets floor
const skirt = new THREE.Mesh(
  new THREE.CylinderGeometry(R - 0.01, R - 0.01, 0.05, 160, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xc9c7c0, side: THREE.BackSide })
);
skirt.position.y = 0.025;
scene.add(skirt);

/* ---------- Helpers: canvas textures ---------- */
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

const glowTex = canvasTex(512, 512, (g, w, h) => {
  const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.5);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.7)');
  grd.addColorStop(0.85, 'rgba(255,255,255,0.12)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
});

function wrapLines(g, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  words.forEach((w) => {
    const test = line ? line + ' ' + w : w;
    if (g.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  });
  if (line) lines.push(line);
  return lines;
}

function cardTexture(item) {
  return canvasTex(900, 1100, (g, w, h) => {
    g.fillStyle = '#e8e7e2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#686865';
    g.font = '24px ui-monospace, Menlo, monospace';
    g.fillText(item.kicker.toUpperCase().split('').join(String.fromCharCode(8202)), 70, 120);
    g.fillStyle = '#111110';
    g.font = '500 118px Oswald, "Helvetica Neue", Arial, sans-serif';
    const lines = wrapLines(g, item.title.toUpperCase(), w - 140);
    lines.forEach((l, i) => g.fillText(l, 70, 290 + i * 122));
    const y = 290 + lines.length * 122 + 30;
    g.font = 'italic 44px "Instrument Serif", "Times New Roman", serif';
    g.fillStyle = '#3e3e3c';
    wrapLines(g, item.sub, w - 140).forEach((l, i) => g.fillText(l, 70, y + i * 52));
    g.fillStyle = '#686865';
    g.font = '24px ui-monospace, Menlo, monospace';
    g.fillText(item.foot.toUpperCase(), 70, h - 80);
  });
}

function labelTexture(n, title) {
  return canvasTex(640, 300, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#111110';
    g.font = '40px "Instrument Serif", serif';
    g.fillText('Part ' + String(n).padStart(2, '0') + ' of 09', 36, 74);
    g.font = 'italic 38px "Instrument Serif", serif';
    wrapLines(g, title, w - 72).slice(0, 2).forEach((l, i) => g.fillText(l, 36, 128 + i * 44));
    g.fillStyle = '#686865';
    g.font = '20px ui-monospace, Menlo, monospace';
    g.fillText(('Recorded talk · ' + fmt(DUR[n - 1])).toUpperCase(), 36, 250);
  });
}

/* ---------- Hang the artwork ---------- */
const loader = new THREE.TextureLoader();
const wallPos = (angle, r, y) => new THREE.Vector3(r * Math.sin(angle), y, -r * Math.cos(angle));
const pickables = [];
const groups = [];
let loaded = 0;
const totalToLoad = SLIDES.length;
const loaderFill = $('.loader__bar span');

function onTexLoaded() {
  dirty = 3;
  loaded++;
  loaderFill.style.transform = `scaleX(${loaded / totalToLoad})`;
  if (loaded === totalToLoad) setTimeout(() => document.body.classList.remove('is-loading'), 250);
}

function hang() {
  ITEMS.forEach((item, i) => {
    const a = i * STEP;
    const g = new THREE.Group();
    g.position.copy(wallPos(a, HANG_R, 0));   // set in from the wall so flat edges never sink into the curve
    g.lookAt(0, 0, 0);
    scene.add(g);
    groups.push(g);

    // light pool on the wall
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 6.2),
      new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, fog: true })
    );
    glow.position.set(0, ART_Y + 0.55, -0.02);
    g.add(glow);

    if (item.type === 'slide') {
      const w = 4.4, h = w * 9 / 16;
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.12, h + 0.12), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.12, depthWrite: false }));
      shadow.position.set(0.06, ART_Y - 0.08, 0.01);
      g.add(shadow);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.05), new THREE.MeshBasicMaterial({ color: 0xfdfdfc }));
      frame.position.set(0, ART_Y, 0.03);
      g.add(frame);
      const imgTex = loader.load(`img/slide-${item.n}.jpg`, onTexLoaded);
      imgTex.colorSpace = THREE.SRGBColorSpace;
      imgTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      const art = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: imgTex, fog: true }));
      art.position.set(0, ART_Y, 0.06);
      art.userData = { index: i, imgTex };
      g.add(art);
      pickables.push(art);
      item.mesh = art;
      item.size = [w, h];

      const label = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.45), new THREE.MeshBasicMaterial({ map: labelTexture(item.n, item.title) }));
      label.position.set(-w / 2 + 0.48, ART_Y - h / 2 - 0.42, 0.02);
      g.add(label);
    } else {
      const w = 2.6, h = w * 1100 / 900;
      const card = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: cardTexture(item), fog: true }));
      card.position.set(0, ART_Y + 0.15, 0.03);
      card.userData = { index: i };
      g.add(card);
      pickables.push(card);
      item.mesh = card;
      item.size = [w, h];
    }
  });
}

/* ---------- Walking ---------- */
let f = -0.6;          // current position (in item units), starts slightly before the entrance
let targetF = 0;
let mode = 'walk';     // 'walk' | 'close'
let closeIndex = -1;
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const wantPos = new THREE.Vector3();
const wantLook = new THREE.Vector3();
let introT = 0;

const RC = 6.4;        // radius the visitor walks along
const SIDE = 0.62;     // how far behind (radians) the visitor stands from what they look at

function walkPose(ff, outPos, outLook) {
  const a = ff * STEP;
  outPos.copy(wallPos(a - SIDE, RC, EYE));
  outLook.copy(wallPos(a + 0.05, R, ART_Y + 0.05));
}

function closePose(i, outPos, outLook) {
  const item = ITEMS[i];
  const a = i * STEP;
  const [w, h] = item.size;
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const fitH = (h / (innerHeight < 800 ? 0.56 : 0.6)) / 2 / Math.tan(vFov / 2);
  const fitW = (w / 0.8) / 2 / Math.tan(vFov / 2) / camera.aspect;
  const d = Math.max(fitH, fitW);
  // sit the slide above the control panel (more lift on short screens)
  const lift = innerHeight < 800 ? 0.32 : 0.12;
  const y = item.type === 'slide' ? ART_Y - lift : ART_Y + 0.15;
  outPos.copy(wallPos(a, HANG_R - 0.06 - d, y));
  outLook.copy(wallPos(a, R, y));
}

const nearest = () => ((Math.round(f) % N) + N) % N;

/* ---------- Caption ---------- */
const titleEl = $('[data-title]');
const kickerEl = $('[data-kicker]');
const lookEl = $('[data-look]');
let shown = -1;
function updateCaption() {
  const i = nearest();
  if (i === shown) return;
  shown = i;
  const item = ITEMS[i];
  titleEl.textContent = item.caption;
  kickerEl.textContent = item.type === 'slide' ? `Slide ${String(item.n).padStart(2, '0')} of 09 · ${fmt(DUR[item.n - 1])}` : item.about ? 'Behind the presentation' : 'An oral presentation in nine slides';
  lookEl.textContent = item.type === 'slide' ? 'Look closer and listen →' : item.about ? 'Read about this website →' : 'Start with slide 1 →';
  titleEl.classList.remove('is-swap'); void titleEl.offsetWidth; titleEl.classList.add('is-swap');
}

/* ---------- Input: wheel, drag, keys ---------- */
let snapTimer = null;
function nudge(delta) {
  if (mode !== 'walk') return;
  targetF += delta;
  clearTimeout(snapTimer);
  snapTimer = setTimeout(() => { targetF = Math.round(targetF); }, 220);
}
addEventListener('wheel', (e) => {
  if (document.body.classList.contains('is-list') || document.body.classList.contains('is-about')) return;
  e.preventDefault();
  const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
  nudge(clamp(d, -120, 120) * 0.0045);
}, { passive: false });

let drag = null;
const pointer = new THREE.Vector2();
const ray = new THREE.Raycaster();
canvas.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY, startF: targetF, moved: 0 };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  if (!drag) return;
  const dx = e.clientX - drag.x;
  drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(e.clientY - drag.y));
  if (mode === 'walk' && drag.moved > 6) {
    canvas.classList.add('is-dragging');
    targetF = drag.startF - dx * 0.006;
  }
});
canvas.addEventListener('pointerup', (e) => {
  canvas.classList.remove('is-dragging');
  const wasClick = drag && drag.moved < 6;
  drag = null;
  if (mode === 'walk') targetF = Math.round(targetF);
  if (!wasClick) return;
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(pointer, camera);
  const hit = ray.intersectObjects(pickables, false)[0];
  if (mode === 'close') {
    if (!hit || hit.object.userData.index !== closeIndex) closeUp(false);
    else togglePlay();
    return;
  }
  if (hit) activate(hit.object.userData.index);
});

addEventListener('keydown', (e) => {
  if (document.body.classList.contains('is-about')) { if (e.key === 'Escape') setAbout(false); return; }
  if (document.body.classList.contains('is-list')) { if (e.key === 'Escape') setView('gallery'); return; }
  if (mode === 'close') {
    if (e.key === 'Escape') closeUp(false);
    if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
    if (e.key === 'ArrowRight') video.currentTime += 5;
    if (e.key === 'ArrowLeft') video.currentTime -= 5;
    return;
  }
  if (e.key === 'ArrowRight') { targetF = Math.round(targetF) + 1; }
  if (e.key === 'ArrowLeft') { targetF = Math.round(targetF) - 1; }
  if (e.key === 'Enter' || e.code === 'Space') { e.preventDefault(); activate(nearest()); }
});

$('[data-prev]').addEventListener('click', () => { targetF = Math.round(targetF) - 1; });
$('[data-next]').addEventListener('click', () => { targetF = Math.round(targetF) + 1; });
lookEl.addEventListener('click', () => activate(nearest()));

// Walk the shortest way round to item i
function walkTo(i) {
  const cur = Math.round(targetF);
  const curIdx = ((cur % N) + N) % N;
  let diff = i - curIdx;
  if (diff > N / 2) diff -= N;
  if (diff < -N / 2) diff += N;
  targetF = cur + diff;
}

function activate(i) {
  const item = ITEMS[i];
  if (item.about) { walkTo(i); setAbout(true); return; }
  if (item.type === 'card') { walkTo(i + 1); return; }
  walkTo(i);
  openSlide(i);
}

/* ---------- Close-up + video on the wall ---------- */
const video = document.createElement('video');
video.playsInline = true;
video.preload = 'auto';
const videoTex = new THREE.VideoTexture(video);
videoTex.colorSpace = THREE.SRGBColorSpace;

const ui = {
  num: $('[data-close-num]'), time: $('[data-close-time]'), dur: $('[data-close-dur]'),
  title: $('[data-close-title]'), fill: $('[data-close-fill]'), toggle: $('[data-toggle]')
};

function restoreImage() {
  if (closeIndex < 0) return;
  const m = ITEMS[closeIndex].mesh;
  if (m && m.userData.imgTex) { m.material.map = m.userData.imgTex; m.material.needsUpdate = true; }
}

function openSlide(i) {
  const item = ITEMS[i];
  restoreImage();
  closeIndex = i;
  mode = 'close';
  document.body.classList.add('is-close');
  $('.close-ui').setAttribute('aria-hidden', 'false');
  ui.num.textContent = String(item.n).padStart(2, '0');
  ui.title.textContent = item.title;
  ui.dur.textContent = fmt(DUR[item.n - 1]);
  ui.fill.style.width = '0%';
  video.src = `video/slide-${item.n}.mp4`;
  const p = video.play(); // inside the click, so sound is allowed
  if (p && p.catch) p.catch(() => ui.toggle.classList.add('is-paused'));
  video.addEventListener('playing', () => {
    if (closeIndex !== i) return;
    item.mesh.material.map = videoTex;
    item.mesh.material.needsUpdate = true;
  }, { once: true });
}

function closeUp(keepPosition) {
  video.pause();
  restoreImage();
  if (!keepPosition && closeIndex >= 0) targetF = Math.round(targetF);
  closeIndex = -1;
  mode = 'walk';
  document.body.classList.remove('is-close');
  $('.close-ui').setAttribute('aria-hidden', 'true');
}

function togglePlay() { video.paused ? video.play() : video.pause(); }
ui.toggle.addEventListener('click', togglePlay);
$('[data-back]').addEventListener('click', () => closeUp(false));
$('[data-close-next]').addEventListener('click', nextPart);
video.addEventListener('play', () => ui.toggle.classList.remove('is-paused'));
video.addEventListener('pause', () => ui.toggle.classList.add('is-paused'));
video.addEventListener('loadedmetadata', () => { if (isFinite(video.duration)) ui.dur.textContent = fmt(video.duration); });
video.addEventListener('timeupdate', () => {
  ui.time.textContent = fmt(video.currentTime);
  ui.fill.style.width = (video.duration ? (video.currentTime / video.duration) * 100 : 0) + '%';
});
video.addEventListener('ended', nextPart);

function nextPart() {
  const item = ITEMS[closeIndex];
  if (!item || item.type !== 'slide') return;
  if (item.n >= SLIDES.length) {          // the end of the talk: step back into the room by the last card
    closeUp(false);
    walkTo(N - 1);
    return;
  }
  const next = closeIndex + 1;
  // step back, walk to the next slide, then step in and keep talking
  video.pause();
  restoreImage();
  mode = 'walk';
  document.body.classList.remove('is-close');
  walkTo(next);
  setTimeout(() => openSlide(next), reduceMotion ? 0 : 1300);
}

const seekBar = $('[data-seek]');
seekBar.addEventListener('pointerdown', (e) => {
  const seek = (x) => {
    const r = seekBar.getBoundingClientRect();
    if (video.duration) video.currentTime = clamp((x - r.left) / r.width, 0, 1) * video.duration;
  };
  seek(e.clientX);
  seekBar.setPointerCapture(e.pointerId);
  const move = (ev) => seek(ev.clientX);
  seekBar.addEventListener('pointermove', move);
  seekBar.addEventListener('pointerup', () => seekBar.removeEventListener('pointermove', move), { once: true });
});

/* ---------- List view + about ---------- */
function buildList() {
  const ol = $('[data-list]');
  ol.innerHTML = SLIDES.map((t, i) => `
    <li class="list__row" data-row="${i + 1}" tabindex="0">
      <span class="kicker">${String(i + 1).padStart(2, '0')}</span>
      <img src="img/slide-${i + 1}.jpg" alt="" loading="lazy" />
      <span class="list__name">${t}</span>
      <span class="list__cta">${fmt(DUR[i])} · Hear it on the wall →</span>
    </li>`).join('');
  $$('.list__row').forEach((row) => {
    const go = () => { setView('gallery'); f = +row.dataset.row - 1.4; activate(+row.dataset.row); };
    row.addEventListener('click', go);
    row.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  });
}

function setView(v) {
  document.body.classList.toggle('is-list', v === 'list');
  $('.list').setAttribute('aria-hidden', String(v !== 'list'));
  $$('[data-view]').forEach((b) => {
    const on = b.dataset.view === v;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-selected', String(on));
  });
  if (v === 'list' && mode === 'close') closeUp(false);
}
$$('[data-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));

function setAbout(on) {
  document.body.classList.toggle('is-about', on);
  $('.about').setAttribute('aria-hidden', String(!on));
  if (on && mode === 'close') closeUp(false);
}
$$('[data-open-about]').forEach((b) => b.addEventListener('click', () => setAbout(true)));
$('[data-close-about]').addEventListener('click', () => setAbout(false));

/* ---------- Hover ---------- */
let hovered = null;
function updateHover() {
  if (drag) return;
  ray.setFromCamera(pointer, camera);
  const hit = ray.intersectObjects(pickables, false)[0];
  const obj = hit ? hit.object : null;
  if (obj !== hovered) {
    if (hovered) hovered.scale.setScalar(1);
    hovered = obj;
    dirty = 3;
    canvas.classList.toggle('is-hover', !!obj);
  }
  if (hovered && mode === 'walk' && hovered.scale.x < 1.029) { hovered.scale.lerp(new THREE.Vector3(1.03, 1.03, 1), 0.15); dirty = 2; }
}

/* ---------- Resize + loop ---------- */
function resize() {
  dirty = 3;
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < 700 ? 68 : 52;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

const clock = new THREE.Clock();
function tick() {
  const dt = Math.min(0.05, clock.getDelta());
  const k = 1 - Math.pow(0.0025, dt);           // frame-rate independent easing
  f += (targetF - f) * (reduceMotion ? 1 : k);

  if (mode === 'close' && closeIndex >= 0) closePose(closeIndex, wantPos, wantLook);
  else walkPose(f, wantPos, wantLook);

  if (introT < 1) {                               // drift in from the middle of the room
    introT = Math.min(1, introT + dt * 0.45);
    const e = 1 - Math.pow(1 - introT, 3);
    wantPos.lerp(new THREE.Vector3(0, EYE + 1.2, 1.5), 1 - e);
  }

  const kc = reduceMotion ? 1 : 1 - Math.pow(0.02, dt);
  if (camPos.distanceToSquared(wantPos) > 1e-7 || camLook.distanceToSquared(wantLook) > 1e-7 || Math.abs(targetF - f) > 1e-4) dirty = 2;
  camPos.lerp(wantPos, kc);
  camLook.lerp(wantLook, kc);
  camera.position.copy(camPos);
  camera.lookAt(camLook);

  updateCaption();
  updateHover();
  if (!video.paused && closeIndex >= 0) dirty = 1;   // a talk playing on the wall
  if (dirty > 0) { renderer.render(scene, camera); dirty--; }
  requestAnimationFrame(tick);
}

/* ---------- Page transition back to the main site ---------- */
$$('a[href^="index.html"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (!video.paused) video.pause();
    $('.curtain').classList.add('is-on');
    setTimeout(() => { location.href = a.href; }, 850);
  });
});
addEventListener('pageshow', (e) => { if (e.persisted) $('.curtain').classList.remove('is-on'); });

/* ---------- Boot ---------- */
(async () => {
  resize();
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('500 118px Oswald'),
        document.fonts.load('40px "Instrument Serif"'),
        document.fonts.load('italic 40px "Instrument Serif"')
      ]),
      new Promise((r) => setTimeout(r, 2500))
    ]);
  } catch (e) { /* fall back to system fonts */ }
  hang();
  buildList();
  walkPose(f, camPos, camLook);
  camPos.set(0, EYE + 1.2, 1.5);
  if (location.hash === '#list') setView('list');
  if (location.hash === '#about') setAbout(true);
  tick();
})();
