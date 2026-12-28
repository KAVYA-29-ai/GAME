// @ts-nocheck
import * as THREE from 'three';

export interface CuttingAltarOptions {
  scene: THREE.Scene;
  skullMaps: { map: THREE.Texture; normalMap: THREE.Texture; bumpMap: THREE.Texture; roughnessMap?: THREE.Texture };
  hornMaps: { map: THREE.Texture; normalMap: THREE.Texture; bumpMap: THREE.Texture; emissiveMap: THREE.Texture };
  floorMaps: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap?: THREE.Texture };
}

function createSculptedCraniumGeo(scale = 1) {
  const geo = new THREE.SphereGeometry(0.165 * scale, 32, 26);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    v.y *= 1.18;
    v.x *= 0.92;
    v.z *= 1.1;
    // Cheekbone flare
    if (v.y < 0.02 * scale && v.y > -0.1 * scale && v.z > 0.02 * scale) {
      v.x *= 1.2;
      v.z += 0.035 * scale;
    }
    // Deep eye sockets
    const dL = Math.hypot(v.x + 0.068 * scale, v.y - 0.015 * scale, v.z - 0.14 * scale);
    const dR = Math.hypot(v.x - 0.068 * scale, v.y - 0.015 * scale, v.z - 0.14 * scale);
    if (v.z > 0.04 * scale && (dL < 0.068 * scale || dR < 0.068 * scale)) {
      const d = Math.min(dL, dR);
      v.z -= (1 - d / (0.068 * scale)) * 0.095 * scale;
    }
    // Sharp brow ridge
    if (v.z > 0.08 * scale && v.y > 0.05 * scale && v.y < 0.1 * scale && Math.abs(v.x) < 0.13 * scale) {
      v.z += 0.032 * scale;
    }
    // Nasal cavity
    const dNose = Math.hypot(v.x, v.y + 0.055 * scale, v.z - 0.165 * scale);
    if (v.z > 0.06 * scale && dNose < 0.042 * scale) {
      v.z -= (1 - dNose / (0.042 * scale)) * 0.075 * scale;
    }
    // Snout taper
    if (v.y < -0.09 * scale) {
      v.x *= 0.76;
      v.z += 0.025 * scale;
    }
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createRibbedHornGeo(side: number, scale = 1) {
  const pts = [
    new THREE.Vector3(side * 0.08 * scale, 0.11 * scale, -0.01 * scale),
    new THREE.Vector3(side * 0.22 * scale, 0.24 * scale, -0.07 * scale),
    new THREE.Vector3(side * 0.34 * scale, 0.15 * scale, -0.16 * scale),
    new THREE.Vector3(side * 0.31 * scale, -0.05 * scale, -0.11 * scale),
    new THREE.Vector3(side * 0.22 * scale, -0.16 * scale, 0.04 * scale),
    new THREE.Vector3(side * 0.28 * scale, -0.06 * scale, 0.19 * scale)
  ];
  const curve = new THREE.CatmullRomCurve3(pts);
  const tubSegs = 32;
  const radSegs = 14;
  const geo = new THREE.TubeGeometry(curve, tubSegs, 1, radSegs, false);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i <= tubSegs; i++) {
    const t = i / tubSegs;
    const c = curve.getPointAt(t);
    const taper = THREE.MathUtils.lerp(0.055 * scale, 0.009 * scale, Math.pow(t, 0.85));
    const ridge = 1 + Math.sin(t * 52) * 0.14 * (1 - t * 0.45);
    const r = taper * ridge;
    for (let j = 0; j <= radSegs; j++) {
      const idx = i * (radSegs + 1) + j;
      v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export function createCuttingAltarDomain({ scene, skullMaps, hornMaps, floorMaps }: CuttingAltarOptions) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // High-poly PBR Shrine Materials
  const shrineStoneMat = new THREE.MeshStandardMaterial({
    color: 0x3b2226,
    map: floorMaps.map,
    normalMap: floorMaps.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: floorMaps.roughnessMap || null,
    roughness: 0.72,
    metalness: 0.18
  });

  const darkRoofMat = new THREE.MeshPhysicalMaterial({
    color: 0x220c10,
    normalMap: floorMaps.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.45,
    metalness: 0.25,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3
  });

  const shrineSkullMat = new THREE.MeshPhysicalMaterial({
    color: 0xc29e8c,
    map: skullMaps.map,
    normalMap: skullMaps.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    bumpMap: skullMaps.bumpMap,
    bumpScale: 0.025,
    roughness: 0.38,
    metalness: 0.1,
    clearcoat: 0.35,
    clearcoatRoughness: 0.28
  });

  const shrineHornMat = new THREE.MeshStandardMaterial({
    color: 0x3a1c1a,
    map: hornMaps.map,
    normalMap: hornMaps.normalMap,
    normalScale: new THREE.Vector2(1.2, 1.2),
    bumpMap: hornMaps.bumpMap,
    bumpScale: 0.03,
    roughness: 0.44,
    metalness: 0.16,
    emissive: new THREE.Color(0x9e1c0e),
    emissiveMap: hornMaps.emissiveMap,
    emissiveIntensity: 0.85
  });

  const portalDarkMat = new THREE.MeshBasicMaterial({ color: 0x080203 });
  const eyeGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff3b18,
    transparent: true,
    opacity: 0.95
  });

  materials.push(shrineStoneMat, darkRoofMat, shrineSkullMat, shrineHornMat, portalDarkMat, eyeGlowMat);

  // === 1. CUTTING ALTAR SHRINE (behind Demon) ===
  const shrineGroup = new THREE.Group();
  shrineGroup.position.set(0, 0, -3.6);
  root.add(shrineGroup);

  // Stepped Dais
  const dais1Geo = new THREE.BoxGeometry(6.8, 0.45, 3.6);
  const dais2Geo = new THREE.BoxGeometry(5.6, 0.4, 2.8);
  const dais3Geo = new THREE.BoxGeometry(4.4, 0.35, 2.2);
  geometries.push(dais1Geo, dais2Geo, dais3Geo);

  const dais1 = new THREE.Mesh(dais1Geo, shrineStoneMat);
  dais1.position.y = 0.225;
  const dais2 = new THREE.Mesh(dais2Geo, shrineStoneMat);
  dais2.position.y = 0.65;
  const dais3 = new THREE.Mesh(dais3Geo, shrineStoneMat);
  dais3.position.y = 1.02;
  shrineGroup.add(dais1, dais2, dais3);

  // 4 Shrine Columns
  const colGeo = new THREE.CylinderGeometry(0.24, 0.3, 3.1, 18);
  const capGeo = new THREE.BoxGeometry(0.75, 0.24, 0.75);
  geometries.push(colGeo, capGeo);
  [
    [-1.7, 0.75],
    [1.7, 0.75],
    [-1.7, -0.75],
    [1.7, -0.75]
  ].forEach(([cx, cz]) => {
    const col = new THREE.Mesh(colGeo, shrineStoneMat);
    col.position.set(cx, 2.65, cz);
    const cap = new THREE.Mesh(capGeo, shrineStoneMat);
    cap.position.set(cx, 4.2, cz);
    shrineGroup.add(col, cap);
  });

  // Dark Portal & Fang Archway
  const archGeo = new THREE.TorusGeometry(1.15, 0.16, 12, 24, Math.PI);
  const portalGeo = new THREE.CircleGeometry(1.1, 20, 0, Math.PI);
  const fangGeo = new THREE.ConeGeometry(0.09, 0.34, 8);
  geometries.push(archGeo, portalGeo, fangGeo);

  const arch = new THREE.Mesh(archGeo, shrineStoneMat);
  arch.position.set(0, 2.1, 0.78);
  const portal = new THREE.Mesh(portalGeo, portalDarkMat);
  portal.position.set(0, 2.1, 0.72);
  shrineGroup.add(arch, portal);

  for (let i = 0; i < 9; i++) {
    const ang = (i / 8) * Math.PI;
    const fang = new THREE.Mesh(fangGeo, shrineSkullMat);
    fang.position.set(Math.cos(ang) * 1.02, 2.1 + Math.sin(ang) * 1.02, 0.8);
    fang.rotation.z = ang + Math.PI / 2;
    shrineGroup.add(fang);
  }

  // Tiered Pagoda Roofs with upturned horn eaves
  const roof1Geo = new THREE.BoxGeometry(6.4, 0.38, 3.2);
  const roof2Geo = new THREE.BoxGeometry(4.8, 0.34, 2.4);
  const eaveSpireGeo = new THREE.ConeGeometry(0.22, 1.35, 10);
  geometries.push(roof1Geo, roof2Geo, eaveSpireGeo);

  const roof1 = new THREE.Mesh(roof1Geo, darkRoofMat);
  roof1.position.set(0, 4.35, 0);
  const roof2 = new THREE.Mesh(roof2Geo, darkRoofMat);
  roof2.position.set(0, 4.95, 0);
  shrineGroup.add(roof1, roof2);

  for (const side of [-1, 1]) {
    const spire1 = new THREE.Mesh(eaveSpireGeo, darkRoofMat);
    spire1.position.set(side * 3.35, 4.68, 0.9);
    spire1.rotation.z = side * -0.58;
    const spire2 = new THREE.Mesh(eaveSpireGeo, darkRoofMat);
    spire2.position.set(side * 2.55, 5.28, 0.65);
    spire2.rotation.z = side * -0.52;
    shrineGroup.add(spire1, spire2);
  }

  // === 2. MASSIVE SCULPTED HIGH-POLY GOAT SKULL CENTERPIECE ===
  const skullCenter = new THREE.Group();
  skullCenter.position.set(0, 6.25, 0.45);
  shrineGroup.add(skullCenter);

  const bigCraniumGeo = createSculptedCraniumGeo(6.4);
  const bigJawGeo = new THREE.TorusGeometry(0.58, 0.16, 14, 24, Math.PI);
  bigJawGeo.rotateX(Math.PI * 0.58);
  bigJawGeo.rotateZ(Math.PI);
  const bigHornLGeo = createRibbedHornGeo(-1, 6.8);
  const bigHornRGeo = createRibbedHornGeo(1, 6.8);
  const bigEyeGeo = new THREE.SphereGeometry(0.16, 12, 10);
  geometries.push(bigCraniumGeo, bigJawGeo, bigHornLGeo, bigHornRGeo, bigEyeGeo);

  const bigCranium = new THREE.Mesh(bigCraniumGeo, shrineSkullMat);
  const bigJaw = new THREE.Mesh(bigJawGeo, shrineSkullMat);
  bigJaw.position.set(0, -0.82, 0.25);
  const bigHornL = new THREE.Mesh(bigHornLGeo, shrineHornMat);
  const bigHornR = new THREE.Mesh(bigHornRGeo, shrineHornMat);
  const bigEyeL = new THREE.Mesh(bigEyeGeo, eyeGlowMat);
  bigEyeL.position.set(-0.42, 0.08, 0.78);
  const bigEyeR = new THREE.Mesh(bigEyeGeo, eyeGlowMat);
  bigEyeR.position.set(0.42, 0.08, 0.78);

  skullCenter.add(bigCranium, bigJaw, bigHornL, bigHornR, bigEyeL, bigEyeR);

  const shrineLight = new THREE.PointLight(0xff2412, 0, 18);
  shrineLight.position.set(0, 5.2, 2.2);
  shrineGroup.add(shrineLight);

  // === 3. FLANKING CRACKED RUIN PILLARS ===
  const ruinGeo = new THREE.CylinderGeometry(0.46, 0.54, 5.2, 16);
  const ruinBaseGeo = new THREE.BoxGeometry(1.4, 0.45, 1.4);
  geometries.push(ruinGeo, ruinBaseGeo);

  const ruinPositions = [
    [-5.8, -1.8],
    [5.8, -1.8],
    [-6.6, 2.2],
    [6.6, 2.2]
  ];
  const ruinPillars: THREE.Group[] = [];
  ruinPositions.forEach(([rx, rz], idx) => {
    const pg = new THREE.Group();
    pg.position.set(rx, 0, rz);
    const pMesh = new THREE.Mesh(ruinGeo, shrineStoneMat);
    pMesh.position.y = 2.6;
    pMesh.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.04;
    const bMesh = new THREE.Mesh(ruinBaseGeo, shrineStoneMat);
    bMesh.position.y = 0.22;
    pg.add(pMesh, bMesh);
    root.add(pg);
    ruinPillars.push(pg);
  });

  // === 4. CRISP CRIMSON-WHITE SUKUNA CUTTING SLASH BEAMS + FLOOR CRACKS ===
  const slashBeamGeo = new THREE.PlaneGeometry(16, 0.14);
  const slashCoreGeo = new THREE.PlaneGeometry(16, 0.045);
  const floorCrackGeo = new THREE.PlaneGeometry(11.5, 0.11);
  geometries.push(slashBeamGeo, slashCoreGeo, floorCrackGeo);

  const slashBeamMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.2, 0.24, 0.16),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const slashCoreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.5, 2.2, 2.1),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const floorCrackMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.0, 0.28, 0.14),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  materials.push(slashBeamMat, slashCoreMat, floorCrackMat);

  interface SlashBeamSlot {
    group: THREE.Group;
    phase: number;
    baseRotZ: number;
    baseRotY: number;
    baseY: number;
  }
  const slashBeams: SlashBeamSlot[] = [];
  for (let i = 0; i < 14; i++) {
    const grp = new THREE.Group();
    const outer = new THREE.Mesh(slashBeamGeo, slashBeamMat);
    const core = new THREE.Mesh(slashCoreGeo, slashCoreMat);
    grp.add(outer, core);

    const baseRotZ = (i % 2 === 0 ? 1 : -1) * (0.28 + (i % 4) * 0.22);
    const baseRotY = ((i / 14) - 0.5) * 1.4;
    const baseY = 1.1 + (i % 5) * 0.72;
    grp.position.set((Math.sin(i * 2.1)) * 2.4, baseY, (Math.cos(i * 1.7)) * 1.8);
    grp.rotation.set(0.15, baseRotY, baseRotZ);
    root.add(grp);
    slashBeams.push({ group: grp, phase: i * 0.45, baseRotZ, baseRotY, baseY });
  }

  const floorCracks: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const crack = new THREE.Mesh(floorCrackGeo, floorCrackMat);
    crack.rotation.x = -Math.PI / 2;
    crack.rotation.z = (i / 10) * Math.PI + (i % 2 === 0 ? 0.22 : -0.22);
    crack.position.set(Math.cos(i * 1.3) * 2.2, 0.035, Math.sin(i * 1.7) * 2.2);
    root.add(crack);
    floorCracks.push(crack);
  }

  const update = (
    t: number,
    actionTimer: number,
    duration: number,
    intensity: number,
    demonPos: THREE.Vector3,
    demonYaw: number
  ) => {
    if (intensity <= 0.01) {
      root.visible = false;
      shrineLight.intensity = 0;
      return;
    }

    root.visible = true;
    root.position.set(demonPos.x, 0, demonPos.z);
    root.rotation.y = demonYaw;

    // Dramatic rise from beneath the ritual floor
    const rise = THREE.MathUtils.clamp(actionTimer / 1.1, 0, 1);
    const easeRise = 1 - Math.pow(1 - rise, 3);
    shrineGroup.position.y = THREE.MathUtils.lerp(-6.8, 0, easeRise) - (1 - intensity) * 2.5;
    ruinPillars.forEach((p, idx) => {
      p.position.y = THREE.MathUtils.lerp(-4.5 - idx * 0.4, 0, easeRise);
    });

    shrineLight.intensity = intensity * (7.5 + Math.sin(t * 11) * 1.8);
    shrineHornMat.emissiveIntensity = 0.7 + intensity * 1.4;

    // Cutting slash beams flash intensely after the 2.0s Domain Expansion rise
    const slashActive = actionTimer > 1.35 ? Math.min(1, (actionTimer - 1.35) / 0.4) * intensity : intensity * 0.25;
    slashBeamMat.opacity = slashActive * (0.72 + Math.sin(t * 28) * 0.22);
    slashCoreMat.opacity = slashActive * (0.85 + Math.sin(t * 34) * 0.15);
    floorCrackMat.opacity = slashActive * 0.88;

    slashBeams.forEach((sb, idx) => {
      const pulse = Math.sin(t * 18 + sb.phase);
      sb.group.scale.y = 0.7 + Math.abs(pulse) * 0.9;
      sb.group.position.y = sb.baseY + Math.sin(t * 9 + idx) * 0.22;
      sb.group.rotation.z = sb.baseRotZ + Math.sin(t * 6 + sb.phase) * 0.08;
    });
  };

  const dispose = () => {
    scene.remove(root);
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return { update, dispose };
}
