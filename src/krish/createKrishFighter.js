// @ts-nocheck
import * as THREE from 'three';
import {
  createKrishMaterials,
  createKrishRig,
  createDragonCoil,
  makeSpring,
  stepSpring
} from './krishModel';
import { createKrishVfxSystem } from './krishVfx';

export function createKrishFighter({
  scene,
  anisotropy = 8,
  arenaRadius = 11.2,
  onImpact
}) {
  const mats = createKrishMaterials(anisotropy);
  const {
    ironArmorMat,
    clothMat,
    goldTrimMat,
    skinMat,
    faceMat,
    hairMat,
    steelSpineMat,
    tsukaMat,
    dragonScaleMat,
    dragonFlameMat,
    fieryEdgeMat,
    stoneMat
  } = mats;

  // White-hot hit-flash setup (1x1 white DataTexture avoids shader recompiles when swapping emissiveMap)
  const whiteFlashTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
  whiteFlashTex.colorSpace = THREE.SRGBColorSpace;
  whiteFlashTex.needsUpdate = true;

  const flashableMats = [
    ironArmorMat,
    clothMat,
    goldTrimMat,
    skinMat,
    faceMat,
    hairMat,
    steelSpineMat,
    tsukaMat
  ].filter(Boolean);
  const origEmissives = flashableMats.map((m) => ({
    color: m.emissive ? m.emissive.clone() : new THREE.Color(0x000000),
    intensity: m.emissiveIntensity ?? 0,
    map: m.emissiveMap || null
  }));

  const rig = createKrishRig(mats);
  const {
    dragonBoy, rightLeg, leftLeg, torso, flapGroup, head, hairLocks,
    rightArm, leftArm, rightWrist, katana, katanaBaseMarker, katanaTipMarker,
    katanaBaseRot, rightArmBaseRot, leftArmBaseRot
  } = rig;

  // Shorter human-like stature (~half height of Demon / Mahoraga / Seraphim)
  const KRISH_SCALE = 0.86;
  dragonBoy.scale.setScalar(KRISH_SCALE);
  scene.add(dragonBoy);

  const dragon = createDragonCoil(mats, dragonBoy);
  const {
    dragonCoil, dragonVeinMat, dHead, dJaw, mouthSocket, whiskerPivots,
    dHeadBasePos, dHeadBaseQuat, dJawBaseRotX
  } = dragon;

  const vfx = createKrishVfxSystem(scene, dragonBoy, stoneMat, window.innerHeight || 720);

  const dragonPointLight = new THREE.PointLight(0xfff1cc, 0, 14, 1.45);
  scene.add(dragonPointLight);
  const bladePointLight = new THREE.PointLight(0xff7700, 2.2, 8, 1.7);
  scene.add(bladePointLight);

  // Springs
  const hairWindSpring = makeSpring(0);
  const sashWindSpring = makeSpring(0);
  const torsoYawSpring = makeSpring(0);
  const torsoPitchSpring = makeSpring(0);
  const rArmXSpring = makeSpring(rightArmBaseRot.x);
  const rArmYSpring = makeSpring(rightArmBaseRot.y);
  const rArmZSpring = makeSpring(rightArmBaseRot.z);
  const lArmXSpring = makeSpring(leftArmBaseRot.x);
  const lArmYSpring = makeSpring(leftArmBaseRot.y);
  const lArmZSpring = makeSpring(leftArmBaseRot.z);
  const rWristXSpring = makeSpring(0);
  const rWristYSpring = makeSpring(0);
  const katanaXSpring = makeSpring(katanaBaseRot.x);
  const katanaYSpring = makeSpring(katanaBaseRot.y);
  const katanaZSpring = makeSpring(katanaBaseRot.z);
  const whiskerPitchSprings = [makeSpring(0), makeSpring(0)];
  const whiskerYawSprings = [makeSpring(0), makeSpring(0)];

  let state = 'idle';
  let timer = 0;
  let impactTriggered = false;
  let impact2Triggered = false;
  let defeated = false;
  let hitFlash = 0;
  let recoilPitch = 0;
  let wasFlashing = false;
  let walkPhase = 0;
  let charVelX = 0;
  let charVelZ = 0;
  let charFriction = 8.0;
  let jumpY = 0;
  let jumpVy = 0;
  let summonScale = 0;
  let summonFlash = 0;
  let breathTicksSent = 0;
  let breathTickAcc = 0;
  let impactPulseTimer = 0;
  let impactDebrisTimer = 0;

  const _fwd = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _tmpA = new THREE.Vector3();
  const _tmpB = new THREE.Vector3();
  const _tmpC = new THREE.Vector3();
  const _beamDir = new THREE.Vector3();
  const _aimObj = new THREE.Object3D();
  const _aimQuat = new THREE.Quaternion();
  const _parentQuat = new THREE.Quaternion();
  const _savedTarget = new THREE.Vector3(0, 1.45, 5.0);

  const resetRigSprings = () => {
    torsoYawSpring.x = torso.rotation.y; torsoYawSpring.v = 0;
    torsoPitchSpring.x = torso.rotation.x; torsoPitchSpring.v = 0;
    rArmXSpring.x = rightArm.rotation.x; rArmXSpring.v = 0;
    rArmYSpring.x = rightArm.rotation.y; rArmYSpring.v = 0;
    rArmZSpring.x = rightArm.rotation.z; rArmZSpring.v = 0;
    lArmXSpring.x = leftArm.rotation.x; lArmXSpring.v = 0;
    lArmYSpring.x = leftArm.rotation.y; lArmYSpring.v = 0;
    lArmZSpring.x = leftArm.rotation.z; lArmZSpring.v = 0;
    rWristXSpring.x = rightWrist.rotation.x; rWristXSpring.v = 0;
    rWristYSpring.x = rightWrist.rotation.y; rWristYSpring.v = 0;
    katanaXSpring.x = katana.rotation.x; katanaXSpring.v = 0;
    katanaYSpring.x = katana.rotation.y; katanaYSpring.v = 0;
    katanaZSpring.x = katana.rotation.z; katanaZSpring.v = 0;
  };

  const hardCleanupDragon = () => {
    summonScale = 0;
    dragonCoil.scale.setScalar(0.001);
    dragonCoil.position.set(0, 0, 0);
    dragonCoil.visible = false;
    dHead.position.copy(dHeadBasePos);
    dHead.quaternion.copy(dHeadBaseQuat);
    dJaw.rotation.x = dJawBaseRotX;
    dragonPointLight.intensity = 0;
    vfx.beamGroup.visible = false;
    vfx.muzzleFlareGroup.visible = false;
    vfx.inwardStreaks.visible = false;
    vfx.impactDome.visible = false;
    vfx.impactPointLight.intensity = 0;
  };

  const isDragonActive = () => state === 'breath' || dragonCoil.visible;

  const triggerState = (next, targetWorldPos) => {
    if (defeated) return;
    if (next === 'idle') {
      state = 'idle';
      timer = 0;
      charVelX = 0; charVelZ = 0;
      jumpY = 0; jumpVy = 0;
      dragonBoy.position.y = 0;
      hardCleanupDragon();
      vfx.resetActiveEffects();
      return;
    }
    // Never allow normal attacks to interrupt active Rage Breath ultimate
    if (state === 'breath' && next !== 'breath') return;
    if (state !== 'idle') return;

    if (targetWorldPos) {
      _savedTarget.set(targetWorldPos.x, 1.48, targetWorldPos.z);
    } else {
      const fx = Math.sin(dragonBoy.rotation.y);
      const fz = Math.cos(dragonBoy.rotation.y);
      _savedTarget.set(dragonBoy.position.x + fx * 5.2, 1.48, dragonBoy.position.z + fz * 5.2);
    }

    state = next;
    timer = 0;
    impactTriggered = false;
    impact2Triggered = false;
    charVelX = 0; charVelZ = 0;
    jumpY = 0; jumpVy = 0;
    resetRigSprings();

    if (next === 'slash') {
      vfx.slashBaseHist.length = 0;
      vfx.slashTipHist.length = 0;
      vfx.slashRibbon.mesh.visible = false;
    } else if (next === 'claw') {
      vfx.leftGiantClaw.group.visible = true;
      vfx.rightGiantClaw.group.visible = true;
      vfx.clawShaderMat.uniforms.uDissolve.value = 1.0;
      vfx.clawShaderMat.uniforms.uOpacity.value = 0.0;
      vfx.clawTrailMat.uniforms.uOpacity.value = 0.0;
      for (let c = 0; c < 2; c++) {
        for (let tIdx = 0; tIdx < 4; tIdx++) {
          vfx.clawHistories[c][tIdx].length = 0;
          vfx.clawTrails[c][tIdx].mesh.visible = false;
        }
      }
    } else if (next === 'breath') {
      // Turn Krish smoothly toward target immediately
      const dx = _savedTarget.x - dragonBoy.position.x;
      const dz = _savedTarget.z - dragonBoy.position.z;
      if (Math.hypot(dx, dz) > 0.1) dragonBoy.rotation.y = Math.atan2(dx, dz);

      dragonCoil.visible = true;
      dragonCoil.scale.setScalar(0.001);
      dragonCoil.position.set(0, -1.2, 0);
      dHead.position.copy(dHeadBasePos);
      dHead.quaternion.copy(dHeadBaseQuat);
      summonFlash = 0.72;
      breathTicksSent = 0;
      breathTickAcc = 0;
      impactPulseTimer = 0;
      impactDebrisTimer = 0;
      vfx.spawnShockwave(dragonBoy.position.x, dragonBoy.position.z, 0xffe8aa, 0.45, 9.5, 1.8, 0.85);
      for (let i = 0; i < 28; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = 0.6 + Math.random() * 1.6;
        vfx.emitParticle({
          x: dragonBoy.position.x + Math.cos(a) * r,
          y: 0.1 + Math.random() * 0.4,
          z: dragonBoy.position.z + Math.sin(a) * r,
          vx: Math.cos(a) * 1.2, vy: 3.5 + Math.random() * 4.5, vz: Math.sin(a) * 1.2,
          drag: 0.8, life: 0.65 + Math.random() * 0.4, size0: 0.24, size1: 0.03,
          r: 1.0, g: 0.9, b: 0.56
        });
      }
    }
  };

  const setPosition = (x, z, yaw = 0) => {
    dragonBoy.position.set(x, 0, z);
    dragonBoy.rotation.y = yaw;
  };

  const flashHit = (kbX = 0, kbZ = 0) => {
    hitFlash = 0.28;
    recoilPitch = 0.34;
    if (kbX !== 0 || kbZ !== 0) {
      charVelX += kbX;
      charVelZ += kbZ;
      charFriction = 7.2;
    }
  };

  const setDefeated = (isDefeated) => {
    defeated = !!isDefeated;
    if (defeated) {
      state = 'idle';
      timer = 0;
      charVelX = 0; charVelZ = 0;
      jumpY = 0; jumpVy = 0;
      dragonBoy.position.y = 0;
      hardCleanupDragon();
      vfx.resetActiveEffects();
      dragonBoy.rotation.x = -Math.PI * 0.48;
      dragonBoy.position.y = 0.25;
    } else {
      dragonBoy.rotation.x = 0;
      dragonBoy.position.y = 0;
    }
  };

  const update = (rawDt, t, camera, input = {}, targetWorldPos) => {
    const dt = Math.min(rawDt, 0.05);
    vfx.tickShaders(dt, dragonVeinMat);
    if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - rawDt);
    if (recoilPitch > 0) recoilPitch *= Math.exp(-rawDt * 14);

    if (targetWorldPos) {
      _savedTarget.set(targetWorldPos.x, 1.48, targetWorldPos.z);
    }

    if (defeated) {
      if (wasFlashing) {
        wasFlashing = false;
        hitFlash = 0;
        for (let i = 0; i < flashableMats.length; i++) {
          const m = flashableMats[i];
          if (origEmissives[i].map) m.emissiveMap = origEmissives[i].map;
          m.emissive.copy(origEmissives[i].color);
          m.emissiveIntensity = origEmissives[i].intensity;
        }
      }
      vfx.stepPools(dt);
      return;
    }

    // Safety guard if dragon remained visible after leaving breath state
    if (state !== 'breath' && (dragonCoil.visible || vfx.beamGroup.visible)) {
      hardCleanupDragon();
    }

    const fwdX = Math.sin(dragonBoy.rotation.y);
    const fwdZ = Math.cos(dragonBoy.rotation.y);
    let hairWindTarget = 0;
    let sashWindTarget = 0;

    // Horizontal impulse/recoil slide clamped to arena
    if (Math.abs(charVelX) > 0.01 || Math.abs(charVelZ) > 0.01) {
      dragonBoy.position.x += charVelX * dt;
      dragonBoy.position.z += charVelZ * dt;
      const damp = Math.exp(-charFriction * dt);
      charVelX *= damp; charVelZ *= damp;
      const distA = Math.hypot(dragonBoy.position.x, dragonBoy.position.z);
      if (distA > arenaRadius) {
        dragonBoy.position.x = (dragonBoy.position.x / distA) * arenaRadius;
        dragonBoy.position.z = (dragonBoy.position.z / distA) * arenaRadius;
      }
    }

    // Movement during idle
    let isMoving = false;
    if (state === 'idle') {
      let mx = 0, mz = 0;
      if (input.worldMoveX !== undefined || input.worldMoveZ !== undefined) {
        mx = input.worldMoveX || 0;
        mz = input.worldMoveZ || 0;
      } else {
        const inF = (input.forward || 0) - (input.backward || 0);
        const inR = (input.right || 0) - (input.left || 0);
        if (inF !== 0 || inR !== 0) {
          camera.getWorldDirection(_fwd); _fwd.y = 0;
          if (_fwd.lengthSq() > 1e-5) _fwd.normalize();
          _right.crossVectors(_fwd, THREE.Object3D.DEFAULT_UP).normalize();
          mx = _fwd.x * inF + _right.x * inR;
          mz = _fwd.z * inF + _right.z * inR;
        }
      }
      const mLen = Math.hypot(mx, mz);
      if (mLen > 0.02) {
        isMoving = true;
        mx /= mLen; mz /= mLen;
        const speed = input.run ? 6.6 : 4.9;
        dragonBoy.position.x += mx * speed * dt;
        dragonBoy.position.z += mz * speed * dt;
        const dist = Math.hypot(dragonBoy.position.x, dragonBoy.position.z);
        if (dist > arenaRadius) {
          dragonBoy.position.x = (dragonBoy.position.x / dist) * arenaRadius;
          dragonBoy.position.z = (dragonBoy.position.z / dist) * arenaRadius;
        }
        const targetYaw = Math.atan2(mx, mz);
        let diff = targetYaw - dragonBoy.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        dragonBoy.rotation.y += diff * Math.min(1, dt * 12);

        walkPhase += dt * (input.run ? 12.0 : 9.2);
        const sw = Math.sin(walkPhase);
        leftLeg.rotation.x = sw * 0.58; rightLeg.rotation.x = -sw * 0.58;
        leftArm.rotation.x = -0.32 - sw * 0.35; rightArm.rotation.x = -0.62 + sw * 0.25;
        rightArm.rotation.y = THREE.MathUtils.lerp(rightArm.rotation.y, rightArmBaseRot.y, 0.14);
        rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, rightArmBaseRot.z, 0.14);
        leftArm.rotation.y = THREE.MathUtils.lerp(leftArm.rotation.y, leftArmBaseRot.y, 0.14);
        leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, leftArmBaseRot.z, 0.14);
        rightWrist.rotation.set(0, 0, 0);
        katana.rotation.copy(katanaBaseRot);
        torso.position.y = 0.78 + Math.abs(Math.cos(walkPhase)) * 0.045;
        torso.rotation.y = THREE.MathUtils.lerp(torso.rotation.y, 0, 0.14);
        torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, input.run ? 0.14 : 0.04, 0.14);
        flapGroup.rotation.z = sw * 0.09;
      } else {
        leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.16);
        rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.16);
        rightArm.rotation.x = stepSpring(rArmXSpring, rightArmBaseRot.x, 180, 18, dt);
        rightArm.rotation.y = stepSpring(rArmYSpring, rightArmBaseRot.y, 180, 18, dt);
        rightArm.rotation.z = stepSpring(rArmZSpring, rightArmBaseRot.z, 180, 18, dt);
        leftArm.rotation.x = stepSpring(lArmXSpring, leftArmBaseRot.x, 180, 18, dt);
        leftArm.rotation.y = stepSpring(lArmYSpring, leftArmBaseRot.y, 180, 18, dt);
        leftArm.rotation.z = stepSpring(lArmZSpring, leftArmBaseRot.z, 180, 18, dt);
        rightWrist.rotation.x = stepSpring(rWristXSpring, 0, 180, 18, dt);
        rightWrist.rotation.y = stepSpring(rWristYSpring, 0, 180, 18, dt);
        katana.rotation.x = stepSpring(katanaXSpring, katanaBaseRot.x, 180, 18, dt);
        katana.rotation.y = stepSpring(katanaYSpring, katanaBaseRot.y, 180, 18, dt);
        katana.rotation.z = stepSpring(katanaZSpring, katanaBaseRot.z, 180, 18, dt);
        torso.rotation.y = stepSpring(torsoYawSpring, 0, 180, 18, dt);
        torso.rotation.x = stepSpring(torsoPitchSpring, 0, 180, 18, dt);
        torso.position.y = THREE.MathUtils.lerp(torso.position.y, 0.78 + Math.sin(t * 2.0) * 0.018, 0.18);
        flapGroup.rotation.z = Math.sin(t * 1.8) * 0.045;
      }
    }

    // === ATTACK STATE MACHINE ===
    if (state === 'slash') {
      timer += dt;
      if (timer < 0.05) {
        const ep = 1 - Math.pow(1 - timer / 0.05, 2.2);
        torso.position.y = THREE.MathUtils.lerp(0.78, 0.65, ep);
        rightLeg.rotation.x = THREE.MathUtils.lerp(0, -0.34, ep);
        leftLeg.rotation.x = THREE.MathUtils.lerp(0, 0.28, ep);
        torso.rotation.y = THREE.MathUtils.lerp(0, -0.92, ep);
        torso.rotation.x = THREE.MathUtils.lerp(0, 0.12, ep);
        rightArm.rotation.set(THREE.MathUtils.lerp(rightArmBaseRot.x, -0.35, ep), THREE.MathUtils.lerp(rightArmBaseRot.y, -1.18, ep), THREE.MathUtils.lerp(rightArmBaseRot.z, -0.45, ep));
        leftArm.rotation.set(THREE.MathUtils.lerp(leftArmBaseRot.x, -0.58, ep), THREE.MathUtils.lerp(leftArmBaseRot.y, 0.55, ep), THREE.MathUtils.lerp(leftArmBaseRot.z, -0.32, ep));
        rightWrist.rotation.set(THREE.MathUtils.lerp(0, -0.25, ep), THREE.MathUtils.lerp(0, -0.42, ep), 0);
        katana.rotation.set(THREE.MathUtils.lerp(katanaBaseRot.x, -0.15, ep), THREE.MathUtils.lerp(katanaBaseRot.y, -0.3, ep), THREE.MathUtils.lerp(katanaBaseRot.z, -0.2, ep));
      } else if (timer < 0.13) {
        const st = timer - 0.05;
        if (!impact2Triggered) {
          impact2Triggered = true;
          charVelX = fwdX * 10.5; charVelZ = fwdZ * 10.5; charFriction = 7.8;
          vfx.slashRibbon.mesh.visible = true;
          vfx.slashRibbon.mat.uniforms.uOpacity.value = 1.0;
          vfx.slashRibbon.mat.uniforms.uHeadFade.value = 0.0;
        }
        const kH = Math.min(1, Math.max(0, st / 0.045));
        const kT = Math.min(1, Math.max(0, (st - 0.01) / 0.045));
        const kS = Math.min(1, Math.max(0, (st - 0.022) / 0.042));
        const kE = Math.min(1, Math.max(0, (st - 0.032) / 0.038));
        const kW = Math.min(1, Math.max(0, (st - 0.042) / 0.032));
        torso.position.y = THREE.MathUtils.lerp(0.65, 0.76, kH);
        rightLeg.rotation.x = THREE.MathUtils.lerp(-0.34, 0.38, kH);
        leftLeg.rotation.x = THREE.MathUtils.lerp(0.28, -0.45, kH);
        torso.rotation.y = THREE.MathUtils.lerp(-0.92, 0.94, 1 - Math.pow(1 - kT, 2.4));
        torso.rotation.x = THREE.MathUtils.lerp(0.12, 0.24, kT);
        rightArm.rotation.set(THREE.MathUtils.lerp(-0.35, -0.58, kS), THREE.MathUtils.lerp(-1.18, 1.24, 1 - Math.pow(1 - kS, 2.4)), THREE.MathUtils.lerp(-0.45, 0.35, kS));
        leftArm.rotation.set(-0.22, -0.45, -0.45);
        rightWrist.rotation.set(THREE.MathUtils.lerp(-0.25, 0.05, kE), THREE.MathUtils.lerp(-0.42, 0.45, kE), 0);
        katana.rotation.set(THREE.MathUtils.lerp(-0.15, -0.05, kW), THREE.MathUtils.lerp(-0.3, 0.72, kW), THREE.MathUtils.lerp(-0.2, 0.2, kW));
        dragonBoy.updateMatrixWorld(true);
        katanaBaseMarker.getWorldPosition(_tmpA); katanaTipMarker.getWorldPosition(_tmpB);
        if (vfx.slashBaseHist.length === 0 || vfx.slashTipHist[vfx.slashTipHist.length - 1].distanceTo(_tmpB) > 0.03) {
          vfx.slashBaseHist.push(_tmpA.clone()); vfx.slashTipHist.push(_tmpB.clone());
        }
        if (vfx.slashBaseHist.length >= 2) vfx.updateRibbonFromCurves(vfx.slashRibbon, vfx.slashBaseHist, vfx.slashTipHist, 1.18);
      } else if (timer < 0.30) {
        if (!impactTriggered) {
          impactTriggered = true;
          const ix = dragonBoy.position.x + fwdX * 1.45;
          const iz = dragonBoy.position.z + fwdZ * 1.45;
          vfx.spawnShockwave(ix, iz, 0xffaa28, 0.45, 11.5, 2.8, 0.9);
          vfx.showDecal(vfx.scorchDecal, ix, iz, dragonBoy.rotation.y, 2.4, 0.92, 1.0);
          if (vfx.slashBaseHist.length < 4) {
            vfx.slashBaseHist.length = 0; vfx.slashTipHist.length = 0;
            for (let i = 0; i <= 14; i++) {
              const u = i / 14, a = dragonBoy.rotation.y + (-1.92 + u * 3.84);
              vfx.slashBaseHist.push(new THREE.Vector3(dragonBoy.position.x + Math.sin(a) * 0.95, 1.1, dragonBoy.position.z + Math.cos(a) * 0.95));
              vfx.slashTipHist.push(new THREE.Vector3(dragonBoy.position.x + Math.sin(a) * 2.45, 1.2 + (u - 0.5) * 0.25, dragonBoy.position.z + Math.cos(a) * 2.45));
            }
            vfx.updateRibbonFromCurves(vfx.slashRibbon, vfx.slashBaseHist, vfx.slashTipHist, 1.0);
          }
          vfx.crescentWave.position.set(ix, 1.1, iz);
          vfx.crescentWave.rotation.set(0, dragonBoy.rotation.y, 0.14);
          vfx.crescentWave.scale.setScalar(0.95);
          vfx.crescentWave.visible = true;
          vfx.waveMat.uniforms.uOpacity.value = 1.0; vfx.waveMat.uniforms.uHeadFade.value = 0.0;
          vfx.waveState.active = true; vfx.waveState.vx = fwdX * 18.5; vfx.waveState.vz = fwdZ * 18.5; vfx.waveState.age = 0;
          for (let i = 0; i < 26; i++) {
            const a = dragonBoy.rotation.y + (Math.random() - 0.5) * 2.2, s = 4.5 + Math.random() * 6.5;
            vfx.emitParticle({
              x: ix, y: 1.1 + (Math.random() - 0.5) * 0.4, z: iz,
              vx: Math.sin(a) * s, vy: 1.2 + Math.random() * 3.8, vz: Math.cos(a) * s,
              gravity: 6.5, drag: 1.6, life: 0.34 + Math.random() * 0.2, size0: 0.22, size1: 0.03,
              r: 1.0, g: 0.72 + Math.random() * 0.25, b: 0.18
            });
          }
          onImpact?.('slash', new THREE.Vector3(ix, 1.2, iz));
          resetRigSprings();
        }
        const fp = Math.min(1, (timer - 0.13) / 0.17);
        vfx.slashRibbon.mat.uniforms.uOpacity.value = Math.max(0, 1.0 - fp * 1.35);
        vfx.slashRibbon.mat.uniforms.uHeadFade.value = fp * 0.9;
        torso.position.y = THREE.MathUtils.lerp(torso.position.y, 0.78, 0.24);
        rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.24);
        leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.24);
        torso.rotation.y = stepSpring(torsoYawSpring, 0, 280, 20, dt);
        torso.rotation.x = stepSpring(torsoPitchSpring, 0, 280, 20, dt);
        rightArm.rotation.set(stepSpring(rArmXSpring, rightArmBaseRot.x, 280, 20, dt), stepSpring(rArmYSpring, rightArmBaseRot.y, 280, 20, dt), stepSpring(rArmZSpring, rightArmBaseRot.z, 280, 20, dt));
        leftArm.rotation.set(stepSpring(lArmXSpring, leftArmBaseRot.x, 280, 20, dt), stepSpring(lArmYSpring, leftArmBaseRot.y, 280, 20, dt), stepSpring(lArmZSpring, leftArmBaseRot.z, 280, 20, dt));
        rightWrist.rotation.set(stepSpring(rWristXSpring, 0, 280, 20, dt), stepSpring(rWristYSpring, 0, 280, 20, dt), 0);
        katana.rotation.set(stepSpring(katanaXSpring, katanaBaseRot.x, 280, 20, dt), stepSpring(katanaYSpring, katanaBaseRot.y, 280, 20, dt), stepSpring(katanaZSpring, katanaBaseRot.z, 280, 20, dt));
      } else {
        vfx.slashRibbon.mesh.visible = false;
        state = 'idle'; timer = 0;
      }
    } else if (state === 'spike') {
      timer += dt;
      if (timer < 0.2) {
        const p = timer / 0.2;
        torso.position.y = THREE.MathUtils.lerp(0.78, 0.5, p);
        torso.rotation.x = THREE.MathUtils.lerp(0, 0.36, p);
        rightLeg.rotation.x = THREE.MathUtils.lerp(0, -0.58, p);
        leftLeg.rotation.x = THREE.MathUtils.lerp(0, -0.58, p);
        rightArm.rotation.set(THREE.MathUtils.lerp(rightArmBaseRot.x, -0.3, p), THREE.MathUtils.lerp(rightArmBaseRot.y, -0.25, p), THREE.MathUtils.lerp(rightArmBaseRot.z, -0.2, p));
        leftArm.rotation.set(THREE.MathUtils.lerp(leftArmBaseRot.x, -0.45, p), THREE.MathUtils.lerp(leftArmBaseRot.y, 0.35, p), THREE.MathUtils.lerp(leftArmBaseRot.z, 0.25, p));
      } else if (timer < 0.55) {
        if (!impact2Triggered) { impact2Triggered = true; jumpVy = 4.2; charVelX = fwdX * 2.1; charVelZ = fwdZ * 2.1; charFriction = 2.0; }
        jumpVy -= 9.81 * dt; jumpY = Math.max(0, jumpY + jumpVy * dt); dragonBoy.position.y = jumpY;
        const p = Math.min(1, (timer - 0.2) / 0.24);
        torso.position.y = THREE.MathUtils.lerp(0.5, 0.8, p); torso.rotation.x = THREE.MathUtils.lerp(0.36, -0.22, p);
        rightLeg.rotation.x = THREE.MathUtils.lerp(-0.58, 0.42, p); leftLeg.rotation.x = THREE.MathUtils.lerp(-0.58, -0.35, p);
        rightArm.rotation.set(THREE.MathUtils.lerp(-0.3, -2.52, p), THREE.MathUtils.lerp(-0.25, 0.14, p), THREE.MathUtils.lerp(-0.2, -0.34, p));
        leftArm.rotation.set(THREE.MathUtils.lerp(-0.45, -2.42, p), THREE.MathUtils.lerp(0.35, -0.22, p), THREE.MathUtils.lerp(0.25, 0.46, p));
        katana.rotation.set(THREE.MathUtils.lerp(katanaBaseRot.x, -0.58, p), 0, THREE.MathUtils.lerp(katanaBaseRot.z, -0.1, p));
      } else if (timer < 0.68) {
        const p = (timer - 0.55) / 0.13;
        jumpVy -= 42.0 * dt; jumpY = Math.max(0, jumpY + jumpVy * dt);
        dragonBoy.position.y = THREE.MathUtils.lerp(jumpY, 0, Math.pow(p, 1.8));
        torso.position.y = THREE.MathUtils.lerp(0.8, 0.58, p); torso.rotation.x = THREE.MathUtils.lerp(-0.22, 0.48, p);
        rightArm.rotation.set(THREE.MathUtils.lerp(-2.52, -0.28, p), 0.1, THREE.MathUtils.lerp(-0.34, 0.05, p));
        leftArm.rotation.set(THREE.MathUtils.lerp(-2.42, -0.35, p), -0.12, THREE.MathUtils.lerp(0.46, 0.15, p));
        katana.rotation.set(THREE.MathUtils.lerp(-0.58, 0.62, p), 0, 0);
      } else if (timer < 1.25) {
        if (!impactTriggered) {
          impactTriggered = true; jumpY = 0; jumpVy = 0; dragonBoy.position.y = 0;
          const slamX = dragonBoy.position.x + fwdX * 1.1;
          const slamZ = dragonBoy.position.z + fwdZ * 1.1;
          vfx.spawnShockwave(slamX, slamZ, 0xffaa18, 0.42, 10.5, 1.9, 0.98);
          vfx.showDecal(vfx.crackDecal, slamX, slamZ, dragonBoy.rotation.y, 3.2, 0.95, 1.0);
          vfx.spawnDebris(slamX, slamZ, 16, 4.8, fwdX, fwdZ, 1.2);
          vfx.spikeSeq.active = true; vfx.spikeSeq.timer = 0;
          vfx.spikeSeq.ox = dragonBoy.position.x; vfx.spikeSeq.oz = dragonBoy.position.z;
          vfx.spikeSeq.dirX = fwdX; vfx.spikeSeq.dirZ = fwdZ; vfx.spikeSeq.yaw = dragonBoy.rotation.y;
          vfx.spikeRows.forEach((row) => {
            row.active = false; row.triggered = false; row.shattered = false; row.age = 0;
            row.spring.x = 0; row.spring.v = 0; row.group.visible = false;
            row.mat.opacity = 0.94; row.coreMat.opacity = 0.85;
            row.shards.forEach((sh) => { sh.mesh.position.copy(sh.basePos); sh.mesh.rotation.copy(sh.baseRot); sh.mesh.scale.setScalar(1); });
          });
          onImpact?.('spike', new THREE.Vector3(slamX + fwdX * 1.68, 1.0, slamZ + fwdZ * 1.68));
          resetRigSprings();
        }
        const rp = Math.min(1, (timer - 0.77) / 0.48), ease = rp * rp * (3 - 2 * rp);
        torso.position.y = THREE.MathUtils.lerp(0.58, 0.78, ease);
        torso.rotation.x = THREE.MathUtils.lerp(0.48, 0, ease);
        rightLeg.rotation.x = THREE.MathUtils.lerp(-0.58, 0, ease);
        leftLeg.rotation.x = THREE.MathUtils.lerp(-0.58, 0, ease);
        rightArm.rotation.set(THREE.MathUtils.lerp(-0.28, rightArmBaseRot.x, ease), THREE.MathUtils.lerp(0.1, rightArmBaseRot.y, ease), THREE.MathUtils.lerp(0.05, rightArmBaseRot.z, ease));
        leftArm.rotation.set(THREE.MathUtils.lerp(-0.35, leftArmBaseRot.x, ease), THREE.MathUtils.lerp(-0.12, leftArmBaseRot.y, ease), THREE.MathUtils.lerp(0.15, leftArmBaseRot.z, ease));
        katana.rotation.set(THREE.MathUtils.lerp(0.62, katanaBaseRot.x, ease), THREE.MathUtils.lerp(0, katanaBaseRot.y, ease), THREE.MathUtils.lerp(0, katanaBaseRot.z, ease));
      } else {
        dragonBoy.position.y = 0; state = 'idle'; timer = 0;
      }
    } else if (state === 'claw') {
      timer += dt;
      if (timer < 0.25) {
        const p = timer / 0.25;
        torso.position.y = THREE.MathUtils.lerp(0.78, 0.56, p); torso.rotation.x = THREE.MathUtils.lerp(0, 0.28, p);
        rightLeg.rotation.x = THREE.MathUtils.lerp(0, -0.45, p); leftLeg.rotation.x = THREE.MathUtils.lerp(0, 0.35, p);
        leftArm.rotation.set(THREE.MathUtils.lerp(leftArmBaseRot.x, -0.75, p), THREE.MathUtils.lerp(leftArmBaseRot.y, 0.85, p), -0.6);
        rightArm.rotation.set(THREE.MathUtils.lerp(rightArmBaseRot.x, -0.75, p), THREE.MathUtils.lerp(rightArmBaseRot.y, -0.85, p), 0.6);
        vfx.clawShaderMat.uniforms.uOpacity.value = Math.min(0.95, p * 1.45);
        vfx.clawShaderMat.uniforms.uDissolve.value = THREE.MathUtils.lerp(0.95, 0.0, p);
        vfx.leftGiantClaw.group.position.set(THREE.MathUtils.lerp(0.7, 1.55, p), THREE.MathUtils.lerp(1.15, 1.65, p), THREE.MathUtils.lerp(0.45, 0.72, p));
        vfx.rightGiantClaw.group.position.set(THREE.MathUtils.lerp(-0.7, -1.55, p), THREE.MathUtils.lerp(1.15, 1.65, p), THREE.MathUtils.lerp(0.45, 0.72, p));
        vfx.leftGiantClaw.group.rotation.set(-0.22, -0.45, 0.72);
        vfx.rightGiantClaw.group.rotation.set(-0.22, 0.45, -0.72);
        vfx.leftGiantClaw.group.scale.setScalar(0.55 + p * 0.55);
        vfx.rightGiantClaw.group.scale.setScalar(0.55 + p * 0.55);
        [vfx.leftGiantClaw, vfx.rightGiantClaw].forEach((cl) => {
          cl.talons.forEach((tn) => {
            tn.basePivot.rotation.x = THREE.MathUtils.lerp(0.1, -0.48, p);
            tn.midPivot.rotation.x = THREE.MathUtils.lerp(0.25, -0.42, p);
          });
        });
      } else if (timer < 0.45) {
        const u = (timer - 0.25) / 0.2, easeIn = Math.pow(u, 2.3);
        vfx.clawShaderMat.uniforms.uOpacity.value = 1.0; vfx.clawShaderMat.uniforms.uDissolve.value = 0.0;
        vfx.clawTrailMat.uniforms.uOpacity.value = 0.95;
        vfx.leftGiantClaw.group.position.set(THREE.MathUtils.lerp(1.55, -1.05, easeIn), THREE.MathUtils.lerp(1.65, 0.85, easeIn), THREE.MathUtils.lerp(0.72, 2.58, easeIn));
        vfx.rightGiantClaw.group.position.set(THREE.MathUtils.lerp(-1.55, 1.05, easeIn), THREE.MathUtils.lerp(1.65, 0.85, easeIn), THREE.MathUtils.lerp(0.72, 2.58, easeIn));
        vfx.leftGiantClaw.group.rotation.set(0.32, THREE.MathUtils.lerp(-0.45, 0.55, easeIn), THREE.MathUtils.lerp(0.72, -0.45, easeIn));
        vfx.rightGiantClaw.group.rotation.set(0.32, THREE.MathUtils.lerp(0.45, -0.55, easeIn), THREE.MathUtils.lerp(-0.72, 0.45, easeIn));
        [vfx.leftGiantClaw, vfx.rightGiantClaw].forEach((cl) => {
          cl.talons.forEach((tn) => {
            tn.basePivot.rotation.x = THREE.MathUtils.lerp(-0.48, 0.56, Math.pow(u, 1.6));
            tn.midPivot.rotation.x = THREE.MathUtils.lerp(-0.42, 0.72, Math.pow(u, 1.6));
          });
        });
        torso.rotation.x = THREE.MathUtils.lerp(0.28, 0.42, easeIn);
        leftArm.rotation.set(-1.35, -0.5, -0.2); rightArm.rotation.set(-1.35, 0.5, 0.2);
        dragonBoy.updateMatrixWorld(true);
        [vfx.leftGiantClaw, vfx.rightGiantClaw].forEach((cl, cIdx) => {
          cl.tipMarkers.forEach((marker, tIdx) => {
            marker.getWorldPosition(_tmpA);
            const hist = vfx.clawHistories[cIdx][tIdx];
            if (hist.length === 0 || hist[hist.length - 1].distanceTo(_tmpA) > 0.03) { hist.push(_tmpA.clone()); if (hist.length > 20) hist.shift(); }
            if (hist.length >= 2) {
              const ribbon = vfx.clawTrails[cIdx][tIdx]; ribbon.mesh.visible = true;
              vfx.updateRibbonFromCurves(ribbon, hist.map((pt) => new THREE.Vector3(pt.x, pt.y - 0.14, pt.z)), hist, 1.0);
            }
          });
        });
      } else if (timer < 1.0) {
        if (!impactTriggered) {
          impactTriggered = true;
          charVelX = -fwdX * 3.8; charVelZ = -fwdZ * 3.8; charFriction = 6.5;
          const ix = dragonBoy.position.x + fwdX * 1.98, iz = dragonBoy.position.z + fwdZ * 1.98;
          vfx.triggerXFlash(ix, 1.22, iz, dragonBoy.rotation.y);
          vfx.showDecal(vfx.gougeDecal, ix, iz, dragonBoy.rotation.y, 3.0, 0.96, 1.0);
          vfx.spawnShockwave(ix, iz, 0xff9b18, 0.4, 9.5, 2.0, 0.95);
          vfx.spawnDebris(ix, iz, 18, 5.2, fwdX, fwdZ, 2.4);
          onImpact?.('claw', new THREE.Vector3(ix, 1.25, iz));
          resetRigSprings();
        }
        const bp = Math.min(1, (timer - 0.53) / 0.47);
        vfx.clawShaderMat.uniforms.uDissolve.value = bp * 1.15;
        vfx.clawShaderMat.uniforms.uOpacity.value = Math.max(0, 1.0 - bp * 1.15);
        vfx.clawTrailMat.uniforms.uOpacity.value = Math.max(0, 1.0 - bp * 1.8);
        torso.position.y = THREE.MathUtils.lerp(torso.position.y, 0.78, 0.12);
        torso.rotation.x = stepSpring(torsoPitchSpring, 0, 130, 14, dt);
        rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.14);
        leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.14);
        leftArm.rotation.set(stepSpring(lArmXSpring, leftArmBaseRot.x, 130, 14, dt), stepSpring(lArmYSpring, leftArmBaseRot.y, 130, 14, dt), stepSpring(lArmZSpring, leftArmBaseRot.z, 130, 14, dt));
        rightArm.rotation.set(stepSpring(rArmXSpring, rightArmBaseRot.x, 130, 14, dt), stepSpring(rArmYSpring, rightArmBaseRot.y, 130, 14, dt), stepSpring(rArmZSpring, rightArmBaseRot.z, 130, 14, dt));
      } else {
        vfx.leftGiantClaw.group.visible = false; vfx.rightGiantClaw.group.visible = false;
        for (let c = 0; c < 2; c++) for (let tIdx = 0; tIdx < 4; tIdx++) vfx.clawTrails[c][tIdx].mesh.visible = false;
        state = 'idle'; timer = 0;
      }
    } else if (state === 'breath') {
      timer += dt;
      // Live target coordinates — dragon head tracks & moves toward opponent before firing beam!
      const tx = _savedTarget.x;
      const ty = _savedTarget.y;
      const tz = _savedTarget.z;

      // Keep Krish facing opponent smoothly during cast
      const toX = tx - dragonBoy.position.x;
      const toZ = tz - dragonBoy.position.z;
      if (Math.hypot(toX, toZ) > 0.15) {
        const aimYaw = Math.atan2(toX, toZ);
        let dYaw = aimYaw - dragonBoy.rotation.y;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        dragonBoy.rotation.y += dYaw * Math.min(1, dt * 6.0);
      }

      if (timer < 0.55) {
        const p = timer / 0.55, easeOut = 1 - Math.pow(1 - p, 2.5);
        summonScale = Math.max(0.001, easeOut);
        dragonCoil.position.set(0, THREE.MathUtils.lerp(-1.25, 0, easeOut), THREE.MathUtils.lerp(-0.35, 0, easeOut));
        dHead.position.copy(dHeadBasePos);
        dHead.quaternion.copy(dHeadBaseQuat);
        dJaw.rotation.x = THREE.MathUtils.lerp(dJawBaseRotX, 0.35, easeOut);
        vfx.beamGroup.visible = false; vfx.muzzleFlareGroup.visible = false;
        vfx.inwardStreaks.visible = false; vfx.impactDome.visible = false; vfx.impactPointLight.intensity = 0;
        torso.position.y = THREE.MathUtils.lerp(torso.position.y, 0.72, 0.14);
      } else if (timer < 1.1) {
        // Dragon head physically shifts toward the enemy & turns directly to lock on before firing beam
        const p = (timer - 0.55) / 0.55;
        summonScale = 1.0;
        dragonCoil.position.set(0, Math.sin(t * 2.2) * 0.05, 0);

        _tmpC.set(toX, ty - 2.2, toZ);
        if (_tmpC.lengthSq() > 0.01) _tmpC.normalize();
        // Move head slightly forward/toward opponent in local dragon space
        dHead.position.set(
          dHeadBasePos.x + _tmpC.x * 0.35 * p,
          dHeadBasePos.y + 0.12 * p,
          dHeadBasePos.z + 0.42 * p
        );
        dJaw.rotation.x = THREE.MathUtils.lerp(0.35, 0.9, p);

        dragonBoy.updateMatrixWorld(true);
        dHead.getWorldPosition(_tmpA);
        _tmpB.set(tx, ty, tz);
        _aimObj.position.copy(_tmpA); _aimObj.lookAt(_tmpB);
        dHead.getWorldQuaternion(_aimQuat);
        _aimQuat.slerp(_aimObj.quaternion, Math.min(1, dt * 11));
        dHead.parent.getWorldQuaternion(_parentQuat);
        dHead.quaternion.copy(_parentQuat).invert().multiply(_aimQuat);

        dragonBoy.updateMatrixWorld(true);
        mouthSocket.getWorldPosition(_tmpA);
        vfx.muzzleFlareGroup.position.copy(_tmpA); vfx.muzzleFlareGroup.lookAt(_tmpB);
        vfx.muzzleFlareGroup.scale.setScalar(0.28 + p * 0.4 + Math.sin(t * 32) * 0.04);
        vfx.muzzleFlareRingMat.uniforms.uOpacity.value = 0.25 + p * 0.36;
        vfx.muzzleInnerTorusMat.opacity = 0.2 + p * 0.32;
        vfx.muzzleInnerTorus.rotation.z = t * 5.0;
        vfx.muzzleFlareGroup.visible = true;
        vfx.updateInwardStreaks(_tmpA, p, dt);
        torso.position.y = THREE.MathUtils.lerp(torso.position.y, 0.64, 0.14);
        torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, 0.24, 0.14);
        hairWindTarget = -0.25 * p; sashWindTarget = -0.35 * p;
      } else if (timer < 2.45) {
        // Active fire beam tracking live opponent position (14 ticks x 10 DMG = 140 DMG)
        const bp = timer - 1.1, expand = Math.min(1, bp / 0.09);
        summonScale = 1.0;
        dJaw.rotation.x = 0.88 + Math.sin(t * 32) * 0.035;
        vfx.inwardStreaks.visible = false;

        _tmpB.set(tx, ty, tz);
        dragonBoy.updateMatrixWorld(true);
        dHead.getWorldPosition(_tmpA);
        _aimObj.position.copy(_tmpA); _aimObj.lookAt(_tmpB);
        dHead.getWorldQuaternion(_aimQuat);
        _aimQuat.slerp(_aimObj.quaternion, Math.min(1, dt * 15));
        dHead.parent.getWorldQuaternion(_parentQuat);
        dHead.quaternion.copy(_parentQuat).invert().multiply(_aimQuat);

        dragonBoy.updateMatrixWorld(true);
        mouthSocket.getWorldPosition(_tmpA);
        const fullLen = _tmpA.distanceTo(_tmpB);
        vfx.beamGroup.position.copy(_tmpA); vfx.beamGroup.lookAt(_tmpB);
        vfx.beamGroup.scale.set(
          1.0 + Math.sin(t * 44) * 0.04,
          1.0 + Math.cos(t * 38) * 0.04,
          Math.max(0.05, fullLen * expand)
        );
        vfx.beamGroup.visible = true;
        vfx.beamCoreMat.uniforms.uOpacity.value = 0.72;
        vfx.beamShellMat.uniforms.uOpacity.value = 0.78;
        vfx.beamFlameMat.uniforms.uOpacity.value = 0.76;
        vfx.spiralMat.uniforms.uOpacity.value = 0.85;
        vfx.spiralGroup.rotation.z -= dt * 8.5;

        vfx.muzzleFlareGroup.position.copy(_tmpA); vfx.muzzleFlareGroup.lookAt(_tmpB);
        vfx.muzzleFlareGroup.scale.setScalar(0.58 + Math.sin(t * 38) * 0.06);
        vfx.muzzleFlareRingMat.uniforms.uOpacity.value = 0.52;
        vfx.muzzleInnerTorusMat.opacity = 0.42;
        vfx.muzzleInnerTorus.rotation.z = t * 9.0;
        vfx.muzzleFlareGroup.visible = true;

        _beamDir.subVectors(_tmpB, _tmpA).normalize();
        for (let i = 0; i < 4; i++) {
          const spd = 11.0 + Math.random() * 6.5, spread = 0.85 + Math.random() * 1.65;
          vfx.emitParticle({
            x: _tmpA.x, y: _tmpA.y, z: _tmpA.z,
            vx: _beamDir.x * spd + (Math.random() - 0.5) * spread,
            vy: _beamDir.y * spd + (Math.random() - 0.5) * spread,
            vz: _beamDir.z * spd + (Math.random() - 0.5) * spread,
            drag: 0.4, life: 0.34 + Math.random() * 0.2, size0: 0.16, size1: 0.05,
            r: 1.0, g: 0.68 + Math.random() * 0.28, b: 0.16
          });
        }

        if (expand >= 0.92) {
          vfx.impactDome.position.set(tx, 0.2, tz);
          vfx.impactDome.scale.setScalar(1.0 + Math.sin(t * 30) * 0.12);
          vfx.impactDomeMat.uniforms.uOpacity.value = 0.84;
          vfx.impactDome.visible = true;
          vfx.impactPointLight.position.set(tx, 1.4, tz);
          vfx.impactPointLight.intensity = 4.0 + Math.sin(t * 34) * 1.2;

          if (!impactTriggered) {
            impactTriggered = true;
            vfx.spawnShockwave(tx, tz, 0xffa838, 0.45, 11.5, 1.7, 0.92);
            vfx.showDecal(vfx.craterDecal, tx, tz, dragonBoy.rotation.y, 3.2, 0.96, 1.22);
            vfx.spawnDebris(tx, tz, 18, 5.4, -fwdX, -fwdZ, 0.85);
          }

          breathTickAcc += dt;
          if (breathTicksSent < 14 && breathTickAcc >= 0.086) {
            breathTickAcc -= 0.086;
            breathTicksSent++;
            onImpact?.('breathTick', new THREE.Vector3(tx, ty, tz));
          }

          vfx.craterDecal.life = Math.max(vfx.craterDecal.life, 2.4);
          impactPulseTimer += dt;
          if (impactPulseTimer >= 0.32) { impactPulseTimer = 0; vfx.spawnShockwave(tx, tz, 0xff9a24, 0.38, 9.8, 1.9, 0.74); }
          impactDebrisTimer += dt;
          if (impactDebrisTimer >= 0.42) { impactDebrisTimer = 0; vfx.spawnDebris(tx, tz, 6, 4.6, -fwdX, -fwdZ, 0.65); }
          if (Math.random() < 0.82) {
            vfx.emitSmoke({
              x: tx + (Math.random() - 0.5) * 1.3, y: 0.45, z: tz + (Math.random() - 0.5) * 1.3,
              vx: (Math.random() - 0.5) * 2.6, vy: 1.5 + Math.random() * 2.2, vz: (Math.random() - 0.5) * 2.6,
              size0: 0.8, size1: 2.3, r: 0.34, g: 0.26, b: 0.2, alpha0: 0.45, life: 1.15
            });
          }
        }
        torso.position.y = 0.6; torso.rotation.x = 0.3;
        rightLeg.rotation.x = -0.46; leftLeg.rotation.x = 0.52;
        rightArm.rotation.set(-0.92, -0.25, 0.35); leftArm.rotation.set(-0.75, 0.42, -0.35);
        hairWindTarget = -0.58 + Math.sin(t * 28) * 0.14;
        sashWindTarget = -0.72 + Math.cos(t * 24) * 0.18;
      } else if (timer < 3.05) {
        const rp = (timer - 2.45) / 0.6, remain = Math.max(0, 1 - rp), beamShrink = Math.max(0, 1 - rp * 2.5);
        vfx.beamGroup.scale.x = beamShrink; vfx.beamGroup.scale.y = beamShrink;
        vfx.beamCoreMat.uniforms.uOpacity.value = beamShrink * 0.72;
        vfx.beamShellMat.uniforms.uOpacity.value = beamShrink * 0.78;
        vfx.beamFlameMat.uniforms.uOpacity.value = beamShrink * 0.76;
        vfx.spiralMat.uniforms.uOpacity.value = beamShrink * 0.82;
        vfx.spiralGroup.rotation.z -= dt * 8.5;
        vfx.muzzleFlareRingMat.uniforms.uOpacity.value = beamShrink * 0.5;
        vfx.muzzleInnerTorusMat.opacity = beamShrink * 0.4;
        vfx.inwardStreaks.visible = false;
        vfx.impactDomeMat.uniforms.uOpacity.value = beamShrink * 0.8;
        vfx.impactPointLight.intensity = 3.8 * beamShrink;
        if (beamShrink <= 0.01) { vfx.beamGroup.visible = false; vfx.muzzleFlareGroup.visible = false; vfx.impactDome.visible = false; }
        dJaw.rotation.x = THREE.MathUtils.lerp(0.88, dJawBaseRotX, rp);
        dHead.position.lerp(dHeadBasePos, 0.14);
        dHead.quaternion.slerp(dHeadBaseQuat, 0.14);
        summonScale = Math.max(0.001, remain);
        dragonCoil.position.set(0, -1.35 * rp * rp, -0.5 * rp);
        torso.position.y = THREE.MathUtils.lerp(torso.position.y, 0.78, 0.12);
        torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, 0, 0.12);
        rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.12);
        leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.12);
        rightArm.rotation.set(THREE.MathUtils.lerp(rightArm.rotation.x, rightArmBaseRot.x, 0.12), THREE.MathUtils.lerp(rightArm.rotation.y, rightArmBaseRot.y, 0.12), THREE.MathUtils.lerp(rightArm.rotation.z, rightArmBaseRot.z, 0.12));
        leftArm.rotation.set(THREE.MathUtils.lerp(leftArm.rotation.x, leftArmBaseRot.x, 0.12), THREE.MathUtils.lerp(leftArm.rotation.y, leftArmBaseRot.y, 0.12), THREE.MathUtils.lerp(leftArm.rotation.z, leftArmBaseRot.z, 0.12));
      } else {
        hardCleanupDragon();
        state = 'idle'; timer = 0;
      }
      if (dragonCoil.visible) dragonCoil.scale.setScalar(Math.max(0.001, summonScale));
    }

    const hWind = stepSpring(hairWindSpring, isMoving ? -0.18 : hairWindTarget, 140, 12, dt);
    const sWind = stepSpring(sashWindSpring, isMoving ? -0.22 : sashWindTarget, 110, 10, dt);
    for (const hl of hairLocks) hl.mesh.rotation.x = hl.baseRotX + hWind * 0.55;
    flapGroup.rotation.x = sWind * 0.68;

    const wRoar = state === 'breath' && timer >= 0.55 && timer < 2.45 ? 1.0 : 0.0;
    whiskerPivots.forEach((wp, idx) => {
      const side = idx === 0 ? -1 : 1;
      wp.rotation.x = stepSpring(whiskerPitchSprings[idx], Math.sin(t * 2.6 + idx * 0.8) * 0.06 - wRoar * (0.28 + Math.sin(t * 24 + idx) * 0.08), 90, 8, dt);
      wp.rotation.y = stepSpring(whiskerYawSprings[idx], side * (Math.cos(t * 2.2 + idx * 0.6) * 0.05 + wRoar * 0.24), 90, 8, dt);
    });

    vfx.stepPools(dt);

    head.rotation.x = Math.sin(t * 2.0 - 0.5) * 0.028;
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.8);
    summonFlash = Math.max(0, summonFlash - dt * 2.4);
    dragonScaleMat.emissiveIntensity = 0.16 + pulse * 0.08 + summonFlash * 0.16;
    dragonFlameMat.emissiveIntensity = 0.28 + pulse * 0.1 + summonFlash * 0.16;
    dragonVeinMat.uniforms.uBoost.value = 0.26 + pulse * 0.12 + summonFlash * 0.22;
    fieryEdgeMat.opacity = 0.8 + pulse * 0.18 + (state === 'slash' && timer < 0.12 ? 0.3 : 0);

    // Full-body white-hot hit flash (matching Demon & Mahoraga)
    if (hitFlash > 0) {
      wasFlashing = true;
      const f = Math.min(1, hitFlash / 0.14);
      for (let i = 0; i < flashableMats.length; i++) {
        const m = flashableMats[i];
        if (origEmissives[i].map) m.emissiveMap = whiteFlashTex;
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = 1.85 * f;
      }
      if (state === 'idle') {
        torso.rotation.x -= recoilPitch;
      }
    } else {
      if (wasFlashing) {
        wasFlashing = false;
        for (let i = 0; i < flashableMats.length; i++) {
          const m = flashableMats[i];
          if (origEmissives[i].map) m.emissiveMap = origEmissives[i].map;
          m.emissive.copy(origEmissives[i].color);
          m.emissiveIntensity = origEmissives[i].intensity;
        }
      }
      skinMat.emissive.setHex(0xffaa00);
      skinMat.emissiveIntensity = 1.15 + pulse * 0.5;
      faceMat.emissive.setHex(0xffbb22);
      faceMat.emissiveIntensity = 0.72 + pulse * 0.2;
    }

    dragonPointLight.position.set(dragonBoy.position.x - 0.3, 2.8, dragonBoy.position.z + 1.0);
    bladePointLight.position.set(dragonBoy.position.x - 0.7, 1.1 + dragonBoy.position.y, dragonBoy.position.z + 1.1);
    dragonPointLight.intensity = dragonCoil.visible ? (2.5 + Math.sin(t * 26) * 0.55 + summonFlash * 2.0) * Math.max(0, summonScale) : 0;
    bladePointLight.intensity = 2.0 + pulse * 0.6 + (state === 'slash' && timer < 0.22 ? 2.4 : 0);
  };

  const dispose = () => {
    scene.remove(dragonBoy);
    scene.remove(dragonPointLight);
    scene.remove(bladePointLight);
    whiteFlashTex.dispose();
    vfx.dispose();
    mats.dispose();
  };

  return {
    root: dragonBoy,
    getState: () => state,
    isDragonActive,
    triggerState,
    setPosition,
    flashHit,
    setDefeated,
    update,
    dispose
  };
}
