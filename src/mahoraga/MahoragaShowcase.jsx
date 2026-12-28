import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createWheelOfSeverance } from './WheelOfSeverance';

/**
 * ============================================================================
 * 1. GROUNDING & PROPORTION ANCHORS (y = 0 exact floor plane)
 * Heroic imposing Jujutsu Kaisen silhouette (~3.02 units before Dharma Wheel)
 * ============================================================================
 */
export const ANCHORS = {
  GROUND_Y: 0.0,
  FOOT_H: 0.09,
  ANKLE_Y: 0.13,
  KNEE_Y: 0.78,
  HIP_Y: 1.44,
  PELVIS_Y: 1.44,
  WAIST_Y: 1.62,
  CHEST_Y: 2.22,
  SHOULDER_Y: 2.38,
  NECK_Y: 2.58,
  HEAD_Y: 2.79,
  WHEEL_Y: 3.58,
};

const CAMERA_PRESETS = {
  hero: { pos: [2.2, 2.32, 5.45], target: [0, 2.08, 0] },
  face: { pos: [0.64, 2.92, 1.48], target: [0, 2.86, 0.04] },
  wheel: { pos: [1.18, 3.74, 2.28], target: [0, 3.36, -0.14] },
  sword: { pos: [-2.18, 1.88, 2.1], target: [-0.62, 1.54, 0.25] },
  full: { pos: [0.55, 2.18, 7.15], target: [0, 2.1, 0] },
};

/**
 * ============================================================================
 * 2. PROCEDURAL PBR CANVAS TEXTURES & TOON RAMP (Zero External URLs)
 * ============================================================================
 */
function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function heightToNormalMap(heightCanvas, strength = 1.6) {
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
        sample(x + 1, y - 1) + 2 * sample(x + 1, y) + sample(x + 1, y + 1) -
        (sample(x - 1, y - 1) + 2 * sample(x - 1, y) + sample(x - 1, y + 1));
      const dy =
        sample(x - 1, y + 1) + 2 * sample(x, y + 1) + sample(x + 1, y + 1) -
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
  const tex = new THREE.CanvasTexture(normalCanvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createProceduralTextures(anisotropy = 8) {
  const disposable = [];
  const register = (t, isSRGB = false, repX = 1, repY = 1) => {
    if (isSRGB && 'colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repX, repY);
    t.anisotropy = anisotropy;
    disposable.push(t);
    return t;
  };

  // --- 1. Seamless 1024x1024 Pale Alabaster Skin PBR Set (Organic, NOT Concrete) ---
  const skinSize = 1024;
  const skinAlbedo = document.createElement('canvas');
  const skinHeight = document.createElement('canvas');
  const skinRough = document.createElement('canvas');
  skinAlbedo.width = skinAlbedo.height = skinHeight.width = skinHeight.height = skinRough.width = skinRough.height = skinSize;
  const sa = skinAlbedo.getContext('2d');
  const sh = skinHeight.getContext('2d');
  const sr = skinRough.getContext('2d');
  const rngS = seededRandom(101);

  // Tileable helper so stamps wrap seamlessly across all 4 canvas edges
  const drawWrapped = (ctx, x, y, r, drawFn) => {
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const wx = x + ox * skinSize;
        const wy = y + oy * skinSize;
        if (wx + r >= 0 && wx - r <= skinSize && wy + r >= 0 && wy - r <= skinSize) {
          drawFn(wx, wy);
        }
      }
    }
  };

  // Warm pale ivory base (#ded8cf) lowered slightly so highlights never blow out to pure white
  sa.fillStyle = '#ded8cf';
  sa.fillRect(0, 0, skinSize, skinSize);
  sh.fillStyle = '#808080';
  sh.fillRect(0, 0, skinSize, skinSize);
  // Base matte-skin roughness ~0.78 (199/255)
  sr.fillStyle = '#c7c7c7';
  sr.fillRect(0, 0, skinSize, skinSize);

  // Multi-octave FBM-like macro/micro tonal breakup (warm ivory + cool taupe/slate #c4beb6)
  const octaves = [
    { count: 160, rMin: 70, rMax: 165, aWarm: 0.08, aCool: 0.085, rSpan: 34 },
    { count: 380, rMin: 28, rMax: 72, aWarm: 0.065, aCool: 0.07, rSpan: 28 },
    { count: 720, rMin: 10, rMax: 28, aWarm: 0.05, aCool: 0.055, rSpan: 22 },
  ];
  octaves.forEach((oct) => {
    for (let i = 0; i < oct.count; i++) {
      const x = rngS() * skinSize;
      const y = rngS() * skinSize;
      const r = oct.rMin + rngS() * (oct.rMax - oct.rMin);
      const warm = rngS() > 0.48;
      const bruise = !warm && rngS() > 0.72;
      // Slight roughness variation between 0.56 (143) sheen ridges & 0.90 (230) matte valleys
      const rv = warm
        ? Math.max(143, Math.min(230, 168 + Math.floor((rngS() - 0.5) * oct.rSpan)))
        : Math.max(143, Math.min(230, 212 + Math.floor((rngS() - 0.5) * oct.rSpan)));

      drawWrapped(sa, x, y, r, (wx, wy) => {
        const g = sa.createRadialGradient(wx, wy, 0, wx, wy, r);
        if (bruise) {
          g.addColorStop(0, `rgba(176,166,174,${oct.aCool * 0.78})`);
        } else if (warm) {
          g.addColorStop(0, `rgba(232,224,212,${oct.aWarm})`);
        } else {
          g.addColorStop(0, `rgba(196,190,182,${oct.aCool})`);
        }
        g.addColorStop(1, 'rgba(222,216,207,0)');
        sa.fillStyle = g;
        sa.beginPath();
        sa.arc(wx, wy, r, 0, Math.PI * 2);
        sa.fill();
      });

      drawWrapped(sr, x, y, r, (wx, wy) => {
        const rg = sr.createRadialGradient(wx, wy, 0, wx, wy, r);
        rg.addColorStop(0, `rgba(${rv},${rv},${rv},0.26)`);
        rg.addColorStop(1, 'rgba(199,199,199,0)');
        sr.fillStyle = rg;
        sr.beginPath();
        sr.arc(wx, wy, r, 0, Math.PI * 2);
        sr.fill();
      });

      const hv = warm ? 136 : 120;
      drawWrapped(sh, x, y, r, (wx, wy) => {
        const hg = sh.createRadialGradient(wx, wy, 0, wx, wy, r);
        hg.addColorStop(0, `rgba(${hv},${hv},${hv},0.14)`);
        hg.addColorStop(1, 'rgba(128,128,128,0)');
        sh.fillStyle = hg;
        sh.beginPath();
        sh.arc(wx, wy, r, 0, Math.PI * 2);
        sh.fill();
      });
    }
  });

  // Delicate muscle fiber striation streaks (subtle vertical/diagonal grain)
  for (let i = 0; i < 420; i++) {
    const x = rngS() * skinSize;
    const y = rngS() * skinSize;
    const len = 60 + rngS() * 140;
    const ang = -Math.PI * 0.5 + (rngS() - 0.5) * 0.24;
    const ex = x + Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len;
    const light = rngS() > 0.5;
    sa.strokeStyle = light ? 'rgba(238,232,222,0.055)' : 'rgba(176,170,164,0.055)';
    sa.lineWidth = 0.8 + rngS() * 1.4;
    sa.beginPath();
    sa.moveTo(x, y);
    sa.lineTo(ex, ey);
    sa.stroke();

    sh.strokeStyle = light ? 'rgba(146,146,146,0.12)' : 'rgba(110,110,110,0.12)';
    sh.lineWidth = 1.0;
    sh.beginPath();
    sh.moveTo(x, y);
    sh.lineTo(ex, ey);
    sh.stroke();
  }

  // Faint organic subsurface branching vein wisps (muted blue-grey/violet)
  for (let i = 0; i < 38; i++) {
    let vx = rngS() * skinSize;
    let vy = rngS() * skinSize;
    let ang = rngS() * Math.PI * 2;
    sa.strokeStyle = rngS() > 0.45 ? 'rgba(138,142,162,0.065)' : 'rgba(148,132,154,0.055)';
    sa.lineWidth = 1.0 + rngS() * 1.5;
    sa.lineCap = 'round';
    sa.beginPath();
    sa.moveTo(vx, vy);
    const steps = 6 + Math.floor(rngS() * 6);
    for (let s = 0; s < steps; s++) {
      ang += (rngS() - 0.5) * 0.85;
      vx += Math.cos(ang) * (16 + rngS() * 22);
      vy += Math.sin(ang) * (16 + rngS() * 22);
      sa.lineTo(vx, vy);
      if (rngS() > 0.65) {
        const bAng = ang + (rngS() > 0.5 ? 0.6 : -0.6);
        sa.moveTo(vx, vy);
        sa.lineTo(vx + Math.cos(bAng) * 20, vy + Math.sin(bAng) * 20);
        sa.moveTo(vx, vy);
      }
    }
    sa.stroke();
  }

  // Tasteful battle-worn micro-scratches & faint ash/soot speckles
  for (let i = 0; i < 90; i++) {
    const x = rngS() * skinSize;
    const y = rngS() * skinSize;
    const len = 12 + rngS() * 34;
    const ang = rngS() * Math.PI * 2;
    sa.strokeStyle = 'rgba(182,175,168,0.09)';
    sa.lineWidth = 0.7;
    sa.beginPath();
    sa.moveTo(x, y);
    sa.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    sa.stroke();

    sh.strokeStyle = 'rgba(102,102,102,0.16)';
    sh.lineWidth = 0.8;
    sh.beginPath();
    sh.moveTo(x, y);
    sh.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    sh.stroke();
  }

  // Micro-pore dimples + subtle powdery roughness stippling
  for (let i = 0; i < 9500; i++) {
    const x = rngS() * skinSize;
    const y = rngS() * skinSize;
    const r = 0.6 + rngS() * 1.4;
    const bright = rngS() > 0.52;
    sh.fillStyle = bright ? 'rgba(142,142,142,0.18)' : 'rgba(112,112,112,0.19)';
    sh.beginPath();
    sh.arc(x, y, r, 0, Math.PI * 2);
    sh.fill();

    if (i % 4 === 0) {
      sa.fillStyle = rngS() > 0.35 ? 'rgba(168,162,156,0.045)' : 'rgba(128,122,118,0.05)';
      sa.beginPath();
      sa.arc(x, y, r * 0.9, 0, Math.PI * 2);
      sa.fill();
    }
    if (i % 3 === 0) {
      const pr = rngS() > 0.5 ? 228 : 158;
      sr.fillStyle = `rgba(${pr},${pr},${pr},0.16)`;
      sr.fillRect(x, y, 2, 2);
    }
  }

  const skinMap = register(new THREE.CanvasTexture(skinAlbedo), true, 2, 2);
  const skinNormalMap = register(heightToNormalMap(skinHeight, 1.35), false, 2, 2);
  const skinRoughMap = register(new THREE.CanvasTexture(skinRough), false, 2, 2);
  const skinDisplacementMap = register(new THREE.CanvasTexture(skinHeight), false, 2, 2);

  // Subtle procedural Ambient Occlusion map from skin micro-height (darkens pores/valleys)
  const skinAoCanvas = document.createElement('canvas');
  skinAoCanvas.width = skinAoCanvas.height = 512;
  const aoCtx = skinAoCanvas.getContext('2d');
  aoCtx.drawImage(skinHeight, 0, 0, 512, 512);
  const aoImg = aoCtx.getImageData(0, 0, 512, 512);
  const ad = aoImg.data;
  for (let i = 0; i < ad.length; i += 4) {
    const hVal = ad[i] / 255;
    const aoVal = Math.round(Math.min(255, Math.max(150, 172 + hVal * 88)));
    ad[i] = ad[i + 1] = ad[i + 2] = aoVal;
    ad[i + 3] = 255;
  }
  aoCtx.putImageData(aoImg, 0, 0);
  const skinAoMap = register(new THREE.CanvasTexture(skinAoCanvas), false, 2, 2);

  // --- 1b. Woven Matte Linen / Cotton Canvas (Wraps, Obi & Waist Sashes) ---
  const linenSize = 512;
  const linenAlbedo = document.createElement('canvas');
  const linenHeight = document.createElement('canvas');
  const linenRough = document.createElement('canvas');
  linenAlbedo.width = linenAlbedo.height = linenHeight.width = linenHeight.height = linenRough.width = linenRough.height = linenSize;
  const la = linenAlbedo.getContext('2d');
  const lh = linenHeight.getContext('2d');
  const lr = linenRough.getContext('2d');
  const rngL = seededRandom(151);

  // Warmer bone-cream (#d5cec2) so wraps separate cleanly from pale alabaster skin
  la.fillStyle = '#d5cec2';
  la.fillRect(0, 0, linenSize, linenSize);
  lh.fillStyle = '#808080';
  lh.fillRect(0, 0, linenSize, linenSize);
  // Roughness 0.92 - 0.96 (235 - 245)
  lr.fillStyle = '#efefef';
  lr.fillRect(0, 0, linenSize, linenSize);

  for (let i = 0; i < linenSize; i += 4) {
    const even = (i / 4) % 2 === 0;
    la.fillStyle = even ? 'rgba(255,250,240,0.06)' : 'rgba(120,108,94,0.09)';
    la.fillRect(0, i, linenSize, 2);
    la.fillRect(i, 0, 2, linenSize);

    lh.fillStyle = even ? 'rgba(165,165,165,0.28)' : 'rgba(92,92,92,0.28)';
    lh.fillRect(0, i, linenSize, 2);
    lh.fillRect(i, 0, 2, linenSize);
  }
  // Faint grime / worn cloth variation
  for (let i = 0; i < 600; i++) {
    const x = rngL() * linenSize;
    const y = rngL() * linenSize;
    const r = 6 + rngL() * 26;
    la.fillStyle = rngL() > 0.5 ? 'rgba(168,156,142,0.06)' : 'rgba(224,218,208,0.05)';
    la.beginPath();
    la.arc(x, y, r, 0, Math.PI * 2);
    la.fill();
    const rv = 232 + Math.floor(rngL() * 18);
    lr.fillStyle = `rgba(${rv},${rv},${rv},0.22)`;
    lr.beginPath();
    lr.arc(x, y, r, 0, Math.PI * 2);
    lr.fill();
  }

  const linenMap = register(new THREE.CanvasTexture(linenAlbedo), true, 3, 3);
  const linenNormalMap = register(heightToNormalMap(linenHeight, 1.8), false, 3, 3);
  const linenRoughMap = register(new THREE.CanvasTexture(linenRough), false, 3, 3);

  // --- 1c. Denser Keratin / Bone Texture (Eye-Wings & Rear Head Crest) ---
  const boneSize = 512;
  const boneAlbedo = document.createElement('canvas');
  const boneHeight = document.createElement('canvas');
  const boneRough = document.createElement('canvas');
  boneAlbedo.width = boneAlbedo.height = boneHeight.width = boneHeight.height = boneRough.width = boneRough.height = boneSize;
  const ba = boneAlbedo.getContext('2d');
  const bh = boneHeight.getContext('2d');
  const br = boneRough.getContext('2d');
  const rngB = seededRandom(181);

  ba.fillStyle = '#ddd8d0';
  ba.fillRect(0, 0, boneSize, boneSize);
  bh.fillStyle = '#808080';
  bh.fillRect(0, 0, boneSize, boneSize);
  // Roughness 0.48 - 0.65 (122 - 166)
  br.fillStyle = '#909090';
  br.fillRect(0, 0, boneSize, boneSize);

  for (let i = 0; i < 900; i++) {
    const x = rngB() * boneSize;
    const y = rngB() * boneSize;
    const len = 35 + rngB() * 110;
    const bright = rngB() > 0.48;
    ba.strokeStyle = bright ? 'rgba(244,240,234,0.08)' : 'rgba(170,164,158,0.085)';
    ba.lineWidth = 0.8 + rngB() * 1.4;
    ba.beginPath();
    ba.moveTo(x, y);
    ba.lineTo(x + (rngB() - 0.5) * 14, y + len);
    ba.stroke();

    bh.strokeStyle = bright ? 'rgba(155,155,155,0.2)' : 'rgba(102,102,102,0.2)';
    bh.lineWidth = 1.0;
    bh.beginPath();
    bh.moveTo(x, y);
    bh.lineTo(x + (rngB() - 0.5) * 14, y + len);
    bh.stroke();

    const rv = 122 + Math.floor(rngB() * 44);
    br.strokeStyle = `rgba(${rv},${rv},${rv},0.28)`;
    br.lineWidth = 1.5;
    br.beginPath();
    br.moveTo(x, y);
    br.lineTo(x + (rngB() - 0.5) * 14, y + len);
    br.stroke();
  }

  const boneMap = register(new THREE.CanvasTexture(boneAlbedo), true, 2, 2);
  const boneNormalMap = register(heightToNormalMap(boneHeight, 1.4), false, 2, 2);
  const boneRoughMap = register(new THREE.CanvasTexture(boneRough), false, 2, 2);

  // --- 2. Brushed Metallic Gold (anisotropic directional micro-scratches) ---
  const goldSize = 512;
  const goldAlbedo = document.createElement('canvas');
  const goldRough = document.createElement('canvas');
  const goldBump = document.createElement('canvas');
  goldAlbedo.width = goldAlbedo.height = goldRough.width = goldRough.height = goldBump.width = goldBump.height = goldSize;
  const ga = goldAlbedo.getContext('2d');
  const gr = goldRough.getContext('2d');
  const gb = goldBump.getContext('2d');
  const rngG = seededRandom(202);

  ga.fillStyle = '#e5b238';
  ga.fillRect(0, 0, goldSize, goldSize);
  gr.fillStyle = '#3c3c3c';
  gr.fillRect(0, 0, goldSize, goldSize);
  gb.fillStyle = '#808080';
  gb.fillRect(0, 0, goldSize, goldSize);

  for (let i = 0; i < 1600; i++) {
    const y = rngG() * goldSize;
    const x = rngG() * goldSize;
    const len = 40 + rngG() * 180;
    const shade = rngG() > 0.5;
    ga.strokeStyle = shade ? 'rgba(255,222,126,0.14)' : 'rgba(166,112,20,0.14)';
    ga.lineWidth = 0.6 + rngG() * 1.1;
    ga.beginPath();
    ga.moveTo(x - len * 0.5, y);
    ga.lineTo(x + len * 0.5, y + (rngG() - 0.5) * 1.8);
    ga.stroke();

    const rv = 42 + Math.floor(rngG() * 58);
    gr.strokeStyle = `rgba(${rv},${rv},${rv},0.28)`;
    gr.lineWidth = 0.8 + rngG() * 1.2;
    gr.beginPath();
    gr.moveTo(x - len * 0.5, y);
    gr.lineTo(x + len * 0.5, y);
    gr.stroke();

    const bv = shade ? 148 : 108;
    gb.strokeStyle = `rgba(${bv},${bv},${bv},0.22)`;
    gb.lineWidth = 0.8;
    gb.beginPath();
    gb.moveTo(x - len * 0.5, y);
    gb.lineTo(x + len * 0.5, y);
    gb.stroke();
  }

  const goldMap = register(new THREE.CanvasTexture(goldAlbedo), true, 2, 2);
  const goldRoughMap = register(new THREE.CanvasTexture(goldRough), false, 2, 2);
  const goldNormalMap = register(heightToNormalMap(goldBump, 1.1), false, 2, 2);

  // --- 3. Fine Diagonal Woven Hakama Cloth (Zero Horizontal Banding / Moiré) ---
  const clothSize = 512;
  const clothAlbedo = document.createElement('canvas');
  const clothHeight = document.createElement('canvas');
  const clothRough = document.createElement('canvas');
  clothAlbedo.width = clothAlbedo.height = clothHeight.width = clothHeight.height = clothRough.width = clothRough.height = clothSize;
  const ca = clothAlbedo.getContext('2d');
  const ch = clothHeight.getContext('2d');
  const cr = clothRough.getContext('2d');
  const rngC = seededRandom(303);

  ca.fillStyle = '#121318';
  ca.fillRect(0, 0, clothSize, clothSize);
  ch.fillStyle = '#808080';
  ch.fillRect(0, 0, clothSize, clothSize);
  cr.fillStyle = '#e8e8e8';
  cr.fillRect(0, 0, clothSize, clothSize);

  // Fine diagonal twill micro-weave (prevents horizontal striping!)
  ch.lineWidth = 1.1;
  ca.lineWidth = 1.0;
  for (let i = -clothSize; i < clothSize * 2; i += 6) {
    ca.strokeStyle = i % 12 === 0 ? 'rgba(255,255,255,0.018)' : 'rgba(0,0,0,0.08)';
    ca.beginPath();
    ca.moveTo(i, 0);
    ca.lineTo(i + clothSize * 0.48, clothSize);
    ca.stroke();

    ch.strokeStyle = i % 12 === 0 ? 'rgba(150,150,150,0.22)' : 'rgba(105,105,105,0.22)';
    ch.beginPath();
    ch.moveTo(i, 0);
    ch.lineTo(i + clothSize * 0.48, clothSize);
    ch.stroke();
  }
  // Subtle organic matte variation (roughness 0.88 - 0.96 -> 224 - 245)
  for (let i = 0; i < 1600; i++) {
    const x = rngC() * clothSize;
    const y = rngC() * clothSize;
    const r = 2 + rngC() * 8;
    const v = 224 + Math.floor(rngC() * 21);
    cr.fillStyle = `rgba(${v},${v},${v},0.22)`;
    cr.beginPath();
    cr.arc(x, y, r, 0, Math.PI * 2);
    cr.fill();
  }

  const hakamaMap = register(new THREE.CanvasTexture(clothAlbedo), true, 3, 3);
  const hakamaNormalMap = register(heightToNormalMap(clothHeight, 0.85), false, 3, 3);
  const hakamaRoughMap = register(new THREE.CanvasTexture(clothRough), false, 3, 3);

  // --- 4. Wet Asphalt Floor Roughness & Subtle Stone Etching ---
  const floorSize = 512;
  const floorAlbedo = document.createElement('canvas');
  const floorRough = document.createElement('canvas');
  floorAlbedo.width = floorAlbedo.height = floorRough.width = floorRough.height = floorSize;
  const fa = floorAlbedo.getContext('2d');
  const fr = floorRough.getContext('2d');
  const rngF = seededRandom(404);

  fa.fillStyle = '#0e0f15';
  fa.fillRect(0, 0, floorSize, floorSize);
  fr.fillStyle = '#d4d4d4';
  fr.fillRect(0, 0, floorSize, floorSize);

  // Subtle wet puddle streaks for cinematic crimson/cyan reflections
  for (let i = 0; i < 95; i++) {
    const x = rngF() * floorSize;
    const y = rngF() * floorSize;
    const r = 18 + rngF() * 72;
    const wet = rngF() > 0.45;
    const g = fr.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, wet ? 'rgba(65,65,65,0.48)' : 'rgba(235,235,235,0.38)');
    g.addColorStop(1, 'rgba(195,195,195,0)');
    fr.fillStyle = g;
    fr.beginPath();
    fr.arc(x, y, r, 0, Math.PI * 2);
    fr.fill();
  }
  // Fine asphalt grain
  for (let i = 0; i < 6000; i++) {
    const x = rngF() * floorSize;
    const y = rngF() * floorSize;
    const c = rngF() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.08)';
    fa.fillStyle = c;
    fa.fillRect(x, y, 2, 2);
  }

  const floorMap = register(new THREE.CanvasTexture(floorAlbedo), true, 6, 6);
  const floorRoughMap = register(new THREE.CanvasTexture(floorRough), false, 6, 6);

  // --- 5. Anime Cel-Shading Gradient Ramp ---
  const rampData = new Uint8Array([
    56, 58, 72, 255,
    116, 118, 134, 255,
    194, 194, 198, 255,
    244, 242, 238, 255,
    255, 255, 255, 255,
  ]);
  const toonRamp = new THREE.DataTexture(rampData, 5, 1, THREE.RGBAFormat);
  toonRamp.minFilter = THREE.NearestFilter;
  toonRamp.magFilter = THREE.NearestFilter;
  toonRamp.generateMipmaps = false;
  toonRamp.needsUpdate = true;
  disposable.push(toonRamp);

  // --- 6. Soft Additive Glow Sprite for Sparkles ---
  const spCanvas = document.createElement('canvas');
  spCanvas.width = spCanvas.height = 64;
  const spCtx = spCanvas.getContext('2d');
  const spGrad = spCtx.createRadialGradient(32, 32, 1, 32, 32, 30);
  spGrad.addColorStop(0, 'rgba(255,255,255,1)');
  spGrad.addColorStop(0.28, 'rgba(255,244,210,0.85)');
  spGrad.addColorStop(0.7, 'rgba(255,190,120,0.2)');
  spGrad.addColorStop(1, 'rgba(0,0,0,0)');
  spCtx.fillStyle = spGrad;
  spCtx.fillRect(0, 0, 64, 64);
  const sparkleTex = register(new THREE.CanvasTexture(spCanvas), true, 1, 1);

  return {
    skinMap,
    skinNormalMap,
    skinRoughMap,
    skinDisplacementMap,
    skinAoMap,
    linenMap,
    linenNormalMap,
    linenRoughMap,
    boneMap,
    boneNormalMap,
    boneRoughMap,
    goldMap,
    goldRoughMap,
    goldNormalMap,
    hakamaMap,
    hakamaNormalMap,
    hakamaRoughMap,
    floorMap,
    floorRoughMap,
    toonRamp,
    sparkleTex,
    dispose: () => disposable.forEach((t) => t.dispose()),
  };
}

