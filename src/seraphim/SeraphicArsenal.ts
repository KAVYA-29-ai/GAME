import * as THREE from 'three';

/**
 * Shared High-Poly Procedural 3D Arsenal for Light Seraphim & Dark Seraphim.
 * Used identically in both Showcase View (VfxSystem/SeraphimScene) and Fight Arena!
 * - High-poly Relic Spear (beveled winged crossguard, fluted diamond blade, double-helix energy shaft, core gem, pommel halo)
 * - High-poly Gale Crescent Wave (3D curved swept feather-blade + scrolling GLSL shader)
 * - High-poly Astrolabe Nova Rig (3 gyro-spinning beveled Torus rings with cardinal studs, 12 radial relic blades, Fresnel energy shell)
 */

export interface SeraphicArsenalSharedGeos {
  bladeGeo: THREE.BufferGeometry;
  bladeInnerGeo: THREE.BufferGeometry;
  guardGeo: THREE.BufferGeometry;
  shaftGeo: THREE.BufferGeometry;
  helixGeoA: THREE.BufferGeometry;
  helixGeoB: THREE.BufferGeometry;
  coreGemGeo: THREE.BufferGeometry;
  pommelGeo: THREE.BufferGeometry;
  miniHaloGeo: THREE.BufferGeometry;
  crescentGeo: THREE.BufferGeometry;
  novaRingGeoA: THREE.BufferGeometry;
  novaRingGeoB: THREE.BufferGeometry;
  novaRingGeoC: THREE.BufferGeometry;
  novaStudGeo: THREE.BufferGeometry;
  novaShellGeo: THREE.BufferGeometry;
  dispose: () => void;
}

/**
 * Fluted double-edged diamond/leaf cathedral lance blade pointing along +Z.
 */
function createFlutedLanceBladeGeometry(length = 1.55, maxHalfWidth = 0.145, maxThick = 0.055): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(maxHalfWidth * 0.92, length * 0.14, maxHalfWidth, length * 0.3);
  shape.bezierCurveTo(
    maxHalfWidth * 0.85,
    length * 0.56,
    maxHalfWidth * 0.32,
    length * 0.82,
    0,
    length
  );
  shape.bezierCurveTo(
    -maxHalfWidth * 0.32,
    length * 0.82,
    -maxHalfWidth * 0.85,
    length * 0.56,
    -maxHalfWidth,
    length * 0.3
  );
  shape.quadraticCurveTo(-maxHalfWidth * 0.92, length * 0.14, 0, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: maxThick,
    bevelEnabled: true,
    bevelThickness: maxThick * 0.65,
    bevelSize: maxHalfWidth * 0.14,
    bevelSegments: 3,
    curveSegments: 18
  });

  // Center thickness & rotate so blade points cleanly along +Z (flat wide face on X, sharp ridge on Y)
  geo.translate(0, 0, -maxThick * 0.5);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Ornate swept angelic/demonic winged crossguard.
 */
function createWingedGuardGeometry(isDark: boolean): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const w = isDark ? 0.38 : 0.34;
  const h = isDark ? 0.24 : 0.2;
  s.moveTo(0, -h * 0.55);
  s.quadraticCurveTo(w * 0.45, -h * 0.4, w * 0.72, -h * 0.1);
  // Swept upper barb
  s.quadraticCurveTo(w * 1.08, h * 0.28, w * (isDark ? 1.18 : 1.02), h * (isDark ? 0.95 : 0.78));
  s.quadraticCurveTo(w * 0.58, h * 0.42, w * 0.32, h * 0.25);
  s.lineTo(0, h * 0.55);
  // Mirror left wing
  s.lineTo(-w * 0.32, h * 0.25);
  s.quadraticCurveTo(-w * 0.58, h * 0.42, -w * (isDark ? 1.18 : 1.02), h * (isDark ? 0.95 : 0.78));
  s.quadraticCurveTo(-w * 1.08, h * 0.28, -w * 0.72, -h * 0.1);
  s.quadraticCurveTo(-w * 0.45, -h * 0.4, 0, -h * 0.55);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.02,
    bevelSegments: 3,
    curveSegments: 14
  });
  geo.translate(0, 0, -0.03);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helical energy filament wrapping around the spear shaft along Z (-0.98 to +0.05).
 */
