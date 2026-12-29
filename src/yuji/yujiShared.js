// @ts-nocheck
import * as THREE from 'three';

export const NOISE_GLSL = `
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

export function createYujiFaceMaps(anisotropy = 8) {
  const size = 1024;
  const colC = document.createElement('canvas');
  const bmpC = document.createElement('canvas');
  const rghC = document.createElement('canvas');
  colC.width = colC.height = bmpC.width = bmpC.height = rghC.width = rghC.height = size;
  const ctx = colC.getContext('2d');
  const bCtx = bmpC.getContext('2d');
  const rCtx = rghC.getContext('2d');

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

  const hairShadow = ctx.createLinearGradient(0, 0, 0, 210);
  hairShadow.addColorStop(0.0, 'rgba(110, 58, 52, 0.24)');
  hairShadow.addColorStop(1.0, 'rgba(110, 58, 52, 0)');
  ctx.fillStyle = hairShadow;
  ctx.fillRect(0, 0, size, 210);

  const drawBlush = (cx, cy) => {
    const blush = ctx.createRadialGradient(cx, cy, 12, cx, cy, 145);
    blush.addColorStop(0, 'rgba(196, 110, 88, 0.14)');
    blush.addColorStop(1, 'rgba(196, 110, 88, 0)');
    ctx.fillStyle = blush;
    ctx.fillRect(cx - 150, cy - 150, 300, 300);
  };
  drawBlush(290, 585);
  drawBlush(734, 585);

  const drawEye = (cx, cy, dir) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo(-98, -42); ctx.quadraticCurveTo(0, -68, 98, -38);
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(105, 58, 44, 0.45)'; ctx.lineCap = 'round'; ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-112, -16); ctx.quadraticCurveTo(-18, -56, 112, -20);
    ctx.quadraticCurveTo(96, 42, 0, 44); ctx.quadraticCurveTo(-98, 40, -112, -16);
    ctx.closePath(); ctx.fillStyle = '#f6f2ef'; ctx.fill();

    const scleraSh = ctx.createLinearGradient(0, -48, 0, 12);
    scleraSh.addColorStop(0, 'rgba(85, 60, 62, 0.25)');
    scleraSh.addColorStop(1, 'rgba(85, 60, 62, 0)');
    ctx.fillStyle = scleraSh; ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-120, -12); ctx.quadraticCurveTo(-12, -62, 120, -18);
    ctx.lineWidth = 24; ctx.strokeStyle = '#140c0e'; ctx.lineCap = 'round'; ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(dir * 102, -18); ctx.lineTo(dir * 130, -32);
    ctx.lineWidth = 13; ctx.strokeStyle = '#140c0e'; ctx.lineCap = 'round'; ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-84, 38); ctx.quadraticCurveTo(0, 50, 84, 34);
    ctx.lineWidth = 8; ctx.strokeStyle = '#2a1816'; ctx.stroke();

    const irisX = dir * 4;
    const irisGrad = ctx.createLinearGradient(irisX, -38, irisX, 40);
    irisGrad.addColorStop(0.0, '#240f0a'); irisGrad.addColorStop(0.45, '#6d301d');
    irisGrad.addColorStop(0.85, '#ad5d34'); irisGrad.addColorStop(1.0, '#cb7c4a');
    ctx.fillStyle = irisGrad;
    ctx.beginPath(); ctx.ellipse(irisX, 2, 42, 38, 0, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#1b0a08'; ctx.stroke();

    ctx.fillStyle = '#0e0505';
    ctx.beginPath(); ctx.ellipse(irisX, 2, 19, 18, 0, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(irisX - 16, -13, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(irisX + 16, 15, 5, 0, Math.PI * 2); ctx.fill();

    ctx.beginPath();
    ctx.moveTo(-124, -76 + (dir < 0 ? 10 : 28));
    ctx.quadraticCurveTo(0, -104, 124, -72 + (dir < 0 ? 28 : 10));
    ctx.lineWidth = 24; ctx.strokeStyle = '#1a0f10'; ctx.lineCap = 'round'; ctx.stroke();
    ctx.restore();
  };
  drawEye(308, 468, -1);
  drawEye(716, 468, 1);

  ctx.fillStyle = 'rgba(130, 78, 56, 0.58)';
  ctx.beginPath(); ctx.moveTo(512, 540); ctx.lineTo(500, 606); ctx.lineTo(520, 608); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255, 232, 214, 0.28)';
  ctx.beginPath(); ctx.ellipse(522, 568, 6, 28, 0.08, 0, Math.PI * 2); ctx.fill();

  ctx.beginPath(); ctx.moveTo(418, 720); ctx.quadraticCurveTo(512, 710, 608, 724);
  ctx.lineWidth = 13; ctx.strokeStyle = '#47251e'; ctx.lineCap = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(476, 748); ctx.quadraticCurveTo(512, 756, 548, 748);
  ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(140, 86, 68, 0.35)'; ctx.lineCap = 'round'; ctx.stroke();

  const drawHighPolyScar = (x1, y1, x2, y2, width, ticks = 3) => {
    const dx = x2 - x1; const dy = y2 - y1;
    const len = Math.hypot(dx, dy); const nx = -dy / len; const ny = dx / len;
    ctx.save(); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineWidth = width * 2.2; ctx.strokeStyle = 'rgba(168, 84, 72, 0.44)'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1 + nx * width * 0.45, y1 + ny * width * 0.45); ctx.lineTo(x2 + nx * width * 0.45, y2 + ny * width * 0.45); ctx.lineWidth = width * 0.65; ctx.strokeStyle = 'rgba(238, 194, 176, 0.58)'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineWidth = width * 0.82; ctx.strokeStyle = '#75312b'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineWidth = width * 0.3; ctx.strokeStyle = '#3c1513'; ctx.stroke();
    for (let i = 1; i <= ticks; i++) {
      const t = i / (ticks + 1); const px = x1 + dx * t; const py = y1 + dy * t;
      ctx.beginPath(); ctx.moveTo(px - nx * width * 0.9, py - ny * width * 0.9); ctx.lineTo(px + nx * width * 0.9, py + ny * width * 0.9);
      ctx.lineWidth = Math.max(2.5, width * 0.24); ctx.strokeStyle = 'rgba(92, 38, 32, 0.68)'; ctx.stroke();
    }
    ctx.restore();

    bCtx.save(); bCtx.lineCap = 'round';
    bCtx.beginPath(); bCtx.moveTo(x1, y1); bCtx.lineTo(x2, y2); bCtx.lineWidth = width * 2.1; bCtx.strokeStyle = '#e0e0e0'; bCtx.stroke();
    bCtx.beginPath(); bCtx.moveTo(x1, y1); bCtx.lineTo(x2, y2); bCtx.lineWidth = width * 0.74; bCtx.strokeStyle = '#202020'; bCtx.stroke();
    bCtx.restore();

    rCtx.save(); rCtx.lineCap = 'round';
    rCtx.beginPath(); rCtx.moveTo(x1, y1); rCtx.lineTo(x2, y2); rCtx.lineWidth = width * 1.7; rCtx.strokeStyle = '#404040'; rCtx.stroke();
    rCtx.restore();
  };
  drawHighPolyScar(310, 310, 282, 434, 13, 3);
  drawHighPolyScar(608, 636, 706, 584, 14, 2);

  const colorMap = new THREE.CanvasTexture(colC); colorMap.colorSpace = THREE.SRGBColorSpace; colorMap.anisotropy = anisotropy;
  const bumpMap = new THREE.CanvasTexture(bmpC); bumpMap.anisotropy = anisotropy;
  const roughnessMap = new THREE.CanvasTexture(rghC); roughnessMap.anisotropy = anisotropy;
  return { colorMap, bumpMap, roughnessMap };
}

export function createHoodieMaps(anisotropy = 8) {
  const size = 256;
  const c = document.createElement('canvas'); const b = document.createElement('canvas');
  c.width = c.height = b.width = b.height = size;
  const ctx = c.getContext('2d'); const bCtx = b.getContext('2d');
  ctx.fillStyle = '#181a1f'; ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080'; bCtx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = Math.sin(x * 0.7 + y * 0.35) * 6 + (Math.random() - 0.5) * 10;
      const v = Math.max(16, Math.min(40, Math.round(24 + n)));
      ctx.fillStyle = `rgb(${v}, ${v + 1}, ${v + 4})`; ctx.fillRect(x, y, 2, 2);
      const bv = Math.max(85, Math.min(170, Math.round(128 + n * 3)));
      bCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`; bCtx.fillRect(x, y, 2, 2);
    }
  }
  const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(3, 3); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = anisotropy;
  const bumpMap = new THREE.CanvasTexture(b); bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping; bumpMap.repeat.set(3, 3); bumpMap.anisotropy = anisotropy;
  return { map, bumpMap };
}