/**
 * ============================================================================
 * 3. PROCEDURAL WEB AUDIO API SYNTH (Chime + Ratchet Clack + Slash + Slam)
 * ============================================================================
 */
export class MahoragaAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensure() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playAdaptChime() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Mechanical bronze ratchet clack
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(195, now);
    clickOsc.frequency.exponentialRampToValueAtTime(52, now + 0.09);
    clickGain.gain.setValueAtTime(0.28, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    clickOsc.connect(clickGain).connect(ctx.destination);
    clickOsc.start(now);
    clickOsc.stop(now + 0.12);

    // Deep resonant metallic bell/chime (inharmonic temple bell partials)
    const freqs = [146.83, 293.66, 415.3, 622.25, 880.0];
    const amps = [0.22, 0.12, 0.09, 0.06, 0.035];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now + 0.03);
      osc.frequency.exponentialRampToValueAtTime(f * 0.996, now + 2.4);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(amps[idx], now + 0.045);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.6 - idx * 0.35);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + 0.02);
      osc.stop(now + 2.8);
    });
  }

  playSlash(pitch = 1.0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufSize = Math.floor(ctx.sampleRate * 0.28);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.6;
    filter.frequency.setValueAtTime(1600 * pitch, now);
    filter.frequency.exponentialRampToValueAtTime(320 * pitch, now + 0.26);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

    src.connect(filter).connect(g).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.28);
  }

  playSlam() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.42);
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.58);
  }

  playSeveranceCharge() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.85);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, now);
    lp.frequency.exponentialRampToValueAtTime(90, now + 0.85);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
    osc.connect(lp).connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.95);
  }

  playSeveranceTick(step = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = 180 * Math.pow(1.122, step);
    // Crisp bronze clockwork ratchet + harmonic chime
    const click = ctx.createOscillator();
    const cg = ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(base * 1.9, now);
    click.frequency.exponentialRampToValueAtTime(base * 0.55, now + 0.06);
    cg.gain.setValueAtTime(0.18, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    click.connect(cg).connect(ctx.destination);
    click.start(now);
    click.stop(now + 0.08);

    const bell = ctx.createOscillator();
    const bg = ctx.createGain();
    bell.type = 'sine';
    bell.frequency.setValueAtTime(base * 2.0, now);
    bg.gain.setValueAtTime(0.09, now);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    bell.connect(bg).connect(ctx.destination);
    bell.start(now);
    bell.stop(now + 0.5);
  }

  playSeveranceLock() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(2150, now + 0.65);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.065, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.75);
  }

  playWorldSlash() {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Sub-bass reality tear
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(165, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.75);
    sg.gain.setValueAtTime(0.42, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
    sub.connect(sg).connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.9);

    // Metallic katana-gong ring
    [220, 466.16, 830.6, 1396.9].forEach((f, idx) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = idx % 2 === 0 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(f, now);
      o.frequency.exponentialRampToValueAtTime(f * 0.94, now + 1.5);
      g.gain.setValueAtTime(0.11 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.65 - idx * 0.2);
      o.connect(g).connect(ctx.destination);
      o.start(now);
      o.stop(now + 1.7);
    });

    // Razor air-cleave noise sweep
    const bufSize = Math.floor(ctx.sampleRate * 0.55);
    const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.6;
    bp.frequency.setValueAtTime(4200, now);
    bp.frequency.exponentialRampToValueAtTime(240, now + 0.52);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.32, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.54);
    src.connect(bp).connect(ng).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.55);
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

/**
 * ============================================================================
 * 4. BEHAVIOR TREE ENGINE (Normal Skeletal Motion & Autonomous State Logic)
 * ============================================================================
 */
const BTStatus = { SUCCESS: 'SUCCESS', FAILURE: 'FAILURE', RUNNING: 'RUNNING' };

class BTSelector {
  constructor(children) {
    this.children = children;
  }
  tick(bb, dt) {
    for (const child of this.children) {
      const s = child.tick(bb, dt);
      if (s !== BTStatus.FAILURE) return s;
    }
    return BTStatus.FAILURE;
  }
}

class BTSequence {
  constructor(children) {
    this.children = children;
  }
  tick(bb, dt) {
    for (const child of this.children) {
      const s = child.tick(bb, dt);
      if (s !== BTStatus.SUCCESS) return s;
    }
    return BTStatus.SUCCESS;
  }
}

class BTCondition {
  constructor(fn) {
    this.fn = fn;
  }
  tick(bb) {
    return this.fn(bb) ? BTStatus.SUCCESS : BTStatus.FAILURE;
  }
}

class BTAction {
  constructor(name, fn) {
    this.name = name;
    this.fn = fn;
  }
  tick(bb, dt) {
    bb.activeNode = this.name;
    return this.fn(bb, dt);
  }
}

function createBehaviorTree(callbacks) {
  return new BTSelector([
    // Priority 1: Forced Adaptation Wheel Ritual
    new BTSequence([
      new BTCondition((bb) => bb.state === 'adapt' || bb.pendingAdapt),
      new BTAction('AdaptRitual', (bb, dt) => {
        if (bb.pendingAdapt) {
          bb.pendingAdapt = false;
          bb.state = 'adapt';
          bb.stateTimer = 0;
          callbacks.onAdaptStart();
        }
        bb.stateTimer += dt;
        if (bb.stateTimer >= 1.15) {
          bb.state = 'idle';
          bb.stateTimer = 0;
          bb.autoTimer = 0;
          return BTStatus.SUCCESS;
        }
        return BTStatus.RUNNING;
      }),
    ]),

    // Priority 2: Ground Slam Attack
    new BTSequence([
      new BTCondition((bb) => bb.state === 'slam' || bb.pendingSlam),
      new BTAction('GroundSlam', (bb, dt) => {
        if (bb.pendingSlam) {
          bb.pendingSlam = false;
          bb.state = 'slam';
          bb.stateTimer = 0;
          bb.hitFired = false;
        }
        bb.stateTimer += dt;
        if (!bb.hitFired && bb.stateTimer >= 0.44) {
          bb.hitFired = true;
          callbacks.onSlamImpact();
        }
        if (bb.stateTimer >= 1.12) {
          bb.state = 'idle';
          bb.stateTimer = 0;
          bb.autoTimer = 0;
          return BTStatus.SUCCESS;
        }
        return BTStatus.RUNNING;
      }),
    ]),

    // Priority 3: 3-Hit Sword of Extermination Combo
    new BTSequence([
      new BTCondition((bb) => bb.state === 'slash' || bb.pendingSlash),
      new BTAction('SwordSlash', (bb, dt) => {
        if (bb.pendingSlash) {
          bb.pendingSlash = false;
          if (bb.state === 'slash' && bb.comboStep < 3 && bb.stateTimer > 0.14) {
            bb.comboQueued = true;
          } else if (bb.state !== 'slash') {
            bb.state = 'slash';
            bb.comboStep = 1;
            bb.comboQueued = false;
            bb.stateTimer = 0;
            bb.hitFired = false;
          }
        }
        bb.stateTimer += dt;
        const hitTime = bb.comboStep === 1 ? 0.2 : bb.comboStep === 2 ? 0.18 : 0.25;
        const chainTime = bb.comboStep === 1 ? 0.42 : bb.comboStep === 2 ? 0.38 : 0.9;
        const endTime = bb.comboStep === 1 ? 0.68 : bb.comboStep === 2 ? 0.62 : 0.92;

        if (!bb.hitFired && bb.stateTimer >= hitTime) {
          bb.hitFired = true;
          callbacks.onSlashImpact(bb.comboStep);
        }
        if (bb.comboQueued && bb.comboStep < 3 && bb.stateTimer >= chainTime) {
          bb.comboQueued = false;
          bb.comboStep += 1;
          bb.stateTimer = 0;
          bb.hitFired = false;
        }
        if (bb.stateTimer >= endTime) {
          bb.state = 'idle';
          bb.comboStep = 0;
          bb.stateTimer = 0;
          bb.autoTimer = 0;
          return BTStatus.SUCCESS;
        }
        return BTStatus.RUNNING;
      }),
    ]),

    // Priority 4: Skeletal Locomotion (WASD / Arrow keys)
    new BTSequence([
      new BTCondition((bb) => bb.isMoving),
      new BTAction('SkeletalWalk', (bb) => {
        bb.state = bb.isRunning ? 'run' : 'walk';
        bb.activeNode = bb.isRunning ? 'SkeletalSprint' : 'SkeletalWalk';
        return BTStatus.RUNNING;
      }),
    ]),

    // Priority 5: Autonomous Shibuya Behavior (when Auto BT is enabled)
    new BTSequence([
      new BTCondition((bb) => bb.autoBT && bb.state === 'guard'),
      new BTAction('CombatGuard', (bb, dt) => {
        bb.stateTimer += dt;
        if (bb.stateTimer >= 3.8) {
          bb.state = 'idle';
          bb.stateTimer = 0;
          bb.autoTimer = 0;
          return BTStatus.SUCCESS;
        }
        return BTStatus.RUNNING;
      }),
    ]),

    new BTSequence([
      new BTCondition((bb) => bb.autoBT && bb.state === 'scan'),
      new BTAction('TargetScan', (bb, dt) => {
        bb.stateTimer += dt;
        if (bb.stateTimer >= 3.4) {
          bb.state = 'idle';
          bb.stateTimer = 0;
          bb.autoTimer = 0;
          return BTStatus.SUCCESS;
        }
        return BTStatus.RUNNING;
      }),
    ]),

    // Default Fallback: Heavy Breathing Battle-Ready Idle
    new BTAction('IdleBreathing', (bb, dt) => {
      bb.state = 'idle';
      bb.stateTimer += dt;
      if (bb.autoBT) {
        bb.autoTimer += dt;
        if (bb.autoTimer >= bb.nextAutoDelay) {
          bb.autoTimer = 0;
          bb.autoCycle = (bb.autoCycle + 1) % 3;
          bb.stateTimer = 0;
          if (bb.autoCycle === 0) {
            bb.state = 'scan';
            bb.nextAutoDelay = 5.2;
          } else if (bb.autoCycle === 1) {
            bb.state = 'guard';
            bb.nextAutoDelay = 5.6;
          } else {
            bb.pendingAdapt = true;
            bb.nextAutoDelay = 6.5;
          }
        }
      }
      return BTStatus.RUNNING;
    }),
  ]);
}

/**
 * ============================================================================
 * 5. PARAMETRIC SCULPTED GEOMETRY BUILDERS + CEL-SHADED OUTLINE SYSTEM
 * ============================================================================
 */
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

function buildSculptedLoft(ringCount, segCount, sampleFn, mat, capClosed = true) {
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
  // Seam weld normals horizontally across u=0 / u=1
  if (capClosed) {
    const norm = geo.attributes.normal;
    for (let i = 0; i <= ringCount; i++) {
      const i0 = i * (segCount + 1);
      const i1 = i0 + segCount;
      const nx = norm.getX(i0) + norm.getX(i1);
      const ny = norm.getY(i0) + norm.getY(i1);
      const nz = norm.getZ(i0) + norm.getZ(i1);
      const l = Math.hypot(nx, ny, nz) || 1;
      norm.setXYZ(i0, nx / l, ny / l, nz / l);
      norm.setXYZ(i1, nx / l, ny / l, nz / l);
    }
    norm.needsUpdate = true;
  }
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildTubeLoft(points, radiusFn, tubSegs, radSegs, mat, deformFn = null) {
  const curve = new THREE.CatmullRomCurve3(points);
  const tangents = [];
  for (let i = 0; i <= tubSegs; i++) tangents.push(curve.getTangentAt(i / tubSegs).normalize());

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
    normals.push(prevN);
    binormals.push(new THREE.Vector3().crossVectors(ti, prevN).normalize());
  }

  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= tubSegs; i++) {
    const v = i / tubSegs;
    const center = curve.getPointAt(v);
    const r = radiusFn(v);
    const N = normals[i];
    const B = binormals[i];
    for (let j = 0; j <= radSegs; j++) {
      const u = j / radSegs;
      const ang = u * Math.PI * 2;
      let sx = 1;
      let sy = 1;
      let dr = 1;
      if (deformFn) {
        const res = deformFn(v, ang, center);
        if (res.sx !== undefined) sx = res.sx;
        if (res.sy !== undefined) sy = res.sy;
        if (res.dr !== undefined) dr = res.dr;
      }
      const ca = Math.cos(ang) * r * dr * sx;
      const sa = Math.sin(ang) * r * dr * sy;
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
    const l = Math.hypot(nx, ny, nz) || 1;
    norm.setXYZ(i0, nx / l, ny / l, nz / l);
    norm.setXYZ(i1, nx / l, ny / l, nz / l);
  }
  norm.needsUpdate = true;

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createSculptedFeatherGeometry(width, length) {
  // Broad, softly-rounded overlapping feather blade with sculpted central quill ridge & camber
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(width * 0.62, length * 0.14, width * 0.72, length * 0.56, width * 0.36, length * 0.88);
  shape.quadraticCurveTo(width * 0.14, length * 0.99, 0, length);
  shape.quadraticCurveTo(-width * 0.16, length * 0.98, -width * 0.4, length * 0.84);
  shape.bezierCurveTo(-width * 0.68, length * 0.52, -width * 0.58, length * 0.14, 0, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.014, width * 0.18),
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 10,
  });

  // Downward arch camber, slight cup curve across width, and prominent central rachis quill ridge
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const halfDepth = Math.max(0.007, width * 0.09);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp(y / Math.max(length, 0.001), 0, 1);
    const archZ = -t * t * length * 0.19 - Math.abs(x) * 0.08;
    const ridgeBoost = Math.exp(-Math.pow(x / (width * 0.2 + 0.001), 2)) * 0.015 * (1 - t * 0.55);
    pos.setZ(i, z + archZ + Math.sign(z - halfDepth) * ridgeBoost);

    // Baked AO gradient: darker where feather tucks into wing root/underneath, brighter at edge tip
    const rootShade = THREE.MathUtils.lerp(0.54, 1.0, Math.pow(t, 0.55));
    const edgeLift = Math.abs(x) / (width * 0.65 + 0.001) * 0.08;
    const backAO = z < halfDepth * 0.5 ? 0.82 : 1.0;
    const vCol = THREE.MathUtils.clamp((rootShade + edgeLift) * backAO, 0.42, 1.0);
    colors[i * 3] = vCol;
    colors[i * 3 + 1] = vCol;
    colors[i * 3 + 2] = vCol * 0.99;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function applySculptVertexAO(geo, aoFn) {
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = norm ? norm.getX(i) : 0;
    const ny = norm ? norm.getY(i) : 1;
    const nz = norm ? norm.getZ(i) : 0;
    const c = THREE.MathUtils.clamp(aoFn(x, y, z, nx, ny, nz), 0.28, 1.0);
    colors[i * 3] = c;
    colors[i * 3 + 1] = c * 0.995;
    colors[i * 3 + 2] = c * 0.985;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

export function createOutlineMaterial(thickness = 0.011) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uThickness: { value: thickness },
      uColor: { value: new THREE.Color(0x0b0a14) },
    },
    vertexShader: `
      uniform float uThickness;
      void main() {
        vec3 extruded = position + normalize(normal) * uThickness;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(extruded, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
      }
    `,
  });
}

function registerStylableMeshes(root, pbrToToon, outlineMat, outlineList, skipNames = new Set()) {
  root.traverse((obj) => {
    if (!obj.isMesh || obj.userData.noOutline) return;
    if (skipNames.has(obj.name)) return;
    if (pbrToToon.has(obj.material)) {
      obj.userData.pbrMat = obj.material;
      obj.userData.toonMat = pbrToToon.get(obj.material);
      const thick = obj.userData.outlineThickness !== undefined ? obj.userData.outlineThickness : 0.008;
      if (thick > 0) {
        const outline = new THREE.Mesh(obj.geometry, outlineMat.clone());
        outline.material.uniforms.uThickness.value = thick;
        outline.visible = false;
        outline.userData.isOutline = true;
        obj.add(outline);
        outlineList.push(outline);
      }
    }
  });
}

/**
 * ============================================================================
 * 6. SHARED TORSO SURFACE FORMULA (Allows Gold Harness to Hug Flush)
 * ============================================================================
 */
function sampleTorsoSurface(v, theta) {
  const y = -0.22 + v * 1.38; // spans pelvis tucked inside up to neck top (spine local)
  const rxBase = smoothSample(
    [
      [0.0, 0.004], [0.06, 0.25], [0.16, 0.245], [0.3, 0.295],
      [0.46, 0.40], [0.62, 0.495], [0.74, 0.515], [0.83, 0.345],
      [0.9, 0.175], [0.96, 0.145], [1.0, 0.004],
    ],
    v
  );
  const rzBase = smoothSample(
    [
      [0.0, 0.004], [0.06, 0.195], [0.16, 0.185], [0.3, 0.21],
      [0.46, 0.255], [0.62, 0.285], [0.74, 0.25], [0.83, 0.19],
      [0.9, 0.15], [0.96, 0.135], [1.0, 0.004],
    ],
    v
  );

  const front = Math.max(0, Math.cos(theta));
  const back = Math.max(0, -Math.cos(theta));
  const absTheta = Math.abs(theta);

  // Broad muscular pectorals + crisp lower pec shelf + sternum furrow
  const pecV = Math.exp(-Math.pow((v - 0.635) / 0.088, 2));
  const pecShape = absTheta < 1.18 ? Math.pow(Math.sin((absTheta / 1.18) * Math.PI), 0.65) : 0;
  const pecShelf = v > 0.54 && v < 0.59 ? -Math.exp(-Math.pow((v - 0.56) / 0.02, 2)) * 0.015 * front : 0;
  const pecBulge = pecV * pecShape * front * 0.072 + pecShelf;
  const sternum = Math.exp(-Math.pow(theta / 0.11, 2)) * pecV * -0.028;

  // Clavicle ridge above upper chest
  const clavV = Math.exp(-Math.pow((v - 0.775) / 0.024, 2));
  const clav = clavV * Math.sin(Math.min(1, absTheta / 1.05) * Math.PI) * front * 0.018;

  // Defined 6-pack rectus abdominis + linea alba
  const abV = v > 0.16 && v < 0.49 ? Math.sin(((v - 0.16) / 0.33) * Math.PI) : 0;
  const abCols = absTheta < 0.48 ? Math.sin((absTheta / 0.48) * Math.PI) : 0;
  const abRows = 0.5 + 0.5 * Math.cos((v - 0.175) * Math.PI * 24);
  const abBulge = abV * abCols * (0.022 + 0.017 * abRows) - Math.exp(-Math.pow(theta / 0.075, 2)) * abV * 0.02;

  // Obliques & Serratus Anterior ribs
  const oblV = v > 0.12 && v < 0.38 ? Math.sin(((v - 0.12) / 0.26) * Math.PI) : 0;
  const oblLat = Math.exp(-Math.pow((absTheta - 0.92) / 0.28, 2));
  const oblBulge = oblV * oblLat * 0.032;

  const serV = v > 0.38 && v < 0.56 ? Math.sin(((v - 0.38) / 0.18) * Math.PI) : 0;
  const serRibs = serV * Math.exp(-Math.pow((absTheta - 1.04) / 0.26, 2)) * (0.5 + 0.5 * Math.sin(v * 72)) * 0.015;

  // Flaring Back Lats + Trapezius slope + Deep Spinal Groove
  const backLatV = v > 0.34 && v < 0.8 ? Math.sin(((v - 0.34) / 0.46) * Math.PI) : 0;
  const latBulge =
    back * backLatV * Math.sin(Math.min(1, (Math.PI - absTheta) / 1.08) * Math.PI) * 0.056 -
    Math.exp(-Math.pow((Math.PI - absTheta) / 0.16, 2)) * back * 0.032;

  // Trapezius thick neck-to-shoulder bridge
  const trapV = Math.exp(-Math.pow((v - 0.825) / 0.068, 2));
  const trapBulge = trapV * Math.exp(-Math.pow((absTheta - 1.45) / 0.72, 2)) * 0.044;

  // Gentle anterior neck SCM tendons
  const neckV = v > 0.86 && v < 0.98 ? 1 : 0;
  const scm = neckV * Math.exp(-Math.pow((absTheta - 0.52) / 0.18, 2)) * front * 0.014;

  // Integrated shoulder-side taper cushion
  const sideFlare = Math.exp(-Math.pow((v - 0.745) / 0.08, 2)) * Math.exp(-Math.pow((absTheta - Math.PI * 0.5) / 0.36, 2)) * 0.038;

  return {
    x: Math.sin(theta) * (rxBase + sideFlare + oblBulge + serRibs + trapBulge * 0.65),
    y,
    z: Math.cos(theta) * (rzBase + pecBulge + sternum + clav + abBulge + latBulge + scm),
  };
}

/**
 * ============================================================================
 * 7. COMPONENT BUILDERS: Sculpted Face, Grinning Jaw, Neck Bridge & 4 Eye-Wings
 * Matches reference statue: zero bug-eye spheres, deep vertical brow/philtrum
 * furrows, wide clenched-teeth grin, thick SCM neck, bent-arch feathered wings
 * ============================================================================
 */
