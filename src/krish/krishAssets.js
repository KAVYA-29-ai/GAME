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

export function heightToNormalMap(heightCanvas, strength = 2.0) {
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
  return new THREE.CanvasTexture(normalCanvas);
}

export function createDragonScaleMaps(anisotropy = 8) {
  const size = 512;
  const [albedo, bump, rough, emissive] = [0, 1, 2, 3].map(() => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
  });
  const aCtx = albedo.getContext('2d');
  const bCtx = bump.getContext('2d');
  const rCtx = rough.getContext('2d');
  const eCtx = emissive.getContext('2d');
  aCtx.fillStyle = '#e5b244'; aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#383838'; bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#a4a4a4'; rCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#241b09'; eCtx.fillRect(0, 0, size, size);
  const cols = 12, rows = 14, cw = size / cols, ch = size / rows;
  for (let r = -1; r <= rows + 1; r++) {
    const offX = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols + 1; c++) {
      const cx = c * cw + offX, cy = r * ch, vShift = (Math.random() - 0.5) * 12;
      const drawDiamond = (ctx, sx, sy) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy - ch * sy);
        ctx.lineTo(cx + cw * sx, cy + ch * (sy * 0.08));
        ctx.lineTo(cx, cy + ch * sy * 1.06);
        ctx.lineTo(cx - cw * sx, cy + ch * (sy * 0.08));
        ctx.closePath();
      };
      const g = aCtx.createRadialGradient(cx, cy - ch * 0.14, 2, cx, cy, cw * 0.65);
      g.addColorStop(0.0, '#FFF8DC');
      g.addColorStop(0.55, `rgb(${Math.min(255, Math.round(255 + vShift * 0.2))}, ${Math.min(255, Math.round(232 + vShift * 0.5))}, ${Math.min(235, Math.round(170 + vShift * 0.7))})`);
      g.addColorStop(0.88, '#F0BE50');
      g.addColorStop(1.0, '#d8a034');
      aCtx.fillStyle = g; drawDiamond(aCtx, 0.51, 0.55); aCtx.fill();
      aCtx.strokeStyle = 'rgba(205, 150, 46, 0.45)'; aCtx.lineWidth = 1.6; aCtx.stroke();
      const bg = bCtx.createRadialGradient(cx, cy - ch * 0.1, 2, cx, cy, cw * 0.58);
      bg.addColorStop(0.0, '#f4f4f4'); bg.addColorStop(0.6, '#b0b0b0');
      bg.addColorStop(0.92, '#484848'); bg.addColorStop(1.0, '#222222');
      bCtx.fillStyle = bg; drawDiamond(bCtx, 0.49, 0.53); bCtx.fill();
      const rv = 68 + Math.floor(Math.random() * 34);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`; drawDiamond(rCtx, 0.45, 0.49); rCtx.fill();
      const eg = eCtx.createRadialGradient(cx, cy, 2, cx, cy, cw * 0.55);
      eg.addColorStop(0.0, 'rgba(65, 52, 26, 0.65)');
      eg.addColorStop(0.82, 'rgba(42, 32, 12, 0.45)');
      eg.addColorStop(1.0, 'rgba(130, 96, 30, 0.25)');
      eCtx.fillStyle = eg; drawDiamond(eCtx, 0.46, 0.5); eCtx.fill();
    }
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

export function createFlameFinMaps(anisotropy = 8) {
  const w = 256, h = 256;
  const colorCanvas = document.createElement('canvas');
  const alphaCanvas = document.createElement('canvas');
  colorCanvas.width = alphaCanvas.width = w;
  colorCanvas.height = alphaCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d');
  const aCtx = alphaCanvas.getContext('2d');
  const colGrad = cCtx.createLinearGradient(0, h, 0, 0);
  colGrad.addColorStop(0.0, '#F0BE50');
  colGrad.addColorStop(0.36, '#FFE8AA');
  colGrad.addColorStop(0.76, '#FFF4D0');
  colGrad.addColorStop(1.0, '#FFF8DC');
  cCtx.fillStyle = colGrad; cCtx.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) {
    const x0 = (i / 25) * w, x1 = x0 + (Math.random() - 0.5) * 26;
    cCtx.strokeStyle = i % 2 === 0 ? 'rgba(255, 252, 236, 0.72)' : 'rgba(236, 182, 68, 0.42)';
    cCtx.lineWidth = 2 + Math.random() * 2.5;
    cCtx.beginPath(); cCtx.moveTo(x0, h);
    cCtx.quadraticCurveTo((x0 + x1) * 0.5 - 12, h * 0.5, x1, 0); cCtx.stroke();
  }
  aCtx.fillStyle = '#000000'; aCtx.fillRect(0, 0, w, h);
  aCtx.fillStyle = '#ffffff';
  const drawTongue = (cx, baseW, peakY, lean) => {
    aCtx.beginPath(); aCtx.moveTo(cx - baseW * 0.5, h);
    aCtx.quadraticCurveTo(cx - baseW * 0.28 + lean * 0.25, h * 0.48, cx + lean, peakY);
    aCtx.quadraticCurveTo(cx + baseW * 0.22 + lean * 0.55, h * 0.48, cx + baseW * 0.5, h);
    aCtx.closePath(); aCtx.fill();
  };
  drawTongue(w * 0.24, w * 0.46, h * 0.28, -22);
  drawTongue(w * 0.5, w * 0.58, h * 0.03, -34);
  drawTongue(w * 0.74, w * 0.42, h * 0.2, -42);
  const map = new THREE.CanvasTexture(colorCanvas);
  const alphaMap = new THREE.CanvasTexture(alphaCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, alphaMap].forEach((t) => { t.anisotropy = anisotropy; });
  return { map, alphaMap };
}

export function createIronArmorMaps(anisotropy = 8) {
  const size = 512;
  const [albedo, bump, rough] = [0, 1, 2].map(() => {
    const c = document.createElement('canvas'); c.width = c.height = size; return c;
  });
  const aCtx = albedo.getContext('2d'), bCtx = bump.getContext('2d'), rCtx = rough.getContext('2d');
  aCtx.fillStyle = '#1c1c1e'; aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080'; bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#585858'; rCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size, y = Math.random() * size;
    const len = 8 + Math.random() * 44, ang = Math.random() * Math.PI * 2;
    aCtx.strokeStyle = Math.random() > 0.35 ? 'rgba(205,208,214,0.22)' : 'rgba(8,8,10,0.4)';
    aCtx.lineWidth = 0.8 + Math.random() * 1.3;
    aCtx.beginPath(); aCtx.moveTo(x, y); aCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); aCtx.stroke();
    bCtx.strokeStyle = 'rgba(30,30,30,0.55)'; bCtx.lineWidth = 1.2;
    bCtx.beginPath(); bCtx.moveTo(x, y); bCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); bCtx.stroke();
    rCtx.strokeStyle = 'rgba(215,215,215,0.45)'; rCtx.lineWidth = 1.2;
    rCtx.beginPath(); rCtx.moveTo(x, y); rCtx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); rCtx.stroke();
  }
  const map = new THREE.CanvasTexture(albedo);
  const bumpMap = new THREE.CanvasTexture(bump);
  const roughnessMap = new THREE.CanvasTexture(rough);
  const normalMap = heightToNormalMap(bump, 2.0);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap, roughnessMap, normalMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropy;
  });
  return { map, bumpMap, roughnessMap, normalMap };
}

export function createFabricWeaveMaps(anisotropy = 8) {
  const size = 512;
  const [albedo, bump, rough] = [0, 1, 2].map(() => {
    const c = document.createElement('canvas'); c.width = c.height = size; return c;
  });
  const aCtx = albedo.getContext('2d'), bCtx = bump.getContext('2d'), rCtx = rough.getContext('2d');
  aCtx.fillStyle = '#161619'; aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080'; bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e5e5e5'; rCtx.fillRect(0, 0, size, size);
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
  const map = new THREE.CanvasTexture(albedo);
  const bumpMap = new THREE.CanvasTexture(bump);
  const roughnessMap = new THREE.CanvasTexture(rough);
  const normalMap = heightToNormalMap(bump, 1.8);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap, roughnessMap, normalMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.anisotropy = anisotropy;
  });
  return { map, bumpMap, roughnessMap, normalMap };
}

export function createTsukaWrapTexture(anisotropy = 8) {
  const size = 256;
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c89b38'; ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#141416'; ctx.lineWidth = 22;
  for (let i = -size; i < size * 2; i += 48) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + size, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(i + size, 0); ctx.lineTo(i, size); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 1); tex.anisotropy = anisotropy;
  return tex;
}

export function createDragonVeinSkinMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas'), emissive = document.createElement('canvas');
  albedo.width = albedo.height = emissive.width = emissive.height = size;
  const aCtx = albedo.getContext('2d'), eCtx = emissive.getContext('2d');
  aCtx.fillStyle = '#e5be9e'; aCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000'; eCtx.fillRect(0, 0, size, size);
  let x = 120, y = 290;
  eCtx.strokeStyle = '#ffbe2b'; eCtx.lineWidth = 4; eCtx.shadowColor = '#ff8c00'; eCtx.shadowBlur = 10;
  eCtx.beginPath(); eCtx.moveTo(x, y);
  for (let i = 0; i < 6; i++) {
    x += 14 + Math.random() * 18; y += (Math.random() - 0.35) * 28; eCtx.lineTo(x, y);
  }
  eCtx.stroke();
  const map = new THREE.CanvasTexture(albedo);
  const emissiveMap = new THREE.CanvasTexture(emissive);
  map.colorSpace = THREE.SRGBColorSpace; emissiveMap.colorSpace = THREE.SRGBColorSpace;
  [map, emissiveMap].forEach((t) => { t.anisotropy = anisotropy; });
  return { map, emissiveMap };
}

export function createFaceMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas'), emissive = document.createElement('canvas');
  albedo.width = albedo.height = emissive.width = emissive.height = size;
  const aCtx = albedo.getContext('2d'), eCtx = emissive.getContext('2d');
  aCtx.fillStyle = '#e5be9e'; aCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000'; eCtx.fillRect(0, 0, size, size);
  [164, 348].forEach((cx, idx) => {
    const side = idx === 0 ? -1 : 1;
    aCtx.fillStyle = '#ffffff';
    aCtx.beginPath();
    aCtx.moveTo(cx - 56, 214); aCtx.lineTo(cx + 56, 214);
    aCtx.lineTo(cx + 48, 258); aCtx.lineTo(cx - 48, 258);
    aCtx.closePath(); aCtx.fill();
    aCtx.strokeStyle = '#111111'; aCtx.lineWidth = 8; aCtx.stroke();
    const ig = aCtx.createRadialGradient(cx, 236, 5, cx, 236, 30);
    ig.addColorStop(0, '#fff7b0'); ig.addColorStop(0.55, '#ffaa00'); ig.addColorStop(1, '#c85a00');
    aCtx.fillStyle = ig; aCtx.beginPath(); aCtx.arc(cx, 236, 25, 0, Math.PI * 2); aCtx.fill();
    aCtx.fillStyle = '#140c04'; aCtx.beginPath(); aCtx.arc(cx, 236, 10, 0, Math.PI * 2); aCtx.fill();
    aCtx.fillStyle = '#ffffff'; aCtx.beginPath(); aCtx.arc(cx - 8, 226, 6, 0, Math.PI * 2); aCtx.fill();
    eCtx.fillStyle = '#ffbb18'; eCtx.beginPath(); eCtx.arc(cx, 236, 24, 0, Math.PI * 2); eCtx.fill();
    aCtx.strokeStyle = '#121010'; aCtx.lineWidth = 15; aCtx.lineCap = 'round';
    aCtx.beginPath(); aCtx.moveTo(cx - side * 58, 198); aCtx.lineTo(cx + side * 54, 174); aCtx.stroke();
  });
  aCtx.fillStyle = 'rgba(130, 82, 54, 0.38)';
  aCtx.beginPath(); aCtx.arc(256, 294, 8, 0, Math.PI * 2); aCtx.fill();
  aCtx.strokeStyle = '#5c3422'; aCtx.lineWidth = 6.5; aCtx.lineCap = 'round';
  aCtx.beginPath(); aCtx.moveTo(212, 356); aCtx.quadraticCurveTo(256, 344, 300, 356); aCtx.stroke();
  const map = new THREE.CanvasTexture(albedo);
  const emissiveMap = new THREE.CanvasTexture(emissive);
  map.colorSpace = THREE.SRGBColorSpace; emissiveMap.colorSpace = THREE.SRGBColorSpace;
  [map, emissiveMap].forEach((t) => { t.anisotropy = anisotropy; });
  return { map, emissiveMap };
}

export function createHairMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas'), rough = document.createElement('canvas');
  albedo.width = albedo.height = rough.width = rough.height = size;
  const aCtx = albedo.getContext('2d'), rCtx = rough.getContext('2d');
  aCtx.fillStyle = '#141212'; aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#9e9e9e'; rCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * size, w = 1 + Math.random() * 2.5, tone = Math.random();
    aCtx.fillStyle = tone > 0.72 ? 'rgba(54, 36, 26, 0.42)' : tone > 0.35 ? 'rgba(28, 22, 20, 0.55)' : 'rgba(10, 10, 12, 0.6)';
    aCtx.fillRect(x, 0, w, size);
    const rv = 110 + Math.floor(Math.random() * 110);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`; rCtx.fillRect(x, 0, w, size);
  }
  const map = new THREE.CanvasTexture(albedo);
  const roughnessMap = new THREE.CanvasTexture(rough);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, roughnessMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropy;
  });
  return { map, roughnessMap };
}

