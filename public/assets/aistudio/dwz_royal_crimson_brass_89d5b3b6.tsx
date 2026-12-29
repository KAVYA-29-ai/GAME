import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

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
 * Royal Crimson / Oxblood forged armor plating (#3f0e18 / #521422) with micro-scratches,
 * subtle brassy edge wear, and hammered pitting.
 */
function createCrimsonArmorMaps(anisotropy = 8) {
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

  // Deep oxblood/burgundy base plating
  const baseGrad = aCtx.createLinearGradient(0, 0, size, size);
  baseGrad.addColorStop(0, '#4a121f');
  baseGrad.addColorStop(0.5, '#3b0c16');
  baseGrad.addColorStop(1, '#2b070f');
  aCtx.fillStyle = baseGrad;
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#585858';
  rCtx.fillRect(0, 0, size, size);

  // Subtle hammered pitting
  for (let i = 0; i < 320; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const rad = 2 + Math.random() * 8;
    const g = bCtx.createRadialGradient(x, y, 0.5, x, y, rad);
    g.addColorStop(0, 'rgba(42,42,42,0.45)');
    g.addColorStop(1, 'rgba(128,128,128,0)');
    bCtx.fillStyle = g;
    bCtx.beginPath();
    bCtx.arc(x, y, rad, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Micro-scratches with soft warm-ivory & deep wine highlights
  for (let i = 0; i < 520; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 8 + Math.random() * 44;
    const ang = Math.random() * Math.PI * 2;
    aCtx.strokeStyle = Math.random() > 0.38 ? 'rgba(235, 198, 170, 0.16)' : 'rgba(20, 4, 8, 0.42)';
    aCtx.lineWidth = 0.7 + Math.random() * 1.2;
    aCtx.beginPath();
    aCtx.moveTo(x, y);
    aCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    aCtx.stroke();

    bCtx.strokeStyle = 'rgba(30,30,30,0.48)';
    bCtx.lineWidth = 1.1;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    bCtx.stroke();

    rCtx.strokeStyle = 'rgba(205,205,205,0.4)';
    rCtx.lineWidth = 1.1;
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
 * Soft Champagne Gold & Brushed Brass (#c2a05e / #f0dca4 / #d6b672) PBR maps.
 */
function createChampagneBrassMaps(anisotropy = 8) {
  const size = 256;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  [albedo, bump, rough].forEach((c) => {
    c.width = c.height = size;
  });
  const aCtx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');
  const rCtx = rough.getContext('2d');

  const g = aCtx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, '#c2a05e');
  g.addColorStop(0.5, '#f2e0ac');
  g.addColorStop(1, '#d4b36f');
  aCtx.fillStyle = g;
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#4e4e4e';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 280; i++) {
    const y = Math.random() * size;
    aCtx.strokeStyle = Math.random() > 0.5 ? 'rgba(255,250,230,0.26)' : 'rgba(138,108,52,0.2)';
    aCtx.lineWidth = 0.8 + Math.random() * 1.1;
    aCtx.beginPath();
    aCtx.moveTo(0, y);
    aCtx.lineTo(size, y + (Math.random() - 0.5) * 6);
    aCtx.stroke();

    bCtx.strokeStyle = Math.random() > 0.5 ? 'rgba(165,165,165,0.28)' : 'rgba(85,85,85,0.28)';
    bCtx.beginPath();
    bCtx.moveTo(0, y);
    bCtx.lineTo(size, y);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(albedo);
  const bumpMap = new THREE.CanvasTexture(bump);
  const roughnessMap = new THREE.CanvasTexture(rough);
  const normalMap = heightToNormalMap(bump, 1.6);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap, roughnessMap, normalMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
  });
  return { map, bumpMap, roughnessMap, normalMap };
}

/**
 * Ivory woven cloth tabard PBR maps (#f2eadb / #dfd4be) with oxblood trim,
 * champagne-brass embroidered borders, and glowing solar-yellow sun emblem.
 */
function createIvoryTabardMaps(anisotropy = 8) {
  const w = 256;
  const h = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const emissive = document.createElement('canvas');
  [albedo, bump, emissive].forEach((c) => {
    c.width = w;
    c.height = h;
  });
  const aCtx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');
  const eCtx = emissive.getContext('2d');

  // Rich ivory linen gradient
  const cg = aCtx.createLinearGradient(0, 0, 0, h);
  cg.addColorStop(0, '#f4ede0');
  cg.addColorStop(0.55, '#e8decb');
  cg.addColorStop(1, '#cfc2aa');
  aCtx.fillStyle = cg;
  aCtx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  // Fine cloth weave lines
  for (let y = 0; y < h; y += 4) {
    aCtx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(90,72,50,0.08)';
    aCtx.fillRect(0, y, w, 2);
    bCtx.fillStyle = y % 8 === 0 ? 'rgba(180,180,180,0.25)' : 'rgba(70,70,70,0.25)';
    bCtx.fillRect(0, y, w, 2);
  }

  // Oxblood inner piping & champagne brass outer embroidered border
  aCtx.strokeStyle = '#c8a660';
  aCtx.lineWidth = 16;
  aCtx.strokeRect(10, 10, w - 20, h - 20);
  aCtx.strokeStyle = '#4e111e';
  aCtx.lineWidth = 6;
  aCtx.strokeRect(24, 24, w - 48, h - 48);
  aCtx.strokeStyle = '#f2e0ac';
  aCtx.lineWidth = 2.5;
  aCtx.strokeRect(32, 32, w - 64, h - 64);

  const cx = w / 2;
  const cy = h * 0.6;
  const drawSun = (ctx, fill, stroke) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 4;
    for (let i = 0; i < 12; i++) {
      ctx.rotate(Math.PI / 6);
      ctx.beginPath();
      ctx.moveTo(-8, -28);
      ctx.lineTo(0, -68);
      ctx.lineTo(8, -28);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawSun(aCtx, '#d4b068', '#541220');
  drawSun(eCtx, 'rgba(255, 224, 72, 0.35)', 'rgba(255, 210, 60, 0.25)');

  const map = new THREE.CanvasTexture(albedo);
  const bumpMap = new THREE.CanvasTexture(bump);
  const emissiveMap = new THREE.CanvasTexture(emissive);
  const normalMap = heightToNormalMap(bump, 1.5);
  map.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap, emissiveMap, normalMap].forEach((t) => {
    t.anisotropy = anisotropy;
  });
  return { map, bumpMap, emissiveMap, normalMap };
}

/**
 * Burgundy-iron metallic wing feather texture blending into warm ivory & champagne-brass tips.
 */
function createWingFeatherMaps(anisotropy = 8) {
  const w = 128;
  const h = 256;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  [albedo, bump].forEach((c) => {
    c.width = w;
    c.height = h;
  });
  const aCtx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');

  const g = aCtx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.0, '#2e0a12');
  g.addColorStop(0.45, '#591b27');
  g.addColorStop(0.8, '#b8a894');
  g.addColorStop(1.0, '#e8cfa0');
  aCtx.fillStyle = g;
  aCtx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Champagne-brass central shaft
  aCtx.fillStyle = '#f0dca8';
  aCtx.fillRect(w * 0.48, 0, w * 0.04, h);
  bCtx.fillStyle = '#e8e8e8';
  bCtx.fillRect(w * 0.47, 0, w * 0.06, h);

  for (let y = 8; y < h; y += 6) {
    aCtx.strokeStyle = 'rgba(255,244,220,0.18)';
    aCtx.lineWidth = 1.1;
    aCtx.beginPath();
    aCtx.moveTo(w * 0.5, y);
    aCtx.lineTo(0, y + 18);
    aCtx.moveTo(w * 0.5, y);
    aCtx.lineTo(w, y + 18);
    aCtx.stroke();

    bCtx.strokeStyle = 'rgba(195,195,195,0.38)';
    bCtx.beginPath();
    bCtx.moveTo(w * 0.5, y);
    bCtx.lineTo(0, y + 18);
    bCtx.moveTo(w * 0.5, y);
    bCtx.lineTo(w, y + 18);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(albedo);
  const normalMap = heightToNormalMap(bump, 2.0);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, normalMap].forEach((t) => {
    t.anisotropy = anisotropy;
  });
  return { map, normalMap };
}

/**
 * Weathered dark stone/metal floor with beveled Roblox-inspired stud grid texture.
 */
function createStudFloorMaps(anisotropy = 8) {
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

  aCtx.fillStyle = '#332f2c';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#555555';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#b8b8b8';
  rCtx.fillRect(0, 0, size, size);

  const cells = 4;
  const step = size / cells;
  for (let ry = 0; ry < cells; ry++) {
    for (let rx = 0; rx < cells; rx++) {
      const x = rx * step;
      const y = ry * step;
      const pad = 16;
      const sw = step - pad * 2;
      const sh = step - pad * 2;
      const r = 18;

      aCtx.strokeStyle = '#1f1c19';
      aCtx.lineWidth = 4;
      aCtx.strokeRect(x + 2, y + 2, step - 4, step - 4);

      const drawRoundedRect = (ctx, px, py, pw, ph, rad) => {
        ctx.beginPath();
        ctx.moveTo(px + rad, py);
        ctx.lineTo(px + pw - rad, py);
        ctx.quadraticCurveTo(px + pw, py, px + pw, py + rad);
        ctx.lineTo(px + pw, py + ph - rad);
        ctx.quadraticCurveTo(px + pw, py + ph, px + pw - rad, py + ph);
        ctx.lineTo(px + rad, py + ph);
        ctx.quadraticCurveTo(px, py + ph, px, py + ph - rad);
        ctx.lineTo(px, py + rad);
        ctx.quadraticCurveTo(px, py, px + rad, py);
        ctx.closePath();
      };

      const shade = (Math.random() - 0.5) * 10;
      aCtx.fillStyle = `rgb(${68 + shade}, ${62 + shade}, ${57 + shade})`;
      drawRoundedRect(aCtx, x + pad, y + pad, sw, sh, r);
      aCtx.fill();
      aCtx.strokeStyle = 'rgba(255,220,170,0.08)';
      aCtx.lineWidth = 2;
      aCtx.stroke();

      bCtx.fillStyle = '#cfcfcf';
      drawRoundedRect(bCtx, x + pad + 2, y + pad + 2, sw - 4, sh - 4, r);
      bCtx.fill();

      rCtx.fillStyle = '#929292';
      drawRoundedRect(rCtx, x + pad, y + pad, sw, sh, r);
      rCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(albedo);
  const roughnessMap = new THREE.CanvasTexture(rough);
  const normalMap = heightToNormalMap(bump, 2.4);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, roughnessMap, normalMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 6);
    t.anisotropy = anisotropy;
  });
  return { map, roughnessMap, normalMap };
}

/**
 * High-resolution celestial Roman numeral clockface dial texture for Portal, Stasis, and Time Stop.
 */
function createClockDialTex(anisotropy = 8) {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;

  ctx.save();
  ctx.translate(cx, cy);

  [482, 446, 350, 318, 200, 126].forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = idx % 2 === 0 ? 'rgba(255, 224, 130, 0.95)' : 'rgba(240, 186, 72, 0.78)';
    ctx.lineWidth = idx === 0 || idx === 2 ? 10 : 4;
    ctx.shadowColor = '#ffd03a';
    ctx.shadowBlur = idx === 0 ? 18 : 8;
    ctx.stroke();
  });
  ctx.shadowBlur = 0;

  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const isHour = i % 5 === 0;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (isHour ? 408 : 428), Math.sin(a) * (isHour ? 408 : 428));
    ctx.lineTo(Math.cos(a) * 444, Math.sin(a) * 444);
    ctx.strokeStyle = isHour ? '#fff4c8' : 'rgba(242, 208, 122, 0.72)';
    ctx.lineWidth = isHour ? 6 : 2.5;
    ctx.stroke();
  }

  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.font = 'bold 54px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff0b8';
  ctx.shadowColor = '#ffc028';
  ctx.shadowBlur = 14;
  numerals.forEach((num, i) => {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.save();
    ctx.translate(Math.cos(a) * 380, Math.sin(a) * 380);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(num, 0, 0);
    ctx.restore();
  });

  const runes = ['✦', '◈', '⟁', '✧', '◇', '⟡', '✦', '◈', '⟁', '✧', '◇', '⟡'];
  ctx.font = 'bold 34px serif';
  ctx.fillStyle = '#ffe296';
  runes.forEach((rn, i) => {
    const a = (i / 12) * Math.PI * 2 + Math.PI / 12;
    ctx.save();
    ctx.translate(Math.cos(a) * 260, Math.sin(a) * 260);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(rn, 0, 0);
    ctx.restore();
  });
  ctx.shadowBlur = 0;

  ctx.strokeStyle = 'rgba(242, 208, 122, 0.75)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 126, Math.sin(a) * 126);
    ctx.lineTo(Math.cos(a) * 318, Math.sin(a) * 318);
    ctx.stroke();
  }

  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Molten-gold glowing ground crack decal texture for Chrono Rupture impact.
 */
