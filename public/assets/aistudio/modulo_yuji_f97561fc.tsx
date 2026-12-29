import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/**
 * Shared GLSL value noise & 3-octave FBM helper for procedural fire & slash shaders.
 */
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
      mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = p * 2.04 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }
`;

/**
 * High-resolution 1024x1024 Yuji face PBR maps (diffuse, bump relief, roughness)
 * with sharp anime eyes, fierce brows, clean warm skin shading, and high-relief scars.
 */
function createYujiFaceMaps(anisotropy = 8) {
  const size = 1024;
  const colC = document.createElement('canvas');
  const bmpC = document.createElement('canvas');
  const rghC = document.createElement('canvas');
  colC.width = colC.height = bmpC.width = bmpC.height = rghC.width = rghC.height = size;

  const ctx = colC.getContext('2d');
  const bCtx = bmpC.getContext('2d');
  const rCtx = rghC.getContext('2d');

  // Clean, even warm anime skin tone (no harsh dark vignetting at box edges)
  const skinGrad = ctx.createLinearGradient(0, 0, 0, size);
  skinGrad.addColorStop(0.0, '#d7ab8e');
  skinGrad.addColorStop(0.45, '#e0b79a');
  skinGrad.addColorStop(1.0, '#d09f80');
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  rCtx.fillStyle = '#bababa';
  rCtx.fillRect(0, 0, size, size);

  // Very subtle forehead hair-shadow gradient so bangs blend softly
  const hairShadow = ctx.createLinearGradient(0, 0, 0, 210);
  hairShadow.addColorStop(0.0, 'rgba(110, 58, 52, 0.24)');
  hairShadow.addColorStop(1.0, 'rgba(110, 58, 52, 0)');
  ctx.fillStyle = hairShadow;
  ctx.fillRect(0, 0, size, 210);

  // Subtle under-eye and cheek warmth
  const drawBlush = (cx, cy) => {
    const blush = ctx.createRadialGradient(cx, cy, 12, cx, cy, 145);
    blush.addColorStop(0, 'rgba(196, 110, 88, 0.14)');
    blush.addColorStop(1, 'rgba(196, 110, 88, 0)');
    ctx.fillStyle = blush;
    ctx.fillRect(cx - 150, cy - 150, 300, 300);
  };
  drawBlush(290, 585);
  drawBlush(734, 585);

  // Bold, sharp determined anime eyes (properly scaled & spaced for the box head)
  const drawEye = (cx, cy, dir) => {
    ctx.save();
    ctx.translate(cx, cy);

    // Subtle upper eyelid crease line
    ctx.beginPath();
    ctx.moveTo(-98, -42);
    ctx.quadraticCurveTo(0, -68, 98, -38);
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(105, 58, 44, 0.45)';
    ctx.lineCap = 'round';
    ctx.stroke();

    // Sclera
    ctx.beginPath();
    ctx.moveTo(-112, -16);
    ctx.quadraticCurveTo(-18, -56, 112, -20);
    ctx.quadraticCurveTo(96, 42, 0, 44);
    ctx.quadraticCurveTo(-98, 40, -112, -16);
    ctx.closePath();
    ctx.fillStyle = '#f6f2ef';
    ctx.fill();

    // Subtle sclera top shadow
    const scleraSh = ctx.createLinearGradient(0, -48, 0, 12);
    scleraSh.addColorStop(0, 'rgba(85, 60, 62, 0.25)');
    scleraSh.addColorStop(1, 'rgba(85, 60, 62, 0)');
    ctx.fillStyle = scleraSh;
    ctx.fill();

    // Thick sharp upper lash line
    ctx.beginPath();
    ctx.moveTo(-120, -12);
    ctx.quadraticCurveTo(-12, -62, 120, -18);
    ctx.lineWidth = 24;
    ctx.strokeStyle = '#140c0e';
    ctx.lineCap = 'round';
    ctx.stroke();

    // Crisp outer lash wing
    ctx.beginPath();
    ctx.moveTo(dir * 102, -18);
    ctx.lineTo(dir * 130, -32);
    ctx.lineWidth = 13;
    ctx.strokeStyle = '#140c0e';
    ctx.lineCap = 'round';
    ctx.stroke();

    // Thin lower lash
    ctx.beginPath();
    ctx.moveTo(-84, 38);
    ctx.quadraticCurveTo(0, 50, 84, 34);
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#2a1816';
    ctx.stroke();

    // Rich amber-brown iris
    const irisX = dir * 4;
    const irisGrad = ctx.createLinearGradient(irisX, -38, irisX, 40);
    irisGrad.addColorStop(0.0, '#240f0a');
    irisGrad.addColorStop(0.45, '#6d301d');
    irisGrad.addColorStop(0.85, '#ad5d34');
    irisGrad.addColorStop(1.0, '#cb7c4a');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(irisX, 2, 42, 38, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dark iris outer ring
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#1b0a08';
    ctx.stroke();

    // Pupil
    ctx.fillStyle = '#0e0505';
    ctx.beginPath();
    ctx.ellipse(irisX, 2, 19, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(irisX - 16, -13, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(irisX + 16, 15, 5, 0, Math.PI * 2);
    ctx.fill();

    // Fierce angled eyebrow
    ctx.beginPath();
    ctx.moveTo(-124, -76 + (dir < 0 ? 10 : 28));
    ctx.quadraticCurveTo(0, -104, 124, -72 + (dir < 0 ? 28 : 10));
    ctx.lineWidth = 24;
    ctx.strokeStyle = '#1a0f10';
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.restore();
  };

  drawEye(308, 468, -1);
  drawEye(716, 468, 1);

  // Subtle sculpted anime nose
  ctx.fillStyle = 'rgba(130, 78, 56, 0.58)';
  ctx.beginPath();
  ctx.moveTo(512, 540);
  ctx.lineTo(500, 606);
  ctx.lineTo(520, 608);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 232, 214, 0.28)';
  ctx.beginPath();
  ctx.ellipse(522, 568, 6, 28, 0.08, 0, Math.PI * 2);
  ctx.fill();

  // Sharp confident smirk/stoic mouth
  ctx.beginPath();
  ctx.moveTo(418, 720);
  ctx.quadraticCurveTo(512, 710, 608, 724);
  ctx.lineWidth = 13;
  ctx.strokeStyle = '#47251e';
  ctx.lineCap = 'round';
  ctx.stroke();

  // Subtle lower lip shadow
  ctx.beginPath();
  ctx.moveTo(476, 748);
  ctx.quadraticCurveTo(512, 756, 548, 748);
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(140, 86, 68, 0.35)';
  ctx.lineCap = 'round';
  ctx.stroke();

  // High-relief scar helper (raised bevel + dark crease + glossy roughness + suture ticks)
  const drawHighPolyScar = (x1, y1, x2, y2, width, ticks = 3) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const nx = -dy / len;
    const ny = dx / len;

    // 1. Color map
    ctx.save();
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineWidth = width * 2.2;
    ctx.strokeStyle = 'rgba(168, 84, 72, 0.44)';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x1 + nx * width * 0.45, y1 + ny * width * 0.45);
    ctx.lineTo(x2 + nx * width * 0.45, y2 + ny * width * 0.45);
    ctx.lineWidth = width * 0.65;
    ctx.strokeStyle = 'rgba(238, 194, 176, 0.58)';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineWidth = width * 0.82;
    ctx.strokeStyle = '#75312b';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineWidth = width * 0.3;
    ctx.strokeStyle = '#3c1513';
    ctx.stroke();

    for (let i = 1; i <= ticks; i++) {
      const t = i / (ticks + 1);
      const px = x1 + dx * t;
      const py = y1 + dy * t;
      ctx.beginPath();
      ctx.moveTo(px - nx * width * 0.9, py - ny * width * 0.9);
      ctx.lineTo(px + nx * width * 0.9, py + ny * width * 0.9);
      ctx.lineWidth = Math.max(2.5, width * 0.24);
      ctx.strokeStyle = 'rgba(92, 38, 32, 0.68)';
      ctx.stroke();
    }
    ctx.restore();

    // 2. Bump map
    bCtx.save();
    bCtx.lineCap = 'round';
    bCtx.beginPath();
    bCtx.moveTo(x1, y1);
    bCtx.lineTo(x2, y2);
    bCtx.lineWidth = width * 2.1;
    bCtx.strokeStyle = '#e0e0e0';
    bCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(x1, y1);
    bCtx.lineTo(x2, y2);
    bCtx.lineWidth = width * 0.74;
    bCtx.strokeStyle = '#202020';
    bCtx.stroke();

    for (let i = 1; i <= ticks; i++) {
      const t = i / (ticks + 1);
      const px = x1 + dx * t;
      const py = y1 + dy * t;
      bCtx.beginPath();
      bCtx.moveTo(px - nx * width * 0.9, py - ny * width * 0.9);
      bCtx.lineTo(px + nx * width * 0.9, py + ny * width * 0.9);
      bCtx.lineWidth = Math.max(2.5, width * 0.24);
      bCtx.strokeStyle = '#484848';
      bCtx.stroke();
    }
    bCtx.restore();

    // 3. Roughness map: scar tissue catches more specular highlight
    rCtx.save();
    rCtx.lineCap = 'round';
    rCtx.beginPath();
    rCtx.moveTo(x1, y1);
    rCtx.lineTo(x2, y2);
    rCtx.lineWidth = width * 1.7;
    rCtx.strokeStyle = '#404040';
    rCtx.stroke();
    rCtx.restore();
  };

  // Signature right-brow vertical scar & left-cheek diagonal scar
  drawHighPolyScar(310, 310, 282, 434, 13, 3);
  drawHighPolyScar(608, 636, 706, 584, 14, 2);

  const colorMap = new THREE.CanvasTexture(colC);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(bmpC);
  bumpMap.anisotropy = anisotropy;

  const roughnessMap = new THREE.CanvasTexture(rghC);
  roughnessMap.anisotropy = anisotropy;

  return { colorMap, bumpMap, roughnessMap };
}

/**
 * Matte black fleece hoodie fabric texture with subtle diagonal weave.
 */
function createHoodieMaps(anisotropy = 8) {
  const size = 256;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = c.height = b.width = b.height = size;
  const ctx = c.getContext('2d');
  const bCtx = b.getContext('2d');

  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = Math.sin(x * 0.7 + y * 0.35) * 6 + (Math.random() - 0.5) * 10;
      const v = Math.max(16, Math.min(40, Math.round(24 + n)));
      ctx.fillStyle = `rgb(${v}, ${v + 1}, ${v + 4})`;
      ctx.fillRect(x, y, 2, 2);

      const bv = Math.max(85, Math.min(170, Math.round(128 + n * 3)));
      bCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
      bCtx.fillRect(x, y, 2, 2);
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 3);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 3);
  bumpMap.anisotropy = anisotropy;

  return { map, bumpMap };
}

/**
 * Dark slate pants fabric texture.
 */
function createPantsMaps(anisotropy = 8) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1d2028';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const s = 22 + Math.floor(Math.random() * 14);
    ctx.fillStyle = `rgb(${s}, ${s + 2}, ${s + 8})`;
    ctx.fillRect(x, y, 2, 4);
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  return map;
}

/**
 * Metallic zipper teeth strip texture.
 */
function createZipperTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#111317';
  ctx.fillRect(0, 0, 64, 512);
  for (let y = 0; y < 512; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? '#aeb4be' : '#7a808b';
    ctx.fillRect(18, y, 13, 5);
    ctx.fillRect(33, y + 3, 13, 5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Dark reflective tiled arena floor texture.
 */
function createArenaFloorMaps(anisotropy = 8) {
  const size = 512;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = c.height = b.width = b.height = size;
  const ctx = c.getContext('2d');
  const bCtx = b.getContext('2d');

  ctx.fillStyle = '#14171f';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#929292';
  bCtx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const shade = 20 + Math.floor(Math.random() * 8);
      ctx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 10})`;
      ctx.fillRect(tx * step + 3, ty * step + 3, step - 6, step - 6);
    }
  }

  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 6;
  bCtx.strokeStyle = '#252525';
  bCtx.lineWidth = 8;
  for (let i = 0; i <= tiles; i++) {
    const p = i * step;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
    bCtx.beginPath(); bCtx.moveTo(p, 0); bCtx.lineTo(p, size); bCtx.stroke();
    bCtx.beginPath(); bCtx.moveTo(0, p); bCtx.lineTo(size, p); bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 9);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(9, 9);
  bumpMap.anisotropy = anisotropy;

  return { map, bumpMap };
}

/**
 * Organic branching magma crater / scorched stone crack decal texture (NO straight lines).
 */
