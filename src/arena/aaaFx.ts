import * as THREE from 'three';
import { GRAPHICS_PRESETS, type GraphicsQuality } from '../data/graphicsQuality';

interface Spark {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  life: number;
  baseScale: number;
  color: THREE.Color;
}

interface DustPuff {
  active: boolean;
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
}

interface ShockRing {
  active: boolean;
  mesh: THREE.Mesh;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
}

interface DebrisPiece {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  scale: number;
  age: number;
  life: number;
}

interface SlashArc {
  active: boolean;
  mesh: THREE.Mesh;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
}

function createRadialShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(0, 0, 0, 0.72)');
  g.addColorStop(0.45, 'rgba(0, 0, 0, 0.42)');
  g.addColorStop(0.78, 'rgba(0, 0, 0, 0.12)');
  g.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftRingTexture(innerColor: string, edgeColor: string): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.24, size / 2, size / 2, size * 0.49);
  g.addColorStop(0.0, 'rgba(0,0,0,0)');
  g.addColorStop(0.55, innerColor);
  g.addColorStop(0.82, edgeColor);
  g.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarFlareTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const core = ctx.createRadialGradient(cx, cy, 2, cx, cy, 48);
  core.addColorStop(0, 'rgba(255,255,255,1)');
  core.addColorStop(0.28, 'rgba(255,235,190,0.75)');
  core.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 4);
    const len = i % 2 === 0 ? 60 : 40;
    const thick = i % 2 === 0 ? 6 : 3.5;
    const lg = ctx.createLinearGradient(-len, 0, len, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)');
    lg.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    lg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(-len, -thick * 0.5, len * 2, thick);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDustTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0.0, 'rgba(218, 198, 174, 0.72)');
  g.addColorStop(0.45, 'rgba(148, 128, 108, 0.42)');
  g.addColorStop(1.0, 'rgba(80, 66, 54, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface AaaFighterAnchor {
  shadow: THREE.Mesh;
  ring: THREE.Mesh;
  shield: THREE.Mesh;
  update: (pos: THREE.Vector3, guarding: boolean, parryFlash: number, t: number, scale?: number) => void;
}

export interface AaaFxHandle {
  spawnHitSparks: (origin: THREE.Vector3, dir: THREE.Vector3, count: number, colorHex: number, speed?: number) => void;
  spawnShockwave: (pos: THREE.Vector3, colorHex: number, startScale: number, endScale: number, life?: number, flat?: boolean, opacity?: number) => void;
  spawnImpactFlare: (pos: THREE.Vector3, colorHex: number, size: number, life?: number) => void;
  spawnDustBurst: (pos: THREE.Vector3, count: number, spread?: number) => void;
  spawnStoneDebris: (pos: THREE.Vector3, count: number, force?: number) => void;
  spawnDashBurst: (pos: THREE.Vector3, moveDir: THREE.Vector3, colorHex: number) => void;
  createFighterAnchor: (colorHex: number) => AaaFighterAnchor;
  update: (dt: number, camera: THREE.Camera) => void;
  dispose: () => void;
}

