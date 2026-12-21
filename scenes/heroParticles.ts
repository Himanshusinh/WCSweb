import * as THREE from 'three';
import type { Frame, SceneCtx } from './types';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import gsap from 'gsap';
import { snoise, helpers } from '@/lib/glsl';

/* ------------------------------------------------------------------ *
 * Hero: a particle sculpture that morphs between the studio's mark and
 * a form for each discipline. Clicking sends a shockwave.
 * ------------------------------------------------------------------ */

const rand = Math.random;

function sampleGeometry(geo: THREE.BufferGeometry, n: number) {
  const mesh = new THREE.Mesh(geo);
  const sampler = new MeshSurfaceSampler(mesh).build();
  const out = new Float32Array(n * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    sampler.sample(v);
    out.set([v.x, v.y, v.z], i * 3);
  }
  return out;
}

function merge(list: THREE.BufferGeometry[]) {
  return mergeGeometries(list.map((g) => {
    const ng = g.index ? g.toNonIndexed() : g;
    ['uv', 'uv1', 'uv2'].forEach((a) => ng.deleteAttribute(a));
    return ng;
  }));
}

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// --- shape generators: each returns N xyz points, roughly 5 wide x 3.4 tall ---
const shapes: Record<string, (n: number) => Float32Array> = {
  mark(n: number) {
    // the WildChild "W" drawn on a canvas, then sampled
    const W = 520;
    const H = 380;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d')!;
    g.strokeStyle = '#fff';
    g.lineWidth = 58;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(50, 60);
    g.lineTo(150, 320);
    g.lineTo(260, 120);
    g.lineTo(370, 320);
    g.lineTo(470, 60);
    g.stroke();
    const data = g.getImageData(0, 0, W, H).data;
    const px: number[] = [];
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (data[(y * W + x) * 4 + 3] > 128) px.push(x, y);
    const out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const k = Math.floor(rand() * (px.length / 2)) * 2;
      out[i * 3] = ((px[k] + rand() * 2) / W - 0.5) * 5.4;
      out[i * 3 + 1] = -((px[k + 1] + rand() * 2) / H - 0.5) * 3.95;
      out[i * 3 + 2] = (rand() - 0.5) * 0.7;
    }
    return out;
  },

  projection(n: number) {
    const parts: THREE.BufferGeometry[] = [];
    const box = (w: number, h: number, d: number, x: number, y: number, z: number) => parts.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
    box(5.2, 0.16, 1.4, 0, -1.55, 0.2);
    box(4.8, 0.16, 1.1, 0, -1.4, 0.1);
    box(4.4, 2.0, 0.5, 0, -0.35, -0.35);
    for (let i = 0; i < 6; i++) parts.push(new THREE.CylinderGeometry(0.13, 0.15, 1.9, 16).translate(-1.95 + i * 0.78, -0.4, 0.25));
    box(4.9, 0.32, 1.0, 0, 0.72, 0);
    const tri = new THREE.Shape();
    tri.moveTo(-2.5, 0);
    tri.lineTo(2.5, 0);
    tri.lineTo(0, 0.95);
    tri.closePath();
    parts.push(new THREE.ExtrudeGeometry(tri, { depth: 0.8, bevelEnabled: false }).translate(0, 0.88, -0.4));
    return sampleGeometry(merge(parts), n);
  },

  vfx(n: number) {
    const out = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const y = Math.pow(rand(), 0.75);
      const tongue = 1 + 0.35 * Math.sin(y * 9 + i * 0.001);
      const rmax = 1.15 * Math.pow(1 - y, 0.85) * Math.min(1, y * 6 + 0.25) * tongue;
      const r = rmax * Math.sqrt(rand());
      const a = rand() * Math.PI * 2 + y * 4;
      out[i * 3] = Math.cos(a) * r;
      out[i * 3 + 1] = y * 3.6 - 1.7;
      out[i * 3 + 2] = Math.sin(a) * r;
    }
    return out;
  },

  vr(n: number) {
    const body = new THREE.ExtrudeGeometry(roundedRect(3.2, 1.65, 0.6), { depth: 0.9, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 4, curveSegments: 16 });
    body.center();
    const lens1 = new THREE.TorusGeometry(0.42, 0.06, 8, 40).translate(-0.75, 0, 0.6);
    const lens2 = new THREE.TorusGeometry(0.42, 0.06, 8, 40).translate(0.75, 0, 0.6);
    const strap = new THREE.TorusGeometry(1.5, 0.12, 10, 48, Math.PI).rotateX(-Math.PI / 2).scale(1.15, 1, 0.8);
    return sampleGeometry(merge([body, lens1, lens2, strap]), n);
  },

  model3d(n: number) {
    return sampleGeometry(new THREE.TorusKnotGeometry(1.15, 0.4, 240, 28, 2, 3), n);
  },

  genai(n: number) {
    // a curved film strip of three frames, with sprocket holes
    const out = new Float32Array(n * 3);
    let i = 0;
    while (i < n) {
      const u = rand();
      const v = rand();
      const hole = (v < 0.14 || v > 0.86) && Math.abs(((u * 18) % 1) - 0.5) < 0.22 && v > 0.04 && v < 0.96;
      const edge = v < 0.14 || v > 0.86;
      const frameLine = Math.abs(((u * 3) % 1)) < 0.025;
      if (hole) continue;
      if (!edge && !frameLine && rand() > 0.28) continue; // sparse picture area, dense border
      const ang = (u - 0.5) * 1.5;
      out[i * 3] = Math.sin(ang) * 3.4;
      out[i * 3 + 1] = (v - 0.5) * 1.9 + Math.sin(u * 6.28) * 0.15;
      out[i * 3 + 2] = Math.cos(ang) * 3.4 - 3.0 + (rand() - 0.5) * 0.06;
      i++;
    }
    return out;
  },

  arch(n: number) {
    const out = new Float32Array(n * 3);
    const FL = 15;
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const f = Math.floor(rand() * FL);
      const w = 1.5 - f * 0.012;
      const d = 1.0;
      // point on the outline of the floor plate, plus some glass in between
      let x;
      let z;
      const side = rand() * 4;
      const t = rand();
      if (side < 1) { x = (t - 0.5) * w; z = d / 2; } else if (side < 2) { x = (t - 0.5) * w; z = -d / 2; } else if (side < 3) { x = w / 2; z = (t - 0.5) * d; } else { x = -w / 2; z = (t - 0.5) * d; }
      const y = f * 0.23 + (rand() < 0.6 ? 0 : rand() * 0.2);
      v.set(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), f * 0.075);
      out[i * 3] = v.x;
      out[i * 3 + 1] = v.y - 1.75;
      out[i * 3 + 2] = v.z;
    }
    return out;
  },

  room(n: number) {
    const out = new Float32Array(n * 3);
    const W = 4.0;
    const H = 2.6;
    const D = 2.6;
    for (let i = 0; i < n; i++) {
      let x;
      let y;
      let z;
      const pick = rand();
      if (pick < 0.12) {
        // a visitor standing in the room
        const h = rand();
        const r = h > 0.82 ? 0.13 : 0.17 * Math.sqrt(rand());
        const a = rand() * Math.PI * 2;
        x = Math.cos(a) * r;
        z = Math.sin(a) * r + 0.2;
        y = h * 1.5 - H / 2;
      } else {
        const s = rand();
        let u = rand();
        let w = rand();
        if (rand() < 0.35) { if (rand() < 0.5) u = Math.round(u * 8) / 8; else w = Math.round(w * 6) / 6; } // projected grid
        if (s < 0.3) { x = (u - 0.5) * W; y = (w - 0.5) * H; z = -D / 2; } else if (s < 0.5) { x = -W / 2; y = (w - 0.5) * H; z = (u - 0.5) * D; } else if (s < 0.7) { x = W / 2; y = (w - 0.5) * H; z = (u - 0.5) * D; } else { x = (u - 0.5) * W; y = -H / 2; z = (w - 0.5) * D; }
      }
      out[i * 3] = x;
      out[i * 3 + 1] = y;
      out[i * 3 + 2] = z;
    }
    return out;
  },
};

