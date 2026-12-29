import * as THREE from 'three';

export interface OceanFighterInput {
  forward?: number;
  backward?: number;
  left?: number;
  right?: number;
  run?: boolean;
  worldMoveX?: number;
  worldMoveZ?: number;
}

export interface OceanFighter {
  root: THREE.Group;
  getState: () => string;
  triggerState: (next: string, targetWorldPos?: THREE.Vector3) => void;
  setPosition: (x: number, z: number, yaw?: number) => void;
  flashHit: (kbX?: number, kbZ?: number) => void;
  setDefeated: (defeated: boolean) => void;
  update: (
    rawDt: number,
    t: number,
    camera: THREE.Camera,
    input?: OceanFighterInput,
    targetWorldPos?: THREE.Vector3
  ) => void;
  dispose: () => void;
}

export function createOceanFighter(opts: {
  scene: THREE.Scene;
  anisotropy?: number;
  arenaRadius?: number;
  onImpact?: (kind: 'slash' | 'snakes' | 'shark' | 'tsunami', worldPos: THREE.Vector3) => void;
}): OceanFighter;
