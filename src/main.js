import './style.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import { createHeroParticles } from './scenes/heroParticles.js';
import { createProjection } from './scenes/projection.js';
import { createVfx } from './scenes/vfx.js';
import { createVr } from './scenes/vr.js';
import { createModel3d } from './scenes/model3d.js';
import { createGenai } from './scenes/genai.js';
import { createArch } from './scenes/arch.js';
import { createRoom } from './scenes/room.js';

gsap.registerPlugin(ScrollTrigger);
history.scrollRestoration = 'manual';
window.scrollTo(0, 0);
document.body.classList.add('is-loading');

/* ------------------------------------------------------------------ *
 * One renderer, many views. Every [data-scene] element on the page gets
 * its own Three.js scene, drawn into its on-screen rectangle with
 * scissor tests. This keeps a single WebGL context for the whole site.
 * ------------------------------------------------------------------ */
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
const DPR = Math.min(window.devicePixelRatio, window.innerWidth < 800 ? 1.5 : 1.75);
renderer.setPixelRatio(DPR);
renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
renderer.setClearColor(0x000000, 0);
renderer.localClippingEnabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const pmrem = new THREE.PMREMGenerator(renderer);
const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const ctx = { renderer, envMap };

const factories = {
  hero: createHeroParticles,
  projection: createProjection,
  vfx: createVfx,
  vr: createVr,
  model3d: createModel3d,
  genai: createGenai,
  arch: createArch,
  room: createRoom,
};

const views = [...document.querySelectorAll('[data-scene]')].map((el) => {
  const api = factories[el.dataset.scene](ctx, el);
  const stage = el.closest('.stage');
  // reveal: 0 = hidden, 1 = fully shown. Drives a scissor inset that matches the card's clip-path.
  if (stage) stage._reveal = { v: 0 };
  return { el, ...api, stage, reveal: stage ? stage._reveal : { v: 1 }, pointer: new THREE.Vector2(), raw: new THREE.Vector2(), w: 0, h: 0 };
});

const viewsByName = Object.fromEntries(views.map((v) => [v.el.dataset.scene, v]));
const hero = viewsByName.hero;
const page = document.body.dataset.page || 'index';

// the work page has no service stages, so its hover previews create their scenes on first use
function previewView(key) {
  if (!viewsByName[key] && factories[key]) {
    const el = document.querySelector('[data-preview-view]');
    viewsByName[key] = { el, ...factories[key](ctx, el), w: 0, h: 0 };
  }
  return viewsByName[key];
}

// compile every scene up-front so scrolling never stutters on first view
views.forEach((v) => renderer.compile(v.scene, v.camera));

const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
const previewEl = document.getElementById('workPreview');
const previewLabel = document.getElementById('workPreviewLabel');
const preview = { key: null, scale: 0, x: 0, y: 0 };
window.addEventListener('pointermove', (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
});

window.addEventListener('resize', () => {
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  ScrollTrigger.refresh();
});

