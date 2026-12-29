// @ts-nocheck
import * as THREE from 'three';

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
  const sample = (x, y) => src[((((y % h) + h) % h) * w + (((x % w) + w) % w)) * 4] / 255;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = sample(x + 1, y - 1) + 2 * sample(x + 1, y) + sample(x + 1, y + 1) - (sample(x - 1, y - 1) + 2 * sample(x - 1, y) + sample(x - 1, y + 1));
      const dy = sample(x - 1, y + 1) + 2 * sample(x, y + 1) + sample(x + 1, y + 1) - (sample(x - 1, y - 1) + 2 * sample(x, y - 1) + sample(x + 1, y - 1));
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

export function createUnderwaterEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x1f6e92);
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(24, 24, 16), new THREE.MeshBasicMaterial({ color: 0x3da8cf, side: THREE.BackSide })));
  const sunTop = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshBasicMaterial({ color: 0xfff3cb }));
  sunTop.position.set(0, 14, 0); sunTop.rotation.x = Math.PI / 2; envScene.add(sunTop);
  const keyBounce = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), new THREE.MeshBasicMaterial({ color: 0xffe4a8 }));
  keyBounce.position.set(11, 5, 9); keyBounce.lookAt(0, 0, 0); envScene.add(keyBounce);
  const aquaRim = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), new THREE.MeshBasicMaterial({ color: 0xaef6ff }));
  aquaRim.position.set(-12, 6, -8); aquaRim.lookAt(0, 0, 0); envScene.add(aquaRim);
  const deepBounce = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshBasicMaterial({ color: 0x0a2e44 }));
  deepBounce.position.set(0, -10, 0); deepBounce.rotation.x = -Math.PI / 2; envScene.add(deepBounce);
  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

export function createSoftGlowSprite(inner, mid, outer) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner); g.addColorStop(0.35, mid); g.addColorStop(1, outer);
  ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