export function createPantsMaps(anisotropy = 8) {
  const size = 256; const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#1d2028'; ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 3200; i++) {
    const s = 22 + Math.floor(Math.random() * 14);
    ctx.fillStyle = `rgb(${s}, ${s + 2}, ${s + 8})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 4);
  }
  const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(2, 2); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = anisotropy;
  return map;
}

export function createZipperTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 512;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#111317'; ctx.fillRect(0, 0, 64, 512);
  for (let y = 0; y < 512; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? '#aeb4be' : '#7a808b';
    ctx.fillRect(18, y, 13, 5); ctx.fillRect(33, y + 3, 13, 5);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createArenaFloorMaps(anisotropy = 8) {
  const size = 512; const c = document.createElement('canvas'); const b = document.createElement('canvas');
  c.width = c.height = b.width = b.height = size;
  const ctx = c.getContext('2d'); const bCtx = b.getContext('2d');
  ctx.fillStyle = '#14171f'; ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#929292'; bCtx.fillRect(0, 0, size, size);
  const step = size / 4;
  for (let ty = 0; ty < 4; ty++) {
    for (let tx = 0; tx < 4; tx++) {
      const shade = 20 + Math.floor(Math.random() * 8);
      ctx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 10})`;
      ctx.fillRect(tx * step + 3, ty * step + 3, step - 6, step - 6);
    }
  }
  ctx.strokeStyle = '#090b0f'; ctx.lineWidth = 6; bCtx.strokeStyle = '#252525'; bCtx.lineWidth = 8;
  for (let i = 0; i <= 4; i++) {
    const p = i * step;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
    bCtx.beginPath(); bCtx.moveTo(p, 0); bCtx.lineTo(p, size); bCtx.stroke();
    bCtx.beginPath(); bCtx.moveTo(0, p); bCtx.lineTo(size, p); bCtx.stroke();
  }
  const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(9, 9); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = anisotropy;
  const bumpMap = new THREE.CanvasTexture(b); bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping; bumpMap.repeat.set(9, 9); bumpMap.anisotropy = anisotropy;
  return { map, bumpMap };
}

export function createCrackDecalTex(anisotropy = 8) {
  const size = 512; const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d'); ctx.clearRect(0, 0, size, size);
  const bg = ctx.createRadialGradient(256, 256, 6, 256, 256, 236);
  bg.addColorStop(0.0, 'rgba(255, 110, 24, 0.85)'); bg.addColorStop(0.18, 'rgba(180, 32, 8, 0.65)');
  bg.addColorStop(0.42, 'rgba(14, 10, 12, 0.78)'); bg.addColorStop(0.76, 'rgba(10, 8, 10, 0.35)');
  bg.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, size, size);
  const drawBranch = (x0, y0, ang, len, width, depth) => {
    if (depth <= 0 || len < 8) return;
    const steps = 6; const pts = [{ x: x0, y: y0 }];
    let cx = x0; let cy = y0; let ca = ang;
    for (let s = 1; s <= steps; s++) {
      ca += (Math.random() - 0.5) * 0.78;
      const stepLen = (len / steps) * (0.7 + Math.random() * 0.6);
      cx += Math.cos(ca) * stepLen; cy += Math.sin(ca) * stepLen;
      pts.push({ x: cx, y: cy });
      if (depth > 1 && s >= 2 && s <= steps - 1 && Math.random() < 0.52) {
        drawBranch(cx, cy, ca + (Math.random() > 0.5 ? 1 : -1) * (0.45 + Math.random() * 0.65), len * 0.52, width * 0.58, depth - 1);
      }
    }
    ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.strokeStyle = 'rgba(8, 4, 6, 0.94)'; ctx.lineWidth = width * 2.3; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.strokeStyle = depth >= 2 ? 'rgba(255, 118, 22, 0.95)' : 'rgba(220, 48, 12, 0.8)';
    ctx.lineWidth = width * 0.85; ctx.shadowColor = '#ff3800'; ctx.shadowBlur = width * 3.0; ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 240, 185, 0.88)'; ctx.lineWidth = Math.max(0.8, width * 0.28); ctx.shadowBlur = 0; ctx.stroke();
  };
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
    drawBranch(256 + Math.cos(a) * 10, 256 + Math.sin(a) * 10, a, 115 + Math.random() * 95, 5.2 + Math.random() * 3.0, 3);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = anisotropy;
  return tex;
}

