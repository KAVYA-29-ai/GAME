import * as THREE from 'three';
import { createFlatRingBandGeometry } from './geometry';

export interface OphanimHaloHandles {
  group: THREE.Group;
  outerRing: THREE.Group;
  ringA: THREE.Group;
  ringB: THREE.Group;
  ringC: THREE.Group;
  coreOrb: THREE.Mesh;
  coreLight: THREE.PointLight;
  update: (
    time: number,
    dt: number,
    novaBoost: number,
    domainBoost: number,
    cameraPos?: THREE.Vector3,
    ringSpeedMultOverride?: number
  ) => void;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
}

export interface HaloAssets {
  goldMat: THREE.Material;
  eyeMat: THREE.Material;
  flameWispTex: THREE.Texture;
  glowTex: THREE.Texture;
  eyeBezelGeo: THREE.BufferGeometry;
  eyeBallGeo: THREE.BufferGeometry;
  isDark?: boolean;
}

const _eyeDummy = new THREE.Object3D();
const _ringInvMat = new THREE.Matrix4();
const _ringLocalCam = new THREE.Vector3();

interface RingEyeRecord {
  ringGroup: THREE.Group;
  ballInst: THREE.InstancedMesh;
  entries: Array<{
    pos: THREE.Vector3;
    rot: THREE.Euler;
    scale: number;
    seed: number;
    tracksCamera: boolean;
  }>;
}

/**
 * Batch rim + front/back flat-band gold-bezel eyes on an architectural flat ring band
 * into just 2 InstancedMeshes with dense coverage, random blinking, and camera tracking!
 */
function buildInstancedFlatRingEyes(
  ringGroup: THREE.Group,
  radius: number,
  bandWidth: number,
  thickness: number,
  rimCount: number,
  faceCount: number,
  eyeScale: number,
  assets: HaloAssets,
  seedOffset: number
): RingEyeRecord {
  const total = rimCount + faceCount * 2;

  const bezelInst = new THREE.InstancedMesh(assets.eyeBezelGeo, assets.goldMat, total);
  const ballInst = new THREE.InstancedMesh(assets.eyeBallGeo, assets.eyeMat, total);
  bezelInst.castShadow = false;
  bezelInst.receiveShadow = true;
  ballInst.castShadow = false;
  ballInst.receiveShadow = false;
  ballInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const entries: RingEyeRecord['entries'] = [];
  let idx = 0;
  const writeEye = (seed: number) => {
    const pos = _eyeDummy.position.clone();
    const rot = _eyeDummy.rotation.clone();
    const scale = _eyeDummy.scale.x;

    _eyeDummy.updateMatrix();
    bezelInst.setMatrixAt(idx, _eyeDummy.matrix);
    _eyeDummy.translateZ(0.004);
    _eyeDummy.updateMatrix();
    ballInst.setMatrixAt(idx, _eyeDummy.matrix);
    entries.push({
      pos,
      rot,
      scale,
      seed,
      tracksCamera: Math.abs(Math.cos(seed * 3.7)) > 0.45
    });
    idx++;
  };

  // Eyes seated flush along the wide flat outer radial face (facing radially outward)
  for (let i = 0; i < rimCount; i++) {
    const a = (i / rimCount) * Math.PI * 2;
    const r = radius + thickness * 0.52;
    _eyeDummy.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
    _eyeDummy.rotation.set(0, 0, a - Math.PI / 2);
    _eyeDummy.rotateX(Math.PI / 2);
    _eyeDummy.scale.setScalar(eyeScale * 0.96);
    writeEye(seedOffset + i * 0.73);
  }

  // Dense eyes seated flush on the wide flat FRONT (+Z) and BACK (-Z) band faces
  const zFace = bandWidth * 0.52;
  for (let i = 0; i < faceCount; i++) {
    const a = (i / faceCount) * Math.PI * 2;

    _eyeDummy.position.set(Math.cos(a) * radius, Math.sin(a) * radius, zFace);
    _eyeDummy.rotation.set(0, 0, a + Math.PI / 2);
    _eyeDummy.scale.setScalar(eyeScale);
    writeEye(seedOffset + i * 1.19 + 4.1);

    _eyeDummy.position.set(Math.cos(a) * radius, Math.sin(a) * radius, -zFace);
    _eyeDummy.rotation.set(0, 0, a + Math.PI / 2);
    _eyeDummy.rotateY(Math.PI);
    _eyeDummy.scale.setScalar(eyeScale);
    writeEye(seedOffset + i * 1.37 + 8.3);
  }

  bezelInst.instanceMatrix.needsUpdate = true;
  ballInst.instanceMatrix.needsUpdate = true;
  bezelInst.computeBoundingSphere();
  ballInst.computeBoundingSphere();
  ringGroup.add(bezelInst, ballInst);
  return { ringGroup, ballInst, entries };
}

