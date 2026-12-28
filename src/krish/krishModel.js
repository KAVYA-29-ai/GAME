// @ts-nocheck
import * as THREE from 'three';
import {
  createDragonScaleMaps,
  createFlameFinMaps,
  createIronArmorMaps,
  createFabricWeaveMaps,
  createTsukaWrapTexture,
  createDragonVeinSkinMaps,
  createFaceMaps,
  createHairMaps,
  createRuinsStoneMaps,
  createBeveledBlock,
  createSoftGlowSprite
} from './krishAssets';

export function makeSpring(val = 0) {
  return { x: val, v: 0 };
}

export function stepSpring(s, target, stiffness, damping, dt) {
  const f = (target - s.x) * stiffness - s.v * damping;
  s.v += f * dt;
  s.x += s.v * dt;
  return s.x;
}

export function createKrishMaterials(anisotropy = 8) {
  const ironMaps = createIronArmorMaps(anisotropy);
  const fabricMaps = createFabricWeaveMaps(anisotropy);
  const veinSkinMaps = createDragonVeinSkinMaps(anisotropy);
  const faceMaps = createFaceMaps(anisotropy);
  const stoneMaps = createRuinsStoneMaps(anisotropy);
  const hairMaps = createHairMaps(anisotropy);
  const tsukaTex = createTsukaWrapTexture(anisotropy);
  const dragonScaleMaps = createDragonScaleMaps(anisotropy);
  const flameFinMaps = createFlameFinMaps(anisotropy);

  const ironArmorMat = new THREE.MeshStandardMaterial({
    color: 0x1c1c1e,
    map: ironMaps.map,
    normalMap: ironMaps.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    bumpMap: ironMaps.bumpMap,
    bumpScale: 0.02,
    roughnessMap: ironMaps.roughnessMap,
    roughness: 0.3,
    metalness: 0.85
  });

  const clothMat = new THREE.MeshStandardMaterial({
    color: 0x161619,
    map: fabricMaps.map,
    normalMap: fabricMaps.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    bumpMap: fabricMaps.bumpMap,
    bumpScale: 0.015,
    roughnessMap: fabricMaps.roughnessMap,
    roughness: 0.9,
    metalness: 0.04
  });

  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd4a037,
    roughness: 0.25,
    metalness: 0.9
  });

  const skinMat = new THREE.MeshStandardMaterial({
    map: veinSkinMaps.map,
    emissive: new THREE.Color(0xffaa00),
    emissiveMap: veinSkinMaps.emissiveMap,
    emissiveIntensity: 1.35,
    roughness: 0.62,
    metalness: 0.03
  });

  const faceMat = new THREE.MeshStandardMaterial({
    map: faceMaps.map,
    emissive: new THREE.Color(0xffbb22),
    emissiveMap: faceMaps.emissiveMap,
    emissiveIntensity: 0.85,
    roughness: 0.54,
    metalness: 0.02
  });

  const hairMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: hairMaps.map,
    roughnessMap: hairMaps.roughnessMap,
    roughness: 0.72,
    metalness: 0.14
  });

  const dragonScaleMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: dragonScaleMaps.map,
    normalMap: dragonScaleMaps.normalMap,
    normalScale: new THREE.Vector2(1.05, 1.05),
    bumpMap: dragonScaleMaps.bumpMap,
    bumpScale: 0.016,
    roughnessMap: dragonScaleMaps.roughnessMap,
    roughness: 0.34,
    metalness: 0.14,
    emissive: new THREE.Color(0xffe8aa),
    emissiveMap: dragonScaleMaps.emissiveMap,
    emissiveIntensity: 0.22,
    clearcoat: 0.38,
    clearcoatRoughness: 0.28
  });

  const dragonFlameMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    map: flameFinMaps.map,
    alphaMap: flameFinMaps.alphaMap,
    alphaTest: 0.38,
    transparent: false,
    depthWrite: true,
    emissive: new THREE.Color(0xffe8aa),
    emissiveMap: flameFinMaps.map,
    emissiveIntensity: 0.34,
    roughness: 0.32,
    metalness: 0.12,
    side: THREE.DoubleSide
  });

  const dragonAntlerMat = new THREE.MeshStandardMaterial({
    color: 0xf0be50,
    emissive: new THREE.Color(0xffe8aa),
    emissiveIntensity: 0.14,
    roughness: 0.32,
    metalness: 0.28
  });

  const dragonFangMat = new THREE.MeshStandardMaterial({
    color: 0xfffdf2,
    emissive: new THREE.Color(0xfff4d0),
    emissiveIntensity: 0.16,
    roughness: 0.2,
    metalness: 0.08
  });

  const steelSpineMat = new THREE.MeshStandardMaterial({
    color: 0x2a2a2a,
    metalness: 0.9,
    roughness: 0.25
  });

  const fieryEdgeMat = new THREE.MeshBasicMaterial({
    color: 0xff8818,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  const tsukaMat = new THREE.MeshStandardMaterial({
    map: tsukaTex,
    roughness: 0.78,
    metalness: 0.15
  });

  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneMaps.map,
    normalMap: stoneMaps.normalMap,
    roughness: 0.88,
    metalness: 0.05
  });

  const allMaterials = [
    ironArmorMat,
    clothMat,
    goldTrimMat,
    skinMat,
    faceMat,
    hairMat,
    dragonScaleMat,
    dragonFlameMat,
    steelSpineMat,
    stoneMat
  ];

  const textures = [
    ...Object.values(ironMaps),
    ...Object.values(fabricMaps),
    ...Object.values(veinSkinMaps),
    ...Object.values(faceMaps),
    ...Object.values(stoneMaps),
    ...Object.values(hairMaps),
    tsukaTex,
    ...Object.values(dragonScaleMaps),
    ...Object.values(flameFinMaps)
  ];

  return {
    ironArmorMat,
    clothMat,
    goldTrimMat,
    skinMat,
    faceMat,
    hairMat,
    dragonScaleMat,
    dragonFlameMat,
    dragonAntlerMat,
    dragonFangMat,
    steelSpineMat,
    fieryEdgeMat,
    tsukaMat,
    stoneMat,
    allMaterials,
    dispose: () => {
      textures.forEach((t) => t?.dispose?.());
      [
        ...allMaterials,
        dragonAntlerMat,
        dragonFangMat,
        fieryEdgeMat,
        tsukaMat
      ].forEach((m) => m?.dispose?.());
    }
  };
}

