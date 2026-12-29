import * as THREE from 'three';

function createRockyFloorTextures(anisotropy: number) {
  const size = 1024;
  const colC = document.createElement('canvas');
  const bmpC = document.createElement('canvas');
  const emiC = document.createElement('canvas');
  colC.width = colC.height = bmpC.width = bmpC.height = emiC.width = emiC.height = size;

  const ctx = colC.getContext('2d')!;
  const bCtx = bmpC.getContext('2d')!;
  const eCtx = emiC.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  // Base dark weathered stone gradient (warm ash-bronze center fading to dark obsidian rim)
  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.5);
  bg.addColorStop(0.0, '#44382c');
  bg.addColorStop(0.42, '#332920');
  bg.addColorStop(0.75, '#211a14');
  bg.addColorStop(1.0, '#120e0b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#8a8a8a';
  bCtx.fillRect(0, 0, size, size);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Subtle deterministic PRNG for rich natural rock grain
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // Blotchy stone weathering & dust patches
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 58;
    const bright = rand() > 0.48;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    if (bright) {
      g.addColorStop(0, 'rgba(98, 82, 62, 0.14)');
      g.addColorStop(1, 'rgba(98, 82, 62, 0)');
    } else {
      g.addColorStop(0, 'rgba(18, 14, 10, 0.24)');
      g.addColorStop(1, 'rgba(18, 14, 10, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bg2 = bCtx.createRadialGradient(x, y, 1, x, y, r * 0.85);
    bg2.addColorStop(0, bright ? 'rgba(205,205,205,0.22)' : 'rgba(52,52,52,0.26)');
    bg2.addColorStop(1, 'rgba(128,128,128,0)');
    bCtx.fillStyle = bg2;
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Carved concentric ancient stone rings (matching the Menu backdrop)
  const rings = [115, 195, 290, 385, 445];
  rings.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.lineWidth = idx === 2 || idx === 3 ? 10 : 6;
    ctx.strokeStyle = 'rgba(15, 11, 8, 0.82)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(128, 104, 76, 0.28)';
    ctx.stroke();

    bCtx.beginPath();
    bCtx.arc(cx, cy, r, 0, Math.PI * 2);
    bCtx.lineWidth = idx === 2 || idx === 3 ? 11 : 6;
    bCtx.strokeStyle = '#242424';
    bCtx.stroke();

    // Subtle warm ember glow buried deep in inner carved rings
    if (idx === 1 || idx === 2 || idx === 3) {
      eCtx.beginPath();
      eCtx.arc(cx, cy, r, 0, Math.PI * 2);
      eCtx.lineWidth = idx === 2 ? 4.2 : 2.8;
      eCtx.strokeStyle = idx === 2 ? 'rgba(255, 125, 36, 0.42)' : 'rgba(210, 88, 22, 0.22)';
      eCtx.stroke();
    }
  });

  // Carved radial stone slab joints & subtle ancient tick marks
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const isMajor = i % 3 === 0;
    const r0 = isMajor ? 115 : 290;
    const r1 = isMajor ? 445 : 385;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.lineWidth = isMajor ? 5 : 3;
    ctx.strokeStyle = 'rgba(12, 9, 7, 0.72)';
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    bCtx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    bCtx.lineWidth = isMajor ? 6 : 3.5;
    bCtx.strokeStyle = '#2e2e2e';
    bCtx.stroke();
  }

  // Carved geometric emblem motifs inside the middle ring (subtle ancient ruin feel)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x1 = cx + Math.cos(a) * 195;
    const y1 = cy + Math.sin(a) * 195;
    const x2 = cx + Math.cos(a + (Math.PI * 3) / 4) * 195;
    const y2 = cy + Math.sin(a + (Math.PI * 3) / 4) * 195;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(18, 13, 10, 0.65)';
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(x1, y1);
    bCtx.lineTo(x2, y2);
    bCtx.lineWidth = 5;
    bCtx.strokeStyle = '#303030';
    bCtx.stroke();

    eCtx.beginPath();
    eCtx.moveTo(x1, y1);
    eCtx.lineTo(x2, y2);
    eCtx.lineWidth = 2.0;
    eCtx.strokeStyle = 'rgba(220, 108, 30, 0.22)';
    eCtx.stroke();
  }

  // Organic jagged cracks radiating outward across the carved stone floor
  const drawCrack = (x0: number, y0: number, ang: number, len: number, width: number, depth: number) => {
    if (depth <= 0 || len < 14) return;
    let x = x0;
    let y = y0;
    let a = ang;
    const steps = 6;
    const pts: Array<[number, number]> = [[x, y]];
    for (let s = 1; s <= steps; s++) {
      a += (rand() - 0.5) * 0.7;
      const sl = (len / steps) * (0.65 + rand() * 0.7);
      x += Math.cos(a) * sl;
      y += Math.sin(a) * sl;
      pts.push([x, y]);
      if (depth > 1 && s >= 2 && s <= steps - 1 && rand() < 0.45) {
        drawCrack(x, y, a + (rand() > 0.5 ? 1 : -1) * (0.45 + rand() * 0.6), len * 0.52, width * 0.62, depth - 1);
      }
    }

    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.lineWidth = width * 1.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(8, 6, 4, 0.9)';
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) bCtx.lineTo(pts[i][0], pts[i][1]);
    bCtx.lineWidth = width * 1.5;
    bCtx.strokeStyle = '#141414';
    bCtx.stroke();

    if (depth >= 2 && rand() < 0.62) {
      eCtx.beginPath();
      eCtx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) eCtx.lineTo(pts[i][0], pts[i][1]);
      eCtx.lineWidth = Math.max(1.2, width * 0.42);
      eCtx.strokeStyle = 'rgba(255, 110, 28, 0.34)';
      eCtx.stroke();
    }
  };

  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + (rand() - 0.5) * 0.25;
    const startR = 55 + rand() * 165;
    drawCrack(cx + Math.cos(a) * startR, cy + Math.sin(a) * startR, a + (rand() - 0.5) * 0.35, 120 + rand() * 145, 3.8 + rand() * 2.6, 3);
  }

  // Fine surface grit speckles
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const sz = 1 + rand() * 2.4;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(130, 108, 82, 0.14)' : 'rgba(12, 9, 7, 0.22)';
    ctx.fillRect(x, y, sz, sz);
  }

  const map = new THREE.CanvasTexture(colC);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(bmpC);
  bumpMap.anisotropy = anisotropy;

  const emissiveMap = new THREE.CanvasTexture(emiC);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = anisotropy;

  return { map, bumpMap, emissiveMap };
}

