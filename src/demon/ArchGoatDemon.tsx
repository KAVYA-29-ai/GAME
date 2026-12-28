// @ts-nocheck
import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createCuttingAltarDomain } from './CuttingAltarDomain';

/**
 * =========================================================================
 * PROCEDURAL 1024x1024 PBR TEXTURE GENERATORS
 * Dedicated maps for Torso (ribs/scars/abs/fur/sigil), Ivory Skull,
 * Ram Horns, Mottled Limbs/Hide, Shaggy Fur, Ritual Stone Floor & VFX.
 * =========================================================================
 */
function heightToNormalMap(heightCanvas, strength = 2.4) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d');
  const src = hCtx.getImageData(0, 0, w, h).data;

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
      // Sobel gradient filter for crisp tangent-space normals
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = tr + 2 * r + br - (tl + 2 * l + bl);
      const dy = bl + 2 * b + br - (tl + 2 * t + tr);
      const dz = 1.0 / strength;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;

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
 * Helper to draw layered organic fur tufts in canvas space.
 */
function paintFurStrokes(ctx, x0, y0, x1, y1, count, minLen, maxLen, colors, angleBase = Math.PI / 2, spread = 0.35) {
  for (let i = 0; i < count; i++) {
    const x = x0 + Math.random() * (x1 - x0);
    const y = y0 + Math.random() * (y1 - y0);
    const len = minLen + Math.random() * (maxLen - minLen);
    const a = angleBase + (Math.random() - 0.5) * spread;
    ctx.strokeStyle = colors[Math.floor(Math.random() * colors.length)];
    ctx.lineWidth = 1.5 + Math.random() * 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(
      x + Math.cos(a) * len * 0.5 + (Math.random() - 0.5) * 8,
      y + Math.sin(a) * len * 0.5,
      x + Math.cos(a) * len,
      y + Math.sin(a) * len
    );
    ctx.stroke();
  }
}

/**
 * Dedicated 1024x1024 Torso PBR Map Set.
 * UV convention: u = 0.5 (x = 512) is EXACT FRONT CENTER; v = 1 (y = 0) is neck top; v = 0 (y = 1024) is hips bottom.
 */
function createTorsoTextureMaps(anisotropy = 8) {
  const size = 1024;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  const emissive = document.createElement('canvas');
  [albedo, bump, rough, emissive].forEach((c) => {
    c.width = size;
    c.height = size;
  });

  const aCtx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');
  const rCtx = rough.getContext('2d');
  const eCtx = emissive.getContext('2d');

  // Deep midnight obsidian-crimson fur across entire back & flanks
  aCtx.fillStyle = '#1b141a';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e5e5e5';
  rCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  // Paint bruised slate-crimson & flayed ash-grey muscular skin zone on front torso
  const frontGrad = aCtx.createRadialGradient(512, 335, 70, 512, 460, 430);
  frontGrad.addColorStop(0.0, '#8d6f6e');
  frontGrad.addColorStop(0.42, '#694a4f');
  frontGrad.addColorStop(0.76, '#3a222a');
  frontGrad.addColorStop(1.0, 'rgba(27, 20, 26, 0)');
  aCtx.fillStyle = frontGrad;
  aCtx.fillRect(190, 60, 644, 860);

  // Subtle glistening sweat/blood roughness on chest & abs
  const roughFront = rCtx.createRadialGradient(512, 340, 60, 512, 460, 340);
  roughFront.addColorStop(0.0, '#727272');
  roughFront.addColorStop(0.65, '#a8a8a8');
  roughFront.addColorStop(1.0, 'rgba(229, 229, 229, 0)');
  rCtx.fillStyle = roughFront;
  rCtx.fillRect(220, 80, 584, 800);

  // Fine mottled flesh variation, bruises & pores
  for (let i = 0; i < 4200; i++) {
    const x = 230 + Math.random() * 564;
    const y = 100 + Math.random() * 760;
    const r = 1.5 + Math.random() * 7;
    const pick = Math.random();
    aCtx.fillStyle =
      pick > 0.62
        ? 'rgba(170, 128, 124, 0.09)'
        : pick > 0.25
        ? 'rgba(42, 16, 26, 0.14)'
        : 'rgba(120, 18, 22, 0.11)';
    aCtx.beginPath();
    aCtx.ellipse(x, y, r * 1.4, r * 0.85, 0, 0, Math.PI * 2);
    aCtx.fill();

    bCtx.fillStyle = pick > 0.5 ? 'rgba(185,185,185,0.14)' : 'rgba(65,65,65,0.16)';
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.6, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Clavicles, pectoral lower creases & oblique rib shadows
  aCtx.lineCap = 'round';
  [-1, 1].forEach((side) => {
    aCtx.strokeStyle = 'rgba(34, 26, 24, 0.55)';
    aCtx.lineWidth = 14;
    aCtx.beginPath();
    aCtx.moveTo(512 + side * 24, 175);
    aCtx.quadraticCurveTo(512 + side * 120, 152, 512 + side * 225, 188);
    aCtx.stroke();

    aCtx.strokeStyle = 'rgba(206, 196, 186, 0.42)';
    aCtx.lineWidth = 8;
    aCtx.beginPath();
    aCtx.moveTo(512 + side * 26, 166);
    aCtx.quadraticCurveTo(512 + side * 120, 144, 512 + side * 220, 178);
    aCtx.stroke();

    aCtx.strokeStyle = 'rgba(32, 24, 23, 0.72)';
    aCtx.lineWidth = 22;
    aCtx.beginPath();
    aCtx.moveTo(512 + side * 22, 336);
    aCtx.quadraticCurveTo(512 + side * 116, 368, 512 + side * 222, 316);
    aCtx.stroke();

    bCtx.lineCap = 'round';
    bCtx.strokeStyle = '#303030';
    bCtx.lineWidth = 24;
    bCtx.beginPath();
    bCtx.moveTo(512 + side * 22, 336);
    bCtx.quadraticCurveTo(512 + side * 116, 368, 512 + side * 222, 316);
    bCtx.stroke();

    for (let r = 0; r < 4; r++) {
      const ry = 408 + r * 44;
      aCtx.strokeStyle = 'rgba(34, 20, 22, 0.56)';
      aCtx.lineWidth = 14;
      aCtx.beginPath();
      aCtx.moveTo(512 + side * 98, ry);
      aCtx.quadraticCurveTo(512 + side * 172, ry - 12, 512 + side * 238, ry - 48);
      aCtx.stroke();

      bCtx.strokeStyle = '#404040';
      bCtx.lineWidth = 16;
      bCtx.beginPath();
      bCtx.moveTo(512 + side * 98, ry);
      bCtx.quadraticCurveTo(512 + side * 172, ry - 12, 512 + side * 238, ry - 48);
      bCtx.stroke();
    }
  });

  // Sternum & linea alba vertical crease down center
  aCtx.strokeStyle = 'rgba(32, 18, 22, 0.58)';
  aCtx.lineWidth = 12;
  aCtx.beginPath();
  aCtx.moveTo(512, 198);
  aCtx.lineTo(512, 745);
  aCtx.stroke();

  bCtx.strokeStyle = '#383838';
  bCtx.lineWidth = 14;
  bCtx.beginPath();
  bCtx.moveTo(512, 198);
  bCtx.lineTo(512, 745);
  bCtx.stroke();

  // Crimson diagonal claw slash scars + wet dripping blood trails
  const drawScar = (x0, y0, x1, y1, w = 8.5, drips = 3) => {
    aCtx.strokeStyle = 'rgba(110, 22, 28, 0.62)';
    aCtx.lineWidth = w + 14;
    aCtx.lineCap = 'round';
    aCtx.beginPath();
    aCtx.moveTo(x0, y0);
    aCtx.lineTo(x1, y1);
    aCtx.stroke();

    aCtx.strokeStyle = '#9e0e18';
    aCtx.lineWidth = w;
    aCtx.beginPath();
    aCtx.moveTo(x0, y0);
    aCtx.lineTo(x1, y1);
    aCtx.stroke();

    aCtx.strokeStyle = '#2d0407';
    aCtx.lineWidth = Math.max(2, w * 0.44);
    aCtx.beginPath();
    aCtx.moveTo(x0, y0);
    aCtx.lineTo(x1, y1);
    aCtx.stroke();

    rCtx.strokeStyle = '#222222';
    rCtx.lineWidth = w + 8;
    rCtx.lineCap = 'round';
    rCtx.beginPath();
    rCtx.moveTo(x0, y0);
    rCtx.lineTo(x1, y1);
    rCtx.stroke();

    for (let d = 0; d < drips; d++) {
      const t = 0.2 + (d / Math.max(1, drips)) * 0.65;
      const sx = x0 + (x1 - x0) * t;
      const sy = y0 + (y1 - y0) * t;
      const dLen = 45 + Math.random() * 145;
      const g = aCtx.createLinearGradient(sx, sy, sx, sy + dLen);
      g.addColorStop(0, 'rgba(148, 12, 20, 0.88)');
      g.addColorStop(0.65, 'rgba(92, 8, 14, 0.65)');
      g.addColorStop(1, 'rgba(55, 5, 10, 0)');
      aCtx.strokeStyle = g;
      aCtx.lineWidth = 2.5 + Math.random() * 4.2;
      aCtx.beginPath();
      aCtx.moveTo(sx, sy);
      aCtx.quadraticCurveTo(sx + (Math.random() - 0.5) * 14, sy + dLen * 0.5, sx + (Math.random() - 0.5) * 8, sy + dLen);
      aCtx.stroke();

      rCtx.strokeStyle = '#2e2e2e';
      rCtx.lineWidth = 4;
      rCtx.beginPath();
      rCtx.moveTo(sx, sy);
      rCtx.lineTo(sx, sy + dLen * 0.78);
      rCtx.stroke();
    }

    bCtx.strokeStyle = '#101010';
    bCtx.lineWidth = w + 5;
    bCtx.beginPath();
    bCtx.moveTo(x0, y0);
    bCtx.lineTo(x1, y1);
    bCtx.stroke();
  };
  drawScar(338, 212, 434, 266, 9, 4);
  drawScar(356, 198, 412, 282, 5.5, 3);
  drawScar(586, 258, 668, 206, 9.5, 4);
  drawScar(452, 472, 574, 524, 6, 3);

  // Glowing carved occult blood-sigil & molten veins across chest/ribs
  eCtx.lineCap = 'round';
  eCtx.shadowColor = '#ff2208';
  eCtx.shadowBlur = 14;
  eCtx.strokeStyle = '#ff3812';
  eCtx.lineWidth = 4.5;
  eCtx.beginPath();
  eCtx.moveTo(512, 218);
  eCtx.lineTo(548, 272);
  eCtx.lineTo(512, 344);
  eCtx.lineTo(476, 272);
  eCtx.closePath();
  eCtx.stroke();
  eCtx.lineWidth = 3.2;
  eCtx.beginPath();
  eCtx.arc(512, 278, 36, 0, Math.PI * 2);
  eCtx.stroke();
  eCtx.beginPath();
  eCtx.moveTo(512, 205);
  eCtx.lineTo(512, 376);
  eCtx.stroke();

  aCtx.strokeStyle = 'rgba(42, 6, 8, 0.85)';
  aCtx.lineWidth = 7;
  aCtx.beginPath();
  aCtx.moveTo(512, 218);
  aCtx.lineTo(548, 272);
  aCtx.lineTo(512, 344);
  aCtx.lineTo(476, 272);
  aCtx.closePath();
  aCtx.stroke();

  eCtx.shadowBlur = 9;
  eCtx.strokeStyle = '#d92810';
  for (let i = 0; i < 14; i++) {
    let vx = 512 + (Math.random() - 0.5) * 90;
    let vy = 265 + (Math.random() - 0.5) * 140;
    const dirX = vx < 512 ? -1 : 1;
    eCtx.lineWidth = 1.6 + Math.random() * 2.2;
    eCtx.beginPath();
    eCtx.moveTo(vx, vy);
    for (let s = 0; s < 5; s++) {
      vx += dirX * (16 + Math.random() * 26);
      vy += (Math.random() - 0.36) * 46;
      eCtx.lineTo(vx, vy);
    }
    eCtx.stroke();
  }

  // Shaggy dark obsidian-crimson fur framing neck, flanks, groin & back
  const furColors = ['#120e14', '#1d141c', '#2c171e', '#3d1c22', '#0b090e'];
  paintFurStrokes(aCtx, 0, 0, 310, 1024, 1600, 28, 68, furColors, Math.PI / 2, 0.45);
  paintFurStrokes(aCtx, 714, 0, 1024, 1024, 1600, 28, 68, furColors, Math.PI / 2, 0.45);
  paintFurStrokes(aCtx, 250, 0, 774, 145, 700, 26, 66, furColors, Math.PI / 2, 0.55);
  paintFurStrokes(aCtx, 260, 815, 764, 1024, 950, 32, 72, furColors, Math.PI / 2, 0.48);
  paintFurStrokes(aCtx, 265, 360, 385, 860, 500, 24, 58, furColors, 0.55, 0.5);
  paintFurStrokes(aCtx, 639, 360, 759, 860, 500, 24, 58, furColors, Math.PI - 0.55, 0.5);
  paintFurStrokes(bCtx, 0, 0, 310, 1024, 900, 24, 60, ['rgba(210,210,210,0.22)', 'rgba(35,35,35,0.22)'], Math.PI / 2, 0.4);
  paintFurStrokes(bCtx, 714, 0, 1024, 1024, 900, 24, 60, ['rgba(210,210,210,0.22)', 'rgba(35,35,35,0.22)'], Math.PI / 2, 0.4);
  paintFurStrokes(bCtx, 260, 815, 764, 1024, 500, 24, 60, ['rgba(210,210,210,0.24)', 'rgba(35,35,35,0.24)'], Math.PI / 2, 0.4);

  aCtx.strokeStyle = 'rgba(18, 14, 14, 0.55)';
  aCtx.lineWidth = 22;
  aCtx.beginPath();
  aCtx.moveTo(0, 80); aCtx.lineTo(0, 920);
  aCtx.moveTo(1024, 80); aCtx.lineTo(1024, 920);
  aCtx.stroke();

  const map = new THREE.CanvasTexture(albedo);
  const bumpMap = new THREE.CanvasTexture(bump);
  const normalMap = heightToNormalMap(bump, 2.2);
  const roughnessMap = new THREE.CanvasTexture(rough);
  const emissiveMap = new THREE.CanvasTexture(emissive);
  map.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap, normalMap, roughnessMap, emissiveMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = anisotropy;
  });
  return { map, bumpMap, normalMap, roughnessMap, emissiveMap };
}

/**
 * Bruised charcoal-violet hide map with crimson blood smears & dark veins for arms, hands & kneecaps.
 */
function createHideTextureMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  [albedo, bump].forEach((c) => { c.width = c.height = size; });
  const aCtx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');

  aCtx.fillStyle = '#5c464a';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1.5 + Math.random() * 9;
    const pick = Math.random();
    aCtx.fillStyle =
      pick > 0.6
        ? 'rgba(148, 114, 116, 0.14)'
        : pick > 0.25
        ? 'rgba(34, 18, 28, 0.18)'
        : 'rgba(116, 16, 22, 0.14)';
    bCtx.fillStyle = pick > 0.5 ? 'rgba(195,195,195,0.2)' : 'rgba(55,55,55,0.2)';
    aCtx.beginPath(); aCtx.ellipse(x, y, r * 0.8, r * 1.4, 0, 0, Math.PI * 2); aCtx.fill();
    bCtx.beginPath(); bCtx.arc(x, y, r * 0.65, 0, Math.PI * 2); bCtx.fill();
  }

  paintFurStrokes(aCtx, 0, 0, size, size, 320, 18, 42, ['rgba(26,18,24,0.34)', 'rgba(68,24,28,0.26)'], Math.PI / 2, 0.35);

  aCtx.strokeStyle = 'rgba(125, 16, 24, 0.42)';
  aCtx.lineWidth = 2.0;
  for (let i = 0; i < 16; i++) {
    let x = Math.random() * size;
    let y = Math.random() * size;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (Math.random() - 0.5) * 34;
      y += 22 + Math.random() * 34;
      aCtx.lineTo(x, y);
    }
    aCtx.stroke();
  }

  aCtx.strokeStyle = 'rgba(148, 12, 20, 0.78)';
  aCtx.lineWidth = 4.5;
  aCtx.beginPath();
  aCtx.moveTo(140, 185); aCtx.lineTo(192, 258);
  aCtx.moveTo(330, 120); aCtx.lineTo(385, 210);
  aCtx.stroke();

  const map = new THREE.CanvasTexture(albedo);
  const bumpMap = new THREE.CanvasTexture(bump);
  const normalMap = heightToNormalMap(bump, 1.12);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap, normalMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
  });
  return { map, bumpMap, normalMap };
}

/**
 * Thick shaggy midnight blue-black & dried rust-crimson fur map for legs, mane & tufts.
 */
function createFurTextureMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  [albedo, bump].forEach((c) => { c.width = c.height = size; });
  const aCtx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');

  aCtx.fillStyle = '#141016';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#404040';
  bCtx.fillRect(0, 0, size, size);

  paintFurStrokes(
    aCtx,
    0,
    0,
    size,
    size,
    2400,
    24,
    64,
    ['#0f0c14', '#1d1624', '#2e1620', '#481b20', '#1e2432', '#0a080d'],
    Math.PI / 2,
    0.34
  );
  paintFurStrokes(bCtx, 0, 0, size, size, 2000, 22, 60, ['rgba(235,235,235,0.28)', 'rgba(130,130,130,0.22)', 'rgba(20,20,20,0.28)'], Math.PI / 2, 0.34);

  const map = new THREE.CanvasTexture(albedo);
  const bumpMap = new THREE.CanvasTexture(bump);
  const normalMap = heightToNormalMap(bump, 1.35);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap, normalMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
  });
  return { map, bumpMap, normalMap };
}