const clock = new THREE.Clock();
function render() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  const vh = canvas.clientHeight;
  const vw = canvas.clientWidth;

  renderer.setScissorTest(false);
  renderer.clear();
  renderer.setScissorTest(true);

  for (const v of views) {
    const r = v.el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw || r.width === 0 || v.reveal.v <= 0.001) continue;

    if (r.width !== v.w || r.height !== v.h) {
      v.w = r.width;
      v.h = r.height;
      v.camera.aspect = r.width / r.height;
      v.camera.updateProjectionMatrix();
      v.resize?.(r.width, r.height);
    }

    const hover = mouse.x >= r.left && mouse.x <= r.right && mouse.y >= r.top && mouse.y <= r.bottom;
    v.raw.set(((mouse.x - r.left) / r.width) * 2 - 1, -((mouse.y - r.top) / r.height) * 2 + 1);
    const tx = hover || v.el.dataset.scene === 'hero' ? THREE.MathUtils.clamp(v.raw.x, -1.2, 1.2) : 0;
    const ty = hover || v.el.dataset.scene === 'hero' ? THREE.MathUtils.clamp(v.raw.y, -1.2, 1.2) : 0;
    v.pointer.x += (tx - v.pointer.x) * 0.06;
    v.pointer.y += (ty - v.pointer.y) * 0.06;

    v.update({ t, dt, pointer: v.pointer, raw: v.raw, hover, scroll: -r.top / r.height, rect: r });

    const y = vh - r.bottom;
    renderer.setViewport(r.left, y, r.width, r.height);
    const ins = (1 - v.reveal.v) * 0.12;
    renderer.setScissor(r.left + r.width * ins, y + r.height * ins, r.width * (1 - ins * 2), r.height * (1 - ins * 2));
    renderer.render(v.scene, v.camera);
  }

  // floating live preview for the work list
  if (preview.key && preview.scale > 0.02) {
    const v = previewView(preview.key);
    const r = previewEl.getBoundingClientRect();
    if (v && r.width > 2) {
      v.camera.aspect = r.width / r.height;
      v.camera.updateProjectionMatrix();
      v.resize?.(r.width, r.height);
      v.w = -1; // force its own stage to re-measure next frame
      const local = new THREE.Vector2(((mouse.x - r.left) / r.width) * 2 - 1, -((mouse.y - r.top) / r.height) * 2 + 1).clampLength(0, 1);
      v.update({ t, dt, pointer: local.multiplyScalar(0.5), raw: local, hover: false, scroll: 0, rect: r });
      const y = vh - r.bottom;
      renderer.setViewport(r.left, y, r.width, r.height);
      renderer.setScissor(r.left, y, r.width, r.height);
      renderer.render(v.scene, v.camera);
    }
  }
}

/* ---------------- smooth scroll + single animation loop ---------------- */
const lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((time) => {
  lenis.raf(time * 1000);
  render();
});
gsap.ticker.lagSmoothing(0);
lenis.stop();

const wipe = document.getElementById('wipe');
document.querySelectorAll('a[href]').forEach((a) => {
  const url = new URL(a.href, location.href);
  const internalPage = url.origin === location.origin && url.pathname !== location.pathname && /(\.html|\/)$/.test(url.pathname);
  if (!internalPage) return;
  a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return;
    e.preventDefault();
    document.body.classList.add('is-leaving');
    setTimeout(() => (location.href = a.href), 420);
  });
});
// coming back with the browser's back button: drop the exit state
window.addEventListener('pageshow', (e) => e.persisted && document.body.classList.remove('is-leaving'));

document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    if (id.length < 2 && id !== '#') return;
    const target = id === '#top' || id === '#' ? 0 : document.getElementById(id.slice(1));
    if (target === null) return;
    e.preventDefault();
    nav.classList.remove('is-open');
    lenis.scrollTo(target, { offset: -40, duration: 1.6 });
  });
});

/* ---------------- nav ---------------- */
const nav = document.getElementById('nav');
let lastY = 0;
lenis.on('scroll', ({ scroll }) => {
  nav.classList.toggle('is-scrolled', scroll > 40);
  nav.classList.toggle('is-hidden', scroll > lastY && scroll > 600 && !nav.classList.contains('is-open'));
  lastY = scroll;
});
document.getElementById('burger').addEventListener('click', () => nav.classList.toggle('is-open'));

/* ---------------- cursor ---------------- */
const cursor = document.getElementById('cursor');
const cur = { x: mouse.x, y: mouse.y };
gsap.ticker.add(() => {
  cur.x += (mouse.x - cur.x) * 0.22;
  cur.y += (mouse.y - cur.y) * 0.22;
  cursor.style.transform = `translate3d(${cur.x}px, ${cur.y}px, 0)`;
});
document.querySelectorAll('[data-cursor]').forEach((el) => {
  const label = el.dataset.cursor;
  // only links/buttons enlarge the cursor; 3D views keep the small dot (no label bubble)
  if (label !== 'hover') return;
  el.addEventListener('pointerenter', () => cursor.classList.add('is-hover'));
  el.addEventListener('pointerleave', () => cursor.classList.remove('is-hover'));
});

