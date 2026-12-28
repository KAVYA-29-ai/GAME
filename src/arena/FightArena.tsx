import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { createDemonBoss, createRitualFloorTexture } from '../demon/createDemonBoss';
import { createKrishFighter } from '../krish/createKrishFighter';
import { createMahoragaFighter, SeveranceUiState } from '../mahoraga/createMahoragaFighter';
import { createOphanimHalo } from '../seraphim/Halo';
import { createHeavensJudgment, JudgmentUiState } from '../seraphim/HeavensJudgment';
import {
  buildHighPolySeraphicSpear,
  createSeraphicArsenalGeometries,
  createSeraphicArsenalMaterials
} from '../seraphim/SeraphicArsenal';
import { ShadowEnemyHandles } from '../seraphim/ShadowEnemy';
import {
  createBloodEyeTexture,
  createDarkFeatherTextureMaps,
  createDarkIronTextureMaps,
  createEyeTexture,
  createFeatherTextureMaps,
  createFlameWispTexture,
  createGoldTextureMaps,
  createPentagramSealTexture,
  createSoftGlowSprite
} from '../seraphim/textures';
import { createVfxSystem } from '../seraphim/VfxSystem';
import { createSeraphimWings, createSharedEyeGeometries } from '../seraphim/WingPair';
import { playHeartbeat, playHitImpact, playKoBoom } from './combatAudio';

export type FighterSide = 'angel' | 'darkAngel' | 'demon' | 'mahoraga' | 'krish';
export type AngelSlot = 'flap' | 'volley' | 'nova' | 'eyes';
export type DemonSlot = 'attack' | 'slam' | 'roar' | 'lightning';
export type MahoragaSlot = 'slash' | 'slam' | 'adapt' | 'summon';
export type KrishSlot = 'slash' | 'spike' | 'claw' | 'breath';

interface AttackButtonDef {
  slot: string;
  keyHint: string;
  name: string;
  dmgText: string;
  cooldown: number;
  colorClass: string;
}

const MAX_HP = 999;
const DARK_ANGEL_MAX_HP = MAX_HP * 2; // 1998 HP
const MAHORAGA_MAX_HP = 1200;
const KRISH_MAX_HP = 699;
const MIN_BODY_SEPARATION = 2.35;

export function getFighterMaxHp(side: FighterSide): number {
  if (side === 'darkAngel') return DARK_ANGEL_MAX_HP;
  if (side === 'mahoraga') return MAHORAGA_MAX_HP;
  if (side === 'krish') return KRISH_MAX_HP;
  return MAX_HP;
}

export function getFighterName(side: FighterSide): string {
  if (side === 'darkAngel') return 'Dark Seraphim';
  if (side === 'angel') return 'Seraphim';
  if (side === 'mahoraga') return 'Mahoraga';
  if (side === 'krish') return 'Krish';
  return 'Arch-Goat';
}

const ANGEL_BUTTONS: AttackButtonDef[] = [
  {
    slot: 'flap',
    keyHint: 'Space',
    name: 'Flap Gust',
    dmgText: '40 DMG',
    cooldown: 0.5,
    colorClass: 'from-stone-700 to-stone-600 border-stone-300/45'
  },
  {
    slot: 'nova',
    keyHint: 'E',
    name: 'Solar Nova',
    dmgText: '80 DMG',
    cooldown: 4.0,
    colorClass: 'from-amber-700 to-yellow-500 border-amber-200/70'
  },
  {
    slot: 'volley',
    keyHint: 'F',
    name: 'Feather Volley',
    dmgText: '60 DMG',
    cooldown: 5.0,
    colorClass: 'from-sky-700 to-amber-600 border-amber-200/55'
  },
  {
    slot: 'eyes',
    keyHint: 'L',
    name: "Heaven's Judgment",
    dmgText: '140 DMG',
    cooldown: 8.0,
    colorClass: 'from-amber-500 via-yellow-400 to-amber-600 border-amber-100/90 text-stone-950'
  }
];

const DARK_ANGEL_BUTTONS: AttackButtonDef[] = [
  {
    slot: 'flap',
    keyHint: 'Space',
    name: 'Abyssal Flap',
    dmgText: '40 DMG',
    cooldown: 0.5,
    colorClass: 'from-stone-800 to-rose-950 border-rose-400/45'
  },
  {
    slot: 'nova',
    keyHint: 'E',
    name: 'Void Nova',
    dmgText: '80 DMG',
    cooldown: 4.0,
    colorClass: 'from-purple-950 to-rose-700 border-rose-300/65'
  },
  {
    slot: 'volley',
    keyHint: 'F',
    name: 'Blood Volley',
    dmgText: '60 DMG',
    cooldown: 5.0,
    colorClass: 'from-rose-900 to-red-700 border-rose-300/55'
  },
  {
    slot: 'eyes',
    keyHint: 'L',
    name: 'Abyssal Judgment',
    dmgText: '140 DMG',
    cooldown: 8.0,
    colorClass: 'from-rose-800 via-red-600 to-rose-900 border-rose-200/80 text-white'
  }
];

const DEMON_BUTTONS: AttackButtonDef[] = [
  {
    slot: 'attack',
    keyHint: 'Space',
    name: 'Claw Combo',
    dmgText: '40 DMG',
    cooldown: 0.5,
    colorClass: 'from-stone-800 to-orange-900 border-orange-500/55'
  },
  {
    slot: 'slam',
    keyHint: 'E',
    name: 'Ground Slam',
    dmgText: '80 DMG',
    cooldown: 4.0,
    colorClass: 'from-amber-950 to-red-800 border-amber-400/55'
  },
  {
    slot: 'roar',
    keyHint: 'R',
    name: 'Hellfire Roar',
    dmgText: '60 DMG',
    cooldown: 5.0,
    colorClass: 'from-red-900 to-orange-700 border-red-400/55'
  },
  {
    slot: 'lightning',
    keyHint: 'L',
    name: 'Blood Domain',
    dmgText: '140 DMG',
    cooldown: 8.0,
    colorClass: 'from-rose-950 via-red-700 to-orange-600 border-red-300/75'
  }
];

const MAHORAGA_BUTTONS: AttackButtonDef[] = [
  {
    slot: 'slash',
    keyHint: 'Space',
    name: 'Sword Combo',
    dmgText: '40 DMG',
    cooldown: 0.5,
    colorClass: 'from-slate-800 to-cyan-900 border-cyan-300/55'
  },
  {
    slot: 'slam',
    keyHint: 'E',
    name: 'Ground Slam',
    dmgText: '80 DMG',
    cooldown: 4.0,
    colorClass: 'from-stone-800 to-sky-800 border-sky-300/60'
  },
  {
    slot: 'adapt',
    keyHint: 'F',
    name: 'Wheel Adapt',
    dmgText: '60 DMG',
    cooldown: 5.0,
    colorClass: 'from-amber-800 to-yellow-600 border-amber-200/70'
  },
  {
    slot: 'summon',
    keyHint: 'L',
    name: 'Severance',
    dmgText: '140 DMG',
    cooldown: 8.0,
    colorClass: 'from-amber-500 via-cyan-300 to-stone-200 border-cyan-100/90 text-stone-950'
  }
];

const KRISH_BUTTONS: AttackButtonDef[] = [
  {
    slot: 'slash',
    keyHint: 'Space',
    name: 'Dragon Slash',
    dmgText: '40 DMG',
    cooldown: 0.3,
    colorClass: 'from-stone-800 to-amber-700 border-amber-300/60'
  },
  {
    slot: 'spike',
    keyHint: 'E',
    name: 'Dragon Spike',
    dmgText: '80 DMG',
    cooldown: 4.0,
    colorClass: 'from-amber-800 to-yellow-600 border-yellow-300/70'
  },
  {
    slot: 'claw',
    keyHint: 'F',
    name: 'Dragon Claw',
    dmgText: '60 DMG',
    cooldown: 5.0,
    colorClass: 'from-orange-900 to-amber-600 border-orange-300/65'
  },
  {
    slot: 'breath',
    keyHint: 'L',
    name: 'Rage Breath',
    dmgText: '140 DMG',
    cooldown: 8.0,
    colorClass: 'from-yellow-300 via-amber-500 to-orange-600 border-amber-100/90 text-stone-950'
  }
];

function getButtonsForSide(side: FighterSide): AttackButtonDef[] {
  if (side === 'darkAngel') return DARK_ANGEL_BUTTONS;
  if (side === 'angel') return ANGEL_BUTTONS;
  if (side === 'mahoraga') return MAHORAGA_BUTTONS;
  if (side === 'krish') return KRISH_BUTTONS;
  return DEMON_BUTTONS;
}

interface FloatingDmg {
  id: number;
  target: 'left' | 'right';
  amount: number;
  label: string;
  screenX: number;
  screenY: number;
  tilt: number;
  tier: 'small' | 'heavy' | 'crit';
}

interface ComboState {
  count: number;
  total: number;
  key: number;
}

interface FightArenaProps {
  playerSide: FighterSide;
  cpuSide?: FighterSide;
  onBackToMenu: () => void;
  onOpenSetup: () => void;
}

const INITIAL_JUDGMENT: JudgmentUiState = {
  active: false,
  phase: 'idle',
  titleVisible: false,
  dimOpacity: 0,
  flashOpacity: 0,
  cooldownRemaining: 0
};

const INITIAL_SEVERANCE: SeveranceUiState = {
  active: false,
  phase: 'idle',
  title: '',
  flashOpacity: 0,
  vignetteOpacity: 0
};