/**
 * Custom GLSL animated fBM-noise orange & yellow rising fire shader.
 * Slender tongues curl cleanly above the rings without hiding the antique gold bands.
 */
function createFlameShaderMaterial(seed: number, isDark = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: seed },
      uBoost: { value: 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uSeed;
      uniform float uBoost;

      void main() {
        vUv = uv;
        vec3 p = position;
        float h = uv.y;
        float sway = sin(uTime * 3.1 + p.y * 4.2 + uSeed) * 0.11 * h * h;
        float curl = cos(uTime * 2.4 + p.y * 3.2 + uSeed * 1.9) * 0.07 * h * h;
        p.x += sway * (1.0 + uBoost * 0.45);
        p.z += curl * (1.0 + uBoost * 0.45);
        p.y *= 1.0 + uBoost * 0.32;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uSeed;
      uniform float uBoost;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.1;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        float x = (vUv.x - 0.5) * 2.0;
        float y = vUv.y;

        // Rising turbulent noise warping the flame tongue
        float n = fbm(vec2(x * 2.4 + uSeed, y * 4.5 - uTime * 2.8));
        float n2 = fbm(vec2(x * 4.2 - uSeed * 0.7, y * 6.5 - uTime * 3.9));
        float warp = (n - 0.5) * 0.55 * y;

        // Narrow crisp teardrop silhouette rising cleanly up & out of the rings
        float taper = pow(max(0.0, 1.0 - y), 0.72) * smoothstep(0.0, 0.14, y);
        float width = max(0.04, taper * (0.85 + 0.35 * n));
        float d = abs(x + warp) / width;

        float body = smoothstep(1.0, 0.15, d) * smoothstep(0.0, 0.12, y) * smoothstep(1.0, 0.18, y);
        float lick = body * (0.65 + 0.85 * n2);

        // Rich orange -> golden yellow -> luminous angelic ivory-white core base
        // OR Demonic black -> blood-crimson core for Dark Seraphim
        vec3 deepOrange = ${isDark ? 'vec3(0.03, 0.01, 0.01)' : 'vec3(1.18, 0.28, 0.04)'};
        vec3 brightOrange = ${isDark ? 'vec3(0.18, 0.02, 0.03)' : 'vec3(1.52, 0.66, 0.12)'};
        vec3 hotYellow = ${isDark ? 'vec3(0.95, 0.06, 0.06)' : 'vec3(1.78, 1.46, 0.62)'};
        vec3 coreWhite = ${isDark ? 'vec3(1.55, 0.12, 0.10)' : 'vec3(2.15, 2.08, 1.82)'};

        vec3 col = mix(coreWhite, hotYellow, smoothstep(0.06, 0.34, y));
        col = mix(col, brightOrange, smoothstep(0.30, 0.66, y));
        col = mix(col, deepOrange, smoothstep(0.62, 0.95, y));
        col *= (1.0 + uBoost * 0.45);

        float alpha = clamp(lick * (0.85 - y * 0.18) * (1.0 + uBoost * 0.18), 0.0, 1.0);
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: isDark ? THREE.NormalBlending : THREE.AdditiveBlending
  });
}

/**
 * Create the rotating flat-band Antique Gold Ophanim Halo with dense eyes
 * and compact orange-yellow noise fire + rising embers.
 */