/**
 * Weathered blood-stained ivory skull bone texture.
 */
function createSkullBoneMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  [albedo, bump].forEach((c) => { c.width = c.height = size; });
  const aCtx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');

  aCtx.fillStyle = '#d3bea8';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#a0a0a0';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 2 + Math.random() * 14;
    const pick = Math.random();
    aCtx.fillStyle =
      pick > 0.55
        ? 'rgba(238, 220, 198, 0.14)'
        : pick > 0.2
        ? 'rgba(84, 62, 54, 0.16)'
        : 'rgba(110, 14, 20, 0.12)';
    bCtx.fillStyle = pick > 0.5 ? 'rgba(190,190,190,0.12)' : 'rgba(110,110,110,0.12)';
    aCtx.beginPath(); aCtx.arc(x, y, r, 0, Math.PI * 2); aCtx.fill();
    bCtx.beginPath(); bCtx.arc(x, y, r * 0.7, 0, Math.PI * 2); bCtx.fill();
  }

  for (let i = 0; i < 14; i++) {
    const bx = 40 + Math.random() * (size - 80);
    const by = Math.random() * 220;
    const bl = 70 + Math.random() * 190;
    const g = aCtx.createLinearGradient(bx, by, bx, by + bl);
    g.addColorStop(0, 'rgba(112, 10, 16, 0.58)');
    g.addColorStop(0.6, 'rgba(78, 8, 12, 0.34)');
    g.addColorStop(1, 'rgba(55, 6, 10, 0)');
    aCtx.strokeStyle = g;
    aCtx.lineWidth = 4 + Math.random() * 12;
    aCtx.lineCap = 'round';
    aCtx.beginPath();
    aCtx.moveTo(bx, by);
    aCtx.quadraticCurveTo(bx + (Math.random() - 0.5) * 16, by + bl * 0.5, bx + (Math.random() - 0.5) * 10, by + bl);
    aCtx.stroke();
  }

  for (let c = 0; c < 11; c++) {
    let x = 50 + Math.random() * 410;
    let y = 30 + Math.random() * 340;
    aCtx.strokeStyle = 'rgba(42, 22, 18, 0.42)';
    aCtx.lineWidth = 1.3;
    bCtx.strokeStyle = '#3c3c3c';
    bCtx.lineWidth = 1.8;
    aCtx.beginPath(); bCtx.beginPath();
    aCtx.moveTo(x, y); bCtx.moveTo(x, y);
    for (let s = 0; s < 7; s++) {
      x += (Math.random() - 0.5) * 34;
      y += 14 + Math.random() * 24;
      aCtx.lineTo(x, y); bCtx.lineTo(x, y);
    }
    aCtx.stroke(); bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(albedo);
  const bumpMap = new THREE.CanvasTexture(bump);
  const normalMap = heightToNormalMap(bump, 1.18);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap, normalMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
  });
  return { map, bumpMap, normalMap };
}

/**
 * Ram Horn PBR Texture — charred obsidian base -> blood-bronze rings -> smoldering ember tips.
 */
function createHornRingMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const emissive = document.createElement('canvas');
  [albedo, bump, emissive].forEach((c) => { c.width = c.height = size; });
  const aCtx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');
  const eCtx = emissive.getContext('2d');

  const grad = aCtx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0.0, '#1e1618');
  grad.addColorStop(0.35, '#4b2b27');
  grad.addColorStop(0.7, '#7a3528');
  grad.addColorStop(1.0, '#b8421f');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const eGrad = eCtx.createLinearGradient(0, 0, 0, size);
  eGrad.addColorStop(0.0, '#ff5a18');
  eGrad.addColorStop(0.24, '#8f1d0a');
  eGrad.addColorStop(0.48, '#000000');
  eGrad.addColorStop(1.0, '#000000');
  eCtx.fillStyle = eGrad;
  eCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 12) {
    aCtx.fillStyle = 'rgba(20, 10, 12, 0.36)';
    aCtx.fillRect(0, y, size, 4);
    aCtx.fillStyle = 'rgba(218, 152, 118, 0.16)';
    aCtx.fillRect(0, y + 4, size, 5);

    bCtx.fillStyle = 'rgba(35, 35, 35, 0.58)';
    bCtx.fillRect(0, y, size, 4);
    bCtx.fillStyle = 'rgba(232, 232, 232, 0.58)';
    bCtx.fillRect(0, y + 4, size, 6);
  }

  for (let i = 0; i < 240; i++) {
    const x = Math.random() * size;
    aCtx.strokeStyle = i % 2 === 0 ? 'rgba(22,12,14,0.16)' : 'rgba(225,180,150,0.09)';
    aCtx.lineWidth = 1 + Math.random() * 1.4;
    aCtx.beginPath();
    aCtx.moveTo(x, 0);
    aCtx.lineTo(x + (Math.random() - 0.5) * 8, size);
    aCtx.stroke();
  }

  const map = new THREE.CanvasTexture(albedo);
  const bumpMap = new THREE.CanvasTexture(bump);
  const emissiveMap = new THREE.CanvasTexture(emissive);
  const normalMap = heightToNormalMap(bump, 2.2);
  map.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap, normalMap, emissiveMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = anisotropy;
  });
  return { map, bumpMap, normalMap, emissiveMap };
}

/**
 * Dark volcanic obsidian stone ritual arena floor with blood pools & glowing occult runes.
 */
function createRitualFloorTexture(anisotropy = 8) {
  const size = 1024;
  const diff = document.createElement('canvas');
  const emissive = document.createElement('canvas');
  diff.width = diff.height = emissive.width = emissive.height = size;
  const dCtx = diff.getContext('2d');
  const eCtx = emissive.getContext('2d');

  dCtx.fillStyle = '#0e0c13';
  dCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1 + Math.random() * 8;
    dCtx.fillStyle = Math.random() > 0.5 ? 'rgba(42, 26, 36, 0.22)' : 'rgba(6, 5, 8, 0.35)';
    dCtx.beginPath(); dCtx.arc(x, y, r, 0, Math.PI * 2); dCtx.fill();
  }

  const cx = size / 2;
  const cy = size / 2;
  const bloodPool = dCtx.createRadialGradient(cx, cy, 12, cx, cy, 150);
  bloodPool.addColorStop(0.0, 'rgba(84, 8, 14, 0.78)');
  bloodPool.addColorStop(0.55, 'rgba(54, 6, 12, 0.42)');
  bloodPool.addColorStop(1.0, 'rgba(14, 12, 19, 0)');
  dCtx.fillStyle = bloodPool;
  dCtx.beginPath();
  dCtx.arc(cx, cy, 150, 0, Math.PI * 2);
  dCtx.fill();

  for (let i = 0; i < 28; i++) {
    let x = Math.random() * size;
    let y = Math.random() * size;
    dCtx.strokeStyle = 'rgba(4, 3, 6, 0.78)';
    dCtx.lineWidth = 2;
    dCtx.beginPath(); dCtx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (Math.random() - 0.5) * 90;
      y += (Math.random() - 0.5) * 90;
      dCtx.lineTo(x, y);
    }
    dCtx.stroke();
  }

  [175, 248, 272].forEach((radius, idx) => {
    eCtx.strokeStyle = idx === 1 ? '#ff3a18' : '#b81612';
    eCtx.lineWidth = idx === 1 ? 5 : 2.5;
    eCtx.beginPath();
    eCtx.arc(cx, cy, radius, 0, Math.PI * 2);
    eCtx.stroke();
  });

  eCtx.strokeStyle = '#ff2a12';
  eCtx.lineWidth = 3;
  eCtx.beginPath();
  for (let i = 0; i <= 5; i++) {
    const idx = (i * 2) % 5;
    const a = (idx / 5) * Math.PI * 2 - Math.PI / 2;
    const px = cx + Math.cos(a) * 172;
    const py = cy + Math.sin(a) * 172;
    if (i === 0) eCtx.moveTo(px, py);
    else eCtx.lineTo(px, py);
  }
  eCtx.stroke();

  eCtx.strokeStyle = '#ff7228';
  eCtx.lineWidth = 2.8;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    eCtx.beginPath();
    eCtx.moveTo(cx + Math.cos(a) * 188, cy + Math.sin(a) * 188);
    eCtx.lineTo(cx + Math.cos(a) * 238, cy + Math.sin(a) * 238);
    eCtx.stroke();
  }

  const map = new THREE.CanvasTexture(diff);
  const emissiveMap = new THREE.CanvasTexture(emissive);
  map.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  [map, emissiveMap].forEach((t) => { t.anisotropy = anisotropy; });
  return { map, emissiveMap };
}

/**
 * Radial soft glow sprite generator used for embers, eye halos, blood mist & shock sprites.
 */
function createSoftGlowSprite(innerColor = 'rgba(255,255,255,1)', midColor = 'rgba(255,130,30,0.6)', outerColor = 'rgba(0,0,0,0)') {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, innerColor);
  g.addColorStop(0.32, midColor);
  g.addColorStop(1.0, outerColor);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

/**
 * Fiery crimson-amber claw slash trail texture for combo melee arcs.
 */
