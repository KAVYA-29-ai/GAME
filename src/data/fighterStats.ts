export type FighterSide =
  | 'angel'
  | 'darkAngel'
  | 'demon'
  | 'mahoraga'
  | 'krish'
  | 'dwz'
  | 'ocean'
  | 'yuji'
  | 'kartik';

export const MAX_HP = 999;
export const DARK_ANGEL_MAX_HP = MAX_HP * 2; // 1998 HP
export const MAHORAGA_MAX_HP = 1200;
export const KRISH_MAX_HP = 699;
export const DWZ_MAX_HP = 499;
export const OCEAN_MAX_HP = 699;
export const YUJI_MAX_HP = 1200;
export const KARTIK_MAX_HP = 1200;

export function getFighterMaxHp(side: FighterSide): number {
  if (side === 'darkAngel') return DARK_ANGEL_MAX_HP;
  if (side === 'mahoraga') return MAHORAGA_MAX_HP;
  if (side === 'krish') return KRISH_MAX_HP;
  if (side === 'dwz') return DWZ_MAX_HP;
  if (side === 'ocean') return OCEAN_MAX_HP;
  if (side === 'yuji') return YUJI_MAX_HP;
  if (side === 'kartik') return KARTIK_MAX_HP;
  return MAX_HP;
}

export function getFighterName(side: FighterSide): string {
  if (side === 'darkAngel') return 'Dark Seraphim';
  if (side === 'angel') return 'Seraphim';
  if (side === 'mahoraga') return 'Mahoraga';
  if (side === 'krish') return 'Krish';
  if (side === 'dwz') return 'DWZ';
  if (side === 'ocean') return 'Ocean Queen';
  if (side === 'yuji') return 'Modulo Yuji';
  if (side === 'kartik') return 'Kartik';
  return 'Arch-Goat';
}
