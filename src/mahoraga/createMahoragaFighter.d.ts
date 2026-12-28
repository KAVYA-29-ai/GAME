import * as THREE from 'three';

export type MahoragaFighterState = 'idle' | 'walk' | 'run' | 'slash' | 'slam' | 'adapt' | 'summon';

export interface SeveranceUiState {
  active: boolean;
  phase: string;
  title: string;
  flashOpacity: number;
  vignetteOpacity: number;
}

export interface MahoragaFighterOptions {
  scene: THREE.Scene;
  anisotropy?: number;
  arenaRadius?: number;
  onImpact?: (kind: string, index?: number) => void;
  onSeveranceUi?: (state: SeveranceUiState) => void;
  onVoidDarkness?: (darkness: number) => void;
}

export interface MahoragaFighterHandle {
  root: THREE.Group;
  getState: () => MahoragaFighterState;
  isSeveranceActive: () => boolean;
  triggerState: (
    next: 'idle' | 'slash' | 'slam' | 'adapt' | 'summon',
    targetWorldPos?: THREE.Vector3 | null
  ) => void;
  setPosition: (x: number, y: number, z: number) => void;
  flashHit: (kbX: number, kbZ: number) => void;
  setDefeated: (dead: boolean) => void;
  update: (
    rawDt: number,
    t: number,
    camera: THREE.Camera,
    input?: { forward: number; right: number; run: boolean }
  ) => { cameraShake: number; state: MahoragaFighterState };
  dispose: () => void;
}

export function createMahoragaFighter(options: MahoragaFighterOptions): MahoragaFighterHandle;