export function createHeadAndWings(mats) {
  const head = new THREE.Group();
  head.name = 'HeadAndWings';
  const skinHeadMat = mats.skinHead || mats.skin;
  const boneWingMat = mats.boneWing || skinHeadMat;
  // --- A. Seamless Shortened, Thickened Muscular Neck, Collarbone & Trapezius Transition ---
  // Uses mats.skin directly (same PBR/toon mapping as torso) with welded smooth normals (computeVertexNormals inside buildSculptedLoft)
  const smooth01 = (e0, e1, val) => {
    const t = THREE.MathUtils.clamp((val - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  const neckLoft = buildSculptedLoft(56, 72, (u, v, theta) => {
    // Muscular column rising smoothly from upper chest (y=-0.34) firmly inside skull base (y=+0.22)
    const y = -0.34 + v * 0.56;
    const rx = smoothSample(
      [[0.0, 0.275], [0.16, 0.305], [0.32, 0.238], [0.52, 0.184], [0.72, 0.156], [0.86, 0.142], [1.0, 0.128]],
      v
    );
    const rz = smoothSample(
      [[0.0, 0.205], [0.16, 0.21], [0.32, 0.176], [0.52, 0.148], [0.72, 0.136], [0.86, 0.132], [1.0, 0.124]],
      v
    );
    // Smooth curve seating throat cleanly behind the projecting chin with zero pinch or shelf gap
    const zShift = smoothSample(
      [[0.0, -0.04], [0.16, -0.04], [0.32, -0.04], [0.52, -0.038], [0.72, -0.032], [0.86, -0.024], [1.0, -0.018]],
      v
    );

    const front = Math.max(0, Math.cos(theta));
    const back = Math.max(0, -Math.cos(theta));
    const absTheta = Math.abs(theta);
    const bottomFade = smooth01(0.02, 0.14, v);

    // Embedded diagonal sternocleidomastoid (SCM) ridges — flush in skin, fading cleanly to zero at both ends
    const scmT = THREE.MathUtils.clamp((v - 0.16) / 0.72, 0, 1);
    const scmTargetTheta = 0.24 + Math.pow(scmT, 0.92) * 1.18;
    const scmFade = smooth01(0.08, 0.24, v) * (1.0 - smooth01(0.76, 0.94, v));
    const scmRidge = scmFade * Math.exp(-Math.pow((absTheta - scmTargetTheta) / 0.22, 2)) * 0.014;

    // Gentle low-relief collarbone (clavicle) contours sweeping laterally outward above chest line
    const clavLine = 0.15 + Math.sin(Math.min(1, absTheta / 1.25) * Math.PI * 0.65) * 0.016;
    const clavMask = absTheta > 0.14 && absTheta < 1.32 ? Math.sin(((absTheta - 0.14) / 1.18) * Math.PI) : 0;
    const clavFrontBias = Math.max(0, Math.cos(theta * 0.85));
    const clavRidge = bottomFade * Math.exp(-Math.pow((v - clavLine) / 0.036, 2)) * clavMask * clavFrontBias * 0.013;

    // Soft recessed suprasternal notch (hollow of the throat) centered between the clavicles
    const notch = bottomFade * Math.exp(-Math.pow((v - 0.16) / 0.055, 2)) * Math.exp(-Math.pow(theta / 0.2, 2)) * -0.015 * front;

    // Soft rounded thyroid contour + smooth gentle flare at top of throat meeting the underside of the jaw
    const thyroid = front * Math.exp(-Math.pow(theta / 0.24, 2)) * Math.exp(-Math.pow((v - 0.5) / 0.15, 2)) * 0.004;
    const submental = front * Math.exp(-Math.pow((v - 0.86) / 0.16, 2)) * Math.exp(-Math.pow(theta / 0.85, 2)) * 0.016;

    // Natural sloping trapezius curves connecting sides/back of neck smoothly onto shoulders & nape
    const trapAdd = bottomFade * Math.exp(-Math.pow((v - 0.24) / 0.15, 2)) * Math.exp(-Math.pow((absTheta - 1.75) / 0.68, 2)) * 0.032;
    const napePad = back * Math.exp(-Math.pow((v - 0.56) / 0.28, 2)) * Math.exp(-Math.pow((Math.PI - absTheta) / 0.85, 2)) * 0.022;

    const rX = rx + trapAdd + scmRidge + clavRidge * 0.9 + notch * 0.3;
    const rZ = rz + scmRidge + clavRidge + notch + submental + thyroid + napePad;

    return {
      x: Math.sin(theta) * rX,
      y,
      z: Math.cos(theta) * rZ + zShift,
    };
  }, mats.skin);
  neckLoft.userData.outlineThickness = 0.008;
  head.add(neckLoft);

  // Dedicated enlarged face group seated smoothly onto the neck while keeping the sharp projecting jawline!
  const faceGroup = new THREE.Group();
  faceGroup.name = 'MahoragaFace';
  faceGroup.position.set(0, 0.066, 0.042);
  faceGroup.scale.set(1.2, 1.26, 1.24);
  head.add(faceGroup);

  // --- B. Sculpted Cranium with Vertical Furrows, Square Chin & Recessed Smile ---
  const cranium = buildSculptedLoft(72, 72, (u, v, theta) => {
    const y = -0.02 + v * 0.44;
    const rx = smoothSample([[0, 0.004], [0.09, 0.108], [0.22, 0.14], [0.45, 0.16], [0.7, 0.17], [0.89, 0.132], [1, 0.004]], v);
    const rz = smoothSample([[0, 0.004], [0.1, 0.148], [0.24, 0.18], [0.48, 0.202], [0.72, 0.214], [0.9, 0.16], [1, 0.004]], v);
    const front = Math.max(0, Math.cos(theta));
    const absTheta = Math.abs(theta);

    // Chiseled strong heroic chin projecting crisply ahead of the recessed throat
    const chinV = Math.exp(-Math.pow((v - 0.11) / 0.068, 2));
    const chinMask = Math.exp(-Math.pow(theta / 0.58, 2));
    const chinWidth = chinV * Math.exp(-Math.pow((absTheta - 0.26) / 0.19, 2)) * 0.028;
    const chinForward = chinV * chinMask * front * 0.058;
    const chinGrooves = chinV * chinMask * (Math.cos(theta * 24) * 0.004 - Math.exp(-Math.pow(theta / 0.09, 2)) * 0.0075);

    // Sharp angular jaw / mandibular gonial ridge curving crisply back beneath cheeks
    const jawAngle = Math.exp(-Math.pow((v - 0.2) / 0.072, 2)) * Math.exp(-Math.pow((absTheta - 0.98) / 0.27, 2)) * 0.044;
    const jawRidge =
      Math.exp(-Math.pow((v - (0.12 + Math.min(1, absTheta / 1.15) * 0.11)) / 0.045, 2)) *
      Math.exp(-Math.pow((absTheta - 0.65) / 0.45, 2)) *
      0.018;

    // Sinister upturned crescent mouth cavity carving (corners pull UP into grin!)
    const mouthArcV = 0.285 + Math.pow(Math.min(1, absTheta / 0.85), 2.0) * 0.055;
    const inMouthTheta = Math.exp(-Math.pow(theta / 0.72, 4)); // crisp corner drop-off
    const mouthCut = Math.exp(-Math.pow((v - mouthArcV) / 0.062, 2)) * inMouthTheta * -0.058;

    // Cheek laugh-line creases framing the wide grin
    const cheekFold =
      Math.exp(-Math.pow((absTheta - 0.76) / 0.1, 2)) *
      Math.exp(-Math.pow((v - 0.34) / 0.11, 2)) *
      0.018;
    const cheekbone =
      Math.exp(-Math.pow((v - 0.44) / 0.085, 2)) *
      Math.exp(-Math.pow((absTheta - 0.72) / 0.26, 2)) *
      0.025;

    // Iconic reference center face: tall continuous vertical furrowed nasal/philtrum ridge (NO round nose bulb!)
    const centerBridgeV = v > 0.36 && v < 0.84 ? Math.sin(((v - 0.36) / 0.48) * Math.PI) : 0;
    const bridgeMask = Math.exp(-Math.pow(theta / 0.36, 2)) * front;
    const verticalFurrows = Math.cos(theta * 19) * 0.012 + Math.cos(theta * 9.5) * 0.01;
    const browSlope = Math.exp(-Math.pow((v - 0.74) / 0.12, 2)) * Math.exp(-Math.pow(theta / 0.42, 2)) * 0.026;
    const upperLipPull = Math.exp(-Math.pow((v - 0.385) / 0.036, 2)) * Math.exp(-Math.pow(theta / 0.62, 2)) * 0.018;

    // Sculpted recessed eye-wing sockets under forehead/brow (no floating spheres!)
    const upperSocket =
      Math.exp(-Math.pow((v - 0.66) / 0.095, 2)) *
      Math.exp(-Math.pow((absTheta - 0.56) / 0.25, 2)) *
      -0.036;
    const lowerSocket =
      Math.exp(-Math.pow((v - 0.51) / 0.08, 2)) *
      Math.exp(-Math.pow((absTheta - 0.52) / 0.24, 2)) *
      -0.03;

    // Elongated crown dome curving slightly back toward dorsal crest
    const crownTilt = Math.max(0, v - 0.58) * -0.09;

    return {
      x: Math.sin(theta) * (rx + chinWidth + jawAngle + jawRidge + cheekbone + cheekFold),
      y,
      z:
        Math.cos(theta) *
          (rz +
            chinForward +
            chinGrooves +
            jawRidge * 0.55 +
            mouthCut +
            browSlope +
            upperLipPull +
            centerBridgeV * bridgeMask * (0.018 + verticalFurrows) +
            upperSocket +
            lowerSocket) +
        crownTilt,
    };
  }, skinHeadMat);

  // Baked sculptural AO giving razor-sharp ZBrush contrast inside vertical face folds, wing sockets & grin!
  applySculptVertexAO(cranium.geometry, (x, y, z, nx, ny) => {
    const absX = Math.abs(x);
    let ao = 0.96;
    if (z > 0.06) {
      // Deep AO inside upper/lower wing root sockets
      const dUp = Math.hypot((absX - 0.072) / 0.06, (y - 0.285) / 0.055);
      const dLo = Math.hypot((absX - 0.078) / 0.058, (y - 0.205) / 0.048);
      if (dUp < 1.25) ao = Math.min(ao, THREE.MathUtils.lerp(0.36, 0.96, THREE.MathUtils.clamp(dUp / 1.25, 0, 1)));
      if (dLo < 1.25) ao = Math.min(ao, THREE.MathUtils.lerp(0.36, 0.96, THREE.MathUtils.clamp(dLo / 1.25, 0, 1)));

      // Vertical muscle furrow contrast along central forehead/philtrum bridge
      if (y > 0.14 && y < 0.34 && absX < 0.065) {
        const thetaApprox = Math.atan2(x, Math.max(0.05, z));
        const groove = 0.5 + 0.5 * Math.cos(thetaApprox * 19);
        ao = Math.min(ao, 0.62 + groove * 0.36);
      }

      // Chin vertical striation tension shadows
      if (y > -0.01 && y < 0.075 && absX < 0.08) {
        const thetaApprox = Math.atan2(x, Math.max(0.05, z));
        const cGroove = 0.5 + 0.5 * Math.cos(thetaApprox * 24);
        ao = Math.min(ao, 0.72 + cGroove * 0.26);
      }

      // Deep dark mouth recess shadowing right behind lips
      const grinY = 0.105 + Math.pow(Math.min(1, absX / 0.115), 2) * 0.025;
      if (absX < 0.112 && Math.abs(y - grinY) < 0.036) {
        const mDepth = Math.abs(y - grinY) / 0.036;
        ao = Math.min(ao, THREE.MathUtils.lerp(0.28, 0.9, mDepth * mDepth));
      }
    }
    // Crisp underside jawline shadow separating mandible cleanly from recessed neck
    if (y < 0.08) ao *= THREE.MathUtils.lerp(0.46, 1.0, THREE.MathUtils.clamp((y + 0.02) / 0.1, 0, 1));
    return ao * (0.88 + Math.max(0, ny) * 0.12);
  });
  cranium.userData.outlineThickness = 0.007;
  faceGroup.add(cranium);

  // --- C. Wide Menacing Clenched-Teeth Grin (Visible, Crisp, Curved & Beveled) ---
  // Dark interior mouth wall directly behind teeth
  const mouthBacking = new THREE.Mesh(
    new THREE.CylinderGeometry(0.118, 0.105, 0.068, 28, 1, false, -Math.PI * 0.44, Math.PI * 0.88),
    mats.socket
  );
  mouthBacking.position.set(0, 0.108, 0.066);
  mouthBacking.scale.set(1.04, 0.9, 1.02);
  mouthBacking.userData.noOutline = true;
  faceGroup.add(mouthBacking);

  // Dark upper & lower subtle gum rims framing tooth roots
  [-1, 1].forEach((row) => {
    const gumPts = [];
    for (let i = 0; i <= 12; i++) {
      const f = (i / 12) * 2 - 1; // -1..1
      const th = f * 0.72;
      const smileLift = f * f * 0.024;
      gumPts.push(new THREE.Vector3(Math.sin(th) * 0.132, 0.108 + row * 0.023 + smileLift, Math.cos(th) * 0.172));
    }
    const gumMesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(gumPts), 24, 0.0085, 8, false), mats.socket);
    gumMesh.userData.noOutline = true;
    faceGroup.add(gumMesh);
  });

  // Rounded-bevel gleaming clenched tooth crown geometry (shared & cleanly disposed)
  const makeToothGeo = (w, h, d) => {
    const s = new THREE.Shape();
    const r = Math.min(w, h) * 0.28;
    s.moveTo(-w * 0.5 + r, -h * 0.5);
    s.lineTo(w * 0.5 - r, -h * 0.5);
    s.quadraticCurveTo(w * 0.5, -h * 0.5, w * 0.5, -h * 0.5 + r);
    s.lineTo(w * 0.5, h * 0.5 - r);
    s.quadraticCurveTo(w * 0.5, h * 0.5, w * 0.5 - r, h * 0.5);
    s.lineTo(-w * 0.5 + r, h * 0.5);
    s.quadraticCurveTo(-w * 0.5, h * 0.5, -w * 0.5, h * 0.5 - r);
    s.lineTo(-w * 0.5, -h * 0.5 + r);
    s.quadraticCurveTo(-w * 0.5, -h * 0.5, -w * 0.5 + r, -h * 0.5);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: d,
      bevelEnabled: true,
      bevelThickness: 0.0028,
      bevelSize: 0.0018,
      bevelSegments: 2,
    });
    g.center();
    return g;
  };

  // Tightly clenched gleaming smile rows: 10 upper + 10 lower teeth visible cleanly across grin!
  const incisorGeo = makeToothGeo(0.0175, 0.023, 0.016);
  const lateralGeo = makeToothGeo(0.0145, 0.021, 0.015);
  const molarGeo = makeToothGeo(0.013, 0.0185, 0.014);
  const numHalf = 5;
  for (let i = -numHalf + 0.5; i <= numHalf - 0.5; i += 1) {
    const f = i / (numHalf - 0.5); // -1..1
    const absF = Math.abs(f);
    const th = f * 0.7;
    const smileLift = f * f * 0.026;
    const rX = 0.141;
    const rZ = 0.184;
    const geo = absF < 0.25 ? incisorGeo : absF < 0.65 ? lateralGeo : molarGeo;

    // Upper tooth resting right along upper smile curve
    const uTooth = new THREE.Mesh(geo, mats.ivory);
    uTooth.position.set(Math.sin(th) * rX, 0.118 + smileLift, Math.cos(th) * rZ);
    uTooth.rotation.set(0.06, th, -f * 0.1);
    uTooth.castShadow = false;
    uTooth.userData.noOutline = true;
    faceGroup.add(uTooth);

    // Lower tooth clenched tightly edge-to-edge beneath upper tooth
    const lTooth = new THREE.Mesh(geo, mats.ivory);
    lTooth.scale.set(0.92, 0.88, 0.94);
    lTooth.position.set(Math.sin(th) * (rX - 0.004), 0.095 + smileLift * 0.96, Math.cos(th) * (rZ - 0.006));
    lTooth.rotation.set(-0.08, th, -f * 0.08);
    lTooth.castShadow = false;
    lTooth.userData.noOutline = true;
    faceGroup.add(lTooth);
  }

  // Taut sculpted upper & lower lip rims framing the clenched teeth (thin & menacing, NOT rubber rings!)
  const upperLipPts = [];
  const lowerLipPts = [];
  for (let i = 0; i <= 20; i++) {
    const f = (i / 20) * 2 - 1;
    const th = f * 0.78;
    const smileLift = f * f * 0.028;
    const taperOut = Math.abs(f) > 0.75 ? -0.008 : 0;
    upperLipPts.push(
      new THREE.Vector3(Math.sin(th) * 0.146, 0.136 + smileLift + taperOut * 0.4, Math.cos(th) * 0.188 + taperOut)
    );
    lowerLipPts.push(
      new THREE.Vector3(Math.sin(th) * 0.142, 0.079 + smileLift * 0.95 - taperOut * 0.4, Math.cos(th) * 0.183 + taperOut)
    );
  }
  const upperLip = buildTubeLoft(
    upperLipPts,
    (v) => smoothSample([[0, 0.007], [0.22, 0.014], [0.5, 0.016], [0.78, 0.014], [1, 0.007]], v),
    28,
    10,
    skinHeadMat
  );
  applySculptVertexAO(upperLip.geometry, (x, y, z, nx, ny) => (ny < -0.25 ? 0.56 : 0.98));
  upperLip.userData.outlineThickness = 0.003;
  faceGroup.add(upperLip);

  const lowerLip = buildTubeLoft(
    lowerLipPts,
    (v) => smoothSample([[0, 0.006], [0.2, 0.012], [0.5, 0.015], [0.8, 0.012], [1, 0.006]], v),
    28,
    10,
    skinHeadMat
  );
  applySculptVertexAO(lowerLip.geometry, (x, y, z, nx, ny) => (ny > 0.35 ? 0.6 : 0.95));
  lowerLip.userData.outlineThickness = 0.003;
  faceGroup.add(lowerLip);

  // --- D. Segmented Elongated Pale-White Dorsal Tail/Crest curving behind spine ---
  const dorsalPoints = [
    new THREE.Vector3(0, 0.31, -0.05),
    new THREE.Vector3(0, 0.24, -0.26),
    new THREE.Vector3(0, -0.08, -0.43),
    new THREE.Vector3(0, -0.48, -0.41),
    new THREE.Vector3(0, -0.94, -0.49),
  ];
  const dorsalTail = buildTubeLoft(
    dorsalPoints,
    (v) => smoothSample([[0, 0.11], [0.22, 0.125], [0.55, 0.102], [0.82, 0.06], [1, 0.022]], v),
    40,
    20,
    boneWingMat,
    (v, ang) => {
      const seg = Math.sin(v * Math.PI * 11);
      const rib = 1.0 + seg * 0.105 * (1 - v * 0.4);
      const ridge = Math.abs(Math.sin(ang)) < 0.25 ? 1.08 : 1.0;
      return { sx: 0.9, sy: 1.08, dr: rib * ridge };
    }
  );
  applySculptVertexAO(dorsalTail.geometry, (x, y, z) => {
    const segBand = 0.5 + 0.5 * Math.sin(y * 28);
    return 0.68 + segBand * 0.3;
  });
  dorsalTail.userData.outlineThickness = 0.006;
  dorsalTail.position.set(0, 0.14, 0.015);
  head.add(dorsalTail);

  // --- E. Four Iconic Arched, Bent-Elbow Draped Feathered Eye-Wings ---
  const buildEyeWing = (side, isUpper) => {
    const wg = new THREE.Group();

    // Sculpted bent-elbow wing arm spine matching reference silhouette:
    // rises UP smoothly from orbital furrow -> sharp curved peak -> droops DOWN & sweeps BACK!
    const spinePts = isUpper
      ? [
          new THREE.Vector3(side * 0.052, 0.295, 0.165), // rooted inside upper brow ridge (NO black ball!)
          new THREE.Vector3(side * 0.195, 0.425, 0.165), // ascending muscular stalk
          new THREE.Vector3(side * 0.34, 0.515, 0.115),  // iconic wide bent-elbow wing peak!
          new THREE.Vector3(side * 0.54, 0.41, 0.0),     // sweeping steeply downward & outward
          new THREE.Vector3(side * 0.77, 0.27, -0.14),
          new THREE.Vector3(side * 0.98, 0.125, -0.3),
        ]
      : [
          new THREE.Vector3(side * 0.062, 0.205, 0.168), // rooted snugly below upper stalk
          new THREE.Vector3(side * 0.195, 0.255, 0.172), // thick rounded knuckle projecting slightly forward
          new THREE.Vector3(side * 0.315, 0.285, 0.135), // lower wing elbow arch
          new THREE.Vector3(side * 0.51, 0.175, 0.025),  // draping tightly underneath upper wing!
          new THREE.Vector3(side * 0.715, 0.045, -0.11),
          new THREE.Vector3(side * 0.89, -0.065, -0.255),
        ];

    const spineCurve = new THREE.CatmullRomCurve3(spinePts);

    // Thick fleshy sculpted leading wing bone tapering gracefully toward outer tip
    const bone = buildTubeLoft(
      spinePts,
      (v) => smoothSample([[0, isUpper ? 0.054 : 0.044], [0.22, isUpper ? 0.052 : 0.042], [0.46, isUpper ? 0.042 : 0.035], [0.8, 0.023], [1, 0.011]], v),
      32,
      14,
      boneWingMat
    );
    applySculptVertexAO(bone.geometry, (x, y, z, nx, ny) => {
      const rootDark = Math.abs(x) < 0.12 ? THREE.MathUtils.lerp(0.45, 0.96, (Math.abs(x) - 0.04) / 0.08) : 1.0;
      const underDark = ny < -0.2 ? 0.72 : 1.0;
      return rootDark * underDark;
    });
    bone.userData.outlineThickness = 0.0055;
    wg.add(bone);

    // Shingled dense overlapping feather fans (3 tiers so zero spiky gaps exist!)
    const fGeoCache = new Map();
    const getFeatherGeo = (w, len) => {
      const key = `${Math.round(w * 200)}_${Math.round(len * 100)}`;
      if (!fGeoCache.has(key)) fGeoCache.set(key, createSculptedFeatherGeometry(w, len));
      return fGeoCache.get(key);
    };

    const placeFeatherTier = (count, tStart, tEnd, lenBase, lenAmp, wBase, zOff, yOff, droopBias, sweepBias, thicknessOut) => {
      for (let i = 0; i < count; i++) {
        const f = i / Math.max(1, count - 1);
        const t = THREE.MathUtils.lerp(tStart, tEnd, f);
        const pt = spineCurve.getPointAt(t);
        const tang = spineCurve.getTangentAt(t).normalize();
        const len = lenBase + Math.sin(Math.pow(f, 0.72) * Math.PI) * lenAmp + f * lenBase * 0.18;
        const w = wBase * (1.0 - f * 0.22);

        const feather = new THREE.Mesh(getFeatherGeo(w, len), boneWingMat);
        feather.castShadow = true;
        feather.receiveShadow = true;
        feather.userData.outlineThickness = thicknessOut;
        feather.position.set(pt.x, pt.y + yOff, pt.z + zOff);

        // Fan feathers gracefully outward, downward & swept back along the drooping wing silhouette
        const dir = new THREE.Vector3(
          side * (0.48 + f * sweepBias),
          droopBias + (1 - f) * -0.18,
          -0.46 - f * 0.28
        ).addScaledVector(tang, 0.18).normalize();
        feather.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        feather.rotateY(side * (0.28 + f * 0.18));
        // Gentle shingle overlap tilt so each blade steps cleanly over its neighbor
        feather.rotateX(0.06 * (i % 2 === 0 ? 1 : 0.4));
        wg.add(feather);
      }
    };

    // Tier 1: Long outer primary flight feathers (forms crisp iconic layered tips)
    placeFeatherTier(
      isUpper ? 13 : 11,
      0.3,
      0.98,
      isUpper ? 0.33 : 0.26,
      isUpper ? 0.19 : 0.13,
      isUpper ? 0.112 : 0.092,
      -0.016,
      -0.01,
      isUpper ? -0.56 : -0.6,
      0.52,
      0.0045
    );
    // Tier 2: Dense broad mid secondary feathers filling wing fan seamlessly
    placeFeatherTier(
      isUpper ? 14 : 11,
      0.22,
      0.92,
      isUpper ? 0.24 : 0.19,
      isUpper ? 0.11 : 0.08,
      isUpper ? 0.106 : 0.088,
      0.004,
      -0.005,
      isUpper ? -0.5 : -0.54,
      0.44,
      0.004
    );
    // Tier 3: Plush overlapping short covert feathers hugging the fleshy curved arch
    placeFeatherTier(
      isUpper ? 10 : 8,
      0.18,
      0.84,
      isUpper ? 0.15 : 0.12,
      isUpper ? 0.055 : 0.042,
      isUpper ? 0.098 : 0.08,
      0.02,
      0.002,
      isUpper ? -0.42 : -0.46,
      0.36,
      0.0035
    );

    return wg;
  };

  const upperWingR = buildEyeWing(-1, true);
  const upperWingL = buildEyeWing(1, true);
  const lowerWingR = buildEyeWing(-1, false);
  const lowerWingL = buildEyeWing(1, false);
  faceGroup.add(upperWingR, upperWingL, lowerWingR, lowerWingL);

  return {
    group: head,
    wings: { upperR: upperWingR, upperL: upperWingL, lowerR: lowerWingR, lowerL: lowerWingL },
  };
}

/**
 * ============================================================================
 * 8. COMPONENT BUILDER: Eight-Handled Brushed Metallic Gold Dharma Wheel
 * ============================================================================
 */
