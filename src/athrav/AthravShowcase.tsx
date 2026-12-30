import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  isAudioMuted,
  playAttackSwipe,
  playHitImpact,
  playLionAwaken,
  playLionRoar,
  setAudioMuted,
  unlockAudio
} from '../arena/combatAudio';
import { GRAPHICS_PRESETS, type GraphicsQuality } from '../data/graphicsQuality';
import {
  createAthravFighter,
  type AthravAction
} from './createAthravFighter';

type CameraPreset = 'hero' | 'closeup' | 'arena' | 'back';

export default function AthravShowcase({
  graphicsQuality = 'high'
}: {
  graphicsQuality?: GraphicsQuality;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<(action: AthravAction) => void>(() => {});
  const presetRef = useRef<(preset: CameraPreset) => void>(() => {});
  const resetRef = useRef<() => void>(() => {});
  const [activeLabel, setActiveLabel] = useState('Stance Ready');
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [slowMo, setSlowMo] = useState(false);
  const [muted, setMuted] = useState(() => isAudioMuted());
  const autoOrbitRef = useRef(false);
  const slowMoRef = useRef(false);

  useEffect(() => { autoOrbitRef.current = autoOrbit; }, [autoOrbit]);
  useEffect(() => { slowMoRef.current = slowMo; }, [slowMo]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const preset = GRAPHICS_PRESETS[graphicsQuality];
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: preset.antialias,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = preset.shadows;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    const dom = renderer.domElement;
    dom.style.display = 'block';
    dom.style.width = '100%';
    dom.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(dom);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x141315);
    scene.fog = new THREE.FogExp2(0x18130f, 0.024);

    let envRT: THREE.WebGLRenderTarget | null = null;
    if (preset.envMap) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const envCanvas = document.createElement('canvas');
      envCanvas.width = 512;
      envCanvas.height = 256;
      const evctx = envCanvas.getContext('2d')!;
      const evg = evctx.createLinearGradient(0, 0, 0, 256);
      evg.addColorStop(0.0, '#181920');
      evg.addColorStop(0.42, '#3a2c1e');
      evg.addColorStop(0.68, '#1a1715');
      evg.addColorStop(1.0, '#0c0b0d');
      evctx.fillStyle = evg;
      evctx.fillRect(0, 0, 512, 256);
      ([
        [110, 62, 54, 'rgba(255,220,150,0.92)'],
        [385, 72, 62, 'rgba(255,190,105,0.72)'],
        [256, 36, 48, 'rgba(215,225,255,0.58)']
      ] as Array<[number, number, number, string]>).forEach(([sx, sy, sr, col]) => {
        const rg = evctx.createRadialGradient(sx, sy, 2, sx, sy, sr);
        rg.addColorStop(0, col);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        evctx.fillStyle = rg;
        evctx.beginPath();
        evctx.arc(sx, sy, sr, 0, Math.PI * 2);
        evctx.fill();
      });
      const envTex = new THREE.CanvasTexture(envCanvas);
      envTex.mapping = THREE.EquirectangularReflectionMapping;
      envTex.colorSpace = THREE.SRGBColorSpace;
      envRT = pmrem.fromEquirectangular(envTex);
      scene.environment = envRT.texture;
      envTex.dispose();
      pmrem.dispose();
    }

    const camera = new THREE.PerspectiveCamera(42, width / Math.max(1, height), 0.1, 120);

    const hemi = new THREE.HemisphereLight(0xffdfb0, 0x24262e, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffdfa8, 1.78);
    keyLight.position.set(6.5, 10.5, 6.2);
    keyLight.castShadow = preset.shadows;
    keyLight.shadow.mapSize.set(preset.shadowSize, preset.shadowSize);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 32;
    keyLight.shadow.camera.left = -10;
    keyLight.shadow.camera.right = 10;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -10;
    keyLight.shadow.bias = -0.0006;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x88a8df, 1.05);
    rimLight.position.set(-7.5, 6.2, -6.5);
    scene.add(rimLight);

    const floorGlow = new THREE.PointLight(0xff9c1c, 1.85, 8.5);
    floorGlow.position.set(0, 0.45, 0.5);
    scene.add(floorGlow);

    // Arena floor & golden parapet
    const skyGeo = new THREE.SphereGeometry(56, 36, 24);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTop: { value: new THREE.Color(0x0c0b0e) },
        uMid: { value: new THREE.Color(0x1f1914) },
        uHor: { value: new THREE.Color(0x4a2e12) }
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir=normalize((modelMatrix*vec4(position,1.0)).xyz); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHor; varying vec3 vDir; void main(){ float h=clamp(vDir.y,-0.2,1.0); float hb=exp(-pow((h-0.02)*5.2,2.0)); vec3 col=mix(uMid,uTop,smoothstep(0.05,0.72,h)); col=mix(col,uHor,hb*0.52); gl_FragColor=vec4(col,1.0); }`
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    const floorGeo = new THREE.CylinderGeometry(20, 20.5, 0.6, 64);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x262428, metalness: 0.36, roughness: 0.62 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.3;
    floor.receiveShadow = preset.shadows;
    scene.add(floor);

    const rimGeo = new THREE.TorusGeometry(14.5, 0.14, 12, 72);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xdca43e, metalness: 0.9, roughness: 0.28 });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.04;
    scene.add(rim);

    const pillarGeo = new THREE.CylinderGeometry(0.68, 0.78, 7.6, 12);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x232024, roughness: 0.8, metalness: 0.22 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const p = new THREE.Mesh(pillarGeo, pillarMat);
      p.position.set(Math.cos(a) * 14.8, 3.8, Math.sin(a) * 14.8);
      p.castShadow = preset.shadows;
      p.receiveShadow = preset.shadows;
      scene.add(p);
    }

    const fighter = createAthravFighter({
      scene,
      anisotropy: preset.anisotropy,
      arenaRadius: 11.2,
      scale: 0.94,
      onSwipe: (pitch) => playAttackSwipe(pitch),
      onRoar: (i) => playLionRoar(i),
      onAwaken: () => playLionAwaken(),
      onImpact: (info) => {
        playHitImpact(info.damage, info.isCrit);
        shake = Math.max(shake, info.kind === 'ultimate' ? 0.55 : info.kind === 'leap' ? 0.42 : 0.18);
      }
    });

    const cam = {
      theta: 0.16,
      phi: 0.16,
      dist: 6.4,
      tTheta: 0.16,
      tPhi: 0.16,
      tDist: 6.4,
      lookY: 1.9,
      tLookY: 1.9
    };
    let shake = 0;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const triggerAction = (action: AthravAction) => {
      unlockAudio();
      fighter.triggerAction(action);
      if (action === 'combo') setActiveLabel('Solar Combo · 40 DMG');
      else if (action === 'leap') setActiveLabel('Meteor Leap · 80 DMG');
      else if (action === 'barrage') setActiveLabel('Flame Barrage · 60 DMG');
      else if (action === 'ultimate') setActiveLabel('Lion Awakening · 140 DMG');
    };
    triggerRef.current = triggerAction;

    presetRef.current = (p) => {
      if (p === 'hero') { cam.tTheta = 0.16; cam.tPhi = 0.16; cam.tDist = 6.4; cam.tLookY = 1.9; }
      else if (p === 'closeup') { cam.tTheta = 0.08; cam.tPhi = 0.08; cam.tDist = 3.85; cam.tLookY = 2.7; }
      else if (p === 'arena') { cam.tTheta = 0.65; cam.tPhi = 0.42; cam.tDist = 11.2; cam.tLookY = 1.5; }
      else if (p === 'back') { cam.tTheta = Math.PI - 0.18; cam.tPhi = 0.2; cam.tDist = 6.6; cam.tLookY = 2.05; }
    };
    resetRef.current = () => {
      fighter.setPosition(0, 0, 0);
      fighter.triggerAction('idle');
      setActiveLabel('Stance Ready');
      presetRef.current('hero');
    };

    const keys = new Set<string>();
    const onDown = (e: PointerEvent) => { unlockAudio(); dragging = true; lastX = e.clientX; lastY = e.clientY; };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      cam.tTheta -= (e.clientX - lastX) * 0.0075;
      cam.tPhi = THREE.MathUtils.clamp(cam.tPhi + (e.clientY - lastY) * 0.006, 0.03, 1.15);
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const onUp = () => { dragging = false; };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      cam.tDist = THREE.MathUtils.clamp(cam.tDist + e.deltaY * 0.007, 2.8, 16);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keys.add(k);
      if (e.code === 'Space') { e.preventDefault(); triggerAction('combo'); }
      else if (k === 'e') triggerAction('leap');
      else if (k === 'f') triggerAction('barrage');
      else if (k === 'l') triggerAction('ultimate');
    };
    const onKeyUp = (e: KeyboardEvent) => { keys.delete(e.key.toLowerCase()); };
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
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
    let rafId = 0;
    let t = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const rawDt = Math.min(clock.getDelta(), 0.05);
      const dt = rawDt * (slowMoRef.current ? 0.35 : 1);
      t += dt;

      if (autoOrbitRef.current && !dragging) cam.tTheta += dt * 0.35;

      let mx = 0;
      let mz = 0;
      if (keys.has('w') || keys.has('arrowup')) mz -= 1;
      if (keys.has('s') || keys.has('arrowdown')) mz += 1;
      if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
      if (keys.has('d') || keys.has('arrowright')) mx += 1;
      const sT = Math.sin(cam.theta);
      const cT = Math.cos(cam.theta);
      fighter.update(dt, t, camera, {
        worldMoveX: mx * cT + mz * sT,
        worldMoveZ: -mx * sT + mz * cT,
        run: keys.has('shift')
      });

      shake = Math.max(0, shake - rawDt * 2.2);
      cam.theta += (cam.tTheta - cam.theta) * 0.1;
      cam.phi += (cam.tPhi - cam.phi) * 0.1;
      cam.dist += (cam.tDist - cam.dist) * 0.1;
      cam.lookY += (cam.tLookY - cam.lookY) * 0.1;

      const fp = fighter.root.position;
      camera.position.set(
        fp.x + Math.sin(cam.theta) * Math.cos(cam.phi) * cam.dist + (Math.random() - 0.5) * shake,
        Math.max(0.55, Math.sin(cam.phi) * cam.dist + cam.lookY * 0.45) + (Math.random() - 0.5) * shake,
        fp.z + Math.cos(cam.theta) * Math.cos(cam.phi) * cam.dist
      );
      camera.lookAt(fp.x, cam.lookY, fp.z);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      fighter.dispose();
      envRT?.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      rimGeo.dispose();
      rimMat.dispose();
      pillarGeo.dispose();
      pillarMat.dispose();
      if (dom.parentNode) dom.parentNode.removeChild(dom);
      renderer.dispose();
    };
  }, [graphicsQuality]);

  return (
    <div className="relative w-full h-screen bg-[#141315] overflow-hidden select-none text-white">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing touch-none" />

      {/* Top-Left Identity Badge (zero backdrop-blur) */}
      <div className="pointer-events-none fixed top-4 left-4 z-40 px-4 py-2.5 rounded-xl bg-stone-950/88 border border-amber-400/45 shadow-lg">
        <div className="text-sm font-black tracking-[0.18em] uppercase text-amber-200">
          Athrav · Golden Lion
        </div>
        <div className="text-xs tracking-wider uppercase text-amber-300/90 font-semibold mt-0.5">
          {activeLabel}
        </div>
        <div className="text-[10px] text-stone-300/80 mt-0.5">
          WASD Move · Drag Orbit · Scroll Zoom
        </div>
      </div>

      {/* Top-Right Controls (offset below global Back button) */}
      <div className="fixed top-16 right-4 z-40 flex flex-wrap justify-end gap-1.5 max-w-[260px]">
        {(['hero', 'closeup', 'arena', 'back'] as const).map((p) => (
          <button
            key={p}
            onClick={() => presetRef.current(p)}
            className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase border bg-stone-950/88 border-white/15 text-stone-200 hover:border-amber-300/60 hover:text-amber-100 cursor-pointer"
          >
            {p}
          </button>
        ))}
        <button
          onClick={() => setAutoOrbit((v) => !v)}
          className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase border cursor-pointer ${
            autoOrbit
              ? 'bg-amber-500/30 border-amber-300/70 text-amber-100'
              : 'bg-stone-950/88 border-white/15 text-stone-300'
          }`}
        >
          Orbit
        </button>
        <button
          onClick={() => setSlowMo((v) => !v)}
          className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase border cursor-pointer ${
            slowMo
              ? 'bg-amber-500/30 border-amber-300/70 text-amber-100'
              : 'bg-stone-950/88 border-white/15 text-stone-300'
          }`}
        >
          0.35x
        </button>
        <button
          onClick={() => {
            const next = !muted;
            setAudioMuted(next);
            setMuted(next);
          }}
          className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase border bg-stone-950/88 border-white/15 text-stone-200 hover:border-amber-300/60 cursor-pointer"
        >
          {muted ? 'Unmute' : 'Mute'}
        </button>
        <button
          onClick={() => resetRef.current()}
          className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase border bg-stone-950/88 border-white/15 text-stone-200 hover:border-amber-300/60 cursor-pointer"
        >
          Reset
        </button>
      </div>

      {/* Bottom Action Bar */}
      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex flex-wrap justify-center gap-2 px-3 py-2 rounded-2xl bg-stone-950/90 border border-amber-400/30 shadow-2xl">
        <button
          onClick={() => triggerRef.current('combo')}
          className="px-4 py-2.5 rounded-xl text-xs font-extrabold tracking-wide uppercase bg-gradient-to-b from-amber-500 to-orange-800 border border-amber-300/65 hover:brightness-110 active:scale-95 transition cursor-pointer"
        >
          Solar Combo [SPACE] · 40
        </button>
        <button
          onClick={() => triggerRef.current('leap')}
          className="px-4 py-2.5 rounded-xl text-xs font-extrabold tracking-wide uppercase bg-gradient-to-b from-orange-500 to-red-900 border border-orange-300/65 hover:brightness-110 active:scale-95 transition cursor-pointer"
        >
          Meteor Leap [E] · 80
        </button>
        <button
          onClick={() => triggerRef.current('barrage')}
          className="px-4 py-2.5 rounded-xl text-xs font-extrabold tracking-wide uppercase bg-gradient-to-b from-yellow-500 to-amber-800 border border-yellow-300/65 hover:brightness-110 active:scale-95 transition cursor-pointer"
        >
          Flame Barrage [F] · 60
        </button>
        <button
          onClick={() => triggerRef.current('ultimate')}
          className="px-4 py-2.5 rounded-xl text-xs font-extrabold tracking-wide uppercase bg-gradient-to-b from-amber-300 via-yellow-500 to-orange-700 text-stone-950 border border-yellow-100/80 hover:brightness-110 active:scale-95 transition cursor-pointer"
        >
          Lion Awakening [L] · 140
        </button>
      </div>
    </div>
  );
}
