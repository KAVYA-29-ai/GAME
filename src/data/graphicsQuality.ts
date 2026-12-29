export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface GraphicsPreset {
  id: GraphicsQuality;
  label: string;
  shortLabel: string;
  hint: string;
  maxPixelRatio: number;
  antialias: boolean;
  shadows: boolean;
  shadowSize: number;
  postProcessing: boolean;
  envMap: boolean;
  anisotropy: number;
  rimLights: boolean;
  auraMotes: number;
  microBump: boolean;
  fxScale: number;
  allowDebris: boolean;
  precompile: boolean;
}

const STORAGE_KEY = 'mythic-arena-graphics';

export const GRAPHICS_PRESET_ORDER: GraphicsQuality[] = ['low', 'medium', 'high'];

export const GRAPHICS_PRESETS: Record<GraphicsQuality, GraphicsPreset> = {
  low: {
    id: 'low',
    label: 'Low',
    shortLabel: 'LOW',
    hint: '4GB phones & old laptops · Smooth FPS',
    maxPixelRatio: 1.0,
    antialias: false,
    shadows: false,
    shadowSize: 512,
    postProcessing: false,
    envMap: false,
    anisotropy: 1,
    rimLights: false,
    auraMotes: 0,
    microBump: false,
    fxScale: 0.4,
    allowDebris: false,
    precompile: false
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    shortLabel: 'MED',
    hint: 'Normal laptops & mid phones · Balanced',
    maxPixelRatio: 1.25,
    antialias: true,
    shadows: true,
    shadowSize: 1024,
    postProcessing: false,
    envMap: true,
    anisotropy: 4,
    rimLights: true,
    auraMotes: 12,
    microBump: false,
    fxScale: 0.65,
    allowDebris: true,
    precompile: true
  },
  high: {
    id: 'high',
    label: 'High',
    shortLabel: 'HIGH',
    hint: 'Strong PCs & flagships · Full AAA visuals',
    maxPixelRatio: 1.75,
    antialias: true,
    shadows: true,
    shadowSize: 2048,
    postProcessing: true,
    envMap: true,
    anisotropy: 8,
    rimLights: true,
    auraMotes: 26,
    microBump: true,
    fxScale: 1.0,
    allowDebris: true,
    precompile: true
  }
};

function isValidQuality(val: unknown): val is GraphicsQuality {
  return val === 'low' || val === 'medium' || val === 'high';
}

export function detectDefaultGraphicsQuality(): GraphicsQuality {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (isValidQuality(saved)) return saved;
  } catch {
    // Ignore storage access errors in restricted contexts
  }

  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'medium';
  }

  const nav = navigator as Navigator & { deviceMemory?: number };
  const memory = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined;
  const cores = typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined;
  const isTouchMobile =
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    window.matchMedia?.('(pointer: coarse)').matches;

  if ((memory !== undefined && memory <= 4) || (isTouchMobile && (memory === undefined || memory <= 6))) {
    return 'low';
  }
  if ((cores !== undefined && cores <= 4) || (memory !== undefined && memory <= 8)) {
    return 'medium';
  }
  return 'high';
}

export function saveGraphicsQuality(quality: GraphicsQuality): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, quality);
  } catch {
    // Ignore storage access errors in restricted contexts
  }
}
