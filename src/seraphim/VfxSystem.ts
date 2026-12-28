import * as THREE from 'three';
import { createSculptedFeatherGeometry } from './geometry';
import {
  buildHighPolyNovaAstrolabe,
  buildHighPolySeraphicSpear,
  createSeraphicArsenalGeometries,
  createSeraphicArsenalMaterials
} from './SeraphicArsenal';

export interface VfxSystemHandles {
  group: THREE.Group;
  spawnSparks: (origin: THREE.Vector3, count: number, minSpeed: number, maxSpeed: number) => void;
  spawnFeathers: (origin: THREE.Vector3, count: number, burstSpeed?: number) => void;
  spawnAirRing: (origin: THREE.Vector3, normal?: THREE.Vector3, scaleStart?: number, scaleEnd?: number) => void;
  spawnGaleWave: (origin: THREE.Vector3, forwardDir: THREE.Vector3) => void;
  spawnJudgmentVolley: (anchors: THREE.Vector3[], forwardDir: THREE.Vector3) => void;
  triggerNovaPillar: (origin: THREE.Vector3) => void;
  update: (
    time: number,
    dt: number,
    camera: THREE.Camera,
    wingTips: THREE.Object3D[],
    trailIntensity: number,
    novaBoost: number,
    domainBlend: number
  ) => void;
  dispose: () => void;
}

const TRAIL_SEGMENTS = 20;
const _tmpA = new THREE.Vector3();
const _tmpB = new THREE.Vector3();
const _tmpC = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _zAxis = new THREE.Vector3(0, 0, 1);

class WingTrailRibbon {
  mesh: THREE.Mesh;
  geo: THREE.BufferGeometry;
  mat: THREE.ShaderMaterial;
  history: THREE.Vector3[];
  initialized = false;
  curOpacity = 0;

  constructor(colorA: THREE.Color, colorB: THREE.Color) {
    this.history = Array.from({ length: TRAIL_SEGMENTS }, () => new THREE.Vector3());

    const verts = new Float32Array(TRAIL_SEGMENTS * 2 * 3);
    const uvs = new Float32Array(TRAIL_SEGMENTS * 2 * 2);
    const indices: number[] = [];

    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      const t = i / (TRAIL_SEGMENTS - 1);
      uvs[i * 4 + 0] = t;
      uvs[i * 4 + 1] = 0;
      uvs[i * 4 + 2] = t;
      uvs[i * 4 + 3] = 1;

      if (i < TRAIL_SEGMENTS - 1) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, d, a, d, c);
      }
    }

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.geo.setIndex(indices);

    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uColorA: { value: colorA },
        uColorB: { value: colorB },
        uOpacity: { value: 0.0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform float uOpacity;
        void main() {
          float headFade = smoothstep(0.0, 0.14, vUv.x);
          float tailFade = smoothstep(1.0, 0.12, vUv.x);
          float edge = sin(vUv.y * 3.14159);
          vec3 col = mix(uColorA, uColorB, vUv.x);
          float alpha = headFade * tailFade * edge * uOpacity;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });

    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
  }

  update(worldPos: THREE.Vector3, camPos: THREE.Vector3, dt: number, width: number, targetOpacity: number) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    if (!this.initialized || worldPos.distanceToSquared(this.history[0]) > 9.0) {
      for (let i = 0; i < TRAIL_SEGMENTS; i++) this.history[i].copy(worldPos);
      this.initialized = true;
    }

    // Frame-rate independent silky ribbon follow (identical look on 30Hz, 60Hz, 120Hz!)
    const follow = 1 - Math.exp(-32 * safeDt);
    for (let i = TRAIL_SEGMENTS - 1; i > 0; i--) {
      this.history[i].lerp(this.history[i - 1], follow);
    }
    this.history[0].copy(worldPos);

    this.curOpacity = THREE.MathUtils.lerp(this.curOpacity, targetOpacity, 1 - Math.exp(-10 * safeDt));

    if (this.curOpacity < 0.012) {
      this.mesh.visible = false;
      return;
    }
    this.mesh.visible = true;

    const posAttr = this.geo.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;

    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      const p = this.history[i];
      const next = this.history[Math.min(TRAIL_SEGMENTS - 1, i + 1)];
      const prev = this.history[Math.max(0, i - 1)];
      _tmpA.subVectors(prev, next);
      if (_tmpA.lengthSq() < 1e-6) _tmpA.set(0, 1, 0);
      _tmpA.normalize();

      _tmpB.subVectors(camPos, p).normalize();
      _tmpC.crossVectors(_tmpA, _tmpB);
      if (_tmpC.lengthSq() < 1e-6) _tmpC.set(1, 0, 0);
      _tmpC.normalize();

      const t = i / (TRAIL_SEGMENTS - 1);
      const halfW = width * (1.0 - t * 0.88) * (0.25 + 0.75 * Math.sin(Math.min(1, t * 4) * Math.PI * 0.5));

      const base = i * 6;
      arr[base + 0] = p.x + _tmpC.x * halfW;
      arr[base + 1] = p.y + _tmpC.y * halfW;
      arr[base + 2] = p.z + _tmpC.z * halfW;
      arr[base + 3] = p.x - _tmpC.x * halfW;
      arr[base + 4] = p.y - _tmpC.y * halfW;
      arr[base + 5] = p.z - _tmpC.z * halfW;
    }
    posAttr.needsUpdate = true;
    this.mat.uniforms.uOpacity.value = this.curOpacity;
  }

  dispose() {
    this.geo.dispose();
    this.mat.dispose();
  }
}