export function createKrishRig(mats) {
  const {
    ironArmorMat,
    clothMat,
    goldTrimMat,
    skinMat,
    faceMat,
    hairMat,
    steelSpineMat,
    fieryEdgeMat,
    tsukaMat
  } = mats;

  const dragonBoy = new THREE.Group();
  dragonBoy.name = 'dragonBoy';

  const createLeg = (side) => {
    const leg = new THREE.Group();
    leg.name = side < 0 ? 'rightLeg' : 'leftLeg';
    leg.position.set(side * 0.24, 0.78, 0);

    const thigh = createBeveledBlock(0.32, 0.42, 0.34, 0.03, clothMat);
    thigh.position.set(0, -0.2, 0);
    leg.add(thigh);

    const kneePlate = createBeveledBlock(0.24, 0.16, 0.08, 0.018, ironArmorMat);
    kneePlate.position.set(0, -0.36, 0.17);
    leg.add(kneePlate);

    const kTrim = createBeveledBlock(0.25, 0.03, 0.09, 0.008, goldTrimMat);
    kTrim.position.set(0, -0.07, 0);
    kneePlate.add(kTrim);

    const shin = createBeveledBlock(0.3, 0.34, 0.32, 0.025, clothMat);
    shin.position.set(0, -0.52, 0);
    leg.add(shin);

    const sandal = createBeveledBlock(0.38, 0.12, 0.48, 0.024, ironArmorMat);
    sandal.position.set(0, -0.72, 0.05);
    leg.add(sandal);

    return leg;
  };
  const rightLeg = createLeg(-1);
  const leftLeg = createLeg(1);
  dragonBoy.add(rightLeg, leftLeg);

  const torso = new THREE.Group();
  torso.name = 'torso';
  torso.position.set(0, 0.78, 0);
  dragonBoy.add(torso);

  const giBody = createBeveledBlock(0.84, 0.88, 0.48, 0.038, clothMat);
  giBody.position.set(0, 0.44, 0);
  torso.add(giBody);

  [-1, 1].forEach((side) => {
    const collar = createBeveledBlock(0.14, 0.56, 0.06, 0.012, clothMat);
    collar.position.set(side * 0.14, 0.62, 0.245);
    collar.rotation.z = side * 0.42;
    torso.add(collar);

    const collarTrim = createBeveledBlock(0.032, 0.56, 0.07, 0.006, goldTrimMat);
    collarTrim.position.set(side * 0.09, 0.62, 0.252);
    collarTrim.rotation.z = side * 0.42;
    torso.add(collarTrim);
  });

  const obi = createBeveledBlock(0.88, 0.18, 0.52, 0.02, clothMat);
  obi.position.set(0, 0.08, 0);
  torso.add(obi);
  const obiKnot = createBeveledBlock(0.2, 0.16, 0.12, 0.02, goldTrimMat);
  obiKnot.position.set(0, 0.08, 0.26);
  torso.add(obiKnot);

  const flapGroup = new THREE.Group();
  flapGroup.position.set(0, 0.04, 0);
  torso.add(flapGroup);
  [-1, 1].forEach((side) => {
    const tasset = createBeveledBlock(0.28, 0.36, 0.08, 0.016, ironArmorMat);
    tasset.position.set(side * 0.38, -0.14, 0.14);
    tasset.rotation.z = side * 0.26;
    flapGroup.add(tasset);

    const tTrim = createBeveledBlock(0.29, 0.035, 0.09, 0.008, goldTrimMat);
    tTrim.position.set(0, -0.16, 0);
    tasset.add(tTrim);
  });

  // Head
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.88, 0);
  torso.add(head);

  const headBlock = createBeveledBlock(0.52, 0.52, 0.5, 0.11, skinMat);
  headBlock.position.set(0, 0.26, 0);
  head.add(headBlock);

  const jawCurve = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 16), skinMat);
  jawCurve.scale.set(1.02, 0.62, 0.88);
  jawCurve.position.set(0, 0.11, 0.02);
  head.add(jawCurve);

  const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.4), faceMat);
  facePlane.position.set(0, 0.26, 0.258);
  head.add(facePlane);

  const eyeGlowTex = createSoftGlowSprite('rgba(255,245,180,0.85)', 'rgba(255,175,20,0.35)', 'rgba(255,120,0,0)');
  [-0.088, 0.088].forEach((ex) => {
    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: eyeGlowTex,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    eyeGlow.scale.set(0.14, 0.095, 1);
    eyeGlow.position.set(ex, 0.275, 0.272);
    head.add(eyeGlow);
  });

  const hairBackDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.325, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairBackDome.scale.set(1.06, 0.96, 1.0);
  hairBackDome.position.set(0, 0.34, -0.055);
  hairBackDome.rotation.x = -0.18;
  hairBackDome.castShadow = true;
  head.add(hairBackDome);

  const hairTopCap = createBeveledBlock(0.55, 0.14, 0.51, 0.045, hairMat);
  hairTopCap.position.set(0, 0.495, -0.01);
  hairTopCap.castShadow = true;
  head.add(hairTopCap);

  const hairNapeFill = new THREE.Mesh(new THREE.SphereGeometry(0.245, 22, 16), hairMat);
  hairNapeFill.scale.set(0.96, 0.68, 0.52);
  hairNapeFill.position.set(0, 0.21, -0.22);
  hairNapeFill.castShadow = true;
  head.add(hairNapeFill);

  const createCurvedLock = (width = 0.09, length = 0.36, curve = 0.14) => {
    const s = new THREE.Shape();
    s.moveTo(-width, 0);
    s.quadraticCurveTo(-width * 0.85, length * 0.45, curve, length);
    s.quadraticCurveTo(width * 0.6, length * 0.52, width, 0);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: width * 0.52,
      bevelEnabled: true,
      bevelThickness: width * 0.18,
      bevelSize: width * 0.14,
      bevelSegments: 2,
      curveSegments: 10
    });
    g.center();
    return g;
  };

  const lockLg = createCurvedLock(0.11, 0.44, 0.16);
  const lockMd = createCurvedLock(0.088, 0.34, 0.11);
  const lockSm = createCurvedLock(0.065, 0.22, 0.06);

  const hairLocks = [];
  const addHairLock = (geo, x, y, z, rx, ry, rz, sx = 1, sy = 1, sz = 1) => {
    const strand = new THREE.Mesh(geo, hairMat);
    strand.position.set(x, y, z);
    strand.rotation.set(rx, ry, rz);
    strand.scale.set(sx, sy, sz);
    strand.castShadow = true;
    head.add(strand);
    hairLocks.push({ mesh: strand, baseRotX: rx, baseRotZ: rz });
  };

  // Front bangs
  addHairLock(lockSm, -0.21, 0.44, 0.255, 0.18, 0.24, 0.38, 0.92, 0.88, 0.85);
  addHairLock(lockSm, -0.12, 0.455, 0.27, 0.22, 0.12, 0.18, 0.88, 0.9, 0.82);
  addHairLock(lockSm, -0.03, 0.465, 0.275, 0.24, 0.0, 0.06, 0.84, 0.86, 0.8);
  addHairLock(lockSm, 0.06, 0.46, 0.275, 0.22, -0.08, -0.1, 0.86, 0.88, 0.82);
  addHairLock(lockSm, 0.15, 0.45, 0.268, 0.2, -0.16, -0.24, 0.9, 0.9, 0.84);
  addHairLock(lockSm, 0.22, 0.435, 0.25, 0.16, -0.28, -0.4, 0.92, 0.9, 0.85);
  // Crown spikes
  addHairLock(lockLg, -0.18, 0.58, 0.08, -0.42, 0.3, 0.58, 0.98, 1.04, 0.92);
  addHairLock(lockLg, -0.04, 0.63, 0.02, -0.52, 0.08, 0.24, 1.06, 1.12, 0.98);
  addHairLock(lockLg, 0.11, 0.61, 0.04, -0.48, -0.16, -0.32, 1.02, 1.08, 0.94);
  addHairLock(lockLg, 0.22, 0.56, -0.04, -0.56, -0.32, -0.62, 0.94, 1.0, 0.9);
  addHairLock(lockMd, -0.24, 0.54, -0.08, -0.64, 0.4, 0.68, 0.95, 1.02, 0.92);
  addHairLock(lockMd, -0.08, 0.59, -0.14, -0.78, 0.12, 0.22, 1.05, 1.08, 0.95);
  addHairLock(lockMd, 0.08, 0.59, -0.15, -0.82, -0.14, -0.18, 1.04, 1.06, 0.95);
  addHairLock(lockMd, 0.21, 0.53, -0.12, -0.72, -0.36, -0.58, 0.96, 1.0, 0.92);
  // Side temple locks
  [-1, 1].forEach((side) => {
    addHairLock(lockMd, side * 0.28, 0.36, 0.12, 0.14, side * -0.4, side * -0.22, 0.9, 1.04, 0.85);
    addHairLock(lockMd, side * 0.295, 0.31, 0.01, -0.08, side * -0.24, side * -0.3, 0.92, 1.02, 0.9);
    addHairLock(lockLg, side * 0.285, 0.29, -0.12, -0.28, side * -0.18, side * -0.36, 0.88, 0.92, 0.88);
  });
  // Back hair layers
  for (let i = 0; i < 9; i++) {
    const u = i / 8 - 0.5;
    addHairLock(
      i % 2 === 0 ? lockLg : lockMd,
      u * 0.52,
      0.34 - Math.abs(u) * 0.06,
      -0.255 + Math.abs(u) * 0.08,
      -2.45 - Math.abs(u) * 0.14,
      u * 0.65,
      u * -0.36,
      0.96,
      1.0 + (i % 2) * 0.12,
      0.9
    );
  }
  for (let i = 0; i < 6; i++) {
    const u = i / 5 - 0.5;
    addHairLock(lockMd, u * 0.42, 0.2, -0.275 + Math.abs(u) * 0.05, -2.72, u * 0.5, u * -0.22, 0.92, 0.96, 0.88);
  }

  // Arms
  const createArm = (side) => {
    const arm = new THREE.Group();
    arm.name = side < 0 ? 'rightArm' : 'leftArm';
    arm.position.set(side * 0.56, 0.72, 0);

    for (let p = 0; p < 3; p++) {
      const plate = createBeveledBlock(0.32 + p * 0.02, 0.14, 0.42, 0.022, ironArmorMat);
      plate.position.set(side * (0.04 + p * 0.048), 0.08 - p * 0.135, 0);
      plate.rotation.z = side * -(0.22 + p * 0.06);
      arm.add(plate);

      const trim = createBeveledBlock(0.33 + p * 0.02, 0.028, 0.43, 0.007, goldTrimMat);
      trim.position.set(0, -0.06, 0);
      plate.add(trim);
    }

    const upperArm = createBeveledBlock(0.28, 0.3, 0.3, 0.028, clothMat);
    upperArm.position.set(0, -0.16, 0);
    arm.add(upperArm);

    const forearm = createBeveledBlock(0.25, 0.28, 0.26, 0.026, skinMat);
    forearm.position.set(0, -0.4, 0);
    arm.add(forearm);

    const bracer = createBeveledBlock(0.275, 0.18, 0.285, 0.022, ironArmorMat);
    bracer.position.set(0, -0.44, 0);
    arm.add(bracer);

    [-0.04, 0.04].forEach((by, idx) => {
      const wrap = createBeveledBlock(0.285, 0.026, 0.295, 0.006, idx === 0 ? clothMat : goldTrimMat);
      wrap.position.set(0, by, 0);
      wrap.rotation.z = idx === 0 ? 0.12 : -0.12;
      bracer.add(wrap);
    });

    const wrist = new THREE.Group();
    wrist.position.set(0, -0.58, 0);
    arm.add(wrist);

    const palm = createBeveledBlock(0.23, 0.18, 0.23, 0.026, clothMat);
    palm.position.set(0, -0.03, 0.01);
    wrist.add(palm);

    const knuckles = createBeveledBlock(0.235, 0.09, 0.12, 0.018, ironArmorMat);
    knuckles.position.set(0, -0.05, 0.09);
    wrist.add(knuckles);

    arm.userData.wrist = wrist;
    return arm;
  };

  const rightArm = createArm(-1);
  const leftArm = createArm(1);
  rightArm.rotation.set(-0.56, -0.12, 0.18);
  leftArm.rotation.set(-0.32, 0.16, -0.14);
  torso.add(rightArm, leftArm);

  // Curved Samurai Katana
  const katana = new THREE.Group();
  katana.name = 'katana';
  katana.position.set(0, -0.04, 0.04);
  katana.rotation.set(0.08, 0.24, -0.06);
  rightArm.userData.wrist.add(katana);

  const tsukaGeo = new THREE.CylinderGeometry(0.046, 0.052, 0.56, 16);
  tsukaGeo.rotateX(Math.PI / 2);
  const tsuka = new THREE.Mesh(tsukaGeo, tsukaMat);
  tsuka.scale.set(0.84, 1.12, 1.0);
  tsuka.position.set(0, 0, -0.1);
  tsuka.castShadow = true;
  katana.add(tsuka);

  const pommelGeo = new THREE.CylinderGeometry(0.05, 0.046, 0.045, 16);
  pommelGeo.rotateX(Math.PI / 2);
  const pommel = new THREE.Mesh(pommelGeo, goldTrimMat);
  pommel.scale.set(0.86, 1.12, 1.0);
  pommel.position.set(0, 0, -0.39);
  katana.add(pommel);

  const tsubaGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.03, 28);
  tsubaGeo.rotateX(Math.PI / 2);
  const tsuba = new THREE.Mesh(tsubaGeo, goldTrimMat);
  tsuba.position.set(0, 0.01, 0.185);
  tsuba.castShadow = true;
  katana.add(tsuba);

  const habaki = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.095, 0.085), goldTrimMat);
  habaki.position.set(0, 0.018, 0.23);
  katana.add(habaki);

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0.2, -0.025);
  bladeShape.quadraticCurveTo(1.38, -0.015, 2.3, 0.145);
  bladeShape.lineTo(2.48, 0.24);
  bladeShape.lineTo(2.26, 0.255);
  bladeShape.quadraticCurveTo(1.32, 0.085, 0.2, 0.068);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.005,
    bevelSegments: 2
  });
  bladeGeo.translate(0, 0, -0.011);
  bladeGeo.rotateY(-Math.PI / 2);
  const katanaBlade = new THREE.Mesh(bladeGeo, steelSpineMat);
  katanaBlade.castShadow = true;
  katana.add(katanaBlade);

  const edgeShape = new THREE.Shape();
  edgeShape.moveTo(0.2, -0.042);
  edgeShape.quadraticCurveTo(1.38, -0.032, 2.34, 0.13);
  edgeShape.lineTo(2.5, 0.24);
  edgeShape.lineTo(2.3, 0.185);
  edgeShape.quadraticCurveTo(1.38, 0.02, 0.2, 0.0);
  edgeShape.closePath();

  const edgeGeo = new THREE.ExtrudeGeometry(edgeShape, { depth: 0.016, bevelEnabled: false });
  edgeGeo.translate(0, 0, -0.008);
  edgeGeo.rotateY(-Math.PI / 2);
  const katanaFieryEdge = new THREE.Mesh(edgeGeo, fieryEdgeMat);
  katana.add(katanaFieryEdge);

  const katanaBaseMarker = new THREE.Object3D();
  katanaBaseMarker.position.set(0, 0.02, 0.2);
  katana.add(katanaBaseMarker);

  const katanaTipMarker = new THREE.Object3D();
  katanaTipMarker.position.set(0, 0.24, 2.48);
  katana.add(katanaTipMarker);

  return {
    dragonBoy,
    rightLeg,
    leftLeg,
    torso,
    flapGroup,
    head,
    hairLocks,
    rightArm,
    leftArm,
    rightWrist: rightArm.userData.wrist,
    leftWrist: leftArm.userData.wrist,
    katana,
    katanaBaseMarker,
    katanaTipMarker,
    katanaBaseRot: katana.rotation.clone(),
    rightArmBaseRot: rightArm.rotation.clone(),
    leftArmBaseRot: leftArm.rotation.clone()
  };
}

