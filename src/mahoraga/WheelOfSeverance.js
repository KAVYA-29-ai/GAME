// @ts-nocheck
import * as THREE from 'three';

/**
 * Soft radial particle texture (zero square particles!)
 */
function createSoftGlowTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.28, 'rgba(180,248,255,0.88)');
  g.addColorStop(0.62, 'rgba(255,208,96,0.32)');
  g.addColorStop(1.0, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural ground fracture & sacred rune scorch texture (cyan + gold cracks)
 */
function createFractureCrackTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  // Soft golden-cyan inner glow
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.45);
  glow.addColorStop(0, 'rgba(200,252,255,0.85)');
  glow.addColorStop(0.32, 'rgba(255,212,102,0.38)');
  glow.addColorStop(0.7, 'rgba(80,220,255,0.12)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.46, 0, Math.PI * 2);
  ctx.fill();

  // Concentric Dharma ring cracks
  ctx.strokeStyle = 'rgba(255,222,126,0.88)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.34, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(140,245,255,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.25, 0, Math.PI * 2);
  ctx.stroke();

  // Jagged branching radial cracks (deterministic pseudo-random)
  let seed = 7717;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 16; i++) {
    const baseAngle = (i / 16) * Math.PI * 2 + (rand() - 0.5) * 0.16;
    let x = cx + Math.cos(baseAngle) * 14;
    let y = cy + Math.sin(baseAngle) * 14;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const steps = 6;
    for (let s = 1; s <= steps; s++) {
      const r = 14 + (s / steps) * (size * 0.42);
      const jitter = (rand() - 0.5) * 0.16;
      x = cx + Math.cos(baseAngle + jitter) * r;
      y = cy + Math.sin(baseAngle + jitter) * r;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(220,255,255,0.92)' : 'rgba(255,210,104,0.85)';
    ctx.lineWidth = i % 2 === 0 ? 3.0 : 2.2;
    ctx.stroke();
  }

  // Central horizontal bisection gash
  const gash = ctx.createLinearGradient(0, cy, size, cy);
  gash.addColorStop(0, 'rgba(0,0,0,0)');
  gash.addColorStop(0.2, 'rgba(130,245,255,0.7)');
  gash.addColorStop(0.5, 'rgba(255,255,255,1)');
  gash.addColorStop(0.8, 'rgba(255,215,110,0.7)');
  gash.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gash;
  ctx.fillRect(0, cy - 5, size, 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Faceted crystal Sword of Extermination geometry (diamond cross-section blade)
 */
function createSpectralBladeGeometry() {
  const geo = new THREE.BufferGeometry();
  // Blade pointing along +Z (tip at z = 2.05)
  const verts = new Float32Array([
    // Tip top-left, top-right, bottom-right, bottom-left faces
    0, 0.08, 0.0,   -0.11, 0, 0.25,    0, 0, 2.08,
    0.11, 0, 0.25,   0, 0.08, 0.0,     0, 0, 2.08,
    0, -0.08, 0.0,   0.11, 0, 0.25,    0, 0, 2.08,
    -0.11, 0, 0.25,  0, -0.08, 0.0,    0, 0, 2.08,

    // Tang / heel cap
    0, 0.08, 0.0,    0.11, 0, 0.25,    0, 0.06, -0.18,
    0, 0.08, 0.0,    0, 0.06, -0.18,  -0.11, 0, 0.25,
    0, -0.08, 0.0,  -0.11, 0, 0.25,    0, -0.06, -0.18,
    0, -0.08, 0.0,   0, -0.06, -0.18,  0.11, 0, 0.25,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * GLSL ShaderMaterial for glowing 8-handled spectral Dharma Wheel mandala
 */
function createDharmaMandalaMaterial(isGold = true) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPulse: { value: 0 },
      uColorA: { value: new THREE.Color(isGold ? 0xffd564 : 0x7df6ff) },
      uColorB: { value: new THREE.Color(isGold ? 0x9bf5ff : 0xffdf7a) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uPulse;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ang = atan(p.y, p.x);

        // Outer & inner concentric rings
        float ringOuter = exp(-pow((r - 0.72) * 32.0, 2.0));
        float ringMid   = exp(-pow((r - 0.58) * 38.0, 2.0)) * 0.75;
        float ringHub   = exp(-pow((r - 0.19) * 28.0, 2.0));
        float ringHalo  = exp(-pow((r - 0.72) * 7.5, 2.0)) * 0.34;

        // 8 sacred spokes
        float spokePhase = abs(sin(ang * 4.0));
        float spoke = smoothstep(0.055, 0.01, spokePhase) * smoothstep(0.16, 0.22, r) * (1.0 - smoothstep(0.84, 0.88, r));

        // 8 handle knobs at outer tips
        float handle = 0.0;
        for (int i = 0; i < 8; i++) {
          float a = float(i) * 0.78539816;
          vec2 hp = vec2(cos(a), sin(a)) * 0.86;
          handle += smoothstep(0.085, 0.02, length(p - hp));
        }

        // Animated rotating rune notches around inner rim
        float ticks = smoothstep(0.75, 0.96, sin(ang * 24.0 + uTime * 2.5))
          * exp(-pow((r - 0.65) * 44.0, 2.0));

        float mask = ringOuter + ringMid + ringHub + ringHalo + spoke * 0.9 + handle * 1.15 + ticks * 0.65;
        // Soft edge fade
        mask *= (1.0 - smoothstep(0.92, 1.0, r));

        vec3 col = mix(uColorA, uColorB, 0.35 + 0.35 * sin(ang * 2.0 - uTime * 3.0) + uPulse * 0.45);
        col *= (1.0 + uPulse * 0.85);
        // Subtle white-hot core on sharpest rim/handles
        col += vec3(0.45, 0.55, 0.65) * clamp(ringOuter + handle * 0.7, 0.0, 1.0);

        float alpha = clamp(mask, 0.0, 1.0) * uOpacity;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * GLSL ShaderMaterial for the colossal curved World Bisection crescent slash
 */
function createWorldSlashMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uProgress: { value: 0 },
      uOpacity: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uProgress;
      uniform float uOpacity;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        // RingGeometry UVs are cartesian [0..1] around center (0.5, 0.5) -> convert to polar!
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        // Normalize radial position across crescent band (inner ~0.42 to outer 1.0)
        float radNorm = clamp((r - 0.42) / 0.58, 0.0, 1.0);
        // Angle along arc (-0.62*PI to +0.62*PI -> 0..1)
        float ang = atan(p.y, p.x);
        float arcNorm = clamp((ang + 1.95) / 3.9, 0.0, 1.0);

        float n = fbm(vec2(radNorm * 5.0 - uTime * 7.5, arcNorm * 10.0));
        float arcFade = pow(max(sin(arcNorm * 3.14159265), 0.0), 0.65);

        // Crescent blade profile: blazing white-hot outer rim + crackling cyan edge + molten gold wake
        float coreBand = exp(-pow((radNorm - 0.84) * 11.5, 2.0));
        float outerGlow = exp(-pow((radNorm - 0.66) * 4.4, 2.0)) * (0.55 + n * 0.75);
        float trailingGold = exp(-pow((radNorm - 0.36) * 5.0, 2.0)) * (0.35 + n * 0.85);
        float innerCut = smoothstep(0.02, 0.16, radNorm) * (1.0 - smoothstep(0.95, 1.0, radNorm));

        float alpha = (coreBand * 1.4 + outerGlow * 0.9 + trailingGold * 0.55) * arcFade * innerCut * uOpacity;
        if (alpha < 0.01) discard;

        vec3 whiteHot = vec3(1.55, 1.65, 1.9);
        vec3 cyanEdge = vec3(0.35, 1.38, 1.75);
        vec3 goldTrail = vec3(1.5, 0.96, 0.24);

        vec3 col = mix(goldTrail, cyanEdge, smoothstep(0.28, 0.72, radNorm));
        col = mix(col, whiteHot, smoothstep(0.72, 0.93, radNorm) * (0.7 + 0.3 * n));
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}

/**
 * GLSL ShaderMaterial for the razor-thin glowing Horizon Cutline (zero THREE.Line!)
 */
function createCutlineMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uReveal: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uReveal;
      varying vec2 vUv;

      void main() {
        float distX = abs(vUv.x - 0.5) * 2.0;
        float distY = abs(vUv.y - 0.5) * 2.0;
        float revealMask = 1.0 - smoothstep(uReveal - 0.1, uReveal + 0.05, distX);
        float core = exp(-pow(distY * 14.0, 2.0));
        float halo = exp(-pow(distY * 3.8, 2.0)) * 0.45;
        float flicker = 0.8 + 0.2 * sin(vUv.x * 48.0 - uTime * 22.0);
        float edgeFade = 1.0 - smoothstep(0.75, 1.0, distX);

        float alpha = (core + halo) * revealMask * edgeFade * flicker * uOpacity;
        if (alpha < 0.01) discard;
        vec3 col = mix(vec3(0.35, 1.25, 1.55), vec3(1.5, 1.5, 1.35), core);
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `,
  });
}

/**
 * Unique Mahoraga [L] Ultimate Sequence: "WHEEL OF SEVERANCE" (~5.6s)
 * Beat 1 (0.0–0.9s): Dimension Freeze — world plunges into obsidian-indigo void, low hero close-up
 * Beat 2 (0.9–2.1s): Eight-Fold Adaptation — 8 giant Dharma Wheel mandalas + 8 spectral swords lock into a clockwork halo
 * Beat 3 (2.1–2.9s): Positive Lock — tense anime stillness + glowing spatial horizon cutline
 * Beat 4 (2.9–4.1s): Octa-Blade Barrage & World Bisection — 8 swords launch + giant 3D crescent slash + 95ms hitstop
 * Beat 5 (4.1–5.6s): Unbound Resolution — wheels shatter into golden/cyan motes, camera returns cleanly
 */
export function createWheelOfSeverance(scene, audio, options = {}) {
  const arenaMode = Boolean(options.arenaMode);
  const speedMult = arenaMode ? 1.28 : 1.0;
  const root = new THREE.Group();
  root.name = 'WheelOfSeverance';
  root.visible = false;
  scene.add(root);

  const glowTex = createSoftGlowTexture();
  const crackTex = createFractureCrackTexture();
  const bladeGeo = createSpectralBladeGeometry();
  const guardGeo = new THREE.TorusGeometry(0.18, 0.028, 8, 18, Math.PI * 1.45);
  const wheelGeo = new THREE.PlaneGeometry(3.8, 3.8);

  // 8 floating spectral Dharma Wheel mandalas in a clockwork halo
  const mandalas = [];
  for (let i = 0; i < 8; i++) {
    const mat = createDharmaMandalaMaterial(i % 2 === 0);
    const mesh = new THREE.Mesh(wheelGeo, mat);
    mesh.visible = false;
    root.add(mesh);
    mandalas.push({
      mesh,
      mat,
      baseAngle: (i / 8) * Math.PI * 2,
      spawned: false,
      spawnTime: 0.9 + i * 0.13,
      spinDir: i % 2 === 0 ? 1 : -1,
      radius: 3.15 + (i % 2) * 0.48,
      depth: -1.15 - (i % 3) * 0.35,
      scaleTarget: 0.72 + (i % 2) * 0.22,
    });
  }

  // Grand central background clockwork wheel behind Mahoraga
  const grandWheelMat = createDharmaMandalaMaterial(true);
  const grandWheel = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 9.2), grandWheelMat);
  grandWheel.position.set(0, 3.1, -2.1);
  grandWheel.visible = false;
  root.add(grandWheel);

  // 8 Phantom Swords of Extermination orbiting & launching forward
  const swordCoreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.05, 1.75, 1.95),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const swordGuardMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.55, 1.15, 0.35),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const swordSpriteMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: new THREE.Color(0.65, 1.45, 1.65),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const phantomSwords = [];
  for (let i = 0; i < 8; i++) {
    const grp = new THREE.Group();
    const core = new THREE.Mesh(bladeGeo, swordCoreMat);
    const guard = new THREE.Mesh(guardGeo, swordGuardMat);
    guard.rotation.z = -Math.PI * 0.22;
    guard.position.z = 0.08;
    const halo = new THREE.Sprite(swordSpriteMat);
    halo.scale.set(1.05, 1.05, 1);
    halo.position.z = 0.85;
    grp.add(core, guard, halo);
    grp.visible = false;
    root.add(grp);

    const side = i < 4 ? -1 : 1;
    const slot = i % 4;
    phantomSwords.push({
      grp,
      angle: ((i / 8) * Math.PI * 2) + Math.PI * 0.125,
      orbitRad: 2.35 + (i % 2) * 0.38,
      orbitY: 1.55 + (i % 2) * 1.15 + Math.sin(i * 1.3) * 0.45,
      launchTime: 2.86 + (slot * 0.09) + (side > 0 ? 0.22 : 0),
      impactTarget: new THREE.Vector3(side * (0.75 + slot * 0.95), 0.15, 3.6 + slot * 1.15),
      startPos: new THREE.Vector3(),
      launched: false,
      impacted: false,
    });
  }

  // Glowing horizontal spatial cutline (zero THREE.Line!)
  const cutlineGeo = new THREE.PlaneGeometry(18, 0.95);
  const cutlineMat = createCutlineMaterial();
  const cutlineMesh = new THREE.Mesh(cutlineGeo, cutlineMat);
  cutlineMesh.position.set(0, 1.55, 2.2);
  cutlineMesh.visible = false;
  root.add(cutlineMesh);

  // Diagonal companion cutline on floor
  const floorCutGeo = new THREE.PlaneGeometry(19, 1.1);
  const floorCutMat = createCutlineMaterial();
  const floorCutMesh = new THREE.Mesh(floorCutGeo, floorCutMat);
  floorCutMesh.rotation.x = -Math.PI / 2;
  floorCutMesh.position.set(0, 0.05, 3.8);
  floorCutMesh.visible = false;
  root.add(floorCutMesh);

  // Colossal World Bisection curved crescent slash (dual-layer!)
  const slashGeoA = new THREE.RingGeometry(2.6, 6.2, 64, 1, -Math.PI * 0.62, Math.PI * 1.24);
  const slashMatA = createWorldSlashMaterial();
  const slashMeshA = new THREE.Mesh(slashGeoA, slashMatA);
  slashMeshA.visible = false;
  root.add(slashMeshA);

  const slashGeoB = new THREE.RingGeometry(3.2, 7.6, 64, 1, -Math.PI * 0.66, Math.PI * 1.32);
  const slashMatB = createWorldSlashMaterial();
  const slashMeshB = new THREE.Mesh(slashGeoB, slashMatB);
  slashMeshB.visible = false;
  root.add(slashMeshB);

  // Floor fracture scorch decal
  const crackGeo = new THREE.PlaneGeometry(13.5, 13.5);
  const crackMat = new THREE.MeshBasicMaterial({
    map: crackTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const crackMesh = new THREE.Mesh(crackGeo, crackMat);
  crackMesh.rotation.x = -Math.PI / 2;
  crackMesh.position.set(0, 0.045, 3.4);
  crackMesh.visible = false;
  root.add(crackMesh);

  // Expanding shockwave ring pool for blade impacts + climax
  const impactRings = [];
  const ringGeo = new THREE.RingGeometry(0.32, 0.72, 32);
  for (let i = 0; i < 9; i++) {
    const rMat = new THREE.MeshBasicMaterial({
      color: i === 8 ? 0xfff2c2 : 0x8ef5ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const m = new THREE.Mesh(ringGeo, rMat);
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    root.add(m);
    impactRings.push({ mesh: m, mat: rMat, life: 0, maxScale: i === 8 ? 14.5 : 3.2 });
  }

  // 160 soft glowing spark/mote particles (zero squares!)
  const pCount = 160;
  const pPos = new Float32Array(pCount * 3);
  const pCol = new Float32Array(pCount * 3);
  const pVel = [];
  const pLife = new Float32Array(pCount);
  const cGold = new THREE.Color(0xffd56a);
  const cCyan = new THREE.Color(0x88f5ff);
  const cWhite = new THREE.Color(0xffffff);

  for (let i = 0; i < pCount; i++) {
    pPos[i * 3 + 1] = -99;
    const pick = i % 3 === 0 ? cGold : i % 3 === 1 ? cCyan : cWhite;
    pCol[i * 3] = pick.r;
    pCol[i * 3 + 1] = pick.g;
    pCol[i * 3 + 2] = pick.b;
    pVel.push(new THREE.Vector3());
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const pMat = new THREE.PointsMaterial({
    map: glowTex,
    size: 0.34,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const sparks = new THREE.Points(pGeo, pMat);
  root.add(sparks);

  const spawnBurst = (localOrigin, count, speedMin, speedMax, startIdx = 0) => {
    for (let i = 0; i < count; i++) {
      const idx = (startIdx + i) % pCount;
      pPos[idx * 3] = localOrigin.x + (Math.random() - 0.5) * 0.45;
      pPos[idx * 3 + 1] = localOrigin.y + (Math.random() - 0.5) * 0.45;
      pPos[idx * 3 + 2] = localOrigin.z + (Math.random() - 0.5) * 0.45;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * Math.PI * 0.55;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      pVel[idx].set(
        Math.cos(th) * Math.sin(ph) * spd,
        Math.cos(ph) * spd + 1.2,
        Math.sin(th) * Math.sin(ph) * spd
      );
      pLife[idx] = 0.75 + Math.random() * 0.75;
    }
    pGeo.attributes.position.needsUpdate = true;
  };

  // === STATE ===
  const TOTAL_DURATION = 5.6;
  let active = false;
  let timer = 0;
  let hitstop = 0;
  let chargeAudioPlayed = false;
  let climaxFired = false;
  let finalClickPlayed = false;
  let sparkCursor = 0;
  let savedPos = new THREE.Vector3();
  let savedYaw = 0;
  const _targetCamPos = new THREE.Vector3();
  const _targetCamLook = new THREE.Vector3();

  const resetVisuals = () => {
    root.visible = false;
    mandalas.forEach((m) => {
      m.mesh.visible = false;
      m.spawned = false;
      m.mat.uniforms.uOpacity.value = 0;
      m.mat.uniforms.uPulse.value = 0;
    });
    grandWheel.visible = false;
    grandWheelMat.uniforms.uOpacity.value = 0;
    phantomSwords.forEach((s) => {
      s.grp.visible = false;
      s.launched = false;
      s.impacted = false;
    });
    swordCoreMat.opacity = 0;
    swordGuardMat.opacity = 0;
    swordSpriteMat.opacity = 0;
    cutlineMesh.visible = false;
    floorCutMesh.visible = false;
    slashMeshA.visible = false;
    slashMeshB.visible = false;
    crackMesh.visible = false;
    crackMat.opacity = 0;
    impactRings.forEach((r) => {
      r.mesh.visible = false;
      r.life = 0;
    });
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3 + 1] = -99;
      pLife[i] = 0;
    }
    pGeo.attributes.position.needsUpdate = true;
  };

  let targetDist = 4.6;
  const start = (rig, targetWorldPos = null) => {
    resetVisuals();
    active = true;
    timer = 0;
    hitstop = 0;
    chargeAudioPlayed = false;
    climaxFired = false;
    finalClickPlayed = false;
    savedPos.copy(rig.position);
    savedYaw = rig.rotation.y;

    if (targetWorldPos) {
      const dx = targetWorldPos.x - rig.position.x;
      const dz = targetWorldPos.z - rig.position.z;
      targetDist = Math.max(3.2, Math.min(8.5, Math.hypot(dx, dz)));
    } else {
      targetDist = 4.6;
    }

    // Converge phantom swords around the opponent distance along local +Z
    phantomSwords.forEach((s, i) => {
      const side = i < 4 ? -1 : 1;
      const slot = i % 4;
      const spreadX = arenaMode ? 0.55 + slot * 0.42 : 0.75 + slot * 0.95;
      const spreadZ = arenaMode
        ? targetDist + (slot - 1.5) * 0.65
        : 3.6 + slot * 1.15;
      s.impactTarget.set(side * spreadX, 0.25, spreadZ);
    });

    const climaxZ = arenaMode ? targetDist : 3.4;
    cutlineMesh.position.set(0, 1.55, arenaMode ? targetDist * 0.85 : 2.2);
    floorCutMesh.position.set(0, 0.05, climaxZ);
    crackMesh.position.set(0, 0.045, climaxZ);

    root.position.copy(rig.position);
    root.rotation.y = rig.rotation.y;
    root.visible = true;

    if (audio && audio.playSeveranceCharge) audio.playSeveranceCharge();
  };

  const cancel = (env, onUi, onDone) => {
    const wasActive = active;
    active = false;
    timer = 0;
    hitstop = 0;
    resetVisuals();
    if (env && env.setDarkness) env.setDarkness(0);
    if (onUi) onUi({ active: false, phase: 'idle', title: '', flashOpacity: 0, vignetteOpacity: 0 });
    if (wasActive && onDone) onDone();
  };

  /**
   * Returns { inHitstop, poseOverride, wingOverride }
   */
  const update = (dt, t, env, camera, rig, wheelRig, callbacks = {}) => {
    const { onWheelClick, onShake, onSwordHit, onClimax, onUi, onDone } = callbacks;
    if (!active) return { inHitstop: false, pose: null };

    if (hitstop > 0) {
      hitstop = Math.max(0, hitstop - dt);
      return { inHitstop: true, pose: 'slashPeak' };
    }

    timer += dt * speedMult;

    // 1. Update sky/studio void darkness (obsidian-indigo void during attack, smooth restore at end)
    let darkness = 0;
    if (timer < 0.75) {
      darkness = THREE.MathUtils.smoothstep(timer, 0.0, 0.75);
    } else if (timer < 4.55) {
      darkness = 1.0;
    } else {
      darkness = 1.0 - THREE.MathUtils.smoothstep(timer, 4.55, TOTAL_DURATION);
    }
    if (env && env.setDarkness) env.setDarkness(darkness * 0.94);

    // 2. Phase labels & controlled flash/vignette UI
    let phase = 'freeze';
    let title = '';
    let flashOpacity = 0;
    let vignetteOpacity = darkness * 0.55;

    if (timer < 0.9) {
      phase = 'freeze';
      title = timer > 0.12 ? 'WHEEL OF SEVERANCE' : '';
    } else if (timer < 2.1) {
      phase = 'adapt';
      title = timer < 1.55 ? 'WHEEL OF SEVERANCE' : '';
    } else if (timer < 2.86) {
      phase = 'lock';
    } else if (timer < 4.15) {
      phase = 'strike';
      if (timer >= 3.52 && timer < 3.68) {
        const fp = 1.0 - (timer - 3.52) / 0.16;
        flashOpacity = Math.max(0, Math.pow(fp, 1.5) * 0.3); // Max 30% opacity! Zero whiteout
      }
    } else {
      phase = 'resolve';
    }

    if (onUi) {
      onUi({ active: true, phase, title, flashOpacity, vignetteOpacity });
    }

    // 3. Beat 2: 8 Floating Dharma Wheel Mandalas + Grand Wheel + 8 Phantom Swords
    const fadeOut = timer > 4.2 ? 1.0 - THREE.MathUtils.smoothstep(timer, 4.2, 5.25) : 1.0;

    if (timer >= 0.85) {
      grandWheel.visible = true;
      grandWheelMat.uniforms.uTime.value = t;
      const gIn = THREE.MathUtils.smoothstep(timer, 0.85, 1.45);
      grandWheelMat.uniforms.uOpacity.value = gIn * fadeOut * 0.58;
      grandWheelMat.uniforms.uPulse.value = phase === 'lock' ? 0.65 : phase === 'strike' ? 0.95 : 0.2;
      grandWheel.rotation.z = t * (phase === 'adapt' ? 1.6 : phase === 'lock' ? 0.08 : 0.5);
      grandWheel.scale.setScalar(0.85 + gIn * 0.18 + (timer > 4.2 ? (1 - fadeOut) * 0.45 : 0));
    }

    mandalas.forEach((m, i) => {
      if (!m.spawned && timer >= m.spawnTime) {
        m.spawned = true;
        m.mesh.visible = true;
        if (onWheelClick) onWheelClick(i);
        if (audio && audio.playSeveranceTick) audio.playSeveranceTick(i);
        if (onShake) onShake(0.06 + i * 0.012);
        // Spawn a small golden spark puff at mandala origin
        const ang = m.baseAngle;
        spawnBurst(
          new THREE.Vector3(Math.cos(ang) * m.radius, 2.7 + Math.sin(ang) * 1.9, m.depth),
          8,
          1.2,
          3.4,
          sparkCursor
        );
        sparkCursor = (sparkCursor + 8) % pCount;
      }

      if (m.spawned) {
        const age = Math.max(0, timer - m.spawnTime);
        const pop = Math.min(1, age / 0.22);
        const ease = 1 - Math.pow(1 - pop, 3);
        const spinSpeed = phase === 'lock' ? 0.05 : phase === 'strike' ? 3.2 : 1.35;
        const orbitAngle = m.baseAngle + (phase === 'lock' ? 0 : t * 0.35 * m.spinDir);
        const shatterSpread = timer > 4.2 ? (1 - fadeOut) * 2.4 : 0;

        m.mesh.position.set(
          Math.cos(orbitAngle) * (m.radius + shatterSpread),
          2.65 + Math.sin(orbitAngle) * (2.0 + shatterSpread * 0.7),
          m.depth - shatterSpread * 0.5
        );
        m.mesh.rotation.z += dt * spinSpeed * m.spinDir;
        m.mesh.scale.setScalar(m.scaleTarget * (0.35 + ease * 0.65));
        m.mat.uniforms.uTime.value = t;
        m.mat.uniforms.uOpacity.value = ease * fadeOut * 0.68;
        m.mat.uniforms.uPulse.value = phase === 'lock' ? 0.85 : 0.25 + (1 - ease) * 0.9;
      }
    });

    // Spectral Swords materialize during Beat 2 & launch during Beat 4
    const swordFadeIn = THREE.MathUtils.smoothstep(timer, 1.0, 1.85);
    swordCoreMat.opacity = swordFadeIn * fadeOut * 0.95;
    swordGuardMat.opacity = swordFadeIn * fadeOut * 0.85;
    swordSpriteMat.opacity = swordFadeIn * fadeOut * 0.72;

    phantomSwords.forEach((s, i) => {
      if (timer >= 0.95 + i * 0.09 && !s.launched) {
        s.grp.visible = true;
        const ang = s.angle + (phase === 'lock' ? 0 : t * 0.55);
        const pullBack = phase === 'lock' ? 0.45 : 0;
        s.grp.position.set(
          Math.cos(ang) * (s.orbitRad + pullBack),
          s.orbitY + Math.sin(t * 2.6 + i) * 0.14,
          Math.sin(ang) * 0.8 - 0.35 - pullBack
        );
        // Point menacingly forward (+Z)
        s.grp.lookAt(
          root.localToWorld(s.impactTarget.clone())
        );
        s.startPos.copy(s.grp.position);
      }

      if (!s.launched && timer >= s.launchTime) {
        s.launched = true;
        if (audio && audio.playSlash) audio.playSlash(1.15 + (i % 3) * 0.12);
      }

      if (s.launched && !s.impacted) {
        const u = Math.min(1, (timer - s.launchTime) / 0.28);
        const ease = u * u;
        s.grp.position.lerpVectors(s.startPos, s.impactTarget, ease);
        // Slight anime arc
        s.grp.position.y += Math.sin(u * Math.PI) * 0.9;
        if (u >= 1) {
          s.impacted = true;
          const ring = impactRings[i];
          ring.mesh.visible = true;
          ring.mesh.position.set(s.impactTarget.x, 0.06, s.impactTarget.z);
          ring.life = 1.0;
          spawnBurst(s.impactTarget, 10, 2.2, 5.2, sparkCursor);
          sparkCursor = (sparkCursor + 10) % pCount;
          if (onShake) onShake(0.11);
          if (onSwordHit) onSwordHit(i);
        }
      }

      if (s.impacted && timer > 4.2) {
        s.grp.visible = fadeOut > 0.05;
        s.grp.position.y += dt * 0.65;
      }
    });

    // 4. Beat 3: Glowing Spatial Horizon Cutline
    if (timer >= 2.05 && timer < 3.68) {
      if (!chargeAudioPlayed) {
        chargeAudioPlayed = true;
        if (audio && audio.playSeveranceLock) audio.playSeveranceLock();
      }
      cutlineMesh.visible = true;
      floorCutMesh.visible = true;
      const rev = THREE.MathUtils.smoothstep(timer, 2.05, 2.65);
      const cutOut = timer > 3.4 ? 1.0 - THREE.MathUtils.smoothstep(timer, 3.4, 3.68) : 1.0;
      cutlineMat.uniforms.uTime.value = t;
      cutlineMat.uniforms.uReveal.value = rev;
      cutlineMat.uniforms.uOpacity.value = cutOut * 0.95;

      floorCutMat.uniforms.uTime.value = t;
      floorCutMat.uniforms.uReveal.value = rev;
      floorCutMat.uniforms.uOpacity.value = cutOut * 0.85;
    } else {
      cutlineMesh.visible = false;
      floorCutMesh.visible = false;
    }

    // 5. Beat 4 CLIMAX: Colossal World Bisection Crescent Slash!
    if (timer >= 3.48 && !climaxFired) {
      climaxFired = true;
      hitstop = 0.095; // Crisp 95ms anime impact freeze-frame!
      slashMeshA.visible = true;
      slashMeshB.visible = true;
      crackMesh.visible = true;
      crackMat.opacity = 0.96;

      const climaxZ = arenaMode ? targetDist : 3.4;
      // Giant climax shockwave ring
      const bigRing = impactRings[8];
      bigRing.mesh.visible = true;
      bigRing.mesh.position.set(0, 0.09, climaxZ);
      bigRing.life = 1.0;

      // Massive soft radial burst
      spawnBurst(new THREE.Vector3(0, 1.5, climaxZ - 0.2), 72, 3.5, 9.8, 0);

      if (audio && audio.playWorldSlash) audio.playWorldSlash();
      if (onShake) onShake(0.45);
      if (onClimax) onClimax();
    }

    if (climaxFired && timer < 4.85) {
      const sp = Math.min(1, (timer - 3.48) / 0.72);
      const slashFade = Math.pow(1 - sp, 1.45);
      const baseZ = arenaMode ? targetDist - 1.1 : 2.8;
      slashMatA.uniforms.uTime.value = t;
      slashMatA.uniforms.uOpacity.value = slashFade * 0.98;
      slashMeshA.position.set(0, 1.75, baseZ + sp * 2.4);
      slashMeshA.rotation.set(Math.PI * 0.42, 0.2, -0.35 + sp * 1.1);
      slashMeshA.scale.setScalar(0.85 + sp * 0.95);

      slashMatB.uniforms.uTime.value = t + 1.4;
      slashMatB.uniforms.uOpacity.value = slashFade * 0.78;
      slashMeshB.position.set(0, 1.65, baseZ - 0.2 + sp * 2.8);
      slashMeshB.rotation.set(Math.PI * 0.56, -0.18, 0.28 - sp * 1.05);
      slashMeshB.scale.setScalar(0.9 + sp * 1.18);

      crackMat.opacity = Math.max(0, 1.0 - THREE.MathUtils.smoothstep(timer, 3.7, 5.2)) * 0.95;
    } else if (timer >= 4.85) {
      slashMeshA.visible = false;
      slashMeshB.visible = false;
      crackMesh.visible = false;
    }

    // Final slow Dharma Wheel lock chime on Beat 5
    if (timer >= 4.85 && !finalClickPlayed) {
      finalClickPlayed = true;
      if (audio && audio.playAdaptChime) audio.playAdaptChime();
    }

    // Update impact shockwave rings
    impactRings.forEach((r) => {
      if (r.life > 0) {
        r.life = Math.max(0, r.life - dt * 1.45);
        const s = 0.8 + (1 - r.life) * r.maxScale;
        r.mesh.scale.set(s, s, 1);
        r.mat.opacity = Math.pow(r.life, 1.3) * 0.9;
        if (r.life <= 0) r.mesh.visible = false;
      }
    });

    // Update sparks physics
    let movedSparks = false;
    for (let i = 0; i < pCount; i++) {
      if (pLife[i] > 0) {
        movedSparks = true;
        pLife[i] -= dt;
        pPos[i * 3] += pVel[i].x * dt;
        pPos[i * 3 + 1] += pVel[i].y * dt;
        pPos[i * 3 + 2] += pVel[i].z * dt;
        pVel[i].y -= 6.5 * dt;
        if (pPos[i * 3 + 1] < 0.05) {
          pPos[i * 3 + 1] = 0.05;
          pVel[i].y *= -0.35;
        }
        if (pLife[i] <= 0) pPos[i * 3 + 1] = -99;
      }
    }
    if (movedSparks) pGeo.attributes.position.needsUpdate = true;

    // 6. Cinematic Camera Choreography (skipped in arenaMode so both fighters stay framed!)
    if (!arenaMode) {
      const localCam = new THREE.Vector3();
      const localLook = new THREE.Vector3(0, 2.25, 0);

      if (timer < 0.9) {
        // Dramatic low hero close-up
        const u = timer / 0.9;
        localCam.set(1.6 - u * 0.45, 1.15 + u * 0.3, 4.15 - u * 0.65);
        localLook.set(0, 2.65, 0);
      } else if (timer < 2.1) {
        // Pull back & orbit gently to reveal the 8-wheel cathedral clockwork halo
        const u = (timer - 0.9) / 1.2;
        localCam.set(1.15 + u * 3.1, 1.45 + u * 1.1, 3.5 + u * 3.9);
        localLook.set(0, 2.45, -0.3);
      } else if (timer < 2.86) {
        // Tense diagonal wide shot showing the glowing spatial cutline
        const u = (timer - 2.1) / 0.76;
        localCam.set(4.25 - u * 0.9, 2.55 - u * 0.45, 7.4 - u * 0.5);
        localLook.set(0, 1.85, 1.1);
      } else if (timer < 4.15) {
        // Dynamic climax action framing across the bisection!
        const u = (timer - 2.86) / 1.29;
        localCam.set(3.35 - u * 5.2, 2.1 + Math.sin(u * Math.PI) * 1.2, 6.9 + u * 1.9);
        localLook.set(0, 1.7, 2.1);
      } else {
        // Smooth glide back to iconic Hero view
        const u = THREE.MathUtils.smoothstep(timer, 4.15, TOTAL_DURATION);
        localCam.set(
          THREE.MathUtils.lerp(-1.85, 2.2, u),
          THREE.MathUtils.lerp(2.1, 2.32, u),
          THREE.MathUtils.lerp(8.8, 5.45, u)
        );
        localLook.set(0, THREE.MathUtils.lerp(1.7, 2.08, u), THREE.MathUtils.lerp(2.1, 0, u));
      }

      _targetCamPos.copy(localCam).applyAxisAngle(THREE.Object3D.DEFAULT_UP, savedYaw).add(savedPos);
      _targetCamLook.copy(localLook).applyAxisAngle(THREE.Object3D.DEFAULT_UP, savedYaw).add(savedPos);
      camera.position.lerp(_targetCamPos, Math.min(1, dt * 7.5));
      camera.lookAt(_targetCamLook);
    }

    // 7. Determine skeletal pose override for MahoragaShowcase.jsx
    let pose = 'freeze';
    if (timer < 0.9) pose = 'freeze';
    else if (timer < 2.1) pose = 'adaptHalo';
    else if (timer < 2.86) pose = 'iaijutsu';
    else if (timer < 3.48) pose = 'dashDraw';
    else if (timer < 4.2) pose = 'slashPeak';
    else pose = 'resolve';

    // Completion!
    if (timer >= TOTAL_DURATION) {
      active = false;
      resetVisuals();
      if (env && env.setDarkness) env.setDarkness(0);
      if (onUi) onUi({ active: false, phase: 'idle', title: '', flashOpacity: 0, vignetteOpacity: 0 });
      if (onDone) onDone();
      return { inHitstop: false, pose: null };
    }

    return { inHitstop: false, pose };
  };

  const dispose = () => {
    scene.remove(root);
    glowTex.dispose();
    crackTex.dispose();
    bladeGeo.dispose();
    guardGeo.dispose();
    wheelGeo.dispose();
    grandWheel.geometry.dispose();
    grandWheelMat.dispose();
    mandalas.forEach((m) => m.mat.dispose());
    swordCoreMat.dispose();
    swordGuardMat.dispose();
    swordSpriteMat.dispose();
    cutlineGeo.dispose();
    cutlineMat.dispose();
    floorCutGeo.dispose();
    floorCutMat.dispose();
    slashGeoA.dispose();
    slashMatA.dispose();
    slashGeoB.dispose();
    slashMatB.dispose();
    crackGeo.dispose();
    crackMat.dispose();
    ringGeo.dispose();
    impactRings.forEach((r) => r.mat.dispose());
    pGeo.dispose();
    pMat.dispose();
  };

  return {
    isActive: () => active,
    start,
    cancel,
    update,
    dispose,
  };
}