export default function FightArena({
  playerSide,
  cpuSide: cpuSideProp,
  onBackToMenu,
  onOpenSetup
}: FightArenaProps) {
  const cpuSide: FighterSide = cpuSideProp ?? (playerSide === 'demon' ? 'angel' : 'demon');
  const leftMaxHp = getFighterMaxHp(playerSide);
  const rightMaxHp = getFighterMaxHp(cpuSide);
  const leftName = getFighterName(playerSide);
  const rightName = getFighterName(cpuSide);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const [leftHp, setLeftHp] = useState(leftMaxHp);
  const [rightHp, setRightHp] = useState(rightMaxHp);
  const [leftGhostHp, setLeftGhostHp] = useState(leftMaxHp);
  const [rightGhostHp, setRightGhostHp] = useState(rightMaxHp);
  const [leftBarShake, setLeftBarShake] = useState(0);
  const [rightBarShake, setRightBarShake] = useState(0);
  const [leftCombo, setLeftCombo] = useState<ComboState>({ count: 0, total: 0, key: 0 });
  const [rightCombo, setRightCombo] = useState<ComboState>({ count: 0, total: 0, key: 0 });
  const [koBanner, setKoBanner] = useState<'left' | 'right' | null>(null);
  const [clashBanner, setClashBanner] = useState(false);
  const [cooldowns, setCooldowns] = useState<Record<string, number>>({});
  const [judgmentUi, setJudgmentUi] = useState<JudgmentUiState>(INITIAL_JUDGMENT);
  const [severanceUi, setSeveranceUi] = useState<SeveranceUiState>(INITIAL_SEVERANCE);
  const [battleLog, setBattleLog] = useState<string>(
    `${leftName} (${leftMaxHp} HP) vs ${rightName} (${rightMaxHp} HP) — Fight!`
  );
  const [winner, setWinner] = useState<'left' | 'right' | null>(null);
  const [floatingDmgs, setFloatingDmgs] = useState<FloatingDmg[]>([]);
  const [matchKey, setMatchKey] = useState(0);

  const apiRef = useRef<{ triggerAttack: (slot: string) => void }>({
    triggerAttack: () => {}
  });

  const buttons = getButtonsForSide(playerSide);

  useEffect(() => {
    setLeftHp(leftMaxHp);
    setRightHp(rightMaxHp);
    setLeftGhostHp(leftMaxHp);
    setRightGhostHp(rightMaxHp);
    setLeftBarShake(0);
    setRightBarShake(0);
    setLeftCombo({ count: 0, total: 0, key: 0 });
    setRightCombo({ count: 0, total: 0, key: 0 });
    setKoBanner(null);
    setClashBanner(false);
    setWinner(null);
    setFloatingDmgs([]);
    setCooldowns({});
    setJudgmentUi(INITIAL_JUDGMENT);
    setSeveranceUi(INITIAL_SEVERANCE);
    setBattleLog(`${leftName} (${leftMaxHp} HP) vs ${rightName} (${rightMaxHp} HP) — Fight!`);

    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b050a);
    scene.fog = new THREE.FogExp2(0x11060c, 0.032);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    camera.position.set(0, 4.6, 13.6);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    try {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.55, 0.58, 0.75);
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    } catch {
      composer = null;
      bloomPass = null;
    }

    // Studio + Combat Lighting
    scene.add(new THREE.HemisphereLight(0xffeed4, 0x221018, 0.9));
    const dirLight = new THREE.DirectionalLight(0xfff2dc, 1.9);
    dirLight.position.set(4, 10, 6);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    scene.add(dirLight);

    const baseBgColor = new THREE.Color(0x0b050a);
    const voidBgColor = new THREE.Color(0x030510);
    const baseFogColor = new THREE.Color(0x11060c);
    const voidFogColor = new THREE.Color(0x040716);
    const applyArenaDarkness = (d: number) => {
      const clamped = Math.max(0, Math.min(1, d));
      (scene.background as THREE.Color).copy(baseBgColor).lerp(voidBgColor, clamped);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(baseFogColor).lerp(voidFogColor, clamped);
      }
      dirLight.intensity = THREE.MathUtils.lerp(1.9, 0.55, clamped);
      arenaFloorMat.emissiveIntensity = THREE.MathUtils.lerp(1.25, 0.35, clamped);
    };

    // Universal Ritual Pentagram Arena Floor + Rising Embers (present in ALL matchups!)
    const floorMaps = createRitualFloorTexture(anisotropy);
    const arenaFloorGeo = new THREE.CircleGeometry(18, 64);
    const arenaFloorMat = new THREE.MeshStandardMaterial({
      map: floorMaps.map,
      emissive: new THREE.Color(0xff3818),
      emissiveMap: floorMaps.emissiveMap,
      emissiveIntensity: 1.25,
      roughness: 0.58,
      metalness: 0.22
    });
    const arenaFloor = new THREE.Mesh(arenaFloorGeo, arenaFloorMat);
    arenaFloor.rotation.x = -Math.PI / 2;
    arenaFloor.position.y = -0.02;
    arenaFloor.receiveShadow = true;
    scene.add(arenaFloor);

    const emberCount = 180;
    const emberPos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      emberPos[i * 3] = (Math.random() - 0.5) * 18;
      emberPos[i * 3 + 1] = 0.08 + Math.random() * 5.2;
      emberPos[i * 3 + 2] = (Math.random() - 0.5) * 18;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const emberMat = new THREE.PointsMaterial({
      color: 0xff5a22,
      size: 0.08,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const arenaEmbers = new THREE.Points(emberGeo, emberMat);
    scene.add(arenaEmbers);

    // Shared combat state
    let curLeftHp = leftMaxHp;
    let curRightHp = rightMaxHp;
    let isOver = false;
    let dmgId = 1;
    let hitCameraShake = 0;
    let hitStopTimer = 0;
    let zoomPunch = 0;
    let koSlowMoTimer = 0;
    let koTargetSlot: 'left' | 'right' | null = null;
    let heartbeatTimer = 0;
    let leftComboResetTimer = 0;
    let rightComboResetTimer = 0;
    let leftGhostTimer = 0;
    let rightGhostTimer = 0;

    // Shared Hit-burst ring
    const hitBurstGeo = new THREE.RingGeometry(0.18, 0.95, 24);
    const hitBurstMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const hitBurstMesh = new THREE.Mesh(hitBurstGeo, hitBurstMat);
    hitBurstMesh.visible = false;
    scene.add(hitBurstMesh);
    let hitBurstLife = 0;

    // Sukuna-style domain slash FX pool
    interface DomainSlashFx {
      mesh: THREE.Mesh;
      age: number;
      life: number;
    }
    const domainSlashFx: DomainSlashFx[] = [];
    const domainSlashGeo = new THREE.PlaneGeometry(3.8, 0.24);
    const domainSlashMatBase = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.2, 0.28, 0.22),
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const spawnSukunaSlash = (center: THREE.Vector3, colorHex?: number) => {
      const mat = domainSlashMatBase.clone();
      if (colorHex !== undefined) {
        mat.color.setHex(colorHex).multiplyScalar(1.85);
      }
      const mesh = new THREE.Mesh(domainSlashGeo, mat);
      mesh.position.set(
        center.x + (Math.random() - 0.5) * 1.4,
        1.1 + Math.random() * 1.9,
        center.z + (Math.random() - 0.5) * 1.4
      );
      mesh.rotation.set(
        (Math.random() - 0.5) * 1.8,
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 1.8
      );
      scene.add(mesh);
      domainSlashFx.push({ mesh, age: 0, life: 0.24 });
    };

    const _projVec = new THREE.Vector3();
    const projectToScreen = (worldPos: THREE.Vector3) => {
      _projVec.copy(worldPos).project(camera);
      return {
        x: Math.max(10, Math.min(90, ((_projVec.x + 1) * 0.5) * 100)),
        y: Math.max(20, Math.min(76, ((-_projVec.y + 1) * 0.5) * 100))
      };
    };

    const addDmgPopup = (
      target: 'left' | 'right',
      amount: number,
      label: string,
      worldPos: THREE.Vector3
    ) => {
      const id = dmgId++;
      const pos = projectToScreen(worldPos);
      const tier: FloatingDmg['tier'] = amount >= 140 ? 'crit' : amount >= 80 ? 'heavy' : 'small';
      const tilt = (Math.random() - 0.5) * 24;
      setFloatingDmgs((prev) => [
        ...prev.slice(-6),
        { id, target, amount, label, screenX: pos.x, screenY: pos.y, tilt, tier }
      ]);
      window.setTimeout(() => {
        setFloatingDmgs((prev) => prev.filter((d) => d.id !== id));
      }, 950);
    };

    const isInFrontCone = (
      origin: THREE.Vector3,
      yaw: number,
      target: THREE.Vector3,
      maxDist: number,
      minDot: number
    ) => {
      const dx = target.x - origin.x;
      const dz = target.z - origin.z;
      const dist = Math.hypot(dx, dz);
      if (dist > maxDist) return false;
      if (dist < 0.01) return true;
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      return (dx * fx + dz * fz) / dist >= minDot;
    };

    // =========================================================================
    // FIGHTER FACTORY (supports angel | darkAngel | demon on either side!)
    // =========================================================================
    interface FighterInstance {
      slotId: 'left' | 'right';
      side: FighterSide;
      name: string;
      root: THREE.Object3D;
      isInDomain: () => boolean;
      isBusy: () => boolean;
      cancelDomain: () => void;
      flashHit: (kbX: number, kbZ: number) => void;
      setDefeated: (dead: boolean) => void;
      triggerAction: (slot: string, opponent: FighterInstance) => void;
      update: (
        rawDt: number,
        realDt: number,
        t: number,
        opponent: FighterInstance,
        input: { forward: number; right: number; run: boolean }
      ) => { cameraOverride?: { active: boolean; pos: THREE.Vector3; lookAt: THREE.Vector3; shake: number }; bloomCapFactor: number; novaBoost: number; shake: number };
      dispose: () => void;
    }

    const disposables: Array<{ dispose: () => void }> = [
      arenaFloorGeo,
      arenaFloorMat,
      floorMaps.map,
      floorMaps.emissiveMap,
      emberGeo,
      emberMat,
      hitBurstGeo,
      hitBurstMat,
      domainSlashGeo,
      domainSlashMatBase
    ];

    const playerCd: Record<string, number> = {};
    const aiCd: Record<string, number> = {};

    const triggerDomainClash = () => {
      leftFighter.cancelDomain();
      rightFighter.cancelDomain();
      playerCd['eyes'] = 8.0;
      playerCd['lightning'] = 8.0;
      playerCd['summon'] = 8.0;
      playerCd['breath'] = 8.0;
      aiCd['eyes'] = 8.0;
      aiCd['lightning'] = 8.0;
      aiCd['summon'] = 8.0;
      aiCd['breath'] = 8.0;

      const mid = new THREE.Vector3()
        .addVectors(leftFighter.root.position, rightFighter.root.position)
        .multiplyScalar(0.5);
      mid.y = 1.9;
      hitBurstMesh.visible = true;
      hitBurstMesh.position.copy(mid);
      hitBurstMat.color.setHex(0xffffff);
      hitBurstLife = 1.0;
      hitCameraShake = 0.45;
      zoomPunch = 1.6;
      playKoBoom();

      setClashBanner(true);
      setBattleLog('DOMAIN CLASH! Both Domains cancelled out — ZERO DAMAGE!');
      window.setTimeout(() => setClashBanner(false), 1200);
    };

    const applyDamage = (
      attackerSlot: 'left' | 'right',
      exactDamage: number,
      label: string,
      knockbackForce = 4.5
    ) => {
      if (isOver) return;
      const attacker = attackerSlot === 'left' ? leftFighter : rightFighter;
      const victim = attackerSlot === 'left' ? rightFighter : leftFighter;
      const targetSlot: 'left' | 'right' = attackerSlot === 'left' ? 'right' : 'left';

      if (victim.isInDomain()) {
        setBattleLog(`${victim.name} is INVULNERABLE inside Domain!`);
        return;
      }

      const isCrit = exactDamage >= 140;
      const isHeavy = exactDamage >= 80;
      hitStopTimer = Math.max(hitStopTimer, isCrit ? 0.2 : 0.08);
      zoomPunch = Math.max(zoomPunch, isCrit ? 1.85 : isHeavy ? 1.15 : 0.65);
      hitCameraShake = Math.max(hitCameraShake, isCrit ? 0.42 : isHeavy ? 0.24 : 0.14);
      playHitImpact(exactDamage, isCrit);

      const dx = victim.root.position.x - attacker.root.position.x;
      const dz = victim.root.position.z - attacker.root.position.z;
      const dLen = Math.hypot(dx, dz) || 1;
      const kbX = (dx / dLen) * knockbackForce;
      const kbZ = (dz / dLen) * knockbackForce;

      const hitPoint = new THREE.Vector3(victim.root.position.x, 1.75, victim.root.position.z);
      hitBurstMesh.visible = true;
      hitBurstMesh.position.copy(hitPoint);
      hitBurstMesh.rotation.set(Math.random() * 1.4, Math.random() * 1.4, Math.random() * 3.14);
      hitBurstMat.color.setHex(isCrit ? 0xff4520 : isHeavy ? 0xff9a2e : 0xffffff);
      hitBurstLife = 1.0;

      victim.flashHit(kbX, kbZ);
      addDmgPopup(
        targetSlot,
        exactDamage,
        label,
        new THREE.Vector3(victim.root.position.x, 3.45, victim.root.position.z)
      );

      if (targetSlot === 'right') {
        curRightHp = Math.max(0, curRightHp - exactDamage);
        setRightHp(curRightHp);
        rightGhostTimer = 0.28;
        setRightBarShake((k) => k + 1);
        leftComboResetTimer = 2.0;
        setLeftCombo((c) => ({ count: c.count + 1, total: c.total + exactDamage, key: c.key + 1 }));
      } else {
        curLeftHp = Math.max(0, curLeftHp - exactDamage);
        setLeftHp(curLeftHp);
        leftGhostTimer = 0.28;
        setLeftBarShake((k) => k + 1);
        rightComboResetTimer = 2.0;
        setRightCombo((c) => ({ count: c.count + 1, total: c.total + exactDamage, key: c.key + 1 }));
      }

      setBattleLog(`${attacker.name} hit ${victim.name} with ${label} for ${exactDamage} DMG!`);

      if (curLeftHp <= 0 || curRightHp <= 0) {
        isOver = true;
        koTargetSlot = curRightHp <= 0 ? 'right' : 'left';
        koSlowMoTimer = 1.45;
        if (curLeftHp <= 0) leftFighter.setDefeated(true);
        if (curRightHp <= 0) rightFighter.setDefeated(true);
        setKoBanner(koTargetSlot);
        playKoBoom();
        const winSlot: 'left' | 'right' = curRightHp <= 0 ? 'left' : 'right';
        window.setTimeout(() => {
          setKoBanner(null);
          setWinner(winSlot);
        }, 1450);
      }
    };

    const createFighter = (
      slotId: 'left' | 'right',
      side: FighterSide,
      startX: number,
      startYaw: number
    ): FighterInstance => {
      const name = getFighterName(side);
      const otherSlot: 'left' | 'right' = slotId === 'left' ? 'right' : 'left';

      if (side === 'demon') {
        let domainSlashesLeft = 0;
        let domainSlashTimer = 0;
        let opponentRef: FighterInstance | null = null;

        const boss = createDemonBoss({
          scene,
          anisotropy,
          arenaRadius: 8.2,
          hideFloor: true,
          onImpact: (kind: string) => {
            if (isOver || !opponentRef) return;
            const dPos = boss.root.position;
            const dYaw = boss.root.rotation.y;
            const oPos = opponentRef.root.position;

            if (kind === 'cleave' || kind === 'rip' || kind === 'finisher') {
              if (isInFrontCone(dPos, dYaw, oPos, 3.25, 0.3)) {
                applyDamage(slotId, 40, `Claw ${kind}`, kind === 'finisher' ? 7.5 : 4.2);
              }
            } else if (kind === 'slam') {
              const sx = dPos.x + Math.sin(dYaw) * 0.9;
              const sz = dPos.z + Math.cos(dYaw) * 0.9;
              if (Math.hypot(oPos.x - sx, oPos.z - sz) <= 6.2) {
                applyDamage(slotId, 80, 'Ground Slam', 8.8);
              }
            } else if (kind === 'roar') {
              if (isInFrontCone(dPos, dYaw, oPos, 6.2, 0.22)) {
                applyDamage(slotId, 60, 'Hellfire Roar', 6.8);
              }
            } else if (kind === 'domain') {
              if (opponentRef.isInDomain()) {
                triggerDomainClash();
              } else if (dPos.distanceTo(oPos) <= 10.5) {
                domainSlashesLeft = 14;
                domainSlashTimer = 2.0;
              }
            }
          }
        });
        boss.setPosition(startX, 0, 0);
        boss.root.rotation.y = startYaw;

        return {
          slotId,
          side,
          name,
          root: boss.root,
          isInDomain: () => domainSlashesLeft > 0 || boss.getState() === 'lightning',
          isBusy: () => {
            const s = boss.getState();
            return domainSlashesLeft > 0 || (s !== 'idle' && s !== 'walk' && s !== 'run');
          },
          cancelDomain: () => {
            domainSlashesLeft = 0;
            domainSlashTimer = 0;
            if (boss.getState() === 'lightning') boss.triggerState('idle');
          },
          flashHit: (kbX, kbZ) => boss.flashHit(kbX, kbZ),
          setDefeated: (dead) => boss.setDefeated(dead),
          triggerAction: (slot, opp) => {
            opponentRef = opp;
            boss.triggerState(slot as DemonSlot);
          },
          update: (rawDt, realDt, t, opp, input) => {
            opponentRef = opp;
            if (domainSlashesLeft > 0 && !isOver && hitStopTimer <= 0) {
              domainSlashTimer -= realDt;
              if (domainSlashTimer <= 0) {
                domainSlashesLeft -= 1;
                domainSlashTimer = 0.14;
                spawnSukunaSlash(opp.root.position);
                spawnSukunaSlash(opp.root.position);
                applyDamage(slotId, 10, 'Domain Cleave', 1.4);
              }
            }
            const dOut = boss.update(rawDt, t, camera, input);
            return { bloomCapFactor: 1.0, novaBoost: 0, shake: dOut.cameraShake };
          },
          dispose: () => {}
        };
      }

      if (side === 'mahoraga') {
        let opponentRef: FighterInstance | null = null;
        let domainVoidLevel = 0;

        const maho = createMahoragaFighter({
          scene,
          anisotropy,
          arenaRadius: 8.2,
          onSeveranceUi: slotId === 'left' ? setSeveranceUi : undefined,
          onVoidDarkness: (d) => {
            domainVoidLevel = d;
            applyArenaDarkness(d);
          },
          onImpact: (kind: string, index?: number) => {
            if (isOver || !opponentRef) return;
            const mPos = maho.root.position;
            const mYaw = maho.root.rotation.y;
            const oPos = opponentRef.root.position;

            if (kind === 'slash1' || kind === 'slash2' || kind === 'slash3') {
              if (isInFrontCone(mPos, mYaw, oPos, 3.55, 0.25)) {
                applyDamage(slotId, 40, kind === 'slash3' ? 'Extermination Finisher' : 'Sword Slash', kind === 'slash3' ? 7.8 : 4.4);
              }
            } else if (kind === 'slam') {
              const sx = mPos.x + Math.sin(mYaw) * 0.9;
              const sz = mPos.z + Math.cos(mYaw) * 0.9;
              if (Math.hypot(oPos.x - sx, oPos.z - sz) <= 6.2) {
                applyDamage(slotId, 80, 'Ground Slam', 9.0);
              }
            } else if (kind === 'adapt') {
              if (Math.hypot(oPos.x - mPos.x, oPos.z - mPos.z) <= 6.6) {
                applyDamage(slotId, 60, 'Wheel Adapt', 7.0);
              }
            } else if (kind === 'severanceSword') {
              spawnSukunaSlash(oPos, (index ?? 0) % 2 === 0 ? 0x7ef2ff : 0xffd257);
              applyDamage(slotId, 10, 'Phantom Blade', 1.5);
            } else if (kind === 'severanceClimax') {
              spawnSukunaSlash(oPos, 0xffffff);
              spawnSukunaSlash(oPos, 0x7ef2ff);
              applyDamage(slotId, 60, 'World Bisection', 11.5);
            }
          }
        });
        maho.setPosition(startX, 0, 0);
        maho.root.rotation.y = startYaw;

        return {
          slotId,
          side,
          name,
          root: maho.root,
          isInDomain: () => maho.isSeveranceActive() || maho.getState() === 'summon',
          isBusy: () => {
            const s = maho.getState();
            return maho.isSeveranceActive() || (s !== 'idle' && s !== 'walk' && s !== 'run');
          },
          cancelDomain: () => {
            maho.triggerState('idle');
            if (domainVoidLevel > 0) {
              domainVoidLevel = 0;
              applyArenaDarkness(0);
            }
            if (slotId === 'left') setSeveranceUi(INITIAL_SEVERANCE);
          },
          flashHit: (kbX, kbZ) => maho.flashHit(kbX, kbZ),
          setDefeated: (dead) => maho.setDefeated(dead),
          triggerAction: (slot, opp) => {
            opponentRef = opp;
            if (slot === 'summon' && opp.isInDomain()) {
              triggerDomainClash();
              return;
            }
            if (slot === 'summon') {
              maho.triggerState('summon', opp.root.position);
            } else {
              maho.triggerState(slot as MahoragaSlot);
            }
          },
          update: (rawDt, _realDt, t, opp, input) => {
            opponentRef = opp;
            const mOut = maho.update(rawDt, t, camera, input);
            const isSeverance = mOut.state === 'summon';
            return {
              bloomCapFactor: isSeverance ? 0.78 : 1.0,
              novaBoost: isSeverance ? 0.35 : 0,
              shake: mOut.cameraShake
            };
          },
          dispose: () => {
            applyArenaDarkness(0);
            maho.dispose();
          }
        };
      }

      if (side === 'krish') {
        let opponentRef: FighterInstance | null = null;
        const krish = createKrishFighter({
          scene,
          anisotropy,
          arenaRadius: 8.2,
          onImpact: (kind: string, worldPos?: THREE.Vector3) => {
            if (isOver || !opponentRef) return;
            const kPos = krish.root.position;
            const kYaw = krish.root.rotation.y;
            const oPos = opponentRef.root.position;

            if (kind === 'slash') {
              if (isInFrontCone(kPos, kYaw, oPos, 3.6, 0.25)) {
                applyDamage(slotId, 40, 'Dragon Slash', 5.2);
              }
            } else if (kind === 'spike') {
              if (isInFrontCone(kPos, kYaw, oPos, 7.44, 0.22)) {
                applyDamage(slotId, 80, 'Dragon Spike', 8.8);
              }
            } else if (kind === 'claw') {
              if (isInFrontCone(kPos, kYaw, oPos, 5.28, 0.24)) {
                applyDamage(slotId, 60, 'Dragon Claw', 7.2);
              }
            } else if (kind === 'breathTick') {
              if (worldPos) spawnSukunaSlash(worldPos, 0xffb830);
              applyDamage(slotId, 10, 'Rage Breath', 1.4);
            }
          }
        });
        krish.setPosition(startX, 0, startYaw);

        return {
          slotId,
          side,
          name,
          root: krish.root,
          isInDomain: () => krish.isDragonActive() || krish.getState() === 'breath',
          isBusy: () => krish.isDragonActive() || krish.getState() !== 'idle',
          cancelDomain: () => {
            krish.triggerState('idle');
          },
          flashHit: (kbX, kbZ) => krish.flashHit(kbX, kbZ),
          setDefeated: (dead) => krish.setDefeated(dead),
          triggerAction: (slot, opp) => {
            opponentRef = opp;
            if (slot === 'breath' && opp.isInDomain()) {
              triggerDomainClash();
              return;
            }
            krish.triggerState(slot as KrishSlot, opp.root.position);
          },
          update: (rawDt, _realDt, t, opp, input) => {
            opponentRef = opp;
            krish.update(rawDt, t, camera, {
              forward: input.forward,
              backward: 0,
              left: 0,
              right: input.right,
              run: input.run
            }, opp.root.position);
            return {
              bloomCapFactor: krish.isDragonActive() ? 0.88 : 1.0,
              novaBoost: krish.isDragonActive() ? 0.2 : 0,
              shake: 0
            };
          },
          dispose: () => {
            krish.dispose();
          }
        };
      }

      // Seraphim (Light or Dark)
      const isDark = side === 'darkAngel';
      const featherMaps = isDark
        ? createDarkFeatherTextureMaps(anisotropy)
        : createFeatherTextureMaps(anisotropy);
      const goldMaps = isDark
        ? createDarkIronTextureMaps(anisotropy)
        : createGoldTextureMaps(anisotropy);
      const eyeTex = isDark ? createBloodEyeTexture(anisotropy) : createEyeTexture(anisotropy);
      const glowTex = isDark
        ? createSoftGlowSprite('rgba(255,40,40,1)', 'rgba(180,12,18,0.55)', 'rgba(40,0,5,0)')
        : createSoftGlowSprite('#fff4cc', '#e8a238');
      const flameWispTex = createFlameWispTexture();
      const pentagramTex = isDark ? createPentagramSealTexture() : null;

      const featherMat = new THREE.MeshStandardMaterial({
        color: isDark ? 0x9e8c88 : 0xffffff,
        ...featherMaps,
        roughness: isDark ? 0.78 : 0.56,
        metalness: 0.08,
        side: THREE.DoubleSide
      });
      const goldMat = new THREE.MeshStandardMaterial({
        color: isDark ? 0x625054 : 0xffffff,
        ...goldMaps,
        roughness: isDark ? 0.52 : 0.28,
        metalness: isDark ? 0.72 : 0.88
      });
      const eyeMat = new THREE.MeshStandardMaterial({
        map: eyeTex,
        emissive: new THREE.Color(isDark ? 0xff2418 : 0xffc852),
        emissiveMap: eyeTex,
        emissiveIntensity: 0.82,
        roughness: 0.2
      });
      const sharedEye = createSharedEyeGeometries();

      const seraphim = new THREE.Group();
      seraphim.position.set(startX, 0.2, 0);
      seraphim.rotation.y = startYaw;
      seraphim.scale.setScalar(0.88);
      scene.add(seraphim);

      const wings = createSeraphimWings({
        featherMat,
        goldMat,
        eyeMat,
        eyeBezelGeo: sharedEye.eyeBezelGeo,
        eyeBallGeo: sharedEye.eyeBallGeo,
        isDark
      });
      seraphim.add(wings.root);

      const halo = createOphanimHalo({
        goldMat,
        eyeMat,
        flameWispTex,
        glowTex,
        eyeBezelGeo: sharedEye.eyeBezelGeo,
        eyeBallGeo: sharedEye.eyeBallGeo,
        isDark
      });
      seraphim.add(halo.group);

      let darkCoreEye: THREE.Group | null = null;
      const darkPentagrams: THREE.Mesh[] = [];
      const extraDisposables: Array<{ dispose: () => void }> = [];
      if (isDark && pentagramTex) {
        const coreGroup = new THREE.Group();
        coreGroup.position.set(0, 2.32, 0.34);
        coreGroup.scale.setScalar(3.8);
        const bezel = new THREE.Mesh(sharedEye.eyeBezelGeo, goldMat);
        const eyeMesh = new THREE.Mesh(sharedEye.eyeBallGeo, eyeMat);
        eyeMesh.position.z = 0.005;
        coreGroup.add(bezel, eyeMesh);
        seraphim.add(coreGroup);
        darkCoreEye = coreGroup;

        const sealGeo = new THREE.PlaneGeometry(0.75, 0.75);
        const sealMat = new THREE.MeshBasicMaterial({
          map: pentagramTex,
          color: new THREE.Color(1.0, 0.14, 0.14),
          transparent: true,
          opacity: 0.92,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        extraDisposables.push(sealGeo, sealMat);
        [
          [0, 4.75, -0.25],
          [-2.55, 3.0, -0.15],
          [2.55, 3.0, -0.15],
          [-1.95, 0.85, -0.1],
          [1.95, 0.85, -0.1]
        ].forEach(([sx, sy, sz]) => {
          const m = new THREE.Mesh(sealGeo, sealMat);
          m.position.set(sx, sy, sz);
          seraphim.add(m);
          darkPentagrams.push(m);
        });
      }

      const wingTipAnchors: THREE.Object3D[] = [
        wings.upper.leftTipAnchor,
        wings.upper.rightTipAnchor,
        wings.middle.leftTipAnchor,
        wings.middle.rightTipAnchor
      ];

      const vfx = createVfxSystem(scene, glowTex, isDark);

      interface Spear {
        mesh: THREE.Group;
        spinParts: THREE.Object3D[];
        vel: THREE.Vector3;
        age: number;
        maxAge: number;
        dmg: number;
      }
      const spears: Spear[] = [];
      const arsenalGeos = createSeraphicArsenalGeometries(isDark);
      const arsenalMats = createSeraphicArsenalMaterials(glowTex, isDark);

      const shockGeo = new THREE.RingGeometry(0.45, 0.72, 40);
      const shockMat = new THREE.MeshBasicMaterial({
        color: isDark ? 0xff1e24 : 0xffe488,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const shockRing = new THREE.Mesh(shockGeo, shockMat);
      scene.add(shockRing);

      let judgmentPhase: JudgmentUiState['phase'] = 'idle';
      let beamTicksLeft = 0;
      let beamTickTimer = 0;
      let opponentRef: FighterInstance | null = null;

      const targetAdapter: ShadowEnemyHandles = {
        group: new THREE.Group(),
        targetCenter: new THREE.Vector3(0, 1.5, 0),
        isAlive: () => true,
        shatter: () => {
          if (!isOver) {
            applyDamage(slotId, 60, isDark ? 'Abyssal Judgment' : "Heaven's Judgment", 11.0);
          }
        },
        respawn: () => {},
        update: () => {},
        dispose: () => {}
      };

      const judgment = createHeavensJudgment(
        scene,
        {
          goldMat,
          eyeMat,
          featherMat,
          eyeBezelGeo: sharedEye.eyeBezelGeo,
          eyeBallGeo: sharedEye.eyeBallGeo,
          glowTex,
          isDark
        },
        targetAdapter,
        (state) => {
          judgmentPhase = state.phase;
          if (slotId === 'left') setJudgmentUi(state);
        }
      );

      let action: 'idle' | 'flap' | 'volley' | 'nova' | 'eyes' = 'idle';
      let actionTimer = 0;
      let novaBurstFired = false;
      let shockLife = 0;
      let flapImpulse = 0;
      let novaSpread = 0;
      let novaBoost = 0;
      let attackSweep = 0;
      let hitFlash = 0;
      let recoilPitch = 0;
      let defeated = false;
      const vel = new THREE.Vector3();
      const kbVel = new THREE.Vector3();
      const _camFwd = new THREE.Vector3();
      const _camRight = new THREE.Vector3();
      const _upVec = new THREE.Vector3(0, 1, 0);
      const _coreWorld = new THREE.Vector3();
      const _spearTarget = new THREE.Vector3();
      const _spearDesired = new THREE.Vector3();

      return {
        slotId,
        side,
        name,
        root: seraphim,
        isInDomain: () => judgment.isActive(),
        isBusy: () => action !== 'idle' || judgment.isActive(),
        cancelDomain: () => {
          judgment.cancel();
          judgmentPhase = 'idle';
          beamTicksLeft = 0;
          beamTickTimer = 0;
          action = 'idle';
        },
        flashHit: (kbX, kbZ) => {
          hitFlash = 0.32;
          recoilPitch = 0.46;
          kbVel.x += kbX;
          kbVel.z += kbZ;
          vfx.spawnSparks(new THREE.Vector3(seraphim.position.x, 2.0, seraphim.position.z), 18, 2.0, 6.0);
        },
        setDefeated: (dead) => {
          defeated = dead;
        },
        triggerAction: (slot, opp) => {
          opponentRef = opp;
          if (isOver || judgment.isActive()) return;
          if (slot === 'eyes') {
            if (opp.isInDomain()) {
              triggerDomainClash();
              return;
            }
            targetAdapter.targetCenter.set(opp.root.position.x, 1.45, opp.root.position.z);
            if (judgment.start(camera.position, new THREE.Vector3(0, 1.8, 0))) {
              action = 'eyes';
              actionTimer = 0;
              beamTicksLeft = 8;
              beamTickTimer = 0.12;
            }
            return;
          }
          action = slot as 'flap' | 'volley' | 'nova';
          actionTimer = 0;
          novaBurstFired = false;

          if (slot === 'volley') {
            const anchors = wingTipAnchors.map((a) => a.getWorldPosition(new THREE.Vector3()));
            for (let i = 0; i < 6; i++) {
              const origin = anchors[i % anchors.length].clone();
              origin.y += (i - 2.5) * 0.22 + 0.35;
              const built = buildHighPolySeraphicSpear(arsenalGeos, arsenalMats, isDark ? 1.18 : 1.1);
              built.group.position.copy(origin);
              scene.add(built.group);

              const spread = (i - 2.5) * 0.22;
              const dir = new THREE.Vector3(
                opp.root.position.x - origin.x,
                1.8 - origin.y,
                opp.root.position.z - origin.z
              ).normalize();
              dir.x += spread;
              dir.z += (i % 2 === 0 ? 1 : -1) * 0.18;
              dir.y += 0.32 + (i % 2) * 0.14;
              dir.normalize();
              spears.push({
                mesh: built.group,
                spinParts: built.spinParts,
                vel: dir.multiplyScalar(15.2 + i * 0.85),
                age: -i * 0.055,
                maxAge: 1.75,
                dmg: 10
              });
            }
          } else if (slot === 'flap') {
            const origin = new THREE.Vector3(seraphim.position.x, seraphim.position.y + 1.8, seraphim.position.z);
            vfx.spawnAirRing(origin, _upVec, 1.0, 5.5);
            const fwd = new THREE.Vector3(
              Math.sin(seraphim.rotation.y),
              -0.04,
              Math.cos(seraphim.rotation.y)
            );
            vfx.spawnGaleWave(origin, fwd);
            if (isInFrontCone(seraphim.position, seraphim.rotation.y, opp.root.position, 3.15, 0.25)) {
              applyDamage(slotId, 40, isDark ? 'Abyssal Flap' : 'Flap Gust', 8.5);
            }
          }
        },
        update: (rawDt, realDt, t, opp, input) => {
          opponentRef = opp;
          targetAdapter.targetCenter.set(opp.root.position.x, 1.45, opp.root.position.z);

          if (judgment.isActive() && judgmentPhase === 'beams' && beamTicksLeft > 0 && !isOver && hitStopTimer <= 0) {
            beamTickTimer -= realDt;
            if (beamTickTimer <= 0) {
              beamTicksLeft -= 1;
              beamTickTimer = 0.22;
              applyDamage(slotId, 10, isDark ? 'Blood Beam' : 'Judgment Beam', 1.2);
            }
          }

          if (!isOver && !judgment.isActive()) {
            camera.getWorldDirection(_camFwd);
            _camFwd.y = 0;
            _camFwd.normalize();
            _camRight.crossVectors(_camFwd, _upVec).normalize();
            const speed = input.run ? 3.9 : 2.0;
            const tvx = (_camFwd.x * input.forward + _camRight.x * input.right) * speed;
            const tvz = (_camFwd.z * input.forward + _camRight.z * input.right) * speed;
            vel.x = THREE.MathUtils.lerp(vel.x, tvx, 1 - Math.exp(-8 * rawDt));
            vel.z = THREE.MathUtils.lerp(vel.z, tvz, 1 - Math.exp(-8 * rawDt));
            seraphim.position.x += vel.x * rawDt;
            seraphim.position.z += vel.z * rawDt;
          }

          if (kbVel.lengthSq() > 0.001) {
            seraphim.position.x += kbVel.x * rawDt;
            seraphim.position.z += kbVel.z * rawDt;
            kbVel.multiplyScalar(Math.exp(-8.5 * rawDt));
          }

          const sDist = Math.hypot(seraphim.position.x, seraphim.position.z);
          if (sDist > 8.2) {
            seraphim.position.x *= 8.2 / sDist;
            seraphim.position.z *= 8.2 / sDist;
          }

          // Homing high-poly Seraphic Relic Spears (spinning mini-halo, double-helix, core gem!)
          _spearTarget.set(opp.root.position.x, 1.75, opp.root.position.z);
          for (let i = spears.length - 1; i >= 0; i--) {
            const sp = spears[i];
            sp.age += rawDt;
            if (sp.age < 0) continue;
            _spearDesired.subVectors(_spearTarget, sp.mesh.position).normalize().multiplyScalar(16.5);
            sp.vel.lerp(_spearDesired, Math.min(1, rawDt * 6.5));
            sp.mesh.position.addScaledVector(sp.vel, rawDt);
            sp.mesh.lookAt(sp.mesh.position.clone().add(sp.vel));
            sp.spinParts[0].rotation.z += rawDt * 12.0;
            sp.spinParts[1].rotation.z -= rawDt * 8.0;
            sp.spinParts[2].rotation.z -= rawDt * 8.0;
            sp.spinParts[3].rotation.y += rawDt * 6.5;

            const hd = sp.mesh.position.distanceTo(_spearTarget);
            if (hd < 1.35 || sp.age >= sp.maxAge) {
              vfx.spawnSparks(sp.mesh.position, 14, 2.0, 5.8);
              if (hd < 1.35 && !isOver) {
                vfx.spawnAirRing(sp.mesh.position, _upVec, 0.35, 2.2);
                applyDamage(slotId, sp.dmg, isDark ? 'Blood Volley' : 'Feather Volley', 1.2);
              }
              scene.remove(sp.mesh);
              spears.splice(i, 1);
            }
          }

          const dx = opp.root.position.x - seraphim.position.x;
          const dz = opp.root.position.z - seraphim.position.z;
          seraphim.rotation.y = THREE.MathUtils.lerp(seraphim.rotation.y, Math.atan2(dx, dz), 0.12);
          recoilPitch = THREE.MathUtils.lerp(recoilPitch, 0, Math.min(1, rawDt * 10));
          seraphim.rotation.x = -recoilPitch;
          seraphim.position.y = defeated ? -1.4 : 0.25 + Math.sin(t * 1.9) * 0.16;

          if (action === 'flap') {
            actionTimer += rawDt;
            const p = Math.min(1, actionTimer / 1.1);
            flapImpulse = Math.sin(p * Math.PI * 2) * Math.sin(p * Math.PI) * 1.15;
            if (actionTimer >= 1.1) {
              flapImpulse = 0;
              action = 'idle';
            }
          } else if (action === 'volley') {
            actionTimer += rawDt;
            attackSweep = actionTimer < 0.22 ? actionTimer / 0.22 : Math.max(0, 1 - (actionTimer - 0.22) / 0.6);
            if (actionTimer >= 0.85) {
              attackSweep = 0;
              action = 'idle';
            }
          } else if (action === 'nova') {
            actionTimer += rawDt;
            if (actionTimer < 0.24) {
              const p = actionTimer / 0.24;
              novaSpread = -p * 0.9;
              novaBoost = p * 0.62;
            } else {
              if (!novaBurstFired) {
                novaBurstFired = true;
                shockLife = 1.0;
                _coreWorld.set(seraphim.position.x, 2.2 + seraphim.position.y, seraphim.position.z);
                vfx.triggerNovaPillar(_coreWorld);
                vfx.spawnSparks(_coreWorld, 80, 2.4, 7.5);
                vfx.spawnFeathers(_coreWorld, 24, 4.5);
                vfx.spawnAirRing(_coreWorld, _upVec, 1.0, 6.8);
                if (seraphim.position.distanceTo(opp.root.position) <= 6.2) {
                  applyDamage(slotId, 80, isDark ? 'Void Nova' : 'Solar Nova', 10.5);
                }
              }
              const p = Math.min(1, (actionTimer - 0.24) / 1.2);
              novaBoost = Math.pow(1 - p, 1.6);
              novaSpread = Math.sin(p * Math.PI) * 1.0;
              flapImpulse = novaSpread * 0.55;
            }
            if (actionTimer >= 1.45) {
              novaBoost = 0;
              novaSpread = 0;
              flapImpulse = 0;
              action = 'idle';
            }
          } else {
            flapImpulse = THREE.MathUtils.lerp(flapImpulse, 0, 0.12);
            novaBoost = THREE.MathUtils.lerp(novaBoost, 0, 0.12);
            novaSpread = THREE.MathUtils.lerp(novaSpread, 0, 0.12);
            attackSweep = THREE.MathUtils.lerp(attackSweep, 0, 0.12);
          }

          if (shockLife > 0) {
            shockLife = Math.max(0, shockLife - rawDt * 1.1);
            shockRing.position.set(seraphim.position.x, 1.8, seraphim.position.z);
            shockRing.scale.setScalar(0.85 + (1 - shockLife) * 7.0);
            shockRing.lookAt(camera.position);
            shockMat.opacity = shockLife * 0.85;
          } else {
            shockMat.opacity = 0;
          }

          if (hitFlash > 0) {
            hitFlash = Math.max(0, hitFlash - realDt);
            const f = Math.min(1, hitFlash / 0.16);
            featherMat.emissive.setHex(0xffffff);
            featherMat.emissiveIntensity = 1.6 * f;
            goldMat.emissive.setHex(0xffffff);
            goldMat.emissiveIntensity = 1.8 * f;
          } else {
            featherMat.emissiveIntensity = 0;
            goldMat.emissiveIntensity = 0;
          }

          const jOut = judgment.update(t, rawDt, seraphim.position);
          const wingInput = {
            time: t,
            dt: rawDt,
            moveIntensity: 0.45,
            moveForward: 0,
            moveRight: 0,
            flightPhase: t * 2.2,
            flapImpulse,
            novaSpread,
            attackSweep,
            flutter: 0.22,
            foldOverride: hitFlash > 0 ? -0.65 : jOut.wingFold,
            cameraPos: camera.position
          };
          wings.upper.update(wingInput);
          wings.middle.update(wingInput);
          wings.lower.update(wingInput);

          halo.update(
            t,
            rawDt,
            novaBoost + (hitFlash > 0 ? 1.4 : 0),
            jOut.active ? 1 : 0,
            camera.position,
            jOut.ringSpeedMult
          );
          darkPentagrams.forEach((m, idx) => {
            m.rotation.z = t * (idx % 2 === 0 ? 0.65 : -0.65);
          });
          if (darkCoreEye) {
            darkCoreEye.lookAt(camera.position);
            darkCoreEye.rotation.y += Math.sin(t * 2.4) * 0.22 + Math.sin(t * 7.5) * 0.04;
            darkCoreEye.rotation.x += Math.cos(t * 1.9) * 0.14;
          }
          vfx.update(t, rawDt, camera, wingTipAnchors, 0.5, novaBoost, jOut.active ? 1 : 0);

          return {
            cameraOverride: slotId === 'left' ? jOut.cameraOverride : undefined,
            bloomCapFactor: jOut.bloomCapFactor,
            novaBoost,
            shake: jOut.cameraOverride.active ? jOut.cameraOverride.shake : 0
          };
        },
        dispose: () => {
          spears.forEach((sp) => scene.remove(sp.mesh));
          judgment.dispose();
          vfx.dispose();
          [
            ...wings.geometries,
            ...halo.geometries,
            sharedEye.eyeBezelGeo,
            sharedEye.eyeBallGeo,
            shockGeo
          ].forEach((g) => g.dispose());
          [featherMat, goldMat, eyeMat, shockMat, ...halo.materials].forEach((m) => m.dispose());
          arsenalGeos.dispose();
          arsenalMats.dispose();
          extraDisposables.forEach((d) => d.dispose());
          [
            ...Object.values(featherMaps),
            ...Object.values(goldMaps),
            eyeTex,
            glowTex,
            flameWispTex,
            ...(pentagramTex ? [pentagramTex] : [])
          ].forEach((tex) => tex.dispose());
        }
      };
    };

    const leftFighter = createFighter('left', playerSide, -3.8, Math.PI * 0.5);
    const rightFighter = createFighter('right', cpuSide, 3.8, -Math.PI * 0.5);

    const keys: Record<string, boolean> = {};
    let aiThinkTimer = 1.25;

    const triggerPlayerAttack = (slot: string) => {
      if (isOver || (playerCd[slot] || 0) > 0 || leftFighter.isInDomain() || leftFighter.isBusy()) return;
      const def = buttons.find((b) => b.slot === slot);
      if (!def) return;
      playerCd[slot] = def.cooldown;
      leftFighter.triggerAction(slot, rightFighter);
    };
    apiRef.current.triggerAttack = triggerPlayerAttack;

    // Orbit camera drag + zoom
    let isDragging = false;
    let prev = { x: 0, y: 0 };
    const camRot = { x: 0.24, y: 0.0 };
    let camZoom = 13.6;

    const dom = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prev = { x: e.clientX, y: e.clientY };
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      camRot.y -= (e.clientX - prev.x) * 0.006;
      camRot.x = Math.max(0.06, Math.min(0.85, camRot.x + (e.clientY - prev.y) * 0.005));
      prev = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = () => {
      isDragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      camZoom = Math.max(7.5, Math.min(20, camZoom + e.deltaY * 0.007));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (e.repeat || isOver) return;

      if (playerSide === 'demon') {
        if (k === ' ') {
          e.preventDefault();
          triggerPlayerAttack('attack');
        } else if (k === 'e') triggerPlayerAttack('slam');
        else if (k === 'r') triggerPlayerAttack('roar');
        else if (k === 'l') triggerPlayerAttack('lightning');
      } else if (playerSide === 'mahoraga') {
        if (k === ' ') {
          e.preventDefault();
          triggerPlayerAttack('slash');
        } else if (k === 'e') triggerPlayerAttack('slam');
        else if (k === 'f') triggerPlayerAttack('adapt');
        else if (k === 'l') triggerPlayerAttack('summon');
      } else if (playerSide === 'krish') {
        if (k === ' ') {
          e.preventDefault();
          triggerPlayerAttack('slash');
        } else if (k === 'e') triggerPlayerAttack('spike');
        else if (k === 'f') triggerPlayerAttack('claw');
        else if (k === 'l') triggerPlayerAttack('breath');
      } else {
        if (k === ' ') {
          e.preventDefault();
          triggerPlayerAttack('flap');
        } else if (k === 'f') triggerPlayerAttack('volley');
        else if (k === 'e') triggerPlayerAttack('nova');
        else if (k === 'l') triggerPlayerAttack('eyes');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = false;
    };
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer?.setSize(w, h);
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    const _camFwd = new THREE.Vector3();
    const _camRight = new THREE.Vector3();
    const _upVec = new THREE.Vector3(0, 1, 0);
    let frameId = 0;
    let cdSync = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const realDt = Math.min(clock.getDelta(), 0.05);

      let rawDt = realDt;
      if (hitStopTimer > 0) {
        hitStopTimer = Math.max(0, hitStopTimer - realDt);
        rawDt = 0;
      } else if (koSlowMoTimer > 0) {
        koSlowMoTimer = Math.max(0, koSlowMoTimer - realDt);
        rawDt = realDt * 0.22;
      }

      for (let i = domainSlashFx.length - 1; i >= 0; i--) {
        const fx = domainSlashFx[i];
        fx.age += realDt;
        const p = Math.min(1, fx.age / fx.life);
        fx.mesh.scale.set(1 + p * 0.65, 1 - p * 0.55, 1);
        (fx.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.96;
        if (p >= 1) {
          scene.remove(fx.mesh);
          (fx.mesh.material as THREE.Material).dispose();
          domainSlashFx.splice(i, 1);
        }
      }

      const t = clock.elapsedTime;

      // Animate universal rising arena embers
      const eArr = emberGeo.attributes.position.array as Float32Array;
      for (let i = 1; i < eArr.length; i += 3) {
        eArr[i] += realDt * 0.55;
        if (eArr[i] > 5.3) eArr[i] = 0.08;
      }
      emberGeo.attributes.position.needsUpdate = true;

      if (leftGhostTimer > 0) {
        leftGhostTimer -= realDt;
        if (leftGhostTimer <= 0) setLeftGhostHp(curLeftHp);
      }
      if (rightGhostTimer > 0) {
        rightGhostTimer -= realDt;
        if (rightGhostTimer <= 0) setRightGhostHp(curRightHp);
      }
      if (leftComboResetTimer > 0) {
        leftComboResetTimer -= realDt;
        if (leftComboResetTimer <= 0) setLeftCombo({ count: 0, total: 0, key: 0 });
      }
      if (rightComboResetTimer > 0) {
        rightComboResetTimer -= realDt;
        if (rightComboResetTimer <= 0) setRightCombo({ count: 0, total: 0, key: 0 });
      }

      const anyLowHp = !isOver && (curLeftHp < leftMaxHp * 0.3 || curRightHp < rightMaxHp * 0.3);
      if (anyLowHp) {
        heartbeatTimer -= realDt;
        if (heartbeatTimer <= 0) {
          playHeartbeat();
          heartbeatTimer = 0.85;
        }
      } else {
        heartbeatTimer = 0;
      }

      // Check simultaneous Domain Clash
      if (leftFighter.isInDomain() && rightFighter.isInDomain()) {
        triggerDomainClash();
      }

      // Cooldown ticks (Ultimate [L] 8s cooldown starts AFTER attack finishes)
      const leftDomainBusy = leftFighter.isInDomain();
      const rightDomainBusy = rightFighter.isInDomain();
      for (const key of Object.keys(playerCd)) {
        if ((key === 'eyes' || key === 'lightning' || key === 'summon' || key === 'breath') && leftDomainBusy) {
          playerCd[key] = 8.0;
        } else if (playerCd[key] > 0) {
          playerCd[key] = Math.max(0, playerCd[key] - realDt);
        }
      }
      for (const key of Object.keys(aiCd)) {
        if ((key === 'eyes' || key === 'lightning' || key === 'summon' || key === 'breath') && rightDomainBusy) {
          aiCd[key] = 8.0;
        } else if (aiCd[key] > 0) {
          aiCd[key] = Math.max(0, aiCd[key] - realDt);
        }
      }
      cdSync += realDt;
      if (cdSync >= 0.08) {
        cdSync = 0;
        setCooldowns({ ...playerCd });
      }

      // Player WASD input
      let inFwd = 0;
      let inRight = 0;
      if (keys['w'] || keys['arrowup']) inFwd += 1;
      if (keys['s'] || keys['arrowdown']) inFwd -= 1;
      if (keys['d'] || keys['arrowright']) inRight += 1;
      if (keys['a'] || keys['arrowleft']) inRight -= 1;
      const inShift = Boolean(keys['shift']);

      // CPU AI movement & attack decisions
      let aiFwd = 0;
      let aiRight = 0;
      let aiRun = false;
      if (!isOver) {
        const toLeft = new THREE.Vector3().subVectors(leftFighter.root.position, rightFighter.root.position);
        toLeft.y = 0;
        const dist = toLeft.length();
        const desiredDist = cpuSide === 'demon' || cpuSide === 'mahoraga' || cpuSide === 'krish' ? 2.4 : 4.2;

        camera.getWorldDirection(_camFwd);
        _camFwd.y = 0;
        _camFwd.normalize();
        _camRight.crossVectors(_camFwd, _upVec).normalize();

        if (dist > desiredDist) {
          toLeft.normalize();
          aiFwd = toLeft.dot(_camFwd);
          aiRight = toLeft.dot(_camRight);
          aiRun = dist > 4.2;
        }

        aiThinkTimer -= rawDt;
        if (aiThinkTimer <= 0 && !rightFighter.isInDomain() && !rightFighter.isBusy()) {
          const aiButtons = getButtonsForSide(cpuSide);
          const avail = aiButtons.filter((b) => {
            if ((aiCd[b.slot] || 0) > 0) return false;
            if ((b.slot === 'attack' || b.slot === 'flap' || b.slot === 'slash') && dist > 3.25) return false;
            return true;
          });
          if (avail.length > 0) {
            const pick = avail[Math.floor(Math.random() * avail.length)];
            aiCd[pick.slot] = pick.cooldown + 0.9;
            rightFighter.triggerAction(pick.slot, leftFighter);
          }
          aiThinkTimer = 1.15 + Math.random() * 0.85;
        }
      }

      const leftOut = leftFighter.update(rawDt, realDt, t, rightFighter, {
        forward: inFwd,
        right: inRight,
        run: inShift
      });
      const rightOut = rightFighter.update(rawDt, realDt, t, leftFighter, {
        forward: aiFwd,
        right: aiRight,
        run: aiRun
      });

      // Body Hitbox Separation
      const sepDx = leftFighter.root.position.x - rightFighter.root.position.x;
      const sepDz = leftFighter.root.position.z - rightFighter.root.position.z;
      const sepDist = Math.hypot(sepDx, sepDz);
      if (sepDist < MIN_BODY_SEPARATION && sepDist > 0.001) {
        const overlap = (MIN_BODY_SEPARATION - sepDist) * 0.5;
        const nx = sepDx / sepDist;
        const nz = sepDz / sepDist;
        leftFighter.root.position.x += nx * overlap;
        leftFighter.root.position.z += nz * overlap;
        rightFighter.root.position.x -= nx * overlap;
        rightFighter.root.position.z -= nz * overlap;
      }

      if (hitBurstLife > 0) {
        hitBurstLife = Math.max(0, hitBurstLife - realDt * 4.2);
        hitBurstMesh.scale.setScalar(0.6 + (1 - hitBurstLife) * 2.6);
        hitBurstMat.opacity = Math.max(0, hitBurstLife * 0.95);
        if (hitBurstLife <= 0) hitBurstMesh.visible = false;
      }

      hitCameraShake = Math.max(0, hitCameraShake - realDt * 0.95);
      zoomPunch = THREE.MathUtils.lerp(zoomPunch, 0, Math.min(1, realDt * 12));

      if (koTargetSlot) {
        const tgtPos =
          koTargetSlot === 'right' ? rightFighter.root.position : leftFighter.root.position;
        const koZoom = Math.max(5.5, camZoom - 4.8);
        const sx = (Math.random() - 0.5) * hitCameraShake;
        const sy = (Math.random() - 0.5) * hitCameraShake;
        camera.position.x = THREE.MathUtils.lerp(
          camera.position.x,
          tgtPos.x + Math.sin(camRot.y) * Math.cos(camRot.x) * koZoom + sx,
          0.1
        );
        camera.position.y = THREE.MathUtils.lerp(
          camera.position.y,
          Math.max(1.1, Math.sin(camRot.x) * koZoom + 1.8 + sy),
          0.1
        );
        camera.position.z = THREE.MathUtils.lerp(
          camera.position.z,
          tgtPos.z + Math.cos(camRot.y) * Math.cos(camRot.x) * koZoom,
          0.1
        );
        camera.lookAt(tgtPos.x, 1.5, tgtPos.z);
      } else if (leftOut.cameraOverride?.active) {
        const shake = leftOut.cameraOverride.shake;
        camera.position.copy(leftOut.cameraOverride.pos);
        camera.position.x += (Math.random() - 0.5) * shake;
        camera.position.y += (Math.random() - 0.5) * shake;
        camera.lookAt(leftOut.cameraOverride.lookAt);
      } else {
        const midX = (leftFighter.root.position.x + rightFighter.root.position.x) * 0.5;
        const midZ = (leftFighter.root.position.z + rightFighter.root.position.z) * 0.5;
        const shake = Math.max(leftOut.shake, rightOut.shake, hitCameraShake);
        const sx = (Math.random() - 0.5) * shake;
        const sy = (Math.random() - 0.5) * shake;
        const effectiveZoom = Math.max(6.2, camZoom - zoomPunch);
        camera.position.x = midX + Math.sin(camRot.y) * Math.cos(camRot.x) * effectiveZoom + sx;
        camera.position.y = Math.max(0.8, Math.sin(camRot.x) * effectiveZoom + 1.8 + sy);
        camera.position.z = midZ + Math.cos(camRot.y) * Math.cos(camRot.x) * effectiveZoom;
        camera.lookAt(midX, 1.8, midZ);
      }

      if (bloomPass) {
        const cap = Math.min(leftOut.bloomCapFactor, rightOut.bloomCapFactor);
        const boost = Math.max(leftOut.novaBoost, rightOut.novaBoost);
        const rawBloom = (0.55 + boost * 0.24) * cap;
        bloomPass.strength = cap < 0.9 ? Math.min(0.62, Math.max(0.42, rawBloom)) : rawBloom;
      }

      if (composer) composer.render();
      else renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);

      domainSlashFx.forEach((fx) => {
        scene.remove(fx.mesh);
        (fx.mesh.material as THREE.Material).dispose();
      });
      leftFighter.dispose();
      rightFighter.dispose();
      disposables.forEach((d) => d.dispose());
      composer?.dispose();
      if (dom.parentNode) dom.parentNode.removeChild(dom);
      renderer.dispose();
    };
  }, [playerSide, cpuSide, matchKey, leftMaxHp, rightMaxHp, leftName, rightName]);

  const leftBarColor =
    playerSide === 'darkAngel'
      ? 'from-rose-700 via-red-500 to-rose-300'
      : playerSide === 'demon'
        ? 'from-red-600 via-orange-500 to-rose-400'
        : playerSide === 'mahoraga'
          ? 'from-amber-400 via-cyan-300 to-stone-100'
          : playerSide === 'krish'
            ? 'from-orange-600 via-amber-400 to-yellow-200'
            : 'from-amber-500 via-yellow-400 to-amber-200';

  const rightBarColor =
    cpuSide === 'darkAngel'
      ? 'from-rose-700 via-red-500 to-rose-300'
      : cpuSide === 'demon'
        ? 'from-red-600 via-orange-500 to-rose-400'
        : cpuSide === 'mahoraga'
          ? 'from-amber-400 via-cyan-300 to-stone-100'
          : cpuSide === 'krish'
            ? 'from-orange-600 via-amber-400 to-yellow-200'
            : 'from-amber-500 via-yellow-400 to-amber-200';

  return (
    <div className="relative w-full h-screen overflow-hidden select-none bg-[#130e17] text-stone-100">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing touch-none" />

      {/* Judgment Cinematic Overlays */}
      <div
        className="pointer-events-none fixed inset-0 z-20 bg-black"
        style={{ opacity: judgmentUi.dimOpacity }}
      />
      <div
        className="pointer-events-none fixed inset-0 z-30 bg-white"
        style={{ opacity: judgmentUi.flashOpacity }}
      />
      <div
        className={`pointer-events-none fixed inset-0 z-40 flex items-center justify-center transition-opacity duration-300 ${
          judgmentUi.titleVisible ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div
          className="text-3xl sm:text-5xl font-serif font-bold tracking-[0.26em] uppercase text-amber-100"
          style={{
            textShadow: '0 0 28px rgba(212,175,55,0.85), 0 0 64px rgba(255,220,120,0.45)'
          }}
        >
          {playerSide === 'darkAngel' ? 'Abyssal Judgment' : "Heaven's Judgment"}
        </div>
      </div>

      {/* Mahoraga Wheel of Severance Cinematic Overlays (max 30% flash, zero backdrop-blur) */}
      <div
        className="pointer-events-none fixed inset-0 z-20"
        style={{
          opacity: severanceUi.vignetteOpacity,
          background: 'radial-gradient(circle at center, rgba(0,0,0,0) 38%, rgba(2,6,18,0.86) 100%)'
        }}
      />
      <div
        className="pointer-events-none fixed inset-0 z-30 bg-cyan-100"
        style={{ opacity: severanceUi.flashOpacity }}
      />
      <div
        className={`pointer-events-none fixed inset-0 z-40 flex items-center justify-center transition-opacity duration-300 ${
          severanceUi.title ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div
          className="font-cinzel-black text-2xl sm:text-5xl tracking-[0.24em] uppercase text-cyan-100 text-center px-6"
          style={{
            textShadow: '0 0 28px rgba(120,235,255,0.9), 0 0 60px rgba(255,215,105,0.45), 0 4px 18px rgba(0,0,0,0.9)'
          }}
        >
          {severanceUi.title}
        </div>
      </div>

      {/* Top Bar: Menu + Health Bars */}
      <div className="fixed top-3 left-1/2 -translate-x-1/2 z-40 w-[96%] max-w-6xl flex flex-col gap-2 pointer-events-none">
        <div className="flex items-start gap-2 sm:gap-3">
          <button
            onClick={onBackToMenu}
            className="pointer-events-auto shrink-0 px-3 py-2.5 rounded-xl bg-stone-950/90 hover:bg-stone-900 border border-white/20 text-[11px] font-bold uppercase tracking-wider text-stone-200 transition shadow-lg"
          >
            ← Menu
          </button>

          <div className="flex-1 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4 px-3 sm:px-4 py-2.5 rounded-2xl bg-stone-950/88 border border-white/15 shadow-2xl">
            {/* LEFT (YOU) */}
            <div key={`left-bar-${leftBarShake}`} className={leftBarShake > 0 ? 'animate-hud-shake' : ''}>
              <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] sm:text-xs font-bold uppercase tracking-wider mb-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-amber-200">{leftName}</span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-[9px] text-emerald-200">
                    YOU
                  </span>
                </div>
                <span className="tabular-nums text-amber-100">
                  {leftHp}/{leftMaxHp}
                </span>
              </div>
              <div
                className={`relative h-3.5 w-full rounded-full bg-stone-800 overflow-hidden border ${
                  leftHp > 0 && leftHp < leftMaxHp * 0.3
                    ? 'border-red-500 animate-low-hp'
                    : 'border-amber-300/30'
                }`}
              >
                <div
                  className="absolute inset-y-0 left-0 bg-white/85 transition-all duration-700 ease-out"
                  style={{ width: `${(leftGhostHp / leftMaxHp) * 100}%` }}
                />
                <div
                  className={`relative h-full transition-none bg-gradient-to-r ${
                    leftHp < leftMaxHp * 0.3 ? 'from-red-700 via-red-500 to-rose-400' : leftBarColor
                  }`}
                  style={{ width: `${(leftHp / leftMaxHp) * 100}%` }}
                />
              </div>
            </div>

            <div className="text-xs sm:text-base font-cinzel-black tracking-[0.2em] text-stone-300 px-1">
              VS
            </div>

            {/* RIGHT (CPU) */}
            <div key={`right-bar-${rightBarShake}`} className={rightBarShake > 0 ? 'animate-hud-shake' : ''}>
              <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] sm:text-xs font-bold uppercase tracking-wider mb-1">
                <span className="tabular-nums text-red-100">
                  {rightHp}/{rightMaxHp}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] text-stone-200">
                    CPU
                  </span>
                  <span className="text-red-300">{rightName}</span>
                </div>
              </div>
              <div
                className={`relative h-3.5 w-full rounded-full bg-stone-800 overflow-hidden border ${
                  rightHp > 0 && rightHp < rightMaxHp * 0.3
                    ? 'border-red-500 animate-low-hp'
                    : 'border-red-400/30'
                }`}
              >
                <div
                  className="absolute inset-y-0 right-0 bg-white/85 transition-all duration-700 ease-out"
                  style={{ width: `${(rightGhostHp / rightMaxHp) * 100}%` }}
                />
                <div
                  className={`relative h-full ml-auto transition-none bg-gradient-to-l ${
                    rightHp < rightMaxHp * 0.3 ? 'from-red-700 via-red-500 to-rose-400' : rightBarColor
                  }`}
                  style={{ width: `${(rightHp / rightMaxHp) * 100}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Combo Counters */}
        <div className="flex items-center justify-between px-2">
          <div>
            {rightCombo.count >= 2 && (
              <div
                key={`rc-${rightCombo.key}`}
                className="animate-combo-pop inline-block px-3 py-1 rounded-lg bg-red-950/85 border border-red-400/60 shadow-[0_0_16px_rgba(239,68,68,0.45)]"
              >
                <span className="font-cinzel-black text-sm sm:text-base text-red-300">
                  x{rightCombo.count} COMBO
                </span>
                <span className="ml-2 text-xs font-bold text-amber-200">{rightCombo.total} DMG</span>
              </div>
            )}
          </div>
          <div>
            {leftCombo.count >= 2 && (
              <div
                key={`lc-${leftCombo.key}`}
                className="animate-combo-pop inline-block px-3 py-1 rounded-lg bg-amber-950/85 border border-amber-300/60 shadow-[0_0_16px_rgba(251,191,36,0.45)]"
              >
                <span className="font-cinzel-black text-sm sm:text-base text-amber-200">
                  x{leftCombo.count} COMBO
                </span>
                <span className="ml-2 text-xs font-bold text-white">{leftCombo.total} DMG</span>
              </div>
            )}
          </div>
        </div>

        <div className="mx-auto px-4 py-1 rounded-full bg-stone-950/85 border border-white/10 text-[11px] font-medium text-stone-200 text-center">
          {battleLog}
        </div>
      </div>

      {/* AAA Fighting Game Damage Numbers */}
      <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
        {floatingDmgs.map((d) => {
          const grad =
            d.tier === 'crit'
              ? 'from-yellow-200 via-red-500 to-amber-500'
              : d.tier === 'heavy'
                ? 'from-amber-100 via-orange-400 to-orange-600'
                : 'from-white via-slate-100 to-slate-300';
          const glow =
            d.tier === 'crit'
              ? 'drop-shadow-[0_0_18px_rgba(239,68,68,0.95)]'
              : d.tier === 'heavy'
                ? 'drop-shadow-[0_0_12px_rgba(249,115,22,0.85)]'
                : 'drop-shadow-[0_0_8px_rgba(255,255,255,0.65)]';
          const particleColor =
            d.tier === 'crit' ? 'bg-red-400' : d.tier === 'heavy' ? 'bg-orange-400' : 'bg-white';
          const dirs = [
            [-32, -28],
            [34, -24],
            [-26, 26],
            [28, 22],
            [0, -38],
            [-40, 2],
            [40, 4],
            [12, 34]
          ];
          return (
            <div
              key={d.id}
              style={
                {
                  left: `${d.screenX}%`,
                  top: `${d.screenY}%`,
                  '--dmg-tilt': `${d.tilt}deg`
                } as React.CSSProperties
              }
              className={`absolute animate-dmg-slam text-center select-none ${glow}`}
            >
              {d.tier === 'crit' && (
                <div
                  className="font-cinzel-black text-xs sm:text-sm tracking-[0.26em] uppercase text-yellow-300 mb-0.5"
                  style={{ WebkitTextStroke: '1px #1c0a04' }}
                >
                  CRITICAL!
                </div>
              )}
              <div
                className={`font-cinzel-black leading-none bg-gradient-to-b ${grad} bg-clip-text text-transparent ${
                  d.tier === 'crit'
                    ? 'text-5xl sm:text-7xl'
                    : d.tier === 'heavy'
                      ? 'text-3xl sm:text-4xl'
                      : 'text-2xl sm:text-3xl'
                }`}
                style={{
                  WebkitTextStroke: d.tier === 'crit' ? '2.5px #1a0604' : '2px #0f0a12'
                }}
              >
                {d.amount}
              </div>
              <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-white/90 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
                {d.label}
              </div>
              {dirs.map(([px, py], idx) => (
                <span
                  key={idx}
                  style={{ '--px': `${px}px`, '--py': `${py}px` } as React.CSSProperties}
                  className={`absolute left-1/2 top-1/2 w-1.5 h-1.5 rounded-full ${particleColor} animate-dmg-particle`}
                />
              ))}
            </div>
          );
        })}
      </div>

      {/* Domain Clash Overlay */}
      {clashBanner && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-white/15">
          <div
            className="animate-ko-slam font-cinzel-black text-4xl sm:text-7xl tracking-[0.16em] uppercase bg-gradient-to-r from-amber-200 via-white to-red-400 bg-clip-text text-transparent drop-shadow-[0_0_28px_rgba(255,255,255,0.95)] text-center px-4"
            style={{ WebkitTextStroke: '2px #140808' }}
          >
            DOMAIN CLASH!
          </div>
        </div>
      )}

      {/* Big K.O. Slam Overlay */}
      {koBanner && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/30">
          <div
            className="animate-ko-slam font-cinzel-black text-7xl sm:text-9xl tracking-[0.18em] bg-gradient-to-b from-yellow-200 via-red-500 to-amber-600 bg-clip-text text-transparent drop-shadow-[0_0_36px_rgba(239,68,68,0.95)]"
            style={{ WebkitTextStroke: '3px #160505' }}
          >
            K.O.
          </div>
        </div>
      )}

      {/* Bottom Controls */}
      {!winner && !judgmentUi.active && !severanceUi.active && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[96%] max-w-4xl flex flex-col items-center gap-1.5">
          <div className="px-3 py-1 rounded-full bg-stone-950/80 border border-white/10 text-[10px] text-stone-300">
            WASD {playerSide === 'demon' || playerSide === 'mahoraga' || playerSide === 'krish' ? 'Move' : 'Fly'} • Shift{' '}
            {playerSide === 'demon' || playerSide === 'mahoraga' || playerSide === 'krish' ? 'Run' : 'Dash'} • Drag Camera • Scroll Zoom
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-2.5 rounded-2xl bg-stone-950/88 border border-white/15 shadow-2xl">
            {buttons.map((atk) => {
              const cd = cooldowns[atk.slot] || 0;
              return (
                <button
                  key={atk.slot}
                  disabled={cd > 0}
                  onClick={() => apiRef.current.triggerAttack(atk.slot)}
                  className={`relative px-3.5 py-2 rounded-xl text-xs font-bold uppercase border bg-gradient-to-r transition active:scale-95 ${
                    cd > 0
                      ? 'opacity-45 cursor-not-allowed from-stone-800 to-stone-900 border-stone-600 text-stone-400'
                      : `${atk.colorClass} hover:brightness-110`
                  }`}
                >
                  <div>
                    {atk.name} [{atk.keyHint}]
                  </div>
                  <div className="text-[10px] opacity-85 font-semibold">
                    {cd > 0 ? `${cd.toFixed(1)}s` : atk.dmgText}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Victory / Defeat Modal */}
      {winner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="max-w-md w-full rounded-2xl border border-amber-300/35 bg-stone-950/95 p-6 text-center shadow-2xl">
            <div className="text-xs font-bold uppercase tracking-[0.25em] text-stone-400">
              {winner === 'left' ? 'Victory' : 'Defeat'}
            </div>
            <h2
              className={`mt-2 text-3xl font-serif font-bold uppercase tracking-wider ${
                winner === 'left' ? 'text-amber-300' : 'text-red-400'
              }`}
            >
              {winner === 'left' ? `${leftName} Wins!` : `${rightName} Wins!`}
            </h2>
            <p className="mt-2 text-xs text-stone-300">
              {leftName} ({leftMaxHp} HP) vs {rightName} ({rightMaxHp} HP) • Equal attack damage.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                onClick={() => setMatchKey((k) => k + 1)}
                className="px-4 py-2 rounded-xl bg-amber-500/25 hover:bg-amber-500/40 border border-amber-300/60 text-xs font-bold uppercase tracking-wider text-amber-100 transition"
              >
                Rematch
              </button>
              <button
                onClick={onOpenSetup}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold uppercase tracking-wider text-stone-100 transition"
              >
                Change Fighters
              </button>
              <button
                onClick={onBackToMenu}
                className="px-4 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-xs font-bold uppercase tracking-wider text-stone-200 transition"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
