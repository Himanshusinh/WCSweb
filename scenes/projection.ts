import * as THREE from 'three';
import type { Frame } from './types';
import { snoise, helpers } from '@/lib/glsl';
import { loadGeometries } from '@/lib/models';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';

// Projection mapping: a classical facade with five looping "shows" projected onto it,
// one of them a real film clip mapped to the building's front. The cursor acts as a
// handheld light that paints onto the building.
export function createProjection() {
  // the film show: a looping clip, played only while it is on the facade
  const video = document.createElement('video');
  video.src = '/stage/projection-film.mp4';
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = 'auto';
  const videoTex = new THREE.VideoTexture(video);
  videoTex.colorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0a0a0f, 16, 32);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);

  const uniforms = {
    uTime: { value: 0 },
    uSpot: { value: new THREE.Vector2(0, 2) },
    uSpotOn: { value: 0 },
    uW: { value: new THREE.Vector4(1, 0, 0, 0) },
    uF: { value: 0 },
    uIvy: { value: 0 },
    uGrow: { value: 0 },
    uIll: { value: 0 },
    uVideo: { value: videoTex },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime, uIll;
      varying vec3 vW; varying vec3 vN; varying float vPush; varying vec3 vRest;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec4 w0 = modelMatrix * vec4(position, 1.0);
        vec3 n = normalize(mat3(modelMatrix) * normal);
        // illusion show: the front breaks into blocks that push out of the wall in waves
        vec2 cell = floor(w0.xy * vec2(2.2, 2.6));
        float hc = h21(cell);
        float wave = sin(uTime * 1.6 - w0.y * 0.9 - abs(w0.x) * 0.6 + hc * 2.5);
        float push = pow(max(0.0, wave), 3.0) * (0.15 + hc * 0.3) * uIll * step(0.5, n.z) * step(0.3, w0.y);
        vec4 w = w0 + vec4(0.0, 0.0, push, 0.0);
        vW = w.xyz;
        vRest = w0.xyz;
        vN = n;
        vPush = push;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec2 uSpot; uniform float uSpotOn; uniform vec4 uW;
      uniform float uF; uniform sampler2D uVideo; uniform float uIvy, uGrow, uIll;
      varying vec3 vW; varying vec3 vN; varying float vPush; varying vec3 vRest;
      ${snoise}
      ${helpers}
      float lineF(float x, float w){ return 1.0 - smoothstep(0.0, w, abs(fract(x) - 0.5)); }
      float phaseW(float cyc, float k){
        float d = abs(mod(cyc - k - 0.5 + 2.0, 4.0) - 2.0);
        return 1.0 - smoothstep(0.32, 0.55, d);
      }
      void main(){
        vec3 N = normalize(vN);
        float facing = clamp(dot(N, normalize(vec3(0.0, 0.2, 1.0))), 0.0, 1.0);
        float t = uTime;
        float cyc = mod(t * 0.11, 4.0);
        vec3 p = vW;

        // 0: blueprint grid + scanning bar
        float g = max(lineF(p.x * 2.5, 0.035), lineF(p.y * 2.5, 0.035));
        float scanY = mod(t * 1.4, 6.0) - 0.8;
        float sweep = exp(-abs(p.y - scanY) * 6.0);
        vec3 c0 = vec3(0.23, 0.91, 1.0) * (g * 0.9 + sweep * 1.3) + vec3(0.02, 0.08, 0.12);

        // 1: chromatic ripples from the centre
        float r = length(p.xy - vec2(0.0, 2.0));
        vec3 c1 = brand(r * 0.18 - t * 0.12) * (0.45 + 0.55 * smoothstep(-0.2, 1.0, sin(r * 9.0 - t * 4.0)));

        // 2: rising fire
        float n = snoise(vec3(p.x * 1.3, p.y * 1.3 - t * 1.1, t * 0.25));
        n += 0.5 * snoise(vec3(p.x * 3.0, p.y * 3.0 - t * 2.0, 3.0));
        float f = smoothstep(-0.1, 1.0, n + (2.2 - p.y) * 0.35);
        vec3 c2 = mix(vec3(0.4, 0.02, 0.0), vec3(1.0, 0.78, 0.3), f) * f * 1.5;

        // 3: pixel mosaic flicker
        vec2 cell = floor(p.xy * vec2(3.0, 6.0));
        float rnd = hash21(cell);
        float on = smoothstep(0.55, 0.9, sin(t * 2.2 + rnd * 40.0) * 0.5 + 0.5);
        vec2 cf = fract(p.xy * vec2(3.0, 6.0));
        float edge = step(0.06, cf.x) * step(0.06, cf.y);
        vec3 c3 = brand(rnd * 0.35 + 0.6 + t * 0.02) * on * edge * 1.2;

        // 4: the film, projected straight onto the front (x, y) of the building
        vec2 fuv = vec2((p.x + 3.6) / 7.2, clamp(p.y / 4.7, 0.0, 1.0));
        vec3 vid = texture2D(uVideo, fuv).rgb;
        vec3 c4 = vid * 1.45;

        // 5: greenery climbing the building: moss and glowing vine stems below the growth front
        float h = clamp(p.y / 4.9, 0.0, 1.0);
        float colD = abs(fract((p.x + 2.6) / 1.04 + 0.5) - 0.5) * 1.04;            // distance to the nearest column line
        float reach = h * 0.78 + colD * 0.22;
        float grown = smoothstep(reach + 0.02, reach - 0.04, uGrow);
        float stem1 = smoothstep(0.035, 0.0, abs(snoise(vec3(p.x * 2.2, p.y * 0.9, 3.0)) ));
        float stem2 = smoothstep(0.025, 0.0, abs(snoise(vec3(p.x * 4.5 + 7.0, p.y * 1.6, 9.0))));
        float moss = smoothstep(-0.2, 0.8, snoise(vec3(p.xy * 3.5, 1.7))) * 0.35;
        vec3 c5 = vec3(0.02, 0.06, 0.03)
                + vec3(0.12, 0.6, 0.22) * moss * grown
                + vec3(0.35, 1.0, 0.45) * (stem1 + stem2 * 0.6) * grown
                + vec3(0.8, 1.0, 0.5) * exp(-abs(reach - uGrow) * 40.0) * 0.6;      // bright growth front

        // 6: illusion: lit block faces, glowing cell edges, deep shadow in the gaps
        vec2 cq = fract(vRest.xy * vec2(2.2, 2.6));
        float cellEdge = 1.0 - smoothstep(0.0, 0.04, min(min(cq.x, 1.0 - cq.x), min(cq.y, 1.0 - cq.y)));
        float lift = smoothstep(0.0, 0.35, vPush);
        vec3 c6 = mix(vec3(0.03, 0.03, 0.05), vec3(0.95, 0.85, 0.65), lift) * (0.35 + 0.65 * clamp(dot(N, normalize(vec3(-0.4, 0.6, 0.7))), 0.0, 1.0))
                + vec3(1.0, 0.75, 0.35) * cellEdge * (0.25 + lift * 1.5)
                + vec3(0.3, 0.8, 1.0) * cellEdge * (1.0 - lift) * 0.3;

        vec3 proj = c0 * uW.x + c1 * uW.y + c2 * uW.z + c3 * uW.w + c4 * uF + c5 * uIvy + c6 * uIll;

        // handheld spotlight from the cursor
        float d = length(p.xy - uSpot);
        float spot = smoothstep(1.1, 0.0, d) * uSpotOn;
        float ring = smoothstep(0.03, 0.0, abs(d - 1.0)) * uSpotOn;
        proj = mix(proj, proj * 0.4 + vec3(1.0, 0.55, 0.25) * (0.6 + g * 1.5), spot * 0.85);
        proj += vec3(1.0, 0.6, 0.3) * ring * 0.8;

        vec3 L = normalize(vec3(0.3, 0.8, 0.5));
        vec3 base = vec3(0.075, 0.075, 0.09) * (0.35 + 0.65 * clamp(dot(N, L), 0.0, 1.0));
        vec3 col = base + proj * (0.1 + facing * 1.35);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const facade = new THREE.Group();

  /* ---------- greenery show: real leaves and flowers placed on the facade surface ---------- */
  const ivyU = { uGrow: uniforms.uGrow, uIvy: uniforms.uIvy, uTime: uniforms.uTime };
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.05, 0.03, 0.06, 0.09, 0, 0.14);
  leafShape.bezierCurveTo(-0.06, 0.09, -0.05, 0.03, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 6);
  const flowerShape = new THREE.Shape();
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const rr = 0.045 * (0.55 + 0.45 * Math.abs(Math.cos(a * 2.5)));
    if (i === 0) flowerShape.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else flowerShape.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  const flowerGeo = new THREE.ShapeGeometry(flowerShape, 1);
  const plantVert = /* glsl */ `
    attribute float aT; attribute float aR;
    uniform float uGrow, uIvy, uTime;
    varying float vR; varying float vFront; varying float vT;
    void main(){
      float s = smoothstep(aT, aT + 0.07, uGrow) * smoothstep(0.0, 0.25, uIvy);
      vec3 p = position * s;
      // sway in the breeze
      float sw = sin(uTime * 1.8 + aR * 40.0) * 0.18 * s;
      p.xz = mat2(cos(sw), -sin(sw), sin(sw), cos(sw)) * p.xz;
      vR = aR;
      vT = aT;
      vFront = exp(-abs(aT - uGrow) * 25.0);
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
    }
  `;
  const leafMat = new THREE.ShaderMaterial({
    uniforms: ivyU,
    side: THREE.DoubleSide,
    toneMapped: false,
    vertexShader: plantVert,
    fragmentShader: /* glsl */ `
      varying float vR; varying float vFront; varying float vT;
      void main(){
        vec3 a = vec3(0.05, 0.42, 0.16), b = vec3(0.35, 0.95, 0.3), c = vec3(0.1, 0.75, 0.45);
        vec3 col = mix(mix(a, b, fract(vR * 7.3)), c, fract(vR * 3.1) * 0.5);
        col *= 0.7 + 0.6 * vT;                      // younger leaves higher up are brighter
        col += vec3(0.8, 1.0, 0.45) * vFront * 0.9; // flash as each leaf unfurls
        gl_FragColor = vec4(col * 1.25, 1.0);
      }
    `,
  });
  const flowerMat = new THREE.ShaderMaterial({
    uniforms: ivyU,
    side: THREE.DoubleSide,
    toneMapped: false,
    vertexShader: plantVert,
    fragmentShader: /* glsl */ `
      varying float vR; varying float vFront; varying float vT;
      void main(){
        vec3 col = vR < 0.33 ? vec3(1.0, 0.35, 0.7) : vR < 0.66 ? vec3(1.0, 0.9, 0.95) : vec3(1.0, 0.75, 0.25);
        gl_FragColor = vec4(col * (1.3 + vFront), 1.0);
      }
    `,
  });
  function scatter(geo: THREE.BufferGeometry, plant: THREE.BufferGeometry, material: THREE.ShaderMaterial, count: number, delay: number, size: number) {
    const sampler = new MeshSurfaceSampler(new THREE.Mesh(geo)).build();
    const mesh = new THREE.InstancedMesh(plant, material, count);
    const aT = new Float32Array(count);
    const aR = new Float32Array(count);
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const spin = new THREE.Quaternion();
    const m4 = new THREE.Matrix4();
    const Z = new THREE.Vector3(0, 0, 1);
    let i = 0;
    let guard = 0;
    while (i < count && guard++ < count * 20) {
      sampler.sample(p, n);
      if (n.z < -0.3 || p.y < 0.05 || p.z < -0.8) continue; // front and sides only
      const h = Math.min(1, p.y / 4.9);
      const colD = Math.abs(((((p.x + 2.6) / 1.04 + 0.5) % 1) + 1) % 1 - 0.5) * 1.04;
      aT[i] = Math.min(1.25, h * 0.78 + colD * 0.22 + Math.random() * 0.06 + delay);
      aR[i] = Math.random();
      q.setFromUnitVectors(Z, n);
      spin.setFromAxisAngle(Z, Math.random() * Math.PI * 2);
      q.multiply(spin);
      const sc = size * (0.6 + Math.random() * 0.8);
      m4.compose(p.clone().addScaledVector(n, 0.012), q, new THREE.Vector3(sc, sc, sc));
      mesh.setMatrixAt(i, m4);
      i++;
    }
    mesh.count = i;
    mesh.geometry = plant.clone();
    mesh.geometry.setAttribute('aT', new THREE.InstancedBufferAttribute(aT, 1));
    mesh.geometry.setAttribute('aR', new THREE.InstancedBufferAttribute(aR, 1));
    mesh.frustumCulled = false;
    facade.add(mesh);
    return mesh;
  }
  function buildGreenery(geo: THREE.BufferGeometry) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    scatter(g, leafGeo, leafMat, 11000, 0, 0.85);
    scatter(g, flowerGeo, flowerMat, 1100, 0.1, 1.0);
    if (g !== geo) g.dispose();
  }
  // simple stand-in temple, swapped for the detailed Blender model (blender/facade.py) once it loads
  const blocks: THREE.Mesh[] = [];
  const add = (geo: THREE.BufferGeometry, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    facade.add(m);
    blocks.push(m);
    return m;
  };

  // steps & plinth
  add(new THREE.BoxGeometry(7.2, 0.18, 2.2), 0, 0.09, 0.3);
  add(new THREE.BoxGeometry(6.8, 0.18, 1.9), 0, 0.27, 0.2);
  add(new THREE.BoxGeometry(6.4, 0.18, 1.6), 0, 0.45, 0.1);
  // body wall
  add(new THREE.BoxGeometry(6.0, 2.6, 0.8), 0, 1.84, -0.35);
  // columns with capitals and bases
  for (let i = 0; i < 6; i++) {
    const x = -2.6 + i * 1.04;
    add(new THREE.CylinderGeometry(0.17, 0.19, 2.35, 24), x, 1.72, 0.45);
    add(new THREE.BoxGeometry(0.5, 0.12, 0.5), x, 2.95, 0.45);
    add(new THREE.BoxGeometry(0.46, 0.1, 0.46), x, 0.6, 0.45);
  }
  // entablature
  add(new THREE.BoxGeometry(6.6, 0.42, 1.5), 0, 3.22, 0.1);
  add(new THREE.BoxGeometry(6.8, 0.1, 1.6), 0, 3.47, 0.1);
  // pediment
  const tri = new THREE.Shape();
  tri.moveTo(-3.4, 0);
  tri.lineTo(3.4, 0);
  tri.lineTo(0, 1.15);
  tri.closePath();
  const ped = new THREE.ExtrudeGeometry(tri, { depth: 1.4, bevelEnabled: false });
  add(ped, 0, 3.52, -0.6);
  // door + windows (recessed blocks)
  add(new THREE.BoxGeometry(0.9, 1.5, 0.1), 0, 1.3, 0.08);
  [-1.56, 1.56].forEach((x) => add(new THREE.BoxGeometry(0.6, 0.9, 0.1), x, 1.9, 0.08));

  // ground receives spill from the projector
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), mat);
  ground.rotation.x = -Math.PI / 2;
  facade.add(ground);
  scene.add(facade);

  let disposed = false;
  loadGeometries('/models/facade.glb').then((geos) => {
    const geo = geos.get('facade');
    if (disposed || !geo) {
      geos.forEach((g) => g.dispose());
      return;
    }
    blocks.forEach((b) => {
      facade.remove(b);
      b.geometry.dispose();
    });
    facade.add(new THREE.Mesh(geo, mat));
    buildGreenery(geo);
  }).catch(() => { /* keep the stand-in temple */ });

  // projector beams: a faint cone from behind the camera
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(4.2, 9, 48, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.025, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  beam.rotation.x = Math.PI / 2;
  beam.position.set(0, 2.2, 5.0);

  const raycaster = new THREE.Raycaster();
  const hitPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.5);
  const hit = new THREE.Vector3();
  const look = new THREE.Vector3(0, 1.9, 0);
  let spotOn = 0;
  let forced = -1; // -1 = auto-cycle through the five shows
  const SHOWS = { auto: -1, grid: 0, ripple: 1, fire: 2, mosaic: 3, film: 4, greenery: 5, illusion: 6 };
  const N_SHOWS = 7;
  let ivyTarget = 0;
  let illTarget = 0;
  const target = new THREE.Vector4();
  let filmTarget = 0;
  const phaseW = (cyc: number, k: number) => {
    const d = Math.abs((((cyc - k - 0.5 + N_SHOWS / 2) % N_SHOWS) + N_SHOWS) % N_SHOWS - N_SHOWS / 2);
    return 1 - THREE.MathUtils.smoothstep(d, 0.32, 0.55);
  };

  return {
    scene,
    camera,
    dispose() {
      disposed = true;
      video.pause();
      video.removeAttribute('src');
      video.load();
      videoTex.dispose();
    },
    setMode(m: string) {
      forced = SHOWS[m as keyof typeof SHOWS] ?? -1;
    },
    resize(w: number, h: number) {
      camera.userData.dist = w / h < 1 ? 15 : 10.5;
    },
    update({ t, dt, pointer, raw, hover }: Frame) {
      uniforms.uTime.value = t;
      if (forced < 0) {
        const cyc = (t * 0.11) % N_SHOWS;
        target.set(phaseW(cyc, 0), phaseW(cyc, 1), phaseW(cyc, 2), phaseW(cyc, 3));
        filmTarget = phaseW(cyc, 4);
        ivyTarget = phaseW(cyc, 5);
        illTarget = phaseW(cyc, 6);
      } else {
        target.set(forced === 0 ? 1 : 0, forced === 1 ? 1 : 0, forced === 2 ? 1 : 0, forced === 3 ? 1 : 0);
        filmTarget = forced === 4 ? 1 : 0;
        ivyTarget = forced === 5 ? 1 : 0;
        illTarget = forced === 6 ? 1 : 0;
      }
      uniforms.uW.value.lerp(target, 0.06);
      uniforms.uF.value += (filmTarget - uniforms.uF.value) * 0.06;
      uniforms.uIvy.value += (ivyTarget - uniforms.uIvy.value) * 0.06;
      uniforms.uIll.value += (illTarget - uniforms.uIll.value) * 0.06;
      // greenery grows up the building while its show is on, then recedes
      const g = uniforms.uGrow.value + (ivyTarget > 0.5 ? dt * 0.16 : -dt * 0.6);
      uniforms.uGrow.value = Math.min(1.35, Math.max(0, g));
      // only decode the clip while it is (about to be) on the building
      if (uniforms.uF.value > 0.01 || filmTarget > 0) {
        if (video.paused) video.play().catch(() => {});
      } else if (!video.paused) {
        video.pause();
      }
      const dist = camera.userData.dist || 10.5;
      const a = Math.sin(t * 0.12) * 0.28 + pointer.x * 0.12;
      camera.position.set(Math.sin(a) * dist, 2.4 + pointer.y * 0.4, Math.cos(a) * dist);
      camera.lookAt(look);
      camera.updateMatrixWorld();

      raycaster.setFromCamera(raw, camera);
      if (raycaster.ray.intersectPlane(hitPlane, hit)) uniforms.uSpot.value.lerp(new THREE.Vector2(hit.x, hit.y), 0.25);
      spotOn += ((hover ? 1 : 0) - spotOn) * 0.08;
      uniforms.uSpotOn.value = spotOn;
    },
  };
}
