import * as THREE from 'three';
import type { Frame, SceneCtx } from './types';

// 3D animation & modelling: our own character (Maharana Pratap, built and rendered
// in-house in Unreal Engine) on a turntable. The 360° turn is 48 rendered frames
// packed into one atlas (public/stage/pratap-turntable.webp); moving the cursor
// turns him. A scanning plane sweeps across him, switching between the modelling
// passes: wireframe topology, clay and the final render.

const N_FRAMES = 48;
const COLS = 8;
const ROWS = 6;
const TILE_W = 448;
const TILE_H = 388;

export function createModel3d({ envMap }: SceneCtx) {
  const scene = new THREE.Scene();
  scene.environment = envMap;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0.6, 7.5);
  camera.lookAt(0, 0, 0);

  const atlas = new THREE.TextureLoader().load('/stage/pratap-turntable.webp', () => { uniforms.uReady.value = 1; });
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 8;
  atlas.generateMipmaps = false;
  atlas.minFilter = THREE.LinearFilter;

  const uniforms = {
    uAtlas: { value: atlas },
    uReady: { value: 0 },
    uFrame: { value: 0 },
    uScan: { value: 0.5 },
    uScanOn: { value: 1 },
    uWire: { value: 0 },
    uClay: { value: 0 },
    uTime: { value: 0 },
  };

  // character billboard, sized to the frame's aspect; his pedestal sits on the turntable
  const H = 3.7;
  const W = H * (TILE_W / TILE_H);
  const character = new THREE.Mesh(
    new THREE.PlaneGeometry(W, H),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas; uniform float uReady, uFrame, uScan, uScanOn, uWire, uClay, uTime;
        varying vec2 vUv;
        const float COLS = ${COLS.toFixed(1)}, ROWS = ${ROWS.toFixed(1)}, N = ${N_FRAMES.toFixed(1)};
        vec2 tile(float f, vec2 uv){
          f = mod(f, N);
          vec2 c = vec2(mod(f, COLS), floor(f / COLS));
          return vec2((c.x + uv.x) / COLS, 1.0 - (c.y + 1.0 - uv.y) / ROWS);
        }
        vec3 frameAt(float f, vec2 uv){ return texture2D(uAtlas, tile(f, clamp(uv, 0.002, 0.998))).rgb; }
        float lumAt(float f, vec2 uv){ return dot(frameAt(f, uv), vec3(0.299, 0.587, 0.114)); }
        void main(){
          vec2 uv = vUv;
          float f0 = floor(uFrame);
          float k = fract(uFrame);
          vec3 c = mix(frameAt(f0, uv), frameAt(f0 + 1.0, uv), k);
          float lum = dot(c, vec3(0.299, 0.587, 0.114));
          float mask = smoothstep(0.03, 0.1, max(c.r, max(c.g, c.b)));

          // wireframe pass: edges of the render (Sobel) over a topology grid
          vec2 px = vec2(1.0 / ${TILE_W.toFixed(1)}, 1.0 / ${TILE_H.toFixed(1)});
          float tl = lumAt(f0, uv + px * vec2(-1, 1)), t = lumAt(f0, uv + px * vec2(0, 1)), tr = lumAt(f0, uv + px * vec2(1, 1));
          float l = lumAt(f0, uv + px * vec2(-1, 0)), r = lumAt(f0, uv + px * vec2(1, 0));
          float bl = lumAt(f0, uv + px * vec2(-1, -1)), b = lumAt(f0, uv + px * vec2(0, -1)), br = lumAt(f0, uv + px * vec2(1, -1));
          float gx = -tl - 2.0 * l - bl + tr + 2.0 * r + br;
          float gy = -bl - 2.0 * b - br + tl + 2.0 * t + tr;
          float edge = smoothstep(0.05, 0.35, length(vec2(gx, gy)));
          vec2 g = abs(fract(uv * vec2(70.0, 60.0)) - 0.5);
          float gridL = smoothstep(0.42, 0.5, max(g.x, g.y));
          float dots = smoothstep(0.12, 0.0, length(fract(uv * vec2(70.0, 60.0)) - 0.5));
          vec3 wireCol = vec3(0.3, 0.95, 1.0) * (edge * 1.6 + gridL * 0.35) + vec3(1.0) * dots * 0.5;
          float wireA = clamp(edge * 1.2 + gridL * 0.35 + dots * 0.5, 0.0, 1.0) * mask;

          // clay pass: one warm grey material, shaded by the render's light
          vec3 clay = vec3(0.86, 0.83, 0.78) * (0.18 + 1.35 * pow(lum, 0.85));

          // which pass: either set by the mode or split by the scanner
          float wire = uWire;
          float side = smoothstep(uScan - 0.004, uScan + 0.004, uv.x); // 1 = right of the scan line
          wire = mix(wire, 1.0 - side, uScanOn);
          vec3 solid = mix(c * 1.08, clay, uClay);
          vec3 col = mix(solid, wireCol, wire);
          float a = mix(mask, wireA, wire);

          // glowing scan bar
          float bar = exp(-abs(uv.x - uScan) * 220.0) * uScanOn * smoothstep(0.02, 0.2, uv.y) * smoothstep(0.98, 0.8, uv.y);
          col += vec3(0.3, 0.95, 1.0) * bar * 1.5;
          a = max(a, bar * 0.8);
          gl_FragColor = vec4(col, a * uReady);
        }
      `,
    })
  );
  character.position.y = 0.28;
  scene.add(character);

  // scanner frame in 3D
  const scanner = new THREE.Group();
  const scanFrame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(0.01, H * 0.92)),
    new THREE.LineBasicMaterial({ color: 0x4ff0ff, transparent: true, opacity: 0.7 })
  );
  scanner.add(scanFrame);
  scene.add(scanner);

  // turntable
  const table = new THREE.PolarGridHelper(2.6, 24, 6, 96, 0x3a3a48, 0x23232c);
  table.position.y = -1.6;
  scene.add(table);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xc9a46a, side: THREE.DoubleSide, transparent: true, opacity: 0.9 });
  const tableRing = new THREE.Mesh(new THREE.RingGeometry(2.55, 2.6, 128), ringMat);
  tableRing.rotation.x = -Math.PI / 2;
  tableRing.position.y = -1.59;
  scene.add(tableRing);
  // tick marks that turn with the character
  const ticks = new THREE.Group();
  for (let i = 0; i < 48; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.02, i % 4 === 0 ? 0.22 : 0.1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: i % 4 === 0 ? 0.6 : 0.25, side: THREE.DoubleSide }));
    const a = (i / 48) * Math.PI * 2;
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -a;
    m.position.set(Math.sin(a) * 2.75, -1.59, Math.cos(a) * 2.75);
    ticks.add(m);
  }
  scene.add(ticks);

  let mode = 'scan';
  let wire = 0;
  let clay = 0;
  let scanOn = 1;
  let frame = 0;
  let spin = 0;

  return {
    scene,
    camera,
    setMode(m: string) {
      mode = m;
    },
    resize(w: number, h: number) {
      camera.position.z = w / h < 1 ? 10.5 : 7.5;
    },
    update({ t, dt, pointer, hover }: Frame) {
      uniforms.uTime.value = t;
      // turn: spins by itself, the cursor takes over while you hover
      spin += dt * (N_FRAMES / 14); // a full turn every 14 s
      if (hover) {
        const want = ((pointer.x + 1) / 2) * N_FRAMES;
        const cur = ((frame % N_FRAMES) + N_FRAMES) % N_FRAMES;
        let d = want - cur;
        if (d > N_FRAMES / 2) d -= N_FRAMES;
        if (d < -N_FRAMES / 2) d += N_FRAMES;
        frame += d * 0.12;
        spin = frame;
      } else {
        frame += (spin - frame) * 0.5;
      }
      uniforms.uFrame.value = ((frame % N_FRAMES) + N_FRAMES) % N_FRAMES;
      ticks.rotation.y = -(frame / N_FRAMES) * Math.PI * 2;

      wire += ((mode === 'wire' ? 1 : 0) - wire) * 0.08;
      clay += ((mode === 'clay' ? 1 : 0) - clay) * 0.08;
      scanOn += ((mode === 'scan' ? 1 : 0) - scanOn) * 0.1;
      uniforms.uWire.value = wire;
      uniforms.uClay.value = clay;
      uniforms.uScanOn.value = scanOn;
      const s = 0.5 + Math.sin(t * 0.55) * 0.3;
      uniforms.uScan.value = s;
      scanner.visible = scanOn > 0.05;
      scanner.position.set((s - 0.5) * W, character.position.y, 0.01);
      (scanFrame.material as THREE.LineBasicMaterial).opacity = 0.7 * scanOn;

      camera.position.x += (pointer.x * 0.25 - camera.position.x) * 0.05;
      camera.position.y += (0.6 + pointer.y * 0.2 - camera.position.y) * 0.05;
      camera.lookAt(0, 0.1, 0);
    },
  };
}
