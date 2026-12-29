import * as THREE from 'three';

export interface DwzFighterInput {
  forward?: number;
  backward?: number;
  left?: number;
  right?: number;
  run?: boolean;
  worldMoveX?: number;
  worldMoveZ?: number;
}

export interface DwzFighter {
  root: THREE.Group;
  getState: () => string;
  isStasisActive: () => boolean;
  triggerState: (next: string) => void;
  setPosition: (x: number, z: number, yaw?: number) => void;
  flashHit: (kbX?: number, kbZ?: number) => void;
  setDefeated: (defeated: boolean) => void;
  setTimeStopVisual: (active: boolean, remaining: number) => void;
  triggerTimeResumeBurst: () => void;
  update: (
    rawDt: number,
    t: number,
    camera: THREE.Camera,
    input?: DwzFighterInput
  ) => void;
  dispose: () => void;
}

export function createDwzFighter(opts: {
  scene: THREE.Scene;
  anisotropy?: number;
  arenaRadius?: number;
  onImpact?: (kind: 'slash', worldPos: THREE.Vector3) => void;
  onTriggerStasis?: () => void;
  onTriggerReverse?: () => void;
  onTriggerTimeStop?: () => void;
}): DwzFighter;