export function createAaaFxSystem(
  scene: THREE.Scene,
  options?: { quality?: GraphicsQuality }
): AaaFxHandle {
  const preset = GRAPHICS_PRESETS[options?.quality ?? 'high'];
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  scene.add(root);

  const shadowTex = createRadialShadowTexture();
  const flareTex = createStarFlareTexture();
  const dustTex = createDustTexture();
  const p1RingTex = createSoftRingTexture('rgba(255,196,86,0.52)', 'rgba(245,158,11,0.12)');
  const p2RingTex = createSoftRingTexture('rgba(244,63,94,0.5)', 'rgba(225,29,72,0.12)');
  disposables.push(shadowTex, flareTex, dustTex, p1RingTex, p2RingTex);

  // 1. Pooled instanced directional spark streaks
  const SPARK_COUNT = 180;
  const sparkGeo = new THREE.BoxGeometry(0.036, 0.036, 0.42);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, SPARK_COUNT);
  sparkMesh.frustumCulled = false;
  sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(sparkMesh);
  disposables.push(sparkGeo, sparkMat);

  const sparks: Spark[] = [];
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  const initColor = new THREE.Color(0xffffff);
  for (let i = 0; i < SPARK_COUNT; i++) {
    sparks.push({
      active: false,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      age: 0,
      life: 0.35,
      baseScale: 1,
      color: new THREE.Color(0xffffff)
    });
    sparkMesh.setMatrixAt(i, zeroMat);
    sparkMesh.setColorAt(i, initColor);
  }
  sparkMesh.instanceMatrix.needsUpdate = true;
  if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;

  // 2. Pooled instanced stone debris chunks kicked up on slams/crits/parries
  const DEBRIS_COUNT = 48;
  const debrisGeo = new THREE.DodecahedronGeometry(0.11, 0);
  const debrisMat = new THREE.MeshStandardMaterial({
    color: 0x5c4c3d,
    roughness: 0.92,
    metalness: 0.06,
    flatShading: true
  });
  const debrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, DEBRIS_COUNT);
  debrisMesh.castShadow = preset.shadows && preset.allowDebris;
  debrisMesh.frustumCulled = false;
  debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(debrisMesh);
  disposables.push(debrisGeo, debrisMat);

  const debris: DebrisPiece[] = [];
  for (let i = 0; i < DEBRIS_COUNT; i++) {
    debris.push({
      active: false,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      rotVel: new THREE.Vector3(),
      scale: 1,
      age: 0,
      life: 0.9
    });
    debrisMesh.setMatrixAt(i, zeroMat);
  }
  debrisMesh.instanceMatrix.needsUpdate = true;

  // 3. Pooled ground shockwave rings
  const ringGeo = new THREE.RingGeometry(0.68, 1.0, 48);
  disposables.push(ringGeo);
  const rings: ShockRing[] = [];
  for (let i = 0; i < 12; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.visible = false;
    root.add(mesh);
    disposables.push(mat);
    rings.push({ active: false, mesh, age: 0, life: 0.45, startScale: 0.4, endScale: 4.0, baseOpacity: 0.85 });
  }

  // 4. Pooled impact star flares
  const flareGeo = new THREE.PlaneGeometry(1, 1);
  disposables.push(flareGeo);
  const flares: SlashArc[] = [];
  for (let i = 0; i < 10; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: flareTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false
    });
    const mesh = new THREE.Mesh(flareGeo, mat);
    mesh.visible = false;
    mesh.renderOrder = 20;
    root.add(mesh);
    disposables.push(mat);
    flares.push({ active: false, mesh, age: 0, life: 0.24, startScale: 1, endScale: 3 });
  }

  // 5. Pooled dust puffs
  const dustGeo = new THREE.PlaneGeometry(1, 1);
  disposables.push(dustGeo);
  const dusts: DustPuff[] = [];
  for (let i = 0; i < 36; i++) {
    const mat = new THREE.MeshBasicMaterial({
      map: dustTex,
      color: 0xc2ab90,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(dustGeo, mat);
    mesh.visible = false;
    root.add(mesh);
    disposables.push(mat);
    dusts.push({
      active: false,
      mesh,
      vel: new THREE.Vector3(),
      age: 0,
      life: 0.75,
      startScale: 0.5,
      endScale: 2.2
    });
  }

  // Shared scratch math objects (zero GC in loop)
  const _dummy = new THREE.Object3D();
  const _look = new THREE.Vector3();
  const _tmpCol = new THREE.Color();
  const _anchorGeo = new THREE.PlaneGeometry(3.2, 3.2);
  const _ringAnchorGeo = new THREE.PlaneGeometry(2.9, 2.9);
  const _shieldGeo = new THREE.IcosahedronGeometry(1.55, 2);
  disposables.push(_anchorGeo, _ringAnchorGeo, _shieldGeo);

  let sparkCursor = 0;
  let debrisCursor = 0;
  let dustCursor = 0;
  let ringCursor = 0;
  let flareCursor = 0;

  const spawnHitSparks = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    count: number,
    colorHex: number,
    speed = 11.5
  ) => {
    const scaledCount = Math.max(1, Math.round(count * preset.fxScale));
    const nDir = dir.lengthSq() > 0.001 ? dir.clone().normalize() : new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < scaledCount; i++) {
      const s = sparks[sparkCursor];
      sparkCursor = (sparkCursor + 1) % SPARK_COUNT;
      s.active = true;
      s.pos.copy(origin);
      s.pos.x += (Math.random() - 0.5) * 0.25;
      s.pos.y += (Math.random() - 0.5) * 0.3;
      s.pos.z += (Math.random() - 0.5) * 0.25;

      const spread = 1.15;
      s.vel.set(
        nDir.x + (Math.random() - 0.5) * spread * 1.8,
        nDir.y + Math.random() * 0.95 + 0.15,
        nDir.z + (Math.random() - 0.5) * spread * 1.8
      ).normalize().multiplyScalar(speed * (0.45 + Math.random() * 0.85));

      s.age = 0;
      s.life = 0.22 + Math.random() * 0.28;
      s.baseScale = 0.65 + Math.random() * 1.15;
      s.color.setHex(colorHex).multiplyScalar(1.35 + Math.random() * 0.7);
    }
  };

  const spawnShockwave = (
    pos: THREE.Vector3,
    colorHex: number,
    startScale: number,
    endScale: number,
    life = 0.42,
    flat = true,
    opacity = 0.9
  ) => {
    const r = rings[ringCursor];
    ringCursor = (ringCursor + 1) % rings.length;
    r.active = true;
    r.age = 0;
    r.life = life;
    r.startScale = startScale;
    r.endScale = endScale;
    r.baseOpacity = opacity;
    r.mesh.visible = true;
    r.mesh.position.copy(pos);
    if (flat) {
      r.mesh.position.y = Math.max(0.05, pos.y);
      r.mesh.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2);
    } else {
      r.mesh.rotation.set(Math.random() * 0.7, Math.random() * Math.PI, Math.random() * 0.7);
    }
    const mat = r.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(colorHex).multiplyScalar(1.55);
    mat.opacity = opacity;
    r.mesh.scale.setScalar(startScale);
  };

  const spawnImpactFlare = (pos: THREE.Vector3, colorHex: number, size: number, life = 0.2) => {
    const f = flares[flareCursor];
    flareCursor = (flareCursor + 1) % flares.length;
    f.active = true;
    f.age = 0;
    f.life = life;
    f.startScale = size * 0.55;
    f.endScale = size * 1.75;
    f.mesh.visible = true;
    f.mesh.position.copy(pos);
    const mat = f.mesh.material as THREE.MeshBasicMaterial;
    mat.color.setHex(colorHex).multiplyScalar(1.8);
    mat.opacity = 1;
    f.mesh.scale.setScalar(f.startScale);
  };

  const spawnDustBurst = (pos: THREE.Vector3, count: number, spread = 4.2) => {
    const scaledCount = Math.max(1, Math.round(count * preset.fxScale));
    for (let i = 0; i < scaledCount; i++) {
      const d = dusts[dustCursor];
      dustCursor = (dustCursor + 1) % dusts.length;
      const a = Math.random() * Math.PI * 2;
      const sp = spread * (0.4 + Math.random() * 0.75);
      d.active = true;
      d.age = 0;
      d.life = 0.5 + Math.random() * 0.45;
      d.startScale = 0.45 + Math.random() * 0.35;
      d.endScale = 1.65 + Math.random() * 1.35;
      d.mesh.visible = true;
      d.mesh.position.set(pos.x + Math.cos(a) * 0.35, 0.24 + Math.random() * 0.22, pos.z + Math.sin(a) * 0.35);
      d.vel.set(Math.cos(a) * sp, 0.7 + Math.random() * 1.15, Math.sin(a) * sp);
      (d.mesh.material as THREE.MeshBasicMaterial).opacity = 0.52;
    }
  };

  const spawnStoneDebris = (pos: THREE.Vector3, count: number, force = 6.2) => {
    if (!preset.allowDebris) return;
    const scaledCount = Math.max(1, Math.round(count * preset.fxScale));
    for (let i = 0; i < scaledCount; i++) {
      const p = debris[debrisCursor];
      debrisCursor = (debrisCursor + 1) % DEBRIS_COUNT;
      const a = Math.random() * Math.PI * 2;
      const spd = force * (0.45 + Math.random() * 0.7);
      p.active = true;
      p.age = 0;
      p.life = 0.65 + Math.random() * 0.55;
      p.pos.set(pos.x + Math.cos(a) * 0.3, 0.14 + Math.random() * 0.18, pos.z + Math.sin(a) * 0.3);
      p.vel.set(Math.cos(a) * spd, 3.2 + Math.random() * 4.4, Math.sin(a) * spd);
      p.rot.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      p.rotVel.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
      p.scale = 0.65 + Math.random() * 1.25;
    }
  };

  const spawnDashBurst = (pos: THREE.Vector3, moveDir: THREE.Vector3, colorHex: number) => {
    const rev = moveDir.lengthSq() > 0.001 ? moveDir.clone().negate().normalize() : new THREE.Vector3(0, 0, -1);
    spawnHitSparks(new THREE.Vector3(pos.x, 1.0, pos.z), rev, 18, colorHex, 8.2);
    spawnDustBurst(new THREE.Vector3(pos.x, 0.1, pos.z), 8, 3.6);
    spawnShockwave(new THREE.Vector3(pos.x, 0.08, pos.z), colorHex, 0.35, 2.35, 0.32, true, 0.7);
  };

  const createFighterAnchor = (colorHex: number): AaaFighterAnchor => {
    const isWarm = colorHex === 0xf59e0b;
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    const shadow = new THREE.Mesh(_anchorGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    root.add(shadow);

    const ringMat = new THREE.MeshBasicMaterial({
      map: isWarm ? p1RingTex : p2RingTex,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3
    });
    const ring = new THREE.Mesh(_ringAnchorGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.025;
    root.add(ring);

    const shieldMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0,
      wireframe: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const shield = new THREE.Mesh(_shieldGeo, shieldMat);
    shield.visible = false;
    root.add(shield);

    disposables.push(shadowMat, ringMat, shieldMat);

    return {
      shadow,
      ring,
      shield,
      update: (pos, guarding, parryFlash, t, scale = 1) => {
        shadow.position.x = pos.x;
        shadow.position.z = pos.z;
        const hFactor = Math.max(0.45, 1 - Math.max(0, pos.y) * 0.14);
        shadow.scale.setScalar(scale * hFactor);
        shadowMat.opacity = 0.78 * hFactor;

        ring.position.x = pos.x;
        ring.position.z = pos.z;
        ring.rotation.z = t * 0.35;
        ring.scale.setScalar(scale * (1 + Math.sin(t * 2.8) * 0.04));
        ringMat.opacity = guarding ? 0.92 : 0.42;

        if (guarding || parryFlash > 0) {
          shield.visible = true;
          shield.position.set(pos.x, pos.y + 1.55, pos.z);
          shield.rotation.y = t * 2.4;
          shield.rotation.x = Math.sin(t * 1.9) * 0.3;
          const pBoost = Math.min(1, parryFlash);
          shieldMat.color.setHex(pBoost > 0.1 ? 0xffffff : colorHex);
          shieldMat.opacity = Math.max(guarding ? 0.32 : 0, pBoost * 0.85);
          shield.scale.setScalar(1.0 + pBoost * 0.42 + Math.sin(t * 14) * 0.025);
        } else {
          shield.visible = false;
        }
      }
    };
  };

  const update = (dt: number, camera: THREE.Camera) => {
    // Sparks
    let sparkDirty = false;
    for (let i = 0; i < SPARK_COUNT; i++) {
      const s = sparks[i];
      if (!s.active) continue;
      sparkDirty = true;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        sparkMesh.setMatrixAt(i, zeroMat);
        continue;
      }
      s.vel.y -= 18.0 * dt;
      s.vel.multiplyScalar(Math.exp(-2.8 * dt));
      s.pos.addScaledVector(s.vel, dt);
      if (s.pos.y < 0.04) {
        s.pos.y = 0.04;
        s.vel.y = Math.abs(s.vel.y) * 0.42;
      }
      const p = 1 - s.age / s.life;
      _dummy.position.copy(s.pos);
      _look.copy(s.pos).add(s.vel);
      _dummy.lookAt(_look);
      const speedScale = Math.min(2.6, Math.max(0.4, s.vel.length() * 0.12));
      _dummy.scale.set(p * s.baseScale, p * s.baseScale, p * speedScale * s.baseScale);
      _dummy.updateMatrix();
      sparkMesh.setMatrixAt(i, _dummy.matrix);
      _tmpCol.copy(s.color).multiplyScalar(p);
      sparkMesh.setColorAt(i, _tmpCol);
    }
    if (sparkDirty) {
      sparkMesh.instanceMatrix.needsUpdate = true;
      if (sparkMesh.instanceColor) sparkMesh.instanceColor.needsUpdate = true;
    }

    // Debris
    let debrisDirty = false;
    for (let i = 0; i < DEBRIS_COUNT; i++) {
      const d = debris[i];
      if (!d.active) continue;
      debrisDirty = true;
      d.age += dt;
      if (d.age >= d.life) {
        d.active = false;
        debrisMesh.setMatrixAt(i, zeroMat);
        continue;
      }
      d.vel.y -= 19.5 * dt;
      d.pos.addScaledVector(d.vel, dt);
      if (d.pos.y < 0.08) {
        d.pos.y = 0.08;
        d.vel.y = Math.abs(d.vel.y) * 0.36;
        d.vel.x *= 0.72;
        d.vel.z *= 0.72;
      }
      d.rot.x += d.rotVel.x * dt;
      d.rot.y += d.rotVel.y * dt;
      d.rot.z += d.rotVel.z * dt;
      const p = 1 - d.age / d.life;
      _dummy.position.copy(d.pos);
      _dummy.rotation.copy(d.rot);
      _dummy.scale.setScalar(d.scale * Math.min(1, p * 2.2));
      _dummy.updateMatrix();
      debrisMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (debrisDirty) debrisMesh.instanceMatrix.needsUpdate = true;

    // Shockwaves
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      if (!r.active) continue;
      r.age += dt;
      const p = Math.min(1, r.age / r.life);
      if (p >= 1) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const ease = 1 - Math.pow(1 - p, 3);
      r.mesh.scale.setScalar(THREE.MathUtils.lerp(r.startScale, r.endScale, ease));
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * r.baseOpacity;
    }

    // Impact star flares
    for (let i = 0; i < flares.length; i++) {
      const f = flares[i];
      if (!f.active) continue;
      f.age += dt;
      const p = Math.min(1, f.age / f.life);
      if (p >= 1) {
        f.active = false;
        f.mesh.visible = false;
        continue;
      }
      f.mesh.quaternion.copy(camera.quaternion);
      f.mesh.scale.setScalar(THREE.MathUtils.lerp(f.startScale, f.endScale, 1 - Math.pow(1 - p, 2)));
      (f.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - p;
    }

    // Dust puffs
    for (let i = 0; i < dusts.length; i++) {
      const d = dusts[i];
      if (!d.active) continue;
      d.age += dt;
      const p = Math.min(1, d.age / d.life);
      if (p >= 1) {
        d.active = false;
        d.mesh.visible = false;
        continue;
      }
      d.vel.multiplyScalar(Math.exp(-3.4 * dt));
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.quaternion.copy(camera.quaternion);
      d.mesh.scale.setScalar(THREE.MathUtils.lerp(d.startScale, d.endScale, p));
      (d.mesh.material as THREE.MeshBasicMaterial).opacity = Math.sin((1 - p) * Math.PI * 0.5) * 0.45;
    }
  };

  return {
    spawnHitSparks,
    spawnShockwave,
    spawnImpactFlare,
    spawnDustBurst,
    spawnStoneDebris,
    spawnDashBurst,
    createFighterAnchor,
    update,
    dispose: () => {
      scene.remove(root);
      disposables.forEach((d) => d.dispose());
    }
  };
}
