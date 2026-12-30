import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {
  DWZ_MAX_HP,
  type FighterSide,
  getFighterMaxHp,
  getFighterName
} from '../data/fighterStats';
import { GRAPHICS_PRESETS, type GraphicsQuality } from '../data/graphicsQuality';
import { getFighterProfile } from '../data/roster';
import { createDemonBoss } from '../demon/createDemonBoss';
import { createDwzFighter } from '../dwz/createDwzFighter';
import { createKrishFighter } from '../krish/createKrishFighter';
import { createKartikFighter, type KartikAction } from '../kartik/createKartikFighter';
import { Volume2, VolumeX } from 'lucide-react';
import { createAthravFighter, type AthravAction } from '../athrav/createAthravFighter';
import { createKavyaFighter, type KavyaAction } from '../kavya/createKavyaFighter';
import { createMahoragaFighter, SeveranceUiState } from '../mahoraga/createMahoragaFighter';
import { createOceanFighter } from '../ocean/createOceanFighter';
import { createYujiFighter } from '../yuji/createYujiFighter';
import { createAaaCharacterSystem } from './aaaCharacterUpgrade';
import { createAaaFxSystem } from './aaaFx';
import { createCinematicGradePass } from './cinematicGradePass';
import { createRockyArena } from './createRockyArena';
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
import {
  isAudioMuted,
  playAttackSwipe,
  playBlockBreak,
  playCounterImpact,
  playDashWhoosh,
  playGuardThud,
  playHeartbeat,
  playHitImpact,
  playKoBoom,
  playLionAwaken,
  playLionRoar,
  playParryClang,
  playRoundHorn,
  setAudioMuted,
  setBattleMusicIntensity,
  startBattleMusic,
  stopBattleMusic,
  unlockAudio
} from './combatAudio';

export type { FighterSide };
export { getFighterMaxHp, getFighterName };
export type AngelSlot = 'flap' | 'volley' | 'nova' | 'eyes';
export type DemonSlot = 'attack' | 'slam' | 'roar' | 'lightning';
export type MahoragaSlot = 'slash' | 'slam' | 'adapt' | 'summon';
export type KrishSlot = 'slash' | 'spike' | 'claw' | 'breath';
export type DwzSlot = 'slash' | 'stasis' | 'rupture' | 'timestop';
export type OceanSlot = 'slash' | 'snakes' | 'shark' | 'tsunami';
export type YujiSlot = 'punch' | 'dismantle' | 'cleave' | 'fuga';
export type KartikSlot = 'blitz' | 'void' | 'beam' | 'dome';
export type AthravSlot = 'combo' | 'leap' | 'barrage' | 'ultimate';
export type KavyaSlot = 'strike' | 'fourthwall' | 'realitybend' | 'jackpot';

interface AttackButtonDef {
  slot: string;
  keyHint: string;
  name: string;
  dmgText: string;
  cooldown: number;
  colorClass: string;
}

const MIN_BODY_SEPARATION = 2.35;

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

const DWZ_BUTTONS: AttackButtonDef[] = [
  {
    slot: 'slash',
    keyHint: 'Space',
    name: 'Chrono Slash',
    dmgText: '40 DMG',
    cooldown: 0.4,
    colorClass: 'from-red-900 to-amber-700 border-amber-300/70'
  },
  {
    slot: 'stasis',
    keyHint: 'E',
    name: 'Stasis',
    dmgText: 'BLOCK 2s',
    cooldown: 5.5,
    colorClass: 'from-amber-800 to-yellow-500 border-yellow-200/80'
  },
  {
    slot: 'rupture',
    keyHint: 'F',
    name: 'Reverse',
    dmgText: 'REWIND 1s',
    cooldown: 7.0,
    colorClass: 'from-emerald-900 to-amber-600 border-emerald-300/70'
  },
  {
    slot: 'timestop',
    keyHint: 'L',
    name: 'Time Stop',
    dmgText: '3s FREEZE',
    cooldown: 11.0,
    colorClass: 'from-slate-200 via-sky-300 to-amber-300 border-white/90 text-stone-950'
  }
];

const OCEAN_BUTTONS: AttackButtonDef[] = [
  {
    slot: 'slash',
    keyHint: 'Space',
    name: 'Tidal Slash',
    dmgText: '40 DMG',
    cooldown: 0.5,
    colorClass: 'from-sky-900 to-cyan-600 border-cyan-300/65'
  },
  {
    slot: 'snakes',
    keyHint: 'E',
    name: 'Sea Snakes',
    dmgText: '65 DMG',
    cooldown: 4.0,
    colorClass: 'from-teal-900 to-cyan-500 border-teal-200/75'
  },
  {
    slot: 'shark',
    keyHint: 'F',
    name: 'Shark Bite',
    dmgText: '85 DMG',
    cooldown: 5.5,
    colorClass: 'from-blue-950 to-sky-600 border-sky-300/75'
  },
  {
    slot: 'tsunami',
    keyHint: 'L',
    name: 'Tsunami',
    dmgText: '130 DMG',
    cooldown: 8.5,
    colorClass: 'from-cyan-200 via-sky-500 to-blue-800 border-cyan-100/90 text-stone-950'
  }
];

const YUJI_BUTTONS: AttackButtonDef[] = [
  {
    slot: 'punch',
    keyHint: 'Space',
    name: 'Black Flash',
    dmgText: '45 DMG',
    cooldown: 0.45,
    colorClass: 'from-rose-700 to-red-900 border-rose-300/70'
  },
  {
    slot: 'dismantle',
    keyHint: 'E',
    name: 'Dismantle',
    dmgText: '65 DMG',
    cooldown: 4.0,
    colorClass: 'from-red-700 to-rose-950 border-red-300/70'
  },
  {
    slot: 'cleave',
    keyHint: 'F',
    name: 'Cleave',
    dmgText: '85 DMG',
    cooldown: 5.5,
    colorClass: 'from-fuchsia-800 to-red-950 border-fuchsia-300/70'
  },
  {
    slot: 'fuga',
    keyHint: 'L',
    name: 'Fuga — Open',
    dmgText: '140 DMG',
    cooldown: 8.0,
    colorClass: 'from-amber-400 via-orange-500 to-red-700 border-amber-100/90 text-stone-950'
  }
];

const KARTIK_NORMAL_BUTTONS: AttackButtonDef[] = [
  {
    slot: 'blitz',
    keyHint: 'Space',
    name: 'Solar Blitz',
    dmgText: '40 DMG',
    cooldown: 0.5,
    colorClass: 'from-amber-700 to-yellow-600 border-amber-300/70'
  },
  {
    slot: 'void',
    keyHint: 'E',
    name: 'VOID',
    dmgText: '1× · ×1.5 DMG / 0.75 HP',
    cooldown: 0,
    colorClass: 'from-zinc-900 via-violet-900 to-purple-800 border-violet-300/80 text-white'
  },
  {
    slot: 'beam',
    keyHint: 'F',
    name: 'Helios Beam',
    dmgText: '60 DMG',
    cooldown: 5.0,
    colorClass: 'from-rose-800 to-amber-600 border-rose-300/70'
  },
  {
    slot: 'dome',
    keyHint: 'L',
    name: 'Supernova',
    dmgText: '100 DMG',
    cooldown: 6.5,
    colorClass: 'from-yellow-400 via-amber-500 to-orange-600 border-amber-100/90 text-stone-950'
  }
];

const KARTIK_VOID_BUTTONS: AttackButtonDef[] = [
  {
    slot: 'blitz',
    keyHint: 'Space',
    name: 'Void Rend',
    dmgText: '60 DMG',
    cooldown: 0.5,
    colorClass: 'from-violet-950 to-purple-700 border-violet-300/80 text-violet-100'
  },
  {
    slot: 'void',
    keyHint: 'E',
    name: 'VOID ACTIVE',
    dmgText: 'USED',
    cooldown: 999,
    colorClass: 'from-zinc-950 to-violet-950 border-violet-400/50 text-violet-300'
  },
  {
    slot: 'beam',
    keyHint: 'F',
    name: 'Oblivion Maw',
    dmgText: '90 DMG',
    cooldown: 5.0,
    colorClass: 'from-zinc-950 via-purple-900 to-violet-700 border-white/75 text-white'
  },
  {
    slot: 'dome',
    keyHint: 'L',
    name: 'Abyssal Eclipse',
    dmgText: '150 DMG',
    cooldown: 6.5,
    colorClass: 'from-purple-950 via-violet-600 to-indigo-400 border-violet-100/95 text-white'
  }
];

const ATHRAV_BUTTONS: AttackButtonDef[] = [
  {
    slot: 'combo',
    keyHint: 'Space',
    name: 'Solar Combo',
    dmgText: '40 DMG',
    cooldown: 0.45,
    colorClass: 'from-amber-700 to-yellow-600 border-amber-300/75 text-amber-50'
  },
  {
    slot: 'leap',
    keyHint: 'E',
    name: 'Meteor Leap',
    dmgText: '80 DMG',
    cooldown: 4.0,
    colorClass: 'from-orange-700 to-amber-500 border-yellow-200/80 text-white'
  },
  {
    slot: 'barrage',
    keyHint: 'F',
    name: 'Flame Barrage',
    dmgText: '60 DMG',
    cooldown: 5.5,
    colorClass: 'from-red-800 via-orange-600 to-amber-500 border-amber-200/80 text-white'
  },
  {
    slot: 'ultimate',
    keyHint: 'L',
    name: 'Lion Awakening',
    dmgText: '140 DMG',
    cooldown: 10.0,
    colorClass: 'from-amber-950 via-yellow-500 to-orange-400 border-yellow-100/95 text-stone-950'
  }
];

const KAVYA_BUTTONS: AttackButtonDef[] = [
  {
    slot: 'strike',
    keyHint: 'Space',
    name: 'Force Punch',
    dmgText: '40 DMG',
    cooldown: 0.4,
    colorClass: 'from-zinc-800 to-amber-700 border-amber-200/75 text-amber-50'
  },
  {
    slot: 'jackpot',
    keyHint: 'E',
    name: 'Jackpot',
    dmgText: '½ DMG (5s)',
    cooldown: 4.0,
    colorClass: 'from-cyan-900 via-teal-500 to-amber-300 border-cyan-200/90 text-stone-950'
  },
  {
    slot: 'realitybend',
    keyHint: 'F',
    name: 'Reality Bend',
    dmgText: '100 DMG',
    cooldown: 5.0,
    colorClass: 'from-zinc-950 via-amber-700 to-yellow-400 border-amber-200/90 text-amber-50'
  },
  {
    slot: 'fourthwall',
    keyHint: 'L',
    name: 'Fourth Wall',
    dmgText: '140 DMG',
    cooldown: 8.0,
    colorClass: 'from-stone-900 via-amber-500 to-yellow-200 border-yellow-100/95 text-stone-950'
  }
];

function getButtonsForSide(side: FighterSide, kartikVoid = false): AttackButtonDef[] {
  if (side === 'darkAngel') return DARK_ANGEL_BUTTONS;
  if (side === 'angel') return ANGEL_BUTTONS;
  if (side === 'mahoraga') return MAHORAGA_BUTTONS;
  if (side === 'krish') return KRISH_BUTTONS;
  if (side === 'dwz') return DWZ_BUTTONS;
  if (side === 'ocean') return OCEAN_BUTTONS;
  if (side === 'yuji') return YUJI_BUTTONS;
  if (side === 'kartik') return kartikVoid ? KARTIK_VOID_BUTTONS : KARTIK_NORMAL_BUTTONS;
  if (side === 'athrav') return ATHRAV_BUTTONS;
  if (side === 'kavya') return KAVYA_BUTTONS;
  return DEMON_BUTTONS;
}

interface FloatingDmg {
  id: number;
  target: 'left' | 'right';
  amount: number;
  displayText?: string;
  label: string;
  screenX: number;
  screenY: number;
  tilt: number;
  tier: 'small' | 'heavy' | 'crit' | 'block' | 'heal' | 'time' | 'parry' | 'guard' | 'counter' | 'dodge';
}

interface ComboState {
  count: number;
  total: number;
  key: number;
}

interface FightArenaProps {
  playerSide: FighterSide;
  cpuSide?: FighterSide;
  graphicsQuality?: GraphicsQuality;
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

interface TimeStopUiState {
  active: boolean;
  remaining: number;
  owner: 'left' | 'right' | null;
}

const INITIAL_TIMESTOP: TimeStopUiState = {
  active: false,
  remaining: 0,
  owner: null
};

export default function FightArena({
  playerSide,
  cpuSide: cpuSideProp,
  graphicsQuality = 'high',
  onBackToMenu,
  onOpenSetup
}: FightArenaProps) {
  const cpuSide: FighterSide = cpuSideProp ?? (playerSide === 'demon' ? 'angel' : 'demon');
  const leftMaxHp = getFighterMaxHp(playerSide);
  const rightMaxHp = getFighterMaxHp(cpuSide);
  const leftName = getFighterName(playerSide);
  const rightName = getFighterName(cpuSide);
  const leftPortrait = getFighterProfile(playerSide).portrait;
  const rightPortrait = getFighterProfile(cpuSide).portrait;

  const mountRef = useRef<HTMLDivElement | null>(null);
  const [leftHp, setLeftHp] = useState(leftMaxHp);
  const [rightHp, setRightHp] = useState(rightMaxHp);
  const [leftDisplayMaxHp, setLeftDisplayMaxHp] = useState(leftMaxHp);
  const [rightDisplayMaxHp, setRightDisplayMaxHp] = useState(rightMaxHp);
  const [leftGhostHp, setLeftGhostHp] = useState(leftMaxHp);
  const [rightGhostHp, setRightGhostHp] = useState(rightMaxHp);
  const [leftKartikVoid, setLeftKartikVoid] = useState(false);
  const [rightKartikVoid, setRightKartikVoid] = useState(false);
  const [leftSpirit, setLeftSpirit] = useState(100);
  const [rightSpirit, setRightSpirit] = useState(100);
  const [leftGuarding, setLeftGuarding] = useState(false);
  const [roundTimer, setRoundTimer] = useState(99);
  const [roundBanner, setRoundBanner] = useState<'READY' | 'FIGHT!' | 'TIME UP!' | null>('READY');
  const [leftBarShake, setLeftBarShake] = useState(0);
  const [rightBarShake, setRightBarShake] = useState(0);
  const [leftCombo, setLeftCombo] = useState<ComboState>({ count: 0, total: 0, key: 0 });
  const [rightCombo, setRightCombo] = useState<ComboState>({ count: 0, total: 0, key: 0 });
  const [koBanner, setKoBanner] = useState<'left' | 'right' | null>(null);
  const [clashBanner, setClashBanner] = useState(false);
  const [cooldowns, setCooldowns] = useState<Record<string, number>>({});
  const [dashCdUi, setDashCdUi] = useState(0);
  const [judgmentUi, setJudgmentUi] = useState<JudgmentUiState>(INITIAL_JUDGMENT);
  const [severanceUi, setSeveranceUi] = useState<SeveranceUiState>(INITIAL_SEVERANCE);
  const [timeStopUi, setTimeStopUi] = useState<TimeStopUiState>(INITIAL_TIMESTOP);
  const [leftStasisActive, setLeftStasisActive] = useState(false);
  const [battleLog, setBattleLog] = useState<string>(
    `${leftName} (${leftMaxHp} HP) vs ${rightName} (${rightMaxHp} HP) — Fight!`
  );
  const [winner, setWinner] = useState<'left' | 'right' | null>(null);
  const [floatingDmgs, setFloatingDmgs] = useState<FloatingDmg[]>([]);
  const [matchKey, setMatchKey] = useState(0);
  const [muted, setMuted] = useState(() => isAudioMuted());

  const toggleMute = () => {
    unlockAudio();
    setMuted((prev) => {
      const next = !prev;
      setAudioMuted(next);
      return next;
    });
  };

  const apiRef = useRef<{
    triggerAttack: (slot: string) => void;
    triggerDash: () => void;
    setGuard: (active: boolean) => void;
  }>({
    triggerAttack: () => {},
    triggerDash: () => {},
    setGuard: () => {}
  });

  const buttons = getButtonsForSide(playerSide, leftKartikVoid);

  useEffect(() => {
    setLeftHp(leftMaxHp);
    setRightHp(rightMaxHp);
    setLeftDisplayMaxHp(leftMaxHp);
    setRightDisplayMaxHp(rightMaxHp);
    setLeftGhostHp(leftMaxHp);
    setRightGhostHp(rightMaxHp);
    setLeftKartikVoid(false);
    setRightKartikVoid(false);
    setLeftSpirit(100);
    setRightSpirit(100);
    setLeftGuarding(false);
    setRoundTimer(99);
    setRoundBanner('READY');
    setLeftBarShake(0);
    setRightBarShake(0);
    setLeftCombo({ count: 0, total: 0, key: 0 });
    setRightCombo({ count: 0, total: 0, key: 0 });
    setKoBanner(null);
    setClashBanner(false);
    setWinner(null);
    setFloatingDmgs([]);
    setCooldowns({});
    setDashCdUi(0);
    setJudgmentUi(INITIAL_JUDGMENT);
    setSeveranceUi(INITIAL_SEVERANCE);
    setTimeStopUi(INITIAL_TIMESTOP);
    setLeftStasisActive(false);
    setBattleLog(`${leftName} (${leftMaxHp} HP) vs ${rightName} (${rightMaxHp} HP) — Get Ready!`);

    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x120d09);
    scene.fog = new THREE.FogExp2(0x16100b, 0.023);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    camera.position.set(0, 4.6, 13.6);

    const preset = GRAPHICS_PRESETS[graphicsQuality];
    const useShadows = preset.shadows && !isSoftwareGl;
    const usePostProcessing = preset.postProcessing && !isSoftwareGl;

    const renderer = new THREE.WebGLRenderer({
      antialias: preset.antialias && !isSoftwareGl,
      powerPreference: graphicsQuality === 'low' ? 'default' : 'high-performance'
    });
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, preset.maxPixelRatio)
    );
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = preset.envMap ? 1.1 : 1.24;
    renderer.shadowMap.enabled = useShadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    const anisotropy = Math.min(preset.anisotropy, renderer.capabilities.getMaxAnisotropy());