export function createOphanimHalo(assets: HaloAssets): OphanimHaloHandles {
  const group = new THREE.Group();
  group.position.set(0, 2.32, 0);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // 1. OUTER WIDE FLAT ANTIQUE-GOLD BEVELED BAND
  const outerRing = new THREE.Group();
  const outerRadius = 0.97;
  const outerBandW = 0.155;
  const outerThick = 0.068;
  const outerGeo = createFlatRingBandGeometry(outerRadius, outerBandW, outerThick, 0.015, 88);
  geometries.push(outerGeo);
  const outerMesh = new THREE.Mesh(outerGeo, assets.goldMat);
  outerMesh.castShadow = true;
  outerMesh.receiveShadow = true;
  outerRing.add(outerMesh);

  // Subtle decorative border rivets along outer flat band perimeter
  const beadGeo = new THREE.SphereGeometry(0.028, 10, 8);
  geometries.push(beadGeo);
  const beadCount = 24;
  const beads = new THREE.InstancedMesh(beadGeo, assets.goldMat, beadCount);
  for (let i = 0; i < beadCount; i++) {
    const a = (i / beadCount) * Math.PI * 2;
    _eyeDummy.position.set(
      Math.cos(a) * (outerRadius + outerThick * 0.56),
      Math.sin(a) * (outerRadius + outerThick * 0.56),
      0
    );
    _eyeDummy.rotation.set(0, 0, 0);
    _eyeDummy.scale.set(0.95, 0.95, 1.15);
    _eyeDummy.updateMatrix();
    beads.setMatrixAt(i, _eyeDummy.matrix);
  }
  beads.instanceMatrix.needsUpdate = true;
  beads.computeBoundingSphere();
  outerRing.add(beads);
  group.add(outerRing);

  // 2. THREE INTERLOCKING FLAT-BAND INNER GYROSCOPE RINGS (dense sculpted eyes!)
  const ringEyeRecords: RingEyeRecord[] = [];
  const buildFlatEyeRing = (
    radius: number,
    bandWidth: number,
    thickness: number,
    rimCount: number,
    faceCount: number,
    eyeScale: number,
    initEuler: THREE.Euler,
    seedOffset: number
  ) => {
    const g = new THREE.Group();
    const bandGeo = createFlatRingBandGeometry(radius, bandWidth, thickness, 0.013, 80);
    geometries.push(bandGeo);
    const mesh = new THREE.Mesh(bandGeo, assets.goldMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);

    ringEyeRecords.push(
      buildInstancedFlatRingEyes(
        g,
        radius,
        bandWidth,
        thickness,
        rimCount,
        faceCount,
        eyeScale,
        assets,
        seedOffset
      )
    );
    g.rotation.copy(initEuler);
    group.add(g);
    return g;
  };

  // Much denser eyes sitting proudly along the wide flat antique-gold bands!
  const ringA = buildFlatEyeRing(0.79, 0.145, 0.060, 14, 14, 0.78, new THREE.Euler(0.32, -0.45, 0.52), 0.4);
  const ringB = buildFlatEyeRing(0.65, 0.135, 0.056, 12, 12, 0.72, new THREE.Euler(-0.48, 0.62, -0.34), 3.7);
  const ringC = buildFlatEyeRing(0.50, 0.125, 0.052, 10, 10, 0.66, new THREE.Euler(0.84, 0.16, -0.78), 7.2);

  const isDark = Boolean(assets.isDark);
  // 3. COMPACT BRIGHT CORE ORB (selective bloom target)
  const orbGeo = new THREE.SphereGeometry(0.155, 22, 16);
  geometries.push(orbGeo);
  const orbMat = new THREE.MeshBasicMaterial({
    color: isDark ? new THREE.Color(1.65, 0.12, 0.12) : new THREE.Color(2.25, 2.12, 1.76),
    toneMapped: true
  });
  materials.push(orbMat);
  const coreOrb = new THREE.Mesh(orbGeo, orbMat);
  coreOrb.userData.bloom = true;
  if (isDark) coreOrb.visible = false; // Dark Seraphim uses the moving central Abyssal Eye!
  group.add(coreOrb);

  // Subtle soft inner halo radiating lightly between the rings
  const innerHaloMat = new THREE.SpriteMaterial({
    map: assets.glowTex,
    color: isDark ? new THREE.Color(1.2, 0.08, 0.1) : new THREE.Color(1.0, 0.97, 0.90),
    transparent: true,
    opacity: isDark ? 0.52 : 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  materials.push(innerHaloMat);
  const innerHalo = new THREE.Sprite(innerHaloMat);
  innerHalo.scale.set(1.55, 1.55, 1);
  innerHalo.userData.bloom = true;
  group.add(innerHalo);

  const coreLight = new THREE.PointLight(isDark ? 0xff1e18 : 0xfff0d4, isDark ? 2.1 : 1.78, 6.8, 1.6);
  group.add(coreLight);

  // 4. RISING ANIMATED NOISE FLAMES (orange & yellow OR demonic black-red tongues!)
  const flameGroup = new THREE.Group();
  const petalGeo = new THREE.PlaneGeometry(0.46, 1.72, 2, 14);
  petalGeo.translate(0, 0.76, 0); // anchor base inside core, rise cleanly up past outer ring!
  geometries.push(petalGeo);
  const flameMats: THREE.ShaderMaterial[] = [];

  for (let i = 0; i < 6; i++) {
    const fm = createFlameShaderMaterial(i * 1.41 + 0.5, isDark);
    flameMats.push(fm);
    materials.push(fm);
    const petal = new THREE.Mesh(petalGeo, fm);
    const ang = (i / 6) * Math.PI * 2;
    petal.position.set(isDark ? 0 : Math.cos(ang) * 0.08, isDark ? 0 : -0.06, isDark ? 0 : Math.sin(ang) * 0.08);
    petal.rotation.y = ang * 1.05 + 0.3;
    petal.rotation.z = (i % 2 === 0 ? 1 : -1) * (isDark ? 0.18 : 0.09);
    const sc = i < 3 ? 0.96 : 0.78;
    petal.scale.set(sc, sc * (0.88 + (i % 3) * 0.14), 1);
    petal.userData.bloom = true;
    flameGroup.add(petal);
  }
  group.add(flameGroup);

  // 5. RISING FIRE SPARKS / EMBERS drifting cleanly upward above the rings (selective bloom!)
  const sparkCount = 64;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkLife = new Float32Array(sparkCount);
  const sparkMeta = Array.from({ length: sparkCount }, () => ({
    angle: Math.random() * Math.PI * 2,
    radius: 0.04 + Math.random() * 0.18,
    speed: 0.55 + Math.random() * 0.95,
    age: Math.random() * 2.2,
    life: 1.4 + Math.random() * 1.1,
    swirl: (Math.random() - 0.5) * 1.8,
    phase: Math.random() * Math.PI * 2
  }));

  const fireSparkGeo = new THREE.BufferGeometry();
  fireSparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  fireSparkGeo.setAttribute('aLife', new THREE.BufferAttribute(sparkLife, 1));
  geometries.push(fireSparkGeo);

  const fireSparkMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: assets.glowTex }
    },
    vertexShader: `
      attribute float aLife;
      varying float vLife;
      void main() {
        vLife = aLife;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp((62.0 * (1.0 - aLife * 0.65)) / max(1.0, -mvPos.z), 2.0, 12.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying float vLife;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float circle = smoothstep(0.5, 0.06, d);
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float fade = smoothstep(0.0, 0.14, vLife) * smoothstep(1.0, 0.25, vLife);
        float a = tex.a * circle * fade;
        if (a < 0.02) discard;
        vec3 col = ${isDark ? 'mix(vec3(1.5, 0.12, 0.12), vec3(0.35, 0.01, 0.02), vLife)' : 'mix(vec3(1.9, 1.55, 0.62), vec3(1.5, 0.42, 0.04), vLife)'};
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  materials.push(fireSparkMat);

  const fireSparks = new THREE.Points(fireSparkGeo, fireSparkMat);
  fireSparks.userData.bloom = true;
  fireSparks.frustumCulled = false;
  group.add(fireSparks);

  let curSpeed = 1.0;
  let flameTime = 0;

  const update = (
    time: number,
    dt: number,
    novaBoost: number,
    domainBoost: number,
    cameraPos?: THREE.Vector3,
    ringSpeedMultOverride = 1.0
  ) => {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const targetSpeed = (1.0 + novaBoost * 2.1 + domainBoost * 1.5) * ringSpeedMultOverride;
    curSpeed = THREE.MathUtils.lerp(curSpeed, targetSpeed, 1 - Math.exp(-5.5 * safeDt));
    flameTime += safeDt * curSpeed;

    outerRing.rotation.z = Math.sin(time * 0.22) * 0.08;
    ringA.rotation.y += safeDt * 0.26 * curSpeed;
    ringA.rotation.x += safeDt * 0.14 * curSpeed;

    ringB.rotation.z -= safeDt * 0.32 * curSpeed;
    ringB.rotation.x -= safeDt * 0.19 * curSpeed;

    ringC.rotation.y -= safeDt * 0.44 * curSpeed;
    ringC.rotation.z += safeDt * 0.27 * curSpeed;

    const boostVal = Math.max(novaBoost, domainBoost * 0.78);
    for (let i = 0; i < flameMats.length; i++) {
      flameMats[i].uniforms.uTime.value = flameTime;
      flameMats[i].uniforms.uBoost.value = boostVal;
    }
    flameGroup.rotation.y = Math.sin(time * 0.55) * 0.28;

    // Update rising sparks
    const sPos = fireSparkGeo.attributes.position as THREE.BufferAttribute;
    const sLife = fireSparkGeo.attributes.aLife as THREE.BufferAttribute;
    for (let i = 0; i < sparkCount; i++) {
      const sp = sparkMeta[i];
      sp.age += safeDt * (1.0 + boostVal * 0.8);
      if (sp.age >= sp.life) {
        sp.age = 0;
        sp.angle = Math.random() * Math.PI * 2;
        sp.radius = 0.04 + Math.random() * 0.16;
        sp.life = 1.3 + Math.random() * 1.1;
      }
      const p = sp.age / sp.life;
      const y = -0.05 + p * (2.05 + boostVal * 0.85);
      const r = sp.radius + Math.sin(time * 2.4 + sp.phase) * 0.09 + p * 0.34;
      const a = sp.angle + sp.swirl * p;
      sPos.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
      sLife.setX(i, p);
    }
    sPos.needsUpdate = true;
    sLife.needsUpdate = true;

    const pulse = 1.0 + Math.sin(time * 2.8) * 0.05 + novaBoost * 0.38 + domainBoost * 0.15;
    coreOrb.scale.setScalar(pulse);
    innerHalo.scale.setScalar(1.55 * (1.0 + Math.sin(time * 2.2) * 0.045 + novaBoost * 0.45));
    innerHaloMat.opacity = Math.min(0.62, 0.34 + novaBoost * 0.22 + domainBoost * 0.08);
    coreLight.intensity = 1.78 + Math.sin(time * 2.8) * 0.24 + novaBoost * 3.4 + domainBoost * 0.95;

    // Living gaze darts, selective camera tracking & random blinking across all ring eyes
    const gazeAmp = 1.0 + novaBoost * 1.3 + domainBoost * 0.8;
    const gazeSpd = 1.0 + novaBoost * 2.0 + domainBoost * 0.8;
    for (let r = 0; r < ringEyeRecords.length; r++) {
      const rec = ringEyeRecords[r];
      if (cameraPos) {
        rec.ringGroup.updateWorldMatrix(true, false);
        _ringInvMat.copy(rec.ringGroup.matrixWorld).invert();
        _ringLocalCam.copy(cameraPos).applyMatrix4(_ringInvMat);
      }
      const ents = rec.entries;
      for (let i = 0; i < ents.length; i++) {
        const e = ents[i];
        let gx = (Math.sin(time * 1.6 * gazeSpd + e.seed * 2.9) * 0.55 + Math.sin(time * 4.4 * gazeSpd + e.seed * 6.3) * 0.45) * 0.22 * Math.min(1.25, gazeAmp);
        let gy = Math.sin(time * 1.2 * gazeSpd + e.seed * 4.7) * 0.14 * Math.min(1.25, gazeAmp);

        if (e.tracksCamera && cameraPos) {
          const dx = _ringLocalCam.x - e.pos.x;
          const dy = _ringLocalCam.y - e.pos.y;
          const dz = _ringLocalCam.z - e.pos.z;
          gx = THREE.MathUtils.clamp(Math.atan2(dx, Math.max(0.4, Math.abs(dz))) * 0.38, -0.22, 0.22);
          gy = THREE.MathUtils.clamp(-Math.atan2(dy, Math.max(0.4, Math.abs(dz))) * 0.32, -0.14, 0.14);
        }

        const period = 3.4 + Math.abs(Math.sin(e.seed * 9.3)) * 3.2;
        const bCycle = (time + e.seed * 1.63) % period;
        const blink = bCycle > period - 0.22 ? Math.max(0.08, 1 - Math.sin(((bCycle - (period - 0.22)) / 0.22) * Math.PI) * 0.94) : 1.0;

        _eyeDummy.position.copy(e.pos);
        _eyeDummy.rotation.copy(e.rot);
        _eyeDummy.rotateY(gx);
        _eyeDummy.rotateX(gy);
        _eyeDummy.scale.set(e.scale, e.scale * blink, e.scale);
        _eyeDummy.updateMatrix();
        _eyeDummy.translateZ(0.004);
        _eyeDummy.updateMatrix();
        rec.ballInst.setMatrixAt(i, _eyeDummy.matrix);
      }
      rec.ballInst.instanceMatrix.needsUpdate = true;
    }
  };

  return {
    group,
    outerRing,
    ringA,
    ringB,
    ringC,
    coreOrb,
    coreLight,
    update,
    geometries,
    materials
  };
}