export function createSmokePuffTex() {
  const size = 256; const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d'); ctx.clearRect(0, 0, size, size);
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + Math.random() * 0.5;
    const dist = i < 4 ? Math.random() * 20 : 24 + Math.random() * 44;
    const cx = size / 2 + Math.cos(ang) * dist; const cy = size / 2 + Math.sin(ang) * dist;
    const r = 42 + Math.random() * 38;
    const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.24)'); g.addColorStop(0.45, 'rgba(220, 220, 225, 0.12)'); g.addColorStop(1.0, 'rgba(200, 200, 210, 0.0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSparkStreakTex() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 16, 128, 16);
  g.addColorStop(0.0, 'rgba(255, 120, 20, 0.0)'); g.addColorStop(0.35, 'rgba(255, 180, 60, 0.85)');
  g.addColorStop(0.8, 'rgba(255, 252, 235, 1.0)'); g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(64, 16, 62, 7, 0, 0, Math.PI * 2); ctx.fill();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMergedYujiHairGeometry() {
  const positions = []; const colors = []; const indices = []; let vertexOffset = 0;
  const rootColor = new THREE.Color('#a44862');
  const midColor = new THREE.Color('#dc7390');
  const tipColor = new THREE.Color('#f7b2c6');
  const tmpCol = new THREE.Color();
  const signPow = (val, exp) => Math.sign(val) * Math.pow(Math.abs(val), exp);
  const capW = 0.312; const capD = 0.305; const capH = 0.255;
  const uSegs = 32; const vSegs = 14;
  for (let v = 0; v <= vSegs; v++) {
    const tv = v / vSegs; const phi = tv * Math.PI * 0.52;
    const sinP = Math.sin(phi); const cosP = Math.cos(phi);
    for (let u = 0; u <= uSegs; u++) {
      const theta = (u / uSegs) * Math.PI * 2;
      const sx = Math.sin(theta); const cz = Math.cos(theta);
      const x = signPow(sx, 0.68) * sinP * capW;
      const z = signPow(cz, 0.68) * sinP * capD;
      let rimY = 0.14;
      if (cz < -0.2) rimY = THREE.MathUtils.lerp(0.14, 0.02, Math.min(1, (-cz - 0.2) / 0.8));
      else if (cz > 0.25) rimY = THREE.MathUtils.lerp(0.14, 0.2, Math.min(1, (cz - 0.25) / 0.75));
      const y = rimY + Math.pow(Math.max(0, cosP), 0.72) * (capH + 0.18 - rimY * 0.45);
      positions.push(x, y, z);
      tmpCol.copy(rootColor).lerp(midColor, (1 - tv) * 0.45);
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }
  const stride = uSegs + 1;
  for (let v = 0; v < vSegs; v++) {
    for (let u = 0; u < uSegs; u++) {
      const a = v * stride + u; const b = a + 1; const c = a + stride; const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  vertexOffset += (vSegs + 1) * stride;

  let seed = 77;
  const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const addClump = (origin, dir, upCurve, length, baseRadius, twist = 0) => {
    const segs = 6; const sides = 5;
    const forward = dir.clone().normalize();
    const refUp = Math.abs(forward.y) > 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(forward, refUp).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();
    const ringStart = vertexOffset;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs; const taper = Math.pow(1 - t, 0.86) * baseRadius;
      const center = origin.clone().addScaledVector(forward, t * length).addScaledVector(up, Math.sin(t * Math.PI * 0.88) * upCurve - t * t * 0.032);
      const twistAng = t * twist;
      tmpCol.copy(rootColor).lerp(midColor, Math.min(1, t * 1.45));
      if (t > 0.42) tmpCol.lerp(tipColor, (t - 0.42) / 0.58);
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2 + twistAng;
        const p = center.clone().addScaledVector(right, Math.cos(a) * taper * (k % 2 === 0 ? 1.15 : 0.78)).addScaledVector(up, Math.sin(a) * taper * 0.86);
        positions.push(p.x, p.y, p.z); colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
      }
    }
    for (let s = 0; s < segs; s++) {
      for (let k = 0; k < sides; k++) {
        const kn = (k + 1) % sides;
        const a = ringStart + s * sides + k; const b = ringStart + s * sides + kn;
        const c = ringStart + (s + 1) * sides + k; const d = ringStart + (s + 1) * sides + kn;
        indices.push(a, c, b, b, c, d);
      }
    }
    vertexOffset += (segs + 1) * sides;
  };
  for (let i = 0; i < 12; i++) {
    const side = i < 6 ? -1 : 1; const idx = i % 6;
    addClump(new THREE.Vector3(side * 0.24, 0.21 + (idx % 2) * 0.055, -0.2 + idx * 0.082), new THREE.Vector3(side * 0.34, 0.62 + (rand() - 0.5) * 0.22, -0.72 + (rand() - 0.5) * 0.18), 0.032 + rand() * 0.02, 0.19 + rand() * 0.06, 0.064 + rand() * 0.015, side * (0.25 + rand() * 0.25));
  }
  for (let i = 0; i < 14; i++) {
    const a = -1.08 + (i / 13) * 2.16;
    addClump(new THREE.Vector3(Math.sin(a) * 0.25, 0.15 + (i % 3) * 0.065, -Math.cos(a) * 0.24 - 0.04), new THREE.Vector3(Math.sin(a) * 0.38, 0.12 + rand() * 0.42, -0.88), 0.04 + rand() * 0.025, 0.23 + rand() * 0.08, 0.072 + rand() * 0.018, (rand() - 0.5) * 0.5);
  }
  for (let i = 0; i < 17; i++) {
    const row = i < 9 ? 0 : 1; const col = row === 0 ? i : i - 9; const count = row === 0 ? 9 : 8;
    const x = -0.24 + (col / (count - 1)) * 0.48 + (rand() - 0.5) * 0.025;
    const z = row === 0 ? 0.12 + (rand() - 0.5) * 0.04 : -0.06 + (rand() - 0.5) * 0.05;
    addClump(new THREE.Vector3(x, 0.31 + (1 - Math.abs(x) * 2.0) * 0.04, z), new THREE.Vector3(x * 0.85 + (rand() - 0.5) * 0.18, 0.92, -0.45 - row * 0.28 + (rand() - 0.5) * 0.15), 0.042 + rand() * 0.032, 0.28 + rand() * 0.1, 0.078 + rand() * 0.022, (rand() - 0.5) * 0.65);
  }
  [-0.24, -0.16, -0.08, 0.0, 0.08, 0.16, 0.24].forEach((bx, idx) => {
    const isOuter = idx === 0 || idx === 6; const isMid = idx === 2 || idx === 4;
    addClump(new THREE.Vector3(bx, 0.295, 0.245), new THREE.Vector3(bx * 0.28, isOuter ? -0.68 : -0.46, 0.72), 0.028, isOuter ? 0.19 : isMid ? 0.145 : 0.125, isOuter ? 0.064 : 0.056, (idx - 3) * 0.12);
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const nArr = geo.attributes.normal.array;
  for (let v = 0; v <= vSegs; v++) {
    const i0 = v * stride * 3; const i1 = (v * stride + uSegs) * 3;
    const nx = nArr[i0] + nArr[i1]; const ny = nArr[i0 + 1] + nArr[i1 + 1]; const nz = nArr[i0 + 2] + nArr[i1 + 2];
    const len = Math.hypot(nx, ny, nz) || 1;
    nArr[i0] = nArr[i1] = nx / len; nArr[i0 + 1] = nArr[i1 + 1] = ny / len; nArr[i0 + 2] = nArr[i1 + 2] = nz / len;
  }
  geo.attributes.normal.needsUpdate = true;
  return geo;
}

export function createArticulatedHand(skinMat, side = 1) {
  const wrist = new THREE.Group();
  const fist = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.24), skinMat);
  fist.position.set(0, -0.09, 0.0); fist.castShadow = true; fist.receiveShadow = true; wrist.add(fist);
  const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.09), skinMat);
  thumb.position.set(-0.115 * side, -0.07, 0.08); thumb.rotation.set(0.2, 0, -0.15 * side); thumb.castShadow = true; wrist.add(thumb);
  wrist.userData.setCurl = (amount) => {
    fist.scale.set(1.0, THREE.MathUtils.lerp(1.0, 0.94, amount), 1.0 + amount * 0.05);
    thumb.rotation.x = THREE.MathUtils.lerp(0.18, 0.65, amount);
  };
  wrist.userData.setCurl(0);
  return wrist;
}

