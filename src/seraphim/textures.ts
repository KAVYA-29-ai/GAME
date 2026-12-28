import * as THREE from 'three';

/**
 * Sobel tangent-space normal map generator from a greyscale height canvas.
 */
export function heightToNormalMap(heightCanvas: HTMLCanvasElement, strength = 1.4): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = w;
  normalCanvas.height = h;
  const nCtx = normalCanvas.getContext('2d')!;
  const dstImg = nCtx.createImageData(w, h);
  const dst = dstImg.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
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
  const tex = new THREE.CanvasTexture(normalCanvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Detailed ivory bird-feather PBR map set (#e8e4dc).
 * Raised central shaft (rachis), fine angled barbs, and soft overlap shadow lines along edges/base.
 */
export function createFeatherTextureMaps(anisotropy = 8) {
  const w = 512;
  const h = 1024;
  const albedo = document.createElement('canvas');
  const height = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = height.width = rough.width = w;
  albedo.height = height.height = rough.height = h;

  const aCtx = albedo.getContext('2d')!;
  const hCtx = height.getContext('2d')!;
  const rCtx = rough.getContext('2d')!;

  // Warm ivory #e8e4dc base with deeper root shadow where upper feather rows overlap
  const baseGrad = aCtx.createLinearGradient(0, h, 0, 0);
  baseGrad.addColorStop(0.0, '#c0b8aa');
  baseGrad.addColorStop(0.16, '#d6d0c4');
  baseGrad.addColorStop(0.55, '#e8e4dc');
  baseGrad.addColorStop(1.0, '#edeae2');
  aCtx.fillStyle = baseGrad;
  aCtx.fillRect(0, 0, w, h);

  // Soft lateral AO shadow line along overlapping feather borders
  const edgeGrad = aCtx.createLinearGradient(0, 0, w, 0);
  edgeGrad.addColorStop(0.0, 'rgba(130, 120, 108, 0.42)');
  edgeGrad.addColorStop(0.14, 'rgba(165, 155, 140, 0.16)');
  edgeGrad.addColorStop(0.32, 'rgba(255, 255, 255, 0.0)');
  edgeGrad.addColorStop(0.5, 'rgba(248, 245, 238, 0.12)');
  edgeGrad.addColorStop(0.68, 'rgba(255, 255, 255, 0.0)');
  edgeGrad.addColorStop(0.86, 'rgba(165, 155, 140, 0.16)');
  edgeGrad.addColorStop(1.0, 'rgba(130, 120, 108, 0.42)');
  aCtx.fillStyle = edgeGrad;
  aCtx.fillRect(0, 0, w, h);

  hCtx.fillStyle = '#787878';
  hCtx.fillRect(0, 0, w, h);

  // ~0.70 roughness base (179/255)
  rCtx.fillStyle = '#b3b3b3';
  rCtx.fillRect(0, 0, w, h);

  // Fine sculpted barbs angling gracefully upward-outward from the rachis
  for (let i = 0; i < 820; i++) {
    const t = i / 820;
    const y = t * h;
    const spread = 20 + Math.sin(t * Math.PI) * 268;
    const isHighlight = i % 2 === 0;
    const alpha = 0.14 + Math.random() * 0.14;

    [-1, 1].forEach((side) => {
      const xEnd = w * 0.5 + side * spread;
      const yEnd = y - (46 + Math.random() * 38) * (0.38 + 0.62 * (1 - t * 0.35));

      aCtx.strokeStyle = isHighlight
        ? `rgba(246, 243, 236, ${alpha * 0.65})`
        : `rgba(154, 146, 134, ${alpha * 0.58})`;
      aCtx.lineWidth = 1.0 + Math.random() * 1.4;
      aCtx.beginPath();
      aCtx.moveTo(w * 0.5, y);
      aCtx.quadraticCurveTo(w * 0.5 + side * spread * 0.48, y - 16, xEnd, yEnd);
      aCtx.stroke();

      hCtx.strokeStyle = isHighlight ? 'rgba(205, 205, 205, 0.36)' : 'rgba(65, 65, 65, 0.34)';
      hCtx.lineWidth = 1.3;
      hCtx.beginPath();
      hCtx.moveTo(w * 0.5, y);
      hCtx.quadraticCurveTo(w * 0.5 + side * spread * 0.48, y - 16, xEnd, yEnd);
      hCtx.stroke();
    });
  }

  // Distinct raised central shaft (rachis) tapering cleanly toward the tip
  for (let y = h; y > 24; y -= 2) {
    const v = 1 - y / h;
    const halfW = THREE.MathUtils.lerp(10, 2.2, v);
    aCtx.fillStyle = 'rgba(238, 233, 224, 0.9)';
    aCtx.fillRect(w * 0.5 - halfW, y, halfW * 2, 2.5);
    aCtx.fillStyle = 'rgba(138, 128, 114, 0.35)';
    aCtx.fillRect(w * 0.5 - halfW - 2, y, 2, 2.5);
    aCtx.fillRect(w * 0.5 + halfW, y, 2, 2.5);

    hCtx.fillStyle = 'rgba(248, 248, 248, 0.92)';
    hCtx.fillRect(w * 0.5 - halfW * 0.9, y, halfW * 1.8, 2.5);

    rCtx.fillStyle = 'rgba(128, 128, 128, 0.72)';
    rCtx.fillRect(w * 0.5 - halfW * 0.8, y, halfW * 1.6, 2.5);
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = heightToNormalMap(height, 1.05);
  const roughnessMap = new THREE.CanvasTexture(rough);
  [map, normalMap, roughnessMap].forEach((t) => {
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = anisotropy;
  });

  return { map, normalMap, roughnessMap };
}

/**
 * Darker antique forged gold texture set with sacred engravings, patina recesses, and micro-scratches.
 */
export function createGoldTextureMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const height = document.createElement('canvas');
  const rough = document.createElement('canvas');
  [albedo, height, rough].forEach((c) => {
    c.width = size;
    c.height = size;
  });

  const aCtx = albedo.getContext('2d')!;
  const hCtx = height.getContext('2d')!;
  const rCtx = rough.getContext('2d')!;

  // Rich antique bronze-gold gradient (never lemon yellow)
  const grad = aCtx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0.0, '#b5883a');
  grad.addColorStop(0.35, '#8f6422');
  grad.addColorStop(0.68, '#c29342');
  grad.addColorStop(1.0, '#7c551c');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  hCtx.fillStyle = '#888888';
  hCtx.fillRect(0, 0, size, size);

  // Base roughness ~0.30 (76/255)
  rCtx.fillStyle = '#4c4c4c';
  rCtx.fillRect(0, 0, size, size);

  // Fine horizontal brushed grain + authentic micro-scratches
  for (let i = 0; i < 820; i++) {
    const y = Math.random() * size;
    aCtx.fillStyle = i % 2 === 0 ? 'rgba(235, 198, 118, 0.08)' : 'rgba(52, 32, 8, 0.12)';
    aCtx.fillRect(0, y, size, 1 + Math.random() * 1.4);
    hCtx.fillStyle = i % 2 === 0 ? 'rgba(165,165,165,0.14)' : 'rgba(85,85,85,0.16)';
    hCtx.fillRect(0, y, size, 1.1);
    rCtx.fillStyle = i % 2 === 0 ? 'rgba(98,98,98,0.18)' : 'rgba(42,42,42,0.18)';
    rCtx.fillRect(0, y, size, 1.1);
  }

  // Diagonal wear scratches
  for (let i = 0; i < 160; i++) {
    const sx = Math.random() * size;
    const sy = Math.random() * size;
    const len = 14 + Math.random() * 48;
    const ang = (Math.random() - 0.5) * 0.9;
    aCtx.strokeStyle = 'rgba(240, 210, 145, 0.14)';
    aCtx.lineWidth = 0.8 + Math.random() * 0.7;
    aCtx.beginPath();
    aCtx.moveTo(sx, sy);
    aCtx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    aCtx.stroke();

    hCtx.strokeStyle = 'rgba(45,45,45,0.35)';
    hCtx.lineWidth = 1.0;
    hCtx.beginPath();
    hCtx.moveTo(sx, sy);
    hCtx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    hCtx.stroke();

    rCtx.strokeStyle = 'rgba(128,128,128,0.35)';
    rCtx.lineWidth = 1.2;
    rCtx.beginPath();
    rCtx.moveTo(sx, sy);
    rCtx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    rCtx.stroke();
  }

  // Deep antique patina border channels & engraved geometric sacred scrollwork
  const grooveYs = [42, 62, size - 62, size - 42];
  grooveYs.forEach((gy) => {
    aCtx.fillStyle = 'rgba(42, 24, 6, 0.55)';
    aCtx.fillRect(0, gy - 3, size, 6);
    hCtx.fillStyle = 'rgba(30, 30, 30, 0.85)';
    hCtx.fillRect(0, gy - 3, size, 6);
    rCtx.fillStyle = 'rgba(155, 155, 155, 0.8)';
    rCtx.fillRect(0, gy - 3, size, 6);
  });

  // Engraved chevrons, beading & diamonds wrapping continuously around the band
  for (let x = 0; x < size; x += 32) {
    // Border rivets
    aCtx.fillStyle = 'rgba(225, 185, 102, 0.45)';
    hCtx.fillStyle = 'rgba(235, 235, 235, 0.78)';
    [22, size - 22].forEach((ry) => {
      aCtx.beginPath();
      aCtx.arc(x + 16, ry, 5.5, 0, Math.PI * 2);
      aCtx.fill();
      hCtx.beginPath();
      hCtx.arc(x + 16, ry, 5.5, 0, Math.PI * 2);
      hCtx.fill();
    });

    // Recessed chevron filigree along top & bottom edges
    aCtx.strokeStyle = 'rgba(48, 28, 6, 0.52)';
    hCtx.strokeStyle = 'rgba(28, 28, 28, 0.72)';
    rCtx.strokeStyle = 'rgba(152, 152, 152, 0.72)';
    aCtx.lineWidth = hCtx.lineWidth = rCtx.lineWidth = 2.4;

    [aCtx, hCtx, rCtx].forEach((ctx) => {
      ctx.beginPath();
      ctx.moveTo(x, 84);
      ctx.lineTo(x + 16, 114);
      ctx.lineTo(x + 32, 84);
      ctx.moveTo(x, size - 84);
      ctx.lineTo(x + 16, size - 114);
      ctx.lineTo(x + 32, size - 84);
      ctx.stroke();

      // Subtle center lozenge diamond
      ctx.beginPath();
      ctx.moveTo(x + 16, size * 0.5 - 32);
      ctx.lineTo(x + 28, size * 0.5);
      ctx.lineTo(x + 16, size * 0.5 + 32);
      ctx.lineTo(x + 4, size * 0.5);
      ctx.closePath();
      ctx.stroke();
    });
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(height);
  const roughnessMap = new THREE.CanvasTexture(rough);
  [map, bumpMap, roughnessMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
  });

  return { map, bumpMap, roughnessMap };
}

/**
 * Detailed realistic almond eye texture (shadowed cream sclera, rich brown striated iris, black pupil, dual catchlights).
 */
export function createEyeTexture(anisotropy = 8): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;

  const cx = size / 2;
  const cy = size / 2;

  // Natural shadowed ivory sclera (never flat neon white)
  const sclera = ctx.createRadialGradient(cx, cy, 78, cx, cy, 248);
  sclera.addColorStop(0.0, '#f4f0e8');
  sclera.addColorStop(0.65, '#dcd5c7');
  sclera.addColorStop(0.88, '#a69a88');
  sclera.addColorStop(1.0, '#443528');
  ctx.fillStyle = sclera;
  ctx.fillRect(0, 0, size, size);

  // Subtle organic scleral vessels near outer corners
  for (let i = 0; i < 16; i++) {
    const side = i < 8 ? -1 : 1;
    ctx.strokeStyle = 'rgba(130, 62, 52, 0.16)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + side * 238, cy + (Math.random() - 0.5) * 90);
    ctx.quadraticCurveTo(
      cx + side * 175,
      cy + (Math.random() - 0.5) * 70,
      cx + side * 128,
      cy + (Math.random() - 0.5) * 45
    );
    ctx.stroke();
  }

  // Deep upper/lower eyelid cast shadow framing
  const lid = ctx.createRadialGradient(cx, cy * 1.07, 118, cx, cy, 250);
  lid.addColorStop(0.0, 'rgba(0,0,0,0)');
  lid.addColorStop(0.72, 'rgba(30, 18, 10, 0.34)');
  lid.addColorStop(1.0, 'rgba(16, 10, 6, 0.85)');
  ctx.fillStyle = lid;
  ctx.fillRect(0, 0, size, size);

  // Detailed deep brown-to-amber striated iris
  const irisR = 118;
  const iris = ctx.createRadialGradient(cx, cy, 24, cx, cy, irisR);
  iris.addColorStop(0.0, '#140c06');
  iris.addColorStop(0.32, '#3d2410');
  iris.addColorStop(0.58, '#6e421d');
  iris.addColorStop(0.80, '#8d5928');
  iris.addColorStop(0.93, '#2d1a0b');
  iris.addColorStop(1.0, '#140b05');
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.fill();

  // Dense fine radial iris stroma fibers
  for (let i = 0; i < 140; i++) {
    const a = (i / 140) * Math.PI * 2;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(196, 142, 74, 0.32)' : 'rgba(26, 14, 4, 0.36)';
    ctx.lineWidth = 1.8 + (i % 2) * 0.8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 42, cy + Math.sin(a) * 42);
    ctx.lineTo(cx + Math.cos(a) * (irisR - 8), cy + Math.sin(a) * (irisR - 8));
    ctx.stroke();
  }

  // Sharp deep obsidian pupil
  ctx.fillStyle = '#070504';
  ctx.beginPath();
  ctx.arc(cx, cy, 48, 0, Math.PI * 2);
  ctx.fill();

  // Crisp upper-left studio catchlight + tiny warm bounce glint
  ctx.fillStyle = 'rgba(255, 253, 248, 0.96)';
  ctx.beginPath();
  ctx.ellipse(cx - 32, cy - 34, 22, 14, -0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 232, 178, 0.62)';
  ctx.beginPath();
  ctx.arc(cx + 36, cy + 30, 8, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Dark Seraphim (Fallen Ophanim) weathered bone-charcoal feather PBR texture set.
 */
export function createDarkFeatherTextureMaps(anisotropy = 8) {
  const w = 512;
  const h = 1024;
  const albedo = document.createElement('canvas');
  const height = document.createElement('canvas');
  const rough = document.createElement('canvas');
  albedo.width = height.width = rough.width = w;
  albedo.height = height.height = rough.height = h;

  const aCtx = albedo.getContext('2d')!;
  const hCtx = height.getContext('2d')!;
  const rCtx = rough.getContext('2d')!;

  const baseGrad = aCtx.createLinearGradient(0, h, 0, 0);
  baseGrad.addColorStop(0.0, '#161114');
  baseGrad.addColorStop(0.28, '#2b2326');
  baseGrad.addColorStop(0.72, '#4a3e3c');
  baseGrad.addColorStop(1.0, '#6a5854');
  aCtx.fillStyle = baseGrad;
  aCtx.fillRect(0, 0, w, h);

  hCtx.fillStyle = '#787878';
  hCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#c4c4c4';
  rCtx.fillRect(0, 0, w, h);

  for (let i = 0; i < 820; i++) {
    const t = i / 820;
    const y = t * h;
    const spread = 20 + Math.sin(t * Math.PI) * 268;
    const isHighlight = i % 2 === 0;
    const alpha = 0.2 + Math.random() * 0.16;

    [-1, 1].forEach((side) => {
      const xEnd = w * 0.5 + side * spread;
      const yEnd = y - (46 + Math.random() * 38) * (0.38 + 0.62 * (1 - t * 0.35));

      aCtx.strokeStyle = isHighlight
        ? `rgba(138, 120, 112, ${alpha * 0.68})`
        : `rgba(18, 12, 14, ${alpha * 0.85})`;
      aCtx.lineWidth = 1.1 + Math.random() * 1.5;
      aCtx.beginPath();
      aCtx.moveTo(w * 0.5, y);
      aCtx.quadraticCurveTo(w * 0.5 + side * spread * 0.48, y - 16, xEnd, yEnd);
      aCtx.stroke();

      hCtx.strokeStyle = isHighlight ? 'rgba(210, 210, 210, 0.42)' : 'rgba(55, 55, 55, 0.4)';
      hCtx.lineWidth = 1.4;
      hCtx.beginPath();
      hCtx.moveTo(w * 0.5, y);
      hCtx.quadraticCurveTo(w * 0.5 + side * spread * 0.48, y - 16, xEnd, yEnd);
      hCtx.stroke();
    });
  }

  for (let y = h; y > 24; y -= 2) {
    const v = 1 - y / h;
    const halfW = THREE.MathUtils.lerp(10, 2.2, v);
    aCtx.fillStyle = 'rgba(116, 100, 94, 0.9)';
    aCtx.fillRect(w * 0.5 - halfW, y, halfW * 2, 2.5);
    hCtx.fillStyle = 'rgba(248, 248, 248, 0.92)';
    hCtx.fillRect(w * 0.5 - halfW * 0.9, y, halfW * 1.8, 2.5);
    rCtx.fillStyle = 'rgba(130, 130, 130, 0.72)';
    rCtx.fillRect(w * 0.5 - halfW * 0.8, y, halfW * 1.6, 2.5);
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  const normalMap = heightToNormalMap(height, 1.25);
  const roughnessMap = new THREE.CanvasTexture(rough);
  [map, normalMap, roughnessMap].forEach((t) => {
    t.wrapS = THREE.ClampToEdgeWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = anisotropy;
  });

  return { map, normalMap, roughnessMap };
}

/**
 * Blackened obsidian-iron & bone-silver engraved texture for Dark Ophanim rings.
 */
export function createDarkIronTextureMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const height = document.createElement('canvas');
  const rough = document.createElement('canvas');
  [albedo, height, rough].forEach((c) => {
    c.width = size;
    c.height = size;
  });

  const aCtx = albedo.getContext('2d')!;
  const hCtx = height.getContext('2d')!;
  const rCtx = rough.getContext('2d')!;

  aCtx.fillStyle = '#2a2224';
  aCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#686868';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    aCtx.fillStyle = i % 2 === 0 ? 'rgba(92, 76, 74, 0.14)' : 'rgba(12, 8, 10, 0.24)';
    aCtx.fillRect(x, y, 2 + Math.random() * 8, 2);
  }

  // Etched dark-bone band markings
  for (let x = 16; x < size; x += 36) {
    aCtx.strokeStyle = 'rgba(148, 126, 118, 0.35)';
    aCtx.lineWidth = 2;
    aCtx.strokeRect(x, size * 0.28, 20, size * 0.44);
    hCtx.strokeStyle = 'rgba(40, 40, 40, 0.65)';
    hCtx.lineWidth = 2;
    hCtx.strokeRect(x, size * 0.28, 20, size * 0.44);
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(height);
  const roughnessMap = new THREE.CanvasTexture(rough);
  [map, bumpMap, roughnessMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
  });

  return { map, bumpMap, roughnessMap };
}

