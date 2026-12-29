import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GRAPHICS_PRESETS, type GraphicsQuality } from '../data/graphicsQuality';
import { createKartikFighter, type KartikAction } from './createKartikFighter';

function createSkyDomeTexture(): THREE.CanvasTexture {
  const w = 1024, h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.0, '#091124');
  g.addColorStop(0.42, '#142347');
  g.addColorStop(0.62, '#2d3f6b');
  g.addColorStop(0.76, '#b87638');
  g.addColorStop(0.84, '#f5b951');
  g.addColorStop(1.0, '#18141a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,248,224,0.82)';
  for (let i = 0; i < 160; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * w, Math.random() * h * 0.48, Math.random() * 1.4 + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createArenaFloorTexture(anisotropy = 8): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2, cy = size / 2;
  const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, size * 0.5);
  bg.addColorStop(0.0, '#1f2b46');
  bg.addColorStop(0.55, '#141b2d');
  bg.addColorStop(1.0, '#0b0e17');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  [65, 118, 178, 232].forEach((r, idx) => {
    ctx.strokeStyle = idx % 2 === 0 ? 'rgba(255,208,92,0.5)' : 'rgba(92,152,255,0.34)';
    ctx.lineWidth = idx === 0 ? 4 : 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export default function KartikShowcase({
  graphicsQuality = 'high'
}: {
  graphicsQuality?: GraphicsQuality;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [voidMode, setVoidMode] = useState(false);
  const [slowMo, setSlowMo] = useState(false);
  const [actionLabel, setActionLabel] = useState('Idle');

  const controlsRef = useRef<{
    trigger: (action: KartikAction) => void;
    setView: (yaw: number) => void;
    resetCamera: () => void;
    toggleSlowMo: () => void;
  }>({
    trigger: () => {},
    setView: () => {},
    resetCamera: () => {},
    toggleSlowMo: () => {}
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const baseBg = new THREE.Color(0x111726);
    const voidBg = new THREE.Color(0x050308);
    scene.background = baseBg.clone();
    scene.fog = new THREE.FogExp2(0x141b2e, 0.018);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 140);
    camera.position.set(0, 2.2, 6.4);

    const preset = GRAPHICS_PRESETS[graphicsQuality];
    const renderer = new THREE.WebGLRenderer({
      antialias: preset.antialias,
      powerPreference: graphicsQuality === 'low' ? 'default' : 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, preset.maxPixelRatio));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = preset.envMap ? 1.12 : 1.24;
    renderer.shadowMap.enabled = preset.shadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    let envRT: THREE.WebGLRenderTarget | null = null;
    if (preset.envMap) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      pmrem.dispose();
    }

    const anisotropy = Math.min(preset.anisotropy, renderer.capabilities.getMaxAnisotropy());

    // Lighting
    const hemiLight = new THREE.HemisphereLight(
      0x8aa8dc,
      0x3b221a,
      preset.envMap ? 0.95 : 1.22
    );
    scene.add(hemiLight);
    const keyLight = new THREE.DirectionalLight(0xfff0d4, preset.rimLights ? 1.85 : 2.15);
    keyLight.position.set(4.5, 7.6, 5.5);
    keyLight.castShadow = preset.shadows;
    if (preset.shadows) {
      keyLight.shadow.mapSize.set(preset.shadowSize, preset.shadowSize);
      keyLight.shadow.camera.left = -6;
      keyLight.shadow.camera.right = 6;
      keyLight.shadow.camera.top = 6;
      keyLight.shadow.camera.bottom = -6;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    if (preset.rimLights) {
      const warmRim = new THREE.DirectionalLight(0xffb46e, 1.75);
      warmRim.position.set(-4.5, 4.2, -5.0);
      scene.add(warmRim);
      const coolRim = new THREE.DirectionalLight(0x9fb8ff, 0.95);
      coolRim.position.set(4.2, 3.2, -4.5);
      scene.add(coolRim);
    }

    // Sky dome + city skyline + arena floor
    const skyTex = createSkyDomeTexture();
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(58, 32, 20),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    scene.add(skyDome);

    const floorTex = createArenaFloorTexture(anisotropy);
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(15, 72),
      new THREE.MeshStandardMaterial({ color: 0xffffff, map: floorTex, roughness: 0.72, metalness: 0.28 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const cityGroup = new THREE.Group();
    const bldgMat = new THREE.MeshStandardMaterial({ color: 0x0d1322, roughness: 0.85, metalness: 0.25 });
    const goldWinMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
    const blueWinMat = new THREE.MeshBasicMaterial({ color: 0x6ba8ff });
    let cSeed = 42;
    const cRand = () => ((cSeed = (cSeed * 1664525 + 1013904223) % 4294967296) / 4294967296);
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2 + (cRand() - 0.5) * 0.08;
      const dist = 20 + cRand() * 14;
      const tw = 1.6 + cRand() * 2.8, th = 5 + cRand() * 16, td = 1.6 + cRand() * 2.8;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), bldgMat);
      tower.position.set(Math.cos(a) * dist, th * 0.5 - 0.5, Math.sin(a) * dist);
      tower.rotation.y = -a + Math.PI / 2;
      cityGroup.add(tower);
      if (cRand() > 0.35) {
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, th * (0.28 + cRand() * 0.35), 0.14),
          cRand() > 0.45 ? goldWinMat : blueWinMat
        );
        strip.position.set(Math.cos(a) * (dist - td * 0.52), th * (0.38 + cRand() * 0.25), Math.sin(a) * (dist - td * 0.52));
        strip.rotation.y = tower.rotation.y;
        cityGroup.add(strip);
      }
    }
    scene.add(cityGroup);

    const kartik = createKartikFighter({
      scene,
      anisotropy,
      arenaRadius: 8.5,
      scale: 1.0,
      allowRevert: true,
      onVoidChange: (active) => setVoidMode(active),
      onStateChange: (state) => {
        if (state === 'idle') setActionLabel(kartik.isVoid() ? 'VOID Sovereign' : 'Idle');
        else if (state === 'blitz') setActionLabel(kartik.isVoid() ? 'Void Rend (60 DMG)' : 'Solar Blitz (40 DMG)');
        else if (state === 'dome') setActionLabel(kartik.isVoid() ? 'Abyssal Eclipse (150 DMG)' : 'Supernova (100 DMG)');
        else if (state === 'beam') setActionLabel(kartik.isVoid() ? 'Oblivion Maw (90 DMG)' : 'Helios Beam (60 DMG)');
        else if (state === 'void') setActionLabel(kartik.isVoid() ? 'Dispelling VOID...' : 'VOID Awakening...');
      }
    });

    // Camera orbit + input
    const dom = renderer.domElement;
    let isDragging = false;
    let slowMoActive = false;
    const prev = { x: 0, y: 0 };
    const targetRot = { x: 0.16, y: 0.28 };
    const currentRot = { x: 0.16, y: 0.28 };
    let targetZoom = 6.2;
    let currentZoom = 6.2;
    const camFollow = new THREE.Vector3(0, 1.35, 0);
    const keys: Record<string, boolean> = {};

    const onDown = (e: PointerEvent) => {
      isDragging = true;
      prev.x = e.clientX;
      prev.y = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (!isDragging) return;
      targetRot.y -= (e.clientX - prev.x) * 0.0075;
      targetRot.x = THREE.MathUtils.clamp(targetRot.x + (e.clientY - prev.y) * 0.006, -0.18, 1.15);
      prev.x = e.clientX;
      prev.y = e.clientY;
    };
    const onUp = () => { isDragging = false; };
    const onWheel = (e: WheelEvent) => {
      targetZoom = THREE.MathUtils.clamp(targetZoom + e.deltaY * 0.004, 3.0, 13);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (k === ' ') {
        e.preventDefault();
        kartik.triggerAction('blitz');
      } else if (k === 'f') {
        kartik.triggerAction('beam');
      } else if (k === 'l') {
        kartik.triggerAction('dome');
      } else if (k === 'e') {
        kartik.triggerAction('void');
      } else if (k === 't') {
        slowMoActive = !slowMoActive;
        setSlowMo(slowMoActive);
      }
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

    controlsRef.current = {
      trigger: (a) => kartik.triggerAction(a),
      setView: (yaw) => {
        targetRot.y = yaw;
        targetRot.x = 0.14;
      },
      resetCamera: () => {
        targetRot.x = 0.16;
        targetRot.y = 0.28;
        targetZoom = 6.2;
      },
      toggleSlowMo: () => {
        slowMoActive = !slowMoActive;
        setSlowMo(slowMoActive);
      }
    };

    let frameId = 0;
    let lastTime = performance.now();
    let simTime = 0;
    let shake = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const now = performance.now();
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const dt = rawDt * (slowMoActive ? 0.32 : 1.0);
      simTime += dt;

      let forward = 0, right = 0;
      if (keys['w'] || keys['arrowup']) forward += 1;
      if (keys['s'] || keys['arrowdown']) forward -= 1;
      if (keys['d'] || keys['arrowright']) right += 1;
      if (keys['a'] || keys['arrowleft']) right -= 1;

      const out = kartik.update(dt, simTime, camera, { forward, right, run: Boolean(keys['shift']) });
      shake = Math.max(shake * Math.exp(-5 * rawDt), out.shake);

      (scene.background as THREE.Color).copy(baseBg).lerp(voidBg, out.voidBlend);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(baseBg).lerp(voidBg, out.voidBlend);
        scene.fog.density = THREE.MathUtils.lerp(0.018, 0.036, out.voidBlend);
      }
      hemiLight.intensity = THREE.MathUtils.lerp(0.95, 0.42, out.voidBlend);
      keyLight.intensity = THREE.MathUtils.lerp(1.85, 0.72, out.voidBlend);

      currentRot.x += (targetRot.x - currentRot.x) * 0.1;
      currentRot.y += (targetRot.y - currentRot.y) * 0.1;
      currentZoom += (targetZoom - currentZoom) * 0.1;
      camFollow.x = THREE.MathUtils.lerp(camFollow.x, kartik.root.position.x, 0.12);
      camFollow.z = THREE.MathUtils.lerp(camFollow.z, kartik.root.position.z, 0.12);
      camFollow.y = THREE.MathUtils.lerp(camFollow.y, 1.35, 0.12);

      camera.position.set(
        camFollow.x + Math.sin(currentRot.y) * Math.cos(currentRot.x) * currentZoom + (Math.random() - 0.5) * shake * 0.4,
        Math.max(0.65, Math.sin(currentRot.x) * currentZoom + camFollow.y + (Math.random() - 0.5) * shake * 0.4),
        camFollow.z + Math.cos(currentRot.y) * Math.cos(currentRot.x) * currentZoom
      );
      camera.lookAt(camFollow);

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
      kartik.dispose();
      skyTex.dispose();
      floorTex.dispose();
      envRT?.dispose();
      if (dom.parentNode) dom.parentNode.removeChild(dom);
      renderer.dispose();
    };
  }, [graphicsQuality]);

  return (
    <div className="relative w-full h-screen overflow-hidden select-none bg-[#101114] text-amber-50">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing touch-none" />

      {/* Top-Left Identity */}
      <div className="fixed top-4 left-4 z-40 px-4 py-2.5 rounded-xl bg-stone-950/88 border border-amber-300/35 shadow-xl pointer-events-none">
        <div className="text-xs font-bold tracking-[0.2em] uppercase text-amber-300">
          {voidMode ? 'Kartik — VOID Sovereign' : 'Kartik — Maroon Sovereign'}
        </div>
        <div className="text-[10px] text-amber-100/80 mt-0.5">
          {actionLabel} · 1200 HP · Super Human · WASD Move · Drag Orbit
        </div>
      </div>

      {/* Bottom Action Bar (zero backdrop-blur over WebGL) */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex flex-wrap items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-stone-950/92 border border-amber-400/25 shadow-2xl max-w-[96vw]">
        <button type="button" onClick={() => controlsRef.current.setView(0)} className="px-2.5 py-1.5 rounded-xl text-[10px] font-semibold uppercase bg-white/10 hover:bg-amber-400/30 text-amber-100 transition cursor-pointer">
          Front
        </button>
        <button type="button" onClick={() => controlsRef.current.setView(Math.PI / 2)} className="px-2.5 py-1.5 rounded-xl text-[10px] font-semibold uppercase bg-white/10 hover:bg-amber-400/30 text-amber-100 transition cursor-pointer">
          Side
        </button>
        <button type="button" onClick={() => controlsRef.current.setView(Math.PI)} className="px-2.5 py-1.5 rounded-xl text-[10px] font-semibold uppercase bg-white/10 hover:bg-amber-400/30 text-amber-100 transition cursor-pointer">
          Back
        </button>

        <div className="w-px h-5 bg-white/15 mx-0.5" />

        <button type="button" onClick={() => controlsRef.current.trigger('blitz')} className={`px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase border transition cursor-pointer ${voidMode ? 'bg-violet-900/60 hover:bg-violet-700/70 border-violet-300/70 text-violet-100' : 'bg-amber-500/30 hover:bg-amber-400/45 border-amber-300/60 text-amber-100'}`}>
          {voidMode ? 'Void Rend [Space]' : 'Solar Blitz [Space]'}
        </button>
        <button type="button" onClick={() => controlsRef.current.trigger('void')} className={`px-3.5 py-1.5 rounded-xl text-[11px] font-bold uppercase border transition cursor-pointer ${voidMode ? 'bg-violet-600/70 border-violet-200/90 text-white' : 'bg-zinc-900/90 hover:bg-violet-900/50 border-violet-400/50 text-violet-100'}`}>
          {voidMode ? 'Revert VOID [E]' : 'VOID [E]'}
        </button>
        <button type="button" onClick={() => controlsRef.current.trigger('beam')} className={`px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase border transition cursor-pointer ${voidMode ? 'bg-zinc-900 hover:bg-violet-950 border-white/60 text-white' : 'bg-rose-700/45 hover:bg-rose-600/60 border-rose-300/60 text-rose-100'}`}>
          {voidMode ? 'Oblivion Maw [F]' : 'Helios Beam [F]'}
        </button>
        <button type="button" onClick={() => controlsRef.current.trigger('dome')} className={`px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase border transition cursor-pointer ${voidMode ? 'bg-purple-950/80 hover:bg-purple-800/80 border-purple-300/70 text-purple-100' : 'bg-yellow-500/30 hover:bg-yellow-400/45 border-yellow-300/60 text-yellow-100'}`}>
          {voidMode ? 'Abyssal Eclipse [L]' : 'Supernova [L]'}
        </button>

        <div className="w-px h-5 bg-white/15 mx-0.5" />

        <button type="button" onClick={() => controlsRef.current.toggleSlowMo()} className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition cursor-pointer ${slowMo ? 'bg-amber-400/30 border-amber-300/70 text-amber-100' : 'bg-white/5 border-white/10 text-stone-300 hover:bg-white/10'}`}>
          {slowMo ? 'Slow: ON' : 'Slow [T]'}
        </button>
        <button type="button" onClick={() => controlsRef.current.resetCamera()} className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-white/5 hover:bg-white/15 border border-white/10 text-stone-200 transition cursor-pointer">
          Reset
        </button>
      </div>
    </div>
  );
}
