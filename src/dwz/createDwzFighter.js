// @ts-nocheck
import * as THREE from 'three';
import { createDwzMaterials, createDwzRig, createDwzVfx } from './dwzShared';

export function createDwzFighter({
  scene,
  anisotropy = 8,
  arenaRadius = 11.2,
  onImpact,
  onTriggerStasis,
  onTriggerReverse,
  onTriggerTimeStop
}) {
  const mats = createDwzMaterials(anisotropy);
  const rig = createDwzRig(mats);
  const {
    dwz, rightLeg, leftLeg, torso, rightArm, leftArm,
    leftWing, rightWing, tabardPivot, bladeGroup, sunCoreSssMat
  } = rig;

  // Human height matching Krish (~half the stature of Demon/Mahoraga)
  const DWZ_SCALE = 0.88;
  dwz.scale.setScalar(DWZ_SCALE);
  scene.add(dwz);

  const vfx = createDwzVfx(scene, mats, window.innerHeight || 720);

  const coreLight = new THREE.PointLight(0xffd22e, 2.5, 7, 1.6);
  scene.add(coreLight);
  const fxLight = new THREE.PointLight(0xffd240, 0, 14, 1.5);
  scene.add(fxLight);

  // Full-body white-hot hit flash (1x1 white DataTexture avoids shader recompiles)
  const whiteFlashTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
  whiteFlashTex.colorSpace = THREE.SRGBColorSpace;
  whiteFlashTex.needsUpdate = true;

  const flashableMats = [
    mats.crimsonArmorMat,
    mats.brassTrimMat,
    mats.leatherBeltMat,
    mats.ivoryTabardMat,
    mats.wingFeatherMat,
    mats.visorMat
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
  let stasisTimer = 0; // Active damage-nullifying shield duration
  let hitFlash = 0;
  let recoilPitch = 0;
  let wasFlashing = false;
  let walkPhase = 0;
  let charVelX = 0;
  let charVelZ = 0;
  let crackLife = 0;
  let tsStepTimer = 0;
  let worldFrozenByMe = false;

  const rewindOrigin = new THREE.Vector3();
  const _fwd = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _tmpV = new THREE.Vector3();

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

  const triggerState = (next) => {
    if (defeated) return;
    if (next === 'idle') {
      state = 'idle';
      timer = 0;
      charVelX = 0; charVelZ = 0;
      dwz.position.y = 0;
      bladeGroup.visible = false;
      vfx.slashArc.visible = false;
      return;
    }
    if (state !== 'idle' || stasisTimer > 0) return;
    state = next;
    timer = 0;
    impactTriggered = false;
    const fwdX = Math.sin(dwz.rotation.y);
    const fwdZ = Math.cos(dwz.rotation.y);

    if (next === 'slash') {
      bladeGroup.visible = true;
    } else if (next === 'stasis') {
      stasisTimer = 2.0; // Defensive shield nullifies ALL incoming damage for 2.0s!
      vfx.stasisDome.visible = true;
      vfx.stasisClockDecal.visible = true;
      vfx.stasisDome.position.set(dwz.position.x, 1.0, dwz.position.z);
      vfx.stasisClockDecal.position.set(dwz.position.x, 0.03, dwz.position.z);
      vfx.spawnShockwave(dwz.position.x, dwz.position.z, 0xffe46b, 0.5, 9.5, 1.5, 0.9);
      onTriggerStasis?.();
    } else if (next === 'rupture') {
      rewindOrigin.copy(dwz.position);
      vfx.portalGroup.visible = true;
      vfx.portalGroup.scale.setScalar(0.01);
      vfx.portalGroup.position.set(dwz.position.x - fwdX * 1.15, 1.85, dwz.position.z - fwdZ * 1.15);
      vfx.portalGroup.rotation.y = dwz.rotation.y;
    } else if (next === 'timestop') {
      vfx.tsDome.visible = true;
      vfx.tsDome.position.set(dwz.position.x, 1.2, dwz.position.z);
      vfx.tsDome.scale.setScalar(0.05);
    }
  };

  const setTimeStopVisual = (active, remaining) => {
    worldFrozenByMe = active;
    vfx.tsFloorClock.visible = active;
    vfx.frozenPropsGroup.visible = active;
    if (active) {
      vfx.tsFloorClock.position.set(dwz.position.x, 0.035, dwz.position.z);
      vfx.tsFloorClock.material.opacity = 0.85;
      vfx.tsFloorClock.rotation.z = -((3.0 - remaining) / 3.0) * Math.PI * 2;
    } else if (vfx.frozenPropsGroup.visible === false) {
      vfx.tsDome.visible = false;
    }
  };

  const triggerTimeResumeBurst = () => {
    worldFrozenByMe = false;
    vfx.frozenPropsGroup.visible = false;
    vfx.tsFloorClock.visible = false;
    vfx.tsDome.visible = false;
    vfx.spawnShockwave(dwz.position.x, dwz.position.z, 0xfff0c4, 0.6, 15.0, 1.5, 0.95);
    vfx.frozenShards.forEach((s) => {
      vfx.emitParticle({
        x: s.basePos.x, y: s.basePos.y, z: s.basePos.z,
        vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 4, vz: (Math.random() - 0.5) * 6,
        gravity: 4.5, life: 0.65, size0: 0.25, r: 0.88, g: 0.94, b: 1.0
      });
    });
  };

  const setPosition = (x, z, yaw = 0) => {
    dwz.position.set(x, 0, z);
    dwz.rotation.y = yaw;
  };

  const flashHit = (kbX = 0, kbZ = 0) => {
    if (stasisTimer > 0) return; // Stasis blocks recoil & hit flash completely!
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
      stasisTimer = 0;
      charVelX = 0; charVelZ = 0;
      restoreFlash();
      bladeGroup.visible = false;
      vfx.resetActive();
      dwz.rotation.x = -Math.PI * 0.48;
      dwz.position.y = 0.28;
    } else {
      dwz.rotation.x = 0;
      dwz.position.y = 0;
    }
  };

  const update = (rawDt, t, camera, input = {}) => {
    const dt = Math.min(rawDt, 0.05);
    if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - rawDt);
    if (recoilPitch > 0) recoilPitch *= Math.exp(-rawDt * 14);
    if (stasisTimer > 0) stasisTimer = Math.max(0, stasisTimer - dt);

    rig.sunCoreSssMat.uniforms.uTime.value = t;
    vfx.stasisDomeMat.uniforms.uTime.value = t;
    vfx.slashRibbonMat.uniforms.uTime.value = t;
    vfx.voidCoreMat.uniforms.uTime.value = t;

    if (defeated) {
      restoreFlash();
      vfx.stepPools(dt);
      return;
    }

    // Stasis bubble smoothly follows DWZ while active
    if (stasisTimer > 0) {
      const fadeIn = Math.min(1, (2.0 - stasisTimer) / 0.16);
      const fadeOut = Math.min(1, stasisTimer / 0.28);
      const op = Math.min(fadeIn, fadeOut);
      vfx.stasisDome.visible = true;
      vfx.stasisClockDecal.visible = true;
      vfx.stasisDome.position.set(dwz.position.x, 1.0, dwz.position.z);
      vfx.stasisDome.scale.setScalar(0.35 + fadeIn * 0.65);
      vfx.stasisDomeMat.uniforms.uOpacity.value = 0.78 * op;
      vfx.stasisClockDecal.position.set(dwz.position.x, 0.03, dwz.position.z);
      vfx.stasisClockDecal.material.opacity = 0.85 * op;
      vfx.stasisClockDecal.rotation.z = t * 0.55;
      fxLight.position.set(dwz.position.x, 2.2, dwz.position.z);
      fxLight.intensity = 3.8 * op;
    } else if (vfx.stasisDome.visible) {
      vfx.stasisDome.visible = false;
      vfx.stasisClockDecal.visible = false;
      fxLight.intensity = 0;
    }

    // Knockback slide
    if (Math.abs(charVelX) > 0.01 || Math.abs(charVelZ) > 0.01) {
      dwz.position.x += charVelX * dt;
      dwz.position.z += charVelZ * dt;
      const damp = Math.exp(-7.2 * dt);
      charVelX *= damp; charVelZ *= damp;
      const d = Math.hypot(dwz.position.x, dwz.position.z);
      if (d > arenaRadius) {
        dwz.position.x = (dwz.position.x / d) * arenaRadius;
        dwz.position.z = (dwz.position.z / d) * arenaRadius;
      }
    }

    const fwdX = Math.sin(dwz.rotation.y);
    const fwdZ = Math.cos(dwz.rotation.y);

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
        const speed = input.run ? 6.6 : 4.8;
        dwz.position.x += mx * speed * dt;
        dwz.position.z += mz * speed * dt;
        const dist = Math.hypot(dwz.position.x, dwz.position.z);
        if (dist > arenaRadius) {
          dwz.position.x = (dwz.position.x / dist) * arenaRadius;
          dwz.position.z = (dwz.position.z / dist) * arenaRadius;
        }
        const targetYaw = Math.atan2(mx, mz);
        let diff = targetYaw - dwz.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        dwz.rotation.y += diff * Math.min(1, dt * 12);

        walkPhase += dt * (input.run ? 11.4 : 8.4);
        const sw = Math.sin(walkPhase);
        leftLeg.rotation.x = sw * 0.5;
        rightLeg.rotation.x = -sw * 0.5;
        leftArm.rotation.x = -sw * 0.35;
        rightArm.rotation.x = sw * 0.35;
        leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, 0.22, 0.14);
        rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, -0.22, 0.14);
        torso.position.y = 0.82 + Math.abs(Math.cos(walkPhase)) * 0.04;
        leftWing.rotation.y = -0.25 + Math.sin(walkPhase * 0.5) * 0.08;
        rightWing.rotation.y = 0.25 - Math.sin(walkPhase * 0.5) * 0.08;
        tabardPivot.rotation.x = -0.08 - Math.abs(sw) * 0.14;

        if (worldFrozenByMe) {
          tsStepTimer += dt;
          if (tsStepTimer > 0.28) {
            tsStepTimer = 0;
            vfx.spawnShockwave(dwz.position.x, dwz.position.z, 0xffe46b, 0.22, 3.8, 2.2, 0.58);
          }
        }
      } else {
        const breathe = Math.sin(t * 2.0) * 0.025;
        leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.15);
        rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.15);
        leftArm.rotation.set(
          THREE.MathUtils.lerp(leftArm.rotation.x, -0.06 + Math.sin(t * 1.6) * 0.03, 0.14),
          0,
          THREE.MathUtils.lerp(leftArm.rotation.z, 0.24 + breathe, 0.14)
        );
        rightArm.rotation.set(
          THREE.MathUtils.lerp(rightArm.rotation.x, -0.06 - Math.sin(t * 1.6) * 0.03, 0.14),
          0,
          THREE.MathUtils.lerp(rightArm.rotation.z, -0.24 - breathe, 0.14)
        );
        torso.position.y = THREE.MathUtils.lerp(torso.position.y, 0.82 + Math.sin(t * 2.0) * 0.02, 0.14);
        torso.rotation.set(0, 0, 0);
        leftWing.rotation.y = -0.28 + Math.sin(t * 1.6) * 0.06;
        rightWing.rotation.y = 0.28 - Math.sin(t * 1.6) * 0.06;
        tabardPivot.rotation.x = Math.sin(t * 2.0) * 0.05;
      }
    }

    // State machine
    if (state === 'slash') {
      timer += dt;
      if (timer < 0.11) {
        const p = timer / 0.11;
        torso.rotation.y = THREE.MathUtils.lerp(0, -0.88, p);
        rightArm.rotation.set(-0.6, -1.1, -0.35);
        leftWing.rotation.y = -0.62;
        rightWing.rotation.y = 0.62;
      } else if (timer < 0.26) {
        const p = (timer - 0.11) / 0.15;
        torso.rotation.y = THREE.MathUtils.lerp(-0.88, 0.92, p);
        rightArm.rotation.set(-0.85, 1.15, -0.25);
        dwz.position.x += fwdX * 4.2 * dt;
        dwz.position.z += fwdZ * 4.2 * dt;
        const dA = Math.hypot(dwz.position.x, dwz.position.z);
        if (dA > arenaRadius) {
          dwz.position.x = (dwz.position.x / dA) * arenaRadius;
          dwz.position.z = (dwz.position.z / dA) * arenaRadius;
        }
        vfx.slashArc.visible = true;
        vfx.slashArc.position.set(dwz.position.x, 1.15, dwz.position.z);
        vfx.slashArc.rotation.z = dwz.rotation.y - Math.PI / 2;
        vfx.slashRibbonMat.uniforms.uOpacity.value = 0.95;
        if (!impactTriggered) {
          impactTriggered = true;
          const ix = dwz.position.x + fwdX * 1.5;
          const iz = dwz.position.z + fwdZ * 1.5;
          vfx.spawnShockwave(ix, iz, 0xffe04a, 0.45, 11, 2.2, 0.95);
          for (let i = 0; i < 24; i++) {
            const a = Math.random() * Math.PI * 2;
            vfx.emitParticle({
              x: ix, y: 1.15, z: iz,
              vx: Math.cos(a) * (3 + Math.random() * 5), vy: 1 + Math.random() * 3, vz: Math.sin(a) * (3 + Math.random() * 5),
              gravity: 6.5, life: 0.42, size0: 0.22, r: 1.0, g: 0.88, b: 0.28
            });
          }
          onImpact?.('slash', new THREE.Vector3(ix, 1.15, iz));
        }
      } else if (timer < 0.46) {
        const fp = (timer - 0.26) / 0.2;
        vfx.slashRibbonMat.uniforms.uOpacity.value = Math.max(0, 1 - fp);
        torso.rotation.y = THREE.MathUtils.lerp(0.92, 0, fp);
      } else {
        bladeGroup.visible = false;
        vfx.slashArc.visible = false;
        state = 'idle'; timer = 0;
      }
    } else if (state === 'stasis') {
      timer += dt;
      if (timer < 0.26) {
        const p = timer / 0.26;
        leftArm.rotation.x = THREE.MathUtils.lerp(0, -2.0, p);
        rightArm.rotation.x = THREE.MathUtils.lerp(0, -2.0, p);
        leftWing.rotation.y = THREE.MathUtils.lerp(-0.28, -0.78, p);
        rightWing.rotation.y = THREE.MathUtils.lerp(0.28, 0.78, p);
      } else if (timer < 0.56) {
        const p = (timer - 0.26) / 0.3;
        leftArm.rotation.x = THREE.MathUtils.lerp(-2.0, -0.06, p);
        rightArm.rotation.x = THREE.MathUtils.lerp(-2.0, -0.06, p);
      } else {
        state = 'idle'; timer = 0;
      }
    } else if (state === 'rupture') {
      // Reverse (0 DMG) — rewinds time 1 second to restore DWZ HP!
      timer += dt;
      const pPos = vfx.portalGroup.position;
      vfx.portalDial.rotation.z -= dt * 1.4;
      vfx.gearOuter.rotation.z += dt * 1.8;
      vfx.gearMid.rotation.z -= dt * 2.6;
      vfx.gearInner.rotation.z += dt * 3.8;

      if (timer < 0.28) {
        const p = timer / 0.28;
        const ep = 1 - Math.pow(1 - p, 2.4);
        vfx.portalGroup.scale.setScalar(Math.max(0.01, ep * 0.85));
        vfx.voidCoreMat.uniforms.uOpacity.value = ep;
        vfx.refractHaloMat.opacity = ep * 0.48;
        vfx.refractHalo.scale.setScalar(1.0 + Math.sin(t * 18) * 0.05);
        dwz.position.x = rewindOrigin.x + fwdX * (p * 1.8);
        dwz.position.z = rewindOrigin.z + fwdZ * (p * 1.8);
        leftWing.rotation.y = -0.68;
        rightWing.rotation.y = 0.68;
        vfx.holoMat.opacity = 0.45 * (1 - p * 0.2);
        vfx.holoAfterimages.forEach((h, idx) => {
          h.visible = true;
          const u = (idx + 1) / 4;
          h.position.set(
            THREE.MathUtils.lerp(rewindOrigin.x, dwz.position.x, 1 - u),
            0,
            THREE.MathUtils.lerp(rewindOrigin.z, dwz.position.z, 1 - u)
          );
          h.rotation.y = dwz.rotation.y;
          h.userData.miniClock.rotation.z -= dt * 4.5;
        });
        vfx.lightningFilaments.forEach((fl) => {
          fl.line.visible = true;
          fl.mat.opacity = 0.92;
          for (let v = 0; v < fl.FILAMENT_VERTS; v++) {
            const u = v / (fl.FILAMENT_VERTS - 1);
            const jag = Math.sin(u * Math.PI) * 0.34;
            fl.arr[v * 3] = THREE.MathUtils.lerp(pPos.x, dwz.position.x, u) + (Math.random() - 0.5) * jag;
            fl.arr[v * 3 + 1] = THREE.MathUtils.lerp(pPos.y, 1.35, u) + (Math.random() - 0.5) * jag;
            fl.arr[v * 3 + 2] = THREE.MathUtils.lerp(pPos.z, dwz.position.z, u) + (Math.random() - 0.5) * jag;
          }
          fl.geo.attributes.position.needsUpdate = true;
        });
        vfx.clockArrows.forEach((ca) => {
          ca.mesh.visible = true;
          const dist = 0.7 + p * 2.5;
          ca.mesh.position.set(
            pPos.x + fwdX * dist + Math.cos(ca.laneAng) * ca.radius,
            pPos.y + Math.sin(ca.laneAng) * ca.radius,
            pPos.z + fwdZ * dist
          );
          ca.mesh.rotation.y = dwz.rotation.y;
        });
      } else if (timer < 0.72) {
        const rp = (timer - 0.28) / 0.44;
        _tmpV.set(rewindOrigin.x + fwdX * 1.8, 0, rewindOrigin.z + fwdZ * 1.8);
        dwz.position.lerpVectors(_tmpV, rewindOrigin, rp);
        vfx.clockArrows.forEach((ca) => {
          const dist = 3.2 * (1 - rp);
          ca.mesh.position.set(
            pPos.x + fwdX * dist + Math.cos(ca.laneAng) * ca.radius * (1 - rp * 0.4),
            pPos.y + Math.sin(ca.laneAng) * ca.radius * (1 - rp * 0.4),
            pPos.z + fwdZ * dist
          );
          ca.mesh.rotation.y = dwz.rotation.y + Math.PI;
        });
        vfx.lightningFilaments.forEach((fl) => {
          fl.mat.opacity = Math.max(0, 0.92 * (1 - rp * 0.8));
        });
        for (let i = 0; i < 3; i++) {
          const a = Math.random() * Math.PI * 2;
          const rad = 1.5 + Math.random() * 1.4;
          vfx.emitParticle({
            x: pPos.x + Math.cos(a) * rad,
            y: pPos.y + (Math.random() - 0.5) * rad,
            z: pPos.z + Math.sin(a) * rad,
            attract: true, ax: pPos.x, ay: pPos.y, az: pPos.z, attractForce: 28,
            drag: 2.0, life: 0.36, size0: 0.18, r: 1.0, g: 0.9, b: 0.36
          });
        }
        if (!impactTriggered && rp > 0.55) {
          impactTriggered = true;
          vfx.crackDecal.position.set(rewindOrigin.x, 0.02, rewindOrigin.z);
          vfx.crackDecal.visible = true;
          vfx.crackDecal.material.opacity = 0.96;
          crackLife = 2.2;
          vfx.spawnShockwave(rewindOrigin.x, rewindOrigin.z, 0xffe04a, 0.45, 11.5, 1.8, 0.95);
          onTriggerReverse?.();
        }
        vfx.holoMat.opacity = Math.max(0, 0.45 * (1 - rp));
      } else if (timer < 0.96) {
        const fp = (timer - 0.72) / 0.24;
        vfx.portalGroup.scale.setScalar(Math.max(0.01, (1 - fp) * 0.85));
        vfx.voidCoreMat.uniforms.uOpacity.value = Math.max(0, 1 - fp);
        vfx.refractHaloMat.opacity = Math.max(0, 0.48 * (1 - fp));
      } else {
        vfx.portalGroup.visible = false;
        vfx.holoAfterimages.forEach((h) => { h.visible = false; });
        vfx.lightningFilaments.forEach((fl) => { fl.line.visible = false; });
        vfx.clockArrows.forEach((ca) => { ca.mesh.visible = false; });
        state = 'idle'; timer = 0;
      }
    } else if (state === 'timestop') {
      timer += dt;
      if (timer < 0.34) {
        const p = timer / 0.34;
        dwz.position.y = p * 0.62;
        leftWing.rotation.y = THREE.MathUtils.lerp(-0.28, -0.88, p);
        rightWing.rotation.y = THREE.MathUtils.lerp(0.28, 0.88, p);
        rightArm.rotation.set(THREE.MathUtils.lerp(0, -2.4, p), 0, THREE.MathUtils.lerp(-0.24, -0.32, p));
        leftArm.rotation.set(THREE.MathUtils.lerp(0, -0.6, p), 0, THREE.MathUtils.lerp(0.24, 0.35, p));
      } else if (timer < 0.68) {
        if (!impactTriggered) {
          impactTriggered = true;
          rightArm.rotation.set(0.35, 0, -0.2);
          vfx.spawnShockwave(dwz.position.x, dwz.position.z, 0xfff4c8, 0.5, 16.5, 1.4, 0.95);
          onTriggerTimeStop?.();
        }
        const ep = (timer - 0.34) / 0.34;
        vfx.tsDome.scale.setScalar(0.1 + ep * 1.45);
        vfx.tsDomeMat.opacity = Math.max(0, 0.62 * (1 - ep));
        dwz.position.y = THREE.MathUtils.lerp(0.62, 0, ep);
      } else {
        dwz.position.y = 0;
        vfx.tsDome.visible = false;
        state = 'idle'; timer = 0;
      }
    }

    if (crackLife > 0) {
      crackLife -= rawDt;
      vfx.crackDecal.material.opacity = Math.max(0, Math.min(0.95, crackLife * 0.55));
      if (crackLife <= 0) vfx.crackDecal.visible = false;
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
      if (state === 'idle') {
        torso.rotation.x -= recoilPitch;
      }
    } else {
      restoreFlash();
    }

    const pulse = 0.5 + 0.5 * Math.sin(t * 3.2);
    mats.solarCoreMat.emissiveIntensity = 2.0 + pulse * 0.9;
    sunCoreSssMat.uniforms.uBoost.value = 0.92 + pulse * 0.35;
    coreLight.position.set(dwz.position.x, dwz.position.y + 1.32, dwz.position.z + 0.4);
    coreLight.intensity = 2.2 + pulse * 0.7 + (stasisTimer > 0 ? 1.4 : 0);

    vfx.stepPools(dt);
  };

  const dispose = () => {
    scene.remove(dwz);
    scene.remove(coreLight);
    scene.remove(fxLight);
    whiteFlashTex.dispose();
    vfx.dispose();
    mats.dispose();
  };

  return {
    root: dwz,
    getState: () => state,
    isStasisActive: () => stasisTimer > 0,
    triggerState,
    setPosition,
    flashHit,
    setDefeated,
    setTimeStopVisual,
    triggerTimeResumeBurst,
    update,
    dispose
  };
}
