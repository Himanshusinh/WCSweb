import * as THREE from 'three';
import type { Frame } from './types';
import { snoise, helpers } from '@/lib/glsl';
import { loadGeometries } from '@/lib/models';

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
    uVideo: { value: videoTex },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec2 uSpot; uniform float uSpotOn; uniform vec4 uW;
      uniform float uF; uniform sampler2D uVideo;
      varying vec3 vW; varying vec3 vN;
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

        vec3 proj = c0 * uW.x + c1 * uW.y + c2 * uW.z + c3 * uW.w + c4 * uF;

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
  const SHOWS = { auto: -1, grid: 0, ripple: 1, fire: 2, mosaic: 3, film: 4 };
  const N_SHOWS = 5;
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
    update({ t, pointer, raw, hover }: Frame) {
      uniforms.uTime.value = t;
      if (forced < 0) {
        const cyc = (t * 0.11) % N_SHOWS;
        target.set(phaseW(cyc, 0), phaseW(cyc, 1), phaseW(cyc, 2), phaseW(cyc, 3));
        filmTarget = phaseW(cyc, 4);
      } else {
        target.set(forced === 0 ? 1 : 0, forced === 1 ? 1 : 0, forced === 2 ? 1 : 0, forced === 3 ? 1 : 0);
        filmTarget = forced === 4 ? 1 : 0;
      }
      uniforms.uW.value.lerp(target, 0.06);
      uniforms.uF.value += (filmTarget - uniforms.uF.value) * 0.06;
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
