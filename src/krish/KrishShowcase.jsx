// @ts-nocheck
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createSoftGlowSprite } from './krishAssets';
import {
  createKrishMaterials,
  createKrishRig,
  createDragonCoil,
  makeSpring,
  stepSpring
} from './krishModel';
import { createKrishVfxSystem } from './krishVfx';

export default function KrishShowcase() {
  const mountRef = useRef(null);
  const [giOn, setGiOn] = useState(true);
  const [wireframeOn, setWireframeOn] = useState(false);
  const [combatLabel, setCombatLabel] = useState('Idle');
  const [moveState, setMoveState] = useState('Idle');

  const controlsRef = useRef({
    setGI: () => {},
    setWireframe: () => {},
    triggerAttack: () => {},
    resetCamera: () => {}
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1f1610);
    scene.fog = new THREE.FogExp2(0x281b12, 0.036);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0.45, 2.05, 5.8);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    const anisotropy = renderer.capabilities.getMaxAnisotropy();
    const mats = createKrishMaterials(anisotropy);
    const {
      dragonScaleMat,
      dragonFlameMat,
      fieryEdgeMat,
      skinMat,
      faceMat,
      stoneMat,
      goldTrimMat,
      allMaterials
    } = mats;

    // === LIGHTING ===
    const hemiLight = new THREE.HemisphereLight(0xffd29a, 0x2b1d14, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe4bd, 1.9);
    keyLight.position.set(4.5, 7.2, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -8;
    keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 8;
    keyLight.shadow.camera.bottom = -8;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfff4d6, 1.65);
    rimLight.position.set(-4.0, 4.5, -5.0);
    scene.add(rimLight);

    const dragonPointLight = new THREE.PointLight(0xfff1cc, 0, 15, 1.45);
    dragonPointLight.position.set(-0.35, 3.05, 1.15);
    scene.add(dragonPointLight);

    const bladePointLight = new THREE.PointLight(0xff7700, 3.8, 10, 1.6);
    bladePointLight.position.set(-0.9, 1.25, 1.5);
    scene.add(bladePointLight);

    // === TEMPLE RUINS GROUND & PILLARS ===
    const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), stoneMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    [[-4.2, -3.4], [4.2, -3.4], [-5.5, -0.6], [5.5, -0.6]].forEach(([px, pz]) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.6, 0.95), stoneMat);
      p.position.set(px, 2.3, pz);
      p.castShadow = true;
      p.receiveShadow = true;
      scene.add(p);
    });

    // Subtle Target Monolith so dragon head visually locks on & fires beam at a target
    const targetDummy = new THREE.Group();
    targetDummy.position.set(2.35, 0, 4.65);
    const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.68, 0.28, 12), stoneMat);
    tBase.position.y = 0.14; tBase.castShadow = true; tBase.receiveShadow = true;
    const tBody = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 1.9, 10), stoneMat);
    tBody.position.y = 1.2; tBody.castShadow = true; tBody.receiveShadow = true;
    const tRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.38, 0.04, 10, 28),
      goldTrimMat
    );
    tRing.position.y = 1.45;
    tRing.rotation.x = Math.PI / 2;
    const tCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffaa28, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const tCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), tCoreMat);
    tCore.position.y = 1.45;
    targetDummy.add(tBase, tBody, tRing, tCore);
    scene.add(targetDummy);

    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 1.8),
      new THREE.MeshBasicMaterial({
        map: createSoftGlowSprite('rgba(0,0,0,0.68)', 'rgba(0,0,0,0.28)', 'rgba(0,0,0,0)'),
        transparent: true,
        depthWrite: false
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.01;
    scene.add(contactShadow);

    // === RIG, DRAGON & VFX ===
    const rig = createKrishRig(mats);
    const {
      dragonBoy, rightLeg, leftLeg, torso, flapGroup, head, hairLocks,
      rightArm, leftArm, rightWrist, katana, katanaBaseMarker, katanaTipMarker,
      katanaBaseRot, rightArmBaseRot, leftArmBaseRot
    } = rig;
    scene.add(dragonBoy);

    const dragon = createDragonCoil(mats, dragonBoy);
    const {
      dragonCoil, dragonVeinMat, dHead, dJaw, mouthSocket, whiskerPivots,
      dHeadBasePos, dHeadBaseQuat, dJawBaseRotX
    } = dragon;

    const vfx = createKrishVfxSystem(scene, dragonBoy, stoneMat, height);

    // Floating golden embers
    const emberCount = 120;
    const ePos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      ePos[i * 3] = (Math.random() - 0.5) * 9;
      ePos[i * 3 + 1] = Math.random() * 5.2;
      ePos[i * 3 + 2] = (Math.random() - 0.5) * 9;
    }
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
    const embers = new THREE.Points(
      eGeo,
      new THREE.PointsMaterial({
        map: createSoftGlowSprite('rgba(255,245,180,1)', 'rgba(255,140,20,0.8)', 'rgba(0,0,0,0)'),
        size: 0.14, transparent: true, opacity: 0.85,
        blending: THREE.AdditiveBlending, depthWrite: false
      })
    );
    scene.add(embers);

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

    let giEnabled = true;
    let combatState = 'idle';
    let attackTimer = 0;
    let hitStopTimer = 0;
    let impactTriggered = false;
    let impact2Triggered = false;
    let trauma = 0;
    let shakeVertBias = 1.0;
    let charVelX = 0;
    let charVelZ = 0;
    let charFriction = 8.0;
    let jumpY = 0;
    let jumpVy = 0;
    let summonScale = 0;
    let summonFlash = 0;
    let eCamBlend = 0;
    let impactPulseTimer = 0;
    let impactDebrisTimer = 0;
    let isDragging = false;
    let prev = { x: 0, y: 0 };
    let targetRot = { x: 0.12, y: 0.08 };
    let currentRot = { x: 0.12, y: 0.08 };
    let targetZoom = 5.8;
    let currentZoom = 5.8;
    const keys = {};
    const camFollow = new THREE.Vector3(0, 1.55, 0);
    const _fwd = new THREE.Vector3();
    const _right = new THREE.Vector3();
    const _tmpA = new THREE.Vector3();
    const _tmpB = new THREE.Vector3();
    const _tmpC = new THREE.Vector3();
    const _beamDir = new THREE.Vector3();
    const _orbitCamPos = new THREE.Vector3();
    const _cinCamPos = new THREE.Vector3();
    const _cinLook = new THREE.Vector3();
    const _aimObj = new THREE.Object3D();
    const _aimQuat = new THREE.Quaternion();
    const _parentQuat = new THREE.Quaternion();
    let walkPhase = 0;
    let lastMoving = false;

    const addTrauma = (amt, vBias = 1.0) => {
      trauma = Math.min(1.0, Math.max(trauma, amt));
      shakeVertBias = vBias;
    };

    const labels = {
      idle: 'Idle',
      slash: 'Dragon Slash [Space]',
      spike: 'Dragon Spike [E]',
      claw: 'Dragon Claw [F]',
      breath: 'Rage Breath [L] (Target Lock)'
    };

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

    const triggerAttack = (type) => {
      if (combatState !== 'idle') return;
      combatState = type;
      attackTimer = 0;
      hitStopTimer = 0;
      impactTriggered = false;
      impact2Triggered = false;
      charVelX = 0;
      charVelZ = 0;
      jumpY = 0;
      jumpVy = 0;
      resetRigSprings();
      setCombatLabel(labels[type]);

      if (type === 'slash') {
        vfx.slashBaseHist.length = 0;
        vfx.slashTipHist.length = 0;
        vfx.slashRibbon.mesh.visible = false;
      } else if (type === 'claw') {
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
      } else if (type === 'breath') {
        dragonCoil.visible = true;
        dragonCoil.scale.setScalar(0.001);
        dragonCoil.position.set(0, -1.2, 0);
        dHead.position.copy(dHeadBasePos);
        dHead.quaternion.copy(dHeadBaseQuat);
        summonFlash = 0.72;
        impactPulseTimer = 0;
        impactDebrisTimer = 0;
        vfx.spawnShockwave(dragonBoy.position.x, dragonBoy.position.z, 0xffe8aa, 0.45, 9.5, 1.8, 0.85);
        for (let i = 0; i < 32; i++) {
          const a = Math.random() * Math.PI * 2;
          const r = 0.6 + Math.random() * 1.6;
          vfx.emitParticle({
            x: dragonBoy.position.x + Math.cos(a) * r,
            y: 0.1 + Math.random() * 0.4,
            z: dragonBoy.position.z + Math.sin(a) * r,
            vx: Math.cos(a) * 1.2, vy: 3.5 + Math.random() * 4.5, vz: Math.sin(a) * 1.2,
            drag: 0.8, life: 0.7 + Math.random() * 0.45, size0: 0.24, size1: 0.03,
            r: 1.0, g: 0.9, b: 0.56
          });
        }
      }
    };

    controlsRef.current = {
      setGI: (v) => { giEnabled = v; setGiOn(v); },
      setWireframe: (v) => {
        allMaterials.forEach((m) => { m.wireframe = v; });
        setWireframeOn(v);
      },
      triggerAttack,
      resetCamera: () => {
        targetRot = { x: 0.12, y: 0.08 };
        targetZoom = 5.8;
        eCamBlend = 0;
        dragonBoy.position.set(0, 0, 0);
        dragonBoy.rotation.y = 0;
        jumpY = 0; jumpVy = 0;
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
    const onWheel = (e) => { targetZoom = Math.max(2.6, Math.min(11.5, targetZoom + e.deltaY * 0.005)); };
    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (e.repeat) return;
      if (k === ' ') { e.preventDefault(); triggerAttack('slash'); }
      else if (k === 'e' || k === '2') triggerAttack('spike');
      else if (k === 'f') triggerAttack('claw');
      else if (k === 'l') triggerAttack('breath');
    };
    const onKeyUp = (e) => { keys[e.key.toLowerCase()] = false; };
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      vfx.setScaleHeight(h);
    };

    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let frameId = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const rawDt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const inHitStop = hitStopTimer > 0;
      if (inHitStop) hitStopTimer = Math.max(0, hitStopTimer - rawDt);
      const dt = inHitStop ? 0 : rawDt;
      trauma = Math.max(0, trauma - rawDt * 1.48);

      let inF = 0, inR = 0;
      if (combatState === 'idle') {
        if (keys['w'] || keys['arrowup']) inF += 1;
        if (keys['s'] || keys['arrowdown']) inF -= 1;
        if (keys['a'] || keys['arrowleft']) inR -= 1;
        if (keys['d'] || keys['arrowright']) inR += 1;
      }
      const isMoving = inF !== 0 || inR !== 0;
      if (isMoving !== lastMoving) { lastMoving = isMoving; setMoveState(isMoving ? 'Moving' : 'Idle'); }

      const fwdX = Math.sin(dragonBoy.rotation.y);
      const fwdZ = Math.cos(dragonBoy.rotation.y);
      let hairWindTarget = 0;
      let sashWindTarget = 0;

      if (dt > 0) {
        vfx.tickShaders(dt, dragonVeinMat);
        tCore.rotation.y += dt * 1.5;
        tCore.rotation.x += dt * 0.9;
        tCoreMat.opacity = 0.45 + Math.sin(t * 3.0) * 0.15;

        if (Math.abs(charVelX) > 0.01 || Math.abs(charVelZ) > 0.01) {
          dragonBoy.position.x += charVelX * dt;
          dragonBoy.position.z += charVelZ * dt;
          const damp = Math.exp(-charFriction * dt);
          charVelX *= damp; charVelZ *= damp;
          const distA = Math.hypot(dragonBoy.position.x, dragonBoy.position.z);
          if (distA > 4.1) { dragonBoy.position.x = (dragonBoy.position.x / distA) * 4.1; dragonBoy.position.z = (dragonBoy.position.z / distA) * 4.1; }
        }

        if (isMoving) {
          camera.getWorldDirection(_fwd); _fwd.y = 0;
          if (_fwd.lengthSq() > 1e-5) _fwd.normalize();
          _right.crossVectors(_fwd, THREE.Object3D.DEFAULT_UP).normalize();
          let dx = _fwd.x * inF + _right.x * inR;
          let dz = _fwd.z * inF + _right.z * inR;
          const len = Math.hypot(dx, dz) || 1;
          dx /= len; dz /= len;
          dragonBoy.position.x += dx * 3.2 * dt;
          dragonBoy.position.z += dz * 3.2 * dt;
          const dist = Math.hypot(dragonBoy.position.x, dragonBoy.position.z);
          if (dist > 4.1) { dragonBoy.position.x = (dragonBoy.position.x / dist) * 4.1; dragonBoy.position.z = (dragonBoy.position.z / dist) * 4.1; }
          const targetYaw = Math.atan2(dx, dz);
          let diff = targetYaw - dragonBoy.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          dragonBoy.rotation.y += diff * Math.min(1, dt * 10);

          walkPhase += dt * 8.5;
          const sw = Math.sin(walkPhase);
          leftLeg.rotation.x = sw * 0.55; rightLeg.rotation.x = -sw * 0.55;
          leftArm.rotation.x = -0.32 - sw * 0.35; rightArm.rotation.x = -0.62 + sw * 0.25;
          rightArm.rotation.y = THREE.MathUtils.lerp(rightArm.rotation.y, rightArmBaseRot.y, 0.14);
          rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, rightArmBaseRot.z, 0.14);
          leftArm.rotation.y = THREE.MathUtils.lerp(leftArm.rotation.y, leftArmBaseRot.y, 0.14);
          leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, leftArmBaseRot.z, 0.14);
          rightWrist.rotation.set(0, 0, 0);
          katana.rotation.copy(katanaBaseRot);
          torso.position.y = 0.78 + Math.abs(Math.cos(walkPhase)) * 0.045;
          torso.rotation.y = THREE.MathUtils.lerp(torso.rotation.y, 0, 0.14);
          torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, 0, 0.14);
          flapGroup.rotation.z = sw * 0.09;
        } else if (combatState === 'idle') {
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

        // === COMBAT STATE MACHINE ===
        if (combatState === 'slash') {
          attackTimer += dt;
          if (attackTimer < 0.05) {
            const ep = 1 - Math.pow(1 - attackTimer / 0.05, 2.2);
            torso.position.y = THREE.MathUtils.lerp(0.78, 0.65, ep);
            rightLeg.rotation.x = THREE.MathUtils.lerp(0, -0.34, ep);
            leftLeg.rotation.x = THREE.MathUtils.lerp(0, 0.28, ep);
            torso.rotation.y = THREE.MathUtils.lerp(0, -0.92, ep);
            torso.rotation.x = THREE.MathUtils.lerp(0, 0.12, ep);
            rightArm.rotation.set(THREE.MathUtils.lerp(rightArmBaseRot.x, -0.35, ep), THREE.MathUtils.lerp(rightArmBaseRot.y, -1.18, ep), THREE.MathUtils.lerp(rightArmBaseRot.z, -0.45, ep));
            leftArm.rotation.set(THREE.MathUtils.lerp(leftArmBaseRot.x, -0.58, ep), THREE.MathUtils.lerp(leftArmBaseRot.y, 0.55, ep), THREE.MathUtils.lerp(leftArmBaseRot.z, -0.32, ep));
            rightWrist.rotation.set(THREE.MathUtils.lerp(0, -0.25, ep), THREE.MathUtils.lerp(0, -0.42, ep), 0);
            katana.rotation.set(THREE.MathUtils.lerp(katanaBaseRot.x, -0.15, ep), THREE.MathUtils.lerp(katanaBaseRot.y, -0.3, ep), THREE.MathUtils.lerp(katanaBaseRot.z, -0.2, ep));
          } else if (attackTimer < 0.13) {
            const st = attackTimer - 0.05;
            if (!impact2Triggered) {
              impact2Triggered = true;
              charVelX = fwdX * 11.2; charVelZ = fwdZ * 11.2; charFriction = 7.8;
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
          } else if (attackTimer < 0.30) {
            if (!impactTriggered) {
              impactTriggered = true; hitStopTimer = 0.045;
              addTrauma(0.75, 0.9);
              vfx.spawnShockwave(dragonBoy.position.x + fwdX * 1.25, dragonBoy.position.z + fwdZ * 1.25, 0xffaa28, 0.45, 11.5, 2.8, 0.9);
              vfx.showDecal(vfx.scorchDecal, dragonBoy.position.x + fwdX * 1.15, dragonBoy.position.z + fwdZ * 1.15, dragonBoy.rotation.y, 2.4, 0.92, 1.0);
              if (vfx.slashBaseHist.length < 4) {
                vfx.slashBaseHist.length = 0; vfx.slashTipHist.length = 0;
                for (let i = 0; i <= 14; i++) {
                  const u = i / 14, a = dragonBoy.rotation.y + (-1.92 + u * 3.84);
                  vfx.slashBaseHist.push(new THREE.Vector3(dragonBoy.position.x + Math.sin(a) * 0.95, 1.15, dragonBoy.position.z + Math.cos(a) * 0.95));
                  vfx.slashTipHist.push(new THREE.Vector3(dragonBoy.position.x + Math.sin(a) * 2.55, 1.24 + (u - 0.5) * 0.25, dragonBoy.position.z + Math.cos(a) * 2.55));
                }
                vfx.updateRibbonFromCurves(vfx.slashRibbon, vfx.slashBaseHist, vfx.slashTipHist, 1.0);
              }
              vfx.crescentWave.position.set(dragonBoy.position.x + fwdX * 1.45, 1.18, dragonBoy.position.z + fwdZ * 1.45);
              vfx.crescentWave.rotation.set(0, dragonBoy.rotation.y, 0.14);
              vfx.crescentWave.scale.setScalar(0.95);
              vfx.crescentWave.visible = true;
              vfx.waveMat.uniforms.uOpacity.value = 1.0; vfx.waveMat.uniforms.uHeadFade.value = 0.0;
              vfx.waveState.active = true; vfx.waveState.vx = fwdX * 18.5; vfx.waveState.vz = fwdZ * 18.5; vfx.waveState.age = 0;
              for (let i = 0; i < 32; i++) {
                const a = dragonBoy.rotation.y + (Math.random() - 0.5) * 2.2, s = 4.5 + Math.random() * 6.5;
                vfx.emitParticle({
                  x: dragonBoy.position.x + fwdX * 1.4, y: 1.15 + (Math.random() - 0.5) * 0.4, z: dragonBoy.position.z + fwdZ * 1.4,
                  vx: Math.sin(a) * s, vy: 1.2 + Math.random() * 3.8, vz: Math.cos(a) * s,
                  gravity: 6.5, drag: 1.6, life: 0.34 + Math.random() * 0.2, size0: 0.22, size1: 0.03,
                  r: 1.0, g: 0.72 + Math.random() * 0.25, b: 0.18
                });
              }
              resetRigSprings();
            }
            const fp = Math.min(1, (attackTimer - 0.13) / 0.17);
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
            combatState = 'idle'; setCombatLabel('Idle');
          }
        } else if (combatState === 'spike') {
          attackTimer += dt;
          if (attackTimer < 0.2) {
            const p = attackTimer / 0.2;
            torso.position.y = THREE.MathUtils.lerp(0.78, 0.5, p);
            torso.rotation.x = THREE.MathUtils.lerp(0, 0.36, p);
            rightLeg.rotation.x = THREE.MathUtils.lerp(0, -0.58, p);
            leftLeg.rotation.x = THREE.MathUtils.lerp(0, -0.58, p);
            rightArm.rotation.set(THREE.MathUtils.lerp(rightArmBaseRot.x, -0.3, p), THREE.MathUtils.lerp(rightArmBaseRot.y, -0.25, p), THREE.MathUtils.lerp(rightArmBaseRot.z, -0.2, p));
            leftArm.rotation.set(THREE.MathUtils.lerp(leftArmBaseRot.x, -0.45, p), THREE.MathUtils.lerp(leftArmBaseRot.y, 0.35, p), THREE.MathUtils.lerp(leftArmBaseRot.z, 0.25, p));
          } else if (attackTimer < 0.55) {
            if (!impact2Triggered) { impact2Triggered = true; jumpVy = 4.45; charVelX = fwdX * 2.1; charVelZ = fwdZ * 2.1; charFriction = 2.0; }
            jumpVy -= 9.81 * dt; jumpY = Math.max(0, jumpY + jumpVy * dt); dragonBoy.position.y = jumpY;
            const p = Math.min(1, (attackTimer - 0.2) / 0.24);
            torso.position.y = THREE.MathUtils.lerp(0.5, 0.8, p); torso.rotation.x = THREE.MathUtils.lerp(0.36, -0.22, p);
            rightLeg.rotation.x = THREE.MathUtils.lerp(-0.58, 0.42, p); leftLeg.rotation.x = THREE.MathUtils.lerp(-0.58, -0.35, p);
            rightArm.rotation.set(THREE.MathUtils.lerp(-0.3, -2.52, p), THREE.MathUtils.lerp(-0.25, 0.14, p), THREE.MathUtils.lerp(-0.2, -0.34, p));
            leftArm.rotation.set(THREE.MathUtils.lerp(-0.45, -2.42, p), THREE.MathUtils.lerp(0.35, -0.22, p), THREE.MathUtils.lerp(0.25, 0.46, p));
            katana.rotation.set(THREE.MathUtils.lerp(katanaBaseRot.x, -0.58, p), 0, THREE.MathUtils.lerp(katanaBaseRot.z, -0.1, p));
          } else if (attackTimer < 0.68) {
            const p = (attackTimer - 0.55) / 0.13;
            jumpVy -= 42.0 * dt; jumpY = Math.max(0, jumpY + jumpVy * dt);
            dragonBoy.position.y = THREE.MathUtils.lerp(jumpY, 0, Math.pow(p, 1.8));
            torso.position.y = THREE.MathUtils.lerp(0.8, 0.58, p); torso.rotation.x = THREE.MathUtils.lerp(-0.22, 0.48, p);
            rightArm.rotation.set(THREE.MathUtils.lerp(-2.52, -0.28, p), 0.1, THREE.MathUtils.lerp(-0.34, 0.05, p));
            leftArm.rotation.set(THREE.MathUtils.lerp(-2.42, -0.35, p), -0.12, THREE.MathUtils.lerp(0.46, 0.15, p));
            katana.rotation.set(THREE.MathUtils.lerp(-0.58, 0.62, p), 0, 0);
          } else if (attackTimer < 1.25) {
            if (!impactTriggered) {
              impactTriggered = true; hitStopTimer = 0.09; jumpY = 0; jumpVy = 0; dragonBoy.position.y = 0;
              addTrauma(0.95, 2.25);
              const slamX = dragonBoy.position.x + fwdX * 0.95, slamZ = dragonBoy.position.z + fwdZ * 0.95;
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
              resetRigSprings();
            }
            const rp = Math.min(1, (attackTimer - 0.77) / 0.48), ease = rp * rp * (3 - 2 * rp);
            torso.position.y = THREE.MathUtils.lerp(0.58, 0.78, ease);
            torso.rotation.x = THREE.MathUtils.lerp(0.48, 0, ease);
            rightLeg.rotation.x = THREE.MathUtils.lerp(-0.58, 0, ease);
            leftLeg.rotation.x = THREE.MathUtils.lerp(-0.58, 0, ease);
            rightArm.rotation.set(THREE.MathUtils.lerp(-0.28, rightArmBaseRot.x, ease), THREE.MathUtils.lerp(0.1, rightArmBaseRot.y, ease), THREE.MathUtils.lerp(0.05, rightArmBaseRot.z, ease));
            leftArm.rotation.set(THREE.MathUtils.lerp(-0.35, leftArmBaseRot.x, ease), THREE.MathUtils.lerp(-0.12, leftArmBaseRot.y, ease), THREE.MathUtils.lerp(0.15, leftArmBaseRot.z, ease));
            katana.rotation.set(THREE.MathUtils.lerp(0.62, katanaBaseRot.x, ease), THREE.MathUtils.lerp(0, katanaBaseRot.y, ease), THREE.MathUtils.lerp(0, katanaBaseRot.z, ease));
          } else {
            dragonBoy.position.y = 0; combatState = 'idle'; setCombatLabel('Idle');
          }
        } else if (combatState === 'claw') {
          attackTimer += dt;
          if (attackTimer < 0.25) {
            const p = attackTimer / 0.25;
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
          } else if (attackTimer < 0.45) {
            const u = (attackTimer - 0.25) / 0.2, easeIn = Math.pow(u, 2.3);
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
          } else if (attackTimer < 1.0) {
            if (!impactTriggered) {
              impactTriggered = true; hitStopTimer = 0.08; addTrauma(0.86, 1.25);
              charVelX = -fwdX * 4.4; charVelZ = -fwdZ * 4.4; charFriction = 6.5;
              const ix = dragonBoy.position.x + fwdX * 1.98, iz = dragonBoy.position.z + fwdZ * 1.98;
              vfx.triggerXFlash(ix, 1.22, iz, dragonBoy.rotation.y);
              vfx.showDecal(vfx.gougeDecal, ix, iz, dragonBoy.rotation.y, 3.0, 0.96, 1.0);
              vfx.spawnShockwave(ix, iz, 0xff9b18, 0.4, 9.5, 2.0, 0.95);
              vfx.spawnDebris(ix, iz, 18, 5.2, fwdX, fwdZ, 2.4);
              resetRigSprings();
            }
            const bp = Math.min(1, (attackTimer - 0.53) / 0.47);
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
            combatState = 'idle'; setCombatLabel('Idle');
          }
        } else if (combatState === 'breath') {
          attackTimer += dt;
          // Target lock onto the temple monolith (so dragon head visibly turns toward target before firing beam)
          const tx = targetDummy.position.x;
          const ty = 1.42;
          const tz = targetDummy.position.z;

          if (attackTimer < 0.6) {
            const p = attackTimer / 0.6, easeOut = 1 - Math.pow(1 - p, 2.5);
            summonScale = Math.max(0.001, easeOut);
            dragonCoil.position.set(0, THREE.MathUtils.lerp(-1.25, 0, easeOut), THREE.MathUtils.lerp(-0.35, 0, easeOut));
            dHead.position.copy(dHeadBasePos);
            dHead.quaternion.copy(dHeadBaseQuat);
            dJaw.rotation.x = THREE.MathUtils.lerp(dJawBaseRotX, 0.35, easeOut);
            vfx.beamGroup.visible = false; vfx.muzzleFlareGroup.visible = false;
            vfx.inwardStreaks.visible = false; vfx.impactDome.visible = false; vfx.impactPointLight.intensity = 0;
            torso.position.y = THREE.MathUtils.lerp(torso.position.y, 0.72, 0.14);
            addTrauma(0.16 * (1 - p * 0.4), 1.0);
          } else if (attackTimer < 1.15) {
            // Dragon head smoothly moves toward the target & opens jaws wide while charging
            const p = (attackTimer - 0.6) / 0.55;
            summonScale = 1.0;
            dragonCoil.position.set(0, Math.sin(t * 2.2) * 0.05, 0);
            _tmpC.set(tx - dragonBoy.position.x, ty - 2.6, tz - dragonBoy.position.z);
            if (_tmpC.lengthSq() > 0.01) _tmpC.normalize();
            dHead.position.set(
              dHeadBasePos.x + _tmpC.x * 0.32 * p,
              dHeadBasePos.y + 0.14 * p,
              dHeadBasePos.z + _tmpC.z * 0.24 * p
            );
            dJaw.rotation.x = THREE.MathUtils.lerp(0.35, 0.9, p);

            dragonBoy.updateMatrixWorld(true);
            dHead.getWorldPosition(_tmpA);
            _tmpB.set(tx, ty, tz);
            _aimObj.position.copy(_tmpA); _aimObj.lookAt(_tmpB);
            dHead.getWorldQuaternion(_aimQuat);
            _aimQuat.slerp(_aimObj.quaternion, Math.min(1, dt * 10));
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
          } else if (attackTimer < 2.45) {
            const bp = attackTimer - 1.15, expand = Math.min(1, bp / 0.09);
            summonScale = 1.0;
            dJaw.rotation.x = 0.88 + Math.sin(t * 32) * 0.035;
            vfx.inwardStreaks.visible = false;

            _tmpB.set(tx, ty, tz);
            dragonBoy.updateMatrixWorld(true);
            dHead.getWorldPosition(_tmpA);
            _aimObj.position.copy(_tmpA); _aimObj.lookAt(_tmpB);
            dHead.getWorldQuaternion(_aimQuat);
            _aimQuat.slerp(_aimObj.quaternion, Math.min(1, dt * 14));
            dHead.parent.getWorldQuaternion(_parentQuat);
            dHead.quaternion.copy(_parentQuat).invert().multiply(_aimQuat);

            dragonBoy.updateMatrixWorld(true);
            mouthSocket.getWorldPosition(_tmpA);
            const fullLen = _tmpA.distanceTo(_tmpB);
            vfx.beamGroup.position.copy(_tmpA); vfx.beamGroup.lookAt(_tmpB);
            vfx.beamGroup.scale.set(1.0 + Math.sin(t * 44) * 0.04, 1.0 + Math.cos(t * 38) * 0.04, Math.max(0.05, fullLen * expand));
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
              vfx.impactDome.position.set(tx, 0.25, tz);
              vfx.impactDome.scale.setScalar(1.0 + Math.sin(t * 30) * 0.12);
              vfx.impactDomeMat.uniforms.uOpacity.value = 0.84;
              vfx.impactDome.visible = true;
              vfx.impactPointLight.position.set(tx, 1.4, tz);
              vfx.impactPointLight.intensity = (4.0 + Math.sin(t * 34) * 1.2) * (giEnabled ? 1.0 : 0.2);

              if (!impactTriggered) {
                impactTriggered = true;
                vfx.spawnShockwave(tx, tz, 0xffa838, 0.45, 11.5, 1.7, 0.92);
                vfx.showDecal(vfx.craterDecal, tx, tz, dragonBoy.rotation.y, 3.2, 0.96, 1.22);
                vfx.spawnDebris(tx, tz, 18, 5.4, -fwdX, -fwdZ, 0.85);
              }
              vfx.craterDecal.life = Math.max(vfx.craterDecal.life, 2.6);
              impactPulseTimer += dt;
              if (impactPulseTimer >= 0.32) { impactPulseTimer = 0; vfx.spawnShockwave(tx, tz, 0xff9a24, 0.38, 9.8, 1.9, 0.74); }
              impactDebrisTimer += dt;
              if (impactDebrisTimer >= 0.42) { impactDebrisTimer = 0; vfx.spawnDebris(tx, tz, 6, 4.6, -fwdX, -fwdZ, 0.65); }
              if (Math.random() < 0.85) {
                vfx.emitSmoke({
                  x: tx + (Math.random() - 0.5) * 1.3, y: 0.45, z: tz + (Math.random() - 0.5) * 1.3,
                  vx: (Math.random() - 0.5) * 2.6, vy: 1.5 + Math.random() * 2.2, vz: (Math.random() - 0.5) * 2.6,
                  size0: 0.8, size1: 2.35, r: 0.34, g: 0.26, b: 0.2, alpha0: 0.45, life: 1.2
                });
              }
            }
            torso.position.y = 0.6; torso.rotation.x = 0.3;
            rightLeg.rotation.x = -0.46; leftLeg.rotation.x = 0.52;
            rightArm.rotation.set(-0.92, -0.25, 0.35); leftArm.rotation.set(-0.75, 0.42, -0.35);
            hairWindTarget = -0.58 + Math.sin(t * 28) * 0.14;
            sashWindTarget = -0.72 + Math.cos(t * 24) * 0.18;
            trauma = Math.max(trauma, 0.42 + Math.sin(t * 16) * 0.08);
          } else if (attackTimer < 3.05) {
            const rp = (attackTimer - 2.45) / 0.6, remain = Math.max(0, 1 - rp), beamShrink = Math.max(0, 1 - rp * 2.5);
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
            vfx.impactPointLight.intensity = 3.8 * beamShrink * (giEnabled ? 1.0 : 0.2);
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
            summonScale = 0; dragonCoil.scale.setScalar(0); dragonCoil.position.set(0, 0, 0); dragonCoil.visible = false;
            dHead.position.copy(dHeadBasePos); dHead.quaternion.copy(dHeadBaseQuat); dJaw.rotation.x = dJawBaseRotX;
            vfx.resetActiveEffects(); dragonPointLight.intensity = 0;
            combatState = 'idle'; setCombatLabel('Idle');
          }
          if (dragonCoil.visible) dragonCoil.scale.setScalar(Math.max(0.001, summonScale));
        } else {
          summonScale = 0; dragonCoil.scale.setScalar(0); dragonCoil.visible = false;
          vfx.beamGroup.visible = false; vfx.muzzleFlareGroup.visible = false;
          vfx.inwardStreaks.visible = false; vfx.impactDome.visible = false;
          vfx.impactPointLight.intensity = 0; dragonPointLight.intensity = 0;
        }

        const hWind = stepSpring(hairWindSpring, hairWindTarget, 140, 12, dt);
        const sWind = stepSpring(sashWindSpring, sashWindTarget, 110, 10, dt);
        for (const hl of hairLocks) hl.mesh.rotation.x = hl.baseRotX + hWind * 0.55;
        flapGroup.rotation.x = sWind * 0.68;

        const wRoar = combatState === 'breath' && attackTimer >= 0.6 && attackTimer < 2.45 ? 1.0 : 0.0;
        whiskerPivots.forEach((wp, idx) => {
          const side = idx === 0 ? -1 : 1;
          wp.rotation.x = stepSpring(whiskerPitchSprings[idx], Math.sin(t * 2.6 + idx * 0.8) * 0.06 - wRoar * (0.28 + Math.sin(t * 24 + idx) * 0.08), 90, 8, dt);
          wp.rotation.y = stepSpring(whiskerYawSprings[idx], side * (Math.cos(t * 2.2 + idx * 0.6) * 0.05 + wRoar * 0.24), 90, 8, dt);
        });

        vfx.stepPools(dt);

        const ea = eGeo.attributes.position.array;
        for (let i = 1; i < ea.length; i += 3) { ea[i] += dt * 0.48; if (ea[i] > 5.2) ea[i] = 0.08; }
        eGeo.attributes.position.needsUpdate = true;
      }

      // Camera & cinematic blend during Rage Breath
      const eCamTarget = combatState === 'breath' ? (attackTimer < 0.6 ? 0.85 : attackTimer < 2.45 ? 1.0 : 0.0) : 0.0;
      const eCamSpeed = combatState === 'breath' && attackTimer < 2.45 ? 5.2 : 4.2;
      eCamBlend = THREE.MathUtils.lerp(eCamBlend, eCamTarget, 1 - Math.exp(-eCamSpeed * rawDt));
      if (eCamBlend < 0.001 && eCamTarget === 0) eCamBlend = 0;
      const smoothE = eCamBlend * eCamBlend * (3 - 2 * eCamBlend);

      currentRot.x += (targetRot.x - currentRot.x) * 0.1;
      currentRot.y += (targetRot.y - currentRot.y) * 0.1;
      currentZoom += (targetZoom - currentZoom) * 0.1;
      camFollow.x = THREE.MathUtils.lerp(camFollow.x, dragonBoy.position.x, 0.12);
      camFollow.z = THREE.MathUtils.lerp(camFollow.z, dragonBoy.position.z, 0.12);

      _orbitCamPos.set(
        camFollow.x + Math.sin(currentRot.y) * Math.cos(currentRot.x) * currentZoom,
        Math.max(0.6, Math.sin(currentRot.x) * currentZoom + 1.65),
        camFollow.z + Math.cos(currentRot.y) * Math.cos(currentRot.x) * currentZoom
      );

      _cinCamPos.set(dragonBoy.position.x + 8.6, 3.0, dragonBoy.position.z + 3.2);
      _cinLook.set((dragonBoy.position.x + targetDummy.position.x) * 0.5, 1.95, (dragonBoy.position.z + targetDummy.position.z) * 0.5);

      const shakePow = trauma * trauma;
      camera.position.lerpVectors(_orbitCamPos, _cinCamPos, smoothE);
      camera.position.x += shakePow * 0.34 * (Math.sin(t * 72) * 0.65 + (Math.random() - 0.5) * 0.7);
      camera.position.y = Math.max(0.6, camera.position.y + shakePow * 0.34 * shakeVertBias * (Math.cos(t * 86) * 0.65 + (Math.random() - 0.5) * 0.7));
      _tmpC.lerpVectors(camFollow, _cinLook, smoothE);
      camera.lookAt(_tmpC);

      head.rotation.x = Math.sin(t * 2.0 - 0.5) * 0.028;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.8);
      summonFlash = Math.max(0, summonFlash - rawDt * 2.4);
      dragonScaleMat.emissiveIntensity = 0.16 + pulse * 0.08 + summonFlash * 0.16;
      dragonFlameMat.emissiveIntensity = 0.28 + pulse * 0.1 + summonFlash * 0.16;
      dragonVeinMat.uniforms.uBoost.value = 0.26 + pulse * 0.12 + summonFlash * 0.22;
      fieryEdgeMat.opacity = 0.8 + pulse * 0.18 + (combatState === 'slash' && attackTimer < 0.12 ? 0.3 : 0);
      skinMat.emissiveIntensity = 1.15 + pulse * 0.5;
      faceMat.emissiveIntensity = 0.72 + pulse * 0.2;

      const giMult = giEnabled ? 1.0 : 0.15;
      dragonPointLight.position.set(dragonBoy.position.x - 0.32, 3.08, dragonBoy.position.z + 1.12);
      bladePointLight.position.set(dragonBoy.position.x - 0.9, 1.25 + dragonBoy.position.y, dragonBoy.position.z + 1.5);
      dragonPointLight.intensity = dragonCoil.visible ? (2.75 + Math.sin(t * 26) * 0.65 + summonFlash * 2.2) * Math.max(0, summonScale) * giMult : 0;
      bladePointLight.intensity = (3.6 + pulse * 0.8 + (combatState === 'slash' && attackTimer < 0.22 ? 3.2 : 0)) * giMult;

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
      if (dom.parentNode) dom.parentNode.removeChild(dom);
      renderer.dispose();
    };
  }, []);

  return (
    <div className="relative w-full h-screen overflow-hidden select-none bg-[#17110d] text-amber-50">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing touch-none" />
      <div className="fixed top-4 left-4 px-4 py-2.5 rounded-xl bg-[#140e0a]/90 border border-amber-400/35 shadow-lg">
        <div className="text-xs font-bold tracking-[0.2em] uppercase text-amber-300">
          Krish — Heart of Dragon
        </div>
        <div className="text-[10px] text-amber-100/75 mt-0.5">
          {combatLabel} · {moveState} · 700 HP · WASD Move · [Space] Slash · [E] Spike · [F] Claw · [L] Rage Breath
        </div>
      </div>
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-[#140e0a]/92 border border-amber-500/30 shadow-2xl">
        <button
          type="button"
          onClick={() => controlsRef.current.triggerAttack('slash')}
          className="px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/50 text-amber-200 transition"
        >
          Slash [Space]
        </button>
        <button
          type="button"
          onClick={() => controlsRef.current.triggerAttack('spike')}
          className="px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase bg-yellow-500/20 hover:bg-yellow-500/35 border border-yellow-400/50 text-yellow-200 transition"
        >
          Spike [E]
        </button>
        <button
          type="button"
          onClick={() => controlsRef.current.triggerAttack('claw')}
          className="px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase bg-orange-500/25 hover:bg-orange-500/40 border border-orange-400/50 text-orange-200 transition"
        >
          Claw [F]
        </button>
        <button
          type="button"
          onClick={() => controlsRef.current.triggerAttack('breath')}
          className="px-3.5 py-1.5 rounded-xl text-[11px] font-bold uppercase bg-gradient-to-r from-amber-500 to-orange-600 border border-amber-300 text-stone-950 transition"
        >
          Rage Breath [L]
        </button>
        <button
          type="button"
          onClick={() => controlsRef.current.setGI(!giOn)}
          className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition ${
            giOn ? 'bg-amber-500/25 border-amber-400/60 text-amber-200' : 'bg-white/5 border-white/10 text-stone-300'
          }`}
        >
          {giOn ? 'GI Bounce: ON' : 'GI Bounce: OFF'}
        </button>
        <button
          type="button"
          onClick={() => controlsRef.current.setWireframe(!wireframeOn)}
          className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition ${
            wireframeOn ? 'bg-white/20 border-white/40 text-white' : 'bg-white/5 border-white/10 text-stone-300'
          }`}
        >
          {wireframeOn ? 'Wireframe: ON' : 'Wireframe: OFF'}
        </button>
        <button
          type="button"
          onClick={() => controlsRef.current.resetCamera()}
          className="px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-white/5 hover:bg-white/15 border border-white/10 text-stone-200 transition"
        >
          Reset Cam
        </button>
      </div>
    </div>
  );
}