/**
 * Glowing blood-crimson eye texture with dark slit pupil for Dark Seraphim.
 */
export function createBloodEyeTexture(anisotropy = 8): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const sclera = ctx.createRadialGradient(cx, cy, 70, cx, cy, 248);
  sclera.addColorStop(0.0, '#2a181a');
  sclera.addColorStop(0.7, '#180c0e');
  sclera.addColorStop(1.0, '#090405');
  ctx.fillStyle = sclera;
  ctx.fillRect(0, 0, size, size);

  const irisR = 128;
  const iris = ctx.createRadialGradient(cx, cy, 22, cx, cy, irisR);
  iris.addColorStop(0.0, '#2b0204');
  iris.addColorStop(0.35, '#a81218');
  iris.addColorStop(0.68, '#ff2e22');
  iris.addColorStop(0.9, '#6e080c');
  iris.addColorStop(1.0, '#140203');
  ctx.fillStyle = iris;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 110, 80, 0.35)' : 'rgba(40, 2, 4, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 38, cy + Math.sin(a) * 38);
    ctx.lineTo(cx + Math.cos(a) * (irisR - 8), cy + Math.sin(a) * (irisR - 8));
    ctx.stroke();
  }

  // Sharp vertical demonic slit pupil
  ctx.fillStyle = '#050202';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 18, 72, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 220, 210, 0.9)';
  ctx.beginPath();
  ctx.ellipse(cx - 32, cy - 34, 18, 11, -0.48, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

/**
 * Glowing silver-bone pentagram medallion texture for Dark Seraphim.
 */
export function createPentagramSealTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.42;

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = '#ff2c24';
  ctx.shadowColor = 'rgba(255, 22, 22, 0.95)';
  ctx.shadowBlur = 16;
  ctx.lineWidth = 7;

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Inverted 5-point pentagram star
  ctx.beginPath();
  for (let i = 0; i <= 5; i++) {
    const idx = (i * 2) % 5;
    const a = Math.PI / 2 + (idx / 5) * Math.PI * 2;
    const x = cx + Math.cos(a) * (r * 0.92);
    const y = cy + Math.sin(a) * (r * 0.92);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Radial soft glow sprite for core corona, floating gold dust, and soft contact shadow.
 */
export function createSoftGlowSprite(
  innerColor = 'rgba(255,255,255,1)',
  midColor = 'rgba(255,205,95,0.55)',
  outerColor = 'rgba(255,165,45,0)'
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size * 0.48);
  g.addColorStop(0.0, innerColor);
  g.addColorStop(0.32, midColor);
  g.addColorStop(1.0, outerColor);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.48, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Smooth studio backdrop cyclorama texture matching the reference mid-grey gradient.
 */
export function createStudioBackdropTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#8b8e92';
  ctx.fillRect(0, 0, w, h);

  const radial = ctx.createRadialGradient(w * 0.5, h * 0.44, 40, w * 0.5, h * 0.5, w * 0.68);
  radial.addColorStop(0.0, '#c0c2c5');
  radial.addColorStop(0.42, '#9a9da1');
  radial.addColorStop(0.82, '#7d8084');
  radial.addColorStop(1.0, '#6c6f73');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Ethereal wispy flame ribbon alpha mask texture for the swirling golden fire inside the Ophanim rings.
 */
export function createFlameWispTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Soft vertical teardrop flame core
  const g = ctx.createRadialGradient(w * 0.5, h * 0.72, 10, w * 0.5, h * 0.52, h * 0.48);
  g.addColorStop(0.0, 'rgba(255, 255, 240, 1.0)');
  g.addColorStop(0.28, 'rgba(255, 224, 118, 0.85)');
  g.addColorStop(0.62, 'rgba(255, 162, 52, 0.42)');
  g.addColorStop(1.0, 'rgba(255, 120, 20, 0.0)');
  ctx.fillStyle = g;

  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.04);
  ctx.bezierCurveTo(w * 0.14, h * 0.34, w * 0.06, h * 0.78, w * 0.5, h * 0.96);
  ctx.bezierCurveTo(w * 0.94, h * 0.78, w * 0.86, h * 0.34, w * 0.5, h * 0.04);
  ctx.closePath();
  ctx.fill();

  // Add inner wispy luminous streaks
  for (let i = 0; i < 6; i++) {
    const ox = w * (0.32 + Math.random() * 0.36);
    const sg = ctx.createLinearGradient(ox, h * 0.9, ox + (Math.random() - 0.5) * 44, h * 0.08);
    sg.addColorStop(0.0, 'rgba(255, 250, 210, 0.0)');
    sg.addColorStop(0.35, 'rgba(255, 244, 185, 0.45)');
    sg.addColorStop(1.0, 'rgba(255, 180, 60, 0.0)');
    ctx.strokeStyle = sg;
    ctx.lineWidth = 10 + Math.random() * 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ox, h * 0.88);
    ctx.quadraticCurveTo(
      ox + (Math.random() - 0.5) * 62,
      h * 0.48,
      w * 0.5 + (Math.random() - 0.5) * 48,
      h * (0.06 + Math.random() * 0.14)
    );
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft multi-lobe volumetric cloud puff texture lit warmly from above for the divine cloud sea.
 */
export function createCloudPuffTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const lobes = [
    { x: 0.5, y: 0.54, r: 0.34, top: 'rgba(255, 246, 224, 0.72)', bot: 'rgba(132, 138, 178, 0.0)' },
    { x: 0.31, y: 0.58, r: 0.27, top: 'rgba(255, 236, 200, 0.62)', bot: 'rgba(120, 128, 168, 0.0)' },
    { x: 0.69, y: 0.57, r: 0.28, top: 'rgba(255, 239, 206, 0.64)', bot: 'rgba(122, 130, 172, 0.0)' },
    { x: 0.43, y: 0.42, r: 0.24, top: 'rgba(255, 250, 234, 0.68)', bot: 'rgba(155, 152, 186, 0.0)' },
    { x: 0.59, y: 0.44, r: 0.23, top: 'rgba(255, 248, 226, 0.66)', bot: 'rgba(150, 148, 182, 0.0)' },
    { x: 0.5, y: 0.68, r: 0.32, top: 'rgba(176, 170, 204, 0.45)', bot: 'rgba(98, 102, 142, 0.0)' }
  ];

  for (const l of lobes) {
    const cx = l.x * size;
    const cy = l.y * size;
    const rad = l.r * size;
    const g = ctx.createRadialGradient(cx, cy - rad * 0.24, rad * 0.04, cx, cy, rad);
    g.addColorStop(0.0, l.top);
    g.addColorStop(0.45, l.top.replace(/0\.\d+\)$/, '0.32)'));
    g.addColorStop(1.0, l.bot);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