/* ---------------- split headings into masked lines ---------------- */
function splitLines(el) {
  const parts = el.innerHTML.split(/<br\s*\/?>/i);
  if (el.querySelector('.line')) {
    el.querySelectorAll('.line').forEach((l) => {
      l.classList.add('split-line');
      l.innerHTML = `<span class="split-inner" style="display:inline-block">${l.innerHTML}</span>`;
    });
  } else {
    el.innerHTML = parts.map((p) => `<span class="split-line"><span class="split-inner" style="display:inline-block">${p.trim()}</span></span>`).join('');
  }
  return el.querySelectorAll('.split-inner');
}

document.querySelectorAll('[data-split]').forEach((el) => {
  const inners = splitLines(el);
  if (el.classList.contains('hero__title')) {
    gsap.set(inners, { yPercent: 110 });
    el._inners = inners;
    return;
  }
  gsap.from(inners, {
    yPercent: 110, duration: 1.2, ease: 'expo.out', stagger: 0.09,
    scrollTrigger: { trigger: el, start: 'top 85%' },
  });
});

/* ---------------- reveals ---------------- */
gsap.utils.toArray('.service').forEach((s) => {
  const text = s.querySelectorAll('.service__num, .service__title, .service__kicker, .service__desc, .specs > div, .tabs, .service__cta');
  gsap.from(text, {
    y: 40, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.06,
    scrollTrigger: { trigger: s, start: 'top 70%' },
  });
  const stage = s.querySelector('.stage');
  const rv = stage._reveal;
  gsap.set(stage, { clipPath: 'inset(12% 12% 12% 12% round 22px)' });
  gsap.to(rv, {
    v: 1, duration: 1.4, ease: 'expo.out',
    scrollTrigger: { trigger: s, start: 'top 80%' },
    onUpdate: () => {
      const i = ((1 - rv.v) * 12).toFixed(2);
      stage.style.clipPath = rv.v > 0.999 ? 'none' : `inset(${i}% ${i}% ${i}% ${i}% round 22px)`;
    },
  });
});