export function createDharmaWheel(mats) {
  const wheelPivot = new THREE.Group();
  wheelPivot.name = 'DharmaWheel';

  const wheelSpin = new THREE.Group();
  wheelPivot.add(wheelSpin);

  // Outer thick chamfered torus rim + stepped inner/outer gold fillets
  const mainRim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.044, 24, 72), mats.gold);
  mainRim.castShadow = true;
  mainRim.receiveShadow = true;
  wheelSpin.add(mainRim);

  [-0.036, 0.036].forEach((fz) => {
    const fillet = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.014, 14, 72), mats.gold);
    fillet.position.z = fz;
    wheelSpin.add(fillet);
  });

  const innerTrim = new THREE.Mesh(new THREE.TorusGeometry(0.576, 0.013, 12, 64), mats.gold);
  wheelSpin.add(innerTrim);

  // Ornate concentric central hub ring & embossed medallion
  const hubOuter = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.028, 18, 48), mats.gold);
  hubOuter.castShadow = true;
  wheelSpin.add(hubOuter);

  const hubCore = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.056, 28), mats.gold);
  hubCore.rotation.x = Math.PI / 2;
  wheelSpin.add(hubCore);

  [-0.034, 0.034].forEach((cz) => {
    const bossRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.012, 12, 24), mats.gold);
    bossRing.position.z = cz;
    wheelSpin.add(bossRing);
  });

  // 8 Tapered Spokes, Collar Rings, Sleek Handle Pegs & Proportional Gold Pommels
  const handlePommels = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const spokeGroup = new THREE.Group();
    spokeGroup.rotation.z = a;

    // Inner tapered spoke (hub -> rim)
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, 0.48, 12), mats.gold);
    spoke.position.y = 0.37;
    spoke.castShadow = true;
    spokeGroup.add(spoke);

    // Decorative collar ring seated on outer rim junction
    const rimCollar = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.011, 10, 18), mats.gold);
    rimCollar.rotation.x = Math.PI / 2;
    rimCollar.position.y = 0.655;
    spokeGroup.add(rimCollar);

    // Sleek cylindrical outer handle peg
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.026, 0.21, 14), mats.gold);
    peg.position.y = 0.745;
    peg.castShadow = true;
    spokeGroup.add(peg);

    // Proportional metallic gold pommel sphere (NOT oversized white balls!)
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.062, 22, 18), mats.goldHandle);
    pommel.position.y = 0.865;
    pommel.castShadow = true;
    pommel.userData.outlineThickness = 0.007;
    spokeGroup.add(pommel);
    handlePommels.push(pommel);

    wheelSpin.add(spokeGroup);
  }

  // Expanding Golden Adapt Shockwave Ring (lives in wheel plane)
  const shockGeo = new THREE.RingGeometry(0.68, 0.84, 64);
  const shockMat = new THREE.MeshBasicMaterial({
    color: 0xffd268,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const adaptRing = new THREE.Mesh(shockGeo, shockMat);
  adaptRing.userData.noOutline = true;
  wheelPivot.add(adaptRing);

  return { group: wheelPivot, spin: wheelSpin, handlePommels, adaptRing, adaptRingMat: shockMat };
}

/**
 * ============================================================================
 * 9. COMPONENT BUILDER: Sword of Extermination (Double-Edged Diamond Blade)
 * ============================================================================
 */
export function createSwordOfExtermination(mats) {
  const sword = new THREE.Group();
  sword.name = 'SwordOfExtermination';

  // Gold mounting socket flange hugging right forearm wrap
  const mount = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.14, 0.092), mats.gold);
  mount.position.set(0.01, 0.08, 0);
  mount.castShadow = true;
  sword.add(mount);

  // Build crisp 6-vertex beveled diamond cross-section blade tapering to needle tip
  const length = 1.48;
  const sections = 20;
  const positions = [];
  const uvs = [];
  const indices = [];

  // Cross-section loop around blade (XY thickness, Z width edge-to-edge)
  // Top-down along -Y axis (extending down/forward from forearm gauntlet)
  const profileAt = (t) => {
    // t = 0 base near gauntlet, t = 1 razor tip
    const halfW = smoothSample([[0, 0.048], [0.16, 0.062], [0.55, 0.042], [0.85, 0.019], [1, 0.0012]], t);
    const halfT = smoothSample([[0, 0.022], [0.16, 0.026], [0.6, 0.014], [1, 0.0008]], t);
    const y = 0.12 - t * length;
    return [
      [0, y, halfW],      // 0: front sharp edge (+Z)
      [halfT, y, 0],      // 1: outer central spine (+X)
      [0, y, -halfW],     // 2: rear sharp edge (-Z)
      [-halfT, y, 0],     // 3: inner central spine (-X)
    ];
  };

  for (let i = 0; i < sections; i++) {
    const t0 = i / sections;
    const t1 = (i + 1) / sections;
    const p0 = profileAt(t0);
    const p1 = profileAt(t1);
    for (let s = 0; s < 4; s++) {
      const n = (s + 1) % 4;
      // Two triangles per flat facet (unshared verts for razor-sharp metallic ridge highlights!)
      const a = p0[s];
      const b = p0[n];
      const c = p1[s];
      const d = p1[n];
      const base = positions.length / 3;
      positions.push(...a, ...c, ...b, ...b, ...c, ...d);
      uvs.push(s / 4, t0, s / 4, t1, (s + 1) / 4, t0, (s + 1) / 4, t0, s / 4, t1, (s + 1) / 4, t1);
      indices.push(base, base + 1, base + 2, base + 3, base + 4, base + 5);
    }
  }

  const bladeGeo = new THREE.BufferGeometry();
  bladeGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  bladeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  bladeGeo.setIndex(indices);
  bladeGeo.computeVertexNormals();

  const steelBlade = new THREE.Mesh(bladeGeo, mats.bladeSilver);
  steelBlade.castShadow = true;
  steelBlade.receiveShadow = true;
  steelBlade.userData.outlineThickness = 0.005;
  sword.add(steelBlade);

  // Subtle positive-energy pale cyan/white glowing edge rails (caught selectively by Bloom!)
  [-1, 1].forEach((sideZ) => {
    const edgePts = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const halfW = smoothSample([[0, 0.048], [0.16, 0.062], [0.55, 0.042], [0.85, 0.019], [1, 0.0012]], t);
      edgePts.push(new THREE.Vector3(0, 0.12 - t * length, sideZ * (halfW + 0.002)));
    }
    const edgeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edgePts), 24, 0.0048, 6, false);
    const edgeMesh = new THREE.Mesh(edgeGeo, mats.bladeGlow);
    edgeMesh.userData.noOutline = true;
    sword.add(edgeMesh);
  });

  // Translucent energy slash arc mesh (activated only during SwordSlash combo)
  const slashGeo = new THREE.RingGeometry(1.12, 1.54, 42, 1, -Math.PI * 0.45, Math.PI * 0.9);
  const slashMat = new THREE.MeshBasicMaterial({
    color: 0xc8f7ff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const slashArc = new THREE.Mesh(slashGeo, slashMat);
  slashArc.userData.noOutline = true;

  return { group: sword, slashArc, slashMat };
}

/**
 * ============================================================================
 * 10. COMPONENT BUILDER: Torso, Gold Chest Harness, Seamless Arms & Hand
 * ============================================================================
 */
export function createTorsoAndArms(mats) {
  const spine = new THREE.Group();
  spine.name = 'TorsoAndArms';

  // High-density sculpted muscular torso flowing into thick neck with soft cavity AO
  const torso = buildSculptedLoft(96, 80, (u, v, theta) => sampleTorsoSurface(v, theta), mats.skinHead || mats.skin);
  applySculptVertexAO(torso.geometry, (x, y, z, nx, ny, nz) => {
    const absX = Math.abs(x);
    let ao = 0.96;
    // Soft contact shadow directly under pec shelf
    if (z > 0.05 && y > 0.45 && y < 0.63 && absX < 0.44) {
      const shelf = Math.exp(-Math.pow((y - 0.545) / 0.045, 2));
      ao = Math.min(ao, THREE.MathUtils.lerp(0.96, 0.62, shelf));
    }
    // Gentle sternum & linea alba centerline depth
    if (z > 0.08 && absX < 0.075 && y > 0.0 && y < 0.72) {
      const center = Math.exp(-Math.pow(x / 0.038, 2));
      ao = Math.min(ao, THREE.MathUtils.lerp(0.96, 0.68, center));
    }
    // Soft abdominal row separation
    if (z > 0.08 && absX < 0.2 && y > 0.04 && y < 0.48) {
      const row = 0.5 + 0.5 * Math.cos((y - 0.02) * 32.0);
      ao *= 0.88 + row * 0.12;
    }
    // Armpit / lateral ribcage soft occlusion
    if (absX > 0.34 && y > 0.42 && y < 0.78) {
      const pit = Math.exp(-Math.pow((y - 0.66) / 0.11, 2));
      ao = Math.min(ao, THREE.MathUtils.lerp(0.96, 0.58, pit * Math.min(1, (absX - 0.34) / 0.16)));
    }
    // Gentle contact darkening behind chest harness curve
    const hY = 0.715 + Math.pow(Math.min(1, absX / 0.48), 1.8) * 0.12;
    if (z > 0.04 && absX < 0.46 && Math.abs(y - hY) < 0.05) {
      ao = Math.min(ao, THREE.MathUtils.lerp(0.68, 0.96, Math.abs(y - hY) / 0.05));
    }
    // Lower waist contact transition into obi
    if (y < 0.02) {
      ao *= THREE.MathUtils.lerp(0.68, 1.0, THREE.MathUtils.clamp((y + 0.18) / 0.2, 0, 1));
    }
    return ao * (0.86 + Math.max(-0.2, ny) * 0.14);
  });
  spine.add(torso);

  // Signature Gold Curved Chest Harness / Collar Ornament hugging exact pectoral surface
  const harnessPts = [];
  for (let i = 0; i <= 24; i++) {
    const f = i / 24;
    const th = (f - 0.5) * 2.15;
    const v = 0.675 + Math.pow(Math.abs(f - 0.5) * 2, 1.7) * 0.095;
    const surf = sampleTorsoSurface(v, th);
    const rLen = Math.hypot(surf.x, surf.z) || 1;
    harnessPts.push(new THREE.Vector3(surf.x + (surf.x / rLen) * 0.022, surf.y, surf.z + (surf.z / rLen) * 0.024));
  }
  const harnessCurve = new THREE.CatmullRomCurve3(harnessPts);
  const harnessMesh = new THREE.Mesh(new THREE.TubeGeometry(harnessCurve, 44, 0.02, 12, false), mats.gold);
  harnessMesh.castShadow = true;
  harnessMesh.userData.outlineThickness = 0.005;
  spine.add(harnessMesh);

  // Small ornamental center cloud-knot clasp on sternum
  const centerPt = harnessCurve.getPointAt(0.5);
  const centerKnot = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.013, 12, 24), mats.gold);
  centerKnot.position.set(centerPt.x, centerPt.y + 0.012, centerPt.z + 0.01);
  centerKnot.rotation.y = Math.PI * 0.0;
  spine.add(centerKnot);

  // 3 Cleanly angled multi-tiered hanging conical gold tassels flush against chest curvature
  [0.29, 0.5, 0.71].forEach((t, idx) => {
    const pt = harnessCurve.getPointAt(t);
    const th = (t - 0.5) * 2.15;
    const tasselGroup = new THREE.Group();
    const belowSurf = sampleTorsoSurface(idx === 1 ? 0.585 : 0.605, th);
    const nx = belowSurf.x / (Math.hypot(belowSurf.x, belowSurf.z) || 1);
    const nz = belowSurf.z / (Math.hypot(belowSurf.x, belowSurf.z) || 1);

    tasselGroup.position.set(pt.x, pt.y - 0.012, pt.z);
    // Bead cap
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 10), mats.gold);
    bead.position.y = -0.015;
    tasselGroup.add(bead);
    // Cord
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.05, 8), mats.gold);
    cord.position.y = -0.045;
    tasselGroup.add(cord);
    // Flared ribbed tassel fringe cone
    const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.11, 14), mats.gold);
    skirt.position.set(nx * 0.008, -0.095, nz * 0.008);
    skirt.castShadow = true;
    tasselGroup.add(skirt);

    // Subtle tilt matching pectoral chest slope
    tasselGroup.rotation.x = idx === 1 ? -0.14 : -0.12;
    tasselGroup.rotation.z = idx === 0 ? 0.14 : idx === 2 ? -0.14 : 0;
    spine.add(tasselGroup);
  });

  // Seamless Muscular Arms + Forearm Wraps + Gold Cuffs + Articulated 5-Finger Left Hand
  const arms = {};
  let swordRig = null;

  [-1, 1].forEach((side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.44, 0.785, 0.01);
    spine.add(shoulder);

    // Continuous muscular bridge from INSIDE torso socket -> deltoid -> bicep/tricep -> elbow
    const upperPts = [
      new THREE.Vector3(side * -0.11, 0.055, -0.01), // buried seamlessly inside trap/chest!
      new THREE.Vector3(side * 0.05, 0.03, 0.0),
      new THREE.Vector3(side * 0.12, -0.14, 0.02),
      new THREE.Vector3(side * 0.15, -0.32, 0.02),
      new THREE.Vector3(side * 0.17, -0.45, 0.0),
    ];
    const upperArm = buildTubeLoft(
      upperPts,
      (v) => smoothSample([[0, 0.16], [0.22, 0.172], [0.46, 0.132], [0.72, 0.146], [1, 0.104]], v),
      28,
      24,
      mats.skin,
      (v, ang) => {
        // Sculpted anterior/lateral deltoid bellies + bicep peak vs flatter sides
        const delt = v > 0.1 && v < 0.42 ? Math.sin(((v - 0.1) / 0.32) * Math.PI) : 0;
        const bicep = v > 0.48 && v < 0.88 ? Math.sin(((v - 0.48) / 0.4) * Math.PI) * Math.max(0, Math.sin(ang)) * 0.16 : 0;
        return { sx: 1.0 + delt * 0.12, sy: 1.06 + bicep };
      }
    );
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(side * 0.17, -0.45, 0.0);
    shoulder.add(elbow);

    // Sculpted elbow olecranon joint (smooth bend continuity)
    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.102, 18, 16), mats.skin);
    elbowJoint.scale.set(0.95, 1.0, 1.04);
    elbowJoint.castShadow = true;
    elbow.add(elbowJoint);

    const forearmPts = [
      new THREE.Vector3(0, 0.02, 0),
      new THREE.Vector3(side * 0.025, -0.2, 0.06),
      new THREE.Vector3(side * 0.04, -0.42, 0.14),
    ];
    const forearmCurve = new THREE.CatmullRomCurve3(forearmPts);
    const forearm = buildTubeLoft(
      forearmPts,
      (v) => smoothSample([[0, 0.102], [0.28, 0.122], [0.7, 0.09], [1, 0.072]], v),
      26,
      20,
      mats.skin,
      (v) => ({ sx: 0.94, sy: 1.12 - v * 0.1 })
    );
    elbow.add(forearm);

    const wrist = new THREE.Group();
    wrist.position.set(side * 0.04, -0.42, 0.14);
    elbow.add(wrist);

    if (side < 0) {
      // RIGHT ARM: Layered criss-crossed linen forearm wraps + gold cuff + Sword of Extermination
      for (let b = 0; b < 8; b++) {
        const bt = 0.2 + b * 0.1;
        const p = forearmCurve.getPointAt(bt);
        const rad = smoothSample([[0, 0.106], [0.28, 0.128], [0.7, 0.096], [1, 0.08]], bt);
        const wrap = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.017, 10, 26), mats.sash);
        wrap.position.copy(p);
        wrap.scale.set(0.97, 1.1, 1.0);
        wrap.rotation.set(Math.PI * 0.41 + (b % 2 === 0 ? 0.1 : -0.1), 0.08 * (b % 2 ? 1 : -1), 0.08);
        wrap.castShadow = true;
        wrap.userData.outlineThickness = 0.004;
        elbow.add(wrap);
      }

      // Ornate thick rounded metallic gold cuff bracelet
      const rCuff = new THREE.Mesh(new THREE.TorusGeometry(0.094, 0.024, 16, 36), mats.gold);
      rCuff.position.set(0, 0.04, -0.015);
      rCuff.rotation.set(Math.PI * 0.4, 0.1, 0.08);
      rCuff.castShadow = true;
      wrist.add(rCuff);

      // Sculpted clenched fist holding/bracing the sword
      const fist = new THREE.Mesh(new THREE.SphereGeometry(0.078, 18, 16), mats.skin);
      fist.scale.set(0.94, 1.14, 1.12);
      fist.position.set(0.01, -0.04, 0.02);
      fist.castShadow = true;
      wrist.add(fist);
      // Folded knuckle ridges
      for (let f = 0; f < 4; f++) {
        const k = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.056, 10), mats.skin);
        k.position.set(0.042, -0.028 - f * 0.022, 0.055 - f * 0.004);
        k.rotation.set(0.2, 0, Math.PI * 0.5);
        wrist.add(k);
      }
      const rThumb = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.016, 0.068, 10), mats.skin);
      rThumb.position.set(0.05, -0.015, 0.085);
      rThumb.rotation.set(0.7, 0.2, -0.5);
      wrist.add(rThumb);

      // Mounted Sword of Extermination flush along outer lateral edge of right forearm
      swordRig = createSwordOfExtermination(mats);
      swordRig.group.position.set(-0.082, 0.02, 0.015);
      swordRig.group.rotation.set(-0.32, 0.0, -0.08); // aligned flush with forearm line forward/down!
      wrist.add(swordRig.group);
    } else {
      // LEFT ARM: Thick ornate gold wrist cuff + sculpted curved palm & 5 articulated fingers
      const lCuff = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.027, 18, 40), mats.gold);
      lCuff.position.set(0, 0.045, -0.015);
      lCuff.rotation.set(Math.PI * 0.4, -0.1, -0.08);
      lCuff.castShadow = true;
      wrist.add(lCuff);

      const hand = new THREE.Group();
      hand.rotation.set(-0.18, -0.25, 0.05);
      wrist.add(hand);

      // Curved anatomical palm + thenar thumb pad
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.076, 18, 16), mats.skin);
      palm.scale.set(0.76, 1.06, 1.08);
      palm.position.set(0, -0.05, 0.01);
      palm.castShadow = true;
      hand.add(palm);

      // 5 Articulated Multi-Segment Curved Fingers (thumb + 4 tapered fingers in claw-ready pose)
      const fingerSpecs = [
        { base: [-0.028, -0.032, 0.068], rot: [0.55, 0.72, -0.35], lens: [0.044, 0.036, 0.026], r: 0.016, curls: [0.35, 0.55] }, // Thumb
        { base: [-0.016, -0.095, 0.054], rot: [0.22, 0.22, 0.05], lens: [0.046, 0.034, 0.026], r: 0.0135, curls: [0.46, 0.62] }, // Index
        { base: [-0.018, -0.105, 0.018], rot: [0.08, 0.04, 0.02], lens: [0.052, 0.038, 0.028], r: 0.014, curls: [0.52, 0.68] }, // Middle
        { base: [-0.016, -0.10, -0.018], rot: [-0.08, -0.1, 0.02], lens: [0.048, 0.035, 0.026], r: 0.013, curls: [0.58, 0.72] }, // Ring
        { base: [-0.012, -0.092, -0.05], rot: [-0.22, -0.26, 0.06], lens: [0.038, 0.028, 0.022], r: 0.0115, curls: [0.64, 0.74] }, // Pinky
      ];

      fingerSpecs.forEach((f) => {
        let parent = hand;
        const root = new THREE.Group();
        root.position.set(...f.base);
        root.rotation.set(...f.rot);
        parent.add(root);
        parent = root;

        let curR = f.r;
        f.lens.forEach((segLen, sIdx) => {
          const joint = new THREE.Group();
          if (sIdx > 0) joint.rotation.z = -f.curls[sIdx - 1];
          parent.add(joint);

          const knuckle = new THREE.Mesh(new THREE.SphereGeometry(curR * 0.98, 8, 8), mats.skin);
          knuckle.userData.noOutline = true;
          joint.add(knuckle);

          const phalanx = new THREE.Mesh(
            new THREE.CylinderGeometry(curR * 0.84, curR, segLen, 10),
            mats.skin
          );
          phalanx.position.y = -segLen * 0.5;
          phalanx.castShadow = true;
          phalanx.userData.outlineThickness = 0.0035;
          joint.add(phalanx);

          const tipPivot = new THREE.Group();
          tipPivot.position.y = -segLen;
          joint.add(tipPivot);
          parent = tipPivot;
          curR *= 0.84;
        });

        const tip = new THREE.Mesh(new THREE.SphereGeometry(curR * 0.95, 8, 8), mats.skin);
        tip.userData.noOutline = true;
        parent.add(tip);
      });
    }

    arms[side < 0 ? 'right' : 'left'] = { shoulder, elbow, wrist };
  });

  return { group: spine, arms, swordRig };
}

/**
 * ============================================================================
 * 11. COMPONENT BUILDER: Pleated Matte Charcoal Hakama, Twisted Obi,
 *     Bronze-Gold Crest, Flowing Front Sashes, & Grounded Athletic Legs
 * ============================================================================
 */
export function createHakamaAndLegs(mats) {
  const pelvis = new THREE.Group();
  pelvis.name = 'HakamaAndLegs';
  pelvis.position.set(0, ANCHORS.PELVIS_Y, 0);

  // Radially pleated black matte hakama draped up over knees in front & dropping long between/behind legs
  const hakama = buildSculptedLoft(
    64,
    112,
    (u, v, theta) => {
      // theta = 0 front (+Z), +-PI back (-Z), +-PI/2 sides
      const absTheta = Math.abs(theta);
      const frontKneeCut =
        Math.exp(-Math.pow((absTheta - 0.58) / 0.34, 2)) * 0.24; // reveals muscular kneecaps cleanly!
      const centerDrop = Math.exp(-Math.pow(theta / 0.24, 2)) * -0.18;
      const bottomY = -0.82 + frontKneeCut + centerDrop;
      const topY = 0.2;
      const y = THREE.MathUtils.lerp(bottomY, topY, v);

      const baseR = smoothSample(
        [
          [0.0, 0.55], [0.22, 0.56], [0.5, 0.49], [0.78, 0.37], [1.0, 0.295],
        ],
        v
      );
      // Deep crisp vertical samurai fabric folds (zero horizontal moiré!)
      const foldWeight = 1.0 - v * 0.62;
      const mainPleat = Math.sin(theta * 14 + Math.sin(theta * 3) * 0.25) * 0.044 * foldWeight;
      const secondaryPleat = Math.cos(theta * 28) * 0.012 * foldWeight;
      const r = baseR + mainPleat + secondaryPleat;
      return {
        x: Math.sin(theta) * r * 1.12,
        y,
        z: Math.cos(theta) * r * 0.9,
      };
    },
    mats.hakama
  );
  hakama.userData.outlineThickness = 0.01;
  pelvis.add(hakama);

  // Thick Twisted White Shimenawa / Obi Rope Ring (3 Helical Strands!)
  const obiGroup = new THREE.Group();
  obiGroup.position.set(0, 0.17, 0.01);
  for (let s = 0; s < 3; s++) {
    const phase = (s / 3) * Math.PI * 2;
    const strandPts = [];
    const steps = 64;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const twist = a * 9 + phase;
      const rx = 0.315;
      const rz = 0.245;
      const rOff = 0.028;
      strandPts.push(
        new THREE.Vector3(
          Math.cos(a) * (rx + Math.cos(twist) * rOff),
          Math.sin(twist) * rOff,
          Math.sin(a) * (rz + Math.cos(twist) * rOff * 0.85)
        )
      );
    }
    const strandCurve = new THREE.CatmullRomCurve3(strandPts, true);
    const strand = new THREE.Mesh(new THREE.TubeGeometry(strandCurve, 96, 0.036, 12, true), mats.sash);
    strand.castShadow = true;
    strand.userData.outlineThickness = 0.0045;
    obiGroup.add(strand);
  }
  pelvis.add(obiGroup);

  // Ornate Matte Bronze-Gold Rounded Pentagonal Shield Armor Crest with Relief Frame
  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(0, -0.19);
  shieldShape.quadraticCurveTo(0.16, -0.09, 0.18, 0.09);
  shieldShape.quadraticCurveTo(0.08, 0.16, 0, 0.17);
  shieldShape.quadraticCurveTo(-0.08, 0.16, -0.18, 0.09);
  shieldShape.quadraticCurveTo(-0.16, -0.09, 0, -0.19);

  const shieldGeo = new THREE.ExtrudeGeometry(shieldShape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.012,
    bevelSegments: 4,
  });
  shieldGeo.center();
  const shieldCrest = new THREE.Mesh(shieldGeo, mats.bronzeGold);
  shieldCrest.position.set(0, 0.145, 0.285);
  shieldCrest.rotation.x = -0.1;
  shieldCrest.castShadow = true;
  pelvis.add(shieldCrest);

  // Subtle engraved relief center emblem on shield
  const crestRelief = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.01, 10, 24), mats.gold);
  crestRelief.position.set(0, 0.148, 0.312);
  crestRelief.rotation.x = -0.1;
  pelvis.add(crestRelief);

  // Two Flowing Sculpted White Cloth Waist Sashes hanging down front (animated wind sway!)
  const sashes = [];
  [-1, 1].forEach((side, idx) => {
    const sashPivot = new THREE.Group();
    sashPivot.position.set(side * 0.048, 0.165, 0.305);
    pelvis.add(sashPivot);

    const sashPts = [
      new THREE.Vector3(0, 0.02, 0),
      new THREE.Vector3(side * 0.035, -0.22, 0.075),
      new THREE.Vector3(side * 0.09, -0.48, 0.09),
      new THREE.Vector3(side * 0.13, -0.74 + idx * 0.05, 0.055),
    ];
    const sashMesh = buildTubeLoft(
      sashPts,
      (v) => smoothSample([[0, 0.056], [0.35, 0.072], [0.85, 0.088], [1, 0.06]], v),
      22,
      14,
      mats.sash,
      (v, ang) => ({
        sx: 1.0,
        sy: 0.32 + Math.sin(ang * 3 + v * 4) * 0.06,
      })
    );
    sashMesh.userData.outlineThickness = 0.0045;
    sashPivot.add(sashMesh);
    sashes.push(sashPivot);
  });

  // Grounded Athletic Muscular Legs, Knee Caps, Calves, White Shin Wraps & Sculpted Feet + Toes
  const legs = {};
  [-1, 1].forEach((side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.21, 0, 0); // World Y = HIP_Y (1.44)
    pelvis.add(hip);

    const thighLen = ANCHORS.HIP_Y - ANCHORS.KNEE_Y; // 0.66
    const shinLen = ANCHORS.KNEE_Y - ANCHORS.ANKLE_Y; // 0.65

    // Powerful quadriceps thigh emerging beneath the hakama folds
    const thigh = buildTubeLoft(
      [
        new THREE.Vector3(0, 0.02, 0),
        new THREE.Vector3(side * 0.04, -thighLen * 0.5, 0.045),
        new THREE.Vector3(side * 0.065, -thighLen, 0.055),
      ],
      (v) => smoothSample([[0, 0.165], [0.45, 0.155], [0.85, 0.128], [1, 0.11]], v),
      26,
      22,
      mats.skin,
      (v) => ({ sx: 0.96, sy: 1.08 })
    );
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(side * 0.065, -thighLen, 0.055);
    hip.add(knee);

    // Sculpted patella kneecap peeking cleanly from hakama opening
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.106, 20, 16), mats.skin);
    kneeCap.scale.set(0.92, 1.02, 0.98);
    kneeCap.position.set(0, 0.015, 0.028);
    kneeCap.castShadow = true;
    knee.add(kneeCap);

    // Athletic diamond-shaped muscular calves (gastrocnemius + sharp anterior shin ridge)
    const shinPts = [
      new THREE.Vector3(0, 0.01, 0),
      new THREE.Vector3(side * 0.012, -shinLen * 0.34, -0.022),
      new THREE.Vector3(0, -shinLen * 0.72, -0.032),
      new THREE.Vector3(0, -shinLen, -0.028),
    ];
    const shinCurve = new THREE.CatmullRomCurve3(shinPts);
    const shin = buildTubeLoft(
      shinPts,
      (v) => smoothSample([[0, 0.106], [0.28, 0.138], [0.58, 0.108], [0.86, 0.072], [1, 0.066]], v),
      28,
      22,
      mats.skin,
      (v, ang) => {
        const calfBack = Math.max(0, -Math.cos(ang)) * (v > 0.12 && v < 0.56 ? 0.16 : 0);
        return { sx: 0.92, sy: 1.08 + calfBack };
      }
    );
    knee.add(shin);

    // White Cloth Ankle / Lower Shin Wraps
    for (let w = 0; w < 5; w++) {
      const wt = 0.68 + w * 0.072;
      const wp = shinCurve.getPointAt(wt);
      const rad = smoothSample([[0, 0.106], [0.28, 0.138], [0.58, 0.108], [0.86, 0.075], [1, 0.07]], wt);
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(rad + 0.004, 0.015, 10, 24), mats.sash);
      wrap.position.copy(wp);
      wrap.rotation.set(Math.PI * 0.48 + (w % 2 === 0 ? 0.08 : -0.08), 0, 0.06 * side);
      wrap.castShadow = true;
      wrap.userData.outlineThickness = 0.0035;
      knee.add(wrap);
    }

    const ankle = new THREE.Group();
    ankle.position.set(0, -shinLen, -0.028); // World Y = ANCHORS.ANKLE_Y (0.13)
    knee.add(ankle);

    // Sculpted Arched Foot sitting strictly flat at y = -ANCHORS.ANKLE_Y (= y = 0 world!)
    const footBottomY = -ANCHORS.ANKLE_Y; // -0.13
    const footBody = buildTubeLoft(
      [
        new THREE.Vector3(0, footBottomY + 0.056, -0.08),
        new THREE.Vector3(0, footBottomY + 0.062, 0.02),
        new THREE.Vector3(0, footBottomY + 0.044, 0.165),
      ],
      (v) => smoothSample([[0, 0.056], [0.42, 0.066], [0.85, 0.062], [1, 0.048]], v),
      18,
      16,
      mats.skin,
      (v) => ({ sx: 1.28, sy: 0.72 })
    );
    ankle.add(footBody);

    // Flat solid sole cushion so feet look firmly planted on y = 0
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.028, 0.255), mats.skin);
    sole.position.set(0, footBottomY + 0.014, 0.052);
    sole.castShadow = true;
    sole.receiveShadow = true;
    ankle.add(sole);

    // 5 Sculpted Toes planted flush at ground y = 0
    for (let t = 0; t < 5; t++) {
      const spread = (t - 2) * side * -0.024;
      const isBig = t === 0;
      const toeLen = isBig ? 0.056 : 0.048 - t * 0.004;
      const toeR = isBig ? 0.021 : 0.0155;
      const toe = new THREE.Mesh(new THREE.CylinderGeometry(toeR * 0.72, toeR, toeLen, 10), mats.skin);
      toe.rotation.x = Math.PI / 2;
      toe.scale.set(1.0, 1.0, 0.85);
      toe.position.set(spread, footBottomY + toeR * 0.85, 0.195 - t * 0.008);
      toe.castShadow = true;
      toe.userData.outlineThickness = 0.003;
      ankle.add(toe);
    }

    // Invisible world-space sole anchor for exact dynamic Ground Snap Lock!
    const soleAnchor = new THREE.Object3D();
    soleAnchor.position.set(0, footBottomY, 0.05);
    ankle.add(soleAnchor);

    legs[side < 0 ? 'right' : 'left'] = { hip, knee, ankle, soleAnchor };
  });

  return { group: pelvis, legs, sashes };
}

