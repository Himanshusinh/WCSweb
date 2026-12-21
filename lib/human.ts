import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Procedural, stylised human figure (about 3.5 units tall, feet at y ≈ -1.74).
// Built from tapered limbs, joints and a lathed torso so it reads as a person
// in solid, clay and wireframe passes. No external model files needed.

const UP = new THREE.Vector3(0, 1, 0);
const v = (x: number, y: number, z = 0) => new THREE.Vector3(x, y, z);

function limb(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, seg: number): THREE.BufferGeometry {
  const d = new THREE.Vector3().subVectors(b, a);
  const g = new THREE.CylinderGeometry(rb, ra, d.length(), seg, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

function ball(p: THREE.Vector3, r: number, seg: number, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.75)));
  g.scale(sx, sy, sz);
  g.translate(p.x, p.y, p.z);
  return g;
}

function torso(seg: number): THREE.BufferGeometry {
  const profile = [
    [0, -0.02], [0.18, 0.0], [0.27, 0.12], [0.265, 0.3], [0.23, 0.46], [0.25, 0.63],
    [0.3, 0.85], [0.315, 1.0], [0.28, 1.13], [0.18, 1.23], [0.09, 1.29], [0, 1.31],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(profile, seg);
  g.scale(1, 1, 0.62);
  return g;
}

type Arm = { s: THREE.Vector3; e: THREE.Vector3; w: THREE.Vector3 };
type Side = 'R' | 'L';
const POSES: Record<'a' | 'vr', Record<Side, Arm>> = {
  // classic modelling A-pose
  a: {
    R: { s: v(0.32, 1.12), e: v(0.55, 0.62, 0.02), w: v(0.72, 0.14, 0.06) },
    L: { s: v(-0.32, 1.12), e: v(-0.55, 0.62, 0.02), w: v(-0.72, 0.14, 0.06) },
  },
  // VR user: right hand reaching forward with a controller, left hand relaxed
  vr: {
    R: { s: v(0.32, 1.12), e: v(0.44, 0.76, 0.3), w: v(0.36, 0.96, 0.64) },
    L: { s: v(-0.32, 1.12), e: v(-0.47, 0.66, 0.12), w: v(-0.5, 0.36, 0.38) },
  },
};

export const NECK_Y = 1.4;

/**
 * @param {{ seg?: number, pose?: 'a' | 'vr' }} opts
 * @returns {{ body: THREE.BufferGeometry, head: THREE.BufferGeometry, hands: { R: THREE.Vector3, L: THREE.Vector3 } }}
 *   head is built around the neck pivot (y = 0 at NECK_Y) so it can turn on its own.
 */
export function buildHuman({ seg = 28, pose = 'a' }: { seg?: number; pose?: 'a' | 'vr' } = {}) {
  const P = POSES[pose];
  const s = seg;
  const parts: THREE.BufferGeometry[] = [torso(s), limb(v(0, 1.22), v(0, NECK_Y + 0.02), 0.078, 0.07, s)];

  // legs
  for (const x of [0.14, -0.14]) {
    const hip = v(x * 1.05, 0.12);
    const knee = v(x * 1.12, -0.78, 0.02);
    const ankle = v(x * 1.2, -1.58);
    parts.push(
      ball(hip, 0.13, s),
      limb(hip, knee, 0.15, 0.1, s),
      ball(knee, 0.1, s),
      limb(knee, ankle, 0.1, 0.062, s),
      ball(ankle, 0.062, s),
      ball(v(x * 1.2, -1.67, 0.08), 0.085, s, 0.8, 0.55, 1.9)
    );
  }

  // arms
  for (const side of ['R', 'L'] as const) {
    const { s: sh, e, w } = P[side];
    const dir = new THREE.Vector3().subVectors(w, e).normalize();
    const hand = w.clone().addScaledVector(dir, 0.08);
    parts.push(
      ball(sh, 0.11, s),
      limb(sh, e, 0.092, 0.068, s),
      ball(e, 0.068, s),
      limb(e, w, 0.066, 0.047, s),
      ball(hand, 0.058, s, 0.85, 1.25, 0.6)
    );
  }

  const head = mergeGeometries([
    ball(v(0, 0.18, 0.02), 0.19, s, 0.86, 1.06, 0.96),
    ball(v(0, 0.16, 0.19), 0.028, Math.max(8, s / 2), 0.9, 1.3, 1), // nose: shows where the head faces
  ]);

  const handPos = (side: Side) => {
    const { e, w } = P[side];
    return w.clone().addScaledVector(new THREE.Vector3().subVectors(w, e).normalize(), 0.08);
  };

  return { body: mergeGeometries(parts), head, hands: { R: handPos('R'), L: handPos('L') } };
}

/** Whole figure as one geometry (head placed on the neck). */
export function buildHumanMerged(opts?: Parameters<typeof buildHuman>[0]) {
  const { body, head } = buildHuman(opts);
  const h = head.clone();
  h.translate(0, NECK_Y, 0);
  return mergeGeometries([body, h]);
}