function createHelixTubeGeometry(phaseOffset: number): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  const segs = 34;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = -0.96 + t * 1.02;
    const rad = 0.048 + Math.sin(t * Math.PI) * 0.028;
    const ang = t * Math.PI * 5.2 + phaseOffset;
    pts.push(new THREE.Vector3(Math.cos(ang) * rad, Math.sin(ang) * rad, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 36, 0.011, 8, false);
}

/**
 * Sculpted swept crescent gale blade geometry for Flap Gust [Space].
 */
function createCrescentWaveGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-2.15, -0.25);
  s.quadraticCurveTo(0, 1.38, 2.15, -0.25);
  s.quadraticCurveTo(0, 0.62, -2.15, -0.25);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
    curveSegments: 28
  });
  geo.translate(0, 0, -0.045);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function createSeraphicArsenalGeometries(isDark = false): SeraphicArsenalSharedGeos {
  const bladeGeo = createFlutedLanceBladeGeometry(1.58, isDark ? 0.165 : 0.145, 0.048);
  const bladeInnerGeo = createFlutedLanceBladeGeometry(1.24, 0.072, 0.056);
  const guardGeo = createWingedGuardGeometry(isDark);
  const shaftGeo = new THREE.CylinderGeometry(0.026, 0.016, 1.12, 16, 1);
  shaftGeo.rotateX(Math.PI / 2);
  shaftGeo.translate(0, 0, -0.56);

  const helixGeoA = createHelixTubeGeometry(0);
  const helixGeoB = createHelixTubeGeometry(Math.PI);
  const coreGemGeo = new THREE.OctahedronGeometry(0.088, 2);
  const pommelGeo = new THREE.OctahedronGeometry(0.078, 1);
  pommelGeo.scale(0.85, 0.85, 1.9);
  pommelGeo.translate(0, 0, -1.16);

  const miniHaloGeo = new THREE.TorusGeometry(0.24, 0.014, 12, 42);
  miniHaloGeo.translate(0, 0, -0.18);

  const crescentGeo = createCrescentWaveGeometry();

  const novaRingGeoA = new THREE.TorusGeometry(1.65, 0.042, 18, 72);
  const novaRingGeoB = new THREE.TorusGeometry(2.15, 0.036, 18, 72);
  const novaRingGeoC = new THREE.TorusGeometry(2.68, 0.03, 18, 72);
  const novaStudGeo = new THREE.OctahedronGeometry(0.11, 1);
  const novaShellGeo = new THREE.IcosahedronGeometry(1.0, 4);

  const allGeos = [
    bladeGeo,
    bladeInnerGeo,
    guardGeo,
    shaftGeo,
    helixGeoA,
    helixGeoB,
    coreGemGeo,
    pommelGeo,
    miniHaloGeo,
    crescentGeo,
    novaRingGeoA,
    novaRingGeoB,
    novaRingGeoC,
    novaStudGeo,
    novaShellGeo
  ];

  return {
    bladeGeo,
    bladeInnerGeo,
    guardGeo,
    shaftGeo,
    helixGeoA,
    helixGeoB,
    coreGemGeo,
    pommelGeo,
    miniHaloGeo,
    crescentGeo,
    novaRingGeoA,
    novaRingGeoB,
    novaRingGeoC,
    novaStudGeo,
    novaShellGeo,
    dispose: () => {
      allGeos.forEach((g) => g.dispose());
    }
  };
}

export interface SeraphicArsenalMaterials {
  metalMat: THREE.MeshStandardMaterial;
  bladeMat: THREE.MeshStandardMaterial;
  coreMat: THREE.MeshBasicMaterial;
  helixMat: THREE.MeshBasicMaterial;
  glowSpriteMat: THREE.SpriteMaterial;
  crescentMat: THREE.ShaderMaterial;
  novaShellMat: THREE.ShaderMaterial;
  dispose: () => void;
}

