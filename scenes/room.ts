import * as THREE from 'three';
import type { Frame } from './types';
import { snoise, helpers } from '@/lib/glsl';

const MAX_RIPPLES = 10;

// Interactive immersive room: a cutaway 360° projection room. Walls flow with
// generative light and ripple wherever the visitor (your cursor) touches them.
export function createRoom() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 100);

  const W = 8;
  const H = 4.2;
  const D = 7;

  const ripples = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, -100, 0, -100));
  const uniforms = {
    uTime: { value: 0 },
    uRipples: { value: ripples },
    uCursor: { value: new THREE.Vector3(0, -100, 0) },
    uCursorOn: { value: 0 },
    uTheme: { value: new THREE.Vector4(1, 0, 0, 0) },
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
      uniform vec3 uCursor; uniform float uCursorOn; uniform vec4 uTheme;
      varying vec3 vW; varying vec3 vN;
      ${snoise}
      ${helpers}
      float n2(vec3 p, float t){ return snoise(vec3(p.x * 0.4 - t * 0.05, p.y * 0.4, p.z * 0.4)); }
      void main(){
        vec3 p = vW;
        float isFloor = step(0.5, vN.y);
        // generative aurora on walls, slow tide on the floor
        vec3 q = vec3(p.x * 0.22 + p.z * 0.22, p.y * 0.3 - uTime * 0.12, uTime * 0.08);
        float n = snoise(q);
        n += 0.5 * snoise(q * 2.1 + 3.0);
        float bands = smoothstep(-0.4, 0.9, n);
        // theme 0: aurora
        vec3 aur = brand(n * 0.25 + p.y * 0.05 + uTime * 0.02) * (0.15 + 0.75 * bands);
        // theme 1: ocean caustics
        float ca = abs(snoise(vec3(p.xz * 0.9 + p.y * 0.4, uTime * 0.35))) ;
        vec3 oce = mix(vec3(0.0, 0.05, 0.14), vec3(0.05, 0.35, 0.6), p.y * 0.2 + 0.2) + vec3(0.4, 0.9, 1.0) * smoothstep(0.12, 0.0, ca) * 0.7;
        // theme 2: galaxy
        vec2 sc = floor((p.xy + p.zz) * 14.0);
        float st = step(0.985, hash21(sc)) * (0.6 + 0.4 * sin(uTime * 2.0 + hash21(sc + 1.0) * 20.0));
        vec3 gal = vec3(0.02, 0.01, 0.05) + vec3(0.45, 0.15, 0.7) * smoothstep(0.0, 1.0, n) * 0.5 + vec3(0.2, 0.5, 1.0) * smoothstep(0.3, 1.2, n2(p, uTime)) * 0.3 + vec3(st);
        // theme 3: tron grid
        vec2 wg = abs(fract((p.xy + p.zy) * 1.5) - 0.5);
        float gl = smoothstep(0.46, 0.5, max(wg.x, wg.y));
        float sweep = exp(-abs(fract(p.y * 0.25 - uTime * 0.3) - 0.5) * 18.0);
        vec3 trn = vec3(0.01, 0.02, 0.04) + vec3(0.23, 0.91, 1.0) * gl * (0.35 + sweep) + vec3(1.0, 0.35, 0.12) * sweep * 0.25;
        vec3 col = aur * uTheme.x + oce * uTheme.y + gal * uTheme.z + trn * uTheme.w;
        col *= mix(1.0, 0.55, isFloor);

        // hex-ish floor grid
        vec2 fg = abs(fract(p.xz * 1.2) - 0.5);
        float floorLines = smoothstep(0.47, 0.5, max(fg.x, fg.y)) * isFloor;
        col += vec3(0.23, 0.91, 1.0) * floorLines * 0.25;

        // ripples
        for (int i = 0; i < ${MAX_RIPPLES}; i++){
          vec4 r = uRipples[i];
          float age = uTime - r.w;
          if (age < 0.0 || age > 4.0) continue;
          float d = distance(p, r.xyz);
          float radius = age * 2.0;
          float ring = smoothstep(0.22, 0.0, abs(d - radius)) * exp(-age * 0.9);
          float inner = smoothstep(radius, 0.0, d) * exp(-age * 1.6) * 0.25;
          col += vec3(0.85, 0.95, 1.0) * ring * 1.3 + brand(age * 0.2) * inner;
        }
        // visitor glow
        float cd = distance(p, uCursor);
        col += vec3(1.0, 0.55, 0.25) * exp(-cd * 2.2) * uCursorOn * 0.9;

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

  // projectors on the ceiling
  const projMat = new THREE.MeshBasicMaterial({ color: 0x1c1c24 });
  const lensMat = new THREE.MeshBasicMaterial({ color: 0x3be8ff });
  [-2.5, 0, 2.5].forEach((x) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.4), projMat);
    p.position.set(x, H - 0.15, 1.8);
    const l = new THREE.Mesh(new THREE.CircleGeometry(0.06, 16), lensMat);
    l.position.set(0, 0, -0.205);
    l.rotation.y = Math.PI;
    p.add(l);
    scene.add(p);
  });

  // visitors (silhouettes)
  const personMat = new THREE.MeshBasicMaterial({ color: 0x050507 });
  const makePerson = (x: number, z: number, s = 1) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.85, 6, 16), personMat);
    body.position.y = 0.72;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 16), personMat);
    head.position.y = 1.5;
    const legs = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.5, 4, 12), personMat);
    legs.position.y = 0.3;
    g.add(body, head, legs);
    g.position.set(x, 0, z);
    g.scale.setScalar(s);
    scene.add(g);
    return g;
  };
  const people = [makePerson(-0.6, 0.6, 1.05), makePerson(1.4, -0.8, 0.95), makePerson(-2.2, -1.5, 0.6)];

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

  const THEMES = { aurora: [1, 0, 0, 0], ocean: [0, 1, 0, 0], galaxy: [0, 0, 1, 0], grid: [0, 0, 0, 1] };
  const themeTarget = new THREE.Vector4(1, 0, 0, 0);

  return {
    scene,
    camera,
    setMode(m: string) {
      themeTarget.fromArray(THEMES[m as keyof typeof THEMES] || THEMES.aurora);
    },
    resize(w: number, h: number) {
      camera.userData.z = w / h < 1 ? 12 : 8.2;
    },
    update({ t, dt, pointer, raw, hover }: Frame) {
      uniforms.uTime.value = t;
      uniforms.uTheme.value.lerp(themeTarget, 0.05);
      const z = camera.userData.z || 8.2;
      camera.position.set(pointer.x * 0.9, 2.1 + pointer.y * 0.3, z);
      camera.lookAt(0, 1.7, -1);
      camera.updateMatrixWorld();

      if (hover) {
        raycaster.setFromCamera(raw, camera);
        const hit = raycaster.intersectObjects(walls, false)[0];
        if (hit) {
          uniforms.uCursor.value.lerp(hit.point, 0.35);
          if (hit.point.distanceTo(lastPos) > 0.7 || t - lastRipple > 0.9) {
            spawn(hit.point, t);
            lastRipple = t;
            lastPos.copy(hit.point);
          }
        }
      }
      cursorOn += ((hover ? 1 : 0) - cursorOn) * 0.08;
      uniforms.uCursorOn.value = cursorOn;

      // ambient ripples from the visitors' footsteps
      autoT += dt;
      if (autoT > 1.3) {
        autoT = 0;
        const p = people[Math.floor(Math.random() * people.length)];
        spawn(new THREE.Vector3(p.position.x, 0, p.position.z), t);
      }
      people[0].position.x = -0.6 + Math.sin(t * 0.3) * 1.2;
      people[0].position.z = 0.6 + Math.cos(t * 0.3) * 0.6;
      people[1].rotation.y = Math.sin(t * 0.5);
    },
  };
}