/**
 * ============================================================================
 * 12. SHIBUYA CINEMATIC LIGHTING, IBL LIGHTFORMERS, FLOOR & CURSED SPARKLES
 * ============================================================================
 */
function createCinematicLighting(scene, renderer, textures) {
  // Glowing luminous white studio backdrop + soft atmospheric fog
  scene.background = new THREE.Color(0xf4f6f9);
  scene.fog = new THREE.Fog(0xf0f3f7, 9.5, 26);

  // Procedural studio IBL environment map for metallic gold & blade reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x20222a);
  const addLightPanel = (color, w, h, pos, lookAt) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
    );
    m.position.set(...pos);
    m.lookAt(...lookAt);
    envScene.add(m);
  };
  addLightPanel(0xffffff, 10, 8, [0, 6, 4], [0, 1, 0]);
  addLightPanel(0xfff0d6, 6, 10, [6, 4, 2], [0, 1, 0]);
  addLightPanel(0xc8f4ff, 5, 10, [-6, 3, 2], [0, 1, 0]);
  addLightPanel(0xff5a70, 8, 6, [-4, 4, -6], [0, 1, 0]);
  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  envScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry.dispose();
      obj.material.dispose();
    }
  });
  pmrem.dispose();

  // Subtle glowing radial studio backdrop sphere for luminous white depth
  const skyGeo = new THREE.SphereGeometry(42, 32, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uInner: { value: new THREE.Color(0xffffff) },
      uOuter: { value: new THREE.Color(0xdfe5ec) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uInner;
      uniform vec3 uOuter;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y * 0.65 + 0.35, 0.0, 1.0);
        float glow = smoothstep(0.0, 0.85, h);
        vec3 col = mix(uOuter, uInner, glow * 0.92 + 0.08);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);
  // 3-Point Bright Gallery Lighting Rig (sculptural key + crisp face/jaw fill + clean silhouette rim)
  const hemi = new THREE.HemisphereLight(0xdfe6f2, 0x464856, 0.88);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff8f0, 2.1);
  keyLight.position.set(4.5, 6.2, 3.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 20;
  const sd = 4.2;
  keyLight.shadow.camera.left = -sd;
  keyLight.shadow.camera.right = sd;
  keyLight.shadow.camera.top = 4.8;
  keyLight.shadow.camera.bottom = -1.5;
  keyLight.shadow.bias = -0.00025;
  keyLight.shadow.normalBias = 0.022;
  keyLight.shadow.radius = 6;
  scene.add(keyLight);

  // Soft cool fill light near the sword side so shadowed cheek & profile stay bright
  const swordFill = new THREE.DirectionalLight(0xbcd2e6, 0.92);
  swordFill.position.set(-5.2, 3.1, 3.4);
  scene.add(swordFill);

  // Subtle frontal beauty fill so Mahoraga's face, jawline & chest pop crisply
  const faceFill = new THREE.DirectionalLight(0xfaf5ee, 0.58);
  faceFill.position.set(0.6, 2.9, 6.2);
  scene.add(faceFill);

  // Subtle Shibuya crimson-red rim light so silhouette pops cleanly
  const crimsonRim = new THREE.DirectionalLight(0xff5268, 1.05);
  crimsonRim.position.set(-4.5, 4.2, -5.2);
  scene.add(crimsonRim);

  // Warm gold bounce light near Dharma wheel & upper shoulders
  const wheelRim = new THREE.PointLight(0xffd57c, 1.25, 5.2, 2);
  wheelRim.position.set(0, ANCHORS.WHEEL_Y + 0.55, 0.95);
  scene.add(wheelRim);

  // Soft studio matte floor at y = 0 blending seamlessly into glowing white fog
  const floorGeo = new THREE.CircleGeometry(18, 84);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xe9edf2,
    roughnessMap: textures.floorRoughMap,
    roughness: 0.84,
    metalness: 0.04,
    envMapIntensity: 0.42,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Faint neutral ring inscribed on studio floor
  const ringGeo = new THREE.RingGeometry(4.4, 4.46, 84);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x8a8278,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
  });
  const arenaRing = new THREE.Mesh(ringGeo, ringMat);
  arenaRing.rotation.x = -Math.PI / 2;
  arenaRing.position.y = 0.004;
  scene.add(arenaRing);

  // Soft Grounded Contact Shadow right beneath Mahoraga's feet
  const csCanvas = document.createElement('canvas');
  csCanvas.width = csCanvas.height = 256;
  const csCtx = csCanvas.getContext('2d');
  const csGrad = csCtx.createRadialGradient(128, 128, 14, 128, 128, 120);
  csGrad.addColorStop(0, 'rgba(0,0,0,0.88)');
  csGrad.addColorStop(0.5, 'rgba(0,0,0,0.42)');
  csGrad.addColorStop(1, 'rgba(0,0,0,0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 256, 256);
  const csTex = new THREE.CanvasTexture(csCanvas);
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.5),
    new THREE.MeshBasicMaterial({ map: csTex, transparent: true, opacity: 0.82, depthWrite: false })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.008;
  scene.add(contactShadow);

  // Ground slam shockwave ring
  const slamRingMat = new THREE.MeshBasicMaterial({
    color: 0xf7c552,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const slamRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.72, 64), slamRingMat);
  slamRing.rotation.x = -Math.PI / 2;
  slamRing.position.y = 0.024;
  scene.add(slamRing);

  // Sparse Golden & Crimson Floating Cursed-Energy Sparkles
  const sparkCount = 90;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkCol = new Float32Array(sparkCount * 3);
  const sparkMeta = [];
  const rng = seededRandom(777);
  const colGold = new THREE.Color(0xf6c453).multiplyScalar(1.45);
  const colCrimson = new THREE.Color(0xff2e4c).multiplyScalar(1.55);

  for (let i = 0; i < sparkCount; i++) {
    const aroundWheel = i < 36;
    const rad = aroundWheel ? 0.65 + rng() * 0.95 : 0.7 + rng() * 3.8;
    const ang = rng() * Math.PI * 2;
    const y = aroundWheel ? ANCHORS.WHEEL_Y - 0.35 + rng() * 0.95 : 0.1 + rng() * 2.4;
    sparkPos[i * 3] = Math.cos(ang) * rad;
    sparkPos[i * 3 + 1] = y;
    sparkPos[i * 3 + 2] = Math.sin(ang) * rad;

    const c = aroundWheel ? colGold : rng() > 0.38 ? colCrimson : colGold;
    sparkCol[i * 3] = c.r;
    sparkCol[i * 3 + 1] = c.g;
    sparkCol[i * 3 + 2] = c.b;
    sparkMeta.push({ baseAng: ang, rad, baseY: y, speed: 0.14 + rng() * 0.32, drift: 0.08 + rng() * 0.24, aroundWheel });
  }

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
  const sparkMat = new THREE.PointsMaterial({
    map: textures.sparkleTex,
    size: 0.11,
    transparent: true,
    opacity: 0.78,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const sparkles = new THREE.Points(sparkGeo, sparkMat);
  scene.add(sparkles);

  return {
    envRT,
    hemi,
    keyLight,
    swordFill,
    wheelRim,
    crimsonRim,
    contactShadow,
    slamRing,
    slamRingMat,
    sparkles,
    sparkMeta,
    updateSparkles: (t, rigPos) => {
      const attr = sparkGeo.attributes.position;
      for (let i = 0; i < sparkCount; i++) {
        const m = sparkMeta[i];
        const a = m.baseAng + t * m.speed;
        const y = m.aroundWheel
          ? m.baseY + Math.sin(t * 1.4 + i) * 0.18
          : ((m.baseY + t * m.drift) % 2.6) + 0.08;
        attr.setXYZ(i, rigPos.x + Math.cos(a) * m.rad, y, rigPos.z + Math.sin(a) * m.rad);
      }
      attr.needsUpdate = true;
    },
    setDarkness: (d) => {
      const k = THREE.MathUtils.clamp(d, 0, 1);
      // Smoothly transition studio daylight into obsidian-indigo Shibuya void
      skyMat.uniforms.uInner.value.setHex(0xffffff).lerp(new THREE.Color(0x141d30), k);
      skyMat.uniforms.uOuter.value.setHex(0xdfe5ec).lerp(new THREE.Color(0x04060b), k);
      scene.background.setHex(0xf4f6f9).lerp(new THREE.Color(0x04060b), k);
      scene.fog.color.setHex(0xf0f3f7).lerp(new THREE.Color(0x060912), k);
      floorMat.color.setHex(0xe9edf2).lerp(new THREE.Color(0x111520), k);
      ringMat.opacity = 0.28 * (1 - k * 0.72);
      hemi.intensity = THREE.MathUtils.lerp(0.88, 0.34, k);
      keyLight.intensity = THREE.MathUtils.lerp(2.1, 1.35, k);
      swordFill.intensity = THREE.MathUtils.lerp(0.92, 0.48, k);
      faceFill.intensity = THREE.MathUtils.lerp(0.58, 0.25, k);
      crimsonRim.intensity = THREE.MathUtils.lerp(1.05, 1.45, k);
      wheelRim.intensity = THREE.MathUtils.lerp(1.25, 0.95, k);
    },
    dispose: () => {
      envRT.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      csTex.dispose();
      contactShadow.geometry.dispose();
      contactShadow.material.dispose();
      slamRing.geometry.dispose();
      slamRingMat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
    },
  };
}

/**
 * ============================================================================
 * 13. SELECTIVE BLOOM + ACES FILMIC + VIGNETTE POST-PROCESSING PIPELINE
 * Lightweight pure Three.js pipeline (zero external postprocessing deps).
 * ============================================================================
 */
function createSelectiveBloomPipeline(renderer, width, height) {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const halfW = Math.max(1, Math.floor(safeW * 0.5));
  const halfH = Math.max(1, Math.floor(safeH * 0.5));

  const sceneRT = new THREE.WebGLRenderTarget(safeW, safeH, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
  });
  const brightRT = new THREE.WebGLRenderTarget(halfW, halfH, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
  });
  const blurRT = new THREE.WebGLRenderTarget(halfW, halfH, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
  });

  const postScene = new THREE.Scene();
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new THREE.PlaneGeometry(2, 2);

  // Extract bright emissive regions (blade edge glow, wheel flare, golden sparkles)
  const brightMat = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: sceneRT.texture },
      uThreshold: { value: 0.97 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uThreshold;
      varying vec2 vUv;
      void main() {
        vec4 c = texture2D(tDiffuse, vUv);
        float lum = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
        float soft = smoothstep(uThreshold - 0.15, uThreshold + 0.25, lum);
        gl_FragColor = vec4(c.rgb * soft, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });

  // Separable Gaussian blur pass
  const blurMat = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: brightRT.texture },
      uDir: { value: new THREE.Vector2(1.0 / halfW, 0.0) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 uDir;
      varying vec2 vUv;
      void main() {
        vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;
        sum += texture2D(tDiffuse, vUv + uDir * 1.384615).rgb * 0.316216;
        sum += texture2D(tDiffuse, vUv - uDir * 1.384615).rgb * 0.316216;
        sum += texture2D(tDiffuse, vUv + uDir * 3.230769).rgb * 0.070270;
        sum += texture2D(tDiffuse, vUv - uDir * 3.230769).rgb * 0.070270;
        gl_FragColor = vec4(sum, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });

  // Final composite: additive selective bloom + exposure/saturation + subtle vignette
  const compositeMat = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: sceneRT.texture },
      tBloom: { value: brightRT.texture },
      uBloomStrength: { value: 0.32 },
      uExposure: { value: 0.95 },
      uSaturation: { value: 1.04 },
      uVignette: { value: 0.14 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tScene;
      uniform sampler2D tBloom;
      uniform float uBloomStrength;
      uniform float uExposure;
      uniform float uSaturation;
      uniform float uVignette;
      varying vec2 vUv;
      void main() {
        vec3 base = texture2D(tScene, vUv).rgb;
        vec3 bloom = texture2D(tBloom, vUv).rgb;
        vec3 col = (base + bloom * uBloomStrength) * uExposure;
        float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col = mix(vec3(lum), col, uSaturation);
        float d = distance(vUv, vec2(0.5));
        float vig = smoothstep(0.88, 0.25, d);
        col *= mix(1.0 - uVignette, 1.0, vig);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    depthTest: false,
    depthWrite: false,
  });

  const quad = new THREE.Mesh(quadGeo, brightMat);
  postScene.add(quad);

  return {
    setModeGrade: (isToon) => {
      if (isToon) {
        compositeMat.uniforms.uBloomStrength.value = 0.42;
        compositeMat.uniforms.uExposure.value = 1.0;
        compositeMat.uniforms.uSaturation.value = 1.18;
        compositeMat.uniforms.uVignette.value = 0.12;
      } else {
        compositeMat.uniforms.uBloomStrength.value = 0.32;
        compositeMat.uniforms.uExposure.value = 0.95;
        compositeMat.uniforms.uSaturation.value = 1.04;
        compositeMat.uniforms.uVignette.value = 0.14;
      }
    },
    resize: (w, h) => {
      const nw = Math.max(1, w);
      const nh = Math.max(1, h);
      const nhw = Math.max(1, Math.floor(nw * 0.5));
      const nhh = Math.max(1, Math.floor(nh * 0.5));
      sceneRT.setSize(nw, nh);
      brightRT.setSize(nhw, nhh);
      blurRT.setSize(nhw, nhh);
    },
    render: (scene, camera) => {
      // 1. Render main 3D scene
      renderer.setRenderTarget(sceneRT);
      renderer.render(scene, camera);

      // 2. Bright-pass extract
      quad.material = brightMat;
      renderer.setRenderTarget(brightRT);
      renderer.render(postScene, postCam);

      // 3. Horizontal blur
      blurMat.uniforms.tDiffuse.value = brightRT.texture;
      blurMat.uniforms.uDir.value.set(1.5 / Math.max(1, brightRT.width), 0.0);
      quad.material = blurMat;
      renderer.setRenderTarget(blurRT);
      renderer.render(postScene, postCam);

      // 4. Vertical blur back into brightRT
      blurMat.uniforms.tDiffuse.value = blurRT.texture;
      blurMat.uniforms.uDir.value.set(0.0, 1.5 / Math.max(1, brightRT.height));
      renderer.setRenderTarget(brightRT);
      renderer.render(postScene, postCam);

      // 5. Final composite to screen
      quad.material = compositeMat;
      renderer.setRenderTarget(null);
      renderer.render(postScene, postCam);
    },
    dispose: () => {
      sceneRT.dispose();
      brightRT.dispose();
      blurRT.dispose();
      quadGeo.dispose();
      brightMat.dispose();
      blurMat.dispose();
      compositeMat.dispose();
    },
  };
}

/**
 * ============================================================================
 * 13b. SHIBUYA 3-BEAT SUMMONING RITUAL CONTROLLER (Zero React setState/frame)
 * Beat 1 (0.0-1.7s): Pitch-black void, crouching summoner, high-poly PBR wolves
 * Beat 2 (1.7-3.5s): Volumetric FBM beam, ground shadow rift, tapered ribbons
 * Beat 3 (3.5-5.2s): Radial shockwave + dust/ember burst, ~65ms hitstop, 11/11 lock
 * ============================================================================
 */