gsap.utils.toArray('.section-lede, .studio__copy p, .rental, .step, .clients .eyebrow, .form, .contact__info > *').forEach((el) => {
  gsap.from(el, { y: 50, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
});

document.querySelectorAll('[data-count]').forEach((el) => {
  const end = Number(el.dataset.count);
  const o = { v: 0 };
  gsap.to(o, {
    v: end, duration: 2, ease: 'power2.out',
    scrollTrigger: { trigger: el, start: 'top 85%' },
    onUpdate: () => (el.textContent = Math.round(o.v)),
  });
});

gsap.to('.footer__big', {
  yPercent: -20,
  scrollTrigger: { trigger: '.footer', start: 'top bottom', end: 'bottom bottom', scrub: true },
});

/* ---------------- Gen AI prompt typer ---------------- */
const prompts = [
  'a lion made of stardust walking through an old stone city at dawn, anamorphic',
  'drone shot over a neon township, monsoon rain, cinematic 35mm',
  'a museum statue slowly turning to look at the visitor, volumetric light',
  'paper-cut tiger leaping across a festival skyline, fireworks, 24fps',
  'a glass tower growing out of the desert, golden hour, tilt-shift',
];
const promptEl = document.getElementById('prompt');
if (promptEl) (async function typeLoop() {
  let i = 0;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  for (;;) {
    const p = prompts[i++ % prompts.length];
    for (let c = 0; c <= p.length; c++) {
      promptEl.textContent = p.slice(0, c);
      await wait(28 + Math.random() * 40);
    }
    await wait(3200);
    for (let c = p.length; c >= 0; c -= 3) {
      promptEl.textContent = p.slice(0, c);
      await wait(12);
    }
    await wait(300);
  }
})();

/* ---------------- contact form → mail client ---------------- */
document.getElementById('contactForm')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const subject = `New project: ${f.get('service')} (${f.get('name')})`;
  const body = `Name: ${f.get('name')}\nEmail: ${f.get('email')}\nPhone: ${f.get('phone') || '-'}\nInterested in: ${f.get('service')}\n\n${f.get('message')}`;
  window.location.href = `mailto:info@wildchildstudios.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});

document.getElementById('year').textContent = new Date().getFullYear();

/* ---------------- loader → intro ---------------- */
const loaderCount = document.getElementById('loaderCount');
const loaderBar = document.getElementById('loaderBar');
const prog = { v: 0 };
let seen = false;
try { seen = sessionStorage.getItem('wc-seen') === '1'; sessionStorage.setItem('wc-seen', '1'); } catch { /* private mode */ }
document.body.classList.toggle('is-quick', seen);
gsap.to(prog, {
  v: 100, duration: seen ? 0.01 : 1.6, ease: 'power2.inOut',
  onUpdate: () => {
    loaderCount.textContent = String(Math.round(prog.v)).padStart(3, '0');
    loaderBar.style.width = `${prog.v}%`;
  },
  onComplete: () => {
    document.getElementById('loader').classList.add('is-done');
    document.body.classList.remove('is-loading');
    lenis.start();
    if (heroCtl) heroCtl.start();
    else gsap.from('.nav', { opacity: 0, duration: 0.8, clearProps: 'opacity' });
    // arrived with #section in the URL (e.g. services.html#vr): jump there
    const target = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) requestAnimationFrame(() => { ScrollTrigger.refresh(); lenis.scrollTo(target, { offset: -40, immediate: true }); });
  },
});


/* ================================================================== *
 * WORK: filters + floating live preview
 * ================================================================== */
const workList = document.getElementById('workList');
if (workList) {
const workItems = [...workList.querySelectorAll('.work__item')];
document.querySelectorAll('[data-filter]').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('[data-filter]').forEach((x) => x.classList.toggle('is-active', x === b));
    const f = b.dataset.filter;
    workItems.forEach((it) => {
      const show = f === 'all' || it.dataset.tags.split(' ').includes(f);
      it.classList.toggle('is-hidden', !show);
    });
    gsap.from(workItems.filter((it) => !it.classList.contains('is-hidden')), { y: 24, opacity: 0, duration: 0.6, stagger: 0.05, ease: 'power3.out' });
    ScrollTrigger.refresh();
    sound.blip(660);
  });
});

const PREVIEW_LABELS = { projection: 'Projection mapping · live', room: 'Immersive room · live', arch: 'Architecture viz · live', vfx: 'VFX sim · live', vr: 'VR world · live', model3d: '3D render · live', genai: 'Gen AI reel · live' };
let previewTween;
workItems.forEach((it) => {
  it.addEventListener('pointerenter', () => {
    preview.key = it.dataset.preview;
    previewLabel.textContent = PREVIEW_LABELS[preview.key] || 'Live preview';
    workList.classList.add('is-hovering');
    previewEl.classList.add('is-visible');
    previewLabel.classList.add('is-visible');
    previewTween?.kill();
    previewTween = gsap.to(preview, { scale: 1, duration: 0.6, ease: 'expo.out' });
    sound.blip(440 + workItems.indexOf(it) * 40);
  });
  it.addEventListener('click', () => (location.href = 'contact.html'));
});
workList.addEventListener('pointerleave', () => {
  workList.classList.remove('is-hovering');
  previewLabel.classList.remove('is-visible');
  previewTween?.kill();
  previewTween = gsap.to(preview, {
    scale: 0, duration: 0.35, ease: 'power2.in',
    onComplete: () => { previewEl.classList.remove('is-visible'); preview.key = null; },
  });
});
gsap.ticker.add(() => {
  if (!preview.key && preview.scale <= 0) return;
  const w = 380;
  const h = 260;
  const tx = Math.min(mouse.x + 40, window.innerWidth - w - 20);
  const ty = Math.max(20, Math.min(mouse.y - h / 2, window.innerHeight - h - 20));
  preview.x += (tx - preview.x) * 0.16;
  preview.y += (ty - preview.y) * 0.16;
  const rot = (tx - preview.x) * 0.02;
  previewEl.style.transform = `translate3d(${preview.x}px, ${preview.y}px, 0) scale(${preview.scale}) rotate(${rot}deg)`;
  previewLabel.style.transform = `translate3d(${preview.x + 14}px, ${preview.y + 14}px, 0)`;
});
const qFilter = new URLSearchParams(location.search).get('filter');
// run after the rest of this module has set up (the click handler uses `sound`)
if (qFilter) setTimeout(() => document.querySelector(`[data-filter="${CSS.escape(qFilter)}"]`)?.click(), 0);
}

/* ================================================================== *
 * Services rail + stage hints
 * ================================================================== */
const rail = document.getElementById('rail');
if (rail) {
  const railLinks = [...rail.querySelectorAll('a')];
  ScrollTrigger.create({ trigger: '.services', start: 'top 40%', end: 'bottom 60%', onToggle: (self) => rail.classList.toggle('is-visible', self.isActive) });
  document.querySelectorAll('.service').forEach((s, i) => {
    ScrollTrigger.create({
      trigger: s, start: 'top center', end: 'bottom center',
      onToggle: (self) => self.isActive && railLinks.forEach((a, j) => a.classList.toggle('is-active', j === i)),
    });
  });
}

document.querySelectorAll('.stage').forEach((stage) => {
  let timer;
  stage.addEventListener('pointerenter', () => (timer = setTimeout(() => stage.classList.add('is-used'), 2500)));
  stage.addEventListener('pointerleave', () => clearTimeout(timer));
  stage.addEventListener('pointerdown', () => stage.classList.add('is-used'));
});

/* ================================================================== *
 * Magnetic buttons
 * ================================================================== */
document.querySelectorAll('.magnetic, .modes button, .filters button').forEach((el) => {
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    gsap.to(el, { x: (e.clientX - r.left - r.width / 2) * 0.3, y: (e.clientY - r.top - r.height / 2) * 0.35, duration: 0.4, ease: 'power3.out' });
  });
  el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.4)' }));
});

/* ================================================================== *
 * Opt-in ambient sound (synthesised with WebAudio, off by default)
 * ================================================================== */
function createSound() {
  let ctx = null;
  let master;
  let filter;
  let on = false;
  const init = () => {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    filter.Q.value = 5;
    filter.connect(master);
    [55, 82.41, 110, 164.81, 220].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i % 2 ? 'sawtooth' : 'sine';
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 16;
      const g = ctx.createGain();
      g.gain.value = i % 2 ? 0.035 : 0.14;
      o.connect(g);
      g.connect(filter);
      o.start();
    });
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lg = ctx.createGain();
    lg.gain.value = 380;
    lfo.connect(lg);
    lg.connect(filter.frequency);
    lfo.start();
  };
  const tone = (freq, dur, type, vol) => {
    if (!on || !ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, ctx.currentTime);
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur + 0.05);
    return o;
  };
  return {
    toggle() {
      if (!ctx) init();
      on = !on;
      ctx.resume();
      master.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.4);
      return on;
    },
    blip(f) { tone(f, 0.25, 'sine', 0.05); },
    thump() {
      const o = tone(120, 0.6, 'sine', 0.25);
      o?.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.5);
    },
    follow(x) { if (on && filter) filter.frequency.setTargetAtTime(400 + x * 1400, ctx.currentTime, 0.3); },
  };
}
const sound = createSound();
const soundBtn = document.getElementById('soundToggle');
soundBtn.addEventListener('click', () => {
  const on = sound.toggle();
  soundBtn.classList.toggle('is-on', on);
  soundBtn.setAttribute('aria-pressed', String(on));
  soundBtn.querySelector('.sound__label').textContent = on ? 'Sound on' : 'Sound off';
});
window.addEventListener('pointermove', (e) => sound.follow(e.clientX / window.innerWidth));


/* ================================================================== *
 * Service components: stage modes, detail tabs, CTAs
 * ================================================================== */
document.querySelectorAll('.stage').forEach((stage) => {
  const view = views.find((v) => v.stage === stage);
  const buttons = [...stage.querySelectorAll('.modes [data-mode]')];
  if (!buttons.length) return;
  const toast = document.createElement('div');
  toast.className = 'stage__toast';
  stage.appendChild(toast);
  buttons.forEach((b) => {
    b.addEventListener('click', () => {
      buttons.forEach((x) => x.classList.toggle('is-active', x === b));
      view?.setMode?.(b.dataset.mode);
      stage.classList.add('is-used');
      toast.textContent = b.textContent;
      gsap.fromTo(toast, { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'power3.out', yoyo: true, repeat: 1, repeatDelay: 0.5 });
      sound.blip(520);
    });
  });
});

document.querySelectorAll('[data-tabs]').forEach((tabs) => {
  const btns = [...tabs.querySelectorAll('[role="tab"]')];
  const panels = [...tabs.querySelectorAll('.tabs__panel')];
  const ink = tabs.querySelector('.tabs__ink');
  const moveInk = (b) => {
    ink.style.width = `${b.offsetWidth - (b === btns[0] ? 12 : 24)}px`;
    ink.style.transform = `translateX(${b.offsetLeft + (b === btns[0] ? 0 : 12)}px)`;
  };
  const select = (i) => {
    btns.forEach((b, j) => {
      b.classList.toggle('is-active', i === j);
      b.setAttribute('aria-selected', String(i === j));
    });
    panels.forEach((p, j) => p.classList.toggle('is-active', i === j));
    moveInk(btns[i]);
  };
  btns.forEach((b, i) => {
    b.addEventListener('click', () => { select(i); sound.blip(600 + i * 80); });
    b.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const n = (i + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length;
        select(n);
        btns[n].focus();
      }
    });
  });
  requestAnimationFrame(() => moveInk(btns[0]));
  window.addEventListener('resize', () => moveInk(btns.find((b) => b.classList.contains('is-active'))));
});

// contact page: a service CTA links here as contact.html?service=..., so preselect it
const serviceSelect = document.querySelector('#contactForm select[name="service"]');
const qService = new URLSearchParams(location.search).get('service');
if (serviceSelect && qService) {
  const opt = [...serviceSelect.options].find((o) => o.text === qService);
  if (opt) serviceSelect.value = opt.value;
}

/* FAQ: one answer open at a time */
const faqItems = [...document.querySelectorAll('.faq__item')];
faqItems.forEach((d) => d.addEventListener('toggle', () => {
  if (d.open) faqItems.forEach((o) => { if (o !== d) o.open = false; });
}));

/* reveals for overview cards, why-us and FAQ rows */
[['.overview__grid', '.ov-card'], ['.explore', '.explore__card'], ['.svc-index', 'a'], ['.cta-band__inner', 'p, .btn'], ['.why', '.why__item'], ['.faq__list', '.faq__item'], ['.overview__copy', 'p']].forEach(([wrap, item]) => {
  const w = document.querySelector(wrap);
  if (!w) return;
  gsap.from(w.querySelectorAll(item), {
    y: 30, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.06,
    scrollTrigger: { trigger: w, start: 'top 82%' },
  });
});

/* ================================================================== *
 * HERO: discipline selector, auto-cycle, shockwave
 * ================================================================== */
function initHero() {
// index matches the sculpture shape; 0 was the old W mark and is skipped
const FORM_NAMES = ['', 'Projection Mapping', 'Visual Effects', 'Virtual Reality', '3D Animation', 'Gen AI Film', 'Architecture Viz', 'Immersive Room'];
// left-hand showcase: one slide per sculpture form
const SLIDES = [
  null,
  { title: ['Projection', '<em>Mapping.</em>'], desc: 'Facades, monuments and stages turned into moving screens, scanned and built to fit every surface.', cta: 'Explore projection mapping', href: 'services.html#projection-mapping' },
  { title: ['Visual', '<em>Effects.</em>'], desc: 'Fire, water, crowds and set extensions, simulated and composited for films, ads and live shows.', cta: 'Explore VFX', href: 'services.html#vfx' },
  { title: ['Virtual', '<em>Reality.</em>'], desc: 'Walk-in VR worlds, 360° films and AR experiences for any headset or phone.', cta: 'Explore virtual reality', href: 'services.html#vr' },
  { title: ['3D', '<em>Animation.</em>'], desc: 'Products, characters and explainers, modelled, animated and rendered in-house.', cta: 'Explore 3D animation', href: 'services.html#3d' },
  { title: ['Gen AI', '<em>Film.</em>'], desc: 'Human-directed generative films, from storyboard to final cut in days, not months.', cta: 'Explore Gen AI film', href: 'services.html#gen-ai-film' },
  { title: ['Architecture', '<em>Viz.</em>'], desc: 'Real-time walkthroughs and interactive masterplans that sell spaces before they are built.', cta: 'Explore architecture viz', href: 'services.html#architecture' },
  { title: ['Immersive', '<em>Rooms.</em>'], desc: '360° projection rooms that ripple, react and change as visitors move through them.', cta: 'Explore immersive rooms', href: 'services.html#immersive-room' },
];
const heroTitle = document.getElementById('heroTitle');
const heroDesc = document.getElementById('heroDesc');
const heroCta = document.getElementById('heroCta');
const heroCtaText = document.getElementById('heroCtaText');
const heroIdx = document.getElementById('heroIdx');
let slideTl;
let slideShown = 1;

// shrink the headline if a long word (e.g. "Architecture") would overflow
function fitHeroTitle() {
  heroTitle.style.fontSize = '';
  const lines = [...heroTitle.querySelectorAll('.split-inner')];
  const avail = heroTitle.clientWidth;
  const widest = Math.max(...lines.map((l) => l.offsetWidth));
  if (widest > avail) {
    const fs = parseFloat(getComputedStyle(heroTitle).fontSize);
    heroTitle.style.fontSize = `${Math.floor(fs * (avail / widest) * 0.98)}px`;
  }
}

function showSlide(i) {
  if (i === slideShown) return;
  slideShown = i;
  const s = SLIDES[i];
  slideTl?.kill();
  const oldInners = heroTitle.querySelectorAll('.split-inner');
  slideTl = gsap.timeline();
  slideTl
    .to(oldInners, { yPercent: -110, duration: 0.35, ease: 'power3.in', stagger: 0.04 })
    .to(heroDesc, { opacity: 0, y: -8, duration: 0.25, ease: 'power2.in' }, 0)
    .add(() => {
      heroTitle.innerHTML = s.title.map((l) => `<span class="split-line"><span class="split-inner" style="display:inline-block">${l}</span></span>`).join('');
      fitHeroTitle();
      heroDesc.innerHTML = s.desc;
      heroCtaText.textContent = s.cta;
      // services are on the home page too: stay on this page when the section is here
      const local = document.getElementById(s.href.split('#')[1]);
      heroCta.setAttribute('href', local ? `#${local.id}` : s.href);
      heroIdx.textContent = String(i).padStart(2, '0');
      gsap.fromTo(heroTitle.querySelectorAll('.split-inner'), { yPercent: 110 }, { yPercent: 0, duration: 0.9, ease: 'expo.out', stagger: 0.07 });
      gsap.fromTo(heroDesc, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', delay: 0.1 });
    });
}
window.addEventListener('resize', fitHeroTitle);
const formName = document.getElementById('formName');
const formBar = document.getElementById('formBar');
const discLinks = [...document.querySelectorAll('[data-shape]')];
const CYCLE = 4.2;
let cycleTimer;
let barTween;
let heroHovering = false;

