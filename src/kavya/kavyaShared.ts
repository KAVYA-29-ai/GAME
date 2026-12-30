import * as THREE from 'three';

// ============================================================================
// SHARED GLSL NOISE & FBM HELPERS (INK DISSOLVE, VOID & PAGE CURL)
// ============================================================================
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

export const PAGE_CURL_GLSL = `
  uniform float uCurlProgress;
  uniform float uCurlZ0;
  uniform float uCurlRadius;

  vec3 applyPageCurlWorld(vec3 p) {
    if (uCurlProgress <= 0.0005 || p.z <= uCurlZ0) return p;
    float s = p.z - uCurlZ0;
    float wy = p.y;
    float maxCurv = 1.0 / max(2.0, uCurlRadius);
    float k = uCurlProgress * maxCurv;
    float R = 1.0 / max(0.0001, k);
    float maxArc = 2.08 * uCurlProgress;
    float ang = min(s * k, maxArc);
    float arcLen = ang * R;
    float extra = max(0.0, s - arcLen);

    float cz = uCurlZ0 + R * sin(ang) + extra * cos(ang);
    float cy = R * (1.0 - cos(ang)) + extra * sin(ang);

    float nz = -sin(ang);
    float ny = cos(ang);
    return vec3(p.x, cy + wy * ny, cz + wy * nz);
  }
`;

export interface PageCurlUniforms {
  uCurlProgress: { value: number };
  uCurlZ0: { value: number };
  uCurlRadius: { value: number };
}

export function injectPageCurl(
  material: THREE.MeshStandardMaterial,
  sharedUniforms: PageCurlUniforms,
  cacheKey: string
) {
  material.customProgramCacheKey = () => `page_curl_${cacheKey}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCurlProgress = sharedUniforms.uCurlProgress;
    shader.uniforms.uCurlZ0 = sharedUniforms.uCurlZ0;
    shader.uniforms.uCurlRadius = sharedUniforms.uCurlRadius;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${PAGE_CURL_GLSL}`)
      .replace(
        '#include <project_vertex>',
        `
        vec4 mvPosition = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        vec4 _curlWorld = modelMatrix * mvPosition;
        _curlWorld.xyz = applyPageCurlWorld(_curlWorld.xyz);
        mvPosition = viewMatrix * _curlWorld;
        gl_Position = projectionMatrix * mvPosition;
        `
      );
  };
  material.needsUpdate = true;
}