/**
 * Real-time Zero-GC Kinetic VFX Engine for Seraphim:
 *  - 4 Frame-Rate Independent World-Space Wingtip Energy Trails
 *  - 44 Pooled Tumbling Radiant Ivory/Gold Shedding Feathers (InstancedMesh)
 *  - Pooled Sonic Wingbeat Air-Pressure Rings
 *  - Solar Nova Vertical Pillar of Light + 12 Radial Sun-Spear Rays
 *  - 16 Pooled Judgment Volley Feather-Lances with smooth scale/fade out
 *  - 120 Pooled Smooth-Fading Golden Sparks (custom point shader) + 180 Ambient Motes
 */
export function createVfxSystem(scene: THREE.Scene, glowTex: THREE.Texture, isDark = false): VfxSystemHandles {
  const group = new THREE.Group();
  scene.add(group);

  // Shared high-poly procedural weapon & spell arsenal (Light Gold or Dark Abyssal Crimson!)
  const arsenalGeos = createSeraphicArsenalGeometries(isDark);
  const arsenalMats = createSeraphicArsenalMaterials(glowTex, isDark);

  // 1. WINGTIP ENERGY TRAILS (Gold for Light, Black-Crimson for Dark)
  const trails = isDark
    ? [
        new WingTrailRibbon(new THREE.Color(1.35, 0.08, 0.1), new THREE.Color(0.25, 0.01, 0.02)),
        new WingTrailRibbon(new THREE.Color(1.35, 0.08, 0.1), new THREE.Color(0.25, 0.01, 0.02)),
        new WingTrailRibbon(new THREE.Color(1.15, 0.04, 0.08), new THREE.Color(0.18, 0.01, 0.02)),
        new WingTrailRibbon(new THREE.Color(1.15, 0.04, 0.08), new THREE.Color(0.18, 0.01, 0.02))
      ]
    : [
        new WingTrailRibbon(new THREE.Color(1.45, 1.32, 0.95), new THREE.Color(1.15, 0.78, 0.25)),
        new WingTrailRibbon(new THREE.Color(1.45, 1.32, 0.95), new THREE.Color(1.15, 0.78, 0.25)),
        new WingTrailRibbon(new THREE.Color(1.55, 1.24, 0.65), new THREE.Color(0.95, 0.56, 0.14)),
        new WingTrailRibbon(new THREE.Color(1.55, 1.24, 0.65), new THREE.Color(0.95, 0.56, 0.14))
      ];
  trails.forEach((tr) => group.add(tr.mesh));

  // 2. POOLED 3D SHEDDING FEATHERS (Ivory for Light, Ash-Charcoal for Dark)
  const featherCount = 72;
  const shedFeatherGeo = createSculptedFeatherGeometry(0.36, 0.115, 0.014, 0.036, 0.03, 8, 4);
  const shedFeatherMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x3b2d30 : 0xe8e4dc,
    roughness: 0.74,
    metalness: 0.0,
    side: THREE.DoubleSide
  });
  const shedFeathers = new THREE.InstancedMesh(shedFeatherGeo, shedFeatherMat, featherCount);
  shedFeathers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  shedFeathers.frustumCulled = false;
  shedFeathers.castShadow = false;
  shedFeathers.receiveShadow = false;
  group.add(shedFeathers);

  const featherState = Array.from({ length: featherCount }, () => ({
    pos: new THREE.Vector3(0, -100, 0),
    vel: new THREE.Vector3(),
    rot: new THREE.Euler(),
    spin: new THREE.Vector3(),
    age: 99,
    life: 3.4,
    scale: 1.0,
    flutterPhase: Math.random() * Math.PI * 2
  }));
  let featherCursor = 0;

  const spawnFeathers = (origin: THREE.Vector3, count: number, burstSpeed = 1.45) => {
    for (let i = 0; i < count; i++) {
      const f = featherState[featherCursor % featherCount];
      featherCursor++;
      f.pos.set(
        origin.x + (Math.random() - 0.5) * 0.95,
        origin.y + (Math.random() - 0.5) * 0.55,
        origin.z + (Math.random() - 0.5) * 0.45
      );
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.25 + Math.random() * burstSpeed;
      f.vel.set(Math.cos(ang) * spd * 0.75, (Math.random() - 0.35) * spd * 0.45, Math.sin(ang) * spd * 0.55);
      f.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      f.spin.set((Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.8, (Math.random() - 0.5) * 1.3);
      f.age = 0;
      f.life = 2.6 + Math.random() * 1.6;
      f.scale = 0.65 + Math.random() * 0.58;
    }
  };

  // 3. POOLED SONIC WINGBEAT AIR-PRESSURE RINGS
  const airRingCount = 6;
  const airRingGeo = new THREE.RingGeometry(0.68, 0.92, 56);
  const airRings = Array.from({ length: airRingCount }, () => {
    const mat = new THREE.MeshBasicMaterial({
      color: isDark ? new THREE.Color(1.55, 0.12, 0.14) : new THREE.Color(1.45, 1.24, 0.78),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(airRingGeo, mat);
    mesh.visible = false;
    group.add(mesh);
    return { mesh, mat, age: 99, life: 0.72, startScale: 0.8, endScale: 5.0 };
  });
  let ringCursor = 0;

  const spawnAirRing = (
    origin: THREE.Vector3,
    normal?: THREE.Vector3,
    scaleStart = 0.9,
    scaleEnd = 5.4
  ) => {
    const r = airRings[ringCursor % airRingCount];
    ringCursor++;
    r.mesh.position.copy(origin);
    if (normal) _tmpA.copy(normal).normalize();
    else _tmpA.set(0, 1, 0);
    r.mesh.quaternion.setFromUnitVectors(_zAxis, _tmpA);
    r.startScale = scaleStart;
    r.endScale = scaleEnd;
    r.age = 0;
    r.life = 0.72;
    r.mesh.visible = true;
  };

  // 4. SOLAR NOVA DIVINE LIGHT PILLAR & RADIAL RAYS
  const pillarGeo = new THREE.CylinderGeometry(1.15, 2.25, 24, 28, 1, true);
  const pillarMat = new THREE.ShaderMaterial({
    uniforms: { uIntensity: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uIntensity;
      uniform float uTime;
      void main() {
        float streak = 0.65 + 0.35 * sin(vUv.x * 37.699 + uTime * 7.0);
        float fade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
        vec3 col = ${isDark ? 'mix(vec3(0.18, 0.01, 0.02), vec3(1.55, 0.12, 0.12), streak)' : 'mix(vec3(1.5, 1.15, 0.45), vec3(1.8, 1.65, 1.25), streak)'};
        gl_FragColor = vec4(col, uIntensity * fade * streak * 0.55);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  const pillarMesh = new THREE.Mesh(pillarGeo, pillarMat);
  pillarMesh.visible = false;
  group.add(pillarMesh);

  const rayCount = 12;
  const sunRayGeo = new THREE.PlaneGeometry(0.28, 7.5);
  sunRayGeo.translate(0, 3.75, 0);
  const sunRayMat = new THREE.MeshBasicMaterial({
    color: isDark ? new THREE.Color(1.65, 0.12, 0.16) : new THREE.Color(1.75, 1.38, 0.65),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const sunRayGroup = new THREE.Group();
  for (let i = 0; i < rayCount; i++) {
    const r = new THREE.Mesh(sunRayGeo, sunRayMat);
    r.rotation.z = (i / rayCount) * Math.PI * 2;
    r.rotation.y = ((i % 3) - 1) * 0.18;
    sunRayGroup.add(r);
  }
  sunRayGroup.visible = false;
  group.add(sunRayGroup);

  // 4b. HIGH-POLY SACRED ASTROLABE NOVA CAGE (3 gyro Torus rings + Fresnel shell + 8 radial relic spears!)
  const astrolabe = buildHighPolyNovaAstrolabe(arsenalGeos, arsenalMats, isDark);
  group.add(astrolabe.group);

  // 4c. HIGH-POLY DUAL CRESCENT GALE WAVES (for Flap Gust [Space]!)
  const galeWavePool = Array.from({ length: 4 }, () => {
    const mat = arsenalMats.crescentMat.clone();
    const mesh = new THREE.Mesh(arsenalGeos.crescentGeo, mat);
    mesh.visible = false;
    group.add(mesh);
    return {
      mesh,
      mat,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      age: 99,
      life: 0.72,
      tilt: 0
    };
  });
  let galeCursor = 0;

  const spawnGaleWave = (origin: THREE.Vector3, forwardDir: THREE.Vector3) => {
    _tmpDir.copy(forwardDir).normalize();
    for (let i = 0; i < 2; i++) {
      const gw = galeWavePool[galeCursor % galeWavePool.length];
      galeCursor++;
      gw.pos.copy(origin).addScaledVector(_tmpDir, i * 0.42);
      gw.pos.y += i === 0 ? 0.15 : -0.18;
      gw.vel.copy(_tmpDir).multiplyScalar(11.8 + i * 2.2);
      gw.tilt = i === 0 ? 0.22 : -0.26;
      gw.age = 0;
      gw.life = 0.74;
      gw.mesh.position.copy(gw.pos);
      gw.mesh.quaternion.setFromUnitVectors(_zAxis, _tmpDir);
      gw.mesh.rotateZ(gw.tilt);
      gw.mesh.scale.setScalar(0.62);
      gw.mesh.visible = true;
    }
  };

  let pillarLife = 0;
  const triggerNovaPillar = (origin: THREE.Vector3) => {
    pillarLife = 1.0;
    pillarMesh.position.set(origin.x, origin.y + 4.5, origin.z);
    sunRayGroup.position.copy(origin);
    astrolabe.group.position.copy(origin);
    astrolabe.group.visible = true;
    pillarMesh.visible = true;
    sunRayGroup.visible = true;
  };

  // 5. JUDGMENT VOLLEY: POOLED HIGH-POLY SERAPHIC RELIC SPEARS (fluted blade, winged guard, double-helix!)
  const lanceCount = 20;
  const lanceMeshes = Array.from({ length: lanceCount }, () => {
    const built = buildHighPolySeraphicSpear(arsenalGeos, arsenalMats, isDark ? 0.92 : 0.88);
    built.group.visible = false;
    group.add(built.group);
    return {
      mesh: built.group,
      spinParts: built.spinParts,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      age: 99,
      life: 1.32,
      delay: 0,
      baseScale: isDark ? 0.92 : 0.88
    };
  });
  let lanceCursor = 0;

  const spawnJudgmentVolley = (anchors: THREE.Vector3[], forwardDir: THREE.Vector3) => {
    _tmpDir.copy(forwardDir).normalize();
    for (let i = 0; i < 10; i++) {
      const l = lanceMeshes[lanceCursor % lanceCount];
      lanceCursor++;
      l.pos.copy(anchors[i % anchors.length]);

      const spreadX = ((i / 9) - 0.5) * 0.72;
      const spreadY = Math.sin((i / 9) * Math.PI) * 0.28 - 0.08;
      _tmpB.set(spreadX, spreadY, 0);
      l.vel.copy(_tmpDir).add(_tmpB).normalize().multiplyScalar(13.5 + (i % 3) * 2.1);
      l.mesh.position.copy(l.pos);
      l.mesh.quaternion.setFromUnitVectors(_zAxis, _tmpA.copy(l.vel).normalize());
      l.age = 0;
      l.delay = i * 0.042;
      l.life = 1.28;
      l.mesh.visible = false;
    }
  };

  // 6. POOLED GOLDEN SPARKS (custom alpha-fading Points shader — zero abrupt pop-out!)
  const sparkCount = 120;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkAlpha = new Float32Array(sparkCount);
  const sparkState = Array.from({ length: sparkCount }, () => ({
    pos: new THREE.Vector3(0, -100, 0),
    vel: new THREE.Vector3(),
    age: 99,
    life: 0.8
  }));
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('aAlpha', new THREE.BufferAttribute(sparkAlpha, 1));
  const sparkMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: glowTex }
    },
    vertexShader: `
      attribute float aAlpha;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp((105.0 * (0.45 + 0.55 * aAlpha)) / max(1.0, -mvPos.z), 0.0, 16.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float circle = smoothstep(0.5, 0.06, d);
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float a = tex.a * circle * vAlpha;
        if (a < 0.01) discard;
        vec3 col = ${isDark ? 'mix(vec3(0.25, 0.01, 0.02), vec3(1.65, 0.14, 0.12), vAlpha)' : 'mix(vec3(1.5, 1.0, 0.35), vec3(1.9, 1.68, 1.15), vAlpha)'};
        gl_FragColor = vec4(col, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  group.add(sparkPoints);

  let sparkCursor = 0;
  const spawnSparks = (origin: THREE.Vector3, count: number, minSpeed: number, maxSpeed: number) => {
    for (let i = 0; i < count; i++) {
      const s = sparkState[sparkCursor % sparkCount];
      sparkCursor++;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = minSpeed + Math.random() * (maxSpeed - minSpeed);
      s.pos.copy(origin);
      s.vel.set(
        Math.sin(phi) * Math.cos(theta) * spd,
        Math.cos(phi) * spd * 0.85,
        Math.sin(phi) * Math.sin(theta) * spd
      );
      s.age = 0;
      s.life = 0.58 + Math.random() * 0.68;
    }
  };

  // Ambient floating heavenly dust motes
  const moteCount = 180;
  const motePos = new Float32Array(moteCount * 3);
  const moteData = Array.from({ length: moteCount }, () => ({
    x: (Math.random() - 0.5) * 20,
    y: -0.5 + Math.random() * 8.5,
    z: (Math.random() - 0.5) * 18,
    speed: 0.14 + Math.random() * 0.32,
    phase: Math.random() * Math.PI * 2,
    sway: 0.25 + Math.random() * 0.52
  }));
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    map: glowTex,
    color: isDark ? new THREE.Color(1.35, 0.12, 0.14) : new THREE.Color(1.24, 1.08, 0.72),
    size: 0.14,
    transparent: true,
    opacity: 0.68,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  motePoints.frustumCulled = false;
  motePoints.visible = false;
  group.add(motePoints);

  const update = (
    time: number,
    dt: number,
    camera: THREE.Camera,
    wingTips: THREE.Object3D[],
    trailIntensity: number,
    novaBoost: number,
    domainBlend: number
  ) => {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    // 1. Update wingtip golden energy ribbon trails in world space (dt-independent, zero haze at idle!)
    const targetTrailAlpha = trailIntensity > 0.04 ? Math.min(0.45, trailIntensity * 0.35 + novaBoost * 0.38) : 0.0;
    const trailWidth = 0.09 + trailIntensity * 0.14 + novaBoost * 0.12;
    for (let i = 0; i < trails.length && i < wingTips.length; i++) {
      wingTips[i].getWorldPosition(_tmpA);
      trails[i].update(_tmpA, camera.position, safeDt, trailWidth, targetTrailAlpha);
    }

    // 2. Update gracefully drifting & fluttering falling ivory feathers
    for (let i = 0; i < featherCount; i++) {
      const f = featherState[i];
      if (f.age < f.life) {
        f.age += safeDt;
        const lifeT = f.age / f.life;
        // Soft gravity + buoyant side-to-side leaf-like pendulum flutter
        f.vel.y -= 1.05 * safeDt;
        f.vel.x += Math.sin(time * 2.4 + f.flutterPhase) * 1.35 * safeDt;
        f.vel.z += Math.cos(time * 1.9 + f.flutterPhase * 1.3) * 0.85 * safeDt;
        // Heavy air drag so feathers float softly downward instead of plummeting
        f.vel.multiplyScalar(Math.pow(0.18, safeDt));
        if (f.vel.y < -0.95) f.vel.y = -0.95;
        f.pos.addScaledVector(f.vel, safeDt);
        // Stop gently on the studio floor plane
        if (f.pos.y < -0.22) {
          f.pos.y = -0.22;
          f.vel.multiplyScalar(0.3);
        }
        const sway = Math.sin(time * 3.1 + f.flutterPhase) * 0.85;
        f.rot.x += f.spin.x * safeDt * 0.7;
        f.rot.y += f.spin.y * safeDt * 0.8;
        f.rot.z += (f.spin.z + sway) * safeDt * 0.7;

        const shrink = lifeT > 0.74 ? (1 - lifeT) / 0.26 : 1.0;
        _dummy.position.copy(f.pos);
        _dummy.rotation.copy(f.rot);
        _dummy.scale.setScalar(Math.max(0.001, f.scale * shrink));
        _dummy.updateMatrix();
        shedFeathers.setMatrixAt(i, _dummy.matrix);
      } else {
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        shedFeathers.setMatrixAt(i, _dummy.matrix);
      }
    }
    shedFeathers.instanceMatrix.needsUpdate = true;

    // 3. Update wingbeat sonic air-pressure rings
    for (let i = 0; i < airRings.length; i++) {
      const r = airRings[i];
      if (r.age < r.life) {
        r.age += safeDt;
        const p = r.age / r.life;
        const easeOut = 1 - Math.pow(1 - p, 2.2);
        r.mesh.scale.setScalar(THREE.MathUtils.lerp(r.startScale, r.endScale, easeOut));
        r.mat.opacity = (1 - p) * (1 - p) * 0.56;
        r.mesh.visible = true;
      } else {
        r.mesh.visible = false;
      }
    }

    // 4. Update Solar/Void Nova divine vertical pillar, radial rays & HIGH-POLY Astrolabe cage
    if (pillarLife > 0) {
      pillarLife = Math.max(0, pillarLife - safeDt * 0.95);
      const prog = 1 - pillarLife;
      const sx = 0.6 + Math.sin(prog * Math.PI) * 1.2;
      pillarMesh.scale.set(sx, 1, sx);
      pillarMat.uniforms.uIntensity.value = Math.sin(pillarLife * Math.PI * 0.92);
      pillarMat.uniforms.uTime.value = time;

      sunRayGroup.scale.setScalar(0.55 + prog * 1.45);
      sunRayGroup.rotation.z = time * 0.5;
      sunRayMat.opacity = pillarLife * 0.72;
      pillarMesh.visible = true;
      sunRayGroup.visible = true;

      // Animate gyro-spinning beveled Torus rings + Fresnel pulsing shell + 8 radial relic spears!
      astrolabe.group.visible = true;
      const astroScale = 0.55 + Math.pow(prog, 0.65) * 1.85;
      astrolabe.group.scale.setScalar(astroScale);
      astrolabe.rings[0].rotation.x += safeDt * 3.8;
      astrolabe.rings[0].rotation.y += safeDt * 2.1;
      astrolabe.rings[1].rotation.y -= safeDt * 3.2;
      astrolabe.rings[1].rotation.z += safeDt * 1.9;
      astrolabe.rings[2].rotation.x -= safeDt * 2.4;
      astrolabe.rings[2].rotation.z -= safeDt * 2.8;
      astrolabe.spearCrown.rotation.y += safeDt * 2.6;
      astrolabe.shell.scale.setScalar(1.0 + prog * 1.4);
      arsenalMats.novaShellMat.uniforms.uTime.value = time;
      arsenalMats.novaShellMat.uniforms.uOpacity.value = Math.sin(pillarLife * Math.PI) * 0.92;
      arsenalMats.bladeMat.opacity = Math.max(0.25, Math.min(0.96, pillarLife * 1.6));
    } else {
      pillarMesh.visible = false;
      sunRayGroup.visible = false;
      astrolabe.group.visible = false;
      arsenalMats.novaShellMat.uniforms.uOpacity.value = 0;
      arsenalMats.bladeMat.opacity = 0.96;
    }

    // 4b. Update high-poly dual Crescent Gale Waves
    for (let i = 0; i < galeWavePool.length; i++) {
      const gw = galeWavePool[i];
      if (gw.age < gw.life) {
        gw.age += safeDt;
        const p = Math.min(1, gw.age / gw.life);
        gw.pos.addScaledVector(gw.vel, safeDt);
        gw.mesh.position.copy(gw.pos);
        gw.mesh.scale.setScalar(0.65 + p * 1.45);
        gw.mat.uniforms.uTime.value = time;
        gw.mat.uniforms.uOpacity.value = Math.sin(p * Math.PI) * 0.98;
        gw.mesh.visible = true;
      } else {
        gw.mesh.visible = false;
      }
    }

    // 5. Update Judgment Volley High-Poly Seraphic Relic Spears (spinning helix, mini-halo & gem!)
    for (let i = 0; i < lanceMeshes.length; i++) {
      const l = lanceMeshes[i];
      if (l.age < l.life) {
        l.age += safeDt;
        if (l.age < l.delay) {
          l.mesh.visible = false;
          continue;
        }
        l.mesh.visible = true;
        l.pos.addScaledVector(l.vel, safeDt);
        l.mesh.position.copy(l.pos);
        // Spin mini-halo, double-helix filaments, and core crystal gem around shaft Z axis!
        l.spinParts[0].rotation.z += safeDt * 12.0;
        l.spinParts[1].rotation.z -= safeDt * 8.0;
        l.spinParts[2].rotation.z -= safeDt * 8.0;
        l.spinParts[3].rotation.y += safeDt * 6.5;
        const relT = (l.age - l.delay) / Math.max(0.1, l.life - l.delay);
        const popIn = Math.min(1, relT * 7.5);
        const shrinkOut = relT > 0.72 ? (1 - relT) / 0.28 : 1.0;
        l.mesh.scale.setScalar(Math.max(0.01, l.baseScale * popIn * shrinkOut * (1.0 + relT * 0.12)));
      } else {
        l.mesh.visible = false;
      }
    }

    // 6. Update pooled smooth-fading golden sparks
    const spArr = sparkGeo.attributes.position.array as Float32Array;
    const alArr = sparkGeo.attributes.aAlpha.array as Float32Array;
    for (let i = 0; i < sparkCount; i++) {
      const s = sparkState[i];
      if (s.age < s.life) {
        s.age += safeDt;
        const lifeT = s.age / s.life;
        s.vel.y += 0.4 * safeDt;
        s.vel.multiplyScalar(Math.pow(0.28, safeDt));
        s.pos.addScaledVector(s.vel, safeDt);
        spArr[i * 3] = s.pos.x;
        spArr[i * 3 + 1] = s.pos.y;
        spArr[i * 3 + 2] = s.pos.z;
        alArr[i] = Math.max(0, 1 - lifeT * lifeT);
      } else {
        alArr[i] = 0;
        spArr[i * 3 + 1] = -100;
      }
    }
    sparkGeo.attributes.position.needsUpdate = true;
    sparkGeo.attributes.aAlpha.needsUpdate = true;

    // 7. Update ambient rising heavenly gold motes
    const mArr = moteGeo.attributes.position.array as Float32Array;
    const speedLift = 1.0 + novaBoost * 2.4 + domainBlend * 1.35;
    for (let i = 0; i < moteCount; i++) {
      const m = moteData[i];
      m.y += m.speed * speedLift * safeDt;
      if (m.y > 8.5) m.y = -0.5;
      mArr[i * 3] = m.x + Math.sin(time * 0.58 + m.phase) * m.sway;
      mArr[i * 3 + 1] = m.y;
      mArr[i * 3 + 2] = m.z + Math.cos(time * 0.48 + m.phase) * m.sway;
    }
    moteGeo.attributes.position.needsUpdate = true;
    moteMat.opacity = 0.62 + novaBoost * 0.25 + domainBlend * 0.14;
  };

  const dispose = () => {
    scene.remove(group);
    trails.forEach((tr) => tr.dispose());
    [shedFeatherGeo, airRingGeo, pillarGeo, sunRayGeo, sparkGeo, moteGeo].forEach((g) => g.dispose());
    [
      shedFeatherMat,
      pillarMat,
      sunRayMat,
      sparkMat,
      moteMat,
      ...airRings.map((r) => r.mat),
      ...galeWavePool.map((gw) => gw.mat)
    ].forEach((m) => m.dispose());
    arsenalGeos.dispose();
    arsenalMats.dispose();
  };

  return {
    group,
    spawnSparks,
    spawnFeathers,
    spawnAirRing,
    spawnGaleWave,
    spawnJudgmentVolley,
    triggerNovaPillar,
    update,
    dispose
  };
}
