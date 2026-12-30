import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GRAPHICS_PRESETS, type GraphicsQuality } from '../data/graphicsQuality';
import { createKavyaFighter, type KavyaAction } from './createKavyaFighter';
import {
  createBeveledBox,
  createInkBuildingTex,
  createInkRoadMaps,
  createSoftCircleTex,
  createVoidTextTex,
  injectPageCurl
} from './kavyaShared';

interface KavyaShowcaseProps {
  graphicsQuality?: GraphicsQuality;
}

const ACTION_LABELS: Record<KavyaAction, string> = {
  idle: 'Hover · Idle',
  strike: 'Force Punch · 40 DMG',
  jackpot: 'Jackpot · ½ DMG Shield',
  realitybend: 'Reality Bend · 100 DMG',
  fourthwall: 'Fourth Wall · 140 DMG (Super)'
};

const ACTION_SUBTITLES: Record<KavyaAction, string> = {
  idle: 'Ink City · Floating Mode',
  strike: 'Close-Range · Gold-Edged Ink Ribbons & Hand Letters',
  jackpot: 'Fast Tarot Spin · Ghost Spin Kick · Half Damage (5s)',
  realitybend: 'Curled Ink City · Rising Monoliths & Gold Void',
  fourthwall: 'Super Move · 260 Pages · 3 Spiral Blade Streams'
};

