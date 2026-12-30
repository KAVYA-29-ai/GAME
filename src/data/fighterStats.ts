export type FighterSide =
  | 'angel'
  | 'darkAngel'
  | 'demon'
  | 'mahoraga'
  | 'krish'
  | 'dwz'
  | 'ocean'
  | 'yuji'
  | 'kartik'
  | 'athrav'
  | 'kavya';

export const MAX_HP = 1200;
export const DARK_ANGEL_MAX_HP = 1200;
export const MAHORAGA_MAX_HP = 950;
export const KRISH_MAX_HP = 700;
export const DWZ_MAX_HP = 550;
export const OCEAN_MAX_HP = 700;
export const YUJI_MAX_HP = 950;
export const KARTIK_MAX_HP = 950;
export const ATHRAV_MAX_HP = 700;
export const KAVYA_MAX_HP = 950;

export function getFighterMaxHp(side: FighterSide): number {
  if (side === 'darkAngel') return DARK_ANGEL_MAX_HP;
  if (side === 'mahoraga') return MAHORAGA_MAX_HP;
  if (side === 'krish') return KRISH_MAX_HP;
  if (side === 'dwz') return DWZ_MAX_HP;
  if (side === 'ocean') return OCEAN_MAX_HP;
  if (side === 'yuji') return YUJI_MAX_HP;
  if (side === 'kartik') return KARTIK_MAX_HP;
  if (side === 'athrav') return ATHRAV_MAX_HP;
  if (side === 'kavya') return KAVYA_MAX_HP;
  return MAX_HP;
}

export function getFighterName(side: FighterSide): string {
  if (side === 'darkAngel') return 'Dark Seraphim';
  if (side === 'angel') return 'Seraphim';
  if (side === 'mahoraga') return 'Mahoraga';
  if (side === 'krish') return 'Krish';
  if (side === 'dwz') return 'Dwiz';
  if (side === 'ocean') return 'Ocean Queen';
  if (side === 'yuji') return 'Modulo Yuji';
  if (side === 'kartik') return 'Kartik';
  if (side === 'athrav') return 'Athrav';
  if (side === 'kavya') return 'Kvya';
  return 'Arch-Goat';
}