export const SHAPE_ORDER = ['mark', 'projection', 'vfx', 'vr', 'model3d', 'genai', 'arch', 'room'];

export function createHeroParticles({ renderer }: SceneCtx) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0, 10);

  const N = window.innerWidth < 800 ? 11000 : 20000;
  const targets = SHAPE_ORDER.map((k) => shapes[k](N));

  const geo = new THREE.BufferGeometry();
  const START = 1; // first service shape; index 0 (the W mark) is no longer shown
  const from = new Float32Array(targets[START]);
  const to = new Float32Array(targets[START]);
  const rnd = new Float32Array(N * 4);
  for (let i = 0; i < N * 4; i++) rnd[i] = rand();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(targets[START]), 3));
  geo.setAttribute('aFrom', new THREE.BufferAttribute(from, 3));
  geo.setAttribute('aTo', new THREE.BufferAttribute(to, 3));
  geo.setAttribute('aRand', new THREE.BufferAttribute(rnd, 4));

  const uniforms = {
    uTime: { value: 0 },
    uMorph: { value: 1 },
    uPR: { value: renderer.getPixelRatio() },
    uSize: { value: window.innerWidth < 800 ? 34 : 28 },
    uHue: { value: 0.05 },
    uMouse: { value: new THREE.Vector3(0, 0, 100) },
    uMouseStr: { value: 0 },
    uMouseVel: { value: new THREE.Vector2() },
    uShock: { value: new THREE.Vector3() },
    uShockT: { value: -100 },
    uIntro: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime, uMorph, uPR, uSize, uHue, uMouseStr, uShockT, uIntro;
      uniform vec3 uMouse, uShock; uniform vec2 uMouseVel;
      attribute vec3 aFrom; attribute vec3 aTo; attribute vec4 aRand;
      varying vec3 vCol; varying float vAlpha;
      ${snoise}
      ${helpers}
      void main(){
        float st = aRand.x * 0.4;
        float m = smoothstep(st, st + 0.6, uMorph);
        vec3 p = mix(aFrom, aTo, m);
        float mid = sin(3.14159 * m);
        vec3 q = p * 0.55 + vec3(uTime * 0.15);
        vec3 n3 = vec3(snoise(q), snoise(q + 17.0), snoise(q + 31.0));
        p += n3 * (0.04 + mid * 1.1);
        // intro: particles fall in from a scattered cloud
        p = mix(p + n3 * 6.0 + vec3(0.0, 0.0, 4.0) * aRand.y, p, uIntro);

        vec4 w = modelMatrix * vec4(p, 1.0);

        // click shockwave
        float age = uTime - uShockT;
        float sd = length(w.xyz - uShock);
        float ring = smoothstep(0.9, 0.0, abs(sd - age * 6.0)) * exp(-age * 1.4);
        w.xyz += normalize(w.xyz - uShock + 1e-4) * ring * 1.1;

        vec4 mv = viewMatrix * w;
        gl_Position = projectionMatrix * mv;
        float s = 0.55 + aRand.y * aRand.y * 1.6;
        gl_PointSize = s * uSize * uPR / -mv.z * (1.0 + ring * 2.0);

        vec3 c = brand(w.x * 0.07 + w.y * 0.06 + aRand.z * 0.22 + uHue);
        c = mix(c, vec3(1.0), step(0.94, aRand.w) * 0.85);
        c += vec3(1.0, 0.75, 0.5) * ring * 0.8;
        vCol = c;
        vAlpha = (0.45 + 0.55 * aRand.w) * (0.35 + 0.65 * smoothstep(-3.0, 1.5, mv.z + 10.0));
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vCol; varying float vAlpha;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.05, d);
        gl_FragColor = vec4(vCol, a * vAlpha * 0.8);
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  const group = new THREE.Group();
  group.add(points);
  scene.add(group);

  // faint distant dust for depth (no rings, no blob)
  const DN = 900;
  const dPos = new Float32Array(DN * 3);
  for (let i = 0; i < DN; i++) dPos.set([(rand() - 0.5) * 30, (rand() - 0.5) * 18, -4 - rand() * 10], i * 3);
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  const dust = new THREE.Points(dGeo, new THREE.PointsMaterial({ size: 0.035, color: 0x8d8c96, transparent: true, opacity: 0.5, depthWrite: false }));
  scene.add(dust);

  // morph control
  let current = START;
  const stagger = (r: number, m: number) => {
    const st = r * 0.4;
    const x = Math.min(1, Math.max(0, (m - st) / 0.6));
    return x * x * (3 - 2 * x);
  };
  let tween: gsap.core.Tween | undefined;
  const hues = [0, 0.05, 0.0, 0.62, 0.15, 0.4, 0.55, 0.8];
  function morph(index: number) {
    if (index === current) return;
    const m = uniforms.uMorph.value;
    for (let i = 0; i < N; i++) {
      const k = stagger(rnd[i * 4], m);
      for (let j = 0; j < 3; j++) from[i * 3 + j] = from[i * 3 + j] + (to[i * 3 + j] - from[i * 3 + j]) * k;
    }
    to.set(targets[index]);
    geo.attributes.aFrom.needsUpdate = true;
    geo.attributes.aTo.needsUpdate = true;
    uniforms.uMorph.value = 0;
    tween?.kill();
    tween = gsap.to(uniforms.uMorph, { value: 1, duration: 1.8, ease: 'power2.inOut' });
    gsap.to(uniforms.uHue, { value: hues[index], duration: 1.8, ease: 'power2.inOut' });
    current = index;
  }

  function intro() {
    gsap.fromTo(uniforms.uIntro, { value: 0 }, { value: 1, duration: 2.6, ease: 'expo.out' });
  }

  // cursor + click
  const raycaster = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hit = new THREE.Vector3();
  const lastHit = new THREE.Vector3();
  let shockQueued = false;

  let offsetX = 0;
  let offsetY = 0;
  let tAcc = 0;

  return {
    scene,
    camera,
    morph,
    intro,
    current: () => current,
    shock() { shockQueued = true; },
    resize(w: number, h: number) {
      const aspect = w / h;
      if (aspect > 1.25) {
        offsetX = 2.5;
        offsetY = 0.35;
        camera.position.z = 10;
        group.scale.setScalar(0.78);
      } else if (aspect > 0.9) {
        offsetX = 1.2;
        offsetY = 0.6;
        camera.position.z = 12;
        group.scale.setScalar(0.9);
      } else {
        offsetX = 0;
        offsetY = 2.85;
        camera.position.z = 15;
        group.scale.setScalar(0.45);
      }
    },
    update({ t, pointer, raw, scroll }: Frame) {
      tAcc = t;
      uniforms.uTime.value = t;
      group.position.x = offsetX;
      group.position.y = offsetY + Math.max(0, scroll) * 2.2;
      group.rotation.y += (Math.sin(t * 0.25) * 0.35 + pointer.x * 0.45 - group.rotation.y) * 0.05;
      group.rotation.x += (-pointer.y * 0.22 - group.rotation.x) * 0.05;
      dust.position.x = -pointer.x * 0.4;
      dust.position.y = -pointer.y * 0.25;

      camera.updateMatrixWorld();
      raycaster.setFromCamera(raw, camera);
      if (raycaster.ray.intersectPlane(plane, hit)) {
        uniforms.uMouse.value.lerp(hit, 0.3);
        const vel = new THREE.Vector2(hit.x - lastHit.x, hit.y - lastHit.y);
        uniforms.uMouseVel.value.lerp(vel.multiplyScalar(6).clampLength(0, 1.5), 0.15);
        lastHit.copy(hit);
      }

      if (shockQueued) {
        shockQueued = false;
        uniforms.uShock.value.copy(uniforms.uMouse.value);
        uniforms.uShockT.value = tAcc;
      }
    },
  };
}
