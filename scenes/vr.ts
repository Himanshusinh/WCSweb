import * as THREE from 'three';
import type { Frame, SceneCtx } from './types';
import { buildHuman, NECK_Y } from '@/lib/human';
import { loadHuman } from '@/lib/models';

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

function makeHeadset() {
  const headset = new THREE.Group();

  const bodyGeo = new THREE.ExtrudeGeometry(roundedRect(2.2, 1.15, 0.42), {
    depth: 0.7, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.09, bevelSegments: 8, curveSegments: 32,
  });
  bodyGeo.center();
  const body = new THREE.Mesh(bodyGeo, new THREE.MeshPhysicalMaterial({ color: 0xecebef, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.2 }));
  headset.add(body);

  const visorGeo = new THREE.ExtrudeGeometry(roundedRect(2.08, 1.0, 0.36), {
    depth: 0.08, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 8, curveSegments: 32,
  });
  visorGeo.center();
  const visor = new THREE.Mesh(visorGeo, new THREE.MeshPhysicalMaterial({
    color: 0x050507, roughness: 0.04, metalness: 0.3, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.35, iridescenceThicknessRange: [200, 700],
  }));
  visor.position.z = 0.47;
  headset.add(visor);

  const ledMat = new THREE.MeshBasicMaterial({ color: 0x3be8ff, toneMapped: false });
  const led = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.022, 0.02), ledMat);
  led.position.set(0, -0.36, 0.57);
  headset.add(led);

  // tracking cameras
  [[-0.78, 0.3], [0.78, 0.3], [-0.78, -0.3], [0.78, -0.3]].forEach(([x, y]) => {
    const c = new THREE.Mesh(new THREE.CircleGeometry(0.055, 24), new THREE.MeshBasicMaterial({ color: 0x1a1a22 }));
    c.position.set(x, y, 0.565);
    headset.add(c);
    const g = new THREE.Mesh(new THREE.CircleGeometry(0.02, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    g.position.set(x, y, 0.567);
    headset.add(g);
  });

  // strap
  const strap = new THREE.Mesh(
    new THREE.TorusGeometry(1.0, 0.1, 16, 64, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x24242b, roughness: 0.9 })
  );
  strap.rotation.x = -Math.PI / 2;
  strap.scale.set(1.2, 1.25, 0.55);
  strap.position.z = -0.1;
  headset.add(strap);

  // face cushion
  const cushionGeo = new THREE.ExtrudeGeometry(roundedRect(2.0, 0.95, 0.38), { depth: 0.14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.05, bevelSegments: 4, curveSegments: 24 });
  cushionGeo.center();
  const cushion = new THREE.Mesh(cushionGeo, new THREE.MeshStandardMaterial({ color: 0x2b2b33, roughness: 1 }));
  cushion.position.z = -0.46;
  headset.add(cushion);

  return { headset, led, ledMat, strap };
}

