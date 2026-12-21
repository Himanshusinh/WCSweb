import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NECK_Y } from '@/lib/human';

// Loads the Blender-built models in public/models (see blender/*.py).
// Files are fetched once per visit; every caller gets its own geometry copies,
// because views dispose their geometry when a page is left.

let loader: GLTFLoader | null = null;
const files = new Map<string, Promise<Map<string, THREE.BufferGeometry>>>();

function gltf() {
  if (!loader) {
    const draco = new DRACOLoader();
    draco.setDecoderPath('/draco/');
    loader = new GLTFLoader();
    loader.setDRACOLoader(draco);
  }
  return loader;
}

/** All meshes of a .glb by name, with their transforms baked into the geometry. */
export function loadGeometries(url: string): Promise<Map<string, THREE.BufferGeometry>> {
  let file = files.get(url);
  if (!file) {
    file = gltf()
      .loadAsync(url)
      .then((g) => {
        const out = new Map<string, THREE.BufferGeometry>();
        g.scene.updateMatrixWorld(true);
        g.scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          const geo = m.geometry.clone();
          geo.applyMatrix4(m.matrixWorld);
          out.set(m.name, geo);
        });
        return out;
      });
    files.set(url, file);
  }
  return file.then((m) => new Map([...m].map(([k, g]) => [k, g.clone()])));
}

/** The Blender mannequin (blender/human.py). Heads come round the neck pivot, like lib/human.ts. */
export async function loadHuman() {
  const g = await loadGeometries('/models/human.glb');
  const merged = (body: string, head: string) => {
    const h = g.get(head)!.clone();
    h.translate(0, NECK_Y, 0);
    return mergeGeometries([g.get(body)!, h]);
  };
  const out = {
    bodyVr: g.get('body_vr')!,
    headVr: g.get('head_vr')!,
    a: merged('body_a', 'head_a'),
    aLow: merged('body_a_low', 'head_a_low'),
  };
  // free the parts that were only merged
  ['body_a', 'head_a', 'body_a_low', 'head_a_low'].forEach((k) => g.get(k)?.dispose());
  return out;
}
