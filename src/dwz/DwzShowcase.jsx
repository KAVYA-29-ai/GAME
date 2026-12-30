// @ts-nocheck
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  createDwzMaterials,
  createDwzRig,
  createDwzVfx,
  createStudFloorMaps,
  createSoftGlowSprite
} from './dwzShared';

export default function DwzShowcase() {
  const mountRef = useRef(null);
  const [giOn, setGiOn] = useState(true);
  const [wireframeOn, setWireframeOn] = useState(false);
  const [timeScaleUI, setTimeScaleUI] = useState(1.0);
  const [timeStopLeft, setTimeStopLeft] = useState(0);
  const [combatLabel, setCombatLabel] = useState('Idle');
  const [moveState, setMoveState] = useState('Idle');

  const controlsRef = useRef({
    setGI: () => {},
    setWireframe: () => {},
    setTimeScale: () => {},
    triggerAttack: () => {},
    resetCamera: () => {}
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const baseBgColor = new THREE.Color(0x181310);
    const freezeBgColor = new THREE.Color(0x0d1522);
    scene.background = baseBgColor.clone();
    scene.fog = new THREE.FogExp2(0x1d1612, 0.032);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0.35, 2.25, 6.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.36;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    const anisotropy = renderer.capabilities.getMaxAnisotropy();
    const mats = createDwzMaterials(anisotropy);
    const studFloorMaps = createStudFloorMaps(anisotropy);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: studFloorMaps.map,
      normalMap: studFloorMaps.normalMap,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: studFloorMaps.roughnessMap,
      roughness: 0.82,
      metalness: 0.12
    });
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x2a2623,
      roughness: 0.88,
      metalness: 0.14
    });

    const allMaterials = [
      mats.crimsonArmorMat, mats.brassTrimMat, mats.leatherBeltMat,
      mats.ivoryTabardMat, mats.wingFeatherMat, mats.solarCoreMat, floorMat, pillarMat
    ];

    const hemiLight = new THREE.HemisphereLight(0xffe6c4, 0x2b181c, 1.15);
    scene.add(hemiLight);
    const keyLight = new THREE.DirectionalLight(0xfff0d4, 2.35);
    keyLight.position.set(4.5, 7.6, 5.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -7; keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 7; keyLight.shadow.camera.bottom = -7;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xf6dfa8, 1.85);
    rimLight.position.set(-4.5, 4.8, -5.0);
    scene.add(rimLight);
    const charFillLight = new THREE.PointLight(0xfff2d6, 2.6, 9, 1.5);
    charFillLight.position.set(0.5, 2.1, 2.8);
    scene.add(charFillLight);
    const corePointLight = new THREE.PointLight(0xffd22e, 3.4, 8, 1.6);
    scene.add(corePointLight);
    const fxPointLight = new THREE.PointLight(0xffd240, 0, 16, 1.5);
    scene.add(fxPointLight);

    const floor = new THREE.Mesh(new THREE.CircleGeometry(15, 64), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    [[-5.2, -4.4], [5.2, -4.4], [-6.6, -0.8], [6.6, -0.8]].forEach(([px, pz]) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.05, 5.2, 1.05), pillarMat);
      p.position.set(px, 2.6, pz);
      p.castShadow = true; p.receiveShadow = true;
      scene.add(p);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.18, 1.22), mats.brassTrimMat);
      cap.position.set(px, 5.2, pz);
      scene.add(cap);
    });

    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.0),
      new THREE.MeshBasicMaterial({
        map: createSoftGlowSprite('rgba(0,0,0,0.72)', 'rgba(0,0,0,0.32)', 'rgba(0,0,0,0)'),
        transparent: true,
        depthWrite: false
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.01;
    scene.add(contactShadow);

    const rig = createDwzRig(mats);
    const {
      dwz, rightLeg, leftLeg, torso, rightArm, leftArm,
      leftWing, rightWing, tabardPivot, bladeGroup, sunCoreSssMat
    } = rig;
    scene.add(dwz);

    const vfx = createDwzVfx(scene, mats, height);

    const emberCount = 90;
    const ePos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      ePos[i * 3] = (Math.random() - 0.5) * 11;
      ePos[i * 3 + 1] = Math.random() * 5.8;
      ePos[i * 3 + 2] = (Math.random() - 0.5) * 11;
    }
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
    const emberMat = new THREE.PointsMaterial({
      map: createSoftGlowSprite('rgba(255,248,195,1)', 'rgba(255,204,60,0.75)', 'rgba(0,0,0,0)'),
      size: 0.13, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false
    });
    scene.add(new THREE.Points(eGeo, emberMat));

    let giEnabled = true;
    let timeScale = 1.0;
    let combatState = 'idle';
    let attackTimer = 0;
    let impactTriggered = false;
    let timeStopRemaining = 0;
    let freezeBlend = 0;
    let trauma = 0;
    let crackLife = 0;
    let tsStepTimer = 0;
    const rewindOrigin = new THREE.Vector3();
    let isDragging = false;
    let prev = { x: 0, y: 0 };
    let targetRot = { x: 0.12, y: 0.08 };
    let currentRot = { x: 0.12, y: 0.08 };
    let targetZoom = 6.2;
    let currentZoom = 6.2;
    const keys = {};
    const camFollow = new THREE.Vector3(0, 1.65, 0);
    const _fwd = new THREE.Vector3();
    const _right = new THREE.Vector3();
    const _orbitPos = new THREE.Vector3();
    const _tmp = new THREE.Vector3();
    let walkPhase = 0;
    let lastMoving = false;
    let uiTimerSync = 0;

    const labels = {
      idle: 'Idle',
      slash: 'Chrono Slash [Space]',
      stasis: 'Stasis Shield [E]',
      rupture: 'Reverse [F]',
      timestop_cast: 'Time Stop [L]'
    };

    const setTimeScale = (s) => { timeScale = s; setTimeScaleUI(s); };

    const triggerAttack = (type) => {
      if (combatState !== 'idle') return;
      combatState = type;
      attackTimer = 0;
      impactTriggered = false;
      setCombatLabel(labels[type]);
      if (type === 'slash') {
        bladeGroup.visible = true;
      } else if (type === 'rupture') {
        rewindOrigin.copy(dwz.position);
        vfx.portalGroup.visible = true;
        vfx.portalGroup.scale.setScalar(0.01);
        const fwdX = Math.sin(dwz.rotation.y);
        const fwdZ = Math.cos(dwz.rotation.y);
        vfx.portalGroup.position.set(dwz.position.x - fwdX * 1.15, 1.85, dwz.position.z - fwdZ * 1.15);
        vfx.portalGroup.rotation.y = dwz.rotation.y;
      } else if (type === 'timestop_cast') {
        vfx.tsDome.visible = true;
        vfx.tsDome.position.set(dwz.position.x, 1.2, dwz.position.z);
        vfx.tsDome.scale.setScalar(0.05);
      }
    };

    controlsRef.current = {
      setGI: (v) => { giEnabled = v; setGiOn(v); },
      setWireframe: (v) => { allMaterials.forEach((m) => { m.wireframe = v; }); setWireframeOn(v); },
      setTimeScale,
      triggerAttack,
      resetCamera: () => {
        targetRot = { x: 0.12, y: 0.08 };
        targetZoom = 6.2;
        dwz.position.set(0, 0, 0);
        dwz.rotation.y = 0;
      }
    };

    const dom = renderer.domElement;
    const onDown = (e) => { isDragging = true; prev = { x: e.clientX, y: e.clientY }; };
    const onMove = (e) => {
      if (!isDragging) return;
      targetRot.y -= (e.clientX - prev.x) * 0.008;
      targetRot.x = Math.max(-0.08, Math.min(0.75, targetRot.x + (e.clientY - prev.y) * 0.006));
      prev = { x: e.clientX, y: e.clientY };
    };
    const onUp = () => { isDragging = false; };
    const onWheel = (e) => { targetZoom = Math.max(2.8, Math.min(12.5, targetZoom + e.deltaY * 0.005)); };
    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (e.repeat) return;
      if (k === ' ') { e.preventDefault(); triggerAttack('slash'); }
      else if (k === 'e') triggerAttack('stasis');
      else if (k === 'f') triggerAttack('rupture');
      else if (k === 'l') triggerAttack('timestop_cast');
      else if (k === 't') setTimeScale(timeScale === 0.25 ? 1.0 : 0.25);
      else if (k === 'p') setTimeScale(timeScale === 0.0 ? 1.0 : 0.0);
    };
    const onKeyUp = (e) => { keys[e.key.toLowerCase()] = false; };
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      vfx.pMat.uniforms.uScale.value = h * 0.52;
    };

    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let simTime = 0;
    let worldTime = 0;
    let frameId = 0;
    const warmFog = new THREE.Color(0x1d1612);
    const coolFog = new THREE.Color(0x111a2b);

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const rawDt = Math.min(clock.getDelta(), 0.05);
      const isTimeFrozen = timeStopRemaining > 0;
      const dwzDt = rawDt * (isTimeFrozen ? 1.0 : timeScale);
      const worldDt = isTimeFrozen ? 0 : rawDt * timeScale;
      simTime += dwzDt;
      worldTime += worldDt;
      trauma = Math.max(0, trauma - rawDt * 1.5);

      sunCoreSssMat.uniforms.uTime.value = simTime;
      vfx.stasisDomeMat.uniforms.uTime.value = worldTime;
      vfx.slashRibbonMat.uniforms.uTime.value = simTime;
      vfx.voidCoreMat.uniforms.uTime.value = simTime;

      if (isTimeFrozen) {
        timeStopRemaining = Math.max(0, timeStopRemaining - rawDt);
        uiTimerSync += rawDt;
        if (uiTimerSync >= 0.05 || timeStopRemaining === 0) {
          uiTimerSync = 0;
          setTimeStopLeft(timeStopRemaining);
        }
        vfx.tsFloorClock.material.opacity = 0.85;
        vfx.tsFloorClock.rotation.z = -((5.0 - timeStopRemaining) / 5.0) * Math.PI * 2;
        if (timeStopRemaining === 0) {
          trauma = 0.85;
          vfx.frozenPropsGroup.visible = false;
          vfx.tsFloorClock.visible = false;
          vfx.tsDome.visible = false;
          vfx.spawnShockwave(dwz.position.x, dwz.position.z, 0xfff0c4, 0.6, 15.0, 1.5, 0.95);
        }
      }

      freezeBlend = THREE.MathUtils.lerp(freezeBlend, isTimeFrozen ? 1.0 : 0.0, 1 - Math.exp(-5.5 * rawDt));
      scene.background.lerpColors(baseBgColor, freezeBgColor, freezeBlend);
      scene.fog.color.lerpColors(warmFog, coolFog, freezeBlend);
      floorMat.color.setRGB(
        THREE.MathUtils.lerp(1.0, 0.55, freezeBlend),
        THREE.MathUtils.lerp(1.0, 0.6, freezeBlend),
        THREE.MathUtils.lerp(1.0, 0.72, freezeBlend)
      );
      hemiLight.color.setHex(freezeBlend > 0.5 ? 0x99b8e6 : 0xffe6c4);
      rimLight.color.setHex(freezeBlend > 0.5 ? 0xc8deff : 0xf6dfa8);

      let inF = 0, inR = 0;
      if (combatState === 'idle' && dwzDt > 0) {
        if (keys['w'] || keys['arrowup']) inF += 1;
        if (keys['s'] || keys['arrowdown']) inF -= 1;
        if (keys['a'] || keys['arrowleft']) inR -= 1;
        if (keys['d'] || keys['arrowright']) inR += 1;
      }
      const isMoving = inF !== 0 || inR !== 0;
      if (isMoving !== lastMoving) { lastMoving = isMoving; setMoveState(isMoving ? 'Moving' : 'Idle'); }
      const fwdX = Math.sin(dwz.rotation.y);
      const fwdZ = Math.cos(dwz.rotation.y);

      if (dwzDt > 0) {
        if (isMoving) {
          camera.getWorldDirection(_fwd); _fwd.y = 0;
          if (_fwd.lengthSq() > 1e-5) _fwd.normalize();
          _right.crossVectors(_fwd, THREE.Object3D.DEFAULT_UP).normalize();
          let dx = _fwd.x * inF + _right.x * inR;
          let dz = _fwd.z * inF + _right.z * inR;
          const len = Math.hypot(dx, dz) || 1;
          dx /= len; dz /= len;
          dwz.position.x += dx * 3.1 * dwzDt;
          dwz.position.z += dz * 3.1 * dwzDt;
          const dist = Math.hypot(dwz.position.x, dwz.position.z);
          if (dist > 4.6) { dwz.position.x = (dwz.position.x / dist) * 4.6; dwz.position.z = (dwz.position.z / dist) * 4.6; }
          const tYaw = Math.atan2(dx, dz);
          let diff = tYaw - dwz.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          dwz.rotation.y += diff * Math.min(1, dwzDt * 10);
          walkPhase += dwzDt * 8.2;
          const sw = Math.sin(walkPhase);
          leftLeg.rotation.x = sw * 0.5; rightLeg.rotation.x = -sw * 0.5;
          leftArm.rotation.x = -sw * 0.35; rightArm.rotation.x = sw * 0.35;
          leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, 0.22, 0.14);
          rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, -0.22, 0.14);
          torso.position.y = 0.82 + Math.abs(Math.cos(walkPhase)) * 0.04;
          leftWing.rotation.y = -0.25 + Math.sin(walkPhase * 0.5) * 0.08;
          rightWing.rotation.y = 0.25 - Math.sin(walkPhase * 0.5) * 0.08;
          tabardPivot.rotation.x = -0.08 - Math.abs(sw) * 0.14;
          if (isTimeFrozen) {
            tsStepTimer += dwzDt;
            if (tsStepTimer > 0.28) {
              tsStepTimer = 0;
              vfx.spawnShockwave(dwz.position.x, dwz.position.z, 0xffe46b, 0.22, 3.8, 2.2, 0.58);
            }
          }
        } else if (combatState === 'idle') {
          const breathe = Math.sin(simTime * 2.0) * 0.025;
          leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.15);
          rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.15);
          leftArm.rotation.set(THREE.MathUtils.lerp(leftArm.rotation.x, -0.06 + Math.sin(simTime * 1.6) * 0.03, 0.14), 0, THREE.MathUtils.lerp(leftArm.rotation.z, 0.24 + breathe, 0.14));
          rightArm.rotation.set(THREE.MathUtils.lerp(rightArm.rotation.x, -0.06 - Math.sin(simTime * 1.6) * 0.03, 0.14), 0, THREE.MathUtils.lerp(rightArm.rotation.z, -0.24 - breathe, 0.14));
          torso.position.y = THREE.MathUtils.lerp(torso.position.y, 0.82 + Math.sin(simTime * 2.0) * 0.02, 0.14);
          torso.rotation.set(0, 0, 0);
          leftWing.rotation.y = -0.28 + Math.sin(simTime * 1.6) * 0.06;
          rightWing.rotation.y = 0.28 - Math.sin(simTime * 1.6) * 0.06;
          tabardPivot.rotation.x = Math.sin(simTime * 2.0) * 0.05;
        }

        if (combatState === 'slash') {
          attackTimer += dwzDt;
          if (attackTimer < 0.14) {
            const p = attackTimer / 0.14;
            torso.rotation.y = THREE.MathUtils.lerp(0, -0.88, p);
            rightArm.rotation.set(-0.6, -1.1, -0.35);
            leftWing.rotation.y = -0.62; rightWing.rotation.y = 0.62;
          } else if (attackTimer < 0.32) {
            const p = (attackTimer - 0.14) / 0.18;
            torso.rotation.y = THREE.MathUtils.lerp(-0.88, 0.92, p);
            rightArm.rotation.set(-0.85, 1.15, -0.25);
            vfx.slashArc.visible = true;
            vfx.slashArc.position.set(dwz.position.x, 1.25, dwz.position.z);
            vfx.slashArc.rotation.z = dwz.rotation.y - Math.PI / 2;
            vfx.slashRibbonMat.uniforms.uOpacity.value = 0.95;
            if (!impactTriggered) {
              impactTriggered = true;
              trauma = 0.68;
              vfx.spawnShockwave(dwz.position.x + fwdX * 1.4, dwz.position.z + fwdZ * 1.4, 0xffe04a, 0.5, 11, 2.2, 0.95);
            }
          } else if (attackTimer < 0.65) {
            const fp = (attackTimer - 0.32) / 0.33;
            vfx.slashRibbonMat.uniforms.uOpacity.value = Math.max(0, 1 - fp);
            torso.rotation.y = THREE.MathUtils.lerp(0.92, 0, fp);
          } else {
            bladeGroup.visible = false; vfx.slashArc.visible = false;
            combatState = 'idle'; setCombatLabel('Idle');
          }
        } else if (combatState === 'stasis') {
          attackTimer += dwzDt;
          if (attackTimer < 0.32) {
            const p = attackTimer / 0.32;
            leftArm.rotation.x = THREE.MathUtils.lerp(0, -2.1, p);
            rightArm.rotation.x = THREE.MathUtils.lerp(0, -2.1, p);
          } else if (attackTimer < 1.5) {
            if (!impactTriggered) {
              impactTriggered = true;
              vfx.stasisDome.visible = true; vfx.stasisClockDecal.visible = true;
              vfx.stasisDome.position.set(dwz.position.x, 0.8, dwz.position.z);
              vfx.stasisClockDecal.position.set(dwz.position.x, 0.03, dwz.position.z);
              vfx.spawnShockwave(dwz.position.x, dwz.position.z, 0xffe46b, 0.5, 10, 1.4, 0.9);
            }
            const p = Math.min(1, (attackTimer - 0.32) / 0.24);
            vfx.stasisDome.scale.setScalar(0.2 + p * 0.95);
            vfx.stasisDomeMat.uniforms.uOpacity.value = 0.78;
            vfx.stasisClockDecal.material.opacity = 0.88;
            vfx.stasisClockDecal.rotation.z = simTime * 0.35;
            fxPointLight.position.set(dwz.position.x, 2.2, dwz.position.z);
            fxPointLight.intensity = 4.2 * (giEnabled ? 1 : 0.2);
          } else if (attackTimer < 1.85) {
            const rp = (attackTimer - 1.5) / 0.35;
            vfx.stasisDomeMat.uniforms.uOpacity.value = Math.max(0, 0.78 * (1 - rp));
            vfx.stasisClockDecal.material.opacity = Math.max(0, 0.88 * (1 - rp));
          } else {
            vfx.stasisDome.visible = false; vfx.stasisClockDecal.visible = false;
            fxPointLight.intensity = 0;
            combatState = 'idle'; setCombatLabel('Idle');
          }
        } else if (combatState === 'rupture') {
          attackTimer += dwzDt;
          const pPos = vfx.portalGroup.position;
          vfx.portalDial.rotation.z -= dwzDt * 1.4;
          vfx.gearOuter.rotation.z += dwzDt * 1.8;
          vfx.gearMid.rotation.z -= dwzDt * 2.6;
          vfx.gearInner.rotation.z += dwzDt * 3.8;
          if (attackTimer < 0.36) {
            const p = attackTimer / 0.36;
            const ep = 1 - Math.pow(1 - p, 2.4);
            vfx.portalGroup.scale.setScalar(Math.max(0.01, ep));
            vfx.voidCoreMat.uniforms.uOpacity.value = ep;
            vfx.refractHaloMat.opacity = ep * 0.48;
            dwz.position.x = rewindOrigin.x + fwdX * (p * 3.0);
            dwz.position.z = rewindOrigin.z + fwdZ * (p * 3.0);
            vfx.holoMat.opacity = 0.48;
            vfx.holoAfterimages.forEach((h, idx) => {
              h.visible = true;
              const u = (idx + 1) / 4;
              h.position.set(THREE.MathUtils.lerp(rewindOrigin.x, dwz.position.x, 1 - u), 0, THREE.MathUtils.lerp(rewindOrigin.z, dwz.position.z, 1 - u));
              h.rotation.y = dwz.rotation.y;
            });
            vfx.lightningFilaments.forEach((fl) => {
              fl.line.visible = true; fl.mat.opacity = 0.92;
              for (let v = 0; v < fl.FILAMENT_VERTS; v++) {
                const u = v / (fl.FILAMENT_VERTS - 1);
                const jag = Math.sin(u * Math.PI) * 0.34;
                fl.arr[v * 3] = THREE.MathUtils.lerp(pPos.x, dwz.position.x, u) + (Math.random() - 0.5) * jag;
                fl.arr[v * 3 + 1] = THREE.MathUtils.lerp(pPos.y, 1.35, u) + (Math.random() - 0.5) * jag;
                fl.arr[v * 3 + 2] = THREE.MathUtils.lerp(pPos.z, dwz.position.z, u) + (Math.random() - 0.5) * jag;
              }
              fl.geo.attributes.position.needsUpdate = true;
            });
          } else if (attackTimer < 0.85) {
            const rp = (attackTimer - 0.36) / 0.49;
            dwz.position.lerpVectors(new THREE.Vector3(rewindOrigin.x + fwdX * 3.0, 0, rewindOrigin.z + fwdZ * 3.0), rewindOrigin, rp);
            if (!impactTriggered && rp > 0.82) {
              impactTriggered = true;
              vfx.crackDecal.position.set(rewindOrigin.x, 0.02, rewindOrigin.z);
              vfx.crackDecal.visible = true; vfx.crackDecal.material.opacity = 0.96; crackLife = 2.6;
              vfx.spawnShockwave(rewindOrigin.x, rewindOrigin.z, 0xffe04a, 0.45, 11.5, 1.8, 0.95);
            }
            vfx.holoMat.opacity = Math.max(0, 0.48 * (1 - rp));
          } else if (attackTimer < 1.15) {
            const fp = (attackTimer - 0.85) / 0.3;
            vfx.portalGroup.scale.setScalar(Math.max(0.01, 1 - fp));
            vfx.voidCoreMat.uniforms.uOpacity.value = Math.max(0, 1 - fp);
          } else {
            vfx.portalGroup.visible = false;
            vfx.holoAfterimages.forEach((h) => { h.visible = false; });
            vfx.lightningFilaments.forEach((fl) => { fl.line.visible = false; });
            combatState = 'idle'; setCombatLabel('Idle');
          }
        } else if (combatState === 'timestop_cast') {
          attackTimer += dwzDt;
          if (attackTimer < 0.38) {
            const p = attackTimer / 0.38;
            dwz.position.y = p * 0.65;
            leftWing.rotation.y = THREE.MathUtils.lerp(-0.28, -0.88, p);
            rightWing.rotation.y = THREE.MathUtils.lerp(0.28, 0.88, p);
            rightArm.rotation.set(THREE.MathUtils.lerp(0, -2.4, p), 0, THREE.MathUtils.lerp(-0.24, -0.32, p));
          } else if (attackTimer < 0.72) {
            if (!impactTriggered) {
              impactTriggered = true;
              trauma = 0.88;
              timeStopRemaining = 5.0;
              setTimeStopLeft(5.0);
              vfx.tsFloorClock.visible = true;
              vfx.tsFloorClock.position.set(dwz.position.x, 0.035, dwz.position.z);
              vfx.frozenPropsGroup.visible = true;
              vfx.spawnShockwave(dwz.position.x, dwz.position.z, 0xfff4c8, 0.5, 16.5, 1.4, 0.95);
            }
            const ep = (attackTimer - 0.38) / 0.34;
            vfx.tsDome.scale.setScalar(0.1 + ep * 1.45);
            vfx.tsDomeMat.opacity = Math.max(0, 0.65 * (1 - ep));
            dwz.position.y = THREE.MathUtils.lerp(0.65, 0, ep);
          } else {
            dwz.position.y = 0; vfx.tsDome.visible = false;
            combatState = 'idle'; setCombatLabel('Idle');
          }
        }

        if (crackLife > 0) {
          crackLife -= rawDt;
          vfx.crackDecal.material.opacity = Math.max(0, Math.min(0.95, crackLife * 0.55));
          if (crackLife <= 0) vfx.crackDecal.visible = false;
        }
        vfx.stepPools(dwzDt);
      }

      if (worldDt > 0) {
        const ea = eGeo.attributes.position.array;
        for (let i = 1; i < ea.length; i += 3) {
          ea[i] += worldDt * 0.42;
          if (ea[i] > 5.8) ea[i] = 0.08;
        }
        eGeo.attributes.position.needsUpdate = true;
      }

      currentRot.x += (targetRot.x - currentRot.x) * 0.1;
      currentRot.y += (targetRot.y - currentRot.y) * 0.1;
      currentZoom += (targetZoom - currentZoom) * 0.1;
      camFollow.x = THREE.MathUtils.lerp(camFollow.x, dwz.position.x, 0.12);
      camFollow.z = THREE.MathUtils.lerp(camFollow.z, dwz.position.z, 0.12);
      _orbitPos.set(
        camFollow.x + Math.sin(currentRot.y) * Math.cos(currentRot.x) * currentZoom,
        Math.max(0.6, Math.sin(currentRot.x) * currentZoom + 1.65),
        camFollow.z + Math.cos(currentRot.y) * Math.cos(currentRot.x) * currentZoom
      );
      const shake = trauma * trauma * 0.28;
      camera.position.copy(_orbitPos);
      camera.position.x += shake * (Math.random() - 0.5) * 2;
      camera.position.y += shake * (Math.random() - 0.5) * 2;
      _tmp.copy(camFollow);
      camera.lookAt(_tmp);

      const pulse = 0.5 + 0.5 * Math.sin(simTime * 3.2);
      mats.solarCoreMat.emissiveIntensity = 2.0 + pulse * 0.9;
      sunCoreSssMat.uniforms.uBoost.value = 0.92 + pulse * 0.35;
      corePointLight.position.set(dwz.position.x, dwz.position.y + 1.42, dwz.position.z + 0.45);
      corePointLight.intensity = (3.0 + pulse * 0.9) * (giEnabled ? 1.0 : 0.2);
      charFillLight.position.set(dwz.position.x + Math.sin(dwz.rotation.y) * 2.2 + 0.4, dwz.position.y + 2.0, dwz.position.z + Math.cos(dwz.rotation.y) * 2.2);
      charFillLight.intensity = giEnabled ? 2.6 : 0.9;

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
      if (dom.parentNode) dom.parentNode.removeChild(dom);
      vfx.dispose();
      mats.dispose();
      studFloorMaps.map.dispose();
      studFloorMaps.roughnessMap.dispose();
      studFloorMaps.normalMap.dispose();
      floorMat.dispose();
      pillarMat.dispose();
      eGeo.dispose();
      emberMat.dispose();
      renderer.dispose();
    };
  }, []);

  const ringRadius = 22;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - timeStopLeft / 5.0);

  return (
    <div className="relative w-full h-screen overflow-hidden select-none bg-[#14100d] text-amber-50">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing touch-none" />
      <div className="fixed top-4 left-4 px-4 py-2.5 rounded-xl bg-stone-950/90 border border-amber-300/35 shadow-xl">
        <div className="text-xs font-bold tracking-[0.2em] uppercase text-amber-200">
          DWIZ — Royal Crimson & Brass
        </div>
        <div className="text-[10px] text-amber-100/75 mt-0.5">
          {`${combatLabel} · ${moveState} · WASD Move · [Space] Slash · [E] Stasis · [F] Reverse · [L] Time Stop`}
        </div>
      </div>

      {timeStopLeft > 0 && (
        <div className="fixed top-16 right-4 flex items-center gap-3 px-4 py-2 rounded-2xl bg-[#0e1726]/92 border border-sky-300/45 shadow-2xl">
          <svg width={52} height={52} viewBox="0 0 60 60" className="-rotate-90">
            <circle cx={30} cy={30} r={ringRadius} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth={4} />
            <circle
              cx={30} cy={30} r={ringRadius} fill="none" stroke="#ffe46b" strokeWidth={4}
              strokeLinecap="round" strokeDasharray={ringCirc} strokeDashoffset={ringOffset}
            />
          </svg>
          <div className="text-right">
            <div className="text-[10px] font-bold tracking-widest uppercase text-sky-200">Time Stop</div>
            <div className="text-lg font-black text-amber-300 tabular-nums">{`${timeStopLeft.toFixed(1)}s`}</div>
          </div>
        </div>
      )}

      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-wrap items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-stone-950/90 border border-amber-400/25 shadow-2xl max-w-[96vw]">
        <button type="button" onClick={() => controlsRef.current.triggerAttack('slash')} className="px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase bg-rose-900/65 hover:bg-rose-800/80 border border-amber-300/50 text-amber-100 transition cursor-pointer">
          Slash [Space]
        </button>
        <button type="button" onClick={() => controlsRef.current.triggerAttack('stasis')} className="px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase bg-yellow-500/25 hover:bg-yellow-500/40 border border-yellow-300/50 text-yellow-100 transition cursor-pointer">
          Stasis [E]
        </button>
        <button type="button" onClick={() => controlsRef.current.triggerAttack('rupture')} className="px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase bg-amber-500/30 hover:bg-amber-500/45 border border-amber-300/50 text-amber-100 transition cursor-pointer">
          Reverse [F]
        </button>
        <button type="button" onClick={() => controlsRef.current.triggerAttack('timestop_cast')} className="px-3.5 py-1.5 rounded-xl text-[11px] font-bold uppercase bg-gradient-to-r from-amber-300 to-sky-400 border border-amber-100 text-stone-950 transition cursor-pointer">
          Time Stop [L]
        </button>
        <div className="w-px h-5 bg-white/15 mx-1" />
        {[
          { label: '1x', val: 1.0 },
          { label: '0.25x', val: 0.25 },
          { label: 'Freeze', val: 0.0 }
        ].map((item) => (
          <button
            key={item.label} type="button"
            onClick={() => controlsRef.current.setTimeScale(item.val)}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
              timeScaleUI === item.val ? 'bg-amber-300 text-stone-950 border-amber-100' : 'bg-white/5 text-stone-300 border-white/10 hover:bg-white/10'
            }`}
          >
            {item.label}
          </button>
        ))}
        <div className="w-px h-5 bg-white/15 mx-1" />
        <button type="button" onClick={() => controlsRef.current.setGI(!giOn)} className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition cursor-pointer ${giOn ? 'bg-amber-400/25 border-amber-300/60 text-amber-100' : 'bg-white/5 border-white/10 text-stone-300'}`}>
          {giOn ? 'GI: ON' : 'GI: OFF'}
        </button>
        <button type="button" onClick={() => controlsRef.current.setWireframe(!wireframeOn)} className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition cursor-pointer ${wireframeOn ? 'bg-white/20 border-white/40 text-white' : 'bg-white/5 border-white/10 text-stone-300'}`}>
          {wireframeOn ? 'Wire: ON' : 'Wire: OFF'}
        </button>
        <button type="button" onClick={() => controlsRef.current.resetCamera()} className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-white/5 hover:bg-white/15 border border-white/10 text-stone-200 transition cursor-pointer">
          Reset Cam
        </button>
      </div>
    </div>
  );
}
