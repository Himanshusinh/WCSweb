import * as THREE from 'three';
import type { Frame, SceneCtx } from './types';
import { loadGeometries } from '@/lib/models';

// Interactive architecture: a twisting tower you can drag to orbit and switch
// between Render / Blueprint / Explode / Night modes.
export function createArch({ envMap }: SceneCtx, el: HTMLElement) {
  const scene = new THREE.Scene();
  scene.environment = envMap;
  scene.fog = new THREE.Fog(0x0a0a0f, 14, 34);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

  const tower = new THREE.Group();
  scene.add(tower);

  const FLOORS = 16;
  const FLOOR_H = 0.38;
  const slabMat = new THREE.MeshStandardMaterial({ color: 0xe8e6e1, roughness: 0.6, transparent: true });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x7fb6d9, metalness: 0.9, roughness: 0.06, transparent: true, opacity: 0.6, envMapIntensity: 1.1 });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x3be8ff, transparent: true, opacity: 0.15 });
  const finMat = new THREE.MeshStandardMaterial({ color: 0xc9a46a, roughness: 0.3, metalness: 0.8, transparent: true });

  const slabGeo = new THREE.BoxGeometry(2.4, 0.06, 1.7);
  const glassGeo = new THREE.BoxGeometry(2.28, FLOOR_H - 0.06, 1.58);
  const glassEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(2.4, FLOOR_H, 1.7));
  const lightGeo = new THREE.BoxGeometry(2.18, FLOOR_H - 0.1, 1.48);
  const finGeo = new THREE.BoxGeometry(0.05, FLOOR_H, 0.05);

  const floors: THREE.Group[] = [];
  for (let i = 0; i < FLOORS; i++) {
    const g = new THREE.Group();
    const slab = new THREE.Mesh(slabGeo, slabMat);
    const glass = new THREE.Mesh(glassGeo, glassMat);
    glass.position.y = FLOOR_H / 2;
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xffb36b, transparent: true, opacity: 0 });
    lightMat.userData.on = Math.random() > 0.35 ? 0.4 + Math.random() * 0.6 : 0.05;
    const lights = new THREE.Mesh(lightGeo, lightMat);
    lights.position.y = FLOOR_H / 2;
    lights.renderOrder = 1;
    glass.renderOrder = 2;
    lightMat.depthWrite = false;
    const edges = new THREE.LineSegments(glassEdges, edgeMat);
    edges.position.y = FLOOR_H / 2;
    g.add(slab, lights, glass, edges);
    // corner fins every floor
    [[-1.2, -0.85], [1.2, -0.85], [-1.2, 0.85], [1.2, 0.85]].forEach(([x, z]) => {
      const f = new THREE.Mesh(finGeo, finMat);
      f.position.set(x, FLOOR_H / 2, z);
      g.add(f);
    });
    g.userData = { i, lightMat, slab, glass };
    tower.add(g);
    floors.push(g);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 1.7), slabMat);
  tower.add(roof);

  // site: podium, ground grid and neighbouring blocks
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uBp: { value: 0 } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform float uBp; varying vec3 vW;
        float grid(vec2 p, float s){ vec2 q = p / s; vec2 g = abs(fract(q - 0.5) - 0.5) / fwidth(q); return 1.0 - min(min(g.x, g.y), 1.0); }
        void main(){
          float d = length(vW.xz);
          float g = grid(vW.xz, 0.5) * 0.35 + grid(vW.xz, 2.5) * 0.65;
          vec3 c = mix(vec3(0.5, 0.5, 0.55), vec3(0.23, 0.91, 1.0), uBp);
          float fade = 1.0 - smoothstep(3.0, 16.0, d);
          gl_FragColor = vec4(c * g, g * fade * mix(0.25, 0.6, uBp));
        }
      `,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const podium = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(new THREE.BoxGeometry(4.2, 0.3, 3.2), slabMat);
  podium.position.y = -0.15;
  scene.add(podium);

  // detailed floor module, podium and crown from Blender (blender/tower.py) replace the boxes once loaded
  const crown = new THREE.Mesh(new THREE.BufferGeometry(), slabMat);
  tower.add(crown);
  let disposed = false;
  loadGeometries('/models/tower.glb').then((geos) => {
    const frame = geos.get('floor_frame');
    const glass = geos.get('floor_glass');
    const pod = geos.get('podium');
    const cr = geos.get('crown');
    if (disposed || !frame || !glass || !pod || !cr) {
      geos.forEach((g) => g.dispose());
      return;
    }
    floors.forEach((g) => {
      (g.userData.slab as THREE.Mesh).geometry = frame;
      (g.userData.glass as THREE.Mesh).geometry = glass;
    });
    slabGeo.dispose();
    glassGeo.dispose();
    podium.geometry.dispose();
    podium.geometry = pod;
    podium.position.y = 0;
    crown.geometry.dispose();
    crown.geometry = cr;
  }).catch(() => { /* keep the boxes */ });

  const blockMat = new THREE.MeshStandardMaterial({ color: 0x2a2a33, roughness: 0.8, transparent: true });
  const blockEdges = new THREE.LineBasicMaterial({ color: 0x8a8a99, transparent: true, opacity: 0.25 });
  const blocks = [
    [-4.6, 1.2, -2.0, 1.6, 2.4, 1.6], [4.4, 0.8, -1.6, 1.8, 1.6, 2.2], [-3.8, 0.5, 3.0, 2.2, 1.0, 1.4],
    [4.8, 1.6, 3.2, 1.2, 3.2, 1.2], [0.2, 0.35, -5.0, 3.0, 0.7, 1.4],
  ];
  blocks.forEach(([x, y, z, w, h, d]) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(geo, blockMat);
    m.position.set(x, y, z);
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), blockEdges));
    scene.add(m);
  });

  // trees: simple cones
  const treeMat = new THREE.MeshStandardMaterial({ color: 0x2f5d43, roughness: 1, transparent: true });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = 2.8 + Math.random() * 0.4;
    const tr = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 8), treeMat);
    tr.position.set(Math.cos(a) * r, 0.27, Math.sin(a) * r * 0.85);
    scene.add(tr);
  }

  const hemi = new THREE.HemisphereLight(0xdfe8ff, 0x1a1a20, 0.6);
  const sun = new THREE.DirectionalLight(0xfff1dd, 1.8);
  sun.position.set(6, 10, 4);
  scene.add(hemi, sun);

  /* ---------- Unreal mode: real renders of our Aeron Heights project + the live demo ---------- */
  const UE_SHOTS = [
    { src: '/stage/aeron-overview.webp', cap: 'Aeron Heights · B+G+14 tower, live in Unreal Engine 5.9' },
    { src: '/stage/aeron-pool.webp', cap: 'Walk the amenities: pool deck at dusk' },
    { src: '/stage/aeron-units.webp', cap: 'Live unit availability, floor plans and prices' },
    { src: '/stage/aeron-tower.webp', cap: 'Time of day and weather, changed by the buyer' },
  ];
  const stageEl = el.closest<HTMLElement>('.stage');
  const ue = document.createElement('div');
  ue.className = 'ue-gallery';
  ue.innerHTML = `
    ${UE_SHOTS.map((s, i) => `<img src="${s.src}" alt="${s.cap}" loading="lazy" class="${i === 0 ? 'is-on' : ''}" />`).join('')}
    <div class="ue-gallery__bar">
      <span class="ue-gallery__cap">${UE_SHOTS[0].cap}</span>
      <a class="ue-gallery__live" href="https://demo.wildchildstudios.com" target="_blank" rel="noopener" data-cursor="hover"><i></i>Explore it live <span aria-hidden="true">↗</span></a>
    </div>`;
  stageEl?.appendChild(ue);
  const ueImgs = Array.from(ue.querySelectorAll('img'));
  const ueCap = ue.querySelector('.ue-gallery__cap') as HTMLElement;
  let ueIdx = 0;
  let ueTimer = 0;
  const showUe = (on: boolean) => {
    ue.classList.toggle('is-on', on);
    window.clearInterval(ueTimer);
    if (on) {
      ueTimer = window.setInterval(() => {
        ueImgs[ueIdx].classList.remove('is-on');
        ueIdx = (ueIdx + 1) % ueImgs.length;
        ueImgs[ueIdx].classList.add('is-on');
        ueCap.textContent = UE_SHOTS[ueIdx].cap;
      }, 3800);
    }
  };

  // state + interaction
  const state = { bp: 0, ex: 0, night: 0 };
  const target = { bp: 0, ex: 0, night: 0 };
  const setMode = (mode: string) => {
    target.bp = mode === 'blueprint' ? 1 : 0;
    target.ex = mode === 'explode' ? 1 : 0;
    target.night = mode === 'night' ? 1 : 0;
    showUe(mode === 'unreal');
  };

  let rotY = 0.6;
  let rotTarget = 0.6;
  let dragging = false;
  let lastX = 0;
  let idle = 0;
  el.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    rotTarget += (e.clientX - lastX) * 0.008;
    lastX = e.clientX;
    idle = 0;
  });
  const end = () => (dragging = false);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);

  let narrow = false;

  return {
    scene,
    camera,
    setMode,
    dispose() {
      disposed = true;
      window.clearInterval(ueTimer);
      ue.remove();
    },
    resize(w: number, h: number) {
      narrow = w / h < 1;
    },
    update({ t, dt, pointer }: Frame) {
      for (const k of Object.keys(state) as (keyof typeof state)[]) state[k] += (target[k] - state[k]) * 0.07;
      idle += dt;
      if (!dragging && idle > 2) rotTarget += dt * 0.15;
      rotY += (rotTarget - rotY) * 0.08;

      const gap = state.ex * 0.22;
      floors.forEach((g) => {
        const i = g.userData.i;
        g.position.y = i * (FLOOR_H + gap);
        g.rotation.y = i * 0.045 + state.ex * Math.sin(t * 0.8 + i * 0.4) * 0.08;
        g.position.x = state.ex * Math.sin(i * 1.3) * 0.12;
        const lm = g.userData.lightMat;
        lm.opacity = state.night * lm.userData.on * (1 - state.bp);
      });
      const topY = FLOORS * (FLOOR_H + gap);
      roof.position.y = topY + 0.06;
      roof.rotation.y = FLOORS * 0.045;
      crown.position.y = topY + 0.12;
      crown.rotation.y = roof.rotation.y;

      const bp = state.bp;
      slabMat.opacity = 1 - bp * 0.92;
      glassMat.opacity = (0.6 - bp * 0.56) * (1 - state.night * 0.4);
      glassMat.envMapIntensity = 1.1 * (1 - state.night * 0.85);
      glassMat.emissive.setRGB(0.55 * state.night, 0.3 * state.night, 0.12 * state.night).multiplyScalar(1 - bp);
      glassMat.color.setRGB(0.22 - state.night * 0.14, 0.42 - state.night * 0.32, 0.6 - state.night * 0.48);
      slabMat.color.setRGB(0.8 - state.night * 0.66, 0.78 - state.night * 0.64, 0.74 - state.night * 0.6);
      edgeMat.opacity = 0.12 + bp * 0.88 + state.night * 0.1;
      finMat.opacity = 1 - bp * 0.8;
      blockMat.opacity = 1 - bp * 0.85;
      treeMat.opacity = 1 - bp * 0.9;
      blockEdges.opacity = 0.25 + bp * 0.5;
      ground.material.uniforms.uBp.value = bp;
      sun.intensity = 1.8 * (1 - state.night * 0.9) * (1 - bp * 0.6);
      hemi.intensity = 0.6 * (1 - state.night * 0.7);
      scene.environmentIntensity = 1 - state.night * 0.8;

      // orbit the camera around the whole site
      const dist = (narrow ? 21 : 16) + state.ex * 3.5;
      const lookY = topY * 0.4;
      const el2 = 0.42 + pointer.y * 0.12;
      camera.position.set(Math.sin(rotY) * dist * Math.cos(el2), lookY + Math.sin(el2) * dist, Math.cos(rotY) * dist * Math.cos(el2));
      camera.lookAt(0, lookY, 0);
    },
  };
}
