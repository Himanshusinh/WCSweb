/* ------------------------------------------------------------------ *
 * Browser-side behaviour for every page: the shared WebGL canvas and its
 * 3D views, smooth scroll, reveals, the hero showcase, work filters,
 * tabs, sound and so on.
 *
 * The page HTML is rendered by Next.js (good for SEO); this file only
 * adds motion and interaction on top. `initPage()` runs after each
 * navigation and returns a cleanup function that undoes everything it
 * set up, so client-side page changes don't leak listeners or GPU memory.
 * Things that live for the whole visit (renderer, smooth scroll, sound,
 * cursor) are created once in `shared()`.
 * ------------------------------------------------------------------ */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import { createHeroParticles } from '@/scenes/heroParticles';
import { createProjection } from '@/scenes/projection';
import { createVfx } from '@/scenes/vfx';
import { createVr } from '@/scenes/vr';
import { createModel3d } from '@/scenes/model3d';
import { createGenai } from '@/scenes/genai';
import { createArch } from '@/scenes/arch';
import { createRoom } from '@/scenes/room';
import type { SceneApi, SceneCtx, SceneFactory } from '@/scenes/types';
import { SITE } from '@/lib/site';

gsap.registerPlugin(ScrollTrigger);

type HeroScene = ReturnType<typeof createHeroParticles>;
type View = SceneApi & {
  name: string;
  el: HTMLElement;
  stage: HTMLElement | null;
  reveal: { v: number };
  pointer: THREE.Vector2;
  raw: THREE.Vector2;
  w: number;
  h: number;
};
type Sound = ReturnType<typeof createSound>;
export type PageOptions = { navigate: (href: string) => void };

const FACTORIES: Record<string, SceneFactory> = {
  hero: createHeroParticles,
  projection: createProjection,
  vfx: createVfx,
  vr: createVr,
  model3d: createModel3d,
  genai: createGenai,
  arch: createArch,
  room: createRoom,
};

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => Array.from(root.querySelectorAll<T>(sel));

/* ================================================================== *
 * Shared for the whole visit
 * ================================================================== */
type Shared = {
  renderer: THREE.WebGLRenderer;
  ctx: SceneCtx;
  lenis: Lenis;
  sound: Sound;
  mouse: { x: number; y: number };
  /** per-page frame work, swapped on each navigation */
  frame: ((t: number, dt: number) => void) | null;
};
let S: Shared | null = null;
let loaderDone = false;
let seenBefore: boolean | null = null;

function shared(): Shared {
  if (S) return S;
  const canvas = document.getElementById('gl') as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, window.innerWidth < 800 ? 1.5 : 1.75));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  renderer.setClearColor(0x000000, 0);
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  lenis.stop();

  const mouse = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  window.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });
  window.addEventListener('resize', () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    ScrollTrigger.refresh();
  });

  const sound = createSound();
  window.addEventListener('pointermove', (e) => sound.follow(e.clientX / window.innerWidth));

  // cursor dot
  const cursor = document.getElementById('cursor') as HTMLElement;
  const cur = { x: mouse.x, y: mouse.y };

  const clock = new THREE.Clock();
  S = { renderer, ctx: { renderer, envMap }, lenis, sound, mouse, frame: null };
  gsap.ticker.add((time) => {
    lenis.raf(time * 1000);
    const dt = Math.min(clock.getDelta(), 0.05);
    S?.frame?.(clock.elapsedTime, dt);
    cur.x += (mouse.x - cur.x) * 0.22;
    cur.y += (mouse.y - cur.y) * 0.22;
    cursor.style.transform = `translate3d(${cur.x}px, ${cur.y}px, 0)`;
  });
  gsap.ticker.lagSmoothing(0);
  return S;
}

/** Free a page's GPU resources (geometries, materials, textures), keeping the shared env map. */
function disposeView(v: View, keep: THREE.Texture) {
  v.dispose?.();
  const freeTex = (x: unknown) => {
    if (x instanceof THREE.Texture && x !== keep) x.dispose();
  };
  v.scene.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    mats.forEach((mat) => {
      Object.values(mat).forEach(freeTex);
      const u = (mat as THREE.ShaderMaterial).uniforms;
      if (u) Object.values(u).forEach((x) => freeTex(x.value));
      mat.dispose();
    });
  });
}

/* ================================================================== *
 * Per page
 * ================================================================== */
