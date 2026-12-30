import * as THREE from 'three';
import type { FighterSide } from '../data/fighterStats';
import { GRAPHICS_PRESETS, type GraphicsQuality } from '../data/graphicsQuality';

export interface FighterAaaTheme {
  rimColor: number;
  auraColor: number;
  auraSize: number;
  lightIntensity: number;
}

export function getFighterAaaTheme(side: FighterSide): FighterAaaTheme {
  switch (side) {
    case 'angel':
      return { rimColor: 0xffd770, auraColor: 0xffe49c, auraSize: 0.085, lightIntensity: 1.4 };
    case 'darkAngel':
      return { rimColor: 0xff2f58, auraColor: 0xff4d6d, auraSize: 0.095, lightIntensity: 1.5 };
    case 'demon':
      return { rimColor: 0xff621a, auraColor: 0xff8c38, auraSize: 0.1, lightIntensity: 1.55 };
    case 'mahoraga':
      return { rimColor: 0x45d8ff, auraColor: 0xffdf7a, auraSize: 0.09, lightIntensity: 1.35 };
    case 'yuji':
      return { rimColor: 0xff2e66, auraColor: 0xff6688, auraSize: 0.095, lightIntensity: 1.45 };
    case 'krish':
      return { rimColor: 0xffaa28, auraColor: 0xffd56a, auraSize: 0.09, lightIntensity: 1.35 };
    case 'dwz':
      return { rimColor: 0xd9a83c, auraColor: 0xffd35e, auraSize: 0.085, lightIntensity: 1.35 };
    case 'ocean':
      return { rimColor: 0x22d3ee, auraColor: 0x7dd3fc, auraSize: 0.09, lightIntensity: 1.4 };
    case 'kartik':
      return { rimColor: 0xf5b942, auraColor: 0xffd86e, auraSize: 0.09, lightIntensity: 1.3 };
    case 'athrav':
      return { rimColor: 0xffb32c, auraColor: 0xffd56a, auraSize: 0.095, lightIntensity: 1.45 };
    case 'kavya':
      return { rimColor: 0xf4c542, auraColor: 0xffe484, auraSize: 0.09, lightIntensity: 1.38 };
  }
}

function createMicroGrainBumpTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < img.data.length; i += 4) {
    const n = 108 + Math.floor(rand() * 42);
    img.data[i] = n;
    img.data[i + 1] = n;
    img.data[i + 2] = n;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // Subtle diagonal micro-weave for fabric/brushed armor crispness
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let i = -size; i < size * 2; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - size, size);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createSoftAuraMoteTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.35, 'rgba(255,245,220,0.65)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface FighterAaaPresence {
  update: (dt: number, t: number, pos: THREE.Vector3, hpRatio: number, boost?: number) => void;
  setAccentColor: (rimHex: number, auraHex: number) => void;
  dispose: () => void;
}

export interface AaaCharacterSystem {
  enhanceFighter: (rootObj: THREE.Object3D, side: FighterSide) => FighterAaaPresence;
  dispose: () => void;
}