export function createRuinsStoneMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas'), bump = document.createElement('canvas');
  albedo.width = albedo.height = bump.width = bump.height = size;
  const aCtx = albedo.getContext('2d'), bCtx = bump.getContext('2d');
  aCtx.fillStyle = '#4e4238'; aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080'; bCtx.fillRect(0, 0, size, size);
  const rowH = size / 8;
  for (let r = 0; r < 8; r++) {
    const offset = (r % 2) * 32;
    for (let c = -1; c < 6; c++) {
      const x = c * 110 + offset, y = r * rowH, shade = (Math.random() - 0.5) * 18;
      aCtx.fillStyle = `rgb(${84 + shade}, ${71 + shade}, ${60 + shade})`;
      aCtx.fillRect(x + 2, y + 2, 106, rowH - 4);
      aCtx.strokeStyle = '#28201a'; aCtx.lineWidth = 3; aCtx.strokeRect(x + 2, y + 2, 106, rowH - 4);
      bCtx.fillStyle = `rgb(${135 + shade}, ${135 + shade}, ${135 + shade})`;
      bCtx.fillRect(x + 3, y + 3, 104, rowH - 6);
    }
  }
  const map = new THREE.CanvasTexture(albedo);
  const normalMap = heightToNormalMap(bump, 2.0);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, normalMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); t.anisotropy = anisotropy;
  });
  return { map, normalMap };
}

