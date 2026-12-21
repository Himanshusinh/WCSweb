import * as THREE from 'three';
import type { Frame, SceneCtx } from './types';

// VFX: our in-house character (Maharana Pratap) rebuilt as a 90,000-particle statue,
// sampled from a frame of his Unreal render (public/stage/pratap-front.webp). The cursor pushes the particles like a force field;
// every few seconds he disintegrates into the chosen element (fire, smoke, water,
// magic) and reassembles. Click to shatter him from that point.

const COUNT = 90000;
const H = 3.9;
let W = 3.5; // set from the image's aspect once it loads
const ELEMENTS: Record<string, number> = { fire: 0, smoke: 1, water: 2, magic: 3 };

export function createVfx({ renderer }: SceneCtx, el: HTMLElement) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0.3, 8);

  const target = new Float32Array(COUNT * 3);
  const color = new Float32Array(COUNT * 3);
  const rnd = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) {
    // until the render is sampled: a loose column of embers
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 0.6;
    target.set([Math.cos(a) * r, (Math.random() - 0.5) * H, Math.sin(a) * r], i * 3);
    color.set([0.9, 0.5, 0.2], i * 3);
    rnd.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(target, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
  geo.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 4));

  const uniforms = {
    uTime: { value: 0 },
    uDis: { value: 0 },
    uEl: { value: 0 },
    uElPrev: { value: 0 },
    uElMix: { value: 1 },
    uCursor: { value: new THREE.Vector3(0, -100, 0) },
    uCursorOn: { value: 0 },
    uShock: { value: new THREE.Vector4(0, -100, 0, -100) },
    uPx: { value: renderer.getPixelRatio() },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    vertexShader: /* glsl */ `
      attribute vec3 aColor; attribute vec4 aRnd;
      uniform float uTime, uDis, uEl, uElPrev, uElMix, uCursorOn, uPx;
      uniform vec3 uCursor; uniform vec4 uShock;
      varying vec3 vColor; varying float vAlpha;
      const float H = ${H.toFixed(2)};

      vec3 fly(float el, vec3 p, float tt, vec4 r){
        float a = r.w * 6.2831 + tt * 2.5;
        if (el < 0.5) {            // fire: embers rise, twist and flicker
          float rad = 0.15 + tt * 0.45;
          return vec3(sin(a) * rad + sin(tt * 7.0 + r.x * 20.0) * 0.08, tt * 1.9, cos(a) * rad);
        } else if (el < 1.5) {     // smoke: slow, billowing, spreading
          float rad = tt * (0.5 + r.y * 0.9);
          return vec3(sin(a * 0.5) * rad, tt * 1.1 + sin(tt * 2.0 + r.z * 9.0) * 0.12, cos(a * 0.5) * rad);
        } else if (el < 2.5) {     // water: thrown outwards, falls and splashes on the floor
          vec2 dir = normalize(vec2(p.x + (r.x - 0.5) * 0.6, r.y - 0.5 + 0.0001));
          float sp = 0.9 + r.z * 1.4;
          vec3 o = vec3(dir.x * tt * sp, tt * (1.1 + r.w) - 2.6 * tt * tt, dir.y * tt * sp);
          float floorY = -H * 0.5 - 0.02 - p.y;
          o.y = max(o.y, floorY + abs(sin(tt * 9.0)) * 0.05 * (1.0 - tt));
          return o;
        }
        // magic: drawn into a spinning vortex round him
        float rad = mix(length(p.xz) + 0.05, 1.2 + r.y * 0.6, smoothstep(0.0, 1.0, tt));
        float ang = atan(p.z, p.x) + tt * (3.0 + r.x * 2.0);
        return vec3(cos(ang) * rad - p.x, sin(tt * 3.0 + r.z * 6.0) * 0.3 + tt * 0.5, sin(ang) * rad - p.z);
      }
      vec3 tint(float el, vec4 r){
        if (el < 0.5) return mix(vec3(1.0, 0.28, 0.04), vec3(1.0, 0.85, 0.35), r.x);
        if (el < 1.5) return vec3(0.42 + r.x * 0.25);
        if (el < 2.5) return mix(vec3(0.2, 0.55, 1.0), vec3(0.75, 0.95, 1.0), r.x);
        return mix(vec3(0.62, 0.3, 1.0), vec3(0.25, 0.95, 1.0), r.x);
      }

      void main(){
        vec3 p = position;
        // the dissolve sweeps down from his head; each particle leaves at its own moment
        float h = 1.0 - (p.y / H + 0.5);
        float k = clamp((uDis * 1.5 - h * 0.5 - aRnd.x * 0.25) / 0.6, 0.0, 1.0);
        // a click shatters from that point outwards
        float sAge = uTime - uShock.w;
        float sd = distance(p, uShock.xyz);
        float shock = (sAge > 0.0 && sAge < 4.0) ? smoothstep(sAge * 2.5, sAge * 2.5 - 0.6, sd) * smoothstep(4.0, 2.5, sAge) : 0.0;
        k = max(k, shock);
        float tt = k * (0.75 + aRnd.y * 0.9);
        vec3 o = mix(fly(uElPrev, p, tt, aRnd), fly(uEl, p, tt, aRnd), uElMix);
        p += o;
        // the cursor is a force field
        vec2 d = p.xy - uCursor.xy;
        float dist = length(d);
        p.xy += normalize(d + 0.0001) * uCursorOn * 0.55 * exp(-dist * dist * 4.0);
        p.z += uCursorOn * 0.4 * exp(-dist * dist * 4.0) * (aRnd.z - 0.5);
        // breathing shimmer while assembled
        p += vec3(sin(uTime * 1.7 + aRnd.z * 40.0), cos(uTime * 1.3 + aRnd.w * 40.0), 0.0) * 0.004;

        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float size = mix(1.05, 2.6, k) * (0.75 + aRnd.w * 0.5);
        gl_PointSize = uPx * size * (8.0 / -mv.z);
        vec3 elc = mix(tint(uElPrev, aRnd), tint(uEl, aRnd), uElMix);
        vColor = mix(pow(aColor, vec3(0.8)) * 1.7, elc, smoothstep(0.0, 0.35, k));
        vAlpha = (1.0 - smoothstep(0.6, 1.0, k) * 0.55) * mix(0.9, 0.55 + 0.45 * aRnd.z, k);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor; varying float vAlpha;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.2, d);
        gl_FragColor = vec4(vColor * a * vAlpha, a * vAlpha);
      }
    `,
  });
  const statue = new THREE.Points(geo, mat);
  statue.frustumCulled = false;
  scene.add(statue);

  // floor: soft glow and a fine ring grid
  const floorU = { uTime: uniforms.uTime, uCol: { value: new THREE.Color(1.0, 0.45, 0.15) } };
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 96),
    new THREE.ShaderMaterial({
      uniforms: floorU,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uCol; varying vec2 vUv;
        void main(){
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          float rings = smoothstep(0.02, 0.0, abs(fract(r * 6.0 - uTime * 0.15) - 0.5) - 0.47);
          float a = smoothstep(1.0, 0.0, r) * 0.25 + rings * 0.12 * smoothstep(1.0, 0.2, r);
          gl_FragColor = vec4(uCol * a, a);
        }
      `,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -H / 2 - 0.03;
  scene.add(floor);

  // sample the statue from the front frame of the turntable render
  let disposed = false;
  const img = new Image();
  img.onload = () => {
    if (disposed) return;
    const TW = img.naturalWidth;
    const TH = img.naturalHeight;
    W = H * (TW / TH);
    const c = document.createElement('canvas');
    c.width = TW;
    c.height = TH;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(img, 0, 0);
    const data = g.getImageData(0, 0, TW, TH).data;
    const pix: number[] = [];
    for (let y = 0; y < TH; y++) {
      for (let x = 0; x < TW; x++) {
        const o = (y * TW + x) * 4;
        if (Math.max(data[o], data[o + 1], data[o + 2]) > 24) pix.push(o);
      }
    }
    if (!pix.length) return;
    for (let i = 0; i < COUNT; i++) {
      const o = pix[Math.floor(Math.random() * pix.length)];
      const px = (o / 4) % TW;
      const py = Math.floor(o / 4 / TW);
      const r = data[o] / 255;
      const gg = data[o + 1] / 255;
      const b = data[o + 2] / 255;
      const lum = r * 0.3 + gg * 0.59 + b * 0.11;
      const x = ((px + Math.random()) / TW - 0.5) * W;
      const y = (0.5 - (py + Math.random()) / TH) * H;
      // relief: brighter, nearer the centre line = closer to the viewer
      const z = (lum - 0.3) * 0.25 + Math.cos((x / W) * Math.PI) * 0.15 + (Math.random() - 0.5) * 0.015;
      target.set([x, y, z], i * 3);
      color.set([r, gg, b], i * 3);
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aColor.needsUpdate = true;
  };
  img.src = '/stage/pratap-front.webp';

  // click: shatter from the point under the cursor
  const raycaster = new THREE.Raycaster();
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const hit = new THREE.Vector3();
  const lastRaw = new THREE.Vector2();
  let now = 0;
  const onDown = () => {
    raycaster.setFromCamera(lastRaw, camera);
    if (raycaster.ray.intersectPlane(plane, hit)) uniforms.uShock.value.set(hit.x, hit.y, 0, now);
  };
  el.addEventListener('pointerdown', onDown);

  let el0 = 0;
  let cycle = 0;

  return {
    scene,
    camera,
    dispose() {
      disposed = true;
      el.removeEventListener('pointerdown', onDown);
    },
    setMode(m: string) {
      const next = ELEMENTS[m] ?? 0;
      if (next === el0) return;
      uniforms.uElPrev.value = el0;
      uniforms.uEl.value = next;
      uniforms.uElMix.value = 0;
      el0 = next;
      cycle = 3.2; // show the new element straight away
      floorU.uCol.value.set([0xff6a1f, 0x8a8a96, 0x3aa0ff, 0x9a5cff][next]);
    },
    resize(w: number, h: number) {
      camera.position.z = w / h < 1 ? 11 : 8;
    },
    update({ t, dt, pointer, raw, hover }: Frame) {
      now = t;
      uniforms.uTime.value = t;
      lastRaw.copy(raw);
      uniforms.uElMix.value = Math.min(1, uniforms.uElMix.value + dt * 1.5);

      // loop: assembled 3 s -> dissolve 3.5 s -> drift 1 s -> reassemble 3 s
      cycle = (cycle + dt) % 10.5;
      let dis: number;
      if (cycle < 3) dis = 0;
      else if (cycle < 6.5) dis = THREE.MathUtils.smootherstep(cycle, 3, 6.5);
      else if (cycle < 7.5) dis = 1;
      else dis = 1 - THREE.MathUtils.smootherstep(cycle, 7.5, 10.5);
      uniforms.uDis.value = dis;

      raycaster.setFromCamera(raw, camera);
      if (raycaster.ray.intersectPlane(plane, hit)) uniforms.uCursor.value.lerp(hit, 0.3);
      uniforms.uCursorOn.value += ((hover ? 1 : 0) - uniforms.uCursorOn.value) * 0.1;

      statue.rotation.y = pointer.x * 0.35 + Math.sin(t * 0.3) * 0.1;
      floor.rotation.z = t * 0.05;
      camera.position.x += (pointer.x * 0.4 - camera.position.x) * 0.05;
      camera.position.y += (0.3 + pointer.y * 0.25 - camera.position.y) * 0.05;
      camera.lookAt(0, 0, 0);
    },
  };
}