function createShibuyaSummonRitual(scene, audio) {
  const group = new THREE.Group();
  group.name = 'ShibuyaSummonRitual';
  scene.add(group);

  const disposableGeos = [];
  const disposableMats = [];
  const disposableTex = [];
  const regGeo = (g) => { disposableGeos.push(g); return g; };
  const regMat = (m) => { disposableMats.push(m); return m; };
  const regTex = (t) => { disposableTex.push(t); return t; };

  // --- Procedural High-Res Wolf Fur PBR Texture Set (Albedo + Normal + Roughness) ---
  const createWolfFurPBR = (isWhiteDog = false) => {
    const size = 512;
    const aC = document.createElement('canvas');
    const hC = document.createElement('canvas');
    const rC = document.createElement('canvas');
    aC.width = aC.height = hC.width = hC.height = rC.width = rC.height = size;
    const aCtx = aC.getContext('2d');
    const hCtx = hC.getContext('2d');
    const rCtx = rC.getContext('2d');
    const fRng = seededRandom(isWhiteDog ? 512 : 614);

    aCtx.fillStyle = isWhiteDog ? '#b9c0c8' : '#15171d';
    aCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = isWhiteDog ? '#b8b8b8' : '#cfcfcf';
    rCtx.fillRect(0, 0, size, size);

    // Directional layered fur strands
    for (let i = 0; i < 6500; i++) {
      const x = fRng() * size;
      const y = fRng() * size;
      const len = 10 + fRng() * 24;
      const sway = (fRng() - 0.5) * 6;
      const light = fRng() > 0.45;
      aCtx.strokeStyle = isWhiteDog
        ? (light ? 'rgba(225,232,240,0.34)' : 'rgba(92,98,108,0.28)')
        : (light ? 'rgba(54,60,72,0.32)' : 'rgba(10,12,16,0.45)');
      aCtx.lineWidth = 0.8 + fRng() * 1.3;
      aCtx.beginPath();
      aCtx.moveTo(x, y);
      aCtx.lineTo(x + sway, y + len);
      aCtx.stroke();

      hCtx.strokeStyle = light ? 'rgba(178,178,178,0.35)' : 'rgba(84,84,84,0.35)';
      hCtx.lineWidth = 1.0;
      hCtx.beginPath();
      hCtx.moveTo(x, y);
      hCtx.lineTo(x + sway, y + len);
      hCtx.stroke();

      const rv = isWhiteDog ? (light ? 168 : 210) : (light ? 185 : 230);
      rCtx.strokeStyle = `rgba(${rv},${rv},${rv},0.28)`;
      rCtx.lineWidth = 1.2;
      rCtx.beginPath();
      rCtx.moveTo(x, y);
      rCtx.lineTo(x + sway, y + len);
      rCtx.stroke();
    }

    const map = regTex(new THREE.CanvasTexture(aC));
    if ('colorSpace' in map) map.colorSpace = THREE.SRGBColorSpace;
    const normalMap = regTex(heightToNormalMap(hC, 1.9));
    const roughnessMap = regTex(new THREE.CanvasTexture(rC));
    [map, normalMap, roughnessMap].forEach((t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(2, 2);
    });
    return { map, normalMap, roughnessMap };
  };

  const blackFurMaps = createWolfFurPBR(false);
  const silverFurMaps = createWolfFurPBR(true);

  const attachSoftRim = (mat, rimHex, strength) => {
    const c = new THREE.Color(rimHex);
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <lights_fragment_end>',
        `
        #include <lights_fragment_end>
        vec3 nW = normalize(normal);
        vec3 vW = normalize(vViewPosition);
        float rim = pow(1.0 - max(dot(nW, vW), 0.0), 2.8);
        reflectedLight.directDiffuse += vec3(${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}) * rim * ${strength.toFixed(2)};
        `
      );
    };
    mat.customProgramCacheKey = () => `wolf-soft-rim-${rimHex}-${strength.toFixed(2)}`;
  };

  // --- Crouching Summoner Silhouette (subtle dark navy-black with soft rim edge) ---
  const summonerMat = regMat(new THREE.MeshStandardMaterial({
    color: 0x0b1018,
    roughness: 0.88,
    metalness: 0.05,
    transparent: true,
    opacity: 0,
  }));
  attachSoftRim(summonerMat, 0x89a8c8, 0.42);

  const summoner = new THREE.Group();
  summoner.position.set(0, 0, 2.45);
  summoner.rotation.y = Math.PI; // facing Mahoraga spawn

  const sBody = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.16, 0.22, 0.56, 14)), summonerMat);
  sBody.position.set(0, 0.48, 0.04);
  sBody.rotation.x = 0.42;
  summoner.add(sBody);

  const sHead = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.135, 16, 12)), summonerMat);
  sHead.position.set(0, 0.78, 0.22);
  summoner.add(sHead);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const tuft = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.055, 0.19, 6)), summonerMat);
    tuft.position.set(Math.cos(a) * 0.09, 0.87, 0.21 + Math.sin(a) * 0.07);
    tuft.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55);
    summoner.add(tuft);
  }

  [-1, 1].forEach((side) => {
    const thigh = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.085, 0.07, 0.42, 10)), summonerMat);
    thigh.position.set(side * 0.15, 0.24, 0.16);
    thigh.rotation.x = -0.95;
    summoner.add(thigh);

    const calf = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.068, 0.052, 0.36, 10)), summonerMat);
    calf.position.set(side * 0.15, 0.16, -0.02);
    calf.rotation.x = 0.38;
    summoner.add(calf);

    const arm = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.055, 0.045, 0.44, 10)), summonerMat);
    arm.position.set(side * 0.2, 0.42, 0.28);
    arm.rotation.set(0.75, 0, side * 0.28);
    summoner.add(arm);
  });
  group.add(summoner);

  // --- High-Poly Sculpted PBR Flank Divine Dogs (Black & Silver Totality) ---
  const buildWolfMaterial = (maps, isWhiteDog) => {
    const m = regMat(new THREE.MeshPhysicalMaterial({
      color: isWhiteDog ? 0xd2d9e0 : 0x1e222b,
      map: maps.map,
      normalMap: maps.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: maps.roughnessMap,
      roughness: 1.0,
      metalness: 0.04,
      sheen: 0.35,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(isWhiteDog ? '#eef5fc' : '#6c7c94'),
      envMapIntensity: 0.38,
      transparent: true,
      opacity: 0,
    }));
    attachSoftRim(m, isWhiteDog ? 0xd8f5ea : 0x98b4cc, isWhiteDog ? 0.52 : 0.45);
    return m;
  };

  const wolfBlackMat = buildWolfMaterial(blackFurMaps, false);
  const wolfSilverMat = buildWolfMaterial(silverFurMaps, true);
  const wolfEyeMat = regMat(new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xd8f5ea).multiplyScalar(1.4),
    transparent: true,
    opacity: 0,
    toneMapped: false,
  }));

  const buildHighPolyWolf = (side, isWhiteDog) => {
    const mat = isWhiteDog ? wolfSilverMat : wolfBlackMat;
    const accentMat = isWhiteDog ? wolfBlackMat : wolfSilverMat;
    const w = new THREE.Group();
    w.position.set(side * 2.65, 0, 1.15);
    w.rotation.y = side * -0.56;

    // Muscular sculpted body (deep barrel chest -> tucked waist -> strong haunches)
    const body = buildTubeLoft(
      [
        new THREE.Vector3(0, 0.72, -0.62),
        new THREE.Vector3(0, 0.68, -0.2),
        new THREE.Vector3(0, 0.75, 0.25),
        new THREE.Vector3(0, 0.84, 0.56),
      ],
      (v) => smoothSample([[0, 0.16], [0.25, 0.22], [0.55, 0.19], [0.85, 0.28], [1, 0.21]], v),
      26,
      20,
      mat,
      (v, ang) => {
        const spineRidge = Math.max(0, Math.sin(ang)) * 0.08;
        return { sx: 0.82, sy: 1.06 + spineRidge };
      }
    );
    regGeo(body.geometry);
    w.add(body);

    // Thick layered neck ruff mane
    const ruff = buildTubeLoft(
      [
        new THREE.Vector3(0, 0.8, 0.4),
        new THREE.Vector3(0, 0.94, 0.62),
        new THREE.Vector3(0, 1.02, 0.76),
      ],
      (v) => smoothSample([[0, 0.27], [0.45, 0.24], [1, 0.15]], v),
      18,
      18,
      accentMat,
      (v, ang) => ({ sx: 0.9 + Math.sin(ang * 5) * 0.07, sy: 1.04 + Math.cos(ang * 4) * 0.06 })
    );
    regGeo(ruff.geometry);
    w.add(ruff);

    // Sculpted wolf skull, brow ridge & tapered snout
    const skull = buildTubeLoft(
      [
        new THREE.Vector3(0, 1.01, 0.66),
        new THREE.Vector3(0, 1.03, 0.88),
        new THREE.Vector3(0, 0.96, 1.08),
        new THREE.Vector3(0, 0.94, 1.24),
      ],
      (v) => smoothSample([[0, 0.17], [0.38, 0.155], [0.75, 0.085], [1, 0.042]], v),
      18,
      16,
      mat,
      () => ({ sx: 0.88, sy: 0.92 })
    );
    regGeo(skull.geometry);
    w.add(skull);

    // Lower jaw slightly snarling open
    const jaw = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.052, 0.28, 10)), accentMat);
    jaw.position.set(0, 0.89, 1.08);
    jaw.rotation.x = Math.PI * 0.58;
    jaw.scale.set(0.95, 1, 0.55);
    w.add(jaw);

    // Pointed swept ears & glowing slit eyes
    [-1, 1].forEach((eSide) => {
      const ear = new THREE.Mesh(regGeo(new THREE.ConeGeometry(0.058, 0.24, 10)), mat);
      ear.position.set(eSide * 0.115, 1.19, 0.7);
      ear.rotation.set(-0.2, eSide * 0.18, eSide * -0.26);
      ear.scale.set(0.7, 1, 1.1);
      w.add(ear);

      const eye = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.022, 8, 8)), wolfEyeMat);
      eye.position.set(eSide * 0.085, 1.055, 0.92);
      eye.scale.set(0.7, 0.55, 1.2);
      w.add(eye);
    });

    // Articulated muscular forelegs & hindlegs with paw pads planted at y = 0
    [
      [-0.17, 0.42, true], [0.17, 0.42, true],
      [-0.18, -0.42, false], [0.18, -0.42, false],
    ].forEach(([lx, lz, isFront]) => {
      const legPts = isFront
        ? [
            new THREE.Vector3(lx, 0.72, lz),
            new THREE.Vector3(lx * 1.04, 0.36, lz + 0.04),
            new THREE.Vector3(lx, 0.06, lz + 0.09),
          ]
        : [
            new THREE.Vector3(lx, 0.7, lz),
            new THREE.Vector3(lx * 1.08, 0.4, lz - 0.14),
            new THREE.Vector3(lx, 0.06, lz - 0.04),
          ];
      const leg = buildTubeLoft(
        legPts,
        (v) => smoothSample([[0, isFront ? 0.095 : 0.125], [0.48, 0.072], [0.88, 0.048], [1, 0.056]], v),
        16,
        12,
        mat
      );
      regGeo(leg.geometry);
      w.add(leg);

      const paw = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.065, 12, 10)), accentMat);
      paw.scale.set(0.85, 0.52, 1.35);
      paw.position.set(lx, 0.032, isFront ? lz + 0.12 : lz - 0.01);
      w.add(paw);
    });

    // Plumed curved wolf tail
    const tail = buildTubeLoft(
      [
        new THREE.Vector3(0, 0.72, -0.58),
        new THREE.Vector3(0, 0.86, -0.88),
        new THREE.Vector3(0, 0.76, -1.18),
        new THREE.Vector3(0, 0.56, -1.34),
      ],
      (v) => smoothSample([[0, 0.075], [0.35, 0.125], [0.75, 0.092], [1, 0.02]], v),
      18,
      12,
      accentMat
    );
    regGeo(tail.geometry);
    w.add(tail);

    return w;
  };

  const leftWolf = buildHighPolyWolf(-1, false);
  const rightWolf = buildHighPolyWolf(1, true);
  group.add(leftWolf, rightWolf);

  // --- Volumetric-Style Shader Beam (Crossed Soft Fresnel FBM Curtains, NO flat cylinder!) ---
  const beamShaderMat = regMat(new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uCoreColor: { value: new THREE.Color(0xeefbf7) },
      uEdgeColor: { value: new THREE.Color(0x98d8cf) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uCoreColor;
      uniform vec3 uEdgeColor;
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * noise(p);
          p *= 2.07;
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        // Horizontal Gaussian core falloff so edges never hard-clip
        float xDist = abs(vUv.x - 0.5) * 2.0;
        float coreFalloff = pow(max(0.0, 1.0 - xDist), 2.35);
        // View-angle Fresnel softness (zero hard card silhouettes)
        float fresnel = pow(abs(dot(normalize(vNormalW), normalize(vViewDir))), 1.35);
        // Vertical fade from ground base up into darkness
        float vFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.12, vUv.y);

        // Multi-layered rising FBM smoke/energy wisps
        float n1 = fbm(vec2(vUv.x * 5.2, vUv.y * 2.8 - uTime * 1.45));
        float n2 = fbm(vec2(vUv.x * 9.5 + 3.1, vUv.y * 4.5 - uTime * 2.15));
        float wisps = smoothstep(0.24, 0.88, n1 * 0.65 + n2 * 0.35);

        float alpha = coreFalloff * fresnel * vFade * (0.45 + wisps * 0.72) * uOpacity;
        vec3 col = mix(uEdgeColor, uCoreColor, pow(coreFalloff, 1.5) * 0.92 + wisps * 0.2);
        // Clamp peak brightness so bloom stays crisp & atmospheric (not flat blown-out white)
        col = min(col, vec3(0.92));
        gl_FragColor = vec4(col * alpha, alpha);
      }
    `,
  }));

  const beamGroup = new THREE.Group();
  const beamPlaneGeo = regGeo(new THREE.PlaneGeometry(3.2, 11.5, 1, 1));
  for (let i = 0; i < 4; i++) {
    const plane = new THREE.Mesh(beamPlaneGeo, beamShaderMat);
    plane.position.y = 5.65;
    plane.rotation.y = (i / 4) * Math.PI;
    beamGroup.add(plane);
  }
  group.add(beamGroup);

  // --- Ground Shadow Rift (y = 0.01): Dark ink-black radial puddle + animated fractal tendrils ---
  const riftMat = regMat(new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0; float a = 0.5;
        for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.1; a *= 0.5; }
        return v;
      }

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float r = length(centered);
        float ang = atan(centered.y, centered.x);
        // Animated fractal shadow tendrils pulling inward toward Mahoraga's feet
        float n = fbm(vec2(ang * 3.5 + uTime * 0.25, r * 4.5 + uTime * 1.15));
        float tendrils = smoothstep(0.32, 0.72, sin(ang * 10.0 + n * 5.0) * 0.5 + 0.5);
        float puddle = smoothstep(0.95, 0.12, r - (n - 0.5) * 0.28);
        float edgeGlow = smoothstep(0.75, 0.42, r) * smoothstep(0.2, 0.5, r) * tendrils;

        vec3 ink = vec3(0.012, 0.014, 0.02);
        vec3 mintRim = vec3(0.55, 0.85, 0.78) * edgeGlow * 0.24;
        float alpha = clamp((puddle * 0.92 + tendrils * smoothstep(0.98, 0.25, r) * 0.45), 0.0, 0.95) * uOpacity;
        gl_FragColor = vec4(ink + mintRim, alpha);
      }
    `,
  }));
  const shadowRift = new THREE.Mesh(regGeo(new THREE.PlaneGeometry(7.2, 7.2)), riftMat);
  shadowRift.rotation.x = -Math.PI / 2;
  shadowRift.position.y = 0.01;
  group.add(shadowRift);

  // --- Radial Refraction / Shockwave Ring for Beat 3 ---
  const burstRingMat = regMat(new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xeefbf7).multiplyScalar(1.05),
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  const burstRing = new THREE.Mesh(regGeo(new THREE.RingGeometry(0.6, 0.92, 64)), burstRingMat);
  burstRing.rotation.x = -Math.PI / 2;
  burstRing.position.y = 0.035;
  group.add(burstRing);

  // --- Tapered Converging Ribbon Quads (replaces 1px THREE.Line sticks!) ---
  const ribbonCount = 26;
  const ribbonGeo = regGeo(new THREE.PlaneGeometry(0.085, 1.35, 1, 4));
  const rPos = ribbonGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const tY = (rPos.getY(i) + 0.675) / 1.35; // 0 tail -> 1 head
    const taper = Math.sin(tY * Math.PI) * (0.45 + 0.55 * tY);
    rPos.setX(i, rPos.getX(i) * taper);
  }
  rPos.needsUpdate = true;

  const ribbonMat = regMat(new THREE.MeshBasicMaterial({
    color: new THREE.Color(0xdcf6ef),
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  const ribbonInst = new THREE.InstancedMesh(ribbonGeo, ribbonMat, ribbonCount);
  const ribbonMeta = [];
  const rng = seededRandom(909);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < ribbonCount; i++) {
    ribbonMeta.push({
      ang: (i / ribbonCount) * Math.PI * 2 + (rng() - 0.5) * 0.25,
      rad: 3.6 + rng() * 2.5,
      y0: 0.35 + rng() * 4.4,
      y1: 0.55 + rng() * 3.4,
      speed: 1.2 + rng() * 1.4,
      phase: rng(),
    });
  }
  group.add(ribbonInst);

  // --- Dust & Ember Burst for Beat 3 ---
  const emberCount = 88;
  const emberPos = new Float32Array(emberCount * 3);
  const emberVel = [];
  for (let i = 0; i < emberCount; i++) {
    const a = rng() * Math.PI * 2;
    const sp = 1.4 + rng() * 4.8;
    emberVel.push({ x: Math.cos(a) * sp, y: 1.8 + rng() * 6.2, z: Math.sin(a) * sp });
  }
  const emberGeo = regGeo(new THREE.BufferGeometry());
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberMat = regMat(new THREE.PointsMaterial({
    color: new THREE.Color(0xeefbf7),
    size: 0.13,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  const embers = new THREE.Points(emberGeo, emberMat);
  group.add(embers);

  // Ritual state
  const voidColor = new THREE.Color(0x020205);
  const normalBg = new THREE.Color(0xf4f6f9);
  const ritual = {
    active: false,
    timer: 0,
    duration: 5.2,
    beat2Fired: false,
    beat3Fired: false,
    hitstopLeft: 0,
    baseFov: 36,
    baseLightIntensity: { hemi: 0.42, key: 1.45, fill: 0.42, rim: 0.85, wheel: 0.72 },
  };

  const resetMeshes = () => {
    summonerMat.opacity = 0;
    wolfBlackMat.opacity = 0;
    wolfSilverMat.opacity = 0;
    wolfEyeMat.opacity = 0;
    beamShaderMat.uniforms.uOpacity.value = 0;
    riftMat.uniforms.uOpacity.value = 0;
    burstRingMat.opacity = 0;
    ribbonMat.opacity = 0;
    emberMat.opacity = 0;
    group.visible = false;
  };
  resetMeshes();

  const restoreEnvironment = (env, camera, rig, wheelRig) => {
    scene.background.copy(normalBg);
    if (scene.fog) scene.fog.color.copy(normalBg);
    env.hemi.intensity = ritual.baseLightIntensity.hemi;
    env.keyLight.intensity = ritual.baseLightIntensity.key;
    env.swordFill.intensity = ritual.baseLightIntensity.fill;
    env.crimsonRim.intensity = ritual.baseLightIntensity.rim;
    env.wheelRim.intensity = ritual.baseLightIntensity.wheel;
    if (Math.abs(camera.fov - ritual.baseFov) > 0.01) {
      camera.fov = ritual.baseFov;
      camera.updateProjectionMatrix();
    }
    rig.visible = true;
    rig.position.y = 0;
    wheelRig.group.visible = true;
  };

  return {
    isActive: () => ritual.active,
    start: (camera) => {
      ritual.active = true;
      ritual.timer = 0;
      ritual.beat2Fired = false;
      ritual.beat3Fired = false;
      ritual.hitstopLeft = 0;
      ritual.baseFov = camera.fov || 36;
      group.visible = true;
      for (let i = 0; i < emberCount; i++) {
        emberPos[i * 3] = 0;
        emberPos[i * 3 + 1] = 0.2;
        emberPos[i * 3 + 2] = 0;
      }
      emberGeo.attributes.position.needsUpdate = true;
    },
    skip: (env, camera, rig, wheelRig, onComplete) => {
      if (!ritual.active) return;
      ritual.active = false;
      resetMeshes();
      restoreEnvironment(env, camera, rig, wheelRig);
      onComplete();
    },
    update: (dt, elapsed, env, camera, rig, wheelRig, onAdaptLock, onShake, onComplete) => {
      if (!ritual.active) return false;
      if (ritual.hitstopLeft > 0) {
        ritual.hitstopLeft = Math.max(0, ritual.hitstopLeft - dt);
        return true;
      }

      ritual.timer += dt;
      const t = ritual.timer;
      beamShaderMat.uniforms.uTime.value = elapsed;
      riftMat.uniforms.uTime.value = elapsed;

      if (t < 1.7) {
        // BEAT 1: Pitch-black void, ground shadow rift & subtle high-poly PBR wolves
        const fIn = THREE.MathUtils.clamp(t / 0.65, 0, 1);
        scene.background.copy(voidColor);
        if (scene.fog) scene.fog.color.copy(voidColor);
        env.hemi.intensity = 0.06;
        env.keyLight.intensity = 0.14;
        env.swordFill.intensity = 0.06;
        env.crimsonRim.intensity = 0.22;
        env.wheelRim.intensity = 0.0;

        summonerMat.opacity = fIn * 0.72;
        wolfBlackMat.opacity = fIn * 0.86;
        wolfSilverMat.opacity = fIn * 0.82;
        wolfEyeMat.opacity = fIn * 0.92;
        riftMat.uniforms.uOpacity.value = fIn * 0.88;

        leftWolf.position.y = 0;
        rightWolf.position.y = 0;
        summoner.position.y = 0;
        rig.visible = false;
        wheelRig.group.visible = false;
      } else if (t < 3.5) {
        // BEAT 2: Volumetric FBM shader beam + tapered converging ribbons + wheel descends
        const u = (t - 1.7) / 1.8;
        if (!ritual.beat2Fired) {
          ritual.beat2Fired = true;
          audio.playAdaptChime();
          onShake(0.14);
        }

        const rise = THREE.MathUtils.smoothstep(u, 0, 0.35);
        beamShaderMat.uniforms.uOpacity.value = rise * 0.82;
        beamGroup.rotation.y = elapsed * 0.18;
        riftMat.uniforms.uOpacity.value = 0.92;

        // Tapered converging ribbon quads curving inward with velocity falloff
        ribbonMat.opacity = Math.sin(Math.min(1, u * 1.2) * Math.PI) * 0.62;
        for (let i = 0; i < ribbonCount; i++) {
          const m = ribbonMeta[i];
          const p = Math.pow((u * m.speed + m.phase) % 1.0, 0.82);
          const rad = THREE.MathUtils.lerp(m.rad, 0.45, p);
          const swirl = m.ang + p * 0.65;
          const y = THREE.MathUtils.lerp(m.y0, m.y1, p);
          dummy.position.set(Math.cos(swirl) * rad, y, Math.sin(swirl) * rad);
          dummy.lookAt(0, y - 0.18, 0);
          dummy.rotateX(Math.PI * 0.5);
          dummy.scale.set(1.0, 0.65 + (1 - p) * 0.9, 1.0);
          dummy.updateMatrix();
          ribbonInst.setMatrixAt(i, dummy.matrix);
        }
        ribbonInst.instanceMatrix.needsUpdate = true;

        // Reveal Mahoraga silhouette & descending Dharma Wheel
        rig.visible = true;
        rig.position.y = THREE.MathUtils.lerp(-1.35, 0.16, THREE.MathUtils.smoothstep(u, 0.1, 0.92));
        wheelRig.group.visible = true;
        wheelRig.group.position.y =
          ANCHORS.WHEEL_Y - ANCHORS.PELVIS_Y - 0.1 + THREE.MathUtils.lerp(2.2, 0, THREE.MathUtils.smoothstep(u, 0.15, 0.88));

        // Subtle fade-out of flank wolves & summoner right before slam
        const preFade = Math.max(0, 1 - THREE.MathUtils.smoothstep(u, 0.62, 1.0));
        summonerMat.opacity = preFade * 0.72;
        wolfBlackMat.opacity = preFade * 0.86;
        wolfSilverMat.opacity = preFade * 0.82;
        wolfEyeMat.opacity = preFade * 0.92;

        camera.fov = ritual.baseFov + Math.sin(u * Math.PI) * 5.0;
        camera.updateProjectionMatrix();
        env.hemi.intensity = 0.06 + u * 0.18;
        env.keyLight.intensity = 0.14 + u * 0.58;
        env.crimsonRim.intensity = 0.22 + u * 0.36;
      } else if (t < ritual.duration) {
        // BEAT 3: Shockwave ring + dust/ember burst + 11/11 adapt lock + restore lighting
        const u = (t - 3.5) / 1.7;
        if (!ritual.beat3Fired) {
          ritual.beat3Fired = true;
          ritual.hitstopLeft = 0.065;
          onShake(0.36);
          onAdaptLock();
          audio.playSlam();
          audio.playAdaptChime();
          rig.position.y = 0;
        }

        const fadeOut = Math.max(0, 1 - u * 1.65);
        beamShaderMat.uniforms.uOpacity.value = fadeOut * 0.75;
        riftMat.uniforms.uOpacity.value = Math.max(0, 1 - u * 1.25) * 0.88;
        ribbonMat.opacity = Math.max(0, 1 - u * 3.0) * 0.5;

        summonerMat.opacity = 0;
        wolfBlackMat.opacity = 0;
        wolfSilverMat.opacity = 0;
        wolfEyeMat.opacity = 0;

        const rs = 1.0 + u * 8.2;
        burstRing.scale.set(rs, rs, 1);
        burstRingMat.opacity = Math.max(0, 1 - u * 1.35) * 0.78;

        emberMat.opacity = Math.max(0, 1 - u * 1.15) * 0.88;
        const eAttr = emberGeo.attributes.position;
        const bt = t - 3.5;
        for (let i = 0; i < emberCount; i++) {
          const v = emberVel[i];
          eAttr.setXYZ(i, v.x * bt, Math.max(0.05, 0.18 + v.y * bt - 2.6 * bt * bt), v.z * bt);
        }
        eAttr.needsUpdate = true;

        const restoreT = THREE.MathUtils.smoothstep(u, 0, 0.85);
        scene.background.copy(voidColor).lerp(normalBg, restoreT);
        if (scene.fog) scene.fog.color.copy(scene.background);
        env.hemi.intensity = THREE.MathUtils.lerp(0.24, ritual.baseLightIntensity.hemi, restoreT);
        env.keyLight.intensity = THREE.MathUtils.lerp(0.72, ritual.baseLightIntensity.key, restoreT);
        env.swordFill.intensity = THREE.MathUtils.lerp(0.06, ritual.baseLightIntensity.fill, restoreT);
        env.crimsonRim.intensity = THREE.MathUtils.lerp(0.58, ritual.baseLightIntensity.rim, restoreT);
        env.wheelRim.intensity = THREE.MathUtils.lerp(0.0, ritual.baseLightIntensity.wheel, restoreT);
        camera.fov = THREE.MathUtils.lerp(ritual.baseFov + 2.0, ritual.baseFov, restoreT);
        camera.updateProjectionMatrix();
        rig.position.y = 0;
      } else {
        ritual.active = false;
        resetMeshes();
        restoreEnvironment(env, camera, rig, wheelRig);
        onComplete();
      }
      return false;
    },
    dispose: () => {
      scene.remove(group);
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTex.forEach((t) => t.dispose());
    },
  };
}

/**
 * ============================================================================
 * 14. MINIMAL DARK-GLASS HUD OVERLAY COMPONENT
 * ============================================================================
 */
function HudOverlay({
  adaptCount,
  adaptMax,
  btNode,
  renderMode,
  setRenderMode,
  autoBT,
  setAutoBT,
  activePreset,
  onSelectPreset,
  soundOn,
  setSoundOn,
  onAdapt,
  onSlash,
  onSlam,
  onSeverance,
  severanceUi,
  onReset,
}) {
  return (
    <>
      {/* Wheel of Severance Cinematic Overlays (no backdrop-blur!) */}
      {severanceUi.active && (
        <>
          <div
            className="pointer-events-none fixed inset-0 z-20"
            style={{
              background:
                'radial-gradient(circle at center, rgba(0,0,0,0) 42%, rgba(2,6,18,0.88) 100%)',
              opacity: severanceUi.vignetteOpacity,
            }}
          />
          <div
            className="pointer-events-none fixed inset-0 z-30 bg-cyan-100"
            style={{ opacity: severanceUi.flashOpacity }}
          />
          <div
            className={`pointer-events-none fixed inset-0 z-40 flex items-center justify-center transition-opacity duration-300 ${
              severanceUi.title ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div className="text-center px-6">
              <div
                className="font-cinzel-black text-3xl sm:text-5xl md:text-6xl tracking-[0.22em] uppercase bg-gradient-to-b from-white via-cyan-100 to-amber-300 bg-clip-text text-transparent"
                style={{
                  filter:
                    'drop-shadow(0 0 24px rgba(125,246,255,0.75)) drop-shadow(0 4px 16px rgba(0,0,0,0.95))',
                }}
              >
                {severanceUi.title}
              </div>
              <div className="mt-3 mx-auto h-px w-52 sm:w-80 bg-gradient-to-r from-transparent via-amber-300/90 to-transparent" />
            </div>
          </div>
        </>
      )}

      {/* Top-Left Title & Live Telemetry */}
      <div className="fixed top-4 left-4 z-10 px-4 py-2.5 rounded-2xl bg-[#0b0b12]/88 border border-white/10 shadow-2xl max-w-[90vw]">
        <div className="flex items-center gap-2.5">
          <span className="inline-block w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.9)]" />
          <h1 className="text-xs sm:text-sm font-bold tracking-[0.26em] uppercase text-stone-100">
            Mahoraga
          </h1>
          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold tracking-wider bg-amber-500/20 border border-amber-400/40 text-amber-200">
            {adaptCount} / {adaptMax}
          </span>
        </div>
        <div className="text-[10px] text-stone-400 mt-1 flex flex-wrap items-center gap-2">
          <span>Eight-Handled Sword Divine General</span>
          <span className="text-stone-600">·</span>
          <span className="text-cyan-300 font-mono">BT: {btNode}</span>
        </div>
      </div>

      {/* Top-Right Compact Controls Legend (Desktop) */}
      <div className="hidden md:flex fixed top-16 right-4 z-10 items-center gap-2 px-3 py-2 rounded-xl bg-[#0b0b12]/84 border border-white/10 text-[10px] text-stone-300">
        <span>Drag: Orbit</span>
        <span className="text-stone-600">·</span>
        <span>WASD: Walk</span>
        <span className="text-stone-600">·</span>
        <span>Space: Slash</span>
        <span className="text-stone-600">·</span>
        <span>F: Adapt</span>
        <span className="text-stone-600">·</span>
        <span>E: Slam</span>
        <span className="text-stone-600">·</span>
        <span className="text-cyan-300 font-semibold">L: Severance</span>
      </div>

      {/* Bottom Dark-Glass Interactive Bar (hidden during Wheel of Severance!) */}
      {!severanceUi.active && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-10 w-[96vw] sm:w-auto max-w-[96vw] flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 rounded-2xl bg-[#0b0b12]/90 border border-white/12 shadow-[0_12px_40px_rgba(0,0,0,0.65)]">
          <button
            onClick={onSeverance}
            className="px-3.5 py-1.5 min-h-[34px] rounded-xl text-[11px] font-bold tracking-wide uppercase bg-gradient-to-r from-amber-400 via-cyan-300 to-white text-stone-950 shadow-[0_0_22px_rgba(125,246,255,0.48)] hover:brightness-110 active:scale-95 transition"
          >
            Severance [L]
          </button>

          <button
            onClick={onAdapt}
            className="px-3 py-1.5 min-h-[34px] rounded-xl text-[11px] font-semibold bg-amber-500/20 hover:bg-amber-400/30 border border-amber-300/45 text-amber-100 active:scale-95 transition"
          >
            Adapt [F]
          </button>

          <button
            onClick={onSlash}
            className="px-3 py-1.5 min-h-[34px] rounded-xl text-[11px] font-semibold bg-cyan-500/15 hover:bg-cyan-400/25 border border-cyan-300/35 text-cyan-100 active:scale-95 transition"
          >
            Slash [Space]
          </button>

          <button
            onClick={onSlam}
            className="px-3 py-1.5 min-h-[34px] rounded-xl text-[11px] font-semibold bg-rose-500/15 hover:bg-rose-400/25 border border-rose-400/35 text-rose-100 active:scale-95 transition"
          >
            Slam [E]
          </button>

          <button
            onClick={() => setRenderMode((m) => (m === 'pbr' ? 'toon' : 'pbr'))}
            className={`px-3 py-1.5 min-h-[34px] rounded-xl text-[11px] font-semibold border transition active:scale-95 ${
              renderMode === 'toon'
                ? 'bg-fuchsia-500/25 border-fuchsia-300/50 text-fuchsia-100 shadow-[0_0_14px_rgba(217,70,239,0.3)]'
                : 'bg-white/10 border-white/25 text-stone-100 hover:bg-white/15'
            }`}
          >
          {renderMode === 'toon' ? 'Anime Cel-Shaded' : 'Cinematic PBR'}
        </button>

        <div className="hidden sm:block w-px h-5 bg-white/15 mx-0.5" />

        {[
          { id: 'hero', label: 'Hero' },
          { id: 'face', label: 'Face' },
          { id: 'wheel', label: 'Wheel' },
          { id: 'sword', label: 'Sword' },
          { id: 'full', label: 'Full Body' },
        ].map((p) => (
          <button
            key={p.id}
            onClick={() => onSelectPreset(p.id)}
            className={`px-2.5 py-1.5 min-h-[34px] rounded-xl text-[10px] font-semibold border transition ${
              activePreset === p.id
                ? 'bg-white/18 border-white/40 text-white'
                : 'bg-white/5 border-transparent text-stone-300 hover:bg-white/10'
            }`}
          >
            {p.label}
          </button>
        ))}

        <button
          onClick={() => setSoundOn((s) => !s)}
          aria-label="Toggle Sound"
          className={`px-2.5 py-1.5 min-h-[34px] rounded-xl text-[10px] font-semibold border flex items-center gap-1 transition ${
            soundOn
              ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
              : 'bg-white/5 border-white/10 text-stone-400'
          }`}
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M11 5L6 9H2v6h4l5 4V5z" />
            {soundOn ? (
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14" />
            ) : (
              <path d="M23 9l-6 6M17 9l6 6" />
            )}
          </svg>
        </button>

        <button
          onClick={onReset}
          className="px-2.5 py-1.5 min-h-[34px] rounded-xl text-[10px] font-semibold bg-white/5 hover:bg-white/15 border border-white/10 text-stone-300 transition"
        >
          Reset
        </button>
      </div>
      )}
    </>
  );
}

/**
 * ============================================================================
 * 15. MAIN APPLICATION (MahoragaScene Orchestrator + Full Disposal Lifecycle)
 * ============================================================================
 */
export default function App() {
  const mountRef = useRef(null);
  const [adaptCount, setAdaptCount] = useState(0);
  const [adaptMax, setAdaptMax] = useState(8);
  const [btNode, setBtNode] = useState('IdleBreathing');
  const [renderMode, setRenderMode] = useState('pbr');
  const [autoBT, setAutoBT] = useState(true);
  const [activePreset, setActivePreset] = useState('hero');
  const [soundOn, setSoundOn] = useState(true);
  const [severanceUi, setSeveranceUi] = useState({
    active: false,
    phase: 'idle',
    title: '',
    flashOpacity: 0,
    vignetteOpacity: 0,
  });

  const controlsRef = useRef({
    renderMode: 'pbr',
    autoBT: true,
    soundOn: true,
    triggerAdapt: () => {},
    triggerSlash: () => {},
    triggerSlam: () => {},
    triggerSeverance: () => {},
    selectPreset: () => {},
    resetAll: () => {},
  });

  useEffect(() => {
    controlsRef.current.renderMode = renderMode;
    controlsRef.current.autoBT = autoBT;
    controlsRef.current.soundOn = soundOn;
  }, [renderMode, autoBT, soundOn]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // Renderer configured with ACESFilmicToneMapping + PCFSoftShadowMap
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 60);
    camera.position.set(...CAMERA_PRESETS.hero.pos);

    const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());
    const audio = new MahoragaAudio();
    const env = createCinematicLighting(scene, renderer, textures);
    const composer = createSelectiveBloomPipeline(renderer, width, height);

    // === PROCEDURAL PBR MATERIALS ===
    const attachSubsurfaceScattering = (mat, strength = 1.0) => {
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <lights_fragment_end>',
          `
          #include <lights_fragment_end>
          // Rich warm subsurface scattering + silhouette grazing depth
          vec3 sssTint = vec3(0.92, 0.54, 0.44);
          vec3 nV = normalize(normal);
          vec3 vV = normalize(vViewPosition);
          float fresnel = pow(1.0 - max(dot(nV, vV), 0.0), 2.35);
          float backWrap = pow(clamp(dot(vV, -nV) * 0.5 + 0.5, 0.0, 1.0), 2.0);
          reflectedLight.directDiffuse += sssTint * (0.065 + 0.145 * fresnel + 0.04 * backWrap) * ${strength.toFixed(2)};
          `
        );
      };
      mat.customProgramCacheKey = () => `mahoraga-sss-skin-${strength.toFixed(2)}`;
    };

    const mats = {
      skin: new THREE.MeshPhysicalMaterial({
        color: 0xbcbab4,
        map: textures.skinMap,
        normalMap: textures.skinNormalMap,
        normalScale: new THREE.Vector2(0.72, 0.72),
        roughnessMap: textures.skinRoughMap,
        roughness: 1.0,
        displacementMap: textures.skinDisplacementMap,
        displacementScale: 0.0085,
        displacementBias: -0.0042,
        aoMap: textures.skinAoMap,
        aoMapIntensity: 0.8,
        metalness: 0.0,
        sheen: 0.12,
        sheenRoughness: 0.88,
        sheenColor: new THREE.Color('#e0bdb2'),
        envMapIntensity: 0.18,
      }),
      skinHead: new THREE.MeshPhysicalMaterial({
        color: 0xbcbab4,
        map: textures.skinMap,
        normalMap: textures.skinNormalMap,
        normalScale: new THREE.Vector2(0.74, 0.74),
        roughnessMap: textures.skinRoughMap,
        roughness: 1.0,
        displacementMap: textures.skinDisplacementMap,
        displacementScale: 0.0065,
        displacementBias: -0.0032,
        aoMap: textures.skinAoMap,
        aoMapIntensity: 0.84,
        metalness: 0.0,
        sheen: 0.12,
        sheenRoughness: 0.88,
        sheenColor: new THREE.Color('#e0bdb2'),
        envMapIntensity: 0.18,
        vertexColors: true,
      }),
      boneWing: new THREE.MeshPhysicalMaterial({
        color: 0xbbb8b1,
        map: textures.boneMap,
        normalMap: textures.boneNormalMap,
        normalScale: new THREE.Vector2(0.62, 0.62),
        roughnessMap: textures.boneRoughMap,
        roughness: 1.0,
        aoMap: textures.skinAoMap,
        aoMapIntensity: 0.45,
        metalness: 0.0,
        sheen: 0.05,
        sheenRoughness: 0.9,
        sheenColor: new THREE.Color('#d4cec6'),
        envMapIntensity: 0.22,
        vertexColors: true,
      }),
      hakama: new THREE.MeshStandardMaterial({
        color: 0x13141a,
        map: textures.hakamaMap,
        normalMap: textures.hakamaNormalMap,
        normalScale: new THREE.Vector2(0.58, 0.58),
        roughnessMap: textures.hakamaRoughMap,
        roughness: 1.0,
        aoMap: textures.skinAoMap,
        aoMapIntensity: 0.35,
        metalness: 0.0,
        envMapIntensity: 0.2,
        side: THREE.DoubleSide,
      }),
      sash: new THREE.MeshStandardMaterial({
        color: 0xcbc7bf,
        map: textures.linenMap,
        normalMap: textures.linenNormalMap,
        normalScale: new THREE.Vector2(0.68, 0.68),
        roughnessMap: textures.linenRoughMap,
        roughness: 1.0,
        aoMap: textures.skinAoMap,
        aoMapIntensity: 0.42,
        metalness: 0.0,
        envMapIntensity: 0.14,
        side: THREE.DoubleSide,
      }),
      gold: new THREE.MeshStandardMaterial({
        color: 0xebc049,
        map: textures.goldMap,
        roughnessMap: textures.goldRoughMap,
        normalMap: textures.goldNormalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 0.22,
        metalness: 0.94,
        envMapIntensity: 1.45,
      }),
      goldHandle: new THREE.MeshStandardMaterial({
        color: 0xf4c954,
        map: textures.goldMap,
        roughnessMap: textures.goldRoughMap,
        normalMap: textures.goldNormalMap,
        normalScale: new THREE.Vector2(0.35, 0.35),
        roughness: 0.2,
        metalness: 0.95,
        emissive: new THREE.Color(0xffb732),
        emissiveIntensity: 0,
        envMapIntensity: 1.5,
        toneMapped: false,
      }),
      bronzeGold: new THREE.MeshStandardMaterial({
        color: 0xc99635,
        map: textures.goldMap,
        roughnessMap: textures.goldRoughMap,
        normalMap: textures.goldNormalMap,
        normalScale: new THREE.Vector2(0.4, 0.4),
        roughness: 0.38,
        metalness: 0.85,
        envMapIntensity: 1.15,
      }),
      ivory: new THREE.MeshStandardMaterial({
        color: 0xebe6dc,
        roughness: 0.32,
        metalness: 0.04,
        envMapIntensity: 0.4,
      }),
      socket: new THREE.MeshStandardMaterial({
        color: 0x07070a,
        roughness: 0.95,
        metalness: 0.0,
      }),
      bladeSilver: new THREE.MeshStandardMaterial({
        color: 0xdce4ee,
        roughness: 0.16,
        metalness: 0.94,
        envMapIntensity: 1.55,
      }),
      bladeGlow: new THREE.MeshStandardMaterial({
        color: 0xe6fbff,
        emissive: new THREE.Color(0xa5f3fc),
        emissiveIntensity: 1.7,
        roughness: 0.15,
        metalness: 0.2,
        toneMapped: false,
      }),
    };

    attachSubsurfaceScattering(mats.skin, 1.05);
    attachSubsurfaceScattering(mats.skinHead, 1.15);

    // === ANIME CEL-SHADED TOON MATERIAL EQUIVALENTS (JJK Keyframe Shader) ===
    const attachAnimeCelShader = (mat, rimColorHex, rimStrength, specStrength = 0.0) => {
      const rCol = new THREE.Color(rimColorHex);
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <lights_fragment_end>',
          `
          #include <lights_fragment_end>
          // Crisp anime silhouette rim light + cool shadow depth + optional hard specular band
          vec3 nA = normalize(normal);
          vec3 vA = normalize(vViewPosition);
          float ndv = clamp(dot(nA, vA), 0.0, 1.0);
          float rimBand = smoothstep(0.56, 0.64, 1.0 - ndv);
          vec3 animeRim = vec3(${rCol.r.toFixed(3)}, ${rCol.g.toFixed(3)}, ${rCol.b.toFixed(3)});
          reflectedLight.directDiffuse += animeRim * rimBand * ${rimStrength.toFixed(2)};

          // Subtle cool-indigo tint inside deepest shadows so anime contrast feels cinematic
          float lumD = dot(reflectedLight.directDiffuse, vec3(0.2126, 0.7152, 0.0722));
          float shadowMask = 1.0 - smoothstep(0.18, 0.42, lumD);
          reflectedLight.indirectDiffuse *= mix(vec3(1.0), vec3(0.76, 0.78, 0.98), shadowMask * 0.55);

          // Optional crisp hard-edged anime specular highlight (gold & blade)
          if (${specStrength.toFixed(2)} > 0.01) {
            vec3 hVec = normalize(vA + normalize(vec3(0.65, 0.85, 0.5)));
            float spec = smoothstep(0.92, 0.945, max(dot(nA, hVec), 0.0));
            reflectedLight.directSpecular += vec3(1.0, 0.98, 0.92) * spec * ${specStrength.toFixed(2)};
          }
          `
        );
      };
      mat.customProgramCacheKey = () => `mahoraga-anime-${rimColorHex}-${rimStrength.toFixed(2)}-${specStrength.toFixed(2)}`;
    };

    const toonMats = {
      skin: new THREE.MeshToonMaterial({ color: 0xebe6de, gradientMap: textures.toonRamp }),
      skinHead: new THREE.MeshToonMaterial({ color: 0xebe6de, gradientMap: textures.toonRamp, vertexColors: true }),
      boneWing: new THREE.MeshToonMaterial({ color: 0xe6e1d9, gradientMap: textures.toonRamp, vertexColors: true }),
      hakama: new THREE.MeshToonMaterial({ color: 0x181a24, gradientMap: textures.toonRamp, side: THREE.DoubleSide }),
      sash: new THREE.MeshToonMaterial({ color: 0xefede8, gradientMap: textures.toonRamp, side: THREE.DoubleSide }),
      gold: new THREE.MeshToonMaterial({ color: 0xf4c23e, gradientMap: textures.toonRamp }),
      goldHandle: new THREE.MeshToonMaterial({
        color: 0xfad25a,
        gradientMap: textures.toonRamp,
        emissive: new THREE.Color(0xffb732),
        emissiveIntensity: 0,
        toneMapped: false,
      }),
      bronzeGold: new THREE.MeshToonMaterial({ color: 0xd09b32, gradientMap: textures.toonRamp }),
      ivory: new THREE.MeshToonMaterial({ color: 0xf6f3eb, gradientMap: textures.toonRamp }),
      socket: new THREE.MeshToonMaterial({ color: 0x060609, gradientMap: textures.toonRamp }),
      bladeSilver: new THREE.MeshToonMaterial({ color: 0xe6edf7, gradientMap: textures.toonRamp }),
    };

    attachAnimeCelShader(toonMats.skin, 0xff4d6a, 0.42, 0.0);
    attachAnimeCelShader(toonMats.skinHead, 0xff4d6a, 0.46, 0.0);
    attachAnimeCelShader(toonMats.boneWing, 0xe8d8ff, 0.36, 0.0);
    attachAnimeCelShader(toonMats.hakama, 0xff3b5c, 0.28, 0.0);
    attachAnimeCelShader(toonMats.sash, 0xd8e8ff, 0.26, 0.0);
    attachAnimeCelShader(toonMats.gold, 0xfff0b3, 0.45, 0.85);
    attachAnimeCelShader(toonMats.goldHandle, 0xfff2c2, 0.5, 0.9);
    attachAnimeCelShader(toonMats.bronzeGold, 0xffe29a, 0.38, 0.65);
    attachAnimeCelShader(toonMats.bladeSilver, 0xa5f3fc, 0.55, 1.1);

    const pbrToToon = new Map([
      [mats.skin, toonMats.skin],
      [mats.skinHead, toonMats.skinHead],
      [mats.boneWing, toonMats.boneWing],
      [mats.hakama, toonMats.hakama],
      [mats.sash, toonMats.sash],
      [mats.gold, toonMats.gold],
      [mats.goldHandle, toonMats.goldHandle],
      [mats.bronzeGold, toonMats.bronzeGold],
      [mats.ivory, toonMats.ivory],
      [mats.socket, toonMats.socket],
      [mats.bladeSilver, toonMats.bladeSilver],
    ]);

    // === BUILD MAHORAGA SKELETAL RIG ===
    const rig = new THREE.Group();
    scene.add(rig);

    const hakamaRig = createHakamaAndLegs(mats);
    rig.add(hakamaRig.group);

    const spinePivot = new THREE.Group();
    spinePivot.position.set(0, 0.1, 0);
    hakamaRig.group.add(spinePivot);

    const torsoRig = createTorsoAndArms(mats);
    spinePivot.add(torsoRig.group);
    scene.add(torsoRig.swordRig.slashArc);

    const headRig = createHeadAndWings(mats);
    headRig.group.position.set(0, 1.07, 0.04);
    headRig.group.scale.setScalar(1.15);
    spinePivot.add(headRig.group);

    const wheelRig = createDharmaWheel(mats);
    wheelRig.group.position.set(0, ANCHORS.WHEEL_Y - ANCHORS.PELVIS_Y - 0.1, -0.22);
    wheelRig.group.rotation.set(Math.PI * 0.28, 0, 0);
    spinePivot.add(wheelRig.group);

    // Ensure every character mesh both casts/receives soft self-shadows & has uv2 for aoMap
    rig.traverse((obj) => {
      if (obj.isMesh && !obj.userData.noOutline) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.geometry && obj.geometry.attributes.uv && !obj.geometry.attributes.uv2) {
          obj.geometry.setAttribute('uv2', obj.geometry.attributes.uv);
        }
      }
    });

    // Attach inverted-hull outlines for Anime Cel-Shaded mode
    const baseOutlineMat = createOutlineMaterial(0.008);
    const outlines = [];
    registerStylableMeshes(rig, pbrToToon, baseOutlineMat, outlines);

    // 3-Beat Shibuya Summoning Ritual Controller (intro) + Unique Wheel of Severance [L] Ultimate
    const summonRitual = createShibuyaSummonRitual(scene, audio);
    const wheelSeverance = createWheelOfSeverance(scene, audio);

    // === ANIMATION, SPRING WHEEL & BEHAVIOR TREE STATE ===
    let wheelTargetAngle = 0;
    let wheelAngle = 0;
    let wheelVel = 0;
    let adaptRingLife = 0;
    let handleFlare = 0;
    let slamRingLife = 0;
    let cameraShake = 0;
    let lungeVel = 0;
    let walkPhase = 0;

    const bb = {
      state: 'idle',
      activeNode: 'IdleBreathing',
      autoBT: true,
      autoTimer: 0,
      autoCycle: -1,
      nextAutoDelay: 4.5,
      stateTimer: 0,
      pendingAdapt: false,
      pendingSlash: false,
      pendingSlam: false,
      comboStep: 0,
      comboQueued: false,
      hitFired: false,
      isMoving: false,
      isRunning: false,
    };

    const behaviorTree = createBehaviorTree({
      onAdaptStart: () => {
        wheelTargetAngle += Math.PI / 4; // Exact 45° (1/8 turn)
        adaptRingLife = 1.0;
        handleFlare = 1.0;
        cameraShake = Math.max(cameraShake, 0.14);
        setAdaptCount((c) => (c % 8) + 1);
        audio.playAdaptChime();
      },
      onSlashImpact: (step) => {
        lungeVel = step === 3 ? 6.2 : 4.2;
        cameraShake = Math.max(cameraShake, step === 3 ? 0.2 : 0.12);
        torsoRig.swordRig.slashMat.opacity = 0.92;
        torsoRig.swordRig.slashArc.position.set(rig.position.x, 1.92, rig.position.z);
        const rx = step === 1 ? Math.PI * 0.34 : step === 2 ? Math.PI * 0.3 : Math.PI * 0.46;
        const rz = step === 1 ? -0.35 : step === 2 ? 0.45 : 0;
        torsoRig.swordRig.slashArc.rotation.set(rx, rig.rotation.y, rz);
        audio.playSlash(step === 1 ? 1.0 : step === 2 ? 1.18 : 0.85);
      },
      onSlamImpact: () => {
        lungeVel = 3.2;
        cameraShake = Math.max(cameraShake, 0.32);
        env.slamRing.position.set(
          rig.position.x + Math.sin(rig.rotation.y) * 0.65,
          0.025,
          rig.position.z + Math.cos(rig.rotation.y) * 0.65
        );
        slamRingLife = 1.0;
        audio.playSlam();
      },
    });

    // === DAMPED ORBIT CONTROLS + SMOOTH CAMERA PRESETS ===
    const orbit = {
      isDragging: false,
      prevX: 0,
      prevY: 0,
      pinchDist: 0,
      targetYaw: 0.38,
      targetPitch: 0.1,
      targetDist: 5.9,
      yaw: 0.38,
      pitch: 0.1,
      dist: 5.9,
      targetCenter: new THREE.Vector3(...CAMERA_PRESETS.hero.target),
      curCenter: new THREE.Vector3(...CAMERA_PRESETS.hero.target),
      lerpingPreset: false,
    };

    const syncOrbitFromPreset = (presetId) => {
      const p = CAMERA_PRESETS[presetId] || CAMERA_PRESETS.hero;
      const dx = p.pos[0] - p.target[0];
      const dy = p.pos[1] - p.target[1];
      const dz = p.pos[2] - p.target[2];
      orbit.targetDist = Math.hypot(dx, dy, dz);
      orbit.targetYaw = Math.atan2(dx, dz);
      orbit.targetPitch = Math.asin(THREE.MathUtils.clamp(dy / orbit.targetDist, -0.2, 1.3));
      orbit.targetCenter.set(
        rig.position.x + p.target[0],
        p.target[1],
        rig.position.z + p.target[2]
      );
      orbit.lerpingPreset = true;
      setActivePreset(presetId);
    };
    syncOrbitFromPreset('hero');

    controlsRef.current.triggerAdapt = () => {
      audio.ensure();
      bb.pendingAdapt = true;
    };
    controlsRef.current.triggerSlash = () => {
      audio.ensure();
      bb.pendingSlash = true;
    };
    controlsRef.current.triggerSlam = () => {
      audio.ensure();
      bb.pendingSlam = true;
    };
    controlsRef.current.triggerSeverance = () => {
      audio.ensure();
      if (summonRitual.isActive()) {
        summonRitual.skip(env, camera, rig, wheelRig, () => {
          setAdaptMax(11);
          setAdaptCount(11);
        });
      }
      if (wheelSeverance.isActive()) return;
      bb.state = 'idle';
      bb.stateTimer = 0;
      wheelSeverance.start(rig);
    };
    controlsRef.current.selectPreset = (id) => syncOrbitFromPreset(id);
    controlsRef.current.resetAll = () => {
      rig.position.set(0, 0, 0);
      rig.rotation.y = 0;
      lungeVel = 0;
      bb.state = 'idle';
      bb.stateTimer = 0;
      bb.autoTimer = 0;
      syncOrbitFromPreset('hero');
    };

    const keys = {};
    const dom = renderer.domElement;

    const onPointerDown = (e) => {
      audio.ensure();
      if (summonRitual.isActive()) {
        summonRitual.skip(env, camera, rig, wheelRig, () => {
          setAdaptMax(11);
          setAdaptCount(11);
          handleFlare = 1.0;
        });
        return;
      }
      if (e.isPrimary) {
        orbit.isDragging = true;
        orbit.prevX = e.clientX;
        orbit.prevY = e.clientY;
        orbit.lerpingPreset = false;
      }
    };
    const onPointerMove = (e) => {
      if (!orbit.isDragging) return;
      const dx = e.clientX - orbit.prevX;
      const dy = e.clientY - orbit.prevY;
      orbit.prevX = e.clientX;
      orbit.prevY = e.clientY;
      orbit.targetYaw -= dx * 0.0075;
      // Clamp maxPolarAngle slightly below PI/2 so camera never clips under y = 0 floor!
      orbit.targetPitch = THREE.MathUtils.clamp(orbit.targetPitch + dy * 0.006, 0.035, 1.32);
    };
    const onPointerUp = () => {
      orbit.isDragging = false;
    };
    const onWheel = (e) => {
      orbit.lerpingPreset = false;
      orbit.targetDist = THREE.MathUtils.clamp(orbit.targetDist + e.deltaY * 0.0045, 1.65, 11.5);
    };
    const onTouchMove = (e) => {
      if (e.touches.length === 2) {
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        if (orbit.pinchDist > 0) {
          orbit.targetDist = THREE.MathUtils.clamp(orbit.targetDist - (d - orbit.pinchDist) * 0.015, 1.65, 11.5);
        }
        orbit.pinchDist = d;
      }
    };
    const onTouchEnd = () => {
      orbit.pinchDist = 0;
    };
    const onKeyDown = (e) => {
      const code = e.code.toLowerCase();
      keys[code] = true;
      if (code === 'escape') {
        if (summonRitual.isActive()) {
          summonRitual.skip(env, camera, rig, wheelRig, () => {
            setAdaptMax(11);
            setAdaptCount(11);
            handleFlare = 1.0;
          });
          return;
        }
        if (wheelSeverance.isActive()) {
          wheelSeverance.cancel(env, setSeveranceUi, () => {
            bb.state = 'idle';
            bb.stateTimer = 0;
          });
          return;
        }
      }
      if (code === 'space') {
        e.preventDefault();
        if (!e.repeat && !wheelSeverance.isActive()) controlsRef.current.triggerSlash();
      } else if (code === 'keyf') {
        if (!e.repeat && !wheelSeverance.isActive()) controlsRef.current.triggerAdapt();
      } else if (code === 'keyl') {
        if (!e.repeat) controlsRef.current.triggerSeverance();
      } else if (code === 'keye') {
        if (!e.repeat && !wheelSeverance.isActive()) controlsRef.current.triggerSlam();
      }
    };
    const onKeyUp = (e) => {
      keys[e.code.toLowerCase()] = false;
    };
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.resize(w, h);
    };

    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: true });
    dom.addEventListener('touchmove', onTouchMove, { passive: true });
    dom.addEventListener('touchend', onTouchEnd);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    const moveVel = new THREE.Vector3();
    const camFwd = new THREE.Vector3();
    const camRight = new THREE.Vector3();
    const tmpR = new THREE.Vector3();
    const tmpL = new THREE.Vector3();
    let frameId = 0;
    let lastMode = controlsRef.current.renderMode;
    let lastNode = bb.activeNode;

    // Auto-play the 3-beat Shibuya summoning ritual once on load
    summonRitual.start(camera);

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const st = controlsRef.current;

      audio.enabled = st.soundOn;
      bb.autoBT = st.autoBT;

      // Update 3-Beat Shibuya Summoning Ritual (respects ~65ms hitstop)
      const inHitstop = summonRitual.update(
        dt,
        t,
        env,
        camera,
        rig,
        wheelRig,
        () => {
          setAdaptMax(11);
          setAdaptCount(11);
          handleFlare = 1.0;
          adaptRingLife = 1.0;
          wheelTargetAngle += Math.PI / 4;
        },
        (shakeAmt) => {
          cameraShake = Math.max(cameraShake, shakeAmt);
        },
        () => {
          bb.state = 'idle';
          bb.stateTimer = 0;
        }
      );
      if (inHitstop) {
        composer.render(scene, camera);
        return;
      }

      // Update unique Wheel of Severance [L] Ultimate Attack
      const sevOut = wheelSeverance.update(dt, t, env, camera, rig, wheelRig, {
        onWheelClick: () => {
          wheelTargetAngle += Math.PI / 4;
          handleFlare = 1.15;
          adaptRingLife = 1.0;
          setAdaptCount((c) => c + 1);
          setAdaptMax((m) => Math.max(m, 8));
        },
        onShake: (amt) => {
          cameraShake = Math.max(cameraShake, amt);
        },
        onClimax: () => {
          wheelTargetAngle += Math.PI;
          handleFlare = 1.5;
          adaptRingLife = 1.0;
          env.slamRing.position.set(rig.position.x, 0.04, rig.position.z);
          slamRingLife = 1.0;
        },
        onUi: (uiState) => setSeveranceUi(uiState),
        onDone: () => {
          bb.state = 'idle';
          bb.stateTimer = 0;
          syncOrbitFromPreset('hero');
        },
      });
      if (sevOut.inHitstop) {
        composer.render(scene, camera);
        return;
      }

      // Toggle Cinematic PBR vs Anime Cel-Shaded + inverted-hull ink outlines
      if (st.renderMode !== lastMode) {
        lastMode = st.renderMode;
        const isToon = lastMode === 'toon';
        rig.traverse((obj) => {
          if (obj.isMesh && obj.userData.pbrMat && obj.userData.toonMat) {
            obj.material = isToon ? obj.userData.toonMat : obj.userData.pbrMat;
          }
        });
        outlines.forEach((ol) => {
          ol.visible = isToon;
        });
        composer.setModeGrade(isToon);
      }

      // Camera-relative Locomotion Input (full WASD + Arrow keys!)
      let inF = 0;
      let inR = 0;
      if (keys.keyw || keys.arrowup) inF += 1;
      if (keys.keys || keys.arrowdown) inF -= 1;
      if (keys.keya || keys.arrowleft) inR -= 1;
      if (keys.keyd || keys.arrowright) inR += 1;
      bb.isMoving =
        (inF !== 0 || inR !== 0) &&
        !wheelSeverance.isActive() &&
        bb.state !== 'adapt' &&
        bb.state !== 'slash' &&
        bb.state !== 'slam';
      bb.isRunning = bb.isMoving && Boolean(keys.shiftleft || keys.shiftright);

      // Tick Behavior Tree
      behaviorTree.tick(bb, dt);
      if (bb.activeNode !== lastNode) {
        lastNode = bb.activeNode;
        setBtNode(lastNode);
      }

      // Move rig smoothly when walking/running
      let desiredX = 0;
      let desiredZ = 0;
      if (bb.isMoving) {
        camera.getWorldDirection(camFwd);
        camFwd.y = 0;
        if (camFwd.lengthSq() > 1e-5) camFwd.normalize();
        camRight.crossVectors(camFwd, THREE.Object3D.DEFAULT_UP).normalize();
        const len = Math.hypot(inF, inR) || 1;
        const speed = bb.isRunning ? 3.8 : 1.9;
        desiredX = ((camFwd.x * inF + camRight.x * inR) / len) * speed;
        desiredZ = ((camFwd.z * inF + camRight.z * inR) / len) * speed;
      }
      moveVel.x = THREE.MathUtils.lerp(moveVel.x, desiredX, Math.min(1, dt * 8));
      moveVel.z = THREE.MathUtils.lerp(moveVel.z, desiredZ, Math.min(1, dt * 8));

      if (Math.hypot(moveVel.x, moveVel.z) > 0.02) {
        rig.position.x += moveVel.x * dt;
        rig.position.z += moveVel.z * dt;
        const targetYaw = Math.atan2(moveVel.x, moveVel.z);
        let diff = targetYaw - rig.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        rig.rotation.y += diff * Math.min(1, dt * 9);
      }
      if (Math.abs(lungeVel) > 0.01) {
        rig.position.x += Math.sin(rig.rotation.y) * lungeVel * dt;
        rig.position.z += Math.cos(rig.rotation.y) * lungeVel * dt;
        lungeVel *= Math.pow(0.05, dt);
      }
      // Keep inside Shibuya arena radius
      const d = Math.hypot(rig.position.x, rig.position.z);
      if (d > 4.2) {
        rig.position.x *= 4.2 / d;
        rig.position.z *= 4.2 / d;
      }

      env.contactShadow.position.x = rig.position.x;
      env.contactShadow.position.z = rig.position.z;

      // === SKELETAL MOTION POSE TARGETS ===
      const breath = Math.sin(t * 1.85);
      // Slight battle-ready contrapposto stance by default
      let pelvisRotY = -0.14;
      let spineX = 0.04 + breath * 0.022;
      let spineY = 0.14;
      let spineZ = 0.0;
      let headX = 0.03 - breath * 0.015;
      let headY = -0.02;

      let hipRX = -0.16;
      let hipRZ = -0.08;
      let kneeRX = 0.18;
      let ankRX = -0.02;

      let hipLX = 0.08;
      let hipLZ = 0.09;
      let kneeLX = 0.1;
      let ankLX = -0.18;

      let armRX = -0.08 + breath * 0.03;
      let armRY = 0.0;
      let armRZ = -0.22 - breath * 0.025;
      let elbRX = -0.34;

      let armLX = -0.26 + breath * 0.03;
      let armLY = -0.12;
      let armLZ = 0.28 + breath * 0.025;
      let elbLX = -0.68;

      let lerpSpeed = 0.11;
      let airLift = 0;

      if (bb.state === 'scan') {
        const s = Math.sin(bb.stateTimer * 1.6);
        headY = s * 0.42;
        spineY = 0.1 + s * 0.16;
        armLX = -0.36;
        elbLX = -0.82;
      } else if (bb.state === 'guard') {
        pelvisRotY = -0.22;
        spineX = 0.12;
        spineY = 0.24;
        armRX = -0.58;
        armRZ = -0.12;
        elbRX = -0.48;
        armLX = -0.48;
        armLZ = 0.34;
        elbLX = -0.92;
      } else if (bb.state === 'walk' || bb.state === 'run') {
        const isRun = bb.state === 'run';
        walkPhase += dt * (isRun ? 9.0 : 4.8);
        const s = Math.sin(walkPhase);
        pelvisRotY = s * (isRun ? 0.12 : 0.06);
        spineX = isRun ? 0.22 : 0.09;
        spineY = -s * (isRun ? 0.16 : 0.08);
        hipRX = s * (isRun ? 0.56 : 0.32);
        hipLX = -s * (isRun ? 0.56 : 0.32);
        kneeRX = 0.2 + Math.max(0, -s) * (isRun ? 0.52 : 0.26);
        kneeLX = 0.2 + Math.max(0, s) * (isRun ? 0.52 : 0.26);
        ankRX = -0.12;
        ankLX = -0.12;
        armRX = -s * (isRun ? 0.45 : 0.2);
        armLX = s * (isRun ? 0.58 : 0.28);
        elbRX = -0.48;
        elbLX = -0.62;
      } else if (bb.state === 'adapt') {
        const swell = Math.sin(Math.min(1, bb.stateTimer / 0.9) * Math.PI);
        spineX = -0.06 * swell;
        headX = -0.12 * swell;
        armRZ = -0.22 - 0.18 * swell;
        armLZ = 0.28 + 0.18 * swell;
      } else if (bb.state === 'slash') {
        lerpSpeed = 0.26;
        if (bb.stateTimer < 0.2) {
          spineY = 0.48;
          armRX = -1.45;
          armRZ = 0.42;
          elbRX = -0.58;
        } else if (bb.stateTimer < 0.42) {
          spineX = 0.22;
          spineY = -0.58;
          armRX = -0.42;
          armRZ = -0.65;
          elbRX = -0.18;
        }
      } else if (bb.state === 'slam') {
        lerpSpeed = 0.24;
        if (bb.stateTimer < 0.38) {
          const u = bb.stateTimer / 0.38;
          airLift = Math.sin(u * Math.PI) * 0.28;
          spineX = -0.22 * u;
          armRX = -2.2;
          armLX = -2.1;
          elbRX = -0.35;
          elbLX = -0.35;
        } else if (bb.stateTimer < 0.64) {
          spineX = 0.42;
          armRX = -0.78;
          armLX = -0.72;
          hipRX = -0.38;
          hipLX = -0.28;
          kneeRX = 0.52;
          kneeLX = 0.46;
        }
      }

      // Bespoke anime pose overrides during Wheel of Severance [L]
      if (sevOut.pose) {
        lerpSpeed = 0.22;
        if (sevOut.pose === 'freeze') {
          spineX = -0.14;
          headX = -0.18;
          armRX = -1.65;
          armRZ = -0.32;
          elbRX = -0.45;
          armLX = -0.42;
          armLZ = 0.34;
          airLift = 0.08;
        } else if (sevOut.pose === 'adaptHalo') {
          spineX = -0.2;
          headX = -0.22;
          armRX = -1.2;
          armRZ = -0.68;
          armLX = -1.05;
          armLZ = 0.68;
          airLift = 0.42;
        } else if (sevOut.pose === 'iaijutsu') {
          spineX = 0.32;
          spineY = 0.52;
          headX = -0.14;
          headY = -0.45;
          armRX = -0.25;
          armRZ = 0.38;
          elbRX = -1.1;
          armLX = -0.68;
          armLZ = 0.28;
          hipRX = -0.32;
          hipLX = 0.22;
          kneeRX = 0.55;
          kneeLX = 0.42;
          airLift = 0;
        } else if (sevOut.pose === 'dashDraw') {
          spineX = 0.38;
          spineY = 0.68;
          armRX = -1.42;
          armRZ = 0.62;
          elbRX = -0.35;
          airLift = 0.14;
        } else if (sevOut.pose === 'slashPeak') {
          lerpSpeed = 0.45;
          spineX = 0.26;
          spineY = -0.72;
          armRX = -0.48;
          armRZ = -0.92;
          elbRX = -0.12;
          armLX = -0.28;
          armLZ = 0.72;
          airLift = 0.22;
        } else if (sevOut.pose === 'resolve') {
          lerpSpeed = 0.14;
          spineX = 0.02;
          spineY = -0.18;
          armRX = -0.18;
          armRZ = -0.34;
          elbRX = -0.28;
          airLift = 0;
        }
      }

      const lp = (cur, tgt) => THREE.MathUtils.lerp(cur, tgt, lerpSpeed);
      hakamaRig.group.rotation.y = lp(hakamaRig.group.rotation.y, pelvisRotY);
      spinePivot.rotation.set(
        lp(spinePivot.rotation.x, spineX),
        lp(spinePivot.rotation.y, spineY),
        lp(spinePivot.rotation.z, spineZ)
      );
      headRig.group.rotation.x = lp(headRig.group.rotation.x, headX);
      headRig.group.rotation.y = lp(headRig.group.rotation.y, headY);

      // Dynamic living & combat animation on all 4 eye-wings
      const wingBreath = Math.sin(t * 2.1) * 0.022;
      let wingUpperZ = wingBreath;
      let wingUpperY = 0;
      let wingUpperX = 0;
      let wingLowerZ = wingBreath * 0.7;
      let wingLowerY = wingBreath * 0.5;
      let wingLerp = 0.12;

      if (bb.state === 'walk' || bb.state === 'run') {
        const isRun = bb.state === 'run';
        const strideWave = Math.sin(walkPhase);
        const bounceWave = Math.abs(Math.cos(walkPhase));
        wingLerp = isRun ? 0.2 : 0.14;
        wingUpperZ = (isRun ? 0.12 : 0.05) + bounceWave * (isRun ? 0.14 : 0.06);
        wingUpperY = (isRun ? 0.26 : 0.11) + strideWave * (isRun ? 0.1 : 0.05);
        wingUpperX = isRun ? -0.16 : -0.05;
        wingLowerZ = wingUpperZ * 0.78;
        wingLowerY = wingUpperY * 0.85;
      } else if (bb.state === 'adapt') {
        const flare = Math.sin(Math.min(1, bb.stateTimer / 0.9) * Math.PI);
        wingLerp = 0.22;
        wingUpperZ = 0.28 * flare;
        wingUpperY = -0.18 * flare;
        wingUpperX = 0.12 * flare;
        wingLowerZ = 0.2 * flare;
        wingLowerY = -0.14 * flare;
      } else if (bb.state === 'slash') {
        wingLerp = 0.28;
        if (bb.stateTimer < 0.2) {
          // Fierce pin-back during slash windup
          wingUpperZ = -0.1;
          wingUpperY = 0.34;
          wingUpperX = -0.12;
          wingLowerZ = -0.06;
          wingLowerY = 0.28;
        } else {
          // Whip wide outward on strike follow-through
          wingUpperZ = 0.24;
          wingUpperY = -0.12;
          wingUpperX = 0.08;
          wingLowerZ = 0.18;
          wingLowerY = -0.08;
        }
      } else if (bb.state === 'slam') {
        wingLerp = 0.24;
        if (bb.stateTimer < 0.38) {
          const u = bb.stateTimer / 0.38;
          wingUpperZ = 0.32 * u;
          wingUpperY = -0.14 * u;
          wingUpperX = 0.14 * u;
          wingLowerZ = 0.22 * u;
          wingLowerY = -0.1 * u;
        } else if (bb.stateTimer < 0.64) {
          wingUpperZ = -0.16;
          wingUpperY = 0.28;
          wingUpperX = -0.18;
          wingLowerZ = -0.12;
          wingLowerY = 0.22;
        }
      } else if (bb.state === 'guard') {
        wingUpperZ = 0.09 + wingBreath;
        wingUpperY = -0.06;
        wingLowerZ = 0.06 + wingBreath * 0.6;
        wingLowerY = -0.04;
      }

      if (sevOut.pose) {
        wingLerp = 0.24;
        if (sevOut.pose === 'freeze' || sevOut.pose === 'adaptHalo') {
          wingUpperZ = 0.36;
          wingUpperY = -0.22;
          wingUpperX = 0.14;
          wingLowerZ = 0.28;
          wingLowerY = -0.16;
        } else if (sevOut.pose === 'iaijutsu' || sevOut.pose === 'dashDraw') {
          wingUpperZ = -0.12;
          wingUpperY = 0.38;
          wingUpperX = -0.14;
          wingLowerZ = -0.08;
          wingLowerY = 0.3;
        } else if (sevOut.pose === 'slashPeak') {
          wingUpperZ = 0.42;
          wingUpperY = -0.26;
          wingUpperX = 0.18;
          wingLowerZ = 0.34;
          wingLowerY = -0.2;
        }
      }

      const wLp = (cur, tgt) => THREE.MathUtils.lerp(cur, tgt, wingLerp);
      headRig.wings.upperR.rotation.set(
        wLp(headRig.wings.upperR.rotation.x, wingUpperX),
        wLp(headRig.wings.upperR.rotation.y, -wingUpperY),
        wLp(headRig.wings.upperR.rotation.z, -wingUpperZ)
      );
      headRig.wings.upperL.rotation.set(
        wLp(headRig.wings.upperL.rotation.x, wingUpperX),
        wLp(headRig.wings.upperL.rotation.y, wingUpperY),
        wLp(headRig.wings.upperL.rotation.z, wingUpperZ)
      );
      headRig.wings.lowerR.rotation.set(
        wLp(headRig.wings.lowerR.rotation.x, wingUpperX * 0.7),
        wLp(headRig.wings.lowerR.rotation.y, -wingLowerY),
        wLp(headRig.wings.lowerR.rotation.z, -wingLowerZ)
      );
      headRig.wings.lowerL.rotation.set(
        wLp(headRig.wings.lowerL.rotation.x, wingUpperX * 0.7),
        wLp(headRig.wings.lowerL.rotation.y, wingLowerY),
        wLp(headRig.wings.lowerL.rotation.z, wingLowerZ)
      );

      hakamaRig.legs.right.hip.rotation.x = lp(hakamaRig.legs.right.hip.rotation.x, hipRX);
      hakamaRig.legs.right.hip.rotation.z = lp(hakamaRig.legs.right.hip.rotation.z, hipRZ);
      hakamaRig.legs.right.knee.rotation.x = lp(hakamaRig.legs.right.knee.rotation.x, kneeRX);
      hakamaRig.legs.right.ankle.rotation.x = lp(hakamaRig.legs.right.ankle.rotation.x, ankRX);

      hakamaRig.legs.left.hip.rotation.x = lp(hakamaRig.legs.left.hip.rotation.x, hipLX);
      hakamaRig.legs.left.hip.rotation.z = lp(hakamaRig.legs.left.hip.rotation.z, hipLZ);
      hakamaRig.legs.left.knee.rotation.x = lp(hakamaRig.legs.left.knee.rotation.x, kneeLX);
      hakamaRig.legs.left.ankle.rotation.x = lp(hakamaRig.legs.left.ankle.rotation.x, ankLX);

      torsoRig.arms.right.shoulder.rotation.set(
        lp(torsoRig.arms.right.shoulder.rotation.x, armRX),
        lp(torsoRig.arms.right.shoulder.rotation.y, armRY),
        lp(torsoRig.arms.right.shoulder.rotation.z, armRZ)
      );
      torsoRig.arms.right.elbow.rotation.x = lp(torsoRig.arms.right.elbow.rotation.x, elbRX);

      torsoRig.arms.left.shoulder.rotation.set(
        lp(torsoRig.arms.left.shoulder.rotation.x, armLX),
        lp(torsoRig.arms.left.shoulder.rotation.y, armLY),
        lp(torsoRig.arms.left.shoulder.rotation.z, armLZ)
      );
      torsoRig.arms.left.elbow.rotation.x = lp(torsoRig.arms.left.elbow.rotation.x, elbLX);

      // EXACT DYNAMIC GROUND-SNAP LOCK (Zero floating, zero sinking into y = 0!)
      rig.updateMatrixWorld(true);
      hakamaRig.legs.right.soleAnchor.getWorldPosition(tmpR);
      hakamaRig.legs.left.soleAnchor.getWorldPosition(tmpL);
      const lowestFootY = Math.min(tmpR.y, tmpL.y);
      hakamaRig.group.position.y -= lowestFootY;
      hakamaRig.group.position.y += airLift;

      // Flowing white waist sash wind sway
      hakamaRig.sashes.forEach((s, i) => {
        s.rotation.x = -0.06 + Math.sin(t * 2.2 + i * 1.1) * 0.08 + Math.abs(moveVel.length()) * 0.08;
        s.rotation.z = Math.sin(t * 1.6 + i * 0.9) * 0.055;
      });

      // === DHARMA WHEEL SPRING/OVERSHOOT SPIN & HOVER BOB ===
      const stiffness = 62.0;
      const damping = 9.2;
      const accel = (wheelTargetAngle - wheelAngle) * stiffness - wheelVel * damping;
      wheelVel += accel * dt;
      wheelAngle += wheelVel * dt;
      wheelRig.spin.rotation.z = wheelAngle;
      wheelRig.group.position.y = ANCHORS.WHEEL_Y - ANCHORS.PELVIS_Y - 0.1 + Math.sin(t * 1.7) * 0.045;

      // Expanding adapt shockwave ring + gold handle emissive flare
      if (adaptRingLife > 0) {
        adaptRingLife = Math.max(0, adaptRingLife - dt * 1.35);
        const s = 1.0 + (1 - adaptRingLife) * 2.4;
        wheelRig.adaptRing.scale.set(s, s, 1);
        wheelRig.adaptRingMat.opacity = Math.pow(adaptRingLife, 1.3) * 0.85;
      } else {
        wheelRig.adaptRingMat.opacity = 0;
      }
      if (handleFlare > 0) {
        handleFlare = Math.max(0, handleFlare - dt * 1.7);
      }
      const flareGlow = handleFlare * 2.2;
      mats.goldHandle.emissiveIntensity = flareGlow;
      toonMats.goldHandle.emissiveIntensity = flareGlow;

      // Ground slam expanding ring
      if (slamRingLife > 0) {
        slamRingLife = Math.max(0, slamRingLife - dt * 1.45);
        const s = 1.0 + (1 - slamRingLife) * 8.5;
        env.slamRing.scale.set(s, s, 1);
        env.slamRingMat.opacity = slamRingLife * 0.8;
      } else {
        env.slamRingMat.opacity = 0;
      }

      // Pulsing positive-energy glow on Sword of Extermination edge
      mats.bladeGlow.emissiveIntensity = 1.55 + Math.sin(t * 3.8) * 0.25 + (bb.state === 'slash' ? 0.85 : 0);
      torsoRig.swordRig.slashMat.opacity = Math.max(0, torsoRig.swordRig.slashMat.opacity - dt * 4.2);

      // Floating Shibuya sparkles
      env.updateSparkles(t, rig.position);

      // Skip default orbit camera override while Wheel of Severance choreographs camera
      if (!wheelSeverance.isActive()) {
        const followRate = orbit.lerpingPreset ? 0.08 : 0.1;
        if (!orbit.lerpingPreset) {
          orbit.targetCenter.x = THREE.MathUtils.lerp(orbit.targetCenter.x, rig.position.x, 0.08);
          orbit.targetCenter.z = THREE.MathUtils.lerp(orbit.targetCenter.z, rig.position.z, 0.08);
        }
        orbit.yaw = THREE.MathUtils.lerp(orbit.yaw, orbit.targetYaw, followRate);
        orbit.pitch = THREE.MathUtils.lerp(orbit.pitch, orbit.targetPitch, followRate);
        orbit.dist = THREE.MathUtils.lerp(orbit.dist, orbit.targetDist, followRate);
        orbit.curCenter.lerp(orbit.targetCenter, followRate);

        let shX = 0;
        let shY = 0;
        if (cameraShake > 0.002) {
          shX = (Math.random() - 0.5) * cameraShake;
          shY = (Math.random() - 0.5) * cameraShake;
          cameraShake *= 0.84;
        }
        camera.position.set(
          orbit.curCenter.x + Math.sin(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist + shX,
          Math.max(0.18, orbit.curCenter.y + Math.sin(orbit.pitch) * orbit.dist + shY),
          orbit.curCenter.z + Math.cos(orbit.yaw) * Math.cos(orbit.pitch) * orbit.dist
        );
        camera.lookAt(orbit.curCenter);
      } else if (cameraShake > 0.002) {
        camera.position.x += (Math.random() - 0.5) * cameraShake;
        camera.position.y += (Math.random() - 0.5) * cameraShake;
        cameraShake *= 0.84;
      }

      // Selective Bloom + ACES + Vignette post-processing render
      composer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(frameId);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('touchmove', onTouchMove);
      dom.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);

      // Clean up all procedural geometries, materials, textures, composer & audio
      rig.traverse((obj) => {
        if (obj.isMesh && obj.geometry) obj.geometry.dispose();
        if (obj.userData && obj.userData.isOutline && obj.material) obj.material.dispose();
      });
      torsoRig.swordRig.slashArc.geometry.dispose();
      torsoRig.swordRig.slashMat.dispose();
      baseOutlineMat.dispose();
      Object.values(mats).forEach((m) => m.dispose());
      Object.values(toonMats).forEach((m) => m.dispose());
      textures.dispose();
      env.dispose();
      summonRitual.dispose();
      wheelSeverance.dispose();
      composer.dispose();
      audio.dispose();

      if (dom.parentNode) dom.parentNode.removeChild(dom);
      renderer.dispose();
    };
  }, []);

  return (
    <div className="relative w-full h-screen overflow-hidden select-none bg-[#f4f6f9] text-stone-100">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing touch-none" />
      <HudOverlay
        adaptCount={adaptCount}
        adaptMax={adaptMax}
        btNode={btNode}
        renderMode={renderMode}
        setRenderMode={setRenderMode}
        autoBT={autoBT}
        setAutoBT={setAutoBT}
        activePreset={activePreset}
        onSelectPreset={(id) => controlsRef.current.selectPreset(id)}
        soundOn={soundOn}
        setSoundOn={setSoundOn}
        onAdapt={() => controlsRef.current.triggerAdapt()}
        onSlash={() => controlsRef.current.triggerSlash()}
        onSlam={() => controlsRef.current.triggerSlam()}
        onSeverance={() => controlsRef.current.triggerSeverance()}
        severanceUi={severanceUi}
        onReset={() => controlsRef.current.resetAll()}
      />
    </div>
  );
}