export function createSeraphicArsenalMaterials(
  glowTex: THREE.Texture,
  isDark = false
): SeraphicArsenalMaterials {
  const metalMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0x2c2024 : 0xe4be4b,
    metalness: isDark ? 0.88 : 0.96,
    roughness: isDark ? 0.34 : 0.22,
    emissive: new THREE.Color(isDark ? 0x280408 : 0x422b00),
    emissiveIntensity: 0.55
  });

  const bladeMat = new THREE.MeshStandardMaterial({
    color: isDark ? 0xff2c34 : 0xfff3c8,
    emissive: new THREE.Color(isDark ? 0xff1420 : 0xffd15c),
    emissiveIntensity: isDark ? 1.5 : 1.35,
    metalness: 0.32,
    roughness: 0.14,
    transparent: true,
    opacity: 0.96
  });

  const coreMat = new THREE.MeshBasicMaterial({
    color: isDark ? new THREE.Color(2.0, 0.24, 0.28) : new THREE.Color(1.9, 1.72, 1.2),
    transparent: true,
    opacity: 0.98
  });

  const helixMat = new THREE.MeshBasicMaterial({
    color: isDark ? new THREE.Color(1.75, 0.14, 0.24) : new THREE.Color(1.75, 1.3, 0.45),
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const glowSpriteMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: isDark ? new THREE.Color(1.65, 0.1, 0.16) : new THREE.Color(1.65, 1.28, 0.52),
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const crescentMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColorA: { value: new THREE.Color(isDark ? 0x9b0d1f : 0xffc84e) },
      uColorB: { value: new THREE.Color(isDark ? 0xff4252 : 0xfff8dc) }
    },
    vertexShader: `
      varying vec3 vPos;
      varying vec3 vNorm;
      void main() {
        vPos = position;
        vNorm = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec3 vPos;
      varying vec3 vNorm;
      void main() {
        float edge = clamp(1.0 - abs(vPos.x) / 2.2, 0.0, 1.0);
        float rib = 0.65 + 0.35 * sin(vPos.x * 9.0 - uTime * 18.0 + vPos.z * 6.0);
        float tip = smoothstep(-0.35, 1.15, vPos.z);
        vec3 col = mix(uColorA, uColorB, tip * 0.72 + rib * 0.28) * (1.25 + tip * 0.55);
        float alpha = pow(edge, 0.62) * (0.45 + tip * 0.55) * rib * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `
  });

  const novaShellMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColorA: { value: new THREE.Color(isDark ? 0xb50c1e : 0xffbe3a) },
      uColorB: { value: new THREE.Color(isDark ? 0xff3b52 : 0xfff5c8) }
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vObjPos;
      void main() {
        vObjPos = position;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vObjPos;
      void main() {
        float fres = pow(1.0 - max(dot(normalize(vNormal), normalize(vViewPos)), 0.0), 2.35);
        float band = 0.5 + 0.5 * sin(vObjPos.y * 12.0 - uTime * 9.0 + atan(vObjPos.z, vObjPos.x) * 4.0);
        float alpha = (fres * 0.92 + band * fres * 0.45) * uOpacity;
        if (alpha < 0.01) discard;
        vec3 col = mix(uColorA, uColorB, fres * 0.7 + band * 0.3) * 1.4;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
      }
    `
  });

  return {
    metalMat,
    bladeMat,
    coreMat,
    helixMat,
    glowSpriteMat,
    crescentMat,
    novaShellMat,
    dispose: () => {
      metalMat.dispose();
      bladeMat.dispose();
      coreMat.dispose();
      helixMat.dispose();
      glowSpriteMat.dispose();
      crescentMat.dispose();
      novaShellMat.dispose();
    }
  };
}

/**
 * Instantiates one high-poly Seraphic Relic Spear pointing along +Z.
 * Contains: fluted crystal blade + glowing inner core blade + winged crossguard
 *           + spinning core gem + double-helix energy filaments + tapered shaft
 *           + pommel crystal + miniature spinning halo + radial glow sprite!
 */
export function buildHighPolySeraphicSpear(
  geos: SeraphicArsenalSharedGeos,
  mats: SeraphicArsenalMaterials,
  scale = 1.0
): { group: THREE.Group; spinParts: THREE.Object3D[] } {
  const group = new THREE.Group();
  const blade = new THREE.Mesh(geos.bladeGeo, mats.bladeMat);
  const innerBlade = new THREE.Mesh(geos.bladeInnerGeo, mats.coreMat);
  const guard = new THREE.Mesh(geos.guardGeo, mats.metalMat);
  const shaft = new THREE.Mesh(geos.shaftGeo, mats.metalMat);
  const helixA = new THREE.Mesh(geos.helixGeoA, mats.helixMat);
  const helixB = new THREE.Mesh(geos.helixGeoB, mats.helixMat);
  const coreGem = new THREE.Mesh(geos.coreGemGeo, mats.coreMat);
  coreGem.position.set(0, 0, 0.05);
  const pommel = new THREE.Mesh(geos.pommelGeo, mats.bladeMat);
  const miniHalo = new THREE.Mesh(geos.miniHaloGeo, mats.metalMat);
  const glow = new THREE.Sprite(mats.glowSpriteMat);
  glow.scale.set(0.95, 0.95, 1);
  glow.position.set(0, 0, 0.25);

  group.add(blade, innerBlade, guard, shaft, helixA, helixB, coreGem, pommel, miniHalo, glow);
  group.scale.setScalar(scale);

  return { group, spinParts: [miniHalo, helixA, helixB, coreGem] };
}

/**
 * Instantiates a high-poly Sacred Astrolabe Nova Cage (3 perpendicular gyro Torus rings
 * studded with faceted octahedral jewels + inner Fresnel pulsing shell + 8 radial relic spears).
 */
export function buildHighPolyNovaAstrolabe(
  geos: SeraphicArsenalSharedGeos,
  mats: SeraphicArsenalMaterials,
  isDark = false
): {
  group: THREE.Group;
  rings: THREE.Group[];
  shell: THREE.Mesh;
  spearCrown: THREE.Group;
} {
  const group = new THREE.Group();
  const rings: THREE.Group[] = [];

  const ringGeos = [geos.novaRingGeoA, geos.novaRingGeoB, geos.novaRingGeoC];
  const ringRads = [1.65, 2.15, 2.68];

  ringGeos.forEach((rg, idx) => {
    const rGrp = new THREE.Group();
    const ringMesh = new THREE.Mesh(rg, mats.metalMat);
    rGrp.add(ringMesh);
    // Cardinal faceted diamond studs along each astrolabe ring
    const studCount = idx === 0 ? 4 : idx === 1 ? 6 : 8;
    for (let s = 0; s < studCount; s++) {
      const a = (s / studCount) * Math.PI * 2;
      const stud = new THREE.Mesh(geos.novaStudGeo, s % 2 === 0 ? mats.coreMat : mats.bladeMat);
      stud.position.set(Math.cos(a) * ringRads[idx], Math.sin(a) * ringRads[idx], 0);
      stud.scale.setScalar(idx === 2 ? 1.15 : 0.92);
      rGrp.add(stud);
    }
    rGrp.rotation.set(idx * 0.72, idx * 1.05, 0);
    group.add(rGrp);
    rings.push(rGrp);
  });

  // Inner pulsing Fresnel energy sphere
  const shell = new THREE.Mesh(geos.novaShellGeo, mats.novaShellMat);
  shell.scale.setScalar(1.35);
  group.add(shell);

  // Radial starburst crown of 8 high-poly Seraphic Relic Spears
  const spearCrown = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const sp = buildHighPolySeraphicSpear(geos, mats, isDark ? 0.92 : 0.85);
    sp.group.position.set(Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25);
    sp.group.lookAt(Math.cos(a) * 4.5, 0.25, Math.sin(a) * 4.5);
    spearCrown.add(sp.group);
  }
  group.add(spearCrown);

  group.visible = false;
  return { group, rings, shell, spearCrown };
}