export function createLivingWaterScaleMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas');
  const bump = document.createElement('canvas');
  const rough = document.createElement('canvas');
  const emissive = document.createElement('canvas');
  [albedo, bump, rough, emissive].forEach((c) => { c.width = c.height = size; });
  const aCtx = albedo.getContext('2d'), bCtx = bump.getContext('2d'), rCtx = rough.getContext('2d'), eCtx = emissive.getContext('2d');
  aCtx.fillStyle = '#094f68'; aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#2c2c2c'; bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#707070'; rCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#031d29'; eCtx.fillRect(0, 0, size, size);
  const cols = 12, rows = 14, cw = size / cols, ch = size / rows;
  for (let r = -1; r <= rows + 1; r++) {
    const offX = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols + 1; c++) {
      const cx = c * cw + offX, cy = r * ch, vShift = (Math.random() - 0.5) * 18;
      const drawScale = (ctx, sx, sy) => {
        ctx.beginPath();
        ctx.moveTo(cx, cy - ch * sy);
        ctx.quadraticCurveTo(cx + cw * sx * 1.05, cy - ch * sy * 0.1, cx, cy + ch * sy * 1.08);
        ctx.quadraticCurveTo(cx - cw * sx * 1.05, cy - ch * sy * 0.1, cx, cy - ch * sy);
        ctx.closePath();
      };
      const g = aCtx.createRadialGradient(cx, cy - ch * 0.18, 2, cx, cy, cw * 0.68);
      g.addColorStop(0.0, '#d9fcff');
      g.addColorStop(0.52, `rgb(${Math.max(10, Math.round(36 + vShift))}, ${Math.min(255, Math.round(202 + vShift))}, ${Math.min(255, Math.round(226 + vShift))})`);
      g.addColorStop(0.88, '#0c7592'); g.addColorStop(1.0, '#053a50');
      aCtx.fillStyle = g; drawScale(aCtx, 0.52, 0.56); aCtx.fill();
      aCtx.strokeStyle = 'rgba(155, 245, 255, 0.5)'; aCtx.lineWidth = 1.5; aCtx.stroke();
      const bg = bCtx.createRadialGradient(cx, cy - ch * 0.12, 2, cx, cy, cw * 0.58);
      bg.addColorStop(0.0, '#f5f5f5'); bg.addColorStop(0.6, '#b4b4b4'); bg.addColorStop(1.0, '#1e1e1e');
      bCtx.fillStyle = bg; drawScale(bCtx, 0.49, 0.53); bCtx.fill();
      const rv = 36 + Math.floor(Math.random() * 28);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`; drawScale(rCtx, 0.45, 0.49); rCtx.fill();
      const eg = eCtx.createRadialGradient(cx, cy, 2, cx, cy, cw * 0.56);
      eg.addColorStop(0.0, 'rgba(32, 148, 178, 0.55)'); eg.addColorStop(1.0, 'rgba(92, 232, 255, 0.45)');
      eCtx.fillStyle = eg; drawScale(eCtx, 0.46, 0.5); eCtx.fill();
    }
  }
  const map = new THREE.CanvasTexture(albedo);
  const normalMap = heightToNormalMap(bump, 2.3);
  const roughnessMap = new THREE.CanvasTexture(rough);
  const emissiveMap = new THREE.CanvasTexture(emissive);
  map.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  [map, normalMap, roughnessMap, emissiveMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1.5); t.anisotropy = anisotropy;
  });
  return { map, normalMap, roughnessMap, emissiveMap };
}

export function createFoamMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas'), bump = document.createElement('canvas');
  [albedo, bump].forEach((c) => { c.width = c.height = size; });
  const aCtx = albedo.getContext('2d'), bCtx = bump.getContext('2d');
  aCtx.fillStyle = '#0e5874'; aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#404040'; bCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size, y = Math.random() * size, r = 4 + Math.random() * 24;
    aCtx.strokeStyle = Math.random() > 0.35 ? 'rgba(235, 255, 255, 0.52)' : 'rgba(110, 232, 255, 0.35)';
    aCtx.lineWidth = 1.5 + Math.random() * 3.0; aCtx.beginPath(); aCtx.arc(x, y, r, 0, Math.PI * 2); aCtx.stroke();
    bCtx.fillStyle = 'rgba(225,225,225,0.28)'; bCtx.beginPath(); bCtx.arc(x, y, r * 0.65, 0, Math.PI * 2); bCtx.fill();
  }
  const map = new THREE.CanvasTexture(albedo);
  const normalMap = heightToNormalMap(bump, 1.8);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, normalMap].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropy; });
  return { map, normalMap };
}

export function createCausticsMaps(anisotropy = 8) {
  const size = 512;
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d'); ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * size, y = Math.random() * size, r = 16 + Math.random() * 48;
    const g = ctx.createRadialGradient(x, y, r * 0.55, x, y, r);
    g.addColorStop(0.0, 'rgba(0,0,0,0)'); g.addColorStop(0.75, 'rgba(70, 235, 255, 0.28)'); g.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const map = new THREE.CanvasTexture(c);
  const normalMap = heightToNormalMap(c, 1.2);
  map.wrapS = map.wrapT = THREE.RepeatWrapping; normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  map.anisotropy = anisotropy; normalMap.anisotropy = anisotropy;
  return { map, normalMap };
}

export function createSkinMaps(anisotropy = 8) {
  const size = 256;
  const albedo = document.createElement('canvas'), bump = document.createElement('canvas');
  [albedo, bump].forEach((c) => { c.width = c.height = size; });
  const aCtx = albedo.getContext('2d'), bCtx = bump.getContext('2d');
  aCtx.fillStyle = '#e8b38c'; aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080'; bCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 800; i++) {
    const x = Math.random() * size, y = Math.random() * size;
    aCtx.fillStyle = Math.random() > 0.5 ? 'rgba(255,222,196,0.08)' : 'rgba(182,118,82,0.07)';
    aCtx.fillRect(x, y, 2, 2);
    bCtx.fillStyle = Math.random() > 0.5 ? 'rgba(145,145,145,0.2)' : 'rgba(110,110,110,0.2)';
    bCtx.fillRect(x, y, 2, 2);
  }
  const map = new THREE.CanvasTexture(albedo);
  const normalMap = heightToNormalMap(bump, 0.7);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = anisotropy; normalMap.anisotropy = anisotropy;
  return { map, normalMap };
}

export function createBodiceMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas'), bump = document.createElement('canvas'), rough = document.createElement('canvas');
  [albedo, bump, rough].forEach((c) => { c.width = c.height = size; });
  const aCtx = albedo.getContext('2d'), bCtx = bump.getContext('2d'), rCtx = rough.getContext('2d');
  const grad = aCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#96f0f5'); grad.addColorStop(0.5, '#3dc5d6'); grad.addColorStop(1.0, '#1e90a8');
  aCtx.fillStyle = grad; aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080'; bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#686868'; rCtx.fillRect(0, 0, size, size);
  for (let x = 0; x < size; x += 28) {
    const fg = aCtx.createLinearGradient(x, 0, x + 28, 0);
    fg.addColorStop(0, 'rgba(255,255,255,0.18)'); fg.addColorStop(0.5, 'rgba(0,48,68,0.14)'); fg.addColorStop(1, 'rgba(255,255,255,0.18)');
    aCtx.fillStyle = fg; aCtx.fillRect(x, 0, 28, size);
    const bg = bCtx.createLinearGradient(x, 0, x + 28, 0);
    bg.addColorStop(0, '#c8c8c8'); bg.addColorStop(0.5, '#4e4e4e'); bg.addColorStop(1, '#c8c8c8');
    bCtx.fillStyle = bg; bCtx.fillRect(x, 0, 28, size);
  }
  for (let i = 0; i < 320; i++) {
    aCtx.fillStyle = 'rgba(235, 255, 255, 0.36)';
    aCtx.beginPath(); aCtx.arc(Math.random() * size, Math.random() * size, 0.8 + Math.random() * 1.4, 0, Math.PI * 2); aCtx.fill();
  }
  const map = new THREE.CanvasTexture(albedo), bumpMap = new THREE.CanvasTexture(bump), roughnessMap = new THREE.CanvasTexture(rough);
  const normalMap = heightToNormalMap(bump, 1.3);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap, roughnessMap, normalMap].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropy; });
  return { map, bumpMap, roughnessMap, normalMap };
}

export function createSkirtMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas'), bump = document.createElement('canvas'), rough = document.createElement('canvas');
  [albedo, bump, rough].forEach((c) => { c.width = c.height = size; });
  const aCtx = albedo.getContext('2d'), bCtx = bump.getContext('2d'), rCtx = rough.getContext('2d');
  const grad = aCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0.0, '#6ce2eb'); grad.addColorStop(0.5, '#25adc2'); grad.addColorStop(1.0, '#126b86');
  aCtx.fillStyle = grad; aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080'; bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#6c6c6c'; rCtx.fillRect(0, 0, size, size);
  for (let x = 0; x < size; x += 24) {
    const fg = aCtx.createLinearGradient(x, 0, x + 24, 0);
    fg.addColorStop(0, 'rgba(255,255,255,0.14)'); fg.addColorStop(0.5, 'rgba(0,40,60,0.15)'); fg.addColorStop(1, 'rgba(255,255,255,0.14)');
    aCtx.fillStyle = fg; aCtx.fillRect(x, 0, 24, size);
  }
  aCtx.strokeStyle = '#f2cc64'; aCtx.lineWidth = 7; aCtx.beginPath();
  for (let x = 0; x <= size; x += 64) {
    aCtx.moveTo(x, size - 102); aCtx.quadraticCurveTo(x + 22, size - 134, x + 42, size - 110); aCtx.arc(x + 40, size - 104, 11, -0.5, Math.PI * 1.1);
  }
  aCtx.stroke();
  aCtx.fillStyle = '#e5bd56'; aCtx.fillRect(0, size - 80, size, 8); aCtx.fillRect(0, size - 16, size, 10);
  aCtx.strokeStyle = '#ffd978'; aCtx.lineWidth = 6;
  for (let x = 0; x < size; x += 44) {
    aCtx.beginPath(); aCtx.moveTo(x + 4, size - 24); aCtx.lineTo(x + 4, size - 58); aCtx.lineTo(x + 34, size - 58);
    aCtx.lineTo(x + 34, size - 34); aCtx.lineTo(x + 16, size - 34); aCtx.lineTo(x + 16, size - 46); aCtx.stroke();
  }
  const map = new THREE.CanvasTexture(albedo), bumpMap = new THREE.CanvasTexture(bump), roughnessMap = new THREE.CanvasTexture(rough);
  const normalMap = heightToNormalMap(bump, 1.3);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, bumpMap, roughnessMap, normalMap].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 1); t.anisotropy = anisotropy; });
  return { map, bumpMap, roughnessMap, normalMap };
}

export function createQueenFaceMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas'), emissive = document.createElement('canvas');
  [albedo, emissive].forEach((c) => { c.width = c.height = size; });
  const aCtx = albedo.getContext('2d'), eCtx = emissive.getContext('2d');
  aCtx.fillStyle = '#e8b38c'; aCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000'; eCtx.fillRect(0, 0, size, size);
  [120, 392].forEach((cx) => {
    const cg = aCtx.createRadialGradient(cx, 286, 4, cx, 286, 42);
    cg.addColorStop(0, 'rgba(235, 114, 108, 0.36)'); cg.addColorStop(1, 'rgba(235, 114, 108, 0)');
    aCtx.fillStyle = cg; aCtx.beginPath(); aCtx.arc(cx, 286, 42, 0, Math.PI * 2); aCtx.fill();
  });
  const lx = 174, ly = 228;
  aCtx.fillStyle = '#2d180e'; aCtx.beginPath(); aCtx.ellipse(lx, ly, 26, 36, 0, 0, Math.PI * 2); aCtx.fill();
  aCtx.fillStyle = '#5c3118'; aCtx.beginPath(); aCtx.ellipse(lx, ly + 8, 17, 19, 0, 0, Math.PI * 2); aCtx.fill();
  aCtx.fillStyle = '#ffffff'; aCtx.beginPath(); aCtx.arc(lx - 8, ly - 12, 9, 0, Math.PI * 2); aCtx.fill();
  aCtx.beginPath(); aCtx.arc(lx + 7, ly + 10, 4.5, 0, Math.PI * 2); aCtx.fill();
  aCtx.strokeStyle = '#1b0f08'; aCtx.lineWidth = 7.5; aCtx.lineCap = 'round';
  aCtx.beginPath(); aCtx.moveTo(lx - 32, ly - 6); aCtx.quadraticCurveTo(lx - 18, ly - 38, lx + 20, ly - 30); aCtx.stroke();
  aCtx.strokeStyle = '#1f1612'; aCtx.lineWidth = 11;
  aCtx.beginPath(); aCtx.moveTo(lx - 42, 168); aCtx.quadraticCurveTo(lx, 148, lx + 38, 166); aCtx.stroke();
  const rx = 338;
  aCtx.strokeStyle = '#1b0f08'; aCtx.lineWidth = 10.5;
  aCtx.beginPath(); aCtx.moveTo(rx - 36, 228); aCtx.quadraticCurveTo(rx, 244, rx + 36, 222); aCtx.stroke();
  aCtx.strokeStyle = '#1f1612'; aCtx.lineWidth = 11;
  aCtx.beginPath(); aCtx.moveTo(rx - 36, 174); aCtx.quadraticCurveTo(rx + 2, 160, rx + 42, 176); aCtx.stroke();
  aCtx.strokeStyle = 'rgba(150, 92, 58, 0.5)'; aCtx.lineWidth = 5;
  aCtx.beginPath(); aCtx.arc(256, 276, 9, Math.PI * 0.2, Math.PI * 0.8); aCtx.stroke();
  aCtx.fillStyle = '#ffffff'; aCtx.beginPath(); aCtx.moveTo(190, 330);
  aCtx.quadraticCurveTo(256, 340, 322, 330); aCtx.quadraticCurveTo(256, 404, 190, 330); aCtx.closePath(); aCtx.fill();
  aCtx.strokeStyle = '#3a1b12'; aCtx.lineWidth = 6.5; aCtx.stroke();
  eCtx.fillStyle = 'rgba(120, 225, 240, 0.1)'; eCtx.beginPath(); eCtx.arc(lx, ly, 15, 0, Math.PI * 2); eCtx.fill();
  const map = new THREE.CanvasTexture(albedo), emissiveMap = new THREE.CanvasTexture(emissive);
  map.colorSpace = THREE.SRGBColorSpace; emissiveMap.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy; emissiveMap.anisotropy = anisotropy;
  return { map, emissiveMap };
}

export function createOceanHairMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas'), rough = document.createElement('canvas');
  [albedo, rough].forEach((c) => { c.width = c.height = size; });
  const aCtx = albedo.getContext('2d'), rCtx = rough.getContext('2d');
  aCtx.fillStyle = '#151c22'; aCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#828282'; rCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * size, w = 1.2 + Math.random() * 2.8, tone = Math.random();
    aCtx.fillStyle = tone > 0.78 ? 'rgba(42, 188, 214, 0.58)' : tone > 0.6 ? 'rgba(20, 114, 142, 0.52)' : 'rgba(12, 16, 20, 0.66)';
    aCtx.fillRect(x, 0, w, size);
    const rv = 84 + Math.floor(Math.random() * 88);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`; rCtx.fillRect(x, 0, w, size);
  }
  const map = new THREE.CanvasTexture(albedo), roughnessMap = new THREE.CanvasTexture(rough);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, roughnessMap].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = anisotropy; });
  return { map, roughnessMap };
}

