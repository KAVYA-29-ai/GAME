// @ts-nocheck
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createArenaFloorMaps, createYujiMaterials, createYujiRig, createYujiVfx } from './yujiShared';

const easeInQuad = (x) => x * x;
const easeOutExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));

export default function YujiShowcase() {
  const mountRef = useRef(null);
  const triggerAttackRef = useRef(() => {});
  const resetCamRef = useRef(() => {});
  const [giEnabled, setGiEnabled] = useState(true);
  const [wireEnabled, setWireEnabled] = useState(false);
  const [combatLabel, setCombatLabel] = useState('Idle');
  const giRef = useRef(true);
  const wireRef = useRef(false);

  useEffect(() => { giRef.current = giEnabled; }, [giEnabled]);
  useEffect(() => { wireRef.current = wireEnabled; }, [wireEnabled]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const dom = renderer.domElement;
    dom.style.display = 'block';
    dom.style.width = '100%';
    dom.style.height = '100%';
    container.appendChild(dom);

    const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0c12);
    scene.fog = new THREE.FogExp2(0x0b0c12, 0.026);

    const baseFov = 40;
    const camera = new THREE.PerspectiveCamera(baseFov, width / height, 0.1, 100);

    const floorMaps = createArenaFloorMaps(anisotropy);
    const mats = createYujiMaterials(anisotropy);
    const rig = createYujiRig(mats);
    const { yuji, leftLeg, rightLeg, torso, head, leftArm, rightArm } = rig;
    scene.add(yuji);

    const vfx = createYujiVfx(scene, rig, anisotropy);

    // Lighting
    const hemiLight = new THREE.HemisphereLight(0xd4dcf4, 0x1b1e2a, 0.92);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4ea, 1.85);
    keyLight.position.set(5.5, 9.5, 6.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 32;
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 9;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -9;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x88b4ff, 1.15);
    rimLight.position.set(-5.0, 5.2, -5.5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xffcfad, 0.42);
    fillLight.position.set(-4.5, 2.2, 4.5);
    scene.add(fillLight);

    const fxPointLight = new THREE.PointLight(0xff3818, 0, 18, 1.6);
    fxPointLight.position.set(0, 1.5, 0);
    scene.add(fxPointLight);

    // Arena floor & distant pillars
    const floorGeo = new THREE.CircleGeometry(22, 64);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorMaps.map,
      bumpMap: floorMaps.bumpMap,
      bumpScale: 0.04,
      roughness: 0.34,
      metalness: 0.28
    });
    const arenaFloor = new THREE.Mesh(floorGeo, floorMat);
    arenaFloor.rotation.x = -Math.PI / 2;
    arenaFloor.receiveShadow = true;
    scene.add(arenaFloor);

    const perimeterGeo = new THREE.RingGeometry(11.8, 12.15, 64);
    const perimeterMat = new THREE.MeshBasicMaterial({ color: 0x26324d, side: THREE.DoubleSide });
    const perimeter = new THREE.Mesh(perimeterGeo, perimeterMat);
    perimeter.rotation.x = -Math.PI / 2;
    perimeter.position.y = 0.01;
    scene.add(perimeter);

    const pillarGeo = new THREE.BoxGeometry(1.1, 10, 1.1);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x151822, roughness: 0.85, metalness: 0.1 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const p = new THREE.Mesh(pillarGeo, pillarMat);
      p.position.set(Math.cos(a) * 14.5, 5, Math.sin(a) * 14.5);
      p.castShadow = true;
      p.receiveShadow = true;
      scene.add(p);
    }

    const keys = { w: false, a: false, s: false, d: false };
    let isDragging = false;
    const prev = { x: 0, y: 0 };
    const targetRot = { x: 0.24, y: 0.42 };
    const currentRot = { x: 0.24, y: 0.42 };
    let targetZoom = 5.4;
    let currentZoom = 5.4;
    const camFollow = new THREE.Vector3(0, 1.38, 0);
    const _orbitPos = new THREE.Vector3();

    let combatState = 'idle';
    let attackTimer = 0;
    let hitStopTimer = 0;
    let impactTriggered = false;
    let secondaryTriggered = false;
    let cleaveBeats = [false, false, false, false];
    let lungeApplied = 0;
    let trauma = 0;
    let fovPunch = 0;
    let ambientDim = 0;
    let squashY = 1.0;
    let headTilt = 0;
    let crackLife = 0;
    let lightningRegenTimer = 0;
    let simTime = 0;

    const fireCleaveBatch = (startIdx, endIdx, cx, cz, shakeAmt) => {
      trauma = Math.min(1, trauma + shakeAmt);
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

    const triggerAttack = (type) => {
      const canRetrigger =
        combatState === 'idle' ||
        ((type === 'dismantle' || type === 'cleave') &&
          ((combatState === 'dismantle' && attackTimer >= 0.65) ||
            (combatState === 'cleave' && attackTimer >= 1.02)));
      if (!canRetrigger) return;

      vfx.resetActive();
      squashY = 1.0;
      lungeApplied = 0;

      combatState = type;
      attackTimer = 0;
      hitStopTimer = 0;
      impactTriggered = false;
      secondaryTriggered = false;
      cleaveBeats = [false, false, false, false];
      const fwdX = Math.sin(yuji.rotation.y);
      const fwdZ = Math.cos(yuji.rotation.y);

      const labelMap = {
        punch: 'Black Flash',
        dismantle: 'Dismantle',
        cleave: 'Cleave',
        fuga: 'Fuga — Open'
      };
      setCombatLabel(labelMap[type] || 'Attack');

      if (type === 'punch') {
        vfx.punchAura.visible = true;
      } else if (type === 'cleave') {
        vfx.cleaveGroup.visible = true;
        vfx.cleaveGroup.position.set(yuji.position.x + fwdX * 2.25, 0, yuji.position.z + fwdZ * 2.25);
        vfx.cleaveGroup.rotation.y = yuji.rotation.y;
        vfx.cleaveBlades.forEach((cb) => {
          cb.active = false;
          cb.age = 0;
          cb.mat.uniforms.uOpacity.value = 0;
        });
      } else if (type === 'fuga') {
        vfx.fugaBowGroup.visible = true;
        vfx.fugaBowGroup.position.set(yuji.position.x + fwdX * 0.85, 1.48, yuji.position.z + fwdZ * 0.85);
        vfx.fugaBowGroup.rotation.y = yuji.rotation.y;
        vfx.fugaArrowGroup.visible = true;
        vfx.fugaArrowGroup.scale.setScalar(0.2);
        vfx.fugaArrowGroup.position.copy(vfx.fugaBowGroup.position);
        vfx.fugaArrowGroup.rotation.y = yuji.rotation.y;
      }
    };

    triggerAttackRef.current = triggerAttack;
    resetCamRef.current = () => {
      targetRot.x = 0.24;
      targetRot.y = 0.42;
      targetZoom = 5.4;
    };

    const onDown = (e) => { isDragging = true; prev.x = e.clientX; prev.y = e.clientY; };
    const onMove = (e) => {
      if (!isDragging) return;
      targetRot.y -= (e.clientX - prev.x) * 0.0075;
      targetRot.x = THREE.MathUtils.clamp(targetRot.x + (e.clientY - prev.y) * 0.006, 0.04, 1.25);
      prev.x = e.clientX;
      prev.y = e.clientY;
    };
    const onUp = () => { isDragging = false; };
    const onWheel = (e) => {
      e.preventDefault();
      targetZoom = THREE.MathUtils.clamp(targetZoom + e.deltaY * 0.005, 2.2, 13.5);
    };
    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (k in keys) keys[k] = true;
      if (e.code === 'Space') { e.preventDefault(); triggerAttack('punch'); }
      if (k === 'e') triggerAttack('dismantle');
      if (k === 'f') triggerAttack('cleave');
      if (k === 'l') triggerAttack('fuga');
    };
    const onKeyUp = (e) => {
      const k = e.key.toLowerCase();
      if (k in keys) keys[k] = false;
    };
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let frameId = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const rawDt = Math.min(clock.getDelta(), 0.05);
      simTime += rawDt;

      mats.wireMaterials.forEach((m) => { m.wireframe = wireRef.current; });

      trauma = Math.max(0, trauma - rawDt * 1.8);
      fovPunch = THREE.MathUtils.lerp(fovPunch, 0, Math.min(1, rawDt * 8.5));
      ambientDim = THREE.MathUtils.lerp(ambientDim, 0, Math.min(1, rawDt * 4.5));
      keyLight.intensity = 1.85 * (1.0 - ambientDim * 0.55);
      hemiLight.intensity = 0.92 * (1.0 - ambientDim * 0.45);
      fxPointLight.intensity = THREE.MathUtils.lerp(fxPointLight.intensity, 0, Math.min(1, rawDt * 6.5));
      mats.faceMat.emissiveIntensity = THREE.MathUtils.lerp(mats.faceMat.emissiveIntensity, 0, Math.min(1, rawDt * 4.5));

      squashY = THREE.MathUtils.lerp(squashY, 1.0, Math.min(1, rawDt * 11.0));
      headTilt = THREE.MathUtils.lerp(headTilt, 0, Math.min(1, rawDt * 8.0));
      const invSqrt = 1 / Math.sqrt(Math.max(0.75, squashY));
      yuji.scale.set(invSqrt, squashY, invSqrt);
      head.rotation.x = headTilt;

      vfx.updateUniforms(simTime);

      const targetCurl = combatState === 'idle' ? 0 : 1;
      leftArm.userData.wrist.userData.setCurl(targetCurl);
      rightArm.userData.wrist.userData.setCurl(targetCurl);

      const dt = hitStopTimer > 0 ? 0 : rawDt;
      if (hitStopTimer > 0) hitStopTimer = Math.max(0, hitStopTimer - rawDt);

      const fwdX = Math.sin(yuji.rotation.y);
      const fwdZ = Math.cos(yuji.rotation.y);

      if (combatState === 'idle') {
        head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, 0, 0.16);
        head.rotation.z = THREE.MathUtils.lerp(head.rotation.z, 0, 0.16);
        leftLeg.position.y = THREE.MathUtils.lerp(leftLeg.position.y, 0.82, 0.18);
        rightLeg.position.y = THREE.MathUtils.lerp(rightLeg.position.y, 0.82, 0.18);
        leftLeg.position.z = THREE.MathUtils.lerp(leftLeg.position.z, 0, 0.18);
        rightLeg.position.z = THREE.MathUtils.lerp(rightLeg.position.z, 0, 0.18);

        let mx = 0;
        let mz = 0;
        if (keys.w) mz -= 1;
        if (keys.s) mz += 1;
        if (keys.a) mx -= 1;
        if (keys.d) mx += 1;

        if (mx !== 0 || mz !== 0) {
          const len = Math.hypot(mx, mz);
          mx /= len;
          mz /= len;
          const sinY = Math.sin(currentRot.y);
          const cosY = Math.cos(currentRot.y);
          const wx = mx * cosY + mz * sinY;
          const wz = -mx * sinY + mz * cosY;

          yuji.position.x = THREE.MathUtils.clamp(yuji.position.x + wx * 4.4 * dt, -10.5, 10.5);
          yuji.position.z = THREE.MathUtils.clamp(yuji.position.z + wz * 4.4 * dt, -10.5, 10.5);

          const targetYaw = Math.atan2(wx, wz);
          let diff = targetYaw - yuji.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          yuji.rotation.y += diff * Math.min(1, dt * 12.0);

          const walk = Math.sin(simTime * 11.5);
          leftLeg.rotation.x = walk * 0.55;
          rightLeg.rotation.x = -walk * 0.55;
          leftArm.rotation.set(-walk * 0.45, 0, -0.14);
          rightArm.rotation.set(walk * 0.45, 0, 0.14);
          torso.position.y = 0.82 + Math.abs(walk) * 0.03;
          torso.rotation.set(0.08, walk * 0.06, 0);
        } else {
          const breath = Math.sin(simTime * 2.4);
          torso.position.y = 0.82 + breath * 0.015;
          torso.rotation.set(0, 0, 0);
          leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.14);
          rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.14);
          leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, 0.04 + breath * 0.02, 0.14);
          leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, -0.15, 0.14);
          leftArm.rotation.y = THREE.MathUtils.lerp(leftArm.rotation.y, 0, 0.14);
          rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, 0.04 + breath * 0.02, 0.14);
          rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, 0.15, 0.14);
          rightArm.rotation.y = THREE.MathUtils.lerp(rightArm.rotation.y, 0, 0.14);
        }
      } else if (combatState === 'punch') {
        attackTimer += dt;
        mats.faceMat.emissiveIntensity = 1.4;
        if (attackTimer < 0.16) {
          const p = attackTimer / 0.16;
          const e = p * p;
          torso.rotation.set(0.24 * e, -0.95 * e, 0);
          torso.position.y = 0.82 - 0.14 * e;
          leftLeg.rotation.x = -0.32 * e;
          rightLeg.rotation.x = 0.36 * e;
          rightArm.rotation.set(0.75 * e, -0.45 * e, -0.32 * e);
          leftArm.rotation.set(-0.6 * e, 0.32 * e, 0.22 * e);
          headTilt = -0.16 * e;
          vfx.punchAuraMat.uniforms.uOpacity.value = p * 0.95;
        } else if (attackTimer < 0.42) {
          const p = easeOutExpo(Math.min(1, (attackTimer - 0.16) / 0.14));
          torso.rotation.set(0.18, THREE.MathUtils.lerp(-0.95, 0.78, p), 0);
          torso.position.y = 0.82 - 0.04;
          rightArm.rotation.set(-1.62, 0.24, 0.06);
          leftArm.rotation.set(0.62, -0.14, 0.22);
          if (attackTimer < 0.28) {
            yuji.position.x = THREE.MathUtils.clamp(yuji.position.x + fwdX * 6.2 * dt, -10.5, 10.5);
            yuji.position.z = THREE.MathUtils.clamp(yuji.position.z + fwdZ * 6.2 * dt, -10.5, 10.5);
          }
          vfx.punchAuraMat.uniforms.uOpacity.value = 1.0;

          const ix = yuji.position.x + fwdX * 1.52;
          const iz = yuji.position.z + fwdZ * 1.52;

          if (!impactTriggered) {
            impactTriggered = true;
            hitStopTimer = 0.055;
            trauma = 0.98;
            fovPunch = 6.5;
            ambientDim = 0.55;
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

            fxPointLight.color.setHex(0xff1133);
            fxPointLight.position.set(ix, 1.48, iz);
            fxPointLight.intensity = 9.5 * (giRef.current ? 1 : 0.2);
            vfx.spawnShockShell(ix, iz, 0xff1133, 0.45, 13.0, 2.2, 0.92);
          }

          lightningRegenTimer += dt;
          if (lightningRegenTimer >= 0.03) {
            lightningRegenTimer = 0;
            vfx.regenLightning();
          }

          if (impactTriggered && !secondaryTriggered && attackTimer >= 0.28) {
            secondaryTriggered = true;
            trauma = Math.min(1, trauma + 0.55);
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
                x: ix,
                y: 1.42,
                z: iz,
                vx: Math.cos(a) * spd,
                vy: 1.8 + Math.random() * 5.2,
                vz: Math.sin(a) * spd,
                color: i % 3 === 0 ? 0xffffff : 0xff1838,
                life: 0.5 + Math.random() * 0.25
              });
            }
          }
        } else if (attackTimer < 0.78) {
          const fp = (attackTimer - 0.42) / 0.36;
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
          combatState = 'idle';
          setCombatLabel('Idle');
        }
      } else if (combatState === 'dismantle') {
        attackTimer += dt;
        mats.faceMat.emissiveIntensity = 1.25;
        const smearOn = attackTimer >= 0.18 && attackTimer <= 0.34;
        vfx.rightArmSmear.mesh.visible = smearOn;
        if (smearOn) {
          vfx.rightArmSmear.mat.uniforms.uOpacity.value = Math.sin(((attackTimer - 0.18) / 0.16) * Math.PI) * 0.95;
        }

        if (attackTimer < 0.2) {
          const e = easeInQuad(attackTimer / 0.2);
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
        } else if (attackTimer < 0.3) {
          const p = easeOutExpo(Math.min(1, (attackTimer - 0.2) / 0.08));
          const targetLunge = 0.35 * p;
          const dLunge = targetLunge - lungeApplied;
          lungeApplied = targetLunge;
          yuji.position.x = THREE.MathUtils.clamp(yuji.position.x + fwdX * dLunge, -10.5, 10.5);
          yuji.position.z = THREE.MathUtils.clamp(yuji.position.z + fwdZ * dLunge, -10.5, 10.5);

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

          if (attackTimer >= 0.24 && !impactTriggered) {
            impactTriggered = true;
            trauma = 0.66;
            fovPunch = 4.2;
            squashY = 0.9;
            fxPointLight.color.setHex(0xff003c);
            fxPointLight.position.set(yuji.position.x + fwdX * 2.4, 1.4, yuji.position.z + fwdZ * 2.4);
            fxPointLight.intensity = 7.2 * (giRef.current ? 1 : 0.2);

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
          }
        } else if (attackTimer < 0.37) {
          if (!secondaryTriggered) {
            secondaryTriggered = true;
            hitStopTimer = 0.055;
          }
          const jit = Math.sin(simTime * 120) * 0.035;
          torso.rotation.set(0.28 + jit * 0.5, 0.76 + jit, -0.16);
          rightArm.rotation.set(-0.78 + jit, 1.38 - jit, -0.85);
          head.rotation.y = -0.68;
        } else if (attackTimer < 0.65) {
          const heave = Math.sin((attackTimer - 0.37) * 10.0) * 0.02;
          torso.position.y = 0.64 + heave;
          torso.rotation.set(0.26, 0.72, -0.14);
          leftLeg.rotation.x = -0.58;
          rightLeg.rotation.x = 0.54;
          rightArm.rotation.set(-0.78 + heave, 1.34, -0.82);
          leftArm.rotation.set(0.84, -0.44, -0.66);
          head.rotation.y = -0.64;
        } else if (attackTimer < 0.95) {
          const rp = (attackTimer - 0.65) / 0.3;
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
            THREE.MathUtils.lerp(-0.82, 0.15, ease)
          );
          leftArm.rotation.set(
            THREE.MathUtils.lerp(0.84, 0.04, ease),
            THREE.MathUtils.lerp(-0.44, 0, ease),
            THREE.MathUtils.lerp(-0.66, -0.15, ease)
          );
          head.rotation.y = THREE.MathUtils.lerp(-0.64, 0, ease);
        } else {
          vfx.resetArmSmears();
          combatState = 'idle';
          setCombatLabel('Idle');
        }
      } else if (combatState === 'cleave') {
        attackTimer += dt;
        mats.faceMat.emissiveIntensity = 1.6;
        const cx = vfx.cleaveGroup.position.x;
        const cz = vfx.cleaveGroup.position.z;

        const rSmear = (attackTimer >= 0.17 && attackTimer <= 0.29) || (attackTimer >= 0.43 && attackTimer <= 0.56) || (attackTimer >= 0.62 && attackTimer <= 0.72);
        const lSmear = (attackTimer >= 0.3 && attackTimer <= 0.42) || (attackTimer >= 0.62 && attackTimer <= 0.72);
        vfx.rightArmSmear.mesh.visible = rSmear;
        vfx.leftArmSmear.mesh.visible = lSmear;
        if (rSmear) vfx.rightArmSmear.mat.uniforms.uOpacity.value = 0.9;
        if (lSmear) vfx.leftArmSmear.mat.uniforms.uOpacity.value = 0.9;

        if (attackTimer < 0.16) {
          const e = easeInQuad(attackTimer / 0.16);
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
        } else if (attackTimer < 0.29) {
          const p = easeOutExpo((attackTimer - 0.16) / 0.13);
          const dL = 0.18 * p - lungeApplied;
          lungeApplied = 0.18 * p;
          yuji.position.x = THREE.MathUtils.clamp(yuji.position.x + fwdX * dL, -10.5, 10.5);
          yuji.position.z = THREE.MathUtils.clamp(yuji.position.z + fwdZ * dL, -10.5, 10.5);
          torso.position.y = THREE.MathUtils.lerp(0.44, 0.56, p);
          torso.rotation.set(0.38, THREE.MathUtils.lerp(0.45, -0.82, p), -0.18 * p);
          rightArm.rotation.set(THREE.MathUtils.lerp(-2.35, -0.55, p), THREE.MathUtils.lerp(-0.9, 0.95, p), THREE.MathUtils.lerp(0.6, -0.85, p));
          leftArm.rotation.set(0.45, -0.25, -0.55);
          head.rotation.y = 0.72 * p;
          headTilt = -0.28;
          if (!cleaveBeats[0] && attackTimer >= 0.21) {
            cleaveBeats[0] = true;
            fireCleaveBatch(0, 3, cx, cz, 0.24);
          }
        } else if (attackTimer < 0.42) {
          const p = easeOutExpo((attackTimer - 0.29) / 0.13);
          torso.position.y = THREE.MathUtils.lerp(0.56, 0.66, p);
          torso.rotation.set(THREE.MathUtils.lerp(0.38, -0.18, p), THREE.MathUtils.lerp(-0.82, 0.85, p), THREE.MathUtils.lerp(-0.18, 0.22, p));
          leftArm.rotation.set(THREE.MathUtils.lerp(0.35, -2.55, p), THREE.MathUtils.lerp(0.75, -0.55, p), THREE.MathUtils.lerp(-0.65, 0.55, p));
          rightArm.rotation.set(0.55, 0.2, 0.65);
          head.rotation.y = -0.74 * p;
          headTilt = 0.12;
          if (!cleaveBeats[1] && attackTimer >= 0.34) {
            cleaveBeats[1] = true;
            fireCleaveBatch(3, 6, cx, cz, 0.26);
          }
        } else if (attackTimer < 0.56) {
          const p = easeOutExpo((attackTimer - 0.42) / 0.14);
          torso.position.y = 0.6;
          torso.rotation.set(0.24, THREE.MathUtils.lerp(0.85, -0.95, p), -0.14);
          rightArm.rotation.set(-1.32, THREE.MathUtils.lerp(-1.15, 1.48, p), -0.72);
          leftArm.rotation.set(-0.65, -0.55, -0.82);
          head.rotation.y = THREE.MathUtils.lerp(-0.74, 0.82, p);
          headTilt = -0.18;
          if (!cleaveBeats[2] && attackTimer >= 0.48) {
            cleaveBeats[2] = true;
            fireCleaveBatch(6, 9, cx, cz, 0.3);
          }
        } else if (attackTimer < 0.62) {
          const p = easeOutExpo((attackTimer - 0.56) / 0.06);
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
        } else if (attackTimer < 0.74) {
          const p = easeOutExpo((attackTimer - 0.62) / 0.08);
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

          if (!cleaveBeats[3] && attackTimer >= 0.66) {
            cleaveBeats[3] = true;
            impactTriggered = true;
            hitStopTimer = 0.065;
            trauma = 1.0;
            fovPunch = 7.0;
            squashY = 0.86;
            fireCleaveBatch(9, 12, cx, cz, 0.65);

            vfx.crackDecal.position.set(cx, 0.022, cz);
            vfx.crackDecal.visible = true;
            vfx.crackDecal.material.opacity = 1.0;
            crackLife = 2.8;
            fxPointLight.color.setHex(0xff003c);
            fxPointLight.position.set(cx, 1.35, cz);
            fxPointLight.intensity = 9.0 * (giRef.current ? 1 : 0.2);
            vfx.spawnShockShell(cx, cz, 0xff003c, 0.5, 14.5, 2.0, 0.92);
            vfx.spawnDebrisBurst(cx, cz, 26, 1.15, 0.78);
            vfx.spawnSmoke(cx, 0.3, cz, 0x1d161b, 8, 3.6, 0.75, 3.2, 0.58);
          }
        } else if (attackTimer < 1.02) {
          const pant = Math.sin((attackTimer - 0.74) * 14.0) * 0.025;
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
        } else if (attackTimer < 1.35) {
          const rp = (attackTimer - 1.02) / 0.33;
          const ease = 1 - Math.pow(1 - rp, 3);
          torso.position.y = THREE.MathUtils.lerp(0.38, 0.82, ease);
          torso.rotation.set(THREE.MathUtils.lerp(0.48, 0, ease), 0, 0);
          leftLeg.position.y = THREE.MathUtils.lerp(0.56, 0.82, ease);
          rightLeg.position.y = THREE.MathUtils.lerp(0.56, 0.82, ease);
          leftLeg.rotation.x = THREE.MathUtils.lerp(-0.68, 0, ease);
          rightLeg.rotation.x = THREE.MathUtils.lerp(0.64, 0, ease);
          leftArm.rotation.set(THREE.MathUtils.lerp(0.62, 0.04, ease), THREE.MathUtils.lerp(-0.42, 0, ease), THREE.MathUtils.lerp(-1.14, -0.15, ease));
          rightArm.rotation.set(THREE.MathUtils.lerp(0.62, 0.04, ease), THREE.MathUtils.lerp(0.42, 0, ease), THREE.MathUtils.lerp(1.14, 0.15, ease));
          headTilt = THREE.MathUtils.lerp(-0.38, 0, ease);
        } else {
          vfx.resetArmSmears();
          vfx.cleaveGroup.visible = false;
          combatState = 'idle';
          setCombatLabel('Idle');
        }
      } else if (combatState === 'fuga') {
        attackTimer += dt;
        mats.faceMat.emissiveIntensity = 1.75;
        if (attackTimer < 0.65) {
          const p = easeOutExpo(Math.min(1, attackTimer / 0.5));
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

          fxPointLight.color.setHex(0xff7718);
          fxPointLight.position.copy(vfx.fugaBowGroup.position);
          fxPointLight.intensity = (6.5 + Math.sin(simTime * 42) * 1.4) * p * (giRef.current ? 1 : 0.2);

          if (Math.random() < 0.85) {
            const a = Math.random() * Math.PI * 2;
            const rad = 1.4 + Math.random() * 0.7;
            const ex = vfx.fugaBowGroup.position.x + Math.cos(a) * rad;
            const ez = vfx.fugaBowGroup.position.z + Math.sin(a) * rad;
            const ey = vfx.fugaBowGroup.position.y + (Math.random() - 0.5) * 1.2;
            vfx.spawnSpark({
              x: ex,
              y: ey,
              z: ez,
              vx: (vfx.fugaBowGroup.position.x - ex) * 4.8,
              vy: (vfx.fugaBowGroup.position.y - ey) * 4.8,
              vz: (vfx.fugaBowGroup.position.z - ez) * 4.8,
              grav: 0,
              bounce: 0,
              color: 0xffcc44,
              life: 0.28
            });
          }
        } else if (attackTimer < 1.05) {
          vfx.fugaBowGroup.visible = false;
          vfx.fugaArrowGroup.position.x += fwdX * 18.5 * dt;
          vfx.fugaArrowGroup.position.z += fwdZ * 18.5 * dt;
          vfx.arrowSheaths.forEach((s) => { s.mesh.rotation.z += dt * 19.0 * s.dir; });
          fxPointLight.position.copy(vfx.fugaArrowGroup.position);
          fxPointLight.intensity = 9.0 * (giRef.current ? 1 : 0.2);
          if (Math.random() < 0.8) {
            vfx.spawnSmoke(vfx.fugaArrowGroup.position.x, vfx.fugaArrowGroup.position.y, vfx.fugaArrowGroup.position.z, 0xff5a10, 1, 2.2, 0.55, 1.8, 0.45);
            vfx.spawnSpark({
              x: vfx.fugaArrowGroup.position.x,
              y: vfx.fugaArrowGroup.position.y,
              z: vfx.fugaArrowGroup.position.z,
              vx: (Math.random() - 0.5) * 4.0,
              vy: 1.0 + Math.random() * 2.5,
              vz: (Math.random() - 0.5) * 4.0,
              color: 0xffbb33,
              life: 0.32
            });
          }
        } else if (attackTimer < 2.2) {
          if (!impactTriggered) {
            impactTriggered = true;
            hitStopTimer = 0.068;
            fovPunch = 8.5;
            ambientDim = 0.68;
            squashY = 0.84;
            trauma = 1.0;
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

            fxPointLight.color.setHex(0xff8020);
            fxPointLight.position.set(ix, 3.0, iz);
            fxPointLight.intensity = 13.5 * (giRef.current ? 1 : 0.2);

            vfx.spawnShockShell(ix, iz, 0xff8818, 0.65, 16.5, 1.45, 0.96);
            vfx.spawnShockShell(ix, iz, 0xffeeaa, 0.45, 12.5, 1.85, 0.88);
            vfx.spawnDebrisBurst(ix, iz, 36, 1.35, 1.1);
            vfx.spawnSmoke(ix, 0.6, iz, 0x221818, 12, 4.8, 1.0, 4.2, 0.62);
            for (let i = 0; i < 36; i++) {
              const a = Math.random() * Math.PI * 2;
              const spd = 4.5 + Math.random() * 12.0;
              vfx.spawnSpark({
                x: ix + Math.cos(a) * 0.6,
                y: 0.6 + Math.random() * 2.5,
                z: iz + Math.sin(a) * 0.6,
                vx: Math.cos(a) * spd,
                vy: 4.5 + Math.random() * 8.5,
                vz: Math.sin(a) * spd,
                color: i % 3 === 0 ? 0xfff0aa : 0xff4800,
                life: 0.65 + Math.random() * 0.4
              });
            }
          }
          const ep = (attackTimer - 1.05) / 1.15;
          const op = ep < 0.65 ? 1.0 : Math.max(0, 1 - (ep - 0.65) / 0.35);
          vfx.fugaPillarMat.uniforms.uOpacity.value = op;
          vfx.fugaDomeMat.uniforms.uOpacity.value = op * 0.85;
          vfx.fugaDome.scale.setScalar(0.5 + ep * 1.45);
          vfx.fugaPillar.scale.set(0.85 + ep * 0.4, 1.0, 0.85 + ep * 0.4);
          vfx.fugaFloorSlivers.forEach((fs) => {
            fs.mesh.scale.setScalar(0.7 + ep * 2.4);
            fs.mat.uniforms.uOpacity.value = Math.max(0, 1 - ep * 2.1);
          });
          fxPointLight.intensity = (13.5 + Math.sin(simTime * 36) * 2.5) * op * (giRef.current ? 1 : 0.2);
        } else {
          vfx.fugaPillar.visible = false;
          vfx.fugaDome.visible = false;
          vfx.fugaFloorSlivers.forEach((fs) => { fs.mesh.visible = false; });
          leftLeg.rotation.x = 0;
          rightLeg.rotation.x = 0;
          combatState = 'idle';
          setCombatLabel('Idle');
        }
      }

      if (crackLife > 0) {
        crackLife -= rawDt;
        vfx.crackDecal.material.opacity = Math.max(0, Math.min(0.95, crackLife * 0.52));
        if (crackLife <= 0) vfx.crackDecal.visible = false;
      }

      vfx.stepPools(dt, simTime);

      currentRot.x += (targetRot.x - currentRot.x) * 0.1;
      currentRot.y += (targetRot.y - currentRot.y) * 0.1;
      currentZoom += (targetZoom - currentZoom) * 0.1;
      camFollow.x = THREE.MathUtils.lerp(camFollow.x, yuji.position.x, 0.12);
      camFollow.z = THREE.MathUtils.lerp(camFollow.z, yuji.position.z, 0.12);

      _orbitPos.set(
        camFollow.x + Math.sin(currentRot.y) * Math.cos(currentRot.x) * currentZoom,
        Math.max(0.6, Math.sin(currentRot.x) * currentZoom + 1.55),
        camFollow.z + Math.cos(currentRot.y) * Math.cos(currentRot.x) * currentZoom
      );
      const shake = trauma * trauma * 0.36;
      camera.fov = baseFov + fovPunch;
      camera.updateProjectionMatrix();
      camera.position.copy(_orbitPos);
      camera.position.x += shake * Math.sin(simTime * 58.0);
      camera.position.y += shake * Math.cos(simTime * 52.0);
      camera.lookAt(camFollow);
      camera.rotation.z += shake * 0.16 * Math.sin(simTime * 41.0);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      vfx.dispose();
      mats.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      perimeterGeo.dispose();
      perimeterMat.dispose();
      pillarGeo.dispose();
      pillarMat.dispose();
      floorMaps.map.dispose();
      floorMaps.bumpMap.dispose();
      if (dom.parentNode) dom.parentNode.removeChild(dom);
      renderer.dispose();
    };
  }, []);

  return (
    <div className="relative w-full h-screen bg-[#0b0c12] overflow-hidden select-none text-white font-sans">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top-Left HUD */}
      <div className="pointer-events-none fixed top-4 left-4 z-40 px-4 py-2.5 rounded-xl bg-stone-950/85 border border-rose-400/35 shadow-lg">
        <div className="text-sm font-black tracking-widest uppercase text-white/95">
          Modulo Yuji
        </div>
        <div className="text-xs tracking-wider uppercase text-rose-300 font-semibold">
          {combatLabel}
        </div>
        <div className="text-[10px] text-stone-300/80 mt-0.5">
          WASD Move · Drag Orbit · Scroll Zoom
        </div>
      </div>

      {/* Top-Right Toggles (offset below global Back button) */}
      <div className="fixed top-16 right-4 z-40 flex items-center gap-2">
        <button
          onClick={() => setGiEnabled((v) => !v)}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
            giEnabled
              ? 'bg-amber-500/30 border-amber-400/70 text-amber-100'
              : 'bg-stone-950/85 border-white/15 text-stone-300 hover:text-white'
          }`}
        >
          GI
        </button>
        <button
          onClick={() => setWireEnabled((v) => !v)}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
            wireEnabled
              ? 'bg-sky-500/30 border-sky-400/70 text-sky-100'
              : 'bg-stone-950/85 border-white/15 text-stone-300 hover:text-white'
          }`}
        >
          Wire
        </button>
        <button
          onClick={() => resetCamRef.current()}
          className="px-3 py-1.5 rounded-lg text-xs font-bold border bg-stone-950/85 border-white/15 text-stone-100 hover:bg-stone-800 transition cursor-pointer"
        >
          Reset Cam
        </button>
      </div>

      {/* Bottom Attack Bar (Unified Space / E / F / L) */}
      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex flex-wrap justify-center gap-2 px-3 py-2 rounded-2xl bg-stone-950/88 border border-white/15 shadow-2xl">
        <button
          onClick={() => triggerAttackRef.current('punch')}
          className="px-4 py-2.5 rounded-xl text-xs font-extrabold tracking-wide uppercase bg-gradient-to-b from-rose-600 to-red-900 border border-rose-400/60 shadow-lg hover:brightness-110 active:scale-95 transition cursor-pointer"
        >
          Black Flash [SPACE]
        </button>
        <button
          onClick={() => triggerAttackRef.current('dismantle')}
          className="px-4 py-2.5 rounded-xl text-xs font-extrabold tracking-wide uppercase bg-gradient-to-b from-red-600 to-rose-950 border border-red-400/60 shadow-lg hover:brightness-110 active:scale-95 transition cursor-pointer"
        >
          Dismantle [E]
        </button>
        <button
          onClick={() => triggerAttackRef.current('cleave')}
          className="px-4 py-2.5 rounded-xl text-xs font-extrabold tracking-wide uppercase bg-gradient-to-b from-fuchsia-700 to-red-950 border border-fuchsia-400/50 shadow-lg hover:brightness-110 active:scale-95 transition cursor-pointer"
        >
          Cleave [F]
        </button>
        <button
          onClick={() => triggerAttackRef.current('fuga')}
          className="px-4 py-2.5 rounded-xl text-xs font-extrabold tracking-wide uppercase bg-gradient-to-b from-amber-500 to-orange-800 border border-amber-300/70 shadow-lg hover:brightness-110 active:scale-95 transition cursor-pointer"
        >
          Fuga [L]
        </button>
      </div>
    </div>
  );
}
