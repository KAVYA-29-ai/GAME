import type { FighterSide } from './fighterStats';
import { getFighterMaxHp } from './fighterStats';

import portraitSeraphim from '../assets/images/portrait_seraphim_1798541254245.jpg';
import portraitDarkSeraphim from '../assets/images/portrait_dark_seraphim_1798541255074.jpg';
import portraitArchGoat from '../assets/images/portrait_arch_goat_1798541254193.jpg';
import portraitMahoraga from '../assets/images/portrait_mahoraga_1798541255701.jpg';
import portraitKrish from '../assets/images/portrait_krish_1798541255317.jpg';
import portraitDwz from '../assets/images/portrait_dwz_1798542431551.jpg';
import portraitOcean from '../assets/images/portrait_ocean_queen_1798542432530.jpg';
import portraitYuji from '../assets/images/portrait_modulo_yuji_1798543236729.jpg';
import portraitKartik from '../assets/images/portrait_kartik_1798551514866.jpg';
import portraitKavya from '../assets/images/portrait_kavya_1798635356708.jpg';
import portraitAthrav from '../assets/images/portrait_athrav_attached.png';
import menuArenaBackdrop from '../assets/images/menu_arena_backdrop_1798541256892.jpg';

export type RosterCategory = 'gods-demons' | 'super-human' | 'human';

export interface FighterProfile {
  id: FighterSide;
  name: string;
  shortName: string;
  category: RosterCategory;
  categoryLabel: string;
  hp: number;
  ultimate: string;
  fightingStyle: string;
  portrait: string;
  accentHex: string;
  accentText: string;
  panelGlow: string;
  nameplateBar: string;
  tileActiveBorder: string;
  fallbackGradient: string;
}

export interface CategoryMeta {
  id: RosterCategory;
  title: string;
  subtitle: string;
  description: string;
  accentHex: string;
  accentText: string;
  borderHover: string;
  glowGradient: string;
  coverPortrait: string;
  secondaryPortraits: string[];
}

export const MENU_BACKDROP_SRC = menuArenaBackdrop;