export function createAaaCharacterSystem(
  scene: THREE.Scene,
  options?: { quality?: GraphicsQuality }
): AaaCharacterSystem {
  const preset = GRAPHICS_PRESETS[options?.quality ?? 'high'];
  const microBump = preset.microBump ? createMicroGrainBumpTexture() : null;
  const moteTex = preset.auraMotes > 0 ? createSoftAuraMoteTexture() : null;
  const presences: FighterAaaPresence[] = [];

  const enhanceFighter = (rootObj: THREE.Object3D, side: FighterSide): FighterAaaPresence => {
    const theme = getFighterAaaTheme(side);
    const skipMaterialOverride = Boolean(rootObj.userData?.preserveMorphMaterials);

    // 1. Upgrade materials for cohesive AAA PBR specular, metallic gleam & micro-detail
    rootObj.traverse((node) => {
      if (!(node instanceof THREE.Mesh)) return;
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      let isFxLike = false;

      for (const m of mats) {
        if (!m) continue;
        if (m.blending === THREE.AdditiveBlending || (m.transparent && m.opacity < 0.85)) {
          isFxLike = true;
          continue;
        }
        if (skipMaterialOverride) continue;

        if (m instanceof THREE.MeshStandardMaterial || m instanceof THREE.MeshPhysicalMaterial) {
          const isMetal = m.metalness >= 0.48;
          if (isMetal) {
            m.envMapIntensity = Math.max(m.envMapIntensity, preset.envMap ? 1.62 : 0.9);
            m.roughness = Math.max(0.16, Math.min(m.roughness, 0.34));
          } else {
            m.envMapIntensity = Math.max(m.envMapIntensity, preset.envMap ? 0.86 : 0.4);
            // Add subtle micro-grain bump on High quality for zero plastic look
            if (microBump && !m.normalMap && !m.bumpMap && m.roughness > 0.25) {
              m.bumpMap = microBump;
              m.bumpScale = 0.014;
            }
          }
          if (m instanceof THREE.MeshPhysicalMaterial && isMetal && preset.envMap) {
            m.clearcoat = Math.max(m.clearcoat, 0.45);
            m.clearcoatRoughness = Math.min(m.clearcoatRoughness, 0.22);
          }
          m.needsUpdate = true;
        }
      }

      if (!isFxLike) {
        node.castShadow = preset.shadows;
        node.receiveShadow = preset.shadows;
      }
    });

    // 2. Dynamic character rim/aura point light (disabled on Low for mobile GPUs)
    const rimLight = preset.rimLights
      ? new THREE.PointLight(theme.rimColor, theme.lightIntensity, 8.2, 1.75)
      : null;
    if (rimLight) {
      rimLight.position.set(0, 2.2, 0.8);
      scene.add(rimLight);
    }

    // 3. Spiraling ambient character aura motes scaled by preset
    const MOTE_COUNT = preset.auraMotes;
    let moteGeo: THREE.BufferGeometry | null = null;
    let moteMat: THREE.PointsMaterial | null = null;
    let motes: THREE.Points | null = null;
    const moteSeeds = MOTE_COUNT > 0 ? new Float32Array(MOTE_COUNT * 3) : null;

    if (MOTE_COUNT > 0 && moteTex && moteSeeds) {
      moteGeo = new THREE.BufferGeometry();
      const motePos = new Float32Array(MOTE_COUNT * 3);
      for (let i = 0; i < MOTE_COUNT; i++) {
        const a = (i / MOTE_COUNT) * Math.PI * 2 + Math.random() * 0.6;
        const rad = 0.72 + Math.random() * 0.92;
        const spd = 0.65 + Math.random() * 0.95;
        moteSeeds[i * 3] = a;
        moteSeeds[i * 3 + 1] = rad;
        moteSeeds[i * 3 + 2] = spd;
        motePos[i * 3] = Math.cos(a) * rad;
        motePos[i * 3 + 1] = Math.random() * 3.1;
        motePos[i * 3 + 2] = Math.sin(a) * rad;
      }
      moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
      moteMat = new THREE.PointsMaterial({
        map: moteTex,
        color: theme.auraColor,
        size: theme.auraSize * 2.1,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      motes = new THREE.Points(moteGeo, moteMat);
      motes.frustumCulled = false;
      scene.add(motes);
    }

    const presence: FighterAaaPresence = {
      update: (dt, t, pos, hpRatio, boost = 0) => {
        const rage = hpRatio < 0.3 ? 1.0 - hpRatio / 0.3 : 0;
        const energy = 1.0 + rage * 0.85 + boost * 1.1;

        if (rimLight) {
          rimLight.position.set(
            pos.x + Math.sin(t * 1.4) * 0.45,
            pos.y + 2.05,
            pos.z + Math.cos(t * 1.1) * 0.55
          );
          rimLight.intensity =
            theme.lightIntensity * (0.85 + 0.15 * Math.sin(t * 3.2)) * Math.min(2.1, energy);
        }

        if (motes && moteMat && moteGeo && moteSeeds) {
          motes.position.set(pos.x, pos.y, pos.z);
          moteMat.opacity = Math.min(0.9, 0.36 + rage * 0.35 + boost * 0.35);

          const attr = moteGeo.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < MOTE_COUNT; i++) {
            const baseA = moteSeeds[i * 3];
            const rad = moteSeeds[i * 3 + 1] * (1 + boost * 0.18);
            const spd = moteSeeds[i * 3 + 2] * energy;
            let y = attr.getY(i) + dt * spd;
            if (y > 3.25) y = 0.08;
            const ang = baseA + t * (0.8 + rage * 0.7) + y * 0.45;
            attr.setXYZ(i, Math.cos(ang) * rad, y, Math.sin(ang) * rad);
          }
          attr.needsUpdate = true;
        }
      },
      setAccentColor: (rimHex, auraHex) => {
        rimLight?.color.setHex(rimHex);
        moteMat?.color.setHex(auraHex);
      },
      dispose: () => {
        if (rimLight) scene.remove(rimLight);
        if (motes) scene.remove(motes);
        moteGeo?.dispose();
        moteMat?.dispose();
      }
    };
    presences.push(presence);
    return presence;
  };

  return {
    enhanceFighter,
    dispose: () => {
      presences.forEach((p) => p.dispose());
      microBump?.dispose();
      moteTex?.dispose();
    }
  };
}