export function initPage({ navigate }: PageOptions): () => void {
  const sh = shared();
  const { renderer, lenis, sound, mouse } = sh;
  const ac = new AbortController();
  const on = <K extends keyof HTMLElementEventMap>(
    el: EventTarget | null | undefined, type: K | string, fn: (e: HTMLElementEventMap[K]) => void, capture = false
  ) => el?.addEventListener(type, fn as EventListener, { signal: ac.signal, capture });
  const timers = new Set<number>();
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  };
  const lenisOff: (() => void)[] = [];
  let alive = true;

  const nav = document.getElementById('nav') as HTMLElement;
  nav.classList.remove('is-open', 'is-hidden');

  /* ---------------- 3D views ---------------- */
  const reveals = new WeakMap<HTMLElement, { v: number }>();
  const views: View[] = $$('[data-scene]').map((el) => {
    const name = el.dataset.scene as string;
    const api = FACTORIES[name](sh.ctx, el);
    const stage = el.closest<HTMLElement>('.stage');
    const reveal = { v: stage ? 0 : 1 };
    if (stage) reveals.set(stage, reveal);
    return { ...api, name, el, stage, reveal, pointer: new THREE.Vector2(), raw: new THREE.Vector2(), w: 0, h: 0 };
  });
  const byName: Record<string, View> = Object.fromEntries(views.map((v) => [v.name, v]));
  const hero = byName.hero as (View & HeroScene) | undefined;
  views.forEach((v) => renderer.compile(v.scene, v.camera));

  // the work page has no service stages, so its hover previews create their scenes on first use
  const previewEl = document.getElementById('workPreview');
  const previewLabel = document.getElementById('workPreviewLabel');
  const preview: { key: string | null; scale: number; x: number; y: number } = { key: null, scale: 0, x: 0, y: 0 };
  const previewViews: View[] = [];
  function previewView(key: string) {
    if (!byName[key] && FACTORIES[key]) {
      const el = $('[data-preview-view]') as HTMLElement;
      const v: View = { ...FACTORIES[key](sh.ctx, el), name: key, el, stage: null, reveal: { v: 1 }, pointer: new THREE.Vector2(), raw: new THREE.Vector2(), w: 0, h: 0 };
      byName[key] = v;
      previewViews.push(v);
    }
    return byName[key];
  }

  const canvas = renderer.domElement;
  sh.frame = (t, dt) => {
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
      const follow = hover || v.name === 'hero';
      const tx = follow ? THREE.MathUtils.clamp(v.raw.x, -1.2, 1.2) : 0;
      const ty = follow ? THREE.MathUtils.clamp(v.raw.y, -1.2, 1.2) : 0;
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
    if (previewEl && preview.key && preview.scale > 0.02) {
      const v = previewView(preview.key);
      const r = previewEl.getBoundingClientRect();
      if (v && r.width > 2) {
        v.camera.aspect = r.width / r.height;
        v.camera.updateProjectionMatrix();
        v.resize?.(r.width, r.height);
        const local = new THREE.Vector2(((mouse.x - r.left) / r.width) * 2 - 1, -((mouse.y - r.top) / r.height) * 2 + 1).clampLength(0, 1);
        v.update({ t, dt, pointer: local.clone().multiplyScalar(0.5), raw: local, hover: false, scroll: 0, rect: r });
        const y = vh - r.bottom;
        renderer.setViewport(r.left, y, r.width, r.height);
        renderer.setScissor(r.left, y, r.width, r.height);
        renderer.render(v.scene, v.camera);
      }
    }

    // move the preview card towards the cursor
    if (previewEl && previewLabel && (preview.key || preview.scale > 0)) {
      const w = 380;
      const h = 260;
      const tx = Math.min(mouse.x + 40, window.innerWidth - w - 20);
      const ty = Math.max(20, Math.min(mouse.y - h / 2, window.innerHeight - h - 20));
      preview.x += (tx - preview.x) * 0.16;
      preview.y += (ty - preview.y) * 0.16;
      const rot = (tx - preview.x) * 0.02;
      previewEl.style.transform = `translate3d(${preview.x}px, ${preview.y}px, 0) scale(${preview.scale}) rotate(${rot}deg)`;
      previewLabel.style.transform = `translate3d(${preview.x + 14}px, ${preview.y + 14}px, 0)`;
    }
  };

  /* everything animated by GSAP for this page is collected here and reverted on cleanup */
  let heroStart: (() => void) | null = null;
  const gctx = gsap.context(() => {
    /* ---------------- in-page anchors ---------------- */
    on(document, 'click', (e: Event) => {
      const a = (e.target as Element).closest?.('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute('href') as string;
      const target = id === '#top' || id === '#' ? 0 : document.getElementById(id.slice(1));
      if (target === null) return;
      e.preventDefault();
      nav.classList.remove('is-open');
      lenis.scrollTo(target, { offset: -40, duration: 1.6 });
    });

    /* ---------------- nav ---------------- */
    let lastY = 0;
    lenisOff.push(lenis.on('scroll', ({ scroll }: { scroll: number }) => {
      nav.classList.toggle('is-scrolled', scroll > 40);
      nav.classList.toggle('is-hidden', scroll > lastY && scroll > 600 && !nav.classList.contains('is-open'));
      lastY = scroll;
    }));
    on(document.getElementById('burger'), 'click', () => nav.classList.toggle('is-open'));
    // close the mobile menu when a page link is used
    $$('.nav__links a, .nav .btn--pill').forEach((a) => on(a, 'click', () => nav.classList.remove('is-open')));

    /* ---------------- cursor ---------------- */
    const cursor = document.getElementById('cursor') as HTMLElement;
    cursor.classList.remove('is-hover');
    $$('[data-cursor="hover"]').forEach((el) => {
      on(el, 'pointerenter', () => cursor.classList.add('is-hover'));
      on(el, 'pointerleave', () => cursor.classList.remove('is-hover'));
    });

    /* ---------------- split headings into masked lines ---------------- */
    const splitLines = (el: HTMLElement) => {
      if (el.querySelector('.line')) {
        $$('.line', el).forEach((l) => {
          l.classList.add('split-line');
          l.innerHTML = `<span class="split-inner" style="display:inline-block">${l.innerHTML}</span>`;
        });
      } else {
        el.innerHTML = el.innerHTML.split(/<br\s*\/?>/i)
          .map((p) => `<span class="split-line"><span class="split-inner" style="display:inline-block">${p.trim()}</span></span>`).join('');
      }
      return $$('.split-inner', el);
    };
    let heroInners: HTMLElement[] = [];
    $$('[data-split]').forEach((el) => {
      // already split (e.g. React re-ran this effect on the same DOM): reuse the lines
      const inners = el.dataset.splitDone ? $$('.split-inner', el) : splitLines(el);
      el.dataset.splitDone = '1';
      if (el.classList.contains('hero__title')) {
        gsap.set(inners, { yPercent: 110 });
        heroInners = inners;
        return;
      }
      gsap.from(inners, { yPercent: 110, duration: 1.2, ease: 'expo.out', stagger: 0.09, scrollTrigger: { trigger: el, start: 'top 85%' } });
    });

    /* ---------------- reveals ---------------- */
    $$('.service').forEach((s) => {
      gsap.from(s.querySelectorAll('.service__num, .service__title, .service__kicker, .service__desc, .specs > div, .tabs, .service__cta'), {
        y: 40, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.06, scrollTrigger: { trigger: s, start: 'top 70%' },
      });
      const stage = $('.stage', s);
      const rv = stage && reveals.get(stage);
      if (!stage || !rv) return;
      gsap.set(stage, { clipPath: 'inset(12% 12% 12% 12% round 22px)' });
      gsap.to(rv, {
        v: 1, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: s, start: 'top 80%' },
        onUpdate: () => {
          const i = ((1 - rv.v) * 12).toFixed(2);
          stage.style.clipPath = rv.v > 0.999 ? 'none' : `inset(${i}% ${i}% ${i}% ${i}% round 22px)`;
        },
      });
    });
    $$('.section-lede, .studio__copy p, .rental, .step, .clients .eyebrow, .form, .contact__info > *').forEach((el) => {
      gsap.from(el, { y: 50, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
    });
    $$('[data-count]').forEach((el) => {
      const o = { v: 0 };
      gsap.to(o, {
        v: Number(el.dataset.count), duration: 2, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 85%' },
        onUpdate: () => { el.textContent = String(Math.round(o.v)); },
      });
    });
    gsap.to('.footer__big', { yPercent: -20, scrollTrigger: { trigger: '.footer', start: 'top bottom', end: 'bottom bottom', scrub: true } });
    ([
      ['.overview__grid', '.ov-card'], ['.explore', '.explore__card'], ['.svc-index', 'a'], ['.cta-band__inner', 'p, .btn'],
      ['.why', '.why__item'], ['.faq__list', '.faq__item'], ['.overview__copy', 'p'],
    ] as const).forEach(([wrap, item]) => {
      const w = $(wrap);
      if (!w) return;
      gsap.from(w.querySelectorAll(item), { y: 30, opacity: 0, duration: 0.9, ease: 'power3.out', stagger: 0.06, scrollTrigger: { trigger: w, start: 'top 82%' } });
    });

    /* ---------------- Gen AI prompt typer ---------------- */
    const promptEl = document.getElementById('prompt');
    if (promptEl) typeLoop(promptEl, () => alive, later);

    /* ---------------- contact form → mail client ---------------- */
    on(document.getElementById('contactForm'), 'submit', (e: Event) => {
      e.preventDefault();
      const f = new FormData(e.target as HTMLFormElement);
      const subject = `New project: ${f.get('service')} (${f.get('name')})`;
      const body = `Name: ${f.get('name')}\nEmail: ${f.get('email')}\nPhone: ${f.get('phone') || '-'}\nInterested in: ${f.get('service')}\n\n${f.get('message')}`;
      window.location.href = `mailto:${SITE.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    });
    // a service CTA links here as /contact?service=..., so preselect it
    const serviceSelect = $<HTMLSelectElement>('#contactForm select[name="service"]');
    const qService = new URLSearchParams(location.search).get('service');
    if (serviceSelect && qService) {
      const opt = Array.from(serviceSelect.options).find((o) => o.text === qService);
      if (opt) serviceSelect.value = opt.value;
    }
    const year = document.getElementById('year');
    if (year) year.textContent = String(new Date().getFullYear());

    /* ---------------- work: filters + floating live preview ---------------- */
    const workList = document.getElementById('workList');
    if (workList && previewEl && previewLabel) {
      const items = $$('.work__item', workList);
      const filters = $$('[data-filter]');
      const applyFilter = (b: HTMLElement, quiet = false) => {
        filters.forEach((x) => x.classList.toggle('is-active', x === b));
        const f = b.dataset.filter as string;
        items.forEach((it) => it.classList.toggle('is-hidden', !(f === 'all' || (it.dataset.tags ?? '').split(' ').includes(f))));
        gsap.from(items.filter((it) => !it.classList.contains('is-hidden')), { y: 24, opacity: 0, duration: 0.6, stagger: 0.05, ease: 'power3.out' });
        ScrollTrigger.refresh();
        if (!quiet) sound.blip(660);
      };
      filters.forEach((b) => on(b, 'click', () => applyFilter(b)));
      const qFilter = new URLSearchParams(location.search).get('filter');
      const qBtn = qFilter && filters.find((b) => b.dataset.filter === qFilter);
      if (qBtn) applyFilter(qBtn, true);

      const LABELS: Record<string, string> = { projection: 'Projection mapping · live', room: 'Immersive room · live', arch: 'Architecture viz · live', vfx: 'VFX sim · live', vr: 'VR world · live', model3d: '3D render · live', genai: 'Gen AI reel · live' };
      let previewTween: gsap.core.Tween | undefined;
      items.forEach((it, i) => {
        on(it, 'pointerenter', () => {
          preview.key = it.dataset.preview ?? null;
          previewLabel.textContent = (preview.key && LABELS[preview.key]) || 'Live preview';
          workList.classList.add('is-hovering');
          previewEl.classList.add('is-visible');
          previewLabel.classList.add('is-visible');
          previewTween?.kill();
          previewTween = gsap.to(preview, { scale: 1, duration: 0.6, ease: 'expo.out' });
          sound.blip(440 + i * 40);
        });
        on(it, 'click', () => navigate('/contact'));
      });
      on(workList, 'pointerleave', () => {
        workList.classList.remove('is-hovering');
        previewLabel.classList.remove('is-visible');
        previewTween?.kill();
        previewTween = gsap.to(preview, {
          scale: 0, duration: 0.35, ease: 'power2.in',
          onComplete: () => { previewEl.classList.remove('is-visible'); preview.key = null; },
        });
      });
    }

    /* ---------------- services rail + stage hints ---------------- */
    const rail = document.getElementById('rail');
    if (rail) {
      const railLinks = $$('a', rail);
      ScrollTrigger.create({ trigger: '.services', start: 'top 40%', end: 'bottom 60%', onToggle: (self) => rail.classList.toggle('is-visible', self.isActive) });
      $$('.service').forEach((s, i) => {
        ScrollTrigger.create({
          trigger: s, start: 'top center', end: 'bottom center',
          onToggle: (self) => { if (self.isActive) railLinks.forEach((a, j) => a.classList.toggle('is-active', j === i)); },
        });
      });
    }
    $$('.stage').forEach((stage) => {
      let timer = 0;
      on(stage, 'pointerenter', () => { timer = later(() => stage.classList.add('is-used'), 2500); });
      on(stage, 'pointerleave', () => clearTimeout(timer));
      on(stage, 'pointerdown', () => stage.classList.add('is-used'));
    });

    /* ---------------- stage mode buttons ---------------- */
    $$('.stage').forEach((stage) => {
      const view = views.find((v) => v.stage === stage);
      const buttons = $$('.modes [data-mode]', stage);
      if (!buttons.length) return;
      const toast = document.createElement('div');
      toast.className = 'stage__toast';
      stage.appendChild(toast);
      buttons.forEach((b) => on(b, 'click', () => {
        buttons.forEach((x) => x.classList.toggle('is-active', x === b));
        view?.setMode?.(b.dataset.mode as string);
        stage.classList.add('is-used');
        toast.textContent = b.textContent;
        gsap.fromTo(toast, { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'power3.out', yoyo: true, repeat: 1, repeatDelay: 0.5 });
        sound.blip(520);
      }));
    });

    /* ---------------- stages with data-cycle: step through modes until the visitor picks one ---------------- */
    $$('.modes[data-cycle]').forEach((modes) => {
      const stage = modes.closest<HTMLElement>('.stage');
      if (!stage) return;
      const view = views.find((v) => v.stage === stage);
      const buttons = $$('[data-mode]', modes);
      const every = (parseFloat(modes.dataset.cycle || '') || 7) * 1000;
      let visible = false;
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.3 });
      io.observe(stage);
      ac.signal.addEventListener('abort', () => io.disconnect());
      const step = () => {
        if (!alive) return;
        if (visible && !stage.classList.contains('is-used') && !document.hidden) {
          const i = buttons.findIndex((b) => b.classList.contains('is-active'));
          const next = buttons[(i + 1) % buttons.length];
          buttons.forEach((x) => x.classList.toggle('is-active', x === next));
          view?.setMode?.(next.dataset.mode as string);
        }
        later(step, every);
      };
      later(step, every);
    });

    /* ---------------- detail tabs ---------------- */
    $$('[data-tabs]').forEach((tabs) => {
      const btns = $$('[role="tab"]', tabs);
      const panels = $$('.tabs__panel', tabs);
      const ink = $('.tabs__ink', tabs);
      const moveInk = (b?: HTMLElement) => {
        if (!ink || !b) return;
        ink.style.width = `${b.offsetWidth - (b === btns[0] ? 12 : 24)}px`;
        ink.style.transform = `translateX(${b.offsetLeft + (b === btns[0] ? 0 : 12)}px)`;
      };
      const select = (i: number) => {
        btns.forEach((b, j) => {
          b.classList.toggle('is-active', i === j);
          b.setAttribute('aria-selected', String(i === j));
        });
        panels.forEach((p, j) => p.classList.toggle('is-active', i === j));
        moveInk(btns[i]);
      };
      btns.forEach((b, i) => {
        on(b, 'click', () => { select(i); sound.blip(600 + i * 80); });
        on(b, 'keydown', (e: Event) => {
          const k = (e as KeyboardEvent).key;
          if (k === 'ArrowRight' || k === 'ArrowLeft') {
            const n = (i + (k === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length;
            select(n);
            btns[n].focus();
          }
        });
      });
      requestAnimationFrame(() => moveInk(btns[0]));
      on(window, 'resize', () => moveInk(btns.find((b) => b.classList.contains('is-active'))));
    });

    /* ---------------- FAQ: one answer open at a time ---------------- */
    const faqItems = $$<HTMLDetailsElement>('.faq__item');
    faqItems.forEach((d) => on(d, 'toggle', () => {
      if (d.open) faqItems.forEach((o) => { if (o !== d) o.open = false; });
    }));

    /* ---------------- magnetic buttons ---------------- */
    $$('.magnetic, .modes button, .filters button').forEach((el) => {
      on(el, 'pointermove', (e: Event) => {
        const pe = e as PointerEvent;
        const r = el.getBoundingClientRect();
        gsap.to(el, { x: (pe.clientX - r.left - r.width / 2) * 0.3, y: (pe.clientY - r.top - r.height / 2) * 0.35, duration: 0.4, ease: 'power3.out' });
      });
      on(el, 'pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.4)' }));
    });

    /* ---------------- sound toggle (button lives in the nav) ---------------- */
    const soundBtn = document.getElementById('soundToggle');
    on(soundBtn, 'click', () => {
      const isOn = sound.toggle();
      soundBtn?.classList.toggle('is-on', isOn);
      soundBtn?.setAttribute('aria-pressed', String(isOn));
      const label = soundBtn && $('.sound__label', soundBtn);
      if (label) label.textContent = isOn ? 'Sound on' : 'Sound off';
    });

    /* ---------------- hero ---------------- */
    if (hero) heroStart = initHero(hero, heroInners, { on, later, sound, alive: () => alive });
  });

  /* ---------------- first load: loader; later pages: quick fade ---------------- */
  const start = () => {
    document.body.classList.remove('is-loading');
    lenis.start();
    const hash = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
    lenis.scrollTo(hash ?? 0, { offset: hash ? -40 : 0, immediate: true, force: true });
    requestAnimationFrame(() => ScrollTrigger.refresh());
    gctx.add(() => {
      if (heroStart) heroStart();
      else gsap.from('main', { opacity: 0, y: 16, duration: 0.6, ease: 'power3.out', clearProps: 'all' });
    });
  };

  if (loaderDone) {
    start();
  } else {
    if (seenBefore === null) {
      try {
        seenBefore = sessionStorage.getItem('wc-seen') === '1';
        sessionStorage.setItem('wc-seen', '1');
      } catch {
        seenBefore = false;
      }
    }
    document.body.classList.toggle('is-quick', seenBefore);
    const loaderCount = document.getElementById('loaderCount') as HTMLElement;
    const loaderBar = document.getElementById('loaderBar') as HTMLElement;
    const prog = { v: 0 };
    gctx.add(() => gsap.to(prog, {
      v: 100, duration: seenBefore ? 0.01 : 1.6, ease: 'power2.inOut',
      onUpdate: () => {
        loaderCount.textContent = String(Math.round(prog.v)).padStart(3, '0');
        loaderBar.style.width = `${prog.v}%`;
      },
      onComplete: () => {
        loaderDone = true;
        document.getElementById('loader')?.classList.add('is-done');
        start();
      },
    }));
  }

  /* ---------------- cleanup before the next page ---------------- */
  return () => {
    alive = false;
    ac.abort();
    timers.forEach((id) => clearTimeout(id));
    lenisOff.forEach((off) => off());
    gctx.revert();
    sh.frame = null;
    [...views, ...previewViews].forEach((v) => disposeView(v, sh.ctx.envMap));
    renderer.setScissorTest(false);
    renderer.clear();
  };
}

/* ================================================================== *
 * Hero: discipline selector, auto-cycle, shockwave
 * ================================================================== */
type Helpers = {
  alive: () => boolean;
  on: (el: EventTarget | null | undefined, type: string, fn: (e: Event) => void, capture?: boolean) => void;
  later: (fn: () => void, ms: number) => number;
  sound: Sound;
};

// index matches the sculpture shape; 0 was the old W mark and is skipped
const FORM_NAMES = ['', 'Projection Mapping', 'Visual Effects', 'Virtual Reality', '3D Animation', 'Gen AI Film', 'Architecture Viz', 'Immersive Room'];
type Slide = { title: [string, string]; desc: string; cta: string; id: string };
const SLIDES: (Slide | null)[] = [
  null,
  { title: ['Projection', '<em>Mapping.</em>'], desc: 'Facades, monuments and stages turned into moving screens, scanned and built to fit every surface.', cta: 'Explore projection mapping', id: 'projection-mapping' },
  { title: ['Visual', '<em>Effects.</em>'], desc: 'Fire, water, crowds and set extensions, simulated and composited for films, ads and live shows.', cta: 'Explore VFX', id: 'vfx' },
  { title: ['Virtual', '<em>Reality.</em>'], desc: 'Walk-in VR worlds, 360° films and AR experiences for any headset or phone.', cta: 'Explore virtual reality', id: 'vr' },
  { title: ['3D', '<em>Animation.</em>'], desc: 'Products, characters and explainers, modelled, animated and rendered in-house.', cta: 'Explore 3D animation', id: '3d' },
  { title: ['Gen AI', '<em>Film.</em>'], desc: 'Human-directed generative films, from storyboard to final cut in days, not months.', cta: 'Explore Gen AI film', id: 'gen-ai-film' },
  { title: ['Architecture', '<em>Viz.</em>'], desc: 'Real-time walkthroughs and interactive masterplans that sell spaces before they are built.', cta: 'Explore architecture viz', id: 'architecture' },
  { title: ['Immersive', '<em>Rooms.</em>'], desc: '360° projection rooms that ripple, react and change as visitors move through them.', cta: 'Explore immersive rooms', id: 'immersive-room' },
];
const CYCLE = 4.2;

function initHero(hero: View & HeroScene, titleInners: HTMLElement[], { on, later, sound, alive }: Helpers) {
  const heroTitle = document.getElementById('heroTitle') as HTMLElement;
  const heroDesc = document.getElementById('heroDesc') as HTMLElement;
  const heroCta = document.getElementById('heroCta') as HTMLAnchorElement;
  const heroCtaText = document.getElementById('heroCtaText') as HTMLElement;
  const heroIdx = document.getElementById('heroIdx') as HTMLElement;
  const formName = document.getElementById('formName') as HTMLElement;
  const formBar = document.getElementById('formBar') as HTMLElement;
  const discLinks = $$<HTMLAnchorElement>('[data-shape]');
  let slideTl: gsap.core.Timeline | undefined;
  let slideShown = 1;
  let cycleTimer = 0;
  let barTween: gsap.core.Tween | undefined;
  let heroHovering = false;
  let scrambleRaf = 0;

  // shrink the headline if a long word (e.g. "Architecture") would overflow
  const fitHeroTitle = () => {
    heroTitle.style.fontSize = '';
    const lines = $$('.split-inner', heroTitle);
    const avail = heroTitle.clientWidth;
    const widest = Math.max(...lines.map((l) => l.offsetWidth));
    if (widest > avail) {
      const fs = parseFloat(getComputedStyle(heroTitle).fontSize);
      heroTitle.style.fontSize = `${Math.floor(fs * (avail / widest) * 0.98)}px`;
    }
  };
  on(window, 'resize', fitHeroTitle);

  const showSlide = (i: number) => {
    const s = SLIDES[i];
    if (i === slideShown || !s) return;
    slideShown = i;
    slideTl?.kill();
    slideTl = gsap.timeline()
      .to($$('.split-inner', heroTitle), { yPercent: -110, duration: 0.35, ease: 'power3.in', stagger: 0.04 })
      .to(heroDesc, { opacity: 0, y: -8, duration: 0.25, ease: 'power2.in' }, 0)
      .add(() => {
        heroTitle.innerHTML = s.title.map((l) => `<span class="split-line"><span class="split-inner" style="display:inline-block">${l}</span></span>`).join('');
        fitHeroTitle();
        heroDesc.textContent = s.desc;
        heroCtaText.textContent = s.cta;
        heroCta.setAttribute('href', `#${s.id}`);
        heroIdx.textContent = String(i).padStart(2, '0');
        gsap.fromTo($$('.split-inner', heroTitle), { yPercent: 110 }, { yPercent: 0, duration: 0.9, ease: 'expo.out', stagger: 0.07 });
        gsap.fromTo(heroDesc, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', delay: 0.1 });
      });
  };

  const scramble = (el: HTMLElement, text: string) => {
    const chars = '!<>-_\\/[]{}=+*^?#01';
    let frame = 0;
    const total = 18;
    cancelAnimationFrame(scrambleRaf);
    const step = () => {
      el.textContent = text.split('').map((c, i) => (i < (frame / total) * text.length ? c : c === ' ' ? ' ' : chars[(Math.random() * chars.length) | 0])).join('');
      if (frame++ < total) scrambleRaf = requestAnimationFrame(step);
    };
    step();
  };

  const setForm = (i: number, fromUser = false) => {
    hero.morph(i);
    showSlide(i);
    scramble(formName, FORM_NAMES[i]);
    discLinks.forEach((a) => a.classList.toggle('is-active', Number(a.dataset.shape) === i));
    barTween?.kill();
    gsap.set(formBar, { width: '0%' });
    if (!fromUser) barTween = gsap.to(formBar, { width: '100%', duration: CYCLE, ease: 'none' });
    sound.blip(220 + i * 55);
  };

  const startCycle = () => {
    clearInterval(cycleTimer);
    barTween?.kill();
    barTween = gsap.fromTo(formBar, { width: '0%' }, { width: '100%', duration: CYCLE, ease: 'none' });
    cycleTimer = window.setInterval(() => {
      if (!alive()) return clearInterval(cycleTimer); // page was cleaned up
      if (heroHovering || hero.el.getBoundingClientRect().bottom <= 0) return;
      setForm((hero.current() % 7) + 1); // 1..7, never the W
    }, CYCLE * 1000);
  };

  let lastPointerType = 'mouse';
  on(window, 'pointerdown', (e) => { lastPointerType = (e as PointerEvent).pointerType; }, true);
  if (matchMedia('(hover: none)').matches) {
    const hint = $('.disciplines__hint');
    if (hint?.lastChild) hint.lastChild.textContent = 'Tap a service to see it in 3D · tap again to explore';
  }
  discLinks.forEach((a) => {
    on(a, 'pointerenter', (e) => {
      if ((e as PointerEvent).pointerType === 'touch') return;
      heroHovering = true;
      setForm(Number(a.dataset.shape), true);
    });
    // touch: first tap morphs, second tap scrolls to the section
    on(a, 'click', (e) => {
      if (lastPointerType !== 'touch' || a.classList.contains('is-active')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setForm(Number(a.dataset.shape), true);
      clearInterval(cycleTimer);
      later(startCycle, 6000);
    }, true);
    on(a, 'focus', () => setForm(Number(a.dataset.shape), true));
  });
  on(document.getElementById('disciplines'), 'pointerleave', () => {
    heroHovering = false;
    startCycle();
  });
  on(hero.el, 'pointerdown', () => {
    hero.shock();
    sound.thump();
  });

  return () => {
    hero.intro();
    startCycle();
    gsap.timeline({ defaults: { ease: 'expo.out' } })
      .to(titleInners, { yPercent: 0, duration: 1.5, stagger: 0.12 })
      .from('.hero__eyebrow, .hero__count, .hero__lede, .hero__ctas, .disciplines', { y: 30, opacity: 0, duration: 1.2, stagger: 0.08, clearProps: 'transform' }, '-=1.1')
      .from('.nav', { opacity: 0, duration: 1, clearProps: 'opacity' }, '-=1.2');
  };
}

/* ================================================================== *
 * Gen AI prompt typer
 * ================================================================== */
const PROMPTS = [
  'a lion made of stardust walking through an old stone city at dawn, anamorphic',
  'drone shot over a neon township, monsoon rain, cinematic 35mm',
  'a museum statue slowly turning to look at the visitor, volumetric light',
  'paper-cut tiger leaping across a festival skyline, fireworks, 24fps',
  'a glass tower growing out of the desert, golden hour, tilt-shift',
];
async function typeLoop(el: HTMLElement, alive: () => boolean, later: Helpers['later']) {
  const wait = (ms: number) => new Promise<void>((r) => later(r, ms));
  for (let i = 0; alive(); i++) {
    const p = PROMPTS[i % PROMPTS.length];
    for (let c = 0; c <= p.length && alive(); c++) {
      el.textContent = p.slice(0, c);
      await wait(28 + Math.random() * 40);
    }
    await wait(3200);
    for (let c = p.length; c >= 0 && alive(); c -= 3) {
      el.textContent = p.slice(0, c);
      await wait(12);
    }
    await wait(300);
  }
}

/* ================================================================== *
 * Opt-in ambient sound (synthesised with WebAudio, off by default)
 * ================================================================== */
function createSound() {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let filter: BiquadFilterNode | null = null;
  let isOn = false;
  const init = () => {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const c = new AC();
    ctx = c;
    master = c.createGain();
    master.gain.value = 0;
    master.connect(c.destination);
    const f = c.createBiquadFilter();
    filter = f;
    f.type = 'lowpass';
    f.frequency.value = 700;
    f.Q.value = 5;
    f.connect(master);
    [55, 82.41, 110, 164.81, 220].forEach((hz, i) => {
      const o = c.createOscillator();
      o.type = i % 2 ? 'sawtooth' : 'sine';
      o.frequency.value = hz;
      o.detune.value = (Math.random() - 0.5) * 16;
      const g = c.createGain();
      g.gain.value = i % 2 ? 0.035 : 0.14;
      o.connect(g);
      g.connect(f);
      o.start();
    });
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.06;
    const lg = c.createGain();
    lg.gain.value = 380;
    lfo.connect(lg);
    lg.connect(f.frequency);
    lfo.start();
  };
  const tone = (freq: number, dur: number, type: OscillatorType, vol: number) => {
    if (!isOn || !ctx) return;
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
      isOn = !isOn;
      ctx?.resume();
      if (ctx && master) master.gain.setTargetAtTime(isOn ? 0.5 : 0, ctx.currentTime, 0.4);
      return isOn;
    },
    blip(f: number) { tone(f, 0.25, 'sine', 0.05); },
    thump() {
      const o = tone(120, 0.6, 'sine', 0.25);
      if (o && ctx) o.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.5);
    },
    follow(x: number) { if (isOn && filter && ctx) filter.frequency.setTargetAtTime(400 + x * 1400, ctx.currentTime, 0.3); },
  };
}
