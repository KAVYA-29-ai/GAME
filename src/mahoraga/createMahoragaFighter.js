// @ts-nocheck
import * as THREE from 'three';
import {
  ANCHORS,
  MahoragaAudio,
  createProceduralTextures,
  createHeadAndWings,
  createDharmaWheel,
  createTorsoAndArms,
  createHakamaAndLegs,
} from './MahoragaShowcase';

import { createWheelOfSeverance } from './WheelOfSeverance';

/**
 * Modular Fight Arena factory reusing MahoragaShowcase's exact high-poly rig & PBR textures.
 * Zero duplicate character geometry. Includes Sword Combo, Ground Slam, Wheel Adapt,
 * and the bespoke Wheel of Severance ultimate (arena-safe).
 */
export function createMahoragaFighter(options = {}) {
  const {
    scene,
    anisotropy = 8,
    arenaRadius = 8.2,
    onImpact = () => {},
    onSeveranceUi = null,
    onVoidDarkness = null,
  } = options;

  const audio = new MahoragaAudio();
  const textures = createProceduralTextures(Math.min(8, anisotropy));

  // Subsurface warmth so Mahoraga pops crisply inside the dark Fight Arena
  const attachWarmRim = (mat, strength = 1.0) => {
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `
        #include <lights_fragment_end>
        vec3 nV = normalize(normal);
        vec3 vV = normalize(vViewPosition);
        float fresnel = pow(1.0 - max(dot(nV, vV), 0.0), 2.4);
        vec3 rimTint = vec3(0.82, 0.88, 0.96);
        vec3 sssTint = vec3(0.92, 0.56, 0.44);
        reflectedLight.directDiffuse += (sssTint * 0.09 + rimTint * 0.24 * fresnel) * ${strength.toFixed(2)};
        `
      );
    };
    mat.customProgramCacheKey = () => `mahoraga-arena-rim-${strength.toFixed(2)}`;
  };

  const mats = {
    skin: new THREE.MeshPhysicalMaterial({
      color: 0xd0cdc6,
      map: textures.skinMap,
      normalMap: textures.skinNormalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: textures.skinRoughMap,
      roughness: 0.92,
      displacementMap: textures.skinDisplacementMap,
      displacementScale: 0.007,
      displacementBias: -0.0035,
      aoMap: textures.skinAoMap,
      aoMapIntensity: 0.75,
      metalness: 0.0,
      sheen: 0.14,
      sheenRoughness: 0.85,
      sheenColor: new THREE.Color('#e8d2c8'),
    }),
    skinHead: new THREE.MeshPhysicalMaterial({
      color: 0xd0cdc6,
      map: textures.skinMap,
      normalMap: textures.skinNormalMap,
      normalScale: new THREE.Vector2(0.72, 0.72),
      roughnessMap: textures.skinRoughMap,
      roughness: 0.92,
      displacementMap: textures.skinDisplacementMap,
      displacementScale: 0.0055,
      displacementBias: -0.0028,
      aoMap: textures.skinAoMap,
      aoMapIntensity: 0.78,
      metalness: 0.0,
      sheen: 0.14,
      sheenRoughness: 0.85,
      sheenColor: new THREE.Color('#e8d2c8'),
      vertexColors: true,
    }),
    boneWing: new THREE.MeshPhysicalMaterial({
      color: 0xd2cec6,
      map: textures.boneMap,
      normalMap: textures.boneNormalMap,
      normalScale: new THREE.Vector2(0.62, 0.62),
      roughnessMap: textures.boneRoughMap,
      roughness: 0.88,
      aoMap: textures.skinAoMap,
      aoMapIntensity: 0.42,
      metalness: 0.0,
      vertexColors: true,
    }),
    hakama: new THREE.MeshStandardMaterial({
      color: 0x181a22,
      map: textures.hakamaMap,
      normalMap: textures.hakamaNormalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: textures.hakamaRoughMap,
      roughness: 0.95,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
    sash: new THREE.MeshStandardMaterial({
      color: 0xdedad2,
      map: textures.linenMap,
      normalMap: textures.linenNormalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: textures.linenRoughMap,
      roughness: 0.95,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xebc049,
      map: textures.goldMap,
      roughnessMap: textures.goldRoughMap,
      normalMap: textures.goldNormalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.28,
      metalness: 0.78,
      emissive: new THREE.Color(0x3a2800),
      emissiveIntensity: 0.55,
    }),
    goldHandle: new THREE.MeshStandardMaterial({
      color: 0xf4c954,
      map: textures.goldMap,
      roughnessMap: textures.goldRoughMap,
      normalMap: textures.goldNormalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.24,
      metalness: 0.82,
      emissive: new THREE.Color(0xffb732),
      emissiveIntensity: 0.35,
      toneMapped: false,
    }),
    bronzeGold: new THREE.MeshStandardMaterial({
      color: 0xd09b38,
      map: textures.goldMap,
      roughnessMap: textures.goldRoughMap,
      normalMap: textures.goldNormalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughness: 0.38,
      metalness: 0.72,
      emissive: new THREE.Color(0x281a00),
      emissiveIntensity: 0.35,
    }),
    ivory: new THREE.MeshStandardMaterial({
      color: 0xf0ebe2,
      roughness: 0.32,
      metalness: 0.04,
    }),
    socket: new THREE.MeshStandardMaterial({
      color: 0x07070a,
      roughness: 0.95,
      metalness: 0.0,
    }),
    bladeSilver: new THREE.MeshStandardMaterial({
      color: 0xe6edf5,
      roughness: 0.18,
      metalness: 0.85,
      emissive: new THREE.Color(0x162630),
      emissiveIntensity: 0.35,
    }),
    bladeGlow: new THREE.MeshStandardMaterial({
      color: 0xe6fbff,
      emissive: new THREE.Color(0x9befff),
      emissiveIntensity: 1.55,
      roughness: 0.15,
      metalness: 0.2,
      toneMapped: false,
    }),
  };

  attachWarmRim(mats.skin, 1.0);
  attachWarmRim(mats.skinHead, 1.1);
  attachWarmRim(mats.boneWing, 0.75);

  const flashableMats = [
    mats.skin,
    mats.skinHead,
    mats.boneWing,
    mats.hakama,
    mats.sash,
    mats.ivory,
  ];
  const origEmissive = flashableMats.map((m) => ({
    color: m.emissive ? m.emissive.clone() : new THREE.Color(0),
    intensity: m.emissiveIntensity || 0,
  }));

  // === ASSEMBLE RIG (Matches MahoragaShowcase.jsx proportions exactly) ===
  const rig = new THREE.Group();
  rig.name = 'MahoragaFighter';
  rig.scale.setScalar(0.96);
  scene.add(rig);

  const hakamaRig = createHakamaAndLegs(mats);
  rig.add(hakamaRig.group);

  const spinePivot = new THREE.Group();
  spinePivot.position.set(0, 0.1, 0);
  hakamaRig.group.add(spinePivot);

  const torsoRig = createTorsoAndArms(mats);
  spinePivot.add(torsoRig.group);
  scene.add(torsoRig.swordRig.slashArc);

  const headRig = createHeadAndWings(mats);
  headRig.group.position.set(0, 1.07, 0.04);
  headRig.group.scale.setScalar(1.15);
  spinePivot.add(headRig.group);

  const wheelRig = createDharmaWheel(mats);
  wheelRig.group.position.set(0, ANCHORS.WHEEL_Y - ANCHORS.PELVIS_Y - 0.1, -0.22);
  wheelRig.group.rotation.set(Math.PI * 0.28, 0, 0);
  spinePivot.add(wheelRig.group);

  // Subtle local halo light so Dharma Wheel & gold cuffs glint inside dark Fight Arena
  const wheelLight = new THREE.PointLight(0xffd27a, 1.6, 5.5, 1.6);
  wheelLight.position.set(0, 3.2, -0.15);
  rig.add(wheelLight);

  // Enable shadows & uv2 for AO
  rig.traverse((obj) => {
    if (obj.isMesh && !obj.userData.noOutline) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (obj.geometry && obj.geometry.attributes.uv && !obj.geometry.attributes.uv2) {
        obj.geometry.setAttribute('uv2', obj.geometry.attributes.uv);
      }
    }
  });

  // === GROUND SLAM RING VFX ===
  const slamRingGeo = new THREE.RingGeometry(0.45, 0.92, 48);
  const slamRingMat = new THREE.MeshBasicMaterial({
    color: 0xbff6ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const slamRing = new THREE.Mesh(slamRingGeo, slamRingMat);
  slamRing.rotation.x = -Math.PI / 2;
  slamRing.position.y = 0.06;
  scene.add(slamRing);

  // === ADAPT SHOCKWAVE DOME/RING VFX ===
  const adaptFloorGeo = new THREE.RingGeometry(0.5, 1.08, 48);
  const adaptFloorMat = new THREE.MeshBasicMaterial({
    color: 0xffd257,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const adaptFloorRing = new THREE.Mesh(adaptFloorGeo, adaptFloorMat);
  adaptFloorRing.rotation.x = -Math.PI / 2;
  adaptFloorRing.position.y = 0.08;
  scene.add(adaptFloorRing);

  // === WHEEL OF SEVERANCE [L] (Bespoke arena-safe ultimate) ===
  const wheelSeverance = createWheelOfSeverance(scene, audio, { arenaMode: true });
  const sevEnv = {
    setDarkness: (d) => {
      if (onVoidDarkness) onVoidDarkness(d);
    },
  };

  // === COMBAT & ANIMATION STATE ===
  let state = 'idle';
  let stateTimer = 0;
  let slashComboStep = 0;
  let slashImpactFired = false;
  let slamImpactFired = false;
  let adaptImpactFired = false;
  let defeated = false;
  let hitFlash = 0;
  let recoilPitch = 0;

  let walkPhase = 0;
  let wheelAngle = 0;
  let wheelTargetAngle = 0;
  let wheelVel = 0;
  let handleFlare = 0;
  let adaptRingLife = 0;
  let adaptFloorLife = 0;
  let slamRingLife = 0;
  let sevPose = null;
  let lungeVel = 0;
  let cameraShake = 0;

  const moveVel = new THREE.Vector3();
  const kbVel = new THREE.Vector3();
  const camFwd = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const tmpR = new THREE.Vector3();
  const tmpL = new THREE.Vector3();

  const triggerSlash = () => {
    slashComboStep = (slashComboStep % 3) + 1;
    state = 'slash';
    stateTimer = 0;
    slashImpactFired = false;
    lungeVel = slashComboStep === 3 ? 6.8 : 4.2;
    torsoRig.swordRig.slashMat.opacity = 0.94;
    torsoRig.swordRig.slashArc.position.set(rig.position.x, 1.92, rig.position.z);
    const rx = slashComboStep === 1 ? -0.25 : slashComboStep === 2 ? 0.3 : 0.05;
    const rz = slashComboStep === 1 ? 0.2 : slashComboStep === 2 ? -0.24 : 0.0;
    torsoRig.swordRig.slashArc.rotation.set(rx, rig.rotation.y, rz);
    audio.playSlash(slashComboStep === 1 ? 1.0 : slashComboStep === 2 ? 1.18 : 0.86);
  };

  const triggerSlam = () => {
    state = 'slam';
    stateTimer = 0;
    slamImpactFired = false;
    lungeVel = 3.2;
  };

  const triggerAdapt = () => {
    state = 'adapt';
    stateTimer = 0;
    adaptImpactFired = false;
    wheelTargetAngle += Math.PI / 4; // Sacred 45-degree click
    handleFlare = 1.0;
    adaptRingLife = 1.0;
    adaptFloorLife = 1.0;
    audio.playAdaptChime();
  };

  const triggerSummon = (targetWorldPos = null) => {
    if (wheelSeverance.isActive()) return;
    if (targetWorldPos) {
      const dx = targetWorldPos.x - rig.position.x;
      const dz = targetWorldPos.z - rig.position.z;
      if (Math.hypot(dx, dz) > 0.01) {
        rig.rotation.y = Math.atan2(dx, dz);
      }
    }
    state = 'summon';
    stateTimer = 0;
    sevPose = 'freeze';
    wheelTargetAngle += Math.PI * 1.5;
    handleFlare = 1.4;
    adaptRingLife = 1.0;
    wheelSeverance.start(rig, targetWorldPos);
  };

  const triggerState = (next, targetWorldPos = null) => {
    if (defeated && next !== 'idle') return;
    if (next === 'idle') {
      state = 'idle';
      stateTimer = 0;
      sevPose = null;
      wheelSeverance.cancel(sevEnv, onSeveranceUi);
      return;
    }
    // Never allow Space/E/F to interrupt an active Wheel of Severance (would strand circles & UI!)
    if (wheelSeverance.isActive() || state === 'summon') return;
    if (next === 'slash') triggerSlash();
    else if (next === 'slam') triggerSlam();
    else if (next === 'adapt') triggerAdapt();
    else if (next === 'summon') triggerSummon(targetWorldPos);
  };

  const update = (rawDt, t, camera, input = { forward: 0, right: 0, run: false }) => {
    const dt = Math.min(rawDt, 0.05);
    const inF = defeated ? 0 : input.forward || 0;
    const inR = defeated ? 0 : input.right || 0;
    const inRun = Boolean(input.run);
    const isMovingInput = Math.hypot(inF, inR) > 0.05;

    const lockedInAction =
      state === 'slash' || state === 'slam' || state === 'adapt' || state === 'summon';

    // Movement
    let desiredX = 0;
    let desiredZ = 0;
    if (!defeated && !lockedInAction && isMovingInput && camera) {
      camera.getWorldDirection(camFwd);
      camFwd.y = 0;
      if (camFwd.lengthSq() > 1e-5) camFwd.normalize();
      camRight.crossVectors(camFwd, THREE.Object3D.DEFAULT_UP).normalize();
      const len = Math.hypot(inF, inR) || 1;
      const speed = inRun ? 4.35 : 2.3;
      desiredX = ((camFwd.x * inF + camRight.x * inR) / len) * speed;
      desiredZ = ((camFwd.z * inF + camRight.z * inR) / len) * speed;
      state = inRun ? 'run' : 'walk';
    } else if (!defeated && !lockedInAction && (state === 'walk' || state === 'run')) {
      state = 'idle';
    }

    moveVel.x = THREE.MathUtils.lerp(moveVel.x, desiredX, Math.min(1, dt * 9));
    moveVel.z = THREE.MathUtils.lerp(moveVel.z, desiredZ, Math.min(1, dt * 9));

    if (dt > 0) {
      rig.position.x += moveVel.x * dt;
      rig.position.z += moveVel.z * dt;

      if (Math.hypot(moveVel.x, moveVel.z) > 0.08 && !lockedInAction) {
        const targetYaw = Math.atan2(moveVel.x, moveVel.z);
        let diff = targetYaw - rig.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        rig.rotation.y += diff * Math.min(1, dt * 9);
      }

      if (Math.abs(lungeVel) > 0.02) {
        rig.position.x += Math.sin(rig.rotation.y) * lungeVel * dt;
        rig.position.z += Math.cos(rig.rotation.y) * lungeVel * dt;
        lungeVel *= Math.pow(0.04, dt);
      }

      if (kbVel.lengthSq() > 0.001) {
        rig.position.x += kbVel.x * dt;
        rig.position.z += kbVel.z * dt;
        kbVel.multiplyScalar(Math.exp(-8.5 * dt));
      }

      const d = Math.hypot(rig.position.x, rig.position.z);
      if (d > arenaRadius) {
        rig.position.x *= arenaRadius / d;
        rig.position.z *= arenaRadius / d;
      }
    }

    // Advance action timers & fire exact combat impact callbacks
    stateTimer += dt;
    let actionShake = 0;

    if (state === 'slash') {
      if (!slashImpactFired && stateTimer >= 0.19) {
        slashImpactFired = true;
        actionShake = 0.14;
        onImpact(`slash${slashComboStep}`);
      }
      if (stateTimer >= 0.48) {
        state = 'idle';
        stateTimer = 0;
      }
    } else if (state === 'slam') {
      if (!slamImpactFired && stateTimer >= 0.42) {
        slamImpactFired = true;
        slamRing.position.set(
          rig.position.x + Math.sin(rig.rotation.y) * 0.9,
          0.07,
          rig.position.z + Math.cos(rig.rotation.y) * 0.9
        );
        slamRingLife = 1.0;
        cameraShake = Math.max(cameraShake, 0.34);
        actionShake = 0.34;
        audio.playSlam();
        onImpact('slam');
      }
      if (stateTimer >= 0.92) {
        state = 'idle';
        stateTimer = 0;
      }
    } else if (state === 'adapt') {
      if (!adaptImpactFired && stateTimer >= 0.28) {
        adaptImpactFired = true;
        adaptFloorRing.position.set(rig.position.x, 0.08, rig.position.z);
        cameraShake = Math.max(cameraShake, 0.24);
        actionShake = 0.24;
        onImpact('adapt');
      }
      if (stateTimer >= 0.95) {
        state = 'idle';
        stateTimer = 0;
      }
    } else if (state === 'summon') {
      const sevOut = wheelSeverance.update(dt, t, sevEnv, camera, rig, wheelRig, {
        onWheelClick: () => {
          wheelTargetAngle += Math.PI / 4;
          handleFlare = 1.25;
          adaptRingLife = 1.0;
        },
        onShake: (amt) => {
          cameraShake = Math.max(cameraShake, amt);
          actionShake = Math.max(actionShake, amt);
        },
        onSwordHit: (i) => {
          onImpact('severanceSword', i);
        },
        onClimax: () => {
          onImpact('severanceClimax');
        },
        onUi: onSeveranceUi || undefined,
        onDone: () => {
          if (state === 'summon') {
            state = 'idle';
            stateTimer = 0;
          }
          sevPose = null;
        },
      });
      sevPose = sevOut.pose;
      if (!wheelSeverance.isActive() && state === 'summon') {
        state = 'idle';
        stateTimer = 0;
        sevPose = null;
        if (onSeveranceUi) {
          onSeveranceUi({ active: false, phase: 'idle', title: '', flashOpacity: 0, vignetteOpacity: 0 });
        }
        sevEnv.setDarkness(0);
      }
    } else if (wheelSeverance.isActive()) {
      // Unbreakable safety net: if state ever drifted away from 'summon', clean up immediately!
      sevPose = null;
      wheelSeverance.cancel(sevEnv, onSeveranceUi);
    }

    // === SKELETAL MOTION POSE TARGETS ===
    const breath = Math.sin(t * 1.85);
    let pelvisRotY = -0.14;
    let spineX = 0.04 + breath * 0.022;
    let spineY = 0.14;
    let spineZ = 0.0;
    let headX = 0.03 - breath * 0.015;
    let headY = -0.02;

    let hipRX = -0.16;
    let hipRZ = -0.08;
    let kneeRX = 0.18;
    let ankRX = -0.02;

    let hipLX = 0.08;
    let hipLZ = 0.09;
    let kneeLX = 0.1;
    let ankLX = -0.18;

    let armRX = -0.08 + breath * 0.03;
    let armRY = 0.0;
    let armRZ = -0.22 - breath * 0.025;
    let elbRX = -0.34;

    let armLX = -0.26 + breath * 0.03;
    let armLY = -0.12;
    let armLZ = 0.28 + breath * 0.025;
    let elbLX = -0.68;

    let lerpSpeed = 0.13;
    let airLift = 0;

    if (defeated) {
      lerpSpeed = 0.08;
      spineX = 0.85;
      headX = 0.48;
      hipRX = -0.65;
      kneeRX = 1.25;
      hipLX = -0.45;
      kneeLX = 0.95;
      armRX = 0.2;
      armLX = 0.25;
      airLift = -0.52;
    } else if (state === 'walk' || state === 'run') {
      const isRun = state === 'run';
      walkPhase += dt * (isRun ? 9.5 : 5.2);
      const s = Math.sin(walkPhase);
      pelvisRotY = s * (isRun ? 0.12 : 0.06);
      spineX = isRun ? 0.22 : 0.09;
      spineY = -s * (isRun ? 0.16 : 0.08);
      hipRX = s * (isRun ? 0.56 : 0.32);
      hipLX = -s * (isRun ? 0.56 : 0.32);
      kneeRX = 0.2 + Math.max(0, -s) * (isRun ? 0.52 : 0.26);
      kneeLX = 0.2 + Math.max(0, s) * (isRun ? 0.52 : 0.26);
      ankRX = -0.12;
      ankLX = -0.12;
      armRX = -s * (isRun ? 0.45 : 0.2);
      armLX = s * (isRun ? 0.58 : 0.28);
      elbRX = -0.48;
      elbLX = -0.62;
    } else if (state === 'adapt') {
      const swell = Math.sin(Math.min(1, stateTimer / 0.95) * Math.PI);
      spineX = -0.12 * swell;
      headX = -0.16 * swell;
      armRZ = -0.22 - 0.36 * swell;
      armLZ = 0.28 + 0.36 * swell;
      airLift = 0.12 * swell;
    } else if (state === 'summon' && sevPose) {
      lerpSpeed = 0.22;
      if (sevPose === 'freeze') {
        spineX = -0.14;
        headX = -0.18;
        armRX = -1.65;
        armRZ = -0.32;
        elbRX = -0.45;
        armLX = -0.42;
        armLZ = 0.34;
        airLift = 0.08;
      } else if (sevPose === 'adaptHalo') {
        spineX = -0.2;
        headX = -0.22;
        armRX = -1.2;
        armRZ = -0.68;
        armLX = -1.05;
        armLZ = 0.68;
        airLift = 0.42;
      } else if (sevPose === 'iaijutsu') {
        spineX = 0.32;
        spineY = 0.52;
        headX = -0.14;
        headY = -0.45;
        armRX = -0.25;
        armRZ = 0.38;
        elbRX = -1.1;
        armLX = -0.68;
        armLZ = 0.28;
        hipRX = -0.32;
        hipLX = 0.22;
        kneeRX = 0.55;
        kneeLX = 0.42;
        airLift = 0;
      } else if (sevPose === 'dashDraw') {
        spineX = 0.38;
        spineY = 0.68;
        armRX = -1.42;
        armRZ = 0.62;
        elbRX = -0.35;
        airLift = 0.14;
      } else if (sevPose === 'slashPeak') {
        lerpSpeed = 0.45;
        spineX = 0.26;
        spineY = -0.72;
        armRX = -0.48;
        armRZ = -0.92;
        elbRX = -0.12;
        armLX = -0.28;
        armLZ = 0.72;
        airLift = 0.22;
      } else if (sevPose === 'resolve') {
        lerpSpeed = 0.14;
        spineX = 0.02;
        spineY = -0.18;
        armRX = -0.18;
        armRZ = -0.34;
        elbRX = -0.28;
        airLift = 0;
      }
    } else if (state === 'slash') {
      lerpSpeed = 0.28;
      if (stateTimer < 0.18) {
        spineY = slashComboStep === 2 ? -0.48 : 0.52;
        armRX = -1.55;
        armRZ = 0.45;
        elbRX = -0.58;
      } else if (stateTimer < 0.42) {
        spineX = 0.24;
        spineY = slashComboStep === 2 ? 0.54 : -0.62;
        armRX = -0.4;
        armRZ = -0.7;
        elbRX = -0.16;
      }
    } else if (state === 'slam') {
      lerpSpeed = 0.26;
      if (stateTimer < 0.4) {
        const u = stateTimer / 0.4;
        airLift = Math.sin(u * Math.PI) * 0.45;
        spineX = -0.24 * u;
        armRX = -2.25;
        armLX = -2.15;
        elbRX = -0.32;
        elbLX = -0.32;
      } else if (stateTimer < 0.72) {
        spineX = 0.44;
        armRX = -0.78;
        armLX = -0.72;
        hipRX = -0.38;
        hipLX = -0.28;
        kneeRX = 0.52;
        kneeLX = 0.46;
      }
    }

    recoilPitch = THREE.MathUtils.lerp(recoilPitch, 0, Math.min(1, dt * 10));
    spineX -= recoilPitch;

    const lp = (cur, tgt) => THREE.MathUtils.lerp(cur, tgt, lerpSpeed);
    hakamaRig.group.rotation.y = lp(hakamaRig.group.rotation.y, pelvisRotY);
    spinePivot.rotation.set(
      lp(spinePivot.rotation.x, spineX),
      lp(spinePivot.rotation.y, spineY),
      lp(spinePivot.rotation.z, spineZ)
    );
    headRig.group.rotation.x = lp(headRig.group.rotation.x, headX);
    headRig.group.rotation.y = lp(headRig.group.rotation.y, headY);

    // Living animation on all 4 eye-wings
    const wingBreath = Math.sin(t * 2.1) * 0.025;
    let wingUpperZ = wingBreath;
    let wingUpperY = 0;
    let wingUpperX = 0;
    let wingLowerZ = wingBreath * 0.7;
    let wingLowerY = wingBreath * 0.5;
    let wingLerp = 0.14;

    if (state === 'walk' || state === 'run') {
      const isRun = state === 'run';
      const sw = Math.sin(walkPhase);
      const bw = Math.abs(Math.cos(walkPhase));
      wingLerp = isRun ? 0.2 : 0.14;
      wingUpperZ = (isRun ? 0.12 : 0.05) + bw * (isRun ? 0.14 : 0.06);
      wingUpperY = (isRun ? 0.26 : 0.11) + sw * (isRun ? 0.1 : 0.05);
      wingUpperX = isRun ? -0.16 : -0.05;
      wingLowerZ = wingUpperZ * 0.78;
      wingLowerY = wingUpperY * 0.85;
    } else if (state === 'adapt') {
      const flare = Math.sin(Math.min(1, stateTimer / 0.95) * Math.PI);
      wingLerp = 0.22;
      wingUpperZ = 0.32 * flare;
      wingUpperY = -0.2 * flare;
      wingUpperX = 0.14 * flare;
      wingLowerZ = 0.24 * flare;
      wingLowerY = -0.16 * flare;
    } else if (state === 'summon' && sevPose) {
      wingLerp = 0.24;
      if (sevPose === 'freeze' || sevPose === 'adaptHalo') {
        wingUpperZ = 0.36;
        wingUpperY = -0.22;
        wingUpperX = 0.14;
        wingLowerZ = 0.28;
        wingLowerY = -0.16;
      } else if (sevPose === 'iaijutsu' || sevPose === 'dashDraw') {
        wingUpperZ = -0.12;
        wingUpperY = 0.38;
        wingUpperX = -0.14;
        wingLowerZ = -0.08;
        wingLowerY = 0.3;
      } else if (sevPose === 'slashPeak') {
        wingUpperZ = 0.42;
        wingUpperY = -0.26;
        wingUpperX = 0.18;
        wingLowerZ = 0.34;
        wingLowerY = -0.2;
      }
    } else if (state === 'slash') {
      wingLerp = 0.28;
      if (stateTimer < 0.18) {
        wingUpperZ = -0.1;
        wingUpperY = 0.34;
        wingUpperX = -0.12;
      } else {
        wingUpperZ = 0.24;
        wingUpperY = -0.12;
        wingUpperX = 0.08;
      }
      wingLowerZ = wingUpperZ * 0.75;
      wingLowerY = wingUpperY * 0.8;
    } else if (state === 'slam') {
      wingLerp = 0.24;
      if (stateTimer < 0.4) {
        const u = stateTimer / 0.4;
        wingUpperZ = 0.34 * u;
        wingUpperY = -0.14 * u;
        wingUpperX = 0.14 * u;
      } else {
        wingUpperZ = -0.16;
        wingUpperY = 0.28;
        wingUpperX = -0.18;
      }
      wingLowerZ = wingUpperZ * 0.75;
      wingLowerY = wingUpperY * 0.8;
    }

    const wLp = (cur, tgt) => THREE.MathUtils.lerp(cur, tgt, wingLerp);
    headRig.wings.upperR.rotation.set(
      wLp(headRig.wings.upperR.rotation.x, wingUpperX),
      wLp(headRig.wings.upperR.rotation.y, -wingUpperY),
      wLp(headRig.wings.upperR.rotation.z, -wingUpperZ)
    );
    headRig.wings.upperL.rotation.set(
      wLp(headRig.wings.upperL.rotation.x, wingUpperX),
      wLp(headRig.wings.upperL.rotation.y, wingUpperY),
      wLp(headRig.wings.upperL.rotation.z, wingUpperZ)
    );
    headRig.wings.lowerR.rotation.set(
      wLp(headRig.wings.lowerR.rotation.x, wingUpperX * 0.7),
      wLp(headRig.wings.lowerR.rotation.y, -wingLowerY),
      wLp(headRig.wings.lowerR.rotation.z, -wingLowerZ)
    );
    headRig.wings.lowerL.rotation.set(
      wLp(headRig.wings.lowerL.rotation.x, wingUpperX * 0.7),
      wLp(headRig.wings.lowerL.rotation.y, wingLowerY),
      wLp(headRig.wings.lowerL.rotation.z, wingLowerZ)
    );

    hakamaRig.legs.right.hip.rotation.x = lp(hakamaRig.legs.right.hip.rotation.x, hipRX);
    hakamaRig.legs.right.hip.rotation.z = lp(hakamaRig.legs.right.hip.rotation.z, hipRZ);
    hakamaRig.legs.right.knee.rotation.x = lp(hakamaRig.legs.right.knee.rotation.x, kneeRX);
    hakamaRig.legs.right.ankle.rotation.x = lp(hakamaRig.legs.right.ankle.rotation.x, ankRX);

    hakamaRig.legs.left.hip.rotation.x = lp(hakamaRig.legs.left.hip.rotation.x, hipLX);
    hakamaRig.legs.left.hip.rotation.z = lp(hakamaRig.legs.left.hip.rotation.z, hipLZ);
    hakamaRig.legs.left.knee.rotation.x = lp(hakamaRig.legs.left.knee.rotation.x, kneeLX);
    hakamaRig.legs.left.ankle.rotation.x = lp(hakamaRig.legs.left.ankle.rotation.x, ankLX);

    torsoRig.arms.right.shoulder.rotation.set(
      lp(torsoRig.arms.right.shoulder.rotation.x, armRX),
      lp(torsoRig.arms.right.shoulder.rotation.y, armRY),
      lp(torsoRig.arms.right.shoulder.rotation.z, armRZ)
    );
    torsoRig.arms.right.elbow.rotation.x = lp(torsoRig.arms.right.elbow.rotation.x, elbRX);

    torsoRig.arms.left.shoulder.rotation.set(
      lp(torsoRig.arms.left.shoulder.rotation.x, armLX),
      lp(torsoRig.arms.left.shoulder.rotation.y, armLY),
      lp(torsoRig.arms.left.shoulder.rotation.z, armLZ)
    );
    torsoRig.arms.left.elbow.rotation.x = lp(torsoRig.arms.left.elbow.rotation.x, elbLX);

    // Dynamic ground snap lock
    rig.updateMatrixWorld(true);
    hakamaRig.legs.right.soleAnchor.getWorldPosition(tmpR);
    hakamaRig.legs.left.soleAnchor.getWorldPosition(tmpL);
    const lowestFootY = Math.min(tmpR.y, tmpL.y);
    hakamaRig.group.position.y -= lowestFootY;
    hakamaRig.group.position.y += airLift;

    // Sash wind sway
    hakamaRig.sashes.forEach((s, i) => {
      s.rotation.x = -0.06 + Math.sin(t * 2.2 + i * 1.1) * 0.08 + Math.abs(moveVel.length()) * 0.08;
      s.rotation.z = Math.sin(t * 1.6 + i * 0.9) * 0.055;
    });

    // Dharma Wheel spring spin + hover bob
    const stiffness = 62.0;
    const damping = 9.2;
    const accel = (wheelTargetAngle - wheelAngle) * stiffness - wheelVel * damping;
    wheelVel += accel * dt;
    wheelAngle += wheelVel * dt;
    wheelRig.spin.rotation.z = wheelAngle;
    wheelRig.group.position.y = ANCHORS.WHEEL_Y - ANCHORS.PELVIS_Y - 0.1 + Math.sin(t * 1.7) * 0.045;

    if (adaptRingLife > 0) {
      adaptRingLife = Math.max(0, adaptRingLife - dt * 1.25);
      const s = 1.0 + (1 - adaptRingLife) * 2.8;
      wheelRig.adaptRing.scale.set(s, s, 1);
      wheelRig.adaptRingMat.opacity = Math.pow(adaptRingLife, 1.3) * 0.92;
    } else {
      wheelRig.adaptRingMat.opacity = 0;
    }

    if (adaptFloorLife > 0) {
      adaptFloorLife = Math.max(0, adaptFloorLife - dt * 1.3);
      const s = 1.0 + (1 - adaptFloorLife) * 7.2;
      adaptFloorRing.scale.set(s, s, 1);
      adaptFloorMat.opacity = adaptFloorLife * 0.85;
    } else {
      adaptFloorMat.opacity = 0;
    }

    if (handleFlare > 0) {
      handleFlare = Math.max(0, handleFlare - dt * 1.4);
    }
    mats.goldHandle.emissiveIntensity = 0.35 + handleFlare * 2.2;
    wheelLight.intensity = 1.6 + handleFlare * 2.8 + (state === 'summon' ? 2.2 : 0);

    // Ground slam ring
    if (slamRingLife > 0) {
      slamRingLife = Math.max(0, slamRingLife - dt * 1.45);
      const s = 1.0 + (1 - slamRingLife) * 7.8;
      slamRing.scale.set(s, s, 1);
      slamRingMat.opacity = slamRingLife * 0.85;
    } else {
      slamRingMat.opacity = 0;
    }

    // Wheel of Severance handles its own shader mandalas, phantom swords & bisection slash

    // Sword glow & slash ribbon fade
    mats.bladeGlow.emissiveIntensity =
      1.55 + Math.sin(t * 3.8) * 0.25 + (state === 'slash' || state === 'summon' ? 0.95 : 0);
    torsoRig.swordRig.slashMat.opacity = Math.max(0, torsoRig.swordRig.slashMat.opacity - dt * 4.2);

    // Hit flash
    if (hitFlash > 0) {
      hitFlash = Math.max(0, hitFlash - dt);
      const f = Math.min(1, hitFlash / 0.16);
      flashableMats.forEach((m) => {
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = 1.45 * f;
      });
    } else {
      flashableMats.forEach((m, i) => {
        m.emissive.copy(origEmissive[i].color);
        m.emissiveIntensity = origEmissive[i].intensity;
      });
    }

    cameraShake *= 0.86;
    const outShake = Math.max(cameraShake, actionShake);
    return {
      cameraShake: outShake,
      state,
    };
  };

  const dispose = () => {
    scene.remove(rig);
    scene.remove(torsoRig.swordRig.slashArc);
    scene.remove(slamRing);
    scene.remove(adaptFloorRing);
    wheelSeverance.dispose();

    const disposedGeos = new Set();
    const disposeObj = (root) => {
      root.traverse((obj) => {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
      });
    };
    disposeObj(rig);
    torsoRig.swordRig.slashArc.geometry.dispose();
    torsoRig.swordRig.slashMat.dispose();
    slamRingGeo.dispose();
    slamRingMat.dispose();
    adaptFloorGeo.dispose();
    adaptFloorMat.dispose();

    Object.values(mats).forEach((m) => m.dispose());
    Object.values(textures).forEach((tex) => {
      if (tex && typeof tex.dispose === 'function') tex.dispose();
    });
  };

  return {
    root: rig,
    getState: () => state,
    isSeveranceActive: () => wheelSeverance.isActive(),
    triggerState,
    setPosition: (x, y, z) => rig.position.set(x, y, z),
    flashHit: (kbX, kbZ) => {
      hitFlash = 0.28;
      recoilPitch = 0.34;
      kbVel.x += kbX;
      kbVel.z += kbZ;
      audio.playAdaptChime();
    },
    setDefeated: (dead) => {
      defeated = Boolean(dead);
      if (defeated && wheelSeverance.isActive()) {
        state = 'idle';
        sevPose = null;
        wheelSeverance.cancel(sevEnv, onSeveranceUi);
      }
    },
    update,
    dispose,
  };
}