function scramble(el, text) {
  const chars = '!<>-_\\/[]{}=+*^?#01';
  let frame = 0;
  const total = 18;
  cancelAnimationFrame(el._raf);
  const step = () => {
    el.textContent = text.split('').map((c, i) => (i < (frame / total) * text.length ? c : c === ' ' ? ' ' : chars[(Math.random() * chars.length) | 0])).join('');
    if (frame++ < total) el._raf = requestAnimationFrame(step);
  };
  step();
}

function setForm(i, fromUser) {
  hero.morph(i);
  showSlide(i);
  scramble(formName, FORM_NAMES[i]);
  discLinks.forEach((a) => a.classList.toggle('is-active', Number(a.dataset.shape) === i));
  barTween?.kill();
  gsap.set(formBar, { width: '0%' });
  if (!fromUser) barTween = gsap.to(formBar, { width: '100%', duration: CYCLE, ease: 'none' });
  sound.blip(220 + i * 55);
}

function startCycle() {
  clearInterval(cycleTimer);
  barTween?.kill();
  barTween = gsap.fromTo(formBar, { width: '0%' }, { width: '100%', duration: CYCLE, ease: 'none' });
  cycleTimer = setInterval(() => {
    const heroVisible = hero.el.getBoundingClientRect().bottom > 0;
    if (heroHovering || !heroVisible) return;
    setForm((hero.current() % 7) + 1); // 1..7, never the W
  }, CYCLE * 1000);
}

