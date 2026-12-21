import type * as THREE from 'three';

/** Shared by every scene: the one renderer and the environment map. */
export type SceneCtx = { renderer: THREE.WebGLRenderer; envMap: THREE.Texture };

/** What the render loop passes each frame. pointer is smoothed, raw is the live cursor (-1..1). */
export type Frame = {
  t: number;
  dt: number;
  pointer: THREE.Vector2;
  raw: THREE.Vector2;
  hover: boolean;
  scroll: number;
  rect: DOMRect;
};

export type SceneApi = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  resize?: (w: number, h: number) => void;
  update: (f: Frame) => void;
  setMode?: (mode: string) => void;
  dispose?: () => void;
};

export type SceneFactory = (ctx: SceneCtx, el: HTMLElement) => SceneApi;