export function createDragonCoil(mats, parent) {
  const { dragonScaleMat, dragonFlameMat, dragonAntlerMat, dragonFangMat } = mats;

  const dragonCoil = new THREE.Group();
  dragonCoil.name = 'dragonCoil';
  dragonCoil.visible = false;
  dragonCoil.scale.setScalar(0.001);
  parent.add(dragonCoil);

  const coilPoints = [
    new THREE.Vector3(-0.32, 3.08, 1.12),
    new THREE.Vector3(-1.12, 4.18, -0.15),
    new THREE.Vector3(0.22, 4.98, -1.58),
    new THREE.Vector3(2.65, 4.02, -1.56),
    new THREE.Vector3(2.85, 2.02, -1.06),
    new THREE.Vector3(1.15, 1.25, -1.62),
    new THREE.Vector3(-1.68, 1.55, -1.32),
    new THREE.Vector3(-2.82, 2.85, -1.65),
    new THREE.Vector3(-2.15, 4.15, -2.02)
  ];
  const dragonCurve = new THREE.CatmullRomCurve3(coilPoints);

  const createTaperedTubeGeo = (curve, tSegs = 22, rSegs = 8, rStart = 0.036, rEnd = 0.005) => {
    const g = new THREE.TubeGeometry(curve, tSegs, 1.0, rSegs, false);
    const pos = g.attributes.position;
    const _c = new THREE.Vector3();
    const _p = new THREE.Vector3();
    for (let i = 0; i <= tSegs; i++) {
      const u = i / tSegs;
      curve.getPointAt(u, _c);
      const rad = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(u, 0.86));
      for (let j = 0; j <= rSegs; j++) {
        const idx = i * (rSegs + 1) + j;
        _p.fromBufferAttribute(pos, idx).sub(_c).multiplyScalar(rad).add(_c);
        pos.setXYZ(idx, _p.x, _p.y, _p.z);
      }
    }
    g.computeVertexNormals();
    return g;
  };

  const tubSegs = 160;
  const radSegs = 28;
  const bodyGeo = new THREE.TubeGeometry(dragonCurve, tubSegs, 0.29, radSegs, false);
  const bPos = bodyGeo.attributes.position;
  const _v = new THREE.Vector3();
  for (let i = 0; i <= tubSegs; i++) {
    const t = i / tubSegs;
    const center = dragonCurve.getPointAt(t);
    const taper = Math.max(0.14, 1.16 - Math.pow(t, 1.22) * 1.02);
    for (let j = 0; j <= radSegs; j++) {
      const idx = i * (radSegs + 1) + j;
      _v.fromBufferAttribute(bPos, idx).sub(center).multiplyScalar(taper).add(center);
      bPos.setXYZ(idx, _v.x, _v.y, _v.z);
    }
  }
  bodyGeo.computeVertexNormals();
  const dragonBodyMesh = new THREE.Mesh(bodyGeo, dragonScaleMat);
  dragonBodyMesh.castShadow = true;
  dragonBodyMesh.receiveShadow = true;
  dragonCoil.add(dragonBodyMesh);

  const dragonVeinMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uBoost: { value: 0.35 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position + normal * 0.006;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uBoost;
      varying vec2 vUv;
      void main() {
        float pulseWave = pow(0.5 + 0.5 * sin(vUv.x * 16.0 - uTime * 3.8), 3.0);
        float veinNet = pow(abs(sin(vUv.x * 46.0 + sin(vUv.y * 18.84) * 1.6)), 10.0);
        float mask = veinNet * (0.2 + 0.65 * pulseWave);
        vec3 col = mix(vec3(0.94, 0.75, 0.31), vec3(1.0, 0.97, 0.86), pulseWave);
        gl_FragColor = vec4(col * mask * uBoost, mask * 0.22 * uBoost);
      }
    `
  });
  dragonCoil.add(new THREE.Mesh(bodyGeo, dragonVeinMat));

  const bodySparkCount = 38;
  const bodySparkPos = new Float32Array(bodySparkCount * 3);
  for (let i = 0; i < bodySparkCount; i++) {
    const bp = dragonCurve.getPointAt(i / bodySparkCount);
    bodySparkPos[i * 3] = bp.x + (Math.random() - 0.5) * 0.48;
    bodySparkPos[i * 3 + 1] = bp.y + (Math.random() - 0.5) * 0.48;
    bodySparkPos[i * 3 + 2] = bp.z + (Math.random() - 0.5) * 0.48;
  }
  const bodySparkGeo = new THREE.BufferGeometry();
  bodySparkGeo.setAttribute('position', new THREE.BufferAttribute(bodySparkPos, 3));
  dragonCoil.add(
    new THREE.Points(
      bodySparkGeo,
      new THREE.PointsMaterial({
        map: createSoftGlowSprite('rgba(255,248,220,0.9)', 'rgba(240,190,80,0.55)', 'rgba(0,0,0,0)'),
        size: 0.12,
        transparent: true,
        opacity: 0.46,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    )
  );

  const createFlameFinGeo = (width = 0.72, height = 0.62, sweep = 0.38, curl = 0.08) => {
    const uSegs = 6, vSegs = 8;
    const verts = [], uvs = [], indices = [];
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs;
      for (let iu = 0; iu <= uSegs; iu++) {
        const u = iu / uSegs;
        verts.push(
          (u - 0.5) * width * (1.0 - v * 0.36) - sweep * Math.pow(v, 1.45),
          -0.05 + v * height,
          Math.sin(u * Math.PI) * width * 0.09 + Math.sin(v * Math.PI) * curl
        );
        uvs.push(u, v);
      }
    }
    for (let iv = 0; iv < vSegs; iv++) {
      for (let iu = 0; iu < uSegs; iu++) {
        const a = iv * (uSegs + 1) + iu, b = a + 1, c = a + uSegs + 1, d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  };

  const flameFinMainGeo = createFlameFinGeo(0.76, 0.72, 0.42, 0.07);
  const flameFinFlankGeo = createFlameFinGeo(0.58, 0.46, 0.32, 0.09);

  const finCount = 60;
  const _finFwd = new THREE.Vector3();
  const _finUp = new THREE.Vector3();
  const _finSide = new THREE.Vector3();
  const _worldUp = new THREE.Vector3(0, 1, 0);
  const _coilCenter = new THREE.Vector3(0, 3.0, -1.55);
  const _finMat4 = new THREE.Matrix4();

  for (let i = 0; i < finCount; i++) {
    const t = i / (finCount - 1);
    const pt = dragonCurve.getPointAt(t);
    const tan = dragonCurve.getTangentAt(t);
    const bodyR = Math.max(0.045, 0.29 * (1.16 - Math.pow(t, 1.22) * 1.02));
    const finScale = Math.max(0.32, 1.18 - t * 0.86);
    _finFwd.copy(tan).negate().normalize();
    _finUp.copy(_worldUp).addScaledVector(_finFwd, -_worldUp.dot(_finFwd));
    if (_finUp.lengthSq() < 0.02) {
      _finUp.subVectors(pt, _coilCenter).addScaledVector(_finFwd, -_finUp.dot(_finFwd));
    }
    _finUp.normalize();
    _finSide.crossVectors(_finFwd, _finUp).normalize();
    _finMat4.makeBasis(_finFwd, _finUp, _finSide);

    const fin = new THREE.Mesh(flameFinMainGeo, dragonFlameMat);
    fin.quaternion.setFromRotationMatrix(_finMat4);
    fin.position.copy(pt).addScaledVector(_finUp, bodyR * 0.52);
    fin.scale.set(finScale * 1.15, finScale * 1.05, finScale);
    dragonCoil.add(fin);

    if (i % 2 === 0 && t < 0.88) {
      [-1, 1].forEach((side) => {
        const flank = new THREE.Mesh(flameFinFlankGeo, dragonFlameMat);
        flank.quaternion.setFromRotationMatrix(_finMat4);
        flank.rotateX(side * 0.42);
        flank.position.copy(pt).addScaledVector(_finUp, bodyR * 0.46).addScaledVector(_finSide, side * bodyR * 0.34);
        flank.scale.set(finScale * 0.96, finScale * 0.86, finScale);
        dragonCoil.add(flank);
      });
    }
  }

  // Tail tuft
  const tailTipPos = dragonCurve.getPointAt(1.0);
  const tailTan = dragonCurve.getTangentAt(1.0);
  const tailGroup = new THREE.Group();
  tailGroup.position.copy(tailTipPos);
  tailGroup.lookAt(tailTipPos.clone().add(tailTan));
  dragonCoil.add(tailGroup);
  [0, 1, 2, 3, 4].forEach((idx) => {
    const tuft = new THREE.Mesh(flameFinMainGeo, dragonFlameMat);
    const sc = 0.85 - idx * 0.1;
    tuft.scale.set(sc * 1.05, sc * 1.25, sc * 0.85);
    tuft.rotation.set(0.28 + idx * 0.16, Math.PI * 0.5 + (idx - 2) * 0.32, (idx - 2) * 0.24);
    tailGroup.add(tuft);
  });

  // Clawed limbs
  [0.22, 0.38].forEach((lt, idx) => {
    const pt = dragonCurve.getPointAt(lt);
    const side = idx === 0 ? -1 : 1;
    const limb = new THREE.Group();
    limb.position.set(pt.x + side * 0.2, pt.y - 0.14, pt.z + 0.12);
    limb.rotation.set(0.55, 0, side * 0.42);
    limb.add(new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.5, 8), dragonScaleMat));
    [-0.048, 0, 0.048].forEach((cx) => {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.19, 6), dragonFangMat);
      claw.position.set(cx, -0.27, 0.06);
      claw.rotation.x = 0.72;
      limb.add(claw);
    });
    dragonCoil.add(limb);
  });

  // Sculpted Eastern dragon head
  const dHead = new THREE.Group();
  dHead.position.copy(coilPoints[0]);
  dHead.lookAt(new THREE.Vector3(0.0, 0.22, 5.4));
  dHead.scale.setScalar(1.86);
  dragonCoil.add(dHead);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.225, 24, 18), dragonScaleMat);
  cranium.scale.set(0.96, 0.78, 1.28);
  cranium.position.set(0, 0.03, 0.02);
  dHead.add(cranium);

  const cheekPlateGeo = new THREE.ConeGeometry(0.11, 0.34, 6);
  [-1, 1].forEach((side) => {
    const cheek = new THREE.Mesh(cheekPlateGeo, dragonScaleMat);
    cheek.position.set(side * 0.195, -0.02, -0.02);
    cheek.rotation.set(-Math.PI * 0.56, side * 0.35, side * -0.4);
    cheek.scale.set(0.65, 1.0, 1.1);
    dHead.add(cheek);
  });

  const snoutShape = new THREE.Shape();
  snoutShape.moveTo(0.08, -0.02);
  snoutShape.lineTo(0.68, -0.01);
  snoutShape.lineTo(0.75, 0.03);
  snoutShape.lineTo(0.62, 0.115);
  snoutShape.lineTo(0.08, 0.155);
  snoutShape.closePath();
  const snoutWedgeGeo = new THREE.ExtrudeGeometry(snoutShape, {
    depth: 0.21, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.024, bevelSegments: 3
  });
  snoutWedgeGeo.translate(0, 0, -0.105);
  snoutWedgeGeo.rotateY(-Math.PI / 2);
  const snPos = snoutWedgeGeo.attributes.position;
  for (let i = 0; i < snPos.count; i++) {
    const sz = snPos.getZ(i);
    const tf = THREE.MathUtils.clamp((sz - 0.1) / 0.65, 0, 1);
    snPos.setX(i, snPos.getX(i) * (1.0 - tf * 0.42));
    snPos.setY(i, snPos.getY(i) * (1.0 - tf * 0.14));
  }
  snoutWedgeGeo.computeVertexNormals();
  dHead.add(new THREE.Mesh(snoutWedgeGeo, dragonScaleMat));

  const nasalCrest = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.042, 0.56), dragonAntlerMat);
  nasalCrest.position.set(0, 0.125, 0.36);
  nasalCrest.rotation.x = 0.095;
  dHead.add(nasalCrest);

  const nostrilCavMat = new THREE.MeshStandardMaterial({ color: 0x1e0902, roughness: 0.95 });
  [-1, 1].forEach((side) => {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), dragonScaleMat);
    hood.scale.set(0.85, 0.72, 1.35);
    hood.position.set(side * 0.068, 0.052, 0.64);
    hood.rotation.y = side * 0.32;
    dHead.add(hood);
    const cavity = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), nostrilCavMat);
    cavity.position.set(side * 0.064, 0.045, 0.708);
    dHead.add(cavity);
  });

  const throatGlow = new THREE.Mesh(
    new THREE.CircleGeometry(0.072, 16),
    new THREE.MeshBasicMaterial({
      color: 0xffc864, transparent: true, opacity: 0.34,
      blending: THREE.AdditiveBlending, depthWrite: false
    })
  );
  throatGlow.position.set(0, -0.045, 0.24);
  dHead.add(throatGlow);

  const dJaw = new THREE.Group();
  dJaw.position.set(0, -0.085, 0.08);
  dJaw.rotation.x = 0.32;
  dHead.add(dJaw);

  const jawShape = new THREE.Shape();
  jawShape.moveTo(0.0, 0.02); jawShape.lineTo(0.56, 0.015); jawShape.lineTo(0.62, -0.028);
  jawShape.lineTo(0.46, -0.068); jawShape.lineTo(0.0, -0.07); jawShape.closePath();
  const jawGeo = new THREE.ExtrudeGeometry(jawShape, {
    depth: 0.16, bevelEnabled: true, bevelThickness: 0.032, bevelSize: 0.018, bevelSegments: 2
  });
  jawGeo.translate(0, 0, -0.08);
  jawGeo.rotateY(-Math.PI / 2);
  const jPos = jawGeo.attributes.position;
  for (let i = 0; i < jPos.count; i++) {
    const tf = THREE.MathUtils.clamp(jPos.getZ(i) / 0.6, 0, 1);
    jPos.setX(i, jPos.getX(i) * (1.0 - tf * 0.45));
  }
  jawGeo.computeVertexNormals();
  dJaw.add(new THREE.Mesh(jawGeo, dragonScaleMat));

  [
    [0.088, 0.57, 0.017, 0.092],
    [0.072, 0.47, 0.012, 0.056],
    [0.076, 0.38, 0.012, 0.054],
    [0.082, 0.29, 0.012, 0.052],
    [0.042, 0.62, 0.011, 0.05]
  ].forEach(([fx, fz, fr, fh]) => {
    [-1, 1].forEach((side) => {
      const topFang = new THREE.Mesh(new THREE.ConeGeometry(fr, fh, 6), dragonFangMat);
      topFang.position.set(side * fx, -0.048, fz);
      topFang.rotation.set(Math.PI + 0.1, 0, side * 0.08);
      dHead.add(topFang);

      const botFang = new THREE.Mesh(new THREE.ConeGeometry(fr * 0.85, fh * 0.78, 6), dragonFangMat);
      botFang.position.set(side * fx * 0.84, 0.036, fz - 0.06);
      botFang.rotation.set(-0.14, 0, side * -0.08);
      dJaw.add(botFang);
    });
  });

  [-0.05, 0, 0.05].forEach((bx, idx) => {
    const beard = new THREE.Mesh(flameFinFlankGeo, dragonFlameMat);
    beard.scale.set(0.36, 0.46 + (idx === 1 ? 0.12 : 0), 0.38);
    beard.position.set(bx, -0.075, 0.34);
    beard.rotation.set(Math.PI + 0.38, Math.PI * 0.5, bx * -2.2);
    dJaw.add(beard);
  });

  for (let m = 0; m < 12; m++) {
    const a = (m / 11 - 0.5) * Math.PI * 1.5;
    const mane = new THREE.Mesh(flameFinMainGeo, dragonFlameMat);
    mane.scale.set(0.46, 0.58 + (m % 2) * 0.14, 0.42);
    mane.position.set(Math.sin(a) * 0.215, Math.cos(a) * 0.165 + 0.025, -0.15);
    mane.rotation.set(-0.62, Math.PI * 0.5 + a * 0.48, -a * 0.85);
    dHead.add(mane);
  }

  const whiskerPivots = [];
  const eyeSocketMat = new THREE.MeshStandardMaterial({ color: 0x160a02, roughness: 0.9 });
  const eyeIrisMat = new THREE.MeshBasicMaterial({ color: 0xffc633 });
  const eyePupilMat = new THREE.MeshBasicMaterial({ color: 0x260b00 });

  [-1, 1].forEach((side) => {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), eyeSocketMat);
    socket.scale.set(0.95, 0.72, 1.0);
    socket.position.set(side * 0.148, 0.088, 0.185);
    dHead.add(socket);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 12), eyeIrisMat);
    eye.position.set(side * 0.158, 0.084, 0.205);
    dHead.add(eye);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), eyePupilMat);
    pupil.scale.set(0.38, 1.15, 0.65);
    pupil.position.set(side * 0.166, 0.084, 0.238);
    dHead.add(pupil);

    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.055, 0.112, 0.3),
      new THREE.Vector3(side * 0.175, 0.162, 0.19),
      new THREE.Vector3(side * 0.255, 0.18, -0.02)
    ]);
    dHead.add(new THREE.Mesh(createTaperedTubeGeo(browCurve, 14, 8, 0.036, 0.012), dragonScaleMat));

    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.27, 6), dragonScaleMat);
    ear.position.set(side * 0.235, 0.085, -0.09);
    ear.rotation.set(-0.92, side * 0.28, side * -0.96);
    ear.scale.set(0.85, 1.0, 0.55);
    dHead.add(ear);

    const antlerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.115, 0.155, -0.04),
      new THREE.Vector3(side * 0.265, 0.43, -0.28),
      new THREE.Vector3(side * 0.225, 0.72, -0.68),
      new THREE.Vector3(side * 0.32, 0.92, -0.96)
    ]);
    dHead.add(new THREE.Mesh(createTaperedTubeGeo(antlerCurve, 26, 9, 0.042, 0.008), dragonAntlerMat));

    const branch1 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.24, 0.37, -0.23),
      new THREE.Vector3(side * 0.41, 0.54, -0.35),
      new THREE.Vector3(side * 0.48, 0.68, -0.42)
    ]);
    dHead.add(new THREE.Mesh(createTaperedTubeGeo(branch1, 14, 7, 0.024, 0.005), dragonAntlerMat));

    const branch2 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.24, 0.62, -0.56),
      new THREE.Vector3(side * 0.12, 0.78, -0.69),
      new THREE.Vector3(side * 0.1, 0.9, -0.78)
    ]);
    dHead.add(new THREE.Mesh(createTaperedTubeGeo(branch2, 14, 7, 0.019, 0.004), dragonAntlerMat));

    const wPivot = new THREE.Group();
    wPivot.position.set(side * 0.105, 0.018, 0.62);
    dHead.add(wPivot);
    const whiskerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.24, -0.06, 0.02),
      new THREE.Vector3(side * 0.5, -0.26, -0.2),
      new THREE.Vector3(side * 0.72, -0.14, -0.48)
    ]);
    wPivot.add(new THREE.Mesh(createTaperedTubeGeo(whiskerCurve, 26, 7, 0.02, 0.003), dragonAntlerMat));
    whiskerPivots.push(wPivot);
  });

  const mouthSocket = new THREE.Object3D();
  mouthSocket.position.set(0, -0.045, 0.48);
  dHead.add(mouthSocket);

  return {
    dragonCoil,
    dragonVeinMat,
    dHead,
    dJaw,
    mouthSocket,
    whiskerPivots,
    dHeadBasePos: dHead.position.clone(),
    dHeadBaseQuat: dHead.quaternion.clone(),
    dJawBaseRotX: dJaw.rotation.x
  };
}