function createCrackDecalTex(anisotropy = 8) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  const bg = ctx.createRadialGradient(256, 256, 12, 256, 256, 232);
  bg.addColorStop(0, 'rgba(255, 224, 95, 0.65)');
  bg.addColorStop(0.32, 'rgba(42, 12, 18, 0.65)');
  bg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 14; i++) {
    let ang = (i / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
    let x = 256;
    let y = 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      ang += (Math.random() - 0.5) * 0.6;
      const step = 28 + Math.random() * 24;
      x += Math.cos(ang) * step;
      y += Math.sin(ang) * step;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(20, 6, 8, 0.92)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 224, 88, 0.98)';
    ctx.lineWidth = 3.6;
    ctx.shadowColor = '#ffd028';
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Procedural metallic gear shape extruded into crisp 3D geometry.
 */
function createGearGeometry(outerR = 1.0, innerR = 0.72, teeth = 16, thickness = 0.08) {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  const toothDepth = outerR * 0.14;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.45;
    const a3 = a0 + step * 0.67;
    if (i === 0) shape.moveTo(Math.cos(a0) * (outerR - toothDepth), Math.sin(a0) * (outerR - toothDepth));
    else shape.lineTo(Math.cos(a0) * (outerR - toothDepth), Math.sin(a0) * (outerR - toothDepth));
    shape.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * (outerR - toothDepth), Math.sin(a3) * (outerR - toothDepth));
  }
  shape.closePath();

  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const g = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: thickness * 0.18,
    bevelSize: outerR * 0.014,
    bevelSegments: 2
  });
  g.center();
  return g;
}

/**
 * Procedural champagne-brass clock-hand arrow mesh for Chrono Rupture reverse volley.
 */
function createClockArrowMesh(mat) {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.78), mat);
  g.add(shaft);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.28, 4), mat);
  head.rotation.x = Math.PI / 2;
  head.position.z = 0.48;
  g.add(head);
  const tailRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.016, 6, 12), mat);
  tailRing.position.z = -0.38;
  g.add(tailRing);
  return g;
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

function createTaperedTubeGeo(curve, tSegs = 22, rSegs = 8, rStart = 0.04, rEnd = 0.006) {
  const g = new THREE.TubeGeometry(curve, tSegs, 1.0, rSegs, false);
  const pos = g.attributes.position;
  const _c = new THREE.Vector3();
  const _p = new THREE.Vector3();
  for (let i = 0; i <= tSegs; i++) {
    const u = i / tSegs;
    curve.getPointAt(u, _c);
    const rad = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(u, 0.85));
    for (let j = 0; j <= rSegs; j++) {
      const idx = i * (rSegs + 1) + j;
      _p.fromBufferAttribute(pos, idx).sub(_c).multiplyScalar(rad).add(_c);
      pos.setXYZ(idx, _p.x, _p.y, _p.z);
    }
  }
  g.computeVertexNormals();
  return g;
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

/**
 * Web Audio procedural sound effect for Time Stop end: crisp glass-shatter + deep bass drop.
 */