export const FIGHTER_ROSTER: FighterProfile[] = [
  {
    id: 'angel',
    name: 'Seraphim',
    shortName: 'SERAPHIM',
    category: 'gods-demons',
    categoryLabel: 'Gods & Demons',
    hp: getFighterMaxHp('angel'),
    ultimate: "Heaven's Judgment",
    fightingStyle: 'Celestial Volley',
    portrait: portraitSeraphim,
    accentHex: '#f5c65a',
    accentText: 'text-amber-200',
    panelGlow: 'from-amber-400/35 via-amber-500/12 to-transparent',
    nameplateBar: 'from-amber-300 via-yellow-100 to-amber-400',
    tileActiveBorder: 'border-amber-300 shadow-[0_0_22px_rgba(245,198,90,0.65)]',
    fallbackGradient: 'from-amber-900 via-stone-900 to-stone-950'
  },
  {
    id: 'darkAngel',
    name: 'Dark Seraphim',
    shortName: 'DARK SERAPHIM',
    category: 'gods-demons',
    categoryLabel: 'Gods & Demons',
    hp: getFighterMaxHp('darkAngel'),
    ultimate: 'Abyssal Judgment',
    fightingStyle: 'Cursed Spears',
    portrait: portraitDarkSeraphim,
    accentHex: '#f43f5e',
    accentText: 'text-rose-200',
    panelGlow: 'from-rose-600/40 via-red-700/14 to-transparent',
    nameplateBar: 'from-rose-400 via-rose-100 to-red-500',
    tileActiveBorder: 'border-rose-400 shadow-[0_0_22px_rgba(244,63,94,0.65)]',
    fallbackGradient: 'from-rose-950 via-stone-900 to-stone-950'
  },
  {
    id: 'demon',
    name: 'Arch-Goat',
    shortName: 'ARCH-GOAT',
    category: 'gods-demons',
    categoryLabel: 'Gods & Demons',
    hp: getFighterMaxHp('demon'),
    ultimate: 'Malevolent Domain',
    fightingStyle: 'Brutal Cleave',
    portrait: portraitArchGoat,
    accentHex: '#ea580c',
    accentText: 'text-orange-200',
    panelGlow: 'from-red-600/45 via-orange-600/16 to-transparent',
    nameplateBar: 'from-orange-400 via-red-200 to-red-600',
    tileActiveBorder: 'border-orange-400 shadow-[0_0_22px_rgba(234,88,12,0.65)]',
    fallbackGradient: 'from-red-950 via-stone-900 to-stone-950'
  },
  {
    id: 'mahoraga',
    name: 'Mahoraga',
    shortName: 'MAHORAGA',
    category: 'super-human',
    categoryLabel: 'Super Human',
    hp: getFighterMaxHp('mahoraga'),
    ultimate: 'Wheel of Severance',
    fightingStyle: 'Adaptation Blade',
    portrait: portraitMahoraga,
    accentHex: '#38bdf8',
    accentText: 'text-cyan-200',
    panelGlow: 'from-cyan-400/35 via-sky-600/14 to-transparent',
    nameplateBar: 'from-cyan-300 via-sky-100 to-amber-300',
    tileActiveBorder: 'border-cyan-300 shadow-[0_0_22px_rgba(56,189,248,0.65)]',
    fallbackGradient: 'from-cyan-950 via-slate-900 to-stone-950'
  },
  {
    id: 'yuji',
    name: 'Modulo Yuji',
    shortName: 'MODULO YUJI',
    category: 'super-human',
    categoryLabel: 'Super Human',
    hp: getFighterMaxHp('yuji'),
    ultimate: 'Fuga — Open',
    fightingStyle: 'Black Flash & Shrine',
    portrait: portraitYuji,
    accentHex: '#f43f5e',
    accentText: 'text-rose-200',
    panelGlow: 'from-rose-500/42 via-pink-600/16 to-transparent',
    nameplateBar: 'from-rose-500 via-pink-200 to-amber-300',
    tileActiveBorder: 'border-rose-400 shadow-[0_0_22px_rgba(244,63,94,0.72)]',
    fallbackGradient: 'from-rose-950 via-stone-900 to-stone-950'
  },
  {
    id: 'kartik',
    name: 'Kartik',
    shortName: 'KARTIK',
    category: 'super-human',
    categoryLabel: 'Super Human',
    hp: getFighterMaxHp('kartik'),
    ultimate: 'VOID (×1.5 DMG / 0.75 HP)',
    fightingStyle: 'Solar & VOID Sovereign',
    portrait: portraitKartik,
    accentHex: '#a855f7',
    accentText: 'text-amber-200',
    panelGlow: 'from-amber-500/38 via-violet-700/20 to-transparent',
    nameplateBar: 'from-red-800 via-amber-300 to-violet-500',
    tileActiveBorder: 'border-violet-400 shadow-[0_0_24px_rgba(168,85,247,0.75)]',
    fallbackGradient: 'from-[#4A0A14] via-stone-900 to-violet-950'
  },
  {
    id: 'kavya',
    name: 'Kvya',
    shortName: 'KVYA',
    category: 'super-human',
    categoryLabel: 'Super Human',
    hp: getFighterMaxHp('kavya'),
    ultimate: 'Fourth Wall',
    fightingStyle: 'Author of Reality',
    portrait: portraitKavya,
    accentHex: '#eab308',
    accentText: 'text-amber-200',
    panelGlow: 'from-amber-400/38 via-stone-800/24 to-transparent',
    nameplateBar: 'from-stone-200 via-amber-400 to-yellow-200',
    tileActiveBorder: 'border-amber-300 shadow-[0_0_24px_rgba(234,179,8,0.75)]',
    fallbackGradient: 'from-stone-950 via-zinc-900 to-amber-950'
  },
  {
    id: 'krish',
    name: 'Krish',
    shortName: 'KRISH',
    category: 'human',
    categoryLabel: 'Human',
    hp: getFighterMaxHp('krish'),
    ultimate: 'Dragon Rage Breath',
    fightingStyle: 'Katana & Dragon',
    portrait: portraitKrish,
    accentHex: '#f59e0b',
    accentText: 'text-amber-200',
    panelGlow: 'from-amber-500/42 via-orange-600/16 to-transparent',
    nameplateBar: 'from-amber-400 via-yellow-100 to-orange-500',
    tileActiveBorder: 'border-amber-400 shadow-[0_0_22px_rgba(245,158,11,0.7)]',
    fallbackGradient: 'from-amber-950 via-stone-900 to-stone-950'
  },
  {
    id: 'dwz',
    name: 'Dwiz',
    shortName: 'DWIZ',
    category: 'human',
    categoryLabel: 'Human',
    hp: getFighterMaxHp('dwz'),
    ultimate: 'Time Stop (5s)',
    fightingStyle: 'Stasis & Chrono',
    portrait: portraitDwz,
    accentHex: '#dc2626',
    accentText: 'text-amber-200',
    panelGlow: 'from-red-700/45 via-amber-500/18 to-transparent',
    nameplateBar: 'from-red-600 via-amber-200 to-yellow-500',
    tileActiveBorder: 'border-amber-300 shadow-[0_0_22px_rgba(220,38,38,0.7)]',
    fallbackGradient: 'from-red-950 via-stone-900 to-stone-950'
  },
  {
    id: 'ocean',
    name: 'Ocean Queen',
    shortName: 'OCEAN QUEEN',
    category: 'human',
    categoryLabel: 'Human',
    hp: getFighterMaxHp('ocean'),
    ultimate: 'Tsunami',
    fightingStyle: 'Tidal Sovereign',
    portrait: portraitOcean,
    accentHex: '#06b6d4',
    accentText: 'text-cyan-200',
    panelGlow: 'from-cyan-500/42 via-blue-700/18 to-transparent',
    nameplateBar: 'from-cyan-300 via-sky-100 to-blue-500',
    tileActiveBorder: 'border-cyan-300 shadow-[0_0_22px_rgba(6,182,212,0.72)]',
    fallbackGradient: 'from-cyan-950 via-blue-950 to-slate-950'
  },
  {
    id: 'athrav',
    name: 'Athrav',
    shortName: 'ATHRAV',
    category: 'human',
    categoryLabel: 'Human',
    hp: getFighterMaxHp('athrav'),
    ultimate: 'Lion Awakening',
    fightingStyle: 'Golden Lion Sovereign',
    portrait: portraitAthrav,
    accentHex: '#f59e0b',
    accentText: 'text-amber-200',
    panelGlow: 'from-amber-400/45 via-yellow-600/18 to-transparent',
    nameplateBar: 'from-amber-300 via-yellow-100 to-orange-500',
    tileActiveBorder: 'border-amber-300 shadow-[0_0_24px_rgba(251,191,36,0.78)]',
    fallbackGradient: 'from-amber-950 via-yellow-950 to-stone-950'
  }
];