// ============================================================================
// SCULPTED GEOMETRY BUILDERS
// ============================================================================
export function createBeveledBox(
  w: number,
  h: number,
  d: number,
  r = 0.045,
  bevelSeg = 3
): THREE.BufferGeometry {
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

export function createCoatTailGeo(side: -1 | 1): THREE.BufferGeometry {
  const s = new THREE.Shape();
  if (side === 1) {
    s.moveTo(-0.08, 0.0);
    s.lineTo(0.28, 0.02);
    s.lineTo(0.46, -0.58);
    s.lineTo(0.32, -0.68);
    s.lineTo(0.06, -0.44);
    s.closePath();
  } else {
    s.moveTo(0.08, 0.0);
    s.lineTo(-0.28, 0.02);
    s.lineTo(-0.46, -0.58);
    s.lineTo(-0.32, -0.68);
    s.lineTo(-0.06, -0.44);
    s.closePath();
  }
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 2
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

export function createEmblemPlate(radius: number, depth: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, radius);
  s.lineTo(radius * 0.78, 0);
  s.lineTo(0, -radius);
  s.lineTo(-radius * 0.78, 0);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

export function createCurvedPaperGeo(w = 0.72, h = 0.94): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(w, h, 4, 5);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const nx = x / (w * 0.5);
    const ny = y / (h * 0.5);
    const z = Math.cos(nx * Math.PI * 0.5) * 0.036 + Math.sin(ny * Math.PI) * 0.012;
    pos.setZ(i, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createTornScrapGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.18, -0.14);
  s.lineTo(-0.04, -0.2);
  s.lineTo(0.16, -0.11);
  s.lineTo(0.21, 0.05);
  s.lineTo(0.08, 0.19);
  s.lineTo(-0.11, 0.15);
  s.lineTo(-0.2, 0.02);
  s.closePath();
  const geo = new THREE.ShapeGeometry(s);
  geo.computeVertexNormals();
  return geo;
}

export function createShortBrushStrokeGeo(
  length = 1.75,
  curveAmp = 0.24,
  width = 0.22,
  segs = 18
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = -t * length;
    const x = Math.sin(t * Math.PI) * curveAmp;
    const y = Math.sin(t * Math.PI * 0.85) * curveAmp * 0.45;
    const hw =
      width * 0.5 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.85 + 0.15) * (1.0 - t * 0.82);
    positions.push(x, y - hw, z, x, y + hw, z);
    uvs.push(t, 0, t, 1);
  }
  for (let i = 0; i < segs; i++) {
    const k = i * 2;
    indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createKickFlameArcGeo(
  innerR = 0.72,
  outerR = 1.68,
  sweep = Math.PI * 1.48,
  segs = 40
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = t * sweep;
    const widthScale =
      Math.pow(1 - t, 0.62) * (0.45 + Math.sin(Math.min(1, t * 4.5) * Math.PI * 0.5) * 0.55);
    const r0 = innerR + (outerR - innerR) * 0.15 * (1 - widthScale);
    const r1 = innerR + (outerR - innerR) * widthScale;
    const rise = Math.sin(t * Math.PI) * 0.16;
    positions.push(
      Math.cos(a) * r0,
      rise * 0.4,
      Math.sin(a) * r0,
      Math.cos(a) * r1,
      rise,
      Math.sin(a) * r1
    );
    uvs.push(t, 0, t, 1);
  }
  for (let i = 0; i < segs; i++) {
    const k = i * 2;
    indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// INK-BLACK + WARM GOLD PMREM ENVIRONMENT MAP
// ============================================================================
export function createInkGoldEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#040406');
  grad.addColorStop(0.4, '#0c0b10');
  grad.addColorStop(0.65, '#19130f');
  grad.addColorStop(1.0, '#040405');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  const panels: Array<[number, number, number, string]> = [
    [110, 74, 72, 'rgba(255, 210, 128, 0.85)'],
    [396, 86, 62, 'rgba(255, 174, 72, 0.55)'],
    [256, 36, 52, 'rgba(255, 238, 200, 0.65)'],
    [420, 145, 48, 'rgba(218, 24, 58, 0.45)'],
    [60, 152, 46, 'rgba(215, 165, 92, 0.35)']
  ];
  panels.forEach(([x, y, r, col]) => {
    const rg = ctx.createRadialGradient(x, y, 2, x, y, r);
    rg.addColorStop(0, col);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const rt = pmrem.fromEquirectangular(tex);
  tex.dispose();
  pmrem.dispose();
  return rt;
}

// ============================================================================
// PROCEDURAL PBR TEXTURES: FACE, HAIR, FABRIC, INK CITY, PAGES & LETTERS
// ============================================================================
export function createKavyaFaceMaps(anisotropy = 4) {
  const size = 1024;
  const colC = document.createElement('canvas');
  const bmpC = document.createElement('canvas');
  const emC = document.createElement('canvas');
  colC.width = colC.height = bmpC.width = bmpC.height = emC.width = emC.height = size;

  const ctx = colC.getContext('2d')!;
  const bCtx = bmpC.getContext('2d')!;
  const eCtx = emC.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, size, size);

  const softShade = (cx: number, cy: number, r: number, col: string) => {
    const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  };
  softShade(290, 588, 150, 'rgba(196, 108, 86, 0.20)');
  softShade(734, 588, 150, 'rgba(196, 108, 86, 0.20)');
  softShade(305, 452, 138, 'rgba(92, 54, 40, 0.18)');
  softShade(719, 452, 138, 'rgba(92, 54, 40, 0.18)');

  const drawEye = (cx: number, cy: number, dir: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo(-106, -34);
    ctx.quadraticCurveTo(0, -54, 106, -32);
    ctx.lineWidth = 6.5;
    ctx.strokeStyle = 'rgba(84, 48, 36, 0.56)';
    ctx.lineCap = 'round';
    ctx.stroke();

    const traceSclera = (c: CanvasRenderingContext2D) => {
      c.beginPath();
      c.moveTo(-116, -6);
      c.quadraticCurveTo(-8, -28, 114, -8);
      c.quadraticCurveTo(96, 38, 0, 42);
      c.quadraticCurveTo(-96, 38, -116, -6);
      c.closePath();
    };
    traceSclera(ctx);
    ctx.fillStyle = '#f8f5f3';
    ctx.fill();

    ctx.save();
    traceSclera(ctx);
    ctx.clip();
    const lidSh = ctx.createLinearGradient(0, -32, 0, 14);
    lidSh.addColorStop(0, 'rgba(56, 34, 28, 0.44)');
    lidSh.addColorStop(1, 'rgba(56, 34, 28, 0)');
    ctx.fillStyle = lidSh;
    ctx.fillRect(-130, -40, 260, 62);

    const irisX = dir * 2;
    const ig = ctx.createLinearGradient(irisX, -24, irisX, 40);
    ig.addColorStop(0.0, '#180d09');
    ig.addColorStop(0.35, '#4c2c1b');
    ig.addColorStop(0.75, '#a87032');
    ig.addColorStop(1.0, '#f2c15c');
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.ellipse(irisX, 12, 42, 34, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0c0605';
    ctx.beginPath();
    ctx.ellipse(irisX, 10, 16, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(irisX - 16, -2, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(irisX + 15, 22, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.moveTo(-124, -4);
    ctx.quadraticCurveTo(0, -30, 124, -5);
    ctx.lineWidth = 22;
    ctx.strokeStyle = '#170f0c';
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-92, 38);
    ctx.quadraticCurveTo(0, 46, 92, 38);
    ctx.lineWidth = 8.0;
    ctx.strokeStyle = '#2d1c16';
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-118, -68 + (dir < 0 ? 4 : 8));
    ctx.quadraticCurveTo(0, -90, 118, -68 + (dir < 0 ? 8 : 4));
    ctx.lineWidth = 21;
    ctx.strokeStyle = '#1b120d';
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();

    eCtx.save();
    eCtx.translate(cx, cy);
    traceSclera(eCtx);
    eCtx.clip();
    const eg = eCtx.createRadialGradient(dir * 2, 10, 4, dir * 2, 10, 62);
    eg.addColorStop(0.0, '#fff7d6');
    eg.addColorStop(0.55, '#ffd068');
    eg.addColorStop(1.0, '#d8821c');
    eCtx.fillStyle = eg;
    eCtx.fillRect(-130, -45, 260, 100);
    eCtx.restore();
  };

  drawEye(304, 488, -1);
  drawEye(720, 488, 1);

  ctx.fillStyle = 'rgba(130, 78, 56, 0.42)';
  ctx.beginPath();
  ctx.moveTo(512, 548);
  ctx.lineTo(498, 616);
  ctx.lineTo(526, 618);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(392, 706);
  ctx.quadraticCurveTo(512, 748, 636, 698);
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#331c16';
  ctx.lineCap = 'round';
  ctx.stroke();

  bCtx.strokeStyle = '#a4a4a4';
  bCtx.lineWidth = 24;
  bCtx.lineCap = 'round';
  bCtx.beginPath();
  bCtx.moveTo(392, 706);
  bCtx.quadraticCurveTo(512, 748, 636, 698);
  bCtx.stroke();

  const colorMap = new THREE.CanvasTexture(colC);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = anisotropy;
  const bumpMap = new THREE.CanvasTexture(bmpC);
  bumpMap.anisotropy = anisotropy;
  const emissiveMap = new THREE.CanvasTexture(emC);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = anisotropy;
  return { colorMap, bumpMap, emissiveMap };
}

export function createHairStrandBump(anisotropy = 4) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * size;
    ctx.strokeStyle = Math.random() > 0.45 ? 'rgba(235,235,235,0.42)' : 'rgba(20,20,20,0.44)';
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

export function createTechFabricMaps(baseHex: string, tintShift: number, anisotropy = 4) {
  const size = 256;
  const c = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = c.height = b.width = b.height = size;
  const ctx = c.getContext('2d')!;
  const bCtx = b.getContext('2d')!;
  const base = new THREE.Color(baseHex);
  const br = Math.round(base.r * 255);
  const bg = Math.round(base.g * 255);
  const bb = Math.round(base.b * 255);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 2) {
    for (let x = 0; x < size; x += 2) {
      const n = Math.sin((x - y) * 0.8) * 3.5 + (Math.random() - 0.5) * tintShift;
      ctx.fillStyle = `rgb(${Math.max(0, Math.min(255, Math.round(br + n)))},${Math.max(0, Math.min(255, Math.round(bg + n)))},${Math.max(0, Math.min(255, Math.round(bb + n)))})`;
      ctx.fillRect(x, y, 2, 2);
      const bv = Math.max(96, Math.min(168, Math.round(128 + n * 4.0)));
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, 2, 2);
    }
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

export function createInkRoadMaps(anisotropy = 4) {
  const size = 1024;
  const c = document.createElement('canvas');
  const r = document.createElement('canvas');
  const b = document.createElement('canvas');
  c.width = c.height = r.width = r.height = b.width = b.height = size;
  const ctx = c.getContext('2d')!;
  const rCtx = r.getContext('2d')!;
  const bCtx = b.getContext('2d')!;

  ctx.fillStyle = '#09090d';
  ctx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#6c6c6c';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 10 + Math.floor(Math.random() * 18);
    ctx.fillStyle = `rgb(${v},${v},${v + 4})`;
    ctx.fillRect(x, y, 2, 2);
    const bv = 92 + Math.floor(Math.random() * 72);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  for (let i = 0; i < 20; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const rx = 55 + Math.random() * 130;
    const ry = 40 + Math.random() * 105;
    const rg = rCtx.createRadialGradient(px, py, 8, px, py, Math.max(rx, ry));
    rg.addColorStop(0.0, 'rgba(12, 12, 12, 0.95)');
    rg.addColorStop(0.6, 'rgba(30, 30, 30, 0.65)');
    rg.addColorStop(1.0, 'rgba(110, 110, 110, 0)');
    rCtx.fillStyle = rg;
    rCtx.beginPath();
    rCtx.ellipse(px, py, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
    rCtx.fill();
  }

  ctx.fillStyle = 'rgba(232, 186, 102, 0.42)';
  ctx.fillRect(500, 28, 24, 210);
  ctx.fillRect(500, 368, 24, 210);
  ctx.fillRect(500, 708, 24, 210);

  ctx.fillStyle = 'rgba(220, 168, 86, 0.25)';
  ctx.fillRect(28, 0, 10, size);
  ctx.fillRect(size - 38, 0, 10, size);

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1, 3.0);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;

  const roughnessMap = new THREE.CanvasTexture(r);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(1, 3.0);
  roughnessMap.anisotropy = anisotropy;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(1, 3.0);
  bumpMap.anisotropy = anisotropy;
  return { map, roughnessMap, bumpMap };
}

export function createInkBuildingTex(seedOffset: number, anisotropy = 4) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const emC = document.createElement('canvas');
  emC.width = 256;
  emC.height = 512;
  const eCtx = emC.getContext('2d')!;

  ctx.fillStyle = '#08080c';
  ctx.fillRect(0, 0, 256, 512);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, 256, 512);

  let s = 31 + seedOffset * 131;
  const rand = () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };

  for (let row = 0; row < 20; row++) {
    for (let col = 0; col < 6; col++) {
      const wx = 18 + col * 38;
      const wy = 24 + row * 24;
      const lit = rand() > 0.62;
      if (lit) {
        const wcol = rand() > 0.35 ? '#f2ba5a' : '#ffdda0';
        ctx.fillStyle = wcol;
        ctx.fillRect(wx, wy, 20, 9);
        eCtx.fillStyle = wcol;
        eCtx.fillRect(wx, wy, 20, 9);
      } else {
        ctx.fillStyle = '#121219';
        ctx.fillRect(wx, wy, 20, 9);
      }
    }
  }

  ctx.fillStyle = '#d99e42';
  ctx.fillRect(8, 36, 4, 440);
  eCtx.fillStyle = '#d99e42';
  eCtx.fillRect(8, 36, 4, 440);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  const emissiveMap = new THREE.CanvasTexture(emC);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.anisotropy = anisotropy;
  return { map, emissiveMap };
}

export function createPaperPageMaps(anisotropy = 4) {
  const w = 256;
  const h = 320;
  const bgC = document.createElement('canvas');
  const emC = document.createElement('canvas');
  bgC.width = emC.width = w;
  bgC.height = emC.height = h;

  const ctx = bgC.getContext('2d')!;
  const eCtx = emC.getContext('2d')!;

  const pg = ctx.createLinearGradient(0, 0, w, h);
  pg.addColorStop(0.0, '#121016');
  pg.addColorStop(0.5, '#0b0a0e');
  pg.addColorStop(1.0, '#161218');
  ctx.fillStyle = pg;
  ctx.fillRect(0, 0, w, h);

  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const alpha = 0.04 + Math.random() * 0.06;
    ctx.fillStyle =
      Math.random() > 0.5 ? `rgba(220,185,120,${alpha})` : `rgba(0,0,0,${alpha * 2})`;
    ctx.fillRect(x, y, 2 + Math.random() * 6, 1.2);
  }

  ctx.strokeStyle = 'rgba(232, 182, 86, 0.78)';
  ctx.lineWidth = 4.0;
  ctx.strokeRect(12, 12, w - 24, h - 24);
  eCtx.strokeStyle = '#ffbe50';
  eCtx.lineWidth = 3.8;
  eCtx.strokeRect(12, 12, w - 24, h - 24);

  const corners = [
    [12, 12],
    [w - 12, 12],
    [12, h - 12],
    [w - 12, h - 12]
  ];
  corners.forEach(([cx, cy]) => {
    eCtx.fillStyle = '#ffe59c';
    eCtx.fillRect(cx - 5, cy - 5, 10, 10);
  });

  const lines = [
    'CHAPTER IV · THE WALL',
    'INK HOLDS THE FRAME',
    'WHAT IS WRITTEN',
    'CANNOT BE ERASED',
    'TURN BACK THE',
    'CRIMSON SENTENCE',
    'PAGES FOLD REALITY',
    'BETWEEN TWO LINES',
    'ZERO G · REWRITE',
    'WORDS BECOME STEEL',
    'FINAL MARGIN · READ',
    'KVYA · ARCHIVE'
  ];

  ctx.font = 'bold 14px Georgia, serif';
  eCtx.font = 'bold 14px Georgia, serif';
  lines.forEach((txt, i) => {
    const yy = 46 + i * 21.5;
    if (i === 0 || i === 11) {
      ctx.fillStyle = '#ffde8a';
      eCtx.fillStyle = '#fff0b8';
    } else {
      ctx.fillStyle = '#f2bc5a';
      eCtx.fillStyle = '#ffcc66';
    }
    ctx.fillText(txt, 26, yy);
    eCtx.fillText(txt, 26, yy);
    if (i % 4 === 3) {
      eCtx.fillStyle = '#d99a38';
      eCtx.fillRect(26, yy + 5, w - 52, 1.4);
    }
  });

  const pageMap = new THREE.CanvasTexture(bgC);
  pageMap.colorSpace = THREE.SRGBColorSpace;
  pageMap.anisotropy = anisotropy;

  const textMask = new THREE.CanvasTexture(emC);
  textMask.colorSpace = THREE.SRGBColorSpace;
  textMask.anisotropy = anisotropy;
  return { pageMap, textMask };
}