export function createOceanFloorMaps(anisotropy = 8) {
  const size = 512;
  const albedo = document.createElement('canvas'), bump = document.createElement('canvas');
  [albedo, bump].forEach((c) => { c.width = c.height = size; });
  const aCtx = albedo.getContext('2d'), bCtx = bump.getContext('2d');
  aCtx.fillStyle = '#144c68'; aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080'; bCtx.fillRect(0, 0, size, size);
  const rows = 8, rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 32;
    for (let c = -1; c < 6; c++) {
      const x = c * 110 + offset, y = r * rowH, shade = (Math.random() - 0.5) * 18;
      aCtx.fillStyle = `rgb(${28 + shade}, ${98 + shade}, ${132 + shade})`; aCtx.fillRect(x + 3, y + 3, 104, rowH - 6);
      aCtx.strokeStyle = '#092c40'; aCtx.lineWidth = 4; aCtx.strokeRect(x + 3, y + 3, 104, rowH - 6);
      bCtx.fillStyle = `rgb(${142 + shade}, ${142 + shade}, ${142 + shade})`; bCtx.fillRect(x + 5, y + 5, 100, rowH - 10);
    }
  }
  const map = new THREE.CanvasTexture(albedo), normalMap = heightToNormalMap(bump, 2.0);
  map.colorSpace = THREE.SRGBColorSpace;
  [map, normalMap].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 4); t.anisotropy = anisotropy; });
  return { map, normalMap };
}

export function createBeveledBlock(w, h, d, bevel = 0.032, mat) {
  const hw = Math.max(0.01, w / 2 - bevel), hh = Math.max(0.01, h / 2 - bevel);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh); shape.lineTo(hw, -hh); shape.lineTo(hw, hh); shape.lineTo(-hw, hh); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.01, d - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4 });
  geo.center();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

export function createTaperedTubeGeo(curve, tSegs = 16, rSegs = 8, rStart = 0.075, rEnd = 0.022) {
  const g = new THREE.TubeGeometry(curve, tSegs, 1.0, rSegs, false);
  const pos = g.attributes.position;
  const _c = new THREE.Vector3(), _p = new THREE.Vector3();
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

export function createCurvedFinGeo(finW, finH, curveBack, thickness = 0.03) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(curveBack * 0.25, finH * 0.58, -curveBack, finH);
  shape.quadraticCurveTo(-curveBack * 0.45, finH * 0.35, -finW, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: true, bevelThickness: thickness * 0.6, bevelSize: thickness * 0.35, bevelSegments: 4, curveSegments: 16 });
  geo.center(); geo.computeVertexNormals();
  return geo;
}

export function createSmoothSharkBodyGeo(lengthSegs = 40, radialSegs = 24) {
  const positions = [], uvs = [], colors = [], indices = [];
  const length = 4.65, zFront = 1.95;
  const dorsalCol = new THREE.Color(0x0b6382), flankCol = new THREE.Color(0x28b8da), bellyCol = new THREE.Color(0xe6faff), tmpCol = new THREE.Color();

  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs;
    const z = zFront - t * length;
    const env = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const snoutSharp = t < 0.12 ? Math.pow(t / 0.12, 0.62) : 1.0;
    const tailPinch = t > 0.6 ? Math.pow(1 - (t - 0.6) / 0.4, 0.78) * 0.86 + 0.14 : 1.0;
    const halfW = (0.04 + 0.56 * env * tailPinch) * snoutSharp + (t < 0.01 ? 0.004 : 0);
    const hTop = (0.05 + 0.64 * env * (t > 0.55 ? 0.85 : 1.0)) * snoutSharp;
    const hBot = (0.04 + 0.48 * env * (t < 0.35 ? 0.92 : 1.0)) * snoutSharp;
    const cy = Math.sin(t * Math.PI) * 0.08 + (t < 0.22 ? (0.22 - t) * 0.35 : 0);
    const mouthCut = t > 0.08 && t < 0.28 ? Math.sin(((t - 0.08) / 0.2) * Math.PI) : 0;

    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs, theta = v * Math.PI * 2;
      const sinT = Math.sin(theta), cosT = Math.cos(theta);
      let x = sinT * halfW;
      let y = cy + (cosT >= 0 ? cosT * hTop : cosT * hBot);
      if (cosT < 0 && mouthCut > 0) { y += (-cosT) * mouthCut * 0.19; x *= 1.0 - mouthCut * 0.06; }
      if (i === 0) { x *= 0.05; y = cy + 0.02; }
      else if (i === lengthSegs) { x *= 0.15; y = cy + (y - cy) * 0.35; }
      positions.push(x, y, z); uvs.push(t * 2.0, v);
      const hN = cosT * 0.5 + 0.5;
      if (hN > 0.48) tmpCol.copy(flankCol).lerp(dorsalCol, Math.min(1, (hN - 0.48) / 0.52));
      else tmpCol.copy(bellyCol).lerp(flankCol, Math.min(1, hN / 0.48));
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }
  }
  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j, b = (i + 1) * (radialSegs + 1) + j;
      const c = (i + 1) * (radialSegs + 1) + (j + 1), d = i * (radialSegs + 1) + (j + 1);
      indices.push(a, d, b, b, d, c);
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