export function createYujiMaterials(anisotropy = 8) {
  const faceMaps = createYujiFaceMaps(anisotropy);
  const hoodieMaps = createHoodieMaps(anisotropy);
  const pantsMap = createPantsMaps(anisotropy);
  const zipperTex = createZipperTexture();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xddb294, roughness: 0.62, metalness: 0.02 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceMaps.colorMap, bumpMap: faceMaps.bumpMap, bumpScale: 0.026,
    roughnessMap: faceMaps.roughnessMap, roughness: 0.68, metalness: 0.04,
    emissive: new THREE.Color(0x2a0608), emissiveIntensity: 0
  });
  const hoodieMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: hoodieMaps.map, bumpMap: hoodieMaps.bumpMap, bumpScale: 0.025, roughness: 0.92, metalness: 0.04 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0x12141a, roughness: 0.94, metalness: 0.04 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: pantsMap, roughness: 0.84, metalness: 0.05 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1b1e25, roughness: 0.72, metalness: 0.1 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xd5d8de, roughness: 0.65, metalness: 0.05 });
  const undercutMat = new THREE.MeshStandardMaterial({ color: 0x171216, roughness: 0.92, metalness: 0.04 });
  const hairMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.05, side: THREE.DoubleSide });
  const zipperMat = new THREE.MeshStandardMaterial({ map: zipperTex, roughness: 0.35, metalness: 0.75 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xd6dbe2, roughness: 0.25, metalness: 0.9 });

  const wireMaterials = [skinMat, faceMat, hoodieMat, cuffMat, pantsMat, shoeMat, undercutMat, hairMat];

  return {
    skinMat, faceMat, hoodieMat, cuffMat, pantsMat, shoeMat, soleMat,
    undercutMat, hairMat, zipperMat, metalMat, wireMaterials,
    dispose: () => {
      [skinMat, faceMat, hoodieMat, cuffMat, pantsMat, shoeMat, soleMat, undercutMat, hairMat, zipperMat, metalMat].forEach((m) => m.dispose());
      faceMaps.colorMap.dispose(); faceMaps.bumpMap.dispose(); faceMaps.roughnessMap.dispose();
      hoodieMaps.map.dispose(); hoodieMaps.bumpMap.dispose(); pantsMap.dispose(); zipperTex.dispose();
    }
  };
}

export function createYujiRig(mats) {
  const { skinMat, faceMat, hoodieMat, cuffMat, pantsMat, shoeMat, soleMat, undercutMat, hairMat, zipperMat, metalMat } = mats;
  const yuji = new THREE.Group();

  const createLeg = (side) => {
    const leg = new THREE.Group(); leg.position.set(side * 0.24, 0.82, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.66, 0.42), pantsMat);
    thigh.position.y = -0.34; thigh.castShadow = true; thigh.receiveShadow = true; leg.add(thigh);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.54), shoeMat);
    shoe.position.set(0, -0.71, 0.05); shoe.castShadow = true; shoe.receiveShadow = true; leg.add(shoe);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.55), soleMat);
    sole.position.set(0, -0.79, 0.05); leg.add(sole);
    return leg;
  };
  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);
  yuji.add(leftLeg, rightLeg);

  const torso = new THREE.Group(); torso.position.y = 0.82; yuji.add(torso);
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.86, 0.48), hoodieMat);
  chest.position.y = 0.43; chest.castShadow = true; chest.receiveShadow = true; torso.add(chest);
  const hem = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.1, 0.5), cuffMat);
  hem.position.y = 0.05; hem.castShadow = true; torso.add(hem);
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.52), hoodieMat);
  collar.position.set(0, 0.84, -0.02); collar.castShadow = true; torso.add(collar);
  const zipperStrip = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.82, 0.028), zipperMat);
  zipperStrip.position.set(0, 0.44, 0.246); torso.add(zipperStrip);
  const zipperPull = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.072, 0.02), metalMat);
  zipperPull.position.set(0, 0.72, 0.264); torso.add(zipperPull);

  const head = new THREE.Group(); head.position.set(0, 1.15, 0.0); torso.add(head);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.28), skinMat);
  neck.position.y = -0.26; head.add(neck);
  const headBox = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.54), [skinMat, skinMat, undercutMat, skinMat, faceMat, undercutMat]);
  headBox.castShadow = true; headBox.receiveShadow = true; head.add(headBox);
  const backUndercut = new THREE.Mesh(new THREE.BoxGeometry(0.576, 0.34, 0.26), undercutMat);
  backUndercut.position.set(0, 0.03, -0.155); backUndercut.castShadow = true; head.add(backUndercut);
  const sideUndercut = new THREE.Mesh(new THREE.BoxGeometry(0.578, 0.22, 0.34), undercutMat);
  sideUndercut.position.set(0, 0.11, -0.09); head.add(sideUndercut);
  const hairMesh = new THREE.Mesh(createMergedYujiHairGeometry(), hairMat);
  hairMesh.castShadow = true; hairMesh.receiveShadow = true; head.add(hairMesh);

  const createArm = (side) => {
    const arm = new THREE.Group(); arm.position.set(side * 0.64, 0.74, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.64, 0.32), hoodieMat);
    sleeve.position.y = -0.24; sleeve.castShadow = true; sleeve.receiveShadow = true; arm.add(sleeve);
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.09, 0.33), cuffMat);
    cuff.position.y = -0.55; arm.add(cuff);
    const wrist = createArticulatedHand(skinMat, side);
    wrist.position.y = -0.58; arm.add(wrist);
    arm.userData.wrist = wrist;
    return arm;
  };
  const leftArm = createArm(-1);
  const rightArm = createArm(1);
  torso.add(leftArm, rightArm);

  return { yuji, leftLeg, rightLeg, torso, head, leftArm, rightArm };
}