function createCrackDecalTex(anisotropy = 8) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const bg = ctx.createRadialGradient(256, 256, 6, 256, 256, 236);
  bg.addColorStop(0.0, 'rgba(255, 110, 24, 0.85)');
  bg.addColorStop(0.18, 'rgba(180, 32, 8, 0.65)');
  bg.addColorStop(0.42, 'rgba(14, 10, 12, 0.78)');
  bg.addColorStop(0.76, 'rgba(10, 8, 10, 0.35)');
  bg.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const drawBranch = (x0, y0, ang, len, width, depth) => {
    if (depth <= 0 || len < 8) return;
    const steps = 6;
    const pts = [{ x: x0, y: y0 }];
    let cx = x0;
    let cy = y0;
    let ca = ang;
    for (let s = 1; s <= steps; s++) {
      ca += (Math.random() - 0.5) * 0.78;
      const stepLen = (len / steps) * (0.7 + Math.random() * 0.6);
      cx += Math.cos(ca) * stepLen;
      cy += Math.sin(ca) * stepLen;
      pts.push({ x: cx, y: cy });
      if (depth > 1 && s >= 2 && s <= steps - 1 && Math.random() < 0.52) {
        drawBranch(
          cx,
          cy,
          ca + (Math.random() > 0.5 ? 1 : -1) * (0.45 + Math.random() * 0.65),
          len * 0.52,
          width * 0.58,
          depth - 1
        );
      }
    }

    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.strokeStyle = 'rgba(8, 4, 6, 0.94)';
    ctx.lineWidth = width * 2.3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.strokeStyle = depth >= 2 ? 'rgba(255, 118, 22, 0.95)' : 'rgba(220, 48, 12, 0.8)';
    ctx.lineWidth = width * 0.85;
    ctx.shadowColor = '#ff3800';
    ctx.shadowBlur = width * 3.0;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 240, 185, 0.88)';
    ctx.lineWidth = Math.max(0.8, width * 0.28);
    ctx.shadowBlur = 0;
    ctx.stroke();
  };

  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
    drawBranch(256 + Math.cos(a) * 10, 256 + Math.sin(a) * 10, a, 115 + Math.random() * 95, 5.2 + Math.random() * 3.0, 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Soft multi-lobe volumetric smoke puff texture.
 */
function createSmokePuffTex() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + Math.random() * 0.5;
    const dist = i < 4 ? Math.random() * 20 : 24 + Math.random() * 44;
    const cx = size / 2 + Math.cos(ang) * dist;
    const cy = size / 2 + Math.sin(ang) * dist;
    const r = 42 + Math.random() * 38;
    const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.24)');
    g.addColorStop(0.45, 'rgba(220, 220, 225, 0.12)');
    g.addColorStop(1.0, 'rgba(200, 200, 210, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Stretched hot spark streak texture for velocity-aligned embers.
 */
function createSparkStreakTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 16, 128, 16);
  g.addColorStop(0.0, 'rgba(255, 120, 20, 0.0)');
  g.addColorStop(0.35, 'rgba(255, 180, 60, 0.85)');
  g.addColorStop(0.8, 'rgba(255, 252, 235, 1.0)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(64, 16, 62, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a single merged BufferGeometry for Yuji's hair centered directly on headBox (0.56 x 0.56 x 0.54):
 * - Fitted superellipse rounded scalp cap that completely wraps the box head top/back/upper sides (zero corners poking through!)
 * - 50 curved, tapered custom BufferGeometry hair clumps with vertex colors (darker pink roots, lighter tips)
 * - Clean bangs sitting strictly in front of the forehead edge without clipping the box face.
 */
function createMergedYujiHairGeometry() {
  const positions = [];
  const colors = [];
  const indices = [];
  let vertexOffset = 0;

  const rootColor = new THREE.Color('#a44862');
  const midColor = new THREE.Color('#dc7390');
  const tipColor = new THREE.Color('#f7b2c6');
  const tmpCol = new THREE.Color();

  // Superellipse helper so the cap hugs rounded box corners cleanly
  const signPow = (val, exp) => Math.sign(val) * Math.pow(Math.abs(val), exp);

  // Fitted scalp cap covering top, back & upper sides of the 0.56 x 0.56 x 0.54 box head
  const capW = 0.312;
  const capD = 0.305;
  const capH = 0.255;
  const uSegs = 32;
  const vSegs = 14;
  for (let v = 0; v <= vSegs; v++) {
    const tv = v / vSegs;
    const phi = tv * Math.PI * 0.52;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    for (let u = 0; u <= uSegs; u++) {
      const tu = u / uSegs;
      const theta = tu * Math.PI * 2;
      const sx = Math.sin(theta);
      const cz = Math.cos(theta);

      // Rounded-box radial profile so all 4 box-head top corners stay buried inside the cap
      const x = signPow(sx, 0.68) * sinP * capW;
      const z = signPow(cz, 0.68) * sinP * capD;

      // Drop lower in the back & sides, sit cleanly above brow in front
      let rimY = 0.14;
      if (cz < -0.2) rimY = THREE.MathUtils.lerp(0.14, 0.02, Math.min(1, (-cz - 0.2) / 0.8));
      else if (cz > 0.25) rimY = THREE.MathUtils.lerp(0.14, 0.20, Math.min(1, (cz - 0.25) / 0.75));

      const y = rimY + Math.pow(Math.max(0, cosP), 0.72) * (capH + 0.18 - rimY * 0.45);

      positions.push(x, y, z);
      tmpCol.copy(rootColor).lerp(midColor, (1 - tv) * 0.45);
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }
  const stride = uSegs + 1;
  for (let v = 0; v < vSegs; v++) {
    for (let u = 0; u < uSegs; u++) {
      const a = v * stride + u;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const capVertEnd = (vSegs + 1) * stride;
  vertexOffset += capVertEnd;

  // Deterministic pseudo-random helper
  let seed = 77;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // Custom curved, tapered 5-sided hair clump builder
  const addClump = (origin, dir, upCurve, length, baseRadius, twist = 0) => {
    const segs = 6;
    const sides = 5;
    const forward = dir.clone().normalize();
    const refUp = Math.abs(forward.y) > 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(forward, refUp).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();

    const ringStart = vertexOffset;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const taper = Math.pow(1 - t, 0.86) * baseRadius;
      const arch = Math.sin(t * Math.PI * 0.88) * upCurve;
      const center = origin.clone()
        .addScaledVector(forward, t * length)
        .addScaledVector(up, arch - t * t * 0.032);

      const twistAng = t * twist;
      tmpCol.copy(rootColor).lerp(midColor, Math.min(1, t * 1.45));
      if (t > 0.42) tmpCol.lerp(tipColor, (t - 0.42) / 0.58);

      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2 + twistAng;
        const flat = k % 2 === 0 ? 1.15 : 0.78;
        const p = center.clone()
          .addScaledVector(right, Math.cos(a) * taper * flat)
          .addScaledVector(up, Math.sin(a) * taper * 0.86);
        positions.push(p.x, p.y, p.z);
        colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }
    for (let s = 0; s < segs; s++) {
      for (let k = 0; k < sides; k++) {
        const kn = (k + 1) % sides;
        const a = ringStart + s * sides + k;
        const b = ringStart + s * sides + kn;
        const c = ringStart + (s + 1) * sides + k;
        const d = ringStart + (s + 1) * sides + kn;
        indices.push(a, c, b, b, c, d);
      }
    }
    vertexOffset += (segs + 1) * sides;
  };

  // Layer 1: 12 sleek swept-back side clumps hugging the temples
  for (let i = 0; i < 12; i++) {
    const side = i < 6 ? -1 : 1;
    const idx = i % 6;
    const z = -0.20 + idx * 0.082;
    const y = 0.21 + (idx % 2) * 0.055;
    addClump(
      new THREE.Vector3(side * 0.24, y, z),
      new THREE.Vector3(side * 0.34, 0.62 + (rand() - 0.5) * 0.22, -0.72 + (rand() - 0.5) * 0.18),
      0.032 + rand() * 0.02,
      0.19 + rand() * 0.06,
      0.064 + rand() * 0.015,
      side * (0.25 + rand() * 0.25)
    );
  }

  // Layer 2: 14 medium layered back clumps
  for (let i = 0; i < 14; i++) {
    const a = -1.08 + (i / 13) * 2.16;
    const x = Math.sin(a) * 0.25;
    const z = -Math.cos(a) * 0.24 - 0.04;
    const y = 0.15 + (i % 3) * 0.065;
    addClump(
      new THREE.Vector3(x, y, z),
      new THREE.Vector3(Math.sin(a) * 0.38, 0.12 + rand() * 0.42, -0.88),
      0.04 + rand() * 0.025,
      0.23 + rand() * 0.08,
      0.072 + rand() * 0.018,
      (rand() - 0.5) * 0.5
    );
  }

  // Layer 3: 17 full, spiky anime crown locks swept up & back
  for (let i = 0; i < 17; i++) {
    const row = i < 9 ? 0 : 1;
    const col = row === 0 ? i : i - 9;
    const count = row === 0 ? 9 : 8;
    const x = -0.24 + (col / (count - 1)) * 0.48 + (rand() - 0.5) * 0.025;
    const z = row === 0 ? 0.12 + (rand() - 0.5) * 0.04 : -0.06 + (rand() - 0.5) * 0.05;
    const y = 0.31 + (1 - Math.abs(x) * 2.0) * 0.04;
    addClump(
      new THREE.Vector3(x, y, z),
      new THREE.Vector3(x * 0.85 + (rand() - 0.5) * 0.18, 0.92, -0.45 - row * 0.28 + (rand() - 0.5) * 0.15),
      0.042 + rand() * 0.032,
      0.28 + rand() * 0.10,
      0.078 + rand() * 0.022,
      (rand() - 0.5) * 0.65
    );
  }

  // Layer 4: 7 clean anime bangs sitting strictly in front of the forehead
  const bangXs = [-0.24, -0.16, -0.08, 0.0, 0.08, 0.16, 0.24];
  bangXs.forEach((bx, idx) => {
    const isOuter = idx === 0 || idx === 6;
    const isMid = idx === 2 || idx === 4;
    addClump(
      new THREE.Vector3(bx, 0.295, 0.245),
      new THREE.Vector3(bx * 0.28, isOuter ? -0.68 : -0.46, 0.72),
      0.028,
      isOuter ? 0.19 : isMid ? 0.145 : 0.125,
      isOuter ? 0.064 : 0.056,
      (idx - 3) * 0.12
    );
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Weld scalp-cap seam normals at u=0 and u=uSegs so there is zero vertical lighting seam on the forehead
  const nArr = geo.attributes.normal.array;
  for (let v = 0; v <= vSegs; v++) {
    const i0 = (v * stride) * 3;
    const i1 = (v * stride + uSegs) * 3;
    const nx = nArr[i0] + nArr[i1];
    const ny = nArr[i0 + 1] + nArr[i1 + 1];
    const nz = nArr[i0 + 2] + nArr[i1 + 2];
    const len = Math.hypot(nx, ny, nz) || 1;
    nArr[i0] = nArr[i1] = nx / len;
    nArr[i0 + 1] = nArr[i1 + 1] = ny / len;
    nArr[i0 + 2] = nArr[i1 + 2] = nz / len;
  }
  geo.attributes.normal.needsUpdate = true;

  return geo;
}

/**
 * Classic blocky Roblox-style hand/fist with subtle thumb and setCurl hook for combat poses.
 */
function createArticulatedHand(skinMat, side = 1) {
  const wrist = new THREE.Group();

  const fist = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), skinMat);
  fist.position.set(0, -0.09, 0.0);
  fist.castShadow = true;
  fist.receiveShadow = true;
  wrist.add(fist);

  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.09), skinMat);
  thumb.position.set(-0.115 * side, -0.07, 0.08);
  thumb.rotation.set(0.2, 0, -0.15 * side);
  thumb.castShadow = true;
  wrist.add(thumb);

  wrist.userData.setCurl = (amount) => {
    const scale = THREE.MathUtils.lerp(1.0, 0.94, amount);
    fist.scale.set(1.0, scale, 1.0 + amount * 0.05);
    thumb.rotation.x = THREE.MathUtils.lerp(0.18, 0.65, amount);
  };
  wrist.userData.setCurl(0);

  return wrist;
}

export default function App() {
  const mountRef = useRef(null);
  const triggerAttackRef = useRef(() => {});
  const resetCamRef = useRef(() => {});
  const [giEnabled, setGiEnabled] = useState(true);
  const [wireEnabled, setWireEnabled] = useState(false);
  const [combatLabel, setCombatLabel] = useState('Idle');
  const giRef = useRef(true);
  const wireRef = useRef(false);

  useEffect(() => { giRef.current = giEnabled; }, [giEnabled]);
  useEffect(() => { wireRef.current = wireEnabled; }, [wireEnabled]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const dom = renderer.domElement;
    dom.style.display = 'block';
    dom.style.width = '100%';
    dom.style.height = '100%';
    container.appendChild(dom);

    const anisotropy = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0c12);
    scene.fog = new THREE.FogExp2(0x0b0c12, 0.026);

    const baseFov = 40;
    const camera = new THREE.PerspectiveCamera(baseFov, width / height, 0.1, 100);

    // Procedural textures
    const faceMaps = createYujiFaceMaps(anisotropy);
    const hoodieMaps = createHoodieMaps(anisotropy);
    const pantsMap = createPantsMaps(anisotropy);
    const floorMaps = createArenaFloorMaps(anisotropy);
    const crackDecalTex = createCrackDecalTex(anisotropy);
    const smokePuffTex = createSmokePuffTex();
    const sparkStreakTex = createSparkStreakTex();
    const zipperTex = createZipperTexture();

    // Lighting
    const hemiLight = new THREE.HemisphereLight(0xd4dcf4, 0x1b1e2a, 0.92);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4ea, 1.85);
    keyLight.position.set(5.5, 9.5, 6.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 32;
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 9;
    keyLight.shadow.camera.top = 9;
    keyLight.shadow.camera.bottom = -9;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x88b4ff, 1.15);
    rimLight.position.set(-5.0, 5.2, -5.5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xffcfad, 0.42);
    fillLight.position.set(-4.5, 2.2, 4.5);
    scene.add(fillLight);

    const fxPointLight = new THREE.PointLight(0xff3818, 0, 18, 1.6);
    fxPointLight.position.set(0, 1.5, 0);
    scene.add(fxPointLight);

    // Arena
    const arenaFloor = new THREE.Mesh(
      new THREE.CircleGeometry(22, 64),
      new THREE.MeshStandardMaterial({
        map: floorMaps.map,
        bumpMap: floorMaps.bumpMap,
        bumpScale: 0.04,
        roughness: 0.34,
        metalness: 0.28
      })
    );
    arenaFloor.rotation.x = -Math.PI / 2;
    arenaFloor.receiveShadow = true;
    scene.add(arenaFloor);

    // Subtle arena perimeter ring
    const perimeter = new THREE.Mesh(
      new THREE.RingGeometry(11.8, 12.15, 64),
      new THREE.MeshBasicMaterial({ color: 0x26324d, side: THREE.DoubleSide })
    );
    perimeter.rotation.x = -Math.PI / 2;
    perimeter.position.y = 0.01;
    scene.add(perimeter);

    // Distant pillars for depth
    const pillarGeo = new THREE.BoxGeometry(1.1, 10, 1.1);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x151822, roughness: 0.85, metalness: 0.1 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const p = new THREE.Mesh(pillarGeo, pillarMat);
      p.position.set(Math.cos(a) * 14.5, 5, Math.sin(a) * 14.5);
      p.castShadow = true;
      p.receiveShadow = true;
      scene.add(p);
    }

    // === MODULO YUJI CHARACTER RIG ===
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xddb294,
      roughness: 0.62,
      metalness: 0.02
    });
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceMaps.colorMap,
      bumpMap: faceMaps.bumpMap,
      bumpScale: 0.026,
      roughnessMap: faceMaps.roughnessMap,
      roughness: 0.68,
      metalness: 0.04,
      emissive: new THREE.Color(0x2a0608),
      emissiveIntensity: 0
    });
    const hoodieMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hoodieMaps.map,
      bumpMap: hoodieMaps.bumpMap,
      bumpScale: 0.025,
      roughness: 0.92,
      metalness: 0.04
    });
    const cuffMat = new THREE.MeshStandardMaterial({
      color: 0x12141a,
      roughness: 0.94,
      metalness: 0.04
    });
    const pantsMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pantsMap,
      roughness: 0.84,
      metalness: 0.05
    });
    const shoeMat = new THREE.MeshStandardMaterial({
      color: 0x1b1e25,
      roughness: 0.72,
      metalness: 0.1
    });
    const soleMat = new THREE.MeshStandardMaterial({
      color: 0xd5d8de,
      roughness: 0.65,
      metalness: 0.05
    });
    const undercutMat = new THREE.MeshStandardMaterial({
      color: 0x171216,
      roughness: 0.92,
      metalness: 0.04
    });
    const hairMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.52,
      metalness: 0.05,
      side: THREE.DoubleSide
    });
    const zipperMat = new THREE.MeshStandardMaterial({
      map: zipperTex,
      roughness: 0.35,
      metalness: 0.75
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0xd6dbe2,
      roughness: 0.25,
      metalness: 0.9
    });

    const wireMaterials = [skinMat, faceMat, hoodieMat, cuffMat, pantsMat, shoeMat, undercutMat, hairMat];

    const yuji = new THREE.Group();
    scene.add(yuji);

    // Legs (Classic blocky Roblox-style legs)
    const createLeg = (side) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.24, 0.82, 0);

      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.66, 0.42), pantsMat);
      thigh.position.y = -0.34;
      thigh.castShadow = true;
      thigh.receiveShadow = true;
      leg.add(thigh);

      const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.54), shoeMat);
      shoe.position.set(0, -0.71, 0.05);
      shoe.castShadow = true;
      shoe.receiveShadow = true;
      leg.add(shoe);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.55), soleMat);
      sole.position.set(0, -0.79, 0.05);
      leg.add(sole);

      return leg;
    };

    const leftLeg = createLeg(-1);
    const rightLeg = createLeg(1);
    yuji.add(leftLeg, rightLeg);

    // Torso (Classic blocky hoodie)
    const torso = new THREE.Group();
    torso.position.y = 0.82;
    yuji.add(torso);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.86, 0.48), hoodieMat);
    chest.position.y = 0.43;
    chest.castShadow = true;
    chest.receiveShadow = true;
    torso.add(chest);

    const hem = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.1, 0.5), cuffMat);
    hem.position.y = 0.05;
    hem.castShadow = true;
    torso.add(hem);

    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.52), hoodieMat);
    collar.position.set(0, 0.84, -0.02);
    collar.castShadow = true;
    torso.add(collar);

    // Zipper strip & pull
    const zipperStrip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.82, 0.028), zipperMat);
    zipperStrip.position.set(0, 0.44, 0.246);
    torso.add(zipperStrip);

    const zipperPull = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.072, 0.02), metalMat);
    zipperPull.position.set(0, 0.72, 0.264);
    torso.add(zipperPull);

    // Head, Face, Fitted Undercut & Merged Hair
    const head = new THREE.Group();
    head.position.set(0, 1.15, 0.0);
    torso.add(head);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.28), skinMat);
    neck.position.y = -0.26;
    head.add(neck);

    const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.54), [
      skinMat, skinMat, undercutMat, skinMat, faceMat, undercutMat
    ]);
    headBox.castShadow = true;
    headBox.receiveShadow = true;
    head.add(headBox);

    // Clean fitted dark undercut wrap covering back & upper sides smoothly (no floating sticker look)
    const backUndercut = new THREE.Mesh(new THREE.BoxGeometry(0.576, 0.34, 0.26), undercutMat);
    backUndercut.position.set(0, 0.03, -0.155);
    backUndercut.castShadow = true;
    head.add(backUndercut);

    const sideUndercut = new THREE.Mesh(new THREE.BoxGeometry(0.578, 0.22, 0.34), undercutMat);
    sideUndercut.position.set(0, 0.11, -0.09);
    head.add(sideUndercut);

    // Merged spiky pink hair (fitted superellipse cap + 50 curved, tapered clumps, zero corner clipping)
    const hairMesh = new THREE.Mesh(createMergedYujiHairGeometry(), hairMat);
    hairMesh.position.set(0, 0.0, 0.0);
    hairMesh.castShadow = true;
    hairMesh.receiveShadow = true;
    head.add(hairMesh);

    // Arms & Blocky Hands
    const createArm = (side) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.64, 0.74, 0);

      const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.64, 0.32), hoodieMat);
      sleeve.position.y = -0.24;
      sleeve.castShadow = true;
      sleeve.receiveShadow = true;
      arm.add(sleeve);

      const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.09, 0.33), cuffMat);
      cuff.position.y = -0.55;
      arm.add(cuff);

      const wrist = createArticulatedHand(skinMat, side);
      wrist.position.y = -0.58;
      arm.add(wrist);
      arm.userData.wrist = wrist;
      return arm;
    };

    const leftArm = createArm(-1);
    const rightArm = createArm(1);
    torso.add(leftArm, rightArm);

    // === ATTACK VFX SYSTEMS (AAA PROCEDURAL GLSL & DESTRUCTION PHYSICS) ===
    const disposableGeos = [];
    const disposableMats = [];
    const trackGeo = (g) => { disposableGeos.push(g); return g; };
    const trackMat = (m) => { disposableMats.push(m); return m; };

    const easeInQuad = (x) => x * x;
    const easeOutExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));

    // Brief crimson anime motion-smear ribbons attached to forearms (visible ONLY on fast swings)
    const createArmSmear = (arm) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.35, -0.05),
        new THREE.Vector3(0, -0.62, 0.14),
        new THREE.Vector3(0, -0.82, 0.68),
        new THREE.Vector3(0, -0.78, 1.12)
      ]);
      const pts = curve.getPoints(16);
      const pos = [];
      const uvs = [];
      const idx = [];
      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const w = 0.22 * Math.sin(t * Math.PI);
        const p = pts[i];
        pos.push(p.x - w * 0.35, p.y - w, p.z, p.x + w * 0.35, p.y + w, p.z);
        uvs.push(t, 0, t, 1);
      }
      for (let i = 0; i < 16; i++) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const geo = trackGeo(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();

      const mat = trackMat(new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uOpacity: { value: 0 } },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            float edge = sin(vUv.y * 3.14159265);
            float trail = pow(1.0 - vUv.x, 1.35) * smoothstep(0.0, 0.22, vUv.x);
            vec3 col = mix(vec3(0.95, 0.05, 0.22), vec3(1.0, 0.92, 0.94), edge * (1.0 - vUv.x) * 0.75);
            gl_FragColor = vec4(col * 1.9, edge * trail * uOpacity);
          }
        `
      }));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      arm.add(mesh);
      return { mesh, mat };
    };
    const rightArmSmear = createArmSmear(rightArm);
    const leftArmSmear = createArmSmear(leftArm);

    const createFireShaderMat = (speed = 5.5, intensity = 1.85) =>
      trackMat(new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uSpeed: { value: speed },
          uIntensity: { value: intensity }
        },
        vertexShader: `
          varying vec2 vUv;
          uniform float uTime;
          uniform float uSpeed;
          void main() {
            vUv = uv;
            vec3 p = position;
            float turb = sin(uv.y * 8.0 - uTime * uSpeed * 1.4) * 0.045 * uv.y;
            p += normal * turb;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }
        `,
        fragmentShader: `
          ${NOISE_GLSL}
          uniform float uTime;
          uniform float uOpacity;
          uniform float uSpeed;
          uniform float uIntensity;
          varying vec2 vUv;
          void main() {
            vec2 uv1 = vec2(vUv.x * 3.8, vUv.y * 3.2 - uTime * uSpeed);
            vec2 uv2 = vec2(vUv.x * 7.2 + 1.4, vUv.y * 5.6 - uTime * uSpeed * 1.65);
            float n = fbm(uv1) * 0.65 + fbm(uv2) * 0.35;
            float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
            float tail = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.22, vUv.y);
            float shape = n * edge * tail;
            float alpha = smoothstep(0.12, 0.62, shape) * uOpacity;
            if (alpha < 0.01) discard;
            vec3 ember = vec3(0.29, 0.027, 0.0);
            vec3 orange = vec3(1.0, 0.28, 0.0);
            vec3 gold = vec3(1.0, 0.86, 0.4);
            vec3 whiteHot = vec3(1.0, 0.98, 0.92) * 2.2;
            vec3 col = mix(ember, orange, smoothstep(0.12, 0.34, shape));
            col = mix(col, gold, smoothstep(0.32, 0.56, shape));
            col = mix(col, whiteHot, smoothstep(0.54, 0.82, shape));
            gl_FragColor = vec4(col * uIntensity, alpha);
          }
        `
      }));

    const createRazorSlashMat = () =>
      trackMat(new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uWhiteFlash: { value: 0 } },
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
          uniform float uWhiteFlash;
          varying vec2 vUv;
          void main() {
            float needle = pow(max(0.0, sin(vUv.x * 3.14159265)), 1.6);
            float streak = fbm(vec2(vUv.x * 16.0 - uTime * 9.0, vUv.y * 2.5));
            float trailingErode = smoothstep(0.04, 0.58 + streak * 0.28, vUv.y);
            float leadingEdge = smoothstep(0.76, 0.98, vUv.y);
            float outerBleed = smoothstep(0.0, 0.45, vUv.y) * (1.0 - leadingEdge);
            vec3 crimsonDeep = vec3(0.48, 0.0, 0.09);
            vec3 crimsonBright = vec3(1.0, 0.0, 0.24);
            vec3 col = mix(crimsonDeep, crimsonBright, outerBleed);
            col = mix(col, vec3(1.0, 0.97, 0.98) * 2.15, clamp(leadingEdge + uWhiteFlash, 0.0, 1.0));
            float alpha = needle * trailingErode * smoothstep(1.0, 0.92, vUv.y) * uOpacity;
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(col, alpha);
          }
        `
      }));

    const createShockShellMat = (colorHex = 0xff2848) =>
      trackMat(new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uColor: { value: new THREE.Color(colorHex) }
        },
        vertexShader: `
          varying vec2 vUv; varying vec3 vNorm; varying vec3 vView;
          void main() {
            vUv = uv;
            vNorm = normalize(normalMatrix * normal);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vView = -mv.xyz;
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform float uTime; uniform float uOpacity; uniform vec3 uColor;
          varying vec2 vUv; varying vec3 vNorm; varying vec3 vView;
          void main() {
            float fres = pow(max(0.0, 1.0 - abs(dot(normalize(vNorm), normalize(vView)))), 1.85);
            float rimBand = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.14, vUv.y);
            float shimmer = 0.78 + 0.22 * sin(vUv.x * 26.0 - uTime * 28.0);
            vec3 col = mix(uColor, vec3(1.0, 0.96, 0.92), fres * 0.65);
            gl_FragColor = vec4(col * 1.9 * shimmer, rimBand * (0.18 + fres * 0.85) * uOpacity);
          }
        `
      }));

    const createRazorCrescentGeo = (radius = 1.35, arc = Math.PI * 0.88, maxWidth = 0.44, segs = 36) => {
      const positions = [];
      const uvs = [];
      const indices = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const a = (t - 0.5) * arc;
        const w = maxWidth * Math.pow(Math.max(0, Math.sin(t * Math.PI)), 1.55);
        const ix = Math.sin(a) * (radius - w * 0.4);
        const iy = Math.cos(a) * (radius - w * 0.4) - radius * 0.72;
        const ox = Math.sin(a) * (radius + w * 0.6);
        const oy = Math.cos(a) * (radius + w * 0.6) - radius * 0.72;
        const iz = Math.sin(t * Math.PI) * 0.08;
        positions.push(ix, iy, 0, ox, oy, iz);
        uvs.push(t, 0, t, 1);
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return trackGeo(geo);
    };

    const createTaperedRibbonGeo = (curve, width = 0.24, segs = 22) => {
      const pts = curve.getPoints(segs);
      const positions = [];
      const uvs = [];
      const indices = [];
      const side = new THREE.Vector3();
      const tangent = new THREE.Vector3();
      const up = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        curve.getTangent(t, tangent);
        side.crossVectors(tangent, up);
        if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
        side.normalize();
        const w = width * Math.pow(Math.max(0, Math.sin(t * Math.PI)), 0.75);
        const p = pts[i];
        positions.push(
          p.x - side.x * w, p.y - side.y * w, p.z - side.z * w,
          p.x + side.x * w, p.y + side.y * w, p.z + side.z * w
        );
        uvs.push(t, 0, t, 1);
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return trackGeo(geo);
    };

    // === 3D FRACTURED STONE DEBRIS (InstancedMesh) ===
    const MAX_DEBRIS = 48;
    const rawRockGeo = new THREE.IcosahedronGeometry(1, 0);
    const rPos = rawRockGeo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const vx = rPos.getX(i);
      const vy = rPos.getY(i);
      const vz = rPos.getZ(i);
      const s = 0.72 + Math.abs(Math.sin(vx * 4.3 + vy * 7.1 + vz * 2.9)) * 0.52;
      rPos.setXYZ(i, vx * s, vy * s * 0.82, vz * s);
    }
    rawRockGeo.computeVertexNormals();
    trackGeo(rawRockGeo);

    const rockMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0x2a2d36,
      roughness: 0.92,
      metalness: 0.14,
      flatShading: true
    }));
    const debrisMesh = new THREE.InstancedMesh(rawRockGeo, rockMat, MAX_DEBRIS);
    debrisMesh.castShadow = true;
    debrisMesh.receiveShadow = true;
    debrisMesh.frustumCulled = false;
    scene.add(debrisMesh);

    const debrisState = Array.from({ length: MAX_DEBRIS }, () => ({
      active: false, age: 0, life: 2.2,
      x: 0, y: -20, z: 0, vx: 0, vy: 0, vz: 0,
      rx: 0, ry: 0, rz: 0, vrx: 0, vry: 0, vrz: 0, radius: 0.12
    }));
    let debrisCursor = 0;
    const _dummy = new THREE.Object3D();

    const spawnDebrisBurst = (x, z, count = 20, power = 1.0, spread = 0.55) => {
      for (let i = 0; i < count; i++) {
        const d = debrisState[debrisCursor];
        debrisCursor = (debrisCursor + 1) % MAX_DEBRIS;
        const a = Math.random() * Math.PI * 2;
        const spd = (2.6 + Math.random() * 5.8) * power;
        d.active = true;
        d.age = 0;
        d.life = 2.0 + Math.random() * 0.5;
        d.radius = 0.08 + Math.random() * 0.13;
        d.x = x + Math.cos(a) * spread * Math.random();
        d.y = d.radius + 0.08;
        d.z = z + Math.sin(a) * spread * Math.random();
        d.vx = Math.cos(a) * spd;
        d.vy = (4.2 + Math.random() * 6.5) * power;
        d.vz = Math.sin(a) * spd;
        d.rx = Math.random() * Math.PI;
        d.ry = Math.random() * Math.PI;
        d.rz = Math.random() * Math.PI;
        d.vrx = (Math.random() - 0.5) * 14;
        d.vry = (Math.random() - 0.5) * 14;
        d.vrz = (Math.random() - 0.5) * 14;
      }
    };

    // === VOLUMETRIC SMOKE PLUME POOL ===
    const MAX_SMOKE = 42;
    const smokePool = Array.from({ length: MAX_SMOKE }, () => {
      const m = trackMat(new THREE.SpriteMaterial({
        map: smokePuffTex,
        color: 0x26242a,
        transparent: true,
        opacity: 0,
        depthWrite: false
      }));
      const sp = new THREE.Sprite(m);
      sp.visible = false;
      scene.add(sp);
      return { sprite: sp, mat: m, active: false, age: 0, life: 1.2, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s0: 0.6, s1: 2.8, alpha0: 0.55, rot: 0, vrot: 0 };
    });
    let smokeCursor = 0;
    const spawnSmoke = (x, y, z, colorHex = 0x262228, count = 4, speed = 2.4, s0 = 0.7, s1 = 3.0, alpha0 = 0.52) => {
      for (let i = 0; i < count; i++) {
        const s = smokePool[smokeCursor];
        smokeCursor = (smokeCursor + 1) % MAX_SMOKE;
        const a = Math.random() * Math.PI * 2;
        const spd = (0.35 + Math.random() * 0.85) * speed;
        s.active = true;
        s.age = 0;
        s.life = 0.85 + Math.random() * 0.65;
        s.x = x + (Math.random() - 0.5) * 0.45;
        s.y = y + Math.random() * 0.25;
        s.z = z + (Math.random() - 0.5) * 0.45;
        s.vx = Math.cos(a) * spd;
        s.vy = 0.65 + Math.random() * 1.35;
        s.vz = Math.sin(a) * spd;
        s.s0 = s0 * (0.8 + Math.random() * 0.4);
        s.s1 = s1 * (0.8 + Math.random() * 0.45);
        s.alpha0 = alpha0;
        s.rot = Math.random() * Math.PI * 2;
        s.vrot = (Math.random() - 0.5) * 1.2;
        s.mat.color.setHex(colorHex);
        s.mat.rotation = s.rot;
        s.sprite.position.set(s.x, s.y, s.z);
        s.sprite.scale.setScalar(s.s0);
        s.sprite.visible = true;
      }
    };

    // === VELOCITY-ALIGNED HOT SPARK STREAKS POOL ===
    const MAX_SPARKS = 84;
    const sparkGeo = trackGeo(new THREE.PlaneGeometry(1, 0.14));
    const sparkPool = Array.from({ length: MAX_SPARKS }, () => {
      const m = trackMat(new THREE.MeshBasicMaterial({
        map: sparkStreakTex,
        color: 0xff5522,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      }));
      const mesh = new THREE.Mesh(sparkGeo, m);
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, mat: m, active: false, age: 0, life: 0.45, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, grav: 16, bounce: 0.42 };
    });
    let sparkCursor = 0;
    const _sparkDir = new THREE.Vector3();
    const _xAxis = new THREE.Vector3(1, 0, 0);
    const spawnSpark = (cfg) => {
      const s = sparkPool[sparkCursor];
      sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
      s.active = true;
      s.age = 0;
      s.life = cfg.life ?? 0.48;
      s.x = cfg.x ?? 0;
      s.y = cfg.y ?? 1.0;
      s.z = cfg.z ?? 0;
      s.vx = cfg.vx ?? 0;
      s.vy = cfg.vy ?? 0;
      s.vz = cfg.vz ?? 0;
      s.grav = cfg.grav ?? 15.0;
      s.bounce = cfg.bounce ?? 0.42;
      s.mat.color.setHex(cfg.color ?? 0xff4422);
      s.mat.opacity = 1.0;
      s.mesh.visible = true;
    };

    // 1. [SPACE] PUNCH — Black Flash / Divergent Fist
    const punchAuraMat = createShockShellMat(0xff1133);
    const punchAura = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.42, 20, 16)), punchAuraMat);
    punchAura.position.set(0, -0.04, 0.06);
    punchAura.visible = false;
    rightArm.userData.wrist.add(punchAura);

    const blackFlashCore = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.32, 18, 14)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0x050103, transparent: true, opacity: 0 }))
    );
    blackFlashCore.visible = false;
    scene.add(blackFlashCore);

    const punchConeMat1 = createShockShellMat(0xff1133);
    const punchConeMat2 = createShockShellMat(0xffffff);
    const punchCone1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 1.05, 1.75, 24, 1, true)), punchConeMat1);
    const punchCone2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 1.45, 2.25, 24, 1, true)), punchConeMat2);
    punchCone1.visible = false;
    punchCone2.visible = false;
    scene.add(punchCone1, punchCone2);

    const LIGHTNING_COUNT = 8;
    const LIGHTNING_SEGS = 9;
    const lightningGroup = new THREE.Group();
    lightningGroup.visible = false;
    scene.add(lightningGroup);
    const lightningLines = Array.from({ length: LIGHTNING_COUNT }, (_, i) => {
      const geo = trackGeo(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((LIGHTNING_SEGS + 1) * 3), 3));
      const mat = trackMat(new THREE.LineBasicMaterial({
        color: i % 3 === 0 ? 0x0d0206 : 0xff1133,
        transparent: true,
        opacity: 0,
        blending: i % 3 === 0 ? THREE.NormalBlending : THREE.AdditiveBlending
      }));
      const line = new THREE.Line(geo, mat);
      lightningGroup.add(line);
      return { line, geo, mat };
    });
    let lightningRegenTimer = 0;
    const regenLightning = () => {
      lightningLines.forEach((l, idx) => {
        const arr = l.geo.attributes.position.array;
        const baseA = (idx / LIGHTNING_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
        const elev = (Math.random() - 0.5) * 1.15;
        const maxR = 1.4 + Math.random() * 1.15;
        for (let s = 0; s <= LIGHTNING_SEGS; s++) {
          const t = s / LIGHTNING_SEGS;
          const r = t * maxR;
          const jit = s === 0 ? 0 : (Math.random() - 0.5) * 0.42 * (1 - t * 0.3);
          arr[s * 3] = Math.cos(baseA) * r + jit;
          arr[s * 3 + 1] = elev * r + (s === 0 ? 0 : (Math.random() - 0.5) * 0.38);
          arr[s * 3 + 2] = Math.sin(baseA) * r + jit;
        }
        l.geo.attributes.position.needsUpdate = true;
      });
    };

    // 2. [Q] DISMANTLE — 1 Primary + 2 Offset Echo Razor Shrine Crescents
    const dismantleGeo = createRazorCrescentGeo(1.42, Math.PI * 0.9, 0.44, 36);
    const dismantleGroup = new THREE.Group();
    scene.add(dismantleGroup);
    const dismantleSlashes = Array.from({ length: 3 }, (_, i) => {
      const mat = createRazorSlashMat();
      const mesh = new THREE.Mesh(dismantleGeo, mat);
      mesh.rotation.z = i === 0 ? 0.38 : i === 1 ? -0.32 : 0.68;
      mesh.visible = false;
      dismantleGroup.add(mesh);
      return { mesh, mat, active: false, speed: i === 0 ? 15.5 : 13.5, vx: 0, vz: 0, age: 0, chipTimer: 0 };
    });

    // 3. [F] CLEAVE — 12 Razor-Thin Crisscrossing Slash Planes
    const cleaveGeo = createRazorCrescentGeo(1.75, Math.PI * 0.88, 0.3, 30);
    const cleaveGroup = new THREE.Group();
    cleaveGroup.visible = false;
    scene.add(cleaveGroup);
    const cleaveBlades = Array.from({ length: 12 }, (_, i) => {
      const mat = createRazorSlashMat();
      const blade = new THREE.Mesh(cleaveGeo, mat);
      blade.position.set((Math.random() - 0.5) * 0.85, 0.9 + Math.random() * 1.15, (Math.random() - 0.5) * 0.85);
      blade.rotation.set((Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 0.9, (i / 12) * Math.PI * 2);
      cleaveGroup.add(blade);
      return { mesh: blade, mat, active: false, age: 0, dur: 0.28 };
    });

    // 4. [E] FUGA — Organic Flame Bow, Spear-Arrow, Dome & Pillar
    const fugaBowGroup = new THREE.Group();
    fugaBowGroup.visible = false;
    scene.add(fugaBowGroup);

    const fugaBowRibbons = [];
    for (let i = 0; i < 10; i++) {
      const spread = (i - 4.5) * 0.045;
      const bowCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(spread * 1.5, -1.08 + Math.abs(spread) * 0.8, -0.36),
        new THREE.Vector3(spread * 0.6, -0.48, 0.16 + (i % 2) * 0.08),
        new THREE.Vector3(0, 0, 0.34 + (i % 3) * 0.04),
        new THREE.Vector3(-spread * 0.6, 0.48, 0.16 + (i % 2) * 0.08),
        new THREE.Vector3(-spread * 1.5, 1.08 - Math.abs(spread) * 0.8, -0.36)
      ]);
      const mat = createFireShaderMat(6.2 + (i % 3) * 1.1, 1.9);
      const ribbon = new THREE.Mesh(createTaperedRibbonGeo(bowCurve, 0.14 + (i % 2) * 0.05, 22), mat);
      fugaBowGroup.add(ribbon);
      fugaBowRibbons.push(mat);
    }

    const bowStringGeo = trackGeo(new THREE.BufferGeometry());
    bowStringGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 1.04, -0.36, 0, 0, -0.82, 0, -1.04, -0.36]), 3));
    const bowStringMat = trackMat(new THREE.LineBasicMaterial({ color: 0xfff5d6, transparent: true, opacity: 0.95 }));
    const bowString = new THREE.Line(bowStringGeo, bowStringMat);
    fugaBowGroup.add(bowString);

    const fugaArrowGroup = new THREE.Group();
    fugaArrowGroup.visible = false;
    scene.add(fugaArrowGroup);

    const arrowBladeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, -1.25),
      new THREE.Vector3(0, 0, 0.35),
      new THREE.Vector3(0, 0, 1.85)
    ]);
    const arrowCoreMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xfff8e0, transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false
    }));
    const arrowCore1 = new THREE.Mesh(createTaperedRibbonGeo(arrowBladeCurve, 0.095, 16), arrowCoreMat);
    const arrowCore2 = new THREE.Mesh(createTaperedRibbonGeo(arrowBladeCurve, 0.095, 16), arrowCoreMat);
    arrowCore2.rotation.z = Math.PI / 2;
    fugaArrowGroup.add(arrowCore1, arrowCore2);

    const arrowSheaths = [0, 1, 2].map((idx) => {
      const sPts = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14;
        const r = 0.06 + Math.sin(t * Math.PI) * 0.24;
        const a = t * Math.PI * 2.2 + (idx * Math.PI * 2) / 3;
        sPts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, -1.15 + t * 2.85));
      }
      const mat = createFireShaderMat(7.8 + idx * 1.4, 2.05);
      const m = new THREE.Mesh(createTaperedRibbonGeo(new THREE.CatmullRomCurve3(sPts), 0.16, 22), mat);
      fugaArrowGroup.add(m);
      return { mesh: m, mat, dir: idx % 2 === 0 ? 1 : -1 };
    });

    const arrowCollarMat = createShockShellMat(0xffaa33);
    const arrowCollar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.56, 0.88, 22, 1, true)), arrowCollarMat);
    arrowCollar.rotation.x = Math.PI / 2;
    arrowCollar.position.z = 1.05;
    fugaArrowGroup.add(arrowCollar);

    const fugaDomeMat = createFireShaderMat(4.8, 1.9);
    const fugaDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(2.6, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.55)), fugaDomeMat);
    fugaDome.visible = false;
    scene.add(fugaDome);

    const fugaPillarMat = createFireShaderMat(7.2, 2.0);
    const fugaPillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.9, 1.55, 11.5, 32, 20, true)), fugaPillarMat);
    fugaPillar.position.y = 5.75;
    fugaPillar.visible = false;
    scene.add(fugaPillar);

    const fugaFloorSlivers = [0, 1].map((i) => {
      const m = createRazorSlashMat();
      const mesh = new THREE.Mesh(dismantleGeo, m);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = i * Math.PI;
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, mat: m };
    });

    const crackDecal = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(6.4, 6.4)),
      trackMat(new THREE.MeshBasicMaterial({
        map: crackDecalTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2
      }))
    );
    crackDecal.rotation.x = -Math.PI / 2;
    crackDecal.position.y = 0.022;
    crackDecal.visible = false;
    scene.add(crackDecal);
    let crackLife = 0;

    const shockShells = Array.from({ length: 4 }, () => {
      const mat = createShockShellMat(0xff3818);
      const mesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.0, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.52)), mat);
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, mat, active: false, scale: 0.4, speed: 12, alpha: 0, fade: 2.0 };
    });
    const spawnShockShell = (x, z, colorHex = 0xff2244, startScale = 0.5, speed = 11.5, fade = 2.0, alpha = 0.92) => {
      const sw = shockShells.find((s) => !s.active) || shockShells[0];
      sw.active = true;
      sw.scale = startScale;
      sw.speed = speed;
      sw.fade = fade;
      sw.alpha = alpha;
      sw.mat.uniforms.uColor.value.setHex(colorHex);
      sw.mat.uniforms.uOpacity.value = alpha;
      sw.mesh.position.set(x, 0.02, z);
      sw.mesh.scale.set(startScale, startScale * 0.55, startScale);
      sw.mesh.visible = true;
    };

    // === CONTROLS, CAMERA & COMBAT STATE ===
    const keys = { w: false, a: false, s: false, d: false };
    let isDragging = false;
    const prev = { x: 0, y: 0 };
    const targetRot = { x: 0.24, y: 0.42 };
    const currentRot = { x: 0.24, y: 0.42 };
    let targetZoom = 5.4;
    let currentZoom = 5.4;
    const camFollow = new THREE.Vector3(0, 1.38, 0);
    const _orbitPos = new THREE.Vector3();

    let combatState = 'idle';
    let attackTimer = 0;
    let hitStopTimer = 0;
    let impactTriggered = false;
    let secondaryTriggered = false;
    let cleaveBeats = [false, false, false, false];
    let lungeApplied = 0;
    let trauma = 0;
    let fovPunch = 0;
    let ambientDim = 0;
    let squashY = 1.0;
    let headTilt = 0;
    let simTime = 0;

    const resetArmSmears = () => {
      rightArmSmear.mesh.visible = false;
      rightArmSmear.mat.uniforms.uOpacity.value = 0;
      leftArmSmear.mesh.visible = false;
      leftArmSmear.mat.uniforms.uOpacity.value = 0;
    };

    const fireCleaveBatch = (startIdx, endIdx, cx, cz, shakeAmt) => {
      trauma = Math.min(1, trauma + shakeAmt);
      for (let i = startIdx; i < endIdx; i++) {
        const cb = cleaveBlades[i];
        cb.active = true;
        cb.age = 0;
        cb.dur = 0.28;
        cb.mesh.scale.setScalar(0.68);
        cb.mat.uniforms.uOpacity.value = 1.0;
        cb.mat.uniforms.uWhiteFlash.value = 1.0;
        for (let k = 0; k < 4; k++) {
          spawnSpark({
            x: cx + (Math.random() - 0.5) * 1.4,
            y: 1.05 + (Math.random() - 0.5) * 1.0,
            z: cz + (Math.random() - 0.5) * 1.2,
            vx: (Math.random() - 0.5) * 9.0,
            vy: 1.2 + Math.random() * 4.8,
            vz: (Math.random() - 0.5) * 9.0,
            color: k === 0 ? 0xffffff : 0xff003c, life: 0.38
          });
        }
      }
    };

    const triggerAttack = (type) => {
      // Allow re-triggering Dismantle / Cleave cleanly even mid-recovery
      const canRetrigger =
        combatState === 'idle' ||
        ((type === 'dismantle' || type === 'cleave') &&
          ((combatState === 'dismantle' && attackTimer >= 0.65) ||
            (combatState === 'cleave' && attackTimer >= 1.02)));
      if (!canRetrigger) return;

      // Clean transient attack visuals & scale before starting next attack
      resetArmSmears();
      dismantleSlashes.forEach((ds) => { ds.active = false; ds.mesh.visible = false; });
      cleaveGroup.visible = false;
      cleaveBlades.forEach((cb) => { cb.active = false; cb.mat.uniforms.uOpacity.value = 0; });
      squashY = 1.0;
      lungeApplied = 0;

      combatState = type;
      attackTimer = 0;
      hitStopTimer = 0;
      impactTriggered = false;
      secondaryTriggered = false;
      cleaveBeats = [false, false, false, false];
      const fwdX = Math.sin(yuji.rotation.y);
      const fwdZ = Math.cos(yuji.rotation.y);

      const labelMap = {
        punch: 'Black Flash',
        dismantle: 'Dismantle',
        cleave: 'Cleave',
        fuga: 'Fuga — Open'
      };
      setCombatLabel(labelMap[type] || 'Attack');

      if (type === 'punch') {
        punchAura.visible = true;
      } else if (type === 'dismantle') {
        dismantleSlashes.forEach((ds) => {
          ds.active = false;
          ds.mesh.visible = false;
        });
      } else if (type === 'cleave') {
        cleaveGroup.visible = true;
        cleaveGroup.position.set(yuji.position.x + fwdX * 2.25, 0, yuji.position.z + fwdZ * 2.25);
        cleaveGroup.rotation.y = yuji.rotation.y;
        cleaveBlades.forEach((cb) => {
          cb.active = false;
          cb.age = 0;
          cb.mat.uniforms.uOpacity.value = 0;
        });
      } else if (type === 'fuga') {
        fugaBowGroup.visible = true;
        fugaBowGroup.position.set(yuji.position.x + fwdX * 0.85, 1.48, yuji.position.z + fwdZ * 0.85);
        fugaBowGroup.rotation.y = yuji.rotation.y;
        fugaArrowGroup.visible = true;
        fugaArrowGroup.scale.setScalar(0.2);
        fugaArrowGroup.position.copy(fugaBowGroup.position);
        fugaArrowGroup.rotation.y = yuji.rotation.y;
      }
    };

    triggerAttackRef.current = triggerAttack;
    resetCamRef.current = () => {
      targetRot.x = 0.24;
      targetRot.y = 0.42;
      targetZoom = 5.4;
    };

    const onDown = (e) => { isDragging = true; prev.x = e.clientX; prev.y = e.clientY; };
    const onMove = (e) => {
      if (!isDragging) return;
      targetRot.y -= (e.clientX - prev.x) * 0.0075;
      targetRot.x = THREE.MathUtils.clamp(targetRot.x + (e.clientY - prev.y) * 0.006, 0.04, 1.25);
      prev.x = e.clientX;
      prev.y = e.clientY;
    };
    const onUp = () => { isDragging = false; };
    const onWheel = (e) => {
      e.preventDefault();
      targetZoom = THREE.MathUtils.clamp(targetZoom + e.deltaY * 0.005, 2.2, 13.5);
    };

    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (k in keys) keys[k] = true;
      if (e.code === 'Space') { e.preventDefault(); triggerAttack('punch'); }
      if (k === 'e') triggerAttack('dismantle');
      if (k === 'f') triggerAttack('cleave');
      if (k === 'l') triggerAttack('fuga');
    };
    const onKeyUp = (e) => {
      const k = e.key.toLowerCase();
      if (k in keys) keys[k] = false;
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
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    // === MAIN ANIMATION LOOP ===
    const clock = new THREE.Clock();
    let frameId = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const rawDt = Math.min(clock.getDelta(), 0.05);
      simTime += rawDt;

      // Sync toggles
      wireMaterials.forEach((m) => { m.wireframe = wireRef.current; });

      trauma = Math.max(0, trauma - rawDt * 1.8);
      fovPunch = THREE.MathUtils.lerp(fovPunch, 0, Math.min(1, rawDt * 8.5));
      ambientDim = THREE.MathUtils.lerp(ambientDim, 0, Math.min(1, rawDt * 4.5));
      keyLight.intensity = 1.85 * (1.0 - ambientDim * 0.55);
      hemiLight.intensity = 0.92 * (1.0 - ambientDim * 0.45);
      fxPointLight.intensity = THREE.MathUtils.lerp(fxPointLight.intensity, 0, Math.min(1, rawDt * 6.5));
      faceMat.emissiveIntensity = THREE.MathUtils.lerp(faceMat.emissiveIntensity, 0, Math.min(1, rawDt * 4.5));

      squashY = THREE.MathUtils.lerp(squashY, 1.0, Math.min(1, rawDt * 11.0));
      headTilt = THREE.MathUtils.lerp(headTilt, 0, Math.min(1, rawDt * 8.0));
      const invSqrt = 1 / Math.sqrt(Math.max(0.75, squashY));
      yuji.scale.set(invSqrt, squashY, invSqrt);
      head.rotation.x = headTilt;

      // Update shader uniforms
      punchAuraMat.uniforms.uTime.value = simTime;
      punchConeMat1.uniforms.uTime.value = simTime;
      punchConeMat2.uniforms.uTime.value = simTime;
      arrowCollarMat.uniforms.uTime.value = simTime;
      fugaDomeMat.uniforms.uTime.value = simTime;
      fugaPillarMat.uniforms.uTime.value = simTime;
      fugaBowRibbons.forEach((m) => { m.uniforms.uTime.value = simTime; });
      arrowSheaths.forEach((s) => { s.mat.uniforms.uTime.value = simTime; });
      dismantleSlashes.forEach((ds) => { ds.mat.uniforms.uTime.value = simTime; });
      cleaveBlades.forEach((cb) => { cb.mat.uniforms.uTime.value = simTime; });
      fugaFloorSlivers.forEach((fs) => { fs.mat.uniforms.uTime.value = simTime; });
      shockShells.forEach((ss) => { ss.mat.uniforms.uTime.value = simTime; });

      // Hand fist curl smoothly transitions between relaxed idle and clenched during attacks
      const targetCurl = combatState === 'idle' ? 0 : 1;
      leftArm.userData.wrist.userData.setCurl(targetCurl);
      rightArm.userData.wrist.userData.setCurl(targetCurl);

      // Hit-stop freeze frame
      const dt = hitStopTimer > 0 ? 0 : rawDt;
      if (hitStopTimer > 0) hitStopTimer = Math.max(0, hitStopTimer - rawDt);

      const fwdX = Math.sin(yuji.rotation.y);
      const fwdZ = Math.cos(yuji.rotation.y);

      if (combatState === 'idle') {
        head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, 0, 0.16);
        head.rotation.z = THREE.MathUtils.lerp(head.rotation.z, 0, 0.16);
        leftLeg.position.y = THREE.MathUtils.lerp(leftLeg.position.y, 0.82, 0.18);
        rightLeg.position.y = THREE.MathUtils.lerp(rightLeg.position.y, 0.82, 0.18);
        leftLeg.position.z = THREE.MathUtils.lerp(leftLeg.position.z, 0, 0.18);
        rightLeg.position.z = THREE.MathUtils.lerp(rightLeg.position.z, 0, 0.18);

        let mx = 0;
        let mz = 0;
        if (keys.w) mz -= 1;
        if (keys.s) mz += 1;
        if (keys.a) mx -= 1;
        if (keys.d) mx += 1;

        if (mx !== 0 || mz !== 0) {
          const len = Math.hypot(mx, mz);
          mx /= len;
          mz /= len;
          const sinY = Math.sin(currentRot.y);
          const cosY = Math.cos(currentRot.y);
          const wx = mx * cosY + mz * sinY;
          const wz = -mx * sinY + mz * cosY;

          yuji.position.x = THREE.MathUtils.clamp(yuji.position.x + wx * 4.4 * dt, -10.5, 10.5);
          yuji.position.z = THREE.MathUtils.clamp(yuji.position.z + wz * 4.4 * dt, -10.5, 10.5);

          const targetYaw = Math.atan2(wx, wz);
          let diff = targetYaw - yuji.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          yuji.rotation.y += diff * Math.min(1, dt * 12.0);

          const walk = Math.sin(simTime * 11.5);
          leftLeg.rotation.x = walk * 0.55;
          rightLeg.rotation.x = -walk * 0.55;
          leftArm.rotation.set(-walk * 0.45, 0, -0.14);
          rightArm.rotation.set(walk * 0.45, 0, 0.14);
          torso.position.y = 0.82 + Math.abs(walk) * 0.03;
          torso.rotation.set(0.08, walk * 0.06, 0);
        } else {
          const breath = Math.sin(simTime * 2.4);
          torso.position.y = 0.82 + breath * 0.015;
          torso.rotation.set(0, 0, 0);
          leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.14);
          rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.14);
          leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, 0.04 + breath * 0.02, 0.14);
          leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, -0.15, 0.14);
          leftArm.rotation.y = THREE.MathUtils.lerp(leftArm.rotation.y, 0, 0.14);
          rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, 0.04 + breath * 0.02, 0.14);
          rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, 0.15, 0.14);
          rightArm.rotation.y = THREE.MathUtils.lerp(rightArm.rotation.y, 0, 0.14);
        }
      } else if (combatState === 'punch') {
        attackTimer += dt;
        faceMat.emissiveIntensity = 1.4;
        if (attackTimer < 0.16) {
          const p = attackTimer / 0.16;
          const e = p * p;
          torso.rotation.set(0.24 * e, -0.95 * e, 0);
          torso.position.y = 0.82 - 0.14 * e;
          leftLeg.rotation.x = -0.32 * e;
          rightLeg.rotation.x = 0.36 * e;
          rightArm.rotation.set(0.75 * e, -0.45 * e, -0.32 * e);
          leftArm.rotation.set(-0.6 * e, 0.32 * e, 0.22 * e);
          headTilt = -0.16 * e;
          punchAuraMat.uniforms.uOpacity.value = p * 0.95;
        } else if (attackTimer < 0.42) {
          const p = easeOutExpo(Math.min(1, (attackTimer - 0.16) / 0.14));
          torso.rotation.set(0.18, THREE.MathUtils.lerp(-0.95, 0.78, p), 0);
          torso.position.y = 0.82 - 0.04;
          rightArm.rotation.set(-1.62, 0.24, 0.06);
          leftArm.rotation.set(0.62, -0.14, 0.22);
          if (attackTimer < 0.28) {
            yuji.position.x = THREE.MathUtils.clamp(yuji.position.x + fwdX * 6.2 * dt, -10.5, 10.5);
            yuji.position.z = THREE.MathUtils.clamp(yuji.position.z + fwdZ * 6.2 * dt, -10.5, 10.5);
          }
          punchAuraMat.uniforms.uOpacity.value = 1.0;

          const ix = yuji.position.x + fwdX * 1.52;
          const iz = yuji.position.z + fwdZ * 1.52;

          if (!impactTriggered) {
            impactTriggered = true;
            hitStopTimer = 0.055;
            trauma = 0.98;
            fovPunch = 6.5;
            ambientDim = 0.55;
            squashY = 0.86;

            blackFlashCore.position.set(ix, 1.46, iz);
            blackFlashCore.visible = true;
            blackFlashCore.material.opacity = 0.96;

            punchCone1.position.set(ix, 1.46, iz);
            punchCone1.rotation.set(Math.PI / 2, 0, -yuji.rotation.y);
            punchCone1.scale.setScalar(0.55);
            punchCone1.visible = true;
            punchConeMat1.uniforms.uOpacity.value = 1.0;

            punchCone2.position.set(ix, 1.46, iz);
            punchCone2.rotation.set(Math.PI / 2, 0, -yuji.rotation.y);
            punchCone2.scale.setScalar(0.45);
            punchCone2.visible = true;
            punchConeMat2.uniforms.uOpacity.value = 0.95;

            lightningGroup.position.set(ix, 1.46, iz);
            lightningGroup.visible = true;
            lightningRegenTimer = 0;
            regenLightning();
            lightningLines.forEach((l) => { l.mat.opacity = 1.0; });

            fxPointLight.color.setHex(0xff1133);
            fxPointLight.position.set(ix, 1.48, iz);
            fxPointLight.intensity = 9.5 * (giRef.current ? 1 : 0.2);
            spawnShockShell(ix, iz, 0xff1133, 0.45, 13.0, 2.2, 0.92);
          }

          lightningRegenTimer += dt;
          if (lightningRegenTimer >= 0.03) {
            lightningRegenTimer = 0;
            regenLightning();
          }

          if (impactTriggered && !secondaryTriggered && attackTimer >= 0.28) {
            secondaryTriggered = true;
            trauma = Math.min(1, trauma + 0.55);
            crackDecal.position.set(ix, 0.022, iz);
            crackDecal.visible = true;
            crackDecal.material.opacity = 0.96;
            crackLife = 2.6;
            spawnDebrisBurst(ix, iz, 18, 0.95, 0.45);
            spawnSmoke(ix, 0.3, iz, 0x1e181e, 7, 3.2, 0.7, 2.8, 0.58);
            spawnShockShell(ix, iz, 0xff002a, 0.65, 15.0, 1.9, 0.88);
            for (let i = 0; i < 24; i++) {
              const a = Math.random() * Math.PI * 2;
              const spd = 4.5 + Math.random() * 9.5;
              spawnSpark({
                x: ix, y: 1.42, z: iz,
                vx: Math.cos(a) * spd, vy: 1.8 + Math.random() * 5.2, vz: Math.sin(a) * spd,
                color: i % 3 === 0 ? 0xffffff : 0xff1838, life: 0.5 + Math.random() * 0.25
              });
            }
          }
        } else if (attackTimer < 0.78) {
          const fp = (attackTimer - 0.42) / 0.36;
          punchAuraMat.uniforms.uOpacity.value = Math.max(0, 1 - fp * 1.4);
          blackFlashCore.material.opacity = Math.max(0, 1 - fp * 2.4);
          punchConeMat1.uniforms.uOpacity.value = Math.max(0, 1 - fp * 1.8);
          punchConeMat2.uniforms.uOpacity.value = Math.max(0, 1 - fp * 2.0);
          punchCone1.scale.setScalar(0.55 + fp * 1.45);
          punchCone2.scale.setScalar(0.45 + fp * 1.85);
          lightningLines.forEach((l) => { l.mat.opacity = Math.max(0, 1 - fp * 2.4); });
          torso.rotation.y = THREE.MathUtils.lerp(0.78, 0, fp);
          torso.rotation.x = THREE.MathUtils.lerp(0.18, 0, fp);
          leftLeg.rotation.x = THREE.MathUtils.lerp(-0.32, 0, fp);
          rightLeg.rotation.x = THREE.MathUtils.lerp(0.36, 0, fp);
        } else {
          punchAura.visible = false;
          blackFlashCore.visible = false;
          punchCone1.visible = false;
          punchCone2.visible = false;
          lightningGroup.visible = false;
          combatState = 'idle';
          setCombatLabel('Idle');
        }
      } else if (combatState === 'dismantle') {
        // === DISMANTLE [Q] — "Whip-Flick Cross Slash" (Total: 0.95s) ===
        attackTimer += dt;
        faceMat.emissiveIntensity = 1.25;

        // Forearm crimson motion-smear ribbon strictly during swing frames (0.18s - 0.34s)
        const smearOn = attackTimer >= 0.18 && attackTimer <= 0.34;
        rightArmSmear.mesh.visible = smearOn;
        if (smearOn) {
          rightArmSmear.mat.uniforms.uOpacity.value = Math.sin(((attackTimer - 0.18) / 0.16) * Math.PI) * 0.95;
        }

        if (attackTimer < 0.20) {
          // Phase 1: Anticipation / Coil
          const e = easeInQuad(attackTimer / 0.20);
          torso.position.y = 0.82 - 0.26 * e;
          torso.rotation.set(-0.14 * e, -0.78 * e, 0.10 * e);
          leftLeg.rotation.x = -0.60 * e;
          leftLeg.position.z = 0.22 * e;
          leftLeg.position.y = 0.82 - 0.14 * e;
          rightLeg.rotation.x = 0.56 * e;
          rightLeg.position.z = -0.18 * e;
          rightLeg.position.y = 0.82 - 0.14 * e;
          rightArm.rotation.set(-2.22 * e, -0.88 * e, 0.72 * e);
          leftArm.rotation.set(0.58 * e, 0.35 * e, -0.52 * e);
          head.rotation.y = 0.74 * e;
          headTilt = 0.08 * e;
        } else if (attackTimer < 0.30) {
          // Phase 2: Explosive Whip Slash (1.5+ rad torso sweep, >2.0 rad arm whip)
          const p = easeOutExpo(Math.min(1, (attackTimer - 0.20) / 0.08));
          const targetLunge = 0.35 * p;
          const dLunge = targetLunge - lungeApplied;
          lungeApplied = targetLunge;
          yuji.position.x = THREE.MathUtils.clamp(yuji.position.x + fwdX * dLunge, -10.5, 10.5);
          yuji.position.z = THREE.MathUtils.clamp(yuji.position.z + fwdZ * dLunge, -10.5, 10.5);

          torso.position.y = THREE.MathUtils.lerp(0.56, 0.64, p);
          torso.rotation.set(
            THREE.MathUtils.lerp(-0.14, 0.28, p),
            THREE.MathUtils.lerp(-0.78, 0.76, p),
            THREE.MathUtils.lerp(0.10, -0.16, p)
          );
          leftLeg.rotation.x = -0.62;
          rightLeg.rotation.x = 0.58;
          rightArm.rotation.set(
            THREE.MathUtils.lerp(-2.22, -0.78, p),
            THREE.MathUtils.lerp(-0.88, 1.38, p),
            THREE.MathUtils.lerp(0.72, -0.85, p)
          );
          leftArm.rotation.set(
            THREE.MathUtils.lerp(0.58, 0.85, p),
            THREE.MathUtils.lerp(0.35, -0.45, p),
            THREE.MathUtils.lerp(-0.52, -0.68, p)
          );
          head.rotation.y = THREE.MathUtils.lerp(0.74, -0.68, p);
          headTilt = -0.14 * p;

          // Sync slash VFX to EXACT peak hand speed frame (t = 0.24s)
          if (attackTimer >= 0.24 && !impactTriggered) {
            impactTriggered = true;
            trauma = 0.66;
            fovPunch = 4.2;
            squashY = 0.90;
            fxPointLight.color.setHex(0xff003c);
            fxPointLight.position.set(yuji.position.x + fwdX * 2.4, 1.4, yuji.position.z + fwdZ * 2.4);
            fxPointLight.intensity = 7.2 * (giRef.current ? 1 : 0.2);

            dismantleSlashes.forEach((ds, idx) => {
              ds.active = true;
              ds.age = -idx * 0.07;
              ds.chipTimer = 0;
              ds.speed = idx === 0 ? 15.8 : 13.8 + idx * 1.1;
              ds.vx = fwdX * ds.speed;
              ds.vz = fwdZ * ds.speed;
              ds.mesh.position.set(yuji.position.x + fwdX * 1.2, 1.3 + (idx - 1) * 0.14, yuji.position.z + fwdZ * 1.2);
              ds.mesh.rotation.y = yuji.rotation.y;
              ds.mesh.rotation.z = idx === 0 ? 0.38 : idx === 1 ? -0.32 : 0.68;
              ds.mesh.scale.setScalar(idx === 0 ? 1.08 : 0.8);
              ds.mesh.visible = false;
            });
          }
        } else if (attackTimer < 0.37) {
          // Phase 3: Hit-Stop & Recoil micro-jitter
          if (!secondaryTriggered) {
            secondaryTriggered = true;
            hitStopTimer = 0.055;
          }
          const jit = Math.sin(simTime * 120) * 0.035;
          torso.rotation.set(0.28 + jit * 0.5, 0.76 + jit, -0.16);
          rightArm.rotation.set(-0.78 + jit, 1.38 - jit, -0.85);
          head.rotation.y = -0.68;
        } else if (attackTimer < 0.65) {
          // Phase 4: Heroic Finisher Hold
          const heave = Math.sin((attackTimer - 0.37) * 10.0) * 0.02;
          torso.position.y = 0.64 + heave;
          torso.rotation.set(0.26, 0.72, -0.14);
          leftLeg.rotation.x = -0.58;
          rightLeg.rotation.x = 0.54;
          rightArm.rotation.set(-0.78 + heave, 1.34, -0.82);
          leftArm.rotation.set(0.84, -0.44, -0.66);
          head.rotation.y = -0.64;
        } else if (attackTimer < 0.95) {
          // Phase 5: Damped Spring Recovery
          const rp = (attackTimer - 0.65) / 0.30;
          const ease = 1 - Math.pow(1 - rp, 3);
          torso.position.y = THREE.MathUtils.lerp(0.64, 0.82, ease);
          torso.rotation.set(
            THREE.MathUtils.lerp(0.26, 0, ease),
            THREE.MathUtils.lerp(0.72, 0, ease),
            THREE.MathUtils.lerp(-0.14, 0, ease)
          );
          leftLeg.rotation.x = THREE.MathUtils.lerp(-0.58, 0, ease);
          rightLeg.rotation.x = THREE.MathUtils.lerp(0.54, 0, ease);
          leftLeg.position.z = THREE.MathUtils.lerp(0.22, 0, ease);
          rightLeg.position.z = THREE.MathUtils.lerp(-0.18, 0, ease);
          leftLeg.position.y = THREE.MathUtils.lerp(0.68, 0.82, ease);
          rightLeg.position.y = THREE.MathUtils.lerp(0.68, 0.82, ease);
          rightArm.rotation.set(
            THREE.MathUtils.lerp(-0.78, 0.04, ease),
            THREE.MathUtils.lerp(1.34, 0, ease),
            THREE.MathUtils.lerp(-0.82, 0.15, ease)
          );
          leftArm.rotation.set(
            THREE.MathUtils.lerp(0.84, 0.04, ease),
            THREE.MathUtils.lerp(-0.44, 0, ease),
            THREE.MathUtils.lerp(-0.66, -0.15, ease)
          );
          head.rotation.y = THREE.MathUtils.lerp(-0.64, 0, ease);
        } else {
          resetArmSmears();
          combatState = 'idle';
          setCombatLabel('Idle');
        }
      } else if (combatState === 'cleave') {
        // === CLEAVE [F] — "4-Hit Berserker Flurry + Double X-Rip" (Total: 1.35s) ===
        attackTimer += dt;
        faceMat.emissiveIntensity = 1.6;
        const cx = cleaveGroup.position.x;
        const cz = cleaveGroup.position.z;

        // Forearm smears flash on each active swing beat
        const rSmear = (attackTimer >= 0.17 && attackTimer <= 0.29) || (attackTimer >= 0.43 && attackTimer <= 0.56) || (attackTimer >= 0.62 && attackTimer <= 0.72);
        const lSmear = (attackTimer >= 0.30 && attackTimer <= 0.42) || (attackTimer >= 0.62 && attackTimer <= 0.72);
        rightArmSmear.mesh.visible = rSmear;
        leftArmSmear.mesh.visible = lSmear;
        if (rSmear) rightArmSmear.mat.uniforms.uOpacity.value = 0.9;
        if (lSmear) leftArmSmear.mat.uniforms.uOpacity.value = 0.9;

        if (attackTimer < 0.16) {
          // Phase 1: Deep Predator Crouch
          const e = easeInQuad(attackTimer / 0.16);
          torso.position.y = 0.82 - 0.38 * e;
          torso.rotation.set(0.45 * e, 0, 0);
          leftLeg.position.y = 0.82 - 0.20 * e;
          rightLeg.position.y = 0.82 - 0.20 * e;
          leftLeg.rotation.x = -0.62 * e;
          rightLeg.rotation.x = 0.48 * e;
          leftArm.rotation.set(-1.35 * e, 0.92 * e, 0.42 * e);
          rightArm.rotation.set(-1.35 * e, -0.92 * e, -0.42 * e);
          head.rotation.y = 0;
          headTilt = -0.35 * e;
          squashY = THREE.MathUtils.lerp(1.0, 0.92, e);
        } else if (attackTimer < 0.29) {
          // Phase 2 — Beat 1: Right Diagonal Down-Rip
          const p = easeOutExpo((attackTimer - 0.16) / 0.13);
          const dL = 0.18 * p - lungeApplied;
          lungeApplied = 0.18 * p;
          yuji.position.x = THREE.MathUtils.clamp(yuji.position.x + fwdX * dL, -10.5, 10.5);
          yuji.position.z = THREE.MathUtils.clamp(yuji.position.z + fwdZ * dL, -10.5, 10.5);
          torso.position.y = THREE.MathUtils.lerp(0.44, 0.56, p);
          torso.rotation.set(0.38, THREE.MathUtils.lerp(0.45, -0.82, p), -0.18 * p);
          rightArm.rotation.set(THREE.MathUtils.lerp(-2.35, -0.55, p), THREE.MathUtils.lerp(-0.9, 0.95, p), THREE.MathUtils.lerp(0.6, -0.85, p));
          leftArm.rotation.set(0.45, -0.25, -0.55);
          head.rotation.y = 0.72 * p;
          headTilt = -0.28;
          if (!cleaveBeats[0] && attackTimer >= 0.21) {
            cleaveBeats[0] = true;
            fireCleaveBatch(0, 3, cx, cz, 0.24);
          }
        } else if (attackTimer < 0.42) {
          // Phase 2 — Beat 2: Left Rising Uppercut Slash
          const p = easeOutExpo((attackTimer - 0.29) / 0.13);
          torso.position.y = THREE.MathUtils.lerp(0.56, 0.66, p);
          torso.rotation.set(THREE.MathUtils.lerp(0.38, -0.18, p), THREE.MathUtils.lerp(-0.82, 0.85, p), THREE.MathUtils.lerp(-0.18, 0.22, p));
          leftArm.rotation.set(THREE.MathUtils.lerp(0.35, -2.55, p), THREE.MathUtils.lerp(0.75, -0.55, p), THREE.MathUtils.lerp(-0.65, 0.55, p));
          rightArm.rotation.set(0.55, 0.2, 0.65);
          head.rotation.y = -0.74 * p;
          headTilt = 0.12;
          if (!cleaveBeats[1] && attackTimer >= 0.34) {
            cleaveBeats[1] = true;
            fireCleaveBatch(3, 6, cx, cz, 0.26);
          }
        } else if (attackTimer < 0.56) {
          // Phase 2 — Beat 3: Right Spinning Wide Sweep
          const p = easeOutExpo((attackTimer - 0.42) / 0.14);
          torso.position.y = 0.60;
          torso.rotation.set(0.24, THREE.MathUtils.lerp(0.85, -0.95, p), -0.14);
          rightArm.rotation.set(-1.32, THREE.MathUtils.lerp(-1.15, 1.48, p), -0.72);
          leftArm.rotation.set(-0.65, -0.55, -0.82);
          head.rotation.y = THREE.MathUtils.lerp(-0.74, 0.82, p);
          headTilt = -0.18;
          if (!cleaveBeats[2] && attackTimer >= 0.48) {
            cleaveBeats[2] = true;
            fireCleaveBatch(6, 9, cx, cz, 0.30);
          }
        } else if (attackTimer < 0.62) {
          // Phase 3a: Explosive Hop & Overhead Crossed X-Rip Windup
          const p = easeOutExpo((attackTimer - 0.56) / 0.06);
          torso.position.y = THREE.MathUtils.lerp(0.60, 1.12, p);
          leftLeg.position.y = THREE.MathUtils.lerp(0.62, 1.08, p);
          rightLeg.position.y = THREE.MathUtils.lerp(0.62, 1.08, p);
          leftLeg.rotation.x = 0.35 * p;
          rightLeg.rotation.x = -0.35 * p;
          torso.rotation.set(-0.28 * p, 0, 0);
          leftArm.rotation.set(-2.65, 0.72, 0.38);
          rightArm.rotation.set(-2.65, -0.72, -0.38);
          head.rotation.y = 0;
          squashY = 1.08;
        } else if (attackTimer < 0.74) {
          // Phase 3b: Violent Double-Arm Downward X-Rip Slam
          const p = easeOutExpo((attackTimer - 0.62) / 0.08);
          torso.position.y = THREE.MathUtils.lerp(1.12, 0.38, p);
          leftLeg.position.y = THREE.MathUtils.lerp(1.08, 0.56, p);
          rightLeg.position.y = THREE.MathUtils.lerp(1.08, 0.56, p);
          leftLeg.rotation.x = -0.72 * p;
          rightLeg.rotation.x = 0.68 * p;
          torso.rotation.set(THREE.MathUtils.lerp(-0.28, 0.52, p), 0, 0);
          leftArm.rotation.set(THREE.MathUtils.lerp(-2.65, 0.65, p), THREE.MathUtils.lerp(0.72, -0.45, p), THREE.MathUtils.lerp(0.38, -1.18, p));
          rightArm.rotation.set(THREE.MathUtils.lerp(-2.65, 0.65, p), THREE.MathUtils.lerp(-0.72, 0.45, p), THREE.MathUtils.lerp(-0.38, 1.18, p));
          head.rotation.y = 0;
          headTilt = -0.42 * p;

          if (!cleaveBeats[3] && attackTimer >= 0.66) {
            cleaveBeats[3] = true;
            impactTriggered = true;
            hitStopTimer = 0.065;
            trauma = 1.0;
            fovPunch = 7.0;
            squashY = 0.86;
            fireCleaveBatch(9, 12, cx, cz, 0.65);

            crackDecal.position.set(cx, 0.022, cz);
            crackDecal.visible = true;
            crackDecal.material.opacity = 1.0;
            crackLife = 2.8;
            fxPointLight.color.setHex(0xff003c);
            fxPointLight.position.set(cx, 1.35, cz);
            fxPointLight.intensity = 9.0 * (giRef.current ? 1 : 0.2);
            spawnShockShell(cx, cz, 0xff003c, 0.5, 14.5, 2.0, 0.92);
            spawnDebrisBurst(cx, cz, 26, 1.15, 0.78);
            spawnSmoke(cx, 0.3, cz, 0x1d161b, 8, 3.6, 0.75, 3.2, 0.58);
          }
        } else if (attackTimer < 1.02) {
          // Phase 4: Ferocious Low Hold (arms flared low behind hips, panting chest)
          const pant = Math.sin((attackTimer - 0.74) * 14.0) * 0.025;
          torso.position.y = 0.38 + pant;
          torso.rotation.set(0.48 + pant * 0.8, 0, 0);
          leftLeg.position.y = 0.56;
          rightLeg.position.y = 0.56;
          leftLeg.rotation.x = -0.68;
          rightLeg.rotation.x = 0.64;
          leftArm.rotation.set(0.62, -0.42, -1.14);
          rightArm.rotation.set(0.62, 0.42, 1.14);
          head.rotation.y = 0;
          headTilt = -0.38;
        } else if (attackTimer < 1.35) {
          // Phase 5: Elastic Recovery back to idle
          const rp = (attackTimer - 1.02) / 0.33;
          const ease = 1 - Math.pow(1 - rp, 3);
          torso.position.y = THREE.MathUtils.lerp(0.38, 0.82, ease);
          torso.rotation.set(THREE.MathUtils.lerp(0.48, 0, ease), 0, 0);
          leftLeg.position.y = THREE.MathUtils.lerp(0.56, 0.82, ease);
          rightLeg.position.y = THREE.MathUtils.lerp(0.56, 0.82, ease);
          leftLeg.rotation.x = THREE.MathUtils.lerp(-0.68, 0, ease);
          rightLeg.rotation.x = THREE.MathUtils.lerp(0.64, 0, ease);
          leftArm.rotation.set(THREE.MathUtils.lerp(0.62, 0.04, ease), THREE.MathUtils.lerp(-0.42, 0, ease), THREE.MathUtils.lerp(-1.14, -0.15, ease));
          rightArm.rotation.set(THREE.MathUtils.lerp(0.62, 0.04, ease), THREE.MathUtils.lerp(0.42, 0, ease), THREE.MathUtils.lerp(1.14, 0.15, ease));
          headTilt = THREE.MathUtils.lerp(-0.38, 0, ease);
        } else {
          resetArmSmears();
          cleaveGroup.visible = false;
          combatState = 'idle';
          setCombatLabel('Idle');
        }
      } else if (combatState === 'fuga') {
        attackTimer += dt;
        faceMat.emissiveIntensity = 1.75;
        if (attackTimer < 0.65) {
          const p = easeOutExpo(Math.min(1, attackTimer / 0.5));
          leftArm.rotation.set(-1.55, 0.12, 0.0);
          rightArm.rotation.set(-1.55, -0.58, 0.22);
          torso.rotation.y = -0.95 * p;
          torso.position.y = 0.82 - 0.08 * p;
          leftLeg.rotation.x = -0.25 * p;
          rightLeg.rotation.x = 0.25 * p;

          fugaBowGroup.position.set(yuji.position.x + fwdX * 0.96, 1.48, yuji.position.z + fwdZ * 0.96);
          fugaBowGroup.rotation.y = yuji.rotation.y;
          fugaBowRibbons.forEach((m) => { m.uniforms.uOpacity.value = p; });

          const drawZ = -0.36 - p * 0.58;
          const sArr = bowStringGeo.attributes.position.array;
          sArr[5] = drawZ;
          bowStringGeo.attributes.position.needsUpdate = true;
          bowStringMat.opacity = p;

          fugaArrowGroup.scale.setScalar(0.3 + p * 0.78);
          fugaArrowGroup.position.copy(fugaBowGroup.position);
          arrowSheaths.forEach((s) => {
            s.mat.uniforms.uOpacity.value = p;
            s.mesh.rotation.z += dt * 11.0 * s.dir;
          });
          arrowCollarMat.uniforms.uOpacity.value = p * 0.85;

          fxPointLight.color.setHex(0xff7718);
          fxPointLight.position.copy(fugaBowGroup.position);
          fxPointLight.intensity = (6.5 + Math.sin(simTime * 42) * 1.4) * p * (giRef.current ? 1 : 0.2);

          if (Math.random() < 0.85) {
            const a = Math.random() * Math.PI * 2;
            const rad = 1.4 + Math.random() * 0.7;
            const ex = fugaBowGroup.position.x + Math.cos(a) * rad;
            const ez = fugaBowGroup.position.z + Math.sin(a) * rad;
            const ey = fugaBowGroup.position.y + (Math.random() - 0.5) * 1.2;
            spawnSpark({
              x: ex, y: ey, z: ez,
              vx: (fugaBowGroup.position.x - ex) * 4.8,
              vy: (fugaBowGroup.position.y - ey) * 4.8,
              vz: (fugaBowGroup.position.z - ez) * 4.8,
              grav: 0, bounce: 0, color: 0xffcc44, life: 0.28
            });
          }
        } else if (attackTimer < 1.05) {
          fugaBowGroup.visible = false;
          fugaArrowGroup.position.x += fwdX * 18.5 * dt;
          fugaArrowGroup.position.z += fwdZ * 18.5 * dt;
          arrowSheaths.forEach((s) => { s.mesh.rotation.z += dt * 19.0 * s.dir; });
          fxPointLight.position.copy(fugaArrowGroup.position);
          fxPointLight.intensity = 9.0 * (giRef.current ? 1 : 0.2);
          if (Math.random() < 0.8) {
            spawnSmoke(fugaArrowGroup.position.x, fugaArrowGroup.position.y, fugaArrowGroup.position.z, 0xff5a10, 1, 2.2, 0.55, 1.8, 0.45);
            spawnSpark({
              x: fugaArrowGroup.position.x, y: fugaArrowGroup.position.y, z: fugaArrowGroup.position.z,
              vx: (Math.random() - 0.5) * 4.0, vy: 1.0 + Math.random() * 2.5, vz: (Math.random() - 0.5) * 4.0,
              color: 0xffbb33, life: 0.32
            });
          }
        } else if (attackTimer < 2.2) {
          if (!impactTriggered) {
            impactTriggered = true;
            hitStopTimer = 0.068;
            fovPunch = 8.5;
            ambientDim = 0.68;
            squashY = 0.84;
            trauma = 1.0;
            fugaArrowGroup.visible = false;
            const ix = fugaArrowGroup.position.x;
            const iz = fugaArrowGroup.position.z;

            fugaDome.position.set(ix, 0.0, iz);
            fugaDome.scale.setScalar(0.5);
            fugaDome.visible = true;
            fugaPillar.position.set(ix, 5.75, iz);
            fugaPillar.visible = true;

            fugaFloorSlivers.forEach((fs) => {
              fs.mesh.position.set(ix, 0.25, iz);
              fs.mesh.scale.setScalar(0.7);
              fs.mesh.visible = true;
              fs.mat.uniforms.uOpacity.value = 1.0;
            });

            crackDecal.position.set(ix, 0.022, iz);
            crackDecal.visible = true;
            crackDecal.material.opacity = 1.0;
            crackLife = 3.6;

            fxPointLight.color.setHex(0xff8020);
            fxPointLight.position.set(ix, 3.0, iz);
            fxPointLight.intensity = 13.5 * (giRef.current ? 1 : 0.2);

            spawnShockShell(ix, iz, 0xff8818, 0.65, 16.5, 1.45, 0.96);
            spawnShockShell(ix, iz, 0xffeeaa, 0.45, 12.5, 1.85, 0.88);
            spawnDebrisBurst(ix, iz, 36, 1.35, 1.1);
            spawnSmoke(ix, 0.6, iz, 0x221818, 12, 4.8, 1.0, 4.2, 0.62);
            for (let i = 0; i < 36; i++) {
              const a = Math.random() * Math.PI * 2;
              const spd = 4.5 + Math.random() * 12.0;
              spawnSpark({
                x: ix + Math.cos(a) * 0.6, y: 0.6 + Math.random() * 2.5, z: iz + Math.sin(a) * 0.6,
                vx: Math.cos(a) * spd, vy: 4.5 + Math.random() * 8.5, vz: Math.sin(a) * spd,
                color: i % 3 === 0 ? 0xfff0aa : 0xff4800, life: 0.65 + Math.random() * 0.4
              });
            }
          }
          const ep = (attackTimer - 1.05) / 1.15;
          const op = ep < 0.65 ? 1.0 : Math.max(0, 1 - (ep - 0.65) / 0.35);
          fugaPillarMat.uniforms.uOpacity.value = op;
          fugaDomeMat.uniforms.uOpacity.value = op * 0.85;
          fugaDome.scale.setScalar(0.5 + ep * 1.45);
          fugaPillar.scale.set(0.85 + ep * 0.4, 1.0, 0.85 + ep * 0.4);
          fugaFloorSlivers.forEach((fs) => {
            fs.mesh.scale.setScalar(0.7 + ep * 2.4);
            fs.mat.uniforms.uOpacity.value = Math.max(0, 1 - ep * 2.1);
          });
          fxPointLight.intensity = (13.5 + Math.sin(simTime * 36) * 2.5) * op * (giRef.current ? 1 : 0.2);
        } else {
          fugaPillar.visible = false;
          fugaDome.visible = false;
          fugaFloorSlivers.forEach((fs) => { fs.mesh.visible = false; });
          leftLeg.rotation.x = 0;
          rightLeg.rotation.x = 0;
          combatState = 'idle';
          setCombatLabel('Idle');
        }
      }

      // Independent update for active Dismantle razor crescents (so they finish cleanly even on re-trigger/recovery)
      dismantleSlashes.forEach((ds, idx) => {
        if (!ds.active) return;
        ds.age += dt;
        if (ds.age >= 0 && ds.age < 0.62) {
          ds.mesh.visible = true;
          const u = ds.age / 0.62;
          const accel = 1.0 + u * 1.35;
          ds.mesh.position.x += ds.vx * accel * dt;
          ds.mesh.position.z += ds.vz * accel * dt;
          ds.mesh.scale.setScalar((idx === 0 ? 1.08 : 0.8) + u * 0.75);
          ds.mat.uniforms.uOpacity.value = Math.max(0, 1 - Math.pow(u, 1.55));
          ds.mat.uniforms.uWhiteFlash.value = Math.max(0, 1 - u * 4.5);

          ds.chipTimer += dt;
          if (idx === 0 && ds.chipTimer >= 0.06) {
            ds.chipTimer = 0;
            spawnDebrisBurst(ds.mesh.position.x, ds.mesh.position.z, 2, 0.55, 0.35);
            spawnSmoke(ds.mesh.position.x, 0.2, ds.mesh.position.z, 0x3a1018, 1, 1.6, 0.45, 1.6, 0.42);
          }
          if (Math.random() < 0.75) {
            spawnSpark({
              x: ds.mesh.position.x + (Math.random() - 0.5) * 1.1,
              y: ds.mesh.position.y + (Math.random() - 0.5) * 0.5,
              z: ds.mesh.position.z + (Math.random() - 0.5) * 1.1,
              vx: (Math.random() - 0.5) * 5.0 - ds.vx * 0.25,
              vy: 1.0 + Math.random() * 2.8,
              vz: (Math.random() - 0.5) * 5.0 - ds.vz * 0.25,
              color: 0xff2244, life: 0.36
            });
          }
        } else if (ds.age >= 0.62) {
          ds.active = false;
          ds.mesh.visible = false;
        }
      });

      // Independent update for active Cleave slash blades
      cleaveBlades.forEach((cb) => {
        if (!cb.active) return;
        cb.age += dt;
        const u = cb.age / cb.dur;
        if (u >= 1) {
          cb.active = false;
          cb.mat.uniforms.uOpacity.value = 0;
        } else {
          cb.mat.uniforms.uOpacity.value = Math.sin(u * Math.PI);
          cb.mat.uniforms.uWhiteFlash.value = Math.max(0, 1 - u * 4.0);
          cb.mesh.scale.setScalar(0.68 + u * 0.72);
        }
      });

      // Update ground magma crack decal fade
      if (crackLife > 0) {
        crackLife -= rawDt;
        crackDecal.material.opacity = Math.max(0, Math.min(0.95, crackLife * 0.52));
        if (crackLife <= 0) crackDecal.visible = false;
      }

      // Update expanding air-shock dome shells
      for (let i = 0; i < shockShells.length; i++) {
        const sw = shockShells[i];
        if (!sw.active) continue;
        sw.scale += sw.speed * dt;
        sw.alpha -= sw.fade * dt;
        if (sw.alpha <= 0) {
          sw.active = false;
          sw.mesh.visible = false;
        } else {
          sw.mesh.scale.set(sw.scale, sw.scale * 0.52, sw.scale);
          sw.mat.uniforms.uOpacity.value = sw.alpha;
        }
      }

      // Update 3D Fractured Stone Debris
      for (let i = 0; i < MAX_DEBRIS; i++) {
        const d = debrisState[i];
        if (!d.active) {
          _dummy.position.set(0, -30, 0);
          _dummy.scale.setScalar(0.001);
          _dummy.updateMatrix();
          debrisMesh.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        d.age += dt;
        if (d.age >= d.life) { d.active = false; continue; }
        d.vy -= 25.0 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        if (d.y < d.radius) {
          d.y = d.radius;
          d.vy = Math.abs(d.vy) * 0.38;
          d.vx *= 0.78;
          d.vz *= 0.78;
          d.vrx *= 0.78;
          d.vry *= 0.78;
          d.vrz *= 0.78;
        }
        d.rx += d.vrx * dt;
        d.ry += d.vry * dt;
        d.rz += d.vrz * dt;
        const fadeScale = d.age > d.life - 0.5 ? (d.life - d.age) / 0.5 : 1.0;
        _dummy.position.set(d.x, d.y, d.z);
        _dummy.rotation.set(d.rx, d.ry, d.rz);
        _dummy.scale.setScalar(d.radius * Math.max(0.01, fadeScale));
        _dummy.updateMatrix();
        debrisMesh.setMatrixAt(i, _dummy.matrix);
      }
      debrisMesh.instanceMatrix.needsUpdate = true;

      // Update Volumetric Smoke Plumes
      for (let i = 0; i < MAX_SMOKE; i++) {
        const s = smokePool[i];
        if (!s.active) continue;
        s.age += dt;
        if (s.age >= s.life) { s.active = false; s.sprite.visible = false; continue; }
        const u = s.age / s.life;
        s.x += (s.vx + Math.sin(simTime * 3.5 + i) * 0.45) * dt;
        s.y += s.vy * dt;
        s.z += (s.vz + Math.cos(simTime * 3.5 + i) * 0.45) * dt;
        s.vx *= Math.exp(-1.5 * dt);
        s.vz *= Math.exp(-1.5 * dt);
        s.rot += s.vrot * dt;
        s.sprite.position.set(s.x, s.y, s.z);
        s.sprite.scale.setScalar(THREE.MathUtils.lerp(s.s0, s.s1, Math.pow(u, 0.75)));
        s.mat.rotation = s.rot;
        s.mat.opacity = s.alpha0 * (1 - u) * Math.min(1, u * 5.0);
      }

      // Update Velocity-Aligned Hot Sparks
      for (let i = 0; i < MAX_SPARKS; i++) {
        const s = sparkPool[i];
        if (!s.active) continue;
        s.age += dt;
        if (s.age >= s.life) { s.active = false; s.mesh.visible = false; continue; }
        s.vy -= s.grav * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        if (s.bounce > 0 && s.y < 0.04) {
          s.y = 0.04;
          s.vy = Math.abs(s.vy) * s.bounce;
          s.vx *= 0.82;
          s.vz *= 0.82;
        }
        const spd = Math.hypot(s.vx, s.vy, s.vz) || 0.001;
        _sparkDir.set(s.vx / spd, s.vy / spd, s.vz / spd);
        s.mesh.position.set(s.x, s.y, s.z);
        s.mesh.quaternion.setFromUnitVectors(_xAxis, _sparkDir);
        const u = s.age / s.life;
        s.mesh.scale.set(THREE.MathUtils.clamp(spd * 0.085, 0.25, 1.35), 1.0 - u * 0.4, 1.0);
        s.mat.opacity = 1.0 - u;
      }

      // Smooth Orbit Camera + Trauma Shake + Roll Juice
      currentRot.x += (targetRot.x - currentRot.x) * 0.1;
      currentRot.y += (targetRot.y - currentRot.y) * 0.1;
      currentZoom += (targetZoom - currentZoom) * 0.1;
      camFollow.x = THREE.MathUtils.lerp(camFollow.x, yuji.position.x, 0.12);
      camFollow.z = THREE.MathUtils.lerp(camFollow.z, yuji.position.z, 0.12);

      _orbitPos.set(
        camFollow.x + Math.sin(currentRot.y) * Math.cos(currentRot.x) * currentZoom,
        Math.max(0.6, Math.sin(currentRot.x) * currentZoom + 1.55),
        camFollow.z + Math.cos(currentRot.y) * Math.cos(currentRot.x) * currentZoom
      );
      const shake = trauma * trauma * 0.36;
      camera.fov = baseFov + fovPunch;
      camera.updateProjectionMatrix();
      camera.position.copy(_orbitPos);
      camera.position.x += shake * Math.sin(simTime * 58.0);
      camera.position.y += shake * Math.cos(simTime * 52.0);
      camera.lookAt(camFollow);
      camera.rotation.z += shake * 0.16 * Math.sin(simTime * 41.0);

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
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      faceMaps.colorMap.dispose();
      faceMaps.bumpMap.dispose();
      faceMaps.roughnessMap.dispose();
      hoodieMaps.map.dispose();
      hoodieMaps.bumpMap.dispose();
      pantsMap.dispose();
      zipperTex.dispose();
      floorMaps.map.dispose();
      floorMaps.bumpMap.dispose();
      smokePuffTex.dispose();
      sparkStreakTex.dispose();
      crackDecalTex.dispose();
      if (dom.parentNode) dom.parentNode.removeChild(dom);
      renderer.dispose();
    };
  }, []);

  return (
    <div className="relative w-full h-screen bg-[#0b0c12] overflow-hidden select-none text-white font-sans">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top HUD */}
      <div className="pointer-events-none absolute top-4 left-4 flex flex-col gap-1">
        <div className="text-lg font-black tracking-widest uppercase text-white/95">
          Modulo Yuji
        </div>
        <div className="text-xs tracking-wider uppercase text-rose-400 font-semibold">
          {combatLabel}
        </div>
        <div className="text-[11px] text-white/50">
          WASD Move · Drag Orbit · Scroll Zoom
        </div>
      </div>

      {/* Top-Right Toggles */}
      <div className="absolute top-4 right-4 flex items-center gap-2">
        <button
          onClick={() => setGiEnabled((v) => !v)}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
            giEnabled
              ? 'bg-amber-500/25 border-amber-400/70 text-amber-200'
              : 'bg-white/5 border-white/15 text-white/60 hover:text-white'
          }`}
        >
          GI
        </button>
        <button
          onClick={() => setWireEnabled((v) => !v)}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
            wireEnabled
              ? 'bg-sky-500/25 border-sky-400/70 text-sky-200'
              : 'bg-white/5 border-white/15 text-white/60 hover:text-white'
          }`}
        >
          Wire
        </button>
        <button
          onClick={() => resetCamRef.current()}
          className="px-3 py-1.5 rounded-lg text-xs font-bold border bg-white/5 border-white/15 text-white/80 hover:bg-white/15 transition"
        >
          Reset Cam
        </button>
      </div>

      {/* Bottom Attack Bar */}
      <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex flex-wrap justify-center gap-2 px-3">
        <button
          onClick={() => triggerAttackRef.current('punch')}
          className="px-4 py-2.5 rounded-xl text-xs font-extrabold tracking-wide uppercase bg-gradient-to-b from-rose-600 to-red-900 border border-rose-400/60 shadow-lg shadow-rose-900/40 hover:brightness-110 active:scale-95 transition"
        >
          PUNCH [SPACE]
        </button>
        <button
          onClick={() => triggerAttackRef.current('dismantle')}
          className="px-4 py-2.5 rounded-xl text-xs font-extrabold tracking-wide uppercase bg-gradient-to-b from-red-600 to-rose-950 border border-red-400/60 shadow-lg shadow-red-900/40 hover:brightness-110 active:scale-95 transition"
        >
          DISMANTLE [E]
        </button>
        <button
          onClick={() => triggerAttackRef.current('cleave')}
          className="px-4 py-2.5 rounded-xl text-xs font-extrabold tracking-wide uppercase bg-gradient-to-b from-fuchsia-700 to-red-950 border border-fuchsia-400/50 shadow-lg shadow-fuchsia-950/40 hover:brightness-110 active:scale-95 transition"
        >
          CLEAVE [F]
        </button>
        <button
          onClick={() => triggerAttackRef.current('fuga')}
          className="px-4 py-2.5 rounded-xl text-xs font-extrabold tracking-wide uppercase bg-gradient-to-b from-amber-500 to-orange-800 border border-amber-300/70 shadow-lg shadow-orange-900/50 hover:brightness-110 active:scale-95 transition"
        >
          FUGA [L]
        </button>
      </div>
    </div>
  );
}