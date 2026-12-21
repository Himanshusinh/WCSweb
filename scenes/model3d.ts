import * as THREE from 'three';
import type { Frame, SceneCtx } from './types';
import { buildHumanMerged } from '@/lib/human';
import { loadHuman } from '@/lib/models';

// 3D animation & modelling: a character in A-pose on a turntable. A scanning
// plane sweeps across it, turning wireframe topology into a finished render.
export function createModel3d({ envMap }: SceneCtx) {
  const scene = new THREE.Scene();
  scene.environment = envMap;
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
  camera.position.set(0, 0.6, 7.5);
  camera.lookAt(0, 0, 0);

  const clipSolid = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
  const clipWire = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);

  const group = new THREE.Group();
  group.position.y = -0.02; // feet on the turntable, clear of the modes bar
  group.scale.setScalar(0.9);
  scene.add(group);

  const solid = new THREE.Mesh(
    buildHumanMerged({ seg: 40, pose: 'a' }),
    new THREE.MeshPhysicalMaterial({
      color: 0xff6a2b, metalness: 0.35, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1,
      iridescence: 0.6, iridescenceIOR: 1.6, iridescenceThicknessRange: [120, 700],
      clippingPlanes: [clipSolid], side: THREE.DoubleSide,
    })
  );
  group.add(solid);

  const lowGeo = buildHumanMerged({ seg: 12, pose: 'a' });
  const wire = new THREE.Mesh(
    lowGeo,
    new THREE.MeshBasicMaterial({ color: 0x3be8ff, wireframe: true, transparent: true, opacity: 0.4, clippingPlanes: [clipWire] })
  );
  group.add(wire);
  const verts = new THREE.Points(
    lowGeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.028, transparent: true, opacity: 0.8, clippingPlanes: [clipWire] })
  );
  group.add(verts);

  // the sculpted Blender mannequin (blender/human.py) replaces the stand-in when it loads
  let disposed = false;
  loadHuman().then((h) => {
    if (disposed) return;
    solid.geometry.dispose();
    lowGeo.dispose();
    solid.geometry = h.a;
    wire.geometry = h.aLow;
    verts.geometry = h.aLow;
    h.bodyVr.dispose();
    h.headVr.dispose();
  }).catch(() => { /* keep the stand-in */ });

  // scanner
  const scanner = new THREE.Group();
  const scanPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 4.6),
    new THREE.MeshBasicMaterial({ color: 0x3be8ff, transparent: true, opacity: 0.05, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  scanPlane.rotation.y = Math.PI / 2;
  const frame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(4.6, 4.6)),
    new THREE.LineBasicMaterial({ color: 0x3be8ff, transparent: true, opacity: 0.6 })
  );
  frame.rotation.y = Math.PI / 2;
  scanner.add(scanPlane, frame);
  scene.add(scanner);

  // turntable
  const table = new THREE.PolarGridHelper(2.6, 24, 6, 96, 0x3a3a48, 0x23232c);
  table.position.y = -1.6;
  scene.add(table);
  const tableRing = new THREE.Mesh(
    new THREE.RingGeometry(2.55, 2.6, 128),
    new THREE.MeshBasicMaterial({ color: 0xff5a1f, side: THREE.DoubleSide })
  );
  tableRing.rotation.x = -Math.PI / 2;
  tableRing.position.y = -1.59;
  scene.add(tableRing);

  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(4, 5, 4);
  const fill = new THREE.DirectionalLight(0x3be8ff, 1.2);
  fill.position.set(-5, -1, 2);
  scene.add(key, fill);

  let mode = 'scan';
  let sweep = 0;
  let clay = 0;
  const clayCol = new THREE.Color(0xd8d2c8);
  const finalCol = new THREE.Color(0xff6a2b);
  const sm = solid.material;

  return {
    scene,
    camera,
    dispose() {
      disposed = true;
    },
    setMode(m: string) {
      mode = m;
    },
    resize(w: number, h: number) {
      camera.position.z = w / h < 1 ? 10.5 : 7.5;
    },
    update({ t, pointer }: Frame) {
      const targetS = mode === 'scan' ? Math.sin(t * 0.55) * 1.0 : mode === 'wire' ? -1.6 : 1.6;
      sweep += (targetS - sweep) * (mode === 'scan' ? 1 : 0.06);
      const s = sweep;
      clay += ((mode === 'clay' ? 1 : 0) - clay) * 0.06;
      sm.color.copy(finalCol).lerp(clayCol, clay);
      sm.metalness = 0.35 * (1 - clay);
      sm.roughness = 0.25 + 0.65 * clay;
      sm.iridescence = 0.6 * (1 - clay);
      sm.clearcoat = 1 - clay;
      scanner.visible = mode === 'scan';
      clipSolid.constant = s;
      clipWire.constant = -s;
      scanner.position.x = s;
      group.rotation.y = t * 0.25 + pointer.x * 0.6;
      group.rotation.x = -pointer.y * 0.12;
      table.rotation.y = t * 0.25;
    },
  };
}