export function createLetterAtlasTex(anisotropy = 4) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const glyphs = ['K', 'A', 'V', 'Y', 'W', 'O', 'R', 'D', 'I', 'N', 'E', 'S', 'T', 'H', 'L', 'G'];
  const cell = size / 4;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 90px Georgia, serif';

  glyphs.forEach((ch, idx) => {
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const cx = col * cell + cell * 0.5;
    const cy = row * cell + cell * 0.52;

    ctx.shadowColor = '#ffaa28';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffe59c';
    ctx.fillText(ch, cx, cy);

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fffcf0';
    ctx.fillText(ch, cx, cy);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createVoidTextTex(anisotropy = 4) {
  const w = 1024;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const phrases = [
    'TURN THE PAGE · REALITY UNFOLDS · INK REMEMBERS · ZERO GRAVITY ·',
    'BETWEEN THE MARGINS · THE WORLD IS PAPER · BEND THE CHAPTER ·',
    'UNWRITTEN VOID · WARM GOLD SCRIPT · SILENCE BEFORE THE SNAP ·',
    'READ BELOW THE FLOOR · SHADOW & PARCHMENT · REWRITE EVERYTHING ·'
  ];
  ctx.font = 'bold 28px Georgia, serif';
  ctx.shadowColor = '#ffaa2b';
  ctx.shadowBlur = 12;

  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 208, 108, 0.92)' : 'rgba(235, 168, 66, 0.65)';
    ctx.fillText(phrases[i % phrases.length], ((i * 110) % 240) - 60, 44 + i * 62);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createSoftCircleTex(inner: string, outer: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  g.addColorStop(0.0, inner);
  g.addColorStop(1.0, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHoloCardTex(variant: number, anisotropy = 4) {
  const w = 256;
  const h = 384;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const palettes = [
    {
      bgA: '#2a1a05',
      bgB: '#0c0804',
      rim: '#ffdf7e',
      accent: '#ff9e24',
      glow: '#fff4c2',
      label: 'VII',
      suit: '★'
    },
    {
      bgA: '#081a24',
      bgB: '#05080d',
      rim: '#6ee7ff',
      accent: '#22b8cf',
      glow: '#d8f8ff',
      label: 'IX',
      suit: '☾'
    },
    {
      bgA: '#240812',
      bgB: '#0a0407',
      rim: '#ff5d7a',
      accent: '#d91642',
      glow: '#ffd6de',
      label: 'IV',
      suit: '◆'
    },
    {
      bgA: '#1d1528',
      bgB: '#08060d',
      rim: '#e9c46a',
      accent: '#b784f5',
      glow: '#f5e6ff',
      label: 'XI',
      suit: '✦'
    },
    {
      bgA: '#0e1d16',
      bgB: '#050907',
      rim: '#ffd166',
      accent: '#48c78e',
      glow: '#e8fff3',
      label: 'II',
      suit: '⚔'
    }
  ];
  const p = palettes[variant % palettes.length];

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0.0, p.bgA);
  bg.addColorStop(0.5, p.bgB);
  bg.addColorStop(1.0, p.bgA);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  for (let i = -h; i < w + h; i += 28) {
    ctx.strokeStyle = variant === 0 ? 'rgba(255, 224, 128, 0.14)' : 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - 120, h);
    ctx.stroke();
  }

  ctx.strokeStyle = p.rim;
  ctx.shadowColor = p.accent;
  ctx.shadowBlur = variant === 0 ? 18 : 10;
  ctx.lineWidth = variant === 0 ? 7 : 5;
  ctx.strokeRect(12, 12, w - 24, h - 24);
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  ctx.shadowBlur = 8;
  ctx.fillStyle = p.glow;
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(p.label, 34, 56);
  ctx.textAlign = 'right';
  ctx.fillText(p.suit, w - 34, 56);
  ctx.textAlign = 'left';
  ctx.fillText(p.suit, 34, h - 38);
  ctx.textAlign = 'right';
  ctx.fillText(p.label, w - 34, h - 38);

  ctx.save();
  ctx.translate(w / 2, h / 2 - 4);
  ctx.strokeStyle = p.rim;
  ctx.lineWidth = variant === 0 ? 5 : 3;
  ctx.beginPath();
  ctx.arc(0, 0, 68, 0, Math.PI * 2);
  ctx.stroke();

  if (variant === 0) {
    ctx.strokeStyle = '#ffcb52';
    ctx.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 52, Math.sin(a) * 52);
      ctx.lineTo(Math.cos(a) * (i % 2 === 0 ? 86 : 74), Math.sin(a) * (i % 2 === 0 ? 86 : 74));
      ctx.stroke();
    }
    ctx.fillStyle = '#fff5d1';
    ctx.font = 'bold 64px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('777', 0, -2);
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillStyle = '#ffd068';
    ctx.fillText('WILD · SYNC', 0, 96);
    ctx.fillText('JACKPOT', 0, -96);
  } else {
    ctx.fillStyle = p.glow;
    ctx.font = 'bold 82px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.suit, 0, 2);
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillStyle = p.rim;
    ctx.fillText('ARCANA · SLOT', 0, 96);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createSparkStreakTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 16, 128, 16);
  g.addColorStop(0.0, 'rgba(255, 110, 20, 0.0)');
  g.addColorStop(0.35, 'rgba(255, 195, 72, 0.9)');
  g.addColorStop(0.82, 'rgba(255, 252, 232, 1.0)');
  g.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(64, 16, 62, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// SCULPTED MESSY ESPRESSO-BROWN HAIR FOR KAVYA
// ============================================================================
export function createMergedKavyaHairGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let vertexOffset = 0;

  const rootColor = new THREE.Color('#16100d');
  const midColor = new THREE.Color('#3b271c');
  const tipColor = new THREE.Color('#6b4b34');
  const goldStreak = new THREE.Color('#bfa06d');
  const tmpCol = new THREE.Color();

  const signPow = (val: number, exp: number) => Math.sign(val) * Math.pow(Math.abs(val), exp);

  const capW = 0.308;
  const capD = 0.302;
  const capH = 0.258;
  const uSegs = 44;
  const vSegs = 16;
  for (let v = 0; v <= vSegs; v++) {
    const tv = v / vSegs;
    const phi = tv * Math.PI * 0.56;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    for (let u = 0; u <= uSegs; u++) {
      const tu = u / uSegs;
      const theta = tu * Math.PI * 2;
      const sx = Math.sin(theta);
      const cz = Math.cos(theta);
      const x = signPow(sx, 0.66) * sinP * capW;
      const z = signPow(cz, 0.66) * sinP * capD;
      let rimY = 0.135;
      if (cz < -0.15) rimY = THREE.MathUtils.lerp(0.135, -0.05, Math.min(1, (-cz - 0.15) / 0.85));
      else if (cz > 0.25) rimY = THREE.MathUtils.lerp(0.135, 0.185, Math.min(1, (cz - 0.25) / 0.75));
      const y = rimY + Math.pow(Math.max(0, cosP), 0.72) * (capH + 0.175 - rimY * 0.45);
      positions.push(x, y, z);
      uvs.push(tu, tv);
      tmpCol.copy(rootColor).lerp(midColor, (1 - tv) * 0.55);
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

  let seed = 404;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const addLock = (
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    curveArch: number,
    length: number,
    baseRadius: number,
    twist = 0,
    warmStreak = false
  ) => {
    const segs = 8;
    const sides = 7;
    const forward = dir.clone().normalize();
    const refUp =
      Math.abs(forward.y) > 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(forward, refUp).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();

    const ringStart = vertexOffset;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const taper =
        (0.9 + Math.sin(t * Math.PI * 0.6) * 0.22) * Math.pow(1 - t, 0.85) * baseRadius;
      const arch = Math.sin(t * Math.PI * 0.9) * curveArch;
      const center = origin
        .clone()
        .addScaledVector(forward, t * length)
        .addScaledVector(up, arch - t * t * 0.045);

      tmpCol.copy(rootColor).lerp(midColor, Math.min(1, t * 1.4));
      if (t > 0.42) tmpCol.lerp(warmStreak ? goldStreak : tipColor, (t - 0.42) / 0.58);

      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2 + t * twist;
        const flat = k % 2 === 0 ? 1.18 : 0.82;
        const p = center
          .clone()
          .addScaledVector(right, Math.cos(a) * taper * flat)
          .addScaledVector(up, Math.sin(a) * taper * 0.86);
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

  const bangXs = [-0.26, -0.2, -0.135, -0.07, -0.01, 0.055, 0.12, 0.19, 0.255];
  bangXs.forEach((bx, idx) => {
    const outer = idx === 0 || idx === 8;
    const isMid = idx === 3 || idx === 4 || idx === 5;
    addLock(
      new THREE.Vector3(bx, 0.285, 0.238),
      new THREE.Vector3(bx * 0.34 + (rand() - 0.5) * 0.22, outer ? -0.92 : -0.78, 0.56),
      0.032,
      outer ? 0.245 : isMid ? 0.195 : 0.215,
      outer ? 0.062 : 0.056,
      (idx - 4) * 0.14,
      idx === 2 || idx === 6
    );
  });

  for (let i = 0; i < 16; i++) {
    const side = i < 8 ? -1 : 1;
    const idx = i % 8;
    addLock(
      new THREE.Vector3(side * 0.25, 0.17 + (idx % 3) * 0.06, -0.22 + idx * 0.062),
      new THREE.Vector3(
        side * 0.58,
        -0.22 + (rand() - 0.5) * 0.45,
        -0.35 + (rand() - 0.5) * 0.4
      ),
      0.032,
      0.19 + rand() * 0.075,
      0.064,
      side * 0.25,
      idx === 4
    );
  }

  for (let i = 0; i < 18; i++) {
    const a = -1.25 + (i / 17) * 2.5;
    addLock(
      new THREE.Vector3(Math.sin(a) * 0.255, 0.12 + (i % 3) * 0.075, -Math.cos(a) * 0.245 - 0.03),
      new THREE.Vector3(Math.sin(a) * 0.36, -0.58 + rand() * 0.34, -0.68),
      0.038,
      0.22 + rand() * 0.08,
      0.072,
      (rand() - 0.5) * 0.4,
      false
    );
  }

  for (let i = 0; i < 20; i++) {
    const row = i < 10 ? 0 : 1;
    const col = row === 0 ? i : i - 10;
    const x = -0.24 + (col / 9) * 0.48 + (rand() - 0.5) * 0.03;
    const z = row === 0 ? 0.11 + (rand() - 0.5) * 0.05 : -0.09 + (rand() - 0.5) * 0.06;
    addLock(
      new THREE.Vector3(x, 0.305 + (1 - Math.abs(x) * 2) * 0.045, z),
      new THREE.Vector3(
        x * 0.95 + (rand() - 0.5) * 0.38,
        0.72 + rand() * 0.3,
        -0.45 - row * 0.35 + (rand() - 0.5) * 0.3
      ),
      0.045 + rand() * 0.028,
      0.21 + rand() * 0.085,
      0.072,
      (rand() - 0.5) * 0.65,
      i === 4 || i === 14
    );
  }
  addLock(
    new THREE.Vector3(0.02, 0.37, 0.04),
    new THREE.Vector3(0.32, 0.92, -0.18),
    0.075,
    0.21,
    0.042,
    0.6,
    true
  );

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const nArr = geo.attributes.normal.array as Float32Array;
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

export function createFingerlessGloveHand(
  gloveMat: THREE.Material,
  skinMat: THREE.Material,
  side: 1 | -1,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T
) {
  const wrist = new THREE.Group();
  const palm = new THREE.Mesh(
    trackGeo(createBeveledBox(0.225, 0.14, 0.235, 0.036, 2)),
    gloveMat
  );
  palm.position.set(0, -0.055, 0.0);
  palm.castShadow = true;
  wrist.add(palm);

  const band = new THREE.Mesh(
    trackGeo(createBeveledBox(0.04, 0.055, 0.22, 0.012, 2)),
    gloveMat
  );
  band.position.set(side * 0.105, -0.088, 0.0);
  wrist.add(band);

  const fingerPivots: THREE.Group[] = [];
  const fGeo = trackGeo(createBeveledBox(0.056, 0.11, 0.046, 0.016, 2));
  const fZ = [-0.082, -0.027, 0.027, 0.082];
  const fLens = [0.92, 1.06, 1.03, 0.86];
  fZ.forEach((fz, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.072, -0.11, fz);
    const seg = new THREE.Mesh(fGeo, skinMat);
    seg.scale.set(1.0, fLens[i], 1.0);
    seg.position.set(0, -0.045 * fLens[i], 0);
    seg.castShadow = true;
    pivot.add(seg);
    wrist.add(pivot);
    fingerPivots.push(pivot);
  });

  const thumbPivot = new THREE.Group();
  thumbPivot.position.set(-0.095 * side, -0.04, 0.092);
  const thumbMesh = new THREE.Mesh(
    trackGeo(createBeveledBox(0.068, 0.118, 0.068, 0.022, 2)),
    skinMat
  );
  thumbMesh.position.set(0, -0.052, 0.015);
  thumbMesh.castShadow = true;
  thumbPivot.add(thumbMesh);
  wrist.add(thumbPivot);

  wrist.userData.setCurl = (amount: number) => {
    fingerPivots.forEach((fp, idx) => {
      const rest = 0.22 + (idx === 0 || idx === 3 ? 0.06 : 0);
      fp.rotation.z = -side * THREE.MathUtils.lerp(rest, 1.32, amount);
    });
    thumbPivot.rotation.x = THREE.MathUtils.lerp(0.18, 0.35, amount);
    thumbPivot.rotation.z = side * THREE.MathUtils.lerp(-0.22, 0.62, amount);
  };
  wrist.userData.setCurl(0.12);
  return wrist;
}

export interface ArticulatedKavyaRig {
  root: THREE.Group;
  posePivot: THREE.Group;
  torso: THREE.Group;
  upperTorso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  coatTailL: THREE.Group;
  coatTailR: THREE.Group;
  coatTailBack: THREE.Group;
}

export function applySpinKickPose(
  rig: ArticulatedKavyaRig,
  windup: number,
  spinAmt: number,
  landAmt: number,
  baseYaw: number,
  spinAngle: number,
  simT: number
) {
  const lK = rig.leftLeg.userData.knee as THREE.Group;
  const rK = rig.rightLeg.userData.knee as THREE.Group;
  const lA = rig.leftLeg.userData.ankle as THREE.Group;
  const rA = rig.rightLeg.userData.ankle as THREE.Group;
  const lE = rig.leftArm.userData.elbow as THREE.Group;
  const rE = rig.rightArm.userData.elbow as THREE.Group;

  rig.root.rotation.y = baseYaw + spinAngle;

  if (windup > 0) {
    const w = windup;
    rig.posePivot.rotation.set(0.14 * w, -0.32 * w, 0.06 * w);
    rig.torso.rotation.set(0.12 * w, -0.45 * w, 0);
    rig.upperTorso.rotation.set(0, -0.22 * w, 0);
    rig.head.position.y = 1.05;
    rig.head.rotation.set(-0.1 * w, 0.52 * w, 0);
    rig.leftLeg.rotation.set(-0.42 * w, 0, -0.08 * w);
    lK.rotation.x = 0.78 * w;
    lA.rotation.x = -0.24 * w;
    rig.rightLeg.rotation.set(0.48 * w, 0, 0.1 * w);
    rK.rotation.x = 0.88 * w;
    rA.rotation.x = 0.12 * w;
    rig.leftArm.rotation.set(-0.92 * w, 0.42 * w, -0.48 * w);
    lE.rotation.x = -1.18 * w;
    rig.rightArm.rotation.set(0.45 * w, -0.32 * w, 0.48 * w);
    rE.rotation.x = -0.92 * w;
    rig.coatTailL.rotation.x = 0.32 * w;
    rig.coatTailR.rotation.x = 0.32 * w;
    rig.coatTailBack.rotation.x = 0.42 * w;
  } else if (spinAmt > 0) {
    const s = spinAmt;
    rig.posePivot.rotation.set(-0.08 * s, 0, -0.18 * s);
    rig.torso.rotation.set(0.05 * s, 0.28 * s, -0.06 * s);
    rig.upperTorso.rotation.set(0, 0.2 * s, 0);
    rig.head.position.y = 1.05;
    rig.head.rotation.set(0.06 * s, -0.24 * s, 0.12 * s);
    rig.rightLeg.rotation.set(-1.36 * s, -0.16 * s, 0.34 * s);
    rK.rotation.x = 0.08;
    rA.rotation.x = 0.38 * s;
    rig.leftLeg.rotation.set(0.32 * s, 0, -0.12 * s);
    lK.rotation.x = 1.18 * s;
    lA.rotation.x = 0.22 * s;
    rig.leftArm.rotation.set(-0.42 * s, 0.22 * s, -0.68 * s);
    lE.rotation.x = -1.15 * s;
    rig.rightArm.rotation.set(0.36 * s, -0.2 * s, 0.65 * s);
    rE.rotation.x = -0.92 * s;
    const whip = Math.sin(simT * 24.0) * 0.07;
    rig.coatTailL.rotation.x = 0.62 + whip;
    rig.coatTailR.rotation.x = 0.56 - whip;
    rig.coatTailBack.rotation.x = 0.72 + whip;
  } else {
    const l = landAmt;
    rig.posePivot.rotation.set(0.2 * l, 0, 0);
    rig.torso.rotation.set(0.16 * l, 0.28 * l, 0);
    rig.upperTorso.rotation.set(0, 0.1 * l, 0);
    rig.head.position.y = 1.05;
    rig.head.rotation.set(-0.14 * l, -0.2 * l, 0);
    rig.leftLeg.rotation.set(-0.52 * l, 0, -0.1 * l);
    lK.rotation.x = 0.84 * l;
    lA.rotation.x = -0.22 * l;
    rig.rightLeg.rotation.set(0.38 * l, 0, 0.1 * l);
    rK.rotation.x = 0.72 * l;
    rA.rotation.x = -0.18 * l;
    rig.leftArm.rotation.set(-0.62 * l, 0.2 * l, -0.44 * l);
    lE.rotation.x = -0.98 * l;
    rig.rightArm.rotation.set(0.42 * l, -0.16 * l, 0.46 * l);
    rE.rotation.x = -0.62 * l;
    rig.coatTailL.rotation.x = 0.34 * l;
    rig.coatTailR.rotation.x = 0.34 * l;
    rig.coatTailBack.rotation.x = 0.44 * l;
  }
}

export function buildKavyaCharacterRig(
  anisotropy: number,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
  trackTex: <T extends THREE.Texture>(t: T) => T
) {
  const faceMaps = createKavyaFaceMaps(anisotropy);
  trackTex(faceMaps.colorMap);
  trackTex(faceMaps.bumpMap);
  trackTex(faceMaps.emissiveMap);
  const hairBump = trackTex(createHairStrandBump(anisotropy));
  const whiteCoatMaps = createTechFabricMaps('#eae8e2', 5, anisotropy);
  trackTex(whiteCoatMaps.map);
  trackTex(whiteCoatMaps.bumpMap);
  const darkPantsMaps = createTechFabricMaps('#15141a', 7, anisotropy);
  trackTex(darkPantsMaps.map);
  trackTex(darkPantsMaps.bumpMap);

  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6bc9c, roughness: 0.62, metalness: 0.0 })
  );
  const faceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: faceMaps.colorMap,
      bumpMap: faceMaps.bumpMap,
      bumpScale: 0.025,
      roughness: 0.6,
      metalness: 0.02,
      emissive: new THREE.Color(0xffd06e),
      emissiveMap: faceMaps.emissiveMap,
      emissiveIntensity: 0.0,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2
    })
  );
  const whiteJacketMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: whiteCoatMaps.map,
      bumpMap: whiteCoatMaps.bumpMap,
      bumpScale: 0.015,
      roughness: 0.52,
      metalness: 0.08,
      sheen: 0.3,
      sheenRoughness: 0.62,
      sheenColor: new THREE.Color(0xffe8bd)
    })
  );
  const jacketTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb0a99c, roughness: 0.44, metalness: 0.25 })
  );
  const darkShirtMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x16151c, roughness: 0.78, metalness: 0.1 })
  );
  const goldGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: new THREE.Color(0xffae34),
      emissiveIntensity: 1.35,
      roughness: 0.22,
      metalness: 0.35
    })
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe8b53a, roughness: 0.24, metalness: 0.92 })
  );
  const gloveMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e1d26, roughness: 0.62, metalness: 0.18 })
  );
  const pantsMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: darkPantsMaps.map,
      bumpMap: darkPantsMaps.bumpMap,
      bumpScale: 0.022,
      roughness: 0.82,
      metalness: 0.05,
      sheen: 0.24,
      sheenColor: new THREE.Color(0x3a3228)
    })
  );
  const bootWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xedeae4, roughness: 0.38, metalness: 0.14 })
  );
  const bootInkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x171620, roughness: 0.46, metalness: 0.22 })
  );
  const hairMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      bumpMap: hairBump,
      bumpScale: 0.012,
      roughness: 0.44,
      metalness: 0.08,
      sheen: 0.4,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color(0xc29e6f),
      side: THREE.DoubleSide
    })
  );

  const wireMaterials: THREE.Material[] = [
    skinMat,
    faceMat,
    whiteJacketMat,
    jacketTrimMat,
    darkShirtMat,
    goldGlowMat,
    goldMat,
    gloveMat,
    pantsMat,
    bootWhiteMat,
    bootInkMat,
    hairMat
  ];

  const kavya = new THREE.Group();
  kavya.userData.preserveMorphMaterials = true;
  const posePivot = new THREE.Group();
  posePivot.position.y = 0.92;
  kavya.add(posePivot);

  const createLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.245, -0.08, 0);
    const thigh = new THREE.Mesh(
      trackGeo(createBeveledBox(0.415, 0.41, 0.415, 0.072, 3)),
      pantsMat
    );
    thigh.position.y = -0.205;
    thigh.castShadow = true;
    leg.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.39, 0);
    leg.add(knee);

    const kneeCap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.185, 0.185, 0.36, 14)),
      pantsMat
    );
    kneeCap.rotation.z = Math.PI / 2;
    knee.add(kneeCap);

    const shin = new THREE.Mesh(
      trackGeo(createBeveledBox(0.395, 0.27, 0.395, 0.062, 3)),
      pantsMat
    );
    shin.position.y = -0.125;
    shin.castShadow = true;
    knee.add(shin);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.26, 0);
    knee.add(ankle);

    const collar = new THREE.Mesh(
      trackGeo(createBeveledBox(0.44, 0.16, 0.44, 0.048, 3)),
      bootWhiteMat
    );
    collar.position.set(0, 0.025, 0.0);
    ankle.add(collar);
    const anklePatch = new THREE.Mesh(
      trackGeo(createBeveledBox(0.2, 0.085, 0.036, 0.012, 2)),
      bootInkMat
    );
    anklePatch.position.set(0, 0.035, 0.22);
    ankle.add(anklePatch);
    const bootBody = new THREE.Mesh(
      trackGeo(createBeveledBox(0.455, 0.165, 0.57, 0.058, 3)),
      bootWhiteMat
    );
    bootBody.position.set(0, -0.065, 0.06);
    bootBody.castShadow = true;
    ankle.add(bootBody);
    const toeGuard = new THREE.Mesh(
      trackGeo(createBeveledBox(0.42, 0.088, 0.16, 0.036, 2)),
      bootInkMat
    );
    toeGuard.position.set(0, -0.095, 0.295);
    ankle.add(toeGuard);
    const sole = new THREE.Mesh(
      trackGeo(createBeveledBox(0.47, 0.078, 0.61, 0.026, 2)),
      bootInkMat
    );
    sole.position.set(0, -0.151, 0.068);
    sole.castShadow = true;
    ankle.add(sole);
    const goldPadF = new THREE.Mesh(
      trackGeo(createBeveledBox(0.2, 0.032, 0.15, 0.01, 1)),
      goldGlowMat
    );
    goldPadF.position.set(0, -0.155, 0.285);
    ankle.add(goldPadF);

    leg.userData.knee = knee;
    leg.userData.ankle = ankle;
    return leg;
  };

  const leftLeg = createLeg(-1);
  const rightLeg = createLeg(1);
  posePivot.add(leftLeg, rightLeg);

  const torso = new THREE.Group();
  torso.position.y = -0.08;
  posePivot.add(torso);

  const pelvis = new THREE.Mesh(
    trackGeo(createBeveledBox(0.88, 0.17, 0.44, 0.048, 2)),
    pantsMat
  );
  pelvis.position.y = 0.02;
  pelvis.castShadow = true;
  torso.add(pelvis);

  const beltMain = new THREE.Mesh(
    trackGeo(createBeveledBox(0.95, 0.075, 0.495, 0.02, 2)),
    whiteJacketMat
  );
  beltMain.position.y = 0.095;
  torso.add(beltMain);

  const beltBuckle = new THREE.Mesh(trackGeo(createEmblemPlate(0.095, 0.038)), goldMat);
  beltBuckle.position.set(0, 0.075, 0.258);
  torso.add(beltBuckle);

  const coatTailL = new THREE.Group();
  coatTailL.position.set(-0.34, 0.09, 0.0);
  const tailMeshL = new THREE.Mesh(trackGeo(createCoatTailGeo(-1)), whiteJacketMat);
  tailMeshL.position.set(-0.08, -0.32, -0.06);
  tailMeshL.rotation.y = 0.28;
  tailMeshL.castShadow = true;
  coatTailL.add(tailMeshL);
  torso.add(coatTailL);

  const coatTailR = new THREE.Group();
  coatTailR.position.set(0.34, 0.09, 0.0);
  const tailMeshR = new THREE.Mesh(trackGeo(createCoatTailGeo(1)), whiteJacketMat);
  tailMeshR.position.set(0.08, -0.32, -0.06);
  tailMeshR.rotation.y = -0.28;
  tailMeshR.castShadow = true;
  coatTailR.add(tailMeshR);
  torso.add(coatTailR);

  const coatTailBack = new THREE.Group();
  coatTailBack.position.set(0, 0.09, -0.22);
  const tailMeshB = new THREE.Mesh(
    trackGeo(createBeveledBox(0.76, 0.54, 0.062, 0.022, 2)),
    whiteJacketMat
  );
  tailMeshB.position.set(0, -0.28, -0.04);
  tailMeshB.rotation.x = 0.14;
  tailMeshB.castShadow = true;
  coatTailBack.add(tailMeshB);
  torso.add(coatTailBack);

  const upperTorso = new THREE.Group();
  upperTorso.position.y = 0.1;
  torso.add(upperTorso);

  const chest = new THREE.Mesh(
    trackGeo(createBeveledBox(1.01, 0.78, 0.48, 0.078, 4)),
    whiteJacketMat
  );
  chest.position.y = 0.35;
  chest.castShadow = true;
  upperTorso.add(chest);

  const innerFront = new THREE.Mesh(
    trackGeo(createBeveledBox(0.28, 0.68, 0.055, 0.02, 2)),
    darkShirtMat
  );
  innerFront.position.set(-0.08, 0.36, 0.228);
  upperTorso.add(innerFront);

  const innerGoldLine = new THREE.Mesh(
    trackGeo(createBeveledBox(0.026, 0.42, 0.032, 0.008, 1)),
    goldGlowMat
  );
  innerGoldLine.position.set(-0.06, 0.25, 0.255);
  upperTorso.add(innerGoldLine);

  const wrapFlap = new THREE.Mesh(
    trackGeo(createBeveledBox(0.74, 0.38, 0.062, 0.028, 3)),
    whiteJacketMat
  );
  wrapFlap.position.set(0.11, 0.5, 0.242);
  wrapFlap.rotation.z = 0.14;
  upperTorso.add(wrapFlap);

  const badgeOuter = new THREE.Mesh(trackGeo(createEmblemPlate(0.082, 0.028)), goldMat);
  badgeOuter.position.set(0.28, 0.54, 0.278);
  upperTorso.add(badgeOuter);

  const badgeCore = new THREE.Mesh(trackGeo(createEmblemPlate(0.044, 0.032)), goldGlowMat);
  badgeCore.position.set(0.28, 0.54, 0.284);
  upperTorso.add(badgeCore);

  for (const side of [-1, 1]) {
    const strip = new THREE.Mesh(
      trackGeo(createBeveledBox(0.18, 0.028, 0.026, 0.008, 1)),
      goldGlowMat
    );
    strip.position.set(side * 0.39, 0.34, 0.25);
    strip.rotation.z = side * -0.45;
    upperTorso.add(strip);
  }

  const collar = new THREE.Mesh(
    trackGeo(createBeveledBox(0.7, 0.19, 0.56, 0.056, 3)),
    whiteJacketMat
  );
  collar.position.set(0, 0.78, -0.02);
  upperTorso.add(collar);
  const collarInner = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 0.18, 20)),
    darkShirtMat
  );
  collarInner.position.set(0, 0.785, -0.015);
  upperTorso.add(collarInner);

  const head = new THREE.Group();
  head.position.set(0, 1.05, 0.0);
  upperTorso.add(head);

  const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.145, 0.165, 0.22, 18)), skinMat);
  neck.position.y = -0.25;
  head.add(neck);

  const headBox = new THREE.Mesh(
    trackGeo(createBeveledBox(0.56, 0.56, 0.54, 0.062, 5)),
    skinMat
  );
  headBox.castShadow = true;
  head.add(headBox);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(trackGeo(createBeveledBox(0.052, 0.145, 0.09, 0.02, 2)), skinMat);
    ear.position.set(side * 0.285, -0.02, -0.01);
    head.add(ear);
  }

  const facePatch = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.47, 0.47)), faceMat);
  facePatch.position.set(0, -0.005, 0.273);
  facePatch.renderOrder = 3;
  head.add(facePatch);

  const hairMesh = new THREE.Mesh(trackGeo(createMergedKavyaHairGeometry()), hairMat);
  hairMesh.castShadow = true;
  head.add(hairMesh);

  const createArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.67, 0.66, 0);
    const shoulderCap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.176, 16, 12)),
      whiteJacketMat
    );
    shoulderCap.scale.set(1.0, 0.9, 1.0);
    shoulderCap.position.set(-side * 0.02, -0.02, 0);
    shoulderCap.castShadow = true;
    arm.add(shoulderCap);
    const upperSleeve = new THREE.Mesh(
      trackGeo(createBeveledBox(0.325, 0.32, 0.325, 0.062, 3)),
      whiteJacketMat
    );
    upperSleeve.position.y = -0.145;
    upperSleeve.castShadow = true;
    arm.add(upperSleeve);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.29, 0);
    arm.add(elbow);
    const elbowCap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.148, 12, 10)),
      whiteJacketMat
    );
    elbow.add(elbowCap);
    const lowerSleeve = new THREE.Mesh(
      trackGeo(createBeveledBox(0.312, 0.28, 0.312, 0.056, 3)),
      whiteJacketMat
    );
    lowerSleeve.position.y = -0.135;
    lowerSleeve.castShadow = true;
    elbow.add(lowerSleeve);
    const cuffBand = new THREE.Mesh(
      trackGeo(createBeveledBox(0.328, 0.055, 0.328, 0.016, 2)),
      jacketTrimMat
    );
    cuffBand.position.y = -0.24;
    elbow.add(cuffBand);
    const wrist = createFingerlessGloveHand(gloveMat, skinMat, side, trackGeo);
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
    rig: {
      root: kavya,
      posePivot,
      torso,
      upperTorso,
      head,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      coatTailL,
      coatTailR,
      coatTailBack
    } as ArticulatedKavyaRig,
    faceMat,
    wireMaterials,
    hitFlashMats: [whiteJacketMat, pantsMat, bootWhiteMat, skinMat, hairMat]
  };
}