let lastPointerType = 'mouse';
window.addEventListener('pointerdown', (e) => (lastPointerType = e.pointerType), true);
if (matchMedia('(hover: none)').matches) {
  document.querySelector('.disciplines__hint').lastChild.textContent = 'Tap a service to see it in 3D · tap again to explore';
}
discLinks.forEach((a) => {
  a.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'touch') return;
    heroHovering = true;
    setForm(Number(a.dataset.shape), true);
  });
  // touch: first tap morphs, second tap scrolls to the section
  a.addEventListener('click', (e) => {
    if (lastPointerType !== 'touch' || a.classList.contains('is-active')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    setForm(Number(a.dataset.shape), true);
    clearInterval(cycleTimer);
    setTimeout(startCycle, 6000);
  }, true);
  a.addEventListener('focus', () => setForm(Number(a.dataset.shape), true));
});
document.getElementById('disciplines').addEventListener('pointerleave', () => {
  heroHovering = false;
  startCycle();
});

hero.el.addEventListener('pointerdown', () => {
  hero.shock();
  sound.thump();
});

return {
  start() {
    hero.intro();
    startCycle();
    const title = document.querySelector('.hero__title');
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.to(title._inners, { yPercent: 0, duration: 1.5, stagger: 0.12 })
      .from('.hero__eyebrow, .hero__count, .hero__lede, .hero__ctas, .disciplines', { y: 30, opacity: 0, duration: 1.2, stagger: 0.08, clearProps: 'transform' }, '-=1.1')
      .from('.nav', { opacity: 0, duration: 1, clearProps: 'opacity' }, '-=1.2');
  },
};
}

const heroCtl = hero ? initHero() : null;
