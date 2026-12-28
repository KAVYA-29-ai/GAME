import * as THREE from 'three';
import { createCloudPuffTexture } from './textures';

export interface DivineBackdropHandles {
  group: THREE.Group;
  update: (
    time: number,
    dt: number,
    camera: THREE.Camera,
    novaBoost: number,
    domainBlend: number,
    seraphPos: THREE.Vector3
  ) => void;
  dispose: () => void;
}

/**
 * Balanced Divine Celestial Backdrop (ACES 0.75 safe — NO blinding sun blob, NO white haze,
 * NO floor circle/grid/swirls):
 *  - Deep twilight indigo zenith -> slate celestial mid-sky -> warm antique champagne-amber horizon
 *  - Subtle distant golden crepuscular rays framing the Seraphim
 *  - Two colossal dark-gold sanctuary arches deep in the background
 *  - Moody gold-rimmed clouds framing the lower horizon
 */
export function createDivineBackdrop(scene: THREE.Scene): DivineBackdropHandles {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  // 1. DEEP BALANCED CELESTIAL SKY DOME
  const skyGeo = new THREE.SphereGeometry(56, 36, 24);
  geometries.push(skyGeo);

  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uNova: { value: 0 },
      uDomain: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.22, 0.24, -0.94).normalize() }
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldDir;
      uniform float uTime;
      uniform float uNova;
      uniform float uDomain;
      uniform vec3 uSunDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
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

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);

        // Lighter warm soft grey studio-divine palette (zero fog, zero white haze)
        vec3 abyssCol   = vec3(0.26, 0.25, 0.24);
        vec3 horizonCol = vec3(0.56, 0.53, 0.49);
        vec3 midSkyCol  = vec3(0.42, 0.41, 0.40);
        vec3 zenithCol  = vec3(0.28, 0.27, 0.27);

        vec3 col = mix(abyssCol, horizonCol, smoothstep(0.30, 0.50, h));
        col = mix(col, midSkyCol, smoothstep(0.48, 0.72, h));
        col = mix(col, zenithCol, smoothstep(0.70, 0.96, h));

        col = mix(col, col * vec3(0.84, 0.78, 0.70), uDomain * 0.4);

        // Gentle soft warm-white light behind the core (NO blinding white blob)
        float sunDot = max(0.0, dot(d, normalize(uSunDir)));
        float sunHalo = pow(sunDot, 4.5) * 0.16 + pow(sunDot, 18.0) * 0.12;
        col += vec3(0.95, 0.91, 0.84) * sunHalo * (1.0 + uNova * 0.45);

        // Faint celestial cloud veil texture so the warm grey breathes subtly
        vec2 skyUv = vec2(atan(d.x, d.z) * 2.1, d.y * 3.8);
        float veil = noise(skyUv + vec2(uTime * 0.015, 0.0));
        float veilBand = smoothstep(0.38, 0.56, h) * smoothstep(0.84, 0.52, h);
        col += vec3(0.78, 0.74, 0.68) * smoothstep(0.52, 0.90, veil) * veilBand * 0.06;

        // Subtle round sacred starlight twinkle high in the zenith
        if (d.y > 0.18) {
          vec2 stUv = skyUv * 38.0;
          vec2 st = floor(stUv);
          vec2 sf = fract(stUv) - 0.5;
          float r = hash21(st);
          if (r > 0.985) {
            float dotDist = length(sf);
            float roundStar = smoothstep(0.24, 0.04, dotDist);
            float twinkle = 0.45 + 0.55 * sin(uTime * (1.8 + r * 3.2) + r * 62.0);
            col += vec3(0.95, 0.88, 0.72) * roundStar * twinkle * smoothstep(0.18, 0.60, d.y) * 0.48;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false
  });
  materials.push(skyMat);
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // 2. SUBTLE WARM CREPUSCULAR GOD RAYS (restrained alpha so zero white haze!)
  const rayGroup = new THREE.Group();
  rayGroup.position.set(-2.0, 8.2, -13.0);
  const rayGeo = new THREE.PlaneGeometry(3.6, 26);
  geometries.push(rayGeo);

  const rayMats: THREE.ShaderMaterial[] = [];
  const rayMeshes: { mesh: THREE.Mesh; baseRotZ: number; phase: number; speed: number }[] = [];

  for (let i = 0; i < 6; i++) {
    const rm = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPhase: { value: i * 1.13 },
        uBoost: { value: 0 }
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
        uniform float uTime;
        uniform float uPhase;
        uniform float uBoost;
        void main() {
          float edge = pow(max(sin(vUv.x * 3.14159), 0.0), 2.1);
          float vert = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.28, vUv.y);
          float shimmer = 0.75 + 0.25 * sin(uTime * 0.55 + uPhase + vUv.y * 2.0);
          float alpha = edge * vert * shimmer * (0.032 + uBoost * 0.035);
          vec3 col = mix(vec3(0.92, 0.84, 0.68), vec3(0.98, 0.95, 0.88), vUv.y);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    rayMats.push(rm);
    materials.push(rm);

    const mesh = new THREE.Mesh(rayGeo, rm);
    const spread = (i - 2.5) / 2.5;
    const baseRotZ = spread * 0.52;
    mesh.position.set(spread * 8.2, -2.0 + Math.abs(spread) * 1.2, (i % 2) * -2.2);
    mesh.rotation.z = baseRotZ;
    mesh.scale.set(0.95 + (i % 2) * 0.35, 1.0 + (i % 3) * 0.14, 1);
    rayGroup.add(mesh);
    rayMeshes.push({ mesh, baseRotZ, phase: i * 0.85, speed: 0.24 + (i % 3) * 0.06 });
  }
  group.add(rayGroup);

  // 3. DISTANT COLOSSAL ANTIQUE-GOLD CELESTIAL ARCHES
  const archGroup = new THREE.Group();
  const archGeoA = new THREE.TorusGeometry(13.8, 0.08, 12, 96, Math.PI * 1.15);
  const archGeoB = new THREE.TorusGeometry(18.5, 0.095, 12, 96, Math.PI * 1.05);
  geometries.push(archGeoA, archGeoB);

  const archMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.72, 0.52, 0.24),
    transparent: true,
    opacity: 0.18,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  materials.push(archMat);

  const archA = new THREE.Mesh(archGeoA, archMat);
  archA.position.set(0, 1.6, -16);
  archA.rotation.z = -0.24;
  archA.rotation.y = 0.08;
  archGroup.add(archA);

  const archB = new THREE.Mesh(archGeoB, archMat);
  archB.position.set(0, 0.4, -23);
  archB.rotation.z = 0.18;
  archB.rotation.y = -0.14;
  archGroup.add(archB);
  group.add(archGroup);

  // 4. MOODY GOLD-RIMMED CLOUDS FRAMING THE LOWER HORIZON (no floor circle/grid/swirls!)
  const cloudTex = createCloudPuffTexture();
  textures.push(cloudTex);
  const cloudGeo = new THREE.PlaneGeometry(12.2, 6.4);
  geometries.push(cloudGeo);

  const cloudData: {
    mesh: THREE.Mesh;
    baseAngle: number;
    radius: number;
    baseY: number;
    speed: number;
    bobPhase: number;
  }[] = [];

  const cloudCount = 18;
  for (let i = 0; i < cloudCount; i++) {
    const ring = i < 9 ? 0 : 1;
    const baseAngle = (i / 9) * Math.PI * 2 + ring * 0.34;
    const radius = ring === 0 ? 11.8 + (i % 3) * 2.2 : 18.8 + (i % 4) * 2.4;
    const baseY = ring === 0 ? -2.35 - (i % 2) * 0.65 : -1.55 + (i % 3) * 0.95;
    const tint = ring === 0 ? 0xaba59e : 0x8d8882;

    const cm = new THREE.MeshBasicMaterial({
      map: cloudTex,
      color: tint,
      transparent: true,
      opacity: ring === 0 ? 0.24 : 0.16,
      depthWrite: false
    });
    materials.push(cm);

    const mesh = new THREE.Mesh(cloudGeo, cm);
    const sc = ring === 0 ? 1.18 + (i % 3) * 0.34 : 1.85 + (i % 3) * 0.42;
    mesh.scale.set(sc * 1.4, sc, 1);
    mesh.position.set(Math.cos(baseAngle) * radius, baseY, Math.sin(baseAngle) * radius);
    group.add(mesh);

    cloudData.push({
      mesh,
      baseAngle,
      radius,
      baseY,
      speed: (ring === 0 ? 0.012 : 0.008) * (i % 2 === 0 ? 1 : -0.7),
      bobPhase: i * 1.17
    });
  }

  scene.add(group);

  const update = (
    time: number,
    _dt: number,
    camera: THREE.Camera,
    novaBoost: number,
    domainBlend: number,
    _seraphPos: THREE.Vector3
  ) => {
    skyMat.uniforms.uTime.value = time;
    skyMat.uniforms.uNova.value = novaBoost;
    skyMat.uniforms.uDomain.value = domainBlend;

    for (let i = 0; i < rayMeshes.length; i++) {
      const r = rayMeshes[i];
      r.mesh.rotation.z = r.baseRotZ + Math.sin(time * r.speed + r.phase) * 0.04;
      rayMats[i].uniforms.uTime.value = time;
      rayMats[i].uniforms.uBoost.value = novaBoost + domainBlend * 0.3;
    }

    archA.rotation.z = -0.24 + Math.sin(time * 0.09) * 0.045;
    archB.rotation.z = 0.18 - Math.sin(time * 0.07) * 0.04;
    archMat.opacity = 0.18 + novaBoost * 0.18 + domainBlend * 0.12;

    for (let i = 0; i < cloudData.length; i++) {
      const c = cloudData[i];
      const a = c.baseAngle + time * c.speed;
      c.mesh.position.x = Math.cos(a) * c.radius;
      c.mesh.position.z = Math.sin(a) * c.radius;
      c.mesh.position.y = c.baseY + Math.sin(time * 0.38 + c.bobPhase) * 0.16;
      c.mesh.lookAt(camera.position.x, c.mesh.position.y + 0.6, camera.position.z);
    }
  };

  const dispose = () => {
    scene.remove(group);
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return { group, update, dispose };
}