    // Procedural Studio Environment Reflection (skipped on Low for 4GB phones / weak iGPUs)
    let envTarget: THREE.WebGLRenderTarget | null = null;
    if (preset.envMap) {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envTarget.texture;
      pmremGenerator.dispose();
    }

    // AAA Post-Processing Pipeline (enabled on High; direct render on Low/Med for high FPS)
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    const gradePass = createCinematicGradePass();
    if (usePostProcessing) {
      try {
        composer = new EffectComposer(renderer);
        composer.addPass(new RenderPass(scene, camera));
        bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.3, 0.46, 0.98);
        composer.addPass(bloomPass);
        composer.addPass(gradePass);
        composer.addPass(new OutputPass());
      } catch {
        composer = null;
        bloomPass = null;
      }
    }

    // Cinematic Colosseum Lighting (slightly brighter hemi when envMap/rim lights are off on Low)
    const hemiLight = new THREE.HemisphereLight(
      0xffe9cf,
      0x1d1626,
      preset.envMap ? 0.88 : 1.18
    );
    scene.add(hemiLight);

    const baseDirIntensity = preset.rimLights ? 2.25 : 2.55;
    const dirLight = new THREE.DirectionalLight(0xfff0d6, baseDirIntensity);
    dirLight.position.set(5.5, 12.5, 7.2);
    dirLight.castShadow = useShadows;
    if (useShadows) {
      dirLight.shadow.mapSize.set(preset.shadowSize, preset.shadowSize);
      dirLight.shadow.camera.left = -12;
      dirLight.shadow.camera.right = 12;
      dirLight.shadow.camera.top = 12;
      dirLight.shadow.camera.bottom = -12;
      dirLight.shadow.camera.near = 1.0;
      dirLight.shadow.camera.far = 34;
      dirLight.shadow.bias = -0.0004;
      dirLight.shadow.normalBias = 0.025;
    }
    scene.add(dirLight);

    // Warm golden rim/back light carving fighter silhouette against dark rock spires
    let warmRimLight: THREE.DirectionalLight | null = null;
    let coolRimLight: THREE.DirectionalLight | null = null;
    if (preset.rimLights) {
      warmRimLight = new THREE.DirectionalLight(0xff9f45, 1.45);
      warmRimLight.position.set(-7.5, 5.2, -8.5);
      scene.add(warmRimLight);

      // Cool steel-blue counter rim light for dramatic AAA warm/cool figure separation
      coolRimLight = new THREE.DirectionalLight(0x6ea8ff, 1.15);
      coolRimLight.position.set(8.0, 4.5, -7.2);
      scene.add(coolRimLight);
    }

    // 3D Rocky Colosseum Arena (matches the Main Menu stage backdrop!)
    const rockyArena = createRockyArena(anisotropy);
    scene.add(rockyArena.group);

    // Pooled AAA 3D Combat VFX System (scaled by quality preset)
    const aaaFx = createAaaFxSystem(scene, { quality: graphicsQuality });
    const leftAnchor = aaaFx.createFighterAnchor(0xf59e0b);
    const rightAnchor = aaaFx.createFighterAnchor(0xf43f5e);

    const baseBgColor = new THREE.Color(0x120d09);
    const voidBgColor = new THREE.Color(0x04050d);
    const baseFogColor = new THREE.Color(0x16100b);
    const voidFogColor = new THREE.Color(0x050712);
    const applyArenaDarkness = (d: number) => {
      const clamped = Math.max(0, Math.min(1, d));
      (scene.background as THREE.Color).copy(baseBgColor).lerp(voidBgColor, clamped);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(baseFogColor).lerp(voidFogColor, clamped);
      }
      dirLight.intensity = THREE.MathUtils.lerp(baseDirIntensity, 0.55, clamped);
      if (warmRimLight) warmRimLight.intensity = THREE.MathUtils.lerp(1.45, 0.72, clamped);
      if (coolRimLight) coolRimLight.intensity = THREE.MathUtils.lerp(1.15, 0.95, clamped);
      rockyArena.setDarkness(clamped);
    };

    // AAA Character Material Enhancer + Dynamic Rim Lights + Spiraling Aura Motes
    const aaaCharSystem = createAaaCharacterSystem(scene, { quality: graphicsQuality });
    let leftAaaPresence: ReturnType<typeof aaaCharSystem.enhanceFighter> | null = null;
    let rightAaaPresence: ReturnType<typeof aaaCharSystem.enhanceFighter> | null = null;

    // Shared combat state (curLeftMaxHp / curRightMaxHp can scale down for Kartik's VOID 0.75× rule!)
    let curLeftMaxHp = leftMaxHp;
    let curRightMaxHp = rightMaxHp;
    let curLeftHp = leftMaxHp;
    let curRightHp = rightMaxHp;
    let leftVoidUsed = false;
    let rightVoidUsed = false;
    let leftJackpotShieldTimer = 0;
    let rightJackpotShieldTimer = 0;
    let leftSpiritVal = 100;
    let rightSpiritVal = 100;
    let leftGuardHeld = false;
    let rightGuardTimer = 0;
    let leftParryWindow = 0;
    let rightParryWindow = 0;
    let leftParryFlash = 0;
    let rightParryFlash = 0;
    let leftDashTimer = 0;
    let leftDashCd = 0;
    let leftDashDirX = 0;
    let leftDashDirZ = 0;
    let leftInvulnTimer = 0;
    let introTimer = 1.65;
    let introFightShown = false;
    let roundTimeLeft = 99;
    let lastShownRoundSec = 99;
    let isOver = false;
    let dmgId = 1;
    let hitCameraShake = 0;
    let hitStopTimer = 0;
    let zoomPunch = 0;
    let fovPunch = 0;
    let camTilt = 0;
    let chromaticPunch = 0;
    let screenFlash = 0;
    let screenFlashColor: [number, number, number] = [1.0, 0.94, 0.82];
    let koSlowMoTimer = 0;
    let koTargetSlot: 'left' | 'right' | null = null;
    let heartbeatTimer = 0;
    let leftComboResetTimer = 0;
    let rightComboResetTimer = 0;
    let leftGhostTimer = 0;
    let rightGhostTimer = 0;
    let timeStopRemaining = 0;
    let timeStopOwner: 'left' | 'right' | null = null;
    let timeStopUiSync = 0;
    let elapsedFightTime = 0;
    let hpSampleTimer = 0;
    const hpHistoryLeft: Array<{ t: number; hp: number }> = [{ t: 0, hp: leftMaxHp }];
    const hpHistoryRight: Array<{ t: number; hp: number }> = [{ t: 0, hp: rightMaxHp }];

    const sampleHpHistory = () => {
      hpHistoryLeft.push({ t: elapsedFightTime, hp: curLeftHp });
      hpHistoryRight.push({ t: elapsedFightTime, hp: curRightHp });
      const cutoff = elapsedFightTime - 2.6;
      while (hpHistoryLeft.length > 2 && hpHistoryLeft[0].t < cutoff) hpHistoryLeft.shift();
      while (hpHistoryRight.length > 2 && hpHistoryRight[0].t < cutoff) hpHistoryRight.shift();
    };

    const getHpOneSecondAgo = (slot: 'left' | 'right'): number => {
      const buf = slot === 'left' ? hpHistoryLeft : hpHistoryRight;
      if (buf.length === 0) return slot === 'left' ? curLeftHp : curRightHp;
      const targetT = elapsedFightTime - 1.0;
      let snap = buf[0].hp;
      for (let i = buf.length - 1; i >= 0; i--) {
        if (buf[i].t <= targetT) {
          snap = buf[i].hp;
          break;
        }
      }
      return snap;
    };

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

    const addStatusPopup = (
      target: 'left' | 'right',
      displayText: string,
      label: string,
      worldPos: THREE.Vector3,
      tier: 'block' | 'heal' | 'time' | 'parry' | 'guard' | 'counter' | 'dodge'
    ) => {
      const id = dmgId++;
      const pos = projectToScreen(worldPos);
      setFloatingDmgs((prev) => [
        ...prev.slice(-6),
        { id, target, amount: 0, displayText, label, screenX: pos.x, screenY: pos.y, tilt: tier === 'counter' ? -6 : tier === 'parry' ? 4 : 0, tier }
      ]);
      window.setTimeout(() => {
        setFloatingDmgs((prev) => prev.filter((d) => d.id !== id));
      }, 1050);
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
      isStasisActive?: () => boolean;
      setTimeStopVisual?: (active: boolean, remaining: number) => void;
      triggerTimeResumeBurst?: () => void;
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
      rockyArena,
      aaaFx,
      aaaCharSystem,
      ...(envTarget ? [envTarget] : []),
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
      playerCd['tsunami'] = 8.5;
      playerCd['fuga'] = 8.0;
      playerCd['ultimate'] = 10.0;
      playerCd['fourthwall'] = 8.0;
      aiCd['eyes'] = 8.0;
      aiCd['lightning'] = 8.0;
      aiCd['summon'] = 8.0;
      aiCd['breath'] = 8.0;
      aiCd['tsunami'] = 8.5;
      aiCd['fuga'] = 8.0;
      aiCd['ultimate'] = 10.0;
      aiCd['fourthwall'] = 8.0;

      const mid = new THREE.Vector3()
        .addVectors(leftFighter.root.position, rightFighter.root.position)
        .multiplyScalar(0.5);
      mid.y = 1.9;
      hitBurstMesh.visible = true;
      hitBurstMesh.position.copy(mid);
      hitBurstMat.color.setHex(0xffffff);
      hitCameraShake = 0.55;
      zoomPunch = 2.0;
      fovPunch = -6.0;
      chromaticPunch = 0.022;
      screenFlash = 0.48;
      screenFlashColor = [1.0, 0.96, 0.88];
      aaaFx.spawnShockwave(new THREE.Vector3(mid.x, 0.12, mid.z), 0xffffff, 0.6, 8.5, 0.55, true, 0.95);
      aaaFx.spawnImpactFlare(mid, 0xffe4a0, 4.2, 0.35);
      aaaFx.spawnHitSparks(mid, new THREE.Vector3(0, 1, 0), 40, 0xfff0c0, 15.0);
      aaaFx.spawnStoneDebris(new THREE.Vector3(mid.x, 0.15, mid.z), 16, 8.0);
      playKoBoom();

      setClashBanner(true);
      setBattleLog('DOMAIN CLASH! Both Domains cancelled out — ZERO DAMAGE!');
      window.setTimeout(() => setClashBanner(false), 1200);
    };

    const endMatchByKO = (winSlot: 'left' | 'right', reasonText?: string) => {
      if (isOver) return;
      isOver = true;
      if (timeStopRemaining > 0 && timeStopOwner) {
        const tsOwnerFighter = timeStopOwner === 'left' ? leftFighter : rightFighter;
        tsOwnerFighter.setTimeStopVisual?.(false, 0);
        timeStopRemaining = 0;
        timeStopOwner = null;
        setTimeStopUi(INITIAL_TIMESTOP);
      }
      koTargetSlot = winSlot === 'left' ? 'right' : 'left';
      koSlowMoTimer = 1.65;
      screenFlash = 0.55;
      screenFlashColor = [1.0, 0.82, 0.62];
      chromaticPunch = 0.026;
      fovPunch = -8.0;
      if (winSlot === 'right') leftFighter.setDefeated(true);
      else rightFighter.setDefeated(true);
      setKoBanner(koTargetSlot);
      if (reasonText) setBattleLog(reasonText);
      playKoBoom();
      stopBattleMusic();
      window.setTimeout(() => {
        setKoBanner(null);
        setWinner(winSlot);
      }, 1550);
    };

    const applyDamage = (
      attackerSlot: 'left' | 'right',
      exactDamage: number,
      label: string,
      knockbackForce = 4.5,
      unblockable = false,
      lightTick = false
    ) => {
      if (isOver || introTimer > 0) return;
      const attacker = attackerSlot === 'left' ? leftFighter : rightFighter;
      const victim = attackerSlot === 'left' ? rightFighter : leftFighter;
      const targetSlot: 'left' | 'right' = attackerSlot === 'left' ? 'right' : 'left';

      const dx = victim.root.position.x - attacker.root.position.x;
      const dz = victim.root.position.z - attacker.root.position.z;
      const dLen = Math.hypot(dx, dz) || 1;
      const dirX = dx / dLen;
      const dirZ = dz / dLen;
      const hitPoint = new THREE.Vector3(victim.root.position.x, 1.75, victim.root.position.z);
      const hitDir = new THREE.Vector3(dirX, 0.35, dirZ);

      // 1. Dash i-frame evade check (Player only)
      if (targetSlot === 'left' && leftInvulnTimer > 0) {
        leftSpiritVal = Math.min(100, leftSpiritVal + 18);
        aaaFx.spawnHitSparks(hitPoint, hitDir, 14, 0xfbbf24, 9.0);
        addStatusPopup(
          'left',
          'DODGE!',
          'EVADED',
          new THREE.Vector3(victim.root.position.x, 3.45, victim.root.position.z),
          'dodge'
        );
        setBattleLog(`${victim.name} dodged ${label}!`);
        return;
      }

      // 2. DWZ Stasis nullifies all incoming damage
      if (victim.isStasisActive?.()) {
        aaaFx.spawnShockwave(new THREE.Vector3(victim.root.position.x, 0.14, victim.root.position.z), 0xfbbf24, 0.4, 2.8, 0.3, true, 0.75);
        addStatusPopup(
          targetSlot,
          'BLOCKED',
          'STASIS',
          new THREE.Vector3(victim.root.position.x, 3.45, victim.root.position.z),
          'block'
        );
        setBattleLog(`${victim.name}'s STASIS nullified ${label}!`);
        return;
      }

      // 3. Domain invulnerability
      if (victim.isInDomain()) {
        setBattleLog(`${victim.name} is INVULNERABLE inside Domain!`);
        return;
      }

      // 4. PERFECT PARRY (tap Guard [Q] right before impact!)
      const targetFrozen = timeStopRemaining > 0 && timeStopOwner !== targetSlot;
      const parryWin = targetSlot === 'left' ? leftParryWindow : rightParryWindow;
      const isGuarding =
        !targetFrozen &&
        !victim.isBusy() &&
        (targetSlot === 'left' ? leftGuardHeld : rightGuardTimer > 0);
      const superMove = unblockable || exactDamage >= 100;

      if (!targetFrozen && !superMove && parryWin > 0) {
        if (targetSlot === 'left') {
          leftParryFlash = 1.0;
          leftParryWindow = 0;
          leftSpiritVal = Math.min(100, leftSpiritVal + 30);
        } else {
          rightParryFlash = 1.0;
          rightParryWindow = 0;
          rightSpiritVal = Math.min(100, rightSpiritVal + 30);
        }
        hitStopTimer = Math.max(hitStopTimer, 0.16);
        zoomPunch = Math.max(zoomPunch, 1.45);
        fovPunch = -4.5;
        camTilt = (targetSlot === 'left' ? -1 : 1) * 0.045;
        chromaticPunch = 0.015;
        screenFlash = 0.32;
        screenFlashColor = [1.0, 0.96, 0.72];
        hitCameraShake = Math.max(hitCameraShake, 0.3);
        attacker.flashHit(-dirX * 8.5, -dirZ * 8.5);
        aaaFx.spawnImpactFlare(hitPoint, 0xffe488, 3.4, 0.28);
        aaaFx.spawnHitSparks(hitPoint, new THREE.Vector3(-dirX, 0.5, -dirZ), 36, 0xffe066, 14.5);
        aaaFx.spawnShockwave(new THREE.Vector3(victim.root.position.x, 0.15, victim.root.position.z), 0xffd54f, 0.4, 5.2, 0.38, true, 0.95);
        playParryClang();
        addStatusPopup(
          targetSlot,
          'PARRY!',
          'PERFECT GUARD',
          new THREE.Vector3(victim.root.position.x, 3.55, victim.root.position.z),
          'parry'
        );
        setBattleLog(`${victim.name} PERFECT PARRIED ${attacker.name}'s ${label}!`);
        return;
      }

      // 5. STANDARD GUARD (blocks only normal attacks; Super moves pierce and break Guard!)
      let finalDamage = exactDamage;
      let guarded = false;
      let guardPierced = false;
      if (isGuarding && superMove) {
        guardPierced = true;
        if (targetSlot === 'left') {
          leftGuardHeld = false;
          setLeftGuarding(false);
          leftSpiritVal = Math.max(0, leftSpiritVal - 22);
        } else {
          rightGuardTimer = 0;
          rightSpiritVal = Math.max(0, rightSpiritVal - 22);
        }
        playBlockBreak();
        aaaFx.spawnShockwave(new THREE.Vector3(victim.root.position.x, 0.16, victim.root.position.z), 0xf97316, 0.45, 4.4, 0.34, true, 0.88);
        addStatusPopup(
          targetSlot,
          'PIERCED!',
          'GUARD BROKEN',
          new THREE.Vector3(victim.root.position.x, 4.1, victim.root.position.z),
          'counter'
        );
      } else if (isGuarding && exactDamage < 140) {
        const spiritCur = targetSlot === 'left' ? leftSpiritVal : rightSpiritVal;
        if (spiritCur >= 12) {
          guarded = true;
          finalDamage = Math.max(1, Math.round(exactDamage * 0.25));
          const drain = Math.min(spiritCur, 14 + exactDamage * 0.28);
          if (targetSlot === 'left') leftSpiritVal = Math.max(0, leftSpiritVal - drain);
          else rightSpiritVal = Math.max(0, rightSpiritVal - drain);

          const broken = (targetSlot === 'left' ? leftSpiritVal : rightSpiritVal) <= 0.5;
          if (broken) {
            if (targetSlot === 'left') {
              leftGuardHeld = false;
              setLeftGuarding(false);
            } else rightGuardTimer = 0;
            playBlockBreak();
            hitStopTimer = Math.max(hitStopTimer, 0.16);
            chromaticPunch = 0.014;
            aaaFx.spawnHitSparks(hitPoint, hitDir, 32, 0x38bdf8, 12.0);
            aaaFx.spawnShockwave(new THREE.Vector3(victim.root.position.x, 0.16, victim.root.position.z), 0x7dd3fc, 0.5, 4.4, 0.35, true, 0.9);
            addStatusPopup(
              targetSlot,
              'BREAK!',
              'GUARD SHATTERED',
              new THREE.Vector3(victim.root.position.x, 3.5, victim.root.position.z),
              'counter'
            );
          } else {
            playGuardThud();
            hitStopTimer = Math.max(hitStopTimer, 0.055);
            aaaFx.spawnHitSparks(hitPoint, hitDir, 16, 0x7dd3fc, 8.5);
            addStatusPopup(
              targetSlot,
              `${finalDamage}`,
              'GUARDED',
              new THREE.Vector3(victim.root.position.x, 3.4, victim.root.position.z),
              'guard'
            );
          }
        }
      }

      // 5.5. Kavya Jackpot Shield — incoming damage is halved (50% reduction) for 5s!
      const targetShield =
        targetSlot === 'left' ? leftJackpotShieldTimer : rightJackpotShieldTimer;
      if (targetShield > 0 && finalDamage > 0) {
        finalDamage = Math.max(1, Math.round(finalDamage * 0.5));
        addStatusPopup(
          targetSlot,
          '½ DMG',
          'JACKPOT SHIELD',
          new THREE.Vector3(victim.root.position.x, 3.85, victim.root.position.z),
          'block'
        );
      }

      // 6. COUNTER HIT (hitting opponent mid-attack!)
      const isCounter = !guarded && !targetFrozen && victim.isBusy() && !victim.isInDomain();
      const isCrit = exactDamage >= 140;
      const isHeavy = exactDamage >= 80;

      if (!guarded) {
        if (!lightTick) {
          hitStopTimer = Math.max(hitStopTimer, isCrit ? 0.22 : isCounter ? 0.12 : isHeavy ? 0.095 : 0.065);
          zoomPunch = Math.max(zoomPunch, isCrit ? 2.1 : isCounter ? 1.5 : isHeavy ? 1.2 : 0.7);
          fovPunch = Math.min(fovPunch, isCrit ? -6.5 : isCounter ? -4.0 : isHeavy ? -2.8 : -1.2);
          hitCameraShake = Math.max(hitCameraShake, isCrit ? 0.48 : isCounter ? 0.34 : isHeavy ? 0.26 : 0.15);
          chromaticPunch = Math.max(chromaticPunch, isCrit ? 0.022 : isCounter ? 0.012 : isHeavy ? 0.008 : 0.003);
          if (isCrit || isCounter) {
            camTilt = (attackerSlot === 'left' ? 1 : -1) * (isCrit ? 0.052 : 0.032);
            screenFlash = Math.max(screenFlash, isCrit ? 0.38 : 0.18);
            screenFlashColor = isCrit ? [1.0, 0.75, 0.45] : [1.0, 0.32, 0.28];
          }
        } else {
          hitCameraShake = Math.max(hitCameraShake, 0.12);
        }
        playHitImpact(exactDamage, isCrit);
        if (isCounter) {
          playCounterImpact();
          if (attackerSlot === 'left') leftSpiritVal = Math.min(100, leftSpiritVal + 20);
          else rightSpiritVal = Math.min(100, rightSpiritVal + 20);
        }
        // Gain modest spirit on landing/taking hits
        if (attackerSlot === 'left') leftSpiritVal = Math.min(100, leftSpiritVal + 6);
        else rightSpiritVal = Math.min(100, rightSpiritVal + 6);
      }

      const kbMult = guarded ? 0.45 : isCounter ? 1.35 : 1.0;
      const kbX = dirX * knockbackForce * kbMult;
      const kbZ = dirZ * knockbackForce * kbMult;

      // 3D Impact VFX Burst (directional sparks, impact flare, ground shockwave, dust & rock chips)
      hitBurstMesh.visible = true;
      hitBurstMesh.position.copy(hitPoint);
      hitBurstMesh.rotation.set(Math.random() * 1.4, Math.random() * 1.4, Math.random() * 3.14);
      hitBurstMat.color.setHex(guarded ? 0x7dd3fc : isCrit ? 0xff4520 : isCounter ? 0xff2a55 : isHeavy ? 0xff9a2e : 0xffffff);
      hitBurstLife = 1.0;

      if (!guarded) {
        const sparkColor = isCrit ? 0xff5a1f : isCounter ? 0xff2e55 : isHeavy ? 0xffb347 : 0xfff0cc;
        aaaFx.spawnHitSparks(hitPoint, hitDir, isCrit ? 42 : isHeavy ? 26 : 16, sparkColor, isCrit ? 15.0 : 11.5);
        aaaFx.spawnImpactFlare(hitPoint, sparkColor, isCrit ? 3.8 : isHeavy ? 2.4 : 1.5, isCrit ? 0.28 : 0.18);
        if (isHeavy || isCrit || isCounter) {
          aaaFx.spawnShockwave(new THREE.Vector3(victim.root.position.x, 0.1, victim.root.position.z), sparkColor, 0.45, isCrit ? 6.8 : 4.2, 0.36, true, 0.88);
          aaaFx.spawnDustBurst(new THREE.Vector3(victim.root.position.x, 0.12, victim.root.position.z), isCrit ? 14 : 8, isCrit ? 6.2 : 4.2);
          aaaFx.spawnStoneDebris(new THREE.Vector3(victim.root.position.x, 0.12, victim.root.position.z), isCrit ? 16 : 7, isCrit ? 8.8 : 6.0);
        }
      }

      victim.flashHit(kbX, kbZ);
      if (!guarded) {
        addDmgPopup(
          targetSlot,
          finalDamage,
          isCounter ? `COUNTER · ${label}` : label,
          new THREE.Vector3(victim.root.position.x, 3.45, victim.root.position.z)
        );
        if (isCounter) {
          addStatusPopup(
            targetSlot,
            'COUNTER!',
            'HIGH STAGGER',
            new THREE.Vector3(victim.root.position.x, 4.15, victim.root.position.z),
            'counter'
          );
        }
      }

      if (targetSlot === 'right') {
        curRightHp = Math.max(0, curRightHp - finalDamage);
        setRightHp(curRightHp);
        rightGhostTimer = 0.28;
        setRightBarShake((k) => k + 1);
        leftComboResetTimer = 2.1;
        setLeftCombo((c) => ({ count: c.count + 1, total: c.total + finalDamage, key: c.key + 1 }));
      } else {
        curLeftHp = Math.max(0, curLeftHp - finalDamage);
        setLeftHp(curLeftHp);
        leftGhostTimer = 0.28;
        setLeftBarShake((k) => k + 1);
        rightComboResetTimer = 2.1;
        setRightCombo((c) => ({ count: c.count + 1, total: c.total + finalDamage, key: c.key + 1 }));
      }

      setBattleLog(
        guarded
          ? `${victim.name} guarded ${label} (-${finalDamage} DMG)`
          : guardPierced
            ? `${attacker.name}'s ${label} BROKE ${victim.name}'s guard for ${finalDamage} DMG!`
            : `${attacker.name} hit ${victim.name} with ${label} for ${finalDamage} DMG${isCounter ? ' [COUNTER!]' : ''}!`
      );

      if (curLeftHp <= 0 || curRightHp <= 0) {
        endMatchByKO(curRightHp <= 0 ? 'left' : 'right');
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
                applyDamage(slotId, 80, 'Ground Slam', 8.8, true);
              }
            } else if (kind === 'roar') {
              if (isInFrontCone(dPos, dYaw, oPos, 6.2, 0.22)) {
                applyDamage(slotId, 60, 'Hellfire Roar', 6.8, true);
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
                applyDamage(slotId, 10, 'Domain Cleave', 1.4, true, true);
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
                applyDamage(slotId, 80, 'Ground Slam', 9.0, true);
              }
            } else if (kind === 'adapt') {
              if (Math.hypot(oPos.x - mPos.x, oPos.z - mPos.z) <= 6.6) {
                applyDamage(slotId, 60, 'Wheel Adapt', 7.0, true);
              }
            } else if (kind === 'severanceSword') {
              spawnSukunaSlash(oPos, (index ?? 0) % 2 === 0 ? 0x7ef2ff : 0xffd257);
              applyDamage(slotId, 10, 'Phantom Blade', 1.5, true, true);
            } else if (kind === 'severanceClimax') {
              spawnSukunaSlash(oPos, 0xffffff);
              spawnSukunaSlash(oPos, 0x7ef2ff);
              applyDamage(slotId, 60, 'World Bisection', 11.5, true);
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
                applyDamage(slotId, 80, 'Dragon Spike', 8.8, true);
              }
            } else if (kind === 'claw') {
              if (isInFrontCone(kPos, kYaw, oPos, 5.28, 0.24)) {
                applyDamage(slotId, 60, 'Dragon Claw', 7.2, true);
              }
            } else if (kind === 'breathTick') {
              if (worldPos) spawnSukunaSlash(worldPos, 0xffb830);
              applyDamage(slotId, 10, 'Rage Breath', 1.4, true, true);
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

      if (side === 'dwz') {
        let opponentRef: FighterInstance | null = null;
        const dwz = createDwzFighter({
          scene,
          anisotropy,
          arenaRadius: 8.2,
          onImpact: (kind) => {
            if (isOver || !opponentRef) return;
            if (kind === 'slash') {
              const dPos = dwz.root.position;
              const dYaw = dwz.root.rotation.y;
              const oPos = opponentRef.root.position;
              if (isInFrontCone(dPos, dYaw, oPos, 3.8, 0.24)) {
                applyDamage(slotId, 40, 'Chrono Slash', 5.0);
              }
            }
          },
          onTriggerStasis: () => {
            if (isOver) return;
            addStatusPopup(
              slotId,
              'STASIS',
              'NULLIFY 2s',
              new THREE.Vector3(dwz.root.position.x, 3.45, dwz.root.position.z),
              'block'
            );
            setBattleLog(`${name} raised STASIS — Nullifying all incoming damage!`);
          },
          onTriggerReverse: () => {
            if (isOver) return;
            const curHp = slotId === 'left' ? curLeftHp : curRightHp;
            const snapHp = getHpOneSecondAgo(slotId);
            const restoredHp = Math.min(DWZ_MAX_HP, Math.max(curHp, snapHp));
            const healed = restoredHp - curHp;
            if (slotId === 'left') {
              curLeftHp = restoredHp;
              setLeftHp(restoredHp);
              setLeftGhostHp(restoredHp);
              leftGhostTimer = 0;
            } else {
              curRightHp = restoredHp;
              setRightHp(restoredHp);
              setRightGhostHp(restoredHp);
              rightGhostTimer = 0;
            }
            addStatusPopup(
              slotId,
              healed > 0 ? `+${healed}` : '0',
              'REWIND 1s',
              new THREE.Vector3(dwz.root.position.x, 3.45, dwz.root.position.z),
              'heal'
            );
            setBattleLog(
              healed > 0
                ? `${name} rewound time 1s — Restored ${healed} HP!`
                : `${name} rewound time 1s — Already at peak HP!`
            );
          },
          onTriggerTimeStop: () => {
            if (isOver || !opponentRef) return;
            opponentRef.cancelDomain();
            timeStopRemaining = 3.0;
            timeStopOwner = slotId;
            timeStopUiSync = 0;
            dwz.setTimeStopVisual(true, 3.0);
            setTimeStopUi({ active: true, remaining: 3.0, owner: slotId });
            addStatusPopup(
              slotId,
              'TIME STOP',
              '3.0s FREEZE',
              new THREE.Vector3(dwz.root.position.x, 3.55, dwz.root.position.z),
              'time'
            );
            hitCameraShake = Math.max(hitCameraShake, 0.36);
            zoomPunch = Math.max(zoomPunch, 1.4);
            playKoBoom();
            setBattleLog(`TIME STOP! ${opponentRef.name} frozen — ${name} can only Chrono Slash for 3.0s!`);
          }
        });
        dwz.setPosition(startX, 0, startYaw);

        return {
          slotId,
          side,
          name,
          root: dwz.root,
          // Time Stop strictly overrides & cancels opponent domains instead of clashing
          isInDomain: () => false,
          isBusy: () => dwz.getState() !== 'idle',
          isStasisActive: () => dwz.isStasisActive(),
          setTimeStopVisual: (active, remaining) => dwz.setTimeStopVisual(active, remaining),
          triggerTimeResumeBurst: () => dwz.triggerTimeResumeBurst(),
          cancelDomain: () => {
            dwz.triggerState('idle');
          },
          flashHit: (kbX, kbZ) => dwz.flashHit(kbX, kbZ),
          setDefeated: (dead) => dwz.setDefeated(dead),
          triggerAction: (slot, opp) => {
            opponentRef = opp;
            if (timeStopRemaining > 0 && timeStopOwner === slotId && slot !== 'slash') return;
            dwz.triggerState(slot as DwzSlot);
          },
          update: (rawDt, _realDt, t, opp, input) => {
            opponentRef = opp;
            dwz.update(rawDt, t, camera, {
              forward: input.forward,
              backward: 0,
              left: 0,
              right: input.right,
              run: input.run
            });
            return {
              bloomCapFactor: timeStopRemaining > 0 ? 0.85 : 1.0,
              novaBoost: dwz.isStasisActive() ? 0.14 : 0,
              shake: 0
            };
          },
          dispose: () => {
            dwz.dispose();
          }
        };
      }

      if (side === 'ocean') {
        let opponentRef: FighterInstance | null = null;
        const ocean = createOceanFighter({
          scene,
          anisotropy,
          arenaRadius: 8.2,
          onImpact: (kind, worldPos) => {
            if (isOver || !opponentRef) return;
            const mPos = ocean.root.position;
            const mYaw = ocean.root.rotation.y;
            const oPos = opponentRef.root.position;

            if (kind === 'slash') {
              if (isInFrontCone(mPos, mYaw, oPos, 6.5, 0.26)) {
                applyDamage(slotId, 40, 'Tidal Slash', 5.4);
              }
            } else if (kind === 'snakes') {
              if (isInFrontCone(mPos, mYaw, oPos, 6.0, 0.24)) {
                applyDamage(slotId, 65, 'Sea Snakes', 7.2, true);
              }
            } else if (kind === 'shark') {
              const distToBite = Math.hypot(oPos.x - worldPos.x, oPos.z - worldPos.z);
              if (distToBite <= 4.2) {
                applyDamage(slotId, 85, 'Shark Bite', 9.2, true);
              }
            } else if (kind === 'tsunami') {
              if (isInFrontCone(mPos, mYaw, oPos, 9.5, 0.15)) {
                applyDamage(slotId, 130, 'Tsunami', 12.0, true);
              }
            }
          }
        });
        ocean.setPosition(startX, 0, startYaw);

        return {
          slotId,
          side,
          name,
          root: ocean.root,
          isInDomain: () => ocean.getState() === 'tsunami',
          isBusy: () => ocean.getState() !== 'idle',
          cancelDomain: () => {
            ocean.triggerState('idle');
          },
          flashHit: (kbX, kbZ) => ocean.flashHit(kbX, kbZ),
          setDefeated: (dead) => ocean.setDefeated(dead),
          triggerAction: (slot, opp) => {
            opponentRef = opp;
            if (slot === 'tsunami' && opp.isInDomain()) {
              triggerDomainClash();
              return;
            }
            ocean.triggerState(slot as OceanSlot, opp.root.position);
          },
          update: (rawDt, _realDt, t, opp, input) => {
            opponentRef = opp;
            ocean.update(rawDt, t, camera, {
              forward: input.forward,
              backward: 0,
              left: 0,
              right: input.right,
              run: input.run
            }, opp.root.position);
            return {
              bloomCapFactor: ocean.getState() === 'tsunami' ? 0.88 : 1.0,
              novaBoost: ocean.getState() === 'tsunami' ? 0.2 : 0,
              shake: 0
            };
          },
          dispose: () => {
            ocean.dispose();
          }
        };
      }

      if (side === 'yuji') {
        let opponentRef: FighterInstance | null = null;
        const yuji = createYujiFighter({
          scene,
          anisotropy,
          arenaRadius: 10.6,
          onImpact: (kind, worldPos) => {
            if (isOver || !opponentRef) return;
            const mPos = yuji.root.position;
            const mYaw = yuji.root.rotation.y;
            const oPos = opponentRef.root.position;

            if (kind === 'punch') {
              if (isInFrontCone(mPos, mYaw, oPos, 4.4, 0.25)) {
                applyDamage(slotId, 45, 'Black Flash', 6.4);
                hitCameraShake = Math.max(hitCameraShake, 0.34);
                zoomPunch = Math.max(zoomPunch, 1.1);
              }
            } else if (kind === 'dismantle') {
              if (isInFrontCone(mPos, mYaw, oPos, 9.5, 0.28)) {
                applyDamage(slotId, 65, 'Dismantle', 7.2, true);
                spawnSukunaSlash(oPos, 0xff1144);
                hitCameraShake = Math.max(hitCameraShake, 0.26);
              }
            } else if (kind === 'cleave') {
              const distToCleave = Math.hypot(oPos.x - worldPos.x, oPos.z - worldPos.z);
              if (distToCleave <= 4.4 || isInFrontCone(mPos, mYaw, oPos, 5.4, 0.2)) {
                applyDamage(slotId, 85, 'Cleave', 9.6, true);
                for (let s = 0; s < 3; s++) spawnSukunaSlash(oPos, 0xff003c);
                hitCameraShake = Math.max(hitCameraShake, 0.42);
              }
            } else if (kind === 'fuga') {
              const distToBlast = Math.hypot(oPos.x - worldPos.x, oPos.z - worldPos.z);
              if (distToBlast <= 6.2 || isInFrontCone(mPos, mYaw, oPos, 11.2, 0.12)) {
                applyDamage(slotId, 140, 'Fuga — Open', 13.5, true);
                hitCameraShake = Math.max(hitCameraShake, 0.6);
                zoomPunch = Math.max(zoomPunch, 1.8);
              }
            }
          }
        });
        yuji.setPosition(startX, 0, startYaw);

        return {
          slotId,
          side,
          name,
          root: yuji.root,
          isInDomain: () => yuji.getState() === 'fuga',
          isBusy: () => yuji.getState() !== 'idle',
          cancelDomain: () => {
            yuji.triggerState('idle');
          },
          flashHit: (kbX, kbZ) => yuji.flashHit(kbX, kbZ),
          setDefeated: (dead) => yuji.setDefeated(dead),
          triggerAction: (slot, opp) => {
            opponentRef = opp;
            if (slot === 'fuga' && opp.isInDomain()) {
              triggerDomainClash();
              return;
            }
            const dx = opp.root.position.x - yuji.root.position.x;
            const dz = opp.root.position.z - yuji.root.position.z;
            if (Math.hypot(dx, dz) > 0.05) {
              yuji.root.rotation.y = Math.atan2(dx, dz);
            }
            yuji.triggerState(slot as YujiSlot);
          },
          update: (rawDt, _realDt, t, opp, input) => {
            opponentRef = opp;
            yuji.update(rawDt, t, camera, {
              forward: input.forward,
              backward: 0,
              left: 0,
              right: input.right,
              run: input.run
            });
            return {
              bloomCapFactor: yuji.getState() === 'fuga' ? 0.86 : 1.0,
              novaBoost: yuji.getState() === 'fuga' ? 0.22 : 0,
              shake: 0
            };
          },
          dispose: () => {
            yuji.dispose();
          }
        };
      }

      if (side === 'kartik') {
        let opponentRef: FighterInstance | null = null;
        const kartik = createKartikFighter({
          scene,
          anisotropy,
          arenaRadius: 10.6,
          scale: 0.88,
          allowRevert: false,
          onVoidChange: (active) => {
            if (!active) return;
            if (slotId === 'left') {
              if (leftVoidUsed) return;
              leftVoidUsed = true;
              const newMax = Math.max(1, Math.round(curLeftMaxHp * 0.75));
              const newHp = Math.max(1, Math.round(curLeftHp * 0.75));
              curLeftMaxHp = newMax;
              curLeftHp = Math.min(newMax, newHp);
              setLeftDisplayMaxHp(newMax);
              setLeftHp(curLeftHp);
              setLeftGhostHp(curLeftHp);
              setLeftKartikVoid(true);
              leftAaaPresence?.setAccentColor(0x9c55ff, 0xf4f6ff);
              hpHistoryLeft.length = 0;
              hpHistoryLeft.push({ t: elapsedFightTime, hp: curLeftHp });
            } else {
              if (rightVoidUsed) return;
              rightVoidUsed = true;
              const newMax = Math.max(1, Math.round(curRightMaxHp * 0.75));
              const newHp = Math.max(1, Math.round(curRightHp * 0.75));
              curRightMaxHp = newMax;
              curRightHp = Math.min(newMax, newHp);
              setRightDisplayMaxHp(newMax);
              setRightHp(curRightHp);
              setRightGhostHp(curRightHp);
              setRightKartikVoid(true);
              rightAaaPresence?.setAccentColor(0x9c55ff, 0xf4f6ff);
              hpHistoryRight.length = 0;
              hpHistoryRight.push({ t: elapsedFightTime, hp: curRightHp });
            }

            hitStopTimer = Math.max(hitStopTimer, 0.14);
            hitCameraShake = Math.max(hitCameraShake, 0.52);
            zoomPunch = Math.max(zoomPunch, 1.8);
            fovPunch = Math.max(fovPunch, 7.5);
            chromaticPunch = Math.max(chromaticPunch, 0.018);
            screenFlash = Math.max(screenFlash, 0.28);
            screenFlashColor = [0.65, 0.4, 1.0];

            const finalHp = slotId === 'left' ? curLeftHp : curRightHp;
            const finalMax = slotId === 'left' ? curLeftMaxHp : curRightMaxHp;
            addStatusPopup(
              slotId,
              'VOID ×1.5',
              `HP ${finalHp}/${finalMax}`,
              new THREE.Vector3(kartik.root.position.x, 3.85, kartik.root.position.z),
              'time'
            );
            setBattleLog(
              `${name} awakened VOID! DMG ×1.5 · HP scaled to ${finalHp}/${finalMax} (0.75×)`
            );
          },
          onImpact: (kind, worldPos, isVoid) => {
            if (isOver || !opponentRef || kind === 'voidAwaken') return;
            const mPos = kartik.root.position;
            const mYaw = kartik.root.rotation.y;
            const oPos = opponentRef.root.position;

            if (kind === 'blitz') {
              if (isInFrontCone(mPos, mYaw, oPos, 5.2, 0.15)) {
                const dmg = isVoid ? 60 : 40; // 40 × 1.5 = 60
                applyDamage(slotId, dmg, isVoid ? 'Void Rend' : 'Solar Blitz', isVoid ? 8.8 : 6.4);
                hitCameraShake = Math.max(hitCameraShake, isVoid ? 0.36 : 0.24);
              }
            } else if (kind === 'beam') {
              if (isInFrontCone(mPos, mYaw, oPos, 11.4, 0.2)) {
                const dmg = isVoid ? 90 : 60; // 60 × 1.5 = 90
                applyDamage(slotId, dmg, isVoid ? 'Oblivion Maw' : 'Helios Beam', isVoid ? 11.2 : 8.4, true);
                hitCameraShake = Math.max(hitCameraShake, isVoid ? 0.46 : 0.32);
              }
            } else if (kind === 'dome') {
              const dist = Math.hypot(oPos.x - worldPos.x, oPos.z - worldPos.z);
              if (dist <= 6.8) {
                const dmg = isVoid ? 150 : 100; // 100 × 1.5 = 150
                applyDamage(slotId, dmg, isVoid ? 'Abyssal Eclipse' : 'Supernova', isVoid ? 13.5 : 10.2, true);
                hitCameraShake = Math.max(hitCameraShake, isVoid ? 0.58 : 0.44);
                zoomPunch = Math.max(zoomPunch, isVoid ? 1.8 : 1.3);
              }
            }
          }
        });
        kartik.setPosition(startX, 0, startYaw);

        return {
          slotId,
          side,
          name,
          root: kartik.root,
          isInDomain: () => kartik.isTransforming(),
          isBusy: () => kartik.isBusy(),
          cancelDomain: () => {
            if (!kartik.isTransforming()) kartik.triggerAction('idle');
          },
          flashHit: (kbX, kbZ) => kartik.flashHit(kbX, kbZ),
          setDefeated: (dead) => kartik.setDefeated(dead),
          triggerAction: (slot, opp) => {
            opponentRef = opp;
            if (slot === 'void' && (slotId === 'left' ? leftVoidUsed : rightVoidUsed)) {
              return;
            }
            const dx = opp.root.position.x - kartik.root.position.x;
            const dz = opp.root.position.z - kartik.root.position.z;
            if (Math.hypot(dx, dz) > 0.05) {
              kartik.root.rotation.y = Math.atan2(dx, dz);
            }
            kartik.triggerAction(slot as KartikAction);
          },
          update: (rawDt, _realDt, t, opp, input) => {
            opponentRef = opp;
            const out = kartik.update(rawDt, t, camera, {
              forward: input.forward,
              right: input.right,
              run: input.run
            });
            return {
              bloomCapFactor: out.bloomBoost > 0.4 ? 0.88 : 1.0,
              novaBoost: out.bloomBoost * 0.45,
              shake: out.shake
            };
          },
          dispose: () => {
            kartik.dispose();
          }
        };
      }

      if (side === 'athrav') {
        let opponentRef: FighterInstance | null = null;
        const _moveFwd = new THREE.Vector3();
        const _moveRight = new THREE.Vector3();
        const _moveUp = new THREE.Vector3(0, 1, 0);
        const athrav = createAthravFighter({
          scene,
          anisotropy,
          arenaRadius: 10.6,
          scale: 0.52,
          onSwipe: (pitch) => playAttackSwipe(pitch),
          onRoar: (intensity) => playLionRoar(intensity),
          onAwaken: () => {
            playLionAwaken();
            hitStopTimer = Math.max(hitStopTimer, 0.12);
            hitCameraShake = Math.max(hitCameraShake, 0.44);
            zoomPunch = Math.max(zoomPunch, 1.5);
            fovPunch = Math.max(fovPunch, 6.0);
            screenFlash = Math.max(screenFlash, 0.24);
            screenFlashColor = [1.0, 0.82, 0.35];
            addStatusPopup(
              slotId,
              'AWAKENED',
              'GOLDEN LION',
              new THREE.Vector3(athrav.root.position.x, 2.8, athrav.root.position.z),
              'time'
            );
            setBattleLog(`${name} unleashed Lion Awakening!`);
          },
          onImpact: (info) => {
            if (isOver || !opponentRef) return;
            const mPos = athrav.root.position;
            const mYaw = athrav.root.rotation.y;
            const oPos = opponentRef.root.position;
            const distToCenter = Math.hypot(oPos.x - info.worldPos.x, oPos.z - info.worldPos.z);
            const inHit =
              info.kind === 'ultimate' || info.kind === 'leap'
                ? distToCenter <= info.radius + 1.0
                : isInFrontCone(mPos, mYaw, oPos, info.radius + 1.4, 0.1) || distToCenter <= info.radius + 0.6;
            if (!inHit) return;

            const moveLabel =
              info.kind === 'combo'
                ? 'Solar Combo'
                : info.kind === 'leap'
                  ? 'Meteor Leap'
                  : info.kind === 'barrage'
                    ? info.lightTick
                      ? 'Flame Flurry'
                      : 'Flame Finisher'
                    : 'Lion Awakening';

            applyDamage(
              slotId,
              info.damage,
              moveLabel,
              info.knock,
              info.unblockable,
              Boolean(info.lightTick)
            );
            if (info.kind === 'ultimate') {
              hitCameraShake = Math.max(hitCameraShake, 0.56);
              zoomPunch = Math.max(zoomPunch, 1.9);
            } else if (info.kind === 'leap') {
              hitCameraShake = Math.max(hitCameraShake, 0.42);
            } else if (!info.lightTick) {
              hitCameraShake = Math.max(hitCameraShake, info.isCrit ? 0.32 : 0.2);
            }
          }
        });
        athrav.setPosition(startX, 0, startYaw);

        return {
          slotId,
          side,
          name,
          root: athrav.root,
          isInDomain: () => athrav.getState() === 'ultimate',
          isBusy: () => athrav.isBusy(),
          cancelDomain: () => {
            athrav.triggerAction('idle');
          },
          flashHit: (kbX, kbZ) => athrav.flashHit(kbX, kbZ),
          setDefeated: (dead) => athrav.setDefeated(dead),
          triggerAction: (slot, opp) => {
            opponentRef = opp;
            athrav.triggerAction(slot as AthravAction, opp.root.position);
          },
          update: (rawDt, _realDt, t, opp, input) => {
            opponentRef = opp;
            camera.getWorldDirection(_moveFwd);
            _moveFwd.y = 0;
            if (_moveFwd.lengthSq() > 0.0001) _moveFwd.normalize();
            _moveRight.crossVectors(_moveFwd, _moveUp).normalize();
            const worldMoveX = _moveFwd.x * input.forward + _moveRight.x * input.right;
            const worldMoveZ = _moveFwd.z * input.forward + _moveRight.z * input.right;
            const out = athrav.update(rawDt, t, camera, {
              worldMoveX,
              worldMoveZ,
              run: input.run
            });
            return {
              bloomCapFactor: out.bloomCapFactor,
              novaBoost: out.novaBoost,
              shake: 0
            };
          },
          dispose: () => {
            athrav.dispose();
          }
        };
      }

      if (side === 'kavya') {
        let opponentRef: FighterInstance | null = null;
        let lastWarpDarkness = 0;

        const kavya = createKavyaFighter({
          scene,
          anisotropy,
          arenaRadius: 10.6,
          scale: 0.83,
          onSwipe: () => playAttackSwipe(0.95),
          onImpact: (info) => {
            if (isOver || !opponentRef) return;
            const mPos = kavya.root.position;
            const mYaw = kavya.root.rotation.y;
            const oPos = opponentRef.root.position;
            const distToCenter = Math.hypot(oPos.x - info.worldPos.x, oPos.z - info.worldPos.z);
            const inHit =
              info.kind === 'strike'
                ? isInFrontCone(mPos, mYaw, oPos, 2.55, 0.14) || distToCenter <= 1.95
                : distToCenter <= info.radius + 1.1;
            if (!inHit) return;

            const moveLabel =
              info.kind === 'strike'
                ? 'Force Punch'
                : info.kind === 'realitybend'
                  ? 'Reality Bend'
                  : 'Fourth Wall';
            applyDamage(slotId, info.damage, moveLabel, info.knock, info.unblockable, false);
            if (info.kind === 'fourthwall') {
              hitCameraShake = Math.max(hitCameraShake, 0.62);
              zoomPunch = Math.max(zoomPunch, 2.2);
              fovPunch = Math.max(fovPunch, 7.2);
              chromaticPunch = Math.max(chromaticPunch, 0.02);
              screenFlash = Math.max(screenFlash, 0.3);
              screenFlashColor = [1.0, 0.85, 0.44];
              aaaFx.spawnShockwave(new THREE.Vector3(info.worldPos.x, 0.18, info.worldPos.z), 0xffd564, 0.7, 9.2, 0.52, true, 0.96);
              aaaFx.spawnStoneDebris(new THREE.Vector3(info.worldPos.x, 0.2, info.worldPos.z), 16, 9.0);
            } else if (info.kind === 'realitybend') {
              hitCameraShake = Math.max(hitCameraShake, 0.52);
              zoomPunch = Math.max(zoomPunch, 1.85);
              fovPunch = Math.max(fovPunch, 6.2);
              chromaticPunch = Math.max(chromaticPunch, 0.016);
              screenFlash = Math.max(screenFlash, 0.26);
              screenFlashColor = [1.0, 0.82, 0.42];
              aaaFx.spawnShockwave(new THREE.Vector3(mPos.x, 0.16, mPos.z), 0xffd56a, 0.8, 10.2, 0.55, true, 0.95);
              aaaFx.spawnStoneDebris(new THREE.Vector3(mPos.x, 0.2, mPos.z), 16, 9.2);
            } else {
              hitCameraShake = Math.max(hitCameraShake, 0.22);
            }
          },
          onJackpotBuff: (worldPos) => {
            if (isOver) return;
            // Grants Kavya 50% damage reduction for 5.0s — ZERO damage to opponent!
            if (slotId === 'left') leftJackpotShieldTimer = 5.0;
            else rightJackpotShieldTimer = 5.0;
            playParryClang();
            hitCameraShake = Math.max(hitCameraShake, 0.28);
            screenFlash = Math.max(screenFlash, 0.18);
            screenFlashColor = [0.55, 0.95, 1.0];
            aaaFx.spawnShockwave(new THREE.Vector3(kavya.root.position.x, 0.16, kavya.root.position.z), 0x67e8f9, 0.45, 5.2, 0.44, true, 0.92);
            aaaFx.spawnImpactFlare(new THREE.Vector3(kavya.root.position.x, 1.35, kavya.root.position.z), 0x67e8f9, 3.0, 0.3);
            addStatusPopup(
              slotId,
              '777 JACKPOT',
              '½ DMG SHIELD (5s)',
              new THREE.Vector3(worldPos.x, 3.3, worldPos.z),
              'time'
            );
            setBattleLog(`${name} triggered Jackpot — takes HALF damage for 5s!`);
          }
        });
        kavya.setPosition(startX, 0, startYaw);
        const _kMoveFwd = new THREE.Vector3();
        const _kMoveRight = new THREE.Vector3();
        const _kMoveUp = new THREE.Vector3(0, 1, 0);

        return {
          slotId,
          side,
          name,
          root: kavya.root,
          isInDomain: () => kavya.isInDomain(),
          isBusy: () => kavya.isBusy(),
          cancelDomain: () => {
            kavya.triggerAction('idle');
            if (lastWarpDarkness > 0) {
              lastWarpDarkness = 0;
              applyArenaDarkness(0);
            }
          },
          flashHit: (kbX, kbZ) => kavya.flashHit(kbX, kbZ),
          setDefeated: (dead) => kavya.setDefeated(dead),
          triggerAction: (slot, opp) => {
            opponentRef = opp;
            kavya.triggerAction(slot as KavyaAction, opp.root.position);
          },
          update: (rawDt, _realDt, t, opp, input) => {
            opponentRef = opp;
            if (slotId === 'left') {
              if (leftJackpotShieldTimer > 0) leftJackpotShieldTimer = Math.max(0, leftJackpotShieldTimer - rawDt);
              kavya.setJackpotShieldVisual(leftJackpotShieldTimer > 0);
            } else {
              if (rightJackpotShieldTimer > 0) rightJackpotShieldTimer = Math.max(0, rightJackpotShieldTimer - rawDt);
              kavya.setJackpotShieldVisual(rightJackpotShieldTimer > 0);
            }

            camera.getWorldDirection(_kMoveFwd);
            _kMoveFwd.y = 0;
            if (_kMoveFwd.lengthSq() > 0.0001) _kMoveFwd.normalize();
            _kMoveRight.crossVectors(_kMoveFwd, _kMoveUp).normalize();
            const worldMoveX = _kMoveFwd.x * input.forward + _kMoveRight.x * input.right;
            const worldMoveZ = _kMoveFwd.z * input.forward + _kMoveRight.z * input.right;
            const out = kavya.update(rawDt, t, camera, {
              worldMoveX,
              worldMoveZ,
              run: input.run
            });
            if (out.realityWarp > 0.02) {
              lastWarpDarkness = out.realityWarp * 0.65;
              applyArenaDarkness(lastWarpDarkness);
              fovPunch = Math.max(fovPunch, out.realityWarp * 6.5);
              chromaticPunch = Math.max(chromaticPunch, out.realityWarp * 0.016);
              camTilt = Math.sin(t * 2.4) * out.realityWarp * 0.032;
            } else if (lastWarpDarkness > 0) {
              lastWarpDarkness = 0;
              applyArenaDarkness(0);
            }
            return {
              bloomCapFactor: out.bloomCapFactor,
              novaBoost: out.novaBoost,
              shake: out.shake
            };
          },
          dispose: () => {
            kavya.dispose();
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
        color: isDark ? 0x9e8c88 : 0xe4ddd1,
        ...featherMaps,
        roughness: isDark ? 0.78 : 0.64,
        metalness: 0.06,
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
            if (beamTicksLeft > 0) {
              const rem = beamTicksLeft * 10;
              beamTicksLeft = 0;
              applyDamage(slotId, rem, isDark ? 'Blood Beam' : 'Judgment Beam', 2.0, true, true);
            }
            applyDamage(slotId, 60, isDark ? 'Abyssal Judgment' : "Heaven's Judgment", 11.0, true);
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
          // Always face the opponent immediately when launching an attack
          const adx = opp.root.position.x - seraphim.position.x;
          const adz = opp.root.position.z - seraphim.position.z;
          if (Math.hypot(adx, adz) > 0.05) {
            seraphim.rotation.y = Math.atan2(adx, adz);
          }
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
              beamTickTimer = 0.08;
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
              origin.y += (i - 2.5) * 0.16 + 0.2;
              const built = buildHighPolySeraphicSpear(arsenalGeos, arsenalMats, isDark ? 1.18 : 1.1);
              built.group.position.copy(origin);
              scene.add(built.group);

              const spread = (i - 2.5) * 0.14;
              const dir = new THREE.Vector3(
                opp.root.position.x - origin.x,
                1.65 - origin.y,
                opp.root.position.z - origin.z
              ).normalize();
              dir.x += spread;
              dir.z += (i % 2 === 0 ? 1 : -1) * 0.1;
              dir.y += 0.14 + (i % 2) * 0.08;
              dir.normalize();
              spears.push({
                mesh: built.group,
                spinParts: built.spinParts,
                vel: dir.multiplyScalar(18.5 + i * 0.7),
                age: -i * 0.05,
                maxAge: 2.6,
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
            if (isInFrontCone(seraphim.position, seraphim.rotation.y, opp.root.position, 4.65, 0.12)) {
              applyDamage(slotId, 40, isDark ? 'Abyssal Flap' : 'Flap Gust', 8.5);
            }
          }
        },
        update: (rawDt, realDt, t, opp, input) => {
          opponentRef = opp;
          targetAdapter.targetCenter.set(opp.root.position.x, 1.45, opp.root.position.z);

          if (judgment.isActive() && judgmentPhase === 'beams' && beamTicksLeft > 0 && !isOver) {
            beamTickTimer -= realDt;
            if (beamTickTimer <= 0) {
              beamTicksLeft -= 1;
              beamTickTimer = 0.2;
              applyDamage(slotId, 10, isDark ? 'Blood Beam' : 'Judgment Beam', 1.2, true, true);
            }
          } else if (judgment.isActive() && judgmentPhase === 'finish' && beamTicksLeft > 0 && !isOver) {
            const rem = beamTicksLeft * 10;
            beamTicksLeft = 0;
            applyDamage(slotId, rem, isDark ? 'Blood Beam' : 'Judgment Beam', 2.0, true, true);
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

          // Homing high-poly Seraphic Relic Spears (tight tracking + reliable hits)
          _spearTarget.set(opp.root.position.x, 1.65, opp.root.position.z);
          for (let i = spears.length - 1; i >= 0; i--) {
            const sp = spears[i];
            sp.age += rawDt;
            if (sp.age < 0) continue;
            const homingRate = Math.min(1, rawDt * (12.0 + Math.max(0, sp.age) * 14.0));
            _spearDesired.subVectors(_spearTarget, sp.mesh.position).normalize().multiplyScalar(19.5);
            sp.vel.lerp(_spearDesired, homingRate);
            sp.mesh.position.addScaledVector(sp.vel, rawDt);
            sp.mesh.lookAt(sp.mesh.position.clone().add(sp.vel));
            sp.spinParts[0].rotation.z += rawDt * 12.0;
            sp.spinParts[1].rotation.z -= rawDt * 8.0;
            sp.spinParts[2].rotation.z -= rawDt * 8.0;
            sp.spinParts[3].rotation.y += rawDt * 6.5;

            const hd = sp.mesh.position.distanceTo(_spearTarget);
            if (hd < 1.85 || sp.age >= sp.maxAge) {
              vfx.spawnSparks(sp.mesh.position, 14, 2.0, 5.8);
              if (hd < 1.85 && !isOver) {
                vfx.spawnAirRing(sp.mesh.position, _upVec, 0.35, 2.2);
                applyDamage(slotId, sp.dmg, isDark ? 'Blood Volley' : 'Feather Volley', 1.2, true, true);
              }
              scene.remove(sp.mesh);
              spears.splice(i, 1);
            }
          }

          // Shortest-angle yaw lerp prevents 360° backwards spin across ±π seam
          const dx = opp.root.position.x - seraphim.position.x;
          const dz = opp.root.position.z - seraphim.position.z;
          const targetYaw = Math.atan2(dx, dz);
          const yawDiff = Math.atan2(Math.sin(targetYaw - seraphim.rotation.y), Math.cos(targetYaw - seraphim.rotation.y));
          seraphim.rotation.y += yawDiff * Math.min(1, rawDt * 8.5);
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
                if (seraphim.position.distanceTo(opp.root.position) <= 6.8) {
                  applyDamage(slotId, 80, isDark ? 'Void Nova' : 'Solar Nova', 10.5, true);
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
          } else if (action === 'eyes') {
            // Reset busy state once Judgment ends so Seraphim/Dark Seraphim NEVER freezes!
            if (!judgment.isActive()) {
              action = 'idle';
              actionTimer = 0;
              novaBoost = 0;
              novaSpread = 0;
              flapImpulse = 0;
              attackSweep = 0;
              beamTicksLeft = 0;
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
            featherMat.emissive.setHex(isDark ? 0xff4545 : 0xffe49c);
            featherMat.emissiveIntensity = (isDark ? 0.95 : 0.6) * f;
            goldMat.emissive.setHex(isDark ? 0xff3b3b : 0xffdf88);
            goldMat.emissiveIntensity = (isDark ? 1.1 : 0.72) * f;
          } else {
            featherMat.emissive.setHex(0x000000);
            featherMat.emissiveIntensity = 0;
            goldMat.emissive.setHex(0x000000);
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
    leftAaaPresence = aaaCharSystem.enhanceFighter(leftFighter.root, playerSide);
    rightAaaPresence = aaaCharSystem.enhanceFighter(rightFighter.root, cpuSide);

    // Pre-compile shaders once for stutter-free first frame on capable GPUs
    if (preset.precompile && !isSoftwareGl) {
      try {
        renderer.compile(scene, camera);
      } catch {
        // Ignore non-fatal pre-warm issues
      }
    }

    const keys: Record<string, boolean> = {};
    let aiThinkTimer = 1.25;
    let aiStuckBusyTimer = 0;

    const setPlayerGuard = (active: boolean) => {
      if (isOver || introTimer > 0) {
        leftGuardHeld = false;
        return;
      }
      if (active && !leftGuardHeld && leftSpiritVal >= 12) {
        leftParryWindow = 0.24;
      }
      leftGuardHeld = active && leftSpiritVal >= 12;
      setLeftGuarding(leftGuardHeld);
    };
    apiRef.current.setGuard = setPlayerGuard;

    const triggerPlayerDash = () => {
      if (isOver || introTimer > 0 || leftDashCd > 0 || leftDashTimer > 0 || leftSpiritVal < 28) return;
      if (timeStopRemaining > 0 && timeStopOwner !== 'left') return;
      if (leftFighter.isInDomain() || leftFighter.isBusy()) return;

      const fwd = new THREE.Vector3();
      camera.getWorldDirection(fwd);
      fwd.y = 0;
      fwd.normalize();
      const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();

      let mx = 0;
      let mz = 0;
      if (keys['w'] || keys['arrowup']) { mx += fwd.x; mz += fwd.z; }
      if (keys['s'] || keys['arrowdown']) { mx -= fwd.x; mz -= fwd.z; }
      if (keys['d'] || keys['arrowright']) { mx += right.x; mz += right.z; }
      if (keys['a'] || keys['arrowleft']) { mx -= right.x; mz -= right.z; }

      if (Math.hypot(mx, mz) < 0.01) {
        // Default backstep away from opponent
        mx = leftFighter.root.position.x - rightFighter.root.position.x;
        mz = leftFighter.root.position.z - rightFighter.root.position.z;
      }
      const len = Math.hypot(mx, mz) || 1;
      leftDashDirX = mx / len;
      leftDashDirZ = mz / len;
      leftDashTimer = 0.22;
      leftInvulnTimer = 0.26;
      leftDashCd = 1.05;
      leftSpiritVal = Math.max(0, leftSpiritVal - 28);
      leftGuardHeld = false;
      setLeftGuarding(false);
      fovPunch = Math.max(fovPunch, 7.0);
      playDashWhoosh();
      aaaFx.spawnDashBurst(
        leftFighter.root.position,
        new THREE.Vector3(leftDashDirX, 0, leftDashDirZ),
        0xf59e0b
      );
    };
    apiRef.current.triggerDash = triggerPlayerDash;

    const triggerPlayerAttack = (slot: string) => {
      if (introTimer > 0) return;
      if (timeStopRemaining > 0 && timeStopOwner !== 'left') return;
      if (timeStopRemaining > 0 && timeStopOwner === 'left' && slot !== 'slash') return;
      if (leftFighter.isStasisActive?.()) return;
      if (playerSide === 'kartik' && slot === 'void' && leftVoidUsed) return;
      if (isOver || (playerCd[slot] || 0) > 0 || leftFighter.isInDomain() || leftFighter.isBusy()) return;
      const curButtons = getButtonsForSide(playerSide, leftVoidUsed);
      const def = curButtons.find((b) => b.slot === slot);
      if (!def) return;
      leftGuardHeld = false;
      setLeftGuarding(false);
      if (!(playerSide === 'kartik' && slot === 'void')) {
        playerCd[slot] = def.cooldown;
      }
      if (playerSide !== 'athrav') {
        playAttackSwipe(slot === 'slash' || slot === 'punch' || slot === 'blitz' || slot === 'attack' ? 1.08 : 0.86);
      }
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
      unlockAudio();
      startBattleMusic(curLeftHp < curLeftMaxHp * 0.3 || curRightHp < curRightMaxHp * 0.3);
      if (e.button === 2) {
        setPlayerGuard(true);
        return;
      }
      isDragging = true;
      prev = { x: e.clientX, y: e.clientY };
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      camRot.y -= (e.clientX - prev.x) * 0.006;
      camRot.x = Math.max(0.06, Math.min(0.85, camRot.x + (e.clientY - prev.y) * 0.005));
      prev = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.button === 2) {
        setPlayerGuard(false);
        return;
      }
      isDragging = false;
    };
    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    const onWheel = (e: WheelEvent) => {
      camZoom = Math.max(7.5, Math.min(20, camZoom + e.deltaY * 0.007));
    };

    const onKeyDown = (e: KeyboardEvent) => {
      unlockAudio();
      startBattleMusic(curLeftHp < curLeftMaxHp * 0.3 || curRightHp < curRightMaxHp * 0.3);
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (e.repeat || isOver) return;

      if (k === 'q') {
        setPlayerGuard(true);
        return;
      }
      if (k === 'c') {
        triggerPlayerDash();
        return;
      }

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
      } else if (playerSide === 'dwz') {
        if (k === ' ') {
          e.preventDefault();
          triggerPlayerAttack('slash');
        } else if (k === 'e') triggerPlayerAttack('stasis');
        else if (k === 'f') triggerPlayerAttack('rupture');
        else if (k === 'l') triggerPlayerAttack('timestop');
      } else if (playerSide === 'ocean') {
        if (k === ' ') {
          e.preventDefault();
          triggerPlayerAttack('slash');
        } else if (k === 'e') triggerPlayerAttack('snakes');
        else if (k === 'f') triggerPlayerAttack('shark');
        else if (k === 'l') triggerPlayerAttack('tsunami');
      } else if (playerSide === 'yuji') {
        if (k === ' ') {
          e.preventDefault();
          triggerPlayerAttack('punch');
        } else if (k === 'e') triggerPlayerAttack('dismantle');
        else if (k === 'f') triggerPlayerAttack('cleave');
        else if (k === 'l') triggerPlayerAttack('fuga');
      } else if (playerSide === 'kartik') {
        if (k === ' ') {
          e.preventDefault();
          triggerPlayerAttack('blitz');
        } else if (k === 'e') triggerPlayerAttack('void');
        else if (k === 'f') triggerPlayerAttack('beam');
        else if (k === 'l') triggerPlayerAttack('dome');
      } else if (playerSide === 'athrav') {
        if (k === ' ') {
          e.preventDefault();
          triggerPlayerAttack('combo');
        } else if (k === 'e') triggerPlayerAttack('leap');
        else if (k === 'f') triggerPlayerAttack('barrage');
        else if (k === 'l') triggerPlayerAttack('ultimate');
      } else if (playerSide === 'kavya') {
        if (k === ' ') {
          e.preventDefault();
          triggerPlayerAttack('strike');
        } else if (k === 'e') triggerPlayerAttack('jackpot');
        else if (k === 'f') triggerPlayerAttack('realitybend');
        else if (k === 'l') triggerPlayerAttack('fourthwall');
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
      const k = e.key.toLowerCase();
      keys[k] = false;
      if (k === 'q') setPlayerGuard(false);
    };
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer?.setSize(w, h);
      if (bloomPass) bloomPass.resolution.set(w, h);
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('contextmenu', onContextMenu);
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

      // Round intro sequence (cinematic sweep -> FIGHT!)
      if (introTimer > 0) {
        introTimer = Math.max(0, introTimer - realDt);
        if (!introFightShown && introTimer <= 0.65) {
          introFightShown = true;
          setRoundBanner('FIGHT!');
          playRoundHorn();
          startBattleMusic(false);
          setBattleLog(`${leftName} (${leftMaxHp} HP) vs ${rightName} (${rightMaxHp} HP) — Fight!`);
        }
        if (introTimer <= 0) {
          window.setTimeout(() => setRoundBanner(null), 420);
        }
      } else if (!isOver && timeStopRemaining <= 0) {
        roundTimeLeft = Math.max(0, roundTimeLeft - realDt);
        const sec = Math.ceil(roundTimeLeft);
        if (sec !== lastShownRoundSec) {
          lastShownRoundSec = sec;
          setRoundTimer(sec);
        }
        if (roundTimeLeft <= 0) {
          setRoundBanner('TIME UP!');
          const leftRatio = curLeftHp / curLeftMaxHp;
          const rightRatio = curRightHp / curRightMaxHp;
          endMatchByKO(
            leftRatio >= rightRatio ? 'left' : 'right',
            `TIME UP! ${leftRatio >= rightRatio ? leftName : rightName} wins by decision!`
          );
        }
      }

      // Tick parry / dash / invuln / spirit regen timers
      if (leftParryWindow > 0) leftParryWindow = Math.max(0, leftParryWindow - realDt);
      if (rightParryWindow > 0) rightParryWindow = Math.max(0, rightParryWindow - realDt);
      if (leftParryFlash > 0) leftParryFlash = Math.max(0, leftParryFlash - realDt * 3.6);
      if (rightParryFlash > 0) rightParryFlash = Math.max(0, rightParryFlash - realDt * 3.6);
      if (rightGuardTimer > 0) rightGuardTimer = Math.max(0, rightGuardTimer - realDt);
      if (leftInvulnTimer > 0) leftInvulnTimer = Math.max(0, leftInvulnTimer - realDt);
      if (leftDashCd > 0) leftDashCd = Math.max(0, leftDashCd - realDt);

      if (!leftGuardHeld && leftDashTimer <= 0) {
        leftSpiritVal = Math.min(100, leftSpiritVal + realDt * 14);
      } else if (leftGuardHeld) {
        leftSpiritVal = Math.max(0, leftSpiritVal - realDt * 4.5);
        if (leftSpiritVal <= 1) {
          leftGuardHeld = false;
          setLeftGuarding(false);
        }
      }
      if (rightGuardTimer <= 0) {
        rightSpiritVal = Math.min(100, rightSpiritVal + realDt * 14);
      }

      // Animate rocky colosseum braziers, rising embers & AAA pooled VFX
      rockyArena.update(realDt, t);
      aaaFx.update(realDt, camera);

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

      const anyLowHp = !isOver && (curLeftHp < curLeftMaxHp * 0.3 || curRightHp < curRightMaxHp * 0.3);
      if (anyLowHp) {
        heartbeatTimer -= realDt;
        if (heartbeatTimer <= 0) {
          playHeartbeat();
          heartbeatTimer = 0.85;
        }
      } else {
        heartbeatTimer = 0;
      }

      // Track elapsed fight time & rolling HP history for DWZ Reverse (1s rewind)
      if (!isOver && introTimer <= 0 && timeStopRemaining <= 0) {
        elapsedFightTime += rawDt;
        hpSampleTimer += rawDt;
        if (hpSampleTimer >= 0.05) {
          hpSampleTimer = 0;
          sampleHpHistory();
        }
      }

      // Active Time Stop countdown
      let tsActive = timeStopRemaining > 0 && timeStopOwner !== null;
      if (tsActive && !isOver) {
        timeStopRemaining = Math.max(0, timeStopRemaining - realDt);
        const ownerFighter = timeStopOwner === 'left' ? leftFighter : rightFighter;
        ownerFighter.setTimeStopVisual?.(true, timeStopRemaining);
        timeStopUiSync += realDt;
        if (timeStopUiSync >= 0.05 || timeStopRemaining <= 0) {
          timeStopUiSync = 0;
          setTimeStopUi({
            active: timeStopRemaining > 0,
            remaining: timeStopRemaining,
            owner: timeStopRemaining > 0 ? timeStopOwner : null
          });
        }
        if (timeStopRemaining <= 0) {
          ownerFighter.triggerTimeResumeBurst?.();
          timeStopOwner = null;
          tsActive = false;
          setBattleLog('Time resumes!');
        }
      }

      const leftFrozen = tsActive && timeStopOwner !== 'left';
      const rightFrozen = tsActive && timeStopOwner !== 'right';

      // Check simultaneous Domain Clash (only outside Time Stop)
      if (!tsActive && leftFighter.isInDomain() && rightFighter.isInDomain()) {
        triggerDomainClash();
      }

      // Cooldown ticks (frozen side's cooldowns stay paused during Time Stop)
      const leftDomainBusy = leftFighter.isInDomain();
      const rightDomainBusy = rightFighter.isInDomain();
      if (!leftFrozen) {
        for (const key of Object.keys(playerCd)) {
          if (tsActive && timeStopOwner === 'left' && key !== 'slash') continue;
          if ((key === 'eyes' || key === 'lightning' || key === 'summon' || key === 'breath' || key === 'tsunami' || key === 'fuga' || key === 'ultimate' || key === 'fourthwall') && leftDomainBusy) {
            playerCd[key] = key === 'tsunami' ? 8.5 : key === 'ultimate' ? 10.0 : 8.0;
          } else if (playerCd[key] > 0) {
            playerCd[key] = Math.max(0, playerCd[key] - realDt);
          }
        }
      }
      if (!rightFrozen) {
        for (const key of Object.keys(aiCd)) {
          if (tsActive && timeStopOwner === 'right' && key !== 'slash') continue;
          if ((key === 'eyes' || key === 'lightning' || key === 'summon' || key === 'breath' || key === 'tsunami' || key === 'fuga' || key === 'ultimate' || key === 'fourthwall') && rightDomainBusy) {
            aiCd[key] = key === 'tsunami' ? 8.5 : key === 'ultimate' ? 10.0 : 8.0;
          } else if (aiCd[key] > 0) {
            aiCd[key] = Math.max(0, aiCd[key] - realDt);
          }
        }
      }
      cdSync += realDt;
      if (cdSync >= 0.08) {
        cdSync = 0;
        setCooldowns({ ...playerCd });
        setDashCdUi(leftDashCd);
        setLeftSpirit(Math.round(leftSpiritVal));
        setRightSpirit(Math.round(rightSpiritVal));
        setLeftStasisActive(Boolean(leftFighter.isStasisActive?.()));
      }

      // Player WASD input (slowed while guarding, blocked while frozen or in intro)
      let inFwd = 0;
      let inRight = 0;
      if (!leftFrozen && introTimer <= 0 && !leftGuardHeld) {
        if (keys['w'] || keys['arrowup']) inFwd += 1;
        if (keys['s'] || keys['arrowdown']) inFwd -= 1;
        if (keys['d'] || keys['arrowright']) inRight += 1;
        if (keys['a'] || keys['arrowleft']) inRight -= 1;
      }
      const inShift = !leftFrozen && introTimer <= 0 && !leftGuardHeld && Boolean(keys['shift']);

      // Apply Shadow Dash burst movement
      if (leftDashTimer > 0 && !leftFrozen) {
        leftDashTimer = Math.max(0, leftDashTimer - rawDt);
        const dashSpeed = 16.5;
        leftFighter.root.position.x += leftDashDirX * dashSpeed * rawDt;
        leftFighter.root.position.z += leftDashDirZ * dashSpeed * rawDt;
        const lDist = Math.hypot(leftFighter.root.position.x, leftFighter.root.position.z);
        if (lDist > 8.6) {
          leftFighter.root.position.x *= 8.6 / lDist;
          leftFighter.root.position.z *= 8.6 / lDist;
        }
      }

      // CPU AI movement, smart guard/parry & attack decisions
      let aiFwd = 0;
      let aiRight = 0;
      let aiRun = false;
      if (!isOver && introTimer <= 0 && !rightFrozen) {
        const toLeft = new THREE.Vector3().subVectors(leftFighter.root.position, rightFighter.root.position);
        toLeft.y = 0;
        const dist = toLeft.length();
        const desiredDist =
          cpuSide === 'demon' || cpuSide === 'mahoraga' || cpuSide === 'krish' || cpuSide === 'dwz' || cpuSide === 'yuji' || cpuSide === 'athrav' || cpuSide === 'kavya'
            ? 2.4
            : cpuSide === 'ocean'
              ? 3.0
              : 3.6;

        camera.getWorldDirection(_camFwd);
        _camFwd.y = 0;
        _camFwd.normalize();
        _camRight.crossVectors(_camFwd, _upVec).normalize();

        if (dist > desiredDist && rightGuardTimer <= 0) {
          toLeft.normalize();
          aiFwd = toLeft.dot(_camFwd);
          aiRight = toLeft.dot(_camRight);
          aiRun = dist > 4.2;
        }

        // Safety watchdog: never let a CPU fighter stay permanently stuck in a non-domain busy state
        if (rightFighter.isBusy() && !rightFighter.isInDomain()) {
          aiStuckBusyTimer += realDt;
          if (aiStuckBusyTimer > 4.2) {
            rightFighter.cancelDomain();
            aiStuckBusyTimer = 0;
          }
        } else {
          aiStuckBusyTimer = 0;
        }

        // Occasional smart CPU Guard when player swings close with a normal attack
        if (
          leftFighter.isBusy() &&
          !leftFighter.isInDomain() &&
          !rightFighter.isBusy() &&
          !rightFighter.isStasisActive?.() &&
          rightGuardTimer <= 0 &&
          rightSpiritVal >= 35 &&
          dist < 5.0 &&
          Math.random() < 0.012
        ) {
          rightGuardTimer = 0.55;
          if (Math.random() < 0.25) rightParryWindow = 0.16;
        }

        aiThinkTimer -= rawDt;
        if (aiThinkTimer <= 0 && rightGuardTimer <= 0 && !rightFighter.isInDomain() && !rightFighter.isBusy() && !rightFighter.isStasisActive?.()) {
          const aiButtons = getButtonsForSide(cpuSide, rightVoidUsed);
          let avail = aiButtons.filter((b) => {
            if ((aiCd[b.slot] || 0) > 0) return false;
            if (cpuSide === 'kartik' && b.slot === 'void' && (rightVoidUsed || curRightHp > curRightMaxHp * 0.78)) return false;
            if (tsActive && timeStopOwner === 'right' && b.slot !== 'slash') return false;
            if (
              (b.slot === 'attack' || b.slot === 'flap' || b.slot === 'slash' || b.slot === 'punch' || b.slot === 'blitz' || b.slot === 'combo' || b.slot === 'strike') &&
              dist > (cpuSide === 'ocean' ? 5.5 : cpuSide === 'kartik' ? 4.8 : cpuSide === 'angel' || cpuSide === 'darkAngel' ? 4.5 : cpuSide === 'kavya' ? 2.85 : 3.25)
            ) {
              return false;
            }
            if (cpuSide === 'dwz' && b.slot === 'rupture' && getHpOneSecondAgo('right') - curRightHp < 25) {
              return false;
            }
            return true;
          });
          if (avail.length > 0) {
            let pick = avail[Math.floor(Math.random() * avail.length)];
            if (cpuSide === 'dwz' && !tsActive) {
              const stasisDef = avail.find((b) => b.slot === 'stasis');
              const reverseDef = avail.find((b) => b.slot === 'rupture');
              const tsDef = avail.find((b) => b.slot === 'timestop');
              if (reverseDef && getHpOneSecondAgo('right') - curRightHp >= 60) pick = reverseDef;
              else if (stasisDef && (leftFighter.isBusy() || dist < 3.4) && Math.random() < 0.6) pick = stasisDef;
              else if (tsDef && Math.random() < 0.55) pick = tsDef;
            } else if (cpuSide === 'kartik' && !rightVoidUsed && curRightHp <= curRightMaxHp * 0.72) {
              const voidDef = avail.find((b) => b.slot === 'void');
              if (voidDef && Math.random() < 0.65) pick = voidDef;
            }
            if (!(cpuSide === 'kartik' && pick.slot === 'void')) {
              aiCd[pick.slot] = pick.cooldown + (tsActive && timeStopOwner === 'right' ? 0.15 : 0.9);
            }
            rightFighter.triggerAction(pick.slot, leftFighter);
          }
          aiThinkTimer = tsActive && timeStopOwner === 'right' ? 0.45 : 1.15 + Math.random() * 0.85;
        }
      }

      const defaultOut: ReturnType<FighterInstance['update']> = { bloomCapFactor: 1.0, novaBoost: 0, shake: 0 };
      const leftOut = leftFrozen
        ? defaultOut
        : leftFighter.update(rawDt, realDt, t, rightFighter, {
            forward: inFwd,
            right: inRight,
            run: inShift
          });
      const rightOut = rightFrozen
        ? defaultOut
        : rightFighter.update(rawDt, realDt, t, leftFighter, {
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

      // Grounding Contact Shadows, Selection Rings & Guard Shields + AAA Character Aura/Rim Lights
      leftAnchor.update(
        leftFighter.root.position,
        leftGuardHeld && !leftFrozen && !leftFighter.isBusy(),
        leftParryFlash,
        t,
        playerSide === 'krish' || playerSide === 'kartik' || playerSide === 'athrav' || playerSide === 'kavya' ? 0.85 : 1.05
      );
      rightAnchor.update(
        rightFighter.root.position,
        rightGuardTimer > 0 && !rightFrozen && !rightFighter.isBusy(),
        rightParryFlash,
        t,
        cpuSide === 'krish' || cpuSide === 'kartik' || cpuSide === 'athrav' || cpuSide === 'kavya' ? 0.85 : 1.05
      );
      setBattleMusicIntensity(
        !isOver && (curLeftHp < curLeftMaxHp * 0.3 || curRightHp < curRightMaxHp * 0.3)
      );
      leftAaaPresence?.update(
        realDt,
        t,
        leftFighter.root.position,
        curLeftHp / curLeftMaxHp,
        Math.max(leftOut.novaBoost, leftFighter.isInDomain() ? 0.85 : 0, leftVoidUsed ? 0.45 : 0)
      );
      rightAaaPresence?.update(
        realDt,
        t,
        rightFighter.root.position,
        curRightHp / curRightMaxHp,
        Math.max(rightOut.novaBoost, rightFighter.isInDomain() ? 0.85 : 0, rightVoidUsed ? 0.45 : 0)
      );

      if (hitBurstLife > 0) {
        hitBurstLife = Math.max(0, hitBurstLife - realDt * 4.2);
        hitBurstMesh.scale.setScalar(0.6 + (1 - hitBurstLife) * 2.6);
        hitBurstMat.opacity = Math.max(0, hitBurstLife * 0.95);
        if (hitBurstLife <= 0) hitBurstMesh.visible = false;
      }

      // Smooth decaying combat camera feel
      hitCameraShake = Math.max(0, hitCameraShake - realDt * 1.15);
      zoomPunch = THREE.MathUtils.damp(zoomPunch, 0, 9.5, realDt);
      fovPunch = THREE.MathUtils.damp(fovPunch, 0, 7.5, realDt);
      camTilt = THREE.MathUtils.damp(camTilt, 0, 8.5, realDt);
      chromaticPunch = THREE.MathUtils.damp(chromaticPunch, 0, 10.0, realDt);
      screenFlash = THREE.MathUtils.damp(screenFlash, 0, 12.0, realDt);

      const targetFov = THREE.MathUtils.clamp(42 + fovPunch, 34, 52);
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }

      if (introTimer > 0) {
        // Dramatic sweeping Round Intro arc
        const p = 1 - Math.min(1, introTimer / 1.65);
        const ease = 1 - Math.pow(1 - p, 3);
        const angle = THREE.MathUtils.lerp(-0.95, camRot.y, ease);
        const dist = THREE.MathUtils.lerp(18.5, camZoom, ease);
        const elev = THREE.MathUtils.lerp(0.42, camRot.x, ease);
        camera.position.set(
          Math.sin(angle) * Math.cos(elev) * dist,
          Math.max(1.2, Math.sin(elev) * dist + 1.8),
          Math.cos(angle) * Math.cos(elev) * dist
        );
        camera.lookAt(0, 1.85, 0);
      } else if (koTargetSlot) {
        const tgtPos =
          koTargetSlot === 'right' ? rightFighter.root.position : leftFighter.root.position;
        const koZoom = Math.max(5.5, camZoom - 5.2);
        const sx = (Math.random() - 0.5) * hitCameraShake;
        const sy = (Math.random() - 0.5) * hitCameraShake;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          tgtPos.x + Math.sin(camRot.y) * Math.cos(camRot.x) * koZoom + sx,
          6.5,
          realDt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          Math.max(1.1, Math.sin(camRot.x) * koZoom + 1.8 + sy),
          6.5,
          realDt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          tgtPos.z + Math.cos(camRot.y) * Math.cos(camRot.x) * koZoom,
          6.5,
          realDt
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
        const autoZoom = THREE.MathUtils.clamp(sepDist * 1.15 + 6.8, 10.2, 16.5);
        const blendedZoom = isDragging ? camZoom : THREE.MathUtils.lerp(camZoom, autoZoom, 0.52);
        const shake = Math.max(leftOut.shake, rightOut.shake, hitCameraShake);
        const sx = (Math.random() - 0.5) * shake;
        const sy = (Math.random() - 0.5) * shake;
        const effectiveZoom = Math.max(6.2, blendedZoom - zoomPunch);
        const destX = midX + Math.sin(camRot.y) * Math.cos(camRot.x) * effectiveZoom + sx;
        const destY = Math.max(0.85, Math.sin(camRot.x) * effectiveZoom + 1.8 + sy);
        const destZ = midZ + Math.cos(camRot.y) * Math.cos(camRot.x) * effectiveZoom;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, destX, 11, realDt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, destY, 11, realDt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, destZ, 11, realDt);
        camera.lookAt(midX, 1.8, midZ);
        camera.rotation.z += camTilt;
      }

      if (bloomPass) {
        const cap = Math.min(leftOut.bloomCapFactor, rightOut.bloomCapFactor);
        const boost = Math.max(leftOut.novaBoost, rightOut.novaBoost);
        const rawBloom = (0.3 + boost * 0.22) * cap;
        bloomPass.strength = cap < 0.9 ? Math.min(0.46, Math.max(0.24, rawBloom)) : rawBloom;
      }

      // Drive Cinematic Grade ShaderPass uniforms
      gradePass.uniforms.uAbberation.value = chromaticPunch;
      gradePass.uniforms.uFlash.value = screenFlash;
      gradePass.uniforms.uFlashColor.value = screenFlashColor;
      const dangerLevel =
        !isOver && curLeftHp < curLeftMaxHp * 0.3 ? 0.55 + Math.sin(t * 7.5) * 0.35 : 0.0;
      gradePass.uniforms.uDanger.value = THREE.MathUtils.damp(
        gradePass.uniforms.uDanger.value,
        dangerLevel,
        6,
        realDt
      );
      gradePass.uniforms.uTimeStop.value = THREE.MathUtils.damp(
        gradePass.uniforms.uTimeStop.value,
        tsActive ? 0.85 : 0.0,
        7,
        realDt
      );

      if (composer) composer.render();
      else renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      stopBattleMusic();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('contextmenu', onContextMenu);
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
  }, [playerSide, cpuSide, graphicsQuality, matchKey, leftMaxHp, rightMaxHp, leftName, rightName]);

  const leftBarColor =
    playerSide === 'darkAngel'
      ? 'from-rose-700 via-red-500 to-rose-300'
      : playerSide === 'demon'
        ? 'from-red-600 via-orange-500 to-rose-400'
        : playerSide === 'mahoraga'
          ? 'from-amber-400 via-cyan-300 to-stone-100'
          : playerSide === 'krish'
            ? 'from-orange-600 via-amber-400 to-yellow-200'
            : playerSide === 'dwz'
              ? 'from-red-800 via-amber-500 to-yellow-200'
              : playerSide === 'ocean'
                ? 'from-blue-700 via-cyan-400 to-sky-100'
                : playerSide === 'yuji'
                  ? 'from-rose-600 via-pink-400 to-amber-200'
                  : playerSide === 'kartik'
                    ? leftKartikVoid
                      ? 'from-purple-950 via-violet-500 to-fuchsia-200'
                      : 'from-red-900 via-amber-500 to-yellow-200'
                    : playerSide === 'athrav'
                      ? 'from-amber-700 via-yellow-400 to-orange-200'
                      : playerSide === 'kavya'
                        ? 'from-stone-400 via-amber-400 to-yellow-200'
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
            : cpuSide === 'dwz'
              ? 'from-red-800 via-amber-500 to-yellow-200'
              : cpuSide === 'ocean'
                ? 'from-blue-700 via-cyan-400 to-sky-100'
                : cpuSide === 'yuji'
                  ? 'from-rose-600 via-pink-400 to-amber-200'
                  : cpuSide === 'kartik'
                    ? rightKartikVoid
                      ? 'from-purple-950 via-violet-500 to-fuchsia-200'
                      : 'from-red-900 via-amber-500 to-yellow-200'
                    : cpuSide === 'athrav'
                      ? 'from-amber-700 via-yellow-400 to-orange-200'
                      : cpuSide === 'kavya'
                        ? 'from-stone-400 via-amber-400 to-yellow-200'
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
      {/* Cinematic Letterbox Bars (Intro, Ultimates, Time Stop, K.O.) */}
      {(() => {
        const letterboxOn =
          Boolean(roundBanner) ||
          judgmentUi.active ||
          severanceUi.active ||
          timeStopUi.active ||
          Boolean(koBanner);
        return (
          <>
            <div
              className={`pointer-events-none fixed top-0 inset-x-0 z-30 bg-black transition-transform duration-300 ease-out ${
                letterboxOn ? 'translate-y-0' : '-translate-y-full'
              }`}
              style={{ height: '7vh' }}
            />
            <div
              className={`pointer-events-none fixed bottom-0 inset-x-0 z-30 bg-black transition-transform duration-300 ease-out ${
                letterboxOn ? 'translate-y-0' : 'translate-y-full'
              }`}
              style={{ height: '7vh' }}
            />
          </>
        );
      })()}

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

      {/* Round Intro / Fight / Time Up Slam Banner */}
      {roundBanner && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
          <div
            key={roundBanner}
            className={`animate-round-slam font-cinzel-black text-5xl sm:text-8xl tracking-[0.16em] uppercase bg-clip-text text-transparent text-center px-4 ${
              roundBanner === 'FIGHT!'
                ? 'bg-gradient-to-b from-yellow-100 via-amber-400 to-red-600'
                : 'bg-gradient-to-b from-white via-amber-100 to-amber-500'
            }`}
            style={{
              WebkitTextStroke: '2.5px #140804',
              filter: 'drop-shadow(0 0 32px rgba(245,158,11,0.75))'
            }}
          >
            {roundBanner === 'READY' ? 'ROUND 1' : roundBanner}
          </div>
        </div>
      )}

      {/* DWZ Time Stop Cinematic Vignette & Countdown Ring (zero backdrop-blur) */}
      {timeStopUi.active && (
        <>
          <div
            className="pointer-events-none fixed inset-0 z-20"
            style={{
              background:
                'radial-gradient(circle at center, rgba(148,197,255,0.06) 28%, rgba(15,28,56,0.58) 100%)'
            }}
          />
          <div className="pointer-events-none fixed top-28 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 px-4 py-2 hud-chamfer bg-slate-950/92 border border-sky-300/65 shadow-[0_0_28px_rgba(56,189,248,0.4)]">
            <svg className="w-10 h-10 -rotate-90" viewBox="0 0 40 40" aria-hidden="true">
              <circle
                cx="20"
                cy="20"
                r="16"
                fill="none"
                stroke="rgba(148,163,184,0.28)"
                strokeWidth="3.5"
              />
              <circle
                cx="20"
                cy="20"
                r="16"
                fill="none"
                stroke="#7dd3fc"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={100.53}
                strokeDashoffset={100.53 * (1 - Math.max(0, Math.min(1, timeStopUi.remaining / 3.0)))}
              />
            </svg>
            <div className="text-left">
              <div className="font-arcade font-extrabold text-xs tracking-[0.2em] uppercase text-sky-200 leading-none">
                Time Stop
              </div>
              <div className="font-cinzel-black text-xl text-white tabular-nums leading-tight">
                {timeStopUi.remaining.toFixed(1)}s
              </div>
              <div className="text-[10px] font-semibold tracking-wider uppercase text-amber-200/90">
                {timeStopUi.owner === 'left' ? 'Slash Only!' : 'Frozen!'}
              </div>
            </div>
          </div>
        </>
      )}

      {/* AAA Top Bar: Menu + Portrait-Framed Skewed Dual HP & Spirit Bars + 99s Timer */}
      <div className="fixed top-2.5 left-1/2 -translate-x-1/2 z-40 w-[97%] max-w-6xl flex flex-col gap-1.5 pointer-events-none">
        <div className="flex items-start gap-2 sm:gap-3">
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={onBackToMenu}
              className="pointer-events-auto shrink-0 px-3 py-2.5 hud-chamfer bg-stone-950/92 hover:bg-stone-900 border border-amber-200/25 text-[11px] font-arcade font-bold uppercase tracking-[0.14em] text-stone-200 transition shadow-lg cursor-pointer whitespace-nowrap"
            >
              ← Menu
            </button>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              title={muted ? 'Unmute audio' : 'Mute audio'}
              className="pointer-events-auto shrink-0 p-2.5 hud-chamfer bg-stone-950/92 hover:bg-stone-900 border border-amber-200/25 text-amber-200 transition shadow-lg cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-300" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex-1 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
            {/* LEFT (PLAYER) */}
            <div
              key={`left-bar-${leftBarShake}`}
              className={`flex items-center gap-2 ${leftBarShake > 0 ? 'animate-hud-shake' : ''}`}
            >
              <div className="hidden sm:block relative w-14 h-14 shrink-0 hud-chamfer overflow-hidden bg-stone-950 border-2 border-amber-300/75 shadow-[0_0_20px_rgba(245,158,11,0.35)]">
                <img
                  src={leftPortrait}
                  alt={leftName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
                <div className="absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-black/90 to-transparent" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-2 mb-1 px-0.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-cinzel-black text-xs sm:text-sm tracking-[0.08em] uppercase text-amber-100 truncate">
                      {leftName}
                    </span>
                    <span className="text-[10px] font-arcade font-bold tracking-[0.16em] uppercase text-amber-300/80 whitespace-nowrap">
                      P1
                    </span>
                  </div>
                  <span className="font-arcade font-bold text-xs sm:text-sm tabular-nums text-amber-100 whitespace-nowrap">
                    {leftHp}/{leftDisplayMaxHp}
                  </span>
                </div>
                <div
                  className={`relative h-4 sm:h-4.5 w-full hud-bar-left bg-stone-900/95 overflow-hidden border ${
                    leftHp > 0 && leftHp < leftDisplayMaxHp * 0.3
                      ? 'border-red-500 animate-low-hp'
                      : leftGuarding
                        ? 'border-sky-300 animate-guard-pulse'
                        : 'border-amber-300/45'
                  }`}
                >
                  <div
                    className="absolute inset-y-0 left-0 bg-amber-100/90 transition-all duration-700 ease-out"
                    style={{ width: `${(leftGhostHp / leftDisplayMaxHp) * 100}%` }}
                  />
                  <div
                    className={`relative h-full transition-none bg-gradient-to-r ${
                      leftHp < leftDisplayMaxHp * 0.3 ? 'from-red-700 via-red-500 to-rose-400' : leftBarColor
                    }`}
                    style={{ width: `${(leftHp / leftDisplayMaxHp) * 100}%` }}
                  />
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-[38%] bg-gradient-to-b from-white/25 to-transparent" />
                </div>
                {/* Spirit / Guard Gauge */}
                <div className="mt-1 flex items-center gap-1.5 pr-3">
                  <span className="text-[9px] font-arcade font-bold uppercase tracking-[0.14em] text-sky-200/80 whitespace-nowrap">
                    Guard
                  </span>
                  <div className="relative h-1.5 flex-1 bg-stone-900/90 overflow-hidden hud-bar-left">
                    <div
                      className={`h-full transition-all duration-100 ${
                        leftSpirit < 28 ? 'bg-rose-500' : 'bg-gradient-to-r from-sky-500 via-cyan-300 to-white'
                      }`}
                      style={{ width: `${leftSpirit}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* CENTER: Octagonal 99s Timer & VS Emblem */}
            <div className="flex flex-col items-center justify-center px-3 py-1.5 hud-chamfer bg-stone-950/94 border border-amber-300/45 shadow-[0_0_24px_rgba(0,0,0,0.85)] min-w-[58px] sm:min-w-[68px]">
              <div
                className={`font-cinzel-black text-xl sm:text-2xl leading-none tabular-nums ${
                  roundTimer <= 15 ? 'text-red-400' : 'text-amber-100'
                }`}
              >
                {String(roundTimer).padStart(2, '0')}
              </div>
              <div className="text-[8px] sm:text-[9px] font-arcade font-extrabold tracking-[0.22em] text-amber-300/85 uppercase leading-tight mt-0.5">
                VS
              </div>
            </div>

            {/* RIGHT (CPU) */}
            <div
              key={`right-bar-${rightBarShake}`}
              className={`flex items-center gap-2 ${rightBarShake > 0 ? 'animate-hud-shake' : ''}`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-2 mb-1 px-0.5">
                  <span className="font-arcade font-bold text-xs sm:text-sm tabular-nums text-rose-100 whitespace-nowrap">
                    {rightHp}/{rightDisplayMaxHp}
                  </span>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[10px] font-arcade font-bold tracking-[0.16em] uppercase text-rose-300/80 whitespace-nowrap">
                      CPU
                    </span>
                    <span className="font-cinzel-black text-xs sm:text-sm tracking-[0.08em] uppercase text-rose-200 truncate">
                      {rightName}
                    </span>
                  </div>
                </div>
                <div
                  className={`relative h-4 sm:h-4.5 w-full hud-bar-right bg-stone-900/95 overflow-hidden border ${
                    rightHp > 0 && rightHp < rightDisplayMaxHp * 0.3
                      ? 'border-red-500 animate-low-hp'
                      : 'border-rose-400/45'
                  }`}
                >
                  <div
                    className="absolute inset-y-0 right-0 bg-amber-100/90 transition-all duration-700 ease-out"
                    style={{ width: `${(rightGhostHp / rightDisplayMaxHp) * 100}%` }}
                  />
                  <div
                    className={`relative h-full ml-auto transition-none bg-gradient-to-l ${
                      rightHp < rightDisplayMaxHp * 0.3 ? 'from-red-700 via-red-500 to-rose-400' : rightBarColor
                    }`}
                    style={{ width: `${(rightHp / rightDisplayMaxHp) * 100}%` }}
                  />
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-[38%] bg-gradient-to-b from-white/25 to-transparent" />
                </div>
                {/* CPU Spirit Gauge */}
                <div className="mt-1 flex items-center gap-1.5 pl-3">
                  <div className="relative h-1.5 flex-1 bg-stone-900/90 overflow-hidden hud-bar-right">
                    <div
                      className={`h-full ml-auto transition-all duration-100 ${
                        rightSpirit < 28 ? 'bg-rose-500' : 'bg-gradient-to-l from-rose-500 via-amber-300 to-white'
                      }`}
                      style={{ width: `${rightSpirit}%` }}
                    />
                  </div>
                  <span className="text-[9px] font-arcade font-bold uppercase tracking-[0.14em] text-rose-200/80 whitespace-nowrap">
                    Guard
                  </span>
                </div>
              </div>
              <div className="hidden sm:block relative w-14 h-14 shrink-0 hud-chamfer overflow-hidden bg-stone-950 border-2 border-rose-400/75 shadow-[0_0_20px_rgba(244,63,94,0.35)]">
                <img
                  src={rightPortrait}
                  alt={rightName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
                <div className="absolute inset-x-0 bottom-0 h-4 bg-gradient-to-t from-black/90 to-transparent" />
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
                className="animate-combo-pop inline-flex items-baseline gap-2 px-3 py-1 hud-btn-skew bg-red-950/90 border border-red-400/65 shadow-[0_0_18px_rgba(239,68,68,0.45)]"
              >
                <span className="font-cinzel-black text-base sm:text-lg text-red-200">
                  {rightCombo.count} HIT
                </span>
                <span className="text-xs font-arcade font-bold tracking-wider text-amber-200 tabular-nums">
                  {rightCombo.total} DMG
                </span>
              </div>
            )}
          </div>
          <div className="hidden md:block mx-auto text-[11px] font-arcade font-semibold tracking-[0.1em] text-stone-200/90 text-center bg-stone-950/82 px-3.5 py-0.5 hud-chamfer border border-white/10">
            {battleLog}
          </div>
          <div>
            {leftCombo.count >= 2 && (
              <div
                key={`lc-${leftCombo.key}`}
                className="animate-combo-pop inline-flex items-baseline gap-2 px-3 py-1 hud-btn-skew bg-amber-950/90 border border-amber-300/65 shadow-[0_0_18px_rgba(251,191,36,0.45)]"
              >
                <span className="font-cinzel-black text-base sm:text-lg text-amber-200">
                  {leftCombo.count} HIT
                </span>
                <span className="text-xs font-arcade font-bold tracking-wider text-white tabular-nums">
                  {leftCombo.total} DMG
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* AAA Fighting Game Damage & Status Popups */}
      <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
        {floatingDmgs.map((d) => {
          const grad =
            d.tier === 'crit'
              ? 'from-yellow-200 via-red-500 to-amber-500'
              : d.tier === 'counter'
                ? 'from-yellow-100 via-rose-500 to-red-700'
                : d.tier === 'parry'
                  ? 'from-white via-yellow-200 to-amber-400'
                  : d.tier === 'guard'
                    ? 'from-sky-100 via-cyan-300 to-blue-500'
                    : d.tier === 'dodge'
                      ? 'from-amber-100 via-yellow-300 to-orange-400'
                      : d.tier === 'heavy'
                        ? 'from-amber-100 via-orange-400 to-orange-600'
                        : d.tier === 'block'
                          ? 'from-yellow-100 via-amber-300 to-yellow-500'
                          : d.tier === 'heal'
                            ? 'from-emerald-100 via-emerald-300 to-amber-300'
                            : d.tier === 'time'
                              ? 'from-white via-sky-200 to-blue-400'
                              : 'from-white via-slate-100 to-slate-300';
          const glow =
            d.tier === 'crit' || d.tier === 'counter'
              ? 'drop-shadow-[0_0_20px_rgba(239,68,68,0.95)]'
              : d.tier === 'parry'
                ? 'drop-shadow-[0_0_20px_rgba(253,224,71,0.95)]'
                : d.tier === 'guard'
                  ? 'drop-shadow-[0_0_14px_rgba(56,189,248,0.9)]'
                  : d.tier === 'dodge'
                    ? 'drop-shadow-[0_0_14px_rgba(251,191,36,0.9)]'
                    : d.tier === 'heavy'
                      ? 'drop-shadow-[0_0_12px_rgba(249,115,22,0.85)]'
                      : d.tier === 'block'
                        ? 'drop-shadow-[0_0_14px_rgba(251,191,36,0.95)]'
                        : d.tier === 'heal'
                          ? 'drop-shadow-[0_0_14px_rgba(52,211,153,0.95)]'
                          : d.tier === 'time'
                            ? 'drop-shadow-[0_0_16px_rgba(125,211,252,0.95)]'
                            : 'drop-shadow-[0_0_8px_rgba(255,255,255,0.65)]';
          const particleColor =
            d.tier === 'crit' || d.tier === 'counter'
              ? 'bg-red-400'
              : d.tier === 'parry' || d.tier === 'dodge'
                ? 'bg-yellow-300'
                : d.tier === 'guard'
                  ? 'bg-sky-300'
                  : d.tier === 'heavy'
                    ? 'bg-orange-400'
                    : d.tier === 'block'
                      ? 'bg-amber-300'
                      : d.tier === 'heal'
                        ? 'bg-emerald-300'
                        : d.tier === 'time'
                          ? 'bg-sky-300'
                          : 'bg-white';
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
                    : d.tier === 'parry' || d.tier === 'counter'
                      ? 'text-3xl sm:text-5xl'
                      : d.tier === 'heavy' || d.tier === 'time'
                        ? 'text-3xl sm:text-4xl'
                        : 'text-2xl sm:text-3xl'
                }`}
                style={{
                  WebkitTextStroke: d.tier === 'crit' ? '2.5px #1a0604' : '2px #0f0a12'
                }}
              >
                {d.displayText ?? d.amount}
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

      {/* AAA Bottom Combat Dock */}
      {!winner && !judgmentUi.active && !severanceUi.active && (
        <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[97%] max-w-5xl flex flex-col items-center gap-1.5">
          <div className="text-[10px] font-arcade font-semibold tracking-[0.14em] uppercase text-stone-300/90 text-center bg-stone-950/82 px-3.5 py-0.5 hud-chamfer border border-white/10">
            WASD {playerSide === 'demon' || playerSide === 'mahoraga' || playerSide === 'krish' || playerSide === 'dwz' || playerSide === 'ocean' || playerSide === 'yuji' || playerSide === 'kartik' || playerSide === 'athrav' ? 'Move' : 'Fly'} · Shift {playerSide === 'demon' || playerSide === 'mahoraga' || playerSide === 'krish' || playerSide === 'dwz' || playerSide === 'ocean' || playerSide === 'yuji' || playerSide === 'kartik' || playerSide === 'athrav' ? 'Run' : 'Dash'} · Q / RMB Guard &amp; Parry · C Dodge Dash · Drag Orbit
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-3 py-2 hud-chamfer bg-stone-950/92 border border-amber-200/20 shadow-2xl">
            {buttons.map((atk) => {
              const cd = cooldowns[atk.slot] || 0;
              const cdPct = atk.cooldown > 0 ? Math.max(0, Math.min(100, (cd / atk.cooldown) * 100)) : 0;
              const frozenOut = timeStopUi.active && timeStopUi.owner !== 'left';
              const lockedDuringTs =
                timeStopUi.active && timeStopUi.owner === 'left' && atk.slot !== 'slash';
              const lockedByStasis = leftStasisActive;
              const usedOneTime = playerSide === 'kartik' && atk.slot === 'void' && leftKartikVoid;
              const isDisabled = usedOneTime || cd > 0 || frozenOut || lockedDuringTs || lockedByStasis || Boolean(roundBanner);
              return (
                <button
                  key={atk.slot}
                  disabled={isDisabled}
                  onClick={() => apiRef.current.triggerAttack(atk.slot)}
                  className={`relative overflow-hidden px-3.5 sm:px-4 py-2 hud-btn-skew text-xs font-bold uppercase border bg-gradient-to-r transition active:scale-95 whitespace-nowrap cursor-pointer ${
                    isDisabled
                      ? 'opacity-55 cursor-not-allowed from-stone-900 to-stone-950 border-stone-700 text-stone-400'
                      : `${atk.colorClass} hover:brightness-110 shadow-md`
                  }`}
                >
                  {cd > 0 && (
                    <div
                      className="pointer-events-none absolute inset-y-0 left-0 bg-black/55 transition-all duration-75"
                      style={{ width: `${cdPct}%` }}
                    />
                  )}
                  <div className="relative z-10 font-arcade font-extrabold text-[13px] tracking-[0.08em]">
                    {atk.name} <span className="opacity-75">[{atk.keyHint}]</span>
                  </div>
                  <div className="relative z-10 text-[10px] opacity-90 font-semibold tabular-nums">
                    {usedOneTime
                      ? 'USED'
                      : frozenOut
                        ? 'FROZEN'
                        : lockedByStasis
                          ? 'STASIS'
                          : lockedDuringTs
                            ? 'LOCKED'
                            : cd > 0
                              ? `${cd.toFixed(1)}s`
                              : atk.dmgText}
                  </div>
                </button>
              );
            })}

            <div className="hidden sm:block w-px h-8 bg-white/15 mx-1" aria-hidden="true" />

            {/* Guard / Perfect Parry button */}
            <button
              type="button"
              onPointerDown={() => apiRef.current.setGuard(true)}
              onPointerUp={() => apiRef.current.setGuard(false)}
              onPointerLeave={() => apiRef.current.setGuard(false)}
              className={`relative px-3.5 py-2 hud-btn-skew border transition active:scale-95 whitespace-nowrap cursor-pointer ${
                leftGuarding
                  ? 'from-sky-600 to-cyan-500 border-sky-100 text-white bg-gradient-to-r animate-guard-pulse'
                  : 'from-slate-900 to-sky-950 border-sky-400/50 text-sky-100 bg-gradient-to-r hover:brightness-115'
              }`}
            >
              <div className="font-arcade font-extrabold text-[13px] tracking-[0.08em] uppercase">
                Guard <span className="opacity-75">[Q]</span>
              </div>
              <div className="text-[10px] font-semibold opacity-85 uppercase">
                {leftGuarding ? 'ACTIVE' : 'Normal Only'}
              </div>
            </button>

            {/* Dodge Dash button */}
            <button
              type="button"
              disabled={dashCdUi > 0 || leftSpirit < 28}
              onClick={() => apiRef.current.triggerDash()}
              className={`relative overflow-hidden px-3.5 py-2 hud-btn-skew border bg-gradient-to-r transition active:scale-95 whitespace-nowrap cursor-pointer ${
                dashCdUi > 0 || leftSpirit < 28
                  ? 'opacity-50 cursor-not-allowed from-stone-900 to-stone-950 border-stone-700 text-stone-400'
                  : 'from-amber-900 to-stone-800 border-amber-300/60 text-amber-100 hover:brightness-115'
              }`}
            >
              <div className="font-arcade font-extrabold text-[13px] tracking-[0.08em] uppercase">
                Dash <span className="opacity-75">[C]</span>
              </div>
              <div className="text-[10px] font-semibold opacity-85 tabular-nums uppercase">
                {dashCdUi > 0 ? `${dashCdUi.toFixed(1)}s` : 'i-Frame'}
              </div>
            </button>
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
              {leftName} ({leftDisplayMaxHp} HP) vs {rightName} ({rightDisplayMaxHp} HP)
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