export function buildFacelessGhostRig(
  parent: THREE.Object3D,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
) {
  const ghostMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uColorCore: { value: new THREE.Color(0x0c3c5a) },
        uColorRim: { value: new THREE.Color(0x88f0ff) },
        uHeat: { value: 0 }
      },
      vertexShader: `
        varying vec3 vNorm;
        varying vec3 vView;
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNorm = normalize(normalMatrix * normal);
          vec4 mv = viewMatrix * wp;
          vView = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uColorCore;
        uniform vec3 uColorRim;
        uniform float uHeat;
        varying vec3 vNorm;
        varying vec3 vView;
        varying vec3 vWorldPos;
        void main() {
          float fres = pow(max(0.0, 1.0 - abs(dot(normalize(vNorm), normalize(vView)))), 1.65);
          float scan = 0.78 + 0.22 * sin(vWorldPos.y * 22.0 - uTime * 14.0);
          vec3 hotRim = mix(uColorRim, vec3(1.5, 0.85, 0.3), uHeat * 0.75);
          vec3 col = mix(uColorCore * 0.55, hotRim * 1.45, fres) * scan;
          float alpha = (0.20 + fres * 0.90) * uOpacity;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `
    })
  );

  const root = new THREE.Group();
  root.visible = false;
  root.scale.setScalar(1.24);
  const gPivot = new THREE.Group();
  gPivot.position.y = 0.92;
  root.add(gPivot);

  const mkLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.245, -0.08, 0);
    const thigh = new THREE.Mesh(
      trackGeo(createBeveledBox(0.415, 0.41, 0.415, 0.072, 2)),
      ghostMat
    );
    thigh.position.y = -0.205;
    leg.add(thigh);
    const knee = new THREE.Group();
    knee.position.set(0, -0.39, 0);
    leg.add(knee);
    const shin = new THREE.Mesh(
      trackGeo(createBeveledBox(0.395, 0.27, 0.395, 0.062, 2)),
      ghostMat
    );
    shin.position.y = -0.125;
    knee.add(shin);
    const ankle = new THREE.Group();
    ankle.position.set(0, -0.26, 0);
    knee.add(ankle);
    const boot = new THREE.Mesh(
      trackGeo(createBeveledBox(0.46, 0.2, 0.6, 0.055, 2)),
      ghostMat
    );
    boot.position.set(0, -0.08, 0.065);
    ankle.add(boot);
    leg.userData.knee = knee;
    leg.userData.ankle = ankle;
    return leg;
  };
  const gLeftLeg = mkLeg(-1);
  const gRightLeg = mkLeg(1);
  gPivot.add(gLeftLeg, gRightLeg);

  const gTorso = new THREE.Group();
  gTorso.position.y = -0.08;
  gPivot.add(gTorso);
  const gPelvis = new THREE.Mesh(
    trackGeo(createBeveledBox(0.88, 0.17, 0.44, 0.048, 2)),
    ghostMat
  );
  gPelvis.position.y = 0.02;
  gTorso.add(gPelvis);

  const gTailL = new THREE.Group();
  gTailL.position.set(-0.34, 0.09, 0.0);
  const gTailML = new THREE.Mesh(trackGeo(createCoatTailGeo(-1)), ghostMat);
  gTailML.position.set(-0.08, -0.32, -0.06);
  gTailML.rotation.y = 0.28;
  gTailL.add(gTailML);
  gTorso.add(gTailL);

  const gTailR = new THREE.Group();
  gTailR.position.set(0.34, 0.09, 0.0);
  const gTailMR = new THREE.Mesh(trackGeo(createCoatTailGeo(1)), ghostMat);
  gTailMR.position.set(0.08, -0.32, -0.06);
  gTailMR.rotation.y = -0.28;
  gTailR.add(gTailMR);
  gTorso.add(gTailR);

  const gTailB = new THREE.Group();
  gTailB.position.set(0, 0.09, -0.22);
  const gTailMB = new THREE.Mesh(
    trackGeo(createBeveledBox(0.76, 0.54, 0.062, 0.022, 2)),
    ghostMat
  );
  gTailMB.position.set(0, -0.28, -0.04);
  gTailB.add(gTailMB);
  gTorso.add(gTailB);

  const gUpperTorso = new THREE.Group();
  gUpperTorso.position.y = 0.1;
  gTorso.add(gUpperTorso);
  const gChest = new THREE.Mesh(
    trackGeo(createBeveledBox(1.01, 0.78, 0.48, 0.078, 3)),
    ghostMat
  );
  gChest.position.y = 0.35;
  gUpperTorso.add(gChest);
  const gCollar = new THREE.Mesh(
    trackGeo(createBeveledBox(0.72, 0.21, 0.58, 0.058, 2)),
    ghostMat
  );
  gCollar.position.set(0, 0.78, -0.02);
  gUpperTorso.add(gCollar);

  const gHead = new THREE.Group();
  gHead.position.set(0, 1.05, 0.0);
  const gNeck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.145, 0.165, 0.22, 14)),
    ghostMat
  );
  gNeck.position.y = -0.25;
  gHead.add(gNeck);
  const gHeadBox = new THREE.Mesh(
    trackGeo(createBeveledBox(0.55, 0.57, 0.54, 0.09, 4)),
    ghostMat
  );
  gHead.add(gHeadBox);
  gUpperTorso.add(gHead);

  const mkArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.67, 0.66, 0);
    const upper = new THREE.Mesh(
      trackGeo(createBeveledBox(0.325, 0.32, 0.325, 0.062, 2)),
      ghostMat
    );
    upper.position.y = -0.145;
    arm.add(upper);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.29, 0);
    arm.add(elbow);
    const lower = new THREE.Mesh(
      trackGeo(createBeveledBox(0.312, 0.3, 0.312, 0.056, 2)),
      ghostMat
    );
    lower.position.y = -0.14;
    elbow.add(lower);
    const fist = new THREE.Mesh(
      trackGeo(createBeveledBox(0.24, 0.2, 0.24, 0.05, 2)),
      ghostMat
    );
    fist.position.y = -0.34;
    elbow.add(fist);
    arm.userData.elbow = elbow;
    return arm;
  };
  const gLeftArm = mkArm(-1);
  const gRightArm = mkArm(1);
  gUpperTorso.add(gLeftArm, gRightArm);

  parent.add(root);
  return {
    rig: {
      root,
      posePivot: gPivot,
      torso: gTorso,
      upperTorso: gUpperTorso,
      head: gHead,
      leftArm: gLeftArm,
      rightArm: gRightArm,
      leftLeg: gLeftLeg,
      rightLeg: gRightLeg,
      coatTailL: gTailL,
      coatTailR: gTailR,
      coatTailBack: gTailB
    } as ArticulatedKavyaRig,
    ghostMat
  };
}
