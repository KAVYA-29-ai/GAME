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

export function createBeveledBox(w, h, d, r = 0.045, bevelSeg = 3) {
  const cr = Math.min(r, w * 0.42, h * 0.42, d * 0.42);
  const iw = Math.max(0.004, w - cr * 2);
  const ih = Math.max(0.004, h - cr * 2);
  const id = Math.max(0.004, d - cr * 2);
  const hw = iw / 2;
  const hh = ih / 2;
  const corner = Math.min(cr, hw * 0.92, hh * 0.92);

  const s = new THREE.Shape();
  s.moveTo(-hw + corner, -hh);
  s.lineTo(hw - corner, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + corner);
  s.lineTo(hw, hh - corner);
  s.quadraticCurveTo(hw, hh, hw - corner, hh);
  s.lineTo(-hw + corner, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - corner);
  s.lineTo(-hw, -hh + corner);
  s.quadraticCurveTo(-hw, -hh, -hw + corner, -hh);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: id,
    bevelEnabled: true,
    bevelThickness: cr,
    bevelSize: cr,
    bevelSegments: bevelSeg,
    curveSegments: bevelSeg + 2
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

export function createStudioEnvironment(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#0f121f');
  grad.addColorStop(0.38, '#282130');
  grad.addColorStop(0.62, '#1d161b');
  grad.addColorStop(1.0, '#090a0e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  const softboxes = [
    [118, 60, 62, 'rgba(255, 232, 212, 0.90)'],
    [392, 66, 66, 'rgba(132, 182, 255, 0.80)'],
    [256, 30, 52, 'rgba(218, 228, 255, 0.62)'],
    [258, 174, 70, 'rgba(210, 52, 72, 0.34)'],
    [40, 148, 48, 'rgba(255, 165, 86, 0.38)']
  ];
  softboxes.forEach(([sx, sy, sr, col]) => {
    const rg = ctx.createRadialGradient(sx, sy, 2, sx, sy, sr);
    rg.addColorStop(0, col);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  });

  const envTex = new THREE.CanvasTexture(canvas);
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  envTex.colorSpace = THREE.SRGBColorSpace;
  const envRT = pmrem.fromEquirectangular(envTex);
  envTex.dispose();
  pmrem.dispose();
  return envRT;
}

export function createYujiFaceMaps(anisotropy = 8) {
  const size = 1024;
  const colC = document.createElement('canvas');
  const bmpC = document.createElement('canvas');
  const rghC = document.createElement('canvas');
  const emC = document.createElement('canvas');
  colC.width = colC.height = bmpC.width = bmpC.height = rghC.width = rghC.height = emC.width = emC.height = size;

  const ctx = colC.getContext('2d');
  const bCtx = bmpC.getContext('2d');
  const rCtx = rghC.getContext('2d');
  const eCtx = emC.getContext('2d');

  ctx.clearRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#b8b8b8';
  rCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  const drawSoftShade = (cx, cy, r, color) => {
    const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  };
  drawSoftShade(280, 588, 155, 'rgba(196, 98, 76, 0.22)');
  drawSoftShade(744, 588, 155, 'rgba(196, 98, 76, 0.22)');
  drawSoftShade(296, 444, 150, 'rgba(92, 46, 30, 0.24)');
  drawSoftShade(728, 444, 150, 'rgba(92, 46, 30, 0.24)');

  const hairShadow = ctx.createLinearGradient(0, 30, 0, 235);
  hairShadow.addColorStop(0.0, 'rgba(96, 44, 42, 0.30)');
  hairShadow.addColorStop(1.0, 'rgba(96, 44, 42, 0.0)');
  ctx.fillStyle = hairShadow;
  ctx.fillRect(40, 30, size - 80, 205);

  const drawEye = (cx, cy, dir) => {
    ctx.save();
    ctx.translate(cx, cy);

    ctx.beginPath();
    ctx.moveTo(-104, -44);
    ctx.quadraticCurveTo(0, -72, 104, -40);
    ctx.lineWidth = 6.5;
    ctx.strokeStyle = 'rgba(96, 52, 38, 0.50)';
    ctx.lineCap = 'round';
    ctx.stroke();

    const traceSclera = (c) => {
      c.beginPath();
      c.moveTo(-116, -15);
      c.quadraticCurveTo(-18, -58, 116, -20);
      c.quadraticCurveTo(98, 44, 0, 46);
      c.quadraticCurveTo(-100, 42, -116, -15);
      c.closePath();
    };

    traceSclera(ctx);
    ctx.fillStyle = '#f8f3ef';
    ctx.fill();

    ctx.save();
    traceSclera(ctx);
    ctx.clip();
    const scleraSh = ctx.createLinearGradient(0, -52, 0, 14);
    scleraSh.addColorStop(0, 'rgba(72, 46, 52, 0.34)');
    scleraSh.addColorStop(1, 'rgba(72, 46, 52, 0)');
    ctx.fillStyle = scleraSh;
    ctx.fillRect(-130, -60, 260, 80);

    const irisX = dir * 4;
    const irisGrad = ctx.createLinearGradient(irisX, -42, irisX, 42);
    irisGrad.addColorStop(0.0, '#1e0a07');
    irisGrad.addColorStop(0.32, '#5c2114');
    irisGrad.addColorStop(0.68, '#b85a2b');
    irisGrad.addColorStop(1.0, '#df9352');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(irisX, 2, 44, 40, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 200, 128, 0.25)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(irisX + Math.cos(a) * 18, 2 + Math.sin(a) * 17);
      ctx.lineTo(irisX + Math.cos(a) * 39, 2 + Math.sin(a) * 36);
      ctx.stroke();
    }

    ctx.lineWidth = 6;
    ctx.strokeStyle = '#180806';
    ctx.beginPath();
    ctx.ellipse(irisX, 2, 44, 40, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#0c0404';
    ctx.beginPath();
    ctx.ellipse(irisX, 2, 18.5, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(irisX - 16, -13, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(irisX + 16, 15, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(-124, -12);
    ctx.quadraticCurveTo(-12, -64, 124, -18);
    ctx.lineWidth = 25;
    ctx.strokeStyle = '#120a0d';
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(dir * 106, -18);
    ctx.lineTo(dir * 136, -34);
    ctx.lineWidth = 13.5;
    ctx.strokeStyle = '#120a0d';
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-88, 40);
    ctx.quadraticCurveTo(0, 52, 88, 36);
    ctx.lineWidth = 8.5;
    ctx.strokeStyle = '#241413';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-128, -76 + (dir < 0 ? 10 : 30));
    ctx.quadraticCurveTo(0, -108, 128, -72 + (dir < 0 ? 30 : 10));
    ctx.lineWidth = 25;
    ctx.strokeStyle = '#180c0f';
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();

    eCtx.save();
    eCtx.translate(cx, cy);
    traceSclera(eCtx);
    eCtx.clip();
    const emG = eCtx.createRadialGradient(dir * 4, 2, 4, dir * 4, 2, 46);
    emG.addColorStop(0.0, '#ffd8d8');
    emG.addColorStop(0.32, '#ff5a36');
    emG.addColorStop(0.75, '#e01438');
    emG.addColorStop(1.0, '#4a0010');
    eCtx.fillStyle = emG;
    eCtx.beginPath();
    eCtx.ellipse(dir * 4, 2, 43, 39, 0, 0, Math.PI * 2);
    eCtx.fill();
    eCtx.restore();
  };

  drawEye(298, 466, -1);
  drawEye(726, 466, 1);

  ctx.fillStyle = 'rgba(116, 66, 46, 0.62)';
  ctx.beginPath();
  ctx.moveTo(512, 540);
  ctx.lineTo(497, 610);
  ctx.lineTo(520, 612);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 236, 220, 0.28)';
  ctx.beginPath();
  ctx.ellipse(522, 568, 6.5, 30, 0.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(414, 728);
  ctx.quadraticCurveTo(512, 716, 612, 732);
  ctx.lineWidth = 13.5;
  ctx.strokeStyle = '#40201a';
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(472, 756);
  ctx.quadraticCurveTo(512, 764, 552, 756);
  ctx.lineWidth = 7.5;
  ctx.strokeStyle = 'rgba(126, 72, 56, 0.36)';
  ctx.lineCap = 'round';
  ctx.stroke();

  const drawHighPolyScar = (x1, y1, x2, y2, width, ticks = 3) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const nx = -dy / len;
    const ny = dx / len;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.lineWidth = width * 2.25; ctx.strokeStyle = 'rgba(166, 80, 68, 0.48)'; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x1 + nx * width * 0.48, y1 + ny * width * 0.48);
    ctx.lineTo(x2 + nx * width * 0.48, y2 + ny * width * 0.48);
    ctx.lineWidth = width * 0.65; ctx.strokeStyle = 'rgba(244, 202, 184, 0.62)'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.lineWidth = width * 0.85; ctx.strokeStyle = '#712b26'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.lineWidth = width * 0.32; ctx.strokeStyle = '#361210'; ctx.stroke();
    for (let i = 1; i <= ticks; i++) {
      const t = i / (ticks + 1);
      const px = x1 + dx * t;
      const py = y1 + dy * t;
      ctx.beginPath();
      ctx.moveTo(px - nx * width * 0.92, py - ny * width * 0.92);
      ctx.lineTo(px + nx * width * 0.92, py + ny * width * 0.92);
      ctx.lineWidth = Math.max(2.6, width * 0.24);
      ctx.strokeStyle = 'rgba(84, 32, 26, 0.72)';
      ctx.stroke();
    }
    ctx.restore();

    bCtx.save();
    bCtx.lineCap = 'round';
    bCtx.beginPath(); bCtx.moveTo(x1, y1); bCtx.lineTo(x2, y2);
    bCtx.lineWidth = width * 2.15; bCtx.strokeStyle = '#e5e5e5'; bCtx.stroke();
    bCtx.beginPath(); bCtx.moveTo(x1, y1); bCtx.lineTo(x2, y2);
    bCtx.lineWidth = width * 0.72; bCtx.strokeStyle = '#1e1e1e'; bCtx.stroke();
    for (let i = 1; i <= ticks; i++) {
      const t = i / (ticks + 1);
      const px = x1 + dx * t;
      const py = y1 + dy * t;
      bCtx.beginPath();
      bCtx.moveTo(px - nx * width * 0.92, py - ny * width * 0.92);
      bCtx.lineTo(px + nx * width * 0.92, py + ny * width * 0.92);
      bCtx.lineWidth = Math.max(2.6, width * 0.24);
      bCtx.strokeStyle = '#404040';
      bCtx.stroke();
    }
    bCtx.restore();

    rCtx.save();
    rCtx.lineCap = 'round';
    rCtx.beginPath(); rCtx.moveTo(x1, y1); rCtx.lineTo(x2, y2);
    rCtx.lineWidth = width * 1.75; rCtx.strokeStyle = '#383838'; rCtx.stroke();
    rCtx.restore();
  };

  drawHighPolyScar(302, 304, 274, 434, 13.5, 3);
  drawHighPolyScar(616, 642, 718, 588, 14.5, 2);

  const colorMap = new THREE.CanvasTexture(colC);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(bmpC);
  bumpMap.anisotropy = anisotropy;

  const roughnessMap = new THREE.CanvasTexture(rghC);
  roughnessMap.anisotropy = anisotropy;

  const emissiveMap = new THREE.CanvasTexture(emC);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = anisotropy;

  return { colorMap, bumpMap, roughnessMap, emissiveMap };
}

