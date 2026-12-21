import * as THREE from 'three';
import type { Frame, SceneCtx } from './types';
import { snoise } from '@/lib/glsl';

// VFX: a GPU fire tornado with embers and shockwave rings. The cursor steers the wind.
export function createVfx({ renderer }: SceneCtx) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  camera.position.set(0, 0.7, 7);
  camera.lookAt(0, 0.5, 0);

  const shared = {
    uTime: { value: 0 }, uPtr: { value: new THREE.Vector2() }, uPR: { value: renderer.getPixelRatio() },
    uC0: { value: new THREE.Color(1.0, 0.95, 0.75) }, uC1: { value: new THREE.Color(1.0, 0.42, 0.06) }, uC2: { value: new THREE.Color(0.45, 0.04, 0.03) },
    uAlphaMul: { value: 1 }, uSizeMul: { value: 1 }, uGround: { value: new THREE.Color(1.0, 0.38, 0.08) },
  };
  const PRESETS = {
    fire: { c0: [1.0, 0.95, 0.75], c1: [1.0, 0.42, 0.06], c2: [0.45, 0.04, 0.03], alpha: 1, size: 1, ground: [1.0, 0.38, 0.08], ring: [0.23, 0.91, 1.0] },
    smoke: { c0: [0.55, 0.55, 0.6], c1: [0.32, 0.32, 0.36], c2: [0.12, 0.12, 0.14], alpha: 0.75, size: 1.7, ground: [0.25, 0.25, 0.3], ring: [0.6, 0.6, 0.65] },
    water: { c0: [0.8, 1.0, 1.0], c1: [0.15, 0.6, 1.0], c2: [0.02, 0.12, 0.4], alpha: 0.9, size: 0.85, ground: [0.1, 0.45, 1.0], ring: [0.6, 0.95, 1.0] },
    magic: { c0: [1.0, 1.0, 1.0], c1: [0.85, 0.2, 0.75], c2: [0.23, 0.91, 1.0], alpha: 1, size: 0.9, ground: [0.6, 0.15, 0.8], ring: [1.0, 0.35, 0.12] },
  };
  let preset = PRESETS.fire;

  type SystemOpts = { height: number; spread: number; size: number; spin: number; speed: number; alpha: number };
  function system(count: number, { height, spread, size, spin, speed, alpha }: SystemOpts) {
    const rand = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      rand[i * 4] = Math.random();
      rand[i * 4 + 1] = speed * (0.6 + Math.random() * 0.8);
      rand[i * 4 + 2] = 0.3 + Math.random() * 0.9;
      rand[i * 4 + 3] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute('aRand', new THREE.BufferAttribute(rand, 4));
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...shared, uHeight: { value: height }, uSpread: { value: spread }, uSize: { value: size }, uSpin: { value: spin }, uAlpha: { value: alpha } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        uniform float uTime, uPR, uHeight, uSpread, uSize, uSpin, uSizeMul;
        uniform vec2 uPtr;
        attribute vec4 aRand;
        varying float vLife;
        ${snoise}
        void main(){
          float life = fract(uTime * aRand.y + aRand.x);
          float ang = aRand.w * 6.2831 + life * uSpin + uTime * 0.7;
          float rad = mix(0.12, uSpread, pow(life, 1.5)) * aRand.z;
          vec3 p = vec3(cos(ang) * rad, life * uHeight - 1.9, sin(ang) * rad);
          vec3 q = p * 0.7 + vec3(0.0, -uTime * 0.6, 0.0);
          p += vec3(snoise(q), snoise(q + 7.3) * 0.4, snoise(q + 13.1)) * 0.45 * life;
          p.x += uPtr.x * life * life * 2.2;
          p.z += uPtr.y * life * life * 1.2;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = mix(0.55, 0.2, life) * (0.5 + aRand.z * 0.7) * uSize * uSizeMul * uPR / -mv.z * smoothstep(0.0, 0.08, life);
          vLife = life;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uAlpha, uAlphaMul; uniform vec3 uC0, uC1, uC2;
        varying float vLife;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          vec3 c = mix(uC0, uC1, smoothstep(0.0, 0.3, vLife));
          c = mix(c, uC2, smoothstep(0.35, 0.95, vLife));
          float fade = smoothstep(0.0, 0.12, vLife) * (1.0 - smoothstep(0.55, 1.0, vLife));
          gl_FragColor = vec4(c, a * fade * uAlpha * uAlphaMul);
        }
      `,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    return pts;
  }

  const fire = system(9000, { height: 4.2, spread: 1.25, size: 110, spin: 7, speed: 0.38, alpha: 0.34 });
  const embers = system(700, { height: 6.5, spread: 3.2, size: 22, spin: 3, speed: 0.16, alpha: 1.0 });
  scene.add(fire, embers);

  // glowing ground
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.ShaderMaterial({
      uniforms: shared,
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uGround; varying vec2 vUv;
        void main(){
          vec2 p = (vUv - 0.5) * 16.0;
          float r = length(p);
          float flick = 0.85 + 0.15 * sin(uTime * 13.0) * sin(uTime * 7.3);
          vec3 c = uGround * exp(-r * 0.9) * 0.9 * flick;
          float grid = max(smoothstep(0.03, 0.0, abs(fract(p.x) - 0.5) - 0.47), smoothstep(0.03, 0.0, abs(fract(p.y) - 0.5) - 0.47));
          c += vec3(0.3, 0.35, 0.45) * grid * 0.12 * exp(-r * 0.25);
          gl_FragColor = vec4(c, 1.0 - smoothstep(4.0, 8.0, r));
        }
      `,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.92;
  scene.add(ground);

  // water/shockwave rings
  const rings = [0, 1, 2].map((i) => {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.96, 1.0, 96),
      new THREE.MeshBasicMaterial({ color: 0x3be8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = -1.9;
    m.userData.offset = i / 3;
    scene.add(m);
    return m;
  });

  const tmpC = new THREE.Color();
  const lerpC = (c: THREE.Color, arr: number[]) => c.lerp(tmpC.setRGB(arr[0], arr[1], arr[2]), 0.06);

  return {
    scene,
    camera,
    setMode(m: string) {
      preset = PRESETS[m as keyof typeof PRESETS] || PRESETS.fire;
    },
    resize(w: number, h: number) {
      camera.position.z = w / h < 1 ? 10 : 7.4;
    },
    update({ t, pointer }: Frame) {
      shared.uTime.value = t;
      lerpC(shared.uC0.value, preset.c0);
      lerpC(shared.uC1.value, preset.c1);
      lerpC(shared.uC2.value, preset.c2);
      lerpC(shared.uGround.value, preset.ground);
      rings.forEach((r) => lerpC(r.material.color, preset.ring));
      shared.uAlphaMul.value += (preset.alpha - shared.uAlphaMul.value) * 0.06;
      shared.uSizeMul.value += (preset.size - shared.uSizeMul.value) * 0.06;
      shared.uPtr.value.copy(pointer);
      rings.forEach((r) => {
        const k = (t * 0.35 + r.userData.offset) % 1;
        r.scale.setScalar(0.5 + k * 4.5);
        r.material.opacity = (1 - k) * 0.5;
      });
      scene.rotation.y = Math.sin(t * 0.2) * 0.2;
    },
  };
}
