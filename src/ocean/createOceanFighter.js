// @ts-nocheck
import * as THREE from 'three';
import { createOceanMaterials, createOceanRig, createOceanVfx } from './oceanShared';

export function createOceanFighter({
  scene,
  anisotropy = 8,
  arenaRadius = 11.2,
  onImpact
}) {
  const mats = createOceanMaterials(anisotropy);
  const rig = createOceanRig(mats);
  const { oceanQueen, rightLeg, leftLeg, torso, skirtGroup, hairPivots, rightArm, leftArm, trident, tridentTipMarker } = rig;

  // Human height matching Krish & DWZ
  const OCEAN_SCALE = 0.88;
  oceanQueen.scale.setScalar(OCEAN_SCALE);
  scene.add(oceanQueen);

  const vfx = createOceanVfx(scene, mats);

  const tridentLight = new THREE.PointLight(0x4ef4ff, 2.0, 8, 1.6);
  scene.add(tridentLight);

  // Full-body white-hot hit flash (1x1 white DataTexture avoids shader recompiles)
  const whiteFlashTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
  whiteFlashTex.colorSpace = THREE.SRGBColorSpace;
  whiteFlashTex.needsUpdate = true;

  const flashableMats = [
    mats.skinMat, mats.bodiceMat, mats.skirtMat, mats.goldMat,
    mats.pearlMat, mats.gemAquaMat, mats.faceMat, mats.hairMat
  ].filter(Boolean);
  const origEmissives = flashableMats.map((m) => ({
    color: m.emissive ? m.emissive.clone() : new THREE.Color(0x000000),
    intensity: m.emissiveIntensity ?? 0,
    map: m.emissiveMap || null
  }));

  let state = 'idle';
  let timer = 0;
  let impactTriggered = false;
  let defeated = false;
  let hitFlash = 0;
  let recoilPitch = 0;
  let wasFlashing = false;
  let walkPhase = 0;
  let charVelX = 0;
  let charVelZ = 0;
  const slashProjState = { active: false, age: 0, life: 0.62, vx: 0, vz: 0, hitSent: false };

  const _fwd = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _tridentWorld = new THREE.Vector3();
  const _savedTarget = new THREE.Vector3(0, 1.2, 5.0);

  const restoreFlash = () => {
    if (!wasFlashing) return;
    wasFlashing = false;
    for (let i = 0; i < flashableMats.length; i++) {
      const m = flashableMats[i];
      if (origEmissives[i].map) m.emissiveMap = origEmissives[i].map;
      m.emissive.copy(origEmissives[i].color);
      m.emissiveIntensity = origEmissives[i].intensity;
    }
  };

  const triggerState = (next, targetWorldPos) => {
    if (defeated) return;
    if (next === 'idle') {
      state = 'idle';
      timer = 0;
      charVelX = 0; charVelZ = 0;
      oceanQueen.position.y = 0;
      slashProjState.active = false;
      vfx.resetActive();
      return;
    }
    if (state !== 'idle') return;
    if (targetWorldPos) _savedTarget.set(targetWorldPos.x, 1.2, targetWorldPos.z);

    state = next;
    timer = 0;
    impactTriggered = false;

    const fwdX = Math.sin(oceanQueen.rotation.y);
    const fwdZ = Math.cos(oceanQueen.rotation.y);

    if (next === 'slash') {
      vfx.tidalSlashGroup.visible = false;
    } else if (next === 'snakes') {
      const sx = oceanQueen.position.x + fwdX * 1.4;
      const sz = oceanQueen.position.z + fwdZ * 1.4;
      vfx.snakeGroupRoot.position.set(sx, 0, sz);
      vfx.snakeGroupRoot.rotation.y = oceanQueen.rotation.y;
      vfx.snakeGroupRoot.visible = true;
      vfx.spawnShockwave(sx, sz, 0x4ef4ff, 9.5);
      vfx.burstSplash(sx, 0.2, sz, 24, 4.5);
    } else if (next === 'shark') {
      const tx = targetWorldPos ? targetWorldPos.x : oceanQueen.position.x + fwdX * 4.5;
      const tz = targetWorldPos ? targetWorldPos.z : oceanQueen.position.z + fwdZ * 4.5;
      vfx.sharkRoot.position.set(tx, -1.8, tz);
      vfx.sharkRoot.rotation.y = oceanQueen.rotation.y + Math.PI;
      vfx.sharkRoot.visible = true;
      vfx.spawnShockwave(tx, tz, 0xffffff, 11.5);
      vfx.burstSplash(tx, 0.2, tz, 30, 5.8);
    } else if (next === 'tsunami') {
      const wx = oceanQueen.position.x + fwdX * 1.2;
      const wz = oceanQueen.position.z + fwdZ * 1.2;
      vfx.tsunamiGroup.position.set(wx, 0, wz);
      vfx.tsunamiGroup.rotation.y = oceanQueen.rotation.y;
      vfx.tsunamiGroup.scale.set(1, 0.1, 1);
      vfx.tsunamiGroup.visible = true;
      vfx.spawnShockwave(oceanQueen.position.x, oceanQueen.position.z, 0xffffff, 13.0);
      vfx.burstSplash(oceanQueen.position.x, 0.3, oceanQueen.position.z, 32, 6.0);
    }
  };

  const setPosition = (x, z, yaw = 0) => {
    oceanQueen.position.set(x, 0, z);
    oceanQueen.rotation.y = yaw;
  };

  const flashHit = (kbX = 0, kbZ = 0) => {
    hitFlash = 0.28;
    recoilPitch = 0.32;
    if (kbX !== 0 || kbZ !== 0) {
      charVelX += kbX;
      charVelZ += kbZ;
    }
  };

  const setDefeated = (isDefeated) => {
    defeated = !!isDefeated;
    if (defeated) {
      state = 'idle';
      timer = 0;
      charVelX = 0; charVelZ = 0;
      slashProjState.active = false;
      restoreFlash();
      vfx.resetActive();
      oceanQueen.rotation.x = -Math.PI * 0.48;
      oceanQueen.position.y = 0.26;
    } else {
      oceanQueen.rotation.x = 0;
      oceanQueen.position.y = 0;
    }
  };

  const update = (rawDt, t, camera, input = {}, targetWorldPos) => {
    const dt = Math.min(rawDt, 0.05);
    if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - rawDt);
    if (recoilPitch > 0) recoilPitch *= Math.exp(-rawDt * 14);
    if (targetWorldPos) _savedTarget.set(targetWorldPos.x, 1.2, targetWorldPos.z);

    mats.causticsMaps.normalMap.offset.x += dt * 0.08;
    mats.causticsMaps.normalMap.offset.y += dt * 0.05;
    vfx.slashWaveMat.uniforms.uTime.value += dt;
    vfx.tsunamiMat.uniforms.uTime.value += dt;

    if (defeated) {
      restoreFlash();
      vfx.stepPools(dt);
      return;
    }

    if (Math.abs(charVelX) > 0.01 || Math.abs(charVelZ) > 0.01) {
      oceanQueen.position.x += charVelX * dt;
      oceanQueen.position.z += charVelZ * dt;
      const damp = Math.exp(-7.2 * dt);
      charVelX *= damp; charVelZ *= damp;
      const d = Math.hypot(oceanQueen.position.x, oceanQueen.position.z);
      if (d > arenaRadius) { oceanQueen.position.x = (oceanQueen.position.x / d) * arenaRadius; oceanQueen.position.z = (oceanQueen.position.z / d) * arenaRadius; }
    }

    const fwdX = Math.sin(oceanQueen.rotation.y);
    const fwdZ = Math.cos(oceanQueen.rotation.y);

    if (state === 'idle') {
      let mx = 0, mz = 0;
      if (input.worldMoveX !== undefined || input.worldMoveZ !== undefined) {
        mx = input.worldMoveX || 0; mz = input.worldMoveZ || 0;
      } else {
        const inF = (input.forward || 0) - (input.backward || 0);
        const inR = (input.right || 0) - (input.left || 0);
        if (inF !== 0 || inR !== 0) {
          camera.getWorldDirection(_fwd); _fwd.y = 0;
          if (_fwd.lengthSq() > 1e-5) _fwd.normalize();
          _right.crossVectors(_fwd, THREE.Object3D.DEFAULT_UP).normalize();
          mx = _fwd.x * inF + _right.x * inR; mz = _fwd.z * inF + _right.z * inR;
        }
      }
      const mLen = Math.hypot(mx, mz);
      if (mLen > 0.02) {
        mx /= mLen; mz /= mLen;
        const speed = input.run ? 6.6 : 4.9;
        oceanQueen.position.x += mx * speed * dt;
        oceanQueen.position.z += mz * speed * dt;
        const dist = Math.hypot(oceanQueen.position.x, oceanQueen.position.z);
        if (dist > arenaRadius) { oceanQueen.position.x = (oceanQueen.position.x / dist) * arenaRadius; oceanQueen.position.z = (oceanQueen.position.z / dist) * arenaRadius; }
        const targetYaw = Math.atan2(mx, mz);
        let diff = targetYaw - oceanQueen.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        oceanQueen.rotation.y += diff * Math.min(1, dt * 12);

        walkPhase += dt * (input.run ? 11.4 : 8.5);
        const sw = Math.sin(walkPhase);
        leftLeg.rotation.x = sw * 0.52; rightLeg.rotation.x = -sw * 0.52;
        leftArm.rotation.x = -0.22 - sw * 0.34; rightArm.rotation.x = -0.42 + sw * 0.22;
        torso.position.y = 0.74 + Math.abs(Math.cos(walkPhase)) * 0.04;
        skirtGroup.rotation.z = sw * 0.05;
        hairPivots.forEach((hp, i) => { hp.rotation.x = THREE.MathUtils.lerp(hp.rotation.x, 0.22 + Math.sin(t * 4 + i) * 0.05, 0.14); });
      } else {
        leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.16);
        rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.16);
        rightArm.rotation.set(THREE.MathUtils.lerp(rightArm.rotation.x, -0.42, 0.16), THREE.MathUtils.lerp(rightArm.rotation.y, -0.15, 0.16), THREE.MathUtils.lerp(rightArm.rotation.z, 0.18, 0.16));
        leftArm.rotation.set(THREE.MathUtils.lerp(leftArm.rotation.x, -0.22, 0.16), THREE.MathUtils.lerp(leftArm.rotation.y, 0.16, 0.16), THREE.MathUtils.lerp(leftArm.rotation.z, -0.14, 0.16));
        torso.rotation.set(THREE.MathUtils.lerp(torso.rotation.x, 0, 0.16), THREE.MathUtils.lerp(torso.rotation.y, 0, 0.16), 0);
        torso.position.y = 0.74 + Math.sin(t * 2.1) * 0.02;
        skirtGroup.rotation.z = Math.sin(t * 1.9) * 0.03;
        hairPivots.forEach((hp, i) => { hp.rotation.x = THREE.MathUtils.lerp(hp.rotation.x, 0.06 + Math.sin(t * 2.2 + i * 0.65) * 0.04, 0.12); });
      }
    } else if (state === 'slash') {
      timer += dt;
      if (timer < 0.14) {
        const ease = Math.min(1, timer / 0.14);
        torso.rotation.y = THREE.MathUtils.lerp(0, -1.0, ease);
        rightArm.rotation.set(THREE.MathUtils.lerp(-0.42, -1.05, ease), THREE.MathUtils.lerp(-0.15, -0.92, ease), 0.5);
        trident.rotation.x = THREE.MathUtils.lerp(Math.PI * 0.42, Math.PI * 0.22, ease);
      } else if (timer < 0.34) {
        const p = (timer - 0.14) / 0.2;
        torso.rotation.y = THREE.MathUtils.lerp(-1.0, 1.08, p);
        rightArm.rotation.set(-0.78, THREE.MathUtils.lerp(-0.92, 1.15, p), 0.12);
        trident.rotation.x = THREE.MathUtils.lerp(Math.PI * 0.22, Math.PI * 0.62, p);
        if (!impactTriggered && p > 0.35) {
          impactTriggered = true;
          oceanQueen.updateMatrixWorld(true);
          tridentTipMarker.getWorldPosition(_tridentWorld);
          vfx.tidalSlashGroup.position.set(_tridentWorld.x, Math.max(0.85, _tridentWorld.y), _tridentWorld.z);
          vfx.tidalSlashGroup.rotation.set(0.06, oceanQueen.rotation.y, 0.1);
          vfx.tidalSlashGroup.scale.set(0.82, 0.58, 0.85);
          vfx.tidalSlashGroup.visible = true;
          vfx.slashWaveMat.uniforms.uOpacity.value = 1.0;
          vfx.slashFoamEdgeMat.opacity = 0.95;
          slashProjState.active = true; slashProjState.age = 0; slashProjState.hitSent = false;
          slashProjState.vx = fwdX * 14.5; slashProjState.vz = fwdZ * 14.5;
          vfx.spawnShockwave(vfx.tidalSlashGroup.position.x, vfx.tidalSlashGroup.position.z, 0x52f0ff, 10.5);
          vfx.burstSplash(vfx.tidalSlashGroup.position.x, vfx.tidalSlashGroup.position.y, vfx.tidalSlashGroup.position.z, 18, 4.6);
          onImpact?.('slash', new THREE.Vector3(oceanQueen.position.x + fwdX * 2.2, 1.1, oceanQueen.position.z + fwdZ * 2.2));
        }
      } else if (timer < 0.56) {
        const p = (timer - 0.34) / 0.22;
        torso.rotation.y = THREE.MathUtils.lerp(1.08, 0, p);
        rightArm.rotation.set(THREE.MathUtils.lerp(-0.78, -0.42, p), THREE.MathUtils.lerp(1.15, -0.15, p), THREE.MathUtils.lerp(0.12, 0.18, p));
        trident.rotation.x = THREE.MathUtils.lerp(Math.PI * 0.62, Math.PI * 0.42, p);
      } else {
        trident.rotation.x = Math.PI * 0.42;
        state = 'idle'; timer = 0;
      }
    } else if (state === 'snakes') {
      timer += dt;
      vfx.whirlpoolMat.uniforms.uTime.value = t;
      vfx.whirlpoolRing.rotation.z += dt * 1.6;
      if (timer < 0.38) {
        const p = timer / 0.38;
        const ease = 1 - Math.pow(1 - p, 2);
        rightArm.rotation.x = -0.42 - Math.sin(p * Math.PI) * 1.15;
        vfx.seaSnakes.forEach((s) => {
          s.root.position.set(s.offsetX + Math.sin(t * 7 + s.phaseOffset) * 0.22, -1.6 + ease * 2.75, Math.cos(t * 5 + s.phaseOffset) * 0.18);
          s.root.rotation.x = THREE.MathUtils.lerp(-0.9, 0.12, ease);
          s.spineJoints.forEach((j, idx) => { j.rotation.y = Math.sin(t * 10 - idx * 0.52 + s.phaseOffset) * 0.28; });
        });
      } else if (timer < 1.18) {
        const p = (timer - 0.38) / 0.8;
        vfx.seaSnakes.forEach((s) => {
          s.root.position.set(s.offsetX + Math.sin(t * 12 + s.phaseOffset) * 0.38, 1.15 + Math.sin(p * Math.PI * 1.4 + s.phaseOffset) * 0.28, Math.sin(p * Math.PI * 0.65) * 4.4);
          s.jaw.rotation.x = 0.38 + Math.sin(t * 18) * 0.2;
          s.spineJoints.forEach((j, idx) => { j.rotation.y = Math.sin(t * 14 - idx * 0.55 + s.phaseOffset) * (0.22 + (idx / vfx.SNAKE_SEGS) * 0.2); });
        });
        if (!impactTriggered && p > 0.38) {
          impactTriggered = true;
          const ix = vfx.snakeGroupRoot.position.x + fwdX * 3.0;
          const iz = vfx.snakeGroupRoot.position.z + fwdZ * 3.0;
          vfx.spawnShockwave(ix, iz, 0x4ef4ff, 11.5);
          onImpact?.('snakes', new THREE.Vector3(ix, 1.15, iz));
        }
      } else if (timer < 1.52) {
        const p = (timer - 1.18) / 0.34;
        vfx.seaSnakes.forEach((s) => { s.root.position.y = THREE.MathUtils.lerp(1.15, -2.1, p * p); s.root.rotation.x = p * 0.85; });
      } else {
        vfx.snakeGroupRoot.visible = false;
        state = 'idle'; timer = 0;
      }
    } else if (state === 'shark') {
      timer += dt;
      const swimFreq = timer < 0.34 ? 14 : 20;
      const posAttr = vfx.sharkBodyGeo.attributes.position;
      const arr = posAttr.array;
      for (let i = 0; i < arr.length; i += 3) {
        const bz = vfx.sharkBasePositions[i + 2];
        const bodyU = Math.max(0, Math.min(1, (1.95 - bz) / 4.65));
        arr[i] = vfx.sharkBasePositions[i] + Math.sin(t * swimFreq - bodyU * 4.4) * Math.pow(bodyU, 1.55) * 0.34;
      }
      posAttr.needsUpdate = true;
      vfx.caudalJoint.position.x = Math.sin(t * swimFreq - 4.4) * 0.34;
      vfx.caudalJoint.rotation.y = Math.cos(t * swimFreq - 4.4) * 0.32;

      if (timer < 0.34) {
        const p = timer / 0.34;
        vfx.sharkBodyGroup.visible = false;
        vfx.warningFin.visible = true;
        vfx.warningFin.position.set(Math.cos(p * Math.PI * 2) * 1.1, 0.0, Math.sin(p * Math.PI * 2) * 1.1);
        vfx.warningFin.rotation.y = -p * Math.PI * 2;
        vfx.sharkRoot.position.y = 0;
      } else if (timer < 0.72) {
        vfx.sharkBodyGroup.visible = true;
        vfx.warningFin.visible = false;
        const p = (timer - 0.34) / 0.38;
        const ease = 1 - Math.pow(1 - p, 2.2);
        rightArm.rotation.x = -0.42 - ease * 0.9;
        vfx.sharkRoot.position.y = THREE.MathUtils.lerp(-2.2, 2.2, ease);
        vfx.sharkBodyGroup.rotation.x = THREE.MathUtils.lerp(-0.92, -0.14, ease);
        vfx.sharkJaw.rotation.x = THREE.MathUtils.lerp(0.08, 0.78, ease);
      } else if (timer < 1.05) {
        const p = (timer - 0.72) / 0.33;
        vfx.sharkJaw.rotation.x = THREE.MathUtils.lerp(0.78, 0.02, Math.min(1, p * 4.8));
        vfx.sharkBodyGroup.rotation.z = p * 0.85;
        if (!impactTriggered) {
          impactTriggered = true;
          const sx = vfx.sharkRoot.position.x, sz = vfx.sharkRoot.position.z;
          vfx.spawnShockwave(sx, sz, 0xffffff, 13.5);
          vfx.spawnWetTrail(sx, sz, 1.5, 4.2);
          vfx.burstSplash(sx, 1.5, sz, 38, 6.8);
          onImpact?.('shark', new THREE.Vector3(sx, 1.35, sz));
        }
      } else if (timer < 1.52) {
        const p = (timer - 1.05) / 0.47;
        vfx.sharkRoot.position.y = THREE.MathUtils.lerp(2.2, -2.6, p * p);
        vfx.sharkBodyGroup.rotation.x = THREE.MathUtils.lerp(-0.14, 0.96, p);
      } else {
        vfx.sharkBodyGroup.visible = true;
        vfx.warningFin.visible = false;
        vfx.sharkRoot.visible = false;
        state = 'idle'; timer = 0;
      }
    } else if (state === 'tsunami') {
      timer += dt;
      if (timer < 0.32) {
        const p = timer / 0.32;
        oceanQueen.position.y = Math.sin(p * Math.PI) * 0.75;
        rightArm.rotation.x = -0.42 - p * 1.9;
        leftArm.rotation.x = -0.22 - p * 1.7;
        vfx.tsunamiGroup.scale.set(1, Math.max(0.1, p), 1);
        vfx.tsunamiMat.uniforms.uOpacity.value = p * 0.95;
      } else if (timer < 1.55) {
        oceanQueen.position.y = 0;
        const p = (timer - 0.32) / 1.23;
        vfx.tsunamiGroup.position.x = oceanQueen.position.x + fwdX * (1.2 + p * 8.2);
        vfx.tsunamiGroup.position.z = oceanQueen.position.z + fwdZ * (1.2 + p * 8.2);
        vfx.tsunamiGroup.scale.set(1 + p * 0.25, 1.0 - p * 0.28, 1);
        vfx.tsunamiMat.uniforms.uOpacity.value = Math.max(0, 0.95 * (1 - p * 0.65));
        if (Math.random() < 0.7) {
          vfx.emitSpray(
            vfx.tsunamiGroup.position.x + (Math.random() - 0.5) * vfx.waveWidth * 0.75,
            3.2 * vfx.tsunamiGroup.scale.y,
            vfx.tsunamiGroup.position.z + (Math.random() - 0.5) * 1.4,
            fwdX * 3.5, 1.5 + Math.random() * 2.5, fwdZ * 3.5, 0.6, 7.2, 0.9, 0.99, 1.0
          );
        }
        if (!impactTriggered && p > 0.22) {
          impactTriggered = true;
          vfx.spawnShockwave(vfx.tsunamiGroup.position.x, vfx.tsunamiGroup.position.z, 0x52f0ff, 14.0);
          vfx.spawnWetTrail(vfx.tsunamiGroup.position.x, vfx.tsunamiGroup.position.z, 2.2, 4.8);
          onImpact?.('tsunami', new THREE.Vector3(vfx.tsunamiGroup.position.x, 1.5, vfx.tsunamiGroup.position.z));
        }
      } else {
        oceanQueen.position.y = 0;
        vfx.tsunamiGroup.visible = false;
        state = 'idle'; timer = 0;
      }
    }

    if (slashProjState.active) {
      slashProjState.age += dt;
      vfx.tidalSlashGroup.position.x += slashProjState.vx * dt;
      vfx.tidalSlashGroup.position.z += slashProjState.vz * dt;
      const wp = slashProjState.age / slashProjState.life;
      vfx.tidalSlashGroup.scale.set(0.82 + wp * 0.9, Math.max(0.28, 0.58 - wp * 0.22), 0.85 + wp * 0.6);
      const fade = Math.max(0, 1.0 - wp * 1.15);
      vfx.slashWaveMat.uniforms.uOpacity.value = fade;
      vfx.slashFoamEdgeMat.opacity = fade * 0.92;
      if (slashProjState.age >= slashProjState.life) {
        vfx.burstSplash(vfx.tidalSlashGroup.position.x, vfx.tidalSlashGroup.position.y, vfx.tidalSlashGroup.position.z, 24, 5.2);
        slashProjState.active = false;
        vfx.tidalSlashGroup.visible = false;
      }
    }

    // White-hot full-body hit flash
    if (hitFlash > 0) {
      wasFlashing = true;
      const f = Math.min(1, hitFlash / 0.14);
      for (let i = 0; i < flashableMats.length; i++) {
        const m = flashableMats[i];
        if (origEmissives[i].map) m.emissiveMap = whiteFlashTex;
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = 1.85 * f;
      }
      if (state === 'idle') torso.rotation.x -= recoilPitch;
    } else {
      restoreFlash();
    }

    oceanQueen.updateMatrixWorld(true);
    tridentTipMarker.getWorldPosition(_tridentWorld);
    tridentLight.position.copy(_tridentWorld);
    tridentLight.intensity = 2.0 + Math.sin(t * 3.0) * 0.45;
    vfx.stepPools(dt);
  };

  const dispose = () => {
    scene.remove(oceanQueen);
    scene.remove(tridentLight);
    whiteFlashTex.dispose();
    vfx.dispose();
    mats.dispose();
  };

  return {
    root: oceanQueen,
    getState: () => state,
    triggerState,
    setPosition,
    flashHit,
    setDefeated,
    update,
    dispose
  };
}