export function createBeveledBlock(w, h, d, bevel = 0.032, mat) {
  const hw = Math.max(0.01, w / 2 - bevel), hh = Math.max(0.01, h / 2 - bevel);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh); shape.lineTo(hw, -hh); shape.lineTo(hw, hh); shape.lineTo(-hw, hh); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, d - bevel * 2),
    bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4
  });
  geo.center();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

export function createSoftGlowSprite(inner, mid, outer) {
  const size = 128;
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner); g.addColorStop(0.35, mid); g.addColorStop(1, outer);
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

export function createScorchDecalTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const ctx = c.getContext('2d'); ctx.clearRect(0, 0, 512, 512);
  ctx.save(); ctx.translate(256, 290); ctx.beginPath(); ctx.arc(0, 0, 175, Math.PI * 1.15, Math.PI * 1.85);
  ctx.strokeStyle = 'rgba(18, 10, 6, 0.92)'; ctx.lineWidth = 42; ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(10, 6, 4, 0.9)'; ctx.shadowBlur = 18; ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 130, 20, 0.9)'; ctx.lineWidth = 10;
  ctx.shadowColor = 'rgba(255, 90, 0, 1.0)'; ctx.shadowBlur = 22; ctx.stroke();
  ctx.restore();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

export function createFloorCrackTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const ctx = c.getContext('2d'); ctx.clearRect(0, 0, 512, 512);
  const bg = ctx.createRadialGradient(256, 256, 12, 256, 256, 230);
  bg.addColorStop(0, 'rgba(255, 150, 20, 0.55)');
  bg.addColorStop(0.35, 'rgba(25, 14, 8, 0.65)');
  bg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12; i++) {
    let ang = (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.28, x = 256, y = 256;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      ang += (Math.random() - 0.5) * 0.65; const step = 28 + Math.random() * 24;
      x += Math.cos(ang) * step; y += Math.sin(ang) * step; ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(18, 8, 2, 0.95)'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 185, 45, 0.95)'; ctx.lineWidth = 3.5;
    ctx.shadowColor = '#ff7b00'; ctx.shadowBlur = 12; ctx.stroke(); ctx.shadowBlur = 0;
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

export function createClawGougeTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const ctx = c.getContext('2d'); ctx.clearRect(0, 0, 512, 512);
  [1, -1].forEach((dir) => {
    ctx.save(); ctx.translate(256, 256); ctx.rotate(dir * 0.62);
    [-54, -18, 18, 54].forEach((ox) => {
      ctx.beginPath(); ctx.moveTo(ox, -180); ctx.quadraticCurveTo(ox + dir * 18, 0, ox, 180);
      ctx.strokeStyle = 'rgba(16, 8, 4, 0.92)'; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 178, 42, 0.95)'; ctx.lineWidth = 4.5;
      ctx.shadowColor = '#ff7800'; ctx.shadowBlur = 14; ctx.stroke(); ctx.shadowBlur = 0;
    });
    ctx.restore();
  });
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

export function createCraterTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(256, 256, 8, 256, 256, 240);
  g.addColorStop(0, 'rgba(255, 246, 195, 1.0)');
  g.addColorStop(0.22, 'rgba(255, 130, 18, 0.92)');
  g.addColorStop(0.55, 'rgba(42, 16, 6, 0.72)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

export function createStarFlashTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 2, 128, 128, 128);
  g.addColorStop(0, 'rgba(255, 255, 240, 1)');
  g.addColorStop(0.3, 'rgba(255, 200, 70, 0.85)');
  g.addColorStop(0.7, 'rgba(255, 100, 10, 0.25)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}
