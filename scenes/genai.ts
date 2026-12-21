import * as THREE from 'three';
import type { Frame } from './types';
import { snoise, helpers } from '@/lib/glsl';

// Gen AI film: a reel of frames flows along a ribbon; each frame "denoises"
// from static into a generated shot, like a diffusion model rendering. The shots
// are real generated stills, packed 4 x 2 into one atlas (public/stage/genai-frames.webp).
export function createGenai() {
  const uReady = { value: 0 };
  const atlas = new THREE.TextureLoader().load('/stage/genai-frames.webp', () => { uReady.value = 1; });
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 8;
  const uAtlas = { value: atlas };
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0, 8);

  const uTime = { value: 0 };
  const uStyle = { value: 0 };
  const STYLES = { cinematic: 0, anime: 1, noir: 2, neon: 3 };

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-8, -1.2, -3),
    new THREE.Vector3(-4, 0.6, -0.5),
    new THREE.Vector3(-1.2, -0.3, 1.2),
    new THREE.Vector3(1.6, 0.4, 1.0),
    new THREE.Vector3(4.5, -0.5, -0.6),
    new THREE.Vector3(8, 0.9, -3.2),
  ]);

  const frameVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
  const frameFrag = /* glsl */ `
    uniform float uTime; uniform float uSeed; uniform float uFade; uniform float uStyle;
    uniform sampler2D uAtlas; uniform float uReady; uniform float uBase;
    varying vec2 vUv;
    ${snoise}
    ${helpers}
    vec3 shot(vec2 uv, float seed){
      float kind = floor(fract(seed * 3.7) * 3.0);
      vec3 top = brand(seed * 0.7 + 0.45) * 0.35;
      vec3 bot = brand(seed * 0.7) * 0.95;
      vec3 col = mix(bot, top, smoothstep(0.1, 1.0, uv.y));
      vec2 sp = vec2(0.25 + 0.5 * fract(seed * 7.13), 0.52 + 0.15 * fract(seed * 3.1));
      float d = length((uv - sp) * vec2(1.6, 1.0));
      col += vec3(1.0, 0.85, 0.6) * smoothstep(0.11, 0.095, d);
      col += vec3(1.0, 0.5, 0.2) * 0.45 * exp(-d * 5.0);
      if (kind < 1.0) {
        // mountain ranges
        for (int i = 0; i < 3; i++){
          float fi = float(i);
          float h = 0.42 - fi * 0.12 + 0.09 * snoise(vec3(uv.x * (2.0 + fi * 1.7) + seed * 10.0, fi, seed));
          float m = smoothstep(h + 0.004, h, uv.y);
          col = mix(col, brand(seed * 0.7 + 0.6 + fi * 0.08) * (0.22 - fi * 0.06), m);
        }
      } else if (kind < 2.0) {
        // city skyline
        float bx = floor(uv.x * 18.0);
        float h = 0.18 + 0.32 * hash21(vec2(bx, seed * 13.0));
        float m = step(uv.y, h);
        vec2 win = fract(vec2(uv.x * 18.0 * 3.0, uv.y * 40.0));
        float lit = step(0.6, hash21(floor(vec2(uv.x * 54.0, uv.y * 40.0)) + seed)) * step(0.3, win.x) * step(0.35, win.y);
        col = mix(col, vec3(0.03, 0.03, 0.06) + vec3(1.0, 0.75, 0.4) * lit * 0.8, m);
      } else {
        // ocean horizon
        float horizon = 0.38;
        if (uv.y < horizon){
          float w = snoise(vec3(uv.x * 6.0, uv.y * 30.0, seed + uTime * 0.2));
          vec3 sea = mix(vec3(0.02, 0.05, 0.1), brand(seed * 0.7) * 0.5, smoothstep(0.0, horizon, uv.y));
          float glint = smoothstep(0.6, 1.0, w) * exp(-abs(uv.x - sp.x) * 8.0);
          col = sea + vec3(1.0, 0.7, 0.4) * glint;
        }
      }
      return col;
    }
    void main(){
      vec2 uv = vUv;
      vec3 col = vec3(0.04, 0.04, 0.05);
      float holeX = abs(fract(uv.x * 11.0) - 0.5);
      float holes = step(holeX, 0.2) * ((step(0.03, uv.y) * step(uv.y, 0.085)) + (step(0.915, uv.y) * step(uv.y, 0.97)));
      col = mix(col, vec3(0.55, 0.55, 0.6), holes * 0.6);
      vec2 inner = (uv - vec2(0.025, 0.12)) / vec2(0.95, 0.76);
      if (inner.x > 0.0 && inner.x < 1.0 && inner.y > 0.0 && inner.y < 1.0){
        float lt = fract(uTime * 0.11 + uSeed);
        float dn = smoothstep(0.04, 0.62, lt);
        float px = mix(10.0, 260.0, dn * dn);
        vec2 q = (floor(inner * vec2(px * 1.6, px)) + 0.5) / vec2(px * 1.6, px);
        // each new generation on this frame shows another still from the atlas
        float gen = floor(uTime * 0.11 + uSeed);
        float tile = mod(uBase + gen * 3.0, 8.0);
        vec2 tuv = vec2((mod(tile, 4.0) + q.x) / 4.0, 1.0 - (floor(tile / 4.0) + 1.0 - q.y) / 2.0);
        vec3 img = mix(shot(q, uSeed), texture2D(uAtlas, tuv).rgb, uReady);
        float n = hash21(floor(inner * vec2(160.0, 100.0)) + floor(uTime * 20.0));
        img = mix(vec3(n) * vec3(0.8, 0.85, 1.0), img, dn);
        float scanY = 1.0 - dn;
        img += vec3(0.23, 0.91, 1.0) * smoothstep(0.012, 0.0, abs(inner.y - scanY)) * (1.0 - step(0.98, dn));
        // fade out at end of cycle so the next generation can start
        img *= 1.0 - smoothstep(0.93, 1.0, lt);
        if (uStyle > 0.5 && uStyle < 1.5) { img = floor(img * 4.0 + 0.5) / 4.0 * 1.1; }            // anime: posterised
        else if (uStyle > 1.5 && uStyle < 2.5) { float l = dot(img, vec3(0.3, 0.59, 0.11)); img = vec3(smoothstep(0.04, 0.75, l)); } // noir
        else if (uStyle > 2.5) { img = vec3(img.r * 0.5 + img.b * 0.9, img.g * 0.35, img.b + img.r * 0.7); }   // neon
        // cinematic letterbox
        float lb = step(0.1, inner.y) * step(inner.y, 0.9);
        col = mix(img * 0.15, img, mix(1.0, lb, step(uStyle, 0.5)));
      }
      gl_FragColor = vec4(col, uFade);
    }
  `;

  const FRAMES = 11;
  const frames: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  for (let i = 0; i < FRAMES; i++) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime, uStyle, uAtlas, uReady, uSeed: { value: Math.random() }, uBase: { value: i % 8 }, uFade: { value: 1 } },
      vertexShader: frameVert,
      fragmentShader: frameFrag,
      transparent: true,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.32), mat);
    m.userData.offset = i / FRAMES;
    scene.add(m);
    frames.push(m);
  }

  // glowing ribbon tracing the path
  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 300, 0.012, 8, false),
    new THREE.MeshBasicMaterial({ color: 0xe6e8ee, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending })
  );
  scene.add(tube);

  // latent "dust" streaming along the path
  const D = 1200;
  const dPos = new Float32Array(D * 3);
  const dRnd = new Float32Array(D * 4);
  for (let i = 0; i < D; i++) {
    dRnd.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  }
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  dGeo.setAttribute('aRnd', new THREE.BufferAttribute(dRnd, 4));
  const dust = new THREE.Points(dGeo, new THREE.PointsMaterial({ size: 0.03, color: 0x3be8ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
  dust.frustumCulled = false;
  scene.add(dust);

  const tmp = new THREE.Vector3();
  const tan = new THREE.Vector3();

  return {
    scene,
    camera,
    setMode(m: string) {
      uStyle.value = STYLES[m as keyof typeof STYLES] ?? 0;
    },
    resize(w: number, h: number) {
      camera.position.z = w / h < 1 ? 13 : 8;
    },
    update({ t, pointer }: Frame) {
      uTime.value = t;
      frames.forEach((m) => {
        const u = (m.userData.offset + t * 0.022) % 1;
        curve.getPointAt(u, m.position);
        curve.getTangentAt(u, tan);
        m.rotation.set(0, Math.atan2(-tan.z, tan.x) * 0.8, tan.y * 0.4);
        m.material.uniforms.uFade.value = THREE.MathUtils.smoothstep(u, 0, 0.08) * (1 - THREE.MathUtils.smoothstep(u, 0.9, 1));
      });
      for (let i = 0; i < D; i++) {
        const r = dRnd.subarray(i * 4, i * 4 + 4);
        const u = (r[0] + t * (0.01 + r[1] * 0.03)) % 1;
        curve.getPointAt(u, tmp);
        const a = r[2] * Math.PI * 2 + t * (0.5 + r[3]);
        const rad = 0.2 + r[3] * 0.9;
        dPos[i * 3] = tmp.x;
        dPos[i * 3 + 1] = tmp.y + Math.cos(a) * rad * 0.6;
        dPos[i * 3 + 2] = tmp.z + Math.sin(a) * rad;
      }
      dGeo.attributes.position.needsUpdate = true;
      camera.position.x += (pointer.x * 0.9 - camera.position.x) * 0.05;
      camera.position.y += (pointer.y * 0.5 - camera.position.y) * 0.05;
      camera.lookAt(0, 0, 0);
    },
  };
}
