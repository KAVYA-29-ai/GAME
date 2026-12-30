import * as THREE from 'three';
import {
  NOISE_GLSL,
  applySpinKickPose,
  buildFacelessGhostRig,
  buildKavyaCharacterRig,
  createBeveledBox,
  createCurvedPaperGeo,
  createHoloCardTex,
  createInkBuildingTex,
  createKickFlameArcGeo,
  createLetterAtlasTex,
  createPaperPageMaps,
  createSoftCircleTex,
  createSparkStreakTex,
  createTornScrapGeo,
  createVoidTextTex
} from './kavyaShared';

export type KavyaAction = 'idle' | 'strike' | 'jackpot' | 'realitybend' | 'fourthwall';

export interface KavyaImpactInfo {
  kind: 'strike' | 'realitybend' | 'fourthwall';
  worldPos: THREE.Vector3;
  radius: number;
  damage: number;
  knock: number;
  unblockable: boolean;
}

export interface KavyaFighterOptions {
  scene: THREE.Scene;
  anisotropy?: number;
  arenaRadius?: number;
  scale?: number;
  onImpact?: (info: KavyaImpactInfo) => void;
  onJackpotBuff?: (worldPos: THREE.Vector3) => void;
  onSwipe?: () => void;
}

export interface KavyaMoveInput {
  worldMoveX: number;
  worldMoveZ: number;
  run: boolean;
}

export interface KavyaUpdateOutput {
  bloomCapFactor: number;
  novaBoost: number;
  shake: number;
  realityWarp: number;
}

export interface KavyaFighter {
  root: THREE.Group;
  getState: () => KavyaAction;
  isBusy: () => boolean;
  isInDomain: () => boolean;
  triggerAction: (action: KavyaAction, targetPos?: THREE.Vector3) => void;
  setJackpotShieldVisual: (active: boolean) => void;
  setPosition: (x: number, y: number, yaw?: number) => void;
  flashHit: (kbX?: number, kbZ?: number) => void;
  setDefeated: (dead: boolean) => void;
  update: (
    dt: number,
    t: number,
    camera: THREE.Camera,
    moveInput?: KavyaMoveInput
  ) => KavyaUpdateOutput;
  dispose: () => void;
}

interface PageMeta {
  wallLocal: THREE.Vector3;
  wallRot: THREE.Euler;
  order: number;
  streamId: number;
  streamAngle: number;
  orbitAngle: number;
  orbitPitch: number;
  orbitSpeed: number;
  spin: THREE.Vector3;
  curPos: THREE.Vector3;
  prevPos: THREE.Vector3;
  velDir: THREE.Vector3;
  returnStart: THREE.Vector3;
}