function playTimeResumeSFX(audioCtx) {
  if (!audioCtx) return;
  try {
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.55);
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.68);

    const bufSize = Math.floor(audioCtx.sampleRate * 0.28);
    const buf = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (audioCtx.sampleRate * 0.055));
    }
    const noise = audioCtx.createBufferSource();
    noise.buffer = buf;
    const hp = audioCtx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2800, now);
    const nGain = audioCtx.createGain();
    nGain.gain.setValueAtTime(0.28, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    noise.connect(hp);
    hp.connect(nGain);
    nGain.connect(audioCtx.destination);
    noise.start(now);
  } catch {
    // Ignore autoplay restrictions gracefully
  }
}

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
`;

export default function App() {
  const mountRef = useRef(null);
  const audioCtxRef = useRef(null);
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

    const unlockAudio = () => {
      if (!audioCtxRef.current && typeof window !== 'undefined') {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (AudioCtor) audioCtxRef.current = new AudioCtor();
      }
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
    };

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const baseBgColor = new THREE.Color(0x181310);
    const freezeBgColor = new THREE.Color(0x0d1522);
    scene.background = baseBgColor.clone();
    scene.fog = new THREE.FogExp2(0x1d1612, 0.032);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0.35, 2.25, 6.2);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch (err) {
      console.error('WebGL initialization failed:', err);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.36; // Boosted exposure so crimson & brass pop crisply
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const anisotropy = renderer.capabilities.getMaxAnisotropy();
    const crimsonMaps = createCrimsonArmorMaps(anisotropy);
    const brassMaps = createChampagneBrassMaps(anisotropy);
    const ivoryTabardMaps = createIvoryTabardMaps(anisotropy);
    const featherMaps = createWingFeatherMaps(anisotropy);
    const studFloorMaps = createStudFloorMaps(anisotropy);
    const clockDialTex = createClockDialTex(anisotropy);
    const crackDecalTex = createCrackDecalTex(anisotropy);

    // === ROYAL CRIMSON & BRASS PBR MATERIALS ===
    const crimsonArmorMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: crimsonMaps.map,
      normalMap: crimsonMaps.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      bumpMap: crimsonMaps.bumpMap,
      bumpScale: 0.022,
      roughnessMap: crimsonMaps.roughnessMap,
      roughness: 0.34,
      metalness: 0.72,
      clearcoat: 0.42,
      clearcoatRoughness: 0.26,
      emissive: new THREE.Color(0x1f050b),
      emissiveIntensity: 0.38
    });

    const brassTrimMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: brassMaps.map,
      normalMap: brassMaps.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: brassMaps.roughnessMap,
      roughness: 0.26,
      metalness: 0.88,
      clearcoat: 0.48,
      clearcoatRoughness: 0.2
    });

    const leatherBeltMat = new THREE.MeshStandardMaterial({
      color: 0x3b1818,
      roughness: 0.72,
      metalness: 0.1
    });

    const ivoryTabardMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: ivoryTabardMaps.map,
      normalMap: ivoryTabardMaps.normalMap,
      emissive: new THREE.Color(0xffe066),
      emissiveMap: ivoryTabardMaps.emissiveMap,
      emissiveIntensity: 0.55,
      roughness: 0.86,
      metalness: 0.04,
      sheen: 0.7,
      sheenColor: new THREE.Color(0xfff4d8),
      sheenRoughness: 0.55,
      side: THREE.DoubleSide
    });

    const wingFeatherMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: featherMaps.map,
      normalMap: featherMaps.normalMap,
      roughness: 0.28,
      metalness: 0.76,
      clearcoat: 0.5,
      clearcoatRoughness: 0.24,
      side: THREE.DoubleSide
    });

    // Bright solar yellow core & eye accents for high contrast against oxblood & ivory
    const solarCoreMat = new THREE.MeshPhysicalMaterial({
      color: 0xffe44d,
      emissive: new THREE.Color(0xffca1a),
      emissiveIntensity: 2.35,
      roughness: 0.1,
      metalness: 0.1,
      clearcoat: 1.0
    });

    const solarEyeMat = new THREE.MeshBasicMaterial({ color: 0xffe85a });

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

    const glassShardMat = new THREE.MeshPhysicalMaterial({
      color: 0xfff4d4,
      emissive: new THREE.Color(0x7c94b8),
      emissiveIntensity: 0.35,
      roughness: 0.08,
      metalness: 0.15,
      transparent: true,
      opacity: 0.72,
      clearcoat: 1.0,
      side: THREE.DoubleSide
    });

    const allMaterials = [
      crimsonArmorMat,
      brassTrimMat,
      leatherBeltMat,
      ivoryTabardMat,
      wingFeatherMat,
      solarCoreMat,
      floorMat,
      pillarMat
    ];

    // === GLOBAL ILLUMINATION, BOOSTED EXPOSURE & CHARACTER FRONT-FILL LIGHT ===
    const hemiLight = new THREE.HemisphereLight(0xffe6c4, 0x2b181c, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff0d4, 2.35);
    keyLight.position.set(4.5, 7.6, 5.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -7;
    keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -7;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xf6dfa8, 1.85);
    rimLight.position.set(-4.5, 4.8, -5.0);
    scene.add(rimLight);

    // Dedicated front-fill light following DWZ so oxblood plates & ivory cloth always read cleanly
    const charFillLight = new THREE.PointLight(0xfff2d6, 2.6, 9, 1.5);
    charFillLight.position.set(0.5, 2.1, 2.8);
    scene.add(charFillLight);

    const corePointLight = new THREE.PointLight(0xffd22e, 3.4, 8, 1.6);
    scene.add(corePointLight);

    const fxPointLight = new THREE.PointLight(0xffd240, 0, 16, 1.5);
    scene.add(fxPointLight);

    // === ARENA FLOOR (BEVELED ROBLOX-INSPIRED STUD GRID) & PILLARS ===
    const floor = new THREE.Mesh(new THREE.CircleGeometry(15, 64), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    [[-5.2, -4.4], [5.2, -4.4], [-6.6, -0.8], [6.6, -0.8]].forEach(([px, pz]) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.05, 5.2, 1.05), pillarMat);
      p.position.set(px, 2.6, pz);
      p.castShadow = true;
      p.receiveShadow = true;
      scene.add(p);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.18, 1.22), brassTrimMat);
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

    // === DWZ — SOVEREIGN OF TIME (ROYAL CRIMSON & BRASS) ===
    const dwz = new THREE.Group();
    dwz.name = 'dwz';
    scene.add(dwz);

    const createLeg = (side) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.25, 0.82, 0);

      const thigh = createBeveledBlock(0.36, 0.44, 0.36, 0.032, crimsonArmorMat);
      thigh.position.set(0, -0.2, 0);
      leg.add(thigh);

      const knee = createBeveledBlock(0.28, 0.19, 0.1, 0.02, crimsonArmorMat);
      knee.position.set(0, -0.37, 0.18);
      leg.add(knee);

      const kTrim = createBeveledBlock(0.3, 0.036, 0.11, 0.008, brassTrimMat);
      kTrim.position.set(0, 0.08, 0);
      knee.add(kTrim);

      const kStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 0), brassTrimMat);
      kStar.scale.set(1, 1, 0.4);
      kStar.position.set(0, 0, 0.058);
      knee.add(kStar);

      const shin = createBeveledBlock(0.34, 0.36, 0.34, 0.028, crimsonArmorMat);
      shin.position.set(0, -0.54, 0);
      leg.add(shin);

      const boot = createBeveledBlock(0.41, 0.16, 0.5, 0.026, crimsonArmorMat);
      boot.position.set(0, -0.74, 0.06);
      leg.add(boot);

      const bootTrim = createBeveledBlock(0.42, 0.038, 0.51, 0.008, brassTrimMat);
      bootTrim.position.set(0, -0.66, 0.06);
      leg.add(bootTrim);

      return leg;
    };
    const rightLeg = createLeg(-1);
    const leftLeg = createLeg(1);
    dwz.add(rightLeg, leftLeg);

    // --- TORSO & CHESTPLATE ---
    const torso = new THREE.Group();
    torso.position.set(0, 0.82, 0);
    dwz.add(torso);

    const chest = createBeveledBlock(0.92, 0.94, 0.52, 0.044, crimsonArmorMat);
    chest.position.set(0, 0.48, 0);
    torso.add(chest);

    for (let i = 0; i < 3; i++) {
      const seg = createBeveledBlock(0.84 - i * 0.04, 0.085, 0.54, 0.016, crimsonArmorMat);
      seg.position.set(0, 0.24 - i * 0.08, 0.01);
      torso.add(seg);
    }

    for (let r = 0; r < 4; r++) {
      const rad = 0.28 + r * 0.055;
      const bandGeo = new THREE.TorusGeometry(rad, 0.018, 10, 28, Math.PI * 0.86);
      const band = new THREE.Mesh(bandGeo, brassTrimMat);
      band.position.set(0, 0.58, 0.265);
      band.rotation.z = Math.PI + Math.PI * 0.07;
      torso.add(band);
    }

    // Bright Solar Yellow Core with Subsurface Pulse
    const sunCoreGroup = new THREE.Group();
    sunCoreGroup.position.set(0, 0.58, 0.275);
    torso.add(sunCoreGroup);

    const sunCoreSphere = new THREE.Mesh(new THREE.SphereGeometry(0.145, 24, 20), solarCoreMat);
    sunCoreSphere.scale.set(1, 1, 0.55);
    sunCoreGroup.add(sunCoreSphere);

    const sunCoreSssMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uBoost: { value: 1.0 } },
      vertexShader: `
        varying vec3 vNorm; varying vec3 vView;
        void main() {
          vNorm = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vView = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime; uniform float uBoost;
        varying vec3 vNorm; varying vec3 vView;
        void main() {
          float f = pow(max(0.0, 1.0 - abs(dot(normalize(vNorm), normalize(vView)))), 2.0);
          float pulse = 0.82 + 0.18 * sin(uTime * 5.0);
          vec3 col = mix(vec3(1.0, 0.78, 0.08), vec3(1.0, 0.98, 0.65), f);
          gl_FragColor = vec4(col * uBoost * pulse, (0.55 + f * 0.45) * min(1.0, uBoost));
        }
      `
    });
    const sunCoreHalo = new THREE.Mesh(new THREE.SphereGeometry(0.195, 20, 16), sunCoreSssMat);
    sunCoreHalo.scale.set(1, 1, 0.55);
    sunCoreGroup.add(sunCoreHalo);

    const sunBezel = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.025, 12, 28), brassTrimMat);
    sunCoreGroup.add(sunBezel);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.095, 6), brassTrimMat);
      spike.position.set(Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0.0);
      spike.rotation.z = a - Math.PI / 2;
      sunCoreGroup.add(spike);
    }

    // Belt & Ivory Cloth Tabard
    const belt = createBeveledBlock(0.95, 0.13, 0.56, 0.018, leatherBeltMat);
    belt.position.set(0, 0.06, 0);
    torso.add(belt);
    const beltTrim = createBeveledBlock(0.96, 0.028, 0.57, 0.006, brassTrimMat);
    beltTrim.position.set(0, 0.115, 0);
    torso.add(beltTrim);
    const buckle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.045, 16), brassTrimMat);
    buckle.rotation.x = Math.PI / 2;
    buckle.position.set(0, 0.06, 0.285);
    torso.add(buckle);
    const buckleGem = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 12), solarCoreMat);
    buckleGem.scale.set(1, 1, 0.5);
    buckleGem.position.set(0, 0.06, 0.305);
    torso.add(buckleGem);

    const tabardPivot = new THREE.Group();
    tabardPivot.position.set(0, 0.04, 0.275);
    torso.add(tabardPivot);
    const tabardMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.78, 4, 8), ivoryTabardMat);
    tabardMesh.position.set(0, -0.39, 0.01);
    tabardMesh.castShadow = true;
    tabardPivot.add(tabardMesh);

    const tassetGroup = new THREE.Group();
    tassetGroup.position.set(0, 0.02, 0);
    torso.add(tassetGroup);
    [-1, 1].forEach((side) => {
      const tasset = createBeveledBlock(0.3, 0.38, 0.09, 0.018, crimsonArmorMat);
      tasset.position.set(side * 0.42, -0.16, 0.15);
      tasset.rotation.z = side * 0.24;
      tassetGroup.add(tasset);
      const tTrim = createBeveledBlock(0.31, 0.036, 0.1, 0.008, brassTrimMat);
      tTrim.position.set(0, -0.17, 0);
      tasset.add(tTrim);
    });

    // --- HELMET, T-VISOR, SOLAR YELLOW EYES, 7-SPIKE CROWN & CHAMPAGNE BRASS HORNS ---
    const head = new THREE.Group();
    head.position.set(0, 0.96, 0);
    torso.add(head);

    const helm = createBeveledBlock(0.56, 0.56, 0.54, 0.065, crimsonArmorMat);
    helm.position.set(0, 0.28, 0);
    head.add(helm);

    const visorBarH = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.05), pillarMat);
    visorBarH.position.set(0, 0.32, 0.265);
    head.add(visorBarH);
    const visorBarV = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.32, 0.055), pillarMat);
    visorBarV.position.set(0, 0.2, 0.268);
    head.add(visorBarV);
    const visorRidge = createBeveledBlock(0.042, 0.28, 0.04, 0.008, brassTrimMat);
    visorRidge.position.set(0, 0.21, 0.292);
    head.add(visorRidge);

    [-0.115, 0.115].forEach((ex, idx) => {
      const side = idx === 0 ? -1 : 1;
      const eyeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.042, 0.02), solarEyeMat);
      eyeMesh.position.set(ex, 0.325, 0.285);
      eyeMesh.rotation.z = side * -0.22;
      head.add(eyeMesh);

      const eyeGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createSoftGlowSprite('rgba(255,248,170,0.95)', 'rgba(255,204,40,0.55)', 'rgba(0,0,0,0)'),
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      eyeGlow.scale.set(0.24, 0.14, 1);
      eyeGlow.position.set(ex, 0.325, 0.31);
      head.add(eyeGlow);
    });

    const crownBand = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.295, 0.09, 24, 1, true), brassTrimMat);
    crownBand.position.set(0, 0.52, 0);
    head.add(crownBand);

    const gemBezel = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), brassTrimMat);
    gemBezel.scale.set(0.9, 1.1, 0.55);
    gemBezel.position.set(0, 0.51, 0.29);
    head.add(gemBezel);
    const foreGem = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), solarCoreMat);
    foreGem.position.set(0, 0.51, 0.315);
    head.add(foreGem);

    for (let i = -3; i <= 3; i++) {
      const hLen = 0.52 - Math.abs(i) * 0.085;
      const ang = i * 0.22;
      const spear = new THREE.Group();
      spear.position.set(Math.sin(ang) * 0.24, 0.56, Math.cos(ang) * 0.16 + 0.06);
      spear.rotation.z = -ang * 0.9;
      spear.rotation.x = 0.08;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, hLen, 6), brassTrimMat);
      shaft.position.y = hLen / 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.12, 6), brassTrimMat);
      tip.position.y = hLen + 0.04;
      spear.add(shaft, tip);
      head.add(spear);
    }

    [-1, 1].forEach((side) => {
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.24, 0.44, 0.02),
        new THREE.Vector3(side * 0.62, 0.68, -0.02),
        new THREE.Vector3(side * 0.72, 1.18, -0.08),
        new THREE.Vector3(side * 0.48, 1.56, -0.04)
      ]);
      const horn = new THREE.Mesh(createTaperedTubeGeo(hornCurve, 28, 12, 0.105, 0.012), brassTrimMat);
      horn.castShadow = true;
      head.add(horn);

      [0.12, 0.24].forEach((u) => {
        const pt = hornCurve.getPointAt(u);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.102 - u * 0.08, 0.016, 8, 18), brassTrimMat);
        ring.position.copy(pt);
        ring.lookAt(hornCurve.getPointAt(Math.min(1, u + 0.05)));
        head.add(ring);
      });
    });

    // --- PAULDRONS & ARMS (Widened clearance so arms never clip/stick to torso) ---
    const createArm = (side) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.72, 0.78, 0);

      const pMain = createBeveledBlock(0.42, 0.38, 0.5, 0.055, crimsonArmorMat);
      pMain.position.set(side * 0.02, 0.06, 0);
      pMain.rotation.z = side * -0.18;
      arm.add(pMain);

      const pTrim = createBeveledBlock(0.44, 0.055, 0.52, 0.012, brassTrimMat);
      pTrim.position.set(side * 0.03, -0.12, 0);
      pTrim.rotation.z = side * -0.18;
      arm.add(pTrim);

      const pCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), brassTrimMat);
      pCrest.scale.set(0.45, 1.0, 1.25);
      pCrest.position.set(side * 0.22, 0.06, 0.02);
      arm.add(pCrest);

      const upper = createBeveledBlock(0.32, 0.32, 0.34, 0.03, crimsonArmorMat);
      upper.position.set(0, -0.18, 0);
      arm.add(upper);

      const forearm = createBeveledBlock(0.31, 0.32, 0.32, 0.028, crimsonArmorMat);
      forearm.position.set(0, -0.46, 0);
      arm.add(forearm);

      const cuff = createBeveledBlock(0.33, 0.055, 0.34, 0.01, brassTrimMat);
      cuff.position.set(0, -0.56, 0);
      arm.add(cuff);

      const wrist = new THREE.Group();
      wrist.position.set(0, -0.62, 0);
      arm.add(wrist);

      const fist = createBeveledBlock(0.26, 0.2, 0.26, 0.028, crimsonArmorMat);
      fist.position.set(0, -0.04, 0);
      wrist.add(fist);

      arm.userData.wrist = wrist;
      return arm;
    };
    const rightArm = createArm(-1);
    const leftArm = createArm(1);
    // Natural outward idle angle (positive Z swings +X leftArm outward; negative Z swings -X rightArm outward)
    leftArm.rotation.z = 0.24;
    rightArm.rotation.z = -0.24;
    torso.add(rightArm, leftArm);

    // --- MASSIVE ARTICULATED METALLIC WINGS ---
    const createFeatherGeo = (len, width) => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.quadraticCurveTo(width * 0.55, -len * 0.35, width * 0.32, -len * 0.78);
      s.lineTo(0, -len);
      s.lineTo(-width * 0.32, -len * 0.78);
      s.quadraticCurveTo(-width * 0.55, -len * 0.35, 0, 0);
      const g = new THREE.ExtrudeGeometry(s, {
        depth: 0.024,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.006,
        bevelSegments: 2
      });
      g.translate(0, 0, -0.012);
      return g;
    };

    const buildWing = (side) => {
      const wingPivot = new THREE.Group();
      wingPivot.position.set(side * 0.26, 0.74, -0.28);

      const armCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 0.55, 0.38, -0.14),
        new THREE.Vector3(side * 1.15, 0.42, -0.24),
        new THREE.Vector3(side * 1.55, 0.12, -0.3)
      ]);
      const wingArm = new THREE.Mesh(createTaperedTubeGeo(armCurve, 20, 8, 0.075, 0.032), crimsonArmorMat);
      wingPivot.add(wingArm);

      const spur = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.28, 6), brassTrimMat);
      spur.position.set(side * 0.56, 0.5, -0.12);
      spur.rotation.z = side * -0.58;
      wingPivot.add(spur);

      const featherCount = 11;
      for (let i = 0; i < featherCount; i++) {
        const u = i / (featherCount - 1);
        const anchor = armCurve.getPointAt(0.18 + u * 0.8);
        const fLen = 1.05 + Math.sin(u * Math.PI * 0.88) * 0.92;
        const fGeo = createFeatherGeo(fLen, 0.24);
        const feather = new THREE.Mesh(fGeo, wingFeatherMat);
        feather.position.copy(anchor);
        feather.rotation.z = side * (0.14 + u * 0.62);
        feather.rotation.y = side * -0.16;
        feather.castShadow = true;
        wingPivot.add(feather);
      }

      for (let i = 0; i < 8; i++) {
        const u = i / 7;
        const anchor = armCurve.getPointAt(0.15 + u * 0.7);
        const fLen = 0.62 + Math.sin(u * Math.PI * 0.85) * 0.48;
        const fGeo = createFeatherGeo(fLen, 0.2);
        const feather = new THREE.Mesh(fGeo, wingFeatherMat);
        feather.position.set(anchor.x, anchor.y - 0.05, anchor.z + 0.06);
        feather.rotation.z = side * (0.08 + u * 0.52);
        feather.rotation.y = side * -0.1;
        feather.castShadow = true;
        wingPivot.add(feather);
      }

      return wingPivot;
    };
    const leftWing = buildWing(1);
    const rightWing = buildWing(-1);
    torso.add(leftWing, rightWing);

    // --- TEMPORAL GREATSWORD (Summoned for [Space] Chrono Slash) ---
    const bladeGroup = new THREE.Group();
    bladeGroup.visible = false;
    rightArm.userData.wrist.add(bladeGroup);
    const bHilt = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.7, 12), brassTrimMat);
    bHilt.rotation.x = Math.PI / 2;
    bHilt.position.set(0, -0.02, -0.05);
    bladeGroup.add(bHilt);
    const bGuard = createBeveledBlock(0.38, 0.075, 0.08, 0.015, brassTrimMat);
    bGuard.position.set(0, -0.02, 0.3);
    bladeGroup.add(bGuard);
    const bSteel = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.14, 2.35), crimsonArmorMat);
    bSteel.position.set(0, -0.02, 1.5);
    bladeGroup.add(bSteel);
    const bEdgeMat = new THREE.MeshBasicMaterial({
      color: 0xffe04a,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const bEdge = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.19, 2.42), bEdgeMat);
    bEdge.position.set(0, -0.02, 1.52);
    bladeGroup.add(bEdge);

    // === [F] CHRONO RUPTURE — TEMPORAL PORTAL, LIGHTNING & CLOCK ARROWS ===
    const portalGroup = new THREE.Group();
    portalGroup.visible = false;
    scene.add(portalGroup);

    const portalDial = new THREE.Mesh(
      new THREE.PlaneGeometry(4.8, 4.8),
      new THREE.MeshBasicMaterial({
        map: clockDialTex,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    portalGroup.add(portalDial);

    const voidCoreMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        ${NOISE_GLSL}
        uniform float uTime; uniform float uOpacity; varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 2.0;
          float r = length(p);
          float ang = atan(p.y, p.x);
          float swirl = fbm(vec2(ang * 2.5 + uTime * 3.8 + 1.0 / (r + 0.18), r * 5.0 - uTime * 2.4));
          float hole = smoothstep(0.08, 0.42, r);
          float rim = exp(-pow((r - 0.46) * 5.5, 2.0));
          float edge = smoothstep(0.98, 0.48, r);
          vec3 dark = vec3(0.08, 0.02, 0.04);
          vec3 gold = vec3(1.0, 0.8, 0.22);
          vec3 white = vec3(1.0, 0.98, 0.84);
          vec3 col = mix(dark, gold, smoothstep(0.25, 0.72, swirl * hole + rim * 0.85));
          col = mix(col, white, clamp(rim * 0.95, 0.0, 1.0));
          float a = edge * uOpacity * (0.85 * (1.0 - hole) + hole * (rim * 0.95 + swirl * 0.45));
          if (a < 0.01) discard;
          gl_FragColor = vec4(col, a);
        }
      `
    });
    const portalVoidCore = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), voidCoreMat);
    portalVoidCore.position.z = 0.04;
    portalGroup.add(portalVoidCore);

    const refractHaloMat = new THREE.MeshBasicMaterial({
      color: 0xffe48a,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const refractHalo = new THREE.Mesh(new THREE.RingGeometry(2.25, 2.58, 64), refractHaloMat);
    refractHalo.position.z = -0.05;
    portalGroup.add(refractHalo);

    const gearOuter = new THREE.Mesh(createGearGeometry(2.15, 1.72, 24, 0.07), brassTrimMat);
    gearOuter.position.z = -0.08;
    const gearMid = new THREE.Mesh(createGearGeometry(1.45, 1.08, 18, 0.065), brassTrimMat);
    gearMid.position.z = 0.08;
    const gearInner = new THREE.Mesh(createGearGeometry(0.88, 0.56, 12, 0.055), brassTrimMat);
    gearInner.position.z = 0.14;
    portalGroup.add(gearOuter, gearMid, gearInner);

    const FILAMENT_COUNT = 5;
    const FILAMENT_VERTS = 22;
    const lightningFilaments = Array.from({ length: FILAMENT_COUNT }, (_, fIdx) => {
      const arr = new Float32Array(FILAMENT_VERTS * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const mat = new THREE.LineBasicMaterial({
        color: fIdx % 2 === 0 ? 0xfff5c0 : 0xffcc28,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      line.visible = false;
      scene.add(line);
      return { line, geo, mat, arr };
    });

    const clockArrows = Array.from({ length: 8 }, (_, idx) => {
      const arrow = createClockArrowMesh(brassTrimMat);
      arrow.visible = false;
      scene.add(arrow);
      return { mesh: arrow, laneAng: (idx / 8) * Math.PI * 2, radius: 0.45 + (idx % 2) * 0.25 };
    });

    const holoMat = new THREE.MeshBasicMaterial({
      color: 0xffd85a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const holoAfterimages = [0, 1, 2, 3].map(() => {
      const g = new THREE.Group();
      const torsoSil = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.9, 0.42), holoMat);
      torsoSil.position.y = 1.28;
      const headSil = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.48), holoMat);
      headSil.position.y = 2.02;
      const wingL = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.35), holoMat);
      wingL.position.set(0.82, 1.55, -0.2);
      wingL.rotation.z = -0.35;
      const wingR = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.35), holoMat);
      wingR.position.set(-0.82, 1.55, -0.2);
      wingR.rotation.z = 0.35;
      const miniClock = new THREE.Mesh(
        new THREE.PlaneGeometry(1.3, 1.3),
        new THREE.MeshBasicMaterial({
          map: clockDialTex,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      miniClock.rotation.x = -Math.PI / 2;
      miniClock.position.y = 0.04;
      g.add(torsoSil, headSil, wingL, wingR, miniClock);
      g.userData.miniClock = miniClock;
      g.visible = false;
      scene.add(g);
      return g;
    });

    const crackDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 4.4),
      new THREE.MeshBasicMaterial({
        map: crackDecalTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2
      })
    );
    crackDecal.rotation.x = -Math.PI / 2;
    crackDecal.position.y = 0.02;
    crackDecal.visible = false;
    scene.add(crackDecal);
    let crackLife = 0;

    // === [Q] STASIS DOME ===
    const stasisDomeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
      vertexShader: `
        varying vec3 vNorm; varying vec3 vView; varying vec2 vUv;
        void main() {
          vUv = uv;
          vNorm = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vView = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime; uniform float uOpacity;
        varying vec3 vNorm; varying vec3 vView; varying vec2 vUv;
        void main() {
          float f = pow(max(0.0, 1.0 - abs(dot(normalize(vNorm), normalize(vView)))), 2.4);
          float grid = smoothstep(0.92, 0.98, abs(sin(vUv.y * 38.0 - uTime * 1.5)));
          vec3 col = mix(vec3(1.0, 0.8, 0.22), vec3(1.0, 0.98, 0.82), f);
          float a = (f * 0.72 + grid * 0.28 + 0.06) * uOpacity;
          gl_FragColor = vec4(col, a);
        }
      `
    });
    const stasisDome = new THREE.Mesh(new THREE.SphereGeometry(4.4, 36, 24), stasisDomeMat);
    stasisDome.visible = false;
    scene.add(stasisDome);

    const stasisClockDecal = new THREE.Mesh(
      new THREE.PlaneGeometry(8.8, 8.8),
      new THREE.MeshBasicMaterial({
        map: clockDialTex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    stasisClockDecal.rotation.x = -Math.PI / 2;
    stasisClockDecal.position.y = 0.03;
    stasisClockDecal.visible = false;
    scene.add(stasisClockDecal);

    // === [E] TIME STOP — 5.0-SECOND WORLD FREEZE DOME, SHARDS, GEARS & FLOOR COUNTDOWN ===
    const tsDomeMat = new THREE.MeshBasicMaterial({
      color: 0xfff2cc,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const tsDome = new THREE.Mesh(new THREE.SphereGeometry(14, 40, 28), tsDomeMat);
    tsDome.visible = false;
    scene.add(tsDome);

    const tsFloorClock = new THREE.Mesh(
      new THREE.PlaneGeometry(11.6, 11.6),
      new THREE.MeshBasicMaterial({
        map: clockDialTex,
        color: 0xdbe8ff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    tsFloorClock.rotation.x = -Math.PI / 2;
    tsFloorClock.position.y = 0.035;
    tsFloorClock.visible = false;
    scene.add(tsFloorClock);

    const frozenPropsGroup = new THREE.Group();
    frozenPropsGroup.visible = false;
    scene.add(frozenPropsGroup);
    const frozenShards = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const r = 2.4 + Math.random() * 4.4;
      const isGear = i % 3 === 0;
      const mesh = isGear
        ? new THREE.Mesh(createGearGeometry(0.32 + Math.random() * 0.22, 0.16, 10, 0.05), brassTrimMat)
        : new THREE.Mesh(new THREE.OctahedronGeometry(0.18 + Math.random() * 0.16, 0), glassShardMat);
      if (!isGear) mesh.scale.set(0.45, 1.85, 0.18);
      mesh.position.set(Math.cos(a) * r, 0.8 + Math.random() * 3.4, Math.sin(a) * r);
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      frozenPropsGroup.add(mesh);
      frozenShards.push({ mesh, basePos: mesh.position.clone() });
    }

    // === UNIFIED GPU PARTICLE ENGINE ===
    const MAX_PARTICLES = 360;
    const pPosArr = new Float32Array(MAX_PARTICLES * 3);
    const pColArr = new Float32Array(MAX_PARTICLES * 3);
    const pSizeArr = new Float32Array(MAX_PARTICLES);
    const pAlphaArr = new Float32Array(MAX_PARTICLES);
    const pState = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false, age: 0, life: 1, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0,
      drag: 1.5, gravity: 0, size0: 0.2, size1: 0.03, r: 1, g: 0.84, b: 0.24, alpha0: 1,
      attract: false, ax: 0, ay: 0, az: 0, attractForce: 0
    }));
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPosArr, 3));
    pGeo.setAttribute('aColor', new THREE.BufferAttribute(pColArr, 3));
    pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSizeArr, 1));
    pGeo.setAttribute('aAlpha', new THREE.BufferAttribute(pAlphaArr, 1));
    const pMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uScale: { value: height * 0.52 } },
      vertexShader: `
        attribute vec3 aColor; attribute float aSize; attribute float aAlpha;
        uniform float uScale; varying vec3 vColor; varying float vAlpha;
        void main() {
          vColor = aColor; vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uScale / max(-mv.z, 0.2), 1.0, 128.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vColor; varying float vAlpha;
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

    let pCursor = 0;
    const emitParticle = (cfg) => {
      const p = pState[pCursor];
      pCursor = (pCursor + 1) % MAX_PARTICLES;
      p.active = true; p.age = 0; p.life = cfg.life ?? 0.6;
      p.x = cfg.x ?? 0; p.y = cfg.y ?? 1; p.z = cfg.z ?? 0;
      p.vx = cfg.vx ?? 0; p.vy = cfg.vy ?? 0; p.vz = cfg.vz ?? 0;
      p.drag = cfg.drag ?? 1.6; p.gravity = cfg.gravity ?? 0;
      p.size0 = cfg.size0 ?? 0.22; p.size1 = cfg.size1 ?? 0.03;
      p.r = cfg.r ?? 1.0; p.g = cfg.g ?? 0.84; p.b = cfg.b ?? 0.24;
      p.alpha0 = cfg.alpha0 ?? 0.95;
      p.attract = !!cfg.attract;
      p.ax = cfg.ax ?? 0; p.ay = cfg.ay ?? 0; p.az = cfg.az ?? 0;
      p.attractForce = cfg.attractForce ?? 0;
    };

    // === AMBIENT GOLDEN CLOCKWORK EMBERS ===
    const emberCount = 100;
    const ePos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      ePos[i * 3] = (Math.random() - 0.5) * 11;
      ePos[i * 3 + 1] = Math.random() * 5.8;
      ePos[i * 3 + 2] = (Math.random() - 0.5) * 11;
    }
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
    scene.add(
      new THREE.Points(
        eGeo,
        new THREE.PointsMaterial({
          map: createSoftGlowSprite('rgba(255,248,195,1)', 'rgba(255,204,60,0.75)', 'rgba(0,0,0,0)'),
          size: 0.13,
          transparent: true,
          opacity: 0.8,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      )
    );

    // === SHOCKWAVE POOL ===
    const shockwaves = [];
    for (let i = 0; i < 8; i++) {
      const m = new THREE.MeshBasicMaterial({
        color: 0xffd85a, transparent: true, opacity: 0,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
      });
      const r = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.68, 48), m);
      r.rotation.x = -Math.PI / 2;
      r.position.y = 0.04;
      r.visible = false;
      scene.add(r);
      shockwaves.push({ mesh: r, mat: m, active: false, scale: 0.2, speed: 8, alpha: 0, fade: 2.0 });
    }
    const spawnShockwave = (x, z, colorHex = 0xffd85a, startScale = 0.4, speed = 9.0, fade = 2.0, alpha = 0.95) => {
      const sw = shockwaves.find((s) => !s.active) || shockwaves[0];
      sw.active = true; sw.scale = startScale; sw.speed = speed; sw.fade = fade; sw.alpha = alpha;
      sw.mat.color.setHex(colorHex); sw.mat.opacity = alpha;
      sw.mesh.position.set(x, 0.04, z); sw.mesh.scale.setScalar(startScale); sw.mesh.visible = true;
    };

    // === SLASH RIBBON ARC (For [Space]) ===
    const slashRibbonMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        ${NOISE_GLSL}
        uniform float uTime; uniform float uOpacity; varying vec2 vUv;
        void main() {
          float n = fbm(vec2(vUv.x * 6.0 - uTime * 8.0, vUv.y * 4.0));
          float fade = smoothstep(0.0, 0.2, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
          vec3 col = mix(vec3(0.68, 0.1, 0.18), vec3(1.0, 0.9, 0.38), smoothstep(0.15, 0.75, vUv.y + n * 0.25));
          float a = fade * smoothstep(0.0, 0.35, vUv.y) * uOpacity;
          if (a < 0.01) discard;
          gl_FragColor = vec4(col * 1.35, a);
        }
      `
    });
    const slashArc = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 2.55, 42, 1, -Math.PI * 0.62, Math.PI * 1.24),
      slashRibbonMat
    );
    slashArc.rotation.x = -Math.PI / 2;
    slashArc.position.y = 1.25;
    slashArc.visible = false;
    scene.add(slashArc);

    // === STATE MACHINE, 5.0-SECOND TIME STOP & CAMERA ===
    let giEnabled = true;
    let timeScale = 1.0;
    let combatState = 'idle';
    let attackTimer = 0;
    let hitStopTimer = 0;
    let impactTriggered = false;
    let timeStopRemaining = 0;
    let tsDomeScale = 0;
    let tsStepTimer = 0;
    let freezeBlend = 0;
    let trauma = 0;
    let rewindOrigin = new THREE.Vector3();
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
      stasis: 'Time Freeze [Q]',
      rupture: 'Reverse [F]',
      timestop_cast: 'Time Stop [E]'
    };

    const setTimeScale = (s) => {
      timeScale = s;
      setTimeScaleUI(s);
    };

    const triggerAttack = (type) => {
      unlockAudio();
      if (combatState !== 'idle') return;
      combatState = type;
      attackTimer = 0;
      impactTriggered = false;
      setCombatLabel(labels[type]);
      if (type === 'slash') {
        bladeGroup.visible = true;
      } else if (type === 'rupture') {
        rewindOrigin.copy(dwz.position);
        portalGroup.visible = true;
        portalGroup.scale.setScalar(0.01);
        const fwdX = Math.sin(dwz.rotation.y);
        const fwdZ = Math.cos(dwz.rotation.y);
        portalGroup.position.set(dwz.position.x - fwdX * 1.15, 1.85, dwz.position.z - fwdZ * 1.15);
        portalGroup.rotation.y = dwz.rotation.y;
      } else if (type === 'timestop_cast') {
        tsDome.visible = true;
        tsDome.position.set(dwz.position.x, 1.2, dwz.position.z);
        tsDomeScale = 0.05;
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
    const onDown = (e) => { unlockAudio(); isDragging = true; prev = { x: e.clientX, y: e.clientY }; };
    const onMove = (e) => {
      if (!isDragging) return;
      targetRot.y -= (e.clientX - prev.x) * 0.008;
      targetRot.x = Math.max(-0.08, Math.min(0.75, targetRot.x + (e.clientY - prev.y) * 0.006));
      prev = { x: e.clientX, y: e.clientY };
    };
    const onUp = () => { isDragging = false; };
    const onWheel = (e) => { targetZoom = Math.max(2.8, Math.min(12.5, targetZoom + e.deltaY * 0.005)); };
    const onKeyDown = (e) => {
      unlockAudio();
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (e.repeat) return;
      if (k === ' ') { e.preventDefault(); triggerAttack('slash'); }
      else if (k === 'q') triggerAttack('stasis');
      else if (k === 'f') triggerAttack('rupture');
      else if (k === 'e') triggerAttack('timestop_cast');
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
      pMat.uniforms.uScale.value = h * 0.52;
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

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const rawDt = Math.min(clock.getDelta(), 0.05);
      const inHitStop = hitStopTimer > 0;
      if (inHitStop) hitStopTimer = Math.max(0, hitStopTimer - rawDt);

      const isTimeFrozen = timeStopRemaining > 0;
      const dwzDt = inHitStop ? 0 : rawDt * (isTimeFrozen ? 1.0 : timeScale);
      const worldDt = inHitStop || isTimeFrozen ? 0 : rawDt * timeScale;

      simTime += dwzDt;
      worldTime += worldDt;
      trauma = Math.max(0, trauma - rawDt * 1.5);

      sunCoreSssMat.uniforms.uTime.value = simTime;
      stasisDomeMat.uniforms.uTime.value = worldTime;
      slashRibbonMat.uniforms.uTime.value = simTime;
      voidCoreMat.uniforms.uTime.value = simTime;

      if (isTimeFrozen) {
        timeStopRemaining = Math.max(0, timeStopRemaining - rawDt);
        uiTimerSync += rawDt;
        if (uiTimerSync >= 0.05 || timeStopRemaining === 0) {
          uiTimerSync = 0;
          setTimeStopLeft(timeStopRemaining);
        }
        tsFloorClock.material.opacity = 0.85;
        tsFloorClock.rotation.z = -((5.0 - timeStopRemaining) / 5.0) * Math.PI * 2;
        if (timeStopRemaining === 0) {
          playTimeResumeSFX(audioCtxRef.current);
          trauma = 0.85;
          frozenPropsGroup.visible = false;
          tsFloorClock.visible = false;
          tsDome.visible = false;
          spawnShockwave(dwz.position.x, dwz.position.z, 0xfff0c4, 0.6, 15.0, 1.5, 0.95);
          frozenShards.forEach((s) => {
            emitParticle({
              x: s.basePos.x, y: s.basePos.y, z: s.basePos.z,
              vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 4, vz: (Math.random() - 0.5) * 6,
              gravity: 4.5, life: 0.65, size0: 0.25, r: 0.88, g: 0.94, b: 1.0
            });
          });
        }
      }

      freezeBlend = THREE.MathUtils.lerp(freezeBlend, isTimeFrozen ? 1.0 : 0.0, 1 - Math.exp(-5.5 * rawDt));
      scene.background.lerpColors(baseBgColor, freezeBgColor, freezeBlend);
      scene.fog.color.lerpColors(new THREE.Color(0x1d1612), new THREE.Color(0x111a2b), freezeBlend);
      floorMat.color.setRGB(
        THREE.MathUtils.lerp(1.0, 0.55, freezeBlend),
        THREE.MathUtils.lerp(1.0, 0.6, freezeBlend),
        THREE.MathUtils.lerp(1.0, 0.72, freezeBlend)
      );
      pillarMat.color.setRGB(
        THREE.MathUtils.lerp(0.16, 0.14, freezeBlend),
        THREE.MathUtils.lerp(0.15, 0.18, freezeBlend),
        THREE.MathUtils.lerp(0.14, 0.26, freezeBlend)
      );
      hemiLight.color.setHex(freezeBlend > 0.5 ? 0x99b8e6 : 0xffe6c4);
      rimLight.color.setHex(freezeBlend > 0.5 ? 0xc8deff : 0xf6dfa8);
      rimLight.intensity = 1.85 + freezeBlend * 1.15;

      let inF = 0;
      let inR = 0;
      if (combatState === 'idle' && dwzDt > 0) {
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

      const fwdX = Math.sin(dwz.rotation.y);
      const fwdZ = Math.cos(dwz.rotation.y);

      if (dwzDt > 0) {
        if (isMoving) {
          camera.getWorldDirection(_fwd);
          _fwd.y = 0;
          if (_fwd.lengthSq() > 1e-5) _fwd.normalize();
          _right.crossVectors(_fwd, THREE.Object3D.DEFAULT_UP).normalize();
          let dx = _fwd.x * inF + _right.x * inR;
          let dz = _fwd.z * inF + _right.z * inR;
          const len = Math.hypot(dx, dz) || 1;
          dx /= len; dz /= len;
          dwz.position.x += dx * 3.1 * dwzDt;
          dwz.position.z += dz * 3.1 * dwzDt;
          const dist = Math.hypot(dwz.position.x, dwz.position.z);
          if (dist > 4.6) {
            dwz.position.x = (dwz.position.x / dist) * 4.6;
            dwz.position.z = (dwz.position.z / dist) * 4.6;
          }
          const tYaw = Math.atan2(dx, dz);
          let diff = tYaw - dwz.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          dwz.rotation.y += diff * Math.min(1, dwzDt * 10);

          walkPhase += dwzDt * 8.2;
          const sw = Math.sin(walkPhase);
          leftLeg.rotation.x = sw * 0.5;
          rightLeg.rotation.x = -sw * 0.5;
          leftArm.rotation.x = -sw * 0.35;
          rightArm.rotation.x = sw * 0.35;
          // Keep arms comfortably flared outward while walking so they don't clip the chest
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
              spawnShockwave(dwz.position.x, dwz.position.z, 0xffe46b, 0.22, 3.8, 2.2, 0.58);
            }
          }
        } else if (combatState === 'idle') {
          const breathe = Math.sin(simTime * 2.0) * 0.025;
          leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.15);
          rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.15);
          // Relaxed outward idle pose (positive Z flares +X leftArm out, negative Z flares -X rightArm out)
          leftArm.rotation.set(
            THREE.MathUtils.lerp(leftArm.rotation.x, -0.06 + Math.sin(simTime * 1.6) * 0.03, 0.14),
            0,
            THREE.MathUtils.lerp(leftArm.rotation.z, 0.24 + breathe, 0.14)
          );
          rightArm.rotation.set(
            THREE.MathUtils.lerp(rightArm.rotation.x, -0.06 - Math.sin(simTime * 1.6) * 0.03, 0.14),
            0,
            THREE.MathUtils.lerp(rightArm.rotation.z, -0.24 - breathe, 0.14)
          );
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
            leftWing.rotation.y = -0.62;
            rightWing.rotation.y = 0.62;
          } else if (attackTimer < 0.32) {
            const p = (attackTimer - 0.14) / 0.18;
            torso.rotation.y = THREE.MathUtils.lerp(-0.88, 0.92, p);
            rightArm.rotation.set(-0.85, 1.15, -0.25);
            dwz.position.x += fwdX * 4.5 * dwzDt;
            dwz.position.z += fwdZ * 4.5 * dwzDt;
            slashArc.visible = true;
            slashArc.position.set(dwz.position.x, 1.25, dwz.position.z);
            slashArc.rotation.z = dwz.rotation.y - Math.PI / 2;
            slashRibbonMat.uniforms.uOpacity.value = 0.95;
            if (!impactTriggered) {
              impactTriggered = true;
              hitStopTimer = 0.045;
              trauma = 0.72;
              spawnShockwave(dwz.position.x + fwdX * 1.4, dwz.position.z + fwdZ * 1.4, 0xffe04a, 0.5, 11, 2.2, 0.95);
              for (let i = 0; i < 28; i++) {
                const a = Math.random() * Math.PI * 2;
                emitParticle({
                  x: dwz.position.x + fwdX * 1.4, y: 1.25, z: dwz.position.z + fwdZ * 1.4,
                  vx: Math.cos(a) * (3 + Math.random() * 5), vy: 1 + Math.random() * 3, vz: Math.sin(a) * (3 + Math.random() * 5),
                  gravity: 6.5, life: 0.45, size0: 0.22, r: 1.0, g: 0.88, b: 0.28
                });
              }
            }
          } else if (attackTimer < 0.65) {
            const fp = (attackTimer - 0.32) / 0.33;
            slashRibbonMat.uniforms.uOpacity.value = Math.max(0, 1 - fp);
            torso.rotation.y = THREE.MathUtils.lerp(0.92, 0, fp);
          } else {
            bladeGroup.visible = false;
            slashArc.visible = false;
            combatState = 'idle';
            setCombatLabel('Idle');
          }
        } else if (combatState === 'stasis') {
          attackTimer += dwzDt;
          if (attackTimer < 0.32) {
            const p = attackTimer / 0.32;
            leftArm.rotation.x = THREE.MathUtils.lerp(0, -2.1, p);
            rightArm.rotation.x = THREE.MathUtils.lerp(0, -2.1, p);
            leftWing.rotation.y = THREE.MathUtils.lerp(-0.28, -0.78, p);
            rightWing.rotation.y = THREE.MathUtils.lerp(0.28, 0.78, p);
          } else if (attackTimer < 1.5) {
            if (!impactTriggered) {
              impactTriggered = true;
              trauma = 0.65;
              stasisDome.visible = true;
              stasisClockDecal.visible = true;
              stasisDome.position.set(dwz.position.x, 0.5, dwz.position.z);
              stasisClockDecal.position.set(dwz.position.x, 0.03, dwz.position.z);
              spawnShockwave(dwz.position.x, dwz.position.z, 0xffe46b, 0.5, 10, 1.4, 0.9);
            }
            const p = Math.min(1, (attackTimer - 0.32) / 0.24);
            stasisDome.scale.setScalar(0.1 + p * 0.95);
            stasisDomeMat.uniforms.uOpacity.value = 0.78;
            stasisClockDecal.material.opacity = 0.88;
            stasisClockDecal.rotation.z = simTime * 0.35;
            fxPointLight.position.set(dwz.position.x, 2.2, dwz.position.z);
            fxPointLight.intensity = 4.2 * (giEnabled ? 1 : 0.2);
          } else if (attackTimer < 1.85) {
            const rp = (attackTimer - 1.5) / 0.35;
            stasisDomeMat.uniforms.uOpacity.value = Math.max(0, 0.78 * (1 - rp));
            stasisClockDecal.material.opacity = Math.max(0, 0.88 * (1 - rp));
            fxPointLight.intensity = 4.2 * (1 - rp) * (giEnabled ? 1 : 0.2);
          } else {
            stasisDome.visible = false;
            stasisClockDecal.visible = false;
            fxPointLight.intensity = 0;
            combatState = 'idle';
            setCombatLabel('Idle');
          }
        } else if (combatState === 'rupture') {
          attackTimer += dwzDt;
          const pPos = portalGroup.position;
          portalDial.rotation.z -= dwzDt * 1.4;
          gearOuter.rotation.z += dwzDt * 1.8;
          gearMid.rotation.z -= dwzDt * 2.6;
          gearInner.rotation.z += dwzDt * 3.8;

          if (attackTimer < 0.36) {
            const p = attackTimer / 0.36;
            const ep = 1 - Math.pow(1 - p, 2.4);
            portalGroup.scale.setScalar(Math.max(0.01, ep));
            voidCoreMat.uniforms.uOpacity.value = ep;
            refractHaloMat.opacity = ep * 0.48;
            refractHalo.scale.setScalar(1.0 + Math.sin(simTime * 18) * 0.05);

            dwz.position.x = rewindOrigin.x + fwdX * (p * 3.4);
            dwz.position.z = rewindOrigin.z + fwdZ * (p * 3.4);
            leftWing.rotation.y = -0.68;
            rightWing.rotation.y = 0.68;

            holoMat.opacity = 0.48 * (1 - p * 0.2);
            holoAfterimages.forEach((h, idx) => {
              h.visible = true;
              const u = (idx + 1) / 4;
              h.position.set(
                THREE.MathUtils.lerp(rewindOrigin.x, dwz.position.x, 1 - u),
                0,
                THREE.MathUtils.lerp(rewindOrigin.z, dwz.position.z, 1 - u)
              );
              h.rotation.y = dwz.rotation.y;
              h.userData.miniClock.rotation.z -= dwzDt * 4.5;
            });

            lightningFilaments.forEach((fl) => {
              fl.line.visible = true;
              fl.mat.opacity = 0.92;
              for (let v = 0; v < FILAMENT_VERTS; v++) {
                const u = v / (FILAMENT_VERTS - 1);
                const jag = Math.sin(u * Math.PI) * 0.34;
                fl.arr[v * 3] = THREE.MathUtils.lerp(pPos.x, dwz.position.x, u) + (Math.random() - 0.5) * jag;
                fl.arr[v * 3 + 1] = THREE.MathUtils.lerp(pPos.y, 1.35, u) + (Math.random() - 0.5) * jag;
                fl.arr[v * 3 + 2] = THREE.MathUtils.lerp(pPos.z, dwz.position.z, u) + (Math.random() - 0.5) * jag;
              }
              fl.geo.attributes.position.needsUpdate = true;
            });

            clockArrows.forEach((ca) => {
              ca.mesh.visible = true;
              const dist = 0.8 + p * 3.8;
              ca.mesh.position.set(
                pPos.x + fwdX * dist + Math.cos(ca.laneAng) * ca.radius,
                pPos.y + Math.sin(ca.laneAng) * ca.radius,
                pPos.z + fwdZ * dist
              );
              ca.mesh.rotation.y = dwz.rotation.y;
            });
          } else if (attackTimer < 0.85) {
            const rp = (attackTimer - 0.36) / 0.49;
            dwz.position.lerpVectors(
              new THREE.Vector3(rewindOrigin.x + fwdX * 3.4, 0, rewindOrigin.z + fwdZ * 3.4),
              rewindOrigin,
              rp
            );
            clockArrows.forEach((ca) => {
              const dist = 4.6 * (1 - rp);
              ca.mesh.position.set(
                pPos.x + fwdX * dist + Math.cos(ca.laneAng) * ca.radius * (1 - rp * 0.4),
                pPos.y + Math.sin(ca.laneAng) * ca.radius * (1 - rp * 0.4),
                pPos.z + fwdZ * dist
              );
              ca.mesh.rotation.y = dwz.rotation.y + Math.PI;
            });
            lightningFilaments.forEach((fl) => {
              fl.mat.opacity = Math.max(0, 0.92 * (1 - rp * 0.8));
            });
            for (let i = 0; i < 3; i++) {
              const a = Math.random() * Math.PI * 2;
              const rad = 1.6 + Math.random() * 1.6;
              emitParticle({
                x: pPos.x + Math.cos(a) * rad,
                y: pPos.y + (Math.random() - 0.5) * rad,
                z: pPos.z + Math.sin(a) * rad,
                attract: true, ax: pPos.x, ay: pPos.y, az: pPos.z, attractForce: 28,
                drag: 2.0, life: 0.38, size0: 0.18, r: 1.0, g: 0.9, b: 0.36
              });
            }
            if (!impactTriggered && rp > 0.82) {
              impactTriggered = true;
              trauma = 0.82;
              crackDecal.position.set(rewindOrigin.x, 0.02, rewindOrigin.z);
              crackDecal.visible = true;
              crackDecal.material.opacity = 0.96;
              crackLife = 2.8;
              spawnShockwave(rewindOrigin.x, rewindOrigin.z, 0xffe04a, 0.45, 11.5, 1.8, 0.95);
            }
            holoMat.opacity = Math.max(0, 0.48 * (1 - rp));
          } else if (attackTimer < 1.15) {
            const fp = (attackTimer - 0.85) / 0.3;
            portalGroup.scale.setScalar(Math.max(0.01, 1 - fp));
            voidCoreMat.uniforms.uOpacity.value = Math.max(0, 1 - fp);
            refractHaloMat.opacity = Math.max(0, 0.48 * (1 - fp));
          } else {
            portalGroup.visible = false;
            holoAfterimages.forEach((h) => { h.visible = false; });
            lightningFilaments.forEach((fl) => { fl.line.visible = false; });
            clockArrows.forEach((ca) => { ca.mesh.visible = false; });
            combatState = 'idle';
            setCombatLabel('Idle');
          }
        } else if (combatState === 'timestop_cast') {
          attackTimer += dwzDt;
          if (attackTimer < 0.38) {
            const p = attackTimer / 0.38;
            dwz.position.y = p * 0.65;
            leftWing.rotation.y = THREE.MathUtils.lerp(-0.28, -0.88, p);
            rightWing.rotation.y = THREE.MathUtils.lerp(0.28, 0.88, p);
            rightArm.rotation.set(THREE.MathUtils.lerp(0, -2.4, p), 0, THREE.MathUtils.lerp(-0.24, -0.32, p));
            leftArm.rotation.set(THREE.MathUtils.lerp(0, -0.6, p), 0, THREE.MathUtils.lerp(0.24, 0.35, p));
          } else if (attackTimer < 0.72) {
            if (!impactTriggered) {
              impactTriggered = true;
              rightArm.rotation.set(0.35, 0, -0.2);
              trauma = 0.92;
              timeStopRemaining = 5.0;
              setTimeStopLeft(5.0);
              tsFloorClock.visible = true;
              tsFloorClock.position.set(dwz.position.x, 0.035, dwz.position.z);
              frozenPropsGroup.visible = true;
              spawnShockwave(dwz.position.x, dwz.position.z, 0xfff4c8, 0.5, 16.5, 1.4, 0.95);
            }
            const ep = (attackTimer - 0.38) / 0.34;
            tsDomeScale = 0.1 + ep * 1.45;
            tsDome.scale.setScalar(tsDomeScale);
            tsDomeMat.opacity = Math.max(0, 0.65 * (1 - ep));
            dwz.position.y = THREE.MathUtils.lerp(0.65, 0, ep);
          } else {
            dwz.position.y = 0;
            tsDome.visible = false;
            combatState = 'idle';
            setCombatLabel('Idle');
          }
        }

        if (crackLife > 0) {
          crackLife -= rawDt;
          crackDecal.material.opacity = Math.max(0, Math.min(0.95, crackLife * 0.55));
          if (crackLife <= 0) crackDecal.visible = false;
        }

        for (const sw of shockwaves) {
          if (!sw.active) continue;
          sw.scale += sw.speed * dwzDt;
          sw.alpha = Math.max(0, sw.alpha - sw.fade * dwzDt);
          sw.mesh.scale.setScalar(sw.scale);
          sw.mat.opacity = sw.alpha;
          if (sw.alpha <= 0.01) { sw.active = false; sw.mesh.visible = false; }
        }

        for (let i = 0; i < MAX_PARTICLES; i++) {
          const p = pState[i];
          if (!p.active) { pAlphaArr[i] = 0; continue; }
          p.age += dwzDt;
          if (p.age >= p.life) { p.active = false; pAlphaArr[i] = 0; continue; }
          if (p.attract) {
            const dx = p.ax - p.x;
            const dy = p.ay - p.y;
            const dz = p.az - p.z;
            const dist = Math.hypot(dx, dy, dz) || 1;
            p.vx += (dx / dist) * p.attractForce * dwzDt;
            p.vy += (dy / dist) * p.attractForce * dwzDt;
            p.vz += (dz / dist) * p.attractForce * dwzDt;
          }
          p.vy -= p.gravity * dwzDt;
          const d = Math.exp(-p.drag * dwzDt);
          p.vx *= d; p.vy *= d; p.vz *= d;
          p.x += p.vx * dwzDt; p.y += p.vy * dwzDt; p.z += p.vz * dwzDt;
          const u = p.age / p.life;
          pPosArr[i * 3] = p.x; pPosArr[i * 3 + 1] = p.y; pPosArr[i * 3 + 2] = p.z;
          pColArr[i * 3] = p.r; pColArr[i * 3 + 1] = p.g; pColArr[i * 3 + 2] = p.b;
          pSizeArr[i] = THREE.MathUtils.lerp(p.size0, p.size1, u);
          pAlphaArr[i] = p.alpha0 * (1 - u);
        }
        pGeo.attributes.position.needsUpdate = true;
        pGeo.attributes.aColor.needsUpdate = true;
        pGeo.attributes.aSize.needsUpdate = true;
        pGeo.attributes.aAlpha.needsUpdate = true;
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

      const shake = trauma * trauma * 0.3;
      camera.position.copy(_orbitPos);
      camera.position.x += shake * (Math.random() - 0.5) * 2;
      camera.position.y += shake * (Math.random() - 0.5) * 2;
      _tmp.copy(camFollow);
      camera.lookAt(_tmp);

      // Update solar core pulse & front-fill character exposure light
      const pulse = 0.5 + 0.5 * Math.sin(simTime * 3.2);
      solarCoreMat.emissiveIntensity = 2.0 + pulse * 0.9;
      sunCoreSssMat.uniforms.uBoost.value = 0.92 + pulse * 0.35;
      corePointLight.position.set(dwz.position.x, dwz.position.y + 1.42, dwz.position.z + 0.45);
      corePointLight.intensity = (3.0 + pulse * 0.9) * (giEnabled ? 1.0 : 0.2);

      charFillLight.position.set(
        dwz.position.x + Math.sin(dwz.rotation.y) * 2.2 + 0.4,
        dwz.position.y + 2.0,
        dwz.position.z + Math.cos(dwz.rotation.y) * 2.2
      );
      charFillLight.color.setHex(freezeBlend > 0.5 ? 0xdbeaff : 0xfff2d6);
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
      renderer.dispose();
    };
  }, []);

  const timeLabel = timeStopLeft > 0 ? `TIME STOP (${timeStopLeft.toFixed(1)}s)` : timeScaleUI === 0 ? 'FROZEN (0x)' : `${timeScaleUI}x Time`;
  const statusText = `${combatLabel} · ${moveState} · ${timeLabel} · WASD Move · [Space] Slash · [Q] Stasis · [F] Reverse · [E] Time Stop`;

  const ringRadius = 24;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - timeStopLeft / 5.0);

  return React.createElement(
    'div',
    { className: 'relative w-full h-screen overflow-hidden select-none bg-[#14100d] text-amber-50' },
    React.createElement('div', {
      ref: mountRef,
      className: 'w-full h-full cursor-grab active:cursor-grabbing touch-none'
    }),
    React.createElement(
      'div',
      { className: 'fixed top-4 left-4 px-4 py-2.5 rounded-xl bg-black/55 backdrop-blur-md border border-amber-300/35 shadow-xl' },
      React.createElement(
        'div',
        { className: 'text-xs font-bold tracking-[0.2em] uppercase text-amber-200' },
        'DWZ — Royal Crimson & Brass'
      ),
      React.createElement(
        'div',
        { className: 'text-[10px] text-amber-100/75 mt-0.5' },
        statusText
      )
    ),
    timeStopLeft > 0 &&
      React.createElement(
        'div',
        { className: 'fixed top-4 right-4 flex items-center gap-3 px-4 py-2 rounded-2xl bg-[#0e1726]/80 backdrop-blur-md border border-sky-300/45 shadow-2xl' },
        React.createElement(
          'svg',
          { width: 60, height: 60, viewBox: '0 0 60 60', className: '-rotate-90' },
          React.createElement('circle', { cx: 30, cy: 30, r: ringRadius, fill: 'none', stroke: 'rgba(255,255,255,0.16)', strokeWidth: 4 }),
          React.createElement('circle', {
            cx: 30,
            cy: 30,
            r: ringRadius,
            fill: 'none',
            stroke: '#ffe46b',
            strokeWidth: 4,
            strokeLinecap: 'round',
            strokeDasharray: ringCirc,
            strokeDashoffset: ringOffset
          })
        ),
        React.createElement(
          'div',
          { className: 'text-right' },
          React.createElement('div', { className: 'text-[10px] font-bold tracking-widest uppercase text-sky-200' }, 'Time Stop'),
          React.createElement('div', { className: 'text-xl font-black text-amber-300 tabular-nums' }, `${timeStopLeft.toFixed(1)}s`)
        )
      ),
    React.createElement(
      'div',
      { className: 'fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-wrap items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-black/65 backdrop-blur-md border border-amber-400/25 shadow-2xl max-w-[96vw]' },
      React.createElement(
        'button',
        { type: 'button', onClick: () => controlsRef.current.triggerAttack('slash'), className: 'px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase bg-rose-900/50 hover:bg-rose-800/70 border border-amber-300/50 text-amber-100 transition' },
        'Slash [Space]'
      ),
      React.createElement(
        'button',
        { type: 'button', onClick: () => controlsRef.current.triggerAttack('stasis'), className: 'px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase bg-yellow-500/20 hover:bg-yellow-500/35 border border-yellow-300/50 text-yellow-100 transition' },
        'Stasis [Q]'
      ),
      React.createElement(
        'button',
        { type: 'button', onClick: () => controlsRef.current.triggerAttack('rupture'), className: 'px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase bg-amber-500/25 hover:bg-amber-500/40 border border-amber-300/50 text-amber-100 transition' },
        'Reverse [F]'
      ),
      React.createElement(
        'button',
        { type: 'button', onClick: () => controlsRef.current.triggerAttack('timestop_cast'), className: 'px-3.5 py-1.5 rounded-xl text-[11px] font-bold uppercase bg-gradient-to-r from-amber-300 to-sky-400 border border-amber-100 text-stone-950 transition' },
        'Time Stop [E]'
      ),
      React.createElement('div', { className: 'w-px h-5 bg-white/15 mx-1' }),
      [
        { label: '1x', val: 1.0 },
        { label: '0.25x', val: 0.25 },
        { label: 'Freeze', val: 0.0 }
      ].map((t) =>
        React.createElement(
          'button',
          {
            key: t.label,
            type: 'button',
            onClick: () => controlsRef.current.setTimeScale(t.val),
            className: `px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition ${
              timeScaleUI === t.val ? 'bg-amber-300 text-stone-950 border-amber-100' : 'bg-white/5 text-stone-300 border-white/10 hover:bg-white/10'
            }`
          },
          t.label
        )
      ),
      React.createElement('div', { className: 'w-px h-5 bg-white/15 mx-1' }),
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => controlsRef.current.setGI(!giOn),
          className: `px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition ${
            giOn ? 'bg-amber-400/25 border-amber-300/60 text-amber-100' : 'bg-white/5 border-white/10 text-stone-300'
          }`
        },
        giOn ? 'GI: ON' : 'GI: OFF'
      ),
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => controlsRef.current.setWireframe(!wireframeOn),
          className: `px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition ${
            wireframeOn ? 'bg-white/20 border-white/40 text-white' : 'bg-white/5 border-white/10 text-stone-300'
          }`
        },
        wireframeOn ? 'Wire: ON' : 'Wire: OFF'
      ),
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => controlsRef.current.resetCamera(),
          className: 'px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-white/5 hover:bg-white/15 border border-white/10 text-stone-200 transition'
        },
        'Reset Cam'
      )
    )
  );
}