export default function KavyaShowcase({ graphicsQuality = 'high' }: KavyaShowcaseProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<(action: KavyaAction) => void>(() => {});
  const resetCamRef = useRef<() => void>(() => {});
  const [activeAction, setActiveAction] = useState<KavyaAction>('idle');
  const [lastRoll, setLastRoll] = useState<string>('');
  const [cineCam, setCineCam] = useState(true);
  const cineCamRef = useRef(true);

  useEffect(() => {
    cineCamRef.current = cineCam;
  }, [cineCam]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const preset = GRAPHICS_PRESETS[graphicsQuality];

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040407);
    scene.fog = new THREE.FogExp2(0x06060b, 0.022);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);
    camera.position.set(5.4, 2.5, 4.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: preset.antialias,
      powerPreference: graphicsQuality === 'low' ? 'default' : 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = preset.shadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    const anisotropy = Math.min(preset.anisotropy, renderer.capabilities.getMaxAnisotropy());
    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(d: T): T => {
      disposables.push(d);
      return d;
    };

    // Lighting — crisp gold rim + cool ink-night fill
    scene.add(new THREE.HemisphereLight(0xffdfb0, 0x101322, 0.85));
    const keyLight = new THREE.DirectionalLight(0xfff1d2, 2.2);
    keyLight.position.set(5.5, 11, 6.5);
    keyLight.castShadow = preset.shadows;
    if (preset.shadows) {
      keyLight.shadow.mapSize.set(preset.shadowSize, preset.shadowSize);
      keyLight.shadow.camera.left = -14;
      keyLight.shadow.camera.right = 14;
      keyLight.shadow.camera.top = 14;
      keyLight.shadow.camera.bottom = -14;
      keyLight.shadow.bias = -0.0004;
    }
    scene.add(keyLight);

    const goldRim = new THREE.DirectionalLight(0xffc966, 1.85);
    goldRim.position.set(-7, 4.8, -8);
    scene.add(goldRim);
    const coolRim = new THREE.DirectionalLight(0x5fa4ff, 0.95);
    coolRim.position.set(8, 3.8, -6);
    scene.add(coolRim);

    // Ink City textures & page-curl uniforms
    const roadMaps = createInkRoadMaps(anisotropy);
    track(roadMaps.map);
    track(roadMaps.roughnessMap);
    track(roadMaps.bumpMap);
    const mistTex = track(createSoftCircleTex('rgba(255,212,130,0.34)', 'rgba(20,16,12,0)'));
    const sparkTex = track(createSoftCircleTex('rgba(255,244,205,1)', 'rgba(255,190,72,0)'));
    const voidTextTex = track(createVoidTextTex(anisotropy));

    const curlUniforms = {
      uCurlProgress: { value: 0.0 },
      uCurlZ0: { value: 3.1 },
      uCurlRadius: { value: 7.4 }
    };

    const nearRoadMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: roadMaps.map,
        roughnessMap: roadMaps.roughnessMap,
        bumpMap: roadMaps.bumpMap,
        bumpScale: 0.032,
        roughness: 0.44,
        metalness: 0.48
      })
    );
    const nearRoad = new THREE.Mesh(track(new THREE.PlaneGeometry(16, 24)), nearRoadMat);
    nearRoad.rotation.x = -Math.PI / 2;
    nearRoad.position.set(0, 0, -8.9);
    nearRoad.receiveShadow = true;
    scene.add(nearRoad);

    const curlRoadMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: roadMaps.map,
        roughnessMap: roadMaps.roughnessMap,
        bumpMap: roadMaps.bumpMap,
        bumpScale: 0.032,
        roughness: 0.44,
        metalness: 0.48,
        side: THREE.DoubleSide
      })
    );
    injectPageCurl(curlRoadMat, curlUniforms, 'showcase_road');
    const curlRoad = new THREE.Mesh(track(new THREE.PlaneGeometry(16, 40, 16, 48)), curlRoadMat);
    curlRoad.rotation.x = -Math.PI / 2;
    curlRoad.position.set(0, 0.002, 23.1);
    curlRoad.receiveShadow = true;
    curlRoad.frustumCulled = false;
    scene.add(curlRoad);

    // Sidewalks & Ink City skyscrapers
    const sidewalkMat = track(
      new THREE.MeshStandardMaterial({ color: 0x0f0e13, roughness: 0.72, metalness: 0.25 })
    );
    for (const side of [-1, 1]) {
      const sw = new THREE.Mesh(track(new THREE.BoxGeometry(10, 0.34, 62)), sidewalkMat);
      sw.position.set(side * 13, 0.04, 10);
      sw.receiveShadow = true;
      scene.add(sw);
    }

    const addBuilding = (x: number, z: number, w: number, h: number, d: number, idx: number, curls: boolean) => {
      const bt = createInkBuildingTex(idx, anisotropy);
      track(bt.map);
      track(bt.emissiveMap);
      const bMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: bt.map,
          emissive: new THREE.Color(0xffffff),
          emissiveMap: bt.emissiveMap,
          emissiveIntensity: 0.9,
          roughness: 0.52,
          metalness: 0.45,
          side: THREE.DoubleSide
        })
      );
      if (curls) injectPageCurl(bMat, curlUniforms, `sc_bldg_${idx}`);
      const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d, 2, 12, 2)), bMat);
      m.position.set(x, h / 2, z);
      m.frustumCulled = false;
      scene.add(m);
    };
    addBuilding(-14.6, -7.5, 6.4, 24, 6.4, 0, false);
    addBuilding(14.6, -8.0, 6.6, 26, 6.4, 1, false);
    addBuilding(0, -21.0, 12.0, 28, 7.0, 2, false);
    addBuilding(-12.8, 7.8, 6.2, 20, 6.2, 1, true);
    addBuilding(12.8, 8.2, 6.4, 22, 6.4, 0, true);
    addBuilding(-13.4, 18.8, 7.0, 26, 7.0, 2, true);
    addBuilding(13.4, 19.2, 7.2, 24, 7.0, 3, true);

    // Gold Void Calligraphy under curling street
    const voidLayers: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const vtMat = track(
        new THREE.MeshBasicMaterial({
          map: voidTextTex,
          color: i % 2 === 0 ? 0xffcb62 : 0xffe49c,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide
        })
      );
      const layer = new THREE.Mesh(track(new THREE.PlaneGeometry(40, 32)), vtMat);
      layer.rotation.x = -Math.PI / 2;
      layer.position.set(0, -0.18 - i * 0.35, 19);
      scene.add(layer);
      voidLayers.push(layer);
    }

    // Drifting golden motes
    const MOTE_COUNT = 120;
    const motePositions = new Float32Array(MOTE_COUNT * 3);
    const moteSpeeds = new Float32Array(MOTE_COUNT);
    for (let i = 0; i < MOTE_COUNT; i++) {
      motePositions[i * 3] = (Math.random() - 0.5) * 20;
      motePositions[i * 3 + 1] = Math.random() * 12;
      motePositions[i * 3 + 2] = -6 + Math.random() * 20;
      moteSpeeds[i] = 0.55 + Math.random() * 0.9;
    }
    const moteGeo = track(new THREE.BufferGeometry());
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = track(
      new THREE.PointsMaterial({
        map: sparkTex,
        color: 0xffd072,
        size: 0.14,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    scene.add(new THREE.Points(moteGeo, moteMat));

    // Soft mist glow sprites
    for (let i = 0; i < 4; i++) {
      const sp = new THREE.Sprite(
        track(
          new THREE.SpriteMaterial({
            map: mistTex,
            transparent: true,
            opacity: 0.22,
            depthWrite: false
          })
        )
      );
      sp.position.set((i % 2 === 0 ? -1 : 1) * 7.8, 2.2, -3 + i * 5.2);
      sp.scale.set(11, 5.5, 1);
      scene.add(sp);
    }

    // Target Shadow Dummy positioned ahead for Force Punch & Fourth Wall testing
    const enemyGroup = new THREE.Group();
    const ENEMY_Z = 5.4;
    enemyGroup.position.set(0, 0, ENEMY_Z);
    enemyGroup.rotation.y = Math.PI;
    const eMat = track(
      new THREE.MeshStandardMaterial({ color: 0x0b090e, roughness: 0.42, metalness: 0.52 })
    );
    const eCoreMat = track(new THREE.MeshBasicMaterial({ color: 0xf0183c }));
    const eTorso = new THREE.Mesh(track(createBeveledBox(0.84, 0.78, 0.44, 0.06, 2)), eMat);
    eTorso.position.y = 1.15;
    const eCore = new THREE.Mesh(track(new THREE.SphereGeometry(0.14, 14, 10)), eCoreMat);
    eCore.position.set(0, 1.2, 0.22);
    const eHead = new THREE.Mesh(track(createBeveledBox(0.45, 0.45, 0.44, 0.07, 2)), eMat);
    eHead.position.y = 1.82;
    const eEyeL = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.04, 0.04)), eCoreMat);
    eEyeL.position.set(-0.1, 1.84, 0.22);
    const eEyeR = eEyeL.clone();
    eEyeR.position.x = 0.1;
    const eLegL = new THREE.Mesh(track(createBeveledBox(0.28, 0.72, 0.28, 0.04, 2)), eMat);
    eLegL.position.set(-0.2, 0.36, 0);
    const eLegR = eLegL.clone();
    eLegR.position.x = 0.2;
    enemyGroup.add(eTorso, eCore, eHead, eEyeL, eEyeR, eLegL, eLegR);
    scene.add(enemyGroup);

    let enemyRecoil = 0;
    let cameraShake = 0;

    const kavya = createKavyaFighter({
      scene,
      anisotropy,
      arenaRadius: 9.0,
      scale: 0.83,
      onImpact: (info) => {
        cameraShake = Math.max(cameraShake, info.kind === 'fourthwall' ? 0.56 : info.kind === 'realitybend' ? 0.48 : 0.28);
        enemyRecoil = 0.54;
      },
      onJackpotBuff: () => {
        setLastRoll('777 JACKPOT · HALF DMG SHIELD (5s)!');
        window.setTimeout(() => kavya.setJackpotShieldVisual(false), 5000);
        window.setTimeout(() => setLastRoll(''), 2400);
      }
    });
    kavya.setPosition(0, 0, 0);

    let lastReportedState: KavyaAction = 'idle';
    const trigger = (action: KavyaAction) => {
      if (action === 'idle') {
        kavya.triggerAction('idle');
        return;
      }
      if (kavya.getState() === 'fourthwall' && action === 'fourthwall') {
        kavya.triggerAction('fourthwall', enemyGroup.position);
        return;
      }
      kavya.setPosition(0, 0, 0);
      enemyGroup.position.set(0, 0, ENEMY_Z);
      kavya.triggerAction(action, enemyGroup.position);
      setActiveAction(action);
      lastReportedState = action;
    };
    triggerRef.current = trigger;

    // Smooth Orbit Controls
    const keys: Record<string, boolean> = {};
    let isDragging = false;
    let prev = { x: 0, y: 0 };
    const camRot = { x: 0.16, y: 0.92 };
    let camZoom = 5.4;

    resetCamRef.current = () => {
      camRot.x = 0.16;
      camRot.y = 0.92;
      camZoom = 5.4;
    };

    const dom = renderer.domElement;
    const onDown = (e: PointerEvent) => {
      isDragging = true;
      prev = { x: e.clientX, y: e.clientY };
    };
    const onMove = (e: PointerEvent) => {
      if (!isDragging) return;
      camRot.y -= (e.clientX - prev.x) * 0.0068;
      camRot.x = THREE.MathUtils.clamp(camRot.x + (e.clientY - prev.y) * 0.0055, -0.05, 1.05);
      prev = { x: e.clientX, y: e.clientY };
    };
    const onUp = () => {
      isDragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      camZoom = THREE.MathUtils.clamp(camZoom + e.deltaY * 0.005, 2.8, 14.0);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (e.repeat) return;
      if (e.code === 'Space') {
        e.preventDefault();
        trigger('strike');
      } else if (k === 'e') trigger('jackpot');
      else if (k === 'f') trigger('realitybend');
      else if (k === 'l') trigger('fourthwall');
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = false;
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
    dom.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    const _fwd = new THREE.Vector3();
    const _right = new THREE.Vector3();
    const _up = new THREE.Vector3(0, 1, 0);
    const _desiredPos = new THREE.Vector3();
    const _desiredLook = new THREE.Vector3();
    let frameId = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;

      camera.getWorldDirection(_fwd);
      _fwd.y = 0;
      if (_fwd.lengthSq() > 0.0001) _fwd.normalize();
      _right.crossVectors(_fwd, _up).normalize();
      const moveX =
        _fwd.x * ((keys['w'] ? 1 : 0) - (keys['s'] ? 1 : 0)) +
        _right.x * ((keys['d'] ? 1 : 0) - (keys['a'] ? 1 : 0));
      const moveZ =
        _fwd.z * ((keys['w'] ? 1 : 0) - (keys['s'] ? 1 : 0)) +
        _right.z * ((keys['d'] ? 1 : 0) - (keys['a'] ? 1 : 0));

      const out = kavya.update(dt, t, camera, {
        worldMoveX: moveX,
        worldMoveZ: moveZ,
        run: Boolean(keys['shift'])
      });

      const curState = kavya.getState();
      if (curState !== lastReportedState) {
        lastReportedState = curState;
        setActiveAction(curState);
      }

      // Sync Ink City curl during Reality Bend showcase
      const curlTarget = curState === 'realitybend' ? 0.65 + Math.sin(t * 1.4) * 0.15 : 0.0;
      curlUniforms.uCurlProgress.value = THREE.MathUtils.lerp(
        curlUniforms.uCurlProgress.value,
        curlTarget,
        Math.min(1, dt * 2.2)
      );
      const curlVis = THREE.MathUtils.clamp(curlUniforms.uCurlProgress.value * 1.4, 0, 1);
      voidLayers.forEach((l, i) => {
        (l.material as THREE.MeshBasicMaterial).opacity = curlVis * (i === 0 ? 0.9 : 0.4);
      });
      voidTextTex.offset.x += dt * 0.025;

      // Drifting motes
      const mp = moteGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < MOTE_COUNT; i++) {
        let my = mp.getY(i) - moteSpeeds[i] * dt;
        if (my < 0.1) my = 12;
        mp.setY(i, my);
      }
      mp.needsUpdate = true;

      // Enemy recoil animation
      if (enemyRecoil > 0) {
        enemyRecoil = Math.max(0, enemyRecoil - dt);
        enemyGroup.rotation.x = Math.sin(enemyRecoil * 22) * enemyRecoil * 0.55;
      } else {
        enemyGroup.rotation.x = THREE.MathUtils.lerp(enemyGroup.rotation.x, 0, Math.min(1, dt * 8));
      }

      // Camera shake & smooth cinematic framing
      cameraShake = Math.max(cameraShake, out.shake);
      cameraShake = Math.max(0, cameraShake - dt * 1.4);
      const sx = (Math.random() - 0.5) * cameraShake;
      const sy = (Math.random() - 0.5) * cameraShake;

      if (cineCamRef.current && !isDragging && curState !== 'idle') {
        if (curState === 'fourthwall') {
          _desiredPos.set(-4.6, 2.7, 3.2);
          _desiredLook.set(0, 1.5, 3.2);
        } else if (curState === 'realitybend') {
          _desiredPos.set(-5.8, 3.6, -3.6);
          _desiredLook.set(0, 1.9, 6.2);
        } else if (curState === 'jackpot') {
          _desiredPos.set(3.2, 2.0, 4.4);
          _desiredLook.set(0, 1.2, -0.4);
        } else {
          _desiredPos.set(4.1, 1.55, 2.9);
          _desiredLook.set(0, 1.05, 1.8);
        }
        camera.position.lerp(_desiredPos, Math.min(1, dt * 5.2));
        camera.position.x += sx;
        camera.position.y += sy;
        camera.lookAt(_desiredLook);
      } else {
        const fx = kavya.root.position.x;
        const fy = kavya.root.position.y + 1.05;
        const fz = kavya.root.position.z;
        _desiredPos.set(
          fx + Math.sin(camRot.y) * Math.cos(camRot.x) * camZoom + sx,
          Math.max(0.45, fy + Math.sin(camRot.x) * camZoom + sy),
          fz + Math.cos(camRot.y) * Math.cos(camRot.x) * camZoom
        );
        camera.position.lerp(_desiredPos, Math.min(1, dt * 10));
        camera.lookAt(fx, fy, fz);
      }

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
      kavya.dispose();
      disposables.forEach((d) => d.dispose());
      if (dom.parentNode === container) container.removeChild(dom);
      renderer.dispose();
    };
  }, [graphicsQuality]);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#040407] select-none text-amber-50">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top-Left Showcase Title */}
      <div className="pointer-events-none fixed top-4 left-4 z-20 flex flex-col gap-1.5 max-w-xs sm:max-w-sm">
        <div className="inline-flex items-center gap-2 self-start rounded-full border border-amber-400/35 bg-stone-950/90 px-3.5 py-1.5 shadow-lg">
          <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
          <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-amber-200">
            Kvya · Author of Reality
          </span>
        </div>
        <div className="rounded-xl border border-amber-500/25 bg-stone-950/88 px-3.5 py-2 shadow-xl">
          <div className="text-sm font-bold text-amber-100">{ACTION_LABELS[activeAction]}</div>
          <div className="text-xs text-amber-200/75 mt-0.5">{ACTION_SUBTITLES[activeAction]}</div>
        </div>
      </div>

      {/* Top-Right Camera Controls (positioned clear of App Back button) */}
      <div className="fixed top-4 right-28 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setCineCam((v) => !v)}
          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
            cineCam
              ? 'border-amber-400/60 bg-amber-950/85 text-amber-100'
              : 'border-white/15 bg-stone-950/85 text-zinc-300 hover:bg-stone-900'
          }`}
        >
          Cine Cam: {cineCam ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => resetCamRef.current()}
          className="rounded-lg border border-white/15 bg-stone-950/85 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-amber-400/45 hover:text-amber-100 transition cursor-pointer"
        >
          Reset Cam
        </button>
      </div>

      {/* Jackpot Roll Toast */}
      {lastRoll && (
        <div className="pointer-events-none fixed top-24 left-1/2 -translate-x-1/2 z-30 rounded-xl border border-cyan-300/65 bg-stone-950/92 px-5 py-2 text-center shadow-[0_0_24px_rgba(34,211,238,0.4)]">
          <div className="font-cinzel-black text-base sm:text-xl tracking-[0.16em] uppercase text-amber-200">
            {lastRoll}
          </div>
        </div>
      )}

      {/* Bottom Action Bar */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 w-full max-w-2xl px-3">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => triggerRef.current('strike')}
            className="rounded-xl border border-amber-400/50 bg-stone-950/92 px-4 py-2 text-xs sm:text-sm font-bold text-amber-100 shadow-lg hover:border-amber-300 hover:bg-amber-950/70 active:scale-95 transition cursor-pointer"
          >
            <span className="mr-1.5 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] text-amber-300">
              SPACE
            </span>
            Force Punch
          </button>

          <button
            type="button"
            onClick={() => triggerRef.current('jackpot')}
            className="rounded-xl border border-cyan-400/55 bg-stone-950/92 px-4 py-2 text-xs sm:text-sm font-bold text-cyan-100 shadow-lg hover:border-cyan-300 hover:bg-cyan-950/60 active:scale-95 transition cursor-pointer"
          >
            <span className="mr-1.5 rounded bg-cyan-400/20 px-1.5 py-0.5 text-[10px] text-cyan-200">
              E
            </span>
            Jackpot
          </button>

          <button
            type="button"
            onClick={() => triggerRef.current('realitybend')}
            className="rounded-xl border border-amber-400/50 bg-stone-950/92 px-4 py-2 text-xs sm:text-sm font-bold text-amber-100 shadow-lg hover:border-amber-300 hover:bg-amber-950/70 active:scale-95 transition cursor-pointer"
          >
            <span className="mr-1.5 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] text-amber-300">
              F
            </span>
            Reality Bend
          </button>

          <button
            type="button"
            onClick={() => triggerRef.current('fourthwall')}
            className="rounded-xl border border-yellow-300/75 bg-amber-950/88 px-4 py-2 text-xs sm:text-sm font-bold text-yellow-100 shadow-lg hover:border-yellow-200 hover:bg-amber-900/80 active:scale-95 transition cursor-pointer"
          >
            <span className="mr-1.5 rounded bg-yellow-300/25 px-1.5 py-0.5 text-[10px] text-yellow-200">
              L
            </span>
            Fourth Wall (Super)
          </button>
        </div>

        <div className="pointer-events-none rounded-full border border-white/10 bg-stone-950/85 px-4 py-1 text-[11px] text-zinc-300 text-center">
          WASD Fly · Shift Dash · Drag Orbit · Scroll Zoom
        </div>
      </div>
    </div>
  );
}
