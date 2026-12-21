import * as THREE from 'three';
import type { Frame, SceneCtx } from './types';
import { snoise, helpers } from '@/lib/glsl';
import { loadHuman } from '@/lib/models';

const MAX_RIPPLES = 12;

// soft round glow texture (floor light pools, lens flares)
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.3, 'rgba(255,255,255,0.4)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Interactive immersive room: a cutaway 360° projection room. Murals are projected
// round all three walls (the ocean one drifts so the whale swims round the room),
// projector beams cut through drifting haze, and the surfaces ripple in colour
// wherever the visitor (your cursor) touches them.
export function createRoom({ renderer }: SceneCtx) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 100);
  const glowTex = glowTexture();
  const px = renderer.getPixelRatio();
  const loader = new THREE.TextureLoader();
  const mural = (url: string) => {
    const t = loader.load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  };
  const bloomTex = mural('/stage/room-bloom-mural.webp');
  // Forest: real four-wall show from our Nanhi immersive room, as one 4 x 1 wrap video
  const forestVideo = document.createElement('video');
  forestVideo.muted = true;
  forestVideo.loop = true;
  forestVideo.playsInline = true;
  forestVideo.preload = 'none';
  const forestTex = new THREE.VideoTexture(forestVideo);
  forestTex.colorSpace = THREE.SRGBColorSpace;
  forestTex.wrapS = THREE.RepeatWrapping;
  const oceanTex = mural('/stage/room-ocean-mural.webp');

  const W = 8;
  const H = 4.2;
  const D = 7;

  const ripples = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, -100, 0, -100));
  const uniforms = {
    uTime: { value: 0 },
    uRipples: { value: ripples },
    uCursor: { value: new THREE.Vector3(0, -100, 0) },
    uCursorOn: { value: 0 },
    uTheme: { value: new THREE.Vector4(0, 0, 0, 0) }, // aurora, ocean, galaxy, grid
    uBloom: { value: 1 },
    uBloomMap: { value: bloomTex },
    uOceanMap: { value: oceanTex },
    uForestMap: { value: forestTex },
    uForest: { value: 0 },
  };

  const wallMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN;
      void main(){
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec4 uRipples[${MAX_RIPPLES}];
      uniform vec3 uCursor; uniform float uCursorOn; uniform vec4 uTheme; uniform float uBloom;
      uniform sampler2D uBloomMap, uOceanMap, uForestMap; uniform float uForest;
      varying vec3 vW; varying vec3 vN;
      ${snoise}
      ${helpers}
      float n2(vec3 p, float t){ return snoise(vec3(p.x * 0.4 - t * 0.05, p.y * 0.4, p.z * 0.4)); }
      // gallery palette: magenta -> violet -> cyan -> amber (no muddy greens)
      vec3 gpal(float t){
        t = fract(t) * 4.0;
        vec3 c0 = vec3(1.0, 0.18, 0.62), c1 = vec3(0.52, 0.28, 1.0), c2 = vec3(0.15, 0.78, 1.0), c3 = vec3(1.0, 0.58, 0.18);
        if (t < 1.0) return mix(c0, c1, smoothstep(0.0, 1.0, t));
        if (t < 2.0) return mix(c1, c2, smoothstep(1.0, 2.0, t));
        if (t < 3.0) return mix(c2, c3, smoothstep(2.0, 3.0, t));
        return mix(c3, c0, smoothstep(3.0, 4.0, t));
      }

      // distance travelled round the walls: left (front to back), back, right (back to front)
      float wallS(vec3 p, vec3 n){
        if (n.x > 0.5) return ${(D / 2).toFixed(1)} - p.z;
        if (n.x < -0.5) return ${(D + W).toFixed(1)} + p.z + ${(D / 2).toFixed(1)};
        return ${D.toFixed(1)} + p.x + ${(W / 2).toFixed(1)};
      }
      // a 4:1 mural wrapped once round the ${(2 * D + W).toFixed(0)} m of wall, with a slight shimmer
      vec3 muralAt(sampler2D map, vec3 p, vec3 n, float isFloor, float scroll){
        float L = ${(2 * D + W).toFixed(1)};
        float s = wallS(p, n);
        vec2 uv = vec2(s / L + scroll, 0.5 + (p.y - ${(H / 2).toFixed(2)}) / (L * 0.25));
        if (isFloor > 0.5) uv = vec2((${D.toFixed(1)} + p.x + ${(W / 2).toFixed(1)}) / L + scroll, 0.2 + (p.z + ${(D / 2).toFixed(1)}) * 0.01);
        uv.y += sin(uv.x * 90.0 + uTime * 0.9) * 0.0018;
        uv.x += sin(uv.y * 30.0 + uTime * 0.6) * 0.0012;
        return texture2D(map, uv).rgb;
      }

      void main(){
        vec3 p = vW;
        float isFloor = step(0.5, vN.y);
        // surface coords that run continuously around the room
        vec2 suv = vec2(p.x + p.z, p.y + isFloor * p.z);

        vec3 q = vec3(p.x * 0.22 + p.z * 0.22, p.y * 0.3 - uTime * 0.12, uTime * 0.08);
        float n = snoise(q);
        n += 0.5 * snoise(q * 2.1 + 3.0);
        float bands = smoothstep(-0.4, 0.9, n);

        // theme: bloom (the flower mural, glowing and drifting over liquid colour)
        float lq = snoise(vec3(suv * 0.35, uTime * 0.1));
        float lq2 = snoise(vec3(suv * 0.8 + lq, uTime * 0.15 + 4.0));
        vec3 liquid = gpal(lq * 0.35 + suv.x * 0.03 + uTime * 0.02) * (0.04 + 0.16 * smoothstep(-0.2, 1.0, lq2))
                    + gpal(lq + 0.5 + uTime * 0.02) * smoothstep(0.045, 0.0, abs(lq2)) * 0.45;
        vec3 bm = muralAt(uBloomMap, p, vN, isFloor, uTime * 0.004);
        float bb = smoothstep(0.35, 0.95, max(bm.r, max(bm.g, bm.b)));
        vec3 blm = bm * (1.15 + bb * (0.35 + 0.35 * sin(uTime * 1.6 + suv.x * 2.5))) + liquid * (1.0 - bb);

        // theme: aurora
        vec3 aur = gpal(n * 0.25 + p.y * 0.08 + uTime * 0.03) * (0.12 + 0.95 * bands);
        // theme: ocean (the whale mural drifts round the room, caustics play over it)
        float ca = abs(snoise(vec3(p.xz * 0.9 + p.y * 0.4, uTime * 0.35)));
        vec3 om = muralAt(uOceanMap, p, vN, isFloor, -uTime * 0.012);
        float rays = pow(max(0.0, sin(suv.x * 1.7 + sin(uTime * 0.3) * 0.6)), 6.0) * smoothstep(1.0, ${H.toFixed(1)}, p.y) * (1.0 - isFloor);
        vec3 oce = om * 1.2 + vec3(0.4, 0.95, 1.0) * smoothstep(0.12, 0.0, ca) * 0.35 + vec3(0.3, 0.8, 1.0) * rays * 0.25;

        // theme: galaxy
        vec2 sc = floor((p.xy + p.zz) * 14.0);
        float st = step(0.985, hash21(sc)) * (0.6 + 0.4 * sin(uTime * 2.0 + hash21(sc + 1.0) * 20.0));
        vec3 gal = vec3(0.02, 0.01, 0.05) + vec3(0.6, 0.15, 0.85) * smoothstep(0.0, 1.0, n) * 0.6 + vec3(0.15, 0.55, 1.0) * smoothstep(0.3, 1.2, n2(p, uTime)) * 0.45 + vec3(st);
        // theme: tron grid
        vec2 wg = abs(fract((p.xy + p.zy) * 1.5) - 0.5);
        float gl = smoothstep(0.46, 0.5, max(wg.x, wg.y));
        float sweep = exp(-abs(fract(p.y * 0.25 - uTime * 0.3) - 0.5) * 18.0);
        vec3 gcol = pal(uTime * 0.04 + p.x * 0.05);
        vec3 trn = vec3(0.01, 0.02, 0.04) + gcol * gl * (0.4 + sweep * 1.2) + pal(uTime * 0.04 + 0.5) * sweep * 0.3;

        // theme: forest (the real show wraps all four walls of a 30 m perimeter; we see three of them)
        float sw = wallS(p, vN);
        vec2 fuv = vec2(sw / ${(2 * (D + W)).toFixed(1)} + 0.125, clamp(p.y / ${H.toFixed(1)}, 0.0, 1.0));
        if (isFloor > 0.5) fuv = vec2((${D.toFixed(1)} + p.x + ${(W / 2).toFixed(1)}) / ${(2 * (D + W)).toFixed(1)} + 0.125, 0.04 + (p.z + ${(D / 2).toFixed(1)}) * 0.004);
        vec3 fst = texture2D(uForestMap, fuv).rgb * mix(1.1, 0.45, isFloor);

        vec3 col = blm * uBloom + aur * uTheme.x + oce * uTheme.y + gal * uTheme.z + trn * uTheme.w + fst * uForest;
        col *= mix(1.0, 0.6, isFloor);

        // floor grid
        vec2 fg = abs(fract(p.xz * 1.2) - 0.5);
        float floorLines = smoothstep(0.47, 0.5, max(fg.x, fg.y)) * isFloor;
        col += vec3(0.8, 0.85, 1.0) * floorLines * 0.12;

        // ripples: each one its own colour
        for (int i = 0; i < ${MAX_RIPPLES}; i++){
          vec4 r = uRipples[i];
          float age = uTime - r.w;
          if (age < 0.0 || age > 4.0) continue;
          float d = distance(p, r.xyz);
          float radius = age * 2.0;
          float ring = smoothstep(0.22, 0.0, abs(d - radius)) * exp(-age * 0.85);
          float ring2 = smoothstep(0.12, 0.0, abs(d - radius * 0.62)) * exp(-age * 1.2);
          float inner = smoothstep(radius, 0.0, d) * exp(-age * 1.6) * 0.3;
          vec3 rc = gpal(float(i) * 0.173 + r.w * 0.05);
          col += rc * ring * 1.6 + vec3(1.0) * ring * 0.35 + gpal(float(i) * 0.173 + 0.4) * ring2 * 0.8 + rc * inner;
        }
        // visitor glow
        float cd = distance(p, uCursor);
        col += gpal(uTime * 0.1) * exp(-cd * 2.0) * uCursorOn * 1.1;

        // soften room corners
        float edgeX = (${(W / 2).toFixed(1)} - abs(p.x));
        float edgeY = min(p.y, ${H.toFixed(1)} - p.y);
        float edgeZ = (p.z + ${(D / 2).toFixed(1)});
        float e = 1e3;
        if (abs(vN.x) < 0.5) e = min(e, edgeX);
        if (abs(vN.y) < 0.5) e = min(e, edgeY);
        if (abs(vN.z) < 0.5) e = min(e, edgeZ);
        col *= 0.55 + 0.45 * smoothstep(0.0, 0.9, e);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const walls: THREE.Mesh[] = [];
  const addWall = (w: number, h: number, pos: THREE.Vector3, rot: THREE.Euler) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 1, 1), wallMat);
    m.position.copy(pos);
    m.rotation.set(rot.x, rot.y, rot.z);
    scene.add(m);
    walls.push(m);
  };
  addWall(W, H, new THREE.Vector3(0, H / 2, -D / 2), new THREE.Euler(0, 0, 0));
  addWall(D, H, new THREE.Vector3(-W / 2, H / 2, 0), new THREE.Euler(0, Math.PI / 2, 0));
  addWall(D, H, new THREE.Vector3(W / 2, H / 2, 0), new THREE.Euler(0, -Math.PI / 2, 0));
  addWall(W, D, new THREE.Vector3(0, 0, 0), new THREE.Euler(-Math.PI / 2, 0, 0));

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ color: 0x07070a, side: THREE.DoubleSide }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = H;
  scene.add(ceiling);

  // cutaway outline of the room
  const outline = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, D)),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18 })
  );
  outline.position.y = H / 2;
  scene.add(outline);

  // projectors on the ceiling, each throwing a visible beam through the haze
  const projMat = new THREE.MeshBasicMaterial({ color: 0x1c1c24 });
  const beamU = { uTime: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } };
  const beams: THREE.Mesh[] = [];
  const lenses: THREE.Sprite[] = [];
  ([[-2.5, new THREE.Vector3(-1.7, -2.4, -5.1)], [0, new THREE.Vector3(0, -2.0, -5.3)], [2.5, new THREE.Vector3(1.7, -2.4, -5.1)]] as [number, THREE.Vector3][]).forEach(([x, aim], i) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.4), projMat);
    p.position.set(x, H - 0.15, 1.8);
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    l.position.set(0, 0, -0.205);
    l.rotation.y = Math.PI;
    p.add(l);
    const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    flare.scale.setScalar(0.7);
    flare.position.set(0, 0, -0.25);
    p.add(flare);
    lenses.push(flare);
    scene.add(p);

    const L = aim.length();
    const geo = new THREE.ConeGeometry(1.5, L, 40, 1, true);
    geo.translate(0, -L / 2, 0); // apex at the lens
    const beam = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        uniforms: { ...beamU, uL: { value: L }, uSeed: { value: i * 3.7 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `
          uniform float uL; varying float vT; varying vec3 vN; varying vec3 vV; varying vec3 vLocal;
          void main(){
            vT = -position.y / uL;
            vLocal = position;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vN = normalize(normalMatrix * normal);
            vV = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime, uSeed; uniform vec3 uTint; varying float vT; varying vec3 vN; varying vec3 vV; varying vec3 vLocal;
          ${helpers}
          void main(){
            float facing = pow(abs(dot(normalize(vN), normalize(vV))), 1.4);
            float along = (1.0 - vT) * smoothstep(0.0, 0.08, vT);
            float a = atan(vLocal.x, vLocal.z);
            float streaks = 0.65 + 0.35 * sin(a * 9.0 + uTime * 0.6 + uSeed) * sin(a * 4.0 - uTime * 0.4);
            vec3 c = mix(vec3(1.0), pal(uSeed * 0.1 + uTime * 0.05 + vT * 0.3), 0.55) * uTint;
            float alpha = facing * along * streaks * 0.12;
            gl_FragColor = vec4(c * alpha, alpha);
          }
        `,
      })
    );
    beam.position.set(x, H - 0.15, 1.6);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), aim.clone().normalize());
    scene.add(beam);
    beams.push(beam);
  });

  // haze: slow motes catching the projector light
  const MOTES = 700;
  const mPos = new Float32Array(MOTES * 3);
  const mSeed = new Float32Array(MOTES);
  for (let i = 0; i < MOTES; i++) {
    mPos[i * 3] = (Math.random() - 0.5) * (W - 0.4);
    mPos[i * 3 + 1] = Math.random() * H;
    mPos[i * 3 + 2] = (Math.random() - 0.5) * (D - 0.4);
    mSeed[i] = Math.random();
  }
  const mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  mGeo.setAttribute('aSeed', new THREE.BufferAttribute(mSeed, 1));
  const moteU = { uTime: { value: 0 }, uPx: { value: px } };
  const motes = new THREE.Points(
    mGeo,
    new THREE.ShaderMaterial({
      uniforms: moteU,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aSeed; uniform float uTime, uPx; varying float vA; varying float vS;
        void main(){
          vec3 p = position;
          p.y = mod(p.y + uTime * (0.04 + aSeed * 0.08), ${H.toFixed(1)});
          p.x += sin(uTime * 0.3 + aSeed * 20.0) * 0.15;
          p.z += cos(uTime * 0.25 + aSeed * 14.0) * 0.15;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = uPx * (14.0 + aSeed * 26.0) / -mv.z;
          gl_Position = projectionMatrix * mv;
          vA = (0.35 + 0.65 * sin(uTime * 1.5 + aSeed * 40.0) * 0.5 + 0.5) * smoothstep(0.0, 0.4, p.y);
          vS = aSeed;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vA; varying float vS;
        ${helpers}
        void main(){
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          vec3 c = mix(vec3(1.0), pal(vS), 0.45);
          gl_FragColor = vec4(c * a * a * vA * 0.6, a * vA);
        }
      `,
    })
  );
  scene.add(motes);

  // visitors (silhouettes), each standing in a pool of reflected colour
  const personMat = new THREE.MeshBasicMaterial({ color: 0x050507 });
  const pools: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  const makePerson = (x: number, z: number, s = 1) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.85, 6, 16), personMat);
    body.position.y = 0.72;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 16), personMat);
    head.position.y = 1.5;
    const legs = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.5, 4, 12), personMat);
    legs.position.y = 0.3;
    g.add(body, head, legs);
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 1.6),
      new THREE.MeshBasicMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.01;
    g.add(pool);
    pools.push(pool);
    g.position.set(x, 0, z);
    g.scale.setScalar(s);
    scene.add(g);
    return g;
  };
  const people = [makePerson(-0.6, 0.6, 1.05), makePerson(1.4, -0.8, 0.95), makePerson(-2.2, -1.5, 0.6), makePerson(2.4, 0.9, 0.85)];

  // swap the capsule visitors for the Blender mannequin (blender/human.py) once it loads
  let disposed = false;
  loadHuman().then((h) => {
    if (disposed) return;
    const MAN = 0.47; // mannequin is ~3.5 units tall; visitors are ~1.65 m
    people.forEach((g, i) => {
      g.children.filter((c) => c !== pools[i]).forEach((c) => {
        g.remove(c);
        (c as THREE.Mesh).geometry.dispose();
      });
      const m = new THREE.Mesh(i === 3 ? h.bodyVr : h.a, personMat);
      m.scale.setScalar(MAN);
      m.position.y = 1.74 * MAN;
      g.add(m);
      if (i === 3) {
        const head = new THREE.Mesh(h.headVr, personMat);
        head.position.y = 1.4;
        m.add(head);
      }
    });
    h.aLow.dispose();
  }).catch(() => { /* keep the capsules */ });

  const raycaster = new THREE.Raycaster();
  let rIndex = 0;
  let lastRipple = -10;
  const lastPos = new THREE.Vector3(0, -100, 0);
  const spawn = (pos: THREE.Vector3, t: number) => {
    ripples[rIndex].set(pos.x, pos.y, pos.z, t);
    rIndex = (rIndex + 1) % MAX_RIPPLES;
  };
  let cursorOn = 0;
  let autoT = 0;
  let wallT = 0;

  // [aurora, ocean, galaxy, grid, bloom]
  type ThemeName = 'bloom' | 'aurora' | 'ocean' | 'galaxy' | 'grid' | 'forest';
  const THEMES: Record<ThemeName, number[]> = { forest: [0, 0, 0, 0, 0, 1], bloom: [0, 0, 0, 0, 1], aurora: [1, 0, 0, 0, 0], ocean: [0, 1, 0, 0, 0], galaxy: [0, 0, 1, 0, 0], grid: [0, 0, 0, 1, 0] };
  const BEAM_TINT: Record<ThemeName, number[]> = { forest: [0.85, 1, 0.8], bloom: [1, 0.92, 0.95], aurora: [0.8, 1, 0.9], ocean: [0.6, 0.85, 1], galaxy: [0.8, 0.7, 1], grid: [0.6, 0.95, 1] };
  let target = THEMES.bloom;
  let tint = BEAM_TINT.bloom;
  const tc = new THREE.Color();
  const pc = new THREE.Color();
  const randWallPoint = () => {
    const side = Math.floor(Math.random() * 3);
    const y = 0.8 + Math.random() * (H - 1.4);
    if (side === 0) return new THREE.Vector3((Math.random() - 0.5) * (W - 1), y, -D / 2);
    return new THREE.Vector3(side === 1 ? -W / 2 : W / 2, y, (Math.random() - 0.5) * (D - 1));
  };

  return {
    scene,
    camera,
    dispose() {
      disposed = true;
      glowTex.dispose();
      forestVideo.pause();
      forestVideo.removeAttribute('src');
      forestVideo.load();
    },
    setMode(m: string) {
      target = THEMES[m as ThemeName] || THEMES.bloom;
      tint = BEAM_TINT[m as ThemeName] || BEAM_TINT.bloom;
    },
    resize(w: number, h: number) {
      camera.userData.z = w / h < 1 ? 12 : 8.2;
    },
    update({ t, dt, pointer, raw, hover }: Frame) {
      uniforms.uTime.value = t;
      const th = uniforms.uTheme.value;
      th.x += (target[0] - th.x) * 0.05;
      th.y += (target[1] - th.y) * 0.05;
      th.z += (target[2] - th.z) * 0.05;
      th.w += (target[3] - th.w) * 0.05;
      uniforms.uBloom.value += (target[4] - uniforms.uBloom.value) * 0.05;
      uniforms.uForest.value += ((target[5] ?? 0) - uniforms.uForest.value) * 0.05;
      // the forest show only downloads and plays while it is on the walls
      if ((target[5] ?? 0) > 0 || uniforms.uForest.value > 0.01) {
        if (!forestVideo.src) forestVideo.src = '/stage/room-forest-wrap.mp4';
        if (forestVideo.paused) forestVideo.play().catch(() => {});
      } else if (!forestVideo.paused) forestVideo.pause();
      beamU.uTime.value = t;
      beamU.uTint.value.lerp(tc.setRGB(tint[0], tint[1], tint[2]), 0.05);
      moteU.uTime.value = t;

      // the camera drifts slowly when nobody is steering it
      const z = camera.userData.z || 8.2;
      const idle = 1 - cursorOn;
      camera.position.set(pointer.x * 0.9 + Math.sin(t * 0.17) * 0.7 * idle, 2.1 + pointer.y * 0.3 + Math.sin(t * 0.23) * 0.12 * idle, z);
      camera.lookAt(Math.sin(t * 0.17) * 0.25 * idle, 1.7, -1);
      camera.updateMatrixWorld();

      if (hover) {
        raycaster.setFromCamera(raw, camera);
        const hit = raycaster.intersectObjects(walls, false)[0];
        if (hit) {
          uniforms.uCursor.value.lerp(hit.point, 0.35);
          if (hit.point.distanceTo(lastPos) > 0.6 || t - lastRipple > 0.7) {
            spawn(hit.point, t);
            lastRipple = t;
            lastPos.copy(hit.point);
          }
        }
      }
      cursorOn += ((hover ? 1 : 0) - cursorOn) * 0.08;
      uniforms.uCursorOn.value = cursorOn;

      // ambient ripples from the visitors' footsteps and hands
      autoT += dt;
      if (autoT > 1.1) {
        autoT = 0;
        const p = people[Math.floor(Math.random() * people.length)];
        spawn(new THREE.Vector3(p.position.x, 0, p.position.z), t);
      }
      wallT += dt;
      if (!hover && wallT > 2.2) {
        wallT = 0;
        spawn(randWallPoint(), t);
      }
      people[0].position.x = -0.6 + Math.sin(t * 0.3) * 1.2;
      people[0].position.z = 0.6 + Math.cos(t * 0.3) * 0.6;
      people[1].rotation.y = Math.sin(t * 0.5);
      people[3].position.x = 2.4 - Math.sin(t * 0.22) * 0.9;

      // light pools and lens flares pick up the room's colours
      pools.forEach((pool, i) => {
        pc.setHSL((t * 0.04 + i * 0.23) % 1, 0.9, 0.55);
        pool.material.color.copy(pc);
        pool.material.opacity = 0.32 + 0.12 * Math.sin(t * 1.3 + i);
      });
      lenses.forEach((f, i) => { f.material.opacity = 0.55 + 0.3 * Math.sin(t * 2.0 + i * 2.1); });
    },
  };
}
