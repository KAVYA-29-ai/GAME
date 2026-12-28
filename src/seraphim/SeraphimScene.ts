import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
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
} from './textures';
import { createOphanimHalo } from './Halo';
import { createSeraphimWings, createSharedEyeGeometries } from './WingPair';
import { createDivineBackdrop } from './DivineBackdrop';
import { createVfxSystem } from './VfxSystem';
import { createShadowEnemy } from './ShadowEnemy';
import { createHeavensJudgment, JudgmentUiState } from './HeavensJudgment';

export type CameraPreset = 'front' | 'threeQuarter' | 'side' | 'core';
export type SeraphimAction = 'idle' | 'flap' | 'volley' | 'nova' | 'eyes';
export type SeraphimVariant = 'light' | 'dark';

export type { JudgmentUiState };

export interface SeraphimCallbacks {
  variant?: SeraphimVariant;
  onStateChange: (action: SeraphimAction, label: string) => void;
  onCameraChange: (preset: CameraPreset) => void;
  onTurntableChange: (active: boolean) => void;
  onToggleHud: () => void;
  onJudgmentChange?: (state: JudgmentUiState) => void;
}

export interface SeraphimController {
  setPreset: (preset: CameraPreset) => void;
  triggerAction: (action: SeraphimAction) => void;
  toggleTurntable: () => void;
  setGlow: (percent: number) => void;
  dispose: () => void;
}

/**
 * Neutral studio softbox PMREM environment: clean #8a8a8a base with one soft upper-left key,
 * weak neutral-cool right fill, and subtle rear rim strip. Zero golden flood or white haze.
 */
function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x525252);

  const addPanel = (
    w: number,
    h: number,
    color: number,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number] = [0, 0, 0]
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
    return { geo, mat };
  };

  const parts = [
    // Crisp upper-left HDR key softbox (gives metallic antique gold sharp reflections)
    addPanel(8, 9, 0xfff5e0, 2.35, [-7, 6.5, 5.5]),
    // Warm amber accent strip for antique gold richness
    addPanel(7, 4, 0xffd288, 1.85, [-4, 2.0, 7.0]),
    // Cool celestial fill card for dramatic warm/cool contrast
    addPanel(8, 8, 0xc8d8f2, 0.72, [8, 2.5, 4]),
    // Strong clean rear rim strip
    addPanel(12, 3.5, 0xffeccf, 2.15, [0, 4.5, -8]),
    // Subtle dark-slate floor bounce
    addPanel(16, 16, 0x4a4c58, 0.42, [0, -5, 0])
  ];

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(envScene, 0.03);
  pmrem.dispose();
  parts.forEach((p) => {
    p.geo.dispose();
    p.mat.dispose();
  });

  return envRT.texture;
}

const STUDIO_BG_HEX = 0x76726d;

