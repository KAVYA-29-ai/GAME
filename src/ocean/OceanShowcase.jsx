// @ts-nocheck
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  createUnderwaterEnvMap,
  createOceanFloorMaps,
  createOceanMaterials,
  createOceanRig,
  createOceanVfx,
  createSoftGlowSprite
} from './oceanShared';

export default function OceanShowcase() {
  const mountRef = useRef(null);
  const [giOn, setGiOn] = useState(true);
  const [wireframeOn, setWireframeOn] = useState(false);
  const [slowMoOn, setSlowMoOn] = useState(false);
  const [combatLabel, setCombatLabel] = useState('Idle');
  const [moveState, setMoveState] = useState('Idle');

  const controlsRef = useRef({
    setGI: () => {},
    setWireframe: () => {},
    setSlowMo: () => {},
    triggerAttack: () => {},
    resetCamera: () => {}
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a3550);
    scene.fog = new THREE.FogExp2(0x0b4260, 0.03);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0.35, 2.0, 5.4);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    const envTex = createUnderwaterEnvMap(renderer);
    scene.environment = envTex;

    const anisotropy = renderer.capabilities.getMaxAnisotropy();
    const mats = createOceanMaterials(anisotropy);
    const stoneMaps = createOceanFloorMaps(anisotropy);
    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneMaps.map, normalMap: stoneMaps.normalMap, roughness: 0.72, metalness: 0.1 });

    const allMaterials = [
      mats.livingWaterMat, mats.sharkBodyMat, mats.sharkFinMat, mats.foamMat,
      mats.skinMat, mats.bodiceMat, mats.skirtMat, mats.goldMat, mats.pearlMat,
      mats.gemAquaMat, mats.faceMat, mats.hairMat, stoneMat
    ];

    const causticMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uBoost: { value: 0 }, uCaustics: { value: mats.causticsMaps.map } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform float uTime; uniform float uBoost; uniform sampler2D uCaustics; varying vec2 vUv; void main(){ vec2 uv1=vUv*4.5+vec2(uTime*0.032,uTime*0.022); vec2 uv2=vUv*6.0-vec2(uTime*0.026,-uTime*0.03); float c=texture2D(uCaustics,uv1).g+texture2D(uCaustics,uv2).g; float r=smoothstep(0.5,0.08,length(vUv-0.5)); gl_FragColor=vec4(0.32,0.92,1.0,min(c*r*(0.34+uBoost*0.28),0.55)); }`
    });

    const hemiLight = new THREE.HemisphereLight(0xa6f4ff, 0x0a3248, 1.35);
    scene.add(hemiLight);
    const keyLight = new THREE.DirectionalLight(0xfff4dd, 1.75);
    keyLight.position.set(4.5, 8.2, 5.5); keyLight.castShadow = true; keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -6; keyLight.shadow.camera.right = 6; keyLight.shadow.camera.top = 6; keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005; scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x52e6ff, 1.65); rimLight.position.set(-4, 4.5, -5); scene.add(rimLight);
    const tridentLight = new THREE.PointLight(0x4ef4ff, 2.8, 10, 1.6); scene.add(tridentLight);

    const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), stoneMat);
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const causticOverlay = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), causticMat);
    causticOverlay.rotation.x = -Math.PI / 2; causticOverlay.position.y = 0.015; scene.add(causticOverlay);

    [[-4.2, -3.4], [4.2, -3.4], [-5.6, -0.6], [5.6, -0.6]].forEach(([px, pz]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 4.8, 14), stoneMat);
      p.position.set(px, 2.4, pz); p.castShadow = true; p.receiveShadow = true; scene.add(p);
    });

    const rig = createOceanRig(mats);
    const { oceanQueen, rightLeg, leftLeg, torso, skirtGroup, hairPivots, rightArm, leftArm, trident, tridentTipMarker } = rig;
    scene.add(oceanQueen);
    const vfx = createOceanVfx(scene, mats);

    const BUBBLE_COUNT = 85;
    const bPos = new Float32Array(BUBBLE_COUNT * 3);
    for (let i = 0; i < BUBBLE_COUNT; i++) {
      bPos[i * 3] = (Math.random() - 0.5) * 14; bPos[i * 3 + 1] = 0.2 + Math.random() * 5.2; bPos[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    const bGeo = new THREE.BufferGeometry(); bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    const bMat = new THREE.PointsMaterial({ size: 0.16, map: createSoftGlowSprite('rgba(220,255,255,0.95)', 'rgba(90,235,255,0.45)', 'rgba(0,0,0,0)'), transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending });
    scene.add(new THREE.Points(bGeo, bMat));

    let giEnabled = true, slowMoEnabled = false;
    let combatState = 'idle', attackTimer = 0, impactTriggered = false, trauma = 0;
    let isDragging = false, prev = { x: 0, y: 0 };
    let targetRot = { x: 0.14, y: 0.08 }, currentRot = { x: 0.14, y: 0.08 };
    let targetZoom = 5.4, currentZoom = 5.4;
    const keys = {}, camFollow = new THREE.Vector3(0, 1.45, 0);
    const _fwd = new THREE.Vector3(), _right = new THREE.Vector3(), _tridentWorld = new THREE.Vector3();
    const slashProjState = { active: false, age: 0, life: 0.58, vx: 0, vz: 0 };
    let walkPhase = 0, lastMoving = false;

    const labels = { idle: 'Idle', slash: 'Tidal Slash [Space]', snakes: 'Sea Snakes [E]', shark: 'Shark Bite [F]', tsunami: 'Tsunami [L]' };
    const triggerAttack = (type) => {
      if (combatState !== 'idle') return;
      combatState = type; attackTimer = 0; impactTriggered = false; setCombatLabel(labels[type]);
      const fwdX = Math.sin(oceanQueen.rotation.y), fwdZ = Math.cos(oceanQueen.rotation.y);
      if (type === 'snakes') {
        vfx.snakeGroupRoot.position.set(oceanQueen.position.x + fwdX * 1.4, 0, oceanQueen.position.z + fwdZ * 1.4);
        vfx.snakeGroupRoot.rotation.y = oceanQueen.rotation.y; vfx.snakeGroupRoot.visible = true;
        vfx.spawnShockwave(vfx.snakeGroupRoot.position.x, vfx.snakeGroupRoot.position.z, 0x4ef4ff, 9.5);
        vfx.burstSplash(vfx.snakeGroupRoot.position.x, 0.2, vfx.snakeGroupRoot.position.z, 26, 4.5);
      } else if (type === 'shark') {
        vfx.sharkRoot.position.set(oceanQueen.position.x + fwdX * 4.4, -1.8, oceanQueen.position.z + fwdZ * 4.4);
        vfx.sharkRoot.rotation.y = oceanQueen.rotation.y + Math.PI; vfx.sharkRoot.visible = true;
        vfx.spawnShockwave(vfx.sharkRoot.position.x, vfx.sharkRoot.position.z, 0xffffff, 11.5);
        vfx.burstSplash(vfx.sharkRoot.position.x, 0.2, vfx.sharkRoot.position.z, 30, 5.8);
      } else if (type === 'tsunami') {
        vfx.tsunamiGroup.position.set(oceanQueen.position.x + fwdX * 1.2, 0, oceanQueen.position.z + fwdZ * 1.2);
        vfx.tsunamiGroup.rotation.y = oceanQueen.rotation.y; vfx.tsunamiGroup.scale.set(1, 0.1, 1); vfx.tsunamiGroup.visible = true;
        vfx.spawnShockwave(oceanQueen.position.x, oceanQueen.position.z, 0xffffff, 13.0);
      }
    };

    controlsRef.current = {
      setGI: (v) => { giEnabled = v; setGiOn(v); },
      setWireframe: (v) => { allMaterials.forEach((m) => { m.wireframe = v; }); setWireframeOn(v); },
      setSlowMo: (v) => { slowMoEnabled = v; setSlowMoOn(v); },
      triggerAttack,
      resetCamera: () => { targetRot = { x: 0.14, y: 0.08 }; targetZoom = 5.4; oceanQueen.position.set(0, 0, 0); oceanQueen.rotation.y = 0; }
    };

    const dom = renderer.domElement;
    const onDown = (e) => { isDragging = true; prev = { x: e.clientX, y: e.clientY }; };
    const onMove = (e) => { if (!isDragging) return; targetRot.y -= (e.clientX - prev.x) * 0.008; targetRot.x = Math.max(-0.08, Math.min(0.75, targetRot.x + (e.clientY - prev.y) * 0.006)); prev = { x: e.clientX, y: e.clientY }; };
    const onUp = () => { isDragging = false; };
    const onWheel = (e) => { targetZoom = Math.max(2.6, Math.min(11.5, targetZoom + e.deltaY * 0.005)); };
    const onKeyDown = (e) => {
      const k = e.key.toLowerCase(); keys[k] = true;
      if (e.repeat) return;
      if (k === ' ') { e.preventDefault(); triggerAttack('slash'); }
      else if (k === 'e' || k === '2') triggerAttack('snakes');
      else if (k === 'f') triggerAttack('shark');
      else if (k === 'l') triggerAttack('tsunami');
      else if (k === 't') controlsRef.current.setSlowMo(!slowMoEnabled);
      else if (k === 'r') controlsRef.current.resetCamera();
    };
    const onKeyUp = (e) => { keys[e.key.toLowerCase()] = false; };
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth, h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h);
    };

    dom.addEventListener('pointerdown', onDown); window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: true }); window.addEventListener('keydown', onKeyDown); window.addEventListener('keyup', onKeyUp); window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let frameId = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const rawDt = Math.min(clock.getDelta(), 0.05);
      const dt = rawDt * (slowMoEnabled ? 0.25 : 1.0);
      const t = clock.elapsedTime;
      trauma = Math.max(0, trauma - dt * 1.6);

      mats.causticsMaps.normalMap.offset.x += dt * 0.08;
      mats.causticsMaps.normalMap.offset.y += dt * 0.05;
      vfx.slashWaveMat.uniforms.uTime.value += dt;
      vfx.tsunamiMat.uniforms.uTime.value += dt;
      causticMat.uniforms.uTime.value += dt;
      causticMat.uniforms.uBoost.value = THREE.MathUtils.lerp(causticMat.uniforms.uBoost.value, combatState !== 'idle' ? 0.9 : 0.0, dt * 5);

      let inF = 0, inR = 0;
      if (combatState === 'idle') {
        if (keys['w'] || keys['arrowup']) inF += 1; if (keys['s'] || keys['arrowdown']) inF -= 1;
        if (keys['a'] || keys['arrowleft']) inR -= 1; if (keys['d'] || keys['arrowright']) inR += 1;
      }
      const isMoving = inF !== 0 || inR !== 0;
      if (isMoving !== lastMoving) { lastMoving = isMoving; setMoveState(isMoving ? 'Moving' : 'Idle'); }
      const fwdX = Math.sin(oceanQueen.rotation.y), fwdZ = Math.cos(oceanQueen.rotation.y);

      if (isMoving) {
        camera.getWorldDirection(_fwd); _fwd.y = 0; if (_fwd.lengthSq() > 1e-5) _fwd.normalize();
        _right.crossVectors(_fwd, THREE.Object3D.DEFAULT_UP).normalize();
        let dx = _fwd.x * inF + _right.x * inR, dz = _fwd.z * inF + _right.z * inR;
        const len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
        oceanQueen.position.x += dx * 3.3 * dt; oceanQueen.position.z += dz * 3.3 * dt;
        const dist = Math.hypot(oceanQueen.position.x, oceanQueen.position.z);
        if (dist > 4.2) { oceanQueen.position.x = (oceanQueen.position.x / dist) * 4.2; oceanQueen.position.z = (oceanQueen.position.z / dist) * 4.2; }
        let diff = Math.atan2(dx, dz) - oceanQueen.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
        oceanQueen.rotation.y += diff * Math.min(1, dt * 10);
        walkPhase += dt * 8.5; const sw = Math.sin(walkPhase);
        leftLeg.rotation.x = sw * 0.52; rightLeg.rotation.x = -sw * 0.52;
        leftArm.rotation.x = -0.22 - sw * 0.34; rightArm.rotation.x = -0.42 + sw * 0.22;
        torso.position.y = 0.74 + Math.abs(Math.cos(walkPhase)) * 0.04; skirtGroup.rotation.z = sw * 0.05;
        hairPivots.forEach((hp, i) => { hp.rotation.x = THREE.MathUtils.lerp(hp.rotation.x, 0.22 + Math.sin(t * 4 + i) * 0.05, 0.14); });
      } else if (combatState === 'idle') {
        leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.16); rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.16);
        rightArm.rotation.set(THREE.MathUtils.lerp(rightArm.rotation.x, -0.42, 0.16), THREE.MathUtils.lerp(rightArm.rotation.y, -0.15, 0.16), THREE.MathUtils.lerp(rightArm.rotation.z, 0.18, 0.16));
        leftArm.rotation.set(THREE.MathUtils.lerp(leftArm.rotation.x, -0.22, 0.16), THREE.MathUtils.lerp(leftArm.rotation.y, 0.16, 0.16), THREE.MathUtils.lerp(leftArm.rotation.z, -0.14, 0.16));
        torso.rotation.set(THREE.MathUtils.lerp(torso.rotation.x, 0, 0.16), THREE.MathUtils.lerp(torso.rotation.y, 0, 0.16), 0);
        torso.position.y = 0.74 + Math.sin(t * 2.1) * 0.02; skirtGroup.rotation.z = Math.sin(t * 1.9) * 0.03;
        hairPivots.forEach((hp, i) => { hp.rotation.x = THREE.MathUtils.lerp(hp.rotation.x, 0.06 + Math.sin(t * 2.2 + i * 0.65) * 0.04, 0.12); });
      } else {
        attackTimer += dt;
        if (combatState === 'slash') {
          if (attackTimer < 0.22) { const p = attackTimer / 0.22; torso.rotation.y = THREE.MathUtils.lerp(0, -1.05, p); rightArm.rotation.set(-0.85, -0.85, 0.48); trident.rotation.x = THREE.MathUtils.lerp(Math.PI * 0.42, Math.PI * 0.22, p); }
          else if (attackTimer < 0.44) {
            const p = (attackTimer - 0.22) / 0.22; torso.rotation.y = THREE.MathUtils.lerp(-1.05, 1.12, p); rightArm.rotation.set(-0.78, THREE.MathUtils.lerp(-0.85, 1.18, p), 0.12); trident.rotation.x = THREE.MathUtils.lerp(Math.PI * 0.22, Math.PI * 0.62, p);
            if (!impactTriggered && p > 0.35) {
              impactTriggered = true; trauma = 0.5;
              tridentTipMarker.getWorldPosition(_tridentWorld);
              vfx.tidalSlashGroup.position.set(_tridentWorld.x, Math.max(0.85, _tridentWorld.y), _tridentWorld.z);
              vfx.tidalSlashGroup.rotation.set(0.06, oceanQueen.rotation.y, 0.1); vfx.tidalSlashGroup.scale.set(0.82, 0.58, 0.85); vfx.tidalSlashGroup.visible = true;
              vfx.slashWaveMat.uniforms.uOpacity.value = 1.0; vfx.slashFoamEdgeMat.opacity = 0.95;
              slashProjState.active = true; slashProjState.age = 0; slashProjState.vx = fwdX * 13.8; slashProjState.vz = fwdZ * 13.8;
              vfx.spawnShockwave(vfx.tidalSlashGroup.position.x, vfx.tidalSlashGroup.position.z, 0x52f0ff, 10.5);
              vfx.burstSplash(vfx.tidalSlashGroup.position.x, vfx.tidalSlashGroup.position.y, vfx.tidalSlashGroup.position.z, 22, 4.8);
            }
          } else if (attackTimer < 0.8) { const p = (attackTimer - 0.44) / 0.36; torso.rotation.y = THREE.MathUtils.lerp(1.12, 0, p); trident.rotation.x = THREE.MathUtils.lerp(Math.PI * 0.62, Math.PI * 0.42, p); }
          else { combatState = 'idle'; setCombatLabel('Idle'); }
        } else if (combatState === 'snakes') {
          vfx.whirlpoolMat.uniforms.uTime.value = t; vfx.whirlpoolRing.rotation.z += dt * 1.6;
          if (attackTimer < 0.42) {
            const p = attackTimer / 0.42, ease = 1 - Math.pow(1 - p, 2); rightArm.rotation.x = -0.42 - Math.sin(p * Math.PI) * 1.15;
            vfx.seaSnakes.forEach((s) => { s.root.position.set(s.offsetX + Math.sin(t * 7 + s.phaseOffset) * 0.22, -1.6 + ease * 2.75, Math.cos(t * 5 + s.phaseOffset) * 0.18); s.spineJoints.forEach((j, idx) => { j.rotation.y = Math.sin(t * 10 - idx * 0.52 + s.phaseOffset) * 0.28; }); });
          } else if (attackTimer < 1.3) {
            const p = (attackTimer - 0.42) / 0.88;
            vfx.seaSnakes.forEach((s) => { s.root.position.set(s.offsetX + Math.sin(t * 12 + s.phaseOffset) * 0.4, 1.18 + Math.sin(p * Math.PI * 1.4 + s.phaseOffset) * 0.32, Math.sin(p * Math.PI * 0.65) * 4.4); s.jaw.rotation.x = 0.38 + Math.sin(t * 18) * 0.2; s.spineJoints.forEach((j, idx) => { j.rotation.y = Math.sin(t * 14 - idx * 0.55 + s.phaseOffset) * (0.22 + (idx / vfx.SNAKE_SEGS) * 0.2); }); });
          } else if (attackTimer < 1.68) {
            const p = (attackTimer - 1.3) / 0.38; vfx.seaSnakes.forEach((s) => { s.root.position.y = THREE.MathUtils.lerp(1.15, -2.1, p * p); s.root.rotation.x = p * 0.85; });
          } else { vfx.snakeGroupRoot.visible = false; combatState = 'idle'; setCombatLabel('Idle'); }
        } else if (combatState === 'shark') {
          const swimFreq = attackTimer < 0.38 ? 14 : 20, posAttr = vfx.sharkBodyGeo.attributes.position, arr = posAttr.array;
          for (let i = 0; i < arr.length; i += 3) { const bz = vfx.sharkBasePositions[i + 2], u = Math.max(0, Math.min(1, (1.95 - bz) / 4.65)); arr[i] = vfx.sharkBasePositions[i] + Math.sin(t * swimFreq - u * 4.4) * Math.pow(u, 1.55) * 0.34; }
          posAttr.needsUpdate = true; vfx.caudalJoint.position.x = Math.sin(t * swimFreq - 4.4) * 0.34;
          if (attackTimer < 0.38) { const p = attackTimer / 0.38; vfx.sharkBodyGroup.visible = false; vfx.warningFin.visible = true; vfx.warningFin.position.set(Math.cos(p * Math.PI * 2) * 1.15, 0, Math.sin(p * Math.PI * 2) * 1.15); vfx.warningFin.rotation.y = -p * Math.PI * 2; vfx.sharkRoot.position.y = 0; }
          else if (attackTimer < 0.82) { vfx.sharkBodyGroup.visible = true; vfx.warningFin.visible = false; const p = (attackTimer - 0.38) / 0.44, e = 1 - Math.pow(1 - p, 2.2); vfx.sharkRoot.position.y = THREE.MathUtils.lerp(-2.2, 2.35, e); vfx.sharkBodyGroup.rotation.x = THREE.MathUtils.lerp(-0.92, -0.14, e); vfx.sharkJaw.rotation.x = THREE.MathUtils.lerp(0.08, 0.78, e); }
          else if (attackTimer < 1.15) { const p = (attackTimer - 0.82) / 0.33; vfx.sharkJaw.rotation.x = THREE.MathUtils.lerp(0.78, 0.02, Math.min(1, p * 4.8)); vfx.sharkBodyGroup.rotation.z = p * 0.85; if (!impactTriggered) { impactTriggered = true; trauma = 0.85; vfx.spawnShockwave(vfx.sharkRoot.position.x, vfx.sharkRoot.position.z, 0xffffff, 13.5); vfx.burstSplash(vfx.sharkRoot.position.x, 1.5, vfx.sharkRoot.position.z, 40, 7.0); } }
          else if (attackTimer < 1.72) { const p = (attackTimer - 1.15) / 0.57; vfx.sharkRoot.position.y = THREE.MathUtils.lerp(2.35, -2.6, p * p); vfx.sharkBodyGroup.rotation.x = THREE.MathUtils.lerp(-0.14, 0.96, p); }
          else { vfx.sharkBodyGroup.visible = true; vfx.warningFin.visible = false; vfx.sharkRoot.visible = false; combatState = 'idle'; setCombatLabel('Idle'); }
        } else if (combatState === 'tsunami') {
          if (attackTimer < 0.35) { const p = attackTimer / 0.35; oceanQueen.position.y = Math.sin(p * Math.PI) * 0.85; rightArm.rotation.x = -0.42 - p * 1.9; leftArm.rotation.x = -0.22 - p * 1.7; vfx.tsunamiGroup.scale.set(1, Math.max(0.1, p), 1); vfx.tsunamiMat.uniforms.uOpacity.value = p * 0.95; }
          else if (attackTimer < 1.65) { oceanQueen.position.y = 0; const p = (attackTimer - 0.35) / 1.3; vfx.tsunamiGroup.position.x = oceanQueen.position.x + fwdX * (1.2 + p * 8.2); vfx.tsunamiGroup.position.z = oceanQueen.position.z + fwdZ * (1.2 + p * 8.2); vfx.tsunamiGroup.scale.set(1 + p * 0.25, 1.0 - p * 0.28, 1); vfx.tsunamiMat.uniforms.uOpacity.value = Math.max(0, 0.95 * (1 - p * 0.65)); }
          else { oceanQueen.position.y = 0; vfx.tsunamiGroup.visible = false; combatState = 'idle'; setCombatLabel('Idle'); }
        }
      }

      if (slashProjState.active) {
        slashProjState.age += dt; vfx.tidalSlashGroup.position.x += slashProjState.vx * dt; vfx.tidalSlashGroup.position.z += slashProjState.vz * dt;
        const wp = slashProjState.age / slashProjState.life; vfx.tidalSlashGroup.scale.set(0.82 + wp * 0.9, Math.max(0.28, 0.58 - wp * 0.22), 0.85 + wp * 0.6);
        const fade = Math.max(0, 1 - wp * 1.15); vfx.slashWaveMat.uniforms.uOpacity.value = fade; vfx.slashFoamEdgeMat.opacity = fade * 0.92;
        if (slashProjState.age >= slashProjState.life) { vfx.burstSplash(vfx.tidalSlashGroup.position.x, vfx.tidalSlashGroup.position.y, vfx.tidalSlashGroup.position.z, 26, 5.2); slashProjState.active = false; vfx.tidalSlashGroup.visible = false; }
      }

      vfx.stepPools(dt);
      const ba = bGeo.attributes.position.array;
      for (let i = 1; i < ba.length; i += 3) { ba[i] += dt * 0.45; if (ba[i] > 5.6) ba[i] = 0.08; }
      bGeo.attributes.position.needsUpdate = true;

      currentRot.x += (targetRot.x - currentRot.x) * 0.1; currentRot.y += (targetRot.y - currentRot.y) * 0.1; currentZoom += (targetZoom - currentZoom) * 0.1;
      camFollow.x = THREE.MathUtils.lerp(camFollow.x, oceanQueen.position.x, 0.12); camFollow.z = THREE.MathUtils.lerp(camFollow.z, oceanQueen.position.z, 0.12);
      const sp = trauma * trauma;
      camera.position.set(camFollow.x + Math.sin(currentRot.y) * Math.cos(currentRot.x) * currentZoom + sp * 0.28 * (Math.random() - 0.5), Math.max(0.6, Math.sin(currentRot.x) * currentZoom + 1.55 + sp * 0.28 * (Math.random() - 0.5)), camFollow.z + Math.cos(currentRot.y) * Math.cos(currentRot.x) * currentZoom);
      camera.lookAt(camFollow);

      hemiLight.intensity = 1.35 * (giEnabled ? 1 : 0.2) + 0.25;
      tridentTipMarker.getWorldPosition(_tridentWorld); tridentLight.position.copy(_tridentWorld);
      tridentLight.intensity = (2.6 + Math.sin(t * 3.0) * 0.55) * (giEnabled ? 1 : 0.2);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      dom.removeEventListener('pointerdown', onDown); window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel); window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('resize', onResize);
      if (dom.parentNode) dom.parentNode.removeChild(dom);
      vfx.dispose(); mats.dispose(); stoneMaps.map.dispose(); stoneMaps.normalMap.dispose(); stoneMat.dispose();
      causticMat.dispose(); bGeo.dispose(); bMat.dispose(); envTex.dispose(); renderer.dispose();
    };
  }, []);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-slate-950 select-none">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing touch-none" />
      <div className="fixed top-4 left-4 px-4 py-2.5 rounded-xl bg-slate-950/90 border border-cyan-400/35 shadow-xl">
        <div className="text-xs font-bold tracking-[0.2em] uppercase text-cyan-300">Ocean Queen — Sovereign of the Deep</div>
        <div className="text-[10px] text-cyan-100/80 mt-0.5">
          {`${combatLabel} · ${moveState} · WASD Move · [Space] Tidal Slash · [E] Sea Snakes · [F] Shark Bite · [L] Tsunami`}
        </div>
      </div>
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-slate-950/90 border border-cyan-400/25 shadow-2xl">
        <button type="button" onClick={() => controlsRef.current.triggerAttack('slash')} className="px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-cyan-500/25 hover:bg-cyan-400/35 border border-cyan-300/50 text-cyan-100 transition cursor-pointer">Tidal Slash [Space]</button>
        <button type="button" onClick={() => controlsRef.current.triggerAttack('snakes')} className="px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-teal-500/25 hover:bg-teal-400/35 border border-teal-300/50 text-teal-100 transition cursor-pointer">Sea Snakes [E]</button>
        <button type="button" onClick={() => controlsRef.current.triggerAttack('shark')} className="px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-sky-500/25 hover:bg-sky-400/35 border border-sky-300/50 text-sky-100 transition cursor-pointer">Shark Bite [F]</button>
        <button type="button" onClick={() => controlsRef.current.triggerAttack('tsunami')} className="px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-blue-500/30 hover:bg-blue-400/40 border border-blue-300/60 text-blue-100 transition cursor-pointer">Tsunami [L]</button>
        <button type="button" onClick={() => controlsRef.current.setGI(!giOn)} className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition cursor-pointer ${giOn ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-100' : 'bg-white/5 border-white/10 text-slate-300'}`}>{giOn ? 'GI Bounce: ON' : 'GI Bounce: OFF'}</button>
        <button type="button" onClick={() => controlsRef.current.setWireframe(!wireframeOn)} className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition cursor-pointer ${wireframeOn ? 'bg-violet-500/30 border-violet-300/60 text-violet-100' : 'bg-white/5 border-white/10 text-slate-300'}`}>{wireframeOn ? 'Wireframe: ON' : 'Wireframe: OFF'}</button>
        <button type="button" onClick={() => controlsRef.current.setSlowMo(!slowMoOn)} className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition cursor-pointer ${slowMoOn ? 'bg-amber-400/30 border-amber-300/70 text-amber-200' : 'bg-white/5 border-white/10 text-slate-300'}`}>{slowMoOn ? 'Slow-Mo 0.25x: ON' : 'Slow-Mo [T]'}</button>
        <button type="button" onClick={() => controlsRef.current.resetCamera()} className="px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-white/5 hover:bg-white/15 border border-white/10 text-slate-200 transition cursor-pointer">Reset Cam</button>
      </div>
    </div>
  );
}