export const ROSTER_CATEGORIES: CategoryMeta[] = [
  {
    id: 'gods-demons',
    title: 'Gods & Demons',
    subtitle: '3 Fighters',
    description: 'Seraphim, Dark Seraphim, and Arch-Goat command divine and abyssal realms.',
    accentHex: '#ef4444',
    accentText: 'text-rose-200',
    borderHover: 'hover:border-rose-400/80',
    glowGradient: 'from-rose-600/30 via-amber-500/12 to-transparent',
    coverPortrait: portraitArchGoat,
    secondaryPortraits: [portraitSeraphim, portraitDarkSeraphim]
  },
  {
    id: 'super-human',
    title: 'Super Human',
    subtitle: '4 Fighters',
    description: 'Mahoraga, Modulo Yuji, Kartik, and Kvya command adaptation, Shrine flames, VOID Awakening, and reality-bending ink.',
    accentHex: '#38bdf8',
    accentText: 'text-cyan-200',
    borderHover: 'hover:border-cyan-300/80',
    glowGradient: 'from-cyan-500/30 via-amber-400/10 to-transparent',
    coverPortrait: portraitMahoraga,
    secondaryPortraits: [portraitYuji, portraitKartik, portraitKavya]
  },
  {
    id: 'human',
    title: 'Human',
    subtitle: '4 Fighters',
    description: 'Krish, Dwiz, Ocean Queen, and Athrav wield dragon fire, temporal mastery, tides, and the golden lion spirit.',
    accentHex: '#f59e0b',
    accentText: 'text-amber-200',
    borderHover: 'hover:border-amber-300/80',
    glowGradient: 'from-amber-500/35 via-orange-500/12 to-transparent',
    coverPortrait: portraitKrish,
    secondaryPortraits: [portraitDwz, portraitOcean, portraitAthrav]
  }
];

export function getFighterProfile(id: FighterSide): FighterProfile {
  return FIGHTER_ROSTER.find((f) => f.id === id) || FIGHTER_ROSTER[0];
}

export function getCategoryMeta(id: RosterCategory): CategoryMeta {
  return ROSTER_CATEGORIES.find((c) => c.id === id) || ROSTER_CATEGORIES[0];
}

export function getFightersByCategory(category: RosterCategory): FighterProfile[] {
  return FIGHTER_ROSTER.filter((f) => f.category === category);
}
