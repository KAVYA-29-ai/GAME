import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/**
 * Seamless whitish-gold dragon-scale PBR maps: pale champagne body (#FFE8AA),
 * cream-white center/belly highlights (#FFF8DC), warm gold scale edges (#F0BE50),
 * crisp scale relief, and very low dark contrast so metal never turns brown.
 */
function createDragonScaleMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  const emissive = document.createElement('canvas');
  [albedo, bump, rough, emissive].forEach((c) => {
    c.width = c.height = size;
  });
  const aCtx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');
  const rCtx = rough.getContext('2d');
  const eCtx = emissive.getContext('2d');

  // Warm gold scale edge base (#F0BE50) with soft champagne crevice
  aCtx.fillStyle = '#e5b244';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#383838';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#a4a4a4';
  rCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#241b09';
  eCtx.fillRect(0, 0, size, size);

  const cols = 12;
  const rows = 14;
  const cw = size / cols;
  const ch = size / rows;

  for (let r = -1; r <= rows + 1; r++) {
    const offX = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols + 1; c++) {
      const cx = c * cw + offX;
      const cy = r * ch;
      const vShift = (Math.random() - 0.5) * 12;

      const drawDiamond = (ctx, sx, sy) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy - ch * sy);
        ctx.lineTo(cx + cw * sx, cy + ch * (sy * 0.08));
        ctx.lineTo(cx, cy + ch * sy * 1.06);
        ctx.lineTo(cx - cw * sx, cy + ch * (sy * 0.08));
        ctx.closePath();
      };

      // Whitish-gold scale: #FFF8DC highlight -> #FFE8AA body -> #F0BE50 warm gold rim
      const g = aCtx.createRadialGradient(cx, cy - ch * 0.14, 2, cx, cy, cw * 0.65);
      g.addColorStop(0.0, '#FFF8DC');
      g.addColorStop(0.55, `rgb(${Math.min(255, Math.round(255 + vShift * 0.2))}, ${Math.min(255, Math.round(232 + vShift * 0.5))}, ${Math.min(235, Math.round(170 + vShift * 0.7))})`);
      g.addColorStop(0.88, '#F0BE50');
      g.addColorStop(1.0, '#d8a034');
      aCtx.fillStyle = g;
      drawDiamond(aCtx, 0.51, 0.55);
      aCtx.fill();

      // Subtle crisp rim outline so individual scales stay sharply readable
      aCtx.strokeStyle = 'rgba(205, 150, 46, 0.45)';
      aCtx.lineWidth = 1.6;
      aCtx.stroke();

      // Soft sculpted relief per scale
      const bg = bCtx.createRadialGradient(cx, cy - ch * 0.1, 2, cx, cy, cw * 0.58);
      bg.addColorStop(0.0, '#f4f4f4');
      bg.addColorStop(0.6, '#b0b0b0');
      bg.addColorStop(0.92, '#484848');
      bg.addColorStop(1.0, '#222222');
      bCtx.fillStyle = bg;
      drawDiamond(bCtx, 0.49, 0.53);
      bCtx.fill();

      // Smooth satin-pearl roughness variation
      const rv = 68 + Math.floor(Math.random() * 34);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      drawDiamond(rCtx, 0.45, 0.49);
      rCtx.fill();

      // Very gentle warm emissive along scale rim so surface never turns neon
      const eg = eCtx.createRadialGradient(cx, cy, 2, cx, cy, cw * 0.55);
      eg.addColorStop(0.0, 'rgba(65, 52, 26, 0.65)');
      eg.addColorStop(0.82, 'rgba(42, 32, 12, 0.45)');
      eg.addColorStop(1.0, 'rgba(130, 96, 30, 0.25)');
      eCtx.fillStyle = eg;
      drawDiamond(eCtx, 0.46, 0.5);
      eCtx.fill();
    }
  }

  // Fine satin sheen imperfections
  for (let i = 0; i < 240; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 8 + Math.random() * 28;
    const ang = Math.random() * Math.PI * 2;
    aCtx.strokeStyle = Math.random() > 0.5 ? 'rgba(255,250,230,0.28)' : 'rgba(232,178,68,0.22)';
    aCtx.lineWidth = 0.7 + Math.random() * 0.8;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    aCtx.stroke();
  }

  const map = new THREE.CanvasTexture(albedo);
  const bumpMap = new THREE.CanvasTexture(bump);
  const roughnessMap = new THREE.CanvasTexture(rough);
  const emissiveMap = new THREE.CanvasTexture(emissive);
  const normalMap = heightToNormalMap(bump, 2.0);
  map.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap, roughnessMap, emissiveMap, normalMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(9, 2);
    t.anisotropy = anisotropy;
  });
  return { map, bumpMap, roughnessMap, emissiveMap, normalMap };
}

/**
 * Sharp cream-white flame fin texture (#F0BE50 warm gold base -> #FFF8DC cream tips)
 * with crisp high-contrast cutout alpha so fins render sharp with zero blur.
 */
function createFlameFinMaps(anisotropy = 8) {
  const w = 256;
  const h = 256;
  const colorCanvas = document.createElement('canvas');
  const alphaCanvas = document.createElement('canvas');
  colorCanvas.width = alphaCanvas.width = w;
  colorCanvas.height = alphaCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d');
  const aCtx = alphaCanvas.getContext('2d');

  // Warm gold base (#F0BE50) -> pale champagne (#FFE8AA) -> crisp cream-white tips (#FFF8DC)
  const colGrad = cCtx.createLinearGradient(0, h, 0, 0);
  colGrad.addColorStop(0.0, '#F0BE50');
  colGrad.addColorStop(0.36, '#FFE8AA');
  colGrad.addColorStop(0.76, '#FFF4D0');
  colGrad.addColorStop(1.0, '#FFF8DC');
  cCtx.fillStyle = colGrad;
  cCtx.fillRect(0, 0, w, h);

  // Sharp internal flame ridges for sculpted definition
  for (let i = 0; i < 26; i++) {
    const x0 = (i / 25) * w;
    const x1 = x0 + (Math.random() - 0.5) * 26;
    cCtx.strokeStyle = i % 2 === 0 ? 'rgba(255, 252, 236, 0.72)' : 'rgba(236, 182, 68, 0.42)';
    cCtx.lineWidth = 2 + Math.random() * 2.5;
    cCtx.beginPath();
    cCtx.moveTo(x0, h);
    cCtx.quadraticCurveTo((x0 + x1) * 0.5 - 12, h * 0.5, x1, 0);
    cCtx.stroke();
  }

  // Crisp binary-sharp flame tongues (used with alphaTest for zero blurry fringes)
  aCtx.fillStyle = '#000000';
  aCtx.fillRect(0, 0, w, h);
  aCtx.fillStyle = '#ffffff';
  const drawSharpTongue = (cx, baseW, peakY, lean) => {
    aCtx.beginPath();
    aCtx.moveTo(cx - baseW * 0.5, h);
    aCtx.quadraticCurveTo(cx - baseW * 0.28 + lean * 0.25, h * 0.48, cx + lean, peakY);
    aCtx.quadraticCurveTo(cx + baseW * 0.22 + lean * 0.55, h * 0.48, cx + baseW * 0.5, h);
    aCtx.closePath();
    aCtx.fill();
  };
  drawSharpTongue(w * 0.24, w * 0.46, h * 0.28, -22);
  drawSharpTongue(w * 0.5, w * 0.58, h * 0.03, -34);
  drawSharpTongue(w * 0.74, w * 0.42, h * 0.2, -42);

  const map = new THREE.CanvasTexture(colorCanvas);
  const alphaMap = new THREE.CanvasTexture(alphaCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, alphaMap].forEach((t) => {
    t.anisotropy = anisotropy;
  });
  return { map, alphaMap };
}

/**
 * Converts a grayscale height canvas into a tangent-space normal map.
 */
function heightToNormalMap(heightCanvas, strength = 2.0) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = w;
  normalCanvas.height = h;
  const nCtx = normalCanvas.getContext('2d');
  const dstImg = nCtx.createImageData(w, h);
  const dst = dstImg.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx =
        sample(x + 1, y - 1) +
        2 * sample(x + 1, y) +
        sample(x + 1, y + 1) -
        (sample(x - 1, y - 1) + 2 * sample(x - 1, y) + sample(x - 1, y + 1));
      const dy =
        sample(x - 1, y + 1) +
        2 * sample(x, y + 1) +
        sample(x + 1, y + 1) -
        (sample(x - 1, y - 1) + 2 * sample(x, y - 1) + sample(x + 1, y - 1));
      const dz = 1.0 / strength;
      const len = Math.hypot(dx, dy, dz) || 1;
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  nCtx.putImageData(dstImg, 0, 0);
  return new THREE.CanvasTexture(normalCanvas);
}

/**
 * Dark forged iron samurai armor with micro-scratches, edge wear, and hammered pitting.
 */
function createIronArmorMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  [albedo, bump, rough].forEach((c) => {
    c.width = c.height = size;
  });
  const aCtx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');
  const rCtx = rough.getContext('2d');

  aCtx.fillStyle = '#1c1c1e';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#585858';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 480; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 8 + Math.random() * 44;
    const ang = Math.random() * Math.PI * 2;
    aCtx.strokeStyle = Math.random() > 0.35 ? 'rgba(205,208,214,0.22)' : 'rgba(8,8,10,0.4)';
    aCtx.lineWidth = 0.8 + Math.random() * 1.3;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    aCtx.stroke();

    bCtx.strokeStyle = 'rgba(30,30,30,0.55)';
    bCtx.lineWidth = 1.2;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bCtx.stroke();

    rCtx.strokeStyle = 'rgba(215,215,215,0.45)';
    rCtx.lineWidth = 1.2;
    rCtx.beginPath();
    rCtx.moveTo(x, y);
    rCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    rCtx.stroke();
  }

  const map = new THREE.CanvasTexture(albedo);
  const bumpMap = new THREE.CanvasTexture(bump);
  const roughnessMap = new THREE.CanvasTexture(rough);
  const normalMap = heightToNormalMap(bump, 2.0);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap, roughnessMap, normalMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
  });
  return { map, bumpMap, roughnessMap, normalMap };
}

/**
 * Matte charcoal samurai cloth weave with subtle temple dust scuffs.
 */
function createFabricWeaveMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  [albedo, bump, rough].forEach((c) => {
    c.width = c.height = size;
  });
  const aCtx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');
  const rCtx = rough.getContext('2d');

  aCtx.fillStyle = '#161619';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e5e5e5';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    aCtx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.16)';
    aCtx.fillRect(0, y, size, 2);
    bCtx.fillStyle = y % 8 === 0 ? 'rgba(190,190,190,0.28)' : 'rgba(60,60,60,0.28)';
    bCtx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 6) {
    aCtx.fillStyle = x % 12 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.12)';
    aCtx.fillRect(x, 0, 2, size);
  }
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    aCtx.fillStyle = 'rgba(130, 98, 70, 0.08)';
    aCtx.beginPath();
    aCtx.arc(x, y, 1 + Math.random() * 5, 0, Math.PI * 2);
    aCtx.fill();
  }

  const map = new THREE.CanvasTexture(albedo);
  const bumpMap = new THREE.CanvasTexture(bump);
  const roughnessMap = new THREE.CanvasTexture(rough);
  const normalMap = heightToNormalMap(bump, 1.8);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap, roughnessMap, normalMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    t.anisotropy = anisotropy;
  });
  return { map, bumpMap, roughnessMap, normalMap };
}

/**
 * Black diamond-wrapped katana hilt (tsuka) with gold rayskin underlay.
 */
function createTsukaWrapTexture(anisotropy = 8) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');

  // Gold rayskin base
  ctx.fillStyle = '#c89b38';
  ctx.fillRect(0, 0, size, size);

  // Diagonal criss-cross black cord wraps leaving crisp gold diamonds
  ctx.strokeStyle = '#141416';
  ctx.lineWidth = 22;
  for (let i = -size; i < size * 2; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + size, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Warm skin tone with glowing golden lightning veins for forearms & neck.
 */
function createDragonVeinSkinMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const emissive = document.createElement('canvas');
  [albedo, emissive].forEach((c) => {
    c.width = c.height = size;
  });
  const aCtx = albedo.getContext('2d');
  const eCtx = emissive.getContext('2d');

  aCtx.fillStyle = '#e5be9e';
  aCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  const drawVein = (x0, y0, dirX) => {
    let x = x0;
    let y = y0;
    eCtx.strokeStyle = '#ffbe2b';
    eCtx.lineWidth = 4;
    eCtx.shadowColor = '#ff8c00';
    eCtx.shadowBlur = 10;
    eCtx.beginPath();
    eCtx.moveTo(x, y);
    for (let i = 0; i < 6; i++) {
      x += dirX * (14 + Math.random() * 18);
      y += (Math.random() - 0.35) * 28;
      eCtx.lineTo(x, y);
    }
    eCtx.stroke();
  };
  drawVein(120, 290, 1);
  const drawCheekVein = () => {};
  // Cheek lightning lines removed per request for a clean face

  const map = new THREE.CanvasTexture(albedo);
  const emissiveMap = new THREE.CanvasTexture(emissive);
  map.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  [map, emissiveMap].forEach((t) => {
    t.anisotropy = anisotropy;
  });
  return { map, emissiveMap };
}

/**
 * Crisp stylized anime-Roblox face texture: fierce furrowed brows,
 * white sclera, black outlines, bright glowing amber eyes, nose/mouth shading,
 * and glowing golden lightning cracks on both cheeks.
 */
function createFaceMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const emissive = document.createElement('canvas');
  [albedo, emissive].forEach((c) => {
    c.width = c.height = size;
  });
  const aCtx = albedo.getContext('2d');
  const eCtx = emissive.getContext('2d');

  aCtx.fillStyle = '#e5be9e';
  aCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  [164, 348].forEach((cx, idx) => {
    const side = idx === 0 ? -1 : 1;
    // White sclera with crisp black outline
    aCtx.fillStyle = '#ffffff';
    aCtx.beginPath();
    aCtx.moveTo(cx - 56, 214);
    aCtx.lineTo(cx + 56, 214);
    aCtx.lineTo(cx + 48, 258);
    aCtx.lineTo(cx - 48, 258);
    aCtx.closePath();
    aCtx.fill();
    aCtx.strokeStyle = '#111111';
    aCtx.lineWidth = 8;
    aCtx.stroke();

    // Bright glowing amber-gold iris
    const irisGrad = aCtx.createRadialGradient(cx, 236, 5, cx, 236, 30);
    irisGrad.addColorStop(0, '#fff7b0');
    irisGrad.addColorStop(0.55, '#ffaa00');
    irisGrad.addColorStop(1, '#c85a00');
    aCtx.fillStyle = irisGrad;
    aCtx.beginPath();
    aCtx.arc(cx, 236, 25, 0, Math.PI * 2);
    aCtx.fill();

    // Pupil & bright catchlight
    aCtx.fillStyle = '#140c04';
    aCtx.beginPath();
    aCtx.arc(cx, 236, 10, 0, Math.PI * 2);
    aCtx.fill();
    aCtx.fillStyle = '#ffffff';
    aCtx.beginPath();
    aCtx.arc(cx - 8, 226, 6, 0, Math.PI * 2);
    aCtx.fill();

    // Emissive Iris glow
    eCtx.fillStyle = '#ffbb18';
    eCtx.beginPath();
    eCtx.arc(cx, 236, 24, 0, Math.PI * 2);
    eCtx.fill();

    // Angry furrowed eyebrows
    aCtx.strokeStyle = '#121010';
    aCtx.lineWidth = 15;
    aCtx.lineCap = 'round';
    aCtx.beginPath();
    aCtx.moveTo(cx - side * 58, 198);
    aCtx.lineTo(cx + side * 54, 174);
    aCtx.stroke();
  });

  // Subtle nose & determined mouth shading
  aCtx.fillStyle = 'rgba(130, 82, 54, 0.38)';
  aCtx.beginPath();
  aCtx.arc(256, 294, 8, 0, Math.PI * 2);
  aCtx.fill();
  aCtx.strokeStyle = '#5c3422';
  aCtx.lineWidth = 6.5;
  aCtx.lineCap = 'round';
  aCtx.beginPath();
  aCtx.moveTo(212, 356);
  aCtx.quadraticCurveTo(256, 344, 300, 356);
  aCtx.stroke();

  // Clean skin under the eyes (diagonal golden cheek lines removed)

  const map = new THREE.CanvasTexture(albedo);
  const emissiveMap = new THREE.CanvasTexture(emissive);
  map.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  [map, emissiveMap].forEach((t) => {
    t.anisotropy = anisotropy;
  });
  return { map, emissiveMap };
}

/**
 * Procedural layered anime hair map with subtle black-to-dark-brown variation.
 */
function createHairMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const rough = document.createElement('canvas');
  [albedo, rough].forEach((c) => {
    c.width = c.height = size;
  });
  const aCtx = albedo.getContext('2d');
  const rCtx = rough.getContext('2d');

  aCtx.fillStyle = '#141212';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#9e9e9e';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = Math.random() * size;
    const w = 1 + Math.random() * 2.5;
    const tone = Math.random();
    aCtx.fillStyle =
      tone > 0.72
        ? 'rgba(54, 36, 26, 0.42)'
        : tone > 0.35
        ? 'rgba(28, 22, 20, 0.55)'
        : 'rgba(10, 10, 12, 0.6)';
    aCtx.fillRect(x, 0, w, size);

    const rv = 110 + Math.floor(Math.random() * 110);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, 0, w, size);
  }

  const map = new THREE.CanvasTexture(albedo);
  const roughnessMap = new THREE.CanvasTexture(rough);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, roughnessMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
  });
  return { map, roughnessMap };
}

/**
 * Weathered stone temple ruins floor map.
 */
function createRuinsStoneMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  [albedo, bump].forEach((c) => {
    c.width = c.height = size;
  });
  const aCtx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');

  aCtx.fillStyle = '#4e4238';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 32;
    for (let c = -1; c < 6; c++) {
      const x = c * 110 + offset;
      const y = r * rowH;
      const shade = (Math.random() - 0.5) * 18;
      aCtx.fillStyle = `rgb(${84 + shade}, ${71 + shade}, ${60 + shade})`;
      aCtx.fillRect(x + 2, y + 2, 106, rowH - 4);
      aCtx.strokeStyle = '#28201a';
      aCtx.lineWidth = 3;
      aCtx.strokeRect(x + 2, y + 2, 106, rowH - 4);

      bCtx.fillStyle = `rgb(${135 + shade}, ${135 + shade}, ${135 + shade})`;
      bCtx.fillRect(x + 3, y + 3, 104, rowH - 6);
    }
  }

  const map = new THREE.CanvasTexture(albedo);
  const normalMap = heightToNormalMap(bump, 2.0);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, normalMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 4);
    t.anisotropy = anisotropy;
  });
  return { map, normalMap };
}

function createBeveledBlock(w, h, d, bevel = 0.032, mat) {
  const hw = Math.max(0.01, w / 2 - bevel);
  const hh = Math.max(0.01, h / 2 - bevel);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, d - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4
  });
  geo.center();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createSoftGlowSprite(inner, mid, outer) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