interface TornMeta {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  spin: THREE.Vector3;
  scale: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface InkRibbonDef {
  mesh: THREE.Mesh;
  yOffset: number;
  xSpread: number;
  zOff: number;
  speedPhase: number;
  tilt: number;
  length: number;
}

// Create jagged dark obsidian/ink ribbon geometry matching crisp gold-bordered anime slash ribbons
function createJaggedRibbonGeo(length: number, width: number, seed: number): THREE.BufferGeometry {
  const segs = 14;
  const geo = new THREE.PlaneGeometry(length, width, segs, 1);
  geo.translate(length * 0.5, 0, 0); // pivot at fist!
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i <= segs; i++) {
    const frac = i / segs;
    const kink =
      Math.sin(frac * Math.PI * 3.8 + seed * 2.1) * 0.085 +
      Math.cos(frac * Math.PI * 7.2 + seed * 4.3) * 0.04;
    const taper = frac > 0.72 ? 1.0 - ((frac - 0.72) / 0.28) * 0.78 : 0.72 + Math.sin(frac * Math.PI) * 0.35;
    // Top & bottom vertex pair
    const topIdx = i;
    const botIdx = segs + 1 + i;
    const hw = width * 0.5 * taper;
    pos.setY(topIdx, kink + hw);
    pos.setY(botIdx, kink - hw);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

// Crisp obsidian dark ribbon texture with glowing cream-gold top/bottom edges & bold single serif letters
function createInkRibbonTexture(anisotropy: number, seed = 0): THREE.CanvasTexture {
  const w = 512;
  const h = 80;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Solid obsidian ink core with razor-sharp glowing cream-gold edges
  const inner = ctx.createLinearGradient(0, 0, 0, h);
  inner.addColorStop(0.0, '#fff9e6');
  inner.addColorStop(0.11, '#ffe49e');
  inner.addColorStop(0.17, '#0d0e18');
  inner.addColorStop(0.5, '#07070c');
  inner.addColorStop(0.83, '#0d0e18');
  inner.addColorStop(0.89, '#ffe49e');
  inner.addColorStop(1.0, '#fff9e6');
  ctx.fillStyle = inner;
  ctx.fillRect(0, 0, w, h);

  // Crisp single serif letters scattered along the ink ribbon
  const glyphs = ['K', 'V', 'Y', 'A', 'W', 'O', 'R', 'D', 'S', 'I', 'N', 'T', 'E', 'H', 'L', 'G'];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const count = 6;
  for (let i = 0; i < count; i++) {
    const ch = glyphs[(i * 3 + seed * 5) % glyphs.length];
    const px = 42 + i * (428 / (count - 1)) + ((i + seed) % 2 === 0 ? -12 : 12);
    const py = h * 0.5 + (((i * 7 + seed * 3) % 5) - 2) * 5.5;
    const rot = (((i * 11 + seed * 4) % 9) - 4) * 0.16;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.font = `bold ${28 + ((i + seed) % 3) * 5}px Georgia, serif`;
    ctx.fillStyle = '#fff8e2';
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

// Single crisp serif letter texture (prevents rendering entire 4x4 atlas grid on one plane)
function createSingleGlyphTex(ch: string, anisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 88px Georgia, serif';
  ctx.shadowColor = '#ffbe44';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(ch, size / 2, size / 2 + 4);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fffdf5';
  ctx.fillText(ch, size / 2, size / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function evalQuadBezier(
  out: THREE.Vector3,
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  t: number
): THREE.Vector3 {
  const u = 1 - t;
  out.set(
    u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    u * u * p0.z + 2 * u * t * p1.z + t * t * p2.z
  );
  return out;
}

export function createKavyaFighter(opts: KavyaFighterOptions): KavyaFighter {
  const {
    scene,
    anisotropy = 4,
    arenaRadius = 10.6,
    scale = 0.83,
    onImpact,
    onJackpotBuff,
    onSwipe
  } = opts;

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    texs.push(t);
    return t;
  };

  // Build Kavya articulated rig (Krish height scale = 0.83)
  const { rig, faceMat, wireMaterials, hitFlashMats } = buildKavyaCharacterRig(
    anisotropy,
    trackGeo,
    trackMat,
    trackTex
  );
  const root = rig.root;
  root.scale.setScalar(scale);
  scene.add(root);

  const savedEmissives = hitFlashMats.map((m) => ({
    mat: m,
    color: m.emissive.clone(),
    intensity: m.emissiveIntensity
  }));

  // Shared textures
  const paperMaps = createPaperPageMaps(anisotropy);
  trackTex(paperMaps.pageMap);
  trackTex(paperMaps.textMask);
  const letterTex = trackTex(createLetterAtlasTex(anisotropy));
  const voidTextTex = trackTex(createVoidTextTex(anisotropy));
  const sparkTex = trackTex(createSparkStreakTex());
  const ribbonTexList = [0, 1, 2, 3].map((s) => trackTex(createInkRibbonTexture(anisotropy, s)));
  const singleGlyphChars = ['K', 'V', 'Y', 'A', 'W', 'O', 'R', 'D', 'S', 'E', 'N', 'T'];
  const singleGlyphTexList = singleGlyphChars.map((ch) => trackTex(createSingleGlyphTex(ch, anisotropy)));
  const glowTex = trackTex(createSoftCircleTex('rgba(255,232,162,1)', 'rgba(255,175,40,0)'));
  const cyanGlowTex = trackTex(createSoftCircleTex('rgba(180,250,255,1)', 'rgba(22,190,235,0)'));

  const fxGroup = new THREE.Group();
  scene.add(fxGroup);

  // =========================================================================
  // 1. FORCE PUNCH (SPACE · 40 DMG) — Close-Range Ink Ribbons & Swirling Letters on Hand!
  // =========================================================================
  const gauntletGroup = new THREE.Group();
  gauntletGroup.visible = false;
  const gauntletInkMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 }
      },
      vertexShader: `
        varying vec3 vNorm;
        varying vec3 vView;
        varying vec3 vPos;
        void main() {
          vPos = position;
          vNorm = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vView = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec3 vNorm;
        varying vec3 vView;
        varying vec3 vPos;
        ${NOISE_GLSL}
        void main() {
          float fres = pow(max(0.0, 1.0 - abs(dot(normalize(vNorm), normalize(vView)))), 1.8);
          float n = fbm(vPos.xy * 5.0 + vec2(vPos.z * 2.5, -uTime * 3.0));
          vec3 baseCol = vec3(0.03, 0.025, 0.045);
          vec3 goldCol = vec3(1.5, 1.02, 0.36);
          vec3 col = mix(baseCol, goldCol, clamp(fres * 1.2 + smoothstep(0.55, 0.85, n) * 0.72, 0.0, 1.0));
          gl_FragColor = vec4(col, uOpacity * (0.9 + fres * 0.1));
        }
      `
    })
  );
  const gFist = new THREE.Mesh(trackGeo(createBeveledBox(0.34, 0.36, 0.4, 0.07, 2)), gauntletInkMat);
  gFist.position.set(0, -0.06, 0.06);
  const gCuff = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.19, 0.15, 0.26, 10)),
    gauntletInkMat
  );
  gCuff.position.set(0, 0.12, 0);
  gauntletGroup.add(gFist, gCuff);

  // Orbiting single crisp serif letters right around the right hand / fist!
  const handLetters: THREE.Mesh[] = [];
  const handLetterGeo = trackGeo(new THREE.PlaneGeometry(0.18, 0.18));
  for (let i = 0; i < 10; i++) {
    const hlm = trackMat(
      new THREE.MeshBasicMaterial({
        map: singleGlyphTexList[i % singleGlyphTexList.length],
        color: 0xfff8dc,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    const lm = new THREE.Mesh(handLetterGeo, hlm);
    gauntletGroup.add(lm);
    handLetters.push(lm);
  }
  const rightWrist = rig.rightArm.userData.wrist as THREE.Group | undefined;
  if (rightWrist) rightWrist.add(gauntletGroup);

  // 7 jagged dark-ink ribbons with glowing cream-gold edges shooting STRAIGHT from Kvya's fist!
  const inkRibbons: InkRibbonDef[] = [];
  const inkRibbonGroup = new THREE.Group();
  inkRibbonGroup.visible = false;
  fxGroup.add(inkRibbonGroup);

  for (let i = 0; i < 7; i++) {
    const len = 1.95 + (i % 3) * 0.34;
    const wid = 0.16 + (i % 2) * 0.05;
    const rMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: ribbonTexList[i % ribbonTexList.length],
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    const mesh = new THREE.Mesh(trackGeo(createJaggedRibbonGeo(len, wid, i + 1.3)), rMat);
    inkRibbonGroup.add(mesh);
    inkRibbons.push({
      mesh,
      yOffset: (i - 3) * 0.135,
      xSpread: ((i % 3) - 1) * 0.09,
      zOff: (i % 2) * 0.05,
      speedPhase: i * 1.4,
      tilt: ((i % 5) - 2) * 0.032,
      length: len
    });
  }

  // 16 single bold serif letters bursting tightly along the punch ink ribbons
  const punchLetters: THREE.Mesh[] = [];
  const punchLetterGeo = trackGeo(new THREE.PlaneGeometry(0.18, 0.18));
  for (let i = 0; i < 16; i++) {
    const plm = trackMat(
      new THREE.MeshBasicMaterial({
        map: singleGlyphTexList[(i * 2) % singleGlyphTexList.length],
        color: 0xfff8de,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    const pm = new THREE.Mesh(punchLetterGeo, plm);
    pm.visible = false;
    fxGroup.add(pm);
    punchLetters.push(pm);
  }

  const shockRings: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const rm = trackMat(
      new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xffe49c : 0xffaa2c,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    const ring = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.35, 0.56, 32)), rm);
    ring.visible = false;
    fxGroup.add(ring);
    shockRings.push(ring);
  }

  const sparks: SparkParticle[] = [];
  const sparkGeo = trackGeo(new THREE.PlaneGeometry(0.09, 0.36));
  const sparkMatBase = trackMat(
    new THREE.MeshBasicMaterial({
      map: sparkTex,
      color: 0xffd870,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  const letterGeo = trackGeo(new THREE.PlaneGeometry(0.32, 0.32));
  const letterMatBase = trackMat(
    new THREE.MeshBasicMaterial({
      map: letterTex,
      color: 0xffe69c,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );

  const spawnConeBurst = (origin: THREE.Vector3, dir: THREE.Vector3, count = 20, spd = 9.0) => {
    const up = new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3().crossVectors(dir, up);
    if (side.lengthSq() < 0.001) side.set(1, 0, 0);
    side.normalize();
    const orthoUp = new THREE.Vector3().crossVectors(side, dir).normalize();
    for (let i = 0; i < count; i++) {
      const isLetter = i % 3 === 0;
      const m = (isLetter ? letterMatBase : sparkMatBase).clone();
      trackMat(m);
      const mesh = new THREE.Mesh(isLetter ? letterGeo : sparkGeo, m);
      mesh.position.copy(origin);
      const spreadA = (Math.random() - 0.5) * 0.55;
      const spreadB = (Math.random() - 0.5) * 0.45;
      const vel = dir
        .clone()
        .addScaledVector(side, spreadA)
        .addScaledVector(orthoUp, spreadB)
        .normalize()
        .multiplyScalar(spd * (0.5 + Math.random() * 0.8));
      fxGroup.add(mesh);
      sparks.push({ mesh, vel, life: 0, maxLife: 0.32 + Math.random() * 0.24 });
    }
  };

  // =========================================================================
  // 2. JACKPOT (E · HALF DAMAGE SHIELD, 0 DMG TO OPPONENT)
  //    Super-fast original tarot spin + Faceless Astral Ghost Spin Kick!
  // =========================================================================
  const cardGroup = new THREE.Group();
  cardGroup.visible = false;
  fxGroup.add(cardGroup);
  const cards: THREE.Mesh[] = [];
  const cardGeo = trackGeo(new THREE.PlaneGeometry(0.54, 0.82));
  for (let i = 0; i < 12; i++) {
    const cTex = trackTex(createHoloCardTex(i % 6, anisotropy));
    const cMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: cTex,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide
      })
    );
    const card = new THREE.Mesh(cardGeo, cMat);
    cardGroup.add(card);
    cards.push(card);
  }

  const jackpotHaloMat = trackMat(
    new THREE.SpriteMaterial({
      map: cyanGlowTex,
      color: 0x67e8f9,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  const jackpotHalo = new THREE.Sprite(jackpotHaloMat);
  jackpotHalo.position.y = 1.6;
  jackpotHalo.scale.set(4.5, 4.5, 1);
  cardGroup.add(jackpotHalo);

  // Persistent visual shield ring around Kavya while 50% damage reduction buff is active
  const shieldGroup = new THREE.Group();
  shieldGroup.visible = false;
  root.add(shieldGroup);
  const shieldRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  const shieldRingA = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.18, 0.045, 8, 48)), shieldRingMat);
  shieldRingA.rotation.x = Math.PI / 2;
  shieldRingA.position.y = 1.05;
  const shieldRingB = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.06, 0.032, 8, 48)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffd56a,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    )
  );
  shieldRingB.position.y = 1.05;
  shieldGroup.add(shieldRingA, shieldRingB);

  // Original Faceless Astral Ghost Rig synced 100% with Kavya's blazing spin kick!
  const ghostBuild = buildFacelessGhostRig(fxGroup, trackGeo, trackMat);
  ghostBuild.rig.root.scale.setScalar(scale * 1.08);
  ghostBuild.rig.root.visible = false;

  const flameArcs: THREE.Mesh[] = [];
  for (let i = 0; i < 2; i++) {
    const fMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: i === 0 ? 0x67e8f9 : 0xffbe55,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );
    const arc = new THREE.Mesh(trackGeo(createKickFlameArcGeo(0.75, 1.58 + i * 0.28)), fMat);
    arc.visible = false;
    arc.rotation.x = Math.PI / 2;
    fxGroup.add(arc);
    flameArcs.push(arc);
  }

  // =========================================================================
  // 3. REALITY BEND (F · 100 DMG) — Curled Ink City Strips, Monoliths & Gold Void
  // =========================================================================
  const domainGroup = new THREE.Group();
  domainGroup.visible = false;
  fxGroup.add(domainGroup);

  const voidDiskMatA = trackMat(
    new THREE.MeshBasicMaterial({
      map: voidTextTex,
      color: 0xffc852,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  const voidDiskA = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(10.2, 56)), voidDiskMatA);
  voidDiskA.rotation.x = -Math.PI / 2;
  voidDiskA.position.y = 0.06;
  domainGroup.add(voidDiskA);

  const voidDiskMatB = trackMat(
    new THREE.MeshBasicMaterial({
      map: voidTextTex,
      color: 0xffe8a0,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  const voidDiskB = new THREE.Mesh(trackGeo(new THREE.RingGeometry(2.6, 8.8, 56)), voidDiskMatB);
  voidDiskB.rotation.x = -Math.PI / 2;
  voidDiskB.position.y = 0.14;
  domainGroup.add(voidDiskB);

  const inkVeilMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x050409,
      transparent: true,
      opacity: 0,
      depthWrite: false
    })
  );
  const inkVeil = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(11.4, 56)), inkVeilMat);
  inkVeil.rotation.x = -Math.PI / 2;
  inkVeil.position.y = 0.03;
  domainGroup.add(inkVeil);

  const curlStripGeo = trackGeo(new THREE.PlaneGeometry(2.8, 8.2, 4, 16));
  curlStripGeo.translate(0, 4.1, 0);
  const curlStripBasePos = (curlStripGeo.attributes.position as THREE.BufferAttribute).array.slice() as Float32Array;
  const curlStripGeos: THREE.BufferGeometry[] = [];
  const curlStripMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: paperMaps.pageMap,
      color: 0x16141d,
      emissive: new THREE.Color(0xffc952),
      emissiveMap: paperMaps.textMask,
      emissiveIntensity: 0.72,
      roughness: 0.48,
      metalness: 0.55,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide
    })
  );
  for (let i = 0; i < 8; i++) {
    const g = curlStripGeo.clone();
    trackGeo(g);
    curlStripGeos.push(g);
    const m = new THREE.Mesh(g, curlStripMat);
    const a = (i / 8) * Math.PI * 2;
    m.rotation.order = 'YXZ';
    m.rotation.y = a;
    m.rotation.x = -Math.PI / 2;
    m.position.set(Math.sin(a) * 1.4, 0.12, Math.cos(a) * 1.4);
    domainGroup.add(m);
  }

  const bendMonoliths: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const bt = createInkBuildingTex(i % 4, anisotropy);
    trackTex(bt.map);
    trackTex(bt.emissiveMap);
    const mm = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: bt.map,
        emissive: new THREE.Color(0xffcb5c),
        emissiveMap: bt.emissiveMap,
        emissiveIntensity: 0.75,
        roughness: 0.46,
        metalness: 0.62,
        transparent: true,
        opacity: 0
      })
    );
    const bGeo = trackGeo(new THREE.BoxGeometry(2.6, 10.5, 1.8));
    bGeo.translate(0, 5.25, 0);
    const mon = new THREE.Mesh(bGeo, mm);
    const a = (i / 6) * Math.PI * 2 + 0.25;
    mon.position.set(Math.cos(a) * 8.2, -9.5, Math.sin(a) * 8.2);
    mon.rotation.y = -a + Math.PI / 2;
    domainGroup.add(mon);
    bendMonoliths.push(mon);
  }

  const domainSlamRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffe49c,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  const domainSlamRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.8, 1.55, 56)),
    domainSlamRingMat
  );
  domainSlamRing.rotation.x = -Math.PI / 2;
  domainSlamRing.position.y = 0.22;
  domainGroup.add(domainSlamRing);

  const crownRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffd15c,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  const crownRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(6.8, 0.08, 8, 64)), crownRingMat);
  crownRing.rotation.x = Math.PI / 2;
  crownRing.position.y = 4.6;
  domainGroup.add(crownRing);

  // =========================================================================
  // 4. FOURTH WALL (L · 140 DMG SUPER MOVE) — 5-Phase Instanced Page Blades!
  // =========================================================================
  const PAGE_COUNT = 260;
  const pageGeo = trackGeo(createCurvedPaperGeo(0.46, 0.64));
  const pageMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: paperMaps.pageMap,
      emissive: new THREE.Color(0xffc95e),
      emissiveMap: paperMaps.textMask,
      emissiveIntensity: 0.95,
      roughness: 0.5,
      metalness: 0.28,
      transparent: true,
      opacity: 1.0,
      side: THREE.DoubleSide
    })
  );
  const pageInst = new THREE.InstancedMesh(pageGeo, pageMat, PAGE_COUNT);
  pageInst.visible = false;
  pageInst.frustumCulled = false;
  fxGroup.add(pageInst);

  const trailGeo = trackGeo(new THREE.PlaneGeometry(0.055, 1.35));
  trailGeo.translate(0, -0.68, 0);
  const trailMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: sparkTex,
      color: 0xffd56a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  const trailInst = new THREE.InstancedMesh(trailGeo, trailMat, PAGE_COUNT);
  trailInst.visible = false;
  trailInst.frustumCulled = false;
  fxGroup.add(trailInst);

  const STREAM_LETTERS = 84;
  const streamLetterMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: letterTex,
      color: 0xffe494,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  const streamLetterInst = new THREE.InstancedMesh(letterGeo, streamLetterMat, STREAM_LETTERS);
  streamLetterInst.visible = false;
  streamLetterInst.frustumCulled = false;
  fxGroup.add(streamLetterInst);

  const CRIMSON_LETTERS = 48;
  const crimsonLetterMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: letterTex,
      color: 0xf43f5e,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  const crimsonLetterInst = new THREE.InstancedMesh(letterGeo, crimsonLetterMat, CRIMSON_LETTERS);
  crimsonLetterInst.visible = false;
  crimsonLetterInst.frustumCulled = false;
  fxGroup.add(crimsonLetterInst);

  const TORN_COUNT = 96;
  const tornGeo = trackGeo(createTornScrapGeo());
  const tornMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf3ead6,
      emissive: new THREE.Color(0xd99b26),
      emissiveIntensity: 0.45,
      roughness: 0.65,
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide
    })
  );
  const tornInst = new THREE.InstancedMesh(tornGeo, tornMat, TORN_COUNT);
  tornInst.visible = false;
  tornInst.frustumCulled = false;
  fxGroup.add(tornInst);

  const fwRingMatA = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffd564,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  const fwRingA = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.65, 1.0, 48)), fwRingMatA);
  fwRingA.rotation.x = -Math.PI / 2;
  fwRingA.visible = false;
  fxGroup.add(fwRingA);

  const fwRingMatB = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffaa28,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    })
  );
  const fwRingB = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.42, 0.68, 48)), fwRingMatB);
  fwRingB.visible = false;
  fxGroup.add(fwRingB);

  const pages: PageMeta[] = [];
  const COLS = 20;
  const ROWS = 13;
  for (let i = 0; i < PAGE_COUNT; i++) {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const nx = col / (COLS - 1) - 0.5;
    const ny = row / (ROWS - 1) - 0.5;
    const arcAng = nx * 1.48;
    const wallRad = 3.15 + (row % 2) * 0.14;
    const wallY = 0.55 + row * 0.25 + (Math.random() - 0.5) * 0.05;
    const centerDist = Math.min(1, Math.hypot(nx * 1.9, ny * 1.9));
    pages.push({
      wallLocal: new THREE.Vector3(Math.sin(arcAng) * wallRad, wallY, Math.cos(arcAng) * wallRad),
      wallRot: new THREE.Euler(
        (Math.random() - 0.5) * 0.08,
        arcAng + Math.PI,
        (Math.random() - 0.5) * 0.08
      ),
      order: centerDist,
      streamId: i % 3,
      streamAngle: ((i % 3) * (Math.PI * 2)) / 3,
      orbitAngle: Math.random() * Math.PI * 2,
      orbitPitch: (Math.random() - 0.5) * Math.PI * 0.92,
      orbitSpeed: 6.2 + Math.random() * 4.5,
      spin: new THREE.Vector3(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14
      ),
      curPos: new THREE.Vector3(),
      prevPos: new THREE.Vector3(),
      velDir: new THREE.Vector3(0, 0, 1),
      returnStart: new THREE.Vector3()
    });
  }

  const tornPieces: TornMeta[] = [];
  for (let i = 0; i < TORN_COUNT; i++) {
    tornPieces.push({
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      spin: new THREE.Vector3(),
      scale: 0.55 + Math.random() * 1.15
    });
  }
  const crimsonLetters: TornMeta[] = [];
  for (let i = 0; i < CRIMSON_LETTERS; i++) {
    crimsonLetters.push({
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      spin: new THREE.Vector3(),
      scale: 0.8 + Math.random() * 1.25
    });
  }

  const goldFlashSprite = new THREE.Sprite(
    trackMat(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffd56a,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    )
  );
  goldFlashSprite.visible = false;
  fxGroup.add(goldFlashSprite);

  // =========================================================================
  // COMBAT STATE MACHINE
  // =========================================================================
  let action: KavyaAction = 'idle';
  let actionTimer = 0;
  let fourthWallHitDone = false;
  let fourthWallSwiped = false;
  let fourthWallCapturedReturn = false;
  let hitDone = false;
  let jackpotBuffFired = false;
  let shieldVisualActive = false;
  let defeated = false;
  let flashTimer = 0;
  let kbVelX = 0;
  let kbVelZ = 0;

  const targetAnchor = new THREE.Vector3(0, 0, 20.0);
  const strikeStart = new THREE.Vector3();
  const strikeDest = new THREE.Vector3();
  const _dummy = new THREE.Object3D();
  const _tmpDir = new THREE.Vector3();
  const _tmpPos = new THREE.Vector3();
  const _p0 = new THREE.Vector3();
  const _p1 = new THREE.Vector3();
  const _p2 = new THREE.Vector3();
  const _upAxis = new THREE.Vector3(0, 1, 0);
  const _qFace = new THREE.Quaternion();
  const _mLook = new THREE.Matrix4();

  const applyPageCurlGeometry = (geo: THREE.BufferGeometry, curlAmount: number, phase: number) => {
    const attr = geo.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const bx = curlStripBasePos[i];
      const by = curlStripBasePos[i + 1];
      const frac = by / 8.2;
      const theta = frac * curlAmount * 1.42;
      const rad = 8.2 / Math.max(0.25, curlAmount * 1.42);
      const curledY = curlAmount > 0.02 ? Math.sin(theta) * rad : by;
      const curledZ =
        curlAmount > 0.02
          ? (1 - Math.cos(theta)) * rad + Math.sin(frac * 4.0 + phase) * 0.16 * curlAmount
          : 0;
      arr[i] = bx;
      arr[i + 1] = curledY;
      arr[i + 2] = curledZ;
    }
    attr.needsUpdate = true;
    geo.computeVertexNormals();
  };

  const _fistWorld = new THREE.Vector3();
  const HOVER_IDLE_Y = 0.42;
  const HOVER_FLY_Y = 0.48;

  const resetPoseToIdle = (t: number) => {
    const breath = Math.sin(t * 2.0);
    const sway = Math.cos(t * 1.5);

    // Floating sovereign idle pose matching silhouette:
    // gentle backward/right lean, head upright, right arm angled down-out left,
    // left arm bent out horizontally right, legs slightly bent together with toes pointed down
    rig.posePivot.rotation.set(-0.08 + breath * 0.015, 0.18, -0.05 + sway * 0.012);
    rig.torso.position.y = -0.04 + breath * 0.02;
    rig.torso.rotation.set(-0.14 + breath * 0.015, 0.14, -0.08);
    rig.upperTorso.rotation.set(-0.04, 0.06, -0.04);

    // Head kept upright and coolly facing forward
    rig.head.position.y = 1.05;
    rig.head.rotation.set(0.18 + breath * 0.015, -0.32, 0.15 + sway * 0.01);

    // Right arm (+X, viewer's left): angled smoothly down & out with gentle elbow bend
    rig.rightArm.rotation.set(0.08 + breath * 0.02, 0.0, 0.46);
    const rE = rig.rightArm.userData.elbow as THREE.Group | undefined;
    if (rE) rE.rotation.set(-0.24, 0.0, 0.22);

    // Left arm (-X, viewer's right): elbow bent outward/forward horizontally with fist poised
    rig.leftArm.rotation.set(-0.16 + breath * 0.02, 0.0, -0.22);
    const lE = rig.leftArm.userData.elbow as THREE.Group | undefined;
    if (lE) lE.rotation.set(-0.62, 0.0, -0.88);

    // Both legs floating together: thighs slightly forward, knees gently bent back, toes pointed down
    rig.rightLeg.rotation.set(-0.34 + breath * 0.025, 0.04, 0.04);
    const rK = rig.rightLeg.userData.knee as THREE.Group | undefined;
    const rA = rig.rightLeg.userData.ankle as THREE.Group | undefined;
    if (rK) rK.rotation.set(0.42 + sway * 0.02, 0.0, 0.0);
    if (rA) rA.rotation.set(0.58, 0.0, 0.0);

    rig.leftLeg.rotation.set(-0.22 + sway * 0.025, -0.04, -0.04);
    const lK = rig.leftLeg.userData.knee as THREE.Group | undefined;
    const lA = rig.leftLeg.userData.ankle as THREE.Group | undefined;
    if (lK) lK.rotation.set(0.52 + breath * 0.02, 0.0, 0.0);
    if (lA) lA.rotation.set(0.54, 0.0, 0.0);

    rig.coatTailL.rotation.x = 0.22 + Math.sin(t * 2.2) * 0.04;
    rig.coatTailR.rotation.x = 0.20 - Math.sin(t * 2.2) * 0.04;
    rig.coatTailBack.rotation.x = 0.30 + Math.cos(t * 2.0) * 0.05;
  };

  const resetLimbRotations = () => {
    const lE = rig.leftArm.userData.elbow as THREE.Group | undefined;
    const rE = rig.rightArm.userData.elbow as THREE.Group | undefined;
    const lK = rig.leftLeg.userData.knee as THREE.Group | undefined;
    const rK = rig.rightLeg.userData.knee as THREE.Group | undefined;
    const lA = rig.leftLeg.userData.ankle as THREE.Group | undefined;
    const rA = rig.rightLeg.userData.ankle as THREE.Group | undefined;
    if (lE) lE.rotation.set(0, 0, 0);
    if (rE) rE.rotation.set(0, 0, 0);
    if (lK) lK.rotation.set(0, 0, 0);
    if (rK) rK.rotation.set(0, 0, 0);
    if (lA) lA.rotation.set(0, 0, 0);
    if (rA) rA.rotation.set(0, 0, 0);
    rig.posePivot.rotation.set(0, 0, 0);
    rig.torso.position.y = 0;
    rig.torso.rotation.set(0, 0, 0);
    rig.upperTorso.rotation.set(0, 0, 0);
    rig.head.rotation.set(0, 0, 0);
    rig.leftArm.rotation.set(0, 0, 0);
    rig.rightArm.rotation.set(0, 0, 0);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);
  };

  const hideAllFx = () => {
    gauntletGroup.visible = false;
    inkRibbonGroup.visible = false;
    punchLetters.forEach((p) => (p.visible = false));
    shockRings.forEach((r) => (r.visible = false));
    pageInst.visible = false;
    trailInst.visible = false;
    streamLetterInst.visible = false;
    crimsonLetterInst.visible = false;
    tornInst.visible = false;
    fwRingA.visible = false;
    fwRingB.visible = false;
    domainGroup.visible = false;
    cardGroup.visible = false;
    ghostBuild.rig.root.visible = false;
    flameArcs.forEach((a) => (a.visible = false));
    goldFlashSprite.visible = false;
  };

  const clampArena = () => {
    const d = Math.hypot(root.position.x, root.position.z);
    if (d > arenaRadius) {
      root.position.x *= arenaRadius / d;
      root.position.z *= arenaRadius / d;
    }
  };

  const setJackpotShieldVisual = (active: boolean) => {
    shieldVisualActive = active;
    shieldGroup.visible = active;
  };

  const triggerAction = (next: KavyaAction, targetPos?: THREE.Vector3) => {
    if (defeated && next !== 'idle') return;
    if (next === 'idle') {
      action = 'idle';
      actionTimer = 0;
      fourthWallHitDone = false;
      fourthWallSwiped = false;
      fourthWallCapturedReturn = false;
      hitDone = false;
      jackpotBuffFired = false;
      hideAllFx();
      return;
    }
    if (action !== 'idle') return;

    action = next;
    actionTimer = 0;
    fourthWallHitDone = false;
    fourthWallSwiped = false;
    fourthWallCapturedReturn = false;
    hitDone = false;
    jackpotBuffFired = false;
    hideAllFx();
    resetLimbRotations();

    if (targetPos) {
      targetAnchor.set(targetPos.x, 0, targetPos.z);
      const dx = targetPos.x - root.position.x;
      const dz = targetPos.z - root.position.z;
      if (Math.hypot(dx, dz) > 0.05) {
        root.rotation.y = Math.atan2(dx, dz);
      }
    } else {
      targetAnchor.set(
        root.position.x + Math.sin(root.rotation.y) * 20.0,
        0,
        root.position.z + Math.cos(root.rotation.y) * 20.0
      );
    }

    if (next === 'strike') {
      // Strictly CLOSE-RANGE dash (max 1.55 units!)
      strikeStart.copy(root.position);
      const dx = targetAnchor.x - root.position.x;
      const dz = targetAnchor.z - root.position.z;
      const dist = Math.hypot(dx, dz) || 1;
      const dashDist = Math.min(Math.max(0, dist - 2.0), 1.55);
      strikeDest.set(
        root.position.x + (dx / dist) * dashDist,
        0,
        root.position.z + (dz / dist) * dashDist
      );
      gauntletGroup.visible = true;
      onSwipe?.();
    } else if (next === 'jackpot') {
      cardGroup.visible = true;
      cardGroup.position.set(root.position.x, 0, root.position.z);
    } else if (next === 'realitybend') {
      domainGroup.visible = true;
      domainGroup.position.set(root.position.x, 0, root.position.z);
    } else if (next === 'fourthwall') {
      pageInst.visible = true;
      trailInst.visible = true;
      streamLetterInst.visible = true;
      pageMat.opacity = 1.0;
      pageMat.emissiveIntensity = 0.95;
      trailMat.opacity = 0;
      streamLetterMat.opacity = 0;
      crimsonLetterMat.opacity = 0;
      const fx = Math.sin(root.rotation.y);
      const fz = Math.cos(root.rotation.y);
      for (let i = 0; i < PAGE_COUNT; i++) {
        const pm = pages[i];
        pm.curPos.set(
          root.position.x + (Math.random() - 0.5) * 4.5 + fx * 0.4,
          0.35 + Math.random() * 2.9,
          root.position.z + (Math.random() - 0.5) * 4.5 + fz * 0.4
        );
        pm.prevPos.copy(pm.curPos);
      }
    }
  };

  const setPosition = (x: number, y: number, yaw?: number) => {
    root.position.set(x, y, 0);
    if (typeof yaw === 'number') root.rotation.y = yaw;
    clampArena();
  };

  const flashHit = (kbX = 0, kbZ = 0) => {
    flashTimer = 0.16;
    kbVelX = kbX;
    kbVelZ = kbZ;
  };

  const setDefeated = (dead: boolean) => {
    defeated = dead;
    if (dead) {
      action = 'idle';
      setJackpotShieldVisual(false);
      hideAllFx();
    }
  };

  // Timeline constants for Fourth Wall 5-phase sequence
  const FW_FORM = 0.72;
  const FW_TENSE = 0.40;
  const FW_LAUNCH_STAGGER = 0.20;
  const FW_FLIGHT = 0.42;
  const FW_SWARM = 0.80;
  const FW_FREEZE = 0.10;
  const FW_BURST = 0.40;
  const FW_RETURN = 0.65;

  const T_TENSE_END = FW_FORM + FW_TENSE;
  const T_SWARM_START = T_TENSE_END + 0.34;
  const T_SWARM_END = T_SWARM_START + FW_SWARM;
  const T_FREEZE_END = T_SWARM_END + FW_FREEZE;
  const T_BURST_END = T_FREEZE_END + FW_BURST;
  const T_RETURN_END = T_BURST_END + FW_RETURN;

  const update = (
    dt: number,
    t: number,
    camera: THREE.Camera,
    moveInput?: KavyaMoveInput
  ): KavyaUpdateOutput => {
    let bloomCapFactor = 1.0;
    let novaBoost = 0;
    let shake = 0;
    let realityWarp = 0;

    // Spin persistent half-damage shield rings when Jackpot buff is active!
    if (shieldVisualActive) {
      shieldRingA.rotation.z = t * 2.8;
      shieldRingB.rotation.y = t * 2.2;
      shieldRingB.rotation.x = Math.sin(t * 1.9) * 0.65;
      shieldRingMat.opacity = 0.58 + Math.sin(t * 6.5) * 0.18;
    }

    // Knockback decay
    if (Math.hypot(kbVelX, kbVelZ) > 0.05) {
      root.position.x += kbVelX * dt;
      root.position.z += kbVelZ * dt;
      const damp = Math.exp(-9.0 * dt);
      kbVelX *= damp;
      kbVelZ *= damp;
      clampArena();
    }

    // Hit flash tint
    if (flashTimer > 0) {
      flashTimer = Math.max(0, flashTimer - dt);
      const amt = flashTimer / 0.16;
      savedEmissives.forEach(({ mat }) => {
        mat.emissive.setHex(0xffffff);
        mat.emissiveIntensity = amt * 0.9;
      });
    } else {
      savedEmissives.forEach(({ mat, color, intensity }) => {
        mat.emissive.copy(color);
        mat.emissiveIntensity = intensity;
      });
    }

    faceMat.emissiveIntensity = 0.55 + Math.sin(t * 3.0) * 0.12;
    wireMaterials.forEach((m) => {
      if ('emissiveIntensity' in m) {
        (m as THREE.MeshStandardMaterial).emissiveIntensity = 0.45 + Math.sin(t * 2.5) * 0.15;
      }
    });

    // Update flying spark particles
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        fxGroup.remove(sp.mesh);
        (sp.mesh.material as THREE.Material).dispose();
        sparks.splice(i, 1);
        continue;
      }
      const p = sp.life / sp.maxLife;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      sp.vel.multiplyScalar(Math.exp(-3.4 * dt));
      _tmpPos.copy(sp.mesh.position).add(sp.vel);
      sp.mesh.lookAt(_tmpPos);
      const sm = sp.mesh.material as THREE.MeshBasicMaterial;
      sm.opacity = (1 - p) * 0.95;
      sp.mesh.scale.setScalar(1 + p * 0.65);
    }

    if (defeated) {
      root.position.y = THREE.MathUtils.lerp(root.position.y, 0, Math.min(1, dt * 8));
      rig.posePivot.rotation.x = THREE.MathUtils.lerp(rig.posePivot.rotation.x, -Math.PI / 2, Math.min(1, dt * 6));
      return { bloomCapFactor, novaBoost, shake, realityWarp };
    }

    // === IDLE / FLYING MOVEMENT (WASD) ===
    if (action === 'idle') {
      const mx = moveInput?.worldMoveX ?? 0;
      const mz = moveInput?.worldMoveZ ?? 0;
      const mLen = Math.hypot(mx, mz);
      if (mLen > 0.05) {
        const isDash = Boolean(moveInput?.run);
        const speed = isDash ? 8.2 : 5.2;
        const nx = mx / mLen;
        const nz = mz / mLen;
        root.position.x += nx * speed * dt;
        root.position.z += nz * speed * dt;
        clampArena();
        const targetYaw = Math.atan2(nx, nz);
        let diff = targetYaw - root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        root.rotation.y += diff * Math.min(1, dt * 12);

        // Smooth hover-flight pose slightly above ground!
        const bob = Math.sin(t * (isDash ? 7.5 : 4.2));
        rig.posePivot.rotation.set(isDash ? 0.36 : 0.22, 0, -Math.max(-0.22, Math.min(0.22, diff * 0.35)));
        rig.torso.position.y = -0.02 + bob * 0.03;
        rig.torso.rotation.set(0.06, 0, 0);
        rig.upperTorso.rotation.set(0, 0, 0);
        rig.head.position.y = 1.05;
        rig.head.rotation.set(isDash ? -0.26 : -0.16, 0, 0);

        const lE = rig.leftArm.userData.elbow as THREE.Group | undefined;
        const rE = rig.rightArm.userData.elbow as THREE.Group | undefined;
        const lK = rig.leftLeg.userData.knee as THREE.Group | undefined;
        const rK = rig.rightLeg.userData.knee as THREE.Group | undefined;
        const lA = rig.leftLeg.userData.ankle as THREE.Group | undefined;
        const rA = rig.rightLeg.userData.ankle as THREE.Group | undefined;

        rig.leftArm.rotation.set(isDash ? 0.58 : 0.34, 0, -0.28);
        rig.rightArm.rotation.set(isDash ? 0.52 : 0.28, 0, 0.28);
        if (lE) lE.rotation.set(-0.35, 0, 0);
        if (rE) rE.rotation.set(-0.35, 0, 0);

        // One knee bent slightly up, one leg trailing straight back in flight
        rig.leftLeg.rotation.set(isDash ? 0.42 : 0.24, 0, -0.06);
        rig.rightLeg.rotation.set(isDash ? -0.28 : -0.45, 0, 0.08);
        if (lK) lK.rotation.set(0.28, 0, 0);
        if (rK) rK.rotation.set(0.85, 0, 0);
        if (lA) lA.rotation.set(0.42, 0, 0);
        if (rA) rA.rotation.set(0.32, 0, 0);

        rig.coatTailL.rotation.x = isDash ? 0.68 : 0.48 + bob * 0.08;
        rig.coatTailR.rotation.x = isDash ? 0.68 : 0.48 - bob * 0.08;
        rig.coatTailBack.rotation.x = isDash ? 0.82 : 0.58 + bob * 0.08;

        const targetY = HOVER_FLY_Y + bob * 0.065;
        root.position.y = THREE.MathUtils.lerp(root.position.y, targetY, Math.min(1, dt * 8));
      } else {
        resetPoseToIdle(t);
        const targetY = HOVER_IDLE_Y + Math.sin(t * 2.1) * 0.065;
        root.position.y = THREE.MathUtils.lerp(root.position.y, targetY, Math.min(1, dt * 8));
      }
      return { bloomCapFactor, novaBoost, shake, realityWarp };
    }

    actionTimer += dt;
    const yaw = root.rotation.y;
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const rightX = fwdZ;
    const rightZ = -fwdX;

    // === 1. FORCE PUNCH (SPACE · 40 DMG) — True Forward Straight Punch + Anchored Ink Ribbons! ===
    if (action === 'strike') {
      gauntletInkMat.uniforms.uTime.value = t;
      // Orbit single crisp serif letters tightly around the right fist!
      handLetters.forEach((lm, idx) => {
        const ang = (idx / handLetters.length) * Math.PI * 2 + t * 10.5;
        const rad = 0.28 + Math.sin(t * 14 + idx) * 0.04;
        lm.position.set(Math.cos(ang) * rad, -0.05 + Math.sin(ang * 2) * 0.14, Math.sin(ang) * rad);
        lm.quaternion.copy(camera.quaternion);
      });

      const lE = rig.leftArm.userData.elbow as THREE.Group | undefined;
      const rE = rig.rightArm.userData.elbow as THREE.Group | undefined;
      const lK = rig.leftLeg.userData.knee as THREE.Group | undefined;
      const rK = rig.rightLeg.userData.knee as THREE.Group | undefined;
      const lA = rig.leftLeg.userData.ankle as THREE.Group | undefined;
      const rA = rig.rightLeg.userData.ankle as THREE.Group | undefined;
      if (lA) lA.rotation.set(0, 0, 0);
      if (rA) rA.rotation.set(0, 0, 0);

      // Keep Kvya grounded low during punch drive for powerful martial weight
      root.position.y = THREE.MathUtils.lerp(root.position.y, 0.04, Math.min(1, dt * 14));

      if (actionTimer < 0.12) {
        // Coiled windup: pull right shoulder BACK (+Y torso rotation pulls +X arm backward!)
        const p = actionTimer / 0.12;
        root.position.lerpVectors(strikeStart, strikeDest, p * p);
        clampArena();
        gauntletInkMat.uniforms.uOpacity.value = p;
        handLetters.forEach((lm) => ((lm.material as THREE.MeshBasicMaterial).opacity = p * 0.96));

        rig.posePivot.rotation.set(0.08 * p, 0, 0);
        rig.torso.position.y = -0.1 * p;
        rig.torso.rotation.set(0.08 * p, 0.56 * p, 0);
        rig.upperTorso.rotation.set(0, 0.22 * p, 0);
        rig.head.rotation.set(-0.08 * p, -0.68 * p, 0);

        // Right arm cocked tightly back behind hip/rib
        rig.rightArm.rotation.set(-0.22 * p, -0.35 * p, 0.34 * p);
        if (rE) rE.rotation.set(-1.72 * p, 0, 0);

        // Left arm raised straight ahead as targeting guard
        rig.leftArm.rotation.set(-1.08 * p, 0.25 * p, -0.22 * p);
        if (lE) lE.rotation.set(-0.85 * p, 0, 0);

        // Low coiled fighting stance
        rig.leftLeg.rotation.set(-0.48 * p, 0, -0.06);
        rig.rightLeg.rotation.set(0.45 * p, 0, 0.06);
        if (lK) lK.rotation.set(0.62 * p, 0, 0);
        if (rK) rK.rotation.set(0.35 * p, 0, 0);
      } else if (actionTimer < 0.58) {
        // Explosive snap punch: drive RIGHT shoulder FORWARD (-Y torso rotation throws +X arm straight down +Z!)
        const p = (actionTimer - 0.12) / 0.46;
        const snap = Math.min(1, p * 6.0);
        const holdEase = p > 0.65 ? Math.max(0, 1 - (p - 0.65) / 0.35) : 1.0;

        gauntletInkMat.uniforms.uOpacity.value = Math.max(0, (1 - p * 0.55));
        handLetters.forEach((lm) => ((lm.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - p * 1.15) * 0.96)));

        rig.posePivot.rotation.set(0.16 * snap * holdEase, 0, 0);
        rig.torso.position.y = -0.14 * snap * holdEase;
        // MINUS Y rotation drives the RIGHT shoulder forward directly toward the enemy!
        rig.torso.rotation.set(0.14 * snap, THREE.MathUtils.lerp(0.56, -0.44, snap), 0);
        rig.upperTorso.rotation.set(0, THREE.MathUtils.lerp(0.22, -0.24, snap), 0);
        rig.head.rotation.set(-0.18 * snap, 0.62 * snap, 0);

        // Right arm snapped FULLY STRAIGHT FORWARD dead-center along +Z!
        rig.rightArm.rotation.set(-1.58, 0.64 * snap, 0.04);
        if (rE) rE.rotation.set(-0.04, 0, 0);

        // Left arm whipped tightly back for realistic punch counterbalance
        rig.leftArm.rotation.set(0.72 * snap, -0.2 * snap, -0.46);
        if (lE) lE.rotation.set(-1.25 * snap, 0, 0);

        // Planted power lunge stance
        rig.leftLeg.rotation.set(-0.62, 0, -0.08);
        rig.rightLeg.rotation.set(0.58, 0, 0.08);
        if (lK) lK.rotation.set(0.72, 0, 0);
        if (rK) rK.rotation.set(0.14, 0, 0);

        rig.coatTailL.rotation.x = 0.45 + snap * 0.25;
        rig.coatTailR.rotation.x = 0.35 + snap * 0.2;
        rig.coatTailBack.rotation.x = 0.62 + snap * 0.22;

        // Anchor ink ribbons DIRECTLY onto the REAL extended right fist world position!
        root.updateMatrixWorld(true);
        if (rightWrist) {
          rightWrist.getWorldPosition(_fistWorld);
        } else {
          _fistWorld.set(root.position.x + fwdX * 0.9, 1.08, root.position.z + fwdZ * 0.9);
        }
        inkRibbonGroup.visible = true;
        inkRibbonGroup.position.copy(_fistWorld);
        inkRibbonGroup.rotation.set(0, yaw - Math.PI * 0.5, 0);

        const rFade = p < 0.14 ? p / 0.14 : Math.max(0, 1 - (p - 0.14) / 0.86);
        const extend = Math.min(1, p * 5.2);
        inkRibbons.forEach((rb, idx) => {
          const rm = rb.mesh.material as THREE.MeshBasicMaterial;
          rm.opacity = rFade * 0.98;
          rb.mesh.position.set(
            rb.zOff + Math.sin(t * 28 + rb.speedPhase) * 0.03,
            rb.yOffset + Math.cos(t * 22 + rb.speedPhase) * 0.025,
            rb.xSpread
          );
          rb.mesh.rotation.set(
            idx % 2 === 0 ? 0.22 : -0.34,
            0,
            rb.tilt + Math.sin(t * 24 + rb.speedPhase) * 0.025
          );
          rb.mesh.scale.set(0.28 + extend * 0.82, 0.82 + rFade * 0.24, 1);
        });

        // 16 crisp single serif letters bursting straight along the ink ribbons!
        punchLetters.forEach((pm, i) => {
          pm.visible = true;
          const u = (i / punchLetters.length + p * 0.85) % 1;
          const distAlong = 0.18 + u * 1.95 * (0.45 + extend * 0.55);
          const lx = _fistWorld.x + fwdX * distAlong + rightX * (Math.sin(i * 2.7 + t * 14) * 0.26);
          const ly = _fistWorld.y + Math.cos(i * 3.1 + t * 12) * 0.36;
          const lz = _fistWorld.z + fwdZ * distAlong + rightZ * (Math.sin(i * 2.7 + t * 14) * 0.26);
          pm.position.set(lx, ly, lz);
          pm.quaternion.copy(camera.quaternion);
          pm.rotateZ(i * 0.65 + t * 3.4);
          pm.scale.setScalar(0.68 + Math.sin(u * Math.PI) * 0.42);
          (pm.material as THREE.MeshBasicMaterial).opacity = rFade * 0.98;
        });

        if (!hitDone) {
          hitDone = true;
          const impactPos = new THREE.Vector3(
            _fistWorld.x + fwdX * 0.45,
            _fistWorld.y,
            _fistWorld.z + fwdZ * 0.45
          );
          _tmpDir.set(fwdX, 0.08, fwdZ).normalize();
          spawnConeBurst(impactPos, _tmpDir, 22, 9.5);
          goldFlashSprite.visible = true;
          goldFlashSprite.position.copy(_fistWorld);
          goldFlashSprite.scale.setScalar(1.35);
          (goldFlashSprite.material as THREE.SpriteMaterial).opacity = 0.9;
          shake = 0.26;
          novaBoost = 0.48;
          onImpact?.({
            kind: 'strike',
            worldPos: impactPos,
            radius: 2.05,
            damage: 40,
            knock: 5.5,
            unblockable: false
          });
        }

        // Tight crisp shockwave rings straight at the punch impact plane!
        shockRings.forEach((ring, idx) => {
          ring.visible = true;
          const rp = Math.max(0, Math.min(1, p * 1.9 - idx * 0.22));
          ring.position.set(
            _fistWorld.x + fwdX * (0.18 + rp * 0.65),
            _fistWorld.y,
            _fistWorld.z + fwdZ * (0.18 + rp * 0.65)
          );
          ring.rotation.set(0, yaw, 0);
          ring.scale.setScalar(0.32 + rp * (0.95 + idx * 0.32));
          (ring.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - rp) * 0.72);
        });
        (goldFlashSprite.material as THREE.SpriteMaterial).opacity = Math.max(0, (1 - p * 3.8) * 0.9);
      } else {
        action = 'idle';
        hideAllFx();
        resetLimbRotations();
      }
      return { bloomCapFactor, novaBoost, shake, realityWarp };
    }

    // === 2. JACKPOT (E · FAST ORIGINAL GHOST SPIN KICK · HALF DAMAGE SHIELD, 0 DMG) ===
    if (action === 'jackpot') {
      cardGroup.position.set(root.position.x, 0, root.position.z);
      novaBoost = 0.88;

      // Ultra-snappy tarot spin (0.00 - 0.42s)
      if (actionTimer < 0.42) {
        const p = actionTimer / 0.42;
        rig.torso.position.y = 0.14 + Math.sin(t * 14) * 0.04;
        rig.leftArm.rotation.set(-1.3, 0.35, -0.5);
        rig.rightArm.rotation.set(-1.3, -0.35, 0.5);
        const speed = 7.5 + p * 18.0;
        cards.forEach((c, idx) => {
          const ang = (idx / cards.length) * Math.PI * 2 + actionTimer * speed;
          const rad = 2.0 - p * 0.55;
          c.position.set(Math.cos(ang) * rad, 1.2 + Math.sin(ang * 2 + idx) * 0.22, Math.sin(ang) * rad);
          c.rotation.y = -ang + Math.PI / 2;
          (c.material as THREE.MeshBasicMaterial).opacity = Math.min(1, p * 4.0);
        });
        jackpotHaloMat.opacity = p * 0.68;
        jackpotHalo.scale.setScalar(3.0 + p * 2.6);
      } else {
        if (!jackpotBuffFired) {
          jackpotBuffFired = true;
          shake = 0.3;
          setJackpotShieldVisual(true);
          onJackpotBuff?.(new THREE.Vector3(root.position.x, 1.8, root.position.z));
        }

        // Fast card burst dissolve
        const ct = actionTimer - 0.42;
        const cp = Math.min(1, ct / 0.28);
        cards.forEach((c, idx) => {
          const ang = (idx / cards.length) * Math.PI * 2 + actionTimer * 22;
          const rad = 1.45 + cp * 2.5;
          c.position.set(Math.cos(ang) * rad, 1.2 + cp * 1.1, Math.sin(ang) * rad);
          (c.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - cp);
        });
        jackpotHaloMat.opacity = Math.max(0, (1 - cp) * 0.9);

        // Fast original Faceless Astral Ghost synced blazing spin kick (0.42 - 1.65s)!
        ghostBuild.rig.root.visible = true;
        ghostBuild.ghostMat.uniforms.uTime.value = t;
        const gOpacity = ct < 0.14 ? ct / 0.14 : ct > 0.95 ? Math.max(0, (1.23 - ct) / 0.28) : 0.9;
        ghostBuild.ghostMat.uniforms.uOpacity.value = gOpacity;
        ghostBuild.ghostMat.uniforms.uHeat.value = ct < 0.95 ? Math.sin((ct / 0.95) * Math.PI) : 0;

        ghostBuild.rig.root.position.set(
          root.position.x - fwdX * 0.95,
          root.position.y + 0.14,
          root.position.z - fwdZ * 0.95
        );

        let windup = 0;
        let spinAmt = 0;
        let landAmt = 0;
        let spinAngle = 0;
        if (ct < 0.14) {
          windup = ct / 0.14;
        } else if (ct < 0.92) {
          const sp = (ct - 0.14) / 0.78;
          spinAmt = Math.sin(sp * Math.PI);
          spinAngle = sp * Math.PI * 6;
          root.position.y = Math.sin(sp * Math.PI) * 0.58;
        } else {
          landAmt = Math.max(0, 1 - (ct - 0.92) / 0.31);
          root.position.y = 0;
        }

        applySpinKickPose(rig, windup, spinAmt, landAmt, yaw, spinAngle, t);
        applySpinKickPose(ghostBuild.rig, windup, spinAmt, landAmt, yaw, spinAngle, t);

        flameArcs.forEach((arc, idx) => {
          arc.visible = spinAmt > 0.12;
          arc.position.set(root.position.x, root.position.y + 1.05 + idx * 0.18, root.position.z);
          arc.rotation.z = spinAngle * (idx === 0 ? 1.2 : -1.4);
          (arc.material as THREE.MeshBasicMaterial).opacity = spinAmt * 0.82;
        });
      }

      if (actionTimer >= 1.65) {
        root.position.y = 0;
        action = 'idle';
        hideAllFx();
      }
      return { bloomCapFactor, novaBoost, shake, realityWarp };
    }

    // === 3. REALITY BEND (F · 100 DMG) — Curled Ink City Strips & Gold Void ===
    if (action === 'realitybend') {
      bloomCapFactor = 0.74;
      novaBoost = 0.95;
      domainGroup.position.set(root.position.x, 0, root.position.z);
      voidTextTex.offset.x += dt * 0.11;
      voidDiskA.rotation.z += dt * 0.18;
      voidDiskB.rotation.z -= dt * 0.28;

      if (actionTimer < 1.2) {
        const p = actionTimer / 1.2;
        const eased = 1 - Math.pow(1 - p, 2);
        realityWarp = eased;
        root.position.y = eased * 1.15;
        rig.leftArm.rotation.set(-2.35 * eased, 0, -0.58);
        rig.rightArm.rotation.set(-2.35 * eased, 0, 0.58);
        inkVeilMat.opacity = eased * 0.82;
        voidDiskMatA.opacity = eased * 0.92;
        voidDiskMatB.opacity = eased * 0.68;
        curlStripMat.opacity = Math.min(0.96, p * 2.4);
        crownRingMat.opacity = eased * 0.88;
        crownRing.scale.setScalar(0.5 + eased * 0.65);
        crownRing.rotation.z += dt * 1.8;

        for (let i = 0; i < curlStripGeos.length; i++) {
          applyPageCurlGeometry(curlStripGeos[i], eased * 1.35, t * 2.2 + i * 0.7);
        }
        bendMonoliths.forEach((mon, idx) => {
          (mon.material as THREE.MeshStandardMaterial).opacity = Math.min(0.94, p * 1.6);
          mon.position.y = THREE.MathUtils.lerp(-9.5, -0.2 + (idx % 2) * 0.4, eased);
          mon.rotation.x = eased * 0.34;
        });
      } else if (actionTimer < 2.45) {
        const p = (actionTimer - 1.2) / 1.25;
        realityWarp = Math.max(0, 1 - p * 0.95);
        root.position.y = THREE.MathUtils.lerp(1.15, 0.0, Math.min(1, p * 3.8));
        rig.leftArm.rotation.set(-0.45, 0, -0.82);
        rig.rightArm.rotation.set(-0.45, 0, 0.82);

        const slamCurve = p < 0.2 ? 1.35 + (p / 0.2) * 0.45 : Math.max(0, (1 - p) * 1.8);
        for (let i = 0; i < curlStripGeos.length; i++) {
          applyPageCurlGeometry(curlStripGeos[i], slamCurve, t * 3.4 + i);
        }
        curlStripMat.opacity = Math.max(0, (1 - p) * 0.95);
        inkVeilMat.opacity = Math.max(0, (1 - p) * 0.82);
        voidDiskMatA.opacity = Math.max(0, (1 - p * 0.75) * 0.95);
        voidDiskMatB.opacity = Math.max(0, (1 - p * 0.85) * 0.72);
        crownRingMat.opacity = Math.max(0, (1 - p) * 0.9);
        crownRing.position.y = THREE.MathUtils.lerp(4.6, 0.2, Math.min(1, p * 2.2));
        domainSlamRingMat.opacity = Math.max(0, (1 - p) * 0.98);
        domainSlamRing.scale.setScalar(0.8 + p * 8.2);
        bendMonoliths.forEach((mon) => {
          (mon.material as THREE.MeshStandardMaterial).opacity = Math.max(0, (1 - p) * 0.94);
          mon.position.y = THREE.MathUtils.lerp(-0.2, -9.5, p * p);
        });

        if (!hitDone && p >= 0.1) {
          hitDone = true;
          const impactPos = new THREE.Vector3(root.position.x, 1.0, root.position.z);
          spawnConeBurst(impactPos, new THREE.Vector3(fwdX, 0.45, fwdZ).normalize(), 42, 13.5);
          shake = 0.52;
          onImpact?.({
            kind: 'realitybend',
            worldPos: impactPos,
            radius: 7.4,
            damage: 100,
            knock: 11.0,
            unblockable: true
          });
        }
      } else {
        root.position.y = 0;
        crownRing.position.y = 4.6;
        action = 'idle';
        hideAllFx();
      }
      return { bloomCapFactor, novaBoost, shake, realityWarp };
    }

    // === 4. FOURTH WALL (L · 140 DMG SUPER MOVE) — 5-Phase Instanced Page Blades ===
    if (action === 'fourthwall') {
      const targetCenter = _tmpPos.set(targetAnchor.x, 1.35, targetAnchor.z);
      const flightAxisX = targetAnchor.x - root.position.x;
      const flightAxisZ = targetAnchor.z - root.position.z;
      const fLen = Math.hypot(flightAxisX, flightAxisZ) || 1;
      const axX = flightAxisX / fLen;
      const axZ = flightAxisZ / fLen;
      const perpX = -axZ;
      const perpZ = axX;

      const inAttack = actionTimer >= T_TENSE_END && actionTimer < T_BURST_END;
      rig.posePivot.rotation.x = inAttack ? 0.14 : -0.05;
      rig.leftArm.rotation.set(inAttack ? -1.48 : -1.12, 0.25, -0.35);
      rig.rightArm.rotation.set(inAttack ? -1.48 : -1.12, -0.25, 0.35);
      rig.torso.position.y = 0.28 + Math.sin(t * 5) * 0.04;

      if (actionTimer < FW_FORM) {
        pageMat.emissiveIntensity = 0.95;
        pageMat.opacity = Math.min(1, actionTimer / 0.2);
        trailMat.opacity = 0;
        streamLetterMat.opacity = 0;
        novaBoost = 0.4;
      } else if (actionTimer < T_TENSE_END) {
        const tp = (actionTimer - FW_FORM) / FW_TENSE;
        pageMat.emissiveIntensity = THREE.MathUtils.lerp(0.95, 2.55, tp);
        trailMat.opacity = 0;
        streamLetterMat.opacity = tp * 0.45;
        novaBoost = 0.58 + tp * 0.35;
      } else if (actionTimer < T_SWARM_END) {
        if (!fourthWallSwiped) {
          fourthWallSwiped = true;
          onSwipe?.();
        }
        pageMat.emissiveIntensity = 2.7;
        trailMat.opacity = 0.88;
        streamLetterMat.opacity = 0.94;
        novaBoost = 0.96;
      } else if (actionTimer < T_FREEZE_END) {
        pageMat.emissiveIntensity = 3.3;
        trailMat.opacity = 0.35;
        streamLetterMat.opacity = 0.55;
        novaBoost = 1.0;
      } else if (actionTimer < T_BURST_END) {
        const bp = (actionTimer - T_FREEZE_END) / FW_BURST;
        pageMat.emissiveIntensity = THREE.MathUtils.lerp(3.3, 1.35, bp);
        trailMat.opacity = Math.max(0, (1 - bp * 2.5) * 0.7);
        streamLetterMat.opacity = Math.max(0, 1 - bp * 2.2);
        novaBoost = Math.max(0.2, 1.0 - bp);

        if (!fourthWallHitDone) {
          fourthWallHitDone = true;
          shake = 0.56;
          fwRingA.visible = true;
          fwRingA.position.set(targetAnchor.x, 0.24, targetAnchor.z);
          fwRingB.visible = true;
          fwRingB.position.set(targetAnchor.x, 1.3, targetAnchor.z);
          fwRingB.lookAt(camera.position);
          tornInst.visible = true;
          crimsonLetterInst.visible = true;

          for (let i = 0; i < TORN_COUNT; i++) {
            const tp = tornPieces[i];
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            const spd = 4.8 + Math.random() * 11.2;
            tp.pos.set(targetAnchor.x, 1.3, targetAnchor.z);
            tp.vel.set(
              Math.sin(phi) * Math.cos(theta) * spd,
              Math.abs(Math.cos(phi)) * spd * 0.85 + 2.0,
              Math.sin(phi) * Math.sin(theta) * spd
            );
            tp.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
            tp.spin.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
          }
          for (let i = 0; i < CRIMSON_LETTERS; i++) {
            const cl = crimsonLetters[i];
            const theta = (i / CRIMSON_LETTERS) * Math.PI * 2 + Math.random() * 0.2;
            const spd = 5.8 + Math.random() * 8.0;
            cl.pos.set(targetAnchor.x, 1.35 + (Math.random() - 0.5) * 0.6, targetAnchor.z);
            cl.vel.set(Math.cos(theta) * spd, 1.8 + Math.random() * 4.8, Math.sin(theta) * spd);
            cl.rot.set(0, 0, Math.random() * 6);
            cl.spin.set(0, 0, (Math.random() - 0.5) * 8);
          }

          onImpact?.({
            kind: 'fourthwall',
            worldPos: new THREE.Vector3(targetAnchor.x, 1.3, targetAnchor.z),
            radius: 5.2,
            damage: 140,
            knock: 12.5,
            unblockable: true
          });
        }

        fwRingA.scale.setScalar(0.8 + bp * 7.6);
        fwRingMatA.opacity = Math.max(0, (1 - bp) * 0.96);
        fwRingB.scale.setScalar(0.7 + bp * 5.8);
        fwRingB.lookAt(camera.position);
        fwRingMatB.opacity = Math.max(0, (1 - bp) * 0.88);

        tornMat.opacity = Math.max(0, 1 - bp * 0.85);
        for (let i = 0; i < TORN_COUNT; i++) {
          const tp = tornPieces[i];
          tp.pos.addScaledVector(tp.vel, dt);
          tp.vel.y -= 9.5 * dt;
          tp.vel.multiplyScalar(Math.exp(-2.2 * dt));
          tp.rot.x += tp.spin.x * dt;
          tp.rot.y += tp.spin.y * dt;
          tp.rot.z += tp.spin.z * dt;
          _dummy.position.copy(tp.pos);
          _dummy.rotation.copy(tp.rot);
          _dummy.scale.setScalar(tp.scale * (1 - bp * 0.45));
          _dummy.updateMatrix();
          tornInst.setMatrixAt(i, _dummy.matrix);
        }
        tornInst.instanceMatrix.needsUpdate = true;

        crimsonLetterMat.opacity = Math.max(0, (1 - bp) * 1.0);
        for (let i = 0; i < CRIMSON_LETTERS; i++) {
          const cl = crimsonLetters[i];
          cl.pos.addScaledVector(cl.vel, dt);
          cl.vel.multiplyScalar(Math.exp(-2.5 * dt));
          _dummy.position.copy(cl.pos);
          _dummy.quaternion.copy(camera.quaternion);
          _dummy.rotateZ(cl.rot.z + cl.spin.z * bp);
          _dummy.scale.setScalar(cl.scale * (0.9 + bp * 0.55));
          _dummy.updateMatrix();
          crimsonLetterInst.setMatrixAt(i, _dummy.matrix);
        }
        crimsonLetterInst.instanceMatrix.needsUpdate = true;
      } else if (actionTimer < T_RETURN_END) {
        const rp = (actionTimer - T_BURST_END) / FW_RETURN;
        if (!fourthWallCapturedReturn) {
          fourthWallCapturedReturn = true;
          for (let i = 0; i < PAGE_COUNT; i++) {
            pages[i].returnStart.copy(pages[i].curPos);
          }
        }
        pageMat.opacity = Math.max(0, 1 - rp);
        pageMat.emissiveIntensity = THREE.MathUtils.lerp(1.4, 0.5, rp);
        trailMat.opacity = Math.max(0, (1 - rp) * 0.4);
        tornMat.opacity = Math.max(0, (1 - rp) * 0.15);
        fwRingMatA.opacity = 0;
        fwRingMatB.opacity = 0;
        crimsonLetterMat.opacity = 0;
      } else {
        action = 'idle';
        hideAllFx();
        return { bloomCapFactor, novaBoost, shake, realityWarp };
      }

      for (let i = 0; i < PAGE_COUNT; i++) {
        const pm = pages[i];
        pm.prevPos.copy(pm.curPos);
        const wx = root.position.x + pm.wallLocal.x * rightX + pm.wallLocal.z * fwdX;
        const wy = pm.wallLocal.y;
        const wz = root.position.z + pm.wallLocal.x * rightZ + pm.wallLocal.z * fwdZ;

        if (actionTimer < FW_FORM) {
          pm.curPos.lerp(_p0.set(wx, wy, wz), Math.min(1, dt * 8.5));
          _dummy.position.copy(pm.curPos);
          _dummy.rotation.set(
            pm.wallRot.x + Math.sin(t * 4 + i) * 0.04,
            yaw + pm.wallRot.y,
            pm.wallRot.z
          );
          _dummy.scale.setScalar(1);
          _dummy.updateMatrix();
          pageInst.setMatrixAt(i, _dummy.matrix);
          _dummy.scale.setScalar(0.0001);
          _dummy.updateMatrix();
          trailInst.setMatrixAt(i, _dummy.matrix);
        } else if (actionTimer < T_TENSE_END) {
          const tp = (actionTimer - FW_FORM) / FW_TENSE;
          pm.curPos.set(wx, wy, wz);
          _dummy.position.copy(pm.curPos);
          const targetQuat = _qFace.setFromRotationMatrix(
            _mLook.lookAt(pm.curPos, targetCenter, _upAxis)
          );
          _dummy.rotation.set(pm.wallRot.x, yaw + pm.wallRot.y, pm.wallRot.z);
          _dummy.quaternion.slerp(targetQuat, Math.min(1, tp * 1.4));
          _dummy.rotateY(Math.PI * 0.5 * tp);
          _dummy.scale.setScalar(1 + Math.sin(tp * Math.PI) * 0.08);
          _dummy.updateMatrix();
          pageInst.setMatrixAt(i, _dummy.matrix);
          _dummy.scale.setScalar(0.0001);
          _dummy.updateMatrix();
          trailInst.setMatrixAt(i, _dummy.matrix);
        } else if (actionTimer < T_SWARM_END) {
          const launchDelay = pm.order * FW_LAUNCH_STAGGER;
          const localLaunchT = actionTimer - (T_TENSE_END + launchDelay);

          if (localLaunchT < 0) {
            pm.curPos.set(wx, wy, wz);
            _dummy.position.copy(pm.curPos);
            _dummy.quaternion.setFromRotationMatrix(_mLook.lookAt(pm.curPos, targetCenter, _upAxis));
            _dummy.rotateY(Math.PI * 0.5);
            _dummy.scale.setScalar(1);
            _dummy.updateMatrix();
            pageInst.setMatrixAt(i, _dummy.matrix);
            _dummy.scale.setScalar(0.0001);
            _dummy.updateMatrix();
            trailInst.setMatrixAt(i, _dummy.matrix);
          } else if (localLaunchT < FW_FLIGHT) {
            const u = localLaunchT / FW_FLIGHT;
            const eased = u * u * (3 - 2 * u);
            _p0.set(wx, wy, wz);
            const swirlAng = pm.streamAngle + u * Math.PI * 2.4;
            const swirlRad = Math.sin(u * Math.PI) * 2.85;
            _p1.set(
              THREE.MathUtils.lerp(wx, targetAnchor.x, 0.5) + perpX * Math.cos(swirlAng) * swirlRad,
              Math.max(0.85, THREE.MathUtils.lerp(wy, 1.5, 0.5) + Math.sin(swirlAng) * swirlRad * 0.8),
              THREE.MathUtils.lerp(wz, targetAnchor.z, 0.5) + perpZ * Math.cos(swirlAng) * swirlRad
            );
            const entryR = 2.4;
            _p2.set(
              targetAnchor.x + Math.cos(pm.orbitAngle) * Math.cos(pm.orbitPitch) * entryR,
              1.35 + Math.sin(pm.orbitPitch) * entryR,
              targetAnchor.z + Math.sin(pm.orbitAngle) * Math.cos(pm.orbitPitch) * entryR
            );
            evalQuadBezier(pm.curPos, _p0, _p1, _p2, eased);
            pm.velDir.subVectors(pm.curPos, pm.prevPos);
            if (pm.velDir.lengthSq() > 0.00001) pm.velDir.normalize();

            _dummy.position.copy(pm.curPos);
            _tmpPos.copy(pm.curPos).add(pm.velDir);
            _dummy.lookAt(_tmpPos);
            _dummy.rotateY(Math.PI * 0.5);
            _dummy.scale.setScalar(1.0);
            _dummy.updateMatrix();
            pageInst.setMatrixAt(i, _dummy.matrix);

            _dummy.position.copy(pm.curPos);
            _dummy.quaternion.setFromUnitVectors(_upAxis, pm.velDir);
            _dummy.scale.set(1, 0.75 + Math.sin(u * Math.PI) * 0.75, 1);
            _dummy.updateMatrix();
            trailInst.setMatrixAt(i, _dummy.matrix);
          } else {
            const swarmT = Math.max(0, (actionTimer - T_SWARM_START) / FW_SWARM);
            const radius = THREE.MathUtils.lerp(2.65, 1.28, Math.min(1, swarmT));
            const speedBoost = 1.0 + swarmT * 2.2;
            const ang = pm.orbitAngle + (actionTimer - T_SWARM_START) * pm.orbitSpeed * speedBoost;
            const elev = pm.orbitPitch + Math.sin(t * 9 + i) * 0.14;
            pm.curPos.set(
              targetAnchor.x + Math.cos(ang) * Math.cos(elev) * radius,
              1.35 + Math.sin(elev) * radius,
              targetAnchor.z + Math.sin(ang) * Math.cos(elev) * radius
            );
            pm.velDir.subVectors(pm.curPos, pm.prevPos);
            if (pm.velDir.lengthSq() > 0.00001) pm.velDir.normalize();

            _dummy.position.copy(pm.curPos);
            _tmpPos.copy(pm.curPos).add(pm.velDir);
            _dummy.lookAt(_tmpPos);
            _dummy.rotateY(Math.PI * 0.5);
            _dummy.scale.setScalar(0.95);
            _dummy.updateMatrix();
            pageInst.setMatrixAt(i, _dummy.matrix);

            _dummy.position.copy(pm.curPos);
            _dummy.quaternion.setFromUnitVectors(_upAxis, pm.velDir);
            _dummy.scale.set(1, 0.9, 1);
            _dummy.updateMatrix();
            trailInst.setMatrixAt(i, _dummy.matrix);
          }
        } else if (actionTimer < T_FREEZE_END) {
          _dummy.position.copy(pm.curPos);
          _tmpPos.copy(pm.curPos).add(pm.velDir);
          _dummy.lookAt(_tmpPos);
          _dummy.rotateY(Math.PI * 0.5);
          _dummy.scale.setScalar(1.06);
          _dummy.updateMatrix();
          pageInst.setMatrixAt(i, _dummy.matrix);
          _dummy.position.copy(pm.curPos);
          _dummy.quaternion.setFromUnitVectors(_upAxis, pm.velDir);
          _dummy.scale.set(1, 0.55, 1);
          _dummy.updateMatrix();
          trailInst.setMatrixAt(i, _dummy.matrix);
        } else if (actionTimer < T_BURST_END) {
          const bp = (actionTimer - T_FREEZE_END) / FW_BURST;
          const slamFactor = bp < 0.2 ? 1 - (bp / 0.2) * 0.85 : 0.15 + ((bp - 0.2) / 0.8) * 1.9;
          pm.curPos.set(
            targetAnchor.x + (pm.curPos.x - targetAnchor.x) * (1 - Math.min(0.6, dt * 8)) * (bp < 0.2 ? 0.9 : 1.04),
            1.35 + (pm.curPos.y - 1.35) * (bp < 0.2 ? 0.88 : 1.03),
            targetAnchor.z + (pm.curPos.z - targetAnchor.z) * (bp < 0.2 ? 0.9 : 1.04)
          );
          _dummy.position.copy(pm.curPos);
          _dummy.rotation.set(pm.spin.x * bp, pm.spin.y * bp, pm.spin.z * bp);
          _dummy.scale.setScalar(Math.max(0.2, 1.0 - bp * 0.35) * Math.min(1, slamFactor + 0.6));
          _dummy.updateMatrix();
          pageInst.setMatrixAt(i, _dummy.matrix);
          _dummy.scale.setScalar(0.0001);
          _dummy.updateMatrix();
          trailInst.setMatrixAt(i, _dummy.matrix);
        } else {
          const rp = (actionTimer - T_BURST_END) / FW_RETURN;
          const eased = rp * rp * (3 - 2 * rp);
          _p0.copy(pm.returnStart);
          _p2.set(root.position.x, 1.35, root.position.z);
          _p1.set(
            THREE.MathUtils.lerp(_p0.x, _p2.x, 0.5) + perpX * (pm.streamId - 1) * 3.4,
            2.4 + Math.sin(pm.orbitAngle) * 1.5,
            THREE.MathUtils.lerp(_p0.z, _p2.z, 0.5) + perpZ * (pm.streamId - 1) * 3.4
          );
          evalQuadBezier(pm.curPos, _p0, _p1, _p2, eased);
          _dummy.position.copy(pm.curPos);
          _dummy.rotation.set(pm.spin.x * rp, pm.spin.y * rp, pm.spin.z * rp);
          _dummy.scale.setScalar(Math.max(0.01, 1 - rp));
          _dummy.updateMatrix();
          pageInst.setMatrixAt(i, _dummy.matrix);
          _dummy.scale.setScalar(0.0001);
          _dummy.updateMatrix();
          trailInst.setMatrixAt(i, _dummy.matrix);
        }
      }
      pageInst.instanceMatrix.needsUpdate = true;
      trailInst.instanceMatrix.needsUpdate = true;

      if (actionTimer >= FW_FORM && actionTimer < T_BURST_END) {
        const sp = Math.min(1, Math.max(0, (actionTimer - T_TENSE_END) / 0.85));
        for (let i = 0; i < STREAM_LETTERS; i++) {
          const sid = i % 3;
          const u = (i / STREAM_LETTERS + sp * 0.95) % 1;
          const swirlAng = (sid * Math.PI * 2) / 3 + u * Math.PI * 2.5 + t * 2.2;
          const swirlRad = Math.sin(u * Math.PI) * 2.5;
          const lx =
            THREE.MathUtils.lerp(root.position.x + fwdX * 2.8, targetAnchor.x, u) +
            perpX * Math.cos(swirlAng) * swirlRad;
          const ly = 1.2 + Math.sin(swirlAng) * swirlRad * 0.72 + Math.sin(t * 6 + i) * 0.18;
          const lz =
            THREE.MathUtils.lerp(root.position.z + fwdZ * 2.8, targetAnchor.z, u) +
            perpZ * Math.cos(swirlAng) * swirlRad;
          _dummy.position.set(lx, ly, lz);
          _dummy.quaternion.copy(camera.quaternion);
          _dummy.rotateZ(i * 0.7 + t * 2.4);
          _dummy.scale.setScalar(0.55 + Math.sin(u * Math.PI) * 0.65);
          _dummy.updateMatrix();
          streamLetterInst.setMatrixAt(i, _dummy.matrix);
        }
        streamLetterInst.instanceMatrix.needsUpdate = true;
      }

      return { bloomCapFactor, novaBoost, shake, realityWarp };
    }

    return { bloomCapFactor, novaBoost, shake, realityWarp };
  };

  const dispose = () => {
    scene.remove(root);
    scene.remove(fxGroup);
    sparks.forEach((s) => (s.mesh.material as THREE.Material).dispose());
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
    texs.forEach((t) => t.dispose());
  };

  return {
    root,
    getState: () => action,
    isBusy: () => action !== 'idle',
    isInDomain: () => action === 'fourthwall',
    triggerAction,
    setJackpotShieldVisual,
    setPosition,
    flashHit,
    setDefeated,
    update,
    dispose
  };
}