function createBasaltTexture(anisotropy: number) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#2a221b';
  ctx.fillRect(0, 0, size, size);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 8 + rand() * 26;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    const v = rand() > 0.48 ? '78,64,49' : '18,14,11';
    g.addColorStop(0, `rgba(${v},0.35)`);
    g.addColorStop(1, `rgba(${v},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  return map;
}

function createEmberGlowSprite() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(255, 240, 180, 1)');
  g.addColorStop(0.35, 'rgba(255, 130, 32, 0.85)');
  g.addColorStop(0.7, 'rgba(180, 50, 12, 0.28)');
  g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createSculptedRockGeo(radius: number, height: number, seedOffset: number) {
  const geo = new THREE.DodecahedronGeometry(radius, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const noise =
      1 +
      Math.sin(x * 2.1 + seedOffset) * 0.16 +
      Math.cos(y * 1.7 - seedOffset * 1.3) * 0.14 +
      Math.sin(z * 2.4 + seedOffset * 0.7) * 0.16;
    pos.setXYZ(i, x * noise, y * (height / radius) * (0.85 + Math.max(0, y / radius) * 0.25), z * noise);
  }
  geo.computeVertexNormals();
  return geo;
}

export interface RockyArenaHandle {
  group: THREE.Group;
  update: (realDt: number, t: number) => void;
  setDarkness: (d: number) => void;
  dispose: () => void;
}

export function createRockyArena(anisotropy: number): RockyArenaHandle {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const floorMaps = createRockyFloorTextures(anisotropy);
  const basaltTex = createBasaltTexture(anisotropy);
  const glowTex = createEmberGlowSprite();
  texs.push(floorMaps.map, floorMaps.bumpMap, floorMaps.emissiveMap, basaltTex, glowTex);

  const floorGeo = new THREE.CircleGeometry(12.2, 72);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorMaps.map,
    bumpMap: floorMaps.bumpMap,
    bumpScale: 0.08,
    emissive: new THREE.Color(0xff7a22),
    emissiveMap: floorMaps.emissiveMap,
    emissiveIntensity: 0.78,
    roughness: 0.84,
    metalness: 0.12
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.02;
  floor.receiveShadow = true;
  group.add(floor);
  geos.push(floorGeo);
  mats.push(floorMat);

  // Sculpted thick circular stone platform cliff beneath the battle deck
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x8f7c66,
    map: basaltTex,
    roughness: 0.92,
    metalness: 0.08,
    flatShading: true
  });
  const darkRockMat = new THREE.MeshStandardMaterial({
    color: 0x4b4036,
    map: basaltTex,
    roughness: 0.96,
    metalness: 0.05,
    flatShading: true
  });
  mats.push(rockMat, darkRockMat);

  const pedestalGeo = new THREE.CylinderGeometry(12.2, 13.6, 2.2, 40);
  const pedestal = new THREE.Mesh(pedestalGeo, rockMat);
  pedestal.position.y = -1.14;
  pedestal.receiveShadow = true;
  group.add(pedestal);
  geos.push(pedestalGeo);

  // Weathered outer abyssal cavern ground below the raised platform
  const abyssGeo = new THREE.RingGeometry(12.5, 48, 48);
  const abyssMat = new THREE.MeshStandardMaterial({
    color: 0x16110d,
    roughness: 0.98,
    metalness: 0.04
  });
  const abyss = new THREE.Mesh(abyssGeo, abyssMat);
  abyss.rotation.x = -Math.PI / 2;
  abyss.position.y = -2.15;
  group.add(abyss);
  geos.push(abyssGeo);
  mats.push(abyssMat);

  // Broken carved stone rim blocks around the circular platform
  const rimBlockGeo = new THREE.BoxGeometry(1.75, 0.36, 0.95);
  geos.push(rimBlockGeo);
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    // Leave clean openings at 4 cardinal directions for the carved stone staircases
    const mod = ((i % 8) + 8) % 8;
    if (mod === 0) continue;
    const block = new THREE.Mesh(rimBlockGeo, rockMat);
    const jitterR = 11.75 + Math.sin(i * 5.7) * 0.18;
    block.position.set(Math.cos(a) * jitterR, -0.02 + Math.cos(i * 3.1) * 0.05, Math.sin(a) * jitterR);
    block.rotation.set(Math.sin(i * 2.3) * 0.06, -a + Math.PI * 0.5, Math.cos(i * 4.1) * 0.06);
    block.castShadow = true;
    block.receiveShadow = true;
    group.add(block);
  }

  // 4 Ancient Broken Stone Staircases (matching the Main Menu backdrop!)
  const stepGeo = new THREE.BoxGeometry(3.4, 0.28, 0.85);
  geos.push(stepGeo);
  [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].forEach((dirA) => {
    const stairGroup = new THREE.Group();
    stairGroup.rotation.y = dirA;
    for (let s = 0; s < 5; s++) {
      const step = new THREE.Mesh(stepGeo, rockMat);
      step.position.set(0, -0.14 - s * 0.26, 12.15 + s * 0.78);
      step.receiveShadow = true;
      stairGroup.add(step);
    }
    group.add(stairGroup);
  });

  // Ring of low scattered boulders & fractured slabs outside the combat radius (r >= 10.6)
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + 0.16;
    const dist = 10.65 + (i % 3) * 0.62;
    const r = 0.36 + (i % 4) * 0.15;
    const bGeo = createSculptedRockGeo(r, r * (0.55 + (i % 2) * 0.3), i * 1.7);
    geos.push(bGeo);
    const boulder = new THREE.Mesh(bGeo, i % 2 === 0 ? rockMat : darkRockMat);
    boulder.position.set(Math.cos(a) * dist, r * 0.22, Math.sin(a) * dist);
    boulder.rotation.set(i * 0.5, i * 1.2, i * 0.3);
    boulder.castShadow = true;
    boulder.receiveShadow = true;
    group.add(boulder);
  }

  // Towering surrounding Colosseum Rock Spires & Cliffs framing the backdrop
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.08;
    const dist = 16.5 + (i % 3) * 2.8;
    const radius = 1.9 + (i % 4) * 0.85;
    const height = 5.5 + (i % 5) * 2.4;
    const spireGeo = createSculptedRockGeo(radius, height, i * 3.1 + 2.0);
    geos.push(spireGeo);
    const spire = new THREE.Mesh(spireGeo, darkRockMat);
    spire.position.set(Math.cos(a) * dist, height * 0.26 - 1.8, Math.sin(a) * dist);
    spire.rotation.y = a + Math.sin(i * 1.9) * 0.6;
    group.add(spire);
  }

  // 6 Ancient Stone Braziers with warm flickering flame sprites around the ring
  const brazierPedGeo = new THREE.CylinderGeometry(0.44, 0.62, 1.35, 8);
  const brazierBowlGeo = new THREE.CylinderGeometry(0.68, 0.36, 0.38, 8);
  geos.push(brazierPedGeo, brazierBowlGeo);

  const flameSprites: Array<{ sprite: THREE.Sprite; baseScale: number; phase: number }> = [];
  const brazierLights: Array<{ light: THREE.PointLight; phase: number }> = [];

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const bx = Math.cos(a) * 11.45;
    const bz = Math.sin(a) * 11.45;

    const ped = new THREE.Mesh(brazierPedGeo, rockMat);
    ped.position.set(bx, 0.67, bz);
    ped.castShadow = true;
    ped.receiveShadow = true;
    group.add(ped);

    const bowl = new THREE.Mesh(brazierBowlGeo, darkRockMat);
    bowl.position.set(bx, 1.48, bz);
    bowl.castShadow = true;
    group.add(bowl);

    const flameMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xffa442,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    mats.push(flameMat);
    const flame = new THREE.Sprite(flameMat);
    flame.position.set(bx, 1.92, bz);
    flame.scale.set(1.65, 2.1, 1);
    group.add(flame);
    flameSprites.push({ sprite: flame, baseScale: 1.65, phase: i * 1.3 });

    // 3 alternating warm point lights keep GPU cost low while illuminating stone edges richly
    if (i % 2 === 0) {
      const pLight = new THREE.PointLight(0xff8c2e, 4.2, 16, 1.5);
      pLight.position.set(bx, 2.35, bz);
      group.add(pLight);
      brazierLights.push({ light: pLight, phase: i * 1.7 });
    }
  }

  // Rising warm amber ash / ember particles drifting across the rocky colosseum
  const emberCount = 220;
  const emberPos = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    emberPos[i * 3] = (Math.random() - 0.5) * 24;
    emberPos[i * 3 + 1] = 0.08 + Math.random() * 6.8;
    emberPos[i * 3 + 2] = (Math.random() - 0.5) * 24;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberMat = new THREE.PointsMaterial({
    map: glowTex,
    color: 0xff9d3b,
    size: 0.22,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  group.add(embers);
  geos.push(emberGeo);
  mats.push(emberMat);

  let darkness = 0;

  return {
    group,
    update: (realDt, t) => {
      // Rising drifting embers
      const arr = emberGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < emberCount; i++) {
        arr[i * 3] += Math.sin(t * 0.7 + i * 1.3) * realDt * 0.22;
        arr[i * 3 + 1] += realDt * (0.48 + (i % 5) * 0.08);
        if (arr[i * 3 + 1] > 6.9) {
          arr[i * 3 + 1] = 0.08;
        }
      }
      emberGeo.attributes.position.needsUpdate = true;

      // Subtle brazier flicker
      const dimFactor = 1 - darkness * 0.68;
      for (let i = 0; i < flameSprites.length; i++) {
        const fs = flameSprites[i];
        const flick = 0.88 + Math.sin(t * 11.0 + fs.phase) * 0.1 + Math.sin(t * 23.0 + fs.phase * 2) * 0.06;
        fs.sprite.scale.set(fs.baseScale * flick, fs.baseScale * 1.28 * flick, 1);
        (fs.sprite.material as THREE.SpriteMaterial).opacity = 0.92 * dimFactor;
      }
      for (let i = 0; i < brazierLights.length; i++) {
        const bl = brazierLights[i];
        bl.light.intensity = (3.8 + Math.sin(t * 9.5 + bl.phase) * 0.85) * dimFactor;
      }
    },
    setDarkness: (d) => {
      darkness = Math.max(0, Math.min(1, d));
      floorMat.emissiveIntensity = THREE.MathUtils.lerp(0.78, 0.24, darkness);
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((tx) => tx.dispose());
    }
  };
}