export function initSeraphimScene(
  container: HTMLElement,
  callbacks: SeraphimCallbacks
): SeraphimController {
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const isSoftwareGl = (() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  })();

  const isDark = callbacks.variant === 'dark';
  const studioBg = new THREE.Color(isDark ? 0x181016 : STUDIO_BG_HEX);

  const scene = new THREE.Scene();
  scene.background = studioBg;
  scene.fog = null;

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 140);
  camera.position.set(-1.6, 3.0, 12.2);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(width, height);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = !isSoftwareGl;
  // Three.js 0.188+ removed PCFSoftShadowMap; use PCFShadowMap
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.style.display = 'block';
  container.appendChild(renderer.domElement);

  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // Rich HDR reflection environment for bright warm gold & crisp ivory feathers
  const envTex = createStudioEnvironment(renderer);
  scene.environment = envTex;
  scene.environmentIntensity = 0.92;

  // Calibrated soft divine UnrealBloomPass: strength 0.55 (at 50% Glow), radius 0.6, threshold 0.75
  // Glow emanates from fire core, warm gold rings & faint rim edges while keeping feather/eye details crisp.
  let glowPercent = 50;
  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;

  if (!isSoftwareGl) {
    try {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.55, 0.6, 0.75);
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    } catch {
      if (composer) composer.dispose();
      composer = null;
      bloomPass = null;
    }
  }

  // Generate procedural PBR texture sets
  const featherMaps = isDark
    ? createDarkFeatherTextureMaps(anisotropy)
    : createFeatherTextureMaps(anisotropy);
  const goldMaps = isDark
    ? createDarkIronTextureMaps(anisotropy)
    : createGoldTextureMaps(anisotropy);
  const eyeTex = isDark ? createBloodEyeTexture(anisotropy) : createEyeTexture(anisotropy);
  const glowTex = isDark
    ? createSoftGlowSprite('rgba(255,95,80,1)', 'rgba(210,25,35,0.55)', 'rgba(120,0,20,0)')
    : createSoftGlowSprite();
  const flameWispTex = createFlameWispTexture();
  const pentagramTex = isDark ? createPentagramSealTexture() : null;

  // Tuned PBR Materials (Light: ivory & antique gold | Dark: weathered charcoal-bone, obsidian-iron & blood eyes)
  const featherMat = new THREE.MeshPhysicalMaterial({
    color: isDark ? 0x9e8c88 : 0xe8e4dc,
    map: featherMaps.map,
    normalMap: featherMaps.normalMap,
    normalScale: new THREE.Vector2(isDark ? 1.1 : 0.85, isDark ? 1.1 : 0.85),
    roughnessMap: featherMaps.roughnessMap,
    roughness: isDark ? 0.78 : 0.70,
    metalness: isDark ? 0.08 : 0.0,
    sheen: 0.48,
    sheenColor: new THREE.Color(isDark ? 0xff4238 : 0xfffdf6),
    sheenRoughness: 0.52
  });

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: isDark ? 0x625054 : 0xd4af37,
    map: goldMaps.map,
    bumpMap: goldMaps.bumpMap,
    bumpScale: 0.024,
    roughnessMap: goldMaps.roughnessMap,
    metalness: isDark ? 0.72 : 1.0,
    roughness: isDark ? 0.52 : 0.28,
    emissive: new THREE.Color(isDark ? 0x450408 : 0x3a2800),
    emissiveIntensity: 1.0,
    envMapIntensity: isDark ? 0.32 : 1.4,
    clearcoat: isDark ? 0.0 : 0.22,
    clearcoatRoughness: 0.22
  });

  const eyeMat = new THREE.MeshPhysicalMaterial({
    map: eyeTex,
    roughness: isDark ? 0.22 : 0.06,
    metalness: 0.0,
    emissive: isDark ? new THREE.Color(0xff2418) : new THREE.Color(0x000000),
    emissiveIntensity: isDark ? 0.65 : 0,
    clearcoat: isDark ? 0.15 : 1.0,
    clearcoatRoughness: 0.02
  });

  // Balanced Divine Celestial Backdrop (deep twilight sky, subtle rays, arches & horizon clouds — NO white haze!)
  const backdrop = createDivineBackdrop(scene);

  // Seamless shadow catcher floor (NO circle, NO grid, NO swirls!)
  const floorShadowGeo = new THREE.PlaneGeometry(28, 28);
  const floorShadowMat = new THREE.ShadowMaterial({
    color: 0x000000,
    opacity: 0.22
  });
  const floorShadow = new THREE.Mesh(floorShadowGeo, floorShadowMat);
  floorShadow.rotation.x = -Math.PI / 2;
  floorShadow.position.y = -0.28;
  floorShadow.receiveShadow = true;
  scene.add(floorShadow);

  // Subtle soft contact shadow directly beneath the Seraphim (works even in software WebGL)
  const shadowTex = createSoftGlowSprite(
    'rgba(24,24,26,0.28)',
    'rgba(24,24,26,0.12)',
    'rgba(24,24,26,0.0)'
  );
  const contactShadowGeo = new THREE.PlaneGeometry(4.6, 2.8);
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false
  });
  const contactShadow = new THREE.Mesh(contactShadowGeo, contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = -0.275;
  scene.add(contactShadow);

  // Studio 3-Point Lighting: one soft key from upper left, weak fill, rim from behind
  const hemi = new THREE.HemisphereLight(isDark ? 0x682428 : 0xf2f2f2, isDark ? 0x1a0608 : 0x626262, isDark ? 0.35 : 0.22);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(isDark ? 0xff4c44 : 0xfff7ea, isDark ? 1.85 : 2.05);
  keyLight.position.set(-5.5, 8.6, 5.4);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 24;
  const sd = 5.4;
  keyLight.shadow.camera.left = -sd;
  keyLight.shadow.camera.right = sd;
  keyLight.shadow.camera.top = sd + 1.5;
  keyLight.shadow.camera.bottom = -sd + 1.1;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.025;
  keyLight.shadow.radius = 4;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(isDark ? 0xff2824 : 0xfffaf0, isDark ? 1.45 : 1.24);
  rimLight.position.set(1.2, 5.5, -7.2);
  scene.add(rimLight);

  const coolFill = new THREE.DirectionalLight(isDark ? 0x991820 : 0xe6ecf8, 0.42);
  coolFill.position.set(6.2, 2.4, 4.5);
  scene.add(coolFill);

  const sharedEye = createSharedEyeGeometries();

  // Root Seraphim Hero Group
  const seraphim = new THREE.Group();
  scene.add(seraphim);

  // Gentle soft whitish angelic light resting behind the core (scales with Glow slider)
  const angelicGlowTex = isDark
    ? createSoftGlowSprite(
      'rgba(220,16,18,0.58)',
      'rgba(140,8,14,0.28)',
      'rgba(20,0,4,0.0)'
    )
    : createSoftGlowSprite(
      'rgba(255,252,242,0.42)',
      'rgba(246,240,226,0.16)',
      'rgba(235,230,220,0.0)'
    );
  const angelicAuraMat = new THREE.SpriteMaterial({
    map: angelicGlowTex,
    transparent: true,
    opacity: 0.32,
    blending: isDark ? THREE.NormalBlending : THREE.AdditiveBlending,
    depthWrite: false
  });
  const angelicAura = new THREE.Sprite(angelicAuraMat);
  angelicAura.position.set(0, 2.38, -1.35);
  angelicAura.scale.set(5.4, 5.2, 1);
  seraphim.add(angelicAura);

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

  // Dark Seraphim Abyssal Core Diamond Eye + Wing Claws + 5 Orbiting Pentagrams
  const darkExtraGeos: THREE.BufferGeometry[] = [];
  const darkExtraMats: THREE.Material[] = [];
  const darkPentagrams: THREE.Mesh[] = [];
  let darkCoreEye: THREE.Group | null = null;
  if (isDark && pentagramTex) {
    const coreGroup = new THREE.Group();
    coreGroup.position.set(0, 2.32, 0.34);
    coreGroup.scale.setScalar(3.8);
    const bezelMesh = new THREE.Mesh(sharedEye.eyeBezelGeo, goldMat);
    const eyeMesh = new THREE.Mesh(sharedEye.eyeBallGeo, eyeMat);
    eyeMesh.position.z = 0.005;
    coreGroup.add(bezelMesh, eyeMesh);
    seraphim.add(coreGroup);
    darkCoreEye = coreGroup;

    const sealGeo = new THREE.PlaneGeometry(0.75, 0.75);
    const sealMat = new THREE.MeshBasicMaterial({
      map: pentagramTex,
      color: new THREE.Color(1.0, 0.14, 0.14),
      transparent: true,
      opacity: 0.94,
      blending: THREE.NormalBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    darkExtraGeos.push(sealGeo);
    darkExtraMats.push(sealMat);

    const sealCoords: [number, number, number][] = [
      [0, 4.75, -0.25],
      [-2.55, 3.0, -0.15],
      [2.55, 3.0, -0.15],
      [-1.95, 0.85, -0.1],
      [1.95, 0.85, -0.1]
    ];
    sealCoords.forEach(([sx, sy, sz]) => {
      const m = new THREE.Mesh(sealGeo, sealMat);
      m.position.set(sx, sy, sz);
      seraphim.add(m);
      darkPentagrams.push(m);
    });
  }

  // World-space wingtip anchors for golden energy trails
  const wingTipAnchors: THREE.Object3D[] = [
    wings.upper.leftTipAnchor,
    wings.upper.rightTipAnchor,
    wings.middle.leftTipAnchor,
    wings.middle.rightTipAnchor
  ];

  // Volley projectile launch anchors positioned along all 6 wing inner ridges
  const volleyAnchorObjs: THREE.Object3D[] = [
    wings.upper.leftInnerAnchor,
    wings.upper.rightInnerAnchor,
    wings.middle.leftInnerAnchor,
    wings.middle.rightInnerAnchor,
    wings.lower.leftInnerAnchor,
    wings.lower.rightInnerAnchor
  ];

  // Kinetic VFX Engine (Trails, Shedding Feathers, Air Rings, Nova Pillar, Feather-Lances, Motes)
  const vfx = createVfxSystem(scene, glowTex, isDark);

  // Solar Nova Dual Shockwave Rings
  const shockRingGeo = new THREE.RingGeometry(0.6, 0.85, 72);
  const shockRingMat = new THREE.MeshBasicMaterial({
    color: isDark ? new THREE.Color(2.0, 0.28, 0.35) : new THREE.Color(1.9, 1.48, 0.62),
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const shockRing = new THREE.Mesh(shockRingGeo, shockRingMat);
  shockRing.position.set(0, 2.32, 0.05);
  scene.add(shockRing);

  const shockRing2Geo = new THREE.TorusGeometry(0.85, 0.032, 12, 80);
  const shockRing2Mat = new THREE.MeshBasicMaterial({
    color: isDark ? 0xff2842 : 0xffd272,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const shockRing2 = new THREE.Mesh(shockRing2Geo, shockRing2Mat);
  shockRing2.position.set(0, 2.32, 0);
  scene.add(shockRing2);

  // Dark Shadow Enemy standing in front of the Seraphim, slightly offset to one side
  const shadowEnemy = createShadowEnemy(scene, glowTex, new THREE.Vector3(1.75, -0.28, 3.2));

  // Track phase label updates cleanly without spamming React
  const PHASE_LABELS: Record<JudgmentUiState['phase'], string> = isDark
    ? {
      idle: 'Abyssal Idle',
      charge: 'Abyssal: Charging...',
      expand: 'Abyssal Judgment!',
      eyes: 'Abyssal: 12 Blood Eyes',
      rings: 'Abyssal: Crimson Seals',
      ringCharge: 'Abyssal: Void Charge',
      beams: 'Abyssal: Blood Beams!',
      finish: 'Abyssal: Void Pillar!',
      end: 'Abyssal: Shatter'
    }
    : {
      idle: 'Serene Idle',
      charge: 'Judgment: Charging...',
      expand: "Heaven's Judgment!",
      eyes: 'Judgment: 12 Eyes',
      rings: 'Judgment: Magic Rings',
      ringCharge: 'Judgment: Ring Charge',
      beams: 'Judgment: Divine Beams!',
      finish: 'Judgment: Sky Pillar!',
      end: 'Judgment: Shatter'
    };

  let lastJudgmentPhase: JudgmentUiState['phase'] = 'idle';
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
    shadowEnemy,
    (uiState) => {
      callbacks.onJudgmentChange?.(uiState);
      if (uiState.phase !== lastJudgmentPhase) {
        lastJudgmentPhase = uiState.phase;
        if (uiState.active) {
          callbacks.onStateChange('eyes', PHASE_LABELS[uiState.phase]);
        } else {
          callbacks.onStateChange('idle', 'Serene Idle');
        }
      }
    }
  );

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // =========================================================================
  // INTERACTION, FLIGHT PHYSICS, CAMERA ORBIT & ACTION STATE MACHINE
  // =========================================================================
  const presets: Record<CameraPreset, { rx: number; ry: number; zoom: number; lookY: number }> = {
    front: { rx: 0.08, ry: 0.0, zoom: 12.2, lookY: 2.08 },
    threeQuarter: { rx: 0.10, ry: -0.16, zoom: 12.2, lookY: 2.08 },
    side: { rx: 0.08, ry: Math.PI / 2, zoom: 12.2, lookY: 2.08 },
    core: { rx: 0.04, ry: 0.0, zoom: 3.25, lookY: 2.32 }
  };

  let isDragging = false;
  let prevPtr = { x: 0, y: 0 };
  const targetRot = { x: 0.10, y: -0.16 };
  const currentRot = { x: 0.10, y: -0.16 };
  let targetZoom = 12.2;
  let currentZoom = 12.2;
  let targetLookY = 2.08;
  let currentLookY = 2.08;
  let turntable = false;

  const keys: Record<string, boolean> = {};
  const glideVel = new THREE.Vector3();

  let activeAction: SeraphimAction = 'idle';
  let actionTimer = 0;
  let novaBurstFired = false;
  let flapImpulse = 0;
  let novaBoost = 0;
  let novaSpread = 0;
  let attackSweep = 0;
  let flutter = 0;
  let domainBlend = 0;
  let shockLife = 0;
  let cameraShake = 0;
  let hitstop = 0;

  // Kinetic flight engine state
  let flightPhase = 0;
  let prevSinPhase = 0;
  let moveIntensity = 0;
  let liftImpulseY = 0;
  let liftVelY = 0;
  let featherDropTimer = 0;
  let featherDropIdx = 0;

  const _coreWorld = new THREE.Vector3(0, 2.32, 0);
  const _dropPos = new THREE.Vector3();
  const _camFwd = new THREE.Vector3();
  const _camRight = new THREE.Vector3();
  const _currentLookTarget = new THREE.Vector3(0.35, 2.08, 0.7);
  const _domainBgColor = new THREE.Color(0x02030a);
  const _tempBgColor = new THREE.Color();
  const _volleyPts = volleyAnchorObjs.map(() => new THREE.Vector3());
  const _airOrigin = new THREE.Vector3();
  const _airNormal = new THREE.Vector3(0, 1, 0);
  const _upVec = new THREE.Vector3(0, 1, 0);
  const _aimDir = new THREE.Vector3(0, -0.06, 1);

  const returnToBaseState = () => {
    if (judgment.isActive()) {
      activeAction = 'eyes';
      callbacks.onStateChange('eyes', PHASE_LABELS[lastJudgmentPhase]);
      return;
    }
    activeAction = 'idle';
    callbacks.onStateChange('idle', isDark ? 'Abyssal Idle' : 'Serene Idle');
  };

  const fireVolley = () => {
    _coreWorld.set(seraphim.position.x, 2.32 + seraphim.position.y, seraphim.position.z);
    for (let i = 0; i < volleyAnchorObjs.length; i++) {
      volleyAnchorObjs[i].getWorldPosition(_volleyPts[i]);
    }
    _aimDir.set(Math.sin(seraphim.rotation.y), -0.06, Math.cos(seraphim.rotation.y));
    vfx.spawnJudgmentVolley(_volleyPts, _aimDir);
    vfx.spawnFeathers(_coreWorld, 12, 3.2);
    vfx.spawnSparks(_coreWorld, 32, 1.8, 5.2);
    _airNormal.copy(_aimDir);
    vfx.spawnAirRing(_coreWorld, _airNormal, 0.85, 4.6);
  };

  const triggerAction = (action: SeraphimAction) => {
    _coreWorld.set(seraphim.position.x, 2.32 + seraphim.position.y, seraphim.position.z);

    if (action === 'eyes') {
      if (judgment.start(camera.position, _currentLookTarget)) {
        activeAction = 'eyes';
        actionTimer = 0;
        flutter = 1.0;
        vfx.spawnSparks(_coreWorld, 48, 1.8, 5.2);
      }
      return;
    }

    if (judgment.isActive()) return;

    activeAction = action;
    actionTimer = 0;

    if (action === 'idle') {
      callbacks.onStateChange('idle', isDark ? 'Abyssal Idle' : 'Serene Idle');
    } else if (action === 'flap') {
      liftVelY = Math.max(liftVelY, 2.25);
      flutter = 1.0;
      cameraShake = Math.max(cameraShake, 0.085);
      vfx.spawnSparks(_coreWorld, 36, 1.6, 4.2);
      vfx.spawnFeathers(_coreWorld, 16, 3.4);
      _airOrigin.set(seraphim.position.x, seraphim.position.y + 1.0, seraphim.position.z);
      vfx.spawnAirRing(_airOrigin, _upVec, 0.9, 5.8);
      _aimDir.set(Math.sin(seraphim.rotation.y), -0.05, Math.cos(seraphim.rotation.y));
      vfx.spawnGaleWave(_coreWorld, _aimDir);
      callbacks.onStateChange('flap', isDark ? 'Abyssal Wingbeat' : 'Celestial Wingbeat');
    } else if (action === 'volley') {
      flutter = 0.85;
      cameraShake = Math.max(cameraShake, 0.14);
      fireVolley();
      callbacks.onStateChange('volley', isDark ? 'Blood Volley' : 'Judgment Volley');
    } else if (action === 'nova') {
      novaBurstFired = false;
      flutter = 1.0;
      callbacks.onStateChange('nova', isDark ? 'Void Nova Charging...' : 'Solar Nova Charging...');
    }
  };

  const setPreset = (preset: CameraPreset) => {
    const p = presets[preset];
    targetRot.x = p.rx;
    targetRot.y = p.ry;
    targetZoom = p.zoom;
    targetLookY = p.lookY;
    callbacks.onCameraChange(preset);
  };

  const toggleTurntable = () => {
    turntable = !turntable;
    callbacks.onTurntableChange(turntable);
  };

  const setGlow = (percent: number) => {
    glowPercent = Math.max(0, Math.min(100, percent));
  };

  const dom = renderer.domElement;
  const onPointerDown = (e: PointerEvent) => {
    isDragging = true;
    prevPtr = { x: e.clientX, y: e.clientY };
  };
  const onPointerMove = (e: PointerEvent) => {
    if (!isDragging) return;
    if (turntable) {
      turntable = false;
      callbacks.onTurntableChange(false);
    }
    targetRot.y -= (e.clientX - prevPtr.x) * 0.007;
    targetRot.x = Math.max(-0.24, Math.min(0.85, targetRot.x + (e.clientY - prevPtr.y) * 0.006));
    prevPtr = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = () => {
    isDragging = false;
  };
  const onWheel = (e: WheelEvent) => {
    targetZoom = Math.max(2.6, Math.min(16.0, targetZoom + e.deltaY * 0.005));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright' || k === ' ') {
      e.preventDefault();
    }
    keys[k] = true;
    if (e.repeat) return;
    if (k === ' ') {
      triggerAction('flap');
    } else if (k === 'f') {
      triggerAction('volley');
    } else if (k === 'e') {
      triggerAction('nova');
    } else if (k === 'l') {
      triggerAction('eyes');
    } else if (k === 'h') {
      callbacks.onToggleHud();
    }
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys[e.key.toLowerCase()] = false;
  };
  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    if (composer) composer.setSize(w, h);
    if (bloomPass) bloomPass.resolution.set(w, h);
  };

  dom.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  dom.addEventListener('wheel', onWheel, { passive: true });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', onResize);

  const clock = new THREE.Clock();
  let frameId = 0;
  let disposed = false;

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext | null;
    if (!gl || typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  const animate = () => {
    if (disposed) return;
    const rawDt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    let dt = rawDt;
    if (hitstop > 0) {
      hitstop = Math.max(0, hitstop - rawDt);
      dt = rawDt * 0.14;
    }

    if (turntable) {
      targetRot.y += rawDt * 0.34;
    }

    const damp = 1 - Math.exp(-8 * rawDt);
    currentRot.x = THREE.MathUtils.lerp(currentRot.x, targetRot.x, damp);
    currentRot.y = THREE.MathUtils.lerp(currentRot.y, targetRot.y, damp);
    currentZoom = THREE.MathUtils.lerp(currentZoom, targetZoom, damp);
    currentLookY = THREE.MathUtils.lerp(currentLookY, targetLookY, damp);

    // =====================================================================
    // KINETIC WASD FLIGHT PHYSICS & RHYTHMIC WINGBEAT DRIVE
    // =====================================================================
    let mf = 0;
    let mr = 0;
    if (keys['w'] || keys['arrowup']) mf += 1;
    if (keys['s'] || keys['arrowdown']) mf -= 1;
    if (keys['a'] || keys['arrowleft']) mr -= 1;
    if (keys['d'] || keys['arrowright']) mr += 1;
    const isMoving = mf !== 0 || mr !== 0;
    const isSprinting = Boolean(keys['shift']) && isMoving;

    if (isMoving) {
      camera.getWorldDirection(_camFwd);
      _camFwd.y = 0;
      _camFwd.normalize();
      _camRight.crossVectors(_camFwd, THREE.Object3D.DEFAULT_UP).normalize();
      const speed = isSprinting ? 5.2 : 2.85;
      const len = Math.hypot(mf, mr) || 1;
      const nf = mf / len;
      const nr = mr / len;
      glideVel.x = THREE.MathUtils.lerp(glideVel.x, (_camFwd.x * nf + _camRight.x * nr) * speed, damp);
      glideVel.z = THREE.MathUtils.lerp(glideVel.z, (_camFwd.z * nf + _camRight.z * nr) * speed, damp);
    } else {
      glideVel.multiplyScalar(Math.pow(0.055, rawDt));
    }

    const horizSpeed = Math.hypot(glideVel.x, glideVel.z);
    const targetMoveIntensity = THREE.MathUtils.clamp(horizSpeed / 3.0, 0, isSprinting ? 1.35 : 1.0);
    moveIntensity = THREE.MathUtils.lerp(moveIntensity, targetMoveIntensity, 1 - Math.exp(-7 * rawDt));

    // Advance continuous wingbeat phase fast when flying/sprinting!
    const beatRate = 1.6 + moveIntensity * (isSprinting ? 6.4 : 4.2);
    flightPhase += dt * beatRate;

    // Trigger organic wingbeat micro-lift, shedding feathers & air rings on each downstroke peak!
    const curSinPhase = Math.sin(flightPhase);
    if (moveIntensity > 0.25 && prevSinPhase > 0.2 && curSinPhase <= 0.2) {
      liftVelY += 0.68 * moveIntensity;
      _coreWorld.set(seraphim.position.x, 2.2 + seraphim.position.y, seraphim.position.z);
      vfx.spawnFeathers(_coreWorld, isSprinting ? 6 : 3, isSprinting ? 1.8 : 1.1);
      vfx.spawnSparks(_coreWorld, isSprinting ? 8 : 3, 0.8, 2.2);
      if (isSprinting) {
        _airOrigin.set(seraphim.position.x, seraphim.position.y + 1.0, seraphim.position.z);
        vfx.spawnAirRing(_airOrigin, _upVec, 0.75, 4.2);
      }
    }
    prevSinPhase = curSinPhase;

    // Continuous graceful dropping feathers shedding from the wings during movement
    if (moveIntensity > 0.12) {
      featherDropTimer += rawDt * (isSprinting ? 2.4 : 1.25);
      if (featherDropTimer >= 0.18) {
        featherDropTimer = 0;
        const anchor = volleyAnchorObjs[featherDropIdx % volleyAnchorObjs.length];
        featherDropIdx++;
        anchor.getWorldPosition(_dropPos);
        vfx.spawnFeathers(_dropPos, isSprinting ? 2 : 1, 0.65);
      }
    } else {
      featherDropTimer = 0;
    }

    // Vertical spring buoyancy riding the wingbeats + flap impulse lift
    liftVelY -= 4.8 * liftImpulseY * dt; // spring back toward hover height
    liftVelY *= Math.pow(0.08, dt);
    liftImpulseY = THREE.MathUtils.clamp(liftImpulseY + liftVelY * dt, -0.35, 1.35);

    seraphim.position.x = THREE.MathUtils.clamp(seraphim.position.x + glideVel.x * dt, -4.8, 4.8);
    seraphim.position.z = THREE.MathUtils.clamp(seraphim.position.z + glideVel.z * dt, -4.8, 4.8);
    seraphim.position.y = Math.sin(t * 0.95) * 0.08 + liftImpulseY + Math.sin(flightPhase - 0.6) * 0.09 * moveIntensity;

    // Aerodynamic banking roll, forward dive pitch & subtle yaw turning!
    const bankTarget = THREE.MathUtils.clamp(-mr * 0.16 * moveIntensity - glideVel.x * 0.03, -0.26, 0.26);
    const pitchTarget = THREE.MathUtils.clamp(mf * 0.17 * moveIntensity, -0.2, 0.22);
    const yawTarget = THREE.MathUtils.clamp(-mr * 0.24 * moveIntensity, -0.34, 0.34);

    seraphim.rotation.z = THREE.MathUtils.lerp(seraphim.rotation.z, bankTarget, damp);
    seraphim.rotation.x = THREE.MathUtils.lerp(seraphim.rotation.x, pitchTarget, damp);
    seraphim.rotation.y = THREE.MathUtils.lerp(seraphim.rotation.y, yawTarget, damp);

    // Advance Heaven's Judgment 8-second domain state machine
    const jOut = judgment.update(t, rawDt, seraphim.position);
    shadowEnemy.update(t, rawDt, jOut.enemyHitIntensity);

    // Hide the grey studio backdrop, floor shadow & contact shadow completely inside the domain!
    const hideDomain = jOut.hideWorldFactor;
    backdrop.group.visible = hideDomain < 0.72;
    floorShadow.visible = hideDomain < 0.25;
    contactShadow.visible = hideDomain < 0.25;
    _tempBgColor.copy(studioBg).lerp(_domainBgColor, hideDomain);
    scene.background = _tempBgColor;

    // Keep contact shadow & shockwaves centered on the flying angel
    contactShadow.position.x = seraphim.position.x;
    contactShadow.position.z = seraphim.position.z;
    const shadowFade = THREE.MathUtils.clamp(1.0 - liftImpulseY * 0.35, 0.35, 1.0);
    contactShadow.scale.setScalar(0.9 + (1 - shadowFade) * 0.45);
    contactShadowMat.opacity = shadowFade * 0.9 * (1 - hideDomain);

    shockRing.position.set(seraphim.position.x, 2.32 + seraphim.position.y, seraphim.position.z + 0.05);
    shockRing2.position.set(seraphim.position.x, 2.32 + seraphim.position.y, seraphim.position.z);

    // Camera shake decay + cinematic Heaven's Judgment camera override
    let sx = 0;
    let sy = 0;
    const activeShake = Math.max(cameraShake, jOut.cameraOverride.shake);
    if (activeShake > 0.002) {
      sx = (Math.random() - 0.5) * activeShake;
      sy = (Math.random() - 0.5) * activeShake;
    }
    if (cameraShake > 0.002) {
      cameraShake *= Math.pow(0.04, rawDt);
    }

    const lookAtX = seraphim.position.x * 0.72;
    const lookAtZ = seraphim.position.z * 0.72;
    const lookY = currentLookY + seraphim.position.y * 0.35;
    _currentLookTarget.set(lookAtX, lookY, lookAtZ);

    if (jOut.cameraOverride.active) {
      camera.position.set(
        jOut.cameraOverride.pos.x + sx,
        Math.max(0.45, jOut.cameraOverride.pos.y + sy),
        jOut.cameraOverride.pos.z
      );
      camera.lookAt(jOut.cameraOverride.lookAt);
    } else {
      camera.position.x = lookAtX + Math.sin(currentRot.y) * Math.cos(currentRot.x) * currentZoom + sx;
      camera.position.y = Math.max(0.55, Math.sin(currentRot.x) * currentZoom + lookY + sy);
      camera.position.z = lookAtZ + Math.cos(currentRot.y) * Math.cos(currentRot.x) * currentZoom;
      camera.lookAt(_currentLookTarget);
    }

    // Smooth C1-continuous action envelopes (zero jump discontinuities mid-flight!)
    if (activeAction === 'flap') {
      actionTimer += dt;
      const p = Math.min(1, actionTimer / 1.15);
      const env = Math.sin(p * Math.PI); // 0 -> 1 -> 0 smooth envelope
      flapImpulse = Math.sin(p * Math.PI * 2) * env * 1.15;
      if (actionTimer >= 1.15) {
        flapImpulse = 0;
        returnToBaseState();
      }
    } else if (activeAction === 'volley') {
      actionTimer += dt;
      const targetSweep =
        actionTimer < 0.22
          ? Math.sin((actionTimer / 0.22) * (Math.PI / 2))
          : Math.max(0, 1 - (actionTimer - 0.22) / 0.68);
      attackSweep = THREE.MathUtils.lerp(attackSweep, targetSweep, 1 - Math.exp(-18 * rawDt));
      if (actionTimer >= 0.92) {
        attackSweep = 0;
        returnToBaseState();
      }
    } else if (activeAction === 'nova') {
      actionTimer += dt;
      if (actionTimer < 0.24) {
        const p = actionTimer / 0.24;
        const ease = p * p * (3 - 2 * p);
        novaSpread = -ease * 0.92;
        novaBoost = ease * 0.62;
        cameraShake = Math.max(cameraShake, ease * 0.045);
      } else {
        if (!novaBurstFired) {
          novaBurstFired = true;
          hitstop = 0.042;
          shockLife = 1.0;
          cameraShake = 0.26;
          liftVelY = Math.max(liftVelY, 2.0);
          _coreWorld.set(seraphim.position.x, 2.32 + seraphim.position.y, seraphim.position.z);
          vfx.triggerNovaPillar(_coreWorld);
          vfx.spawnSparks(_coreWorld, 100, 2.6, 8.0);
          vfx.spawnFeathers(_coreWorld, 28, 4.8);
          vfx.spawnAirRing(_coreWorld, _upVec, 1.0, 7.0);
          callbacks.onStateChange('nova', isDark ? 'Void Nova!' : 'Solar Nova!');
        }
        const rel = actionTimer - 0.24;
        const p = Math.min(1, rel / 1.35);
        novaBoost = Math.pow(1 - p, 1.6);
        novaSpread = Math.sin(Math.min(1, rel / 0.95) * Math.PI) * 1.1;
        flapImpulse = novaSpread * 0.58;
      }

      if (actionTimer >= 1.62) {
        novaBoost = 0;
        novaSpread = 0;
        flapImpulse = 0;
        returnToBaseState();
      }
    } else {
      flapImpulse = THREE.MathUtils.lerp(flapImpulse, 0, damp);
      novaBoost = THREE.MathUtils.lerp(novaBoost, 0, damp);
      novaSpread = THREE.MathUtils.lerp(novaSpread, 0, damp);
      attackSweep = THREE.MathUtils.lerp(attackSweep, 0, damp);
    }

    flutter = THREE.MathUtils.lerp(flutter, moveIntensity * 0.65, 1 - Math.exp(-4 * rawDt));

    // Update all 3 pairs of articulated kinetic wings (including fold override & camera-tracking eyes!)
    const wingInput = {
      time: t,
      dt,
      moveIntensity,
      moveForward: mf,
      moveRight: mr,
      flightPhase,
      flapImpulse,
      novaSpread,
      attackSweep,
      flutter,
      foldOverride: jOut.wingFold,
      cameraPos: camera.position
    };
    wings.upper.update(wingInput);
    wings.middle.update(wingInput);
    wings.lower.update(wingInput);

    // Update Ophanim flat-band antique-gold halo, dense camera-tracking eyes, fire & rising sparks
    halo.update(t, dt, novaBoost, domainBlend, camera.position, jOut.ringSpeedMult);

    // Animate Dark Seraphim orbiting pentagram seals & center Abyssal Eye movement
    darkPentagrams.forEach((m, idx) => {
      m.rotation.z = t * (idx % 2 === 0 ? 0.65 : -0.65);
    });
    if (darkCoreEye) {
      darkCoreEye.lookAt(camera.position);
      darkCoreEye.rotation.y += Math.sin(t * 2.4) * 0.22 + Math.sin(t * 7.5) * 0.04;
      darkCoreEye.rotation.x += Math.cos(t * 1.9) * 0.14;
      const pulse = 3.8 * (1.0 + Math.sin(t * 3.8) * 0.05);
      darkCoreEye.scale.setScalar(pulse);
    }

    // Update balanced divine celestial backdrop smoothly on rawDt
    backdrop.update(t, rawDt, camera, novaBoost, domainBlend, seraphim.position);

    // Update real-time world-space VFX (falling feathers, trails, air rings, volley, sparks)
    const trailIntensity = Math.min(1.0, moveIntensity * 0.85 + Math.abs(flapImpulse) * 0.65 + attackSweep * 0.85);
    vfx.update(t, rawDt, camera, wingTipAnchors, trailIntensity, novaBoost, domainBlend);

    // Update Solar Nova shockwave rings
    if (shockLife > 0) {
      shockLife = Math.max(0, shockLife - rawDt * 1.05);
      const prog = 1 - shockLife;
      shockRing.scale.setScalar(0.85 + prog * 7.4);
      shockRing.lookAt(camera.position);
      shockRingMat.opacity = shockLife * 0.88;

      shockRing2.scale.setScalar(0.65 + prog * 5.8);
      shockRing2.rotation.x = Math.PI * 0.5 + prog * 1.05;
      shockRing2Mat.opacity = shockLife * 0.72;
    } else {
      shockRingMat.opacity = 0;
      shockRing2Mat.opacity = 0;
    }

    // Smoothly blend domain lighting factor while Heaven's Judgment is active
    domainBlend = THREE.MathUtils.lerp(domainBlend, jOut.active ? 1 : 0, 1 - Math.exp(-3.8 * rawDt));

    // Glow slider drives UnrealBloomPass strength (0..100% -> 0.0..1.1; default 50% -> 0.55)
    // Capped at 0.62 during Heaven's Judgment so beams radiate golden glow while runes stay crisp!
    const glowNorm = glowPercent / 100;
    angelicAuraMat.opacity = glowNorm * 0.64 * (jOut.active ? 0.34 : 1.0);
    if (bloomPass) {
      const rawBloom = (glowNorm * 1.1 + novaBoost * 0.24 * Math.max(0.4, glowNorm)) * jOut.bloomCapFactor;
      bloomPass.strength = jOut.active ? Math.min(0.62, Math.max(0.42, rawBloom)) : rawBloom;
      bloomPass.radius = jOut.active ? 0.56 : 0.6;
      bloomPass.threshold = jOut.active ? 0.74 : 0.75;
    }

    if (composer) {
      try {
        composer.render();
      } catch {
        composer.dispose();
        composer = null;
        bloomPass = null;
        renderer.render(scene, camera);
      }
    } else {
      renderer.render(scene, camera);
    }

    if (isSoftwareGl) afterDraw(animate);
    else frameId = requestAnimationFrame(animate);
  };

  animate();

  const dispose = () => {
    disposed = true;
    cancelAnimationFrame(frameId);
    window.clearTimeout(frameId);
    dom.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    dom.removeEventListener('wheel', onWheel);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('resize', onResize);

    backdrop.dispose();
    vfx.dispose();
    judgment.dispose();
    shadowEnemy.dispose();

    [
      ...wings.geometries,
      ...halo.geometries,
      sharedEye.eyeBezelGeo,
      sharedEye.eyeBallGeo,
      floorShadowGeo,
      contactShadowGeo,
      shockRingGeo,
      shockRing2Geo,
      ...darkExtraGeos
    ].forEach((g) => g.dispose());

    [
      featherMat,
      goldMat,
      eyeMat,
      angelicAuraMat,
      floorShadowMat,
      contactShadowMat,
      shockRingMat,
      shockRing2Mat,
      ...halo.materials,
      ...darkExtraMats
    ].forEach((m) => m.dispose());

    [
      ...Object.values(featherMaps),
      ...Object.values(goldMaps),
      eyeTex,
      glowTex,
      angelicGlowTex,
      flameWispTex,
      shadowTex,
      envTex,
      ...(pentagramTex ? [pentagramTex] : [])
    ].forEach((t) => t.dispose());

    if (composer) composer.dispose();
    if (dom.parentNode) dom.parentNode.removeChild(dom);
    renderer.dispose();
  };

  return { setPreset, triggerAction, toggleTurntable, setGlow, dispose };
}