export function createOceanMaterials(anisotropy = 8) {
  const scaleMaps = createLivingWaterScaleMaps(anisotropy);
  const foamMaps = createFoamMaps(anisotropy);
  const causticsMaps = createCausticsMaps(anisotropy);
  const skinMaps = createSkinMaps(anisotropy);
  const bodiceMaps = createBodiceMaps(anisotropy);
  const skirtMaps = createSkirtMaps(anisotropy);
  const faceMaps = createQueenFaceMaps(anisotropy);
  const hairMaps = createOceanHairMaps(anisotropy);
  const spraySprite = createSoftGlowSprite('rgba(255,255,255,1)', 'rgba(90,240,255,0.65)', 'rgba(0,0,0,0)');

  const livingWaterMat = new THREE.MeshPhysicalMaterial({
    color: 0x18bce6, map: scaleMaps.map, normalMap: scaleMaps.normalMap, normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: scaleMaps.roughnessMap, roughness: 0.14, metalness: 0.12,
    clearcoat: 1.0, clearcoatRoughness: 0.08, iridescence: 0.8, iridescenceIOR: 1.33,
    emissive: new THREE.Color(0x006d94), emissiveMap: scaleMaps.emissiveMap, emissiveIntensity: 0.42,
    transparent: true, opacity: 0.94
  });

  const sharkBodyMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true, normalMap: causticsMaps.normalMap, normalScale: new THREE.Vector2(0.16, 0.16),
    roughness: 0.14, metalness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.06,
    iridescence: 0.65, iridescenceIOR: 1.33, emissive: new THREE.Color(0x0a6c8e), emissiveIntensity: 0.28,
    transparent: true, opacity: 0.96
  });

  const sharkFinMat = new THREE.MeshPhysicalMaterial({
    color: 0x137ca0, normalMap: causticsMaps.normalMap, normalScale: new THREE.Vector2(0.12, 0.12),
    roughness: 0.16, metalness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.08,
    emissive: new THREE.Color(0x0c5c7a), emissiveIntensity: 0.25,
    transparent: true, opacity: 0.92, side: THREE.DoubleSide
  });

  const sharkGumMat = new THREE.MeshStandardMaterial({ color: 0x0c3448, roughness: 0.45, metalness: 0.05 });
  const underbellyMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff8ff, roughness: 0.24, metalness: 0.04, clearcoat: 0.75,
    emissive: new THREE.Color(0x2898b8), emissiveIntensity: 0.22, transparent: true, opacity: 0.94
  });
  const foamMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6fcff, map: foamMaps.map, normalMap: foamMaps.normalMap, roughness: 0.28, metalness: 0.04,
    clearcoat: 0.6, emissive: new THREE.Color(0x28a4c4), emissiveIntensity: 0.25,
    transparent: true, opacity: 0.9, side: THREE.DoubleSide
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: skinMaps.map, normalMap: skinMaps.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35), roughness: 0.56, metalness: 0.02
  });
  const bodiceMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map: bodiceMaps.map, normalMap: bodiceMaps.normalMap, bumpMap: bodiceMaps.bumpMap, bumpScale: 0.012,
    roughnessMap: bodiceMaps.roughnessMap, roughness: 0.34, metalness: 0.14, clearcoat: 0.5, side: THREE.DoubleSide
  });
  const skirtMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, map: skirtMaps.map, normalMap: skirtMaps.normalMap, bumpMap: skirtMaps.bumpMap, bumpScale: 0.012,
    roughnessMap: skirtMaps.roughnessMap, roughness: 0.36, metalness: 0.12, clearcoat: 0.45, side: THREE.DoubleSide
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd166, roughness: 0.2, metalness: 0.92, emissive: new THREE.Color(0x523400), emissiveIntensity: 0.24
  });
  const pearlMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7e8d8, roughness: 0.14, metalness: 0.08, clearcoat: 1.0
  });
  const gemAquaMat = new THREE.MeshPhysicalMaterial({
    color: 0x56f4ff, emissive: new THREE.Color(0x18d8f0), emissiveIntensity: 0.85, roughness: 0.08, metalness: 0.1, clearcoat: 1.0
  });
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceMaps.map, emissive: new THREE.Color(0x70f0ff), emissiveMap: faceMaps.emissiveMap, emissiveIntensity: 0.22,
    roughness: 0.54, metalness: 0.02
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: hairMaps.map, roughnessMap: hairMaps.roughnessMap, roughness: 0.5, metalness: 0.22
  });

  const fresnelRimMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(0x52f0ff) }, uPower: { value: 2.8 }, uIntensity: { value: 0.55 } },
    vertexShader: `varying vec3 vNormalW; varying vec3 vViewDirW; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vNormalW = normalize(mat3(modelMatrix)*normal); vViewDirW = normalize(cameraPosition-wp.xyz); gl_Position = projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uPower; uniform float uIntensity; varying vec3 vNormalW; varying vec3 vViewDirW; void main(){ float f = pow(1.0-max(0.0,dot(normalize(vNormalW),normalize(vViewDirW))), uPower); gl_FragColor = vec4(uColor, f*uIntensity); }`
  });

  const texList = [
    scaleMaps.map, scaleMaps.normalMap, scaleMaps.roughnessMap, scaleMaps.emissiveMap,
    foamMaps.map, foamMaps.normalMap, causticsMaps.map, causticsMaps.normalMap,
    skinMaps.map, skinMaps.normalMap, bodiceMaps.map, bodiceMaps.bumpMap, bodiceMaps.roughnessMap, bodiceMaps.normalMap,
    skirtMaps.map, skirtMaps.bumpMap, skirtMaps.roughnessMap, skirtMaps.normalMap,
    faceMaps.map, faceMaps.emissiveMap, hairMaps.map, hairMaps.roughnessMap, spraySprite
  ];
  const matList = [
    livingWaterMat, sharkBodyMat, sharkFinMat, sharkGumMat, underbellyMat, foamMat,
    skinMat, bodiceMat, skirtMat, goldMat, pearlMat, gemAquaMat, faceMat, hairMat, fresnelRimMat
  ];

  return {
    livingWaterMat, sharkBodyMat, sharkFinMat, sharkGumMat, underbellyMat, foamMat,
    skinMat, bodiceMat, skirtMat, goldMat, pearlMat, gemAquaMat, faceMat, hairMat, fresnelRimMat,
    causticsMaps, spraySprite,
    dispose: () => { texList.forEach((t) => t.dispose()); matList.forEach((m) => m.dispose()); }
  };
}

