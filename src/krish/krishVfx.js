// @ts-nocheck
import * as THREE from 'three';
import {
  NOISE_GLSL,
  createScorchDecalTex,
  createFloorCrackTex,
  createClawGougeTex,
  createCraterTex,
  createStarFlashTex
} from './krishAssets';
import { makeSpring, stepSpring } from './krishModel';

export function createKrishVfxSystem(scene, dragonBoy, stoneMat, containerHeight = 720) {
  const disposableGeos = [];
  const disposableMats = [];
  const disposableTex = [];
  const rootObjects = [];

  const trackGeo = (g) => { disposableGeos.push(g); return g; };
  const trackMat = (m) => { disposableMats.push(m); return m; };
  const trackTex = (t) => { disposableTex.push(t); return t; };
  const trackObj = (o) => { rootObjects.push(o); scene.add(o); return o; };

  // === MULTI-RING SHOCKWAVE POOL ===
  const shockwaves = [];
  const swGeo = trackGeo(new THREE.RingGeometry(0.42, 0.72, 48));
  for (let i = 0; i < 6; i++) {
    const m = trackMat(new THREE.MeshBasicMaterial({
      color: 0xffc84a, transparent: true, opacity: 0,
      side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    const r = new THREE.Mesh(swGeo, m);
    r.rotation.x = -Math.PI / 2;
    r.position.y = 0.04;
    r.visible = false;
    trackObj(r);
    shockwaves.push({ mesh: r, mat: m, active: false, scale: 0.2, speed: 7, alpha: 0, fade: 2.0 });
  }
  const spawnShockwave = (x, z, colorHex = 0xffc84a, startScale = 0.4, speed = 8.0, fade = 2.0, alpha = 0.95) => {
    const sw = shockwaves.find((s) => !s.active) || shockwaves[0];
    sw.active = true;
    sw.scale = startScale;
    sw.speed = speed;
    sw.fade = fade;
    sw.alpha = alpha;
    sw.mat.color.setHex(colorHex);
    sw.mat.opacity = alpha;
    sw.mesh.position.set(x, 0.04, z);
    sw.mesh.scale.setScalar(startScale);
    sw.mesh.visible = true;
  };

  // === FLOOR DECALS ===
  const createDecalMesh = (tex, size) => {
    trackTex(tex);
    const mat = trackMat(new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity: 0, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2
    }));
    const mesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(size, size)), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.018;
    mesh.visible = false;
    trackObj(mesh);
    return { mesh, mat, active: false, life: 0, maxLife: 1 };
  };
  const scorchDecal = createDecalMesh(createScorchDecalTex(), 3.6);
  const crackDecal = createDecalMesh(createFloorCrackTex(), 4.2);
  const gougeDecal = createDecalMesh(createClawGougeTex(), 3.4);
  const craterDecal = createDecalMesh(createCraterTex(), 4.8);
  const decals = [scorchDecal, crackDecal, gougeDecal, craterDecal];
  const showDecal = (d, x, z, yaw, maxLife = 2.6, opacity = 0.95, scale = 1.0) => {
    d.active = true;
    d.life = maxLife;
    d.maxLife = maxLife;
    d.mesh.position.set(x, 0.018, z);
    d.mesh.rotation.set(-Math.PI / 2, 0, yaw);
    d.mesh.scale.setScalar(scale);
    d.mat.opacity = opacity;
    d.mesh.visible = true;
  };

  // === GPU ADDITIVE PARTICLE ENGINE ===
  const MAX_PARTICLES = 380;
  const pPosArr = new Float32Array(MAX_PARTICLES * 3);
  const pColArr = new Float32Array(MAX_PARTICLES * 3);
  const pSizeArr = new Float32Array(MAX_PARTICLES);
  const pAlphaArr = new Float32Array(MAX_PARTICLES);
  const pState = Array.from({ length: MAX_PARTICLES }, () => ({
    active: false, age: 0, life: 1, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0,
    drag: 1.5, gravity: 0, attract: false, ax: 0, ay: 0, az: 0, attractForce: 0,
    swirl: 0, size0: 0.1, size1: 0.02, r: 1, g: 0.7, b: 0.2, alpha0: 1
  }));
  const pGeo = trackGeo(new THREE.BufferGeometry());
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPosArr, 3));
  pGeo.setAttribute('aColor', new THREE.BufferAttribute(pColArr, 3));
  pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSizeArr, 1));
  pGeo.setAttribute('aAlpha', new THREE.BufferAttribute(pAlphaArr, 1));
  const pMat = trackMat(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uScale: { value: containerHeight * 0.52 } },
    vertexShader: `
      attribute vec3 aColor; attribute float aSize; attribute float aAlpha;
      uniform float uScale; varying vec3 vColor; varying float vAlpha;
      void main() {
        vColor = aColor; vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uScale / max(-mv.z, 0.2), 1.0, 128.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = pow(max(0.0, 1.0 - d * 2.0), 1.8);
        gl_FragColor = vec4(vColor * glow, vAlpha * glow);
      }
    `
  }));
  const fxPoints = new THREE.Points(pGeo, pMat);
  fxPoints.frustumCulled = false;
  trackObj(fxPoints);

  // === NON-ADDITIVE SMOKE LAYER ===
  const MAX_SMOKE = 120;
  const smPosArr = new Float32Array(MAX_SMOKE * 3);
  const smColArr = new Float32Array(MAX_SMOKE * 3);
  const smSizeArr = new Float32Array(MAX_SMOKE);
  const smAlphaArr = new Float32Array(MAX_SMOKE);
  const smState = Array.from({ length: MAX_SMOKE }, () => ({
    active: false, age: 0, life: 1, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0,
    size0: 0.4, size1: 1.6, r: 0.4, g: 0.34, b: 0.28, alpha0: 0.45
  }));
  const smGeo = trackGeo(new THREE.BufferGeometry());
  smGeo.setAttribute('position', new THREE.BufferAttribute(smPosArr, 3));
  smGeo.setAttribute('aColor', new THREE.BufferAttribute(smColArr, 3));
  smGeo.setAttribute('aSize', new THREE.BufferAttribute(smSizeArr, 1));
  smGeo.setAttribute('aAlpha', new THREE.BufferAttribute(smAlphaArr, 1));
  const smMat = trackMat(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uScale: { value: containerHeight * 0.55 } },
    vertexShader: pMat.vertexShader,
    fragmentShader: `
      varying vec3 vColor; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.08, d);
        gl_FragColor = vec4(vColor, vAlpha * soft);
      }
    `
  }));
  const smokePoints = new THREE.Points(smGeo, smMat);
  smokePoints.frustumCulled = false;
  trackObj(smokePoints);

  let pCursor = 0;
  const emitParticle = (cfg) => {
    const p = pState[pCursor];
    pCursor = (pCursor + 1) % MAX_PARTICLES;
    p.active = true; p.age = 0; p.life = cfg.life ?? 0.5;
    p.x = cfg.x ?? 0; p.y = cfg.y ?? 1; p.z = cfg.z ?? 0;
    p.vx = cfg.vx ?? 0; p.vy = cfg.vy ?? 0; p.vz = cfg.vz ?? 0;
    p.drag = cfg.drag ?? 1.8; p.gravity = cfg.gravity ?? 0;
    p.attract = !!cfg.attract;
    p.ax = cfg.ax ?? 0; p.ay = cfg.ay ?? 0; p.az = cfg.az ?? 0;
    p.attractForce = cfg.attractForce ?? 0; p.swirl = cfg.swirl ?? 0;
    p.size0 = cfg.size0 ?? 0.22; p.size1 = cfg.size1 ?? 0.04;
    p.r = cfg.r ?? 1.0; p.g = cfg.g ?? 0.72; p.b = cfg.b ?? 0.18;
    p.alpha0 = cfg.alpha0 ?? 0.95;
  };

  let smCursor = 0;
  const emitSmoke = (cfg) => {
    const s = smState[smCursor];
    smCursor = (smCursor + 1) % MAX_SMOKE;
    s.active = true; s.age = 0; s.life = cfg.life ?? 1.1;
    s.x = cfg.x ?? 0; s.y = cfg.y ?? 0.2; s.z = cfg.z ?? 0;
    s.vx = cfg.vx ?? 0; s.vy = cfg.vy ?? 0.8; s.vz = cfg.vz ?? 0;
    s.size0 = cfg.size0 ?? 0.65; s.size1 = cfg.size1 ?? 2.1;
    s.r = cfg.r ?? 0.36; s.g = cfg.g ?? 0.29; s.b = cfg.b ?? 0.22;
    s.alpha0 = cfg.alpha0 ?? 0.42;
  };

  // === GRAVITY STONE DEBRIS POOL ===
  const debrisCount = 56;
  const debrisList = [];
  for (let i = 0; i < debrisCount; i++) {
    const rad = 0.055 + Math.random() * 0.085;
    const m = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(rad, 0)), stoneMat);
    m.visible = false; m.castShadow = true; m.receiveShadow = true;
    trackObj(m);
    debrisList.push({ mesh: m, radius: rad, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, active: false, sleeping: false, life: 0 });
  }
  let debrisCursor = 0;
  const spawnDebris = (ox, oz, count = 14, power = 4.5, dirX = 0, dirZ = 0, dirBias = 0) => {
    for (let i = 0; i < count; i++) {
      const d = debrisList[debrisCursor];
      debrisCursor = (debrisCursor + 1) % debrisCount;
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * power;
      const sc = 0.8 + Math.random() * 0.65;
      d.mesh.scale.setScalar(sc);
      d.mesh.position.set(ox + (Math.random() - 0.5) * 0.45, d.radius * sc + 0.05, oz + (Math.random() - 0.5) * 0.45);
      d.mesh.visible = true;
      d.vx = Math.cos(ang) * spd + dirX * dirBias * (0.6 + Math.random() * 0.8);
      d.vy = 2.8 + Math.random() * (power * 1.15);
      d.vz = Math.sin(ang) * spd + dirZ * dirBias * (0.6 + Math.random() * 0.8);
      d.rx = (Math.random() - 0.5) * 14;
      d.ry = (Math.random() - 0.5) * 14;
      d.rz = (Math.random() - 0.5) * 14;
      d.active = true; d.sleeping = false; d.life = 2.1 + Math.random() * 0.7;
    }
  };

  // === 1. SLASH RIBBON & CRESCENT WAVE ===
  const createFireRibbonMat = () => trackMat(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uHeadFade: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      ${NOISE_GLSL}
      uniform float uTime; uniform float uOpacity; uniform float uHeadFade; varying vec2 vUv;
      void main() {
        float along = vUv.x, across = vUv.y;
        float n = fbm(vec2(along * 7.0 - uTime * 9.5, across * 5.0 + uTime * 2.5));
        float taper = smoothstep(0.0, 0.22, along) * smoothstep(1.0, 0.84, along);
        float sweepTrim = smoothstep(uHeadFade - 0.08, uHeadFade + 0.14, along);
        float edgeRagged = smoothstep(0.0, 0.18 + n * 0.35, across) * smoothstep(1.0, 0.62 - n * 0.28, across);
        float coreBand = exp(-pow((across - 0.72) * 4.2, 2.0));
        vec3 col = mix(vec3(1.0, 0.28, 0.02), vec3(1.0, 0.78, 0.14), smoothstep(0.12, 0.58, across + n * 0.2));
        col = mix(col, vec3(1.0, 0.99, 0.9), clamp(coreBand * (0.65 + 0.55 * along), 0.0, 1.0));
        float alpha = taper * sweepTrim * edgeRagged * uOpacity * (0.75 + 0.45 * n);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * (1.2 + coreBand * 0.9), alpha);
      }
    `
  }));

  const makeDynamicRibbon = (segs, mat) => {
    const pos = new Float32Array((segs + 1) * 2 * 3);
    const uv = new Float32Array((segs + 1) * 2 * 2);
    const idx = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      uv[i * 4] = u; uv[i * 4 + 1] = 0; uv[i * 4 + 2] = u; uv[i * 4 + 3] = 1;
      if (i < segs) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false; mesh.visible = false;
    trackObj(mesh);
    return { mesh, geo, mat, segs };
  };

  const slashRibbon = makeDynamicRibbon(40, createFireRibbonMat());
  const slashBaseHist = [];
  const slashTipHist = [];

  const updateRibbonFromCurves = (ribbon, basePts, tipPts, widthScale = 1.0) => {
    if (basePts.length < 2 || tipPts.length < 2) return;
    const bCurve = new THREE.CatmullRomCurve3(basePts);
    const tCurve = new THREE.CatmullRomCurve3(tipPts);
    const arr = ribbon.geo.attributes.position.array;
    const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), dir = new THREE.Vector3();
    for (let i = 0; i <= ribbon.segs; i++) {
      const u = i / ribbon.segs;
      bCurve.getPointAt(u, p0); tCurve.getPointAt(u, p1);
      if (widthScale !== 1.0) { dir.subVectors(p1, p0).multiplyScalar(widthScale); p0.subVectors(p1, dir); }
      const o = i * 6;
      arr[o] = p0.x; arr[o + 1] = p0.y; arr[o + 2] = p0.z;
      arr[o + 3] = p1.x; arr[o + 4] = p1.y; arr[o + 5] = p1.z;
    }
    ribbon.geo.attributes.position.needsUpdate = true;
  };

  const waveMat = createFireRibbonMat();
  const waveSegs = 28;
  const wavePos = new Float32Array((waveSegs + 1) * 2 * 3);
  const waveUv = new Float32Array((waveSegs + 1) * 2 * 2);
  const waveIdx = [];
  for (let i = 0; i <= waveSegs; i++) {
    const u = i / waveSegs, ang = (u - 0.5) * Math.PI * 0.72, taper = Math.sin(u * Math.PI);
    const rIn = 1.15 - taper * 0.42, rOut = 1.72 + taper * 0.35;
    wavePos[i * 6] = Math.sin(ang) * rIn; wavePos[i * 6 + 1] = Math.cos(ang) * 0.04; wavePos[i * 6 + 2] = Math.cos(ang) * rIn - 1.1;
    wavePos[i * 6 + 3] = Math.sin(ang) * rOut; wavePos[i * 6 + 4] = Math.cos(ang) * 0.08; wavePos[i * 6 + 5] = Math.cos(ang) * rOut - 1.1;
    waveUv[i * 4] = u; waveUv[i * 4 + 1] = 0; waveUv[i * 4 + 2] = u; waveUv[i * 4 + 3] = 1;
    if (i < waveSegs) { const a = i * 2; waveIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const waveGeo = trackGeo(new THREE.BufferGeometry());
  waveGeo.setAttribute('position', new THREE.BufferAttribute(wavePos, 3));
  waveGeo.setAttribute('uv', new THREE.BufferAttribute(waveUv, 2));
  waveGeo.setIndex(waveIdx);
  const crescentWave = new THREE.Mesh(waveGeo, waveMat);
  crescentWave.visible = false; crescentWave.frustumCulled = false;
  trackObj(crescentWave);
  const waveState = { active: false, vx: 0, vz: 0, age: 0, life: 0.48, sparkAcc: 0 };

  // === 2. 5-ROW FACETED AMBER CRYSTAL SPIKES ===
  const createFacetedCrystalGeo = (radius, height, sides = 6) => {
    const verts = [], indices = [], bodyH = height * 0.68;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2, r = radius * (0.86 + ((i * 37) % 5) * 0.06);
      verts.push(Math.cos(a) * r, 0, Math.sin(a) * r);
    }
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + 0.14, r = radius * 0.68;
      verts.push(Math.cos(a) * r, bodyH, Math.sin(a) * r);
    }
    const tipIdx = sides * 2, botIdx = tipIdx + 1;
    verts.push(0, height, 0, 0, 0, 0);
    for (let i = 0; i < sides; i++) {
      const n = (i + 1) % sides;
      indices.push(i, n, sides + i, n, sides + n, sides + i, sides + i, sides + n, tipIdx, n, i, botIdx);
    }
    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(indices); geo.computeVertexNormals();
    return geo;
  };
  const crystalGeoMain = createFacetedCrystalGeo(0.24, 1.38, 6);
  const crystalGeoSub = createFacetedCrystalGeo(0.15, 0.92, 5);
  const spikeRows = [];
  for (let r = 0; r < 5; r++) {
    const rowMat = trackMat(new THREE.MeshPhysicalMaterial({
      color: 0xffbe2e, emissive: new THREE.Color(0xff7d08), emissiveIntensity: 1.15,
      roughness: 0.14, metalness: 0.18, clearcoat: 0.9, flatShading: true, transparent: true, opacity: 0.94
    }));
    const coreMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xfff0b2, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    const rowGroup = new THREE.Group(); rowGroup.visible = false;
    const shards = [], count = 3 + (r % 2) * 2;
    for (let s = 0; s < count; s++) {
      const spread = count === 1 ? 0 : (s / (count - 1) - 0.5) * (0.9 + r * 0.24);
      const isMain = Math.abs(spread) < 0.28;
      const shard = new THREE.Mesh(isMain ? crystalGeoMain : crystalGeoSub, rowMat);
      const basePos = new THREE.Vector3(spread, -0.08, (Math.random() - 0.5) * 0.18);
      const baseRot = new THREE.Euler(0.14 + (Math.random() - 0.5) * 0.22, Math.random() * Math.PI, -spread * 0.34);
      shard.position.copy(basePos); shard.rotation.copy(baseRot); shard.castShadow = true;
      const inner = new THREE.Mesh(crystalGeoSub, coreMat);
      inner.scale.set(0.55, 0.65, 0.55); inner.position.y = 0.08; shard.add(inner);
      rowGroup.add(shard);
      shards.push({ mesh: shard, basePos, baseRot, sx: (Math.random() - 0.5) * 3.8, sy: 2.2 + Math.random() * 2.8, sz: (Math.random() - 0.5) * 3.8, rx: (Math.random() - 0.5) * 9, rz: (Math.random() - 0.5) * 9 });
    }
    trackObj(rowGroup);
    spikeRows.push({ group: rowGroup, mat: rowMat, coreMat, shards, active: false, triggered: false, shattered: false, delay: r * 0.06, dist: (1.05 + r * 0.88) * 1.2, targetScale: 0.62 + r * 0.28, age: 0, spring: makeSpring(0) });
  }
  const spikeSeq = { active: false, timer: 0, ox: 0, oz: 0, dirX: 0, dirZ: 1, yaw: 0 };

  // === 3. GIANT TRANSLUCENT GOLDEN CLAWS + 8 TRAILS + X FLASH ===
  const clawShaderMat = trackMat(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uDissolve: { value: 0 } },
    vertexShader: `
      varying vec3 vNorm; varying vec3 vViewPos; varying vec2 vUv;
      void main() {
        vUv = uv; vNorm = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz; gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      ${NOISE_GLSL}
      uniform float uTime; uniform float uOpacity; uniform float uDissolve;
      varying vec3 vNorm; varying vec3 vViewPos; varying vec2 vUv;
      void main() {
        float fresnel = pow(max(0.0, 1.0 - abs(dot(normalize(vNorm), normalize(vViewPos)))), 2.2);
        float n = fbm(vUv * vec2(5.0, 7.0) + vec2(0.0, -uTime * 3.8));
        float mask = smoothstep(uDissolve - 0.14, uDissolve + 0.1, n + vUv.y * 0.25);
        vec3 col = mix(vec3(1.0, 0.56, 0.08), vec3(1.0, 0.88, 0.34), clamp(n + 0.25, 0.0, 1.0));
        col = mix(col, vec3(1.0, 0.99, 0.84), fresnel * 0.88);
        float alpha = uOpacity * mask * (0.45 + fresnel * 0.72 + n * 0.2);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col * (1.05 + fresnel * 0.8), alpha);
      }
    `
  }));

  const createCurvedTalonGeo = (len, rad) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -len * 0.12, len * 0.45), new THREE.Vector3(0, -len * 0.48, len * 0.95)
    ]);
    const tSeg = 14, rSeg = 8;
    const geo = trackGeo(new THREE.TubeGeometry(curve, tSeg, rad, rSeg, false));
    const pos = geo.attributes.position, tmp = new THREE.Vector3();
    for (let i = 0; i <= tSeg; i++) {
      const t = i / tSeg, c = curve.getPointAt(t), s = Math.max(0.06, 1.0 - Math.pow(t, 1.15) * 0.94);
      for (let j = 0; j <= rSeg; j++) {
        const idx = i * (rSeg + 1) + j;
        tmp.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(s).add(c);
        pos.setXYZ(idx, tmp.x, tmp.y, tmp.z);
      }
    }
    geo.computeVertexNormals();
    return geo;
  };

  const buildGiantClaw = (side) => {
    const g = new THREE.Group();
    const palm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.96, 0.34, 0.78)), clawShaderMat);
    palm.scale.set(1.06, 0.92, 1.1); g.add(palm);
    const knuckleRidge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.04, 0.22, 0.24)), clawShaderMat);
    knuckleRidge.position.set(0, 0.12, 0.34); g.add(knuckleRidge);
    const wristCuff = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.52, 0.38, 12)), clawShaderMat);
    wristCuff.rotation.x = Math.PI / 2; wristCuff.position.set(0, 0, -0.5); g.add(wristCuff);
    const talons = [], tipMarkers = [], xOffsets = [-0.36, -0.12, 0.12, 0.36], lengths = [0.94, 1.14, 1.18, 0.98];
    xOffsets.forEach((xo, idx) => {
      const len = lengths[idx];
      const basePivot = new THREE.Group();
      basePivot.position.set(xo, 0.04, 0.38); basePivot.rotation.y = xo * 0.28 + side * 0.06; g.add(basePivot);
      const seg1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.088, 0.122, len * 0.44, 8)), clawShaderMat);
      seg1.rotation.x = Math.PI / 2; seg1.position.set(0, 0, len * 0.22); basePivot.add(seg1);
      const knuckle = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.105, 8, 8)), clawShaderMat);
      knuckle.position.set(0, 0, len * 0.44); basePivot.add(knuckle);
      const midPivot = new THREE.Group(); midPivot.position.set(0, 0, len * 0.44); basePivot.add(midPivot);
      midPivot.add(new THREE.Mesh(createCurvedTalonGeo(len * 0.68, 0.092), clawShaderMat));
      const tipMarker = new THREE.Object3D(); tipMarker.position.set(0, -len * 0.33, len * 0.64); midPivot.add(tipMarker);
      talons.push({ basePivot, midPivot }); tipMarkers.push(tipMarker);
    });
    g.visible = false;
    dragonBoy.add(g);
    return { group: g, talons, tipMarkers };
  };

  const leftGiantClaw = buildGiantClaw(1);
  const rightGiantClaw = buildGiantClaw(-1);

  const clawTrailMat = createFireRibbonMat();
  clawTrailMat.uniforms.uHeadFade.value = 0.0;
  const clawTrails = [0, 1].map(() => [0, 1, 2, 3].map(() => makeDynamicRibbon(20, clawTrailMat)));
  const clawHistories = [0, 1].map(() => [0, 1, 2, 3].map(() => []));

  const starFlashTex = trackTex(createStarFlashTex());
  const xFlashMat = trackMat(new THREE.MeshBasicMaterial({
    map: starFlashTex, color: 0xffe49c, transparent: true, opacity: 0,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  const xFlashGroup = new THREE.Group();
  const xBarA = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.8, 0.52)), xFlashMat); xBarA.rotation.z = 0.64;
  const xBarB = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.8, 0.52)), xFlashMat); xBarB.rotation.z = -0.64;
  const xCoreFlash = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.0, 2.0)), xFlashMat);
  xFlashGroup.add(xBarA, xBarB, xCoreFlash);
  xFlashGroup.visible = false;
  trackObj(xFlashGroup);

  // === 4. TURBULENT 3-LAYER 3D-NOISE DRAGON BEAM + SPIRALS + MUZZLE + IMPACT ===
  const makeBeamGeo = (rMouth, rEnd, radSegs = 36, heightSegs = 40) => {
    const g = trackGeo(new THREE.CylinderGeometry(rEnd, rMouth, 1.0, radSegs, heightSegs, true));
    g.rotateX(Math.PI / 2); g.translate(0, 0, 0.5);
    return g;
  };
  const beamGroup = new THREE.Group(); beamGroup.visible = false; trackObj(beamGroup);

  const makeTurbulentBeamMat = (cfg) => trackMat(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uOpacity: { value: 0 }, uScroll: { value: cfg.scroll },
      uFreq: { value: cfg.freq }, uDispAmp: { value: cfg.dispAmp }, uEdgeCut: { value: cfg.edgeCut },
      uBrightness: { value: cfg.brightness }, uCoreCol: { value: new THREE.Color(cfg.coreCol) }, uOuterCol: { value: new THREE.Color(cfg.outerCol) }
    },
    vertexShader: `
      ${NOISE_GLSL}
      uniform float uTime; uniform float uScroll; uniform float uFreq; uniform float uDispAmp;
      varying float vAlong; varying float vAng; varying float vDisp;
      void main() {
        vAlong = position.z; vAng = atan(position.y, position.x);
        float n = fbm3(vec3(cos(vAng) * 1.45, sin(vAng) * 1.45, vAlong * uFreq - uTime * uScroll));
        float flick = sin(vAlong * 22.0 - uTime * (uScroll * 3.1) + vAng * 3.0) * 0.5 + 0.5;
        float env = smoothstep(0.0, 0.22, vAlong) * (0.35 + vAlong * 1.25);
        vDisp = n;
        vec3 p = position; float r = length(p.xy);
        if (r > 0.001) p.xy += (p.xy / r) * ((n * 0.78 + flick * 0.22 - 0.38) * uDispAmp * env);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      ${NOISE_GLSL}
      uniform float uTime; uniform float uOpacity; uniform float uScroll; uniform float uFreq;
      uniform float uEdgeCut; uniform float uBrightness; uniform vec3 uCoreCol; uniform vec3 uOuterCol;
      varying float vAlong; varying float vAng; varying float vDisp;
      void main() {
        vec3 p3 = vec3(cos(vAng) * 2.1, sin(vAng) * 2.1, vAlong * (uFreq * 1.4) - uTime * (uScroll * 1.25));
        float n = fbm3(p3), nFine = fbm3(p3 * 2.15 + vec3(0.0, 0.0, -uTime * 2.8));
        float ragged = smoothstep(uEdgeCut - 0.14, uEdgeCut + 0.26, n * 0.7 + nFine * 0.42 + (1.0 - vAlong) * 0.18);
        float flick = 0.8 + 0.2 * sin(uTime * 34.0 + vAlong * 19.0 + vAng * 4.0);
        float a = ragged * flick * smoothstep(0.0, 0.075, vAlong) * smoothstep(1.0, 0.9, vAlong) * uOpacity;
        if (a < 0.015) discard;
        gl_FragColor = vec4(mix(uOuterCol, uCoreCol, smoothstep(0.18, 0.82, n * 0.65 + vDisp * 0.55)) * uBrightness, a);
      }
    `
  }));

  const beamCoreMat = makeTurbulentBeamMat({ scroll: 10.5, freq: 6.2, dispAmp: 0.11, edgeCut: 0.18, brightness: 1.08, coreCol: 0xfff6d6, outerCol: 0xf6bc4e });
  const beamShellMat = makeTurbulentBeamMat({ scroll: 7.8, freq: 4.8, dispAmp: 0.24, edgeCut: 0.36, brightness: 0.92, coreCol: 0xffd060, outerCol: 0xe66d0c });
  const beamFlameMat = makeTurbulentBeamMat({ scroll: 5.6, freq: 3.9, dispAmp: 0.42, edgeCut: 0.46, brightness: 0.78, coreCol: 0xff9218, outerCol: 0xb82b04 });

  beamGroup.add(
    new THREE.Mesh(makeBeamGeo(0.055, 0.26, 36, 40), beamCoreMat),
    new THREE.Mesh(makeBeamGeo(0.095, 0.62, 36, 42), beamShellMat),
    new THREE.Mesh(makeBeamGeo(0.14, 1.12, 36, 44), beamFlameMat)
  );

  const createSpiralRibbonGeo = (phaseOffset, turns = 2.15, segs = 54) => {
    const pos = new Float32Array((segs + 1) * 2 * 3), uv = new Float32Array((segs + 1) * 2 * 2), idx = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs, z = 0.03 + u * 0.96, theta = phaseOffset + u * Math.PI * 2 * turns;
      const rBase = THREE.MathUtils.lerp(0.085, 0.72, Math.pow(u, 0.85));
      const width = THREE.MathUtils.lerp(0.045, 0.32, Math.pow(u, 0.78)) * Math.sin(u * Math.PI * 0.92 + 0.08);
      const cx = Math.cos(theta), sy = Math.sin(theta), tx = -sy, ty = cx, o = i * 6;
      pos[o] = cx * rBase - tx * width * 0.4; pos[o + 1] = sy * rBase - ty * width * 0.4; pos[o + 2] = z;
      pos[o + 3] = cx * (rBase + width * 0.58) + tx * width * 0.4; pos[o + 4] = sy * (rBase + width * 0.58) + ty * width * 0.4; pos[o + 5] = z;
      uv[i * 4] = u; uv[i * 4 + 1] = 0; uv[i * 4 + 2] = u; uv[i * 4 + 3] = 1;
      if (i < segs) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const g = trackGeo(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  };

  const spiralMat = trackMat(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      ${NOISE_GLSL}
      uniform float uTime; uniform float uOpacity; varying vec2 vUv;
      void main() {
        float n = fbm(vec2(vUv.x * 8.0 - uTime * 9.0, vUv.y * 4.5));
        float ends = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
        float band = smoothstep(0.0, 0.3 + n * 0.25, vUv.y) * smoothstep(1.0, 0.65 - n * 0.2, vUv.y);
        vec3 col = mix(vec3(0.95, 0.34, 0.03), vec3(1.0, 0.88, 0.45), smoothstep(0.2, 0.8, n + (1.0 - vUv.y) * 0.35));
        float a = ends * band * uOpacity * 0.72;
        if (a < 0.015) discard;
        gl_FragColor = vec4(col * 0.96, a);
      }
    `
  }));
  const spiralGroup = new THREE.Group();
  for (let s = 0; s < 3; s++) spiralGroup.add(new THREE.Mesh(createSpiralRibbonGeo((s / 3) * Math.PI * 2), spiralMat));
  beamGroup.add(spiralGroup);

  const muzzleFlareGroup = new THREE.Group(); muzzleFlareGroup.visible = false; trackObj(muzzleFlareGroup);
  const muzzleFlareRingMat = trackMat(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      ${NOISE_GLSL}
      uniform float uTime; uniform float uOpacity; varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0; float r = length(p), ang = atan(p.y, p.x);
        float n = fbm(vec2(ang * 3.0 + uTime * 3.2, r * 4.5 - uTime * 5.0));
        float ring = exp(-pow((r - 0.48 - n * 0.12) * 8.2, 2.0));
        float rays = pow(abs(sin(ang * 6.0 - uTime * 7.5 + n * 2.0)), 6.0) * smoothstep(0.95, 0.36, r) * smoothstep(0.26, 0.48, r);
        float alpha = clamp((ring * 0.72 + rays * 0.42) * uOpacity, 0.0, 1.0);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(mix(vec3(1.0, 0.48, 0.08), vec3(1.0, 0.92, 0.62), clamp(ring * 1.1, 0.0, 1.0)) * 0.85, alpha);
      }
    `
  }));
  muzzleFlareGroup.add(new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.84, 0.84)), muzzleFlareRingMat));
  const muzzleInnerTorusMat = trackMat(new THREE.MeshBasicMaterial({
    color: 0xffd572, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
  }));
  const muzzleInnerTorus = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.14, 0.016, 10, 28)), muzzleInnerTorusMat);
  muzzleFlareGroup.add(muzzleInnerTorus);

  const STREAK_COUNT = 26;
  const streakPosArr = new Float32Array(STREAK_COUNT * 2 * 3);
  const streakColArr = new Float32Array(STREAK_COUNT * 2 * 3);
  const streakData = Array.from({ length: STREAK_COUNT }, () => ({
    dir: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
    phase: Math.random(), speed: 1.55 + Math.random() * 1.25, dist: 0.95 + Math.random() * 0.9
  }));
  const streakGeo = trackGeo(new THREE.BufferGeometry());
  streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPosArr, 3));
  streakGeo.setAttribute('color', new THREE.BufferAttribute(streakColArr, 3));
  const inwardStreaks = new THREE.LineSegments(
    streakGeo,
    trackMat(new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false
    }))
  );
  inwardStreaks.frustumCulled = false; inwardStreaks.visible = false;
  trackObj(inwardStreaks);

  const impactDomeMat = trackMat(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: `
      ${NOISE_GLSL}
      uniform float uTime; varying vec3 vLocal; varying float vNoise;
      void main() {
        vLocal = position; float n = fbm3(position * 2.2 + vec3(0.0, -uTime * 5.2, 0.0)); vNoise = n;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * ((n - 0.32) * 0.28), 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity; varying vec3 vLocal; varying float vNoise;
      void main() {
        float h = clamp(vLocal.y / 1.25, 0.0, 1.0);
        float flick = smoothstep(0.18, 0.85, vNoise + (1.0 - h) * 0.35);
        vec3 col = mix(vec3(0.95, 0.28, 0.02), vec3(1.0, 0.88, 0.48), clamp((1.0 - h) * 0.75 + vNoise * 0.55, 0.0, 1.0));
        float a = uOpacity * flick * (1.0 - h * 0.52);
        if (a < 0.015) discard;
        gl_FragColor = vec4(col * 0.92, a);
      }
    `
  }));
  const impactDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.32, 32, 22, 0, Math.PI * 2, 0, Math.PI * 0.54)), impactDomeMat);
  impactDome.visible = false;
  trackObj(impactDome);

  const impactPointLight = new THREE.PointLight(0xff8418, 0, 14, 1.55);
  trackObj(impactPointLight);

  let xFlashAlpha = 0;

  const tickShaders = (dt, dragonVeinMat) => {
    slashRibbon.mat.uniforms.uTime.value += dt;
    waveMat.uniforms.uTime.value += dt;
    clawShaderMat.uniforms.uTime.value += dt;
    clawTrailMat.uniforms.uTime.value += dt;
    beamCoreMat.uniforms.uTime.value += dt;
    beamShellMat.uniforms.uTime.value += dt;
    beamFlameMat.uniforms.uTime.value += dt;
    spiralMat.uniforms.uTime.value += dt;
    impactDomeMat.uniforms.uTime.value += dt;
    muzzleFlareRingMat.uniforms.uTime.value += dt;
    if (dragonVeinMat) dragonVeinMat.uniforms.uTime.value += dt;
  };

  const stepPools = (dt) => {
    if (waveState.active) {
      waveState.age += dt;
      crescentWave.position.x += waveState.vx * dt;
      crescentWave.position.z += waveState.vz * dt;
      const wDrag = Math.exp(-3.1 * dt);
      waveState.vx *= wDrag; waveState.vz *= wDrag;
      const wp = waveState.age / waveState.life;
      crescentWave.scale.setScalar(0.95 + wp * 0.55);
      waveMat.uniforms.uOpacity.value = Math.max(0, 1.0 - wp * 1.15);
      waveMat.uniforms.uHeadFade.value = wp * 0.55;
      waveState.sparkAcc += dt;
      if (waveState.sparkAcc > 0.02) {
        waveState.sparkAcc = 0;
        emitParticle({
          x: crescentWave.position.x + (Math.random() - 0.5) * 1.6,
          y: 1.05 + (Math.random() - 0.5) * 0.3,
          z: crescentWave.position.z + (Math.random() - 0.5) * 0.5,
          vy: 0.9 + Math.random() * 1.5, gravity: 3.5, drag: 1.2, life: 0.36, size0: 0.2, size1: 0.03,
          r: 1.0, g: 0.72, b: 0.14
        });
      }
      if (waveState.age >= waveState.life) { waveState.active = false; crescentWave.visible = false; }
    }

    if (spikeSeq.active) {
      spikeSeq.timer += dt;
      let anyLeft = false;
      for (const row of spikeRows) {
        if (!row.triggered && spikeSeq.timer >= row.delay) {
          row.triggered = true; row.active = true; row.age = 0;
          row.spring.x = 0.05; row.spring.v = 16.5;
          const rx = spikeSeq.ox + spikeSeq.dirX * row.dist;
          const rz = spikeSeq.oz + spikeSeq.dirZ * row.dist;
          row.group.position.set(rx, 0, rz);
          row.group.rotation.y = spikeSeq.yaw;
          row.group.scale.setScalar(0.01);
          row.group.visible = true;
          spawnDebris(rx, rz, 7, 4.2, spikeSeq.dirX, spikeSeq.dirZ, 1.0);
          spawnShockwave(rx, rz, 0xffbe2e, 0.25, 6.2, 2.8, 0.65);
          for (let i = 0; i < 5; i++) {
            emitSmoke({
              x: rx + (Math.random() - 0.5) * 0.9, y: 0.15, z: rz + (Math.random() - 0.5) * 0.9,
              vx: (Math.random() - 0.5) * 1.8, vy: 0.8 + Math.random() * 1.2, vz: (Math.random() - 0.5) * 1.8,
              size0: 0.45, size1: 1.35, r: 0.48, g: 0.39, b: 0.3, alpha0: 0.38, life: 0.8
            });
          }
        }
        if (row.active) {
          anyLeft = true; row.age += dt;
          if (row.age < 1.2) {
            const s = Math.max(0.01, stepSpring(row.spring, row.targetScale, 320, 14, dt));
            row.group.scale.set(s * 0.92, s, s * 0.92);
          } else {
            if (!row.shattered) {
              row.shattered = true;
              for (let i = 0; i < 14; i++) {
                emitParticle({
                  x: row.group.position.x + (Math.random() - 0.5) * 0.9,
                  y: 0.35 + Math.random() * 0.9 * row.targetScale,
                  z: row.group.position.z + (Math.random() - 0.5) * 0.6,
                  vx: (Math.random() - 0.5) * 4.2, vy: 1.5 + Math.random() * 3.8, vz: (Math.random() - 0.5) * 4.2,
                  gravity: 8.5, drag: 0.9, life: 0.45 + Math.random() * 0.25,
                  size0: 0.22, size1: 0.03, r: 1.0, g: 0.82, b: 0.24
                });
              }
            }
            const sp = (row.age - 1.2) / 0.42;
            row.mat.opacity = Math.max(0, 0.94 * (1 - sp));
            row.coreMat.opacity = Math.max(0, 0.85 * (1 - sp));
            row.shards.forEach((sh) => {
              sh.vy = sh.vy ?? sh.sy; sh.vy -= 9.81 * dt;
              sh.mesh.position.x += sh.sx * dt;
              sh.mesh.position.y = Math.max(0.05, sh.mesh.position.y + sh.vy * dt);
              sh.mesh.position.z += sh.sz * dt;
              sh.mesh.rotation.x += sh.rx * dt; sh.mesh.rotation.z += sh.rz * dt;
              sh.mesh.scale.setScalar(Math.max(0.01, 1 - sp * 0.85));
            });
            if (sp >= 1.0) {
              row.active = false; row.group.visible = false;
              row.shards.forEach((sh) => { sh.vy = undefined; });
            }
          }
        } else if (!row.triggered) {
          anyLeft = true;
        }
      }
      if (!anyLeft) spikeSeq.active = false;
    }

    if (xFlashAlpha > 0.01) {
      xFlashAlpha = Math.max(0, xFlashAlpha - dt * 4.8);
      xFlashMat.opacity = xFlashAlpha;
      xFlashGroup.scale.setScalar(1.35 - xFlashAlpha * 0.65);
    } else {
      xFlashGroup.visible = false;
    }

    for (const sw of shockwaves) {
      if (!sw.active) continue;
      sw.scale += sw.speed * dt; sw.alpha = Math.max(0, sw.alpha - sw.fade * dt);
      sw.mesh.scale.setScalar(sw.scale); sw.mat.opacity = sw.alpha;
      if (sw.alpha <= 0.01) { sw.active = false; sw.mesh.visible = false; }
    }

    for (const d of decals) {
      if (!d.active) continue;
      d.life -= dt;
      if (d.life <= 0) { d.active = false; d.mesh.visible = false; }
      else if (d.life < 0.8) d.mat.opacity = (d.life / 0.8) * 0.92;
    }

    for (const d of debrisList) {
      if (!d.active) continue;
      if (!d.sleeping) {
        d.vy -= 9.81 * dt;
        d.mesh.position.x += d.vx * dt; d.mesh.position.y += d.vy * dt; d.mesh.position.z += d.vz * dt;
        d.mesh.rotation.x += d.rx * dt; d.mesh.rotation.y += d.ry * dt; d.mesh.rotation.z += d.rz * dt;
        const floorY = d.radius * d.mesh.scale.y;
        if (d.mesh.position.y <= floorY) {
          d.mesh.position.y = floorY;
          if (d.vy < 0) d.vy = -d.vy * 0.35;
          d.vx *= 0.72; d.vz *= 0.72; d.rx *= 0.62; d.ry *= 0.62; d.rz *= 0.62;
          if (Math.abs(d.vy) < 0.28 && Math.hypot(d.vx, d.vz) < 0.16) {
            d.vy = d.vx = d.vz = d.rx = d.ry = d.rz = 0; d.sleeping = true;
          }
        }
      }
      d.life -= dt;
      if (d.life < 0.35) d.mesh.scale.multiplyScalar(Math.max(0.01, 1 - dt * 5.0));
      if (d.life <= 0) { d.active = false; d.mesh.visible = false; }
    }

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = pState[i];
      if (!p.active) { pAlphaArr[i] = 0; continue; }
      p.age += dt;
      if (p.age >= p.life) { p.active = false; pAlphaArr[i] = 0; continue; }
      if (p.attract) {
        const dx = p.ax - p.x, dy = p.ay - p.y, dz = p.az - p.z, dist = Math.hypot(dx, dy, dz) || 1;
        p.vx += (dx / dist) * p.attractForce * dt; p.vy += (dy / dist) * p.attractForce * dt; p.vz += (dz / dist) * p.attractForce * dt;
        if (p.swirl > 0) { p.vx += (-dz / dist) * p.swirl * dt; p.vz += (dx / dist) * p.swirl * dt; }
      }
      p.vy -= p.gravity * dt;
      const pDrag = Math.exp(-p.drag * dt);
      p.vx *= pDrag; p.vy *= pDrag; p.vz *= pDrag;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const u = p.age / p.life;
      pPosArr[i * 3] = p.x; pPosArr[i * 3 + 1] = p.y; pPosArr[i * 3 + 2] = p.z;
      pColArr[i * 3] = p.r; pColArr[i * 3 + 1] = p.g; pColArr[i * 3 + 2] = p.b;
      pSizeArr[i] = THREE.MathUtils.lerp(p.size0, p.size1, u);
      pAlphaArr[i] = p.alpha0 * (1 - u);
    }
    pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.aColor.needsUpdate = true;
    pGeo.attributes.aSize.needsUpdate = true;
    pGeo.attributes.aAlpha.needsUpdate = true;

    for (let i = 0; i < MAX_SMOKE; i++) {
      const s = smState[i];
      if (!s.active) { smAlphaArr[i] = 0; continue; }
      s.age += dt;
      if (s.age >= s.life) { s.active = false; smAlphaArr[i] = 0; continue; }
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      s.vx *= Math.exp(-1.5 * dt); s.vz *= Math.exp(-1.5 * dt);
      const u = s.age / s.life;
      smPosArr[i * 3] = s.x; smPosArr[i * 3 + 1] = s.y; smPosArr[i * 3 + 2] = s.z;
      smColArr[i * 3] = s.r; smColArr[i * 3 + 1] = s.g; smColArr[i * 3 + 2] = s.b;
      smSizeArr[i] = THREE.MathUtils.lerp(s.size0, s.size1, u);
      smAlphaArr[i] = s.alpha0 * (1 - u);
    }
    smGeo.attributes.position.needsUpdate = true;
    smGeo.attributes.aColor.needsUpdate = true;
    smGeo.attributes.aSize.needsUpdate = true;
    smGeo.attributes.aAlpha.needsUpdate = true;
  };

  const resetActiveEffects = () => {
    slashRibbon.mesh.visible = false;
    slashBaseHist.length = 0; slashTipHist.length = 0;
    crescentWave.visible = false; waveState.active = false;
    leftGiantClaw.group.visible = false; rightGiantClaw.group.visible = false;
    for (let c = 0; c < 2; c++) {
      for (let tIdx = 0; tIdx < 4; tIdx++) {
        clawHistories[c][tIdx].length = 0;
        clawTrails[c][tIdx].mesh.visible = false;
      }
    }
    xFlashAlpha = 0; xFlashGroup.visible = false;
    beamGroup.visible = false; muzzleFlareGroup.visible = false;
    inwardStreaks.visible = false; impactDome.visible = false;
    impactPointLight.intensity = 0;
    spikeSeq.active = false;
    spikeRows.forEach((row) => { row.active = false; row.group.visible = false; });
  };

  const setScaleHeight = (h) => {
    pMat.uniforms.uScale.value = h * 0.52;
    smMat.uniforms.uScale.value = h * 0.55;
  };

  const triggerXFlash = (x, y, z, yaw) => {
    xFlashGroup.position.set(x, y, z);
    xFlashGroup.rotation.y = yaw;
    xFlashGroup.scale.setScalar(0.5);
    xFlashGroup.visible = true;
    xFlashAlpha = 1.0;
  };

  const updateInwardStreaks = (origin, p, dt) => {
    inwardStreaks.visible = true;
    for (let i = 0; i < STREAK_COUNT; i++) {
      const sd = streakData[i];
      sd.phase = (sd.phase + dt * sd.speed) % 1.0;
      const rHead = Math.max(0.05, sd.dist * (1.0 - sd.phase));
      const rTail = rHead + 0.24 + p * 0.18;
      const o = i * 6;
      streakPosArr[o] = origin.x + sd.dir.x * rTail;
      streakPosArr[o + 1] = origin.y + sd.dir.y * rTail;
      streakPosArr[o + 2] = origin.z + sd.dir.z * rTail;
      streakPosArr[o + 3] = origin.x + sd.dir.x * rHead;
      streakPosArr[o + 4] = origin.y + sd.dir.y * rHead;
      streakPosArr[o + 5] = origin.z + sd.dir.z * rHead;
      const fade = Math.sin(sd.phase * Math.PI) * (0.35 + p * 0.45);
      streakColArr[o] = 0.95 * fade; streakColArr[o + 1] = 0.42 * fade; streakColArr[o + 2] = 0.06 * fade;
      streakColArr[o + 3] = 1.0 * fade; streakColArr[o + 4] = 0.92 * fade; streakColArr[o + 5] = 0.68 * fade;
    }
    streakGeo.attributes.position.needsUpdate = true;
    streakGeo.attributes.color.needsUpdate = true;
  };

  const dispose = () => {
    rootObjects.forEach((o) => scene.remove(o));
    if (leftGiantClaw.group.parent) leftGiantClaw.group.parent.remove(leftGiantClaw.group);
    if (rightGiantClaw.group.parent) rightGiantClaw.group.parent.remove(rightGiantClaw.group);
    disposableGeos.forEach((g) => g?.dispose?.());
    disposableMats.forEach((m) => m?.dispose?.());
    disposableTex.forEach((t) => t?.dispose?.());
  };

  return {
    spawnShockwave,
    showDecal,
    scorchDecal,
    crackDecal,
    gougeDecal,
    craterDecal,
    emitParticle,
    emitSmoke,
    spawnDebris,
    slashRibbon,
    slashBaseHist,
    slashTipHist,
    updateRibbonFromCurves,
    crescentWave,
    waveMat,
    waveState,
    spikeRows,
    spikeSeq,
    clawShaderMat,
    clawTrailMat,
    leftGiantClaw,
    rightGiantClaw,
    clawTrails,
    clawHistories,
    triggerXFlash,
    beamGroup,
    beamCoreMat,
    beamShellMat,
    beamFlameMat,
    spiralGroup,
    spiralMat,
    muzzleFlareGroup,
    muzzleFlareRingMat,
    muzzleInnerTorus,
    muzzleInnerTorusMat,
    inwardStreaks,
    updateInwardStreaks,
    impactDome,
    impactDomeMat,
    impactPointLight,
    tickShaders,
    stepPools,
    resetActiveEffects,
    setScaleHeight,
    dispose
  };
}