export default function App() {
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
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const anisotropy = renderer.capabilities.getMaxAnisotropy();
    const ironMaps = createIronArmorMaps(anisotropy);
    const fabricMaps = createFabricWeaveMaps(anisotropy);
    const veinSkinMaps = createDragonVeinSkinMaps(anisotropy);
    const faceMaps = createFaceMaps(anisotropy);
    const stoneMaps = createRuinsStoneMaps(anisotropy);
    const hairMaps = createHairMaps(anisotropy);
    const tsukaTex = createTsukaWrapTexture(anisotropy);
    const dragonScaleMaps = createDragonScaleMaps(anisotropy);
    const flameFinMaps = createFlameFinMaps(anisotropy);

    // === HIGH-POLY PBR MATERIALS & SURFACE IMPERFECTIONS ===
    const ironArmorMat = new THREE.MeshStandardMaterial({
      color: 0x1c1c1e,
      map: ironMaps.map,
      normalMap: ironMaps.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      bumpMap: ironMaps.bumpMap,
      bumpScale: 0.02,
      roughnessMap: ironMaps.roughnessMap,
      roughness: 0.3,
      metalness: 0.85
    });

    const clothMat = new THREE.MeshStandardMaterial({
      color: 0x161619,
      map: fabricMaps.map,
      normalMap: fabricMaps.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      bumpMap: fabricMaps.bumpMap,
      bumpScale: 0.015,
      roughnessMap: fabricMaps.roughnessMap,
      roughness: 0.9,
      metalness: 0.04
    });

    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xd4a037,
      roughness: 0.25,
      metalness: 0.9
    });

    const skinMat = new THREE.MeshStandardMaterial({
      map: veinSkinMaps.map,
      emissive: new THREE.Color(0xffaa00),
      emissiveMap: veinSkinMaps.emissiveMap,
      emissiveIntensity: 1.35,
      roughness: 0.62,
      metalness: 0.03
    });

    const faceMat = new THREE.MeshStandardMaterial({
      map: faceMaps.map,
      emissive: new THREE.Color(0xffbb22),
      emissiveMap: faceMaps.emissiveMap,
      emissiveIntensity: 0.85,
      roughness: 0.54,
      metalness: 0.02
    });

    const hairMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hairMaps.map,
      roughnessMap: hairMaps.roughnessMap,
      roughness: 0.72,
      metalness: 0.14
    });

    const dragonScaleMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: dragonScaleMaps.map,
      normalMap: dragonScaleMaps.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      bumpMap: dragonScaleMaps.bumpMap,
      bumpScale: 0.016,
      roughnessMap: dragonScaleMaps.roughnessMap,
      roughness: 0.34,
      metalness: 0.14,
      emissive: new THREE.Color(0xffe8aa),
      emissiveMap: dragonScaleMaps.emissiveMap,
      emissiveIntensity: 0.22,
      clearcoat: 0.38,
      clearcoatRoughness: 0.28
    });

    const dragonFlameMat = new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      map: flameFinMaps.map,
      alphaMap: flameFinMaps.alphaMap,
      alphaTest: 0.38,
      transparent: false,
      depthWrite: true,
      emissive: new THREE.Color(0xffe8aa),
      emissiveMap: flameFinMaps.map,
      emissiveIntensity: 0.34,
      roughness: 0.32,
      metalness: 0.12,
      side: THREE.DoubleSide
    });

    const dragonAntlerMat = new THREE.MeshStandardMaterial({
      color: 0xf0be50,
      emissive: new THREE.Color(0xffe8aa),
      emissiveIntensity: 0.14,
      roughness: 0.32,
      metalness: 0.28
    });

    const dragonFangMat = new THREE.MeshStandardMaterial({
      color: 0xfffdf2,
      emissive: new THREE.Color(0xfff4d0),
      emissiveIntensity: 0.16,
      roughness: 0.2,
      metalness: 0.08
    });

    const steelSpineMat = new THREE.MeshStandardMaterial({
      color: 0x2a2a2a,
      metalness: 0.9,
      roughness: 0.25
    });

    const fieryEdgeMat = new THREE.MeshBasicMaterial({
      color: 0xff8818,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    const tsukaMat = new THREE.MeshStandardMaterial({
      map: tsukaTex,
      roughness: 0.78,
      metalness: 0.15
    });

    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneMaps.map,
      normalMap: stoneMaps.normalMap,
      roughness: 0.88,
      metalness: 0.05
    });

    const allMaterials = [
      ironArmorMat,
      clothMat,
      goldTrimMat,
      skinMat,
      faceMat,
      hairMat,
      dragonScaleMat,
      dragonFlameMat,
      steelSpineMat,
      stoneMat
    ];

    // === GLOBAL ILLUMINATION & LIGHTING ===
    const hemiLight = new THREE.HemisphereLight(0xffd29a, 0x2b1d14, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe4bd, 1.9);
    keyLight.position.set(4.5, 7.2, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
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

    // === DRAGON BOY CHARACTER RIG ===
    const dragonBoy = new THREE.Group();
    dragonBoy.name = 'dragonBoy';
    scene.add(dragonBoy);

    const createLeg = (side) => {
      const leg = new THREE.Group();
      leg.name = side < 0 ? 'rightLeg' : 'leftLeg';
      leg.position.set(side * 0.24, 0.78, 0);

      const thigh = createBeveledBlock(0.32, 0.42, 0.34, 0.03, clothMat);
      thigh.position.set(0, -0.2, 0);
      leg.add(thigh);

      const kneePlate = createBeveledBlock(0.24, 0.16, 0.08, 0.018, ironArmorMat);
      kneePlate.position.set(0, -0.36, 0.17);
      leg.add(kneePlate);

      const kTrim = createBeveledBlock(0.25, 0.03, 0.09, 0.008, goldTrimMat);
      kTrim.position.set(0, -0.07, 0);
      kneePlate.add(kTrim);

      const shin = createBeveledBlock(0.3, 0.34, 0.32, 0.025, clothMat);
      shin.position.set(0, -0.52, 0);
      leg.add(shin);

      const sandal = createBeveledBlock(0.38, 0.12, 0.48, 0.024, ironArmorMat);
      sandal.position.set(0, -0.72, 0.05);
      leg.add(sandal);

      return leg;
    };
    const rightLeg = createLeg(-1);
    const leftLeg = createLeg(1);
    dragonBoy.add(rightLeg, leftLeg);

    // --- TORSO ---
    const torso = new THREE.Group();
    torso.name = 'torso';
    torso.position.set(0, 0.78, 0);
    dragonBoy.add(torso);

    const giBody = createBeveledBlock(0.84, 0.88, 0.48, 0.038, clothMat);
    giBody.position.set(0, 0.44, 0);
    torso.add(giBody);

    // V-shaped crossed kimono collar edged in weathered gold
    [-1, 1].forEach((side) => {
      const collar = createBeveledBlock(0.14, 0.56, 0.06, 0.012, clothMat);
      collar.position.set(side * 0.14, 0.62, 0.245);
      collar.rotation.z = side * 0.42;
      torso.add(collar);

      const collarTrim = createBeveledBlock(0.032, 0.56, 0.07, 0.006, goldTrimMat);
      collarTrim.position.set(side * 0.09, 0.62, 0.252);
      collarTrim.rotation.z = side * 0.42;
      torso.add(collarTrim);
    });

    // Fabric Obi Belt with front knot
    const obi = createBeveledBlock(0.88, 0.18, 0.52, 0.02, clothMat);
    obi.position.set(0, 0.08, 0);
    torso.add(obi);
    const obiKnot = createBeveledBlock(0.2, 0.16, 0.12, 0.02, goldTrimMat);
    obiKnot.position.set(0, 0.08, 0.26);
    torso.add(obiKnot);

    // Flared waist armor tassets / tattered flaps
    const flapGroup = new THREE.Group();
    flapGroup.position.set(0, 0.04, 0);
    torso.add(flapGroup);
    [-1, 1].forEach((side) => {
      const tasset = createBeveledBlock(0.28, 0.36, 0.08, 0.016, ironArmorMat);
      tasset.position.set(side * 0.38, -0.14, 0.14);
      tasset.rotation.z = side * 0.26;
      flapGroup.add(tasset);

      const tTrim = createBeveledBlock(0.29, 0.035, 0.09, 0.008, goldTrimMat);
      tTrim.position.set(0, -0.16, 0);
      tasset.add(tTrim);
    });

    // --- HEAD (Clean Unobstructed Face + Hair Strictly Behind & Above Forehead) ---
    const head = new THREE.Group();
    head.name = 'head';
    head.position.set(0, 0.88, 0);
    torso.add(head);

    const headBlock = createBeveledBlock(0.52, 0.52, 0.5, 0.11, skinMat);
    headBlock.position.set(0, 0.26, 0);
    head.add(headBlock);

    // Subtle rounded jawline so the face looks sculpted rather than square
    const jawCurve = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 16), skinMat);
    jawCurve.scale.set(1.02, 0.62, 0.88);
    jawCurve.position.set(0, 0.11, 0.02);
    head.add(jawCurve);

    // Dedicated front-only (+Z) CanvasTexture face plane — 100% clear of hair clipping
    const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.4), faceMat);
    facePlane.position.set(0, 0.26, 0.258);
    head.add(facePlane);

    // Soft glowing eye aura sprites toned down so dark pupils remain clearly visible
    [-0.088, 0.088].forEach((ex) => {
      const eyeGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createSoftGlowSprite('rgba(255,245,180,0.85)', 'rgba(255,175,20,0.35)', 'rgba(255,120,0,0)'),
          transparent: true,
          opacity: 0.32,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      eyeGlow.scale.set(0.14, 0.095, 1);
      eyeGlow.position.set(ex, 0.275, 0.272);
      head.add(eyeGlow);
    });

    // Smooth rounded anime hair dome covering top, back & sides (zero bald spots, clears face)
    const hairBackDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.325, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    hairBackDome.scale.set(1.06, 0.96, 1.0);
    hairBackDome.position.set(0, 0.34, -0.055);
    hairBackDome.rotation.x = -0.18;
    hairBackDome.castShadow = true;
    head.add(hairBackDome);

    // Clean black beveled top scalp cap covering the front/side top corners of the head
    const hairTopCap = createBeveledBlock(0.55, 0.14, 0.51, 0.045, hairMat);
    hairTopCap.position.set(0, 0.495, -0.01);
    hairTopCap.castShadow = true;
    head.add(hairTopCap);

    // Lower back nape fill kept strictly behind the head so it never clips the forehead
    const hairNapeFill = new THREE.Mesh(new THREE.SphereGeometry(0.245, 22, 16), hairMat);
    hairNapeFill.scale.set(0.96, 0.68, 0.52);
    hairNapeFill.position.set(0, 0.21, -0.22);
    hairNapeFill.castShadow = true;
    head.add(hairNapeFill);

    // Reusable curved tapered anime hair lock geometry
    const createCurvedLock = (width = 0.09, length = 0.36, curve = 0.14) => {
      const s = new THREE.Shape();
      s.moveTo(-width, 0);
      s.quadraticCurveTo(-width * 0.85, length * 0.45, curve, length);
      s.quadraticCurveTo(width * 0.6, length * 0.52, width, 0);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, {
        depth: width * 0.52,
        bevelEnabled: true,
        bevelThickness: width * 0.18,
        bevelSize: width * 0.14,
        bevelSegments: 2,
        curveSegments: 10
      });
      g.center();
      return g;
    };

    const lockLg = createCurvedLock(0.11, 0.44, 0.16);
    const lockMd = createCurvedLock(0.088, 0.34, 0.11);
    const lockSm = createCurvedLock(0.065, 0.22, 0.06);

    const addHairLock = (geo, x, y, z, rx, ry, rz, sx = 1, sy = 1, sz = 1) => {
      const strand = new THREE.Mesh(geo, hairMat);
      strand.position.set(x, y, z);
      strand.rotation.set(rx, ry, rz);
      strand.scale.set(sx, sy, sz);
      strand.castShadow = true;
      head.add(strand);
    };

    // Dense layered anime hair: front bangs (clear of eyes/brows), swept crown spikes, side locks & full back fill
    // Front bangs framing the forehead edge (tips end above brows y >= 0.34)
    addHairLock(lockSm, -0.21, 0.44, 0.255, 0.18, 0.24, 0.38, 0.92, 0.88, 0.85);
    addHairLock(lockSm, -0.12, 0.455, 0.27, 0.22, 0.12, 0.18, 0.88, 0.9, 0.82);
    addHairLock(lockSm, -0.03, 0.465, 0.275, 0.24, 0.0, 0.06, 0.84, 0.86, 0.8);
    addHairLock(lockSm, 0.06, 0.46, 0.275, 0.22, -0.08, -0.1, 0.86, 0.88, 0.82);
    addHairLock(lockSm, 0.15, 0.45, 0.268, 0.2, -0.16, -0.24, 0.9, 0.9, 0.84);
    addHairLock(lockSm, 0.22, 0.435, 0.25, 0.16, -0.28, -0.4, 0.92, 0.9, 0.85);

    // Swept crown & upper anime spikes (varied lengths & angles)
    addHairLock(lockLg, -0.18, 0.58, 0.08, -0.42, 0.3, 0.58, 0.98, 1.04, 0.92);
    addHairLock(lockLg, -0.04, 0.63, 0.02, -0.52, 0.08, 0.24, 1.06, 1.12, 0.98);
    addHairLock(lockLg, 0.11, 0.61, 0.04, -0.48, -0.16, -0.32, 1.02, 1.08, 0.94);
    addHairLock(lockLg, 0.22, 0.56, -0.04, -0.56, -0.32, -0.62, 0.94, 1.0, 0.9);
    addHairLock(lockMd, -0.24, 0.54, -0.08, -0.64, 0.4, 0.68, 0.95, 1.02, 0.92);
    addHairLock(lockMd, -0.08, 0.59, -0.14, -0.78, 0.12, 0.22, 1.05, 1.08, 0.95);
    addHairLock(lockMd, 0.08, 0.59, -0.15, -0.82, -0.14, -0.18, 1.04, 1.06, 0.95);
    addHairLock(lockMd, 0.21, 0.53, -0.12, -0.72, -0.36, -0.58, 0.96, 1.0, 0.92);

    // Side temple & cheek-framing locks (strictly behind front face plane)
    [-1, 1].forEach((side) => {
      addHairLock(lockMd, side * 0.28, 0.36, 0.12, 0.14, side * -0.4, side * -0.22, 0.9, 1.04, 0.85);
      addHairLock(lockMd, side * 0.295, 0.31, 0.01, -0.08, side * -0.24, side * -0.3, 0.92, 1.02, 0.9);
      addHairLock(lockLg, side * 0.285, 0.29, -0.12, -0.28, side * -0.18, side * -0.36, 0.88, 0.92, 0.88);
    });

    // Dense lower & upper back hair layers covering nape cleanly
    for (let i = 0; i < 9; i++) {
      const u = i / 8 - 0.5;
      addHairLock(
        i % 2 === 0 ? lockLg : lockMd,
        u * 0.52,
        0.34 - Math.abs(u) * 0.06,
        -0.255 + Math.abs(u) * 0.08,
        -2.45 - Math.abs(u) * 0.14,
        u * 0.65,
        u * -0.36,
        0.96,
        1.0 + (i % 2) * 0.12,
        0.9
      );
    }
    for (let i = 0; i < 6; i++) {
      const u = i / 5 - 0.5;
      addHairLock(
        lockMd,
        u * 0.42,
        0.2,
        -0.275 + Math.abs(u) * 0.05,
        -2.72,
        u * 0.5,
        u * -0.22,
        0.92,
        0.96,
        0.88
      );
    }

    // --- ARMS, LAYERED PAULDRONS, WRAPPED BRACERS & GLOVED HANDS ---
    const createArm = (side) => {
      const arm = new THREE.Group();
      arm.name = side < 0 ? 'rightArm' : 'leftArm';
      arm.position.set(side * 0.56, 0.72, 0);

      // Layered 3-plate curved iron shoulder pauldrons with weathered gold trim
      for (let p = 0; p < 3; p++) {
        const plate = createBeveledBlock(0.32 + p * 0.02, 0.14, 0.42, 0.022, ironArmorMat);
        plate.position.set(side * (0.04 + p * 0.048), 0.08 - p * 0.135, 0);
        plate.rotation.z = side * -(0.22 + p * 0.06);
        arm.add(plate);

        const trim = createBeveledBlock(0.33 + p * 0.02, 0.028, 0.43, 0.007, goldTrimMat);
        trim.position.set(0, -0.06, 0);
        plate.add(trim);
      }

      // Upper arm cloth sleeve
      const upperArm = createBeveledBlock(0.28, 0.3, 0.3, 0.028, clothMat);
      upperArm.position.set(0, -0.16, 0);
      arm.add(upperArm);

      // Exposed forearm with subtle glowing dragon-vein skin texture
      const forearm = createBeveledBlock(0.25, 0.28, 0.26, 0.026, skinMat);
      forearm.position.set(0, -0.4, 0);
      arm.add(forearm);

      // Criss-cross wrapped bracer & gold cuff
      const bracer = createBeveledBlock(0.275, 0.18, 0.285, 0.022, ironArmorMat);
      bracer.position.set(0, -0.44, 0);
      arm.add(bracer);

      [-0.04, 0.04].forEach((by, idx) => {
        const wrap = createBeveledBlock(0.285, 0.026, 0.295, 0.006, idx === 0 ? clothMat : goldTrimMat);
        wrap.position.set(0, by, 0);
        wrap.rotation.z = idx === 0 ? 0.12 : -0.12;
        bracer.add(wrap);
      });

      // Distinct dark gloved hand pivot
      const wrist = new THREE.Group();
      wrist.position.set(0, -0.58, 0);
      arm.add(wrist);

      const palm = createBeveledBlock(0.23, 0.18, 0.23, 0.026, clothMat);
      palm.position.set(0, -0.03, 0.01);
      wrist.add(palm);

      const knuckles = createBeveledBlock(0.235, 0.09, 0.12, 0.018, ironArmorMat);
      knuckles.position.set(0, -0.05, 0.09);
      wrist.add(knuckles);

      arm.userData.wrist = wrist;
      return arm;
    };

    const rightArm = createArm(-1);
    const leftArm = createArm(1);
    rightArm.rotation.set(-0.56, -0.12, 0.18);
    leftArm.rotation.set(-0.32, 0.16, -0.14);
    torso.add(rightArm, leftArm);

    // --- CURVED SAMURAI KATANA (Mounted Directly Inside Gloved Right Hand) ---
    const katana = new THREE.Group();
    katana.name = 'katana';
    katana.position.set(0, -0.04, 0.04);
    katana.rotation.set(0.08, 0.24, -0.06);
    rightArm.userData.wrist.add(katana);

    // Diamond-wrapped handle (tsuka) passing straight through the gloved right fingers
    const tsukaGeo = new THREE.CylinderGeometry(0.046, 0.052, 0.56, 16);
    tsukaGeo.rotateX(Math.PI / 2);
    const tsuka = new THREE.Mesh(tsukaGeo, tsukaMat);
    tsuka.scale.set(0.84, 1.12, 1.0);
    tsuka.position.set(0, 0, -0.1);
    tsuka.castShadow = true;
    katana.add(tsuka);

    const pommelGeo = new THREE.CylinderGeometry(0.05, 0.046, 0.045, 16);
    pommelGeo.rotateX(Math.PI / 2);
    const pommel = new THREE.Mesh(pommelGeo, goldTrimMat);
    pommel.scale.set(0.86, 1.12, 1.0);
    pommel.position.set(0, 0, -0.39);
    katana.add(pommel);

    // Circular weathered-gold handguard (tsuba) & collar (habaki)
    const tsubaGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.03, 28);
    tsubaGeo.rotateX(Math.PI / 2);
    const tsuba = new THREE.Mesh(tsubaGeo, goldTrimMat);
    tsuba.position.set(0, 0.01, 0.185);
    tsuba.castShadow = true;
    katana.add(tsuba);

    const habaki = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.095, 0.085), goldTrimMat);
    habaki.position.set(0, 0.018, 0.23);
    katana.add(habaki);

    // Curved tapered dark steel blade spine aligned from z = 0.20 to tip z = 2.48, y = 0.24
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0.2, -0.025);
    bladeShape.quadraticCurveTo(1.38, -0.015, 2.3, 0.145);
    bladeShape.lineTo(2.48, 0.24);
    bladeShape.lineTo(2.26, 0.255);
    bladeShape.quadraticCurveTo(1.32, 0.085, 0.2, 0.068);
    bladeShape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.005,
      bevelSegments: 2
    });
    bladeGeo.translate(0, 0, -0.011);
    bladeGeo.rotateY(-Math.PI / 2);
    const katanaBlade = new THREE.Mesh(bladeGeo, steelSpineMat);
    katanaBlade.castShadow = true;
    katana.add(katanaBlade);

    // Glowing molten-orange fiery cutting edge hugging the curved blade & tip
    const edgeShape = new THREE.Shape();
    edgeShape.moveTo(0.2, -0.042);
    edgeShape.quadraticCurveTo(1.38, -0.032, 2.34, 0.13);
    edgeShape.lineTo(2.5, 0.24);
    edgeShape.lineTo(2.3, 0.185);
    edgeShape.quadraticCurveTo(1.38, 0.02, 0.2, 0.0);
    edgeShape.closePath();

    const edgeGeo = new THREE.ExtrudeGeometry(edgeShape, {
      depth: 0.016,
      bevelEnabled: false
    });
    edgeGeo.translate(0, 0, -0.008);
    edgeGeo.rotateY(-Math.PI / 2);
    const katanaFieryEdge = new THREE.Mesh(edgeGeo, fieryEdgeMat);
    katana.add(katanaFieryEdge);

    // --- DRAGON COIL (Higher/Wider S-Coil, Golden-Bronze Scales, Layered Molten Fins) ---
    const dragonCoil = new THREE.Group();
    dragonCoil.name = 'dragonCoil';
    dragonCoil.visible = false;
    dragonCoil.scale.setScalar(0.001);
    dragonBoy.add(dragonCoil);

    // Keep S-coil behind & above Krish while arcing the head cleanly IN FRONT OF and ABOVE him
    const coilPoints = [
      new THREE.Vector3(-0.32, 3.08, 1.12),
      new THREE.Vector3(-1.12, 4.18, -0.15),
      new THREE.Vector3(0.22, 4.98, -1.58),
      new THREE.Vector3(2.65, 4.02, -1.56),
      new THREE.Vector3(2.85, 2.02, -1.06),
      new THREE.Vector3(1.15, 1.25, -1.62),
      new THREE.Vector3(-1.68, 1.55, -1.32),
      new THREE.Vector3(-2.82, 2.85, -1.65),
      new THREE.Vector3(-2.15, 4.15, -2.02)
    ];
    const dragonCurve = new THREE.CatmullRomCurve3(coilPoints);

    // Smooth tapered TubeGeometry helper for antler horns & curved whiskers
    const createTaperedTubeGeo = (curve, tSegs = 22, rSegs = 8, rStart = 0.036, rEnd = 0.005) => {
      const g = new THREE.TubeGeometry(curve, tSegs, 1.0, rSegs, false);
      const pos = g.attributes.position;
      const _c = new THREE.Vector3();
      const _p = new THREE.Vector3();
      for (let i = 0; i <= tSegs; i++) {
        const u = i / tSegs;
        curve.getPointAt(u, _c);
        const rad = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(u, 0.86));
        for (let j = 0; j <= rSegs; j++) {
          const idx = i * (rSegs + 1) + j;
          _p.fromBufferAttribute(pos, idx).sub(_c).multiplyScalar(rad).add(_c);
          pos.setXYZ(idx, _p.x, _p.y, _p.z);
        }
      }
      g.computeVertexNormals();
      return g;
    };

    // Single seamless high-poly tapered TubeGeometry (180 tubular x 32 radial segments)
    const tubSegs = 180;
    const radSegs = 32;
    const bodyGeo = new THREE.TubeGeometry(dragonCurve, tubSegs, 0.29, radSegs, false);
    const bPos = bodyGeo.attributes.position;
    const _v = new THREE.Vector3();
    for (let i = 0; i <= tubSegs; i++) {
      const t = i / tubSegs;
      const center = dragonCurve.getPointAt(t);
      const taper = Math.max(0.14, 1.16 - Math.pow(t, 1.22) * 1.02);
      for (let j = 0; j <= radSegs; j++) {
        const idx = i * (radSegs + 1) + j;
        _v.fromBufferAttribute(bPos, idx).sub(center).multiplyScalar(taper).add(center);
        bPos.setXYZ(idx, _v.x, _v.y, _v.z);
      }
    }
    bodyGeo.computeVertexNormals();
    const dragonBodyMesh = new THREE.Mesh(bodyGeo, dragonScaleMat);
    dragonBodyMesh.castShadow = true;
    dragonBodyMesh.receiveShadow = true;
    dragonCoil.add(dragonBodyMesh);

    // Subsurface pulsing molten-gold vein energy wave hugging the coiled body
    // Subtle pearlescent cream-gold scale shimmer hugging the coiled body
    const dragonVeinMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uBoost: { value: 0.35 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position + normal * 0.006;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uBoost;
        varying vec2 vUv;
        void main() {
          float pulseWave = pow(0.5 + 0.5 * sin(vUv.x * 16.0 - uTime * 3.8), 3.0);
          float veinNet = pow(abs(sin(vUv.x * 46.0 + sin(vUv.y * 18.84) * 1.6)), 10.0);
          float mask = veinNet * (0.2 + 0.65 * pulseWave);
          vec3 col = mix(vec3(0.94, 0.75, 0.31), vec3(1.0, 0.97, 0.86), pulseWave);
          gl_FragColor = vec4(col * mask * uBoost, mask * 0.22 * uBoost);
        }
      `
    });
    const dragonVeinShell = new THREE.Mesh(bodyGeo, dragonVeinMat);
    dragonCoil.add(dragonVeinShell);

    // Subtle whitish-gold shimmer particles drifting along the dragon's coil
    const bodySparkCount = 38;
    const bodySparkPos = new Float32Array(bodySparkCount * 3);
    for (let i = 0; i < bodySparkCount; i++) {
      const bp = dragonCurve.getPointAt(i / bodySparkCount);
      bodySparkPos[i * 3] = bp.x + (Math.random() - 0.5) * 0.48;
      bodySparkPos[i * 3 + 1] = bp.y + (Math.random() - 0.5) * 0.48;
      bodySparkPos[i * 3 + 2] = bp.z + (Math.random() - 0.5) * 0.48;
    }
    const bodySparkGeo = new THREE.BufferGeometry();
    bodySparkGeo.setAttribute('position', new THREE.BufferAttribute(bodySparkPos, 3));
    const bodySparks = new THREE.Points(
      bodySparkGeo,
      new THREE.PointsMaterial({
        map: createSoftGlowSprite('rgba(255,248,220,0.9)', 'rgba(240,190,80,0.55)', 'rgba(0,0,0,0)'),
        size: 0.12,
        transparent: true,
        opacity: 0.46,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    dragonCoil.add(bodySparks);

    // Curved translucent molten-gold flame-fin BufferGeometry with normalized 0..1 UVs
    const createFlameFinGeo = (width = 0.72, height = 0.62, sweep = 0.38, curl = 0.08) => {
      const uSegs = 6;
      const vSegs = 8;
      const verts = [];
      const uvs = [];
      const indices = [];
      for (let iv = 0; iv <= vSegs; iv++) {
        const v = iv / vSegs;
        for (let iu = 0; iu <= uSegs; iu++) {
          const u = iu / uSegs;
          const x = (u - 0.5) * width * (1.0 - v * 0.36) - sweep * Math.pow(v, 1.45);
          const y = -0.05 + v * height;
          const z = Math.sin(u * Math.PI) * width * 0.09 + Math.sin(v * Math.PI) * curl;
          verts.push(x, y, z);
          uvs.push(u, v);
        }
      }
      for (let iv = 0; iv < vSegs; iv++) {
        for (let iu = 0; iu < uSegs; iu++) {
          const a = iv * (uSegs + 1) + iu;
          const b = a + 1;
          const c = a + uSegs + 1;
          const d = c + 1;
          indices.push(a, b, c, b, d, c);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(indices);
      g.computeVertexNormals();
      return g;
    };

    const flameFinMainGeo = createFlameFinGeo(0.76, 0.72, 0.42, 0.07);
    const flameFinFlankGeo = createFlameFinGeo(0.58, 0.46, 0.32, 0.09);

    // Dual layered translucent flame mane sweeping seamlessly along the spine curve
    const finCount = 64;
    const _finFwd = new THREE.Vector3();
    const _finUp = new THREE.Vector3();
    const _finSide = new THREE.Vector3();
    const _worldUp = new THREE.Vector3(0, 1, 0);
    const _coilCenter = new THREE.Vector3(0, 3.0, -1.55);
    const _finMat4 = new THREE.Matrix4();

    for (let i = 0; i < finCount; i++) {
      const t = i / (finCount - 1);
      const pt = dragonCurve.getPointAt(t);
      const tan = dragonCurve.getTangentAt(t);
      const bodyR = Math.max(0.045, 0.29 * (1.16 - Math.pow(t, 1.22) * 1.02));
      const finScale = Math.max(0.32, 1.18 - t * 0.86);

      // Build stable tangent frame so local -X sweeps backward toward the tail and +Y rises from spine
      _finFwd.copy(tan).negate().normalize();
      _finUp.copy(_worldUp).addScaledVector(_finFwd, -_worldUp.dot(_finFwd));
      if (_finUp.lengthSq() < 0.02) {
        _finUp.subVectors(pt, _coilCenter).addScaledVector(_finFwd, -_finUp.dot(_finFwd));
      }
      _finUp.normalize();
      _finSide.crossVectors(_finFwd, _finUp).normalize();
      _finMat4.makeBasis(_finFwd, _finUp, _finSide);

      const fin = new THREE.Mesh(flameFinMainGeo, dragonFlameMat);
      fin.quaternion.setFromRotationMatrix(_finMat4);
      fin.position.copy(pt).addScaledVector(_finUp, bodyR * 0.52);
      fin.scale.set(finScale * 1.15, finScale * 1.05, finScale);
      dragonCoil.add(fin);

      // Secondary offset wispy flame flanks for layered translucent volume
      if (i % 2 === 0 && t < 0.88) {
        [-1, 1].forEach((side) => {
          const flank = new THREE.Mesh(flameFinFlankGeo, dragonFlameMat);
          flank.quaternion.setFromRotationMatrix(_finMat4);
          flank.rotateX(side * 0.42);
          flank.position
            .copy(pt)
            .addScaledVector(_finUp, bodyR * 0.46)
            .addScaledVector(_finSide, side * bodyR * 0.34);
          flank.scale.set(finScale * 0.96, finScale * 0.86, finScale);
          dragonCoil.add(flank);
        });
      }
    }

    // Layered molten-gold flame tufts at the tapered tail tip
    const tailTipPos = dragonCurve.getPointAt(1.0);
    const tailTan = dragonCurve.getTangentAt(1.0);
    const tailGroup = new THREE.Group();
    tailGroup.position.copy(tailTipPos);
    tailGroup.lookAt(tailTipPos.clone().add(tailTan));
    dragonCoil.add(tailGroup);
    [0, 1, 2, 3, 4].forEach((idx) => {
      const tuft = new THREE.Mesh(flameFinMainGeo, dragonFlameMat);
      const sc = 0.85 - idx * 0.1;
      tuft.scale.set(sc * 1.05, sc * 1.25, sc * 0.85);
      tuft.rotation.set(0.28 + idx * 0.16, Math.PI * 0.5 + (idx - 2) * 0.32, (idx - 2) * 0.24);
      tailGroup.add(tuft);
    });

    // Two clawed front limbs attached neatly to the upper coil
    [0.22, 0.38].forEach((lt, idx) => {
      const pt = dragonCurve.getPointAt(lt);
      const side = idx === 0 ? -1 : 1;
      const limb = new THREE.Group();
      limb.position.set(pt.x + side * 0.2, pt.y - 0.14, pt.z + 0.12);
      limb.rotation.set(0.55, 0, side * 0.42);
      limb.add(new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.5, 8), dragonScaleMat));
      [-0.048, 0, 0.048].forEach((cx) => {
        const claw = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.19, 6), dragonFangMat);
        claw.position.set(cx, -0.27, 0.06);
        claw.rotation.x = 0.72;
        limb.add(claw);
      });
      dragonCoil.add(limb);
    });

    // --- SHARPER SCULPTED EASTERN DRAGON HEAD (TAPERED SNOUT, NO BLOCKING SPHERE) ---
    const dHead = new THREE.Group();
    dHead.position.copy(coilPoints[0]);
    dHead.lookAt(new THREE.Vector3(0.0, 0.22, 5.4));
    dHead.scale.setScalar(1.86);
    dragonCoil.add(dHead);

    // Sculpted angular cranium & cheek armor plates blending into the neck
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.225, 24, 18), dragonScaleMat);
    cranium.scale.set(0.96, 0.78, 1.28);
    cranium.position.set(0, 0.03, 0.02);
    dHead.add(cranium);

    const cheekPlateGeo = new THREE.ConeGeometry(0.11, 0.34, 6);
    [-1, 1].forEach((side) => {
      const cheek = new THREE.Mesh(cheekPlateGeo, dragonScaleMat);
      cheek.position.set(side * 0.195, -0.02, -0.02);
      cheek.rotation.set(-Math.PI * 0.56, side * 0.35, side * -0.4);
      cheek.scale.set(0.65, 1.0, 1.1);
      dHead.add(cheek);
    });

    // Tapered armored upper snout (sharp sculpted wedge profile + dorsal nasal ridge)
    const snoutShape = new THREE.Shape();
    snoutShape.moveTo(0.08, -0.02);
    snoutShape.lineTo(0.68, -0.01);
    snoutShape.lineTo(0.75, 0.03);
    snoutShape.lineTo(0.62, 0.115);
    snoutShape.lineTo(0.08, 0.155);
    snoutShape.closePath();
    const snoutWedgeGeo = new THREE.ExtrudeGeometry(snoutShape, {
      depth: 0.21,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.024,
      bevelSegments: 3
    });
    snoutWedgeGeo.translate(0, 0, -0.105);
    snoutWedgeGeo.rotateY(-Math.PI / 2);
    // Taper snout tip narrower toward +Z for a fierce Eastern silhouette
    const snPos = snoutWedgeGeo.attributes.position;
    for (let i = 0; i < snPos.count; i++) {
      const sz = snPos.getZ(i);
      const tf = THREE.MathUtils.clamp((sz - 0.1) / 0.65, 0, 1);
      snPos.setX(i, snPos.getX(i) * (1.0 - tf * 0.42));
      snPos.setY(i, snPos.getY(i) * (1.0 - tf * 0.14));
    }
    snoutWedgeGeo.computeVertexNormals();
    const upperSnout = new THREE.Mesh(snoutWedgeGeo, dragonScaleMat);
    dHead.add(upperSnout);

    // Central armored nasal crest running down the upper snout
    const nasalCrest = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.042, 0.56), dragonAntlerMat);
    nasalCrest.position.set(0, 0.125, 0.36);
    nasalCrest.rotation.x = 0.095;
    dHead.add(nasalCrest);

    // Flared armored nostrils with dark recessed cavities
    const nostrilCavMat = new THREE.MeshStandardMaterial({ color: 0x1e0902, roughness: 0.95 });
    [-1, 1].forEach((side) => {
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), dragonScaleMat);
      hood.scale.set(0.85, 0.72, 1.35);
      hood.position.set(side * 0.068, 0.052, 0.64);
      hood.rotation.y = side * 0.32;
      dHead.add(hood);

      const cavity = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), nostrilCavMat);
      cavity.position.set(side * 0.064, 0.045, 0.708);
      dHead.add(cavity);
    });

    // Subtle deep inner throat glow so jaws and sharp teeth remain crisp & visible
    const throatGlow = new THREE.Mesh(
      new THREE.CircleGeometry(0.072, 16),
      new THREE.MeshBasicMaterial({
        color: 0xffc864,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    throatGlow.position.set(0, -0.045, 0.24);
    dHead.add(throatGlow);

    // Hinged lower jaw lined with short glowing amber-white fangs
    const dJaw = new THREE.Group();
    dJaw.position.set(0, -0.085, 0.08);
    dJaw.rotation.x = 0.32;
    dHead.add(dJaw);

    const jawShape = new THREE.Shape();
    jawShape.moveTo(0.0, 0.02);
    jawShape.lineTo(0.56, 0.015);
    jawShape.lineTo(0.62, -0.028);
    jawShape.lineTo(0.46, -0.068);
    jawShape.lineTo(0.0, -0.07);
    jawShape.closePath();
    const jawGeo = new THREE.ExtrudeGeometry(jawShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.032,
      bevelSize: 0.018,
      bevelSegments: 2
    });
    jawGeo.translate(0, 0, -0.08);
    jawGeo.rotateY(-Math.PI / 2);
    const jPos = jawGeo.attributes.position;
    for (let i = 0; i < jPos.count; i++) {
      const jz = jPos.getZ(i);
      const tf = THREE.MathUtils.clamp(jz / 0.6, 0, 1);
      jPos.setX(i, jPos.getX(i) * (1.0 - tf * 0.45));
    }
    jawGeo.computeVertexNormals();
    const jawMesh = new THREE.Mesh(jawGeo, dragonScaleMat);
    dJaw.add(jawMesh);

    // Row of short glowing amber-white upper & lower fangs
    [
      [0.088, 0.57, 0.017, 0.092],
      [0.072, 0.47, 0.012, 0.056],
      [0.076, 0.38, 0.012, 0.054],
      [0.082, 0.29, 0.012, 0.052],
      [0.042, 0.62, 0.011, 0.05]
    ].forEach(([fx, fz, fr, fh]) => {
      [-1, 1].forEach((side) => {
        const topFang = new THREE.Mesh(new THREE.ConeGeometry(fr, fh, 6), dragonFangMat);
        topFang.position.set(side * fx, -0.048, fz);
        topFang.rotation.set(Math.PI + 0.1, 0, side * 0.08);
        dHead.add(topFang);

        const botFang = new THREE.Mesh(new THREE.ConeGeometry(fr * 0.85, fh * 0.78, 6), dragonFangMat);
        botFang.position.set(side * fx * 0.84, 0.036, fz - 0.06);
        botFang.rotation.set(-0.14, 0, side * -0.08);
        dJaw.add(botFang);
      });
    });

    // Translucent molten-gold chin beard attached directly beneath the jaw tip
    [-0.05, 0, 0.05].forEach((bx, idx) => {
      const beard = new THREE.Mesh(flameFinFlankGeo, dragonFlameMat);
      beard.scale.set(0.36, 0.46 + (idx === 1 ? 0.12 : 0), 0.38);
      beard.position.set(bx, -0.075, 0.34);
      beard.rotation.set(Math.PI + 0.38, Math.PI * 0.5, bx * -2.2);
      dJaw.add(beard);
    });

    // Compact layered molten-gold mane framing skull & neck seam (keeps face/eyes clear)
    for (let m = 0; m < 12; m++) {
      const a = (m / 11 - 0.5) * Math.PI * 1.5;
      const mane = new THREE.Mesh(flameFinMainGeo, dragonFlameMat);
      mane.scale.set(0.46, 0.58 + (m % 2) * 0.14, 0.42);
      mane.position.set(Math.sin(a) * 0.215, Math.cos(a) * 0.165 + 0.025, -0.15);
      mane.rotation.set(-0.62, Math.PI * 0.5 + a * 0.48, -a * 0.85);
      dHead.add(mane);
    }

    // Recessed Angry Eyes, Fierce Brow Ridges, Ears, Tapered Antlers & Spring-Lag Whiskers
    const whiskerPivots = [];
    const eyeSocketMat = new THREE.MeshStandardMaterial({ color: 0x160a02, roughness: 0.9 });
    const eyeIrisMat = new THREE.MeshBasicMaterial({ color: 0xffc633 });
    const eyePupilMat = new THREE.MeshBasicMaterial({ color: 0x260b00 });

    [-1, 1].forEach((side) => {
      // Recessed dark socket beneath heavy angular brow ridge
      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), eyeSocketMat);
      socket.scale.set(0.95, 0.72, 1.0);
      socket.position.set(side * 0.148, 0.088, 0.185);
      dHead.add(socket);

      // Glowing golden iris + sharp vertical slit pupil
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 12), eyeIrisMat);
      eye.position.set(side * 0.158, 0.084, 0.205);
      dHead.add(eye);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.017, 10, 8), eyePupilMat);
      pupil.scale.set(0.38, 1.15, 0.65);
      pupil.position.set(side * 0.166, 0.084, 0.238);
      dHead.add(pupil);

      // Swept angular brow ridge framing the angry eyes
      const browCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.055, 0.112, 0.3),
        new THREE.Vector3(side * 0.175, 0.162, 0.19),
        new THREE.Vector3(side * 0.255, 0.18, -0.02)
      ]);
      dHead.add(new THREE.Mesh(createTaperedTubeGeo(browCurve, 14, 8, 0.036, 0.012), dragonScaleMat));

      // Sharp pointed swept-back ridged ear
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.27, 6), dragonScaleMat);
      ear.position.set(side * 0.235, 0.085, -0.09);
      ear.rotation.set(-0.92, side * 0.28, side * -0.96);
      ear.scale.set(0.85, 1.0, 0.55);
      dHead.add(ear);

      // Swept-back branching antler horns (tapered TubeGeometry)
      const antlerCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.115, 0.155, -0.04),
        new THREE.Vector3(side * 0.265, 0.43, -0.28),
        new THREE.Vector3(side * 0.225, 0.72, -0.68),
        new THREE.Vector3(side * 0.32, 0.92, -0.96)
      ]);
      dHead.add(new THREE.Mesh(createTaperedTubeGeo(antlerCurve, 26, 9, 0.042, 0.008), dragonAntlerMat));

      const branch1 = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.24, 0.37, -0.23),
        new THREE.Vector3(side * 0.41, 0.54, -0.35),
        new THREE.Vector3(side * 0.48, 0.68, -0.42)
      ]);
      dHead.add(new THREE.Mesh(createTaperedTubeGeo(branch1, 14, 7, 0.024, 0.005), dragonAntlerMat));

      const branch2 = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.24, 0.62, -0.56),
        new THREE.Vector3(side * 0.12, 0.78, -0.69),
        new THREE.Vector3(side * 0.1, 0.9, -0.78)
      ]);
      dHead.add(new THREE.Mesh(createTaperedTubeGeo(branch2, 14, 7, 0.019, 0.004), dragonAntlerMat));

      // Smooth curved whiskers mounted inside spring-lag pivots right beside flared nostrils
      const wPivot = new THREE.Group();
      wPivot.position.set(side * 0.105, 0.018, 0.62);
      dHead.add(wPivot);
      const whiskerCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 0.24, -0.06, 0.02),
        new THREE.Vector3(side * 0.5, -0.26, -0.2),
        new THREE.Vector3(side * 0.72, -0.14, -0.48)
      ]);
      wPivot.add(new THREE.Mesh(createTaperedTubeGeo(whiskerCurve, 26, 7, 0.02, 0.003), dragonAntlerMat));
      whiskerPivots.push(wPivot);
    });

    // === FLOATING GOLDEN EMBERS ===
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
        size: 0.14,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    scene.add(embers);

    // === SHARED GLSL NOISE UTILITIES ===
    const NOISE_GLSL = `
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p = p * 2.03 + vec2(13.1, 7.7);
          a *= 0.5;
        }
        return v;
      }
      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.zyx + 31.32);
        return fract((p.x + p.y) * p.z);
      }
      float vnoise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        vec3 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(
            mix(hash31(i + vec3(0.0, 0.0, 0.0)), hash31(i + vec3(1.0, 0.0, 0.0)), u.x),
            mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), u.x),
            u.y
          ),
          mix(
            mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), u.x),
            mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), u.x),
            u.y
          ),
          u.z
        );
      }
      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * vnoise3(p);
          p = p * 2.02 + vec3(11.3, 7.1, 17.7);
          a *= 0.5;
        }
        return v;
      }
    `;

    // === PROCEDURAL FLOOR DECAL TEXTURES ===
    const createScorchDecalTex = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 512;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, 512, 512);
      ctx.save();
      ctx.translate(256, 290);
      ctx.beginPath();
      ctx.arc(0, 0, 175, Math.PI * 1.15, Math.PI * 1.85);
      ctx.strokeStyle = 'rgba(18, 10, 6, 0.92)';
      ctx.lineWidth = 42;
      ctx.lineCap = 'round';
      ctx.shadowColor = 'rgba(10, 6, 4, 0.9)';
      ctx.shadowBlur = 18;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 130, 20, 0.9)';
      ctx.lineWidth = 10;
      ctx.shadowColor = 'rgba(255, 90, 0, 1.0)';
      ctx.shadowBlur = 22;
      ctx.stroke();
      ctx.restore();
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const createFloorCrackTex = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 512;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, 512, 512);
      const bg = ctx.createRadialGradient(256, 256, 12, 256, 256, 230);
      bg.addColorStop(0, 'rgba(255, 150, 20, 0.55)');
      bg.addColorStop(0.35, 'rgba(25, 14, 8, 0.65)');
      bg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 12; i++) {
        let ang = (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
        let x = 256;
        let y = 256;
        ctx.beginPath();
        ctx.moveTo(x, y);
        const pts = [[x, y]];
        for (let s = 0; s < 5; s++) {
          ang += (Math.random() - 0.5) * 0.65;
          const step = 28 + Math.random() * 24;
          x += Math.cos(ang) * step;
          y += Math.sin(ang) * step;
          ctx.lineTo(x, y);
          pts.push([x, y]);
        }
        ctx.strokeStyle = 'rgba(18, 8, 2, 0.95)';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 185, 45, 0.95)';
        ctx.lineWidth = 3.5;
        ctx.shadowColor = '#ff7b00';
        ctx.shadowBlur = 12;
        ctx.stroke();
        ctx.shadowBlur = 0;
        if (pts.length > 2) {
          ctx.beginPath();
          ctx.moveTo(pts[2][0], pts[2][1]);
          ctx.lineTo(pts[2][0] + Math.cos(ang + 0.7) * 44, pts[2][1] + Math.sin(ang + 0.7) * 44);
          ctx.strokeStyle = 'rgba(255, 155, 30, 0.8)';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const createClawGougeTex = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 512;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, 512, 512);
      const drawDiag = (dir) => {
        ctx.save();
        ctx.translate(256, 256);
        ctx.rotate(dir * 0.62);
        [-54, -18, 18, 54].forEach((ox) => {
          ctx.beginPath();
          ctx.moveTo(ox, -180);
          ctx.quadraticCurveTo(ox + dir * 18, 0, ox, 180);
          ctx.strokeStyle = 'rgba(16, 8, 4, 0.92)';
          ctx.lineWidth = 14;
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 178, 42, 0.95)';
          ctx.lineWidth = 4.5;
          ctx.shadowColor = '#ff7800';
          ctx.shadowBlur = 14;
          ctx.stroke();
          ctx.shadowBlur = 0;
        });
        ctx.restore();
      };
      drawDiag(1);
      drawDiag(-1);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const createCraterTex = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 512;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(256, 256, 8, 256, 256, 240);
      g.addColorStop(0, 'rgba(255, 246, 195, 1.0)');
      g.addColorStop(0.22, 'rgba(255, 130, 18, 0.92)');
      g.addColorStop(0.55, 'rgba(42, 16, 6, 0.72)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const createStarFlashTex = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(128, 128, 2, 128, 128, 128);
      g.addColorStop(0, 'rgba(255, 255, 240, 1)');
      g.addColorStop(0.3, 'rgba(255, 200, 70, 0.85)');
      g.addColorStop(0.7, 'rgba(255, 100, 10, 0.25)');
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    // === RIG MARKERS & SPRING SECONDARY-MOTION TARGETS ===
    const katanaBaseMarker = new THREE.Object3D();
    katanaBaseMarker.position.set(0, 0.02, 0.2);
    katana.add(katanaBaseMarker);

    const katanaTipMarker = new THREE.Object3D();
    katanaTipMarker.position.set(0, 0.24, 2.48);
    katana.add(katanaTipMarker);

    // Anchored at the front jaw opening so beam starts narrow between the fangs
    const mouthSocket = new THREE.Object3D();
    mouthSocket.position.set(0, -0.045, 0.48);
    dHead.add(mouthSocket);

    const dHeadBasePos = dHead.position.clone();
    const dHeadBaseQuat = dHead.quaternion.clone();
    const dJawBaseRotX = dJaw.rotation.x;

    const katanaBasePos = katana.position.clone();
    const katanaBaseRot = katana.rotation.clone();
    const rightArmBaseRot = rightArm.rotation.clone();
    const leftArmBaseRot = leftArm.rotation.clone();
    const rightWrist = rightArm.userData.wrist;
    const leftWrist = leftArm.userData.wrist;

    // Collect only the curved anime hair locks (keep scalp dome/cap locked to skull)
    const hairLocks = head.children
      .filter(
        (c) =>
          c.isMesh &&
          c.material === hairMat &&
          c.geometry &&
          c.geometry.type === 'ExtrudeGeometry' &&
          (c.geometry.parameters?.options?.bevelThickness || 0) < 0.03
      )
      .map((mesh) => ({ mesh, baseRotX: mesh.rotation.x, baseRotZ: mesh.rotation.z }));

    // Spring helper
    const makeSpring = (val = 0) => ({ x: val, v: 0 });
    const stepSpring = (s, target, stiffness, damping, dt) => {
      const f = (target - s.x) * stiffness - s.v * damping;
      s.v += f * dt;
      s.x += s.v * dt;
      return s.x;
    };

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

    // === MULTI-RING SHOCKWAVE POOL ===
    const shockwaves = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.MeshBasicMaterial({
        color: 0xffc84a,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const r = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.72, 48), m);
      r.rotation.x = -Math.PI / 2;
      r.position.y = 0.04;
      r.visible = false;
      scene.add(r);
      shockwaves.push({ mesh: r, mat: m, active: false, scale: 0.2, speed: 7, alpha: 0, fade: 2.0 });
    }
    const spawnShockwave = (x, z, colorHex = 0xffc84a, startScale = 0.4, speed = 8.0, fade = 2.0, alpha = 0.95) => {
      const sw = shockwaves.find((s) => !s.active) || shockwaves[0];
      sw.active = true;
      sw.scale = startScale;
      sw.speed = speed;
      sw.fade = fade;
      sw.alpha = alpha;
      sw.mat.color.setHex(colorHex);
      sw.mat.opacity = alpha;
      sw.mesh.position.set(x, 0.04, z);
      sw.mesh.scale.setScalar(startScale);
      sw.mesh.visible = true;
    };

    // === FLOOR DECAL POOL (SCORCH, CRACKS, GOUGES, CRATER) ===
    const createDecalMesh = (tex, size) => {
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.018;
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, mat, active: false, life: 0, maxLife: 1 };
    };
    const scorchDecal = createDecalMesh(createScorchDecalTex(), 3.6);
    const crackDecal = createDecalMesh(createFloorCrackTex(), 4.2);
    const gougeDecal = createDecalMesh(createClawGougeTex(), 3.4);
    const craterDecal = createDecalMesh(createCraterTex(), 4.8);
    const decals = [scorchDecal, crackDecal, gougeDecal, craterDecal];
    const showDecal = (d, x, z, yaw, maxLife = 2.6, opacity = 0.95, scale = 1.0) => {
      d.active = true;
      d.life = maxLife;
      d.maxLife = maxLife;
      d.mesh.position.set(x, 0.018, z);
      d.mesh.rotation.set(-Math.PI / 2, 0, yaw);
      d.mesh.scale.setScalar(scale);
      d.mat.opacity = opacity;
      d.mesh.visible = true;
    };

    // === UNIFIED GPU PARTICLE ENGINE (SPARKS, CHARGE SPIRALS, DUST, SMOKE, EMBERS, ASH) ===
    const MAX_PARTICLES = 380;
    const pPosArr = new Float32Array(MAX_PARTICLES * 3);
    const pColArr = new Float32Array(MAX_PARTICLES * 3);
    const pSizeArr = new Float32Array(MAX_PARTICLES);
    const pAlphaArr = new Float32Array(MAX_PARTICLES);
    const pState = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      age: 0,
      life: 1,
      x: 0,
      y: -50,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      drag: 1.5,
      gravity: 0,
      attract: false,
      ax: 0,
      ay: 0,
      az: 0,
      attractForce: 0,
      swirl: 0,
      size0: 0.1,
      size1: 0.02,
      r: 1,
      g: 0.7,
      b: 0.2,
      alpha0: 1
    }));
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPosArr, 3));
    pGeo.setAttribute('aColor', new THREE.BufferAttribute(pColArr, 3));
    pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSizeArr, 1));
    pGeo.setAttribute('aAlpha', new THREE.BufferAttribute(pAlphaArr, 1));
    const pMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uScale: { value: (container.clientHeight || window.innerHeight) * 0.52 }
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aAlpha;
        uniform float uScale;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uScale / max(-mv.z, 0.2), 1.0, 128.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float glow = pow(max(0.0, 1.0 - d * 2.0), 1.8);
          gl_FragColor = vec4(vColor * glow, vAlpha * glow);
        }
      `
    });
    const fxPoints = new THREE.Points(pGeo, pMat);
    fxPoints.frustumCulled = false;
    scene.add(fxPoints);

    // Non-additive smoke layer for Dragon Rage Breath floor billowing smoke & dust
    const MAX_SMOKE = 120;
    const smPosArr = new Float32Array(MAX_SMOKE * 3);
    const smColArr = new Float32Array(MAX_SMOKE * 3);
    const smSizeArr = new Float32Array(MAX_SMOKE);
    const smAlphaArr = new Float32Array(MAX_SMOKE);
    const smState = Array.from({ length: MAX_SMOKE }, () => ({
      active: false, age: 0, life: 1, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0,
      size0: 0.4, size1: 1.6, r: 0.4, g: 0.34, b: 0.28, alpha0: 0.45
    }));
    const smGeo = new THREE.BufferGeometry();
    smGeo.setAttribute('position', new THREE.BufferAttribute(smPosArr, 3));
    smGeo.setAttribute('aColor', new THREE.BufferAttribute(smColArr, 3));
    smGeo.setAttribute('aSize', new THREE.BufferAttribute(smSizeArr, 1));
    smGeo.setAttribute('aAlpha', new THREE.BufferAttribute(smAlphaArr, 1));
    const smMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uScale: { value: (container.clientHeight || window.innerHeight) * 0.55 }
      },
      vertexShader: pMat.vertexShader,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float soft = smoothstep(0.5, 0.08, d);
          gl_FragColor = vec4(vColor, vAlpha * soft);
        }
      `
    });
    const smokePoints = new THREE.Points(smGeo, smMat);
    smokePoints.frustumCulled = false;
    scene.add(smokePoints);

    let pCursor = 0;
    const emitParticle = (cfg) => {
      const p = pState[pCursor];
      pCursor = (pCursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.age = 0;
      p.life = cfg.life ?? 0.5;
      p.x = cfg.x ?? 0;
      p.y = cfg.y ?? 1;
      p.z = cfg.z ?? 0;
      p.vx = cfg.vx ?? 0;
      p.vy = cfg.vy ?? 0;
      p.vz = cfg.vz ?? 0;
      p.drag = cfg.drag ?? 1.8;
      p.gravity = cfg.gravity ?? 0;
      p.attract = !!cfg.attract;
      p.ax = cfg.ax ?? 0;
      p.ay = cfg.ay ?? 0;
      p.az = cfg.az ?? 0;
      p.attractForce = cfg.attractForce ?? 0;
      p.swirl = cfg.swirl ?? 0;
      p.size0 = cfg.size0 ?? 0.22;
      p.size1 = cfg.size1 ?? 0.04;
      p.r = cfg.r ?? 1.0;
      p.g = cfg.g ?? 0.72;
      p.b = cfg.b ?? 0.18;
      p.alpha0 = cfg.alpha0 ?? 0.95;
    };

    let smCursor = 0;
    const emitSmoke = (cfg) => {
      const s = smState[smCursor];
      smCursor = (smCursor + 1) % MAX_SMOKE;
      s.active = true;
      s.age = 0;
      s.life = cfg.life ?? 1.1;
      s.x = cfg.x ?? 0;
      s.y = cfg.y ?? 0.2;
      s.z = cfg.z ?? 0;
      s.vx = cfg.vx ?? 0;
      s.vy = cfg.vy ?? 0.8;
      s.vz = cfg.vz ?? 0;
      s.size0 = cfg.size0 ?? 0.65;
      s.size1 = cfg.size1 ?? 2.1;
      s.r = cfg.r ?? 0.36;
      s.g = cfg.g ?? 0.29;
      s.b = cfg.b ?? 0.22;
      s.alpha0 = cfg.alpha0 ?? 0.42;
    };

    // === GRAVITY-SIMULATED STONE DEBRIS / CHIPS POOL (RESTITUTION 0.35, FRICTION, SLEEP) ===
    const debrisCount = 60;
    const debrisList = [];
    for (let i = 0; i < debrisCount; i++) {
      const rad = 0.055 + Math.random() * 0.085;
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 0), stoneMat);
      m.visible = false;
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
      debrisList.push({
        mesh: m,
        radius: rad,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        active: false,
        sleeping: false,
        life: 0
      });
    }
    let debrisCursor = 0;
    const spawnDebris = (ox, oz, count = 14, power = 4.5, dirX = 0, dirZ = 0, dirBias = 0) => {
      for (let i = 0; i < count; i++) {
        const d = debrisList[debrisCursor];
        debrisCursor = (debrisCursor + 1) % debrisCount;
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.2 + Math.random() * power;
        const sc = 0.8 + Math.random() * 0.65;
        d.mesh.scale.setScalar(sc);
        d.mesh.position.set(ox + (Math.random() - 0.5) * 0.45, d.radius * sc + 0.05, oz + (Math.random() - 0.5) * 0.45);
        d.mesh.visible = true;
        d.vx = Math.cos(ang) * spd + dirX * dirBias * (0.6 + Math.random() * 0.8);
        d.vy = 2.8 + Math.random() * (power * 1.15);
        d.vz = Math.sin(ang) * spd + dirZ * dirBias * (0.6 + Math.random() * 0.8);
        d.rx = (Math.random() - 0.5) * 14;
        d.ry = (Math.random() - 0.5) * 14;
        d.rz = (Math.random() - 0.5) * 14;
        d.active = true;
        d.sleeping = false;
        d.life = 2.1 + Math.random() * 0.7;
      }
    };

    // === 1. SPACE — DRAGON SLASH (DYNAMIC 220° RIBBON + CRESCENT WAVE PROJECTILE) ===
    const createFireRibbonMat = () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uHeadFade: { value: 0 }
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          ${NOISE_GLSL}
          uniform float uTime;
          uniform float uOpacity;
          uniform float uHeadFade;
          varying vec2 vUv;
          void main() {
            float along = vUv.x;
            float across = vUv.y;
            float n = fbm(vec2(along * 7.0 - uTime * 9.5, across * 5.0 + uTime * 2.5));
            float taper = smoothstep(0.0, 0.22, along) * smoothstep(1.0, 0.84, along);
            float sweepTrim = smoothstep(uHeadFade - 0.08, uHeadFade + 0.14, along);
            float edgeRagged = smoothstep(0.0, 0.18 + n * 0.35, across) * smoothstep(1.0, 0.62 - n * 0.28, across);
            float coreBand = exp(-pow((across - 0.72) * 4.2, 2.0));
            vec3 orange = vec3(1.0, 0.28, 0.02);
            vec3 gold = vec3(1.0, 0.78, 0.14);
            vec3 whiteHot = vec3(1.0, 0.99, 0.9);
            vec3 col = mix(orange, gold, smoothstep(0.12, 0.58, across + n * 0.2));
            col = mix(col, whiteHot, clamp(coreBand * (0.65 + 0.55 * along), 0.0, 1.0));
            float alpha = taper * sweepTrim * edgeRagged * uOpacity * (0.75 + 0.45 * n);
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(col * (1.2 + coreBand * 0.9), alpha);
          }
        `
      });

    const SLASH_SEGS = 40;
    const makeDynamicRibbon = (segs, mat) => {
      const pos = new Float32Array((segs + 1) * 2 * 3);
      const uv = new Float32Array((segs + 1) * 2 * 2);
      const idx = [];
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        uv[i * 4] = u;
        uv[i * 4 + 1] = 0;
        uv[i * 4 + 2] = u;
        uv[i * 4 + 3] = 1;
        if (i < segs) {
          const a = i * 2;
          idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setIndex(idx);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, geo, mat, segs };
    };

    const slashRibbon = makeDynamicRibbon(SLASH_SEGS, createFireRibbonMat());
    const slashBaseHist = [];
    const slashTipHist = [];

    const updateRibbonFromCurves = (ribbon, basePts, tipPts, widthScale = 1.0) => {
      if (basePts.length < 2 || tipPts.length < 2) return;
      const bCurve = new THREE.CatmullRomCurve3(basePts);
      const tCurve = new THREE.CatmullRomCurve3(tipPts);
      const arr = ribbon.geo.attributes.position.array;
      const p0 = new THREE.Vector3();
      const p1 = new THREE.Vector3();
      const dir = new THREE.Vector3();
      for (let i = 0; i <= ribbon.segs; i++) {
        const u = i / ribbon.segs;
        bCurve.getPointAt(u, p0);
        tCurve.getPointAt(u, p1);
        if (widthScale !== 1.0) {
          dir.subVectors(p1, p0).multiplyScalar(widthScale);
          p0.subVectors(p1, dir);
        }
        const o = i * 6;
        arr[o] = p0.x;
        arr[o + 1] = p0.y;
        arr[o + 2] = p0.z;
        arr[o + 3] = p1.x;
        arr[o + 4] = p1.y;
        arr[o + 5] = p1.z;
      }
      ribbon.geo.attributes.position.needsUpdate = true;
    };

    // Crescent Wave Projectile launched forward with drag on Space impact
    const waveMat = createFireRibbonMat();
    const waveSegs = 28;
    const wavePos = new Float32Array((waveSegs + 1) * 2 * 3);
    const waveUv = new Float32Array((waveSegs + 1) * 2 * 2);
    const waveIdx = [];
    for (let i = 0; i <= waveSegs; i++) {
      const u = i / waveSegs;
      const ang = (u - 0.5) * Math.PI * 0.72;
      const taper = Math.sin(u * Math.PI);
      const rIn = 1.15 - taper * 0.42;
      const rOut = 1.72 + taper * 0.35;
      wavePos[i * 6] = Math.sin(ang) * rIn;
      wavePos[i * 6 + 1] = Math.cos(ang) * 0.04;
      wavePos[i * 6 + 2] = Math.cos(ang) * rIn - 1.1;
      wavePos[i * 6 + 3] = Math.sin(ang) * rOut;
      wavePos[i * 6 + 4] = Math.cos(ang) * 0.08;
      wavePos[i * 6 + 5] = Math.cos(ang) * rOut - 1.1;
      waveUv[i * 4] = u;
      waveUv[i * 4 + 1] = 0;
      waveUv[i * 4 + 2] = u;
      waveUv[i * 4 + 3] = 1;
      if (i < waveSegs) {
        const a = i * 2;
        waveIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const waveGeo = new THREE.BufferGeometry();
    waveGeo.setAttribute('position', new THREE.BufferAttribute(wavePos, 3));
    waveGeo.setAttribute('uv', new THREE.BufferAttribute(waveUv, 2));
    waveGeo.setIndex(waveIdx);
    const crescentWave = new THREE.Mesh(waveGeo, waveMat);
    crescentWave.visible = false;
    crescentWave.frustumCulled = false;
    scene.add(crescentWave);
    const waveState = { active: false, vx: 0, vz: 0, age: 0, life: 0.48, sparkAcc: 0 };

    // === 2. Q — DRAGON SPIKE (5 FORWARD ROWS OF FACETED AMBER CRYSTALS WITH SPRING OVERSHOOT) ===
    const createFacetedCrystalGeo = (radius, height, sides = 6) => {
      const verts = [];
      const indices = [];
      const bodyH = height * 0.68;
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2;
        const r = radius * (0.86 + ((i * 37) % 5) * 0.06);
        verts.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      }
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * Math.PI * 2 + 0.14;
        const r = radius * 0.68;
        verts.push(Math.cos(a) * r, bodyH, Math.sin(a) * r);
      }
      const tipIdx = sides * 2;
      const botIdx = tipIdx + 1;
      verts.push(0, height, 0);
      verts.push(0, 0, 0);
      for (let i = 0; i < sides; i++) {
        const n = (i + 1) % sides;
        indices.push(i, n, sides + i);
        indices.push(n, sides + n, sides + i);
        indices.push(sides + i, sides + n, tipIdx);
        indices.push(n, i, botIdx);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return geo;
    };
    const crystalGeoMain = createFacetedCrystalGeo(0.24, 1.38, 6);
    const crystalGeoSub = createFacetedCrystalGeo(0.15, 0.92, 5);
    const spikeRows = [];
    for (let r = 0; r < 5; r++) {
      const rowMat = new THREE.MeshPhysicalMaterial({
        color: 0xffbe2e,
        emissive: new THREE.Color(0xff7d08),
        emissiveIntensity: 1.15,
        roughness: 0.14,
        metalness: 0.18,
        clearcoat: 0.9,
        flatShading: true,
        transparent: true,
        opacity: 0.94
      });
      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xfff0b2,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const rowGroup = new THREE.Group();
      rowGroup.visible = false;
      const shards = [];
      const count = 3 + (r % 2) * 2;
      for (let s = 0; s < count; s++) {
        const spread = count === 1 ? 0 : (s / (count - 1) - 0.5) * (0.9 + r * 0.24);
        const isMain = Math.abs(spread) < 0.28;
        const shard = new THREE.Mesh(isMain ? crystalGeoMain : crystalGeoSub, rowMat);
        const basePos = new THREE.Vector3(spread, -0.08, (Math.random() - 0.5) * 0.18);
        const baseRot = new THREE.Euler(
          0.14 + (Math.random() - 0.5) * 0.22,
          Math.random() * Math.PI,
          -spread * 0.34
        );
        shard.position.copy(basePos);
        shard.rotation.copy(baseRot);
        shard.castShadow = true;
        const inner = new THREE.Mesh(crystalGeoSub, coreMat);
        inner.scale.set(0.55, 0.65, 0.55);
        inner.position.y = 0.08;
        shard.add(inner);
        rowGroup.add(shard);
        shards.push({
          mesh: shard,
          basePos,
          baseRot,
          sx: (Math.random() - 0.5) * 3.8,
          sy: 2.2 + Math.random() * 2.8,
          sz: (Math.random() - 0.5) * 3.8,
          rx: (Math.random() - 0.5) * 9,
          rz: (Math.random() - 0.5) * 9
        });
      }
      scene.add(rowGroup);
      spikeRows.push({
        group: rowGroup,
        mat: rowMat,
        coreMat,
        shards,
        active: false,
        triggered: false,
        shattered: false,
        delay: r * 0.06,
        dist: 1.05 + r * 0.88,
        targetScale: 0.62 + r * 0.28,
        age: 0,
        spring: makeSpring(0)
      });
    }
    const spikeSeq = { active: false, timer: 0, ox: 0, oz: 0, dirX: 0, dirZ: 1, yaw: 0 };

    // === 3. F — DRAGON CLAW (EXACTLY 2 GIANT TRANSLUCENT GOLDEN CLAWS WITH 4 JOINTED TALONS EACH) ===
    const createClawShaderMat = () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uDissolve: { value: 0 }
        },
        vertexShader: `
          varying vec3 vNorm;
          varying vec3 vViewPos;
          varying vec2 vUv;
          void main() {
            vUv = uv;
            vNorm = normalize(normalMatrix * normal);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vViewPos = -mv.xyz;
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          ${NOISE_GLSL}
          uniform float uTime;
          uniform float uOpacity;
          uniform float uDissolve;
          varying vec3 vNorm;
          varying vec3 vViewPos;
          varying vec2 vUv;
          void main() {
            vec3 nDir = normalize(vNorm);
            vec3 vDir = normalize(vViewPos);
            float fresnel = pow(max(0.0, 1.0 - abs(dot(nDir, vDir))), 2.2);
            float n = fbm(vUv * vec2(5.0, 7.0) + vec2(0.0, -uTime * 3.8));
            float mask = smoothstep(uDissolve - 0.14, uDissolve + 0.1, n + vUv.y * 0.25);
            vec3 base = vec3(1.0, 0.56, 0.08);
            vec3 gold = vec3(1.0, 0.88, 0.34);
            vec3 hot = vec3(1.0, 0.99, 0.84);
            vec3 col = mix(base, gold, clamp(n + 0.25, 0.0, 1.0));
            col = mix(col, hot, fresnel * 0.88);
            float alpha = uOpacity * mask * (0.45 + fresnel * 0.72 + n * 0.2);
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(col * (1.05 + fresnel * 0.8), alpha);
          }
        `
      });

    const clawShaderMat = createClawShaderMat();
    const createCurvedTalonGeo = (len, rad) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, -len * 0.12, len * 0.45),
        new THREE.Vector3(0, -len * 0.48, len * 0.95)
      ]);
      const tSeg = 14;
      const rSeg = 8;
      const geo = new THREE.TubeGeometry(curve, tSeg, rad, rSeg, false);
      const pos = geo.attributes.position;
      const tmp = new THREE.Vector3();
      for (let i = 0; i <= tSeg; i++) {
        const t = i / tSeg;
        const c = curve.getPointAt(t);
        const s = Math.max(0.06, 1.0 - Math.pow(t, 1.15) * 0.94);
        for (let j = 0; j <= rSeg; j++) {
          const idx = i * (rSeg + 1) + j;
          tmp.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(s).add(c);
          pos.setXYZ(idx, tmp.x, tmp.y, tmp.z);
        }
      }
      geo.computeVertexNormals();
      return geo;
    };

    const buildGiantClaw = (side) => {
      const g = new THREE.Group();
      // Sculpted armored palm larger than Krish's torso
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.34, 0.78), clawShaderMat);
      palm.scale.set(1.06, 0.92, 1.1);
      g.add(palm);

      const knuckleRidge = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.22, 0.24), clawShaderMat);
      knuckleRidge.position.set(0, 0.12, 0.34);
      g.add(knuckleRidge);

      const wristCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.38, 12), clawShaderMat);
      wristCuff.rotation.x = Math.PI / 2;
      wristCuff.position.set(0, 0, -0.5);
      g.add(wristCuff);

      const talons = [];
      const tipMarkers = [];
      const xOffsets = [-0.36, -0.12, 0.12, 0.36];
      const lengths = [0.94, 1.14, 1.18, 0.98];

      // Build 4 articulated curved talons per claw with tip markers for ribbon trails
      xOffsets.forEach((xo, idx) => {
        const len = lengths[idx];
        const basePivot = new THREE.Group();
        basePivot.position.set(xo, 0.04, 0.38);
        basePivot.rotation.y = xo * 0.28 + side * 0.06;
        g.add(basePivot);

        const seg1 = new THREE.Mesh(
          new THREE.CylinderGeometry(0.088, 0.122, len * 0.44, 8),
          clawShaderMat
        );
        seg1.rotation.x = Math.PI / 2;
        seg1.position.set(0, 0, len * 0.22);
        basePivot.add(seg1);

        const knuckle = new THREE.Mesh(
          new THREE.SphereGeometry(0.105, 8, 8),
          clawShaderMat
        );
        knuckle.position.set(0, 0, len * 0.44);
        basePivot.add(knuckle);

        const midPivot = new THREE.Group();
        midPivot.position.set(0, 0, len * 0.44);
        basePivot.add(midPivot);

        const curvedTip = new THREE.Mesh(
          createCurvedTalonGeo(len * 0.68, 0.092),
          clawShaderMat
        );
        midPivot.add(curvedTip);

        const tipMarker = new THREE.Object3D();
        tipMarker.position.set(0, -len * 0.33, len * 0.64);
        midPivot.add(tipMarker);

        talons.push({ basePivot, midPivot });
        tipMarkers.push(tipMarker);
      });

      g.visible = false;
      dragonBoy.add(g);
      return { group: g, talons, tipMarkers };
    };

    const leftGiantClaw = buildGiantClaw(1);
    const rightGiantClaw = buildGiantClaw(-1);

    // 4 dynamic fire ribbon trails per giant claw (8 total)
    const clawTrailMat = createFireRibbonMat();
    clawTrailMat.uniforms.uHeadFade.value = 0.0;
    const clawTrails = [0, 1].map(() =>
      [0, 1, 2, 3].map(() => makeDynamicRibbon(20, clawTrailMat))
    );
    const clawHistories = [0, 1].map(() => [0, 1, 2, 3].map(() => []));

    // X-shaped golden impact flash triggered on claw cross-slash collision
    const xFlashMat = new THREE.MeshBasicMaterial({
      map: createStarFlashTex(),
      color: 0xffe49c,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const xFlashGroup = new THREE.Group();
    const xBarA = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.52), xFlashMat);
    xBarA.rotation.z = 0.64;
    const xBarB = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.52), xFlashMat);
    xBarB.rotation.z = -0.64;
    const xCoreFlash = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.0), xFlashMat);
    xFlashGroup.add(xBarA, xBarB, xCoreFlash);
    xFlashGroup.visible = false;
    scene.add(xFlashGroup);
    let xFlashAlpha = 0;

    // === 4. E — DRAGON RAGE BREATH (3D-NOISE TURBULENT CONE, SPIRAL RIBBONS & CONTROLLED EXPOSURE) ===
    const makeBeamGeo = (rMouth, rEnd, radSegs = 36, heightSegs = 40) => {
      const g = new THREE.CylinderGeometry(rEnd, rMouth, 1.0, radSegs, heightSegs, true);
      g.rotateX(Math.PI / 2);
      g.translate(0, 0, 0.5);
      return g;
    };

    const beamGroup = new THREE.Group();
    beamGroup.visible = false;
    scene.add(beamGroup);

    const makeTurbulentBeamMat = (cfg) =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uScroll: { value: cfg.scroll },
          uFreq: { value: cfg.freq },
          uDispAmp: { value: cfg.dispAmp },
          uEdgeCut: { value: cfg.edgeCut },
          uBrightness: { value: cfg.brightness },
          uCoreCol: { value: new THREE.Color(cfg.coreCol) },
          uOuterCol: { value: new THREE.Color(cfg.outerCol) }
        },
        vertexShader: `
          ${NOISE_GLSL}
          uniform float uTime;
          uniform float uScroll;
          uniform float uFreq;
          uniform float uDispAmp;
          varying float vAlong;
          varying float vAng;
          varying float vDisp;
          void main() {
            vAlong = position.z;
            vAng = atan(position.y, position.x);
            vec3 nCoord = vec3(cos(vAng) * 1.45, sin(vAng) * 1.45, vAlong * uFreq - uTime * uScroll);
            float n = fbm3(nCoord);
            float flick = sin(vAlong * 22.0 - uTime * (uScroll * 3.1) + vAng * 3.0) * 0.5 + 0.5;
            // Lock displacement to zero at mouth (z=0) and flare outward toward impact (z=1)
            float env = smoothstep(0.0, 0.22, vAlong) * (0.35 + vAlong * 1.25);
            float disp = (n * 0.78 + flick * 0.22 - 0.38) * uDispAmp * env;
            vDisp = n;
            vec3 p = position;
            float r = length(p.xy);
            if (r > 0.001) {
              vec2 rDir = p.xy / r;
              p.xy += rDir * disp;
            }
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }
        `,
        fragmentShader: `
          ${NOISE_GLSL}
          uniform float uTime;
          uniform float uOpacity;
          uniform float uScroll;
          uniform float uFreq;
          uniform float uEdgeCut;
          uniform float uBrightness;
          uniform vec3 uCoreCol;
          uniform vec3 uOuterCol;
          varying float vAlong;
          varying float vAng;
          varying float vDisp;
          void main() {
            vec3 p3 = vec3(cos(vAng) * 2.1, sin(vAng) * 2.1, vAlong * (uFreq * 1.4) - uTime * (uScroll * 1.25));
            float n = fbm3(p3);
            float nFine = fbm3(p3 * 2.15 + vec3(0.0, 0.0, -uTime * 2.8));
            float ragged = smoothstep(uEdgeCut - 0.14, uEdgeCut + 0.26, n * 0.7 + nFine * 0.42 + (1.0 - vAlong) * 0.18);
            float flick = 0.8 + 0.2 * sin(uTime * 34.0 + vAlong * 19.0 + vAng * 4.0);
            float mouthFade = smoothstep(0.0, 0.075, vAlong);
            float tipFade = smoothstep(1.0, 0.9, vAlong);
            vec3 col = mix(uOuterCol, uCoreCol, smoothstep(0.18, 0.82, n * 0.65 + vDisp * 0.55));
            float a = ragged * flick * mouthFade * tipFade * uOpacity;
            if (a < 0.015) discard;
            gl_FragColor = vec4(col * uBrightness, a);
          }
        `
      });

    // Layer 1: Inner turbulent cream-gold core (brightness ~40% lower for crisp flame detail)
    const beamCoreMat = makeTurbulentBeamMat({
      scroll: 10.5, freq: 6.2, dispAmp: 0.11, edgeCut: 0.18, brightness: 1.08,
      coreCol: 0xfff6d6, outerCol: 0xf6bc4e
    });
    // Layer 2: Mid turbulent amber-gold flame cone with strong vertex distortion
    const beamShellMat = makeTurbulentBeamMat({
      scroll: 7.8, freq: 4.8, dispAmp: 0.24, edgeCut: 0.36, brightness: 0.92,
      coreCol: 0xffd060, outerCol: 0xe66d0c
    });
    // Layer 3: Outer ragged flickering flame envelope cone
    const beamFlameMat = makeTurbulentBeamMat({
      scroll: 5.6, freq: 3.9, dispAmp: 0.42, edgeCut: 0.46, brightness: 0.78,
      coreCol: 0xff9218, outerCol: 0xb82b04
    });

    const beamCore = new THREE.Mesh(makeBeamGeo(0.055, 0.26, 36, 40), beamCoreMat);
    const beamShell = new THREE.Mesh(makeBeamGeo(0.095, 0.62, 36, 42), beamShellMat);
    const beamFlame = new THREE.Mesh(makeBeamGeo(0.14, 1.12, 36, 44), beamFlameMat);
    beamGroup.add(beamCore, beamShell, beamFlame);

    // 3 Helical Spiral Flame Ribbons wrapping the widening cone
    const createSpiralRibbonGeo = (phaseOffset, turns = 2.15, segs = 54) => {
      const pos = new Float32Array((segs + 1) * 2 * 3);
      const uv = new Float32Array((segs + 1) * 2 * 2);
      const idx = [];
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const z = 0.03 + u * 0.96;
        const theta = phaseOffset + u * Math.PI * 2 * turns;
        const rBase = THREE.MathUtils.lerp(0.085, 0.72, Math.pow(u, 0.85));
        const width = THREE.MathUtils.lerp(0.045, 0.32, Math.pow(u, 0.78)) * Math.sin(u * Math.PI * 0.92 + 0.08);
        const cx = Math.cos(theta);
        const sy = Math.sin(theta);
        const tx = -sy;
        const ty = cx;
        const o = i * 6;
        pos[o] = cx * rBase - tx * width * 0.4;
        pos[o + 1] = sy * rBase - ty * width * 0.4;
        pos[o + 2] = z;
        pos[o + 3] = cx * (rBase + width * 0.58) + tx * width * 0.4;
        pos[o + 4] = sy * (rBase + width * 0.58) + ty * width * 0.4;
        pos[o + 5] = z;
        uv[i * 4] = u;
        uv[i * 4 + 1] = 0;
        uv[i * 4 + 2] = u;
        uv[i * 4 + 3] = 1;
        if (i < segs) {
          const a = i * 2;
          idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      return g;
    };

    const spiralMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        ${NOISE_GLSL}
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float n = fbm(vec2(vUv.x * 8.0 - uTime * 9.0, vUv.y * 4.5));
          float ends = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
          float band = smoothstep(0.0, 0.3 + n * 0.25, vUv.y) * smoothstep(1.0, 0.65 - n * 0.2, vUv.y);
          vec3 col = mix(vec3(0.95, 0.34, 0.03), vec3(1.0, 0.88, 0.45), smoothstep(0.2, 0.8, n + (1.0 - vUv.y) * 0.35));
          float a = ends * band * uOpacity * 0.72;
          if (a < 0.015) discard;
          gl_FragColor = vec4(col * 0.96, a);
        }
      `
    });
    const spiralGroup = new THREE.Group();
    for (let s = 0; s < 3; s++) {
      spiralGroup.add(new THREE.Mesh(createSpiralRibbonGeo((s / 3) * Math.PI * 2), spiralMat));
    }
    beamGroup.add(spiralGroup);

    // Compact reduced-glow additive flare ring anchored at mouthSocket (jaws & teeth stay crisp)
    const muzzleFlareGroup = new THREE.Group();
    muzzleFlareGroup.visible = false;
    scene.add(muzzleFlareGroup);

    const muzzleFlareRingMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 }
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        ${NOISE_GLSL}
        uniform float uTime; uniform float uOpacity; varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          float ang = atan(p.y, p.x);
          float n = fbm(vec2(ang * 3.0 + uTime * 3.2, r * 4.5 - uTime * 5.0));
          float ring = exp(-pow((r - 0.48 - n * 0.12) * 8.2, 2.0));
          float rays = pow(abs(sin(ang * 6.0 - uTime * 7.5 + n * 2.0)), 6.0) * smoothstep(0.95, 0.36, r) * smoothstep(0.26, 0.48, r);
          float alpha = clamp((ring * 0.72 + rays * 0.42) * uOpacity, 0.0, 1.0);
          if (alpha < 0.01) discard;
          vec3 col = mix(vec3(1.0, 0.48, 0.08), vec3(1.0, 0.92, 0.62), clamp(ring * 1.1, 0.0, 1.0));
          gl_FragColor = vec4(col * 0.85, alpha);
        }
      `
    });
    const muzzleFlarePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.84), muzzleFlareRingMat);
    muzzleFlareGroup.add(muzzleFlarePlane);
    const muzzleInnerTorusMat = new THREE.MeshBasicMaterial({
      color: 0xffd572,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const muzzleInnerTorus = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.016, 10, 28), muzzleInnerTorusMat);
    muzzleFlareGroup.add(muzzleInnerTorus);

    // Inward ember streak LineSegments rushing into mouthSocket during E charge phase
    const STREAK_COUNT = 26;
    const streakPosArr = new Float32Array(STREAK_COUNT * 2 * 3);
    const streakColArr = new Float32Array(STREAK_COUNT * 2 * 3);
    const streakData = Array.from({ length: STREAK_COUNT }, () => ({
      dir: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
      phase: Math.random(),
      speed: 1.55 + Math.random() * 1.25,
      dist: 0.95 + Math.random() * 0.9
    }));
    const streakGeo = new THREE.BufferGeometry();
    streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPosArr, 3));
    streakGeo.setAttribute('color', new THREE.BufferAttribute(streakColArr, 3));
    const inwardStreaks = new THREE.LineSegments(
      streakGeo,
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    inwardStreaks.frustumCulled = false;
    inwardStreaks.visible = false;
    scene.add(inwardStreaks);

    // Turbulent 3D-noise floor explosion dome & controlled orange bounce light
    const impactDomeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 }
      },
      vertexShader: `
        ${NOISE_GLSL}
        uniform float uTime;
        varying vec3 vLocal;
        varying float vNoise;
        void main() {
          vLocal = position;
          float n = fbm3(position * 2.2 + vec3(0.0, -uTime * 5.2, 0.0));
          vNoise = n;
          vec3 p = position + normal * ((n - 0.32) * 0.28);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying vec3 vLocal;
        varying float vNoise;
        void main() {
          float h = clamp(vLocal.y / 1.25, 0.0, 1.0);
          float flick = smoothstep(0.18, 0.85, vNoise + (1.0 - h) * 0.35);
          vec3 col = mix(vec3(0.95, 0.28, 0.02), vec3(1.0, 0.88, 0.48), clamp((1.0 - h) * 0.75 + vNoise * 0.55, 0.0, 1.0));
          float a = uOpacity * flick * (1.0 - h * 0.52);
          if (a < 0.015) discard;
          gl_FragColor = vec4(col * 0.92, a);
        }
      `
    });
    const impactDome = new THREE.Mesh(
      new THREE.SphereGeometry(1.32, 32, 22, 0, Math.PI * 2, 0, Math.PI * 0.54),
      impactDomeMat
    );
    impactDome.visible = false;
    scene.add(impactDome);

    const impactPointLight = new THREE.PointLight(0xff8418, 0, 14, 1.55);
    scene.add(impactPointLight);

    // === ORBIT CAMERA, COMBAT STATE MACHINE & PHYSICS CONTROLLER ===
    let giEnabled = true;
    let combatState = 'idle'; // 'idle' | 'slash' | 'claw' | 'spike' | 'breath'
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
      spike: 'Dragon Spike [Q]',
      claw: 'Dragon Claw [F]',
      breath: 'Dragon Rage Breath [E]'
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
        slashBaseHist.length = 0;
        slashTipHist.length = 0;
        slashRibbon.mesh.visible = false;
      } else if (type === 'claw') {
        leftGiantClaw.group.visible = true;
        rightGiantClaw.group.visible = true;
        clawShaderMat.uniforms.uDissolve.value = 1.0;
        clawShaderMat.uniforms.uOpacity.value = 0.0;
        clawTrailMat.uniforms.uOpacity.value = 0.0;
        for (let c = 0; c < 2; c++) {
          for (let tIdx = 0; tIdx < 4; tIdx++) {
            clawHistories[c][tIdx].length = 0;
            clawTrails[c][tIdx].mesh.visible = false;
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
        spawnShockwave(dragonBoy.position.x, dragonBoy.position.z, 0xffe8aa, 0.45, 9.5, 1.8, 0.85);
        for (let i = 0; i < 36; i++) {
          const a = Math.random() * Math.PI * 2;
          const r = 0.6 + Math.random() * 1.6;
          emitParticle({
            x: dragonBoy.position.x + Math.cos(a) * r,
            y: 0.1 + Math.random() * 0.4,
            z: dragonBoy.position.z + Math.sin(a) * r,
            vx: Math.cos(a) * 1.2,
            vy: 3.5 + Math.random() * 4.5,
            vz: Math.sin(a) * 1.2,
            drag: 0.8,
            life: 0.7 + Math.random() * 0.45,
            size0: 0.24,
            size1: 0.03,
            r: 1.0, g: 0.9, b: 0.56
          });
        }
      }
    };

    controlsRef.current = {
      setGI: (v) => {
        giEnabled = v;
        setGiOn(v);
      },
      setWireframe: (v) => {
        allMaterials.forEach((m) => {
          m.wireframe = v;
        });
        setWireframeOn(v);
      },
      triggerAttack,
      resetCamera: () => {
        targetRot = { x: 0.12, y: 0.08 };
        targetZoom = 5.8;
        eCamBlend = 0;
        dragonBoy.position.set(0, 0, 0);
        dragonBoy.rotation.y = 0;
        jumpY = 0;
        jumpVy = 0;
      }
    };

    const dom = renderer.domElement;
    const onDown = (e) => {
      isDragging = true;
      prev = { x: e.clientX, y: e.clientY };
    };
    const onMove = (e) => {
      if (!isDragging) return;
      targetRot.y -= (e.clientX - prev.x) * 0.008;
      targetRot.x = Math.max(-0.08, Math.min(0.75, targetRot.x + (e.clientY - prev.y) * 0.006));
      prev = { x: e.clientX, y: e.clientY };
    };
    const onUp = () => {
      isDragging = false;
    };
    const onWheel = (e) => {
      targetZoom = Math.max(2.6, Math.min(11.5, targetZoom + e.deltaY * 0.005));
    };
    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (e.repeat) return;
      if (k === ' ') {
        e.preventDefault();
        triggerAttack('slash');
      } else if (k === 'q' || k === '2') {
        triggerAttack('spike');
      } else if (k === 'f') {
        triggerAttack('claw');
      } else if (k === 'e') {
        triggerAttack('breath');
      }
    };
    const onKeyUp = (e) => {
      keys[e.key.toLowerCase()] = false;
    };
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      pMat.uniforms.uScale.value = h * 0.52;
      smMat.uniforms.uScale.value = h * 0.55;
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

      // Update shader clocks only when not frozen by hit-stop
      const inHitStop = hitStopTimer > 0;
      if (inHitStop) {
        hitStopTimer = Math.max(0, hitStopTimer - rawDt);
      }
      const dt = inHitStop ? 0 : rawDt;

      // Camera shake decays even during hit-stop for punchy tactile feel
      trauma = Math.max(0, trauma - rawDt * 1.48);

      let inF = 0;
      let inR = 0;
      if (combatState === 'idle') {
        if (keys['w'] || keys['arrowup']) inF += 1;
        if (keys['s'] || keys['arrowdown']) inF -= 1;
        if (keys['a'] || keys['arrowleft']) inR -= 1;
        if (keys['d'] || keys['arrowright']) inR += 1;
      }
      const isMoving = inF !== 0 || inR !== 0;
      if (isMoving !== lastMoving) {
        lastMoving = isMoving;
        setMoveState(isMoving ? 'Moving' : 'Idle');
      }

      const fwdX = Math.sin(dragonBoy.rotation.y);
      const fwdZ = Math.cos(dragonBoy.rotation.y);
      let hairWindTarget = 0;
      let sashWindTarget = 0;

      if (dt > 0) {
        slashRibbon.mat.uniforms.uTime.value += dt;
        waveMat.uniforms.uTime.value += dt;
        clawShaderMat.uniforms.uTime.value += dt;
        clawTrailMat.uniforms.uTime.value += dt;
        beamCoreMat.uniforms.uTime.value += dt;
        beamShellMat.uniforms.uTime.value += dt;
        beamFlameMat.uniforms.uTime.value += dt;
        spiralMat.uniforms.uTime.value += dt;
        impactDomeMat.uniforms.uTime.value += dt;
        dragonVeinMat.uniforms.uTime.value += dt;
        muzzleFlareRingMat.uniforms.uTime.value += dt;

        // Horizontal impulse/recoil slide with friction clamped inside arena
        if (Math.abs(charVelX) > 0.01 || Math.abs(charVelZ) > 0.01) {
          dragonBoy.position.x += charVelX * dt;
          dragonBoy.position.z += charVelZ * dt;
          const damp = Math.exp(-charFriction * dt);
          charVelX *= damp;
          charVelZ *= damp;
          const distA = Math.hypot(dragonBoy.position.x, dragonBoy.position.z);
          if (distA > 4.1) {
            dragonBoy.position.x = (dragonBoy.position.x / distA) * 4.1;
            dragonBoy.position.z = (dragonBoy.position.z / distA) * 4.1;
          }
        }

        if (isMoving) {
          camera.getWorldDirection(_fwd);
          _fwd.y = 0;
          if (_fwd.lengthSq() > 1e-5) _fwd.normalize();
          _right.crossVectors(_fwd, THREE.Object3D.DEFAULT_UP).normalize();

          let dx = _fwd.x * inF + _right.x * inR;
          let dz = _fwd.z * inF + _right.z * inR;
          const len = Math.hypot(dx, dz) || 1;
          dx /= len;
          dz /= len;

          const speed = 3.2;
          dragonBoy.position.x += dx * speed * dt;
          dragonBoy.position.z += dz * speed * dt;

          const dist = Math.hypot(dragonBoy.position.x, dragonBoy.position.z);
          if (dist > 4.1) {
            dragonBoy.position.x = (dragonBoy.position.x / dist) * 4.1;
            dragonBoy.position.z = (dragonBoy.position.z / dist) * 4.1;
          }

          const targetYaw = Math.atan2(dx, dz);
          let diff = targetYaw - dragonBoy.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          dragonBoy.rotation.y += diff * Math.min(1, dt * 10);

          walkPhase += dt * 8.5;
          const sw = Math.sin(walkPhase);
          leftLeg.rotation.x = sw * 0.55;
          rightLeg.rotation.x = -sw * 0.55;
          leftArm.rotation.x = -0.32 - sw * 0.35;
          rightArm.rotation.x = -0.62 + sw * 0.25;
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

        // === MASTER COMBAT STATE MACHINE ===
        if (combatState === 'slash') {
          attackTimer += dt;
          if (attackTimer < 0.09) {
            // 0.00-0.09s Fast anticipation: snappy knee bend, right twist, katana pullback & charge sparks
            const p = attackTimer / 0.09;
            const ep = 1 - Math.pow(1 - p, 2.2);
            torso.position.y = THREE.MathUtils.lerp(0.78, 0.65, ep);
            rightLeg.rotation.x = THREE.MathUtils.lerp(0, -0.34, ep);
            leftLeg.rotation.x = THREE.MathUtils.lerp(0, 0.28, ep);
            torso.rotation.y = THREE.MathUtils.lerp(0, -0.92, ep);
            torso.rotation.x = THREE.MathUtils.lerp(0, 0.12, ep);
            rightArm.rotation.set(
              THREE.MathUtils.lerp(rightArmBaseRot.x, -0.35, ep),
              THREE.MathUtils.lerp(rightArmBaseRot.y, -1.18, ep),
              THREE.MathUtils.lerp(rightArmBaseRot.z, -0.45, ep)
            );
            leftArm.rotation.set(
              THREE.MathUtils.lerp(leftArmBaseRot.x, -0.58, ep),
              THREE.MathUtils.lerp(leftArmBaseRot.y, 0.55, ep),
              THREE.MathUtils.lerp(leftArmBaseRot.z, -0.32, ep)
            );
            rightWrist.rotation.set(
              THREE.MathUtils.lerp(0, -0.25, ep),
              THREE.MathUtils.lerp(0, -0.42, ep),
              0
            );
            katana.rotation.set(
              THREE.MathUtils.lerp(katanaBaseRot.x, -0.15, ep),
              THREE.MathUtils.lerp(katanaBaseRot.y, -0.3, ep),
              THREE.MathUtils.lerp(katanaBaseRot.z, -0.2, ep)
            );
            katanaBaseMarker.getWorldPosition(_tmpA);
            katanaTipMarker.getWorldPosition(_tmpB);
            _tmpC.lerpVectors(_tmpA, _tmpB, 0.55);
            for (let i = 0; i < 3; i++) {
              const ang = Math.random() * Math.PI * 2;
              const rad = 0.6 + Math.random() * 0.6;
              emitParticle({
                x: _tmpC.x + Math.cos(ang) * rad,
                y: _tmpC.y + (Math.random() - 0.5) * 0.65,
                z: _tmpC.z + Math.sin(ang) * rad,
                attract: true,
                ax: _tmpC.x,
                ay: _tmpC.y,
                az: _tmpC.z,
                attractForce: 34,
                drag: 2.5,
                life: 0.16,
                size0: 0.16,
                size1: 0.04,
                r: 1.0, g: 0.85, b: 0.35
              });
            }
          } else if (attackTimer < 0.19) {
            // 0.09-0.19s Blazing strike: tight 15ms staggered joint chain + high-speed forward lunge
            const st = attackTimer - 0.09;
            if (!impact2Triggered) {
              impact2Triggered = true;
              charVelX = fwdX * 12.2;
              charVelZ = fwdZ * 12.2;
              charFriction = 7.8;
              slashRibbon.mesh.visible = true;
              slashRibbon.mat.uniforms.uOpacity.value = 1.0;
              slashRibbon.mat.uniforms.uHeadFade.value = 0.0;
            }
            // Fast staggered chain: hips (0ms), torso (+15ms), shoulder (+30ms), elbow (+45ms), wrist (+60ms)
            const kHips = Math.min(1, Math.max(0, st / 0.055));
            const kTorso = Math.min(1, Math.max(0, (st - 0.015) / 0.055));
            const kShoulder = Math.min(1, Math.max(0, (st - 0.03) / 0.05));
            const kElbow = Math.min(1, Math.max(0, (st - 0.045) / 0.045));
            const kWrist = Math.min(1, Math.max(0, (st - 0.06) / 0.038));

            torso.position.y = THREE.MathUtils.lerp(0.65, 0.76, kHips);
            rightLeg.rotation.x = THREE.MathUtils.lerp(-0.34, 0.38, kHips);
            leftLeg.rotation.x = THREE.MathUtils.lerp(0.28, -0.45, kHips);
            torso.rotation.y = THREE.MathUtils.lerp(-0.92, 0.94, 1 - Math.pow(1 - kTorso, 2.4));
            torso.rotation.x = THREE.MathUtils.lerp(0.12, 0.24, kTorso);
            rightArm.rotation.set(
              THREE.MathUtils.lerp(-0.35, -0.58, kShoulder),
              THREE.MathUtils.lerp(-1.18, 1.24, 1 - Math.pow(1 - kShoulder, 2.4)),
              THREE.MathUtils.lerp(-0.45, 0.35, kShoulder)
            );
            leftArm.rotation.set(-0.22, -0.45, -0.45);
            rightWrist.rotation.set(
              THREE.MathUtils.lerp(-0.25, 0.05, kElbow),
              THREE.MathUtils.lerp(-0.42, 0.45, kElbow),
              0
            );
            katana.rotation.set(
              THREE.MathUtils.lerp(-0.15, -0.05, kWrist),
              THREE.MathUtils.lerp(-0.3, 0.72, kWrist),
              THREE.MathUtils.lerp(-0.2, 0.2, kWrist)
            );

            // Force world matrix update so real sword base & tip world positions are exact this frame
            dragonBoy.updateMatrixWorld(true);
            katanaBaseMarker.getWorldPosition(_tmpA);
            katanaTipMarker.getWorldPosition(_tmpB);
            if (
              slashBaseHist.length === 0 ||
              slashTipHist[slashTipHist.length - 1].distanceTo(_tmpB) > 0.03
            ) {
              slashBaseHist.push(_tmpA.clone());
              slashTipHist.push(_tmpB.clone());
            }
            if (slashBaseHist.length >= 2) {
              updateRibbonFromCurves(slashRibbon, slashBaseHist, slashTipHist, 1.18);
            }
            // Trailing sparks along the kinetic blade tip
            const keSpd = 1.0 + Math.hypot(charVelX, charVelZ) * 0.45;
            emitParticle({
              x: _tmpB.x, y: _tmpB.y, z: _tmpB.z,
              vx: (Math.random() - 0.5) * keSpd * 1.4,
              vy: 0.6 + Math.random() * keSpd,
              vz: (Math.random() - 0.5) * keSpd * 1.4,
              gravity: 3.2, drag: 1.4, life: 0.3, size0: 0.22, size1: 0.03,
              r: 1.0, g: 0.74, b: 0.16
            });
          } else if (attackTimer < 0.46) {
            if (!impactTriggered) {
              // 0.19s Impact: crisp 45ms hit-stop, kinetic-energy shake, fast crescent wave & floor scorch
              impactTriggered = true;
              hitStopTimer = 0.045;
              const ke = 0.5 * (charVelX * charVelX + charVelZ * charVelZ);
              const keNorm = Math.min(1.0, 0.45 + ke / 58.0);
              addTrauma(0.5 + keNorm * 0.38, 0.9);
              spawnShockwave(dragonBoy.position.x + fwdX * 1.25, dragonBoy.position.z + fwdZ * 1.25, 0xffaa28, 0.45, 11.5, 2.8, 0.9);
              showDecal(scorchDecal, dragonBoy.position.x + fwdX * 1.15, dragonBoy.position.z + fwdZ * 1.15, dragonBoy.rotation.y, 2.4, 0.92, 1.0);

              // Pad a full 220° arc into the ribbon tail if sparse frames left it shorter
              if (slashBaseHist.length < 4) {
                slashBaseHist.length = 0;
                slashTipHist.length = 0;
                for (let i = 0; i <= 14; i++) {
                  const u = i / 14;
                  const a = dragonBoy.rotation.y + (-1.92 + u * 3.84);
                  slashBaseHist.push(new THREE.Vector3(dragonBoy.position.x + Math.sin(a) * 0.95, 1.15, dragonBoy.position.z + Math.cos(a) * 0.95));
                  slashTipHist.push(new THREE.Vector3(dragonBoy.position.x + Math.sin(a) * 2.55, 1.24 + (u - 0.5) * 0.25, dragonBoy.position.z + Math.cos(a) * 2.55));
                }
                updateRibbonFromCurves(slashRibbon, slashBaseHist, slashTipHist, 1.0);
              }

              // Launch crescent wave forward at high speed with drag
              crescentWave.position.set(dragonBoy.position.x + fwdX * 1.45, 1.18, dragonBoy.position.z + fwdZ * 1.45);
              crescentWave.rotation.set(0, dragonBoy.rotation.y, 0.14);
              crescentWave.scale.setScalar(0.95);
              crescentWave.visible = true;
              waveMat.uniforms.uOpacity.value = 1.0;
              waveMat.uniforms.uHeadFade.value = 0.0;
              waveState.active = true;
              waveState.vx = fwdX * 18.5;
              waveState.vz = fwdZ * 18.5;
              waveState.age = 0;

              // Burst kinetic sparks outward
              const sparkSpd = 3.8 + keNorm * 6.5;
              for (let i = 0; i < 36; i++) {
                const a = dragonBoy.rotation.y + (Math.random() - 0.5) * 2.2;
                const s = sparkSpd * (0.45 + Math.random() * 0.85);
                emitParticle({
                  x: dragonBoy.position.x + fwdX * 1.4,
                  y: 1.15 + (Math.random() - 0.5) * 0.4,
                  z: dragonBoy.position.z + fwdZ * 1.4,
                  vx: Math.sin(a) * s,
                  vy: 1.2 + Math.random() * 3.8,
                  vz: Math.cos(a) * s,
                  gravity: 6.5, drag: 1.6, life: 0.34 + Math.random() * 0.2,
                  size0: 0.22, size1: 0.03, r: 1.0, g: 0.72 + Math.random() * 0.25, b: 0.18
                });
              }
              resetRigSprings();
            }
            // 0.19-0.46s Snappy follow-through & fast spring recovery back to idle
            const fp = Math.min(1, (attackTimer - 0.19) / 0.27);
            slashRibbon.mat.uniforms.uOpacity.value = Math.max(0, 1.0 - fp * 1.35);
            slashRibbon.mat.uniforms.uHeadFade.value = fp * 0.9;
            torso.position.y = THREE.MathUtils.lerp(torso.position.y, 0.78, 0.24);
            rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.24);
            leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.24);
            torso.rotation.y = stepSpring(torsoYawSpring, 0, 280, 20, dt);
            torso.rotation.x = stepSpring(torsoPitchSpring, 0, 280, 20, dt);
            rightArm.rotation.set(
              stepSpring(rArmXSpring, rightArmBaseRot.x, 280, 20, dt),
              stepSpring(rArmYSpring, rightArmBaseRot.y, 280, 20, dt),
              stepSpring(rArmZSpring, rightArmBaseRot.z, 280, 20, dt)
            );
            leftArm.rotation.set(
              stepSpring(lArmXSpring, leftArmBaseRot.x, 280, 20, dt),
              stepSpring(lArmYSpring, leftArmBaseRot.y, 280, 20, dt),
              stepSpring(lArmZSpring, leftArmBaseRot.z, 280, 20, dt)
            );
            rightWrist.rotation.set(stepSpring(rWristXSpring, 0, 280, 20, dt), stepSpring(rWristYSpring, 0, 280, 20, dt), 0);
            katana.rotation.set(
              stepSpring(katanaXSpring, katanaBaseRot.x, 280, 20, dt),
              stepSpring(katanaYSpring, katanaBaseRot.y, 280, 20, dt),
              stepSpring(katanaZSpring, katanaBaseRot.z, 280, 20, dt)
            );
          } else {
            slashRibbon.mesh.visible = false;
            combatState = 'idle';
            setCombatLabel('Idle');
          }
        } else if (combatState === 'spike') {
          attackTimer += dt;
          if (attackTimer < 0.2) {
            // 0.00-0.20s Deep crouch
            const p = attackTimer / 0.2;
            torso.position.y = THREE.MathUtils.lerp(0.78, 0.5, p);
            torso.rotation.x = THREE.MathUtils.lerp(0, 0.36, p);
            rightLeg.rotation.x = THREE.MathUtils.lerp(0, -0.58, p);
            leftLeg.rotation.x = THREE.MathUtils.lerp(0, -0.58, p);
            rightArm.rotation.set(THREE.MathUtils.lerp(rightArmBaseRot.x, -0.3, p), THREE.MathUtils.lerp(rightArmBaseRot.y, -0.25, p), THREE.MathUtils.lerp(rightArmBaseRot.z, -0.2, p));
            leftArm.rotation.set(THREE.MathUtils.lerp(leftArmBaseRot.x, -0.45, p), THREE.MathUtils.lerp(leftArmBaseRot.y, 0.35, p), THREE.MathUtils.lerp(leftArmBaseRot.z, 0.25, p));
          } else if (attackTimer < 0.55) {
            // 0.20-0.55s True 9.81 gravity parabola jump with katana raised in both hands
            if (!impact2Triggered) {
              impact2Triggered = true;
              jumpVy = 4.45;
              charVelX = fwdX * 2.1;
              charVelZ = fwdZ * 2.1;
              charFriction = 2.0;
            }
            jumpVy -= 9.81 * dt;
            jumpY = Math.max(0, jumpY + jumpVy * dt);
            dragonBoy.position.y = jumpY;

            const p = Math.min(1, (attackTimer - 0.2) / 0.24);
            torso.position.y = THREE.MathUtils.lerp(0.5, 0.8, p);
            torso.rotation.x = THREE.MathUtils.lerp(0.36, -0.22, p);
            rightLeg.rotation.x = THREE.MathUtils.lerp(-0.58, 0.42, p);
            leftLeg.rotation.x = THREE.MathUtils.lerp(-0.58, -0.35, p);
            // Both hands raised overhead gripping the katana
            rightArm.rotation.set(THREE.MathUtils.lerp(-0.3, -2.52, p), THREE.MathUtils.lerp(-0.25, 0.14, p), THREE.MathUtils.lerp(-0.2, -0.34, p));
            leftArm.rotation.set(THREE.MathUtils.lerp(-0.45, -2.42, p), THREE.MathUtils.lerp(0.35, -0.22, p), THREE.MathUtils.lerp(0.25, 0.46, p));
            katana.rotation.set(THREE.MathUtils.lerp(katanaBaseRot.x, -0.58, p), THREE.MathUtils.lerp(katanaBaseRot.y, 0.0, p), THREE.MathUtils.lerp(katanaBaseRot.z, -0.1, p));
          } else if (attackTimer < 0.68) {
            // 0.55-0.68s Fast downward slam into the temple floor
            const p = (attackTimer - 0.55) / 0.13;
            jumpVy -= 42.0 * dt;
            jumpY = Math.max(0, jumpY + jumpVy * dt);
            dragonBoy.position.y = THREE.MathUtils.lerp(jumpY, 0, Math.pow(p, 1.8));
            torso.position.y = THREE.MathUtils.lerp(0.8, 0.58, p);
            torso.rotation.x = THREE.MathUtils.lerp(-0.22, 0.48, p);
            rightArm.rotation.set(THREE.MathUtils.lerp(-2.52, -0.28, p), 0.1, THREE.MathUtils.lerp(-0.34, 0.05, p));
            leftArm.rotation.set(THREE.MathUtils.lerp(-2.42, -0.35, p), -0.12, THREE.MathUtils.lerp(0.46, 0.15, p));
            katana.rotation.set(THREE.MathUtils.lerp(-0.58, 0.62, p), 0, 0);
          } else if (attackTimer < 1.25) {
            if (!impactTriggered) {
              // 0.68-0.77s Impact: 90ms hit-stop, strong vertical camera shake, cracks, shockwave & trigger 5 rows
              impactTriggered = true;
              hitStopTimer = 0.09;
              jumpY = 0;
              jumpVy = 0;
              dragonBoy.position.y = 0;
              addTrauma(0.95, 2.25);
              const slamX = dragonBoy.position.x + fwdX * 0.95;
              const slamZ = dragonBoy.position.z + fwdZ * 0.95;
              spawnShockwave(slamX, slamZ, 0xffaa18, 0.42, 10.5, 1.9, 0.98);
              showDecal(crackDecal, slamX, slamZ, dragonBoy.rotation.y, 3.2, 0.95, 1.0);
              spawnDebris(slamX, slamZ, 16, 4.8, fwdX, fwdZ, 1.2);
              for (let i = 0; i < 22; i++) {
                const a = Math.random() * Math.PI * 2;
                emitSmoke({
                  x: slamX + Math.cos(a) * 0.4,
                  y: 0.18,
                  z: slamZ + Math.sin(a) * 0.4,
                  vx: Math.cos(a) * (1.5 + Math.random() * 2.5),
                  vy: 0.8 + Math.random() * 1.4,
                  vz: Math.sin(a) * (1.5 + Math.random() * 2.5),
                  size0: 0.6, size1: 1.9, r: 0.48, g: 0.39, b: 0.3, alpha0: 0.48, life: 0.95
                });
              }
              // Launch 5 forward crystal cluster rows 60ms apart
              spikeSeq.active = true;
              spikeSeq.timer = 0;
              spikeSeq.ox = dragonBoy.position.x;
              spikeSeq.oz = dragonBoy.position.z;
              spikeSeq.dirX = fwdX;
              spikeSeq.dirZ = fwdZ;
              spikeSeq.yaw = dragonBoy.rotation.y;
              spikeRows.forEach((row) => {
                row.active = false;
                row.triggered = false;
                row.shattered = false;
                row.age = 0;
                row.spring.x = 0;
                row.spring.v = 0;
                row.group.visible = false;
                row.mat.opacity = 0.94;
                row.coreMat.opacity = 0.85;
                row.shards.forEach((sh) => {
                  sh.mesh.position.copy(sh.basePos);
                  sh.mesh.rotation.copy(sh.baseRot);
                  sh.mesh.scale.setScalar(1);
                });
              });
              resetRigSprings();
            }
            // 0.77s+ Slow controlled rise back to idle
            const rp = Math.min(1, (attackTimer - 0.77) / 0.48);
            const ease = rp * rp * (3 - 2 * rp);
            torso.position.y = THREE.MathUtils.lerp(0.58, 0.78, ease);
            torso.rotation.x = THREE.MathUtils.lerp(0.48, 0, ease);
            rightLeg.rotation.x = THREE.MathUtils.lerp(-0.58, 0, ease);
            leftLeg.rotation.x = THREE.MathUtils.lerp(-0.58, 0, ease);
            rightArm.rotation.set(
              THREE.MathUtils.lerp(-0.28, rightArmBaseRot.x, ease),
              THREE.MathUtils.lerp(0.1, rightArmBaseRot.y, ease),
              THREE.MathUtils.lerp(0.05, rightArmBaseRot.z, ease)
            );
            leftArm.rotation.set(
              THREE.MathUtils.lerp(-0.35, leftArmBaseRot.x, ease),
              THREE.MathUtils.lerp(-0.12, leftArmBaseRot.y, ease),
              THREE.MathUtils.lerp(0.15, leftArmBaseRot.z, ease)
            );
            katana.rotation.set(
              THREE.MathUtils.lerp(0.62, katanaBaseRot.x, ease),
              THREE.MathUtils.lerp(0, katanaBaseRot.y, ease),
              THREE.MathUtils.lerp(0, katanaBaseRot.z, ease)
            );
          } else {
            dragonBoy.position.y = 0;
            combatState = 'idle';
            setCombatLabel('Idle');
          }
        } else if (combatState === 'claw') {
          attackTimer += dt;
          if (attackTimer < 0.25) {
            // 0.00-0.25s Low twin stance; claws form from swirling embers & pull wide; talons open
            const p = attackTimer / 0.25;
            torso.position.y = THREE.MathUtils.lerp(0.78, 0.56, p);
            torso.rotation.x = THREE.MathUtils.lerp(0, 0.28, p);
            rightLeg.rotation.x = THREE.MathUtils.lerp(0, -0.45, p);
            leftLeg.rotation.x = THREE.MathUtils.lerp(0, 0.35, p);
            leftArm.rotation.set(THREE.MathUtils.lerp(leftArmBaseRot.x, -0.75, p), THREE.MathUtils.lerp(leftArmBaseRot.y, 0.85, p), -0.6);
            rightArm.rotation.set(THREE.MathUtils.lerp(rightArmBaseRot.x, -0.75, p), THREE.MathUtils.lerp(rightArmBaseRot.y, -0.85, p), 0.6);

            clawShaderMat.uniforms.uOpacity.value = Math.min(0.95, p * 1.45);
            clawShaderMat.uniforms.uDissolve.value = THREE.MathUtils.lerp(0.95, 0.0, p);

            leftGiantClaw.group.position.set(THREE.MathUtils.lerp(0.7, 1.55, p), THREE.MathUtils.lerp(1.15, 1.65, p), THREE.MathUtils.lerp(0.45, 0.72, p));
            rightGiantClaw.group.position.set(THREE.MathUtils.lerp(-0.7, -1.55, p), THREE.MathUtils.lerp(1.15, 1.65, p), THREE.MathUtils.lerp(0.45, 0.72, p));
            leftGiantClaw.group.rotation.set(-0.22, -0.45, 0.72);
            rightGiantClaw.group.rotation.set(-0.22, 0.45, -0.72);
            leftGiantClaw.group.scale.setScalar(0.55 + p * 0.55);
            rightGiantClaw.group.scale.setScalar(0.55 + p * 0.55);

            // Talons open wide on pull-back
            [leftGiantClaw, rightGiantClaw].forEach((cl) => {
              cl.talons.forEach((tn) => {
                tn.basePivot.rotation.x = THREE.MathUtils.lerp(0.1, -0.48, p);
                tn.midPivot.rotation.x = THREE.MathUtils.lerp(0.25, -0.42, p);
              });
              cl.group.getWorldPosition(_tmpA);
              const a = Math.random() * Math.PI * 2;
              emitParticle({
                x: _tmpA.x + Math.cos(a) * 0.9,
                y: _tmpA.y + (Math.random() - 0.5) * 0.9,
                z: _tmpA.z + Math.sin(a) * 0.9,
                attract: true,
                ax: _tmpA.x, ay: _tmpA.y, az: _tmpA.z,
                attractForce: 22, swirl: 8, drag: 2.0, life: 0.28, size0: 0.22, size1: 0.04,
                r: 1.0, g: 0.78, b: 0.2
              });
            });
          } else if (attackTimer < 0.45) {
            // 0.25-0.45s Explosive ease-in X cross-slash; talons snap closed; 4 trails per claw
            const u = (attackTimer - 0.25) / 0.2;
            const easeIn = Math.pow(u, 2.3);
            clawShaderMat.uniforms.uOpacity.value = 1.0;
            clawShaderMat.uniforms.uDissolve.value = 0.0;
            clawTrailMat.uniforms.uOpacity.value = 0.95;

            leftGiantClaw.group.position.set(
              THREE.MathUtils.lerp(1.55, -1.05, easeIn),
              THREE.MathUtils.lerp(1.65, 0.85, easeIn),
              THREE.MathUtils.lerp(0.72, 2.15, easeIn)
            );
            rightGiantClaw.group.position.set(
              THREE.MathUtils.lerp(-1.55, 1.05, easeIn),
              THREE.MathUtils.lerp(1.65, 0.85, easeIn),
              THREE.MathUtils.lerp(0.72, 2.15, easeIn)
            );
            leftGiantClaw.group.rotation.set(0.32, THREE.MathUtils.lerp(-0.45, 0.55, easeIn), THREE.MathUtils.lerp(0.72, -0.45, easeIn));
            rightGiantClaw.group.rotation.set(0.32, THREE.MathUtils.lerp(0.45, -0.55, easeIn), THREE.MathUtils.lerp(-0.72, 0.45, easeIn));

            // Snap talons closed as claws slam through X
            [leftGiantClaw, rightGiantClaw].forEach((cl) => {
              cl.talons.forEach((tn) => {
                tn.basePivot.rotation.x = THREE.MathUtils.lerp(-0.48, 0.56, Math.pow(u, 1.6));
                tn.midPivot.rotation.x = THREE.MathUtils.lerp(-0.42, 0.72, Math.pow(u, 1.6));
              });
            });

            torso.rotation.x = THREE.MathUtils.lerp(0.28, 0.42, easeIn);
            leftArm.rotation.set(-1.35, -0.5, -0.2);
            rightArm.rotation.set(-1.35, 0.5, 0.2);

            // Sample 4 world-space talon tip trails per claw (8 total)
            dragonBoy.updateMatrixWorld(true);
            [leftGiantClaw, rightGiantClaw].forEach((cl, cIdx) => {
              cl.tipMarkers.forEach((marker, tIdx) => {
                marker.getWorldPosition(_tmpA);
                const hist = clawHistories[cIdx][tIdx];
                if (hist.length === 0 || hist[hist.length - 1].distanceTo(_tmpA) > 0.03) {
                  hist.push(_tmpA.clone());
                  if (hist.length > 20) hist.shift();
                }
                if (hist.length >= 2) {
                  const ribbon = clawTrails[cIdx][tIdx];
                  ribbon.mesh.visible = true;
                  const bPts = hist.map((p) => new THREE.Vector3(p.x, p.y - 0.14, p.z));
                  updateRibbonFromCurves(ribbon, bPts, hist, 1.0);
                }
              });
            });
          } else if (attackTimer < 1.0) {
            if (!impactTriggered) {
              // 0.45-0.53s Impact: 80ms hit-stop, X flash, floor gouges, shockwave, recoil, directional stone chips
              impactTriggered = true;
              hitStopTimer = 0.08;
              addTrauma(0.86, 1.25);
              charVelX = -fwdX * 4.4;
              charVelZ = -fwdZ * 4.4;
              charFriction = 6.5;

              const ix = dragonBoy.position.x + fwdX * 1.65;
              const iz = dragonBoy.position.z + fwdZ * 1.65;
              xFlashGroup.position.set(ix, 1.22, iz);
              xFlashGroup.rotation.y = dragonBoy.rotation.y;
              xFlashGroup.scale.setScalar(0.5);
              xFlashGroup.visible = true;
              xFlashAlpha = 1.0;

              showDecal(gougeDecal, ix, iz, dragonBoy.rotation.y, 3.0, 0.96, 1.0);
              spawnShockwave(ix, iz, 0xff9b18, 0.4, 9.5, 2.0, 0.95);
              spawnDebris(ix, iz, 20, 5.2, fwdX, fwdZ, 2.4);
              for (let i = 0; i < 36; i++) {
                const a = dragonBoy.rotation.y + (Math.random() - 0.5) * 1.8;
                const s = 3.5 + Math.random() * 5.8;
                emitParticle({
                  x: ix, y: 1.2 + (Math.random() - 0.5) * 0.5, z: iz,
                  vx: Math.sin(a) * s, vy: 1.5 + Math.random() * 3.5, vz: Math.cos(a) * s,
                  gravity: 7.0, drag: 1.4, life: 0.45 + Math.random() * 0.25,
                  size0: 0.24, size1: 0.03, r: 1.0, g: 0.78, b: 0.22
                });
              }
              resetRigSprings();
            }
            // 0.53-1.00s Burn-out: claws dissolve away with upward embers, smooth recovery
            const bp = Math.min(1, (attackTimer - 0.53) / 0.47);
            clawShaderMat.uniforms.uDissolve.value = bp * 1.15;
            clawShaderMat.uniforms.uOpacity.value = Math.max(0, 1.0 - bp * 1.15);
            clawTrailMat.uniforms.uOpacity.value = Math.max(0, 1.0 - bp * 1.8);
            if (Math.random() < 0.75) {
              [leftGiantClaw, rightGiantClaw].forEach((cl) => {
                cl.group.getWorldPosition(_tmpA);
                emitParticle({
                  x: _tmpA.x + (Math.random() - 0.5) * 0.9,
                  y: _tmpA.y + (Math.random() - 0.5) * 0.5,
                  z: _tmpA.z + (Math.random() - 0.5) * 0.6,
                  vx: (Math.random() - 0.5) * 1.2, vy: 1.8 + Math.random() * 2.5, vz: (Math.random() - 0.5) * 1.2,
                  life: 0.42, size0: 0.2, size1: 0.03, r: 1.0, g: 0.62, b: 0.1
                });
              });
            }
            torso.position.y = THREE.MathUtils.lerp(torso.position.y, 0.78, 0.12);
            torso.rotation.x = stepSpring(torsoPitchSpring, 0, 130, 14, dt);
            rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.14);
            leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.14);
            leftArm.rotation.set(
              stepSpring(lArmXSpring, leftArmBaseRot.x, 130, 14, dt),
              stepSpring(lArmYSpring, leftArmBaseRot.y, 130, 14, dt),
              stepSpring(lArmZSpring, leftArmBaseRot.z, 130, 14, dt)
            );
            rightArm.rotation.set(
              stepSpring(rArmXSpring, rightArmBaseRot.x, 130, 14, dt),
              stepSpring(rArmYSpring, rightArmBaseRot.y, 130, 14, dt),
              stepSpring(rArmZSpring, rightArmBaseRot.z, 130, 14, dt)
            );
          } else {
            leftGiantClaw.group.visible = false;
            rightGiantClaw.group.visible = false;
            for (let c = 0; c < 2; c++) {
              for (let tIdx = 0; tIdx < 4; tIdx++) {
                clawTrails[c][tIdx].mesh.visible = false;
              }
            }
            combatState = 'idle';
            setCombatLabel('Idle');
          }
        } else if (combatState === 'breath') {
          attackTimer += dt;
          // Compute floor impact strictly ahead of Krish & inside the temple arena floor
          let targetX = dragonBoy.position.x + fwdX * 5.4;
          let targetZ = dragonBoy.position.z + fwdZ * 5.4;
          const tRad = Math.hypot(targetX, targetZ);
          if (tRad > 9.2) {
            targetX = (targetX / tRad) * 9.2;
            targetZ = (targetZ / tRad) * 9.2;
          }

          if (attackTimer < 0.6) {
            // 0.0-0.6s Summon: dragon coils up behind/above with head extending cleanly in front & above Krish
            const p = attackTimer / 0.6;
            const easeOut = 1 - Math.pow(1 - p, 2.5);
            summonScale = Math.max(0.001, easeOut);
            dragonCoil.position.set(0, THREE.MathUtils.lerp(-1.25, 0, easeOut), THREE.MathUtils.lerp(-0.35, 0, easeOut));
            dHead.position.copy(dHeadBasePos);
            dHead.quaternion.copy(dHeadBaseQuat);
            dJaw.rotation.x = THREE.MathUtils.lerp(dJawBaseRotX, 0.35, easeOut);
            beamGroup.visible = false;
            muzzleFlareGroup.visible = false;
            inwardStreaks.visible = false;
            impactDome.visible = false;
            impactPointLight.intensity = 0;
            torso.position.y = THREE.MathUtils.lerp(torso.position.y, 0.72, 0.14);
            addTrauma(0.16 * (1 - p * 0.4), 1.0);
          } else if (attackTimer < 1.1) {
            // 0.6-1.1s Charge: modest pullback keeping neck joined, jaws open wide, compact glow ring so teeth show
            const p = (attackTimer - 0.6) / 0.5;
            summonScale = 1.0;
            dragonCoil.position.set(0, Math.sin(t * 2.2) * 0.05, 0);
            dHead.position.set(dHeadBasePos.x - 0.06 * p, dHeadBasePos.y + 0.12 * p, dHeadBasePos.z - 0.18 * p);
            dJaw.rotation.x = THREE.MathUtils.lerp(0.35, 0.9, p);

            dragonBoy.updateMatrixWorld(true);
            dHead.getWorldPosition(_tmpA);
            _tmpB.set(targetX, 0.06, targetZ);
            _aimObj.position.copy(_tmpA);
            _aimObj.lookAt(_tmpB);
            dHead.getWorldQuaternion(_aimQuat);
            _aimQuat.slerp(_aimObj.quaternion, Math.min(1, dt * 8));
            dHead.parent.getWorldQuaternion(_parentQuat);
            dHead.quaternion.copy(_parentQuat).invert().multiply(_aimQuat);

            dragonBoy.updateMatrixWorld(true);
            mouthSocket.getWorldPosition(_tmpA);

            // Compact subtle flare ring anchored right at the jaw opening (never hides teeth!)
            muzzleFlareGroup.position.copy(_tmpA);
            muzzleFlareGroup.lookAt(_tmpB);
            muzzleFlareGroup.scale.setScalar(0.28 + p * 0.4 + Math.sin(t * 32) * 0.04);
            muzzleFlareRingMat.uniforms.uOpacity.value = 0.25 + p * 0.36;
            muzzleInnerTorusMat.opacity = 0.2 + p * 0.32;
            muzzleInnerTorus.rotation.z = t * 5.0;
            muzzleFlareGroup.visible = true;

            // Inward ember streak lines converging into mouthSocket
            inwardStreaks.visible = true;
            for (let i = 0; i < STREAK_COUNT; i++) {
              const sd = streakData[i];
              sd.phase = (sd.phase + dt * sd.speed) % 1.0;
              const rHead = Math.max(0.05, sd.dist * (1.0 - sd.phase));
              const rTail = rHead + 0.24 + p * 0.18;
              const o = i * 6;
              streakPosArr[o] = _tmpA.x + sd.dir.x * rTail;
              streakPosArr[o + 1] = _tmpA.y + sd.dir.y * rTail;
              streakPosArr[o + 2] = _tmpA.z + sd.dir.z * rTail;
              streakPosArr[o + 3] = _tmpA.x + sd.dir.x * rHead;
              streakPosArr[o + 4] = _tmpA.y + sd.dir.y * rHead;
              streakPosArr[o + 5] = _tmpA.z + sd.dir.z * rHead;
              const fade = Math.sin(sd.phase * Math.PI) * (0.35 + p * 0.45);
              streakColArr[o] = 0.95 * fade;
              streakColArr[o + 1] = 0.42 * fade;
              streakColArr[o + 2] = 0.06 * fade;
              streakColArr[o + 3] = 1.0 * fade;
              streakColArr[o + 4] = 0.92 * fade;
              streakColArr[o + 5] = 0.68 * fade;
            }
            streakGeo.attributes.position.needsUpdate = true;
            streakGeo.attributes.color.needsUpdate = true;

            for (let i = 0; i < 3; i++) {
              const a = Math.random() * Math.PI * 2;
              const r = 0.9 + Math.random() * 1.1;
              emitParticle({
                x: _tmpA.x + Math.cos(a) * r,
                y: _tmpA.y + (Math.random() - 0.5) * r,
                z: _tmpA.z + Math.sin(a) * r,
                attract: true,
                ax: _tmpA.x, ay: _tmpA.y, az: _tmpA.z,
                attractForce: 32, swirl: 14, drag: 1.8, life: 0.3,
                size0: 0.16, size1: 0.03, r: 1.0, g: 0.86, b: 0.42
              });
            }
            torso.position.y = THREE.MathUtils.lerp(torso.position.y, 0.64, 0.14);
            torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, 0.24, 0.14);
            hairWindTarget = -0.25 * p;
            sashWindTarget = -0.35 * p;
          } else if (attackTimer < 2.4) {
            // 1.1-2.4s Beam: turbulent 3-layer 3D-noise cone + spinning spiral ribbons + ember stream
            const bp = attackTimer - 1.1;
            const expand = Math.min(1, bp / 0.09);
            summonScale = 1.0;
            dHead.position.lerp(dHeadBasePos, 0.22);
            dJaw.rotation.x = 0.88 + Math.sin(t * 32) * 0.035;
            inwardStreaks.visible = false;

            _tmpB.set(targetX, 0.06, targetZ);

            dragonBoy.updateMatrixWorld(true);
            dHead.getWorldPosition(_tmpA);
            _aimObj.position.copy(_tmpA);
            _aimObj.lookAt(_tmpB);
            dHead.getWorldQuaternion(_aimQuat);
            _aimQuat.slerp(_aimObj.quaternion, Math.min(1, dt * 12));
            dHead.parent.getWorldQuaternion(_parentQuat);
            dHead.quaternion.copy(_parentQuat).invert().multiply(_aimQuat);

            dragonBoy.updateMatrixWorld(true);
            mouthSocket.getWorldPosition(_tmpA);

            const fullLen = _tmpA.distanceTo(_tmpB);
            beamGroup.position.copy(_tmpA);
            beamGroup.lookAt(_tmpB);
            beamGroup.scale.set(
              1.0 + Math.sin(t * 44) * 0.04,
              1.0 + Math.cos(t * 38) * 0.04,
              Math.max(0.05, fullLen * expand)
            );
            beamGroup.visible = true;
            beamCoreMat.uniforms.uOpacity.value = 0.72;
            beamShellMat.uniforms.uOpacity.value = 0.78;
            beamFlameMat.uniforms.uOpacity.value = 0.76;
            spiralMat.uniforms.uOpacity.value = 0.85;
            spiralGroup.rotation.z -= dt * 8.5;

            muzzleFlareGroup.position.copy(_tmpA);
            muzzleFlareGroup.lookAt(_tmpB);
            muzzleFlareGroup.scale.setScalar(0.58 + Math.sin(t * 38) * 0.06);
            muzzleFlareRingMat.uniforms.uOpacity.value = 0.52;
            muzzleInnerTorusMat.opacity = 0.42;
            muzzleInnerTorus.rotation.z = t * 9.0;
            muzzleFlareGroup.visible = true;

            // Stream glowing ember particles down the widening turbulent beam cone
            _beamDir.subVectors(_tmpB, _tmpA).normalize();
            for (let i = 0; i < 4; i++) {
              const spd = 11.0 + Math.random() * 6.5;
              const spread = 0.85 + Math.random() * 1.65;
              emitParticle({
                x: _tmpA.x + (Math.random() - 0.5) * 0.24,
                y: _tmpA.y + (Math.random() - 0.5) * 0.24,
                z: _tmpA.z + (Math.random() - 0.5) * 0.24,
                vx: _beamDir.x * spd + (Math.random() - 0.5) * spread,
                vy: _beamDir.y * spd + (Math.random() - 0.5) * spread,
                vz: _beamDir.z * spd + (Math.random() - 0.5) * spread,
                drag: 0.4,
                life: 0.34 + Math.random() * 0.2,
                size0: 0.16,
                size1: 0.05,
                r: 1.0,
                g: 0.68 + Math.random() * 0.28,
                b: 0.16
              });
            }

            if (expand >= 0.92) {
              impactDome.position.set(targetX, 0.0, targetZ);
              impactDome.scale.setScalar(1.0 + Math.sin(t * 30) * 0.12);
              impactDomeMat.uniforms.uOpacity.value = 0.84;
              impactDome.visible = true;
              impactPointLight.position.set(targetX, 1.15, targetZ);
              impactPointLight.intensity = (4.0 + Math.sin(t * 34) * 1.2) * (giEnabled ? 1.0 : 0.2);

              if (!impactTriggered) {
                impactTriggered = true;
                spawnShockwave(targetX, targetZ, 0xffa838, 0.45, 11.5, 1.7, 0.92);
                spawnShockwave(targetX, targetZ, 0xfff0be, 0.25, 7.8, 1.85, 0.78);
                showDecal(craterDecal, targetX, targetZ, dragonBoy.rotation.y, 3.2, 0.96, 1.22);
                spawnDebris(targetX, targetZ, 20, 5.4, -fwdX, -fwdZ, 0.85);
              }

              // Sustain scorch glow, shockwave pulses & flying debris throughout blast
              craterDecal.life = Math.max(craterDecal.life, 2.6);
              impactPulseTimer += dt;
              if (impactPulseTimer >= 0.32) {
                impactPulseTimer = 0;
                spawnShockwave(targetX, targetZ, 0xff9a24, 0.38, 9.8, 1.9, 0.74);
              }
              impactDebrisTimer += dt;
              if (impactDebrisTimer >= 0.42) {
                impactDebrisTimer = 0;
                spawnDebris(targetX, targetZ, 7, 4.6, -fwdX, -fwdZ, 0.65);
              }

              if (Math.random() < 0.88) {
                emitSmoke({
                  x: targetX + (Math.random() - 0.5) * 1.5,
                  y: 0.22,
                  z: targetZ + (Math.random() - 0.5) * 1.5,
                  vx: (Math.random() - 0.5) * 2.8,
                  vy: 1.5 + Math.random() * 2.3,
                  vz: (Math.random() - 0.5) * 2.8,
                  size0: 0.82, size1: 2.45, r: 0.34, g: 0.26, b: 0.2, alpha0: 0.48, life: 1.25
                });
              }
              for (let i = 0; i < 3; i++) {
                const a = Math.random() * Math.PI * 2;
                emitParticle({
                  x: targetX + Math.cos(a) * 0.5,
                  y: 0.2,
                  z: targetZ + Math.sin(a) * 0.5,
                  vx: Math.cos(a) * (2.5 + Math.random() * 4.5),
                  vy: 3.5 + Math.random() * 5.2,
                  vz: Math.sin(a) * (2.5 + Math.random() * 4.5),
                  gravity: 5.5, drag: 1.2, life: 0.55 + Math.random() * 0.35,
                  size0: 0.22, size1: 0.04, r: 1.0, g: 0.65 + Math.random() * 0.3, b: 0.14
                });
              }
            }

            // Sustained recoil brace behind & below the dragon mouth
            charVelX = -fwdX * 1.05;
            charVelZ = -fwdZ * 1.05;
            charFriction = 4.2;
            torso.position.y = 0.6;
            torso.rotation.x = 0.3;
            rightLeg.rotation.x = -0.46;
            leftLeg.rotation.x = 0.52;
            rightArm.rotation.set(-0.92, -0.25, 0.35);
            leftArm.rotation.set(-0.75, 0.42, -0.35);
            hairWindTarget = -0.58 + Math.sin(t * 28) * 0.14;
            sashWindTarget = -0.72 + Math.cos(t * 24) * 0.18;
            trauma = Math.max(trauma, 0.42 + Math.sin(t * 16) * 0.08);
            shakeVertBias = 1.1;
          } else if (attackTimer < 3.0) {
            // 2.4-3.0s Retract: beam & spirals collapse, dragon retracts cleanly & hides
            const rp = (attackTimer - 2.4) / 0.6;
            const remain = Math.max(0, 1 - rp);
            const beamShrink = Math.max(0, 1 - rp * 2.5);
            beamGroup.scale.x = beamShrink;
            beamGroup.scale.y = beamShrink;
            beamCoreMat.uniforms.uOpacity.value = beamShrink * 0.72;
            beamShellMat.uniforms.uOpacity.value = beamShrink * 0.78;
            beamFlameMat.uniforms.uOpacity.value = beamShrink * 0.76;
            spiralMat.uniforms.uOpacity.value = beamShrink * 0.82;
            spiralGroup.rotation.z -= dt * 8.5;
            muzzleFlareRingMat.uniforms.uOpacity.value = beamShrink * 0.5;
            muzzleInnerTorusMat.opacity = beamShrink * 0.4;
            inwardStreaks.visible = false;
            impactDomeMat.uniforms.uOpacity.value = beamShrink * 0.8;
            impactPointLight.intensity = 3.8 * beamShrink * (giEnabled ? 1.0 : 0.2);
            if (beamShrink <= 0.01) {
              beamGroup.visible = false;
              muzzleFlareGroup.visible = false;
              impactDome.visible = false;
            }

            dJaw.rotation.x = THREE.MathUtils.lerp(0.88, dJawBaseRotX, rp);
            dHead.position.lerpVectors(dHead.position, dHeadBasePos, 0.14);
            dHead.quaternion.slerp(dHeadBaseQuat, 0.14);
            summonScale = Math.max(0.001, remain);
            dragonCoil.position.set(0, -1.35 * rp * rp, -0.5 * rp);
            torso.position.y = THREE.MathUtils.lerp(torso.position.y, 0.78, 0.12);
            torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, 0, 0.12);
            rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.12);
            leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.12);
            rightArm.rotation.set(
              THREE.MathUtils.lerp(rightArm.rotation.x, rightArmBaseRot.x, 0.12),
              THREE.MathUtils.lerp(rightArm.rotation.y, rightArmBaseRot.y, 0.12),
              THREE.MathUtils.lerp(rightArm.rotation.z, rightArmBaseRot.z, 0.12)
            );
            leftArm.rotation.set(
              THREE.MathUtils.lerp(leftArm.rotation.x, leftArmBaseRot.x, 0.12),
              THREE.MathUtils.lerp(leftArm.rotation.y, leftArmBaseRot.y, 0.12),
              THREE.MathUtils.lerp(leftArm.rotation.z, leftArmBaseRot.z, 0.12)
            );
          } else {
            summonScale = 0;
            dragonCoil.scale.setScalar(0);
            dragonCoil.position.set(0, 0, 0);
            dragonCoil.visible = false;
            dHead.position.copy(dHeadBasePos);
            dHead.quaternion.copy(dHeadBaseQuat);
            dJaw.rotation.x = dJawBaseRotX;
            beamGroup.visible = false;
            muzzleFlareGroup.visible = false;
            inwardStreaks.visible = false;
            impactDome.visible = false;
            impactPointLight.intensity = 0;
            dragonPointLight.intensity = 0;
            combatState = 'idle';
            setCombatLabel('Idle');
          }
          if (dragonCoil.visible) {
            dragonCoil.scale.setScalar(Math.max(0.001, summonScale));
          }
        } else {
          // STRICT VISIBILITY RULE: dragon hidden during idle, WASD, Space, Q, F
          summonScale = 0;
          dragonCoil.scale.setScalar(0);
          dragonCoil.visible = false;
          beamGroup.visible = false;
          muzzleFlareGroup.visible = false;
          inwardStreaks.visible = false;
          impactDome.visible = false;
          impactPointLight.intensity = 0;
          dragonPointLight.intensity = 0;
        }

        // Hair, sash & dragon whisker spring secondary motion
        const hWind = stepSpring(hairWindSpring, hairWindTarget, 140, 12, dt);
        const sWind = stepSpring(sashWindSpring, sashWindTarget, 110, 10, dt);
        for (const hl of hairLocks) {
          hl.mesh.rotation.x = hl.baseRotX + hWind * 0.55;
        }
        flapGroup.rotation.x = sWind * 0.68;

        const wRoar = combatState === 'breath' && attackTimer >= 0.6 && attackTimer < 2.4 ? 1.0 : 0.0;
        whiskerPivots.forEach((wp, idx) => {
          const side = idx === 0 ? -1 : 1;
          const pTarget = Math.sin(t * 2.6 + idx * 0.8) * 0.06 - wRoar * (0.28 + Math.sin(t * 24 + idx) * 0.08);
          const yTarget = side * (Math.cos(t * 2.2 + idx * 0.6) * 0.05 + wRoar * 0.24);
          wp.rotation.x = stepSpring(whiskerPitchSprings[idx], pTarget, 90, 8, dt);
          wp.rotation.y = stepSpring(whiskerYawSprings[idx], yTarget, 90, 8, dt);
        });

        // Independent Crescent Wave Projectile Update (drag + spark trail)
        if (waveState.active) {
          waveState.age += dt;
          crescentWave.position.x += waveState.vx * dt;
          crescentWave.position.z += waveState.vz * dt;
          const wDrag = Math.exp(-3.1 * dt);
          waveState.vx *= wDrag;
          waveState.vz *= wDrag;
          const wp = waveState.age / waveState.life;
          crescentWave.scale.setScalar(0.95 + wp * 0.55);
          waveMat.uniforms.uOpacity.value = Math.max(0, 1.0 - wp * 1.15);
          waveMat.uniforms.uHeadFade.value = wp * 0.55;
          waveState.sparkAcc += dt;
          if (waveState.sparkAcc > 0.02) {
            waveState.sparkAcc = 0;
            emitParticle({
              x: crescentWave.position.x + (Math.random() - 0.5) * 1.8,
              y: 1.05 + (Math.random() - 0.5) * 0.35,
              z: crescentWave.position.z + (Math.random() - 0.5) * 0.5,
              vy: 0.9 + Math.random() * 1.5,
              gravity: 3.5, drag: 1.2, life: 0.38, size0: 0.2, size1: 0.03,
              r: 1.0, g: 0.72, b: 0.14
            });
          }
          if (waveState.age >= waveState.life) {
            waveState.active = false;
            crescentWave.visible = false;
          }
        }

        // Independent 5-Row Crystal Spike Sequence (60ms stagger, spring overshoot, shatter after 1.2s)
        if (spikeSeq.active) {
          spikeSeq.timer += dt;
          let anyLeft = false;
          for (const row of spikeRows) {
            if (!row.triggered && spikeSeq.timer >= row.delay) {
              row.triggered = true;
              row.active = true;
              row.age = 0;
              row.spring.x = 0.05;
              row.spring.v = 16.5;
              const rx = spikeSeq.ox + spikeSeq.dirX * row.dist;
              const rz = spikeSeq.oz + spikeSeq.dirZ * row.dist;
              row.group.position.set(rx, 0, rz);
              row.group.rotation.y = spikeSeq.yaw;
              row.group.scale.setScalar(0.01);
              row.group.visible = true;
              spawnDebris(rx, rz, 8, 4.2, spikeSeq.dirX, spikeSeq.dirZ, 1.0);
              spawnShockwave(rx, rz, 0xffbe2e, 0.25, 6.2, 2.8, 0.65);
              for (let i = 0; i < 6; i++) {
                emitSmoke({
                  x: rx + (Math.random() - 0.5) * 0.9, y: 0.15, z: rz + (Math.random() - 0.5) * 0.9,
                  vx: (Math.random() - 0.5) * 1.8, vy: 0.8 + Math.random() * 1.2, vz: (Math.random() - 0.5) * 1.8,
                  size0: 0.45, size1: 1.35, r: 0.48, g: 0.39, b: 0.3, alpha0: 0.38, life: 0.8
                });
              }
            }
            if (row.active) {
              anyLeft = true;
              row.age += dt;
              if (row.age < 1.2) {
                const s = Math.max(0.01, stepSpring(row.spring, row.targetScale, 320, 14, dt));
                row.group.scale.set(s * 0.92, s, s * 0.92);
              } else {
                // Shatter & fade crystals after 1.2s
                if (!row.shattered) {
                  row.shattered = true;
                  for (let i = 0; i < 16; i++) {
                    emitParticle({
                      x: row.group.position.x + (Math.random() - 0.5) * 0.9,
                      y: 0.35 + Math.random() * 0.9 * row.targetScale,
                      z: row.group.position.z + (Math.random() - 0.5) * 0.6,
                      vx: (Math.random() - 0.5) * 4.2, vy: 1.5 + Math.random() * 3.8, vz: (Math.random() - 0.5) * 4.2,
                      gravity: 8.5, drag: 0.9, life: 0.45 + Math.random() * 0.25,
                      size0: 0.22, size1: 0.03, r: 1.0, g: 0.82, b: 0.24
                    });
                  }
                }
                const sp = (row.age - 1.2) / 0.42;
                row.mat.opacity = Math.max(0, 0.94 * (1 - sp));
                row.coreMat.opacity = Math.max(0, 0.85 * (1 - sp));
                row.shards.forEach((sh) => {
                  sh.vy = sh.vy ?? sh.sy;
                  sh.vy -= 9.81 * dt;
                  sh.mesh.position.x += sh.sx * dt;
                  sh.mesh.position.y = Math.max(0.05, sh.mesh.position.y + sh.vy * dt);
                  sh.mesh.position.z += sh.sz * dt;
                  sh.mesh.rotation.x += sh.rx * dt;
                  sh.mesh.rotation.z += sh.rz * dt;
                  sh.mesh.scale.setScalar(Math.max(0.01, 1 - sp * 0.85));
                });
                if (sp >= 1.0) {
                  row.active = false;
                  row.group.visible = false;
                  row.shards.forEach((sh) => { sh.vy = undefined; });
                }
              }
            } else if (!row.triggered) {
              anyLeft = true;
            }
          }
          if (!anyLeft) spikeSeq.active = false;
        }

        // X-shaped flash update
        if (xFlashAlpha > 0.01) {
          xFlashAlpha = Math.max(0, xFlashAlpha - dt * 4.8);
          xFlashMat.opacity = xFlashAlpha;
          xFlashGroup.scale.setScalar(1.35 - xFlashAlpha * 0.65);
        } else {
          xFlashGroup.visible = false;
        }

        // Multi-ring shockwaves update
        for (const sw of shockwaves) {
          if (!sw.active) continue;
          sw.scale += sw.speed * dt;
          sw.alpha = Math.max(0, sw.alpha - sw.fade * dt);
          sw.mesh.scale.setScalar(sw.scale);
          sw.mat.opacity = sw.alpha;
          if (sw.alpha <= 0.01) {
            sw.active = false;
            sw.mesh.visible = false;
          }
        }

        // Floor decals fade
        for (const d of decals) {
          if (!d.active) continue;
          d.life -= dt;
          if (d.life <= 0) {
            d.active = false;
            d.mesh.visible = false;
          } else if (d.life < 0.8) {
            d.mat.opacity = (d.life / 0.8) * 0.92;
          }
        }

        // Gravity-simulated debris / stone chips (9.81, restitution 0.35, friction slide, sleep)
        for (const d of debrisList) {
          if (!d.active) continue;
          if (!d.sleeping) {
            d.vy -= 9.81 * dt;
            d.mesh.position.x += d.vx * dt;
            d.mesh.position.y += d.vy * dt;
            d.mesh.position.z += d.vz * dt;
            d.mesh.rotation.x += d.rx * dt;
            d.mesh.rotation.y += d.ry * dt;
            d.mesh.rotation.z += d.rz * dt;
            const floorY = d.radius * d.mesh.scale.y;
            if (d.mesh.position.y <= floorY) {
              d.mesh.position.y = floorY;
              if (d.vy < 0) d.vy = -d.vy * 0.35;
              d.vx *= 0.72;
              d.vz *= 0.72;
              d.rx *= 0.62;
              d.ry *= 0.62;
              d.rz *= 0.62;
              if (Math.abs(d.vy) < 0.28 && Math.hypot(d.vx, d.vz) < 0.16) {
                d.vy = d.vx = d.vz = d.rx = d.ry = d.rz = 0;
                d.sleeping = true;
              }
            }
          }
          d.life -= dt;
          if (d.life < 0.35) {
            d.mesh.scale.multiplyScalar(Math.max(0.01, 1 - dt * 5.0));
          }
          if (d.life <= 0) {
            d.active = false;
            d.mesh.visible = false;
          }
        }

        // Update GPU spark particles
        for (let i = 0; i < MAX_PARTICLES; i++) {
          const p = pState[i];
          if (!p.active) {
            pAlphaArr[i] = 0;
            continue;
          }
          p.age += dt;
          if (p.age >= p.life) {
            p.active = false;
            pAlphaArr[i] = 0;
            continue;
          }
          if (p.attract) {
            const dx = p.ax - p.x;
            const dy = p.ay - p.y;
            const dz = p.az - p.z;
            const dist = Math.hypot(dx, dy, dz) || 1;
            p.vx += (dx / dist) * p.attractForce * dt;
            p.vy += (dy / dist) * p.attractForce * dt;
            p.vz += (dz / dist) * p.attractForce * dt;
            if (p.swirl > 0) {
              p.vx += (-dz / dist) * p.swirl * dt;
              p.vz += (dx / dist) * p.swirl * dt;
            }
          }
          p.vy -= p.gravity * dt;
          const pDrag = Math.exp(-p.drag * dt);
          p.vx *= pDrag;
          p.vy *= pDrag;
          p.vz *= pDrag;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          const u = p.age / p.life;
          pPosArr[i * 3] = p.x;
          pPosArr[i * 3 + 1] = p.y;
          pPosArr[i * 3 + 2] = p.z;
          pColArr[i * 3] = p.r;
          pColArr[i * 3 + 1] = p.g;
          pColArr[i * 3 + 2] = p.b;
          pSizeArr[i] = THREE.MathUtils.lerp(p.size0, p.size1, u);
          pAlphaArr[i] = p.alpha0 * (1 - u);
        }
        pGeo.attributes.position.needsUpdate = true;
        pGeo.attributes.aColor.needsUpdate = true;
        pGeo.attributes.aSize.needsUpdate = true;
        pGeo.attributes.aAlpha.needsUpdate = true;

        // Update smoke/dust particles
        for (let i = 0; i < MAX_SMOKE; i++) {
          const s = smState[i];
          if (!s.active) {
            smAlphaArr[i] = 0;
            continue;
          }
          s.age += dt;
          if (s.age >= s.life) {
            s.active = false;
            smAlphaArr[i] = 0;
            continue;
          }
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.z += s.vz * dt;
          s.vx *= Math.exp(-1.5 * dt);
          s.vz *= Math.exp(-1.5 * dt);
          const u = s.age / s.life;
          smPosArr[i * 3] = s.x;
          smPosArr[i * 3 + 1] = s.y;
          smPosArr[i * 3 + 2] = s.z;
          smColArr[i * 3] = s.r;
          smColArr[i * 3 + 1] = s.g;
          smColArr[i * 3 + 2] = s.b;
          smSizeArr[i] = THREE.MathUtils.lerp(s.size0, s.size1, u);
          smAlphaArr[i] = s.alpha0 * (1 - u);
        }
        smGeo.attributes.position.needsUpdate = true;
        smGeo.attributes.aColor.needsUpdate = true;
        smGeo.attributes.aSize.needsUpdate = true;
        smGeo.attributes.aAlpha.needsUpdate = true;

        // Rising ambient golden embers
        const ea = eGeo.attributes.position.array;
        for (let i = 1; i < ea.length; i += 3) {
          ea[i] += dt * 0.48;
          if (ea[i] > 5.2) ea[i] = 0.08;
        }
        eGeo.attributes.position.needsUpdate = true;
      }

      // Smooth Orbit Camera + Side Three-Quarter E Cinematic Blend + Trauma-Based Shake
      const eCamTarget = combatState === 'breath' ? (attackTimer < 0.6 ? 0.85 : attackTimer < 2.4 ? 1.0 : 0.0) : 0.0;
      const eCamSpeed = combatState === 'breath' && attackTimer < 2.4 ? 5.2 : 4.2;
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

      // Side three-quarter framing relative to Krish's heading: dragon, Krish, angled beam & impact all in frame
      const sideX = fwdZ;
      const sideZ = -fwdX;
      _cinCamPos.set(
        dragonBoy.position.x + sideX * 9.4 + fwdX * 4.2,
        2.95,
        dragonBoy.position.z + sideZ * 9.4 + fwdZ * 4.2
      );
      _cinLook.set(
        dragonBoy.position.x + fwdX * 1.85,
        2.05,
        dragonBoy.position.z + fwdZ * 1.85
      );

      const shakePow = trauma * trauma;
      const sx = shakePow * 0.34 * (Math.sin(t * 72) * 0.65 + (Math.random() - 0.5) * 0.7);
      const sy = shakePow * 0.34 * shakeVertBias * (Math.cos(t * 86) * 0.65 + (Math.random() - 0.5) * 0.7);

      camera.position.lerpVectors(_orbitCamPos, _cinCamPos, smoothE);
      camera.position.x += sx;
      camera.position.y = Math.max(0.6, camera.position.y + sy);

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
      dragonPointLight.intensity = dragonCoil.visible
        ? (2.75 + Math.sin(t * 26) * 0.65 + summonFlash * 2.2) * Math.max(0, summonScale) * giMult
        : 0;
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
      if (dom.parentNode) dom.parentNode.removeChild(dom);
      renderer.dispose();
    };
  }, []);

  const statusText = `${combatLabel} · ${moveState} · WASD Move · [Space] Slash · [Q] Spike · [F] Claw · [E] Rage Breath`;
  const giLabel = giOn ? 'GI Bounce: ON' : 'GI Bounce: OFF';
  const wireLabel = wireframeOn ? 'Wireframe: ON' : 'Wireframe: OFF';

  return React.createElement(
    'div',
    { className: 'relative w-full h-screen overflow-hidden select-none bg-[#17110d] text-amber-50' },
    React.createElement('div', {
      ref: mountRef,
      className: 'w-full h-full cursor-grab active:cursor-grabbing touch-none'
    }),
    React.createElement(
      'div',
      { className: 'fixed top-4 left-4 px-4 py-2.5 rounded-xl bg-black/55 backdrop-blur-md border border-amber-400/35' },
      React.createElement(
        'div',
        { className: 'text-xs font-bold tracking-[0.2em] uppercase text-amber-300' },
        'Krish — The One Who Has the Heart of Dragon'
      ),
      React.createElement(
        'div',
        { className: 'text-[10px] text-amber-100/75 mt-0.5' },
        statusText
      )
    ),
    React.createElement(
      'div',
      { className: 'fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-black/60 backdrop-blur-md border border-amber-500/25 shadow-2xl' },
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => controlsRef.current.triggerAttack('slash'),
          className: 'px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase bg-amber-500/25 hover:bg-amber-500/40 border border-amber-400/50 text-amber-200 transition'
        },
        'Slash [Space]'
      ),
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => controlsRef.current.triggerAttack('spike'),
          className: 'px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase bg-yellow-500/20 hover:bg-yellow-500/35 border border-yellow-400/50 text-yellow-200 transition'
        },
        'Spike [Q]'
      ),
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => controlsRef.current.triggerAttack('claw'),
          className: 'px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase bg-orange-500/25 hover:bg-orange-500/40 border border-orange-400/50 text-orange-200 transition'
        },
        'Claw [F]'
      ),
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => controlsRef.current.triggerAttack('breath'),
          className: 'px-3.5 py-1.5 rounded-xl text-[11px] font-bold uppercase bg-gradient-to-r from-amber-500 to-orange-600 border border-amber-300 text-stone-950 transition'
        },
        'Rage Breath [E]'
      ),
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => controlsRef.current.setGI(!giOn),
          className: `px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition ${
            giOn ? 'bg-amber-500/25 border-amber-400/60 text-amber-200' : 'bg-white/5 border-white/10 text-stone-300'
          }`
        },
        giLabel
      ),
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => controlsRef.current.setWireframe(!wireframeOn),
          className: `px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition ${
            wireframeOn ? 'bg-white/20 border-white/40 text-white' : 'bg-white/5 border-white/10 text-stone-300'
          }`
        },
        wireLabel
      ),
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => controlsRef.current.resetCamera(),
          className: 'px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-white/5 hover:bg-white/15 border border-white/10 text-stone-200 transition'
        },
        'Reset Cam'
      )
    )
  );
}