export function createYujiVfx(scene, rig, anisotropy = 8) {
  const disposableGeos = [];
  const disposableMats = [];
  const trackGeo = (g) => { disposableGeos.push(g); return g; };
  const trackMat = (m) => { disposableMats.push(m); return m; };

  const crackDecalTex = createCrackDecalTex(anisotropy);
  const smokePuffTex = createSmokePuffTex();
  const sparkStreakTex = createSparkStreakTex();

  const createArmSmear = (arm) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.35, -0.05), new THREE.Vector3(0, -0.62, 0.14),
      new THREE.Vector3(0, -0.82, 0.68), new THREE.Vector3(0, -0.78, 1.12)
    ]);
    const pts = curve.getPoints(16); const pos = []; const uvs = []; const idx = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16; const w = 0.22 * Math.sin(t * Math.PI); const p = pts[i];
      pos.push(p.x - w * 0.35, p.y - w, p.z, p.x + w * 0.35, p.y + w, p.z);
      uvs.push(t, 0, t, 1);
    }
    for (let i = 0; i < 16; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    const mat = trackMat(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uOpacity: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform float uOpacity; varying vec2 vUv; void main(){ float edge=sin(vUv.y*3.14159265); float trail=pow(1.0-vUv.x,1.35)*smoothstep(0.0,0.22,vUv.x); vec3 col=mix(vec3(0.95,0.05,0.22),vec3(1.0,0.92,0.94),edge*(1.0-vUv.x)*0.75); gl_FragColor=vec4(col*1.9,edge*trail*uOpacity); }`
    }));
    const mesh = new THREE.Mesh(geo, mat); mesh.visible = false; arm.add(mesh);
    return { mesh, mat };
  };
  const rightArmSmear = createArmSmear(rig.rightArm);
  const leftArmSmear = createArmSmear(rig.leftArm);

  const createFireShaderMat = (speed = 5.5, intensity = 1.85) => trackMat(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uSpeed: { value: speed }, uIntensity: { value: intensity } },
    vertexShader: `varying vec2 vUv; uniform float uTime; uniform float uSpeed; void main(){ vUv=uv; vec3 p=position; p+=normal*sin(uv.y*8.0-uTime*uSpeed*1.4)*0.045*uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
    fragmentShader: `${NOISE_GLSL} uniform float uTime; uniform float uOpacity; uniform float uSpeed; uniform float uIntensity; varying vec2 vUv; void main(){ float n=fbm(vec2(vUv.x*3.8,vUv.y*3.2-uTime*uSpeed))*0.65+fbm(vec2(vUv.x*7.2+1.4,vUv.y*5.6-uTime*uSpeed*1.65))*0.35; float edge=smoothstep(0.0,0.22,vUv.x)*smoothstep(1.0,0.78,vUv.x); float tail=smoothstep(0.0,0.14,vUv.y)*smoothstep(1.0,0.22,vUv.y); float shape=n*edge*tail; float alpha=smoothstep(0.12,0.62,shape)*uOpacity; if(alpha<0.01) discard; vec3 col=mix(vec3(0.29,0.027,0.0),vec3(1.0,0.28,0.0),smoothstep(0.12,0.34,shape)); col=mix(col,vec3(1.0,0.86,0.4),smoothstep(0.32,0.56,shape)); col=mix(col,vec3(1.0,0.98,0.92)*2.2,smoothstep(0.54,0.82,shape)); gl_FragColor=vec4(col*uIntensity,alpha); }`
  }));

  const createRazorSlashMat = () => trackMat(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uWhiteFlash: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `${NOISE_GLSL} uniform float uTime; uniform float uOpacity; uniform float uWhiteFlash; varying vec2 vUv; void main(){ float needle=pow(max(0.0,sin(vUv.x*3.14159265)),1.6); float streak=fbm(vec2(vUv.x*16.0-uTime*9.0,vUv.y*2.5)); float trailingErode=smoothstep(0.04,0.58+streak*0.28,vUv.y); float leadingEdge=smoothstep(0.76,0.98,vUv.y); float outerBleed=smoothstep(0.0,0.45,vUv.y)*(1.0-leadingEdge); vec3 col=mix(vec3(0.48,0.0,0.09),vec3(1.0,0.0,0.24),outerBleed); col=mix(col,vec3(1.0,0.97,0.98)*2.15,clamp(leadingEdge+uWhiteFlash,0.0,1.0)); float alpha=needle*trailingErode*smoothstep(1.0,0.92,vUv.y)*uOpacity; if(alpha<0.01) discard; gl_FragColor=vec4(col,alpha); }`
  }));

  const createShockShellMat = (colorHex = 0xff2848) => trackMat(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color(colorHex) } },
    vertexShader: `varying vec2 vUv; varying vec3 vNorm; varying vec3 vView; void main(){ vUv=uv; vNorm=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vView=-mv.xyz; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform float uTime; uniform float uOpacity; uniform vec3 uColor; varying vec2 vUv; varying vec3 vNorm; varying vec3 vView; void main(){ float fres=pow(max(0.0,1.0-abs(dot(normalize(vNorm),normalize(vView)))),1.85); float rimBand=smoothstep(0.0,0.22,vUv.y)*smoothstep(1.0,0.14,vUv.y); float shimmer=0.78+0.22*sin(vUv.x*26.0-uTime*28.0); vec3 col=mix(uColor,vec3(1.0,0.96,0.92),fres*0.65); gl_FragColor=vec4(col*1.9*shimmer,rimBand*(0.18+fres*0.85)*uOpacity); }`
  }));

  const createRazorCrescentGeo = (radius = 1.35, arc = Math.PI * 0.88, maxWidth = 0.44, segs = 36) => {
    const positions = []; const uvs = []; const indices = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs; const a = (t - 0.5) * arc;
      const w = maxWidth * Math.pow(Math.max(0, Math.sin(t * Math.PI)), 1.55);
      positions.push(Math.sin(a) * (radius - w * 0.4), Math.cos(a) * (radius - w * 0.4) - radius * 0.72, 0, Math.sin(a) * (radius + w * 0.6), Math.cos(a) * (radius + w * 0.6) - radius * 0.72, Math.sin(t * Math.PI) * 0.08);
      uvs.push(t, 0, t, 1);
    }
    for (let i = 0; i < segs; i++) { const a = i * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.setIndex(indices); geo.computeVertexNormals();
    return trackGeo(geo);
  };

  const createTaperedRibbonGeo = (curve, width = 0.24, segs = 22) => {
    const pts = curve.getPoints(segs); const positions = []; const uvs = []; const indices = [];
    const side = new THREE.Vector3(); const tangent = new THREE.Vector3(); const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs; curve.getTangent(t, tangent); side.crossVectors(tangent, up);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize();
      const w = width * Math.pow(Math.max(0, Math.sin(t * Math.PI)), 0.75); const p = pts[i];
      positions.push(p.x - side.x * w, p.y - side.y * w, p.z - side.z * w, p.x + side.x * w, p.y + side.y * w, p.z + side.z * w);
      uvs.push(t, 0, t, 1);
    }
    for (let i = 0; i < segs; i++) { const a = i * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.setIndex(indices); geo.computeVertexNormals();
    return trackGeo(geo);
  };

  // Debris pool
  const MAX_DEBRIS = 48;
  const rawRockGeo = new THREE.IcosahedronGeometry(1, 0);
  const rPos = rawRockGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const vx = rPos.getX(i); const vy = rPos.getY(i); const vz = rPos.getZ(i);
    const s = 0.72 + Math.abs(Math.sin(vx * 4.3 + vy * 7.1 + vz * 2.9)) * 0.52;
    rPos.setXYZ(i, vx * s, vy * s * 0.82, vz * s);
  }
  rawRockGeo.computeVertexNormals(); trackGeo(rawRockGeo);
  const rockMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b3129, roughness: 0.92, metalness: 0.14, flatShading: true }));
  const debrisMesh = new THREE.InstancedMesh(rawRockGeo, rockMat, MAX_DEBRIS);
  debrisMesh.castShadow = true; debrisMesh.receiveShadow = true; debrisMesh.frustumCulled = false; scene.add(debrisMesh);
  const debrisState = Array.from({ length: MAX_DEBRIS }, () => ({ active: false, age: 0, life: 2.2, x: 0, y: -20, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, vrx: 0, vry: 0, vrz: 0, radius: 0.12 }));
  let debrisCursor = 0;
  const _dummy = new THREE.Object3D();

  const spawnDebrisBurst = (x, z, count = 20, power = 1.0, spread = 0.55) => {
    for (let i = 0; i < count; i++) {
      const d = debrisState[debrisCursor]; debrisCursor = (debrisCursor + 1) % MAX_DEBRIS;
      const a = Math.random() * Math.PI * 2; const spd = (2.6 + Math.random() * 5.8) * power;
      d.active = true; d.age = 0; d.life = 2.0 + Math.random() * 0.5; d.radius = 0.08 + Math.random() * 0.13;
      d.x = x + Math.cos(a) * spread * Math.random(); d.y = d.radius + 0.08; d.z = z + Math.sin(a) * spread * Math.random();
      d.vx = Math.cos(a) * spd; d.vy = (4.2 + Math.random() * 6.5) * power; d.vz = Math.sin(a) * spd;
      d.rx = Math.random() * Math.PI; d.ry = Math.random() * Math.PI; d.rz = Math.random() * Math.PI;
      d.vrx = (Math.random() - 0.5) * 14; d.vry = (Math.random() - 0.5) * 14; d.vrz = (Math.random() - 0.5) * 14;
    }
  };

  // Smoke pool
  const MAX_SMOKE = 42;
  const smokePool = Array.from({ length: MAX_SMOKE }, () => {
    const m = trackMat(new THREE.SpriteMaterial({ map: smokePuffTex, color: 0x26242a, transparent: true, opacity: 0, depthWrite: false }));
    const sp = new THREE.Sprite(m); sp.visible = false; scene.add(sp);
    return { sprite: sp, mat: m, active: false, age: 0, life: 1.2, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s0: 0.6, s1: 2.8, alpha0: 0.55, rot: 0, vrot: 0 };
  });
  let smokeCursor = 0;
  const spawnSmoke = (x, y, z, colorHex = 0x262228, count = 4, speed = 2.4, s0 = 0.7, s1 = 3.0, alpha0 = 0.52) => {
    for (let i = 0; i < count; i++) {
      const s = smokePool[smokeCursor]; smokeCursor = (smokeCursor + 1) % MAX_SMOKE;
      const a = Math.random() * Math.PI * 2; const spd = (0.35 + Math.random() * 0.85) * speed;
      s.active = true; s.age = 0; s.life = 0.85 + Math.random() * 0.65;
      s.x = x + (Math.random() - 0.5) * 0.45; s.y = y + Math.random() * 0.25; s.z = z + (Math.random() - 0.5) * 0.45;
      s.vx = Math.cos(a) * spd; s.vy = 0.65 + Math.random() * 1.35; s.vz = Math.sin(a) * spd;
      s.s0 = s0 * (0.8 + Math.random() * 0.4); s.s1 = s1 * (0.8 + Math.random() * 0.45);
      s.alpha0 = alpha0; s.rot = Math.random() * Math.PI * 2; s.vrot = (Math.random() - 0.5) * 1.2;
      s.mat.color.setHex(colorHex); s.mat.rotation = s.rot; s.sprite.position.set(s.x, s.y, s.z); s.sprite.scale.setScalar(s.s0); s.sprite.visible = true;
    }
  };

  // Spark pool
  const MAX_SPARKS = 84;
  const sparkGeo = trackGeo(new THREE.PlaneGeometry(1, 0.14));
  const sparkPool = Array.from({ length: MAX_SPARKS }, () => {
    const m = trackMat(new THREE.MeshBasicMaterial({ map: sparkStreakTex, color: 0xff5522, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
    const mesh = new THREE.Mesh(sparkGeo, m); mesh.visible = false; scene.add(mesh);
    return { mesh, mat: m, active: false, age: 0, life: 0.45, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, grav: 16, bounce: 0.42 };
  });
  let sparkCursor = 0; const _sparkDir = new THREE.Vector3(); const _xAxis = new THREE.Vector3(1, 0, 0);
  const spawnSpark = (cfg) => {
    const s = sparkPool[sparkCursor]; sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
    s.active = true; s.age = 0; s.life = cfg.life ?? 0.48;
    s.x = cfg.x ?? 0; s.y = cfg.y ?? 1.0; s.z = cfg.z ?? 0;
    s.vx = cfg.vx ?? 0; s.vy = cfg.vy ?? 0; s.vz = cfg.vz ?? 0;
    s.grav = cfg.grav ?? 15.0; s.bounce = cfg.bounce ?? 0.42;
    s.mat.color.setHex(cfg.color ?? 0xff4422); s.mat.opacity = 1.0; s.mesh.visible = true;
  };

  // Black Flash VFX
  const punchAuraMat = createShockShellMat(0xff1133);
  const punchAura = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.42, 20, 16)), punchAuraMat);
  punchAura.position.set(0, -0.04, 0.06); punchAura.visible = false; rig.rightArm.userData.wrist.add(punchAura);
  const blackFlashCore = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 18, 14)), trackMat(new THREE.MeshBasicMaterial({ color: 0x050103, transparent: true, opacity: 0 })));
  blackFlashCore.visible = false; scene.add(blackFlashCore);
  const punchConeMat1 = createShockShellMat(0xff1133);
  const punchConeMat2 = createShockShellMat(0xffffff);
  const punchCone1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 1.05, 1.75, 24, 1, true)), punchConeMat1);
  const punchCone2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 1.45, 2.25, 24, 1, true)), punchConeMat2);
  punchCone1.visible = false; punchCone2.visible = false; scene.add(punchCone1, punchCone2);

  const LIGHTNING_COUNT = 8; const LIGHTNING_SEGS = 9;
  const lightningGroup = new THREE.Group(); lightningGroup.visible = false; scene.add(lightningGroup);
  const lightningLines = Array.from({ length: LIGHTNING_COUNT }, (_, i) => {
    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((LIGHTNING_SEGS + 1) * 3), 3));
    const mat = trackMat(new THREE.LineBasicMaterial({ color: i % 3 === 0 ? 0x0d0206 : 0xff1133, transparent: true, opacity: 0, blending: i % 3 === 0 ? THREE.NormalBlending : THREE.AdditiveBlending }));
    const line = new THREE.Line(geo, mat); lightningGroup.add(line);
    return { line, geo, mat };
  });
  const regenLightning = () => {
    lightningLines.forEach((l, idx) => {
      const arr = l.geo.attributes.position.array;
      const baseA = (idx / LIGHTNING_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      const elev = (Math.random() - 0.5) * 1.15; const maxR = 1.4 + Math.random() * 1.15;
      for (let s = 0; s <= LIGHTNING_SEGS; s++) {
        const t = s / LIGHTNING_SEGS; const r = t * maxR;
        const jit = s === 0 ? 0 : (Math.random() - 0.5) * 0.42 * (1 - t * 0.3);
        arr[s * 3] = Math.cos(baseA) * r + jit;
        arr[s * 3 + 1] = elev * r + (s === 0 ? 0 : (Math.random() - 0.5) * 0.38);
        arr[s * 3 + 2] = Math.sin(baseA) * r + jit;
      }
      l.geo.attributes.position.needsUpdate = true;
    });
  };

  // Dismantle VFX
  const dismantleGeo = createRazorCrescentGeo(1.42, Math.PI * 0.9, 0.44, 36);
  const dismantleGroup = new THREE.Group(); scene.add(dismantleGroup);
  const dismantleSlashes = Array.from({ length: 3 }, (_, i) => {
    const mat = createRazorSlashMat(); const mesh = new THREE.Mesh(dismantleGeo, mat);
    mesh.rotation.z = i === 0 ? 0.38 : i === 1 ? -0.32 : 0.68; mesh.visible = false; dismantleGroup.add(mesh);
    return { mesh, mat, active: false, speed: i === 0 ? 15.5 : 13.5, vx: 0, vz: 0, age: 0, chipTimer: 0 };
  });

  // Cleave VFX
  const cleaveGeo = createRazorCrescentGeo(1.75, Math.PI * 0.88, 0.3, 30);
  const cleaveGroup = new THREE.Group(); cleaveGroup.visible = false; scene.add(cleaveGroup);
  const cleaveBlades = Array.from({ length: 12 }, (_, i) => {
    const mat = createRazorSlashMat(); const blade = new THREE.Mesh(cleaveGeo, mat);
    blade.position.set((Math.random() - 0.5) * 0.85, 0.9 + Math.random() * 1.15, (Math.random() - 0.5) * 0.85);
    blade.rotation.set((Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 0.9, (i / 12) * Math.PI * 2);
    cleaveGroup.add(blade);
    return { mesh: blade, mat, active: false, age: 0, dur: 0.28 };
  });

  // Fuga VFX
  const fugaBowGroup = new THREE.Group(); fugaBowGroup.visible = false; scene.add(fugaBowGroup);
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
    fugaBowGroup.add(new THREE.Mesh(createTaperedRibbonGeo(bowCurve, 0.14 + (i % 2) * 0.05, 22), mat));
    fugaBowRibbons.push(mat);
  }
  const bowStringGeo = trackGeo(new THREE.BufferGeometry());
  bowStringGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 1.04, -0.36, 0, 0, -0.82, 0, -1.04, -0.36]), 3));
  const bowStringMat = trackMat(new THREE.LineBasicMaterial({ color: 0xfff5d6, transparent: true, opacity: 0.95 }));
  fugaBowGroup.add(new THREE.Line(bowStringGeo, bowStringMat));

  const fugaArrowGroup = new THREE.Group(); fugaArrowGroup.visible = false; scene.add(fugaArrowGroup);
  const arrowBladeCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, -1.25), new THREE.Vector3(0, 0, 0.35), new THREE.Vector3(0, 0, 1.85)]);
  const arrowCoreMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfff8e0, transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
  const arrowCore1 = new THREE.Mesh(createTaperedRibbonGeo(arrowBladeCurve, 0.095, 16), arrowCoreMat);
  const arrowCore2 = new THREE.Mesh(createTaperedRibbonGeo(arrowBladeCurve, 0.095, 16), arrowCoreMat); arrowCore2.rotation.z = Math.PI / 2;
  fugaArrowGroup.add(arrowCore1, arrowCore2);

  const arrowSheaths = [0, 1, 2].map((idx) => {
    const sPts = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14; const r = 0.06 + Math.sin(t * Math.PI) * 0.24;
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
  arrowCollar.rotation.x = Math.PI / 2; arrowCollar.position.z = 1.05; fugaArrowGroup.add(arrowCollar);

  const fugaDomeMat = createFireShaderMat(4.8, 1.9);
  const fugaDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(2.6, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.55)), fugaDomeMat);
  fugaDome.visible = false; scene.add(fugaDome);
  const fugaPillarMat = createFireShaderMat(7.2, 2.0);
  const fugaPillar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.9, 1.55, 11.5, 32, 20, true)), fugaPillarMat);
  fugaPillar.position.y = 5.75; fugaPillar.visible = false; scene.add(fugaPillar);
  const fugaFloorSlivers = [0, 1].map((i) => {
    const m = createRazorSlashMat(); const mesh = new THREE.Mesh(dismantleGeo, m);
    mesh.rotation.x = -Math.PI / 2; mesh.rotation.z = i * Math.PI; mesh.visible = false; scene.add(mesh);
    return { mesh, mat: m };
  });

  const crackDecal = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(6.4, 6.4)),
    trackMat(new THREE.MeshBasicMaterial({ map: crackDecalTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
  );
  crackDecal.rotation.x = -Math.PI / 2; crackDecal.position.y = 0.022; crackDecal.visible = false; scene.add(crackDecal);

  const shockShells = Array.from({ length: 4 }, () => {
    const mat = createShockShellMat(0xff3818);
    const mesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.0, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.52)), mat);
    mesh.visible = false; scene.add(mesh);
    return { mesh, mat, active: false, scale: 0.4, speed: 12, alpha: 0, fade: 2.0 };
  });
  const spawnShockShell = (x, z, colorHex = 0xff2244, startScale = 0.5, speed = 11.5, fade = 2.0, alpha = 0.92) => {
    const sw = shockShells.find((s) => !s.active) || shockShells[0];
    sw.active = true; sw.scale = startScale; sw.speed = speed; sw.fade = fade; sw.alpha = alpha;
    sw.mat.uniforms.uColor.value.setHex(colorHex); sw.mat.uniforms.uOpacity.value = alpha;
    sw.mesh.position.set(x, 0.02, z); sw.mesh.scale.set(startScale, startScale * 0.55, startScale); sw.mesh.visible = true;
  };

  const resetArmSmears = () => {
    rightArmSmear.mesh.visible = false; rightArmSmear.mat.uniforms.uOpacity.value = 0;
    leftArmSmear.mesh.visible = false; leftArmSmear.mat.uniforms.uOpacity.value = 0;
  };

  const resetActive = () => {
    resetArmSmears();
    punchAura.visible = false; blackFlashCore.visible = false; punchCone1.visible = false; punchCone2.visible = false; lightningGroup.visible = false;
    dismantleSlashes.forEach((ds) => { ds.active = false; ds.mesh.visible = false; });
    cleaveGroup.visible = false; cleaveBlades.forEach((cb) => { cb.active = false; cb.mat.uniforms.uOpacity.value = 0; });
    fugaBowGroup.visible = false; fugaArrowGroup.visible = false; fugaDome.visible = false; fugaPillar.visible = false;
    fugaFloorSlivers.forEach((fs) => { fs.mesh.visible = false; });
  };

  const updateUniforms = (simTime) => {
    punchAuraMat.uniforms.uTime.value = simTime; punchConeMat1.uniforms.uTime.value = simTime; punchConeMat2.uniforms.uTime.value = simTime;
    arrowCollarMat.uniforms.uTime.value = simTime; fugaDomeMat.uniforms.uTime.value = simTime; fugaPillarMat.uniforms.uTime.value = simTime;
    fugaBowRibbons.forEach((m) => { m.uniforms.uTime.value = simTime; });
    arrowSheaths.forEach((s) => { s.mat.uniforms.uTime.value = simTime; });
    dismantleSlashes.forEach((ds) => { ds.mat.uniforms.uTime.value = simTime; });
    cleaveBlades.forEach((cb) => { cb.mat.uniforms.uTime.value = simTime; });
    fugaFloorSlivers.forEach((fs) => { fs.mat.uniforms.uTime.value = simTime; });
    shockShells.forEach((ss) => { ss.mat.uniforms.uTime.value = simTime; });
  };

  const stepPools = (dt, simTime) => {
    dismantleSlashes.forEach((ds, idx) => {
      if (!ds.active) return;
      ds.age += dt;
      if (ds.age >= 0 && ds.age < 0.62) {
        ds.mesh.visible = true;
        const u = ds.age / 0.62; const accel = 1.0 + u * 1.35;
        ds.mesh.position.x += ds.vx * accel * dt; ds.mesh.position.z += ds.vz * accel * dt;
        ds.mesh.scale.setScalar((idx === 0 ? 1.08 : 0.8) + u * 0.75);
        ds.mat.uniforms.uOpacity.value = Math.max(0, 1 - Math.pow(u, 1.55));
        ds.mat.uniforms.uWhiteFlash.value = Math.max(0, 1 - u * 4.5);
        ds.chipTimer += dt;
        if (idx === 0 && ds.chipTimer >= 0.06) {
          ds.chipTimer = 0; spawnDebrisBurst(ds.mesh.position.x, ds.mesh.position.z, 2, 0.55, 0.35);
          spawnSmoke(ds.mesh.position.x, 0.2, ds.mesh.position.z, 0x3a1018, 1, 1.6, 0.45, 1.6, 0.42);
        }
        if (Math.random() < 0.75) {
          spawnSpark({ x: ds.mesh.position.x + (Math.random() - 0.5) * 1.1, y: ds.mesh.position.y + (Math.random() - 0.5) * 0.5, z: ds.mesh.position.z + (Math.random() - 0.5) * 1.1, vx: (Math.random() - 0.5) * 5.0 - ds.vx * 0.25, vy: 1.0 + Math.random() * 2.8, vz: (Math.random() - 0.5) * 5.0 - ds.vz * 0.25, color: 0xff2244, life: 0.36 });
        }
      } else if (ds.age >= 0.62) { ds.active = false; ds.mesh.visible = false; }
    });

    cleaveBlades.forEach((cb) => {
      if (!cb.active) return; cb.age += dt; const u = cb.age / cb.dur;
      if (u >= 1) { cb.active = false; cb.mat.uniforms.uOpacity.value = 0; }
      else { cb.mat.uniforms.uOpacity.value = Math.sin(u * Math.PI); cb.mat.uniforms.uWhiteFlash.value = Math.max(0, 1 - u * 4.0); cb.mesh.scale.setScalar(0.68 + u * 0.72); }
    });

    for (let i = 0; i < shockShells.length; i++) {
      const sw = shockShells[i]; if (!sw.active) continue;
      sw.scale += sw.speed * dt; sw.alpha -= sw.fade * dt;
      if (sw.alpha <= 0) { sw.active = false; sw.mesh.visible = false; }
      else { sw.mesh.scale.set(sw.scale, sw.scale * 0.52, sw.scale); sw.mat.uniforms.uOpacity.value = sw.alpha; }
    }

    for (let i = 0; i < MAX_DEBRIS; i++) {
      const d = debrisState[i];
      if (!d.active) { _dummy.position.set(0, -30, 0); _dummy.scale.setScalar(0.001); _dummy.updateMatrix(); debrisMesh.setMatrixAt(i, _dummy.matrix); continue; }
      d.age += dt; if (d.age >= d.life) { d.active = false; continue; }
      d.vy -= 25.0 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
      if (d.y < d.radius) { d.y = d.radius; d.vy = Math.abs(d.vy) * 0.38; d.vx *= 0.78; d.vz *= 0.78; d.vrx *= 0.78; d.vry *= 0.78; d.vrz *= 0.78; }
      d.rx += d.vrx * dt; d.ry += d.vry * dt; d.rz += d.vrz * dt;
      const fs = d.age > d.life - 0.5 ? (d.life - d.age) / 0.5 : 1.0;
      _dummy.position.set(d.x, d.y, d.z); _dummy.rotation.set(d.rx, d.ry, d.rz); _dummy.scale.setScalar(d.radius * Math.max(0.01, fs)); _dummy.updateMatrix(); debrisMesh.setMatrixAt(i, _dummy.matrix);
    }
    debrisMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < MAX_SMOKE; i++) {
      const s = smokePool[i]; if (!s.active) continue; s.age += dt;
      if (s.age >= s.life) { s.active = false; s.sprite.visible = false; continue; }
      const u = s.age / s.life;
      s.x += (s.vx + Math.sin(simTime * 3.5 + i) * 0.45) * dt; s.y += s.vy * dt; s.z += (s.vz + Math.cos(simTime * 3.5 + i) * 0.45) * dt;
      s.vx *= Math.exp(-1.5 * dt); s.vz *= Math.exp(-1.5 * dt); s.rot += s.vrot * dt;
      s.sprite.position.set(s.x, s.y, s.z); s.sprite.scale.setScalar(THREE.MathUtils.lerp(s.s0, s.s1, Math.pow(u, 0.75)));
      s.mat.rotation = s.rot; s.mat.opacity = s.alpha0 * (1 - u) * Math.min(1, u * 5.0);
    }

    for (let i = 0; i < MAX_SPARKS; i++) {
      const s = sparkPool[i]; if (!s.active) continue; s.age += dt;
      if (s.age >= s.life) { s.active = false; s.mesh.visible = false; continue; }
      s.vy -= s.grav * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      if (s.bounce > 0 && s.y < 0.04) { s.y = 0.04; s.vy = Math.abs(s.vy) * s.bounce; s.vx *= 0.82; s.vz *= 0.82; }
      const spd = Math.hypot(s.vx, s.vy, s.vz) || 0.001;
      _sparkDir.set(s.vx / spd, s.vy / spd, s.vz / spd);
      s.mesh.position.set(s.x, s.y, s.z); s.mesh.quaternion.setFromUnitVectors(_xAxis, _sparkDir);
      const u = s.age / s.life; s.mesh.scale.set(THREE.MathUtils.clamp(spd * 0.085, 0.25, 1.35), 1.0 - u * 0.4, 1.0); s.mat.opacity = 1.0 - u;
    }
  };

  return {
    rightArmSmear, leftArmSmear, punchAura, punchAuraMat, blackFlashCore, punchCone1, punchCone2, punchConeMat1, punchConeMat2,
    lightningGroup, lightningLines, regenLightning, dismantleSlashes, cleaveGroup, cleaveBlades,
    fugaBowGroup, fugaBowRibbons, bowStringGeo, bowStringMat, fugaArrowGroup, arrowSheaths, arrowCollarMat,
    fugaDome, fugaDomeMat, fugaPillar, fugaPillarMat, fugaFloorSlivers, crackDecal,
    spawnDebrisBurst, spawnSmoke, spawnSpark, spawnShockShell, resetArmSmears, resetActive, updateUniforms, stepPools,
    dispose: () => {
      [blackFlashCore, punchCone1, punchCone2, lightningGroup, dismantleGroup, cleaveGroup, fugaBowGroup, fugaArrowGroup, fugaDome, fugaPillar, crackDecal, debrisMesh].forEach((o) => scene.remove(o));
      fugaFloorSlivers.forEach((f) => scene.remove(f.mesh));
      shockShells.forEach((s) => scene.remove(s.mesh));
      smokePool.forEach((s) => scene.remove(s.sprite));
      sparkPool.forEach((s) => scene.remove(s.mesh));
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      crackDecalTex.dispose(); smokePuffTex.dispose(); sparkStreakTex.dispose();
    }
  };
}
