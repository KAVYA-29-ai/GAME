import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/**
 * Converts a grayscale height canvas into a tangent-space normal map.
 */
function heightToNormalMap(heightCanvas: HTMLCanvasElement, strength = 2.0): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = w;
  normalCanvas.height = h;
  const nCtx = normalCanvas.getContext('2d')!;
  const dstImg = nCtx.createImageData(w, h);
  const dst = dstImg.data;

  const sample = (x: number, y: number) => {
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
  const tex = new THREE.CanvasTexture(normalCanvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Generates a bright underwater + warm sunlight studio PMREM environment map
 * so metallic gold reflects rich warm gold while living water catches crisp cyan speculars.
 */
function createUnderwaterEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x1f6e92);

  const domeGeo = new THREE.SphereGeometry(24, 32, 20);
  const domeMat = new THREE.MeshBasicMaterial({ color: 0x3da8cf, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const sunTop = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.MeshBasicMaterial({ color: 0xfff3cb })
  );
  sunTop.position.set(0, 14, 0);
  sunTop.rotation.x = Math.PI / 2;
  envScene.add(sunTop);

  const keyBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 10),
    new THREE.MeshBasicMaterial({ color: 0xffe4a8 })
  );
  keyBounce.position.set(11, 5, 9);
  keyBounce.lookAt(0, 0, 0);
  envScene.add(keyBounce);

  const aquaRim = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 12),
    new THREE.MeshBasicMaterial({ color: 0xaef6ff })
  );
  aquaRim.position.set(-12, 6, -8);
  aquaRim.lookAt(0, 0, 0);
  envScene.add(aquaRim);

  const deepBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshBasicMaterial({ color: 0x0a2e44 })
  );
  deepBounce.position.set(0, -10, 0);
  deepBounce.rotation.x = -Math.PI / 2;
  envScene.add(deepBounce);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

/**
 * High-res procedural overlapping aqua-pearl scales PBR set (for sea snakes).
 */
function createLivingWaterScaleMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  const emissive = document.createElement('canvas');
  [albedo, bump, rough, emissive].forEach((c) => {
    c.width = c.height = size;
  });
  const aCtx = albedo.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;
  const rCtx = rough.getContext('2d')!;
  const eCtx = emissive.getContext('2d')!;

  aCtx.fillStyle = '#094f68';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#2c2c2c';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#707070';
  rCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#031d29';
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
      const vShift = (Math.random() - 0.5) * 18;

      const drawScale = (ctx: CanvasRenderingContext2D, sx: number, sy: number) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy - ch * sy);
        ctx.quadraticCurveTo(cx + cw * sx * 1.05, cy - ch * sy * 0.1, cx, cy + ch * sy * 1.08);
        ctx.quadraticCurveTo(cx - cw * sx * 1.05, cy - ch * sy * 0.1, cx, cy - ch * sy);
        ctx.closePath();
      };

      const g = aCtx.createRadialGradient(cx, cy - ch * 0.18, 2, cx, cy, cw * 0.68);
      g.addColorStop(0.0, '#d9fcff');
      g.addColorStop(
        0.52,
        `rgb(${Math.max(10, Math.round(36 + vShift))}, ${Math.min(255, Math.round(202 + vShift))}, ${Math.min(255, Math.round(226 + vShift))})`
      );
      g.addColorStop(0.88, '#0c7592');
      g.addColorStop(1.0, '#053a50');
      aCtx.fillStyle = g;
      drawScale(aCtx, 0.52, 0.56);
      aCtx.fill();

      aCtx.strokeStyle = 'rgba(155, 245, 255, 0.5)';
      aCtx.lineWidth = 1.5;
      aCtx.stroke();

      const bg = bCtx.createRadialGradient(cx, cy - ch * 0.12, 2, cx, cy, cw * 0.58);
      bg.addColorStop(0.0, '#f5f5f5');
      bg.addColorStop(0.6, '#b4b4b4');
      bg.addColorStop(0.92, '#424242');
      bg.addColorStop(1.0, '#1e1e1e');
      bCtx.fillStyle = bg;
      drawScale(bCtx, 0.49, 0.53);
      bCtx.fill();

      const rv = 36 + Math.floor(Math.random() * 28);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      drawScale(rCtx, 0.45, 0.49);
      rCtx.fill();

      const eg = eCtx.createRadialGradient(cx, cy, 2, cx, cy, cw * 0.56);
      eg.addColorStop(0.0, 'rgba(32, 148, 178, 0.55)');
      eg.addColorStop(0.82, 'rgba(12, 72, 92, 0.35)');
      eg.addColorStop(1.0, 'rgba(92, 232, 255, 0.45)');
      eCtx.fillStyle = eg;
      drawScale(eCtx, 0.46, 0.5);
      eCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(albedo);
  const normalMap = heightToNormalMap(bump, 2.3);
  const roughnessMap = new THREE.CanvasTexture(rough);
  const emissiveMap = new THREE.CanvasTexture(emissive);
  map.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  [map, normalMap, roughnessMap, emissiveMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 1.5);
    t.anisotropy = anisotropy;
  });
  return { map, normalMap, roughnessMap, emissiveMap };
}

/**
 * Procedural foam texture (albedo + normal) for crests, splashes & trails.
 */
function createFoamMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  [albedo, bump].forEach((c) => {
    c.width = c.height = size;
  });
  const aCtx = albedo.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;

  aCtx.fillStyle = '#0e5874';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#404040';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 480; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 4 + Math.random() * 24;
    aCtx.strokeStyle =
      Math.random() > 0.35 ? 'rgba(235, 255, 255, 0.52)' : 'rgba(110, 232, 255, 0.35)';
    aCtx.lineWidth = 1.5 + Math.random() * 3.0;
    aCtx.beginPath();
    aCtx.arc(x, y, r, 0, Math.PI * 2);
    aCtx.stroke();

    bCtx.fillStyle = 'rgba(225,225,225,0.28)';
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.65, 0, Math.PI * 2);
    bCtx.fill();
  }

  const map = new THREE.CanvasTexture(albedo);
  const normalMap = heightToNormalMap(bump, 1.8);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, normalMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
  });
  return { map, normalMap };
}

/**
 * Procedural scrolling water caustics map (for floor projection & subtle shark sheen).
 */
function createCausticsMaps(anisotropy = 8) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 16 + Math.random() * 48;
    const g = ctx.createRadialGradient(x, y, r * 0.55, x, y, r);
    g.addColorStop(0.0, 'rgba(0,0,0,0)');
    g.addColorStop(0.75, 'rgba(70, 235, 255, 0.28)');
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  const normalMap = heightToNormalMap(c, 1.2);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy;
  normalMap.anisotropy = anisotropy;
  return { map, normalMap };
}

/**
 * Subtle warm skin PBR maps (albedo + fine micro-pore normal).
 */
function createSkinMaps(anisotropy = 8) {
  const size = 256;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  [albedo, bump].forEach((c) => {
    c.width = c.height = size;
  });
  const aCtx = albedo.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;

  aCtx.fillStyle = '#e8b38c';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 900; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    aCtx.fillStyle =
      Math.random() > 0.5 ? 'rgba(255,222,196,0.08)' : 'rgba(182,118,82,0.07)';
    aCtx.fillRect(x, y, 2, 2);
    bCtx.fillStyle = Math.random() > 0.5 ? 'rgba(145,145,145,0.2)' : 'rgba(110,110,110,0.2)';
    bCtx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(albedo);
  const normalMap = heightToNormalMap(bump, 0.7);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  normalMap.anisotropy = anisotropy;
  return { map, normalMap };
}

/**
 * Shimmering turquoise silk bodice PBR maps.
 */
function createBodiceMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  [albedo, bump, rough].forEach((c) => {
    c.width = c.height = size;
  });
  const aCtx = albedo.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;
  const rCtx = rough.getContext('2d')!;

  const grad = aCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#96f0f5');
  grad.addColorStop(0.5, '#3dc5d6');
  grad.addColorStop(1.0, '#1e90a8');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#686868';
  rCtx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 28) {
    const fg = aCtx.createLinearGradient(x, 0, x + 28, 0);
    fg.addColorStop(0, 'rgba(255,255,255,0.18)');
    fg.addColorStop(0.5, 'rgba(0,48,68,0.14)');
    fg.addColorStop(1, 'rgba(255,255,255,0.18)');
    aCtx.fillStyle = fg;
    aCtx.fillRect(x, 0, 28, size);

    const bg = bCtx.createLinearGradient(x, 0, x + 28, 0);
    bg.addColorStop(0, '#c8c8c8');
    bg.addColorStop(0.5, '#4e4e4e');
    bg.addColorStop(1, '#c8c8c8');
    bCtx.fillStyle = bg;
    bCtx.fillRect(x, 0, 28, size);
  }

  for (let i = 0; i < 360; i++) {
    aCtx.fillStyle = 'rgba(235, 255, 255, 0.36)';
    aCtx.beginPath();
    aCtx.arc(Math.random() * size, Math.random() * size, 0.8 + Math.random() * 1.4, 0, Math.PI * 2);
    aCtx.fill();
  }

  const map = new THREE.CanvasTexture(albedo);
  const bumpMap = new THREE.CanvasTexture(bump);
  const roughnessMap = new THREE.CanvasTexture(rough);
  const normalMap = heightToNormalMap(bump, 1.3);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap, roughnessMap, normalMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
  });
  return { map, bumpMap, roughnessMap, normalMap };
}

/**
 * Turquoise skirt texture with gold wave swirls and Greek-key trim along bottom hem.
 */
function createSkirtMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  [albedo, bump, rough].forEach((c) => {
    c.width = c.height = size;
  });
  const aCtx = albedo.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;
  const rCtx = rough.getContext('2d')!;

  const grad = aCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#6ce2eb');
  grad.addColorStop(0.5, '#25adc2');
  grad.addColorStop(1.0, '#126b86');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#6c6c6c';
  rCtx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 24) {
    const fg = aCtx.createLinearGradient(x, 0, x + 24, 0);
    fg.addColorStop(0, 'rgba(255,255,255,0.14)');
    fg.addColorStop(0.5, 'rgba(0,40,60,0.15)');
    fg.addColorStop(1, 'rgba(255,255,255,0.14)');
    aCtx.fillStyle = fg;
    aCtx.fillRect(x, 0, 24, size);
  }

  aCtx.strokeStyle = '#f2cc64';
  aCtx.lineWidth = 7;
  aCtx.beginPath();
  for (let x = 0; x <= size; x += 64) {
    aCtx.moveTo(x, size - 102);
    aCtx.quadraticCurveTo(x + 22, size - 134, x + 42, size - 110);
    aCtx.arc(x + 40, size - 104, 11, -0.5, Math.PI * 1.1);
  }
  aCtx.stroke();

  aCtx.fillStyle = '#e5bd56';
  aCtx.fillRect(0, size - 80, size, 8);
  aCtx.fillRect(0, size - 16, size, 10);
  aCtx.strokeStyle = '#ffd978';
  aCtx.lineWidth = 6;
  for (let x = 0; x < size; x += 44) {
    aCtx.beginPath();
    aCtx.moveTo(x + 4, size - 24);
    aCtx.lineTo(x + 4, size - 58);
    aCtx.lineTo(x + 34, size - 58);
    aCtx.lineTo(x + 34, size - 34);
    aCtx.lineTo(x + 16, size - 34);
    aCtx.lineTo(x + 16, size - 46);
    aCtx.stroke();
  }

  const map = new THREE.CanvasTexture(albedo);
  const bumpMap = new THREE.CanvasTexture(bump);
  const roughnessMap = new THREE.CanvasTexture(rough);
  const normalMap = heightToNormalMap(bump, 1.3);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap, roughnessMap, normalMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 1);
    t.anisotropy = anisotropy;
  });
  return { map, bumpMap, roughnessMap, normalMap };
}

/**
 * Cheerful winking Ocean Queen Roblox-style face texture.
 */
function createQueenFaceMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const emissive = document.createElement('canvas');
  [albedo, emissive].forEach((c) => {
    c.width = c.height = size;
  });
  const aCtx = albedo.getContext('2d')!;
  const eCtx = emissive.getContext('2d')!;

  aCtx.fillStyle = '#e8b38c';
  aCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  [120, 392].forEach((cx) => {
    const cg = aCtx.createRadialGradient(cx, 286, 4, cx, 286, 42);
    cg.addColorStop(0, 'rgba(235, 114, 108, 0.36)');
    cg.addColorStop(1, 'rgba(235, 114, 108, 0)');
    aCtx.fillStyle = cg;
    aCtx.beginPath();
    aCtx.arc(cx, 286, 42, 0, Math.PI * 2);
    aCtx.fill();
  });

  const lx = 174;
  const ly = 228;
  aCtx.fillStyle = '#2d180e';
  aCtx.beginPath();
  aCtx.ellipse(lx, ly, 26, 36, 0, 0, Math.PI * 2);
  aCtx.fill();
  aCtx.fillStyle = '#5c3118';
  aCtx.beginPath();
  aCtx.ellipse(lx, ly + 8, 17, 19, 0, 0, Math.PI * 2);
  aCtx.fill();
  aCtx.fillStyle = '#ffffff';
  aCtx.beginPath();
  aCtx.arc(lx - 8, ly - 12, 9, 0, Math.PI * 2);
  aCtx.fill();
  aCtx.beginPath();
  aCtx.arc(lx + 7, ly + 10, 4.5, 0, Math.PI * 2);
  aCtx.fill();

  aCtx.strokeStyle = '#1b0f08';
  aCtx.lineWidth = 7.5;
  aCtx.lineCap = 'round';
  aCtx.beginPath();
  aCtx.moveTo(lx - 32, ly - 6);
  aCtx.quadraticCurveTo(lx - 18, ly - 38, lx + 20, ly - 30);
  aCtx.stroke();

  aCtx.strokeStyle = '#1f1612';
  aCtx.lineWidth = 11;
  aCtx.beginPath();
  aCtx.moveTo(lx - 42, 168);
  aCtx.quadraticCurveTo(lx, 148, lx + 38, 166);
  aCtx.stroke();

  const rx = 338;
  aCtx.strokeStyle = '#1b0f08';
  aCtx.lineWidth = 10.5;
  aCtx.lineCap = 'round';
  aCtx.beginPath();
  aCtx.moveTo(rx - 36, 228);
  aCtx.quadraticCurveTo(rx, 244, rx + 36, 222);
  aCtx.stroke();

  aCtx.strokeStyle = '#1f1612';
  aCtx.lineWidth = 11;
  aCtx.beginPath();
  aCtx.moveTo(rx - 36, 174);
  aCtx.quadraticCurveTo(rx + 2, 160, rx + 42, 176);
  aCtx.stroke();

  aCtx.strokeStyle = 'rgba(150, 92, 58, 0.5)';
  aCtx.lineWidth = 5;
  aCtx.beginPath();
  aCtx.arc(256, 276, 9, Math.PI * 0.2, Math.PI * 0.8);
  aCtx.stroke();

  aCtx.fillStyle = '#ffffff';
  aCtx.beginPath();
  aCtx.moveTo(190, 330);
  aCtx.quadraticCurveTo(256, 340, 322, 330);
  aCtx.quadraticCurveTo(256, 404, 190, 330);
  aCtx.closePath();
  aCtx.fill();
  aCtx.strokeStyle = '#3a1b12';
  aCtx.lineWidth = 6.5;
  aCtx.stroke();

  eCtx.fillStyle = 'rgba(120, 225, 240, 0.1)';
  eCtx.beginPath();
  eCtx.arc(lx, ly, 15, 0, Math.PI * 2);
  eCtx.fill();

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
 * Dark glossy wavy hair with teal-aqua ocean highlights.
 */
function createOceanHairMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const rough = document.createElement('canvas');
  [albedo, rough].forEach((c) => {
    c.width = c.height = size;
  });
  const aCtx = albedo.getContext('2d')!;
  const rCtx = rough.getContext('2d')!;

  aCtx.fillStyle = '#151c22';
  aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#828282';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = Math.random() * size;
    const w = 1.2 + Math.random() * 2.8;
    const tone = Math.random();
    if (tone > 0.78) {
      aCtx.fillStyle = 'rgba(42, 188, 214, 0.58)';
    } else if (tone > 0.6) {
      aCtx.fillStyle = 'rgba(20, 114, 142, 0.52)';
    } else {
      aCtx.fillStyle = 'rgba(12, 16, 20, 0.66)';
    }
    aCtx.fillRect(x, 0, w, size);

    const rv = 84 + Math.floor(Math.random() * 88);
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
 * Sunken underwater temple stone brick floor texture.
 */
function createOceanFloorMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  [albedo, bump].forEach((c) => {
    c.width = c.height = size;
  });
  const aCtx = albedo.getContext('2d')!;
  const bCtx = bump.getContext('2d')!;

  aCtx.fillStyle = '#144c68';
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
      aCtx.fillStyle = `rgb(${28 + shade}, ${98 + shade}, ${132 + shade})`;
      aCtx.fillRect(x + 3, y + 3, 104, rowH - 6);
      aCtx.strokeStyle = '#092c40';
      aCtx.lineWidth = 4;
      aCtx.strokeRect(x + 3, y + 3, 104, rowH - 6);

      bCtx.fillStyle = `rgb(${142 + shade}, ${142 + shade}, ${142 + shade})`;
      bCtx.fillRect(x + 5, y + 5, 100, rowH - 10);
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