function createSlashArcTexture() {
  const w = 512;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Horizontal taper from tail (transparent) to razor-hot leading tip
  const horiz = ctx.createLinearGradient(0, 0, w, 0);
  horiz.addColorStop(0.0, 'rgba(120, 4, 12, 0.0)');
  horiz.addColorStop(0.35, 'rgba(220, 18, 22, 0.78)');
  horiz.addColorStop(0.76, 'rgba(255, 110, 28, 0.96)');
  horiz.addColorStop(0.94, 'rgba(255, 240, 175, 1.0)');
  horiz.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = horiz;
  ctx.fillRect(0, 0, w, h);

  // Carve jagged triple-claw streaks horizontally using destination-in mask
  ctx.globalCompositeOperation = 'destination-in';
  const vert = ctx.createLinearGradient(0, 0, 0, h);
  vert.addColorStop(0.0, 'rgba(0,0,0,0)');
  vert.addColorStop(0.16, 'rgba(0,0,0,0.85)');
  vert.addColorStop(0.3, 'rgba(0,0,0,0.22)');
  vert.addColorStop(0.5, 'rgba(0,0,0,1.0)');
  vert.addColorStop(0.72, 'rgba(0,0,0,0.2)');
  vert.addColorStop(0.86, 'rgba(0,0,0,0.82)');
  vert.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = vert;
  ctx.fillRect(0, 0, w, h);

  ctx.globalCompositeOperation = 'source-over';
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Curved 3D ribbon mesh shaped like a sweeping claw crescent arc.
 */
function createSlashRibbon(radius = 1.45, arcSpan = Math.PI * 0.95, thickness = 0.42, mat) {
  const segs = 28;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const angle = (u - 0.5) * arcSpan;
    const taper = Math.sin(u * Math.PI);
    const innerR = radius - thickness * 0.5 * (0.35 + 0.65 * taper);
    const outerR = radius + thickness * 0.5 * (0.35 + 0.65 * taper);

    // Inner vertex
    positions.push(Math.cos(angle) * innerR, 0, Math.sin(angle) * innerR);
    uvs.push(u, 0);

    // Outer vertex
    positions.push(Math.cos(angle) * outerR, 0, Math.sin(angle) * outerR);
    uvs.push(u, 1);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * =========================================================================
 * HIGH-POLY WATERTIGHT PARAMETRIC GEOMETRY BUILDERS
 * =========================================================================
 */
function buildSculptedTorsoLoft(ringCount, segCount, sampleFn, mat) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= ringCount; i++) {
    const v = i / ringCount;
    for (let j = 0; j <= segCount; j++) {
      const u = j / segCount;
      const theta = (u - 0.5) * Math.PI * 2;
      const p = sampleFn(u, v, theta);
      positions.push(p.x, p.y, p.z);
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < ringCount; i++) {
    for (let j = 0; j < segCount; j++) {
      const a = i * (segCount + 1) + j;
      const b = a + 1;
      const c = a + (segCount + 1);
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const norm = geo.attributes.normal;
  for (let i = 0; i <= ringCount; i++) {
    const i0 = i * (segCount + 1);
    const i1 = i0 + segCount;
    const nx = norm.getX(i0) + norm.getX(i1);
    const ny = norm.getY(i0) + norm.getY(i1);
    const nz = norm.getZ(i0) + norm.getZ(i1);
    const len = Math.hypot(nx, ny, nz) || 1;
    norm.setXYZ(i0, nx / len, ny / len, nz / len);
    norm.setXYZ(i1, nx / len, ny / len, nz / len);
  }
  norm.needsUpdate = true;

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildParallelLoft(points, radiusFn, tubSegs = 44, radSegs = 22, mat, scaleFn = null) {
  const curve = new THREE.CatmullRomCurve3(points);
  const tangents = [];
  for (let i = 0; i <= tubSegs; i++) {
    tangents.push(curve.getTangentAt(i / tubSegs).normalize());
  }

  const normals = [];
  const binormals = [];
  const initUp = Math.abs(tangents[0].y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
  const n0 = new THREE.Vector3().crossVectors(initUp, tangents[0]).normalize();
  const b0 = new THREE.Vector3().crossVectors(tangents[0], n0).normalize();
  normals.push(n0);
  binormals.push(b0);

  for (let i = 1; i <= tubSegs; i++) {
    const prevN = normals[i - 1].clone();
    const ti = tangents[i];
    prevN.addScaledVector(ti, -prevN.dot(ti));
    if (prevN.lengthSq() < 1e-6) {
      prevN.copy(binormals[i - 1]).addScaledVector(ti, -binormals[i - 1].dot(ti));
    }
    prevN.normalize();
    const bi = new THREE.Vector3().crossVectors(ti, prevN).normalize();
    normals.push(prevN);
    binormals.push(bi);
  }

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= tubSegs; i++) {
    const v = i / tubSegs;
    const center = curve.getPointAt(v);
    const r = radiusFn(v);
    const sx = scaleFn ? scaleFn(v).x : 1;
    const sy = scaleFn ? scaleFn(v).y : 1;
    const N = normals[i];
    const B = binormals[i];

    for (let j = 0; j <= radSegs; j++) {
      const u = j / radSegs;
      const ang = u * Math.PI * 2;
      const ca = Math.cos(ang) * r * sx;
      const sa = Math.sin(ang) * r * sy;
      positions.push(
        center.x + N.x * ca + B.x * sa,
        center.y + N.y * ca + B.y * sa,
        center.z + N.z * ca + B.z * sa
      );
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < tubSegs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * (radSegs + 1) + j;
      const b = a + 1;
      const c = a + (radSegs + 1);
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const norm = geo.attributes.normal;
  for (let i = 0; i <= tubSegs; i++) {
    const i0 = i * (radSegs + 1);
    const i1 = i0 + radSegs;
    const nx = norm.getX(i0) + norm.getX(i1);
    const ny = norm.getY(i0) + norm.getY(i1);
    const nz = norm.getZ(i0) + norm.getZ(i1);
    const len = Math.hypot(nx, ny, nz) || 1;
    norm.setXYZ(i0, nx / len, ny / len, nz / len);
    norm.setXYZ(i1, nx / len, ny / len, nz / len);
  }
  norm.needsUpdate = true;

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function smoothSample(stops, t) {
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, v0] = stops[i];
    const [t1, v1] = stops[i + 1];
    if (t >= t0 && t <= t1) {
      const u = (t - t0) / (t1 - t0);
      const s = u * u * (3 - 2 * u);
      return v0 + (v1 - v0) * s;
    }
  }
  return stops[stops.length - 1][1];
}

// Upgraded to smooth, organically curved tapered fur lock lofts (replaces blocky extruded slabs)
function createFurBlade(width, length, thickness, mat) {
  const pts = [
    new THREE.Vector3(0, 0.02, 0),
    new THREE.Vector3(0, -length * 0.34, length * 0.025),
    new THREE.Vector3(0, -length * 0.72, length * 0.085),
    new THREE.Vector3(0, -length, length * 0.13)
  ];
  return buildParallelLoft(
    pts,
    (v) => smoothSample([[0, 0.32], [0.22, 0.52], [0.58, 0.36], [0.86, 0.15], [1, 0.008]], v) * width,
    14,
    12,
    mat,
    (v) => ({
      x: smoothSample([[0, 0.9], [0.32, 1.0], [1, 0.68]], v),
      y: Math.min(0.76, Math.max(0.32, (thickness * 1.45) / Math.max(0.02, width)))
    })
  );
}

function createHoofToe(mat) {
  const shape = new THREE.Shape();
  shape.moveTo(0.0, 0.0);
  shape.quadraticCurveTo(0.058, 0.015, 0.068, 0.135);
  shape.quadraticCurveTo(0.04, 0.19, 0.008, 0.185);
  shape.lineTo(0.0, 0.0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.125,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.011,
    bevelSegments: 6,
    curveSegments: 16
  });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0.125, -0.05);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (y > 0.02) {
      const h = y / 0.13;
      pos.setZ(i, z - h * 0.045);
      pos.setX(i, pos.getX(i) * (1 - h * 0.2));
    }
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export default function ArchGoatDemon() {
  const mountRef = useRef(null);
  const [cameraView, setCameraView] = useState('threeQuarter');
  const [actionLabel, setActionLabel] = useState('Idle');
  const [activeMode, setActiveMode] = useState('idle');
  const [turntable, setTurntable] = useState(false);
  const [flashBoost, setFlashBoost] = useState(false);
  const controlsRef = useRef({
    setPreset: () => {},
    triggerState: () => {},
    toggleTurntable: () => {}
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b050a);
    scene.fog = new THREE.FogExp2(0x11060c, 0.048);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(1.9, 1.9, 5.2);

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

    // Generate procedural PBR texture sets
    const torsoMaps = createTorsoTextureMaps(anisotropy);
    const hideMaps = createHideTextureMaps(anisotropy);
    const furMaps = createFurTextureMaps(anisotropy);
    const skullMaps = createSkullBoneMaps(anisotropy);
    const hornMaps = createHornRingMaps(anisotropy);
    const floorMaps = createRitualFloorTexture(anisotropy);
    const slashTex = createSlashArcTexture();
    const cuttingAltar = createCuttingAltarDomain({ scene, skullMaps, hornMaps, floorMaps });

    const torsoMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: torsoMaps.map,
      normalMap: torsoMaps.normalMap,
      normalScale: new THREE.Vector2(0.72, 0.72),
      bumpMap: torsoMaps.bumpMap,
      bumpScale: 0.015,
      roughnessMap: torsoMaps.roughnessMap,
      roughness: 0.78,
      metalness: 0.06,
      emissive: new THREE.Color(0xff2c10),
      emissiveMap: torsoMaps.emissiveMap,
      emissiveIntensity: 1.15,
      clearcoat: 0.2,
      clearcoatRoughness: 0.38
    });

    // Cinematic 3-point + dynamic combat lights
    scene.add(new THREE.HemisphereLight(0x523648, 0x1a0808, 0.85));

    const keyLight = new THREE.DirectionalLight(0xffcfad, 1.85);
    keyLight.position.set(3.5, 6.2, 4.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 22;
    const d = 5.5;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0004;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xff3818, 2.2);
    rimLight.position.set(-2.5, 4.2, -5.0);
    scene.add(rimLight);

    const fireLight = new THREE.PointLight(0xff5218, 2.0, 12, 1.6);
    fireLight.position.set(0, 0.8, 2.4);
    scene.add(fireLight);

    const boltLight = new THREE.PointLight(0xff1818, 0, 18, 1.2);
    boltLight.position.set(0, 3.8, 0);
    scene.add(boltLight);

    const giLightLeft = new THREE.PointLight(0xc81018, 0, 14, 1.4);
    giLightLeft.position.set(-4.5, 2.2, 2.5);
    scene.add(giLightLeft);

    const giLightRight = new THREE.PointLight(0xc81018, 0, 14, 1.4);
    giLightRight.position.set(4.5, 2.2, 2.5);
    scene.add(giLightRight);

    // === DOMAIN EXPANSION GROUP (created before instanced meshes) ===
    const domainGroup = new THREE.Group();
    scene.add(domainGroup);

    // Build high-poly instanced 100 Sculpted Horned Blood Skulls (matching reference!)
    const skullCount = 100;
    const bloodSkullMat = new THREE.MeshPhysicalMaterial({
      color: 0x99121a,
      map: skullMaps.map,
      normalMap: skullMaps.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.28,
      metalness: 0.14,
      clearcoat: 0.72,
      clearcoatRoughness: 0.18,
      emissive: new THREE.Color(0x5a060a),
      emissiveIntensity: 0.45
    });
    const bloodHornMat = new THREE.MeshStandardMaterial({
      color: 0x2a181a,
      map: hornMaps.map,
      normalMap: hornMaps.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.48,
      metalness: 0.18,
      emissive: new THREE.Color(0x6e140a),
      emissiveIntensity: 0.35
    });
    const skullEyeGlowMat = new THREE.MeshBasicMaterial({
      color: 0xff5a22,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    // Helper: Sculpted high-poly cranium with deep eye sockets, cheekbones & nasal cavity
    const createDomainCraniumGeo = () => {
      const geo = new THREE.SphereGeometry(0.165, 28, 22);
      const pos = geo.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        // Elongate skull vertically & slightly compress sides
        v.y *= 1.16;
        v.x *= 0.92;
        v.z *= 1.08;
        // Cheekbone flare
        if (v.y < 0.02 && v.y > -0.1 && v.z > 0.02) {
          v.x *= 1.18;
          v.z += 0.035;
        }
        // Deep recessed eye sockets
        const dL = Math.hypot(v.x + 0.068, v.y - 0.015, v.z - 0.14);
        const dR = Math.hypot(v.x - 0.068, v.y - 0.015, v.z - 0.14);
        if (v.z > 0.04 && (dL < 0.068 || dR < 0.068)) {
          const d = Math.min(dL, dR);
          const pull = (1 - d / 0.068) * 0.095;
          v.z -= pull;
        }
        // Sharp brow ridge above eyes
        if (v.z > 0.08 && v.y > 0.05 && v.y < 0.1 && Math.abs(v.x) < 0.13) {
          v.z += 0.028;
        }
        // Nasal cavity dip
        const dNose = Math.hypot(v.x, v.y + 0.055, v.z - 0.165);
        if (v.z > 0.06 && dNose < 0.042) {
          v.z -= (1 - dNose / 0.042) * 0.075;
        }
        // Taper upper jaw / maxilla downward
        if (v.y < -0.09) {
          v.x *= 0.78;
          v.z += 0.02;
        }
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      geo.computeVertexNormals();
      return geo;
    };

    // Helper: Curved ribbed ram horn pair geometry for instanced domain skulls
    const createDomainHornGeo = (side) => {
      const pts = [
        new THREE.Vector3(side * 0.08, 0.11, -0.01),
        new THREE.Vector3(side * 0.19, 0.21, -0.06),
        new THREE.Vector3(side * 0.28, 0.13, -0.14),
        new THREE.Vector3(side * 0.25, -0.04, -0.1),
        new THREE.Vector3(side * 0.19, -0.13, 0.03),
        new THREE.Vector3(side * 0.24, -0.05, 0.16)
      ];
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubSegs = 28;
      const radSegs = 12;
      const geo = new THREE.TubeGeometry(curve, tubSegs, 1, radSegs, false);
      const pos = geo.attributes.position;
      const v = new THREE.Vector3();
      for (let i = 0; i <= tubSegs; i++) {
        const t = i / tubSegs;
        const c = curve.getPointAt(t);
        const taper = THREE.MathUtils.lerp(0.052, 0.008, Math.pow(t, 0.85));
        const ridge = 1 + Math.sin(t * 48) * 0.12 * (1 - t * 0.5);
        const r = taper * ridge;
        for (let j = 0; j <= radSegs; j++) {
          const idx = i * (radSegs + 1) + j;
          v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(r).add(c);
          pos.setXYZ(idx, v.x, v.y, v.z);
        }
      }
      geo.computeVertexNormals();
      return geo;
    };

    const bloodSkullGeo = createDomainCraniumGeo();
    // Sculpted open U-shaped mandible jaw instead of a flat box
    const bloodJawGeo = new THREE.TorusGeometry(0.092, 0.028, 12, 20, Math.PI);
    bloodJawGeo.rotateX(Math.PI * 0.58);
    bloodJawGeo.rotateZ(Math.PI);
    const bloodHornLGeo = createDomainHornGeo(-1);
    const bloodHornRGeo = createDomainHornGeo(1);
    const bloodEyeGeo = new THREE.SphereGeometry(0.026, 12, 10);

    const skullMesh = new THREE.InstancedMesh(bloodSkullGeo, bloodSkullMat, skullCount);
    const jawMesh = new THREE.InstancedMesh(bloodJawGeo, bloodSkullMat, skullCount);
    const hornLMesh = new THREE.InstancedMesh(bloodHornLGeo, bloodHornMat, skullCount);
    const hornRMesh = new THREE.InstancedMesh(bloodHornRGeo, bloodHornMat, skullCount);
    const eyeLMesh = new THREE.InstancedMesh(bloodEyeGeo, skullEyeGlowMat, skullCount);
    const eyeRMesh = new THREE.InstancedMesh(bloodEyeGeo, skullEyeGlowMat, skullCount);
    [skullMesh, jawMesh, hornLMesh, hornRMesh, eyeLMesh, eyeRMesh].forEach((m) => {
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.visible = false;
      domainGroup.add(m);
    });

    const hideMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: hideMaps.map,
      normalMap: hideMaps.normalMap,
      normalScale: new THREE.Vector2(0.38, 0.38),
      bumpMap: hideMaps.bumpMap,
      bumpScale: 0.008,
      roughness: 0.56,
      metalness: 0.06,
      clearcoat: 0.26,
      clearcoatRoughness: 0.34
    });

    const kneeMat = new THREE.MeshPhysicalMaterial({
      color: 0x33252c,
      map: hideMaps.map,
      normalMap: hideMaps.normalMap,
      normalScale: new THREE.Vector2(0.3, 0.3),
      bumpMap: hideMaps.bumpMap,
      bumpScale: 0.006,
      roughness: 0.62,
      metalness: 0.05,
      clearcoat: 0.18,
      clearcoatRoughness: 0.42
    });

    const furMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: furMaps.map,
      normalMap: furMaps.normalMap,
      normalScale: new THREE.Vector2(0.58, 0.58),
      bumpMap: furMaps.bumpMap,
      bumpScale: 0.012,
      roughness: 0.84,
      metalness: 0.05
    });

    const skullMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: skullMaps.map,
      normalMap: skullMaps.normalMap,
      normalScale: new THREE.Vector2(0.42, 0.42),
      bumpMap: skullMaps.bumpMap,
      bumpScale: 0.008,
      roughness: 0.4,
      metalness: 0.06,
      clearcoat: 0.28,
      clearcoatRoughness: 0.32
    });

    const mouthInnerMat = new THREE.MeshPhysicalMaterial({
      color: 0x260508,
      roughness: 0.25,
      metalness: 0.02,
      clearcoat: 0.85,
      clearcoatRoughness: 0.15
    });

    const hornMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hornMaps.map,
      normalMap: hornMaps.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      bumpMap: hornMaps.bumpMap,
      bumpScale: 0.03,
      roughness: 0.48,
      metalness: 0.14,
      emissive: new THREE.Color(0xff420f),
      emissiveMap: hornMaps.emissiveMap,
      emissiveIntensity: 1.15
    });

    const socketMat = new THREE.MeshStandardMaterial({
      color: 0x050204,
      roughness: 0.98,
      metalness: 0.0
    });

    const clawHoofMat = new THREE.MeshPhysicalMaterial({
      color: 0x2b1114,
      normalMap: hornMaps.normalMap,
      roughness: 0.28,
      metalness: 0.22,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18
    });

    const bloodMat = new THREE.MeshPhysicalMaterial({
      color: 0x6b060d,
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08
    });

    const runeGlowMat = new THREE.MeshBasicMaterial({
      color: 0xff3b12,
      transparent: true,
      opacity: 0.95
    });

    // === DOMAIN EXPANSION: 100 SKULLS OF BLOOD (High-Poly Instanced Swarm + Barrier Dome) ===
    // Semi-transparent crimson Domain Barrier Dome with glowing surface sheen
    const domainDomeMat = new THREE.MeshPhysicalMaterial({
      color: 0x2b0206,
      emissive: new THREE.Color(0xb80814),
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0,
      side: THREE.BackSide,
      roughness: 0.25,
      metalness: 0.15,
      depthWrite: false
    });
    const domainDome = new THREE.Mesh(new THREE.SphereGeometry(9.6, 48, 32), domainDomeMat);
    domainDome.position.y = 0.2;
    domainGroup.add(domainDome);

    // Orbiting carved blood-rune halo rings framing the domain
    const domainRingMat = new THREE.MeshBasicMaterial({
      color: 0xff2218,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const domainRing1 = new THREE.Mesh(new THREE.TorusGeometry(4.8, 0.045, 16, 96), domainRingMat);
    domainRing1.rotation.x = Math.PI / 2;
    domainRing1.position.y = 1.65;
    domainGroup.add(domainRing1);

    const domainRing2 = new THREE.Mesh(new THREE.TorusGeometry(6.1, 0.032, 14, 96), domainRingMat);
    domainRing2.rotation.x = Math.PI / 2.25;
    domainRing2.position.y = 2.6;
    domainGroup.add(domainRing2);

    const skullData = Array.from({ length: skullCount }, (_, i) => {
      const ring = Math.floor(i / 20);
      return {
        angle: (i / skullCount) * Math.PI * 2 + ring * 0.4,
        radius: 2.35 + (i % 5) * 1.15 + Math.random() * 0.65,
        height: 0.65 + ring * 0.92 + Math.random() * 0.85,
        speed: (ring % 2 === 0 ? 1 : -1) * (0.65 + Math.random() * 0.95),
        bobSpeed: 1.8 + Math.random() * 2.2,
        bobPhase: Math.random() * Math.PI * 2,
        scale: 0.72 + Math.random() * 0.72
      };
    });
    const _dummy = new THREE.Object3D();
    const _jawDummy = new THREE.Object3D();
    const _eyeLDummy = new THREE.Object3D();
    const _eyeRDummy = new THREE.Object3D();

    const eyeMat = new THREE.MeshBasicMaterial({
      color: 0xffc447
    });

    const earInnerMat = new THREE.MeshStandardMaterial({
      color: 0x5c262a,
      roughness: 0.78,
      metalness: 0.04
    });

    // === DARK ROCKY RITUAL CIRCLE GROUND ===
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorMaps.map,
      emissive: new THREE.Color(0xff3818),
      emissiveMap: floorMaps.emissiveMap,
      emissiveIntensity: 1.25,
      roughness: 0.58,
      metalness: 0.22
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(18, 64), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Low drifting crimson blood-mist hugging the hooves
    const mistGroup = new THREE.Group();
    const mistTex = createSoftGlowSprite('rgba(165,24,28,0.22)', 'rgba(84,12,24,0.1)', 'rgba(0,0,0,0)');
    const mistMat = new THREE.MeshBasicMaterial({
      map: mistTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    const mistGeo = new THREE.PlaneGeometry(5.2, 5.2);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(mistGeo, mistMat);
      const a = (i / 8) * Math.PI * 2;
      const d = 0.8 + (i % 3) * 1.4;
      m.position.set(Math.cos(a) * d, 0.06 + (i % 3) * 0.09, Math.sin(a) * d);
      m.rotation.x = -Math.PI / 2;
      m.userData = { speed: (i % 2 === 0 ? 1 : -1) * (0.06 + Math.random() * 0.08) };
      mistGroup.add(m);
    }
    scene.add(mistGroup);

    // Soft radial contact shadow directly beneath hooves
    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.15, 1.75),
      new THREE.MeshBasicMaterial({
        map: createSoftGlowSprite('rgba(0,0,0,0.88)', 'rgba(0,0,0,0.42)', 'rgba(0,0,0,0)'),
        transparent: true,
        depthWrite: false
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.008;
    scene.add(contactShadow);

    // Dual expanding shockwave rings (primary crimson + secondary bright amber)
    const shockwave = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.72, 64),
      new THREE.MeshBasicMaterial({
        color: 0xff2e12,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    shockwave.rotation.x = -Math.PI / 2;
    shockwave.position.y = 0.03;
    scene.add(shockwave);

    const shockwave2 = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.48, 64),
      new THREE.MeshBasicMaterial({
        color: 0xff9a38,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    shockwave2.rotation.x = -Math.PI / 2;
    shockwave2.position.y = 0.045;
    scene.add(shockwave2);

    // Ground slam molten fissure burst decal sprite
    const slamGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 3.8),
      new THREE.MeshBasicMaterial({
        map: createSoftGlowSprite('rgba(255,215,120,0.95)', 'rgba(255,48,14,0.65)', 'rgba(0,0,0,0)'),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    slamGlow.rotation.x = -Math.PI / 2;
    slamGlow.position.y = 0.025;
    scene.add(slamGlow);

    let shockwaveLife = 0;
    let shockwaveSpeed = 6.5;
    let shockwave2Life = 0;
    let slamGlowLife = 0;

    // =========================================================================
    // ARCH-GOAT DEMON RIG & WATERTIGHT HIGH-POLY ANATOMY (Hooves flat at y=0)
    // =========================================================================
    const demon = new THREE.Group();
    scene.add(demon);

    const pelvis = new THREE.Group();
    pelvis.position.set(0, 1.24, 0);
    demon.add(pelvis);

    const pelvisMesh = buildSculptedTorsoLoft(44, 56, (u, v, theta) => {
      const y = -0.14 + v * 0.34;
      const rx = smoothSample([[0, 0.002], [0.18, 0.22], [0.55, 0.34], [0.88, 0.32], [1, 0.002]], v);
      const rz = smoothSample([[0, 0.002], [0.18, 0.16], [0.55, 0.24], [0.88, 0.23], [1, 0.002]], v);
      const glute = Math.pow(Math.max(0, -Math.cos(theta)), 2) * Math.sin(v * Math.PI) * 0.055;
      return { x: Math.sin(theta) * rx, y, z: Math.cos(theta) * rz - glute };
    }, furMat);
    pelvis.add(pelvisMesh);

    const loinTuftGroup = new THREE.Group();
    loinTuftGroup.position.set(0, 0.1, 0.2);
    pelvis.add(loinTuftGroup);
    const frontFurSpecs = [
      { x: 0, y: 0, w: 0.18, l: 0.4, rz: 0, rx: 0.06 },
      { x: -0.09, y: 0.015, w: 0.15, l: 0.33, rz: -0.12, rx: 0.05 },
      { x: 0.09, y: 0.015, w: 0.15, l: 0.33, rz: 0.12, rx: 0.05 },
      { x: -0.17, y: 0.03, w: 0.13, l: 0.26, rz: -0.22, rx: 0.03 },
      { x: 0.17, y: 0.03, w: 0.13, l: 0.26, rz: 0.22, rx: 0.03 }
    ];
    frontFurSpecs.forEach((f) => {
      const b = createFurBlade(f.w, f.l, 0.042, furMat);
      b.position.set(f.x, f.y, 0);
      b.rotation.set(f.rx, 0, f.rz);
      loinTuftGroup.add(b);
    });

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0.02, -0.18);
    pelvis.add(tailPivot);
    const tail = buildParallelLoft(
      [
        new THREE.Vector3(0, 0.0, 0.0),
        new THREE.Vector3(0, -0.18, -0.14),
        new THREE.Vector3(0, -0.46, -0.1)
      ],
      (v) => smoothSample([[0, 0.09], [0.45, 0.11], [1, 0.015]], v),
      18, 12, furMat
    );
    tailPivot.add(tail);

    // === SPINE & SEAMLESS SCULPTED HIGH-POLY MUSCULAR TORSO ===
    const spine = new THREE.Group();
    spine.position.set(0, 0.08, 0);
    pelvis.add(spine);

    const torsoMesh = buildSculptedTorsoLoft(88, 64, (u, v, theta) => {
      const y = -0.12 + v * 1.1;
      const rxBase = smoothSample([
        [0.0, 0.002], [0.06, 0.29], [0.18, 0.28], [0.34, 0.27],
        [0.52, 0.35], [0.68, 0.43], [0.81, 0.48], [0.91, 0.34],
        [0.97, 0.17], [1.0, 0.002]
      ], v);
      const rzBase = smoothSample([
        [0.0, 0.002], [0.06, 0.2], [0.18, 0.19], [0.34, 0.19],
        [0.52, 0.23], [0.68, 0.265], [0.81, 0.25], [0.91, 0.19],
        [0.97, 0.15], [1.0, 0.002]
      ], v);

      const spineZ = smoothSample([[0, -0.02], [0.28, 0.025], [0.68, 0.04], [0.94, 0.02], [1, 0.02]], v);

      const frontMask = Math.max(0, Math.cos(theta));
      const backMask = Math.max(0, -Math.cos(theta));
      const absTheta = Math.abs(theta);

      const pecV = Math.exp(-Math.pow((v - 0.72) / 0.1, 2));
      const pecLR = Math.pow(Math.sin(Math.min(1, absTheta / 1.15) * Math.PI), 0.75) * frontMask;
      const sternumDip = Math.exp(-Math.pow(theta / 0.14, 2)) * pecV * -0.024;
      const pecBulge = pecV * pecLR * 0.058 + sternumDip;

      const ribV = v > 0.38 && v < 0.62 ? Math.sin(((v - 0.38) / 0.24) * Math.PI) : 0;
      const ribWave = Math.sin((v * 26 + absTheta * 1.1) * Math.PI) * 0.008;
      const ribRelief = ribV * Math.pow(frontMask, 0.45) * (absTheta > 0.28 && absTheta < 1.55 ? ribWave : 0);

      const abV = v > 0.16 && v < 0.48 ? Math.sin(((v - 0.16) / 0.32) * Math.PI) : 0;
      const abCols = absTheta < 0.56 ? Math.sin((absTheta / 0.56) * Math.PI) : 0;
      const abRows = 0.5 + 0.5 * Math.cos((v - 0.22) * Math.PI * 19);
      const abCenterDip = Math.exp(-Math.pow(theta / 0.09, 2)) * abV * -0.014;
      const abBulge = abV * abCols * (0.016 + 0.01 * abRows) + abCenterDip;

      const backBulge = backMask * Math.sin(v * Math.PI) * 0.035;
      const rx = rxBase + pecBulge * 0.35 + ribRelief;
      const rz = rzBase + pecBulge + abBulge + ribRelief + backBulge;
      return { x: Math.sin(theta) * rx, y, z: Math.cos(theta) * rz + spineZ };
    }, torsoMat);
    spine.add(torsoMesh);

    // === NECK & 2-TIER LAYERED DARK FUR MANE (Draped smoothly below the jaw) ===
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.04, 0.04);
    spine.add(headGroup);

    const neckCol = buildParallelLoft(
      [
        new THREE.Vector3(0, -0.22, -0.04),
        new THREE.Vector3(0, -0.04, -0.03),
        new THREE.Vector3(0, 0.16, -0.02)
      ],
      (v) => smoothSample([[0, 0.215], [0.55, 0.155], [1, 0.132]], v),
      28, 32, furMat
    );
    headGroup.add(neckCol);

    const maneGroup = new THREE.Group();
    maneGroup.position.set(0, -0.03, -0.05);
    headGroup.add(maneGroup);

    for (let tier = 0; tier < 2; tier++) {
      const count = tier === 0 ? 16 : 14;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + tier * 0.12;
        const isFront = Math.cos(a) > 0.35;
        const rad = tier === 0 ? 0.175 : 0.145;
        const bladeLen = tier === 0 ? (isFront ? 0.24 : 0.42) : (isFront ? 0.2 : 0.32);
        const bladeW = tier === 0 ? 0.12 : 0.1;
        const blade = createFurBlade(bladeW, bladeLen, 0.04, furMat);
        // Keep front collar locks well below chin so mouth & jaw remain cleanly unobstructed
        const yOff = isFront ? -0.04 - tier * 0.04 : 0.07 - tier * 0.05;
        blade.position.set(Math.sin(a) * rad, yOff, Math.cos(a) * rad);
        blade.rotation.y = a;
        blade.rotation.x = isFront ? -(0.06 + tier * 0.06) : -(0.24 + tier * 0.18);
        maneGroup.add(blade);
      }
    }

    // === SMOOTH SCULPTED BLOOD-STAINED IVORY GOAT SKULL & EMBER HORNS ===
    const cranium = buildSculptedTorsoLoft(56, 56, (u, v, theta) => {
      const y = 0.08 + v * 0.35;
      const rx = smoothSample([[0, 0.003], [0.14, 0.122], [0.48, 0.178], [0.76, 0.156], [0.9, 0.122], [1, 0.003]], v);
      const rz = smoothSample([[0, 0.003], [0.18, 0.168], [0.54, 0.205], [0.84, 0.158], [1, 0.003]], v);
      const crest = Math.exp(-Math.pow(theta / 0.28, 2)) * Math.sin(v * Math.PI) * 0.032;
      const templeDip = Math.exp(-Math.pow((Math.abs(theta) - 0.95) / 0.32, 2)) * Math.sin(v * Math.PI) * -0.018;
      return { x: Math.sin(theta) * (rx + templeDip), y, z: Math.cos(theta) * rz + crest - 0.025 };
    }, skullMat);
    headGroup.add(cranium);

    // Smooth closed-tip sculpted snout blending seamlessly from mid-cranium down to nose tip
    const snoutBridge = buildParallelLoft(
      [
        new THREE.Vector3(0, 0.315, 0.01),
        new THREE.Vector3(0, 0.278, 0.165),
        new THREE.Vector3(0, 0.198, 0.325),
        new THREE.Vector3(0, 0.132, 0.44),
        new THREE.Vector3(0, 0.116, 0.478)
      ],
      (v) => smoothSample([[0, 0.122], [0.28, 0.098], [0.68, 0.082], [0.9, 0.056], [1, 0.004]], v),
      44, 30, skullMat,
      (v) => ({ x: smoothSample([[0, 1.16], [0.42, 0.88], [0.86, 1.02], [1, 0.84]], v), y: smoothSample([[0, 0.98], [0.45, 0.86], [1, 0.7]], v) })
    );
    headGroup.add(snoutBridge);

    // Raised sharp nasal septum ridge running down the goat muzzle
    const nasalRidge = buildParallelLoft(
      [
        new THREE.Vector3(0, 0.32, 0.165),
        new THREE.Vector3(0, 0.258, 0.275),
        new THREE.Vector3(0, 0.185, 0.388),
        new THREE.Vector3(0, 0.145, 0.452)
      ],
      (v) => smoothSample([[0, 0.022], [0.45, 0.018], [0.88, 0.012], [1, 0.003]], v),
      20, 12, skullMat
    );
    headGroup.add(nasalRidge);

    // Dark recessed wet oral cavity behind teeth so open jaw has solid monstrous depth
    const innerMouth = new THREE.Mesh(new THREE.SphereGeometry(0.088, 20, 18), mouthInnerMat);
    innerMouth.position.set(0, 0.115, 0.21);
    innerMouth.scale.set(0.88, 0.72, 1.65);
    headGroup.add(innerMouth);

    const eyeGlowSprites = [];
    const eyeHaloTex = createSoftGlowSprite('rgba(255,248,195,1)', 'rgba(255,44,12,0.88)', 'rgba(120,0,0,0)');

    const faceLight = new THREE.PointLight(0xff2608, 0.95, 1.9);
    faceLight.position.set(0, 0.28, 0.46);
    headGroup.add(faceLight);

    const browSpike = buildParallelLoft(
      [
        new THREE.Vector3(0, 0.35, 0.11),
        new THREE.Vector3(0, 0.43, 0.14),
        new THREE.Vector3(0, 0.51, 0.1)
      ],
      (v) => smoothSample([[0, 0.028], [0.55, 0.015], [1, 0.003]], v),
      18, 14, hornMat
    );
    headGroup.add(browSpike);

    const skullRuneGroup = new THREE.Group();
    skullRuneGroup.position.set(0, 0.34, 0.178);
    skullRuneGroup.rotation.x = -0.3;
    skullRuneGroup.scale.setScalar(0.92);
    headGroup.add(skullRuneGroup);
    const runeVBar = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.068, 0.006), runeGlowMat);
    skullRuneGroup.add(runeVBar);
    const runeCross = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.008, 0.006), runeGlowMat);
    runeCross.position.y = -0.014;
    skullRuneGroup.add(runeCross);
    const runeHalo = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.004, 10, 24), runeGlowMat);
    runeHalo.position.y = 0.016;
    skullRuneGroup.add(runeHalo);

    [-1, 1].forEach((side) => {
      // Sculpted nostril indentations on smooth snout tip
      const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.015, 14, 12), socketMat);
      nostril.position.set(side * 0.028, 0.132, 0.448);
      nostril.scale.set(0.72, 0.58, 1.48);
      nostril.rotation.y = side * 0.42;
      headGroup.add(nostril);

      const brow = buildParallelLoft(
        [
          new THREE.Vector3(side * 0.024, 0.312, 0.176),
          new THREE.Vector3(side * 0.122, 0.352, 0.174),
          new THREE.Vector3(side * 0.184, 0.285, 0.068)
        ],
        (v) => smoothSample([[0, 0.032], [0.48, 0.048], [1, 0.018]], v),
        28, 20, skullMat
      );
      headGroup.add(brow);

      const cheek = buildParallelLoft(
        [
          new THREE.Vector3(side * 0.082, 0.146, 0.302),
          new THREE.Vector3(side * 0.172, 0.188, 0.146),
          new THREE.Vector3(side * 0.156, 0.194, -0.02)
        ],
        (v) => smoothSample([[0, 0.034], [0.48, 0.052], [1, 0.024]], v),
        28, 20, skullMat
      );
      headGroup.add(cheek);

      const socket = new THREE.Mesh(new THREE.SphereGeometry(0.062, 32, 26), socketMat);
      socket.position.set(side * 0.106, 0.252, 0.168);
      socket.scale.set(0.92, 1.18, 0.74);
      socket.rotation.y = side * 0.44;
      headGroup.add(socket);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 24, 24), eyeMat);
      eye.position.set(side * 0.112, 0.256, 0.192);
      eye.scale.set(1.12, 0.88, 0.96);
      headGroup.add(eye);

      // Menacing horizontal goat pupil slit inside the blazing eye
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.013, 14, 12), socketMat);
      pupil.position.set(side * 0.116, 0.256, 0.212);
      pupil.scale.set(1.45, 0.34, 0.38);
      pupil.rotation.y = side * 0.22;
      headGroup.add(pupil);

      const eHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: eyeHaloTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      eHalo.position.set(side * 0.115, 0.256, 0.208);
      eHalo.scale.set(0.165, 0.125, 1);
      headGroup.add(eHalo);
      eyeGlowSprites.push(eHalo);

      for (let t = 0; t < 5; t++) {
        const isCanine = t === 0;
        const toothLen = isCanine ? 0.072 : 0.044 + (t % 2) * 0.005;
        const tooth = new THREE.Mesh(
          new THREE.ConeGeometry(isCanine ? 0.014 : 0.01, toothLen, 14),
          t <= 1 ? bloodMat : skullMat
        );
        tooth.position.set(side * (0.036 + t * 0.012), 0.088 - t * 0.002, 0.39 - t * 0.042);
        tooth.rotation.x = Math.PI;
        tooth.rotation.z = side * -0.08;
        headGroup.add(tooth);
      }

      const ear = buildParallelLoft(
        [
          new THREE.Vector3(side * 0.145, 0.29, -0.025),
          new THREE.Vector3(side * 0.29, 0.285, -0.06),
          new THREE.Vector3(side * 0.415, 0.252, -0.082)
        ],
        (v) => smoothSample([[0, 0.048], [0.45, 0.056], [1, 0.005]], v),
        28, 18, hideMat,
        () => ({ x: 0.46, y: 1.0 })
      );
      headGroup.add(ear);

      const innerEar = buildParallelLoft(
        [
          new THREE.Vector3(side * 0.175, 0.286, -0.004),
          new THREE.Vector3(side * 0.31, 0.28, -0.042),
          new THREE.Vector3(side * 0.382, 0.258, -0.062)
        ],
        (v) => smoothSample([[0, 0.028], [0.5, 0.032], [1, 0.004]], v),
        20, 14, earInnerMat,
        () => ({ x: 0.35, y: 0.9 })
      );
      headGroup.add(innerEar);

      const hornPts = [
        new THREE.Vector3(side * 0.095, 0.36, 0.0),
        new THREE.Vector3(side * 0.21, 0.56, -0.02),
        new THREE.Vector3(side * 0.41, 0.54, -0.12),
        new THREE.Vector3(side * 0.49, 0.34, -0.18),
        new THREE.Vector3(side * 0.43, 0.13, -0.12),
        new THREE.Vector3(side * 0.42, 0.07, 0.04),
        new THREE.Vector3(side * 0.52, 0.16, 0.16)
      ];
      const hornMesh = buildParallelLoft(
        hornPts,
        (v) => {
          const baseTaper = smoothSample([[0, 0.088], [0.25, 0.082], [0.55, 0.058], [0.85, 0.032], [1, 0.005]], v);
          const ridge = 1 + Math.sin(v * 64) * 0.048 * (1 - v * 0.42);
          return baseTaper * ridge;
        },
        84, 32, hornMat,
        () => ({ x: 0.88, y: 1.05 })
      );
      headGroup.add(hornMesh);
    });

    // Smooth Hinged Lower Mandible + Rounded Chin Pad + Gore Strands
    const jawPivot = new THREE.Group();
    jawPivot.position.set(0, 0.12, 0.07);
    headGroup.add(jawPivot);

    const jawArc = buildParallelLoft(
      [
        new THREE.Vector3(-0.112, 0.045, -0.03),
        new THREE.Vector3(-0.086, -0.048, 0.155),
        new THREE.Vector3(0.0, -0.068, 0.342),
        new THREE.Vector3(0.086, -0.048, 0.155),
        new THREE.Vector3(0.112, 0.045, -0.03)
      ],
      (v) => smoothSample([[0, 0.014], [0.24, 0.036], [0.5, 0.046], [0.76, 0.036], [1, 0.014]], v),
      44, 22, skullMat,
      () => ({ x: 0.84, y: 1.12 })
    );
    jawPivot.add(jawArc);

    // Smooth rounded chin bulb capping the mandible front curve seamlessly
    const chinPad = new THREE.Mesh(new THREE.SphereGeometry(0.044, 20, 18), skullMat);
    chinPad.position.set(0, -0.066, 0.335);
    chinPad.scale.set(1.18, 0.86, 1.08);
    jawPivot.add(chinPad);

    const goreStrands = [];
    [-1, 1].forEach((side) => {
      for (let t = 0; t < 4; t++) {
        const isCanine = t === 0;
        const lt = new THREE.Mesh(
          new THREE.ConeGeometry(isCanine ? 0.012 : 0.01, isCanine ? 0.052 : 0.038, 12),
          t === 0 ? bloodMat : skullMat
        );
        lt.position.set(side * (0.032 + t * 0.014), -0.022, 0.315 - t * 0.044);
        jawPivot.add(lt);
      }
      const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.002, 1, 8), bloodMat);
      strand.position.set(side * 0.036, 0.08, 0.355);
      headGroup.add(strand);
      goreStrands.push(strand);
    });
    // === SEAMLESS HIGH-POLY ARMS, ROUNDED WRISTS & SCULPTED CLAWED HANDS ===
    const arms = {};
    [-1, 1].forEach((side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.43, 0.78, 0.02);
      spine.add(shoulder);

      const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.158, 32, 26), hideMat);
      deltoid.scale.set(1.06, 1.05, 0.96);
      deltoid.castShadow = true;
      shoulder.add(deltoid);

      for (let f = 0; f < 6; f++) {
        const ang = -0.62 + (f / 5) * 1.24;
        const tuft = createFurBlade(0.135, 0.28 + (f % 2) * 0.05, 0.04, furMat);
        tuft.position.set(side * 0.06 + Math.sin(ang) * 0.055, 0.125, Math.cos(ang) * 0.095 - 0.03);
        tuft.rotation.set(0.16 * Math.cos(ang), ang * side, side * 0.34);
        shoulder.add(tuft);
      }

      const shoulderSpur = buildParallelLoft(
        [
          new THREE.Vector3(side * 0.05, 0.08, -0.02),
          new THREE.Vector3(side * 0.19, 0.22, -0.08),
          new THREE.Vector3(side * 0.27, 0.36, -0.14)
        ],
        (v) => smoothSample([[0, 0.042], [0.55, 0.024], [1, 0.004]], v),
        20, 14, hornMat
      );
      shoulder.add(shoulderSpur);

      const upperArm = buildParallelLoft(
        [
          new THREE.Vector3(side * -0.04, 0.03, 0.0),
          new THREE.Vector3(side * 0.05, -0.18, 0.01),
          new THREE.Vector3(side * 0.09, -0.36, -0.01)
        ],
        (v) => smoothSample([[0, 0.148], [0.35, 0.136], [0.78, 0.106], [1, 0.092]], v),
        40, 28, hideMat,
        () => ({ x: 0.96, y: 1.06 })
      );
      shoulder.add(upperArm);

      const elbow = new THREE.Group();
      elbow.position.set(side * 0.09, -0.36, -0.01);
      shoulder.add(elbow);

      const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.092, 26, 22), hideMat);
      elbowCap.castShadow = true;
      elbow.add(elbowCap);

      const forearm = buildParallelLoft(
        [
          new THREE.Vector3(0, 0.02, 0),
          new THREE.Vector3(side * 0.035, -0.19, 0.04),
          new THREE.Vector3(side * 0.04, -0.385, 0.095)
        ],
        (v) => smoothSample([[0, 0.092], [0.32, 0.102], [0.75, 0.078], [1, 0.068]], v),
        40, 28, hideMat,
        () => ({ x: 0.95, y: 1.06 })
      );
      elbow.add(forearm);

      for (let f = 0; f < 4; f++) {
        const ft = createFurBlade(0.082, 0.2, 0.028, furMat);
        ft.position.set(side * (0.072 + f * 0.006), -0.07 - f * 0.062, 0.01 + f * 0.014);
        ft.rotation.set(0.2, 0, side * 0.26);
        elbow.add(ft);
      }

      const wrist = new THREE.Group();
      wrist.position.set(side * 0.04, -0.38, 0.095);
      elbow.add(wrist);

      // Seamless rounded wrist joint bulb eliminating forearm-to-palm gap
      const wristBridge = new THREE.Mesh(new THREE.SphereGeometry(0.069, 24, 20), hideMat);
      wristBridge.scale.set(1.04, 1.02, 0.84);
      wristBridge.position.set(0, -0.005, 0.006);
      wristBridge.castShadow = true;
      wrist.add(wristBridge);

      // Smooth anatomically sculpted organic palm (replaces boxy BoxGeometry)
      const palm = buildSculptedTorsoLoft(24, 32, (u, v, theta) => {
        const y = 0.022 - v * 0.158;
        const rx = smoothSample([[0, 0.004], [0.16, 0.056], [0.55, 0.068], [0.88, 0.062], [1, 0.004]], v);
        const rz = smoothSample([[0, 0.004], [0.18, 0.036], [0.55, 0.042], [0.88, 0.033], [1, 0.004]], v);
        const thumbMound = Math.exp(-Math.pow((v - 0.56) / 0.26, 2)) * Math.max(0, -Math.sin(theta * side)) * 0.018;
        return {
          x: Math.sin(theta) * (rx + thumbMound * 0.45),
          y,
          z: Math.cos(theta) * rz + 0.01 + Math.sin(v * Math.PI) * 0.008
        };
      }, hideMat);
      wrist.add(palm);

      const knuckles = new THREE.Mesh(new THREE.SphereGeometry(0.059, 24, 20), hideMat);
      knuckles.scale.set(1.1, 0.6, 0.68);
      knuckles.position.set(0, -0.125, 0.014);
      wrist.add(knuckles);

      // Smooth rounded thumb socket + curved high-poly thumb + seamless lofted claw
      const thumbSocket = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 14), hideMat);
      thumbSocket.position.set(side * -0.05, -0.055, 0.028);
      wrist.add(thumbSocket);

      const thumb = buildParallelLoft(
        [
          new THREE.Vector3(side * -0.048, -0.052, 0.026),
          new THREE.Vector3(side * -0.086, -0.112, 0.064),
          new THREE.Vector3(side * -0.068, -0.174, 0.092)
        ],
        (v) => smoothSample([[0, 0.026], [0.55, 0.02], [1, 0.014]], v),
        20, 14, hideMat
      );
      wrist.add(thumb);

      const thumbClaw = buildParallelLoft(
        [
          new THREE.Vector3(side * -0.069, -0.168, 0.089),
          new THREE.Vector3(side * -0.064, -0.202, 0.104),
          new THREE.Vector3(side * -0.054, -0.232, 0.106)
        ],
        (v) => smoothSample([[0, 0.014], [0.55, 0.009], [1, 0.002]], v),
        12, 10, bloodMat
      );
      wrist.add(thumbClaw);

      for (let i = 0; i < 4; i++) {
        const fx = (i - 1.5) * 0.03;
        const flen = i === 1 || i === 2 ? 0.148 : 0.128;
        const knuckleBead = new THREE.Mesh(new THREE.SphereGeometry(0.019, 14, 12), hideMat);
        knuckleBead.position.set(fx, -0.125, 0.018);
        wrist.add(knuckleBead);

        const finger = buildParallelLoft(
          [
            new THREE.Vector3(fx, -0.12, 0.018),
            new THREE.Vector3(fx, -0.125 - flen * 0.56, 0.039),
            new THREE.Vector3(fx * 0.86, -0.125 - flen, -0.008)
          ],
          (v) => smoothSample([[0, 0.018], [0.55, 0.014], [1, 0.011]], v),
          20, 14, hideMat
        );
        wrist.add(finger);

        const claw = buildParallelLoft(
          [
            new THREE.Vector3(fx * 0.86, -0.118 - flen, -0.005),
            new THREE.Vector3(fx * 0.84, -0.146 - flen, -0.026),
            new THREE.Vector3(fx * 0.81, -0.178 - flen, -0.056)
          ],
          (v) => smoothSample([[0, 0.011], [0.55, 0.007], [1, 0.002]], v),
          12, 10, i % 2 === 0 ? bloodMat : clawHoofMat
        );
        wrist.add(claw);
      }

      // World-position marker right at the claw tips for spark bursts
      const clawTip = new THREE.Object3D();
      clawTip.position.set(0, -0.32, 0.02);
      wrist.add(clawTip);

      shoulder.rotation.z = side * 0.24;
      elbow.rotation.x = -0.32;
      elbow.rotation.z = side * -0.08;
      arms[side < 0 ? 'left' : 'right'] = { shoulder, elbow, wrist, clawTip };
    });

    // === GLOWING CLAW SLASH ARC RIBBONS (VFX for 3-Hit Combo!) ===
    const makeSlashMat = () =>
      new THREE.MeshBasicMaterial({
        map: slashTex,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

    const slashRightMat = makeSlashMat();
    const slashRight = createSlashRibbon(1.42, Math.PI * 0.96, 0.52, slashRightMat);
    slashRight.position.set(0, 0.56, 0.55);
    slashRight.rotation.set(0.32, 0.0, 0.34);
    spine.add(slashRight);

    const slashLeftMat = makeSlashMat();
    const slashLeft = createSlashRibbon(1.42, Math.PI * 0.96, 0.52, slashLeftMat);
    slashLeft.position.set(0, 0.56, 0.55);
    slashLeft.rotation.set(-0.32, Math.PI, -0.34);
    spine.add(slashLeft);

    const slashFinisherMat = makeSlashMat();
    const slashFinisher = createSlashRibbon(1.58, Math.PI * 1.1, 0.64, slashFinisherMat);
    slashFinisher.position.set(0, 0.56, 0.62);
    slashFinisher.rotation.set(0.28, 0.0, 0.0);
    spine.add(slashFinisher);

    // === SMOOTH DIGITIGRADE FURRED GOAT LEGS, BLENDED KNEES & SPLIT CLOVEN HOOVES ===
    const legs = {};
    [-1, 1].forEach((side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.21, 0.0, 0.0);
      pelvis.add(hip);

      const thigh = buildParallelLoft(
        [
          new THREE.Vector3(0, 0.08, -0.01),
          new THREE.Vector3(side * 0.04, -0.22, 0.075),
          new THREE.Vector3(side * 0.065, -0.49, 0.16)
        ],
        (v) => smoothSample([[0, 0.192], [0.32, 0.195], [0.74, 0.146], [1, 0.118]], v),
        40, 32, furMat,
        () => ({ x: 0.96, y: 1.1 })
      );
      hip.add(thigh);

      for (let f = 0; f < 5; f++) {
        const ang = (f / 4 - 0.5) * 1.15;
        const tFur = createFurBlade(0.125, 0.26, 0.036, furMat);
        tFur.position.set(side * 0.132, -0.06 - (f % 2) * 0.06, Math.sin(ang) * 0.095);
        tFur.rotation.set(0.08 * Math.cos(ang), side * Math.PI * 0.5, side * 0.12);
        hip.add(tFur);
      }

      const knee = new THREE.Group();
      knee.position.set(side * 0.065, -0.48, 0.16);
      hip.add(knee);

      // Smooth blended joint bridge + organic dark kneecap matching leg silhouette
      const kneeBridge = new THREE.Mesh(new THREE.SphereGeometry(0.116, 26, 22), furMat);
      kneeBridge.position.set(0, 0.0, 0.0);
      knee.add(kneeBridge);

      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.102, 28, 24), kneeMat);
      kneeCap.position.set(0, 0.008, 0.036);
      kneeCap.scale.set(0.86, 1.15, 0.72);
      kneeCap.castShadow = true;
      knee.add(kneeCap);

      const upperShin = buildParallelLoft(
        [
          new THREE.Vector3(0, 0.04, 0),
          new THREE.Vector3(0, -0.17, -0.095),
          new THREE.Vector3(0, -0.39, -0.18)
        ],
        (v) => smoothSample([[0, 0.114], [0.28, 0.126], [0.72, 0.088], [1, 0.082]], v),
        36, 28, furMat,
        () => ({ x: 0.92, y: 1.08 })
      );
      knee.add(upperShin);

      const hock = new THREE.Group();
      hock.position.set(0, -0.38, -0.18);
      knee.add(hock);

      const hockJoint = new THREE.Mesh(new THREE.SphereGeometry(0.084, 24, 20), furMat);
      hockJoint.position.set(0, 0, -0.015);
      hock.add(hockJoint);

      const cannon = buildParallelLoft(
        [
          new THREE.Vector3(0, 0.03, 0),
          new THREE.Vector3(0, -0.13, 0.045),
          new THREE.Vector3(0, -0.28, 0.082)
        ],
        (v) => smoothSample([[0, 0.08], [0.55, 0.069], [1, 0.082]], v),
        32, 26, furMat
      );
      hock.add(cannon);

      // Smooth rounded pastern bridging ankle straight into cloven hooves
      const pasternJoint = new THREE.Mesh(new THREE.SphereGeometry(0.078, 22, 18), furMat);
      pasternJoint.position.set(0, -0.275, 0.082);
      pasternJoint.scale.set(1.06, 0.9, 1.02);
      hock.add(pasternJoint);

      for (let f = 0; f < 8; f++) {
        const a = (f / 8) * Math.PI * 2;
        const cuff = createFurBlade(0.068, 0.125, 0.024, furMat);
        cuff.position.set(Math.sin(a) * 0.072, -0.19, 0.078 + Math.cos(a) * 0.072);
        cuff.rotation.y = a;
        cuff.rotation.x = -0.12;
        hock.add(cuff);
      }

      [-1, 1].forEach((dc) => {
        const dew = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.052, 12), clawHoofMat);
        dew.position.set(dc * 0.042, -0.25, 0.008);
        dew.rotation.x = -2.4;
        hock.add(dew);
      });

      const hoofGroup = new THREE.Group();
      hoofGroup.position.set(0, -0.38, 0.082);
      hock.add(hoofGroup);

      const leftToe = createHoofToe(clawHoofMat);
      leftToe.position.set(-0.01, 0, -0.02);
      leftToe.scale.set(-1, 1, 1);
      hoofGroup.add(leftToe);

      const rightToe = createHoofToe(clawHoofMat);
      rightToe.position.set(0.01, 0, -0.02);
      hoofGroup.add(rightToe);

      const hoofMarker = new THREE.Object3D();
      hoofMarker.position.set(0, 0.02, 0.05);
      hoofGroup.add(hoofMarker);

      legs[side < 0 ? 'left' : 'right'] = { hip, knee, hock, hoofMarker };
    });

    // === DUAL-COLOR AMBIENT EMBERS & BLOOD-ASH ===
    const emberCount = 220;
    const ePos = new Float32Array(emberCount * 3);
    const eCol = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      ePos[i * 3] = (Math.random() - 0.5) * 12;
      ePos[i * 3 + 1] = Math.random() * 5.2;
      ePos[i * 3 + 2] = (Math.random() - 0.5) * 12;
      if (Math.random() > 0.45) {
        eCol[i * 3] = 1.0; eCol[i * 3 + 1] = 0.42; eCol[i * 3 + 2] = 0.1;
      } else {
        eCol[i * 3] = 0.95; eCol[i * 3 + 1] = 0.08; eCol[i * 3 + 2] = 0.14;
      }
    }
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
    eGeo.setAttribute('color', new THREE.BufferAttribute(eCol, 3));
    const embers = new THREE.Points(
      eGeo,
      new THREE.PointsMaterial({
        map: createSoftGlowSprite('rgba(255,255,255,1)', 'rgba(255,120,60,0.82)', 'rgba(0,0,0,0)'),
        vertexColors: true,
        size: 0.16,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    scene.add(embers);

    // === POOLED IMPACT SPARKS / BLOOD-ASH BURST SYSTEM (Attacks, Slam & Footsteps!) ===
    const burstCount = 140;
    const bPos = new Float32Array(burstCount * 3);
    const bCol = new Float32Array(burstCount * 3);
    const bState = Array.from({ length: burstCount }, () => ({
      pos: new THREE.Vector3(0, -100, 0),
      vel: new THREE.Vector3(),
      age: 99,
      life: 0.5
    }));
    let burstCursor = 0;
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    bGeo.setAttribute('color', new THREE.BufferAttribute(bCol, 3));
    const burstPoints = new THREE.Points(
      bGeo,
      new THREE.PointsMaterial({
        map: createSoftGlowSprite('rgba(255,255,235,1)', 'rgba(255,90,25,0.85)', 'rgba(0,0,0,0)'),
        vertexColors: true,
        size: 0.24,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    burstPoints.frustumCulled = false;
    scene.add(burstPoints);

    const spawnBurst = (origin, count, speedMin, speedMax, upwardBias, spreadY, isBlood = false) => {
      const ca = bGeo.attributes.color.array;
      for (let i = 0; i < count; i++) {
        const idx = burstCursor % burstCount;
        burstCursor++;
        const p = bState[idx];
        const ang = Math.random() * Math.PI * 2;
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        p.pos.copy(origin);
        p.pos.x += (Math.random() - 0.5) * 0.2;
        p.pos.z += (Math.random() - 0.5) * 0.2;
        p.vel.set(Math.cos(ang) * spd, upwardBias + Math.random() * spreadY, Math.sin(ang) * spd);
        p.age = 0;
        p.life = 0.28 + Math.random() * 0.44;
        if (isBlood && Math.random() > 0.35) {
          ca[idx * 3] = 0.95; ca[idx * 3 + 1] = 0.08; ca[idx * 3 + 2] = 0.1;
        } else {
          ca[idx * 3] = 1.0; ca[idx * 3 + 1] = 0.55 + Math.random() * 0.35; ca[idx * 3 + 2] = 0.14;
        }
      }
      bGeo.attributes.color.needsUpdate = true;
    };

    // === HELLFIRE ROAR BREATH PARTICLES ===
    const mouthOrigin = new THREE.Object3D();
    mouthOrigin.position.set(0, 0.12, 0.36);
    headGroup.add(mouthOrigin);

    const fireCount = 220;
    const fPos = new Float32Array(fireCount * 3);
    const fState = Array.from({ length: fireCount }, () => ({
      pos: new THREE.Vector3(0, -100, 0),
      vel: new THREE.Vector3(),
      age: Math.random(),
      life: 0.4 + Math.random() * 0.38
    }));
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    const fireParticles = new THREE.Points(
      fGeo,
      new THREE.PointsMaterial({
        map: createSoftGlowSprite('rgba(255,250,210,1)', 'rgba(255,130,28,0.82)', 'rgba(0,0,0,0)'),
        size: 0.72,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    fireParticles.frustumCulled = false;
    scene.add(fireParticles);

    // === CRACKLING BRANCHING HORN LIGHTNING ARCS ([L]) ===
    const boltSegs = 14;
    const bolts = Array.from({ length: 4 }, () => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((boltSegs + 1) * 3), 3));
      const line = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0, blending: THREE.AdditiveBlending })
      );
      line.frustumCulled = false;
      headGroup.add(line);
      return line;
    });
    const updateBolt = (line, start, end, jitter) => {
      const arr = line.geometry.attributes.position.array;
      for (let i = 0; i <= boltSegs; i++) {
        const t = i / boltSegs;
        const j = i === 0 || i === boltSegs ? 0 : jitter * Math.sin(t * Math.PI);
        arr[i * 3] = THREE.MathUtils.lerp(start.x, end.x, t) + (Math.random() - 0.5) * j;
        arr[i * 3 + 1] = THREE.MathUtils.lerp(start.y, end.y, t) + (Math.random() - 0.5) * j;
        arr[i * 3 + 2] = THREE.MathUtils.lerp(start.z, end.z, t) + (Math.random() - 0.5) * j;
      }
      line.geometry.attributes.position.needsUpdate = true;
    };

    // === CONTROLS, CAMERA-RELATIVE LOCOMOTION & COMBO COMBAT STATE ===
    let isDragging = false;
    let prev = { x: 0, y: 0 };
    let targetRot = { x: 0.06, y: 0.36 };
    let currentRot = { x: 0.06, y: 0.36 };
    let targetZoom = 5.6;
    let currentZoom = 5.6;
    let turntableActive = false;

    const camFollow = new THREE.Vector3(0, 1.48, 0);
    const _camFwd = new THREE.Vector3();
    const _camRight = new THREE.Vector3();

    // Weighted velocity & bank tracking for realistic giant-boss locomotion
    const moveVel = new THREE.Vector3();
    let lungeVel = 0;
    let bankAngle = 0;
    let lastStepSide = 0;
    let keyWasMoving = false;
    let lockedLocomotionMode = null; // 'walk' or 'run' only if toggled via UI button

    // State machine & combo tracking
    let animState = 'idle'; // idle | walk | run | attack | slam | roar | lightning
    let comboStep = 0; // 1 = Right Cleave, 2 = Left Rip, 3 = Dual Cross Finisher
    let comboQueued = false;
    let hitFired = false;
    let slamImpactFired = false;
    let animTime = 0;
    let actionTimer = 0;
    let hitstopTimer = 0;
    let cameraShake = 0;
    let shakeDir = new THREE.Vector2(0, 0);
    let flashTimer = 0;
    let lastFlashState = false;
    const keys = {};

    const presets = {
      threeQuarter: { x: 0.06, y: 0.36, zoom: 5.6 },
      front: { x: 0.04, y: 0.0, zoom: 5.3 },
      side: { x: 0.05, y: Math.PI / 2, zoom: 5.8 },
      closeUp: { x: 0.14, y: 0.24, zoom: 2.35 }
    };

    const _emberHornCol = new THREE.Color(0xff420f);
    const _lightningHornCol = new THREE.Color(0x38bdf8);

    const setHUDState = (mode, label) => {
      setActiveMode(mode);
      setActionLabel(label);
    };

    const resetTransientVFX = () => {
      bolts.forEach((b) => { b.material.opacity = 0; });
      boltLight.intensity = 0;
      giLightLeft.intensity = 0;
      giLightRight.intensity = 0;
      domainDomeMat.opacity = 0;
      domainRingMat.opacity = 0;
      skullEyeGlowMat.opacity = 0;
      skullMesh.visible = false;
      jawMesh.visible = false;
      hornLMesh.visible = false;
      hornRMesh.visible = false;
      eyeLMesh.visible = false;
      eyeRMesh.visible = false;
      hornMat.emissive.copy(_emberHornCol);
      eyeMat.color.setHex(0xffc447);
      eyeGlowSprites.forEach((s) => s.material.color.setHex(0xffffff));
      slashRightMat.opacity = 0;
      slashLeftMat.opacity = 0;
      slashFinisherMat.opacity = 0;
      cuttingAltar.update(0, 0, 1, 0, demon.position, demon.rotation.y);
    };

    const startComboHit = (step) => {
      resetTransientVFX();
      lockedLocomotionMode = null;
      animState = 'attack';
      comboStep = step;
      comboQueued = false;
      hitFired = false;
      actionTimer = 0;
      setHUDState('attack', step === 1 ? 'Combo 1/3 • Cleave' : step === 2 ? 'Combo 2/3 • Rip' : 'Combo 3/3 • Finisher');

      // Snap/aim smoothly toward active movement keys if player steers the attack
      let mx = 0, mz = 0;
      if (keys['w'] || keys['arrowup']) mz += 1;
      if (keys['s'] || keys['arrowdown']) mz -= 1;
      if (keys['a'] || keys['arrowleft']) mx -= 1;
      if (keys['d'] || keys['arrowright']) mx += 1;
      if (mx !== 0 || mz !== 0) {
        camera.getWorldDirection(_camFwd);
        _camFwd.y = 0; _camFwd.normalize();
        _camRight.crossVectors(_camFwd, THREE.Object3D.DEFAULT_UP).normalize();
        const aimX = _camFwd.x * mz + _camRight.x * mx;
        const aimZ = _camFwd.z * mz + _camRight.z * mx;
        demon.rotation.y = Math.atan2(aimX, aimZ);
      }
    };

    const triggerState = (st) => {
      if (st === 'attack') {
        if (animState === 'attack') {
          // Buffer next hit cleanly if combo hasn't hit finisher yet
          if (comboStep < 3 && actionTimer > 0.14) {
            comboQueued = true;
          }
          return;
        }
        startComboHit(1);
        return;
      }

      resetTransientVFX();
      animState = st;
      actionTimer = 0;
      hitFired = false;
      slamImpactFired = false;
      comboQueued = false;
      comboStep = 0;

      if (st === 'walk' || st === 'run') {
        lockedLocomotionMode = st;
        setHUDState(st, st === 'run' ? 'Run' : 'Walk');
      } else if (st === 'idle') {
        lockedLocomotionMode = null;
        setHUDState('idle', 'Idle');
      } else if (st === 'slam') {
        lockedLocomotionMode = null;
        setHUDState('slam', 'Ground Slam');
      } else if (st === 'roar') {
        lockedLocomotionMode = null;
        shockwaveLife = 1.0;
        shockwaveSpeed = 7.4;
        cameraShake = 0.22;
        setHUDState('roar', 'Hellfire Roar');
      } else if (st === 'lightning') {
        lockedLocomotionMode = null;
        cameraShake = 0.24;
        flashTimer = 0.35;
        shockwave.position.set(demon.position.x, 0.03, demon.position.z);
        shockwave2.position.set(demon.position.x, 0.045, demon.position.z);
        shockwaveLife = 1.0;
        shockwaveSpeed = 9.8;
        shockwave2Life = 1.0;
        skullMesh.visible = true;
        jawMesh.visible = true;
        hornLMesh.visible = true;
        hornRMesh.visible = true;
        eyeLMesh.visible = true;
        eyeRMesh.visible = true;
        setHUDState('lightning', 'Domain Expansion • 100 Skulls');
      }
    };

    controlsRef.current = {
      setPreset: (name) => {
        const p = presets[name];
        if (!p) return;
        targetRot.x = p.x;
        targetRot.y = p.y;
        targetZoom = p.zoom;
        setCameraView(name);
      },
      triggerState,
      toggleTurntable: () => {
        turntableActive = !turntableActive;
        setTurntable(turntableActive);
      }
    };

    const dom = renderer.domElement;
    const mouseNDC = { x: 0, y: 0 };

    const onPointerDown = (e) => {
      isDragging = true;
      prev = { x: e.clientX, y: e.clientY };
    };
    const onPointerMove = (e) => {
      const rect = dom.getBoundingClientRect();
      mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      if (!isDragging) return;
      turntableActive = false;
      setTurntable(false);
      targetRot.y -= (e.clientX - prev.x) * 0.008;
      targetRot.x = Math.max(-0.14, Math.min(0.78, targetRot.x + (e.clientY - prev.y) * 0.006));
      prev = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = () => { isDragging = false; };
    const onWheel = (e) => {
      targetZoom = Math.max(1.9, Math.min(11.5, targetZoom + e.deltaY * 0.005));
    };
    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (k === ' ') {
        e.preventDefault();
        if (!e.repeat) triggerState('attack');
      } else if (k === 'e') {
        if (!e.repeat) triggerState('slam');
      } else if (k === 'r') {
        if (!e.repeat) triggerState('roar');
      } else if (k === 'l') {
        if (!e.repeat) triggerState('lightning');
      }
    };
    const onKeyUp = (e) => { keys[e.key.toLowerCase()] = false; };
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    const _wOrigin = new THREE.Vector3();
    const _wDir = new THREE.Vector3();
    const _tmpPos = new THREE.Vector3();
    const _hornLTop = new THREE.Vector3(-0.36, 0.56, -0.06);
    const _hornRTop = new THREE.Vector3(0.36, 0.56, -0.06);
    const _hornLTip = new THREE.Vector3(-0.52, 0.16, 0.16);
    const _hornRTip = new THREE.Vector3(0.52, 0.16, 0.16);
    const _boltFwd = new THREE.Vector3(0, 0.34, 1.35);

    // Deterministic horror head-twitch timer inside animate() (zero stray setTimeout leaks!)
    let twitchTimer = 2.4;
    let twitchActive = 0;
    let twitchYaw = 0;
    let twitchPitch = 0;

    // Reusable helper to keep demon inside glowing circular ritual boundary
    const clampToArena = () => {
      const dist = Math.hypot(demon.position.x, demon.position.z);
      const maxR = 6.2;
      if (dist > maxR) {
        const s = maxR / dist;
        demon.position.x *= s;
        demon.position.z *= s;
      }
    };

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const rawDt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;

      // Subtle screen flash boost decay (drives React state only when boolean flips!)
      if (flashTimer > 0) {
        flashTimer = Math.max(0, flashTimer - rawDt);
        if (!lastFlashState) {
          lastFlashState = true;
          setFlashBoost(true);
        }
      } else if (lastFlashState) {
        lastFlashState = false;
        setFlashBoost(false);
      }

      // Brief Soulsborne hitstop freeze on heavy claw/slam impact for visceral weight!
      let dt = rawDt;
      if (hitstopTimer > 0) {
        hitstopTimer = Math.max(0, hitstopTimer - rawDt);
        dt = rawDt * 0.14;
      }

      if (turntableActive) targetRot.y += rawDt * 0.42;

      currentRot.x += (targetRot.x - currentRot.x) * 0.09;
      currentRot.y += (targetRot.y - currentRot.y) * 0.09;
      currentZoom += (targetZoom - currentZoom) * 0.09;

      // Camera shake decay + directional kick
      let sx = 0, sy = 0;
      if (cameraShake > 0.002) {
        sx = (Math.random() - 0.5) * cameraShake + shakeDir.x * cameraShake * 0.4;
        sy = (Math.random() - 0.5) * cameraShake + shakeDir.y * cameraShake * 0.4;
        cameraShake *= 0.87;
        shakeDir.multiplyScalar(0.84);
      }

      const lookY = targetZoom < 3.0 ? 2.48 : 1.48;
      camFollow.x = THREE.MathUtils.lerp(camFollow.x, demon.position.x, 0.12);
      camFollow.y = THREE.MathUtils.lerp(camFollow.y, lookY, 0.12);
      camFollow.z = THREE.MathUtils.lerp(camFollow.z, demon.position.z, 0.12);

      camera.position.x = camFollow.x + Math.sin(currentRot.y) * Math.cos(currentRot.x) * currentZoom + sx;
      camera.position.y = Math.max(0.35, Math.sin(currentRot.x) * currentZoom + camFollow.y + sy);
      camera.position.z = camFollow.z + Math.cos(currentRot.y) * Math.cos(currentRot.x) * currentZoom;
      camera.lookAt(camFollow);

      // === CAMERA-RELATIVE WEIGHTED WASD MOVEMENT WITH INERTIA & TURNING BANK ===
      const canSteer = animState === 'idle' || animState === 'walk' || animState === 'run';
      let desiredMoveX = 0;
      let desiredMoveZ = 0;
      let movingByKey = false;

      if (canSteer) {
        let inForward = 0;
        let inRight = 0;
        if (keys['w'] || keys['arrowup']) inForward += 1;
        if (keys['s'] || keys['arrowdown']) inForward -= 1;
        if (keys['a'] || keys['arrowleft']) inRight -= 1;
        if (keys['d'] || keys['arrowright']) inRight += 1;

        if (inForward !== 0 || inRight !== 0) {
          movingByKey = true;
          lockedLocomotionMode = null;
          camera.getWorldDirection(_camFwd);
          _camFwd.y = 0;
          if (_camFwd.lengthSq() < 1e-5) _camFwd.set(0, 0, -1);
          _camFwd.normalize();
          _camRight.crossVectors(_camFwd, THREE.Object3D.DEFAULT_UP).normalize();

          desiredMoveX = _camFwd.x * inForward + _camRight.x * inRight;
          desiredMoveZ = _camFwd.z * inForward + _camRight.z * inRight;
          const mLen = Math.hypot(desiredMoveX, desiredMoveZ) || 1;
          desiredMoveX /= mLen;
          desiredMoveZ /= mLen;

          const wantsRun = Boolean(keys['shift']);
          const targetSpd = wantsRun ? 3.8 : 1.75;
          desiredMoveX *= targetSpd;
          desiredMoveZ *= targetSpd;

          const targetMode = wantsRun ? 'run' : 'walk';
          if (animState !== targetMode) {
            animState = targetMode;
            setHUDState(targetMode, wantsRun ? 'Run' : 'Walk');
          }
          keyWasMoving = true;
        } else if (keyWasMoving) {
          keyWasMoving = false;
          if (!lockedLocomotionMode) {
            animState = 'idle';
            setHUDState('idle', 'Idle');
          }
        }
      }

      // Smooth heavy acceleration & friction decay
      const accelRate = movingByKey ? 7.5 : 8.8;
      moveVel.x = THREE.MathUtils.lerp(moveVel.x, desiredMoveX, Math.min(1, dt * accelRate));
      moveVel.z = THREE.MathUtils.lerp(moveVel.z, desiredMoveZ, Math.min(1, dt * accelRate));

      const velMag = Math.hypot(moveVel.x, moveVel.z);
      if (velMag > 0.01 && canSteer) {
        demon.position.x += moveVel.x * dt;
        demon.position.z += moveVel.z * dt;

        const targetYaw = Math.atan2(moveVel.x, moveVel.z);
        let diff = targetYaw - demon.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        demon.rotation.y += diff * Math.min(1, dt * 8.5);
        // Lean slightly inward on sharp turns
        bankAngle = THREE.MathUtils.lerp(bankAngle, THREE.MathUtils.clamp(-diff * 0.28 * (velMag / 3.5), -0.18, 0.18), 0.14);
      } else {
        bankAngle = THREE.MathUtils.lerp(bankAngle, 0, 0.12);
      }

      // Forward attack/slam lunge impulse with slick momentum decay
      if (Math.abs(lungeVel) > 0.01) {
        demon.position.x += Math.sin(demon.rotation.y) * lungeVel * dt;
        demon.position.z += Math.cos(demon.rotation.y) * lungeVel * dt;
        lungeVel *= Math.pow(0.055, dt);
      } else {
        lungeVel = 0;
      }

      clampToArena();

      // Ground contact shadow & shockwaves follow demon
      contactShadow.position.x = demon.position.x;
      contactShadow.position.z = demon.position.z;

      // === PROCEDURAL LOCOMOTION & COMBAT POSE TARGETS ===
      const locoBlend = movingByKey ? velMag / 3.8 : lockedLocomotionMode === 'run' ? 1.0 : lockedLocomotionMode === 'walk' ? 0.5 : 0;
      const cycleSpeed = animState === 'run' ? 9.0 : animState === 'walk' ? 4.8 : 1.8;
      animTime += dt * cycleSpeed;
      const breathPulse = 0.5 + 0.5 * Math.sin(t * 2.2);

      // Creepy sudden horror head twitches in idle
      if (animState === 'idle') {
        if (twitchActive > 0) {
          twitchActive = Math.max(0, twitchActive - rawDt);
          if (twitchActive <= 0) {
            twitchYaw = 0;
            twitchPitch = 0;
          }
        } else {
          twitchTimer -= rawDt;
          if (twitchTimer <= 0) {
            twitchYaw = (Math.random() - 0.5) * 0.38;
            twitchPitch = (Math.random() - 0.5) * 0.18;
            twitchActive = 0.12;
            twitchTimer = 2.0 + Math.random() * 2.6;
          }
        }
      } else {
        twitchActive = 0;
        twitchYaw = 0;
        twitchPitch = 0;
      }

      // Default hero idle stance targets
      let pY = 1.24;
      let spX = 0.08 + Math.sin(t * 1.8) * 0.025;
      let spY = 0;
      let spZ = bankAngle;
      let jX = 0.11 + Math.sin(t * 1.8) * 0.04;
      let headPitchOff = 0;

      let lArmX = 0.04, rArmX = 0.04;
      let lArmY = 0.0, rArmY = 0.0;
      let lArmZ = -0.24, rArmZ = 0.24;
      let lElbX = -0.32, rElbX = -0.32;
      let lWristX = 0.0, rWristX = 0.0;

      let lLegX = 0, rLegX = 0;
      let lKneeX = 0, rKneeX = 0;
      let lHockX = 0, rHockX = 0;
      let tailSwayZ = Math.sin(t * 1.5) * 0.08;
      let tailLiftX = 0.0;
      let poseLerp = 0.16;

      // Decay slash trail opacities gracefully every frame
      slashRightMat.opacity = Math.max(0, slashRightMat.opacity - rawDt * 4.4);
      slashLeftMat.opacity = Math.max(0, slashLeftMat.opacity - rawDt * 4.4);
      slashFinisherMat.opacity = Math.max(0, slashFinisherMat.opacity - rawDt * 3.6);

      let chestFlare = 0.95 + breathPulse * 0.45;
      let hornFlare = 0.95 + breathPulse * 0.45;

      if (animState === 'idle') {
        const b = Math.sin(t * 1.8);
        lArmZ = -0.24 - b * 0.028;
        rArmZ = 0.24 + b * 0.028;
        lElbX = -0.32 + b * 0.035;
        rElbX = -0.32 + b * 0.035;
        pY = 1.24 + b * 0.008;
      } else if (animState === 'walk' || animState === 'run') {
        const isRun = animState === 'run';
        const stride = isRun ? 0.62 : 0.36;
        const ph = Math.sin(animTime);
        const opp = -ph;
        const lift = Math.abs(Math.cos(animTime));

        // Detect exact hoof-impact foot strikes for weight feel & dust/ember puffs!
        const currentStepSide = ph > 0 ? 1 : -1;
        if (currentStepSide !== lastStepSide && Math.abs(ph) > 0.18) {
          lastStepSide = currentStepSide;
          const strikeFoot = currentStepSide > 0 ? legs.right.hoofMarker : legs.left.hoofMarker;
          strikeFoot.getWorldPosition(_tmpPos);
          _tmpPos.y = 0.04;
          spawnBurst(_tmpPos, isRun ? 10 : 5, isRun ? 1.2 : 0.6, isRun ? 2.8 : 1.3, 0.5, isRun ? 1.4 : 0.8, false);
          if (isRun) cameraShake = Math.max(cameraShake, 0.045);
        }

        // Dynamic stride height & aggressive predatory forward lean
        pY = 1.24 + lift * (isRun ? 0.088 : 0.034) - (isRun ? 0.045 : 0.015);
        spX = isRun ? 0.28 + Math.abs(ph) * 0.05 : 0.12;
        spY = ph * (isRun ? 0.18 : 0.095);
        spZ = bankAngle + ph * (isRun ? -0.065 : -0.032);
        headPitchOff = isRun ? -0.14 : -0.04; // locks glowing eyes forward!
        jX = isRun ? 0.22 + lift * 0.06 : 0.12;

        // Digitigrade leg articulation (negative hip lifts forward, positive knee bends back, negative hock levels hoof)
        lLegX = ph * stride;
        rLegX = opp * stride;
        lKneeX = Math.max(0, -ph) * (isRun ? 0.52 : 0.28);
        rKneeX = Math.max(0, -opp) * (isRun ? 0.52 : 0.28);
        lHockX = -Math.max(0, -ph) * (isRun ? 0.28 : 0.14) + Math.max(0, ph) * 0.18;
        rHockX = -Math.max(0, -opp) * (isRun ? 0.28 : 0.14) + Math.max(0, opp) * 0.18;

        // Heavy pumping claw arm swing
        lArmX = opp * (isRun ? 0.72 : 0.34) - (isRun ? 0.18 : 0);
        rArmX = ph * (isRun ? 0.72 : 0.34) - (isRun ? 0.18 : 0);
        lArmZ = -0.26 - (isRun ? 0.1 : 0.02);
        rArmZ = 0.26 + (isRun ? 0.1 : 0.02);
        lElbX = -0.36 - Math.max(0, opp) * (isRun ? 0.62 : 0.25);
        rElbX = -0.36 - Math.max(0, ph) * (isRun ? 0.62 : 0.25);
        lWristX = -0.15 - (isRun ? 0.18 : 0);
        rWristX = -0.15 - (isRun ? 0.18 : 0);

        tailSwayZ = ph * (isRun ? 0.26 : 0.14);
        tailLiftX = isRun ? 0.38 : 0.12;
        chestFlare = 1.15 + locoBlend * 0.3;
      } else if (animState === 'attack') {
        actionTimer += dt;

        if (comboStep === 1) {
          // === HIT 1: RIGHT SWEEPING CLEAVE (coiled wind-up -> explosive diagonal rip) ===
          if (actionTimer < 0.24) {
            // Telegraph wind-up: pull right shoulder back (+Y) & raise right claw wide/overhead
            poseLerp = 0.19;
            pY = 1.18;
            spX = -0.08; spY = 0.62; spZ = -0.08;
            rArmX = -2.15; rArmY = -0.35; rArmZ = 0.85; rElbX = -0.78; rWristX = -0.4;
            lArmX = -0.52; lArmZ = -0.42; lElbX = -0.68;
            rLegX = 0.36; lLegX = -0.34; lKneeX = 0.28;
            jX = 0.32;
            chestFlare = 1.75; hornFlare = 1.65;
          } else if (actionTimer < 0.44) {
            // Explosive diagonal slash across the front!
            poseLerp = 0.38;
            if (!hitFired) {
              hitFired = true;
              lungeVel = 5.4;
              hitstopTimer = 0.048;
              cameraShake = 0.16;
              shakeDir.set(-0.9, -0.45);
              slashRightMat.opacity = 1.0;
              slashRight.rotation.set(0.38, -0.55, 0.32);
              arms.right.clawTip.getWorldPosition(_tmpPos);
              spawnBurst(_tmpPos, 26, 2.2, 5.8, 0.4, 2.6, true);
              shockwave.position.set(demon.position.x, 0.03, demon.position.z);
              shockwaveLife = 0.65;
              shockwaveSpeed = 5.2;
            }
            const slashT = (actionTimer - 0.24) / 0.2;
            slashRight.rotation.y = THREE.MathUtils.lerp(-0.65, 0.85, slashT);

            pY = 1.16;
            spX = 0.3; spY = -0.72; spZ = 0.12;
            rArmX = -0.72; rArmY = 0.45; rArmZ = -0.76; rElbX = -0.18; rWristX = 0.22;
            lArmX = 0.38; lArmZ = -0.52; lElbX = -0.46;
            rLegX = -0.36; lLegX = 0.32; rKneeX = 0.3;
            jX = 0.54;
            chestFlare = 2.0; hornFlare = 1.9;
          } else if (actionTimer < 0.72) {
            // Recovery / Combo chain window
            poseLerp = 0.14;
            if (comboQueued && actionTimer > 0.48) {
              startComboHit(2);
            } else {
              pY = 1.21;
              spX = 0.18; spY = -0.32;
              rArmX = -0.25; rArmZ = -0.15; rElbX = -0.35;
              lArmX = 0.12; lArmZ = -0.34;
              jX = 0.2;
            }
          } else {
            triggerState('idle');
          }
        } else if (comboStep === 2) {
          // === HIT 2: LEFT BACKHAND RIP (whip into reverse slash) ===
          if (actionTimer < 0.18) {
            poseLerp = 0.22;
            pY = 1.17;
            spX = 0.02; spY = -0.64; spZ = 0.09;
            lArmX = -1.95; lArmY = 0.35; lArmZ = -0.82; lElbX = -0.86; lWristX = -0.38;
            rArmX = 0.28; rArmZ = 0.5; rElbX = -0.52;
            lLegX = 0.34; rLegX = -0.34; rKneeX = 0.26;
            jX = 0.36;
            chestFlare = 1.85; hornFlare = 1.8;
          } else if (actionTimer < 0.38) {
            poseLerp = 0.4;
            if (!hitFired) {
              hitFired = true;
              lungeVel = 6.1;
              hitstopTimer = 0.052;
              cameraShake = 0.19;
              shakeDir.set(0.95, 0.32);
              slashLeftMat.opacity = 1.0;
              slashLeft.rotation.set(-0.34, Math.PI + 0.65, -0.34);
              arms.left.clawTip.getWorldPosition(_tmpPos);
              spawnBurst(_tmpPos, 30, 2.4, 6.2, 0.6, 2.8, true);
              shockwave.position.set(demon.position.x, 0.03, demon.position.z);
              shockwaveLife = 0.72;
              shockwaveSpeed = 5.6;
            }
            const slashT = (actionTimer - 0.18) / 0.2;
            slashLeft.rotation.y = Math.PI + THREE.MathUtils.lerp(0.65, -0.85, slashT);

            pY = 1.16;
            spX = 0.28; spY = 0.74; spZ = -0.14;
            lArmX = -0.86; lArmY = -0.45; lArmZ = 0.78; lElbX = -0.16; lWristX = 0.24;
            rArmX = 0.44; rArmZ = 0.58; rElbX = -0.42;
            lLegX = -0.4; rLegX = 0.3; lKneeX = 0.34;
            jX = 0.6;
            chestFlare = 2.1; hornFlare = 2.0;
          } else if (actionTimer < 0.66) {
            poseLerp = 0.14;
            if (comboQueued && actionTimer > 0.42) {
              startComboHit(3);
            } else {
              pY = 1.21;
              spX = 0.16; spY = 0.28;
              lArmX = -0.22; lArmZ = 0.12; lElbX = -0.36;
              jX = 0.22;
            }
          } else {
            triggerState('idle');
          }
        } else {
          // === HIT 3 (COMBO FINISHER): SAVAGE DUAL CROSS-REND ===
          if (actionTimer < 0.3) {
            // Pull both arms high & wide while rearing back in blood-frenzy
            poseLerp = 0.2;
            pY = 1.26;
            spX = -0.2; spY = 0; spZ = 0;
            lArmX = -2.35; rArmX = -2.35;
            lArmZ = -0.92; rArmZ = 0.92;
            lElbX = -0.68; rElbX = -0.68;
            lLegX = -0.22; rLegX = 0.26;
            jX = 0.62;
            headPitchOff = -0.18;
            chestFlare = 2.4; hornFlare = 2.4;
            eyeMat.color.setHex(0xffe066);
          } else if (actionTimer < 0.54) {
            // Explosive forward dual X-rip!
            poseLerp = 0.42;
            if (!hitFired) {
              hitFired = true;
              lungeVel = 8.4;
              hitstopTimer = 0.085;
              cameraShake = 0.32;
              shakeDir.set(0, -1.0);
              flashTimer = 0.16;
              slashRightMat.opacity = 1.0;
              slashLeftMat.opacity = 1.0;
              slashFinisherMat.opacity = 1.0;
              slashRight.rotation.set(0.45, 0.2, 0.52);
              slashLeft.rotation.set(0.45, Math.PI - 0.2, -0.52);
              arms.right.clawTip.getWorldPosition(_tmpPos);
              spawnBurst(_tmpPos, 28, 3.0, 7.6, 0.8, 3.4, true);
              arms.left.clawTip.getWorldPosition(_tmpPos);
              spawnBurst(_tmpPos, 28, 3.0, 7.6, 0.8, 3.4, true);
              shockwave.position.set(demon.position.x, 0.03, demon.position.z);
              shockwave2.position.set(demon.position.x, 0.045, demon.position.z);
              shockwaveLife = 1.0;
              shockwaveSpeed = 7.8;
              shockwave2Life = 0.95;
            }
            const slashT = (actionTimer - 0.3) / 0.24;
            slashFinisher.scale.setScalar(0.95 + slashT * 0.55);

            pY = 1.1;
            spX = 0.42; spY = 0; spZ = 0;
            lArmX = -0.55; rArmX = -0.55;
            lArmZ = 0.72; rArmZ = -0.72;
            lElbX = -0.22; rElbX = -0.22;
            lLegX = -0.45; rLegX = 0.35; lKneeX = 0.42;
            jX = 0.68;
            chestFlare = 2.6; hornFlare = 2.6;
          } else if (actionTimer < 0.96) {
            // Heavy boss recovery stance
            poseLerp = 0.1;
            pY = 1.18;
            spX = 0.24; spY = 0;
            lArmX = -0.18; rArmX = -0.18;
            lArmZ = -0.42; rArmZ = 0.42;
            lElbX = -0.48; rElbX = -0.48;
            jX = 0.26;
            eyeMat.color.setHex(0xffc447);
          } else {
            triggerState('idle');
          }
        }
      } else if (animState === 'slam') {
        // === HEAVY OVERHEAD GROUND SLAM [E] ===
        actionTimer += dt;
        if (actionTimer < 0.42) {
          // Rise/leap overhead wind-up
          const u = actionTimer / 0.42;
          const ease = u * u * (3 - 2 * u);
          poseLerp = 0.22;
          pY = 1.24 + ease * 0.46;
          spX = -0.26 * ease;
          lArmX = -2.62; rArmX = -2.62;
          lArmZ = -0.28; rArmZ = 0.28;
          lElbX = -0.35; rElbX = -0.35;
          lLegX = -0.38 * ease; rLegX = 0.26 * ease;
          lKneeX = 0.6 * ease; rKneeX = 0.32 * ease;
          jX = 0.64;
          headPitchOff = -0.22;
          chestFlare = 2.6; hornFlare = 2.8;
          eyeMat.color.setHex(0xffe066);
        } else if (actionTimer < 0.62) {
          // Brutal crash straight down!
          poseLerp = 0.46;
          pY = 1.0;
          spX = 0.56;
          lArmX = -1.05; rArmX = -1.05;
          lArmZ = -0.18; rArmZ = 0.18;
          lElbX = -0.18; rElbX = -0.18;
          lLegX = -0.48; rLegX = 0.42;
          lKneeX = 0.55; rKneeX = 0.25;
          jX = 0.7;

          if (!slamImpactFired && actionTimer >= 0.47) {
            slamImpactFired = true;
            lungeVel = 4.6;
            hitstopTimer = 0.11;
            cameraShake = 0.42;
            shakeDir.set(0, -1.2);
            flashTimer = 0.22;
            _tmpPos.set(
              demon.position.x + Math.sin(demon.rotation.y) * 0.85,
              0.08,
              demon.position.z + Math.cos(demon.rotation.y) * 0.85
            );
            shockwave.position.set(_tmpPos.x, 0.03, _tmpPos.z);
            shockwave2.position.set(_tmpPos.x, 0.045, _tmpPos.z);
            slamGlow.position.set(_tmpPos.x, 0.025, _tmpPos.z);
            shockwaveLife = 1.0;
            shockwaveSpeed = 9.2;
            shockwave2Life = 1.0;
            slamGlowLife = 1.0;
            spawnBurst(_tmpPos, 56, 2.8, 9.2, 1.8, 5.2, true);
            spawnBurst(_tmpPos, 28, 1.2, 4.5, 2.2, 4.8, false);
          }
          chestFlare = 3.0; hornFlare = 3.0;
        } else if (actionTimer < 1.18) {
          // Hold cracked-ground pose then slowly haul back upright
          poseLerp = 0.11;
          const rec = (actionTimer - 0.62) / 0.56;
          pY = THREE.MathUtils.lerp(1.02, 1.24, rec);
          spX = THREE.MathUtils.lerp(0.46, 0.08, rec);
          lArmX = THREE.MathUtils.lerp(-0.95, 0.04, rec);
          rArmX = THREE.MathUtils.lerp(-0.95, 0.04, rec);
          lElbX = -0.3; rElbX = -0.3;
          lLegX = THREE.MathUtils.lerp(-0.4, 0, rec);
          rLegX = THREE.MathUtils.lerp(0.32, 0, rec);
          lKneeX = THREE.MathUtils.lerp(0.45, 0, rec);
          jX = 0.34;
          eyeMat.color.setHex(0xffc447);
        } else {
          triggerState('idle');
        }
      } else if (animState === 'roar') {
        actionTimer += dt;
        if (actionTimer < 1.85) {
          spX = -0.18; jX = 0.7;
          lArmX = -0.48; rArmX = -0.48;
          lArmZ = -0.78; rArmZ = 0.78;
          lElbX = -0.58; rElbX = -0.58;
          headPitchOff = -0.16;
          chestFlare = 2.1; hornFlare = 2.1;

          mouthOrigin.getWorldPosition(_wOrigin);
          mouthOrigin.getWorldDirection(_wDir);
          fireParticles.material.opacity = 0.94;
          fireLight.intensity = 5.4 + Math.sin(t * 36) * 1.4;
          eyeMat.color.setHex(0xffe066);
          eyeGlowSprites.forEach((s) => s.material.color.setHex(0xff3c0a));

          const fa = fireParticles.geometry.attributes.position.array;
          for (let i = 0; i < fireCount; i++) {
            const fp = fState[i];
            fp.age += dt;
            if (fp.age >= fp.life) {
              fp.age = 0;
              fp.pos.copy(_wOrigin);
              fp.vel.copy(_wDir).multiplyScalar(6.5 + Math.random() * 4.5);
              fp.vel.x += (Math.random() - 0.5) * 1.3;
              fp.vel.y += (Math.random() - 0.5) * 1.1;
            }
            fp.pos.addScaledVector(fp.vel, dt);
            fa[i * 3] = fp.pos.x; fa[i * 3 + 1] = fp.pos.y; fa[i * 3 + 2] = fp.pos.z;
          }
          fireParticles.geometry.attributes.position.needsUpdate = true;
        } else {
          triggerState('idle');
        }
      } else if (animState === 'lightning') {
        // === DOMAIN EXPANSION: 100 SKULLS OF BLOOD (Surface GI + Swarm) ===
        actionTimer += dt;
        const duration = 3.8;
        const fadeIn = Math.min(1, actionTimer / 0.55);
        const fadeOut = actionTimer > duration - 0.8 ? Math.max(0, (duration - actionTimer) / 0.8) : 1;
        const intensity = fadeIn * fadeOut;

        // Menacing levitating ritual pose while commanding the Cutting Altar & swarm
        poseLerp = 0.14;
        pY = 1.24 + intensity * 0.42 + Math.sin(t * 4.5) * 0.04 * intensity;
        spX = -0.18 * intensity;
        lArmX = -1.15 * intensity; rArmX = -1.15 * intensity;
        lArmZ = -0.95 * intensity; rArmZ = 0.95 * intensity;
        lElbX = -0.42; rElbX = -0.42;
        jX = 0.58 * intensity;
        headPitchOff = -0.14 * intensity;
        chestFlare = 1.4 + intensity * 2.4;
        hornFlare = 1.3 + intensity * 2.6;

        cuttingAltar.update(t, actionTimer, duration, intensity, demon.position, demon.rotation.y);

        // Global Illumination crimson bounce lighting & barrier dome
        domainGroup.position.set(demon.position.x, 0, demon.position.z);
        domainDomeMat.opacity = intensity * 0.62;
        domainRingMat.opacity = intensity * 0.88;
        domainRing1.rotation.z = t * 0.75;
        domainRing2.rotation.z = -t * 0.52;
        domainRing2.rotation.y = t * 0.25;
        boltLight.color.setHex(0xff1818);
        boltLight.intensity = intensity * (6.2 + Math.sin(t * 14) * 1.6);
        giLightLeft.intensity = intensity * 4.8;
        giLightRight.intensity = intensity * 4.8;
        skullEyeGlowMat.opacity = intensity * 0.95;
        eyeMat.color.setHex(0xff3818);
        eyeGlowSprites.forEach((s) => s.material.color.setHex(0xff1c12));

        // Update all 100 instanced high-poly Blood Skulls orbiting & converging
        for (let i = 0; i < skullCount; i++) {
          const sd = skullData[i];
          const curAngle = sd.angle + actionTimer * sd.speed;
          const r = sd.radius * (0.45 + 0.55 * fadeIn);
          const x = Math.cos(curAngle) * r;
          const z = Math.sin(curAngle) * r;
          const y = sd.height * fadeIn + Math.sin(t * sd.bobSpeed + sd.bobPhase) * 0.28;

          // Update cranium transform first so horns lock onto it accurately
          _dummy.position.set(x, y, z);
          _dummy.lookAt(0, y, 0);
          _dummy.scale.setScalar(sd.scale * intensity);
          _dummy.updateMatrix();
          skullMesh.setMatrixAt(i, _dummy.matrix);

          // Sculpted open U-shaped jaw offset beneath cranium
          _jawDummy.position.set(x, y - 0.145 * sd.scale * intensity, z);
          _jawDummy.lookAt(0, y - 0.145 * sd.scale * intensity, 0);
          _jawDummy.translateZ(0.03 * sd.scale * intensity);
          _jawDummy.scale.setScalar(sd.scale * intensity);
          _jawDummy.updateMatrix();
          jawMesh.setMatrixAt(i, _jawDummy.matrix);

          // Curling ribbed horns locked directly to cranium transform
          hornLMesh.setMatrixAt(i, _dummy.matrix);
          hornRMesh.setMatrixAt(i, _dummy.matrix);

          // Glowing eye sockets nestled inside the sculpted deep sockets
          _eyeLDummy.position.set(x, y + 0.015 * sd.scale * intensity, z);
          _eyeLDummy.lookAt(0, y, 0);
          _eyeLDummy.translateX(-0.068 * sd.scale * intensity);
          _eyeLDummy.translateZ(0.115 * sd.scale * intensity);
          _eyeLDummy.scale.setScalar(sd.scale * intensity);
          _eyeLDummy.updateMatrix();
          eyeLMesh.setMatrixAt(i, _eyeLDummy.matrix);

          _eyeRDummy.position.set(x, y + 0.015 * sd.scale * intensity, z);
          _eyeRDummy.lookAt(0, y, 0);
          _eyeRDummy.translateX(0.068 * sd.scale * intensity);
          _eyeRDummy.translateZ(0.115 * sd.scale * intensity);
          _eyeRDummy.scale.setScalar(sd.scale * intensity);
          _eyeRDummy.updateMatrix();
          eyeRMesh.setMatrixAt(i, _eyeRDummy.matrix);
        }
        skullMesh.instanceMatrix.needsUpdate = true;
        jawMesh.instanceMatrix.needsUpdate = true;
        hornLMesh.instanceMatrix.needsUpdate = true;
        hornRMesh.instanceMatrix.needsUpdate = true;
        eyeLMesh.instanceMatrix.needsUpdate = true;
        eyeRMesh.instanceMatrix.needsUpdate = true;

        if (actionTimer >= duration) {
          triggerState('idle');
        }
      }

      if (animState !== 'roar') {
        fireParticles.material.opacity *= 0.82;
        fireLight.intensity = 2.0 + Math.sin(t * 9) * 0.45 + Math.cos(t * 17) * 0.22 + (slamGlowLife > 0 ? slamGlowLife * 4.5 : 0);
      }

      // Dynamic pulsing demonic emissives
      torsoMat.emissiveIntensity = 1.05 * chestFlare;
      hornMat.emissiveIntensity = 1.0 * hornFlare;
      faceLight.intensity = (0.75 + breathPulse * 0.35) * (animState === 'roar' || animState === 'slam' ? 2.0 : 1.0);
      runeGlowMat.color.setHex(animState === 'lightning' ? 0x7dd3fc : 0xff3b12);
      floorMat.emissiveIntensity = 1.25 + (slamGlowLife > 0 ? slamGlowLife * 1.4 : 0);

      // Apply smooth interpolated rig poses
      pelvis.position.y = THREE.MathUtils.lerp(pelvis.position.y, pY, poseLerp);
      spine.rotation.x = THREE.MathUtils.lerp(spine.rotation.x, spX, poseLerp);
      spine.rotation.y = THREE.MathUtils.lerp(spine.rotation.y, spY, poseLerp);
      spine.rotation.z = THREE.MathUtils.lerp(spine.rotation.z, spZ, poseLerp);
      jawPivot.rotation.x = THREE.MathUtils.lerp(jawPivot.rotation.x, jX, Math.min(1, poseLerp + 0.04));

      // Scale contact shadow naturally as demon leaps/crouches
      const heightRatio = Math.max(0.75, pelvis.position.y / 1.24);
      contactShadow.scale.setScalar(1 / (0.65 + 0.35 * heightRatio));

      // Stretch wet crimson saliva / gore strands dynamically as the jaw opens & snarls
      const strandLen = Math.max(0.015, jawPivot.rotation.x * 0.19);
      goreStrands.forEach((str, idx) => {
        str.scale.y = strandLen * (idx % 2 === 0 ? 1.0 : 0.85);
        str.rotation.x = -jawPivot.rotation.x * 0.6;
      });

      arms.left.shoulder.rotation.x = THREE.MathUtils.lerp(arms.left.shoulder.rotation.x, lArmX, poseLerp);
      arms.right.shoulder.rotation.x = THREE.MathUtils.lerp(arms.right.shoulder.rotation.x, rArmX, poseLerp);
      arms.left.shoulder.rotation.y = THREE.MathUtils.lerp(arms.left.shoulder.rotation.y, lArmY, poseLerp);
      arms.right.shoulder.rotation.y = THREE.MathUtils.lerp(arms.right.shoulder.rotation.y, rArmY, poseLerp);
      arms.left.shoulder.rotation.z = THREE.MathUtils.lerp(arms.left.shoulder.rotation.z, lArmZ, poseLerp);
      arms.right.shoulder.rotation.z = THREE.MathUtils.lerp(arms.right.shoulder.rotation.z, rArmZ, poseLerp);
      arms.left.elbow.rotation.x = THREE.MathUtils.lerp(arms.left.elbow.rotation.x, lElbX, poseLerp);
      arms.right.elbow.rotation.x = THREE.MathUtils.lerp(arms.right.elbow.rotation.x, rElbX, poseLerp);
      arms.left.wrist.rotation.x = THREE.MathUtils.lerp(arms.left.wrist.rotation.x, lWristX, poseLerp);
      arms.right.wrist.rotation.x = THREE.MathUtils.lerp(arms.right.wrist.rotation.x, rWristX, poseLerp);

      legs.left.hip.rotation.x = THREE.MathUtils.lerp(legs.left.hip.rotation.x, lLegX, poseLerp);
      legs.right.hip.rotation.x = THREE.MathUtils.lerp(legs.right.hip.rotation.x, rLegX, poseLerp);
      legs.left.knee.rotation.x = THREE.MathUtils.lerp(legs.left.knee.rotation.x, lKneeX, poseLerp);
      legs.right.knee.rotation.x = THREE.MathUtils.lerp(legs.right.knee.rotation.x, rKneeX, poseLerp);
      legs.left.hock.rotation.x = THREE.MathUtils.lerp(legs.left.hock.rotation.x, lHockX, poseLerp);
      legs.right.hock.rotation.x = THREE.MathUtils.lerp(legs.right.hock.rotation.x, rHockX, poseLerp);

      tailPivot.rotation.z = THREE.MathUtils.lerp(tailPivot.rotation.z, tailSwayZ, 0.14);
      tailPivot.rotation.x = THREE.MathUtils.lerp(tailPivot.rotation.x, tailLiftX, 0.14);

      // Live Skeleton Head Tracking toward mouse cursor + sudden horror twitch
      const targetHeadYaw = THREE.MathUtils.clamp(mouseNDC.x * 0.42, -0.45, 0.45) + twitchYaw;
      const targetHeadPitch = THREE.MathUtils.clamp(-mouseNDC.y * 0.22, -0.25, 0.25) + twitchPitch + headPitchOff;
      headGroup.rotation.y = THREE.MathUtils.lerp(headGroup.rotation.y, targetHeadYaw + Math.sin(t * 0.6) * 0.035, 0.12);
      headGroup.rotation.x = THREE.MathUtils.lerp(headGroup.rotation.x, targetHeadPitch, 0.12);

      // Shockwaves & Ground Slam molten crater flare
      if (shockwaveLife > 0) {
        shockwaveLife = Math.max(0, shockwaveLife - rawDt * 1.9);
        const s = 1 + (1 - shockwaveLife) * shockwaveSpeed;
        shockwave.scale.set(s, s, 1);
        shockwave.material.opacity = shockwaveLife * 0.78;
      } else {
        shockwave.material.opacity = 0;
      }

      if (shockwave2Life > 0) {
        shockwave2Life = Math.max(0, shockwave2Life - rawDt * 2.25);
        const s2 = 0.8 + (1 - shockwave2Life) * 6.2;
        shockwave2.scale.set(s2, s2, 1);
        shockwave2.material.opacity = shockwave2Life * 0.72;
      } else {
        shockwave2.material.opacity = 0;
      }

      if (slamGlowLife > 0) {
        slamGlowLife = Math.max(0, slamGlowLife - rawDt * 1.15);
        slamGlow.material.opacity = slamGlowLife * 0.9;
        slamGlow.scale.setScalar(1.0 + (1 - slamGlowLife) * 0.45);
      } else {
        slamGlow.material.opacity = 0;
      }

      // Update pooled impact sparks / blood-ash bursts with gravity
      const ba = bGeo.attributes.position.array;
      for (let i = 0; i < burstCount; i++) {
        const bp = bState[i];
        if (bp.age < bp.life) {
          bp.age += rawDt;
          bp.vel.y -= 9.2 * rawDt;
          bp.pos.addScaledVector(bp.vel, rawDt);
          if (bp.pos.y < 0.03) {
            bp.pos.y = 0.03;
            bp.vel.y *= -0.35;
            bp.vel.x *= 0.65;
            bp.vel.z *= 0.65;
          }
          ba[i * 3] = bp.pos.x;
          ba[i * 3 + 1] = bp.pos.y;
          ba[i * 3 + 2] = bp.pos.z;
        } else {
          ba[i * 3 + 1] = -100;
        }
      }
      bGeo.attributes.position.needsUpdate = true;

      // Drifting low blood-mist around the ritual floor
      mistGroup.children.forEach((m) => { m.rotation.z += m.userData.speed * rawDt; });

      // Soft rising embers
      const ea = embers.geometry.attributes.position.array;
      for (let i = 1; i < ea.length; i += 3) {
        ea[i] += rawDt * 0.6;
        if (ea[i] > 5.2) ea[i] = 0.06;
      }
      embers.geometry.attributes.position.needsUpdate = true;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      if (dom.parentNode) dom.parentNode.removeChild(dom);
      renderer.dispose();
      if (typeof renderer.forceContextLoss === "function") renderer.forceContextLoss();
    };
  }, []);

  return (
    <div className="relative w-full h-screen overflow-hidden select-none text-amber-50 bg-[#0d060c]">
      <div
        ref={mountRef}
        className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
        style={{
          filter: flashBoost ? 'contrast(1.18) saturate(1.24) brightness(1.07)' : 'none',
          transition: 'filter 120ms ease-out'
        }}
      />

      {/* Atmospheric Blood-Shadow Vignette */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          background: 'radial-gradient(circle at 50% 48%, rgba(0,0,0,0) 52%, rgba(24,2,8,0.62) 100%)',
          boxShadow: flashBoost ? 'inset 0 0 85px rgba(255,68,24,0.42)' : 'none'
        }}
      />

      {/* Compact Title & Live Action State Card */}
      <div className="fixed top-4 left-4 px-4 py-2.5 rounded-xl bg-black/82 border border-red-500/35 shadow-[0_0_20px_rgba(220,38,38,0.22)]">
        <div className="text-xs font-bold tracking-widest text-red-300 uppercase">Arch-Goat Demon</div>
        <div className="text-[10px] text-amber-200/90 mt-0.5 font-medium">State: {actionLabel}</div>
        <div className="text-[9px] text-stone-400 mt-0.5 hidden sm:block">WASD Move • Shift Run • Space Combo • E Slam • R Roar • L Domain</div>
      </div>

      {/* Bottom Glass HUD */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 w-[96%] max-w-5xl flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-3 py-2 rounded-2xl bg-black/82 border border-white/10 shadow-2xl">
        {[
          { id: 'threeQuarter', label: '3/4 Hero' },
          { id: 'front', label: 'Front' },
          { id: 'side', label: 'Side' },
          { id: 'closeUp', label: 'Close-Up' }
        ].map((cam) => (
          <button
            key={cam.id}
            onClick={() => controlsRef.current.setPreset(cam.id)}
            className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase transition ${
              cameraView === cam.id
                ? 'bg-orange-600/35 text-orange-200 border border-orange-400/60'
                : 'text-stone-300 hover:text-orange-200 border border-transparent'
            }`}
          >
            {cam.label}
          </button>
        ))}

        <div className="hidden sm:block w-px h-5 bg-white/10 mx-0.5" />

        <button
          onClick={() => controlsRef.current.triggerState('idle')}
          className={`px-2.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-semibold border transition ${
            activeMode === 'idle' ? 'bg-white/20 border-white/30 text-white' : 'bg-white/5 border-transparent hover:bg-white/15'
          }`}
        >
          Idle
        </button>
        <button
          onClick={() => controlsRef.current.triggerState('walk')}
          className={`px-2.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-semibold border transition ${
            activeMode === 'walk' ? 'bg-white/20 border-white/30 text-white' : 'bg-white/5 border-transparent hover:bg-white/15'
          }`}
        >
          Walk
        </button>
        <button
          onClick={() => controlsRef.current.triggerState('run')}
          className={`px-2.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-semibold border transition ${
            activeMode === 'run' ? 'bg-white/20 border-white/30 text-white' : 'bg-white/5 border-transparent hover:bg-white/15'
          }`}
        >
          Run
        </button>
        <button
          onClick={() => controlsRef.current.triggerState('attack')}
          className="px-3 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-bold uppercase bg-gradient-to-r from-stone-800 to-orange-900 hover:from-red-900 hover:to-orange-700 border border-orange-500/45 active:scale-95 transition"
        >
          Combo [Space]
        </button>
        <button
          onClick={() => controlsRef.current.triggerState('slam')}
          className="px-3 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-bold uppercase bg-gradient-to-r from-amber-950 to-red-800 hover:from-amber-800 hover:to-red-600 border border-amber-400/45 active:scale-95 transition"
        >
          Slam [E]
        </button>
        <button
          onClick={() => controlsRef.current.triggerState('roar')}
          className="px-3 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-bold uppercase bg-gradient-to-r from-red-900 to-orange-700 hover:from-red-700 hover:to-orange-500 active:scale-95 transition"
        >
          Roar [R]
        </button>
        <button
          onClick={() => controlsRef.current.triggerState('lightning')}
          className="px-3 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-bold uppercase bg-gradient-to-r from-rose-950 via-red-800 to-red-600 hover:from-red-800 hover:to-orange-600 border border-red-400/50 shadow-[0_0_16px_rgba(220,38,38,0.4)] active:scale-95 transition"
        >
          Domain [L]
        </button>
        <button
          onClick={() => controlsRef.current.toggleTurntable()}
          className={`px-2.5 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-semibold border transition ${
            turntable ? 'bg-amber-500/25 border-amber-400/50 text-amber-200' : 'bg-white/5 border-transparent text-stone-300'
          }`}
        >
          Spin: {turntable ? 'ON' : 'OFF'}
        </button>
      </div>
    </div>
  );
}