function labelTexture(text: string) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.font = '500 26px "JetBrains Mono", ui-monospace, monospace';
  g.fillStyle = '#ff3b3b';
  g.beginPath();
  g.arc(16, 32, 7, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.textBaseline = 'middle';
  g.fillText(text, 34, 33);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// soft round glow, used for halos and the window backlight
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// rising / drifting glowing particles (used both inside the headset world and around the user)
type MoteOpts = { count: number; inner: number; outer: number; height: number; size: number; px?: number; spin?: number };
function makeMotes({ count, inner, outer, height, size, px = 1, spin = 0.1 }: MoteOpts) {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = inner + Math.sqrt(Math.random()) * (outer - inner);
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = Math.random() * height;
    pos[i * 3 + 2] = Math.sin(a) * r;
    seed[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const uniforms = {
    uTime: { value: 0 },
    uA: { value: new THREE.Color(0.23, 0.91, 1.0) },
    uB: { value: new THREE.Color(0.85, 0.2, 0.75) },
    uC: { value: new THREE.Color(1.0, 0.75, 0.2) },
    uH: { value: height },
    uSize: { value: size * px },
    uSpin: { value: spin },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    vertexShader: /* glsl */ `
      attribute float aSeed; uniform float uTime, uH, uSize, uSpin; uniform vec3 uA, uB, uC;
      varying vec3 vC; varying float vA;
      void main(){
        vec3 p = position;
        float sp = 0.15 + aSeed * 0.45;
        p.y = mod(p.y + uTime * sp, uH);
        float a = uTime * uSpin * (0.5 + aSeed);
        p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * (0.6 + aSeed * 1.4) / -mv.z;
        gl_Position = projectionMatrix * mv;
        vC = aSeed < 0.4 ? uA : (aSeed < 0.8 ? uB : uC);
        float life = p.y / uH;
        vA = smoothstep(0.0, 0.12, life) * smoothstep(1.0, 0.6, life) * (0.55 + 0.45 * sin(uTime * 3.0 + aSeed * 50.0));
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vC; varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        a = a * a;
        gl_FragColor = vec4(vC * a * vA * 1.6, a * vA);
      }
    `,
  });
  return { points: new THREE.Points(geo, mat), uniforms };
}

// light ribbon spiralling around the viewer: a band of colour flows along it
function makeRibbon(phase: number, radius: number, turns: number) {
  const pts = [];
  for (let i = 0; i <= 240; i++) {
    const u = i / 240;
    const a = u * Math.PI * 2 * turns + phase;
    const r = radius * (0.8 + 0.2 * Math.sin(u * 11 + phase));
    pts.push(new THREE.Vector3(Math.cos(a) * r, -1.5 + u * 6.5, Math.sin(a) * r));
  }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 480, 0.045, 8, false);
  const uniforms = { uTime: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uPhase: { value: phase }, uGain: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: /* glsl */ `
      uniform float uTime, uPhase, uGain; uniform vec3 uA, uB; varying vec2 vUv;
      void main(){
        float f = fract(vUv.x * 3.0 - uTime * 0.22 + uPhase);
        float pulse = smoothstep(0.0, 0.45, f) * smoothstep(1.0, 0.55, f);
        vec3 c = mix(uA, uB, 0.5 + 0.5 * sin(vUv.x * 9.0 + uTime * 0.7));
        float a = 0.12 + pulse * 0.88;
        gl_FragColor = vec4(c * (0.5 + pulse * 1.8) * uGain, a * uGain);
      }
    `,
  });
  return { mesh: new THREE.Mesh(geo, mat), uniforms };
}