export function createHairStrandBump(anisotropy = 8) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * size;
    ctx.strokeStyle = Math.random() > 0.45 ? 'rgba(230,230,230,0.42)' : 'rgba(26,26,26,0.44)';
    ctx.lineWidth = 1.0 + Math.random() * 1.8;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + (Math.random() - 0.5) * 16, 85, x + (Math.random() - 0.5) * 16, 175, x, size);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = anisotropy;
  return tex;
}

export function createUndercutFadeTex(anisotropy = 8) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, '#141014');
  g.addColorStop(0.55, '#171216');
  g.addColorStop(1.0, '#2a1f24');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  for (let i = 0; i < 5200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 256;
    const dens = 1 - y / 256;
    if (Math.random() < dens * 0.85) {
      ctx.fillStyle = Math.random() > 0.3 ? 'rgba(10,8,10,0.65)' : 'rgba(52,44,48,0.28)';
      ctx.fillRect(x, y, 1.6, 3.8);
    }
  }
  const aC = document.createElement('canvas');
  aC.width = 512;
  aC.height = 256;
  const aCtx = aC.getContext('2d');
  const ag = aCtx.createLinearGradient(0, 0, 0, 256);
  ag.addColorStop(0.0, '#ffffff');
  ag.addColorStop(0.62, '#dddddd');
  ag.addColorStop(0.86, '#6a6a6a');
  ag.addColorStop(1.0, '#000000');
  aCtx.fillStyle = ag;
  aCtx.fillRect(0, 0, 512, 256);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;

  const alphaMap = new THREE.CanvasTexture(aC);
  alphaMap.anisotropy = anisotropy;
  return { map, alphaMap };
}

