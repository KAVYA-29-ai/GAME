import * as THREE from 'three';

export interface YujiFighterInput {
  forward?: number;
  backward?: number;
  left?: number;
  right?: number;
  run?: boolean;
  worldMoveX?: number;
  worldMoveZ?: number;
}

export interface YujiFighter {
  root: THREE.Group;
  getState: () => string;
  triggerState: (next: string) => void;
  setPosition: (x: number, z: number, yaw?: number) => void;
  flashHit: (kbX?: number, kbZ?: number) => void;
  setDefeated: (defeated: boolean) => void;
  update: (
    rawDt: number,
    t: number,
    camera: THREE.Camera,
    input?: YujiFighterInput
  ) => void;
  dispose: () => void;
}

export function createYujiFighter(opts: {
  scene: THREE.Scene;
  anisotropy?: number;
  arenaRadius?: number;
  onImpact?: (kind: 'punch' | 'dismantle' | 'cleave' | 'fuga', worldPos: THREE.Vector3) => void;
}): YujiFighter;
