// @ts-nocheck
import * as THREE from 'three';
import { createYujiMaterials, createYujiRig, createYujiVfx } from './yujiShared';

const easeInQuad = (x) => {
  const c = Math.max(0, Math.min(1, x));
  return c * c;
};
const easeOutExpo = (x) => {
  const c = Math.max(0, Math.min(1, x));
  return c >= 1 ? 1 : 1 - Math.pow(2, -10 * c);
};

export function createYujiFighter({
  scene,
  anisotropy = 8,
  arenaRadius = 11.2,
  onImpact
}) {
  const mats = createYujiMaterials(anisotropy);
  const rig = createYujiRig(mats);
  const { yuji, leftLeg, rightLeg, torso, upperTorso, head, leftArm, rightArm } = rig;

  const lKnee = leftLeg.userData.knee;
  const rKnee = rightLeg.userData.knee;
  const lAnkle = leftLeg.userData.ankle;
  const rAnkle = rightLeg.userData.ankle;
  const lElbow = leftArm.userData.elbow;
  const rElbow = rightArm.userData.elbow;

  const YUJI_SCALE = 0.96;
  yuji.scale.setScalar(YUJI_SCALE);
  scene.add(yuji);

  const vfx = createYujiVfx(scene, rig, anisotropy);

  const fxLight = new THREE.PointLight(0xff3818, 0, 18, 1.55);
  fxLight.position.set(0, 1.5, 0);
  scene.add(fxLight);

  // Full-body white-hot hit flash (1x1 white DataTexture avoids shader recompiles)
  const whiteFlashTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
  whiteFlashTex.colorSpace = THREE.SRGBColorSpace;
  whiteFlashTex.needsUpdate = true;

  const flashableMats = [
    mats.skinMat,
    mats.faceMat,
    mats.hoodieMat,
    mats.hoodieInnerMat,
    mats.innerShirtMat,
    mats.cuffMat,
    mats.pantsMat,
    mats.shoeMat,
    mats.shoeAccentMat,
    mats.undercutSolidMat,
    mats.hairMat,
    mats.beltMat,
    mats.kneePadMat
  ].filter(Boolean);

  const origEmissives = flashableMats.map((m) => ({
    color: m.emissive ? m.emissive.clone() : new THREE.Color(0x000000),
    intensity: m.emissiveIntensity ?? 0,
    map: m.emissiveMap || null
  }));

  let state = 'idle';
  let timer = 0;
  let impactTriggered = false;
  let secondaryTriggered = false;
  let cleaveBeats = [false, false, false, false];
  let lungeApplied = 0;
  let hitStopLocal = 0;
  let crackLife = 0;
  let lightningRegenTimer = 0;
  let squashY = 1.0;
  let headTilt = 0;
  let defeated = false;
  let hitFlash = 0;
  let recoilPitch = 0;
  let wasFlashing = false;
  let charVelX = 0;
  let charVelZ = 0;
  let faceGlowTarget = 0;
  let walkPhase = 0;

  const _fwd = new THREE.Vector3();
  const _right = new THREE.Vector3();

  const clampArena = () => {
    const d = Math.hypot(yuji.position.x, yuji.position.z);
    if (d > arenaRadius) {
      yuji.position.x = (yuji.position.x / d) * arenaRadius;
      yuji.position.z = (yuji.position.z / d) * arenaRadius;
    }
  };

  const restoreFlash = () => {
    if (!wasFlashing) return;
    wasFlashing = false;
    for (let i = 0; i < flashableMats.length; i++) {
      const m = flashableMats[i];
      m.emissiveMap = origEmissives[i].map || null;
      m.emissive.copy(origEmissives[i].color);
      m.emissiveIntensity = origEmissives[i].intensity;
    }
  };

  const fireCleaveBatch = (startIdx, endIdx, cx, cz) => {
    for (let i = startIdx; i < endIdx; i++) {
      const cb = vfx.cleaveBlades[i];
      cb.active = true;
      cb.age = 0;
      cb.dur = 0.28;
      cb.mesh.scale.setScalar(0.68);
      cb.mat.uniforms.uOpacity.value = 1.0;
      cb.mat.uniforms.uWhiteFlash.value = 1.0;
      for (let k = 0; k < 4; k++) {
        vfx.spawnSpark({
          x: cx + (Math.random() - 0.5) * 1.4,
          y: 1.05 + (Math.random() - 0.5) * 1.0,
          z: cz + (Math.random() - 0.5) * 1.2,
          vx: (Math.random() - 0.5) * 9.0,
          vy: 1.2 + Math.random() * 4.8,
          vz: (Math.random() - 0.5) * 9.0,
          color: k === 0 ? 0xffffff : 0xff003c,
          life: 0.38
        });
      }
    }
  };

  const triggerState = (next) => {
    if (defeated) return;
    if (next === 'idle') {
      state = 'idle';
      timer = 0;
      charVelX = 0;
      charVelZ = 0;
      hitStopLocal = 0;
      squashY = 1.0;
      yuji.scale.setScalar(YUJI_SCALE);
      vfx.resetActive();
      return;
    }
    if (state !== 'idle') return;

    vfx.resetActive();
    squashY = 1.0;
    lungeApplied = 0;
    hitStopLocal = 0;
    state = next;
    timer = 0;
    impactTriggered = false;
    secondaryTriggered = false;
    cleaveBeats = [false, false, false, false];

    const fwdX = Math.sin(yuji.rotation.y);
    const fwdZ = Math.cos(yuji.rotation.y);

    if (next === 'punch') {
      vfx.punchAura.visible = true;
    } else if (next === 'cleave') {
      vfx.cleaveGroup.visible = true;
      vfx.cleaveGroup.position.set(yuji.position.x + fwdX * 2.25, 0, yuji.position.z + fwdZ * 2.25);
      vfx.cleaveGroup.rotation.y = yuji.rotation.y;
      vfx.cleaveBlades.forEach((cb) => {
        cb.active = false;
        cb.age = 0;
        cb.mat.uniforms.uOpacity.value = 0;
      });
    } else if (next === 'fuga') {
      vfx.fugaBowGroup.visible = true;
      vfx.fugaBowGroup.position.set(yuji.position.x + fwdX * 0.85, 1.48, yuji.position.z + fwdZ * 0.85);
      vfx.fugaBowGroup.rotation.y = yuji.rotation.y;
      vfx.fugaArrowGroup.visible = true;
      vfx.fugaArrowGroup.scale.setScalar(0.2);
      vfx.fugaArrowGroup.position.copy(vfx.fugaBowGroup.position);
      vfx.fugaArrowGroup.rotation.y = yuji.rotation.y;
    }
  };

  const setPosition = (x, z, yaw = 0) => {
    yuji.position.set(x, 0, z);
    yuji.rotation.y = yaw;
  };

  const flashHit = (kbX = 0, kbZ = 0) => {
    hitFlash = 0.28;
    recoilPitch = 0.3;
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
      charVelX = 0;
      charVelZ = 0;
      restoreFlash();
      vfx.resetActive();
      yuji.rotation.x = -Math.PI * 0.48;
      yuji.position.y = 0.28;
    } else {
      yuji.rotation.x = 0;
      yuji.position.y = 0;
    }
  };

  const update = (rawDt, t, camera, input = {}) => {
    const baseDt = Math.min(rawDt, 0.05);
    if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - rawDt);
    if (recoilPitch > 0) recoilPitch *= Math.exp(-rawDt * 14);

    vfx.updateUniforms(t);

    if (defeated) {
      restoreFlash();
      vfx.stepPools(baseDt, t);
      return;
    }

    if (Math.abs(charVelX) > 0.01 || Math.abs(charVelZ) > 0.01) {
      yuji.position.x += charVelX * baseDt;
      yuji.position.z += charVelZ * baseDt;
      const damp = Math.exp(-7.2 * baseDt);
      charVelX *= damp;
      charVelZ *= damp;
      clampArena();
    }

    const dt = hitStopLocal > 0 ? 0 : baseDt;
    if (hitStopLocal > 0) hitStopLocal = Math.max(0, hitStopLocal - baseDt);

    fxLight.intensity = THREE.MathUtils.lerp(fxLight.intensity, 0, Math.min(1, baseDt * 6.5));
    squashY = THREE.MathUtils.lerp(squashY, 1.0, Math.min(1, baseDt * 11.0));
    headTilt = THREE.MathUtils.lerp(headTilt, 0, Math.min(1, baseDt * 8.0));
    const invSqrt = 1 / Math.sqrt(Math.max(0.75, squashY));
    yuji.scale.set(YUJI_SCALE * invSqrt, YUJI_SCALE * squashY, YUJI_SCALE * invSqrt);
    head.rotation.x = headTilt;

    const targetCurl = state === 'idle' ? 0 : 1;
    leftArm.userData.wrist.userData.setCurl(targetCurl);
    rightArm.userData.wrist.userData.setCurl(targetCurl);

    const fwdX = Math.sin(yuji.rotation.y);
    const fwdZ = Math.cos(yuji.rotation.y);

    faceGlowTarget = 0;

    if (state === 'idle') {
      leftLeg.position.y = THREE.MathUtils.lerp(leftLeg.position.y, 0.82, 0.18);
      rightLeg.position.y = THREE.MathUtils.lerp(rightLeg.position.y, 0.82, 0.18);
      leftLeg.position.z = THREE.MathUtils.lerp(leftLeg.position.z, 0, 0.18);
      rightLeg.position.z = THREE.MathUtils.lerp(rightLeg.position.z, 0, 0.18);

      let mx = 0;
      let mz = 0;
      if (input.worldMoveX !== undefined || input.worldMoveZ !== undefined) {
        mx = input.worldMoveX || 0;
        mz = input.worldMoveZ || 0;
      } else {
        const inF = (input.forward || 0) - (input.backward || 0);
        const inR = (input.right || 0) - (input.left || 0);
        if (inF !== 0 || inR !== 0) {
          camera.getWorldDirection(_fwd);
          _fwd.y = 0;
          if (_fwd.lengthSq() > 1e-5) _fwd.normalize();
          _right.crossVectors(_fwd, THREE.Object3D.DEFAULT_UP).normalize();
          mx = _fwd.x * inF + _right.x * inR;
          mz = _fwd.z * inF + _right.z * inR;
        }
      }

      const mLen = Math.hypot(mx, mz);
      if (mLen > 0.02) {
        mx /= mLen;
        mz /= mLen;
        const sprintBlend = input.run ? 1.0 : 0.0;
        const speed = input.run ? 6.8 : 4.8;
        yuji.position.x += mx * speed * dt;
        yuji.position.z += mz * speed * dt;
        clampArena();

        const targetYaw = Math.atan2(mx, mz);
        let diff = targetYaw - yuji.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        yuji.rotation.y += diff * Math.min(1, dt * 12.0);

        walkPhase += dt * (4.6 + speed * 1.48);
        const stride = Math.sin(walkPhase);
        const liftL = Math.max(0, Math.cos(walkPhase));
        const liftR = Math.max(0, -Math.cos(walkPhase));
        const bob = Math.abs(Math.cos(walkPhase));
        const hipAmp = 0.62 + sprintBlend * 0.34;
        const hipL = stride * hipAmp;
        const hipR = -stride * hipAmp;

        leftLeg.rotation.x = -hipL;
        rightLeg.rotation.x = -hipR;
        lKnee.rotation.x = 0.14 + liftL * (0.72 + sprintBlend * 0.38) + Math.max(0, -stride) * (0.26 + sprintBlend * 0.22);
        rKnee.rotation.x = 0.14 + liftR * (0.72 + sprintBlend * 0.38) + Math.max(0, stride) * (0.26 + sprintBlend * 0.22);
        lAnkle.rotation.x = Math.max(0, -stride) * 0.28 - Math.max(0, stride) * 0.14;
        rAnkle.rotation.x = Math.max(0, stride) * 0.28 - Math.max(0, -stride) * 0.14;

        leftArm.rotation.set(hipL * (0.86 + sprintBlend * 0.24), 0, -0.18 - sprintBlend * 0.08);
        rightArm.rotation.set(hipR * (0.86 + sprintBlend * 0.24), 0, 0.18 + sprintBlend * 0.08);
        lElbow.rotation.x = -0.66 - sprintBlend * 0.58 - Math.max(0, -stride) * 0.32;
        rElbow.rotation.x = -0.66 - sprintBlend * 0.58 - Math.max(0, stride) * 0.32;

        const leanFwd = THREE.MathUtils.lerp(0.11, 0.28, sprintBlend);
        torso.position.y = 0.82 - 0.04 + bob * (0.065 + sprintBlend * 0.04);
        torso.rotation.set(leanFwd, 0, THREE.MathUtils.clamp(-diff * 0.25, -0.25, 0.25));
        upperTorso.rotation.y = stride * (0.14 + sprintBlend * 0.12);
        upperTorso.rotation.x = 0;

        head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, -leanFwd * 0.68, 0.2);
        head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, -upperTorso.rotation.y * 0.82, 0.2);
        head.rotation.z = THREE.MathUtils.lerp(head.rotation.z, 0, 0.2);
      } else {
        const breath = Math.sin(t * 2.4);
        const sway = Math.sin(t * 1.15);
        torso.position.y = 0.82 + breath * 0.015;
        torso.rotation.set(
          THREE.MathUtils.lerp(torso.rotation.x, 0.02, 0.14),
          THREE.MathUtils.lerp(torso.rotation.y, 0, 0.14),
          THREE.MathUtils.lerp(torso.rotation.z, sway * 0.018, 0.14)
        );
        upperTorso.rotation.y = THREE.MathUtils.lerp(upperTorso.rotation.y, sway * 0.035, 0.14);
        upperTorso.rotation.x = THREE.MathUtils.lerp(upperTorso.rotation.x, breath * 0.02, 0.14);
        head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, -sway * 0.03, 0.14);
        head.rotation.z = THREE.MathUtils.lerp(head.rotation.z, -sway * 0.015, 0.14);

        leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, -0.04, 0.14);
        rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0.04, 0.14);
        lKnee.rotation.x = THREE.MathUtils.lerp(lKnee.rotation.x, 0.08, 0.14);
        rKnee.rotation.x = THREE.MathUtils.lerp(rKnee.rotation.x, 0.08, 0.14);
        lAnkle.rotation.x = THREE.MathUtils.lerp(lAnkle.rotation.x, -0.04, 0.14);
        rAnkle.rotation.x = THREE.MathUtils.lerp(rAnkle.rotation.x, -0.08, 0.14);

        leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, 0.04 + breath * 0.02, 0.14);
        leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, -0.18, 0.14);
        leftArm.rotation.y = THREE.MathUtils.lerp(leftArm.rotation.y, 0, 0.14);
        rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, 0.04 + breath * 0.02, 0.14);
        rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, 0.18, 0.14);
        rightArm.rotation.y = THREE.MathUtils.lerp(rightArm.rotation.y, 0, 0.14);
        lElbow.rotation.x = THREE.MathUtils.lerp(lElbow.rotation.x, -0.24 - breath * 0.03, 0.14);
        rElbow.rotation.x = THREE.MathUtils.lerp(rElbow.rotation.x, -0.24 - breath * 0.03, 0.14);
      }
    } else if (state === 'punch') {
      timer += dt;
      faceGlowTarget = 1.95;
      upperTorso.rotation.set(0, 0, 0);
      lAnkle.rotation.x = 0.08;
      rAnkle.rotation.x = 0.08;
      lKnee.rotation.x = 0.24;
      rKnee.rotation.x = 0.28;
      lElbow.rotation.x = -0.85;
      rElbow.rotation.x = timer < 0.16 ? -1.48 : -0.12;

      if (timer < 0.16) {
        const p = timer / 0.16;
        const e = p * p;
        torso.rotation.set(0.24 * e, -0.95 * e, 0);
        torso.position.y = 0.82 - 0.14 * e;
        leftLeg.rotation.x = -0.32 * e;
        rightLeg.rotation.x = 0.36 * e;
        rightArm.rotation.set(0.75 * e, -0.45 * e, -0.32 * e);
        leftArm.rotation.set(-0.6 * e, 0.32 * e, 0.22 * e);
        headTilt = -0.16 * e;
        vfx.punchAuraMat.uniforms.uOpacity.value = p * 0.95;
      } else if (timer < 0.42) {
        const p = easeOutExpo(Math.min(1, (timer - 0.16) / 0.14));
        torso.rotation.set(0.18, THREE.MathUtils.lerp(-0.95, 0.78, p), 0);
        torso.position.y = 0.82 - 0.04;
        rightArm.rotation.set(-1.62, 0.24, 0.06);
        leftArm.rotation.set(0.62, -0.14, 0.22);
        if (timer < 0.28) {
          yuji.position.x += fwdX * 6.2 * dt;
          yuji.position.z += fwdZ * 6.2 * dt;
          clampArena();
        }
        vfx.punchAuraMat.uniforms.uOpacity.value = 1.0;

        const ix = yuji.position.x + fwdX * 1.52;
        const iz = yuji.position.z + fwdZ * 1.52;

        if (!impactTriggered) {
          impactTriggered = true;
          hitStopLocal = 0.05;
          squashY = 0.86;

          vfx.blackFlashCore.position.set(ix, 1.46, iz);
          vfx.blackFlashCore.visible = true;
          vfx.blackFlashCore.material.opacity = 0.96;

          vfx.punchCone1.position.set(ix, 1.46, iz);
          vfx.punchCone1.rotation.set(Math.PI / 2, 0, -yuji.rotation.y);
          vfx.punchCone1.scale.setScalar(0.55);
          vfx.punchCone1.visible = true;
          vfx.punchConeMat1.uniforms.uOpacity.value = 1.0;

          vfx.punchCone2.position.set(ix, 1.46, iz);
          vfx.punchCone2.rotation.set(Math.PI / 2, 0, -yuji.rotation.y);
          vfx.punchCone2.scale.setScalar(0.45);
          vfx.punchCone2.visible = true;
          vfx.punchConeMat2.uniforms.uOpacity.value = 0.95;

          vfx.lightningGroup.position.set(ix, 1.46, iz);
          vfx.lightningGroup.visible = true;
          lightningRegenTimer = 0;
          vfx.regenLightning();
          vfx.lightningLines.forEach((l) => { l.mat.opacity = 1.0; });

          fxLight.color.setHex(0xff1133);
          fxLight.position.set(ix, 1.48, iz);
          fxLight.intensity = 9.0;
          vfx.spawnShockShell(ix, iz, 0xff1133, 0.45, 13.0, 2.2, 0.92);

          onImpact?.('punch', new THREE.Vector3(ix, 1.46, iz));
        }

        lightningRegenTimer += dt;
        if (lightningRegenTimer >= 0.03) {
          lightningRegenTimer = 0;
          vfx.regenLightning();
        }

        if (impactTriggered && !secondaryTriggered && timer >= 0.28) {
          secondaryTriggered = true;
          vfx.crackDecal.position.set(ix, 0.022, iz);
          vfx.crackDecal.visible = true;
          vfx.crackDecal.material.opacity = 0.96;
          crackLife = 2.6;
          vfx.spawnDebrisBurst(ix, iz, 18, 0.95, 0.45);
          vfx.spawnSmoke(ix, 0.3, iz, 0x1e181e, 7, 3.2, 0.7, 2.8, 0.58);
          vfx.spawnShockShell(ix, iz, 0xff002a, 0.65, 15.0, 1.9, 0.88);
          for (let i = 0; i < 24; i++) {
            const a = Math.random() * Math.PI * 2;
            const spd = 4.5 + Math.random() * 9.5;
            vfx.spawnSpark({
              x: ix, y: 1.42, z: iz,
              vx: Math.cos(a) * spd, vy: 1.8 + Math.random() * 5.2, vz: Math.sin(a) * spd,
              color: i % 3 === 0 ? 0xffffff : 0xff1838, life: 0.5 + Math.random() * 0.25
            });
          }
        }
      } else if (timer < 0.78) {
        const fp = (timer - 0.42) / 0.36;
        vfx.punchAuraMat.uniforms.uOpacity.value = Math.max(0, 1 - fp * 1.4);
        vfx.blackFlashCore.material.opacity = Math.max(0, 1 - fp * 2.4);
        vfx.punchConeMat1.uniforms.uOpacity.value = Math.max(0, 1 - fp * 1.8);
        vfx.punchConeMat2.uniforms.uOpacity.value = Math.max(0, 1 - fp * 2.0);
        vfx.punchCone1.scale.setScalar(0.55 + fp * 1.45);
        vfx.punchCone2.scale.setScalar(0.45 + fp * 1.85);
        vfx.lightningLines.forEach((l) => { l.mat.opacity = Math.max(0, 1 - fp * 2.4); });
        torso.rotation.y = THREE.MathUtils.lerp(0.78, 0, fp);
        torso.rotation.x = THREE.MathUtils.lerp(0.18, 0, fp);
        leftLeg.rotation.x = THREE.MathUtils.lerp(-0.32, 0, fp);
        rightLeg.rotation.x = THREE.MathUtils.lerp(0.36, 0, fp);
      } else {
        vfx.punchAura.visible = false;
        vfx.blackFlashCore.visible = false;
        vfx.punchCone1.visible = false;
        vfx.punchCone2.visible = false;
        vfx.lightningGroup.visible = false;
        state = 'idle';
        timer = 0;
      }
    } else if (state === 'dismantle') {
      timer += dt;
      faceGlowTarget = 1.65;
      upperTorso.rotation.set(0, 0, 0);
      lKnee.rotation.x = 0.28;
      rKnee.rotation.x = 0.32;
      lElbow.rotation.x = -0.62;
      rElbow.rotation.x = timer < 0.2 ? -0.45 : -0.18;
      lAnkle.rotation.x = 0.1;
      rAnkle.rotation.x = 0.08;

      const smearOn = timer >= 0.18 && timer <= 0.34;
      vfx.rightArmSmear.mesh.visible = smearOn;
      if (smearOn) {
        vfx.rightArmSmear.mat.uniforms.uOpacity.value = Math.sin(((timer - 0.18) / 0.16) * Math.PI) * 0.95;
      }

      if (timer < 0.2) {
        const e = easeInQuad(timer / 0.2);
        torso.position.y = 0.82 - 0.26 * e;
        torso.rotation.set(-0.14 * e, -0.78 * e, 0.1 * e);
        leftLeg.rotation.x = -0.6 * e;
        leftLeg.position.z = 0.22 * e;
        leftLeg.position.y = 0.82 - 0.14 * e;
        rightLeg.rotation.x = 0.56 * e;
        rightLeg.position.z = -0.18 * e;
        rightLeg.position.y = 0.82 - 0.14 * e;
        rightArm.rotation.set(-2.22 * e, -0.88 * e, 0.72 * e);
        leftArm.rotation.set(0.58 * e, 0.35 * e, -0.52 * e);
        head.rotation.y = 0.74 * e;
        headTilt = 0.08 * e;
      } else if (timer < 0.3) {
        const p = easeOutExpo(Math.min(1, (timer - 0.2) / 0.08));
        const targetLunge = 0.35 * p;
        const dLunge = targetLunge - lungeApplied;
        lungeApplied = targetLunge;
        yuji.position.x += fwdX * dLunge;
        yuji.position.z += fwdZ * dLunge;
        clampArena();

        torso.position.y = THREE.MathUtils.lerp(0.56, 0.64, p);
        torso.rotation.set(
          THREE.MathUtils.lerp(-0.14, 0.28, p),
          THREE.MathUtils.lerp(-0.78, 0.76, p),
          THREE.MathUtils.lerp(0.1, -0.16, p)
        );
        leftLeg.rotation.x = -0.62;
        rightLeg.rotation.x = 0.58;
        rightArm.rotation.set(
          THREE.MathUtils.lerp(-2.22, -0.78, p),
          THREE.MathUtils.lerp(-0.88, 1.38, p),
          THREE.MathUtils.lerp(0.72, -0.85, p)
        );
        leftArm.rotation.set(
          THREE.MathUtils.lerp(0.58, 0.85, p),
          THREE.MathUtils.lerp(0.35, -0.45, p),
          THREE.MathUtils.lerp(-0.52, -0.68, p)
        );
        head.rotation.y = THREE.MathUtils.lerp(0.74, -0.68, p);
        headTilt = -0.14 * p;

        if (timer >= 0.24 && !impactTriggered) {
          impactTriggered = true;
          squashY = 0.9;
          const ix = yuji.position.x + fwdX * 2.4;
          const iz = yuji.position.z + fwdZ * 2.4;
          fxLight.color.setHex(0xff003c);
          fxLight.position.set(ix, 1.4, iz);
          fxLight.intensity = 7.2;

          vfx.dismantleSlashes.forEach((ds, idx) => {
            ds.active = true;
            ds.age = -idx * 0.07;
            ds.chipTimer = 0;
            ds.speed = idx === 0 ? 15.8 : 13.8 + idx * 1.1;
            ds.vx = fwdX * ds.speed;
            ds.vz = fwdZ * ds.speed;
            ds.mesh.position.set(yuji.position.x + fwdX * 1.2, 1.3 + (idx - 1) * 0.14, yuji.position.z + fwdZ * 1.2);
            ds.mesh.rotation.y = yuji.rotation.y;
            ds.mesh.rotation.z = idx === 0 ? 0.38 : idx === 1 ? -0.32 : 0.68;
            ds.mesh.scale.setScalar(idx === 0 ? 1.08 : 0.8);
            ds.mesh.visible = false;
          });

          onImpact?.('dismantle', new THREE.Vector3(ix, 1.35, iz));
        }
      } else if (timer < 0.37) {
        if (!secondaryTriggered) {
          secondaryTriggered = true;
          hitStopLocal = 0.045;
        }
        const jit = Math.sin(t * 120) * 0.035;
        torso.rotation.set(0.28 + jit * 0.5, 0.76 + jit, -0.16);
        rightArm.rotation.set(-0.78 + jit, 1.38 - jit, -0.85);
        head.rotation.y = -0.68;
      } else if (timer < 0.65) {
        const heave = Math.sin((timer - 0.37) * 10.0) * 0.02;
        torso.position.y = 0.64 + heave;
        torso.rotation.set(0.26, 0.72, -0.14);
        leftLeg.rotation.x = -0.58;
        rightLeg.rotation.x = 0.54;
        rightArm.rotation.set(-0.78 + heave, 1.34, -0.82);
        leftArm.rotation.set(0.84, -0.44, -0.66);
        head.rotation.y = -0.64;
      } else if (timer < 0.95) {
        const rp = (timer - 0.65) / 0.3;
        const ease = 1 - Math.pow(1 - rp, 3);
        torso.position.y = THREE.MathUtils.lerp(0.64, 0.82, ease);
        torso.rotation.set(
          THREE.MathUtils.lerp(0.26, 0, ease),
          THREE.MathUtils.lerp(0.72, 0, ease),
          THREE.MathUtils.lerp(-0.14, 0, ease)
        );
        leftLeg.rotation.x = THREE.MathUtils.lerp(-0.58, 0, ease);
        rightLeg.rotation.x = THREE.MathUtils.lerp(0.54, 0, ease);
        leftLeg.position.z = THREE.MathUtils.lerp(0.22, 0, ease);
        rightLeg.position.z = THREE.MathUtils.lerp(-0.18, 0, ease);
        leftLeg.position.y = THREE.MathUtils.lerp(0.68, 0.82, ease);
        rightLeg.position.y = THREE.MathUtils.lerp(0.68, 0.82, ease);
        rightArm.rotation.set(
          THREE.MathUtils.lerp(-0.78, 0.04, ease),
          THREE.MathUtils.lerp(1.34, 0, ease),
          THREE.MathUtils.lerp(-0.82, 0.18, ease)
        );
        leftArm.rotation.set(
          THREE.MathUtils.lerp(0.84, 0.04, ease),
          THREE.MathUtils.lerp(-0.44, 0, ease),
          THREE.MathUtils.lerp(-0.66, -0.18, ease)
        );
        head.rotation.y = THREE.MathUtils.lerp(-0.64, 0, ease);
      } else {
        vfx.resetArmSmears();
        state = 'idle';
        timer = 0;
      }
    } else if (state === 'cleave') {
      timer += dt;
      faceGlowTarget = 2.0;
      upperTorso.rotation.set(0, 0, 0);
      lKnee.rotation.x = timer >= 0.56 && timer < 0.62 ? 0.72 : 0.34;
      rKnee.rotation.x = timer >= 0.56 && timer < 0.62 ? 0.54 : 0.34;
      lElbow.rotation.x = -0.35;
      rElbow.rotation.x = -0.35;
      lAnkle.rotation.x = 0.08;
      rAnkle.rotation.x = 0.08;

      const cx = vfx.cleaveGroup.position.x;
      const cz = vfx.cleaveGroup.position.z;

      const rSmear = (timer >= 0.17 && timer <= 0.29) || (timer >= 0.43 && timer <= 0.56) || (timer >= 0.62 && timer <= 0.72);
      const lSmear = (timer >= 0.3 && timer <= 0.42) || (timer >= 0.62 && timer <= 0.72);
      vfx.rightArmSmear.mesh.visible = rSmear;
      vfx.leftArmSmear.mesh.visible = lSmear;
      if (rSmear) vfx.rightArmSmear.mat.uniforms.uOpacity.value = 0.9;
      if (lSmear) vfx.leftArmSmear.mat.uniforms.uOpacity.value = 0.9;

      if (timer < 0.16) {
        const e = easeInQuad(timer / 0.16);
        torso.position.y = 0.82 - 0.38 * e;
        torso.rotation.set(0.45 * e, 0, 0);
        leftLeg.position.y = 0.82 - 0.2 * e;
        rightLeg.position.y = 0.82 - 0.2 * e;
        leftLeg.rotation.x = -0.62 * e;
        rightLeg.rotation.x = 0.48 * e;
        leftArm.rotation.set(-1.35 * e, 0.92 * e, 0.42 * e);
        rightArm.rotation.set(-1.35 * e, -0.92 * e, -0.42 * e);
        head.rotation.y = 0;
        headTilt = -0.35 * e;
        squashY = THREE.MathUtils.lerp(1.0, 0.92, e);
      } else if (timer < 0.29) {
        const p = easeOutExpo((timer - 0.16) / 0.13);
        const dL = 0.18 * p - lungeApplied;
        lungeApplied = 0.18 * p;
        yuji.position.x += fwdX * dL;
        yuji.position.z += fwdZ * dL;
        clampArena();
        torso.position.y = THREE.MathUtils.lerp(0.44, 0.56, p);
        torso.rotation.set(0.38, THREE.MathUtils.lerp(0.45, -0.82, p), -0.18 * p);
        rightArm.rotation.set(THREE.MathUtils.lerp(-2.35, -0.55, p), THREE.MathUtils.lerp(-0.9, 0.95, p), THREE.MathUtils.lerp(0.6, -0.85, p));
        leftArm.rotation.set(0.45, -0.25, -0.55);
        head.rotation.y = 0.72 * p;
        headTilt = -0.28;
        if (!cleaveBeats[0] && timer >= 0.21) {
          cleaveBeats[0] = true;
          fireCleaveBatch(0, 3, cx, cz);
        }
      } else if (timer < 0.42) {
        const p = easeOutExpo((timer - 0.29) / 0.13);
        torso.position.y = THREE.MathUtils.lerp(0.56, 0.66, p);
        torso.rotation.set(THREE.MathUtils.lerp(0.38, -0.18, p), THREE.MathUtils.lerp(-0.82, 0.85, p), THREE.MathUtils.lerp(-0.18, 0.22, p));
        leftArm.rotation.set(THREE.MathUtils.lerp(0.35, -2.55, p), THREE.MathUtils.lerp(0.75, -0.55, p), THREE.MathUtils.lerp(-0.65, 0.55, p));
        rightArm.rotation.set(0.55, 0.2, 0.65);
        head.rotation.y = -0.74 * p;
        headTilt = 0.12;
        if (!cleaveBeats[1] && timer >= 0.34) {
          cleaveBeats[1] = true;
          fireCleaveBatch(3, 6, cx, cz);
        }
      } else if (timer < 0.56) {
        const p = easeOutExpo((timer - 0.42) / 0.14);
        torso.position.y = 0.6;
        torso.rotation.set(0.24, THREE.MathUtils.lerp(0.85, -0.95, p), -0.14);
        rightArm.rotation.set(-1.32, THREE.MathUtils.lerp(-1.15, 1.48, p), -0.72);
        leftArm.rotation.set(-0.65, -0.55, -0.82);
        head.rotation.y = THREE.MathUtils.lerp(-0.74, 0.82, p);
        headTilt = -0.18;
        if (!cleaveBeats[2] && timer >= 0.48) {
          cleaveBeats[2] = true;
          fireCleaveBatch(6, 9, cx, cz);
        }
      } else if (timer < 0.62) {
        const p = easeOutExpo((timer - 0.56) / 0.06);
        torso.position.y = THREE.MathUtils.lerp(0.6, 1.12, p);
        leftLeg.position.y = THREE.MathUtils.lerp(0.62, 1.08, p);
        rightLeg.position.y = THREE.MathUtils.lerp(0.62, 1.08, p);
        leftLeg.rotation.x = 0.35 * p;
        rightLeg.rotation.x = -0.35 * p;
        torso.rotation.set(-0.28 * p, 0, 0);
        leftArm.rotation.set(-2.65, 0.72, 0.38);
        rightArm.rotation.set(-2.65, -0.72, -0.38);
        head.rotation.y = 0;
        squashY = 1.08;
      } else if (timer < 0.74) {
        const p = easeOutExpo((timer - 0.62) / 0.08);
        torso.position.y = THREE.MathUtils.lerp(1.12, 0.38, p);
        leftLeg.position.y = THREE.MathUtils.lerp(1.08, 0.56, p);
        rightLeg.position.y = THREE.MathUtils.lerp(1.08, 0.56, p);
        leftLeg.rotation.x = -0.72 * p;
        rightLeg.rotation.x = 0.68 * p;
        torso.rotation.set(THREE.MathUtils.lerp(-0.28, 0.52, p), 0, 0);
        leftArm.rotation.set(THREE.MathUtils.lerp(-2.65, 0.65, p), THREE.MathUtils.lerp(0.72, -0.45, p), THREE.MathUtils.lerp(0.38, -1.18, p));
        rightArm.rotation.set(THREE.MathUtils.lerp(-2.65, 0.65, p), THREE.MathUtils.lerp(-0.72, 0.45, p), THREE.MathUtils.lerp(-0.38, 1.18, p));
        head.rotation.y = 0;
        headTilt = -0.42 * p;

        if (!cleaveBeats[3] && timer >= 0.66) {
          cleaveBeats[3] = true;
          impactTriggered = true;
          hitStopLocal = 0.055;
          squashY = 0.86;
          fireCleaveBatch(9, 12, cx, cz);

          vfx.crackDecal.position.set(cx, 0.022, cz);
          vfx.crackDecal.visible = true;
          vfx.crackDecal.material.opacity = 1.0;
          crackLife = 2.8;
          fxLight.color.setHex(0xff003c);
          fxLight.position.set(cx, 1.35, cz);
          fxLight.intensity = 9.0;
          vfx.spawnShockShell(cx, cz, 0xff003c, 0.5, 14.5, 2.0, 0.92);
          vfx.spawnDebrisBurst(cx, cz, 26, 1.15, 0.78);
          vfx.spawnSmoke(cx, 0.3, cz, 0x1d161b, 8, 3.6, 0.75, 3.2, 0.58);

          onImpact?.('cleave', new THREE.Vector3(cx, 1.35, cz));
        }
      } else if (timer < 1.02) {
        const pant = Math.sin((timer - 0.74) * 14.0) * 0.025;
        torso.position.y = 0.38 + pant;
        torso.rotation.set(0.48 + pant * 0.8, 0, 0);
        leftLeg.position.y = 0.56;
        rightLeg.position.y = 0.56;
        leftLeg.rotation.x = -0.68;
        rightLeg.rotation.x = 0.64;
        leftArm.rotation.set(0.62, -0.42, -1.14);
        rightArm.rotation.set(0.62, 0.42, 1.14);
        head.rotation.y = 0;
        headTilt = -0.38;
      } else if (timer < 1.35) {
        const rp = (timer - 1.02) / 0.33;
        const ease = 1 - Math.pow(1 - rp, 3);
        torso.position.y = THREE.MathUtils.lerp(0.38, 0.82, ease);
        torso.rotation.set(THREE.MathUtils.lerp(0.48, 0, ease), 0, 0);
        leftLeg.position.y = THREE.MathUtils.lerp(0.56, 0.82, ease);
        rightLeg.position.y = THREE.MathUtils.lerp(0.56, 0.82, ease);
        leftLeg.rotation.x = THREE.MathUtils.lerp(-0.68, 0, ease);
        rightLeg.rotation.x = THREE.MathUtils.lerp(0.64, 0, ease);
        leftArm.rotation.set(THREE.MathUtils.lerp(0.62, 0.04, ease), THREE.MathUtils.lerp(-0.42, 0, ease), THREE.MathUtils.lerp(-1.14, -0.18, ease));
        rightArm.rotation.set(THREE.MathUtils.lerp(0.62, 0.04, ease), THREE.MathUtils.lerp(0.42, 0, ease), THREE.MathUtils.lerp(1.14, 0.18, ease));
        headTilt = THREE.MathUtils.lerp(-0.38, 0, ease);
      } else {
        vfx.resetArmSmears();
        vfx.cleaveGroup.visible = false;
        state = 'idle';
        timer = 0;
      }
    } else if (state === 'fuga') {
      timer += dt;
      faceGlowTarget = 2.15;
      upperTorso.rotation.set(0, 0, 0);
      lKnee.rotation.x = 0.18;
      rKnee.rotation.x = 0.22;
      lElbow.rotation.x = -0.16;
      rElbow.rotation.x = timer < 0.65 ? -1.12 : -0.22;
      lAnkle.rotation.x = 0.06;
      rAnkle.rotation.x = 0.06;

      if (timer < 0.65) {
        const p = easeOutExpo(Math.min(1, timer / 0.5));
        leftArm.rotation.set(-1.55, 0.12, 0.0);
        rightArm.rotation.set(-1.55, -0.58, 0.22);
        torso.rotation.y = -0.95 * p;
        torso.position.y = 0.82 - 0.08 * p;
        leftLeg.rotation.x = -0.25 * p;
        rightLeg.rotation.x = 0.25 * p;

        vfx.fugaBowGroup.position.set(yuji.position.x + fwdX * 0.96, 1.48, yuji.position.z + fwdZ * 0.96);
        vfx.fugaBowGroup.rotation.y = yuji.rotation.y;
        vfx.fugaBowRibbons.forEach((m) => { m.uniforms.uOpacity.value = p; });

        const drawZ = -0.36 - p * 0.58;
        const sArr = vfx.bowStringGeo.attributes.position.array;
        sArr[5] = drawZ;
        vfx.bowStringGeo.attributes.position.needsUpdate = true;
        vfx.bowStringMat.opacity = p;

        vfx.fugaArrowGroup.scale.setScalar(0.3 + p * 0.78);
        vfx.fugaArrowGroup.position.copy(vfx.fugaBowGroup.position);
        vfx.arrowSheaths.forEach((s) => {
          s.mat.uniforms.uOpacity.value = p;
          s.mesh.rotation.z += dt * 11.0 * s.dir;
        });
        vfx.arrowCollarMat.uniforms.uOpacity.value = p * 0.85;

        fxLight.color.setHex(0xff7718);
        fxLight.position.copy(vfx.fugaBowGroup.position);
        fxLight.intensity = (6.5 + Math.sin(t * 42) * 1.4) * p;

        if (Math.random() < 0.85) {
          const a = Math.random() * Math.PI * 2;
          const rad = 1.4 + Math.random() * 0.7;
          const ex = vfx.fugaBowGroup.position.x + Math.cos(a) * rad;
          const ez = vfx.fugaBowGroup.position.z + Math.sin(a) * rad;
          const ey = vfx.fugaBowGroup.position.y + (Math.random() - 0.5) * 1.2;
          vfx.spawnSpark({
            x: ex, y: ey, z: ez,
            vx: (vfx.fugaBowGroup.position.x - ex) * 4.8,
            vy: (vfx.fugaBowGroup.position.y - ey) * 4.8,
            vz: (vfx.fugaBowGroup.position.z - ez) * 4.8,
            grav: 0, bounce: 0, color: 0xffcc44, life: 0.28
          });
        }
      } else if (timer < 1.05) {
        vfx.fugaBowGroup.visible = false;
        vfx.fugaArrowGroup.position.x += fwdX * 18.5 * dt;
        vfx.fugaArrowGroup.position.z += fwdZ * 18.5 * dt;
        vfx.arrowSheaths.forEach((s) => { s.mesh.rotation.z += dt * 19.0 * s.dir; });
        fxLight.position.copy(vfx.fugaArrowGroup.position);
        fxLight.intensity = 9.0;
        if (Math.random() < 0.8) {
          vfx.spawnSmoke(vfx.fugaArrowGroup.position.x, vfx.fugaArrowGroup.position.y, vfx.fugaArrowGroup.position.z, 0xff5a10, 1, 2.2, 0.55, 1.8, 0.45);
          vfx.spawnSpark({
            x: vfx.fugaArrowGroup.position.x,
            y: vfx.fugaArrowGroup.position.y,
            z: vfx.fugaArrowGroup.position.z,
            vx: (Math.random() - 0.5) * 4.0,
            vy: 1.0 + Math.random() * 2.5,
            vz: (Math.random() - 0.5) * 4.0,
            color: 0xffbb33, life: 0.32
          });
        }
      } else if (timer < 2.2) {
        if (!impactTriggered) {
          impactTriggered = true;
          hitStopLocal = 0.06;
          squashY = 0.84;
          vfx.fugaArrowGroup.visible = false;
          const ix = vfx.fugaArrowGroup.position.x;
          const iz = vfx.fugaArrowGroup.position.z;

          vfx.fugaDome.position.set(ix, 0.0, iz);
          vfx.fugaDome.scale.setScalar(0.5);
          vfx.fugaDome.visible = true;
          vfx.fugaPillar.position.set(ix, 5.75, iz);
          vfx.fugaPillar.visible = true;

          vfx.fugaFloorSlivers.forEach((fs) => {
            fs.mesh.position.set(ix, 0.25, iz);
            fs.mesh.scale.setScalar(0.7);
            fs.mesh.visible = true;
            fs.mat.uniforms.uOpacity.value = 1.0;
          });

          vfx.crackDecal.position.set(ix, 0.022, iz);
          vfx.crackDecal.visible = true;
          vfx.crackDecal.material.opacity = 1.0;
          crackLife = 3.6;

          fxLight.color.setHex(0xff8020);
          fxLight.position.set(ix, 3.0, iz);
          fxLight.intensity = 13.0;

          vfx.spawnShockShell(ix, iz, 0xff8818, 0.65, 16.5, 1.45, 0.96);
          vfx.spawnShockShell(ix, iz, 0xffeeaa, 0.45, 12.5, 1.85, 0.88);
          vfx.spawnDebrisBurst(ix, iz, 36, 1.35, 1.1);
          vfx.spawnSmoke(ix, 0.6, iz, 0x221818, 12, 4.8, 1.0, 4.2, 0.62);
          for (let i = 0; i < 36; i++) {
            const a = Math.random() * Math.PI * 2;
            const spd = 4.5 + Math.random() * 12.0;
            vfx.spawnSpark({
              x: ix + Math.cos(a) * 0.6, y: 0.6 + Math.random() * 2.5, z: iz + Math.sin(a) * 0.6,
              vx: Math.cos(a) * spd, vy: 4.5 + Math.random() * 8.5, vz: Math.sin(a) * spd,
              color: i % 3 === 0 ? 0xfff0aa : 0xff4800, life: 0.65 + Math.random() * 0.4
            });
          }

          onImpact?.('fuga', new THREE.Vector3(ix, 1.8, iz));
        }

        const ep = (timer - 1.05) / 1.15;
        const op = ep < 0.65 ? 1.0 : Math.max(0, 1 - (ep - 0.65) / 0.35);
        vfx.fugaPillarMat.uniforms.uOpacity.value = op;
        vfx.fugaDomeMat.uniforms.uOpacity.value = op * 0.85;
        vfx.fugaDome.scale.setScalar(0.5 + ep * 1.45);
        vfx.fugaPillar.scale.set(0.85 + ep * 0.4, 1.0, 0.85 + ep * 0.4);
        vfx.fugaFloorSlivers.forEach((fs) => {
          fs.mesh.scale.setScalar(0.7 + ep * 2.4);
          fs.mat.uniforms.uOpacity.value = Math.max(0, 1 - ep * 2.1);
        });
        fxLight.intensity = (13.0 + Math.sin(t * 36) * 2.5) * op;
      } else {
        vfx.fugaPillar.visible = false;
        vfx.fugaDome.visible = false;
        vfx.fugaFloorSlivers.forEach((fs) => { fs.mesh.visible = false; });
        leftLeg.rotation.x = 0;
        rightLeg.rotation.x = 0;
        state = 'idle';
        timer = 0;
      }
    }

    if (crackLife > 0) {
      crackLife -= baseDt;
      vfx.crackDecal.material.opacity = Math.max(0, Math.min(0.95, crackLife * 0.52));
      if (crackLife <= 0) vfx.crackDecal.visible = false;
    }

    if (hitFlash > 0) {
      wasFlashing = true;
      const f = Math.min(1, hitFlash / 0.14);
      for (let i = 0; i < flashableMats.length; i++) {
        const m = flashableMats[i];
        m.emissiveMap = whiteFlashTex;
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = 1.85 * f;
      }
      if (state === 'idle') {
        torso.rotation.x -= recoilPitch;
      }
    } else {
      restoreFlash();
      mats.faceMat.emissiveIntensity = THREE.MathUtils.lerp(
        mats.faceMat.emissiveIntensity,
        faceGlowTarget,
        Math.min(1, baseDt * 6.5)
      );
    }

    vfx.stepPools(dt, t);
  };

  const dispose = () => {
    scene.remove(yuji);
    scene.remove(fxLight);
    whiteFlashTex.dispose();
    vfx.dispose();
    rig.disposeGeos?.();
    mats.dispose();
  };

  return {
    root: yuji,
    getState: () => state,
    triggerState,
    setPosition,
    flashHit,
    setDefeated,
    update,
    dispose
  };
}