// VR: a person wearing the headset, plus a live window showing exactly what
// they see inside the headset. As their head turns, the view pans with it.
// The virtual world "leaks" into the real room: its light, motes and shards
// surround the user, and everything re-colours with the chosen world.
export function createVr({ envMap, renderer }: SceneCtx) {
  const glowTex = glowTexture();
  const px = renderer.getPixelRatio();

  /* ---------------- the virtual world (what the user sees) ---------------- */
  const world = new THREE.Scene();
  const worldBg = new THREE.Color(0x07060c);
  const worldFog = new THREE.Fog(0x07060c, 10, 34);
  world.background = worldBg;
  world.fog = worldFog;
  const eye = new THREE.PerspectiveCamera(70, 1.6, 0.05, 90);
  eye.rotation.order = 'YXZ';
  eye.position.set(0, 0.2, 0);

  // aurora sky dome
  const skyU = { uTime: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uH: { value: new THREE.Color() }, uBg: { value: new THREE.Color() }, uStars: { value: 0 } };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(42, 48, 24),
    new THREE.ShaderMaterial({
      uniforms: skyU,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: /* glsl */ `
        uniform float uTime, uStars; uniform vec3 uA, uB, uH, uBg; varying vec3 vP;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec3 d = normalize(vP);
          float h = d.y;
          float az = atan(d.z, d.x);
          float t = uTime * 0.12;
          // aurora curtains
          float w = sin(az * 3.0 + t * 2.0 + sin(az * 7.0 - t * 3.0) * 0.6);
          float w2 = sin(az * 5.0 - t * 1.4 + 1.7);
          float curtain = pow(0.5 + 0.5 * w, 3.0) + 0.6 * pow(0.5 + 0.5 * w2, 4.0);
          float band = smoothstep(0.02, 0.22, h) * smoothstep(0.85, 0.3, h);
          float streak = 0.6 + 0.4 * sin(az * 60.0 + h * 8.0 + t * 4.0);
          vec3 aur = mix(uA, uB, 0.5 + 0.5 * sin(az * 2.0 + t + h * 3.0)) * curtain * band * streak;
          vec3 col = uBg * 6.0 + aur * 0.85;
          col += uH * exp(-abs(h) * 9.0) * 0.55;            // horizon glow
          // stars
          vec2 cell = floor(vec2(az * 60.0, h * 60.0));
          float st = step(0.992 - uStars * 0.01, h21(cell)) * (0.5 + 0.5 * sin(uTime * 2.5 + h21(cell + 2.0) * 40.0));
          col += vec3(st) * smoothstep(0.05, 0.4, h) * (0.35 + uStars * 0.65);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  world.add(sky);

  // Coral world: a 360° panorama wrapped round the viewer, so turning the head reveals the reef
  const panoTex = new THREE.TextureLoader().load('/stage/vr-coral-pano.webp');
  panoTex.colorSpace = THREE.SRGBColorSpace;
  panoTex.wrapS = THREE.RepeatWrapping;
  panoTex.anisotropy = 8;
  const PANO_R = 26;
  const PANO_H = (2 * Math.PI * PANO_R) / 4; // keeps the image's 4:1 shape
  const panoU = { uMap: { value: panoTex }, uTime: { value: 0 }, uOn: { value: 0 } };
  const pano = new THREE.Mesh(
    new THREE.CylinderGeometry(PANO_R, PANO_R, PANO_H, 128, 1, true),
    new THREE.ShaderMaterial({
      uniforms: panoU,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform float uTime, uOn; varying vec2 vUv;
        void main(){
          vec2 uv = vec2(1.0 - vUv.x, vUv.y); // seen from inside: un-mirror
          // gentle underwater sway
          uv.x += sin(uv.y * 18.0 + uTime * 0.8) * 0.0015;
          uv.y += sin(uv.x * 40.0 + uTime * 0.6) * 0.002;
          vec3 c = texture2D(uMap, uv).rgb;
          // caustic shimmer and a slow pulse of the glowing life
          float ca = sin(uv.x * 220.0 + uTime * 1.3) * sin(uv.y * 90.0 - uTime * 1.1);
          float glow = smoothstep(0.35, 0.9, max(c.r, max(c.g, c.b)));
          c += c * smoothstep(0.6, 1.0, ca) * 0.3 + c * glow * (0.25 + 0.25 * sin(uTime * 1.7 + uv.x * 30.0));
          float edge = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.8, vUv.y);
          gl_FragColor = vec4(c * 1.12, uOn * edge);
        }
      `,
    })
  );
  pano.position.y = 0.2;
  pano.renderOrder = -1;
  world.add(pano);

  // Ramayan world: our own 360° VR film (Ramayan VR), played on a sphere round the viewer.
  // The video only downloads once this world is shown.
  const ramVideo = document.createElement('video');
  ramVideo.muted = true;
  ramVideo.loop = true;
  ramVideo.playsInline = true;
  ramVideo.preload = 'none';
  ramVideo.crossOrigin = 'anonymous';
  const ramTex = new THREE.VideoTexture(ramVideo);
  ramTex.colorSpace = THREE.SRGBColorSpace;
  const ramU = { uMap: { value: ramTex }, uOn: { value: 0 } };
  const ramSphere = new THREE.Mesh(
    new THREE.SphereGeometry(30, 64, 32),
    new THREE.ShaderMaterial({
      uniforms: ramU,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform float uOn; varying vec2 vUv;
        void main(){
          vec3 c = texture2D(uMap, vec2(1.0 - vUv.x, vUv.y)).rgb;
          gl_FragColor = vec4(c * 1.05, uOn);
        }
      `,
    })
  );
  ramSphere.position.y = 0.2;
  ramSphere.rotation.y = Math.PI / 2; // face the film's front
  ramSphere.renderOrder = -1;
  world.add(ramSphere);

  const gridU = { uTime: { value: 0 }, uA: { value: new THREE.Color(0.23, 0.91, 1.0) }, uB: { value: new THREE.Color(0.85, 0.2, 0.75) }, uStars: { value: 0 }, uFade: { value: 1 } };
  const grid = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.ShaderMaterial({
      uniforms: gridU,
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uA, uB; uniform float uStars, uFade; varying vec3 vW;
        float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          vec2 p = vW.xz * 0.9;
          p.y += uTime * 1.2;
          vec2 g = abs(fract(p) - 0.5);
          vec2 fw = fwidth(p) * 1.2;
          float line = 1.0 - min(smoothstep(0.0, fw.x, 0.5 - g.x) , smoothstep(0.0, fw.y, 0.5 - g.y));
          float d = length(vW.xz);
          vec3 c = mix(uA, uB, smoothstep(2.0, 16.0, d));
          float fade = 1.0 - smoothstep(6.0, 30.0, d);
          // energy rings rolling out from the viewer
          float ring = exp(-abs(fract(d * 0.12 - uTime * 0.25) - 0.5) * 22.0);
          vec2 cell = floor(vW.xz * 3.0);
          float star = step(0.985, h21(cell)) * (0.5 + 0.5 * sin(uTime * 3.0 + h21(cell + 3.0) * 30.0)) * uStars;
          float a = line * (1.0 - uStars * 0.75) * (0.7 + ring * 1.6) + star + ring * 0.12;
          gl_FragColor = vec4(c * a * 1.3, a * fade * 0.9 * uFade);
        }
      `,
    })
  );
  grid.rotation.x = -Math.PI / 2;
  grid.position.y = -1.6;
  world.add(grid);

  // horizon sun (striped disc) with a halo
  const sunU = { uA: { value: new THREE.Color(1.0, 0.35, 0.12) }, uB: { value: new THREE.Color(0.85, 0.2, 0.75) }, uTime: { value: 0 }, uFade: { value: 1 } };
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(6, 64),
    new THREE.ShaderMaterial({
      uniforms: sunU, transparent: true, depthWrite: false, fog: false, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: /* glsl */ `
        uniform vec3 uA, uB; uniform float uTime, uFade; varying vec2 vUv;
        void main(){
          float bands = step(0.5, fract(vUv.y * 14.0 - uTime * 0.3)) + step(0.55, vUv.y);
          vec3 c = mix(uB, uA, vUv.y);
          gl_FragColor = vec4(c * 1.25, clamp(bands, 0.0, 1.0) * 0.95 * uFade);
        }
      `,
    })
  );
  sun.position.set(0, 2.2, -30);
  world.add(sun);
  const sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff7a3a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  sunHalo.scale.setScalar(30);
  sunHalo.position.set(0, 2.2, -31);
  world.add(sunHalo);

  // portals ahead of the viewer
  const portal = new THREE.Mesh(
    new THREE.TorusGeometry(2.2, 0.04, 8, 200),
    new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, toneMapped: false })
  );
  portal.position.set(0, 0.4, -7);
  world.add(portal);
  const portal2 = portal.clone();
  portal2.material = portal.material.clone();
  portal2.material.color.set(0x3be8ff);
  portal2.material.opacity = 0.6;
  portal2.scale.setScalar(1.15);
  portal2.position.copy(portal.position);
  world.add(portal2);
  const portalCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  portalCore.scale.setScalar(5.5);
  portalCore.position.copy(portal.position);
  world.add(portalCore);

  // light ribbons spiralling around the viewer
  const ribbons = [makeRibbon(0, 5.2, 1.6), makeRibbon(2.1, 6.4, 1.3), makeRibbon(4.2, 4.4, 1.9)];
  const ribbonGroup = new THREE.Group();
  ribbons.forEach((r) => ribbonGroup.add(r.mesh));
  world.add(ribbonGroup);

  // drifting motes all around
  const worldMotes = makeMotes({ count: 1400, inner: 1.5, outer: 16, height: 9, size: 34, px: 1, spin: 0.03 });
  worldMotes.points.position.y = -2;
  world.add(worldMotes.points);

  // floating shapes with glowing halos, all around the viewer, so turning the head reveals more
  const shapes = new THREE.Group();
  const geos = [new THREE.OctahedronGeometry(0.4), new THREE.IcosahedronGeometry(0.38), new THREE.TetrahedronGeometry(0.42), new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.TorusGeometry(0.3, 0.1, 10, 28), new THREE.TorusKnotGeometry(0.22, 0.07, 64, 8)];
  const N_SHAPES = 26;
  for (let i = 0; i < N_SHAPES; i++) {
    const m = new THREE.Mesh(
      geos[i % geos.length],
      new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: i % 3 === 0, transparent: true, opacity: 0.95, toneMapped: false })
    );
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.setScalar(1.6);
    m.add(halo);
    m.userData = { r: 3.0 + (i % 5) * 0.9, a: (i / N_SHAPES) * Math.PI * 2, y: ((i * 37) % 10) / 10 * 3.0 - 1.0, s: 0.05 + ((i * 13) % 7) / 60, slot: i % 3, halo };
    shapes.add(m);
  }
  world.add(shapes);

  /* ---------------- the real room (what we see) ---------------- */
  const scene = new THREE.Scene();
  scene.environment = envMap;
  scene.fog = new THREE.Fog(0x0a0a0f, 12, 30);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0.6, 10);

  const key = new THREE.DirectionalLight(0xffffff, 0.75);
  key.position.set(3, 5, 6);
  const rim = new THREE.DirectionalLight(0x3be8ff, 4.2);
  rim.position.set(-5, 2, -4);
  const rim2 = new THREE.DirectionalLight(0xff5a1f, 2.6);
  rim2.position.set(5, 0, -3);
  const under = new THREE.PointLight(0xd92ebf, 2.5, 3.2, 2); // world light spilling up from the play area
  scene.add(key, rim, rim2, under, new THREE.AmbientLight(0xffffff, 0.12));

  // person
  const person = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0x4c4a55, roughness: 0.38, metalness: 0.45, envMapIntensity: 0.55 });
  const { body, head: headGeo, hands } = buildHuman({ seg: 28, pose: 'vr' });
  const bodyMesh = new THREE.Mesh(body, skin);
  person.add(bodyMesh);
  const head = new THREE.Group();
  head.position.y = NECK_Y;
  head.rotation.order = 'YXZ';
  const headMesh = new THREE.Mesh(headGeo, skin);
  head.add(headMesh);
  // the sculpted Blender mannequin (blender/human.py) replaces the stand-in when it loads
  let disposed = false;
  loadHuman().then((h) => {
    if (disposed) return;
    bodyMesh.geometry.dispose();
    headMesh.geometry.dispose();
    bodyMesh.geometry = h.bodyVr;
    headMesh.geometry = h.headVr;
    h.a.dispose();
    h.aLow.dispose();
  }).catch(() => { /* keep the stand-in */ });
  person.add(head);

  // headset on the head
  const { headset, led, ledMat, strap } = makeHeadset();
  strap.visible = false;
  headset.scale.setScalar(0.19);
  headset.position.set(0, 0.2, 0.235);
  head.add(headset);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.026, 12, 48), new THREE.MeshStandardMaterial({ color: 0x24242b, roughness: 0.9 }));
  band.rotation.x = Math.PI / 2;
  band.scale.set(1, 1.12, 1);
  band.position.set(0, 0.21, 0.02);
  head.add(band);
  // the glow of the displays leaking out around the visor
  const visorGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x3be8ff, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
  visorGlow.scale.set(0.75, 0.5, 1);
  visorGlow.position.set(0, 0.2, 0.36);
  head.add(visorGlow);

  // controllers
  const ctrlMat = new THREE.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.4 });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x3be8ff, toneMapped: false });
  const trails: THREE.Sprite[] = [];
  for (const side of ['R', 'L'] as const) {
    const c = new THREE.Group();
    c.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.1, 6, 12), ctrlMat));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.01, 8, 24), ringMat);
    ring.position.y = 0.09;
    ring.rotation.x = Math.PI / 2.4;
    c.add(ring);
    const cg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x3be8ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    cg.scale.setScalar(0.32);
    cg.position.y = 0.09;
    c.add(cg);
    trails.push(cg);
    c.position.copy(hands[side]);
    c.rotation.x = side === 'R' ? -1.1 : -0.5;
    person.add(c);
  }

  scene.add(person);

  // everything around the user that belongs to the play area
  const area = new THREE.Group();
  scene.add(area);
  const floorY = -1.76;

  const polar = new THREE.PolarGridHelper(2.6, 16, 5, 64, 0x2c2c38, 0x1c1c25);
  polar.position.y = floorY;
  area.add(polar);
  const boundMat = new THREE.MeshBasicMaterial({ color: 0x3be8ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, toneMapped: false });
  const bound = new THREE.Mesh(new THREE.RingGeometry(1.22, 1.26, 96), boundMat);
  bound.rotation.x = -Math.PI / 2;
  bound.position.y = floorY + 0.005;
  area.add(bound);
  // floor glow that takes the colours of the world
  const floorU = { uTime: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() } };
  const floorGlow = new THREE.Mesh(
    new THREE.CircleGeometry(2.4, 96),
    new THREE.ShaderMaterial({
      uniforms: floorU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uA, uB; varying vec2 vUv;
        void main(){
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          float ang = atan(p.y, p.x);
          float swirl = 0.5 + 0.5 * sin(ang * 3.0 + r * 6.0 - uTime * 1.4);
          float rings = exp(-abs(fract(r * 2.2 - uTime * 0.45) - 0.5) * 16.0);
          vec3 c = mix(uA, uB, swirl);
          float a = (smoothstep(1.0, 0.0, r) * 0.22 + rings * 0.35 * smoothstep(1.0, 0.3, r)) * (0.6 + 0.4 * swirl);
          gl_FragColor = vec4(c * a, a);
        }
      `,
    })
  );
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.y = floorY + 0.004;
  area.add(floorGlow);

  // motes rising from the play area: the virtual world bleeding into the room
  const roomMotes = makeMotes({ count: 520, inner: 0.35, outer: 1.5, height: 2.6, size: 70, px, spin: 0.25 });
  roomMotes.points.position.y = floorY;
  area.add(roomMotes.points);

  // holographic shards orbiting the user
  const shards = new THREE.Group();
  const shardGeos = [new THREE.OctahedronGeometry(0.05), new THREE.TetrahedronGeometry(0.06), new THREE.IcosahedronGeometry(0.045)];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(shardGeos[i % 3], new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, wireframe: i % 4 === 0, toneMapped: false }));
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    h.scale.setScalar(0.28);
    m.add(h);
    m.userData = { r: 0.75 + (i % 4) * 0.16, a: (i / 16) * Math.PI * 2, y: -1.4 + ((i * 7) % 16) / 16 * 2.0, s: 0.25 + (i % 5) * 0.08, slot: i % 3, halo: h };
    shards.add(m);
  }
  area.add(shards);

  // live "headset view" window
  const rt = new THREE.WebGLRenderTarget(960, 600, { samples: 4 });
  const screen = new THREE.Group();
  const SW = 3.4;
  const SH = SW / 1.6;
  const backlight = new THREE.Mesh(
    new THREE.PlaneGeometry(SW * 1.6, SH * 1.9),
    new THREE.MeshBasicMaterial({ map: glowTex, color: 0x3be8ff, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  backlight.position.z = -0.05;
  screen.add(backlight);
  const view = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: rt.texture, toneMapped: false }));
  screen.add(view);
  const frameMat = new THREE.LineBasicMaterial({ color: 0x3be8ff, transparent: true, opacity: 0.9, toneMapped: false });
  const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(SW + 0.08, SH + 0.08)), frameMat);
  screen.add(frame);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.24), new THREE.MeshBasicMaterial({ map: labelTexture('LIVE · WHAT THEY SEE'), transparent: true, depthWrite: false }));
  label.position.set(-SW / 2 + 0.95, SH / 2 + 0.22, 0);
  screen.add(label);
  scene.add(screen);

  // dotted line linking the headset to its view
  const linkGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const linkMat = new THREE.LineDashedMaterial({ color: 0x3be8ff, dashSize: 0.08, gapSize: 0.08, transparent: true, opacity: 0.6 });
  const link = new THREE.Line(linkGeo, linkMat);
  scene.add(link);
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();

  // a: grid near / sky curtain 1, b: grid far / curtain 2, p1/p2: portals, sa/sb: sun, h: horizon glow
  const THEMES = {
    coral: { a: [0.2, 0.95, 1.0], b: [1.0, 0.3, 0.75], p1: [1.0, 0.45, 0.8], p2: [0.25, 0.95, 1.0], sa: [0.5, 0.9, 1.0], sb: [0.9, 0.3, 0.9], h: [0.15, 0.55, 1.0], bg: [0.002, 0.005, 0.012], stars: 0, pano: 1, ram: 0 },
    ramayan: { a: [1.0, 0.75, 0.35], b: [1.0, 0.45, 0.15], p1: [1.0, 0.7, 0.3], p2: [1.0, 0.9, 0.6], sa: [1.0, 0.85, 0.5], sb: [1.0, 0.5, 0.2], h: [1.0, 0.65, 0.3], bg: [0.01, 0.008, 0.004], stars: 0, pano: 0, ram: 1 },
    synthwave: { a: [0.23, 0.91, 1.0], b: [0.95, 0.2, 0.8], p1: [1.0, 0.4, 0.12], p2: [0.23, 0.91, 1.0], sa: [1.0, 0.75, 0.2], sb: [0.95, 0.2, 0.75], h: [1.0, 0.3, 0.5], bg: [0.003, 0.002, 0.01], stars: 0.2, pano: 0, ram: 0 },
    galaxy: { a: [0.55, 0.45, 1.0], b: [0.15, 0.85, 0.9], p1: [0.75, 0.4, 1.0], p2: [0.4, 0.95, 1.0], sa: [0.85, 0.85, 1.0], sb: [0.4, 0.2, 0.95], h: [0.35, 0.3, 1.0], bg: [0.001, 0.001, 0.005], stars: 1, pano: 0, ram: 0 },
    museum: { a: [1.0, 0.8, 0.45], b: [1.0, 0.45, 0.2], p1: [1.0, 0.82, 0.5], p2: [1.0, 0.55, 0.3], sa: [1.0, 0.92, 0.7], sb: [0.95, 0.45, 0.2], h: [1.0, 0.6, 0.3], bg: [0.008, 0.005, 0.002], stars: 0, pano: 0, ram: 0 },
  };
  let theme: (typeof THEMES)[keyof typeof THEMES] = THEMES.coral;
  const tc = new THREE.Color();
  const lc = (c: THREE.Color, a: number[], k = 0.05) => c.lerp(tc.setRGB(a[0], a[1], a[2]), k);
  const slot = (i: number) => (i === 0 ? theme.a : i === 1 ? theme.b : theme.p1);

  // ease every theme-driven colour towards the current world (k = 1 snaps)
  const applyTheme = (k: number) => {
    lc(gridU.uA.value, theme.a, k);
    lc(gridU.uB.value, theme.b, k);
    lc(skyU.uA.value, theme.a, k);
    lc(skyU.uB.value, theme.b, k);
    lc(skyU.uH.value, theme.h, k);
    lc(skyU.uBg.value, theme.bg, k);
    lc(portal.material.color, theme.p1, k);
    lc(portal2.material.color, theme.p2, k);
    lc(sunU.uA.value, theme.sa, k);
    lc(sunU.uB.value, theme.sb, k);
    lc(sunHalo.material.color, theme.sb, k);
    lc(worldBg, theme.bg, k);
    worldFog.color.copy(worldBg);
    skyU.uStars.value += (theme.stars - skyU.uStars.value) * k;
    gridU.uStars.value += (theme.stars * 0.6 - gridU.uStars.value) * k;
    panoU.uOn.value += (theme.pano - panoU.uOn.value) * k;
    ramU.uOn.value += (theme.ram - ramU.uOn.value) * k;
    const imm = Math.max(panoU.uOn.value, ramU.uOn.value); // an image world is showing
    gridU.uFade.value = 1 - imm * 0.8 - ramU.uOn.value * 0.2;
    sunU.uFade.value = 1 - imm;
    sunHalo.material.opacity = 0.55 * (1 - imm);
    ribbons.forEach((rb) => { rb.uniforms.uGain.value = 1 - panoU.uOn.value * 0.75 - ramU.uOn.value * 0.85; });
    ribbons.forEach((r, i) => {
      lc(r.uniforms.uA.value, i === 1 ? theme.b : theme.a, k);
      lc(r.uniforms.uB.value, i === 2 ? theme.p2 : theme.p1, k);
    });
    for (const u of [worldMotes.uniforms, roomMotes.uniforms]) {
      lc(u.uA.value, theme.a, k);
      lc(u.uB.value, theme.b, k);
      lc(u.uC.value, theme.sa, k);
    }
  };
  applyTheme(1);
  floorU.uA.value.fromArray(theme.a);
  floorU.uB.value.fromArray(theme.b);

  let narrow = false;
  let baseY = 0;
  const look = { yaw: 0, pitch: 0 };

  return {
    scene,
    camera,
    dispose() {
      disposed = true;
      rt.dispose();
      // the headset world is a separate scene, so free it here
      world.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        mats.forEach((mat) => mat.dispose());
      });
      panoTex.dispose();
      ramVideo.pause();
      ramVideo.removeAttribute('src');
      ramVideo.load();
      ramTex.dispose();
      glowTex.dispose();
    },
    setMode(m: string) {
      theme = THEMES[m as keyof typeof THEMES] || THEMES.coral;
      if (theme.ram && !ramVideo.src) ramVideo.src = '/stage/vr-ramayan-360.mp4';
    },
    resize(w: number, h: number) {
      narrow = w / h < 1.1;
      if (narrow) {
        camera.position.z = 12.5;
        person.position.set(-0.85, -0.55, 0);
        person.scale.setScalar(0.82);
        screen.position.set(0.55, 1.75, 0.4);
        screen.scale.setScalar(0.78);
      } else {
        camera.position.z = 10;
        person.position.set(-1.55, -0.05, 0);
        person.scale.setScalar(1);
        screen.position.set(1.65, 0.75, 0.3);
        screen.scale.setScalar(1);
      }
      area.position.copy(person.position);
      area.scale.setScalar(person.scale.x);
      baseY = person.position.y;
      under.position.set(person.position.x, floorY * person.scale.x + person.position.y + 0.4, 0.6);
      screen.rotation.y = narrow ? -0.1 : -0.28;
    },
    update({ t, pointer, hover }: Frame) {
      // where the user looks: follows your cursor on hover, otherwise looks around by itself
      const ty = hover ? pointer.x * 1.6 : 0.15 + Math.sin(t * 0.35) * 0.7 + Math.sin(t * 0.13) * 0.15;
      const tp = hover ? -pointer.y * 0.7 : Math.sin(t * 0.5) * 0.18 - 0.05;
      look.yaw += (THREE.MathUtils.clamp(ty, -1, 1) - look.yaw) * 0.06;
      look.pitch += (THREE.MathUtils.clamp(tp, -0.4, 0.4) - look.pitch) * 0.06;

      person.rotation.y = 0.8 + look.yaw * 0.25; // 3/4 view, turned towards the view window
      head.rotation.y = look.yaw * 0.75;
      head.rotation.x = look.pitch;
      person.position.y = baseY + Math.sin(t * 1.6) * 0.008; // breathing

      // the eye camera mirrors the head inside the virtual world
      eye.rotation.y = look.yaw * 1.4;
      eye.rotation.x = -look.pitch;

      /* ---- theme colours, eased ---- */
      applyTheme(0.05);
      ribbons.forEach((r) => { r.uniforms.uTime.value = t; });
      worldMotes.uniforms.uTime.value = t;
      roomMotes.uniforms.uTime.value = t;

      /* ---- inside the headset ---- */
      gridU.uTime.value = t;
      skyU.uTime.value = t;
      sunU.uTime.value = t;
      panoU.uTime.value = t;
      // only decode the 360° film while its world is (about to be) visible
      if (theme.ram || ramU.uOn.value > 0.01) {
        if (ramVideo.src && ramVideo.paused) ramVideo.play().catch(() => {});
      } else if (!ramVideo.paused) ramVideo.pause();
      shapes.visible = ramU.uOn.value < 0.95;
      portal.rotation.z = t * 0.2;
      portal2.rotation.z = -t * 0.15;
      const beat = Math.pow(Math.sin(t * 2.2) * 0.5 + 0.5, 3.0);
      portal.scale.setScalar(1 + beat * 0.05);
      portalCore.material.opacity = 0.25 + beat * 0.3;
      lc(portalCore.material.color, theme.p2, 0.08);
      ribbonGroup.rotation.y = t * 0.08;
      shapes.children.forEach((o, i) => {
        const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
        const u = m.userData;
        const a = u.a + t * u.s;
        m.position.set(Math.cos(a) * u.r, u.y + Math.sin(t + i) * 0.25, Math.sin(a) * u.r);
        m.rotation.x = t * (0.4 + u.s);
        m.rotation.y = t * 0.6;
        lc(m.material.color, slot(u.slot), 0.06);
        u.halo.material.color.copy(m.material.color);
        u.halo.material.opacity = (0.35 + 0.25 * Math.sin(t * 2 + i)) * (1 - panoU.uOn.value * 0.6);
        m.material.opacity = 0.95 - panoU.uOn.value * 0.55;
      });

      /* ---- the real room ---- */
      const k = Math.sin(t * 3) * 0.5 + 0.5;
      lc(ledMat.color, theme.p2, 0.08);
      led.scale.x = 0.3 + k * 0.7;
      lc(rim.color, theme.a, 0.04);
      lc(rim2.color, theme.p1, 0.04);
      lc(under.color, theme.b, 0.04);
      under.intensity = 1.5 + beat * 2.5;
      lc(visorGlow.material.color, theme.p2, 0.06);
      visorGlow.material.opacity = 0.35 + k * 0.35;
      lc(ringMat.color, theme.p2, 0.06);
      trails.forEach((g) => g.material.color.copy(ringMat.color));
      lc(boundMat.color, theme.a, 0.05);
      boundMat.opacity = 0.55 + beat * 0.4;
      lc(floorU.uA.value, theme.a);
      lc(floorU.uB.value, theme.b);
      floorU.uTime.value = t;
      shards.children.forEach((o, i) => {
        const m = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
        const u = m.userData;
        const a = u.a + t * u.s;
        m.position.set(Math.cos(a) * u.r, u.y + Math.sin(t * 1.3 + i) * 0.12, Math.sin(a) * u.r);
        m.rotation.set(t * 1.2 + i, t * 0.8, 0);
        lc(m.material.color, slot(u.slot), 0.06);
        u.halo.material.color.copy(m.material.color);
      });
      lc(frameMat.color, theme.a, 0.05);
      lc(backlight.material.color, theme.b, 0.04);
      backlight.material.opacity = 0.28 + beat * 0.18;
      lc(linkMat.color, theme.a, 0.05);

      // render the headset view into the window
      renderer.setRenderTarget(rt);
      renderer.render(world, eye);
      renderer.setRenderTarget(null);

      // link line from the headset to the window
      headset.getWorldPosition(tmpA);
      tmpB.set(-SW / 2, -SH / 2 + 0.3, 0).applyMatrix4(screen.matrixWorld);
      linkGeo.setFromPoints([tmpA, tmpB]);
      link.computeLineDistances();

      camera.position.x = pointer.x * 0.3;
      camera.lookAt(0, narrow ? 0.4 : 0.1, 0);
    },
  };
}