function createBeveledBlock(w: number, h: number, d: number, bevel = 0.032, mat: THREE.Material) {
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

function createSoftGlowSprite(inner: string, mid: string, outer: string) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

/**
 * Smooth tapered TubeGeometry helper for flowing wavy hair locks.
 */
function createTaperedTubeGeo(
  curve: THREE.CatmullRomCurve3,
  tSegs = 18,
  rSegs = 8,
  rStart = 0.075,
  rEnd = 0.018
) {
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

/**
 * Builds a single continuous, seam-free sculpted Great White Shark body BufferGeometry
 * with counter-shaded vertex colors (deep ocean teal back → crisp pearl-aqua belly).
 * t = 0 is the pointed snout tip (+Z); t = 1 is the tail peduncle (-Z).
 */
function createSmoothSharkBodyGeo(lengthSegs = 46, radialSegs = 28) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const length = 4.65;
  const zFront = 1.95;

  const dorsalCol = new THREE.Color(0x0b6382);
  const flankCol = new THREE.Color(0x28b8da);
  const bellyCol = new THREE.Color(0xe6faff);
  const tmpCol = new THREE.Color();

  // Smooth profile points: [t, halfWidth, heightTop, heightBottom, centerYOffset]
  const profile = (t: number) => {
    const env = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const snoutSharp = t < 0.12 ? Math.pow(t / 0.12, 0.62) : 1.0;
    const tailPinch = t > 0.6 ? Math.pow(1 - (t - 0.6) / 0.4, 0.78) * 0.86 + 0.14 : 1.0;

    const halfW = (0.04 + 0.56 * env * tailPinch) * snoutSharp + (t < 0.01 ? 0.004 : 0);
    const hTop = (0.05 + 0.64 * env * (t > 0.55 ? 0.85 : 1.0)) * snoutSharp;
    const hBot = (0.04 + 0.48 * env * (t < 0.35 ? 0.92 : 1.0)) * snoutSharp;

    // Subtle upward curve at snout & streamlined spine arch
    const cy = Math.sin(t * Math.PI) * 0.08 + (t < 0.22 ? (0.22 - t) * 0.35 : 0);

    // Flat mouth cavity tuck on the underside near the front
    const mouthCut = t > 0.08 && t < 0.28 ? Math.sin(((t - 0.08) / 0.2) * Math.PI) : 0;

    return { halfW, hTop, hBot, cy, mouthCut };
  };

  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs;
    const z = zFront - t * length;
    const { halfW, hTop, hBot, cy, mouthCut } = profile(t);

    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const theta = v * Math.PI * 2; // 0 = top (+Y), PI/2 = right (+X), PI = bottom (-Y)
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      let x = sinT * halfW;
      let y = cy + (cosT >= 0 ? cosT * hTop : cosT * hBot);

      // Slightly tuck the lower snout so the upper jaw overhang looks fierce & realistic
      if (cosT < 0 && mouthCut > 0) {
        y += (-cosT) * mouthCut * 0.19;
        x *= 1.0 - mouthCut * 0.06;
      }

      // Close snout and tail tips cleanly
      if (i === 0) {
        x *= 0.05;
        y = cy + 0.02;
      } else if (i === lengthSegs) {
        x *= 0.15;
        y = cy + (y - cy) * 0.35;
      }

      positions.push(x, y, z);
      uvs.push(t * 2.0, v);

      // Counter-shading gradient from dorsal teal to bright aqua-white belly
      const heightNorm = cosT * 0.5 + 0.5; // 1 = top, 0 = bottom
      if (heightNorm > 0.48) {
        tmpCol.copy(flankCol).lerp(dorsalCol, Math.min(1, (heightNorm - 0.48) / 0.52));
      } else {
        tmpCol.copy(bellyCol).lerp(flankCol, Math.min(1, heightNorm / 0.48));
      }
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }

  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [giOn, setGiOn] = useState(true);
  const [wireframeOn, setWireframeOn] = useState(false);
  const [slowMoOn, setSlowMoOn] = useState(false);
  const [combatLabel, setCombatLabel] = useState('Idle');
  const [moveState, setMoveState] = useState('Idle');

  const controlsRef = useRef({
    setGI: (_v: boolean) => {},
    setWireframe: (_v: boolean) => {},
    setSlowMo: (_v: boolean) => {},
    triggerAttack: (_type: 'slash' | 'snakes' | 'shark' | 'tsunami') => {},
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
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // === SHARED AAA ENVIRONMENT, TEXTURES & PBR MATERIAL SYSTEM ===
    const envTex = createUnderwaterEnvMap(renderer);
    scene.environment = envTex;

    const anisotropy = renderer.capabilities.getMaxAnisotropy();
    const scaleMaps = createLivingWaterScaleMaps(anisotropy);
    const foamMaps = createFoamMaps(anisotropy);
    const causticsMaps = createCausticsMaps(anisotropy);
    const skinMaps = createSkinMaps(anisotropy);
    const bodiceMaps = createBodiceMaps(anisotropy);
    const skirtMaps = createSkirtMaps(anisotropy);
    const faceMaps = createQueenFaceMaps(anisotropy);
    const stoneMaps = createOceanFloorMaps(anisotropy);
    const hairMaps = createOceanHairMaps(anisotropy);

    // Living Water creature material (for sea snakes)
    const livingWaterMat = new THREE.MeshPhysicalMaterial({
      color: 0x18bce6,
      map: scaleMaps.map,
      normalMap: scaleMaps.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: scaleMaps.roughnessMap,
      roughness: 0.14,
      metalness: 0.12,
      transmission: 0.25,
      thickness: 0.7,
      ior: 1.33,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      iridescence: 0.9,
      iridescenceIOR: 1.33,
      emissive: new THREE.Color(0x006d94),
      emissiveMap: scaleMaps.emissiveMap,
      emissiveIntensity: 0.42,
      transparent: true,
      opacity: 0.94
    });

    // Sleek smooth Great White Shark hydrodynamic water material (NO dotted scales!)
    const sharkBodyMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      normalMap: causticsMaps.normalMap,
      normalScale: new THREE.Vector2(0.16, 0.16),
      roughness: 0.14,
      metalness: 0.12,
      transmission: 0.18,
      thickness: 1.2,
      ior: 1.33,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      iridescence: 0.65,
      iridescenceIOR: 1.33,
      emissive: new THREE.Color(0x0a6c8e),
      emissiveIntensity: 0.28,
      transparent: true,
      opacity: 0.96
    });

    // Sleek fin material matching the smooth shark body
    const sharkFinMat = new THREE.MeshPhysicalMaterial({
      color: 0x137ca0,
      normalMap: causticsMaps.normalMap,
      normalScale: new THREE.Vector2(0.12, 0.12),
      roughness: 0.16,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      iridescence: 0.55,
      iridescenceIOR: 1.33,
      emissive: new THREE.Color(0x0c5c7a),
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide
    });

    const sharkGumMat = new THREE.MeshStandardMaterial({
      color: 0x0c3448,
      roughness: 0.45,
      metalness: 0.05
    });

    const underbellyMat = new THREE.MeshPhysicalMaterial({
      color: 0xdff8ff,
      roughness: 0.24,
      metalness: 0.04,
      clearcoat: 0.75,
      emissive: new THREE.Color(0x2898b8),
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 0.94
    });

    const createCurvedFinGeo = (finW: number, finH: number, curveBack: number, thickness = 0.03) => {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.quadraticCurveTo(curveBack * 0.25, finH * 0.58, -curveBack, finH);
      shape.quadraticCurveTo(-curveBack * 0.45, finH * 0.35, -finW, 0);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: thickness,
        bevelEnabled: true,
        bevelThickness: thickness * 0.6,
        bevelSize: thickness * 0.35,
        bevelSegments: 4,
        curveSegments: 18
      });
      geo.center();
      geo.computeVertexNormals();
      return geo;
    };

    const fresnelRimMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(0x52f0ff) },
        uPower: { value: 2.8 },
        uIntensity: { value: 0.55 }
      },
      vertexShader: `
        varying vec3 vNormalW;
        varying vec3 vViewDirW;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vNormalW = normalize(mat3(modelMatrix) * normal);
          vViewDirW = normalize(cameraPosition - worldPos.xyz);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uPower;
        uniform float uIntensity;
        varying vec3 vNormalW;
        varying vec3 vViewDirW;
        void main() {
          float fresnel = pow(1.0 - max(0.0, dot(normalize(vNormalW), normalize(vViewDirW))), uPower);
          gl_FragColor = vec4(uColor, fresnel * uIntensity);
        }
      `
    });

    const foamMat = new THREE.MeshPhysicalMaterial({
      color: 0xe6fcff,
      map: foamMaps.map,
      normalMap: foamMaps.normalMap,
      roughness: 0.28,
      metalness: 0.04,
      clearcoat: 0.6,
      emissive: new THREE.Color(0x28a4c4),
      emissiveIntensity: 0.25,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide
    });

    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: skinMaps.map,
      normalMap: skinMaps.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.56,
      metalness: 0.02
    });

    const bodiceMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: bodiceMaps.map,
      normalMap: bodiceMaps.normalMap,
      bumpMap: bodiceMaps.bumpMap,
      bumpScale: 0.012,
      roughnessMap: bodiceMaps.roughnessMap,
      roughness: 0.34,
      metalness: 0.14,
      clearcoat: 0.5,
      clearcoatRoughness: 0.22,
      iridescence: 0.55,
      iridescenceIOR: 1.33,
      side: THREE.DoubleSide
    });

    const skirtMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: skirtMaps.map,
      normalMap: skirtMaps.normalMap,
      bumpMap: skirtMaps.bumpMap,
      bumpScale: 0.012,
      roughnessMap: skirtMaps.roughnessMap,
      roughness: 0.36,
      metalness: 0.12,
      clearcoat: 0.45,
      clearcoatRoughness: 0.25,
      iridescence: 0.45,
      iridescenceIOR: 1.33,
      side: THREE.DoubleSide
    });

    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      roughness: 0.2,
      metalness: 0.92,
      emissive: new THREE.Color(0x523400),
      emissiveIntensity: 0.24
    });

    const pearlMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7e8d8,
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
      iridescence: 0.65,
      iridescenceIOR: 1.33
    });

    const gemAquaMat = new THREE.MeshPhysicalMaterial({
      color: 0x56f4ff,
      emissive: new THREE.Color(0x18d8f0),
      emissiveIntensity: 0.85,
      roughness: 0.06,
      metalness: 0.1,
      transmission: 0.42,
      thickness: 0.4,
      ior: 1.33,
      clearcoat: 1.0
    });

    const faceMat = new THREE.MeshStandardMaterial({
      map: faceMaps.map,
      emissive: new THREE.Color(0x70f0ff),
      emissiveMap: faceMaps.emissiveMap,
      emissiveIntensity: 0.22,
      roughness: 0.54,
      metalness: 0.02
    });

    const hairMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hairMaps.map,
      roughnessMap: hairMaps.roughnessMap,
      roughness: 0.5,
      metalness: 0.22
    });

    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneMaps.map,
      normalMap: stoneMaps.normalMap,
      roughness: 0.72,
      metalness: 0.1
    });

    const causticMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uBoost: { value: 0.0 },
        uCaustics: { value: causticsMaps.map }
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
        uniform float uBoost;
        uniform sampler2D uCaustics;
        varying vec2 vUv;
        void main() {
          vec2 uv1 = vUv * 4.5 + vec2(uTime * 0.032, uTime * 0.022);
          vec2 uv2 = vUv * 6.0 - vec2(uTime * 0.026, -uTime * 0.03);
          float c = texture2D(uCaustics, uv1).g + texture2D(uCaustics, uv2).g;
          float radial = smoothstep(0.5, 0.08, length(vUv - 0.5));
          float alpha = c * radial * (0.34 + uBoost * 0.28);
          gl_FragColor = vec4(0.32, 0.92, 1.0, min(alpha, 0.55));
        }
      `
    });

    const allMaterials = [
      livingWaterMat,
      sharkBodyMat,
      sharkFinMat,
      sharkGumMat,
      underbellyMat,
      foamMat,
      skinMat,
      bodiceMat,
      skirtMat,
      goldMat,
      pearlMat,
      gemAquaMat,
      faceMat,
      hairMat,
      stoneMat
    ];

    // === LIGHTING ===
    const hemiLight = new THREE.HemisphereLight(0xa6f4ff, 0x0a3248, 1.35);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4dd, 1.75);
    keyLight.position.set(4.5, 8.2, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x52e6ff, 1.65);
    rimLight.position.set(-4.0, 4.5, -5.0);
    scene.add(rimLight);

    const tridentLight = new THREE.PointLight(0x4ef4ff, 2.8, 10, 1.6);
    tridentLight.position.set(0.9, 1.6, 1.2);
    scene.add(tridentLight);

    const fxLight = new THREE.PointLight(0x70f8ff, 0, 14, 1.5);
    fxLight.position.set(0, 2.0, 2.2);
    scene.add(fxLight);

    // === SUNKEN TEMPLE FLOOR, CAUSTIC OVERLAY & PILLARS ===
    const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), stoneMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const causticOverlay = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), causticMat);
    causticOverlay.rotation.x = -Math.PI / 2;
    causticOverlay.position.y = 0.015;
    scene.add(causticOverlay);

    [
      [-4.2, -3.4],
      [4.2, -3.4],
      [-5.6, -0.6],
      [5.6, -0.6]
    ].forEach(([px, pz]) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 4.8, 14), stoneMat);
      p.position.set(px, 2.4, pz);
      p.castShadow = true;
      p.receiveShadow = true;
      scene.add(p);
    });

    [
      [-1.65, 0.65, 0.3],
      [1.35, 0.88, -0.4],
      [-1.05, -1.15, 1.2]
    ].forEach(([sx, sz, ry]) => {
      const shell = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), pearlMat);
      shell.scale.set(1.2, 0.45, 1.0);
      shell.position.set(sx, 0.04, sz);
      shell.rotation.y = ry;
      scene.add(shell);
    });

    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 1.7),
      new THREE.MeshBasicMaterial({
        map: createSoftGlowSprite('rgba(0,22,34,0.65)', 'rgba(0,22,34,0.28)', 'rgba(0,0,0,0)'),
        transparent: true,
        depthWrite: false
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.02;
    scene.add(contactShadow);

    // === OCEAN QUEEN CHARACTER RIG ===
    const oceanQueen = new THREE.Group();
    oceanQueen.name = 'oceanQueen';
    scene.add(oceanQueen);

    const createLeg = (side: number) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.21, 0.74, 0);

      const thigh = createBeveledBlock(0.3, 0.42, 0.31, 0.03, skinMat);
      thigh.position.set(0, -0.19, 0);
      leg.add(thigh);

      const shin = createBeveledBlock(0.28, 0.32, 0.29, 0.026, skinMat);
      shin.position.set(0, -0.5, 0);
      leg.add(shin);

      const sole = createBeveledBlock(0.34, 0.085, 0.44, 0.018, goldMat);
      sole.position.set(0, -0.7, 0.05);
      leg.add(sole);

      [-0.6, -0.5].forEach((sy, idx) => {
        const strap = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.015, 8, 18), gemAquaMat);
        strap.rotation.x = Math.PI / 2;
        strap.position.set(0, sy, 0.02);
        leg.add(strap);
        if (idx === 0) {
          const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), goldMat);
          clasp.position.set(0, sy, 0.17);
          leg.add(clasp);
        }
      });

      const footStrap = new THREE.Mesh(
        new THREE.TorusGeometry(0.13, 0.017, 8, 16, Math.PI),
        gemAquaMat
      );
      footStrap.position.set(0, -0.67, 0.13);
      leg.add(footStrap);

      return leg;
    };
    const rightLeg = createLeg(-1);
    const leftLeg = createLeg(1);
    oceanQueen.add(rightLeg, leftLeg);

    // Torso & Grecian Dress
    const torso = new THREE.Group();
    torso.name = 'torso';
    torso.position.set(0, 0.74, 0);
    oceanQueen.add(torso);

    const upperBody = createBeveledBlock(0.76, 0.78, 0.42, 0.036, skinMat);
    upperBody.position.set(0, 0.42, 0);
    torso.add(upperBody);

    const bodice = createBeveledBlock(0.79, 0.62, 0.44, 0.032, bodiceMat);
    bodice.position.set(0, 0.32, 0);
    torso.add(bodice);

    [-1, 1].forEach((side) => {
      const strap = createBeveledBlock(0.13, 0.26, 0.45, 0.015, bodiceMat);
      strap.position.set(side * 0.24, 0.68, 0);
      torso.add(strap);

      const clasp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.038, 16), goldMat);
      clasp.rotation.x = Math.PI / 2;
      clasp.position.set(side * 0.24, 0.7, 0.232);
      torso.add(clasp);

      const claspGem = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), gemAquaMat);
      claspGem.position.set(side * 0.24, 0.7, 0.248);
      torso.add(claspGem);

      const vTrim = createBeveledBlock(0.028, 0.36, 0.045, 0.005, goldMat);
      vTrim.position.set(side * 0.1, 0.54, 0.232);
      vTrim.rotation.z = side * 0.48;
      torso.add(vTrim);
    });

    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.011, 8, 24, Math.PI), goldMat);
    chain.position.set(0, 0.8, 0.22);
    chain.rotation.x = Math.PI * 0.92;
    torso.add(chain);
    const pendant = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), goldMat);
    pendant.position.set(0, 0.635, 0.24);
    torso.add(pendant);

    const belt = createBeveledBlock(0.82, 0.1, 0.47, 0.018, goldMat);
    belt.position.set(0, 0.1, 0);
    torso.add(belt);

    const buckleGroup = new THREE.Group();
    buckleGroup.position.set(0, 0.1, 0.245);
    torso.add(buckleGroup);
    [-0.04, 0, 0.04].forEach((bx, idx) => {
      const prong = new THREE.Mesh(
        new THREE.ConeGeometry(0.014, idx === 1 ? 0.13 : 0.09, 6),
        goldMat
      );
      prong.position.set(bx, idx === 1 ? 0.02 : 0.01, 0);
      buckleGroup.add(prong);
    });

    const skirtGroup = new THREE.Group();
    skirtGroup.position.set(0, 0.05, 0);
    torso.add(skirtGroup);

    const skirtMain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.4, 0.6, 0.48, 24, 1, true),
      skirtMat
    );
    skirtMain.position.y = -0.22;
    skirtMain.castShadow = true;
    skirtMain.receiveShadow = true;
    skirtGroup.add(skirtMain);

    const skirtRuffle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.54, 0.26, 20, 1, true),
      bodiceMat
    );
    skirtRuffle.position.y = -0.09;
    skirtGroup.add(skirtRuffle);

    // Head, Face, Flowing Hair & Crown
    const head = new THREE.Group();
    head.name = 'head';
    head.position.set(0, 0.84, 0);
    torso.add(head);

    const headBlock = createBeveledBlock(0.5, 0.5, 0.48, 0.1, skinMat);
    headBlock.position.set(0, 0.25, 0);
    head.add(headBlock);

    const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.4), faceMat);
    facePlane.position.set(0, 0.25, 0.248);
    head.add(facePlane);

    const hairDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.31, 28, 22, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat
    );
    hairDome.scale.set(1.06, 0.96, 1.02);
    hairDome.position.set(0, 0.33, -0.05);
    hairDome.rotation.x = -0.14;
    hairDome.castShadow = true;
    head.add(hairDome);

    const hairPivots: { group: THREE.Group; baseRx: number; baseRz: number }[] = [];
    const addFlowingLock = (pts: THREE.Vector3[], rStart = 0.075, rEnd = 0.022) => {
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = createTaperedTubeGeo(curve, 16, 8, rStart, rEnd);
      const mesh = new THREE.Mesh(geo, hairMat);
      mesh.castShadow = true;
      const pivot = new THREE.Group();
      pivot.add(mesh);
      head.add(pivot);
      hairPivots.push({ group: pivot, baseRx: 0, baseRz: 0 });
    };

    [-1, 1].forEach((side) => {
      addFlowingLock(
        [
          new THREE.Vector3(side * 0.25, 0.44, 0.02),
          new THREE.Vector3(side * 0.34, 0.28, -0.04),
          new THREE.Vector3(side * 0.36, 0.06, -0.1),
          new THREE.Vector3(side * 0.32, -0.2, -0.14)
        ],
        0.072,
        0.024
      );
      addFlowingLock(
        [
          new THREE.Vector3(side * 0.18, 0.42, -0.14),
          new THREE.Vector3(side * 0.26, 0.2, -0.24),
          new THREE.Vector3(side * 0.24, -0.08, -0.28),
          new THREE.Vector3(side * 0.18, -0.34, -0.26)
        ],
        0.082,
        0.022
      );
    });
    for (let i = -2; i <= 2; i++) {
      addFlowingLock(
        [
          new THREE.Vector3(i * 0.095, 0.4, -0.2),
          new THREE.Vector3(i * 0.11, 0.18, -0.28),
          new THREE.Vector3(i * 0.12, -0.1, -0.32),
          new THREE.Vector3(i * 0.1, -0.36, -0.3)
        ],
        0.078,
        0.024
      );
    }

    // Ornate Pearl & Seashell Crown
    const crownGroup = new THREE.Group();
    crownGroup.position.set(0, 0.52, 0.04);
    head.add(crownGroup);

    const crownBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.27, 0.02, 10, 28, Math.PI * 1.12),
      goldMat
    );
    crownBand.rotation.x = Math.PI * 0.52;
    crownBand.rotation.z = -Math.PI * 0.06;
    crownGroup.add(crownBand);

    [-0.2, -0.11, 0, 0.11, 0.2].forEach((cx, idx) => {
      const shell = new THREE.Mesh(
        new THREE.SphereGeometry(idx === 2 ? 0.052 : 0.042, 12, 10),
        pearlMat
      );
      shell.scale.set(1.05, 1.18, 0.42);
      shell.position.set(
        cx,
        0.032 + (idx === 2 ? 0.018 : 0),
        Math.sqrt(Math.max(0.02, 0.075 - cx * cx))
      );
      shell.rotation.y = -cx * 2.4;
      crownGroup.add(shell);

      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), gemAquaMat);
      bead.position.set(cx * 0.96, 0.004, Math.sqrt(Math.max(0.02, 0.078 - cx * cx)));
      crownGroup.add(bead);
    });

    [-0.24, -0.15, 0.15, 0.24].forEach((cx) => {
      const coral = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.18, 6), goldMat);
      coral.position.set(cx, 0.11, 0.13);
      coral.rotation.z = -cx * 1.4;
      coral.rotation.x = -0.25;
      crownGroup.add(coral);
    });

    // === ARMS & ORNATE GOLDEN TRIDENT ===
    const createArm = (side: number) => {
      const arm = new THREE.Group();
      arm.name = side < 0 ? 'rightArm' : 'leftArm';
      arm.position.set(side * 0.56, 0.72, 0);

      const upper = createBeveledBlock(0.28, 0.42, 0.28, 0.03, skinMat);
      upper.position.set(0, -0.18, 0);
      arm.add(upper);

      const fore = createBeveledBlock(0.26, 0.38, 0.26, 0.028, skinMat);
      fore.position.set(0, -0.5, 0.02);
      arm.add(fore);

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.06, 16), goldMat);
      cuff.position.set(0, -0.62, 0.02);
      arm.add(cuff);

      return arm;
    };
    const rightArm = createArm(-1);
    const leftArm = createArm(1);
    torso.add(rightArm, leftArm);

    const trident = new THREE.Group();
    trident.name = 'trident';
    trident.position.set(0.02, -0.66, 0.18);
    trident.rotation.x = Math.PI * 0.42;
    rightArm.add(trident);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 2.35, 16), goldMat);
    shaft.position.set(0, 0.32, 0);
    shaft.castShadow = true;
    trident.add(shaft);

    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), gemAquaMat);
    pommel.position.set(0, -0.88, 0);
    trident.add(pommel);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.056, 0.14, 16), goldMat);
    collar.position.set(0, 1.44, 0);
    trident.add(collar);

    const crossbar = createBeveledBlock(0.46, 0.072, 0.072, 0.016, goldMat);
    crossbar.position.set(0, 1.52, 0);
    trident.add(crossbar);

    [-0.2, 0, 0.2].forEach((tx, idx) => {
      const isCenter = idx === 1;
      const prongH = isCenter ? 0.56 : 0.4;
      const prong = new THREE.Mesh(
        new THREE.ConeGeometry(isCenter ? 0.048 : 0.036, prongH, 8),
        isCenter ? gemAquaMat : goldMat
      );
      prong.position.set(tx, 1.54 + prongH * 0.5, 0);
      if (!isCenter) prong.rotation.z = tx < 0 ? 0.18 : -0.18;
      trident.add(prong);
    });

    const tridentTipMarker = new THREE.Object3D();
    tridentTipMarker.position.set(0, 2.12, 0);
    trident.add(tridentTipMarker);

    // === AMBIENT UNDERWATER BUBBLES ===
    const BUBBLE_COUNT = 85;
    const bPos = new Float32Array(BUBBLE_COUNT * 3);
    for (let i = 0; i < BUBBLE_COUNT; i++) {
      bPos[i * 3] = (Math.random() - 0.5) * 14;
      bPos[i * 3 + 1] = 0.2 + Math.random() * 5.2;
      bPos[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    const bubbles = new THREE.Points(
      bGeo,
      new THREE.PointsMaterial({
        size: 0.16,
        map: createSoftGlowSprite(
          'rgba(220,255,255,0.95)',
          'rgba(90,235,255,0.45)',
          'rgba(0,0,0,0)'
        ),
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    scene.add(bubbles);

    // === POOLED COMBAT SPRAY PARTICLE SYSTEM ===
    const MAX_SPRAY = 260;
    const spPosArr = new Float32Array(MAX_SPRAY * 3);
    const spColArr = new Float32Array(MAX_SPRAY * 3);
    const spState = Array.from({ length: MAX_SPRAY }, () => ({
      active: false,
      x: 0,
      y: -50,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 0,
      life: 0.6,
      gravity: 6.5,
      r: 0.5,
      g: 0.95,
      b: 1.0
    }));
    const spGeo = new THREE.BufferGeometry();
    spGeo.setAttribute('position', new THREE.BufferAttribute(spPosArr, 3));
    spGeo.setAttribute('color', new THREE.BufferAttribute(spColArr, 3));
    const sprayPoints = new THREE.Points(
      spGeo,
      new THREE.PointsMaterial({
        size: 0.28,
        vertexColors: true,
        map: createSoftGlowSprite(
          'rgba(255,255,255,1)',
          'rgba(90,240,255,0.65)',
          'rgba(0,0,0,0)'
        ),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );
    sprayPoints.frustumCulled = false;
    scene.add(sprayPoints);

    let spCursor = 0;
    const emitSpray = (
      x: number,
      y: number,
      z: number,
      vx: number,
      vy: number,
      vz: number,
      life = 0.55,
      gravity = 6.5,
      r = 0.52,
      g = 0.96,
      b = 1.0
    ) => {
      const p = spState[spCursor];
      spCursor = (spCursor + 1) % MAX_SPRAY;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = vx;
      p.vy = vy;
      p.vz = vz;
      p.age = 0;
      p.life = life;
      p.gravity = gravity;
      p.r = r;
      p.g = g;
      p.b = b;
    };

    const burstSplash = (x: number, y: number, z: number, count = 26, power = 5.2) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (0.35 + Math.random() * 0.85) * power;
        emitSpray(
          x + (Math.random() - 0.5) * 0.4,
          y + Math.random() * 0.25,
          z + (Math.random() - 0.5) * 0.4,
          Math.cos(a) * spd,
          2.0 + Math.random() * power * 0.85,
          Math.sin(a) * spd,
          0.42 + Math.random() * 0.35,
          8.0,
          0.65 + Math.random() * 0.3,
          0.95,
          1.0
        );
      }
    };

    // === 1. TIDAL SLASH [Space] — CRESCENT WATER BLADE ===
    const tidalSlashGroup = new THREE.Group();
    tidalSlashGroup.visible = false;
    scene.add(tidalSlashGroup);

    const slashWaveMat = new THREE.ShaderMaterial({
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
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float arc = sin(vUv.x * 3.14159);
          float streak = sin(vUv.x * 26.0 - uTime * 14.0) * 0.5 + 0.5;
          float edge = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
          vec3 col = mix(vec3(0.08, 0.72, 0.96), vec3(0.92, 1.0, 1.0), smoothstep(0.45, 0.92, vUv.y + streak * 0.22));
          float a = arc * edge * (0.75 + streak * 0.25) * uOpacity;
          if (a < 0.02) discard;
          gl_FragColor = vec4(col, a);
        }
      `
    });
    const slashBladeGeo = new THREE.CylinderGeometry(1.75, 1.35, 0.42, 32, 1, true, -1.05, 2.1);
    const slashBlade = new THREE.Mesh(slashBladeGeo, slashWaveMat);
    slashBlade.rotation.x = Math.PI * 0.08;
    tidalSlashGroup.add(slashBlade);

    // Thin razor-sharp foam edge crest along the outer arc of the crescent blade
    const slashFoamEdgeGeo = new THREE.TorusGeometry(1.72, 0.032, 8, 36, 2.05);
    const slashFoamEdgeMat = new THREE.MeshBasicMaterial({
      color: 0xf0feff,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const slashFoamEdge = new THREE.Mesh(slashFoamEdgeGeo, slashFoamEdgeMat);
    slashFoamEdge.rotation.x = Math.PI / 2 + 0.08;
    slashFoamEdge.rotation.z = Math.PI * 0.5 - 1.025;
    slashFoamEdge.position.y = 0.08;
    tidalSlashGroup.add(slashFoamEdge);

    // Subtle secondary trailing water ribbon inside the crescent
    const slashInnerGeo = new THREE.CylinderGeometry(1.42, 1.12, 0.16, 28, 1, true, -0.9, 1.8);
    const slashInnerBlade = new THREE.Mesh(slashInnerGeo, slashWaveMat);
    slashInnerBlade.rotation.x = Math.PI * 0.12;
    slashInnerBlade.position.set(0, -0.06, -0.18);
    tidalSlashGroup.add(slashInnerBlade);

    const slashProjState = { active: false, age: 0, life: 0.58, vx: 0, vz: 0 };

    // === 2. SEA SNAKES [Q] — ARTICULATED SKELETAL WATER SERPENTS ===
    const snakeGroupRoot = new THREE.Group();
    snakeGroupRoot.visible = false;
    scene.add(snakeGroupRoot);

    const whirlpoolMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 }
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
        varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;
          float ang = atan(p.y, p.x);
          float swirl = sin(ang * 4.0 + r * 14.0 - uTime * 8.0) * 0.5 + 0.5;
          float ring = smoothstep(0.12, 0.35, r) * smoothstep(1.0, 0.62, r);
          vec3 col = mix(vec3(0.05, 0.55, 0.85), vec3(0.65, 0.98, 1.0), swirl);
          gl_FragColor = vec4(col, ring * (0.35 + swirl * 0.55));
        }
      `
    });
    const whirlpoolRing = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), whirlpoolMat);
    whirlpoolRing.rotation.x = -Math.PI / 2;
    whirlpoolRing.position.y = 0.05;
    snakeGroupRoot.add(whirlpoolRing);

    const SNAKE_SEGS = 14;
    const SNAKE_SEG_LEN = 0.25;
    const snakeDorsalFinGeo = createCurvedFinGeo(0.2, 0.26, 0.14, 0.02);
    const snakeSideFinGeo = createCurvedFinGeo(0.22, 0.34, 0.18, 0.02);
    const snakeHornGeo = createCurvedFinGeo(0.08, 0.24, 0.14, 0.025);

    const createSeaSnake = (offsetX: number, phaseOffset: number) => {
      const root = new THREE.Group();
      const spineJoints: THREE.Group[] = [];

      let parent: THREE.Object3D = root;
      for (let i = 0; i < SNAKE_SEGS; i++) {
        const joint = new THREE.Group();
        joint.position.set(0, 0, i === 0 ? 0 : -SNAKE_SEG_LEN);
        parent.add(joint);
        spineJoints.push(joint);
        parent = joint;

        const t = i / (SNAKE_SEGS - 1);
        const rad = THREE.MathUtils.lerp(0.145, 0.032, Math.pow(t, 0.85));
        const nextRad = THREE.MathUtils.lerp(
          0.145,
          0.032,
          Math.pow(Math.min(1, (i + 1) / (SNAKE_SEGS - 1)), 0.85)
        );
        const segGeo = new THREE.CylinderGeometry(nextRad, rad, SNAKE_SEG_LEN * 1.18, 12);
        segGeo.rotateX(Math.PI / 2);
        const segMesh = new THREE.Mesh(segGeo, livingWaterMat);
        segMesh.position.z = -SNAKE_SEG_LEN * 0.5;
        segMesh.castShadow = true;
        joint.add(segMesh);

        const bellyGeo = new THREE.CylinderGeometry(
          nextRad * 0.85,
          rad * 0.85,
          SNAKE_SEG_LEN * 1.1,
          8
        );
        bellyGeo.rotateX(Math.PI / 2);
        const bellyMesh = new THREE.Mesh(bellyGeo, underbellyMat);
        bellyMesh.position.set(0, -rad * 0.28, -SNAKE_SEG_LEN * 0.5);
        joint.add(bellyMesh);

        if (i >= 1 && i <= SNAKE_SEGS - 3 && i % 2 === 1) {
          const dFin = new THREE.Mesh(snakeDorsalFinGeo, foamMat);
          dFin.rotation.y = Math.PI / 2;
          dFin.scale.setScalar(1.0 - t * 0.55);
          dFin.position.set(0, rad + 0.08 * (1 - t * 0.4), -SNAKE_SEG_LEN * 0.5);
          joint.add(dFin);
        }

        if (i === 1) {
          [-1, 1].forEach((side) => {
            const sFin = new THREE.Mesh(snakeSideFinGeo, foamMat);
            sFin.position.set(side * (rad + 0.09), 0.02, -SNAKE_SEG_LEN * 0.4);
            sFin.rotation.set(0.18, side * 0.85, side * -0.45);
            joint.add(sFin);
          });
        }
      }

      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.02, 0.02);
      spineJoints[0].add(headGroup);

      const skull = new THREE.Mesh(new THREE.ConeGeometry(0.175, 0.48, 12), livingWaterMat);
      skull.rotation.x = Math.PI / 2;
      skull.scale.set(1.06, 0.72, 1.0);
      skull.position.set(0, 0.04, 0.18);
      headGroup.add(skull);

      [-1, 1].forEach((side) => {
        const horn = new THREE.Mesh(snakeHornGeo, foamMat);
        horn.position.set(side * 0.12, 0.16, -0.02);
        horn.rotation.set(-0.65, side * 0.35, side * -0.25);
        headGroup.add(horn);

        const eye = new THREE.Mesh(
          new THREE.SphereGeometry(0.036, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xeaffff })
        );
        eye.position.set(side * 0.115, 0.085, 0.17);
        headGroup.add(eye);
      });

      const jaw = new THREE.Group();
      jaw.position.set(0, -0.04, 0.04);
      headGroup.add(jaw);

      const lowerJaw = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.38, 10), underbellyMat);
      lowerJaw.rotation.x = Math.PI / 2;
      lowerJaw.scale.set(0.95, 0.45, 1.0);
      lowerJaw.position.set(0, -0.02, 0.16);
      jaw.add(lowerJaw);

      [-1, 1].forEach((side) => {
        const fang = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.11, 6), pearlMat);
        fang.rotation.x = Math.PI;
        fang.position.set(side * 0.065, -0.02, 0.28);
        headGroup.add(fang);
      });

      const tongue = new THREE.Group();
      tongue.position.set(0, 0.01, 0.34);
      [-1, 1].forEach((side) => {
        const fork = new THREE.Mesh(
          new THREE.ConeGeometry(0.01, 0.2, 5),
          new THREE.MeshBasicMaterial({ color: 0x8ef8ff })
        );
        fork.rotation.x = Math.PI / 2;
        fork.rotation.z = side * -0.22;
        fork.position.set(side * 0.028, 0, 0.08);
        tongue.add(fork);
      });
      jaw.add(tongue);

      root.position.set(offsetX, 0, 0);
      return { root, spineJoints, headGroup, jaw, tongue, offsetX, phaseOffset };
    };

    const seaSnakes = [
      createSeaSnake(0, 0),
      createSeaSnake(-1.05, 1.4),
      createSeaSnake(1.05, 2.8)
    ];
    seaSnakes.forEach((s) => snakeGroupRoot.add(s.root));

    // === 3. SHARK BITE [F] — SINGLE SEAMLESS SCULPTED GREAT WHITE SHARK ===
    const sharkRoot = new THREE.Group();
    sharkRoot.visible = false;
    scene.add(sharkRoot);

    const sharkBodyGroup = new THREE.Group();
    sharkRoot.add(sharkBodyGroup);

    const warningFin = new THREE.Group();
    warningFin.visible = false;
    const warnFinMesh = new THREE.Mesh(createCurvedFinGeo(0.58, 0.85, 0.38, 0.06), sharkFinMat);
    warnFinMesh.rotation.y = Math.PI / 2;
    warnFinMesh.position.y = 0.35;
    warningFin.add(warnFinMesh);
    sharkRoot.add(warningFin);

    // Continuous seamless sculpted hull (no cylinder/sphere seams!)
    const sharkBodyGeo = createSmoothSharkBodyGeo(46, 28);
    const sharkBasePositions = new Float32Array(
      (sharkBodyGeo.attributes.position.array as Float32Array)
    );
    const sharkBodyMesh = new THREE.Mesh(sharkBodyGeo, sharkBodyMat);
    sharkBodyMesh.castShadow = true;
    sharkBodyGroup.add(sharkBodyMesh);

    // Subtle Fresnel living-water rim shell wrapped smoothly around the hull
    const sharkRimMesh = new THREE.Mesh(sharkBodyGeo, fresnelRimMat);
    sharkRimMesh.scale.set(1.015, 1.015, 1.005);
    sharkBodyGroup.add(sharkRimMesh);

    // Recessed glossy eyes & sleek curved gill slits
    [-1, 1].forEach((side) => {
      const eyeSocket = new THREE.Mesh(
        new THREE.SphereGeometry(0.062, 14, 12),
        new THREE.MeshStandardMaterial({ color: 0x041824, roughness: 0.1, metalness: 0.25 })
      );
      eyeSocket.position.set(side * 0.35, 0.18, 1.24);
      sharkBodyGroup.add(eyeSocket);

      const eyeGlint = new THREE.Mesh(
        new THREE.SphereGeometry(0.022, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xc2fbff })
      );
      eyeGlint.position.set(side * 0.39, 0.2, 1.27);
      sharkBodyGroup.add(eyeGlint);

      for (let g = 0; g < 5; g++) {
        const gill = new THREE.Mesh(
          new THREE.BoxGeometry(0.018, 0.26 - g * 0.02, 0.026),
          sharkGumMat
        );
        gill.position.set(side * (0.55 - g * 0.012), 0.01, 0.62 - g * 0.125);
        gill.rotation.x = 0.22;
        gill.rotation.y = side * -0.14;
        sharkBodyGroup.add(gill);
      }
    });

    // Smooth curved dorsal, second dorsal, pectoral & pelvic fins
    const dorsalFin = new THREE.Mesh(createCurvedFinGeo(0.72, 1.12, 0.44, 0.07), sharkFinMat);
    dorsalFin.rotation.y = Math.PI / 2;
    dorsalFin.position.set(0, 0.88, 0.16);
    sharkBodyGroup.add(dorsalFin);

    const dorsalFin2 = new THREE.Mesh(createCurvedFinGeo(0.32, 0.42, 0.22, 0.04), sharkFinMat);
    dorsalFin2.rotation.y = Math.PI / 2;
    dorsalFin2.position.set(0, 0.42, -1.52);
    sharkBodyGroup.add(dorsalFin2);

    const pecFinGeo = createCurvedFinGeo(0.6, 1.38, 0.48, 0.06);
    const pelvicFinGeo = createCurvedFinGeo(0.3, 0.56, 0.24, 0.04);
    [-1, 1].forEach((side) => {
      const pec = new THREE.Mesh(pecFinGeo, sharkFinMat);
      pec.position.set(side * 0.68, -0.26, 0.36);
      pec.rotation.set(-0.24, side * -0.45, side * -1.16);
      sharkBodyGroup.add(pec);

      const pel = new THREE.Mesh(pelvicFinGeo, sharkFinMat);
      pel.position.set(side * 0.34, -0.28, -0.95);
      pel.rotation.set(-0.2, side * -0.35, side * -1.08);
      sharkBodyGroup.add(pel);
    });

    // Crescent caudal tail fin attached cleanly at the peduncle
    const caudalJoint = new THREE.Group();
    caudalJoint.position.set(0, 0.02, -2.62);
    sharkBodyGroup.add(caudalJoint);

    const tailUpper = new THREE.Mesh(createCurvedFinGeo(0.46, 1.28, 0.62, 0.055), sharkFinMat);
    tailUpper.rotation.y = Math.PI / 2;
    tailUpper.position.set(0, 0.48, -0.18);
    caudalJoint.add(tailUpper);

    const tailLower = new THREE.Mesh(createCurvedFinGeo(0.34, 0.84, 0.42, 0.05), sharkFinMat);
    tailLower.rotation.y = Math.PI / 2;
    tailLower.rotation.x = Math.PI;
    tailLower.position.set(0, -0.34, -0.06);
    caudalJoint.add(tailLower);

    // Sculpted upper & lower jaws with curved gumline + 2 clean rows of teeth
    const upperGum = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 10, 20, Math.PI), sharkGumMat);
    upperGum.rotation.x = Math.PI / 2;
    upperGum.position.set(0, -0.05, 1.18);
    sharkBodyGroup.add(upperGum);

    const sharkJaw = new THREE.Group();
    sharkJaw.position.set(0, -0.16, 0.92);
    sharkBodyGroup.add(sharkJaw);

    const jawArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.26, 0.068, 12, 22, Math.PI),
      underbellyMat
    );
    jawArc.rotation.x = Math.PI / 2;
    jawArc.position.set(0, -0.02, 0.24);
    sharkJaw.add(jawArc);

    const lowerGum = new THREE.Mesh(
      new THREE.TorusGeometry(0.255, 0.036, 8, 20, Math.PI),
      sharkGumMat
    );
    lowerGum.rotation.x = Math.PI / 2;
    lowerGum.position.set(0, 0.03, 0.24);
    sharkJaw.add(lowerGum);

    for (let row = 0; row < 2; row++) {
      const arcR = 0.27 - row * 0.035;
      for (let i = -4; i <= 4; i++) {
        const ang = (i / 4.2) * (Math.PI * 0.46);
        const tx = Math.sin(ang) * arcR;
        const tz = Math.cos(ang) * arcR;

        const topTooth = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.12 - row * 0.02, 5), pearlMat);
        topTooth.position.set(tx, -0.11, 1.18 + tz);
        topTooth.rotation.x = Math.PI;
        sharkBodyGroup.add(topTooth);

        const botTooth = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.105 - row * 0.02, 5), pearlMat);
        botTooth.position.set(tx * 0.92, 0.08, 0.24 + tz * 0.94);
        sharkJaw.add(botTooth);
      }
    }

    // === 4. TSUNAMI [E] — HIGH-RES GERSTNER CURLING WAVE ===
    const tsunamiGroup = new THREE.Group();
    tsunamiGroup.visible = false;
    scene.add(tsunamiGroup);

    const waveWidth = 9.5;
    const waveDepth = 5.4;
    const waveGeo = new THREE.PlaneGeometry(waveWidth, waveDepth, 48, 28);
    const wavePos = waveGeo.attributes.position;
    for (let i = 0; i < wavePos.count; i++) {
      const y = wavePos.getY(i);
      const v = Math.max(0, Math.min(1, (y + waveDepth / 2) / waveDepth));
      const heightVal = Math.pow(v, 0.85) * 4.4;
      const curlZ = Math.sin(v * Math.PI * 0.92) * 1.75 + Math.pow(Math.max(0, v - 0.55), 1.6) * 2.1;
      wavePos.setY(i, heightVal);
      wavePos.setZ(i, curlZ);
    }
    waveGeo.computeVertexNormals();

    const tsunamiMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 }
      },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying float vHeight;
        void main() {
          vUv = uv;
          vec3 p = position;
          float gerstner = sin(p.x * 1.4 + uTime * 5.2) * 0.18 + cos(p.x * 2.8 - uTime * 3.8) * 0.1;
          p.y += gerstner * uv.y;
          p.z += sin(uv.y * 5.5 - uTime * 6.5 + p.x * 0.6) * 0.18;
          vHeight = uv.y;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec2 vUv;
        varying float vHeight;
        void main() {
          vec3 deep = vec3(0.02, 0.28, 0.48);
          vec3 mid = vec3(0.08, 0.72, 0.92);
          vec3 crest = vec3(0.92, 0.99, 1.0);
          float foamNoise = sin(vUv.x * 36.0 + uTime * 6.0) * 0.5 + 0.5;
          float crestMask = smoothstep(0.68, 0.96, vHeight + foamNoise * 0.14);
          vec3 col = mix(deep, mid, smoothstep(0.0, 0.65, vHeight));
          col = mix(col, crest, crestMask);
          float edgeFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
          float a = (0.72 + crestMask * 0.28) * edgeFade * uOpacity;
          if (a < 0.02) discard;
          gl_FragColor = vec4(col, a);
        }
      `
    });
    const tsunamiMesh = new THREE.Mesh(waveGeo, tsunamiMat);
    tsunamiGroup.add(tsunamiMesh);

    const crestFoam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.56, waveWidth * 0.96, 20),
      foamMat
    );
    crestFoam.rotation.z = Math.PI / 2;
    crestFoam.position.set(0, 4.15, 1.35);
    tsunamiGroup.add(crestFoam);

    // === SHOCKWAVE RIPPLE POOL ===
    const shockwaves: {
      active: boolean;
      mesh: THREE.Mesh;
      mat: THREE.MeshBasicMaterial;
      scale: number;
      speed: number;
      alpha: number;
      fade: number;
    }[] = [];
    const shockwaveGeo = new THREE.RingGeometry(0.35, 0.58, 48);
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x4ef4ff,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(shockwaveGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.04;
      mesh.visible = false;
      scene.add(mesh);
      shockwaves.push({ active: false, mesh, mat, scale: 1, speed: 10, alpha: 0, fade: 2.2 });
    }
    const spawnShockwave = (x: number, z: number, colorHex: number, speed = 10) => {
      const sw = shockwaves.find((s) => !s.active) || shockwaves[0];
      sw.active = true;
      sw.scale = 0.6;
      sw.speed = speed;
      sw.alpha = 0.92;
      sw.fade = 1.9;
      sw.mat.color.setHex(colorHex);
      sw.mat.opacity = sw.alpha;
      sw.mesh.position.set(x, 0.04, z);
      sw.mesh.scale.setScalar(sw.scale);
      sw.mesh.visible = true;
    };

    // === POOLED WET TRAIL / IMPACT PUDDLE SYSTEM ===
    const wetTrails: {
      active: boolean;
      mesh: THREE.Mesh;
      mat: THREE.MeshBasicMaterial;
      age: number;
      life: number;
    }[] = [];
    const wetTrailGeo = new THREE.CircleGeometry(1.15, 24);
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x1680a8,
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(wetTrailGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.02;
      mesh.visible = false;
      scene.add(mesh);
      wetTrails.push({ active: false, mesh, mat, age: 0, life: 4.0 });
    }
    const spawnWetTrail = (x: number, z: number, scale = 1.0, life = 4.0) => {
      const wt = wetTrails.find((w) => !w.active) || wetTrails[0];
      wt.active = true;
      wt.age = 0;
      wt.life = life;
      wt.mesh.position.set(x, 0.022, z);
      wt.mesh.scale.set(scale, scale, 1);
      wt.mat.opacity = 0.38;
      wt.mesh.visible = true;
    };

    // === DAMPED HARMONIC SPRING HELPER (1/120s PHYSICS) ===
    const createSpring = (stiffness: number, damping: number, initial = 0) => ({
      value: initial,
      target: initial,
      vel: 0,
      stiffness,
      damping,
      step(dt: number) {
        const force = (this.target - this.value) * this.stiffness;
        this.vel = (this.vel + force * dt) * Math.max(0, 1 - this.damping * dt);
        this.value += this.vel * dt;
        return this.value;
      }
    });

    const hairSprings = hairPivots.map(() => ({
      rx: createSpring(42, 6.5, 0),
      rz: createSpring(38, 6.2, 0)
    }));
    const skirtSpringX = createSpring(34, 5.8, 0);
    const skirtSpringZ = createSpring(34, 5.8, 0);
    const impactFlashSpring = createSpring(140, 10, 0);
    const prevQueenPos = oceanQueen.position.clone();
    let prevQueenYaw = oceanQueen.rotation.y;

    // === CAMERA, CONTROLS & COMBAT DISPATCHER ===
    let giEnabled = true;
    let slowMoEnabled = false;
    let physicsAccum = 0;
    const FIXED_DT = 1 / 120;
    let combatState: 'idle' | 'slash' | 'snakes' | 'shark' | 'tsunami' = 'idle';
    let attackTimer = 0;
    let hitStopTimer = 0;
    let impactTriggered = false;
    let trauma = 0;
    let isDragging = false;
    let prev = { x: 0, y: 0 };
    let targetRot = { x: 0.14, y: 0.08 };
    let currentRot = { x: 0.14, y: 0.08 };
    let targetZoom = 5.4;
    let currentZoom = 5.4;
    const keys: Record<string, boolean> = {};
    const camFollow = new THREE.Vector3(0, 1.45, 0);
    const _fwd = new THREE.Vector3();
    const _right = new THREE.Vector3();
    const _tridentWorld = new THREE.Vector3();
    let walkPhase = 0;
    let lastMoving = false;

    const labels = {
      idle: 'Idle',
      slash: 'Tidal Slash [Space]',
      snakes: 'Sea Snakes [Q]',
      shark: 'Shark Bite [F]',
      tsunami: 'Tsunami [E]'
    };

    const triggerAttack = (type: 'slash' | 'snakes' | 'shark' | 'tsunami') => {
      if (combatState !== 'idle') return;
      combatState = type;
      attackTimer = 0;
      hitStopTimer = 0;
      impactTriggered = false;
      setCombatLabel(labels[type]);

      const fwdX = Math.sin(oceanQueen.rotation.y);
      const fwdZ = Math.cos(oceanQueen.rotation.y);

      if (type === 'slash') {
        tidalSlashGroup.visible = false;
      } else if (type === 'snakes') {
        snakeGroupRoot.position.set(
          oceanQueen.position.x + fwdX * 1.4,
          0,
          oceanQueen.position.z + fwdZ * 1.4
        );
        snakeGroupRoot.rotation.y = oceanQueen.rotation.y;
        snakeGroupRoot.visible = true;
        spawnShockwave(snakeGroupRoot.position.x, snakeGroupRoot.position.z, 0x4ef4ff, 9.5);
        burstSplash(snakeGroupRoot.position.x, 0.2, snakeGroupRoot.position.z, 28, 4.5);
      } else if (type === 'shark') {
        sharkRoot.position.set(
          oceanQueen.position.x + fwdX * 5.0,
          -1.8,
          oceanQueen.position.z + fwdZ * 5.0
        );
        sharkRoot.rotation.y = oceanQueen.rotation.y + Math.PI;
        sharkRoot.visible = true;
        spawnShockwave(sharkRoot.position.x, sharkRoot.position.z, 0xffffff, 11.5);
        burstSplash(sharkRoot.position.x, 0.2, sharkRoot.position.z, 34, 6.2);
      } else if (type === 'tsunami') {
        tsunamiGroup.position.set(
          oceanQueen.position.x + fwdX * 1.2,
          0,
          oceanQueen.position.z + fwdZ * 1.2
        );
        tsunamiGroup.rotation.y = oceanQueen.rotation.y;
        tsunamiGroup.scale.set(1, 0.1, 1);
        tsunamiGroup.visible = true;
        spawnShockwave(oceanQueen.position.x, oceanQueen.position.z, 0xffffff, 13.0);
        burstSplash(oceanQueen.position.x, 0.3, oceanQueen.position.z, 38, 6.5);
      }
    };

    controlsRef.current = {
      setGI: (v: boolean) => {
        giEnabled = v;
        setGiOn(v);
      },
      setWireframe: (v: boolean) => {
        allMaterials.forEach((m) => {
          (m as THREE.MeshStandardMaterial).wireframe = v;
        });
        setWireframeOn(v);
      },
      setSlowMo: (v: boolean) => {
        slowMoEnabled = v;
        setSlowMoOn(v);
      },
      triggerAttack,
      resetCamera: () => {
        targetRot = { x: 0.14, y: 0.08 };
        targetZoom = 5.4;
      }
    };

    const dom = renderer.domElement;
    const onDown = (e: PointerEvent) => {
      isDragging = true;
      prev = { x: e.clientX, y: e.clientY };
    };
    const onMove = (e: PointerEvent) => {
      if (!isDragging) return;
      targetRot.y -= (e.clientX - prev.x) * 0.008;
      targetRot.x = Math.max(-0.08, Math.min(0.75, targetRot.x + (e.clientY - prev.y) * 0.006));
      prev = { x: e.clientX, y: e.clientY };
    };
    const onUp = () => {
      isDragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      targetZoom = Math.max(2.6, Math.min(11.5, targetZoom + e.deltaY * 0.005));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (e.repeat) return;
      if (k === ' ') {
        e.preventDefault();
        triggerAttack('slash');
      } else if (k === 'q' || k === '2') {
        triggerAttack('snakes');
      } else if (k === 'f') {
        triggerAttack('shark');
      } else if (k === 'e') {
        triggerAttack('tsunami');
      } else if (k === 't') {
        controlsRef.current.setSlowMo(!slowMoEnabled);
      } else if (k === 'r') {
        controlsRef.current.resetCamera();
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

    const clock = new THREE.Clock();
    let frameId = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const rawDt = Math.min(clock.getDelta(), 0.05);
      const scaledDt = rawDt * (slowMoEnabled ? 0.25 : 1.0);
      const t = clock.elapsedTime;
      trauma = Math.max(0, trauma - scaledDt * 1.6);

      if (hitStopTimer > 0) {
        hitStopTimer = Math.max(0, hitStopTimer - rawDt);
      }
      const dt = hitStopTimer > 0 ? 0 : scaledDt;

      // Subtle living-water normal shimmer on shark
      causticsMaps.normalMap.offset.x += dt * 0.08;
      causticsMaps.normalMap.offset.y += dt * 0.05;

      // Fixed 1/120s physics step for secondary springs, momentum & wet trails
      physicsAccum = Math.min(0.1, physicsAccum + dt);
      while (physicsAccum >= FIXED_DT) {
        const vx = (oceanQueen.position.x - prevQueenPos.x) / Math.max(FIXED_DT, 1e-4);
        const vz = (oceanQueen.position.z - prevQueenPos.z) / Math.max(FIXED_DT, 1e-4);
        const yawVel = (oceanQueen.rotation.y - prevQueenYaw) / Math.max(FIXED_DT, 1e-4);
        const speed = Math.min(6, Math.hypot(vx, vz));

        prevQueenPos.copy(oceanQueen.position);
        prevQueenYaw = oceanQueen.rotation.y;

        skirtSpringX.target = -speed * 0.035;
        skirtSpringZ.target = THREE.MathUtils.clamp(yawVel * 0.04, -0.22, 0.22);
        skirtSpringX.step(FIXED_DT);
        skirtSpringZ.step(FIXED_DT);

        for (let i = 0; i < hairSprings.length; i++) {
          hairSprings[i].rx.target =
            0.05 + speed * 0.055 + Math.sin(t * 2.2 + i * 0.65) * 0.05;
          hairSprings[i].rz.target = THREE.MathUtils.clamp(-yawVel * 0.055, -0.28, 0.28);
          hairSprings[i].rx.step(FIXED_DT);
          hairSprings[i].rz.step(FIXED_DT);
        }

        impactFlashSpring.step(FIXED_DT);
        physicsAccum -= FIXED_DT;
      }

      slashWaveMat.uniforms.uTime.value += dt;
      tsunamiMat.uniforms.uTime.value += dt;
      causticMat.uniforms.uTime.value += dt;
      causticMat.uniforms.uBoost.value = THREE.MathUtils.lerp(
        causticMat.uniforms.uBoost.value,
        combatState !== 'idle' ? 0.9 : 0.0,
        dt * 5
      );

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

        oceanQueen.position.x += dx * 3.3 * dt;
        oceanQueen.position.z += dz * 3.3 * dt;

        const dist = Math.hypot(oceanQueen.position.x, oceanQueen.position.z);
        if (dist > 4.2) {
          oceanQueen.position.x = (oceanQueen.position.x / dist) * 4.2;
          oceanQueen.position.z = (oceanQueen.position.z / dist) * 4.2;
        }

        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - oceanQueen.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        oceanQueen.rotation.y += diff * Math.min(1, dt * 10);

        walkPhase += dt * 8.5;
        const sw = Math.sin(walkPhase);
        leftLeg.rotation.x = sw * 0.52;
        rightLeg.rotation.x = -sw * 0.52;
        leftArm.rotation.x = -0.22 - sw * 0.34;
        rightArm.rotation.x = -0.42 + sw * 0.22;
        torso.position.y = 0.74 + Math.abs(Math.cos(walkPhase)) * 0.04;
        skirtGroup.rotation.z = sw * 0.05;
      } else if (combatState === 'idle') {
        leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, 0.16);
        rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, 0.16);
        rightArm.rotation.set(
          THREE.MathUtils.lerp(rightArm.rotation.x, -0.42, 0.16),
          THREE.MathUtils.lerp(rightArm.rotation.y, -0.15, 0.16),
          THREE.MathUtils.lerp(rightArm.rotation.z, 0.18, 0.16)
        );
        leftArm.rotation.set(
          THREE.MathUtils.lerp(leftArm.rotation.x, -0.22, 0.16),
          THREE.MathUtils.lerp(leftArm.rotation.y, 0.16, 0.16),
          THREE.MathUtils.lerp(leftArm.rotation.z, -0.14, 0.16)
        );
        torso.rotation.set(
          THREE.MathUtils.lerp(torso.rotation.x, 0, 0.16),
          THREE.MathUtils.lerp(torso.rotation.y, 0, 0.16),
          0
        );
        torso.position.y = 0.74 + Math.sin(t * 2.1) * 0.02;
        skirtGroup.rotation.z = Math.sin(t * 1.9) * 0.03;
      } else {
        attackTimer += dt;
        const fwdX = Math.sin(oceanQueen.rotation.y);
        const fwdZ = Math.cos(oceanQueen.rotation.y);

        if (combatState === 'slash') {
          if (attackTimer < 0.22) {
            // Wind-up: waist/hips coil back, trident pulls behind, hair lags naturally via springs
            const p = attackTimer / 0.22;
            const ease = p * p * (3 - 2 * p);
            torso.rotation.y = THREE.MathUtils.lerp(0, -1.05, ease);
            torso.rotation.x = THREE.MathUtils.lerp(0, -0.1, ease);
            rightArm.rotation.set(
              THREE.MathUtils.lerp(-0.42, -1.05, ease),
              THREE.MathUtils.lerp(-0.15, -0.92, ease),
              THREE.MathUtils.lerp(0.18, 0.55, ease)
            );
            leftArm.rotation.set(
              THREE.MathUtils.lerp(-0.22, -0.58, ease),
              THREE.MathUtils.lerp(0.16, 0.62, ease),
              THREE.MathUtils.lerp(-0.14, -0.34, ease)
            );
            trident.rotation.x = THREE.MathUtils.lerp(Math.PI * 0.42, Math.PI * 0.22, ease);
            trident.rotation.z = THREE.MathUtils.lerp(0, -0.35, ease);
          } else if (attackTimer < 0.44) {
            // Strike chain: hips -> shoulder -> arm -> trident for heavy melee follow-through
            const p = (attackTimer - 0.22) / 0.22;
            const hipsP = Math.min(1, p * 1.45);
            const shoulderP = THREE.MathUtils.clamp((p - 0.12) * 1.55, 0, 1);
            const armP = THREE.MathUtils.clamp((p - 0.22) * 1.65, 0, 1);
            const tridentP = THREE.MathUtils.clamp((p - 0.32) * 1.85, 0, 1);

            const hEase = 1 - Math.pow(1 - hipsP, 2.4);
            const sEase = 1 - Math.pow(1 - shoulderP, 2.2);
            const aEase = 1 - Math.pow(1 - armP, 2.2);
            const tEase = 1 - Math.pow(1 - tridentP, 2.4);

            torso.rotation.y = THREE.MathUtils.lerp(-1.05, 1.12, hEase);
            torso.rotation.x = THREE.MathUtils.lerp(-0.1, 0.16, hEase);
            rightArm.rotation.set(
              THREE.MathUtils.lerp(-1.05, -0.78, aEase),
              THREE.MathUtils.lerp(-0.92, 1.18, sEase),
              THREE.MathUtils.lerp(0.55, 0.12, aEase)
            );
            leftArm.rotation.set(
              THREE.MathUtils.lerp(-0.58, -0.64, sEase),
              THREE.MathUtils.lerp(0.62, -0.46, sEase),
              -0.36
            );
            trident.rotation.x = THREE.MathUtils.lerp(Math.PI * 0.22, Math.PI * 0.62, tEase);
            trident.rotation.z = THREE.MathUtils.lerp(-0.35, 0.48, tEase);

            // Launch thin crescent blade right from the glowing trident tip
            if (!impactTriggered && tridentP > 0.35) {
              impactTriggered = true;
              hitStopTimer = 0.04;
              trauma = 0.54;
              impactFlashSpring.vel = 9;
              tridentTipMarker.getWorldPosition(_tridentWorld);
              tidalSlashGroup.position.set(_tridentWorld.x, Math.max(0.85, _tridentWorld.y), _tridentWorld.z);
              tidalSlashGroup.rotation.set(0.06, oceanQueen.rotation.y, 0.1);
              tidalSlashGroup.scale.set(0.82, 0.58, 0.85);
              tidalSlashGroup.visible = true;
              slashWaveMat.uniforms.uOpacity.value = 1.0;
              slashFoamEdgeMat.opacity = 0.95;
              slashProjState.active = true;
              slashProjState.age = 0;
              slashProjState.vx = fwdX * 13.8;
              slashProjState.vz = fwdZ * 13.8;
              spawnShockwave(tidalSlashGroup.position.x, tidalSlashGroup.position.z, 0x52f0ff, 10.5);
              burstSplash(tidalSlashGroup.position.x, tidalSlashGroup.position.y, tidalSlashGroup.position.z, 22, 4.8);
            }
          } else if (attackTimer < 0.8) {
            // Recovery: slight overshoot past target, then smooth settle back to idle
            const p = (attackTimer - 0.44) / 0.36;
            const overshoot = Math.sin(p * Math.PI) * (1 - p) * 0.22;
            torso.rotation.y = THREE.MathUtils.lerp(1.12 + overshoot, 0, p);
            torso.rotation.x = THREE.MathUtils.lerp(0.16, 0, p);
            rightArm.rotation.set(
              THREE.MathUtils.lerp(-0.78, -0.42, p),
              THREE.MathUtils.lerp(1.18 + overshoot * 1.1, -0.15, p),
              THREE.MathUtils.lerp(0.12, 0.18, p)
            );
            leftArm.rotation.set(
              THREE.MathUtils.lerp(-0.64, -0.22, p),
              THREE.MathUtils.lerp(-0.46, 0.16, p),
              THREE.MathUtils.lerp(-0.36, -0.14, p)
            );
            trident.rotation.x = THREE.MathUtils.lerp(Math.PI * 0.62 + overshoot * 0.4, Math.PI * 0.42, p);
            trident.rotation.z = THREE.MathUtils.lerp(0.48 + overshoot * 0.35, 0, p);
          } else {
            trident.rotation.x = Math.PI * 0.42;
            trident.rotation.z = 0;
            combatState = 'idle';
            setCombatLabel('Idle');
          }
        } else if (combatState === 'snakes') {
          whirlpoolMat.uniforms.uTime.value = t;
          whirlpoolRing.rotation.z += dt * 1.6;
          if (attackTimer < 0.42) {
            const p = attackTimer / 0.42;
            const ease = 1 - Math.pow(1 - p, 2);
            rightArm.rotation.x = -0.42 - Math.sin(p * Math.PI) * 1.15;
            seaSnakes.forEach((s) => {
              s.root.position.set(
                s.offsetX + Math.sin(t * 7 + s.phaseOffset) * 0.22,
                -1.6 + ease * 2.75,
                Math.cos(t * 5 + s.phaseOffset) * 0.18
              );
              s.root.rotation.x = THREE.MathUtils.lerp(-0.9, 0.12, ease);
              s.root.rotation.y = Math.sin(t * 8 + s.phaseOffset) * 0.22;
              s.jaw.rotation.x = 0.22;
              s.spineJoints.forEach((j, idx) => {
                j.rotation.y = Math.sin(t * 10 - idx * 0.52 + s.phaseOffset) * 0.28;
                j.rotation.x = Math.cos(t * 6 - idx * 0.45 + s.phaseOffset) * 0.12;
              });
            });
          } else if (attackTimer < 1.3) {
            const p = (attackTimer - 0.42) / 0.88;
            seaSnakes.forEach((s) => {
              const weave = Math.sin(t * 12 + s.phaseOffset) * 0.42;
              s.root.position.set(
                s.offsetX + weave,
                1.18 + Math.sin(p * Math.PI * 1.4 + s.phaseOffset) * 0.32,
                Math.sin(p * Math.PI * 0.65) * 4.4
              );
              s.root.rotation.x = 0.08 + Math.sin(t * 9 + s.phaseOffset) * 0.12;
              s.root.rotation.y = Math.cos(t * 12 + s.phaseOffset) * 0.26;
              s.jaw.rotation.x = 0.38 + Math.sin(t * 18) * 0.2;
              s.tongue.scale.z = 1.0 + Math.sin(t * 30) * 0.5;
              s.spineJoints.forEach((j, idx) => {
                const amp = 0.22 + (idx / SNAKE_SEGS) * 0.22;
                j.rotation.y = Math.sin(t * 14 - idx * 0.55 + s.phaseOffset) * amp;
                j.rotation.x = Math.sin(t * 8 - idx * 0.38 + s.phaseOffset) * 0.1;
              });
              if (Math.random() < 0.35) {
                emitSpray(
                  snakeGroupRoot.position.x + s.root.position.x,
                  s.root.position.y,
                  snakeGroupRoot.position.z + s.root.position.z,
                  (Math.random() - 0.5) * 2.2,
                  1.2 + Math.random() * 1.6,
                  (Math.random() - 0.5) * 2.2,
                  0.45
                );
              }
            });
            if (!impactTriggered && p > 0.52) {
              impactTriggered = true;
              trauma = 0.58;
              hitStopTimer = 0.045;
              impactFlashSpring.vel = 9;
              spawnShockwave(
                snakeGroupRoot.position.x + fwdX * 3.2,
                snakeGroupRoot.position.z + fwdZ * 3.2,
                0x4ef4ff,
                11.5
              );
            }
          } else if (attackTimer < 1.68) {
            const p = (attackTimer - 1.3) / 0.38;
            seaSnakes.forEach((s) => {
              s.root.position.y = THREE.MathUtils.lerp(1.15, -2.1, p * p);
              s.root.rotation.x = p * 0.85;
              s.spineJoints.forEach((j, idx) => {
                j.rotation.y = Math.sin(t * 13 - idx * 0.5 + s.phaseOffset) * 0.25;
              });
            });
          } else {
            snakeGroupRoot.visible = false;
            combatState = 'idle';
            setCombatLabel('Idle');
          }
        } else if (combatState === 'shark') {
          // Seamless continuous S-wave swimming flex across the sculpted shark hull
          const swimFreq = attackTimer < 0.38 ? 14 : 20;
          const posAttr = sharkBodyGeo.attributes.position;
          const arr = posAttr.array as Float32Array;
          for (let i = 0; i < arr.length; i += 3) {
            const bx = sharkBasePositions[i];
            const by = sharkBasePositions[i + 1];
            const bz = sharkBasePositions[i + 2];
            const bodyU = Math.max(0, Math.min(1, (1.95 - bz) / 4.65));
            const flexAmp = Math.pow(bodyU, 1.55) * 0.36;
            const waveX = Math.sin(t * swimFreq - bodyU * 4.4) * flexAmp;
            arr[i] = bx + waveX;
            arr[i + 1] = by;
            arr[i + 2] = bz;
          }
          posAttr.needsUpdate = true;
          caudalJoint.position.x = Math.sin(t * swimFreq - 4.4) * 0.34;
          caudalJoint.rotation.y = Math.cos(t * swimFreq - 4.4) * 0.32;

          if (attackTimer < 0.38) {
            const p = attackTimer / 0.38;
            sharkBodyGroup.visible = false;
            warningFin.visible = true;
            warningFin.position.set(
              Math.cos(p * Math.PI * 2) * 1.15,
              0.0,
              Math.sin(p * Math.PI * 2) * 1.15
            );
            warningFin.rotation.y = -p * Math.PI * 2;
            sharkRoot.position.y = 0;
          } else if (attackTimer < 0.82) {
            sharkBodyGroup.visible = true;
            warningFin.visible = false;
            const p = (attackTimer - 0.38) / 0.44;
            const ease = 1 - Math.pow(1 - p, 2.2);
            rightArm.rotation.x = -0.42 - ease * 0.9;
            sharkRoot.position.y = THREE.MathUtils.lerp(-2.2, 2.35, ease);
            sharkBodyGroup.rotation.x = THREE.MathUtils.lerp(-0.92, -0.14, ease);
            sharkBodyGroup.rotation.z = 0;
            sharkJaw.rotation.x = THREE.MathUtils.lerp(0.08, 0.78, ease);
          } else if (attackTimer < 1.15) {
            const p = (attackTimer - 0.82) / 0.33;
            sharkJaw.rotation.x = THREE.MathUtils.lerp(0.78, 0.02, Math.min(1, p * 4.8));
            sharkBodyGroup.rotation.z = p * 0.85;
            if (!impactTriggered) {
              impactTriggered = true;
              hitStopTimer = 0.08;
              trauma = 0.88;
              impactFlashSpring.vel = 12;
              spawnShockwave(sharkRoot.position.x, sharkRoot.position.z, 0xffffff, 13.5);
              spawnWetTrail(sharkRoot.position.x, sharkRoot.position.z, 1.5, 4.5);
              burstSplash(sharkRoot.position.x, 1.5, sharkRoot.position.z, 46, 7.2);
            }
          } else if (attackTimer < 1.72) {
            const p = (attackTimer - 1.15) / 0.57;
            sharkRoot.position.y = THREE.MathUtils.lerp(2.35, -2.6, p * p);
            sharkBodyGroup.rotation.x = THREE.MathUtils.lerp(-0.14, 0.96, p);
          } else {
            sharkBodyGroup.visible = true;
            warningFin.visible = false;
            sharkRoot.visible = false;
            combatState = 'idle';
            setCombatLabel('Idle');
          }
        } else if (combatState === 'tsunami') {
          if (attackTimer < 0.35) {
            const p = attackTimer / 0.35;
            oceanQueen.position.y = Math.sin(p * Math.PI) * 0.85;
            rightArm.rotation.x = -0.42 - p * 1.9;
            leftArm.rotation.x = -0.22 - p * 1.7;
            tsunamiGroup.scale.set(1, Math.max(0.1, p), 1);
            tsunamiMat.uniforms.uOpacity.value = p * 0.95;
          } else if (attackTimer < 1.65) {
            oceanQueen.position.y = 0;
            const p = (attackTimer - 0.35) / 1.3;
            tsunamiGroup.position.x = oceanQueen.position.x + fwdX * (1.2 + p * 8.2);
            tsunamiGroup.position.z = oceanQueen.position.z + fwdZ * (1.2 + p * 8.2);
            tsunamiGroup.scale.set(1 + p * 0.25, 1.0 - p * 0.28, 1);
            tsunamiMat.uniforms.uOpacity.value = Math.max(0, 0.95 * (1 - p * 0.65));
            trauma = Math.max(trauma, 0.68 * (1 - p * 0.5));
            if (Math.random() < 0.85) {
              emitSpray(
                tsunamiGroup.position.x + (Math.random() - 0.5) * waveWidth * 0.8,
                3.4 * tsunamiGroup.scale.y,
                tsunamiGroup.position.z + (Math.random() - 0.5) * 1.5,
                fwdX * 3.5 + (Math.random() - 0.5) * 2.5,
                1.5 + Math.random() * 2.8,
                fwdZ * 3.5 + (Math.random() - 0.5) * 2.5,
                0.65,
                7.2,
                0.9,
                0.99,
                1.0
              );
            }
            if (!impactTriggered && p > 0.25) {
              impactTriggered = true;
              spawnShockwave(tsunamiGroup.position.x, tsunamiGroup.position.z, 0x52f0ff, 14.0);
              spawnWetTrail(tsunamiGroup.position.x, tsunamiGroup.position.z, 2.2, 5.0);
            }
          } else {
            oceanQueen.position.y = 0;
            tsunamiGroup.visible = false;
            combatState = 'idle';
            setCombatLabel('Idle');
          }
        }
      }

      // Independent Tidal Slash projectile update
      if (slashProjState.active) {
        slashProjState.age += dt;
        tidalSlashGroup.position.x += slashProjState.vx * dt;
        tidalSlashGroup.position.z += slashProjState.vz * dt;
        const wp = slashProjState.age / slashProjState.life;
        tidalSlashGroup.scale.set(0.82 + wp * 0.9, Math.max(0.28, 0.58 - wp * 0.22), 0.85 + wp * 0.6);
        const fade = Math.max(0, 1.0 - wp * 1.15);
        slashWaveMat.uniforms.uOpacity.value = fade;
        slashFoamEdgeMat.opacity = fade * 0.92;
        if (Math.random() < 0.75) {
          emitSpray(
            tidalSlashGroup.position.x + (Math.random() - 0.5) * 1.6,
            tidalSlashGroup.position.y + (Math.random() - 0.5) * 0.25,
            tidalSlashGroup.position.z + (Math.random() - 0.5) * 1.2,
            (Math.random() - 0.5) * 2.4,
            1.2 + Math.random() * 1.8,
            (Math.random() - 0.5) * 2.4,
            0.42
          );
        }
        if (slashProjState.age >= slashProjState.life) {
          // Break apart into crisp water droplets at the end of its flight
          burstSplash(
            tidalSlashGroup.position.x,
            tidalSlashGroup.position.y,
            tidalSlashGroup.position.z,
            34,
            5.6
          );
          slashProjState.active = false;
          tidalSlashGroup.visible = false;
        }
      }

      // Update shockwave rings
      for (const sw of shockwaves) {
        if (!sw.active) continue;
        sw.scale += sw.speed * dt;
        sw.alpha -= sw.fade * dt;
        sw.mesh.scale.setScalar(sw.scale);
        sw.mat.opacity = Math.max(0, sw.alpha);
        if (sw.alpha <= 0) {
          sw.active = false;
          sw.mesh.visible = false;
        }
      }

      // Update combat spray particles
      for (let i = 0; i < MAX_SPRAY; i++) {
        const p = spState[i];
        if (!p.active) {
          spPosArr[i * 3 + 1] = -50;
          continue;
        }
        p.age += dt;
        if (p.age >= p.life) {
          p.active = false;
          spPosArr[i * 3 + 1] = -50;
          continue;
        }
        p.vy -= p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        spPosArr[i * 3] = p.x;
        spPosArr[i * 3 + 1] = p.y;
        spPosArr[i * 3 + 2] = p.z;
        const fade = 1 - p.age / p.life;
        spColArr[i * 3] = p.r * fade;
        spColArr[i * 3 + 1] = p.g * fade;
        spColArr[i * 3 + 2] = p.b * fade;
      }
      spGeo.attributes.position.needsUpdate = true;
      spGeo.attributes.color.needsUpdate = true;

      hairPivots.forEach((hp, idx) => {
        hp.group.rotation.x = hairSprings[idx].rx.value;
        hp.group.rotation.z = hairSprings[idx].rz.value;
      });
      skirtGroup.rotation.x = skirtSpringX.value;
      skirtGroup.rotation.z = skirtSpringZ.value;

      for (const wt of wetTrails) {
        if (!wt.active) continue;
        wt.age += dt;
        const p = wt.age / wt.life;
        wt.mat.opacity = Math.max(0, 0.38 * (1 - p));
        if (p >= 1) {
          wt.active = false;
          wt.mesh.visible = false;
        }
      }

      const ba = bGeo.attributes.position.array as Float32Array;
      for (let i = 1; i < ba.length; i += 3) {
        ba[i] += dt * 0.45;
        if (ba[i] > 5.6) ba[i] = 0.08;
      }
      bGeo.attributes.position.needsUpdate = true;

      currentRot.x += (targetRot.x - currentRot.x) * 0.1;
      currentRot.y += (targetRot.y - currentRot.y) * 0.1;
      currentZoom += (targetZoom - currentZoom) * 0.1;
      camFollow.x = THREE.MathUtils.lerp(camFollow.x, oceanQueen.position.x, 0.12);
      camFollow.z = THREE.MathUtils.lerp(camFollow.z, oceanQueen.position.z, 0.12);

      const shakePow = trauma * trauma;
      camera.position.set(
        camFollow.x +
          Math.sin(currentRot.y) * Math.cos(currentRot.x) * currentZoom +
          shakePow * 0.28 * (Math.random() - 0.5),
        Math.max(
          0.6,
          Math.sin(currentRot.x) * currentZoom + 1.55 + shakePow * 0.28 * (Math.random() - 0.5)
        ),
        camFollow.z + Math.cos(currentRot.y) * Math.cos(currentRot.x) * currentZoom
      );
      camera.lookAt(camFollow);

      const giMult = giEnabled ? 1.0 : 0.2;
      hemiLight.intensity = 1.35 * giMult + 0.25;
      tridentTipMarker.getWorldPosition(_tridentWorld);
      tridentLight.position.copy(_tridentWorld);
      tridentLight.intensity = (2.6 + Math.sin(t * 3.0) * 0.55) * giMult;
      fxLight.intensity =
        ((combatState !== 'idle' ? 2.4 : 0) + impactFlashSpring.value * 4.0) * giMult;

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
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
      envTex.dispose();
      renderer.dispose();
    };
  }, []);

  const statusText = `${combatLabel} · ${moveState} · WASD Move · [Space] Tidal Slash · [Q] Sea Snakes · [F] Shark Bite · [E] Tsunami · [T] Slow-Mo`;
  const giLabel = giOn ? 'GI Bounce: ON' : 'GI Bounce: OFF';
  const wireLabel = wireframeOn ? 'Wireframe: ON' : 'Wireframe: OFF';
  const slowMoLabel = slowMoOn ? 'Slow-Mo 0.25x: ON' : 'Slow-Mo [T]';

  return React.createElement(
    'div',
    { className: 'relative w-full h-screen overflow-hidden bg-slate-950 select-none' },
    React.createElement('div', { ref: mountRef, className: 'w-full h-full' }),
    React.createElement(
      'div',
      {
        className:
          'fixed top-4 left-4 px-4 py-2.5 rounded-xl bg-slate-950/60 backdrop-blur-md border border-cyan-400/35 shadow-xl'
      },
      React.createElement(
        'div',
        { className: 'text-xs font-bold tracking-[0.2em] uppercase text-cyan-300' },
        'Ocean Queen — Sovereign of the Deep'
      ),
      React.createElement('div', { className: 'text-[10px] text-cyan-100/80 mt-0.5' }, statusText)
    ),
    React.createElement(
      'div',
      {
        className:
          'fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-2xl bg-slate-950/65 backdrop-blur-md border border-cyan-400/25 shadow-2xl'
      },
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => controlsRef.current.triggerAttack('slash'),
          className:
            'px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-cyan-500/25 hover:bg-cyan-400/35 border border-cyan-300/50 text-cyan-100 transition'
        },
        'Tidal Slash [Space]'
      ),
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => controlsRef.current.triggerAttack('snakes'),
          className:
            'px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-teal-500/25 hover:bg-teal-400/35 border border-teal-300/50 text-teal-100 transition'
        },
        'Sea Snakes [Q]'
      ),
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => controlsRef.current.triggerAttack('shark'),
          className:
            'px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-sky-500/25 hover:bg-sky-400/35 border border-sky-300/50 text-sky-100 transition'
        },
        'Shark Bite [F]'
      ),
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => controlsRef.current.triggerAttack('tsunami'),
          className:
            'px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-blue-500/30 hover:bg-blue-400/40 border border-blue-300/60 text-blue-100 transition'
        },
        'Tsunami [E]'
      ),
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => controlsRef.current.setGI(!giOn),
          className: `px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition ${
            giOn
              ? 'bg-emerald-500/25 border-emerald-300/50 text-emerald-100'
              : 'bg-white/5 border-white/10 text-slate-300'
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
            wireframeOn
              ? 'bg-violet-500/30 border-violet-300/60 text-violet-100'
              : 'bg-white/5 border-white/10 text-slate-300'
          }`
        },
        wireLabel
      ),
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => controlsRef.current.setSlowMo(!slowMoOn),
          className: `px-3 py-1.5 rounded-xl text-[11px] font-semibold border transition ${
            slowMoOn
              ? 'bg-amber-400/30 border-amber-300/70 text-amber-200'
              : 'bg-white/5 border-white/10 text-slate-300'
          }`
        },
        slowMoLabel
      ),
      React.createElement(
        'button',
        {
          type: 'button',
          onClick: () => controlsRef.current.resetCamera(),
          className:
            'px-3 py-1.5 rounded-xl text-[11px] font-semibold bg-white/5 hover:bg-white/15 border border-white/10 text-slate-200 transition'
        },
        'Reset Cam'
      )
    )
  );
}