import * as THREE from 'three';
import type { Frame, SceneCtx } from './types';
import { buildHuman, NECK_Y } from '@/lib/human';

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

  const ledMat = new THREE.MeshBasicMaterial({ color: 0x3be8ff });
  const led = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.022, 0.02), ledMat);
  led.position.set(0, -0.36, 0.57);
  headset.add(led);

  // tracking cameras
  [[-0.78, 0.3], [0.78, 0.3], [-0.78, -0.3], [0.78, -0.3]].forEach(([x, y]) => {
    const c = new THREE.Mesh(new THREE.CircleGeometry(0.055, 24), new THREE.MeshBasicMaterial({ color: 0x1a1a22 }));
    c.position.set(x, y, 0.565);
    headset.add(c);
    const g = new THREE.Mesh(new THREE.CircleGeometry(0.02, 16), new THREE.MeshBasicMaterial({ color: 0xff5a1f }));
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
  g.fillStyle = '#ff5a1f';
  g.beginPath();
  g.arc(16, 32, 7, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.textBaseline = 'middle';
  g.fillText(text, 34, 33);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// VR: a person wearing the headset, plus a live window showing exactly what
// they see inside the headset. As their head turns, the view pans with it.
export function createVr({ envMap, renderer }: SceneCtx) {
  /* ---------------- the virtual world (what the user sees) ---------------- */
  const world = new THREE.Scene();
  const worldBg = new THREE.Color(0x07060c);
  const worldFog = new THREE.Fog(0x07060c, 10, 34);
  world.background = worldBg;
  world.fog = worldFog;
  const eye = new THREE.PerspectiveCamera(70, 1.6, 0.05, 80);
  eye.rotation.order = 'YXZ';
  eye.position.set(0, 0.2, 0);

  const gridU = { uTime: { value: 0 }, uA: { value: new THREE.Color(0.23, 0.91, 1.0) }, uB: { value: new THREE.Color(0.85, 0.2, 0.75) }, uStars: { value: 0 } };
  const grid = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.ShaderMaterial({
      uniforms: gridU,
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform vec3 uA, uB; uniform float uStars; varying vec3 vW;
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
          vec2 cell = floor(vW.xz * 3.0);
          float star = step(0.985, h21(cell)) * (0.5 + 0.5 * sin(uTime * 3.0 + h21(cell + 3.0) * 30.0)) * uStars;
          float a = line * (1.0 - uStars * 0.75) + star;
          gl_FragColor = vec4(c * a, a * fade * 0.85);
        }
      `,
    })
  );
  grid.rotation.x = -Math.PI / 2;
  grid.position.y = -1.6;
  world.add(grid);

  // horizon sun (striped disc)
  const sunU = { uA: { value: new THREE.Color(1.0, 0.35, 0.12) }, uB: { value: new THREE.Color(0.85, 0.2, 0.75) } };
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(6, 64),
    new THREE.ShaderMaterial({
      uniforms: sunU, transparent: true, depthWrite: false, fog: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: /* glsl */ `
        uniform vec3 uA, uB; varying vec2 vUv;
        void main(){
          float bands = step(0.5, fract(vUv.y * 14.0)) + step(0.55, vUv.y);
          vec3 c = mix(uB, uA, vUv.y);
          gl_FragColor = vec4(c, clamp(bands, 0.0, 1.0) * 0.9);
        }
      `,
    })
  );
  sun.position.set(0, 2.2, -30);
  world.add(sun);

  // portals and objects all around the viewer, so turning the head reveals more
  const portal = new THREE.Mesh(
    new THREE.TorusGeometry(2.2, 0.03, 8, 200),
    new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
  );
  portal.position.set(0, 0.4, -7);
  world.add(portal);
  const portal2 = portal.clone();
  portal2.material = portal.material.clone();
  portal2.material.color.set(0x3be8ff);
  portal2.material.opacity = 0.5;
  portal2.scale.setScalar(1.15);
  portal2.position.copy(portal.position);
  world.add(portal2);

  const shapes = new THREE.Group();
  const geos = [new THREE.OctahedronGeometry(0.4), new THREE.IcosahedronGeometry(0.38), new THREE.TetrahedronGeometry(0.42), new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.TorusGeometry(0.3, 0.1, 10, 28)];
  for (let i = 0; i < 18; i++) {
    const m = new THREE.Mesh(
      geos[i % geos.length],
      new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xff5a1f : i % 3 === 1 ? 0x3be8ff : 0xffffff, wireframe: i % 2 === 0 })
    );
    m.userData = { r: 3.2 + (i % 4) * 0.9, a: (i / 18) * Math.PI * 2, y: ((i * 37) % 10) / 10 * 2.4 - 0.9, s: 0.05 + ((i * 13) % 7) / 70 };
    shapes.add(m);
  }
  world.add(shapes);

  /* ---------------- the real room (what we see) ---------------- */
  const scene = new THREE.Scene();
  scene.environment = envMap;
  scene.fog = new THREE.Fog(0x0a0a0f, 12, 30);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0.6, 10);

  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(3, 5, 6);
  const rim = new THREE.DirectionalLight(0x3be8ff, 2.6);
  rim.position.set(-5, 2, -4);
  const rim2 = new THREE.DirectionalLight(0xff5a1f, 1.8);
  rim2.position.set(5, 0, -3);
  scene.add(key, rim, rim2, new THREE.AmbientLight(0xffffff, 0.15));

  // person
  const person = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0x5d5a66, roughness: 0.7, metalness: 0.05, envMapIntensity: 0.6 });
  const { body, head: headGeo, hands } = buildHuman({ seg: 28, pose: 'vr' });
  person.add(new THREE.Mesh(body, skin));
  const head = new THREE.Group();
  head.position.y = NECK_Y;
  head.rotation.order = 'YXZ';
  head.add(new THREE.Mesh(headGeo, skin));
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

  // controllers
  const ctrlMat = new THREE.MeshStandardMaterial({ color: 0x1c1c22, roughness: 0.4 });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x3be8ff });
  for (const side of ['R', 'L'] as const) {
    const c = new THREE.Group();
    c.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.1, 6, 12), ctrlMat));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.01, 8, 24), ringMat);
    ring.position.y = 0.09;
    ring.rotation.x = Math.PI / 2.4;
    c.add(ring);
    c.position.copy(hands[side]);
    c.rotation.x = side === 'R' ? -1.1 : -0.5;
    person.add(c);
  }

  scene.add(person);

  // floor: tracked play area around the user
  const floorY = -1.76;
  const polar = new THREE.PolarGridHelper(2.6, 16, 5, 64, 0x2c2c38, 0x1c1c25);
  polar.position.y = floorY;
  scene.add(polar);
  const bound = new THREE.Mesh(new THREE.RingGeometry(1.22, 1.25, 96), new THREE.MeshBasicMaterial({ color: 0x3be8ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
  bound.rotation.x = -Math.PI / 2;
  bound.position.y = floorY + 0.005;
  scene.add(bound);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(1.2, 64), new THREE.MeshBasicMaterial({ color: 0x3be8ff, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = floorY + 0.004;
  scene.add(glow);

  // live "headset view" window
  const rt = new THREE.WebGLRenderTarget(800, 500, { samples: 4 });
  const screen = new THREE.Group();
  const SW = 3.4;
  const SH = SW / 1.6;
  const view = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: rt.texture, toneMapped: false }));
  screen.add(view);
  const frame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(SW + 0.08, SH + 0.08)),
    new THREE.LineBasicMaterial({ color: 0x3be8ff, transparent: true, opacity: 0.8 })
  );
  screen.add(frame);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.24), new THREE.MeshBasicMaterial({ map: labelTexture('LIVE · WHAT THEY SEE'), transparent: true, depthWrite: false }));
  label.position.set(-SW / 2 + 0.95, SH / 2 + 0.22, 0);
  screen.add(label);
  scene.add(screen);

  // dotted line linking the headset to its view
  const linkGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const link = new THREE.Line(linkGeo, new THREE.LineDashedMaterial({ color: 0x3be8ff, dashSize: 0.08, gapSize: 0.08, transparent: true, opacity: 0.5 }));
  scene.add(link);
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();

  const THEMES = {
    synthwave: { a: [0.23, 0.91, 1.0], b: [0.85, 0.2, 0.75], p1: [1.0, 0.35, 0.12], p2: [0.23, 0.91, 1.0], sa: [1.0, 0.75, 0.2], sb: [0.85, 0.2, 0.75], bg: [0.002, 0.0015, 0.006], stars: 0 },
    galaxy: { a: [0.55, 0.45, 1.0], b: [0.2, 0.1, 0.5], p1: [0.7, 0.4, 1.0], p2: [1.0, 1.0, 1.0], sa: [0.8, 0.85, 1.0], sb: [0.35, 0.2, 0.9], bg: [0.0006, 0.0006, 0.003], stars: 1 },
    museum: { a: [1.0, 0.82, 0.55], b: [0.6, 0.35, 0.15], p1: [1.0, 0.8, 0.5], p2: [1.0, 0.95, 0.85], sa: [1.0, 0.9, 0.7], sb: [0.7, 0.45, 0.2], bg: [0.006, 0.004, 0.002], stars: 0 },
  };
  let theme = THEMES.synthwave;
  const tc = new THREE.Color();
  const lc = (c: THREE.Color, a: number[]) => c.lerp(tc.setRGB(a[0], a[1], a[2]), 0.05);

  let narrow = false;
  let baseY = 0;
  const look = { yaw: 0, pitch: 0 };

  return {
    scene,
    camera,
    dispose() {
      rt.dispose();
    },
    setMode(m: string) {
      theme = THEMES[m as keyof typeof THEMES] || THEMES.synthwave;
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
      polar.position.x = bound.position.x = glow.position.x = person.position.x;
      baseY = person.position.y;
      polar.position.y = bound.position.y = glow.position.y = floorY * person.scale.x + person.position.y;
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

      // world animation + theme
      gridU.uTime.value = t;
      lc(gridU.uA.value, theme.a);
      lc(gridU.uB.value, theme.b);
      lc(portal.material.color, theme.p1);
      lc(portal2.material.color, theme.p2);
      lc(sunU.uA.value, theme.sa);
      lc(sunU.uB.value, theme.sb);
      lc(worldBg, theme.bg);
      worldFog.color.copy(worldBg);
      gridU.uStars.value += (theme.stars - gridU.uStars.value) * 0.05;
      portal.rotation.z = t * 0.2;
      portal2.rotation.z = -t * 0.15;
      shapes.children.forEach((m, i) => {
        const u = m.userData;
        const a = u.a + t * u.s;
        m.position.set(Math.cos(a) * u.r, u.y + Math.sin(t + i) * 0.2, Math.sin(a) * u.r);
        m.rotation.x = t * (0.4 + u.s);
        m.rotation.y = t * 0.6;
      });
      const k = Math.sin(t * 3) * 0.5 + 0.5;
      ledMat.color.setRGB(0.23 + k * 0.5, 0.91, 1.0);
      led.scale.x = 0.3 + k * 0.7;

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
