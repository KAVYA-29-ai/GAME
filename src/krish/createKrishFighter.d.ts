import * as THREE from 'three';

export interface KrishFighterInput {
  forward?: number;
  backward?: number;
  left?: number;
  right?: number;
  run?: boolean;
  worldMoveX?: number;
  worldMoveZ?: number;
}

export interface KrishFighter {
  root: THREE.Group;
  getState: () => string;
  isDragonActive: () => boolean;
  triggerState: (next: string, targetWorldPos?: THREE.Vector3) => void;
  setPosition: (x: number, z: number, yaw?: number) => void;
  flashHit: (kbX?: number, kbZ?: number) => void;
  setDefeated: (defeated: boolean) => void;
  update: (
    rawDt: number,
    t: number,
    camera: THREE.Camera,
    input?: KrishFighterInput,
    targetWorldPos?: THREE.Vector3
  ) => void;
  dispose: () => void;
}

export function createKrishFighter(opts: {
  scene: THREE.Scene;
  anisotropy?: number;
  arenaRadius?: number;
  onImpact?: (kind: 'slash' | 'spike' | 'claw' | 'breathTick', worldPos: THREE.Vector3) => void;
}): KrishFighter;