export function createOceanRig(mats) {
  const { skinMat, bodiceMat, skirtMat, goldMat, pearlMat, gemAquaMat, faceMat, hairMat } = mats;
  const oceanQueen = new THREE.Group();
  oceanQueen.name = 'oceanQueen';

  const createLeg = (side) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.21, 0.74, 0);
    const thigh = createBeveledBlock(0.3, 0.42, 0.31, 0.03, skinMat); thigh.position.set(0, -0.19, 0); leg.add(thigh);
    const shin = createBeveledBlock(0.28, 0.32, 0.29, 0.026, skinMat); shin.position.set(0, -0.5, 0); leg.add(shin);
    const sole = createBeveledBlock(0.34, 0.085, 0.44, 0.018, goldMat); sole.position.set(0, -0.7, 0.05); leg.add(sole);
    [-0.6, -0.5].forEach((sy, idx) => {
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.015, 8, 18), gemAquaMat);
      strap.rotation.x = Math.PI / 2; strap.position.set(0, sy, 0.02); leg.add(strap);
      if (idx === 0) { const clasp = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), goldMat); clasp.position.set(0, sy, 0.17); leg.add(clasp); }
    });
    const footStrap = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.017, 8, 16, Math.PI), gemAquaMat);
    footStrap.position.set(0, -0.67, 0.13); leg.add(footStrap);
    return leg;
  };
  const rightLeg = createLeg(-1);
  const leftLeg = createLeg(1);
  oceanQueen.add(rightLeg, leftLeg);

  const torso = new THREE.Group(); torso.position.set(0, 0.74, 0); oceanQueen.add(torso);
  const upperBody = createBeveledBlock(0.76, 0.78, 0.42, 0.036, skinMat); upperBody.position.set(0, 0.42, 0); torso.add(upperBody);
  const bodice = createBeveledBlock(0.79, 0.62, 0.44, 0.032, bodiceMat); bodice.position.set(0, 0.32, 0); torso.add(bodice);
  [-1, 1].forEach((side) => {
    const strap = createBeveledBlock(0.13, 0.26, 0.45, 0.015, bodiceMat); strap.position.set(side * 0.24, 0.68, 0); torso.add(strap);
    const clasp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.038, 16), goldMat); clasp.rotation.x = Math.PI / 2; clasp.position.set(side * 0.24, 0.7, 0.232); torso.add(clasp);
    const claspGem = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), gemAquaMat); claspGem.position.set(side * 0.24, 0.7, 0.248); torso.add(claspGem);
    const vTrim = createBeveledBlock(0.028, 0.36, 0.045, 0.005, goldMat); vTrim.position.set(side * 0.1, 0.54, 0.232); vTrim.rotation.z = side * 0.48; torso.add(vTrim);
  });
  const chain = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.011, 8, 24, Math.PI), goldMat); chain.position.set(0, 0.8, 0.22); chain.rotation.x = Math.PI * 0.92; torso.add(chain);
  const pendant = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), goldMat); pendant.position.set(0, 0.635, 0.24); torso.add(pendant);
  const belt = createBeveledBlock(0.82, 0.1, 0.47, 0.018, goldMat); belt.position.set(0, 0.1, 0); torso.add(belt);
  const buckleGroup = new THREE.Group(); buckleGroup.position.set(0, 0.1, 0.245); torso.add(buckleGroup);
  [-0.04, 0, 0.04].forEach((bx, idx) => {
    const prong = new THREE.Mesh(new THREE.ConeGeometry(0.014, idx === 1 ? 0.13 : 0.09, 6), goldMat);
    prong.position.set(bx, idx === 1 ? 0.02 : 0.01, 0); buckleGroup.add(prong);
  });

  const skirtGroup = new THREE.Group(); skirtGroup.position.set(0, 0.05, 0); torso.add(skirtGroup);
  const skirtMain = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 0.48, 24, 1, true), skirtMat);
  skirtMain.position.y = -0.22; skirtMain.castShadow = true; skirtMain.receiveShadow = true; skirtGroup.add(skirtMain);
  const skirtRuffle = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.54, 0.26, 20, 1, true), bodiceMat);
  skirtRuffle.position.y = -0.09; skirtGroup.add(skirtRuffle);

  const head = new THREE.Group(); head.position.set(0, 0.84, 0); torso.add(head);
  const headBlock = createBeveledBlock(0.5, 0.5, 0.48, 0.1, skinMat); headBlock.position.set(0, 0.25, 0); head.add(headBlock);
  const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.4), faceMat); facePlane.position.set(0, 0.25, 0.248); head.add(facePlane);
  const hairDome = new THREE.Mesh(new THREE.SphereGeometry(0.31, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hairDome.scale.set(1.06, 0.96, 1.02); hairDome.position.set(0, 0.33, -0.05); hairDome.rotation.x = -0.14; hairDome.castShadow = true; head.add(hairDome);

  const hairPivots = [];
  const addFlowingLock = (pts, rStart = 0.075, rEnd = 0.022) => {
    const geo = createTaperedTubeGeo(new THREE.CatmullRomCurve3(pts), 14, 8, rStart, rEnd);
    const mesh = new THREE.Mesh(geo, hairMat); mesh.castShadow = true;
    const pivot = new THREE.Group(); pivot.add(mesh); head.add(pivot); hairPivots.push(pivot);
  };
  [-1, 1].forEach((side) => {
    addFlowingLock([new THREE.Vector3(side * 0.25, 0.44, 0.02), new THREE.Vector3(side * 0.34, 0.28, -0.04), new THREE.Vector3(side * 0.36, 0.06, -0.1), new THREE.Vector3(side * 0.32, -0.2, -0.14)], 0.072, 0.024);
    addFlowingLock([new THREE.Vector3(side * 0.18, 0.42, -0.14), new THREE.Vector3(side * 0.26, 0.2, -0.24), new THREE.Vector3(side * 0.24, -0.08, -0.28), new THREE.Vector3(side * 0.18, -0.34, -0.26)], 0.082, 0.022);
  });
  for (let i = -2; i <= 2; i++) {
    addFlowingLock([new THREE.Vector3(i * 0.095, 0.4, -0.2), new THREE.Vector3(i * 0.11, 0.18, -0.28), new THREE.Vector3(i * 0.12, -0.1, -0.32), new THREE.Vector3(i * 0.1, -0.36, -0.3)], 0.078, 0.024);
  }

  const crownGroup = new THREE.Group(); crownGroup.position.set(0, 0.52, 0.04); head.add(crownGroup);
  const crownBand = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.02, 10, 28, Math.PI * 1.12), goldMat);
  crownBand.rotation.x = Math.PI * 0.52; crownBand.rotation.z = -Math.PI * 0.06; crownGroup.add(crownBand);
  [-0.2, -0.11, 0, 0.11, 0.2].forEach((cx, idx) => {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(idx === 2 ? 0.052 : 0.042, 12, 10), pearlMat);
    shell.scale.set(1.05, 1.18, 0.42);
    shell.position.set(cx, 0.032 + (idx === 2 ? 0.02 : idx === 1 || idx === 3 ? 0.01 : 0), Math.sqrt(Math.max(0.02, 0.074 - cx * cx)));
    shell.rotation.y = -cx * 2.4; crownGroup.add(shell);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), gemAquaMat);
    bead.position.set(cx * 0.96, 0.004, Math.sqrt(Math.max(0.02, 0.078 - cx * cx))); crownGroup.add(bead);
  });
  [-0.24, -0.15, 0.15, 0.24].forEach((cx) => {
    const coral = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.18, 6), goldMat);
    coral.position.set(cx, 0.11, 0.13); coral.rotation.z = -cx * 1.4; coral.rotation.x = -0.25; crownGroup.add(coral);
  });

  const createArm = (side) => {
    const arm = new THREE.Group(); arm.position.set(side * 0.56, 0.72, 0);
    const upper = createBeveledBlock(0.28, 0.42, 0.28, 0.03, skinMat); upper.position.set(0, -0.18, 0); arm.add(upper);
    const fore = createBeveledBlock(0.26, 0.38, 0.26, 0.028, skinMat); fore.position.set(0, -0.5, 0.02); arm.add(fore);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.06, 16), goldMat); cuff.position.set(0, -0.62, 0.02); arm.add(cuff);
    return arm;
  };
  const rightArm = createArm(-1), leftArm = createArm(1);
  torso.add(rightArm, leftArm);

  const trident = new THREE.Group();
  trident.position.set(0.02, -0.66, 0.18); trident.rotation.x = Math.PI * 0.42; rightArm.add(trident);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 2.35, 16), goldMat); shaft.position.set(0, 0.32, 0); shaft.castShadow = true; trident.add(shaft);
  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.072, 0), gemAquaMat); pommel.position.set(0, -0.88, 0); trident.add(pommel);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.056, 0.14, 16), goldMat); collar.position.set(0, 1.44, 0); trident.add(collar);
  const crossbar = createBeveledBlock(0.46, 0.072, 0.072, 0.016, goldMat); crossbar.position.set(0, 1.52, 0); trident.add(crossbar);
  [-0.2, 0, 0.2].forEach((tx, idx) => {
    const isCenter = idx === 1, prongH = isCenter ? 0.56 : 0.4;
    const prong = new THREE.Mesh(new THREE.ConeGeometry(isCenter ? 0.048 : 0.036, prongH, 8), isCenter ? gemAquaMat : goldMat);
    prong.position.set(tx, 1.54 + prongH * 0.5, 0);
    if (!isCenter) prong.rotation.z = tx < 0 ? 0.18 : -0.18;
    trident.add(prong);
  });
  const tridentTipMarker = new THREE.Object3D(); tridentTipMarker.position.set(0, 2.12, 0); trident.add(tridentTipMarker);

  return { oceanQueen, rightLeg, leftLeg, torso, skirtGroup, head, hairPivots, rightArm, leftArm, trident, tridentTipMarker };
}