export function createHoodieMaps(anisotropy = 8) {
  const size = 512;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  const r = document.createElement('canvas');
  c.width = c.height = b.width = b.height = r.width = r.height = size;
  const ctx = c.getContext('2d');
  const bCtx = b.getContext('2d');
  const rCtx = r.getContext('2d');

  ctx.fillStyle = '#181b22';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const twill = Math.sin((x + y * 0.5) * 0.85) * 5 + (Math.random() - 0.5) * 9;
      const v = Math.max(15, Math.min(44, Math.round(25 + twill)));
      ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 6})`;
      ctx.fillRect(x, y, 2, 2);

      const bv = Math.max(82, Math.min(176, Math.round(128 + twill * 3.4)));
      bCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
      bCtx.fillRect(x, y, 2, 2);
    }
  }

  for (let i = 0; i < 42; i++) {
    const fy = Math.random() * size;
    const g = ctx.createLinearGradient(0, fy - 12, 0, fy + 12);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.5, i % 2 === 0 ? 'rgba(6,7,10,0.16)' : 'rgba(64,72,90,0.08)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, fy - 12, size, 24);
  }

  const ribC = document.createElement('canvas');
  ribC.width = 256;
  ribC.height = 128;
  const ribCtx = ribC.getContext('2d');
  for (let x = 0; x < 256; x++) {
    const w = Math.sin(x * 0.92) * 0.5 + 0.5;
    const rv = Math.round(70 + w * 135);
    ribCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    ribCtx.fillRect(x, 0, 1, 128);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.anisotropy = anisotropy;

  const roughnessMap = new THREE.CanvasTexture(r);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);
  roughnessMap.anisotropy = anisotropy;

  const ribBumpMap = new THREE.CanvasTexture(ribC);
  ribBumpMap.wrapS = ribBumpMap.wrapT = THREE.RepeatWrapping;
  ribBumpMap.repeat.set(3, 1);
  ribBumpMap.anisotropy = anisotropy;

  return { map, bumpMap, roughnessMap, ribBumpMap };
}

export function createPantsMaps(anisotropy = 8) {
  const size = 256;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = c.height = b.width = b.height = size;
  const ctx = c.getContext('2d');
  const bCtx = b.getContext('2d');

  ctx.fillStyle = '#1d212b';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const s = 22 + Math.floor(Math.random() * 16);
    ctx.fillStyle = `rgb(${s}, ${s + 3}, ${s + 9})`;
    ctx.fillRect(x, y, 2, 5);
    const bv = 100 + Math.floor(Math.random() * 58);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 4);
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.anisotropy = anisotropy;

  return { map, bumpMap };
}

export function createZipperMaps() {
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = b.width = 64;
  c.height = b.height = 512;
  const ctx = c.getContext('2d');
  const bCtx = b.getContext('2d');

  ctx.fillStyle = '#101218';
  ctx.fillRect(0, 0, 64, 512);
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, 64, 512);

  for (let y = 0; y < 512; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? '#cdd4de' : '#89909d';
    ctx.fillRect(17, y, 14, 5.5);
    ctx.fillRect(33, y + 3, 14, 5.5);
    bCtx.fillStyle = '#f2f2f2';
    bCtx.fillRect(17, y, 14, 5.5);
    bCtx.fillRect(33, y + 3, 14, 5.5);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(b);
  return { map, bumpMap };
}

export function createArenaFloorMaps(anisotropy = 8) {
  const size = 1024;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  const r = document.createElement('canvas');
  c.width = c.height = b.width = b.height = r.width = r.height = size;
  const ctx = c.getContext('2d');
  const bCtx = b.getContext('2d');
  const rCtx = r.getContext('2d');

  ctx.fillStyle = '#161922';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#929292';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#8d8d8d';
  rCtx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const shade = 20 + Math.floor(Math.random() * 10);
      ctx.fillStyle = `rgb(${shade}, ${shade + 3}, ${shade + 10})`;
      ctx.fillRect(tx * step + 5, ty * step + 5, step - 10, step - 10);
      const rough = 85 + Math.floor(Math.random() * 68);
      rCtx.fillStyle = `rgb(${rough},${rough},${rough})`;
      rCtx.fillRect(tx * step + 5, ty * step + 5, step - 10, step - 10);
    }
  }

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const sz = 1.5 + Math.random() * 4.5;
    const bright = Math.random() > 0.5;
    ctx.fillStyle = bright ? 'rgba(62, 68, 86, 0.14)' : 'rgba(8, 9, 14, 0.22)';
    ctx.fillRect(x, y, sz, sz);
    bCtx.fillStyle = bright ? 'rgba(182, 182, 182, 0.2)' : 'rgba(54, 54, 54, 0.22)';
    bCtx.fillRect(x, y, sz, sz);
  }
  for (let i = 0; i < 18; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const pr = 50 + Math.random() * 100;
    const rg = rCtx.createRadialGradient(px, py, 8, px, py, pr);
    rg.addColorStop(0, 'rgba(32,32,32,0.58)');
    rg.addColorStop(1, 'rgba(32,32,32,0)');
    rCtx.fillStyle = rg;
    rCtx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }

  ctx.strokeStyle = '#08090e';
  ctx.lineWidth = 10;
  bCtx.strokeStyle = '#202020';
  bCtx.lineWidth = 14;
  rCtx.strokeStyle = '#e8e8e8';
  rCtx.lineWidth = 12;
  for (let i = 0; i <= tiles; i++) {
    const p = i * step;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
    bCtx.beginPath(); bCtx.moveTo(p, 0); bCtx.lineTo(p, size); bCtx.stroke();
    bCtx.beginPath(); bCtx.moveTo(0, p); bCtx.lineTo(size, p); bCtx.stroke();
    rCtx.beginPath(); rCtx.moveTo(p, 0); rCtx.lineTo(p, size); rCtx.stroke();
    rCtx.beginPath(); rCtx.moveTo(0, p); rCtx.lineTo(size, p); rCtx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(6, 6);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(6, 6);
  bumpMap.anisotropy = anisotropy;

  const roughnessMap = new THREE.CanvasTexture(r);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(6, 6);
  roughnessMap.anisotropy = anisotropy;

  return { map, bumpMap, roughnessMap };
}

export function createStonePillarMaps(anisotropy = 8) {
  const size = 512;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = c.height = b.width = b.height = size;
  const ctx = c.getContext('2d');
  const bCtx = b.getContext('2d');

  ctx.fillStyle = '#1d202b';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    ctx.fillStyle = 'rgba(8,9,14,0.62)';
    ctx.fillRect(0, y, size, 3.5);
    bCtx.fillStyle = 'rgba(20,20,20,0.82)';
    bCtx.fillRect(0, y, size, 3.5);
    const off = (row % 2) * 64;
    for (let x = off; x < size; x += 128) {
      ctx.fillRect(x, y, 3.5, 64);
      bCtx.fillRect(x, y, 3.5, 64);
    }
  }
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 2 + Math.random() * 14;
    const h = 1 + Math.random() * 4;
    const v = Math.random() > 0.5;
    ctx.fillStyle = v ? 'rgba(66,72,92,0.14)' : 'rgba(9,10,16,0.22)';
    ctx.fillRect(x, y, w, h);
    bCtx.fillStyle = v ? 'rgba(205,205,205,0.16)' : 'rgba(40,40,40,0.18)';
    bCtx.fillRect(x, y, w, h);
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = anisotropy;

  return { map, bumpMap };
}

export function createArenaRuneTex(anisotropy = 8) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.translate(256, 256);

  ctx.strokeStyle = 'rgba(255, 68, 92, 0.72)';
  [238, 224, 178, 122].forEach((r, idx) => {
    ctx.lineWidth = idx === 0 ? 4.5 : idx === 2 ? 3 : 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.lineWidth = i % 3 === 0 ? 3.5 : 1.8;
    ctx.beginPath();
    ctx.moveTo(i % 3 === 0 ? 122 : 178, 0);
    ctx.lineTo(i % 3 === 0 ? 224 : 210, 0);
    ctx.stroke();
    ctx.restore();
  }

  ctx.strokeStyle = 'rgba(255, 92, 112, 0.45)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r = i % 2 === 0 ? 174 : 126;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createBrazierFlameTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 84, 4, 64, 62, 58);
  g.addColorStop(0.0, 'rgba(255, 244, 214, 1.0)');
  g.addColorStop(0.28, 'rgba(255, 118, 48, 0.90)');
  g.addColorStop(0.58, 'rgba(218, 22, 58, 0.56)');
  g.addColorStop(0.84, 'rgba(110, 8, 28, 0.22)');
  g.addColorStop(1.0, 'rgba(40, 0, 12, 0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(64, 8);
  ctx.bezierCurveTo(108, 44, 116, 92, 64, 122);
  ctx.bezierCurveTo(12, 92, 20, 44, 64, 8);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMistTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
  g.addColorStop(0.0, 'rgba(130, 82, 108, 0.20)');
  g.addColorStop(0.48, 'rgba(42, 34, 54, 0.12)');
  g.addColorStop(1.0, 'rgba(10, 12, 18, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createEmberDotTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0.0, 'rgba(255, 240, 224, 1.0)');
  g.addColorStop(0.32, 'rgba(255, 86, 108, 0.88)');
  g.addColorStop(0.7, 'rgba(180, 18, 46, 0.34)');
  g.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCrackDecalTex(anisotropy = 8) {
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
          cx, cy,
          ca + (Math.random() > 0.5 ? 1 : -1) * (0.45 + Math.random() * 0.65),
          len * 0.52, width * 0.58, depth - 1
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

export function createSmokePuffTex() {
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

export function createSparkStreakTex() {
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

export function createMergedYujiHairGeometry() {
  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];
  let vertexOffset = 0;

  const rootColor = new THREE.Color('#7c2a44');
  const midColor = new THREE.Color('#df6c8d');
  const tipColor = new THREE.Color('#ffc4d6');
  const tmpCol = new THREE.Color();

  const signPow = (val, exp) => Math.sign(val) * Math.pow(Math.abs(val), exp);

  const capW = 0.308;
  const capD = 0.302;
  const capH = 0.258;
  const uSegs = 48;
  const vSegs = 18;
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
      const x = signPow(sx, 0.66) * sinP * capW;
      const z = signPow(cz, 0.66) * sinP * capD;
      let rimY = 0.145;
      if (cz < -0.2) rimY = THREE.MathUtils.lerp(0.145, 0.02, Math.min(1, (-cz - 0.2) / 0.8));
      else if (cz > 0.25) rimY = THREE.MathUtils.lerp(0.145, 0.205, Math.min(1, (cz - 0.25) / 0.75));
      const y = rimY + Math.pow(Math.max(0, cosP), 0.72) * (capH + 0.18 - rimY * 0.45);
      positions.push(x, y, z);
      uvs.push(tu, tv);
      tmpCol.copy(rootColor).lerp(midColor, (1 - tv) * 0.52);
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
  vertexOffset += (vSegs + 1) * stride;

  let seed = 77;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const addClump = (origin, dir, upCurve, length, baseRadius, twist = 0, tintShift = 0) => {
    const segs = 8;
    const sides = 8;
    const forward = dir.clone().normalize();
    const refUp = Math.abs(forward.y) > 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(forward, refUp).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();

    const ringStart = vertexOffset;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const swell = 0.85 + Math.sin(t * Math.PI * 0.65) * 0.25;
      const taper = swell * Math.pow(1 - t, 0.88) * baseRadius;
      const arch = Math.sin(t * Math.PI * 0.88) * upCurve;
      const center = origin.clone().addScaledVector(forward, t * length).addScaledVector(up, arch - t * t * 0.032);
      const twistAng = t * twist;
      tmpCol.copy(rootColor).lerp(midColor, Math.min(1, t * 1.48));
      if (t > 0.40) tmpCol.lerp(tipColor, (t - 0.40) / 0.60);
      tmpCol.offsetHSL(0, 0, tintShift);

      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2 + twistAng;
        const flat = k % 2 === 0 ? 1.16 : 0.84;
        const ridge = k === 2 || k === 6 ? 1.06 : 0.92;
        const p = center.clone()
          .addScaledVector(right, Math.cos(a) * taper * flat)
          .addScaledVector(up, Math.sin(a) * taper * 0.84 * ridge);
        positions.push(p.x, p.y, p.z);
        uvs.push(k / sides, t);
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

  for (let i = 0; i < 14; i++) {
    const side = i < 7 ? -1 : 1;
    const idx = i % 7;
    addClump(
      new THREE.Vector3(side * 0.24, 0.20 + (idx % 2) * 0.055, -0.21 + idx * 0.072),
      new THREE.Vector3(side * 0.34, 0.62 + (rand() - 0.5) * 0.22, -0.72 + (rand() - 0.5) * 0.18),
      0.032 + rand() * 0.02, 0.195 + rand() * 0.065, 0.062 + rand() * 0.014,
      side * (0.25 + rand() * 0.25), (rand() - 0.5) * 0.04
    );
  }
  for (let i = 0; i < 16; i++) {
    const a = -1.12 + (i / 15) * 2.24;
    addClump(
      new THREE.Vector3(Math.sin(a) * 0.25, 0.145 + (i % 3) * 0.065, -Math.cos(a) * 0.24 - 0.04),
      new THREE.Vector3(Math.sin(a) * 0.38, 0.10 + rand() * 0.44, -0.88),
      0.04 + rand() * 0.025, 0.24 + rand() * 0.08, 0.070 + rand() * 0.018,
      (rand() - 0.5) * 0.5, (rand() - 0.5) * 0.05
    );
  }
  for (let i = 0; i < 18; i++) {
    const row = i < 9 ? 0 : 1;
    const col = row === 0 ? i : i - 9;
    const x = -0.24 + (col / 8) * 0.48 + (rand() - 0.5) * 0.024;
    const z = row === 0 ? 0.12 + (rand() - 0.5) * 0.04 : -0.06 + (rand() - 0.5) * 0.05;
    addClump(
      new THREE.Vector3(x, 0.31 + (1 - Math.abs(x) * 2.0) * 0.04, z),
      new THREE.Vector3(x * 0.85 + (rand() - 0.5) * 0.18, 0.92, -0.44 - row * 0.28 + (rand() - 0.5) * 0.15),
      0.044 + rand() * 0.032, 0.29 + rand() * 0.10, 0.076 + rand() * 0.022,
      (rand() - 0.5) * 0.62, (rand() - 0.5) * 0.05
    );
  }
  const bangXs = [-0.25, -0.19, -0.13, -0.065, 0.0, 0.065, 0.13, 0.19, 0.25];
  bangXs.forEach((bx, idx) => {
    const isOuter = idx === 0 || idx === 8;
    const isSide = idx === 1 || idx === 7;
    const isMid = idx === 3 || idx === 5;
    addClump(
      new THREE.Vector3(bx, 0.295, 0.242),
      new THREE.Vector3(bx * 0.28, isOuter ? -0.72 : isSide ? -0.58 : -0.45, 0.72),
      0.026, isOuter ? 0.20 : isSide ? 0.16 : isMid ? 0.145 : 0.12,
      isOuter ? 0.056 : 0.048, (idx - 4) * 0.10, (rand() - 0.5) * 0.03
    );
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const nArr = geo.attributes.normal.array;
  for (let v = 0; v <= vSegs; v++) {
    const i0 = v * stride * 3;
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

export function createArticulatedHand(skinMat, side = 1, trackGeo = (g) => g) {
  const wrist = new THREE.Group();

  const palm = new THREE.Mesh(trackGeo(createBeveledBox(0.22, 0.14, 0.23, 0.036, 2)), skinMat);
  palm.position.set(0, -0.055, 0.0);
  palm.castShadow = true;
  palm.receiveShadow = true;
  wrist.add(palm);

  const fingerPivots = [];
  const fGeo = trackGeo(createBeveledBox(0.058, 0.105, 0.048, 0.016, 2));
  const fZ = [-0.082, -0.027, 0.027, 0.082];
  const fLens = [0.92, 1.05, 1.02, 0.85];
  fZ.forEach((fz, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.075, -0.105, fz);
    const seg = new THREE.Mesh(fGeo, skinMat);
    seg.scale.set(1.0, fLens[i], 1.0);
    seg.position.set(0, -0.045 * fLens[i], 0);
    seg.castShadow = true;
    pivot.add(seg);
    wrist.add(pivot);
    fingerPivots.push(pivot);
  });

  const knuckleGeo = trackGeo(new THREE.SphereGeometry(0.026, 8, 6));
  fZ.forEach((fz) => {
    const k = new THREE.Mesh(knuckleGeo, skinMat);
    k.position.set(side * 0.095, -0.102, fz);
    wrist.add(k);
  });

  const thumbPivot = new THREE.Group();
  thumbPivot.position.set(-0.095 * side, -0.04, 0.092);
  const thumbMesh = new THREE.Mesh(trackGeo(createBeveledBox(0.068, 0.115, 0.068, 0.022, 2)), skinMat);
  thumbMesh.position.set(0, -0.05, 0.015);
  thumbMesh.castShadow = true;
  thumbPivot.add(thumbMesh);
  wrist.add(thumbPivot);

  wrist.userData.setCurl = (amount) => {
    fingerPivots.forEach((fp, idx) => {
      const rest = 0.28 + (idx === 0 || idx === 3 ? 0.06 : 0);
      fp.rotation.z = -side * THREE.MathUtils.lerp(rest, 1.32, amount);
    });
    thumbPivot.rotation.x = THREE.MathUtils.lerp(0.22, 0.35, amount);
    thumbPivot.rotation.z = side * THREE.MathUtils.lerp(-0.18, 0.62, amount);
  };
  wrist.userData.setCurl(0);
  return wrist;
}

export function createYujiMaterials(anisotropy = 8) {
  const faceMaps = createYujiFaceMaps(anisotropy);
  const hairStrandBump = createHairStrandBump(anisotropy);
  const undercutMaps = createUndercutFadeTex(anisotropy);
  const hoodieMaps = createHoodieMaps(anisotropy);
  const pantsMaps = createPantsMaps(anisotropy);
  const zipperMaps = createZipperMaps();

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xdfb292, roughness: 0.66, metalness: 0.0
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceMaps.colorMap,
    bumpMap: faceMaps.bumpMap,
    bumpScale: 0.032,
    roughnessMap: faceMaps.roughnessMap,
    roughness: 0.66,
    metalness: 0.03,
    emissive: new THREE.Color(0xff2a38),
    emissiveMap: faceMaps.emissiveMap,
    emissiveIntensity: 0,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const hoodieMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: hoodieMaps.map,
    bumpMap: hoodieMaps.bumpMap,
    bumpScale: 0.03,
    roughnessMap: hoodieMaps.roughnessMap,
    roughness: 0.90,
    metalness: 0.04,
    sheen: 0.58,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0x46526d)
  });
  const hoodieInnerMat = new THREE.MeshStandardMaterial({ color: 0x3b1620, roughness: 0.94, metalness: 0.02 });
  const innerShirtMat = new THREE.MeshStandardMaterial({ color: 0x101218, roughness: 0.92, metalness: 0.04 });
  const cuffMat = new THREE.MeshStandardMaterial({
    color: 0x13161e, bumpMap: hoodieMaps.ribBumpMap, bumpScale: 0.035, roughness: 0.92, metalness: 0.04
  });
  const pantsMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: pantsMaps.map,
    bumpMap: pantsMaps.bumpMap,
    bumpScale: 0.024,
    roughness: 0.86,
    metalness: 0.04,
    sheen: 0.35,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color(0x363e52)
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d26, bumpMap: hoodieMaps.bumpMap, bumpScale: 0.012, roughness: 0.46, metalness: 0.14
  });
  const shoeAccentMat = new THREE.MeshStandardMaterial({ color: 0xa31d32, roughness: 0.38, metalness: 0.18 });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xdce0e8, bumpMap: hoodieMaps.ribBumpMap, bumpScale: 0.015, roughness: 0.56, metalness: 0.05
  });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0xc2c8d6, roughness: 0.85, metalness: 0.05 });
  const undercutMat = new THREE.MeshStandardMaterial({
    map: undercutMaps.map,
    alphaMap: undercutMaps.alphaMap,
    transparent: true,
    roughness: 0.90,
    metalness: 0.04,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1
  });
  const undercutSolidMat = new THREE.MeshStandardMaterial({ color: 0x151014, roughness: 0.92, metalness: 0.04 });
  const hairMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    bumpMap: hairStrandBump,
    bumpScale: 0.012,
    roughness: 0.42,
    metalness: 0.08,
    sheen: 0.42,
    sheenRoughness: 0.52,
    sheenColor: new THREE.Color(0xffc2d4),
    side: THREE.DoubleSide
  });
  const zipperMat = new THREE.MeshStandardMaterial({
    map: zipperMaps.map, bumpMap: zipperMaps.bumpMap, bumpScale: 0.035, roughness: 0.24, metalness: 0.88
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xdfe4ee, roughness: 0.18, metalness: 0.94 });
  const beltMat = new THREE.MeshStandardMaterial({
    color: 0x161920, bumpMap: hoodieMaps.bumpMap, bumpScale: 0.018, roughness: 0.52, metalness: 0.22
  });
  const kneePadMat = new THREE.MeshStandardMaterial({ color: 0x262b36, roughness: 0.44, metalness: 0.28 });

  const wireMaterials = [
    skinMat, faceMat, hoodieMat, hoodieInnerMat, innerShirtMat, cuffMat,
    pantsMat, shoeMat, shoeAccentMat, soleMat, cordMat, undercutMat,
    undercutSolidMat, hairMat, zipperMat, metalMat, beltMat, kneePadMat
  ];

  return {
    skinMat, faceMat, hoodieMat, hoodieInnerMat, innerShirtMat, cuffMat,
    pantsMat, shoeMat, shoeAccentMat, soleMat, cordMat, undercutMat,
    undercutSolidMat, hairMat, zipperMat, metalMat, beltMat, kneePadMat,
    wireMaterials,
    dispose: () => {
      wireMaterials.forEach((m) => m.dispose());
      faceMaps.colorMap.dispose();
      faceMaps.bumpMap.dispose();
      faceMaps.roughnessMap.dispose();
      faceMaps.emissiveMap.dispose();
      hairStrandBump.dispose();
      undercutMaps.map.dispose();
      undercutMaps.alphaMap.dispose();
      hoodieMaps.map.dispose();
      hoodieMaps.bumpMap.dispose();
      hoodieMaps.roughnessMap.dispose();
      hoodieMaps.ribBumpMap.dispose();
      pantsMaps.map.dispose();
      pantsMaps.bumpMap.dispose();
      zipperMaps.map.dispose();
      zipperMaps.bumpMap.dispose();
    }
  };
}

export function createYujiRig(mats) {
  const {
    skinMat, faceMat, hoodieMat, hoodieInnerMat, innerShirtMat, cuffMat,
    pantsMat, shoeMat, shoeAccentMat, soleMat, cordMat, undercutMat,
    undercutSolidMat, hairMat, zipperMat, metalMat, beltMat, kneePadMat
  } = mats;

  const disposableGeos = [];
  const trackGeo = (g) => { disposableGeos.push(g); return g; };

  const yuji = new THREE.Group();
  yuji.userData.preserveMorphMaterials = true;

  const createLeg = (side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.245, 0.82, 0);

    const thigh = new THREE.Mesh(trackGeo(createBeveledBox(0.415, 0.41, 0.415, 0.068, 3)), pantsMat);
    thigh.position.y = -0.205;
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    leg.add(thigh);

    const pocket = new THREE.Mesh(trackGeo(createBeveledBox(0.042, 0.165, 0.185, 0.014, 2)), cuffMat);
    pocket.position.set(side * 0.21, -0.20, 0.01);
    leg.add(pocket);

    const knee = new THREE.Group();
    knee.position.set(0, -0.39, 0);
    leg.add(knee);

    const kneeCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.185, 0.185, 0.36, 14)), pantsMat);
    kneeCap.rotation.z = Math.PI / 2;
    kneeCap.position.set(0, 0, -0.01);
    knee.add(kneeCap);

    const kneePad = new THREE.Mesh(trackGeo(createBeveledBox(0.24, 0.135, 0.075, 0.028, 2)), kneePadMat);
    kneePad.position.set(0, -0.01, 0.19);
    kneePad.castShadow = true;
    knee.add(kneePad);

    const shin = new THREE.Mesh(trackGeo(createBeveledBox(0.395, 0.27, 0.395, 0.058, 3)), pantsMat);
    shin.position.y = -0.125;
    shin.castShadow = true;
    shin.receiveShadow = true;
    knee.add(shin);

    const ankleFold = new THREE.Mesh(trackGeo(createBeveledBox(0.415, 0.088, 0.415, 0.032, 2)), cuffMat);
    ankleFold.position.y = -0.22;
    ankleFold.castShadow = true;
    knee.add(ankleFold);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.26, 0);
    knee.add(ankle);

    const collarPad = new THREE.Mesh(trackGeo(createBeveledBox(0.42, 0.11, 0.42, 0.038, 2)), shoeMat);
    collarPad.position.set(0, 0.01, 0.01);
    ankle.add(collarPad);

    const shoeUpper = new THREE.Mesh(trackGeo(createBeveledBox(0.44, 0.155, 0.56, 0.055, 3)), shoeMat);
    shoeUpper.position.set(0, -0.05, 0.06);
    shoeUpper.castShadow = true;
    shoeUpper.receiveShadow = true;
    ankle.add(shoeUpper);

    const heelCounter = new THREE.Mesh(trackGeo(createBeveledBox(0.452, 0.08, 0.14, 0.02, 2)), shoeAccentMat);
    heelCounter.position.set(0, -0.06, -0.15);
    ankle.add(heelCounter);

    const sideStripe = new THREE.Mesh(trackGeo(createBeveledBox(0.454, 0.032, 0.22, 0.01, 1)), shoeAccentMat);
    sideStripe.position.set(0, -0.05, 0.03);
    ankle.add(sideStripe);

    const tongue = new THREE.Mesh(trackGeo(createBeveledBox(0.18, 0.11, 0.05, 0.016, 2)), shoeMat);
    tongue.position.set(0, 0.035, 0.20);
    tongue.rotation.x = 0.28;
    ankle.add(tongue);

    for (let i = 0; i < 3; i++) {
      const lace = new THREE.Mesh(trackGeo(createBeveledBox(0.20, 0.018, 0.028, 0.006, 1)), soleMat);
      lace.position.set(0, 0.015 - i * 0.022, 0.23 + i * 0.032);
      lace.rotation.x = 0.22;
      ankle.add(lace);
    }

    const toeCap = new THREE.Mesh(trackGeo(createBeveledBox(0.43, 0.095, 0.16, 0.038, 2)), soleMat);
    toeCap.position.set(0, -0.085, 0.28);
    ankle.add(toeCap);

    const sole = new THREE.Mesh(trackGeo(createBeveledBox(0.465, 0.072, 0.60, 0.025, 2)), soleMat);
    sole.position.set(0, -0.134, 0.068);
    sole.castShadow = true;
    sole.receiveShadow = true;
    ankle.add(sole);

    leg.userData.knee = knee;
    leg.userData.ankle = ankle;
    return leg;
  };

  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);
  yuji.add(leftLeg, rightLeg);

  const torso = new THREE.Group();
  torso.position.y = 0.82;
  yuji.add(torso);

  const pelvis = new THREE.Mesh(trackGeo(createBeveledBox(0.86, 0.16, 0.43, 0.045, 2)), pantsMat);
  pelvis.position.y = 0.01;
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  torso.add(pelvis);

  const hem = new THREE.Mesh(trackGeo(createBeveledBox(0.91, 0.11, 0.465, 0.032, 2)), cuffMat);
  hem.position.y = 0.075;
  hem.castShadow = true;
  torso.add(hem);

  const belt = new THREE.Mesh(trackGeo(createBeveledBox(0.94, 0.068, 0.495, 0.018, 2)), beltMat);
  belt.position.y = 0.042;
  belt.castShadow = true;
  torso.add(belt);

  const beltBuckle = new THREE.Mesh(trackGeo(createBeveledBox(0.145, 0.082, 0.038, 0.012, 2)), metalMat);
  beltBuckle.position.set(0, 0.042, 0.246);
  torso.add(beltBuckle);

  const sidePouch = new THREE.Mesh(trackGeo(createBeveledBox(0.088, 0.145, 0.165, 0.022, 2)), beltMat);
  sidePouch.position.set(0.47, 0.038, 0.02);
  sidePouch.rotation.z = -0.08;
  sidePouch.castShadow = true;
  torso.add(sidePouch);

  const upperTorso = new THREE.Group();
  upperTorso.position.y = 0.10;
  torso.add(upperTorso);

  const chest = new THREE.Mesh(trackGeo(createBeveledBox(1.01, 0.78, 0.48, 0.078, 4)), hoodieMat);
  chest.position.y = 0.34;
  chest.castShadow = true;
  chest.receiveShadow = true;
  upperTorso.add(chest);

  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(trackGeo(createBeveledBox(0.435, 0.70, 0.052, 0.022, 2)), hoodieMat);
    panel.position.set(side * 0.26, 0.35, 0.236);
    panel.castShadow = true;
    upperTorso.add(panel);

    const seam = new THREE.Mesh(trackGeo(createBeveledBox(0.24, 0.028, 0.022, 0.008, 1)), cuffMat);
    seam.position.set(side * 0.34, 0.695, 0.205);
    seam.rotation.z = side * -0.18;
    upperTorso.add(seam);

    const pWelt = new THREE.Mesh(trackGeo(createBeveledBox(0.24, 0.042, 0.032, 0.01, 1)), cuffMat);
    pWelt.position.set(side * 0.27, 0.14, 0.264);
    pWelt.rotation.z = side * 0.34;
    upperTorso.add(pWelt);

    const eyelet = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.018, 0.006, 8, 12)), metalMat);
    eyelet.position.set(side * 0.115, 0.695, 0.256);
    upperTorso.add(eyelet);

    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.115, 0.695, 0.260),
      new THREE.Vector3(side * (0.125 + (side > 0 ? 0.008 : 0)), 0.58, 0.286),
      new THREE.Vector3(side * 0.12, 0.45, 0.280)
    ]);
    const cord = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(cordCurve, 12, 0.010, 6, false)), cordMat);
    cord.castShadow = true;
    upperTorso.add(cord);

    const aglet = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.013, 0.011, 0.044, 8)), metalMat);
    aglet.position.set(side * 0.12, 0.435, 0.280);
    upperTorso.add(aglet);
  }

  const innerTee = new THREE.Mesh(trackGeo(createBeveledBox(0.24, 0.18, 0.12, 0.025, 2)), innerShirtMat);
  innerTee.position.set(0, 0.68, 0.185);
  upperTorso.add(innerTee);

  const collarOuter = new THREE.Mesh(trackGeo(createBeveledBox(0.68, 0.155, 0.55, 0.062, 3)), hoodieMat);
  collarOuter.position.set(0, 0.755, -0.025);
  collarOuter.castShadow = true;
  upperTorso.add(collarOuter);

  const collarInner = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 0.13, 20)), hoodieInnerMat);
  collarInner.position.set(0, 0.765, -0.02);
  upperTorso.add(collarInner);

  const backHood = new THREE.Mesh(trackGeo(createBeveledBox(0.60, 0.26, 0.22, 0.088, 3)), hoodieMat);
  backHood.position.set(0, 0.66, -0.27);
  backHood.rotation.x = 0.24;
  backHood.castShadow = true;
  upperTorso.add(backHood);

  const hoodLip = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.22, 0.055, 10, 22, Math.PI * 1.15)), hoodieInnerMat);
  hoodLip.position.set(0, 0.71, -0.225);
  hoodLip.rotation.set(Math.PI * 0.48, 0, Math.PI * 0.42);
  upperTorso.add(hoodLip);

  const zipperStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.76, 0.028)), zipperMat);
  zipperStrip.position.set(0, 0.34, 0.248);
  upperTorso.add(zipperStrip);

  const zipperSlider = new THREE.Mesh(trackGeo(createBeveledBox(0.052, 0.048, 0.028, 0.008, 1)), metalMat);
  zipperSlider.position.set(0, 0.635, 0.270);
  upperTorso.add(zipperSlider);

  const zipperPull = new THREE.Mesh(trackGeo(createBeveledBox(0.032, 0.072, 0.016, 0.005, 1)), metalMat);
  zipperPull.position.set(0, 0.592, 0.278);
  upperTorso.add(zipperPull);

  const head = new THREE.Group();
  head.position.set(0, 1.05, 0.0);
  upperTorso.add(head);

  const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.145, 0.165, 0.20, 20)), skinMat);
  neck.position.y = -0.255;
  neck.castShadow = true;
  head.add(neck);

  const headBox = new THREE.Mesh(trackGeo(createBeveledBox(0.56, 0.56, 0.54, 0.062, 5)), skinMat);
  headBox.castShadow = true;
  headBox.receiveShadow = true;
  head.add(headBox);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(trackGeo(createBeveledBox(0.055, 0.145, 0.095, 0.022, 2)), skinMat);
    ear.position.set(side * 0.285, -0.02, -0.01);
    ear.castShadow = true;
    head.add(ear);
  }

  const facePatch = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.47, 0.47)), faceMat);
  facePatch.position.set(0, -0.005, 0.273);
  facePatch.renderOrder = 3;
  head.add(facePatch);

  const backUndercut = new THREE.Mesh(trackGeo(createBeveledBox(0.576, 0.34, 0.25, 0.048, 3)), undercutSolidMat);
  backUndercut.position.set(0, 0.045, -0.155);
  backUndercut.castShadow = true;
  head.add(backUndercut);

  const sideUndercut = new THREE.Mesh(trackGeo(createBeveledBox(0.580, 0.23, 0.34, 0.042, 3)), undercutMat);
  sideUndercut.position.set(0, 0.11, -0.09);
  head.add(sideUndercut);

  const hairMesh = new THREE.Mesh(trackGeo(createMergedYujiHairGeometry()), hairMat);
  hairMesh.castShadow = true;
  hairMesh.receiveShadow = true;
  head.add(hairMesh);

  const createArm = (side) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.67, 0.67, 0);

    const shoulderCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.172, 16, 12)), hoodieMat);
    shoulderCap.scale.set(1.0, 0.9, 1.0);
    shoulderCap.position.set(-side * 0.02, -0.02, 0);
    shoulderCap.castShadow = true;
    arm.add(shoulderCap);

    const upperSleeve = new THREE.Mesh(trackGeo(createBeveledBox(0.325, 0.32, 0.325, 0.062, 3)), hoodieMat);
    upperSleeve.position.y = -0.145;
    upperSleeve.castShadow = true;
    upperSleeve.receiveShadow = true;
    arm.add(upperSleeve);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.29, 0);
    arm.add(elbow);

    const elbowCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.148, 12, 10)), hoodieMat);
    elbow.add(elbowCap);

    const lowerSleeve = new THREE.Mesh(trackGeo(createBeveledBox(0.31, 0.28, 0.31, 0.056, 3)), hoodieMat);
    lowerSleeve.position.y = -0.135;
    lowerSleeve.castShadow = true;
    lowerSleeve.receiveShadow = true;
    elbow.add(lowerSleeve);

    const crease = new THREE.Mesh(trackGeo(createBeveledBox(0.33, 0.068, 0.33, 0.028, 2)), hoodieMat);
    crease.position.y = -0.185;
    elbow.add(crease);

    const cuff = new THREE.Mesh(trackGeo(createBeveledBox(0.325, 0.092, 0.325, 0.026, 2)), cuffMat);
    cuff.position.y = -0.26;
    cuff.castShadow = true;
    elbow.add(cuff);

    const wrist = createArticulatedHand(skinMat, side, trackGeo);
    wrist.position.y = -0.29;
    elbow.add(wrist);

    arm.userData.elbow = elbow;
    arm.userData.wrist = wrist;
    return arm;
  };

  const leftArm = createArm(-1);
  const rightArm = createArm(1);
  upperTorso.add(leftArm, rightArm);

  return {
    yuji,
    leftLeg,
    rightLeg,
    torso,
    upperTorso,
    head,
    leftArm,
    rightArm,
    disposeGeos: () => {
      disposableGeos.forEach((g) => g.dispose());
    }
  };
}

export function createYujiVfx(scene, rig, anisotropy = 8) {
  const disposableGeos = [];
  const disposableMats = [];
  const trackGeo = (g) => { disposableGeos.push(g); return g; };
  const trackMat = (m) => { disposableMats.push(m); return m; };

  const crackDecalTex = createCrackDecalTex(anisotropy);
  const smokePuffTex = createSmokePuffTex();
  const sparkStreakTex = createSparkStreakTex();

  const createArmSmear = (parentArm, side) => {
    const segs = 20;
    const innerR = 0.24;
    const outerR = 0.72;
    const arc = Math.PI * 0.85;
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const a = (t - 0.5) * arc;
      const w = Math.sin(t * Math.PI);
      const rOut = THREE.MathUtils.lerp(innerR + 0.08, outerR, w);
      positions.push(
        Math.cos(a) * innerR, Math.sin(a) * innerR, 0,
        Math.cos(a) * rOut, Math.sin(a) * rOut, 0
      );
      uvs.push(t, 0, t, 1);
    }
    for (let i = 0; i < segs; i++) {
      const k = i * 2;
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = trackMat(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uOpacity: { value: 0 }, uColor: { value: new THREE.Color(0xff1444) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform float uOpacity; uniform vec3 uColor; varying vec2 vUv; void main(){ float arcFade=smoothstep(0.0,0.25,vUv.x)*smoothstep(1.0,0.72,vUv.x); float radEdge=smoothstep(0.0,0.45,vUv.y)*smoothstep(1.0,0.85,vUv.y); vec3 col=mix(uColor*0.85,vec3(1.0,0.96,0.98)*1.9,smoothstep(0.68,0.95,vUv.y)); float alpha=arcFade*radEdge*uOpacity; if(alpha<0.01) discard; gl_FragColor=vec4(col,alpha); }`
    }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(side * 0.05, -0.32, 0.12);
    mesh.rotation.set(Math.PI * 0.36, side * 0.35, side > 0 ? -0.45 : Math.PI - 0.35);
    mesh.visible = false;
    (parentArm.userData.elbow || parentArm).add(mesh);
    return { mesh, mat };
  };
  const rightArmSmear = createArmSmear(rig.rightArm, 1);
  const leftArmSmear = createArmSmear(rig.leftArm, -1);

  const createFireShaderMat = (speed = 5.5, intensity = 1.85) => trackMat(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uSpeed: { value: speed }, uIntensity: { value: intensity } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `${NOISE_GLSL} uniform float uTime; uniform float uOpacity; uniform float uSpeed; uniform float uIntensity; varying vec2 vUv; void main(){ vec2 uv1=vec2(vUv.x*3.8,vUv.y*3.2-uTime*uSpeed); vec2 uv2=vec2(vUv.x*7.2+1.4,vUv.y*5.6-uTime*uSpeed*1.65); float n=fbm(uv1)*0.65+fbm(uv2)*0.35; float edge=smoothstep(0.0,0.22,vUv.x)*smoothstep(1.0,0.78,vUv.x); float tail=smoothstep(0.0,0.14,vUv.y)*smoothstep(1.0,0.22,vUv.y); float shape=n*edge*tail; float alpha=smoothstep(0.12,0.62,shape)*uOpacity; if(alpha<0.01) discard; vec3 col=mix(vec3(0.29,0.027,0.0),vec3(1.0,0.28,0.0),smoothstep(0.12,0.34,shape)); col=mix(col,vec3(1.0,0.86,0.4),smoothstep(0.32,0.56,shape)); col=mix(col,vec3(1.0,0.98,0.92)*2.2,smoothstep(0.54,0.82,shape)); gl_FragColor=vec4(col*uIntensity,alpha); }`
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
      positions.push(
        Math.sin(a) * (radius - w * 0.4), Math.cos(a) * (radius - w * 0.4) - radius * 0.72, 0,
        Math.sin(a) * (radius + w * 0.6), Math.cos(a) * (radius + w * 0.6) - radius * 0.72, Math.sin(t * Math.PI) * 0.08
      );
      uvs.push(t, 0, t, 1);
    }
    for (let i = 0; i < segs; i++) { const a = i * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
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
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return trackGeo(geo);
  };

  const MAX_DEBRIS = 48;
  const rawRockGeo = new THREE.IcosahedronGeometry(1, 0);
  const rPos = rawRockGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const vx = rPos.getX(i); const vy = rPos.getY(i); const vz = rPos.getZ(i);
    const s = 0.72 + Math.abs(Math.sin(vx * 4.3 + vy * 7.1 + vz * 2.9)) * 0.52;
    rPos.setXYZ(i, vx * s, vy * s * 0.82, vz * s);
  }
  rawRockGeo.computeVertexNormals();
  trackGeo(rawRockGeo);
  const rockMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b3129, roughness: 0.92, metalness: 0.14, flatShading: true }));
  const debrisMesh = new THREE.InstancedMesh(rawRockGeo, rockMat, MAX_DEBRIS);
  debrisMesh.castShadow = true;
  debrisMesh.receiveShadow = true;
  debrisMesh.frustumCulled = false;
  scene.add(debrisMesh);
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

  const punchAuraMat = createShockShellMat(0xff1133);
  const punchAura = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.42, 20, 16)), punchAuraMat);
  punchAura.position.set(0, -0.04, 0.06);
  punchAura.visible = false;
  rig.rightArm.userData.wrist.add(punchAura);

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
    const mat = trackMat(new THREE.LineBasicMaterial({ color: i % 3 === 0 ? 0x0d0206 : 0xff1133, transparent: true, opacity: 0, blending: i % 3 === 0 ? THREE.NormalBlending : THREE.AdditiveBlending }));
    const line = new THREE.Line(geo, mat);
    lightningGroup.add(line);
    return { line, geo, mat };
  });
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
    fugaBowGroup.add(new THREE.Mesh(createTaperedRibbonGeo(bowCurve, 0.14 + (i % 2) * 0.05, 22), mat));
    fugaBowRibbons.push(mat);
  }
  const bowStringGeo = trackGeo(new THREE.BufferGeometry());
  bowStringGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 1.04, -0.36, 0, 0, -0.82, 0, -1.04, -0.36]), 3));
  const bowStringMat = trackMat(new THREE.LineBasicMaterial({ color: 0xfff5d6, transparent: true, opacity: 0.95 }));
  fugaBowGroup.add(new THREE.Line(bowStringGeo, bowStringMat));

  const fugaArrowGroup = new THREE.Group();
  fugaArrowGroup.visible = false;
  scene.add(fugaArrowGroup);
  const arrowBladeCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, -1.25), new THREE.Vector3(0, 0, 0.35), new THREE.Vector3(0, 0, 1.85)]);
  const arrowCoreMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfff8e0, transparent: true, opacity: 0.98, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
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
    trackMat(new THREE.MeshBasicMaterial({ map: crackDecalTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
  );
  crackDecal.rotation.x = -Math.PI / 2;
  crackDecal.position.y = 0.022;
  crackDecal.visible = false;
  scene.add(crackDecal);

  const shockShells = Array.from({ length: 4 }, () => {
    const mat = createShockShellMat(0xff3818);
    const mesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.0, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.52)), mat);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, mat, active: false, scale: 0.4, speed: 12, alpha: 0, fade: 2.0 };
  });
  const spawnShockShell = (x, z, colorHex = 0xff2244, startScale = 0.5, speed = 11.5, fade = 2.0, alpha = 0.92) => {
    const sw = shockShells.find((s) => !s.active) || shockShells[0];
    sw.active = true; sw.scale = startScale; sw.speed = speed; sw.fade = fade; sw.alpha = alpha;
    sw.mat.uniforms.uColor.value.setHex(colorHex); sw.mat.uniforms.uOpacity.value = alpha;
    sw.mesh.position.set(x, 0.02, z); sw.mesh.scale.set(startScale, startScale * 0.55, startScale); sw.mesh.visible = true;
  };

  const resetArmSmears = () => {
    rightArmSmear.mesh.visible = false;
    rightArmSmear.mat.uniforms.uOpacity.value = 0;
    leftArmSmear.mesh.visible = false;
    leftArmSmear.mat.uniforms.uOpacity.value = 0;
  };

  const resetActive = () => {
    resetArmSmears();
    punchAura.visible = false;
    blackFlashCore.visible = false;
    punchCone1.visible = false;
    punchCone2.visible = false;
    lightningGroup.visible = false;
    dismantleSlashes.forEach((ds) => { ds.active = false; ds.mesh.visible = false; });
    cleaveGroup.visible = false;
    cleaveBlades.forEach((cb) => { cb.active = false; cb.mat.uniforms.uOpacity.value = 0; });
    fugaBowGroup.visible = false;
    fugaArrowGroup.visible = false;
    fugaDome.visible = false;
    fugaPillar.visible = false;
    fugaFloorSlivers.forEach((fs) => { fs.mesh.visible = false; });
  };

  const updateUniforms = (simTime) => {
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
  };

  const stepPools = (dt, simTime) => {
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
            color: 0xff2244,
            life: 0.36
          });
        }
      } else if (ds.age >= 0.62) {
        ds.active = false;
        ds.mesh.visible = false;
      }
    });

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
      const fs = d.age > d.life - 0.5 ? (d.life - d.age) / 0.5 : 1.0;
      _dummy.position.set(d.x, d.y, d.z);
      _dummy.rotation.set(d.rx, d.ry, d.rz);
      _dummy.scale.setScalar(d.radius * Math.max(0.01, fs));
      _dummy.updateMatrix();
      debrisMesh.setMatrixAt(i, _dummy.matrix);
    }
    debrisMesh.instanceMatrix.needsUpdate = true;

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
      crackDecalTex.dispose();
      smokePuffTex.dispose();
      sparkStreakTex.dispose();
    }
  };
}