export function createOceanVfx(scene, mats) {
  const { livingWaterMat, sharkBodyMat, sharkFinMat, sharkGumMat, underbellyMat, foamMat, pearlMat, fresnelRimMat, spraySprite } = mats;

  // Spray particles
  const MAX_SPRAY = 220;
  const spPosArr = new Float32Array(MAX_SPRAY * 3), spColArr = new Float32Array(MAX_SPRAY * 3);
  const spState = Array.from({ length: MAX_SPRAY }, () => ({ active: false, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0.6, gravity: 6.5, r: 0.5, g: 0.95, b: 1.0 }));
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(spPosArr, 3));
  spGeo.setAttribute('color', new THREE.BufferAttribute(spColArr, 3));
  const spMat = new THREE.PointsMaterial({ size: 0.28, vertexColors: true, map: spraySprite, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const sprayPoints = new THREE.Points(spGeo, spMat);
  sprayPoints.frustumCulled = false;
  scene.add(sprayPoints);
  let spCursor = 0;
  const emitSpray = (x, y, z, vx, vy, vz, life = 0.55, gravity = 6.5, r = 0.52, g = 0.96, b = 1.0) => {
    const p = spState[spCursor]; spCursor = (spCursor + 1) % MAX_SPRAY;
    p.active = true; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.age = 0; p.life = life; p.gravity = gravity; p.r = r; p.g = g; p.b = b;
  };
  const burstSplash = (x, y, z, count = 24, power = 5.2) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, spd = (0.35 + Math.random() * 0.85) * power;
      emitSpray(x + (Math.random() - 0.5) * 0.4, y + Math.random() * 0.25, z + (Math.random() - 0.5) * 0.4, Math.cos(a) * spd, 2.0 + Math.random() * power * 0.85, Math.sin(a) * spd, 0.42 + Math.random() * 0.35, 8.0, 0.65 + Math.random() * 0.3, 0.95, 1.0);
    }
  };

  // Tidal Slash projectile
  const tidalSlashGroup = new THREE.Group(); tidalSlashGroup.visible = false; scene.add(tidalSlashGroup);
  const slashWaveMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform float uTime; uniform float uOpacity; varying vec2 vUv; void main(){ float arc = sin(vUv.x*3.14159); float streak = sin(vUv.x*26.0-uTime*14.0)*0.5+0.5; float edge = smoothstep(0.0,0.22,vUv.y)*smoothstep(1.0,0.45,vUv.y); vec3 col = mix(vec3(0.08,0.72,0.96),vec3(0.92,1.0,1.0),smoothstep(0.45,0.92,vUv.y+streak*0.22)); float a = arc*edge*(0.75+streak*0.25)*uOpacity; if(a<0.02) discard; gl_FragColor = vec4(col,a); }`
  });
  const slashBlade = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.35, 0.42, 32, 1, true, -1.05, 2.1), slashWaveMat);
  slashBlade.rotation.x = Math.PI * 0.08; tidalSlashGroup.add(slashBlade);
  const slashFoamEdgeMat = new THREE.MeshBasicMaterial({ color: 0xf0feff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const slashFoamEdge = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.032, 8, 36, 2.05), slashFoamEdgeMat);
  slashFoamEdge.rotation.x = Math.PI / 2 + 0.08; slashFoamEdge.rotation.z = Math.PI * 0.5 - 1.025; slashFoamEdge.position.y = 0.08; tidalSlashGroup.add(slashFoamEdge);
  const slashInnerBlade = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.12, 0.16, 28, 1, true, -0.9, 1.8), slashWaveMat);
  slashInnerBlade.rotation.x = Math.PI * 0.12; slashInnerBlade.position.set(0, -0.06, -0.18); tidalSlashGroup.add(slashInnerBlade);

  // Sea Snakes
  const snakeGroupRoot = new THREE.Group(); snakeGroupRoot.visible = false; scene.add(snakeGroupRoot);
  const whirlpoolMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; void main(){ vec2 p = vUv*2.0-1.0; float r = length(p); if(r>1.0) discard; float ang = atan(p.y,p.x); float swirl = sin(ang*4.0+r*14.0-uTime*8.0)*0.5+0.5; float ring = smoothstep(0.12,0.35,r)*smoothstep(1.0,0.62,r); vec3 col = mix(vec3(0.05,0.55,0.85),vec3(0.65,0.98,1.0),swirl); gl_FragColor = vec4(col, ring*(0.35+swirl*0.55)); }`
  });
  const whirlpoolRing = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), whirlpoolMat);
  whirlpoolRing.rotation.x = -Math.PI / 2; whirlpoolRing.position.y = 0.05; snakeGroupRoot.add(whirlpoolRing);

  const SNAKE_SEGS = 12, SNAKE_SEG_LEN = 0.26;
  const snakeDorsalFinGeo = createCurvedFinGeo(0.2, 0.26, 0.14, 0.02);
  const snakeSideFinGeo = createCurvedFinGeo(0.22, 0.34, 0.18, 0.02);
  const snakeHornGeo = createCurvedFinGeo(0.08, 0.24, 0.14, 0.025);
  const createSeaSnake = (offsetX, phaseOffset) => {
    const root = new THREE.Group();
    const spineJoints = [];
    let parent = root;
    for (let i = 0; i < SNAKE_SEGS; i++) {
      const joint = new THREE.Group(); joint.position.set(0, 0, i === 0 ? 0 : -SNAKE_SEG_LEN); parent.add(joint); spineJoints.push(joint); parent = joint;
      const t = i / (SNAKE_SEGS - 1);
      const rad = THREE.MathUtils.lerp(0.145, 0.032, Math.pow(t, 0.85));
      const nextRad = THREE.MathUtils.lerp(0.145, 0.032, Math.pow(Math.min(1, (i + 1) / (SNAKE_SEGS - 1)), 0.85));
      const segGeo = new THREE.CylinderGeometry(nextRad, rad, SNAKE_SEG_LEN * 1.18, 10); segGeo.rotateX(Math.PI / 2);
      const segMesh = new THREE.Mesh(segGeo, livingWaterMat); segMesh.position.z = -SNAKE_SEG_LEN * 0.5; joint.add(segMesh);
      const bellyGeo = new THREE.CylinderGeometry(nextRad * 0.85, rad * 0.85, SNAKE_SEG_LEN * 1.1, 8); bellyGeo.rotateX(Math.PI / 2);
      const bellyMesh = new THREE.Mesh(bellyGeo, underbellyMat); bellyMesh.position.set(0, -rad * 0.28, -SNAKE_SEG_LEN * 0.5); joint.add(bellyMesh);
      if (i >= 1 && i <= SNAKE_SEGS - 3 && i % 2 === 1) {
        const dFin = new THREE.Mesh(snakeDorsalFinGeo, foamMat); dFin.rotation.y = Math.PI / 2; dFin.scale.setScalar(1 - t * 0.55); dFin.position.set(0, rad + 0.08 * (1 - t * 0.4), -SNAKE_SEG_LEN * 0.5); joint.add(dFin);
      }
      if (i === 1) [-1, 1].forEach((side) => {
        const sFin = new THREE.Mesh(snakeSideFinGeo, foamMat); sFin.position.set(side * (rad + 0.09), 0.02, -SNAKE_SEG_LEN * 0.4); sFin.rotation.set(0.18, side * 0.85, side * -0.45); joint.add(sFin);
      });
    }
    const headGroup = new THREE.Group(); headGroup.position.set(0, 0.02, 0.02); spineJoints[0].add(headGroup);
    const skull = new THREE.Mesh(new THREE.ConeGeometry(0.175, 0.48, 12), livingWaterMat); skull.rotation.x = Math.PI / 2; skull.scale.set(1.06, 0.72, 1); skull.position.set(0, 0.04, 0.18); headGroup.add(skull);
    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(snakeHornGeo, foamMat); horn.position.set(side * 0.12, 0.16, -0.02); horn.rotation.set(-0.65, side * 0.35, side * -0.25); headGroup.add(horn);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), new THREE.MeshBasicMaterial({ color: 0xeaffff })); eye.position.set(side * 0.115, 0.085, 0.17); headGroup.add(eye);
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.11, 6), pearlMat); fang.rotation.x = Math.PI; fang.position.set(side * 0.065, -0.02, 0.28); headGroup.add(fang);
    });
    const jaw = new THREE.Group(); jaw.position.set(0, -0.04, 0.04); headGroup.add(jaw);
    const lowerJaw = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.38, 10), underbellyMat); lowerJaw.rotation.x = Math.PI / 2; lowerJaw.scale.set(0.95, 0.45, 1); lowerJaw.position.set(0, -0.02, 0.16); jaw.add(lowerJaw);
    const tongue = new THREE.Group(); tongue.position.set(0, 0.01, 0.34);
    [-1, 1].forEach((side) => {
      const fork = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.2, 5), new THREE.MeshBasicMaterial({ color: 0x8ef8ff }));
      fork.rotation.x = Math.PI / 2; fork.rotation.z = side * -0.22; fork.position.set(side * 0.028, 0, 0.08); tongue.add(fork);
    });
    jaw.add(tongue);
    root.position.set(offsetX, 0, 0);
    return { root, spineJoints, jaw, tongue, offsetX, phaseOffset };
  };
  const seaSnakes = [createSeaSnake(0, 0), createSeaSnake(-1.05, 1.4), createSeaSnake(1.05, 2.8)];
  seaSnakes.forEach((s) => snakeGroupRoot.add(s.root));

  // Great White Shark
  const sharkRoot = new THREE.Group(); sharkRoot.visible = false; scene.add(sharkRoot);
  const sharkBodyGroup = new THREE.Group(); sharkRoot.add(sharkBodyGroup);
  const warningFin = new THREE.Group(); warningFin.visible = false;
  const warnFinMesh = new THREE.Mesh(createCurvedFinGeo(0.58, 0.85, 0.38, 0.06), sharkFinMat);
  warnFinMesh.rotation.y = Math.PI / 2; warnFinMesh.position.y = 0.35; warningFin.add(warnFinMesh); sharkRoot.add(warningFin);
  const sharkBodyGeo = createSmoothSharkBodyGeo(40, 24);
  const sharkBasePositions = new Float32Array(sharkBodyGeo.attributes.position.array);
  const sharkBodyMesh = new THREE.Mesh(sharkBodyGeo, sharkBodyMat); sharkBodyMesh.castShadow = true; sharkBodyGroup.add(sharkBodyMesh);
  const sharkRimMesh = new THREE.Mesh(sharkBodyGeo, fresnelRimMat); sharkRimMesh.scale.set(1.015, 1.015, 1.005); sharkBodyGroup.add(sharkRimMesh);
  [-1, 1].forEach((side) => {
    const eyeSocket = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), new THREE.MeshStandardMaterial({ color: 0x041824, roughness: 0.1, metalness: 0.25 }));
    eyeSocket.position.set(side * 0.35, 0.18, 1.24); sharkBodyGroup.add(eyeSocket);
    const eyeGlint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), new THREE.MeshBasicMaterial({ color: 0xc2fbff }));
    eyeGlint.position.set(side * 0.39, 0.2, 1.27); sharkBodyGroup.add(eyeGlint);
    for (let g = 0; g < 5; g++) {
      const gill = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.26 - g * 0.02, 0.026), sharkGumMat);
      gill.position.set(side * (0.55 - g * 0.012), 0.01, 0.62 - g * 0.125); gill.rotation.x = 0.22; gill.rotation.y = side * -0.14; sharkBodyGroup.add(gill);
    }
  });
  const dorsalFin = new THREE.Mesh(createCurvedFinGeo(0.72, 1.12, 0.44, 0.07), sharkFinMat); dorsalFin.rotation.y = Math.PI / 2; dorsalFin.position.set(0, 0.88, 0.16); sharkBodyGroup.add(dorsalFin);
  const dorsalFin2 = new THREE.Mesh(createCurvedFinGeo(0.32, 0.42, 0.22, 0.04), sharkFinMat); dorsalFin2.rotation.y = Math.PI / 2; dorsalFin2.position.set(0, 0.42, -1.52); sharkBodyGroup.add(dorsalFin2);
  const pecFinGeo = createCurvedFinGeo(0.6, 1.38, 0.48, 0.06), pelvicFinGeo = createCurvedFinGeo(0.3, 0.56, 0.24, 0.04);
  [-1, 1].forEach((side) => {
    const pec = new THREE.Mesh(pecFinGeo, sharkFinMat); pec.position.set(side * 0.68, -0.26, 0.36); pec.rotation.set(-0.24, side * -0.45, side * -1.16); sharkBodyGroup.add(pec);
    const pel = new THREE.Mesh(pelvicFinGeo, sharkFinMat); pel.position.set(side * 0.34, -0.28, -0.95); pel.rotation.set(-0.2, side * -0.35, side * -1.08); sharkBodyGroup.add(pel);
  });
  const caudalJoint = new THREE.Group(); caudalJoint.position.set(0, 0.02, -2.62); sharkBodyGroup.add(caudalJoint);
  const tailUpper = new THREE.Mesh(createCurvedFinGeo(0.46, 1.28, 0.62, 0.055), sharkFinMat); tailUpper.rotation.y = Math.PI / 2; tailUpper.position.set(0, 0.48, -0.18); caudalJoint.add(tailUpper);
  const tailLower = new THREE.Mesh(createCurvedFinGeo(0.34, 0.84, 0.42, 0.05), sharkFinMat); tailLower.rotation.y = Math.PI / 2; tailLower.rotation.x = Math.PI; tailLower.position.set(0, -0.34, -0.06); caudalJoint.add(tailLower);
  const upperGum = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 10, 20, Math.PI), sharkGumMat); upperGum.rotation.x = Math.PI / 2; upperGum.position.set(0, -0.05, 1.18); sharkBodyGroup.add(upperGum);
  const sharkJaw = new THREE.Group(); sharkJaw.position.set(0, -0.16, 0.92); sharkBodyGroup.add(sharkJaw);
  const jawArc = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.068, 12, 22, Math.PI), underbellyMat); jawArc.rotation.x = Math.PI / 2; jawArc.position.set(0, -0.02, 0.24); sharkJaw.add(jawArc);
  const lowerGum = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.036, 8, 20, Math.PI), sharkGumMat); lowerGum.rotation.x = Math.PI / 2; lowerGum.position.set(0, 0.03, 0.24); sharkJaw.add(lowerGum);
  for (let row = 0; row < 2; row++) {
    const arcR = 0.27 - row * 0.035;
    for (let i = -4; i <= 4; i++) {
      const ang = (i / 4.2) * (Math.PI * 0.46), tx = Math.sin(ang) * arcR, tz = Math.cos(ang) * arcR;
      const topTooth = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.12 - row * 0.02, 5), pearlMat); topTooth.position.set(tx, -0.11, 1.18 + tz); topTooth.rotation.x = Math.PI; sharkBodyGroup.add(topTooth);
      const botTooth = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.105 - row * 0.02, 5), pearlMat); botTooth.position.set(tx * 0.92, 0.08, 0.24 + tz * 0.94); sharkJaw.add(botTooth);
    }
  }

  // Tsunami Gerstner wave
  const tsunamiGroup = new THREE.Group(); tsunamiGroup.visible = false; scene.add(tsunamiGroup);
  const waveWidth = 9.2, waveDepth = 5.2;
  const waveGeo = new THREE.PlaneGeometry(waveWidth, waveDepth, 42, 24);
  const wavePos = waveGeo.attributes.position;
  for (let i = 0; i < wavePos.count; i++) {
    const v = Math.max(0, Math.min(1, (wavePos.getY(i) + waveDepth / 2) / waveDepth));
    wavePos.setY(i, Math.pow(v, 0.85) * 4.4);
    wavePos.setZ(i, Math.sin(v * Math.PI * 0.92) * 1.75 + Math.pow(Math.max(0, v - 0.55), 1.6) * 2.1);
  }
  waveGeo.computeVertexNormals();
  const tsunamiMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: `uniform float uTime; varying vec2 vUv; varying float vHeight; void main(){ vUv=uv; vec3 p=position; float gerstner=sin(p.x*1.4+uTime*5.2)*0.18+cos(p.x*2.8-uTime*3.8)*0.1; p.y+=gerstner*uv.y; p.z+=sin(uv.y*5.5-uTime*6.5+p.x*0.6)*0.18; vHeight=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0); }`,
    fragmentShader: `uniform float uTime; uniform float uOpacity; varying vec2 vUv; varying float vHeight; void main(){ vec3 deep=vec3(0.02,0.28,0.48); vec3 mid=vec3(0.08,0.72,0.92); vec3 crest=vec3(0.92,0.99,1.0); float fn=sin(vUv.x*36.0+uTime*6.0)*0.5+0.5; float cm=smoothstep(0.68,0.96,vHeight+fn*0.14); vec3 col=mix(deep,mid,smoothstep(0.0,0.65,vHeight)); col=mix(col,crest,cm); float ef=smoothstep(0.0,0.08,vUv.x)*smoothstep(1.0,0.92,vUv.x); float a=(0.72+cm*0.28)*ef*uOpacity; if(a<0.02) discard; gl_FragColor=vec4(col,a); }`
  });
  tsunamiGroup.add(new THREE.Mesh(waveGeo, tsunamiMat));
  const crestFoam = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, waveWidth * 0.96, 20), foamMat);
  crestFoam.rotation.z = Math.PI / 2; crestFoam.position.set(0, 4.15, 1.35); tsunamiGroup.add(crestFoam);

  // Shockwaves & wet trails
  const shockwaves = [];
  const swGeo = new THREE.RingGeometry(0.35, 0.58, 48);
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x4ef4ff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const mesh = new THREE.Mesh(swGeo, mat); mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.04; mesh.visible = false; scene.add(mesh);
    shockwaves.push({ active: false, mesh, mat, scale: 1, speed: 10, alpha: 0, fade: 2.2 });
  }
  const spawnShockwave = (x, z, colorHex = 0x4ef4ff, speed = 10) => {
    const sw = shockwaves.find((s) => !s.active) || shockwaves[0];
    sw.active = true; sw.scale = 0.6; sw.speed = speed; sw.alpha = 0.92; sw.fade = 1.9;
    sw.mat.color.setHex(colorHex); sw.mat.opacity = sw.alpha;
    sw.mesh.position.set(x, 0.04, z); sw.mesh.scale.setScalar(sw.scale); sw.mesh.visible = true;
  };

  const wetTrails = [];
  const wtGeo = new THREE.CircleGeometry(1.15, 24);
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x1680a8, transparent: true, opacity: 0, depthWrite: false });
    const mesh = new THREE.Mesh(wtGeo, mat); mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.02; mesh.visible = false; scene.add(mesh);
    wetTrails.push({ active: false, mesh, mat, age: 0, life: 4.0 });
  }
  const spawnWetTrail = (x, z, scale = 1.0, life = 3.8) => {
    const wt = wetTrails.find((w) => !w.active) || wetTrails[0];
    wt.active = true; wt.age = 0; wt.life = life; wt.mesh.position.set(x, 0.022, z);
    wt.mesh.scale.set(scale, scale, 1); wt.mat.opacity = 0.36; wt.mesh.visible = true;
  };

  const stepPools = (dt) => {
    for (const sw of shockwaves) {
      if (!sw.active) continue;
      sw.scale += sw.speed * dt; sw.alpha -= sw.fade * dt;
      sw.mesh.scale.setScalar(sw.scale); sw.mat.opacity = Math.max(0, sw.alpha);
      if (sw.alpha <= 0) { sw.active = false; sw.mesh.visible = false; }
    }
    for (const wt of wetTrails) {
      if (!wt.active) continue;
      wt.age += dt; const p = wt.age / wt.life;
      wt.mat.opacity = Math.max(0, 0.36 * (1 - p));
      if (p >= 1) { wt.active = false; wt.mesh.visible = false; }
    }
    for (let i = 0; i < MAX_SPRAY; i++) {
      const p = spState[i];
      if (!p.active) { spPosArr[i * 3 + 1] = -50; continue; }
      p.age += dt;
      if (p.age >= p.life) { p.active = false; spPosArr[i * 3 + 1] = -50; continue; }
      p.vy -= p.gravity * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      spPosArr[i * 3] = p.x; spPosArr[i * 3 + 1] = p.y; spPosArr[i * 3 + 2] = p.z;
      const fade = 1 - p.age / p.life;
      spColArr[i * 3] = p.r * fade; spColArr[i * 3 + 1] = p.g * fade; spColArr[i * 3 + 2] = p.b * fade;
    }
    spGeo.attributes.position.needsUpdate = true;
    spGeo.attributes.color.needsUpdate = true;
  };

  const resetActive = () => {
    tidalSlashGroup.visible = false;
    snakeGroupRoot.visible = false;
    sharkRoot.visible = false;
    sharkBodyGroup.visible = true;
    warningFin.visible = false;
    tsunamiGroup.visible = false;
    shockwaves.forEach((s) => { s.active = false; s.mesh.visible = false; });
    wetTrails.forEach((w) => { w.active = false; w.mesh.visible = false; });
    for (let i = 0; i < MAX_SPRAY; i++) { spState[i].active = false; spPosArr[i * 3 + 1] = -50; }
    spGeo.attributes.position.needsUpdate = true;
  };

  const dispose = () => {
    [tidalSlashGroup, snakeGroupRoot, sharkRoot, tsunamiGroup, sprayPoints, ...shockwaves.map((s) => s.mesh), ...wetTrails.map((w) => w.mesh)].forEach((o) => scene.remove(o));
    spGeo.dispose(); spMat.dispose(); slashWaveMat.dispose(); slashFoamEdgeMat.dispose();
    whirlpoolMat.dispose(); tsunamiMat.dispose(); swGeo.dispose(); wtGeo.dispose();
    sharkBodyGeo.dispose(); waveGeo.dispose();
  };

  return {
    tidalSlashGroup, slashWaveMat, slashFoamEdgeMat,
    snakeGroupRoot, whirlpoolMat, whirlpoolRing, seaSnakes, SNAKE_SEGS,
    sharkRoot, sharkBodyGroup, warningFin, sharkBodyGeo, sharkBasePositions, caudalJoint, sharkJaw,
    tsunamiGroup, tsunamiMat, waveWidth,
    emitSpray, burstSplash, spawnShockwave, spawnWetTrail, stepPools, resetActive, dispose
  };
}
