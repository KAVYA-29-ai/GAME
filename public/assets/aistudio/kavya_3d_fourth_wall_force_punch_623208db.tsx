import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

// ============================================================================
// SHARED GLSL NOISE & FBM HELPERS (INK DISSOLVE, VOID & PAGE CURL)
// ============================================================================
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
 * Shared vertex-shader page-curl math injected via onBeforeCompile into
 * the ground plane, sidewalks, streetlamps, and skyscrapers.
 */
const PAGE_CURL_GLSL = `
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

function injectPageCurl(
  material: THREE.MeshStandardMaterial,
  sharedUniforms: {
    uCurlProgress: { value: number };
    uCurlZ0: { value: number };
    uCurlRadius: { value: number };
  },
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
function createBeveledBox(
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

function createCoatTailGeo(side: -1 | 1): THREE.BufferGeometry {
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

function createEmblemPlate(radius: number, depth: number): THREE.BufferGeometry {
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

/**
 * Slightly curved tactile paper page mesh for the instanced Fourth Wall.
 */
function createCurvedPaperGeo(w = 0.72, h = 0.94): THREE.BufferGeometry {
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

/**
 * Jagged torn paper scrap geometry for the Fourth Wall finisher burst.
 */
function createTornScrapGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.18, -0.14);
  s.lineTo(-0.04, -0.20);
  s.lineTo(0.16, -0.11);
  s.lineTo(0.21, 0.05);
  s.lineTo(0.08, 0.19);
  s.lineTo(-0.11, 0.15);
  s.lineTo(-0.20, 0.02);
  s.closePath();
  const geo = new THREE.ShapeGeometry(s);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Short curved ink brush stroke ribbon behind the Force Punch fist (max length <= 1.85 units).
 */
function createShortBrushStrokeGeo(length = 1.75, curveAmp = 0.24, width = 0.22, segs = 18): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs; // 0 = near fist, 1 = tapered tail behind fist
    const z = -t * length;
    const x = Math.sin(t * Math.PI) * curveAmp;
    const y = Math.sin(t * Math.PI * 0.85) * curveAmp * 0.45;
    const hw = width * 0.5 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.85 + 0.15) * (1.0 - t * 0.82);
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

// ============================================================================
// INK-BLACK + WARM GOLD PMREM ENVIRONMENT MAP
// ============================================================================
function createInkGoldEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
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
function createKavyaFaceMaps(anisotropy = 8) {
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

function createHairStrandBump(anisotropy = 8) {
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

function createTechFabricMaps(baseHex: string, tintShift: number, anisotropy = 8) {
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

function createInkRoadMaps(anisotropy = 8) {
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

function createInkBuildingTex(seedOffset: number, anisotropy = 8) {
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

/**
 * Generates dark aged ink-black parchment page texture + glowing gold calligraphy mask.
 */
function createPaperPageMaps(anisotropy = 8) {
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

  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const alpha = 0.04 + Math.random() * 0.06;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(220,185,120,${alpha})` : `rgba(0,0,0,${alpha * 2})`;
    ctx.fillRect(x, y, 2 + Math.random() * 6, 1.2);
  }

  ctx.strokeStyle = 'rgba(232, 182, 86, 0.78)';
  ctx.lineWidth = 4.0;
  ctx.strokeRect(12, 12, w - 24, h - 24);
  eCtx.strokeStyle = '#ffbe50';
  eCtx.lineWidth = 3.8;
  eCtx.strokeRect(12, 12, w - 24, h - 24);

  const corners = [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]];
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
    'KAVYA · ARCHIVE'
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

/**
 * 4x4 grid glyph atlas of crisp warm-gold serif letters.
 */
function createLetterAtlasTex(anisotropy = 8) {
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

function createVoidTextTex(anisotropy = 8) {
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

function createSoftCircleTex(inner: string, outer: string) {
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

function createHoloCardTex(variant: number, anisotropy = 8) {
  const w = 256;
  const h = 384;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const palettes = [
    { bgA: '#2a1a05', bgB: '#0c0804', rim: '#ffdf7e', accent: '#ff9e24', glow: '#fff4c2', label: 'VII', suit: '★' },
    { bgA: '#081a24', bgB: '#05080d', rim: '#6ee7ff', accent: '#22b8cf', glow: '#d8f8ff', label: 'IX', suit: '☾' },
    { bgA: '#240812', bgB: '#0a0407', rim: '#ff5d7a', accent: '#d91642', glow: '#ffd6de', label: 'IV', suit: '◆' },
    { bgA: '#1d1528', bgB: '#08060d', rim: '#e9c46a', accent: '#b784f5', glow: '#f5e6ff', label: 'XI', suit: '✦' },
    { bgA: '#0e1d16', bgB: '#050907', rim: '#ffd166', accent: '#48c78e', glow: '#e8fff3', label: 'II', suit: '⚔' }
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

function createSparkStreakTex() {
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

function createKickFlameArcGeo(innerR = 0.72, outerR = 1.68, sweep = Math.PI * 1.48, segs = 40): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = t * sweep;
    const widthScale = Math.pow(1 - t, 0.62) * (0.45 + Math.sin(Math.min(1, t * 4.5) * Math.PI * 0.5) * 0.55);
    const r0 = innerR + (outerR - innerR) * 0.15 * (1 - widthScale);
    const r1 = innerR + (outerR - innerR) * widthScale;
    const rise = Math.sin(t * Math.PI) * 0.16;
    positions.push(
      Math.cos(a) * r0, rise * 0.4, Math.sin(a) * r0,
      Math.cos(a) * r1, rise, Math.sin(a) * r1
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
// SCULPTED MESSY ESPRESSO-BROWN HAIR FOR KAVYA
// ============================================================================
function createMergedKavyaHairGeometry(): THREE.BufferGeometry {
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
    const refUp = Math.abs(forward.y) > 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(forward, refUp).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();

    const ringStart = vertexOffset;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const taper = (0.9 + Math.sin(t * Math.PI * 0.6) * 0.22) * Math.pow(1 - t, 0.85) * baseRadius;
      const arch = Math.sin(t * Math.PI * 0.9) * curveArch;
      const center = origin.clone()
        .addScaledVector(forward, t * length)
        .addScaledVector(up, arch - t * t * 0.045);

      tmpCol.copy(rootColor).lerp(midColor, Math.min(1, t * 1.4));
      if (t > 0.42) tmpCol.lerp(warmStreak ? goldStreak : tipColor, (t - 0.42) / 0.58);

      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2 + t * twist;
        const flat = k % 2 === 0 ? 1.18 : 0.82;
        const p = center.clone()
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

  const bangXs = [-0.26, -0.20, -0.135, -0.07, -0.01, 0.055, 0.12, 0.19, 0.255];
  bangXs.forEach((bx, idx) => {
    const outer = idx === 0 || idx === 8;
    const isMid = idx === 3 || idx === 4 || idx === 5;
    addLock(
      new THREE.Vector3(bx, 0.285, 0.238),
      new THREE.Vector3(bx * 0.34 + (rand() - 0.5) * 0.22, outer ? -0.92 : -0.78, 0.56),
      0.032, outer ? 0.245 : isMid ? 0.195 : 0.215, outer ? 0.062 : 0.056, (idx - 4) * 0.14, idx === 2 || idx === 6
    );
  });

  for (let i = 0; i < 16; i++) {
    const side = i < 8 ? -1 : 1;
    const idx = i % 8;
    addLock(
      new THREE.Vector3(side * 0.25, 0.17 + (idx % 3) * 0.06, -0.22 + idx * 0.062),
      new THREE.Vector3(side * 0.58, -0.22 + (rand() - 0.5) * 0.45, -0.35 + (rand() - 0.5) * 0.4),
      0.032, 0.19 + rand() * 0.075, 0.064, side * 0.25, idx === 4
    );
  }

  for (let i = 0; i < 18; i++) {
    const a = -1.25 + (i / 17) * 2.5;
    addLock(
      new THREE.Vector3(Math.sin(a) * 0.255, 0.12 + (i % 3) * 0.075, -Math.cos(a) * 0.245 - 0.03),
      new THREE.Vector3(Math.sin(a) * 0.36, -0.58 + rand() * 0.34, -0.68),
      0.038, 0.22 + rand() * 0.08, 0.072, (rand() - 0.5) * 0.4, false
    );
  }

  for (let i = 0; i < 20; i++) {
    const row = i < 10 ? 0 : 1;
    const col = row === 0 ? i : i - 10;
    const x = -0.24 + (col / 9) * 0.48 + (rand() - 0.5) * 0.03;
    const z = row === 0 ? 0.11 + (rand() - 0.5) * 0.05 : -0.09 + (rand() - 0.5) * 0.06;
    addLock(
      new THREE.Vector3(x, 0.305 + (1 - Math.abs(x) * 2) * 0.045, z),
      new THREE.Vector3(x * 0.95 + (rand() - 0.5) * 0.38, 0.72 + rand() * 0.3, -0.45 - row * 0.35 + (rand() - 0.5) * 0.3),
      0.045 + rand() * 0.028, 0.21 + rand() * 0.085, 0.072, (rand() - 0.5) * 0.65, i === 4 || i === 14
    );
  }
  addLock(new THREE.Vector3(0.02, 0.37, 0.04), new THREE.Vector3(0.32, 0.92, -0.18), 0.075, 0.21, 0.042, 0.6, true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const nArr = geo.attributes.normal.array as Float32Array;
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

function createFingerlessGloveHand(
  gloveMat: THREE.Material,
  skinMat: THREE.Material,
  side: 1 | -1,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T
) {
  const wrist = new THREE.Group();
  const palm = new THREE.Mesh(trackGeo(createBeveledBox(0.225, 0.14, 0.235, 0.036, 2)), gloveMat);
  palm.position.set(0, -0.055, 0.0);
  palm.castShadow = true;
  wrist.add(palm);

  const band = new THREE.Mesh(trackGeo(createBeveledBox(0.04, 0.055, 0.22, 0.012, 2)), gloveMat);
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
  const thumbMesh = new THREE.Mesh(trackGeo(createBeveledBox(0.068, 0.118, 0.068, 0.022, 2)), skinMat);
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

// ============================================================================
// MAIN REACT + THREE.JS APPLICATION
// ============================================================================
export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const triggerAttackRef = useRef<(type: 'strike' | 'fourthwall' | 'realitybend' | 'jackpot') => void>(() => {});
  const resetCamRef = useRef<() => void>(() => {});

  const [wireEnabled, setWireEnabled] = useState(false);
  const [cineCamEnabled, setCineCamEnabled] = useState(true);
  const [combatLabel, setCombatLabel] = useState('Hover · Idle');
  const [phaseLabel, setPhaseLabel] = useState('Ink City · Floating Mode');
  const [wallReady, setWallReady] = useState(false);

  const wireRef = useRef(false);
  const cineCamRef = useRef(true);

  useEffect(() => { wireRef.current = wireEnabled; }, [wireEnabled]);
  useEffect(() => { cineCamRef.current = cineCamEnabled; }, [cineCamEnabled]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      return;
    }
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const dom = renderer.domElement;
    dom.style.display = 'block';
    dom.style.width = '100%';
    dom.style.height = '100%';
    container.appendChild(dom);

    const anisotropy = renderer.capabilities.getMaxAnisotropy();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040407);
    scene.fog = new THREE.FogExp2(0x06060b, 0.022);

    const envRT = createInkGoldEnvironment(renderer);
    scene.environment = envRT.texture;

    const baseFov = 42;
    const camera = new THREE.PerspectiveCamera(baseFov, width / height, 0.1, 180);

    // ========================================================================
    // SELF-CONTAINED POST-PROCESSING: HIGH-THRESHOLD LOW BLOOM + ACES + DESAT
    // ========================================================================
    const rtW = Math.max(1, Math.floor(width * Math.min(window.devicePixelRatio || 1, 2)));
    const rtH = Math.max(1, Math.floor(height * Math.min(window.devicePixelRatio || 1, 2)));
    const supportsHalfFloat =
      renderer.capabilities.isWebGL2 &&
      Boolean(renderer.extensions.get('EXT_color_buffer_float') || renderer.extensions.get('EXT_color_buffer_half_float'));

    const sceneRT = new THREE.WebGLRenderTarget(rtW, rtH, {
      type: supportsHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false
    });

    const postScene = new THREE.Scene();
    const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const postMat = new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tDiffuse: { value: sceneRT.texture },
        uTexel: { value: new THREE.Vector2(1 / rtW, 1 / rtH) },
        uDesat: { value: 0.0 },
        uExposure: { value: 1.18 },
        uBloomThreshold: { value: 0.86 },
        uBloomStrength: { value: 0.28 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 uTexel;
        uniform float uDesat;
        uniform float uExposure;
        uniform float uBloomThreshold;
        uniform float uBloomStrength;
        varying vec2 vUv;

        vec3 acesFilm(vec3 x) {
          float a = 2.51;
          float b = 0.03;
          float c = 2.43;
          float d = 0.59;
          float e = 0.14;
          return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
        }

        vec3 extractBright(vec2 uv) {
          vec3 col = texture2D(tDiffuse, uv).rgb;
          float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
          float knee = smoothstep(uBloomThreshold, uBloomThreshold + 0.35, lum);
          return col * knee;
        }

        void main() {
          vec3 col = texture2D(tDiffuse, vUv).rgb;

          vec3 bloom = vec3(0.0);
          float r1 = 2.4;
          float r2 = 5.8;
          bloom += extractBright(vUv + vec2(r1, 0.0) * uTexel);
          bloom += extractBright(vUv + vec2(-r1, 0.0) * uTexel);
          bloom += extractBright(vUv + vec2(0.0, r1) * uTexel);
          bloom += extractBright(vUv + vec2(0.0, -r1) * uTexel);
          bloom += extractBright(vUv + vec2(r2, r2) * 0.707 * uTexel);
          bloom += extractBright(vUv + vec2(-r2, r2) * 0.707 * uTexel);
          bloom += extractBright(vUv + vec2(r2, -r2) * 0.707 * uTexel);
          bloom += extractBright(vUv + vec2(-r2, -r2) * 0.707 * uTexel);
          bloom *= 0.125;

          col += bloom * uBloomStrength;

          float luma = dot(col, vec3(0.299, 0.587, 0.114));
          vec3 gray = vec3(luma) * vec3(0.96, 0.95, 0.99);
          float goldKeep = smoothstep(0.55, 1.3, col.r - col.b) * smoothstep(0.45, 1.1, col.r) * 0.55;
          col = mix(col, gray, clamp(uDesat * (1.0 - goldKeep), 0.0, 0.95));

          col = acesFilm(col * uExposure);
          col = pow(max(col, 0.0), vec3(1.0 / 2.2));
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat);
    postScene.add(postQuad);

    // Disposable tracking
    const disposableGeos: THREE.BufferGeometry[] = [];
    const disposableMats: THREE.Material[] = [];
    const disposableTex: THREE.Texture[] = [];
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => { disposableGeos.push(g); return g; };
    const trackMat = <T extends THREE.Material>(m: T): T => { disposableMats.push(m); return m; };
    const trackTex = <T extends THREE.Texture>(t: T): T => { disposableTex.push(t); return t; };

    // Procedural Textures
    const faceMaps = createKavyaFaceMaps(anisotropy);
    trackTex(faceMaps.colorMap); trackTex(faceMaps.bumpMap); trackTex(faceMaps.emissiveMap);
    const hairBump = trackTex(createHairStrandBump(anisotropy));
    const whiteCoatMaps = createTechFabricMaps('#eae8e2', 5, anisotropy);
    trackTex(whiteCoatMaps.map); trackTex(whiteCoatMaps.bumpMap);
    const darkPantsMaps = createTechFabricMaps('#15141a', 7, anisotropy);
    trackTex(darkPantsMaps.map); trackTex(darkPantsMaps.bumpMap);
    const roadMaps = createInkRoadMaps(anisotropy);
    trackTex(roadMaps.map); trackTex(roadMaps.roughnessMap); trackTex(roadMaps.bumpMap);
    const pageMaps = createPaperPageMaps(anisotropy);
    trackTex(pageMaps.pageMap); trackTex(pageMaps.textMask);
    const letterAtlasTex = trackTex(createLetterAtlasTex(anisotropy));
    const voidTextTex = trackTex(createVoidTextTex(anisotropy));
    const mistTex = trackTex(createSoftCircleTex('rgba(218, 172, 92, 0.16)', 'rgba(4, 4, 7, 0.0)'));
    const sparkTex = trackTex(createSoftCircleTex('rgba(255, 240, 198, 0.92)', 'rgba(255, 160, 42, 0.0)'));
    const sparkStreakTex = trackTex(createSparkStreakTex());
    const holoCardTexList = [0, 1, 2, 3, 4].map((v) => trackTex(createHoloCardTex(v, anisotropy)));

    // ========================================================================
    // LIGHTING RIG: INK-BLACK NIGHT + WARM GOLD KEY/RIM
    // ========================================================================
    const hemiLight = new THREE.HemisphereLight(0xffe6ba, 0x0b0a10, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff0d4, 1.9);
    keyLight.position.set(5.5, 11.0, 6.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 42;
    keyLight.shadow.camera.left = -16;
    keyLight.shadow.camera.right = 16;
    keyLight.shadow.camera.top = 16;
    keyLight.shadow.camera.bottom = -16;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const goldRim = new THREE.DirectionalLight(0xffb84d, 1.5);
    goldRim.position.set(-7.5, 5.4, -4.8);
    scene.add(goldRim);

    const warmBackFill = new THREE.DirectionalLight(0xe5d4b0, 0.55);
    warmBackFill.position.set(6.8, 3.8, -6.5);
    scene.add(warmBackFill);

    const heroFxLight = new THREE.PointLight(0xffc95e, 0.5, 20, 1.4);
    heroFxLight.position.set(0, 2.2, 2.2);
    scene.add(heroFxLight);

    // ========================================================================
    // SKY DOME, BLACK VOID + DRIFTING GOLD TEXT & PAGE-CURLING INK CITY
    // ========================================================================
    const skyDome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(86, 36, 24)),
      trackMat(new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTop: { value: new THREE.Color(0x020204) },
          uHorizon: { value: new THREE.Color(0x16110e) }
        },
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize((modelMatrix * vec4(position, 1.0)).xyz);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uTop; uniform vec3 uHorizon; varying vec3 vDir;
          void main() {
            float h = clamp(vDir.y, -0.2, 1.0);
            float band = exp(-pow((h - 0.05) * 4.5, 2.0));
            vec3 col = mix(uTop, uHorizon, band * 0.72);
            gl_FragColor = vec4(col, 1.0);
          }
        `
      }))
    );
    scene.add(skyDome);

    const curlUniforms = {
      uCurlProgress: { value: 0.0 },
      uCurlZ0: { value: 3.1 },
      uCurlRadius: { value: 7.4 }
    };

    const staticRoadMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roadMaps.map,
      roughnessMap: roadMaps.roughnessMap,
      bumpMap: roadMaps.bumpMap,
      bumpScale: 0.032,
      roughness: 0.44,
      metalness: 0.48
    }));
    const nearRoad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(16, 24, 1, 1)), staticRoadMat);
    nearRoad.rotation.x = -Math.PI / 2;
    nearRoad.position.set(0, 0, -8.9);
    nearRoad.receiveShadow = true;
    scene.add(nearRoad);

    const staticSidewalkMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0x0f0e13,
      roughness: 0.72,
      metalness: 0.25
    }));
    for (const side of [-1, 1]) {
      const sw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10, 0.36, 24)), staticSidewalkMat);
      sw.position.set(side * 13, 0.04, -8.9);
      sw.receiveShadow = true;
      scene.add(sw);
    }

    const voidGroup = new THREE.Group();
    scene.add(voidGroup);

    const voidFloor = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(54, 54)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0x010102 }))
    );
    voidFloor.rotation.x = -Math.PI / 2;
    voidFloor.position.set(0, -1.8, 26);
    voidGroup.add(voidFloor);

    const voidTextLayers: Array<{ mesh: THREE.Mesh; speed: number; baseY: number }> = [];
    for (let i = 0; i < 4; i++) {
      const vtMat = trackMat(new THREE.MeshBasicMaterial({
        map: voidTextTex,
        color: i % 2 === 0 ? 0xffcb62 : 0xffe49c,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      }));
      const layer = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(42, 34)), vtMat);
      layer.rotation.x = -Math.PI / 2;
      layer.position.set(0, -0.18 - i * 0.42, 20);
      voidGroup.add(layer);
      voidTextLayers.push({ mesh: layer, speed: 0.045 + i * 0.022, baseY: layer.position.y });
    }

    const curlRoadMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roadMaps.map,
      roughnessMap: roadMaps.roughnessMap,
      bumpMap: roadMaps.bumpMap,
      bumpScale: 0.032,
      roughness: 0.44,
      metalness: 0.48,
      side: THREE.DoubleSide
    }));
    injectPageCurl(curlRoadMat, curlUniforms, 'road');

    const curlRoad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(16, 40, 20, 64)), curlRoadMat);
    curlRoad.rotation.x = -Math.PI / 2;
    curlRoad.position.set(0, 0.002, 23.1);
    curlRoad.receiveShadow = true;
    curlRoad.frustumCulled = false;
    scene.add(curlRoad);

    const curlSidewalkMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0x0f0e13,
      roughness: 0.72,
      metalness: 0.25,
      side: THREE.DoubleSide
    }));
    injectPageCurl(curlSidewalkMat, curlUniforms, 'sidewalk');

    for (const side of [-1, 1]) {
      const fsw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10, 0.24, 40, 4, 1, 64)), curlSidewalkMat);
      fsw.position.set(side * 13, 0.04, 23.1);
      fsw.receiveShadow = true;
      fsw.frustumCulled = false;
      scene.add(fsw);
    }

    const lampMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1c1a22, metalness: 0.85, roughness: 0.35 }));
    injectPageCurl(lampMat, curlUniforms, 'lamp');
    const lampBulbMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffd578 }));

    const addLamp = (x: number, z: number, dir: number, curls: boolean) => {
      const lg = new THREE.Group();
      lg.position.set(x, 0.14, z);
      const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 8, 8)), curls ? lampMat : staticSidewalkMat);
      pole.position.y = 2.6;
      pole.frustumCulled = false;
      lg.add(pole);
      const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 0.12, 0.12)), curls ? lampMat : staticSidewalkMat);
      arm.position.set(dir * 0.74, 5.14, 0);
      arm.frustumCulled = false;
      lg.add(arm);
      if (!curls) {
        const bulb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.7, 0.08, 0.24)), lampBulbMat);
        bulb.position.set(dir * 1.25, 5.06, 0);
        lg.add(bulb);
      }
      scene.add(lg);
    };
    addLamp(-8.2, -3.2, 1, false);
    addLamp(8.2, -3.2, -1, false);
    addLamp(-8.2, 8.2, 1, true);
    addLamp(8.2, 8.2, -1, true);
    addLamp(-8.2, 20.4, 1, true);
    addLamp(8.2, 20.4, -1, true);

    const addSkyscraper = (x: number, z: number, w: number, h: number, d: number, idx: number, curls: boolean) => {
      const fTex = createInkBuildingTex(idx, anisotropy);
      trackTex(fTex.map);
      trackTex(fTex.emissiveMap);
      const mat = trackMat(new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: fTex.map,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: fTex.emissiveMap,
        emissiveIntensity: 0.92,
        roughness: 0.52,
        metalness: 0.45,
        side: THREE.DoubleSide
      }));
      if (curls) injectPageCurl(mat, curlUniforms, `bldg_${idx}`);

      const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d, 2, 16, 2)), mat);
      mesh.position.set(x, h / 2, z);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      scene.add(mesh);
    };

    addSkyscraper(-14.6, -7.5, 6.4, 24, 6.4, 0, false);
    addSkyscraper(14.6, -8.0, 6.6, 26, 6.4, 1, false);
    addSkyscraper(0, -21.0, 12.0, 28, 7.0, 2, false);

    addSkyscraper(-12.8, 7.8, 6.2, 20, 6.2, 1, true);
    addSkyscraper(12.8, 8.2, 6.4, 22, 6.4, 0, true);
    addSkyscraper(-13.4, 18.8, 7.0, 26, 7.0, 2, true);
    addSkyscraper(13.4, 19.2, 7.2, 24, 7.0, 3, true);
    addSkyscraper(-13.8, 30.2, 7.6, 28, 7.2, 0, true);
    addSkyscraper(13.8, 30.2, 7.4, 26, 7.2, 1, true);

    const mistSprites: Array<{ sp: THREE.Sprite; bx: number; ph: number }> = [];
    for (let i = 0; i < 8; i++) {
      const m = trackMat(new THREE.SpriteMaterial({
        map: mistTex, transparent: true, opacity: 0.25, depthWrite: false
      }));
      const sp = new THREE.Sprite(m);
      const bx = (i % 2 === 0 ? -1 : 1) * (7.2 + (i % 3) * 2.4);
      sp.position.set(bx, 1.8 + (i % 2) * 1.1, -6 + i * 4.2);
      sp.scale.set(12, 6, 1);
      scene.add(sp);
      mistSprites.push({ sp, bx, ph: i * 1.1 });
    }

    const MOTE_COUNT = 160;
    const motePositions = new Float32Array(MOTE_COUNT * 3);
    const moteSpeeds = new Float32Array(MOTE_COUNT);
    for (let i = 0; i < MOTE_COUNT; i++) {
      motePositions[i * 3] = (Math.random() - 0.5) * 24;
      motePositions[i * 3 + 1] = Math.random() * 15;
      motePositions[i * 3 + 2] = -6 + Math.random() * 24;
      moteSpeeds[i] = 0.65 + Math.random() * 1.15;
    }
    const moteGeo = trackGeo(new THREE.BufferGeometry());
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = trackMat(new THREE.PointsMaterial({
      map: sparkTex,
      color: 0xffd072,
      size: 0.16,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    const ambientMotes = new THREE.Points(moteGeo, moteMat);
    scene.add(ambientMotes);

    const groundMarker = new THREE.Group();
    groundMarker.position.set(0, 0.022, 0);
    const groundRingMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xffc857,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    }));
    const groundRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.92, 1.04, 48)), groundRingMat);
    groundRing.rotation.x = -Math.PI / 2;
    const groundPoolMat = trackMat(new THREE.MeshBasicMaterial({
      map: mistTex,
      color: 0xffc857,
      transparent: true,
      opacity: 0.28,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    const groundPool = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.4, 3.4)), groundPoolMat);
    groundPool.rotation.x = -Math.PI / 2;
    groundMarker.add(groundRing, groundPool);
    scene.add(groundMarker);

    // ========================================================================
    // KAVYA RIG — SCULPTED ROBLOX R15 + FORTNITE WITH WARM GOLD ACCENTS
    // ========================================================================
    const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6bc9c, roughness: 0.62, metalness: 0.0 }));
    const faceMat = trackMat(new THREE.MeshStandardMaterial({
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
    }));
    const whiteJacketMat = trackMat(new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: whiteCoatMaps.map,
      bumpMap: whiteCoatMaps.bumpMap,
      bumpScale: 0.015,
      roughness: 0.52,
      metalness: 0.08,
      sheen: 0.3,
      sheenRoughness: 0.62,
      sheenColor: new THREE.Color(0xffe8bd)
    }));
    const jacketTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb0a99c, roughness: 0.44, metalness: 0.25 }));
    const darkShirtMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x16151c, roughness: 0.78, metalness: 0.1 }));
    const goldGlowMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: new THREE.Color(0xffae34),
      emissiveIntensity: 1.35,
      roughness: 0.22,
      metalness: 0.35
    }));
    const goldMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0xe8b53a,
      roughness: 0.24,
      metalness: 0.92
    }));
    const gloveMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e1d26, roughness: 0.62, metalness: 0.18 }));
    const pantsMat = trackMat(new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: darkPantsMaps.map,
      bumpMap: darkPantsMaps.bumpMap,
      bumpScale: 0.022,
      roughness: 0.82,
      metalness: 0.05,
      sheen: 0.24,
      sheenColor: new THREE.Color(0x3a3228)
    }));
    const bootWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xedeae4, roughness: 0.38, metalness: 0.14 }));
    const bootInkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x171620, roughness: 0.46, metalness: 0.22 }));
    const hairMat = trackMat(new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      bumpMap: hairBump,
      bumpScale: 0.012,
      roughness: 0.44,
      metalness: 0.08,
      sheen: 0.4,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color(0xc29e6f),
      side: THREE.DoubleSide
    }));

    const wireMaterials: THREE.Material[] = [
      skinMat, faceMat, whiteJacketMat, jacketTrimMat, darkShirtMat, goldGlowMat,
      goldMat, gloveMat, pantsMat, bootWhiteMat, bootInkMat, hairMat
    ];

    const DEFAULT_FLY_Y = 0.32;
    const kavya = new THREE.Group();
    kavya.position.y = DEFAULT_FLY_Y;
    const posePivot = new THREE.Group();
    posePivot.position.y = 0.92;
    kavya.add(posePivot);
    scene.add(kavya);

    const createLeg = (side: -1 | 1) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.245, -0.08, 0);
      const thigh = new THREE.Mesh(trackGeo(createBeveledBox(0.415, 0.41, 0.415, 0.072, 3)), pantsMat);
      thigh.position.y = -0.205;
      thigh.castShadow = true;
      leg.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.39, 0);
      leg.add(knee);

      const kneeCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.185, 0.185, 0.36, 14)), pantsMat);
      kneeCap.rotation.z = Math.PI / 2;
      knee.add(kneeCap);

      const shin = new THREE.Mesh(trackGeo(createBeveledBox(0.395, 0.27, 0.395, 0.062, 3)), pantsMat);
      shin.position.y = -0.125;
      shin.castShadow = true;
      knee.add(shin);

      const ankle = new THREE.Group();
      ankle.position.set(0, -0.26, 0);
      knee.add(ankle);

      const collar = new THREE.Mesh(trackGeo(createBeveledBox(0.44, 0.16, 0.44, 0.048, 3)), bootWhiteMat);
      collar.position.set(0, 0.025, 0.0);
      ankle.add(collar);
      const anklePatch = new THREE.Mesh(trackGeo(createBeveledBox(0.20, 0.085, 0.036, 0.012, 2)), bootInkMat);
      anklePatch.position.set(0, 0.035, 0.22);
      ankle.add(anklePatch);
      const bootBody = new THREE.Mesh(trackGeo(createBeveledBox(0.455, 0.165, 0.57, 0.058, 3)), bootWhiteMat);
      bootBody.position.set(0, -0.065, 0.06);
      bootBody.castShadow = true;
      ankle.add(bootBody);
      const toeGuard = new THREE.Mesh(trackGeo(createBeveledBox(0.42, 0.088, 0.16, 0.036, 2)), bootInkMat);
      toeGuard.position.set(0, -0.095, 0.295);
      ankle.add(toeGuard);
      const sole = new THREE.Mesh(trackGeo(createBeveledBox(0.47, 0.078, 0.61, 0.026, 2)), bootInkMat);
      sole.position.set(0, -0.151, 0.068);
      sole.castShadow = true;
      ankle.add(sole);
      const goldPadF = new THREE.Mesh(trackGeo(createBeveledBox(0.20, 0.032, 0.15, 0.01, 1)), goldGlowMat);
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

    const pelvis = new THREE.Mesh(trackGeo(createBeveledBox(0.88, 0.17, 0.44, 0.048, 2)), pantsMat);
    pelvis.position.y = 0.02;
    pelvis.castShadow = true;
    torso.add(pelvis);

    const beltMain = new THREE.Mesh(trackGeo(createBeveledBox(0.95, 0.075, 0.495, 0.02, 2)), whiteJacketMat);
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
    const tailMeshB = new THREE.Mesh(trackGeo(createBeveledBox(0.76, 0.54, 0.062, 0.022, 2)), whiteJacketMat);
    tailMeshB.position.set(0, -0.28, -0.04);
    tailMeshB.rotation.x = 0.14;
    tailMeshB.castShadow = true;
    coatTailBack.add(tailMeshB);
    torso.add(coatTailBack);

    const upperTorso = new THREE.Group();
    upperTorso.position.y = 0.10;
    torso.add(upperTorso);

    const chest = new THREE.Mesh(trackGeo(createBeveledBox(1.01, 0.78, 0.48, 0.078, 4)), whiteJacketMat);
    chest.position.y = 0.35;
    chest.castShadow = true;
    upperTorso.add(chest);

    const innerFront = new THREE.Mesh(trackGeo(createBeveledBox(0.28, 0.68, 0.055, 0.02, 2)), darkShirtMat);
    innerFront.position.set(-0.08, 0.36, 0.228);
    upperTorso.add(innerFront);

    const innerGoldLine = new THREE.Mesh(trackGeo(createBeveledBox(0.026, 0.42, 0.032, 0.008, 1)), goldGlowMat);
    innerGoldLine.position.set(-0.06, 0.25, 0.255);
    upperTorso.add(innerGoldLine);

    const wrapFlap = new THREE.Mesh(trackGeo(createBeveledBox(0.74, 0.38, 0.062, 0.028, 3)), whiteJacketMat);
    wrapFlap.position.set(0.11, 0.50, 0.242);
    wrapFlap.rotation.z = 0.14;
    upperTorso.add(wrapFlap);

    const badgeOuter = new THREE.Mesh(trackGeo(createEmblemPlate(0.082, 0.028)), goldMat);
    badgeOuter.position.set(0.28, 0.54, 0.278);
    upperTorso.add(badgeOuter);

    const badgeCore = new THREE.Mesh(trackGeo(createEmblemPlate(0.044, 0.032)), goldGlowMat);
    badgeCore.position.set(0.28, 0.54, 0.284);
    upperTorso.add(badgeCore);

    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(trackGeo(createBeveledBox(0.18, 0.028, 0.026, 0.008, 1)), goldGlowMat);
      strip.position.set(side * 0.39, 0.34, 0.25);
      strip.rotation.z = side * -0.45;
      upperTorso.add(strip);
    }

    const collar = new THREE.Mesh(trackGeo(createBeveledBox(0.70, 0.19, 0.56, 0.056, 3)), whiteJacketMat);
    collar.position.set(0, 0.78, -0.02);
    upperTorso.add(collar);
    const collarInner = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 0.18, 20)), darkShirtMat);
    collarInner.position.set(0, 0.785, -0.015);
    upperTorso.add(collarInner);

    const head = new THREE.Group();
    head.position.set(0, 1.05, 0.0);
    upperTorso.add(head);

    const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.145, 0.165, 0.22, 18)), skinMat);
    neck.position.y = -0.25;
    head.add(neck);

    const headBox = new THREE.Mesh(trackGeo(createBeveledBox(0.56, 0.56, 0.54, 0.062, 5)), skinMat);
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
      const shoulderCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.176, 16, 12)), whiteJacketMat);
      shoulderCap.scale.set(1.0, 0.9, 1.0);
      shoulderCap.position.set(-side * 0.02, -0.02, 0);
      shoulderCap.castShadow = true;
      arm.add(shoulderCap);
      const upperSleeve = new THREE.Mesh(trackGeo(createBeveledBox(0.325, 0.32, 0.325, 0.062, 3)), whiteJacketMat);
      upperSleeve.position.y = -0.145;
      upperSleeve.castShadow = true;
      arm.add(upperSleeve);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.29, 0);
      arm.add(elbow);
      const elbowCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.148, 12, 10)), whiteJacketMat);
      elbow.add(elbowCap);
      const lowerSleeve = new THREE.Mesh(trackGeo(createBeveledBox(0.312, 0.28, 0.312, 0.056, 3)), whiteJacketMat);
      lowerSleeve.position.y = -0.135;
      lowerSleeve.castShadow = true;
      elbow.add(lowerSleeve);
      const cuffBand = new THREE.Mesh(trackGeo(createBeveledBox(0.328, 0.055, 0.328, 0.016, 2)), jacketTrimMat);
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

    // ========================================================================
    // FORCE PUNCH VFX: BLACK INK GAUNTLET (3x FIST, ATTACHED TO RIGHT HAND)
    // + 3 SHORT CURVED BRUSH STROKES (MAX 2 UNITS) + 2 SMALL SHOCKWAVE RINGS
    // ========================================================================
    const inkGauntletMat = trackMat(new THREE.ShaderMaterial({
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uFlash: { value: 0 }
      },
      vertexShader: `
        varying vec3 vNorm;
        varying vec3 vView;
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          vNorm = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vView = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        ${NOISE_GLSL}
        uniform float uTime;
        uniform float uOpacity;
        uniform float uFlash;
        varying vec3 vNorm;
        varying vec3 vView;
        varying vec3 vLocalPos;
        void main() {
          float fres = pow(max(0.0, 1.0 - abs(dot(normalize(vNorm), normalize(vView)))), 1.8);
          float inkTex = fbm(vLocalPos.xy * 7.5 + vec2(uTime * 1.4, -uTime * 1.1));
          vec3 inkCore = vec3(0.02, 0.02, 0.03) + vec3(0.04, 0.03, 0.05) * inkTex;
          vec3 goldEdge = vec3(1.65, 1.18, 0.38) * (1.0 + uFlash * 0.9);
          float edgeMask = smoothstep(0.28, 0.85, fres);
          vec3 col = mix(inkCore, goldEdge, edgeMask);
          gl_FragColor = vec4(col, uOpacity);
        }
      `
    }));

    const gauntletGoldEdgeMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending
    }));

    // Attached directly to Kavya's right wrist (approx 3x fist size, stays on hand!)
    const inkGauntletGroup = new THREE.Group();
    inkGauntletGroup.visible = false;
    inkGauntletGroup.position.set(0, -0.09, 0.02);

    const gauntletCore = new THREE.Mesh(
      trackGeo(createBeveledBox(0.64, 0.56, 0.68, 0.11, 3)),
      inkGauntletMat
    );
    inkGauntletGroup.add(gauntletCore);

    // Sculpted knuckle crest & cuff rim with crisp gold edges
    const gauntletKnuckles = new THREE.Mesh(
      trackGeo(createBeveledBox(0.68, 0.22, 0.26, 0.055, 2)),
      inkGauntletMat
    );
    gauntletKnuckles.position.set(0, -0.22, 0.14);
    inkGauntletGroup.add(gauntletKnuckles);

    const gauntletGoldRim1 = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.35, 0.022, 8, 28)),
      gauntletGoldEdgeMat
    );
    gauntletGoldRim1.rotation.x = Math.PI / 2;
    gauntletGoldRim1.position.set(0, 0.24, 0);
    inkGauntletGroup.add(gauntletGoldRim1);

    const gauntletGoldRim2 = new THREE.Mesh(
      trackGeo(createBeveledBox(0.71, 0.06, 0.29, 0.015, 2)),
      gauntletGoldEdgeMat
    );
    gauntletGoldRim2.position.set(0, -0.29, 0.15);
    inkGauntletGroup.add(gauntletGoldRim2);

    const rightWristGroup = rightArm.userData.wrist as THREE.Group;
    rightWristGroup.add(inkGauntletGroup);

    // 3 short curved brush strokes behind the fist (max 2 units long!)
    const brushStrokeMat = trackMat(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uOpacity: { value: 0 },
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
        ${NOISE_GLSL}
        uniform float uOpacity;
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float n = fbm(vec2(vUv.x * 6.0 - uTime * 8.0, vUv.y * 4.0));
          float edge = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
          float goldRim = (1.0 - edge) * smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
          float fadeTail = pow(max(0.0, 1.0 - vUv.x), 0.75) * smoothstep(0.0, 0.12, vUv.x);
          vec3 inkCol = vec3(0.02, 0.02, 0.04);
          vec3 goldCol = vec3(1.55, 1.15, 0.42);
          vec3 col = mix(inkCol, goldCol, clamp(goldRim * 2.2 + smoothstep(0.62, 0.88, n) * 0.65, 0.0, 1.0));
          float alpha = fadeTail * (edge * 0.92 + goldRim * 1.4) * uOpacity;
          if (alpha < 0.02) discard;
          gl_FragColor = vec4(col, alpha);
        }
      `
    }));

    const punchBrushGroup = new THREE.Group();
    punchBrushGroup.visible = false;
    const strokeConfigs = [
      { len: 1.85, curve: 0.24, w: 0.22, ox: 0.22, oy: 0.14, rz: 0.4 },
      { len: 1.65, curve: -0.22, w: 0.19, ox: -0.20, oy: -0.10, rz: -0.6 },
      { len: 1.50, curve: 0.18, w: 0.16, ox: 0.04, oy: 0.26, rz: 1.4 }
    ];
    strokeConfigs.forEach((sc) => {
      const m = new THREE.Mesh(trackGeo(createShortBrushStrokeGeo(sc.len, sc.curve, sc.w)), brushStrokeMat);
      m.position.set(sc.ox, sc.oy, -0.12);
      m.rotation.z = sc.rz;
      punchBrushGroup.add(m);
    });
    scene.add(punchBrushGroup);

    // 2 small shockwave rings for Force Punch contact (max radius <= 2.8 units!)
    const fpRing1Mat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    }));
    const fpRing2Mat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xfff0c2,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    }));
    const fpRing1 = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.76, 1.0, 48)), fpRing1Mat);
    const fpRing2 = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.84, 1.0, 48)), fpRing2Mat);
    fpRing1.visible = false;
    fpRing2.visible = false;
    scene.add(fpRing1, fpRing2);

    // ========================================================================
    // FACELESS GHOSTLY SILHOUETTE FIGHTER (FOR JACKPOT)
    // ========================================================================
    const ghostMat = trackMat(new THREE.ShaderMaterial({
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
    }));

    const buildFacelessGhostRig = () => {
      const root = new THREE.Group();
      root.visible = false;
      root.scale.setScalar(1.24);
      const gPivot = new THREE.Group();
      gPivot.position.y = 0.92;
      root.add(gPivot);

      const mkLeg = (side: -1 | 1) => {
        const leg = new THREE.Group();
        leg.position.set(side * 0.245, -0.08, 0);
        const thigh = new THREE.Mesh(trackGeo(createBeveledBox(0.415, 0.41, 0.415, 0.072, 2)), ghostMat);
        thigh.position.y = -0.205;
        leg.add(thigh);
        const knee = new THREE.Group();
        knee.position.set(0, -0.39, 0);
        leg.add(knee);
        const shin = new THREE.Mesh(trackGeo(createBeveledBox(0.395, 0.27, 0.395, 0.062, 2)), ghostMat);
        shin.position.y = -0.125;
        knee.add(shin);
        const ankle = new THREE.Group();
        ankle.position.set(0, -0.26, 0);
        knee.add(ankle);
        const boot = new THREE.Mesh(trackGeo(createBeveledBox(0.46, 0.20, 0.60, 0.055, 2)), ghostMat);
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
      const gPelvis = new THREE.Mesh(trackGeo(createBeveledBox(0.88, 0.17, 0.44, 0.048, 2)), ghostMat);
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
      const gTailMB = new THREE.Mesh(trackGeo(createBeveledBox(0.76, 0.54, 0.062, 0.022, 2)), ghostMat);
      gTailMB.position.set(0, -0.28, -0.04);
      gTailB.add(gTailMB);
      gTorso.add(gTailB);

      const gUpperTorso = new THREE.Group();
      gUpperTorso.position.y = 0.10;
      gTorso.add(gUpperTorso);
      const gChest = new THREE.Mesh(trackGeo(createBeveledBox(1.01, 0.78, 0.48, 0.078, 3)), ghostMat);
      gChest.position.y = 0.35;
      gUpperTorso.add(gChest);
      const gCollar = new THREE.Mesh(trackGeo(createBeveledBox(0.72, 0.21, 0.58, 0.058, 2)), ghostMat);
      gCollar.position.set(0, 0.78, -0.02);
      gUpperTorso.add(gCollar);

      const gHead = new THREE.Group();
      gHead.position.set(0, 1.05, 0.0);
      const gNeck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.145, 0.165, 0.22, 14)), ghostMat);
      gNeck.position.y = -0.25;
      gHead.add(gNeck);
      const gHeadBox = new THREE.Mesh(trackGeo(createBeveledBox(0.55, 0.57, 0.54, 0.09, 4)), ghostMat);
      gHead.add(gHeadBox);
      gUpperTorso.add(gHead);

      const mkArm = (side: -1 | 1) => {
        const arm = new THREE.Group();
        arm.position.set(side * 0.67, 0.66, 0);
        const upper = new THREE.Mesh(trackGeo(createBeveledBox(0.325, 0.32, 0.325, 0.062, 2)), ghostMat);
        upper.position.y = -0.145;
        arm.add(upper);
        const elbow = new THREE.Group();
        elbow.position.set(0, -0.29, 0);
        arm.add(elbow);
        const lower = new THREE.Mesh(trackGeo(createBeveledBox(0.312, 0.30, 0.312, 0.056, 2)), ghostMat);
        lower.position.y = -0.14;
        elbow.add(lower);
        const fist = new THREE.Mesh(trackGeo(createBeveledBox(0.24, 0.20, 0.24, 0.05, 2)), ghostMat);
        fist.position.y = -0.34;
        elbow.add(fist);
        arm.userData.elbow = elbow;
        return arm;
      };
      const gLeftArm = mkArm(-1);
      const gRightArm = mkArm(1);
      gUpperTorso.add(gLeftArm, gRightArm);

      scene.add(root);
      return {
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
      };
    };

    const kavyaRig = {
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
    };
    const ghostRig = buildFacelessGhostRig();

    const applySpinKickPose = (
      rig: typeof kavyaRig,
      windup: number,
      spinAmt: number,
      landAmt: number,
      baseYaw: number,
      spinAngle: number,
      simT: number
    ) => {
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
        rig.head.rotation.set(-0.10 * w, 0.52 * w, 0);
        rig.leftLeg.rotation.set(-0.42 * w, 0, -0.08 * w);
        lK.rotation.x = 0.78 * w;
        lA.rotation.x = -0.24 * w;
        rig.rightLeg.rotation.set(0.48 * w, 0, 0.10 * w);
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
        // Clean, upright aerial tornado-kick posture (no awkward sideways floor-tilt)
        rig.posePivot.rotation.set(-0.08 * s, 0, -0.18 * s);
        rig.torso.rotation.set(0.05 * s, 0.28 * s, -0.06 * s);
        rig.upperTorso.rotation.set(0, 0.20 * s, 0);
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
        rig.rightArm.rotation.set(0.36 * s, -0.20 * s, 0.65 * s);
        rE.rotation.x = -0.92 * s;
        const whip = Math.sin(simT * 24.0) * 0.07;
        rig.coatTailL.rotation.x = 0.62 + whip;
        rig.coatTailR.rotation.x = 0.56 - whip;
        rig.coatTailBack.rotation.x = 0.72 + whip;
      } else {
        const l = landAmt;
        rig.posePivot.rotation.set(0.20 * l, 0, 0);
        rig.torso.rotation.set(0.16 * l, 0.28 * l, 0);
        rig.upperTorso.rotation.set(0, 0.10 * l, 0);
        rig.head.position.y = 1.05;
        rig.head.rotation.set(-0.14 * l, -0.20 * l, 0);
        rig.leftLeg.rotation.set(-0.52 * l, 0, -0.10 * l);
        lK.rotation.x = 0.84 * l;
        lA.rotation.x = -0.22 * l;
        rig.rightLeg.rotation.set(0.38 * l, 0, 0.10 * l);
        rK.rotation.x = 0.72 * l;
        rA.rotation.x = -0.18 * l;
        rig.leftArm.rotation.set(-0.62 * l, 0.20 * l, -0.44 * l);
        lE.rotation.x = -0.98 * l;
        rig.rightArm.rotation.set(0.42 * l, -0.16 * l, 0.46 * l);
        rE.rotation.x = -0.62 * l;
        rig.coatTailL.rotation.x = 0.34 * l;
        rig.coatTailR.rotation.x = 0.34 * l;
        rig.coatTailBack.rotation.x = 0.44 * l;
      }
    };

    // ========================================================================
    // ENEMY FIGURE (POSITIONED WITHIN 8 UNITS FOR IMMEDIATE MELEE / WALL TEST)
    // ========================================================================
    const ENEMY_HOME_Z = 7.4;
    const ENEMY_HOME_Y = 0.12;
    const enemyGroup = new THREE.Group();
    enemyGroup.position.set(0, ENEMY_HOME_Y, ENEMY_HOME_Z);
    enemyGroup.rotation.y = Math.PI;
    const enemyBodyMat = trackMat(new THREE.MeshStandardMaterial({
      color: 0x0b090e,
      roughness: 0.42,
      metalness: 0.52
    }));
    const enemyCrimsonMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xf0183c }));
    const eTorso = new THREE.Mesh(trackGeo(createBeveledBox(0.95, 0.88, 0.48, 0.07, 3)), enemyBodyMat);
    eTorso.position.y = 1.28;
    const eCore = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.16, 16, 12)), enemyCrimsonMat);
    eCore.position.set(0, 1.34, 0.24);
    const eHead = new THREE.Mesh(trackGeo(createBeveledBox(0.50, 0.50, 0.48, 0.08, 3)), enemyBodyMat);
    eHead.position.y = 2.04;
    const eEyeL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.045, 0.04)), enemyCrimsonMat);
    eEyeL.position.set(-0.11, 2.06, 0.24);
    const eEyeR = eEyeL.clone(); eEyeR.position.x = 0.11;
    const eArmL = new THREE.Mesh(trackGeo(createBeveledBox(0.28, 0.72, 0.28, 0.05, 2)), enemyBodyMat);
    eArmL.position.set(-0.66, 1.26, 0.12);
    eArmL.rotation.x = -0.35;
    const eArmR = eArmL.clone(); eArmR.position.x = 0.66;
    const eLegL = new THREE.Mesh(trackGeo(createBeveledBox(0.32, 0.80, 0.32, 0.05, 2)), enemyBodyMat);
    eLegL.position.set(-0.22, 0.42, 0);
    const eLegR = eLegL.clone(); eLegR.position.x = 0.22;
    enemyGroup.add(eTorso, eCore, eHead, eEyeL, eEyeR, eArmL, eArmR, eLegL, eLegR);
    scene.add(enemyGroup);

    const enemies = [enemyGroup];

    // ========================================================================
    // FOURTH WALL VFX: 260 INSTANCED PAGES + 260 INSTANCED GOLD TRAILS
    // + 180 INSTANCED LETTERS + 120 INSTANCED TORN PAPER PIECES (NO BEAM!)
    // ========================================================================
    const COLS = 20;
    const ROWS = 13;
    const PAGE_COUNT = COLS * ROWS;

    const pageGeo = trackGeo(createCurvedPaperGeo(0.72, 0.94));
    const pageBurnArr = new Float32Array(PAGE_COUNT);
    const pageGlowArr = new Float32Array(PAGE_COUNT);
    const pageBurnAttr = new THREE.InstancedBufferAttribute(pageBurnArr, 1);
    const pageGlowAttr = new THREE.InstancedBufferAttribute(pageGlowArr, 1);
    pageGeo.setAttribute('aBurn', pageBurnAttr);
    pageGeo.setAttribute('aGlow', pageGlowAttr);

    const pageShaderMat = trackMat(new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uPageTex: { value: pageMaps.pageMap },
        uTextMask: { value: pageMaps.textMask },
        uTime: { value: 0 }
      },
      vertexShader: `
        attribute float aBurn;
        attribute float aGlow;
        varying vec2 vUv;
        varying float vBurn;
        varying float vGlow;
        void main() {
          vUv = uv;
          vBurn = aBurn;
          vGlow = aGlow;
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        ${NOISE_GLSL}
        uniform sampler2D uPageTex;
        uniform sampler2D uTextMask;
        uniform float uTime;
        varying vec2 vUv;
        varying float vBurn;
        varying float vGlow;
        void main() {
          float n = fbm(vUv * 5.2 + vec2(0.4, 0.9));
          if (n < vBurn) discard;

          vec3 baseCol = texture2D(uPageTex, vUv).rgb;
          vec3 maskCol = texture2D(uTextMask, vUv).rgb;

          // Bright gold edge highlight that intensifies during Tense & Launch!
          float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
          float goldBorder = smoothstep(0.11, 0.0, edgeDist);

          float pulse = 0.88 + 0.16 * sin(uTime * 5.0 + vUv.y * 8.0);
          vec3 col = baseCol + maskCol * (1.25 + vGlow * 0.85) * pulse;
          col += vec3(1.55, 1.12, 0.36) * goldBorder * (0.28 + vGlow * 0.95);

          float burnRim = smoothstep(vBurn + 0.14, vBurn + 0.01, n) * step(0.01, vBurn);
          vec3 emberCol = mix(vec3(0.85, 0.12, 0.18), vec3(1.5, 0.98, 0.35), smoothstep(0.3, 0.9, burnRim));
          col = mix(col, emberCol, burnRim * 0.95);

          gl_FragColor = vec4(col, 1.0);
        }
      `
    }));

    const pagesInstMesh = new THREE.InstancedMesh(pageGeo, pageShaderMat, PAGE_COUNT);
    pagesInstMesh.frustumCulled = false;
    pagesInstMesh.visible = false;
    scene.add(pagesInstMesh);

    // Instanced short thin gold trails for flying pages (1 per page)
    const pageTrailGeo = trackGeo(new THREE.PlaneGeometry(0.11, 1.15));
    // Shift so origin is at the leading edge and trail extends backward along -Z when rotated
    pageTrailGeo.rotateX(Math.PI / 2);
    pageTrailGeo.translate(0, 0, -0.58);
    const pageTrailAlphaArr = new Float32Array(PAGE_COUNT);
    const pageTrailAlphaAttr = new THREE.InstancedBufferAttribute(pageTrailAlphaArr, 1);
    pageTrailGeo.setAttribute('aAlpha', pageTrailAlphaAttr);

    const pageTrailMat = trackMat(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: `
        attribute float aAlpha;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          vUv = uv;
          vAlpha = aAlpha;
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          if (vAlpha < 0.01) discard;
          float across = smoothstep(0.0, 0.5, vUv.x) * smoothstep(1.0, 0.5, vUv.x);
          float along = pow(vUv.y, 1.4);
          vec3 col = mix(vec3(1.25, 0.78, 0.18), vec3(1.85, 1.55, 0.92), along);
          gl_FragColor = vec4(col, across * along * vAlpha);
        }
      `
    }));
    const pageTrailsInstMesh = new THREE.InstancedMesh(pageTrailGeo, pageTrailMat, PAGE_COUNT);
    pageTrailsInstMesh.frustumCulled = false;
    pageTrailsInstMesh.visible = false;
    scene.add(pageTrailsInstMesh);

    // Precompute wall slot layout & center-outward launch ranking
    const rawSlots = Array.from({ length: PAGE_COUNT }, (_, idx) => {
      const r = Math.floor(idx / COLS);
      const c = idx % COLS;
      const stagger = (r % 2 === 0 ? -0.14 : 0.14);
      const arcAngle = ((c - (COLS - 1) / 2) * 0.095) + stagger * 0.055;
      const rad = 5.4;
      const lx = Math.sin(arcAngle) * rad;
      const ly = 0.28 + r * 0.44 + (Math.random() - 0.5) * 0.04;
      const lz = 2.6 + (Math.cos(arcAngle) * rad - rad) + (r % 2 === 0 ? 0.025 : -0.025) + (c % 2 === 0 ? 0.015 : -0.015);
      const distCenter = Math.hypot(lx, ly - 2.35);
      // Spherical orbit parameters for Swarm phase
      const orbitIncl = (Math.random() - 0.5) * Math.PI * 0.92;
      const orbitYaw = Math.random() * Math.PI * 2;
      const orbitPhase = Math.random() * Math.PI * 2;
      const orbitSpeed = 6.2 + Math.random() * 3.8;
      return {
        idx,
        lx, ly, lz,
        rotY: -arcAngle,
        rotZ: (Math.random() - 0.5) * 0.12,
        rotX: (Math.random() - 0.5) * 0.08,
        spiralPhase: (idx / PAGE_COUNT) * Math.PI * 6.0,
        delay: (idx / PAGE_COUNT) * 0.72,
        flutterSeed: Math.random() * Math.PI * 2,
        dist: distCenter,
        centerOrder: 0,
        streamIdx: 0,
        orbitIncl,
        orbitYaw,
        orbitPhase,
        orbitSpeed,
        // Snapshots captured on launch / finisher
        startPos: new THREE.Vector3(),
        startQuat: new THREE.Quaternion(),
        finisherPos: new THREE.Vector3(),
        returnCtrl: new THREE.Vector3()
      };
    });

    // Sort by distance from wall center to assign center-outward peel order & 3 streams
    const sortedByCenter = [...rawSlots].sort((a, b) => a.dist - b.dist);
    sortedByCenter.forEach((slot, rank) => {
      slot.centerOrder = rank / (PAGE_COUNT - 1);
      slot.streamIdx = rank % 3; // 3 spiralling streams
    });
    const pageSlots = rawSlots;

    // 120 INSTANCED TORN PAPER PIECES (Fourth Wall finisher burst!)
    const TORN_COUNT = 120;
    const tornGeo = trackGeo(createTornScrapGeo());
    const tornAlphaArr = new Float32Array(TORN_COUNT);
    const tornAlphaAttr = new THREE.InstancedBufferAttribute(tornAlphaArr, 1);
    tornGeo.setAttribute('aAlpha', tornAlphaAttr);
    const tornMat = trackMat(new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      uniforms: { uPageTex: { value: pageMaps.pageMap } },
      vertexShader: `
        attribute float aAlpha;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          vUv = uv * 0.45 + 0.25;
          vAlpha = aAlpha;
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform sampler2D uPageTex;
        varying vec2 vUv;
        varying float vAlpha;
        void main() {
          if (vAlpha < 0.02) discard;
          vec3 col = texture2D(uPageTex, vUv).rgb + vec3(0.45, 0.30, 0.10);
          gl_FragColor = vec4(col, vAlpha);
        }
      `
    }));
    const tornInstMesh = new THREE.InstancedMesh(tornGeo, tornMat, TORN_COUNT);
    tornInstMesh.frustumCulled = false;
    tornInstMesh.visible = false;
    scene.add(tornInstMesh);

    const tornData = Array.from({ length: TORN_COUNT }, () => ({
      x: 0, y: 0, z: 0,
      vx: 0, vy: 0, vz: 0,
      rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6,
      sx: (Math.random() - 0.5) * 12, sy: (Math.random() - 0.5) * 12,
      scale: 0.6 + Math.random() * 0.8
    }));

    // 180 INSTANCED FLYING GLOWING LETTERS (Shared by Fourth Wall & Force Punch!)
    const LETTER_COUNT = 180;
    const letterGeo = trackGeo(new THREE.PlaneGeometry(0.32, 0.32));
    const letterGlyphArr = new Float32Array(LETTER_COUNT * 2);
    const letterMixArr = new Float32Array(LETTER_COUNT);
    const letterAlphaArr = new Float32Array(LETTER_COUNT);
    const letterGlyphAttr = new THREE.InstancedBufferAttribute(letterGlyphArr, 2);
    const letterMixAttr = new THREE.InstancedBufferAttribute(letterMixArr, 1);
    const letterAlphaAttr = new THREE.InstancedBufferAttribute(letterAlphaArr, 1);
    letterGeo.setAttribute('aGlyph', letterGlyphAttr);
    letterGeo.setAttribute('aColorMix', letterMixAttr);
    letterGeo.setAttribute('aAlpha', letterAlphaAttr);

    const letterMat = trackMat(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uAtlas: { value: letterAtlasTex } },
      vertexShader: `
        attribute vec2 aGlyph;
        attribute float aColorMix;
        attribute float aAlpha;
        varying vec2 vUv;
        varying float vColorMix;
        varying float vAlpha;
        void main() {
          vUv = uv * 0.25 + aGlyph;
          vColorMix = aColorMix;
          vAlpha = aAlpha;
          vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform sampler2D uAtlas;
        varying vec2 vUv;
        varying float vColorMix;
        varying float vAlpha;
        void main() {
          vec4 tex = texture2D(uAtlas, vUv);
          if (tex.a < 0.08 || vAlpha < 0.01) discard;
          vec3 goldCol = vec3(1.45, 1.08, 0.48);
          vec3 crimCol = vec3(1.55, 0.14, 0.28);
          vec3 col = mix(goldCol, crimCol, vColorMix) * tex.rgb;
          gl_FragColor = vec4(col, tex.a * vAlpha);
        }
      `
    }));

    const lettersInstMesh = new THREE.InstancedMesh(letterGeo, letterMat, LETTER_COUNT);
    lettersInstMesh.frustumCulled = false;
    lettersInstMesh.visible = false;
    scene.add(lettersInstMesh);

    const letterData = Array.from({ length: LETTER_COUNT }, (_, idx) => {
      const gx = (idx % 4) * 0.25;
      const gy = (Math.floor(idx / 4) % 4) * 0.25;
      letterGlyphArr[idx * 2] = gx;
      letterGlyphArr[idx * 2 + 1] = gy;
      letterMixArr[idx] = 0.0;
      letterAlphaArr[idx] = 0;
      return {
        x: 0, y: -20, z: 0,
        vx: 0, vy: 0, vz: 0,
        rx: Math.random() * 6, ry: Math.random() * 6, rz: Math.random() * 6,
        streamIdx: idx % 3,
        order: idx / LETTER_COUNT,
        spin: (Math.random() - 0.5) * 6.5,
        scatterSeed: Math.random() * Math.PI * 2,
        maxDist: 3.0
      };
    });
    letterGlyphAttr.needsUpdate = true;

    // Expanding warm-gold shockwave ring (Fourth Wall Finisher, Reality Bend, Jackpot)
    const shockRingMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    }));
    const shockRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.72, 1.0, 64)), shockRingMat);
    shockRing.rotation.x = -Math.PI / 2;
    shockRing.visible = false;
    scene.add(shockRing);
    let shockActive = false;
    let shockScale = 0.5;
    let shockAlpha = 0;
    const triggerShockwave = (x: number, y: number, z: number, colorHex = 0xffd166, startS = 0.6) => {
      shockActive = true;
      shockScale = startS;
      shockAlpha = 0.96;
      shockRingMat.color.setHex(colorHex);
      shockRing.position.set(x, y, z);
      shockRing.scale.setScalar(startS);
      shockRing.visible = true;
    };

    // ========================================================================
    // JACKPOT VFX: HOLOGRAPHIC SLOT-MACHINE CARDS, LIGHT BURST & BLAZING KICKS
    // ========================================================================
    const SLOT_CARD_COUNT = 12;
    const SLOT_RADIUS = 2.08;
    const slotCarouselGroup = new THREE.Group();
    slotCarouselGroup.visible = false;
    scene.add(slotCarouselGroup);

    const slotRailMat = trackMat(new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    const slotRailTop = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(SLOT_RADIUS, 0.018, 8, 64)), slotRailMat);
    slotRailTop.rotation.x = Math.PI / 2;
    slotRailTop.position.y = 0.78;
    const slotRailBot = slotRailTop.clone();
    slotRailBot.position.y = -0.78;
    slotCarouselGroup.add(slotRailTop, slotRailBot);

    const cardGeo = trackGeo(new THREE.PlaneGeometry(0.92, 1.38));
    const slotCards = Array.from({ length: SLOT_CARD_COUNT }, (_, idx) => {
      const texIdx = idx === 0 ? 0 : 1 + ((idx - 1) % 4);
      const cMat = trackMat(new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTex: { value: holoCardTexList[texIdx] },
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uHighlight: { value: 0 },
          uWinner: { value: idx === 0 ? 1.0 : 0.0 }
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D uTex;
          uniform float uTime;
          uniform float uOpacity;
          uniform float uHighlight;
          uniform float uWinner;
          varying vec2 vUv;
          void main() {
            vec4 tex = texture2D(uTex, vUv);
            float scan = 0.88 + 0.12 * sin(vUv.y * 95.0 - uTime * 18.0);
            float sweep = smoothstep(0.18, 0.0, abs(fract(vUv.x * 0.7 + vUv.y * 0.5 - uTime * 1.1) - 0.5));
            vec3 foil = mix(vec3(0.45, 0.92, 1.0), vec3(1.5, 1.18, 0.48), uWinner * 0.85 + 0.15 * sin(uTime * 6.0));
            vec3 col = tex.rgb * scan + foil * sweep * 0.55;
            col = mix(col, vec3(2.2, 1.95, 1.25), uHighlight);
            float alpha = clamp(uOpacity * (0.72 + tex.a * 0.28), 0.0, 1.0);
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(col, alpha);
          }
        `
      }));
      const mesh = new THREE.Mesh(cardGeo, cMat);
      slotCarouselGroup.add(mesh);
      return { mesh, mat: cMat, baseAngle: (idx / SLOT_CARD_COUNT) * Math.PI * 2 };
    });

    const burstFlareMat = trackMat(new THREE.SpriteMaterial({
      map: sparkTex,
      color: 0xfff0b8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    const burstFlare = new THREE.Sprite(burstFlareMat);
    burstFlare.visible = false;
    scene.add(burstFlare);

    const createKickFireMat = (isGhost: boolean) =>
      trackMat(new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uGhost: { value: isGhost ? 1.0 : 0.0 }
        },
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
          uniform float uGhost;
          varying vec2 vUv;
          void main() {
            float n = fbm(vec2(vUv.x * 6.5 - uTime * 9.0, vUv.y * 3.8 + uTime * 2.5));
            float tail = pow(max(0.0, 1.0 - vUv.x), 0.65) * smoothstep(0.0, 0.06, vUv.x);
            float rad = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
            float flame = smoothstep(0.14, 0.65, n * (0.65 + rad * 0.65));

            vec3 heroOuter = vec3(1.15, 0.16, 0.04);
            vec3 heroMid = vec3(1.55, 0.72, 0.08);
            vec3 ghostOuter = vec3(0.08, 0.68, 1.25);
            vec3 ghostMid = vec3(0.62, 0.95, 1.55);
            vec3 hotCore = vec3(1.9, 1.75, 1.25);

            vec3 outerC = mix(heroOuter, ghostOuter, uGhost);
            vec3 midC = mix(heroMid, ghostMid, uGhost);
            vec3 col = mix(outerC, midC, flame);
            col = mix(col, hotCore, smoothstep(0.55, 0.88, flame * (1.0 - vUv.x * 0.5)));

            float alpha = flame * tail * rad * uOpacity;
            if (alpha < 0.01) discard;
            gl_FragColor = vec4(col, alpha);
          }
        `
      }));

    const kickArcGeo = trackGeo(createKickFlameArcGeo(0.62, 1.76, Math.PI * 1.52, 42));
    const kickArcGeoInner = trackGeo(createKickFlameArcGeo(0.84, 1.38, Math.PI * 1.15, 32));

    const heroKickFlameMat = createKickFireMat(false);
    const heroKickFlame = new THREE.Mesh(kickArcGeo, heroKickFlameMat);
    const heroKickFlameIn = new THREE.Mesh(kickArcGeoInner, heroKickFlameMat);
    heroKickFlameIn.rotation.x = 0.28;
    const heroKickVfx = new THREE.Group();
    heroKickVfx.visible = false;
    heroKickVfx.add(heroKickFlame, heroKickFlameIn);
    scene.add(heroKickVfx);

    const ghostKickFlameMat = createKickFireMat(true);
    const ghostKickFlame = new THREE.Mesh(kickArcGeo, ghostKickFlameMat);
    const ghostKickFlameIn = new THREE.Mesh(kickArcGeoInner, ghostKickFlameMat);
    ghostKickFlameIn.rotation.x = -0.25;
    const ghostKickVfx = new THREE.Group();
    ghostKickVfx.visible = false;
    ghostKickVfx.add(ghostKickFlame, ghostKickFlameIn);
    scene.add(ghostKickVfx);

    // Pooled velocity-aligned spark particles (shared by Force Punch & Jackpot)
    const MAX_KICK_SPARKS = 84;
    const streakGeo = trackGeo(new THREE.PlaneGeometry(1, 0.14));
    const _sparkDir = new THREE.Vector3();
    const _xAxis = new THREE.Vector3(1, 0, 0);
    const kickSparkPool = Array.from({ length: MAX_KICK_SPARKS }, () => {
      const m = trackMat(new THREE.MeshBasicMaterial({
        map: sparkStreakTex,
        color: 0xffaa33,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false
      }));
      const mesh = new THREE.Mesh(streakGeo, m);
      mesh.visible = false;
      scene.add(mesh);
      return {
        mesh, mat: m, active: false, age: 0, life: 0.45,
        x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, grav: 10,
        clampOrigin: null as THREE.Vector3 | null,
        maxRadius: 999
      };
    });
    let kickSparkCursor = 0;
    const spawnKickSpark = (
      x: number, y: number, z: number,
      vx: number, vy: number, vz: number,
      colorHex: number, life = 0.42, grav = 9.0,
      clampOrigin: THREE.Vector3 | null = null,
      maxRadius = 999
    ) => {
      const s = kickSparkPool[kickSparkCursor];
      kickSparkCursor = (kickSparkCursor + 1) % MAX_KICK_SPARKS;
      s.active = true;
      s.age = 0;
      s.life = life;
      s.x = x; s.y = y; s.z = z;
      s.vx = vx; s.vy = vy; s.vz = vz;
      s.grav = grav;
      s.clampOrigin = clampOrigin ? clampOrigin.clone() : null;
      s.maxRadius = maxRadius;
      s.mat.color.setHex(colorHex);
      s.mat.opacity = 1.0;
      s.mesh.visible = true;
    };

    // ========================================================================
    // FLYING CONTROLS, STATE MACHINES & HELPERS
    // ========================================================================
    const keys = { w: false, a: false, s: false, d: false, q: false, c: false, shift: false };
    let isDragging = false;
    const prev = { x: 0, y: 0 };
    const targetRot = { x: 0.12, y: 1.04 };
    const currentRot = { x: 0.12, y: 1.04 };
    let targetZoom = 6.2;
    let currentZoom = 6.2;
    const camFollow = new THREE.Vector3(0, DEFAULT_FLY_Y + 0.85, 0);
    const _orbitPos = new THREE.Vector3();
    const _dummy = new THREE.Object3D();
    const _dummy2 = new THREE.Object3D();
    const _palmWorldPos = new THREE.Vector3();
    const _tmpV1 = new THREE.Vector3();
    const _tmpV2 = new THREE.Vector3();
    const _tmpV3 = new THREE.Vector3();
    const _tmpQuat = new THREE.Quaternion();
    const _upAxis = new THREE.Vector3(0, 1, 0);
    const _zAxis = new THREE.Vector3(0, 0, 1);

    let velX = 0; let velY = 0; let velZ = 0; let moveSpeed = 0;
    let flyY = DEFAULT_FLY_Y;
    let preAttackFlyY = DEFAULT_FLY_Y;
    let reclineBlend = 1.0;
    let turnBank = 0;
    let sprintFov = 0;

    type CombatMode = 'idle' | 'strike' | 'fourthwall' | 'realitybend' | 'jackpot';
    type FourthWallStage = 'forming' | 'ready' | 'tense' | 'launch' | 'swarm' | 'finisher' | 'return';

    let combatState: CombatMode = 'idle';
    let attackTimer = 0;
    let trauma = 0;
    let fovPunch = 0;
    let simTime = 0;
    let particleFreeze = 1.0;
    let desatValue = 0.0;
    let lastPhaseReported = '';

    // Fourth Wall state variables
    let fwStage: FourthWallStage = 'forming';
    let fwStageTimer = 0;
    const fwWallAnchorPos = new THREE.Vector3();
    let fwWallAnchorYaw = 0;
    const fwTarget = new THREE.Vector3(0, 1.4, ENEMY_HOME_Z);
    let fwTargetEnemy: THREE.Group | null = null;
    const fwAxisFwd = new THREE.Vector3(0, 0, 1);
    const fwAxisRight = new THREE.Vector3(1, 0, 0);
    const fwAxisUp = new THREE.Vector3(0, 1, 0);
    let fwFinisherBursted = false;

    // Force Punch state variables
    let fpHasTarget = false;
    let fpTargetEnemy: THREE.Group | null = null;
    const fpStartPos = new THREE.Vector3();
    const fpDashEndPos = new THREE.Vector3();
    const fpPunchDir = new THREE.Vector3(0, 0, 1);
    const fpContactPos = new THREE.Vector3();
    const fpEnemyStartPos = new THREE.Vector3();
    let fpContactFired = false;
    const FP_LETTER_COUNT = 52;

    // Other attack flags
    let rbSlamFired = false;
    let jpBurstFired = false;
    let jpKickHit1 = false;
    let jpKickHit2 = false;
    let jpLandFired = false;
    const jpAnchorPos = new THREE.Vector3();
    let jpAnchorYaw = 0;

    // Enemy knockback recovery
    let enemyRecoilTimer = 0;

    const pushPhase = (txt: string) => {
      if (lastPhaseReported !== txt) {
        lastPhaseReported = txt;
        setPhaseLabel(txt);
      }
    };

    const getNearestEnemy = (maxDist = Infinity) => {
      let best: THREE.Group | null = null;
      let bestDist = maxDist;
      for (const e of enemies) {
        if (!e.visible) continue;
        const d = Math.hypot(e.position.x - kavya.position.x, e.position.z - kavya.position.z);
        if (d <= bestDist) {
          bestDist = d;
          best = e;
        }
      }
      return { enemy: best, dist: bestDist };
    };

    const cleanupVfx = () => {
      pagesInstMesh.visible = false;
      pageTrailsInstMesh.visible = false;
      tornInstMesh.visible = false;
      lettersInstMesh.visible = false;
      inkGauntletGroup.visible = false;
      punchBrushGroup.visible = false;
      fpRing1.visible = false;
      fpRing2.visible = false;
      slotCarouselGroup.visible = false;
      burstFlare.visible = false;
      ghostRig.root.visible = false;
      ghostMat.uniforms.uOpacity.value = 0;
      ghostMat.uniforms.uHeat.value = 0;
      heroKickVfx.visible = false;
      ghostKickVfx.visible = false;
      heroKickFlameMat.uniforms.uOpacity.value = 0;
      ghostKickFlameMat.uniforms.uOpacity.value = 0;
      curlUniforms.uCurlProgress.value = 0;
      particleFreeze = 1.0;
      desatValue = 0.0;
      setWallReady(false);
      voidTextLayers.forEach((l) => { (l.mesh.material as THREE.MeshBasicMaterial).opacity = 0; });
    };

    // Helper to compute local wall slot in world space
    const getWallSlotWorldPos = (slot: typeof pageSlots[number], out: THREE.Vector3) => {
      const sy = Math.sin(fwWallAnchorYaw);
      const cy = Math.cos(fwWallAnchorYaw);
      out.set(
        fwWallAnchorPos.x + slot.lx * cy + slot.lz * sy,
        fwWallAnchorPos.y + slot.ly,
        fwWallAnchorPos.z - slot.lx * sy + slot.lz * cy
      );
      return out;
    };

    // Helper to evaluate curved spiral flight path for a page in Launch phase
    const evalSpiralFlightPos = (
      slot: typeof pageSlots[number],
      u: number,
      out: THREE.Vector3
    ) => {
      const swarmR = 2.75;
      const sx = Math.cos(slot.orbitPhase) * swarmR;
      const sy = Math.sin(slot.orbitPhase) * Math.sin(slot.orbitIncl) * swarmR;
      const sz = Math.sin(slot.orbitPhase) * Math.cos(slot.orbitIncl) * swarmR;
      const endX = fwTarget.x + sx * Math.cos(slot.orbitYaw) - sz * Math.sin(slot.orbitYaw);
      const endY = fwTarget.y + sy;
      const endZ = fwTarget.z + sx * Math.sin(slot.orbitYaw) + sz * Math.cos(slot.orbitYaw);

      const bx = THREE.MathUtils.lerp(slot.startPos.x, endX, u);
      const by = THREE.MathUtils.lerp(slot.startPos.y, endY, u);
      const bz = THREE.MathUtils.lerp(slot.startPos.z, endZ, u);

      // Curved 3-stream helical deviation so pages NEVER fly in straight lines
      const arcEnv = Math.sin(u * Math.PI);
      const radius = arcEnv * (2.35 + slot.streamIdx * 0.42);
      const ang = slot.streamIdx * ((Math.PI * 2) / 3) + u * Math.PI * 2.4 + slot.centerOrder * 0.8;
      const cr = Math.cos(ang) * radius;
      const cu = Math.sin(ang) * radius;

      out.set(
        bx + fwAxisRight.x * cr + fwAxisUp.x * cu,
        Math.max(0.28, by + fwAxisRight.y * cr + fwAxisUp.y * cu),
        bz + fwAxisRight.z * cr + fwAxisUp.z * cu
      );
      return out;
    };

    // Helper to evaluate spherical swarm orbit position
    const evalSwarmPos = (
      slot: typeof pageSlots[number],
      angleOffset: number,
      radius: number,
      out: THREE.Vector3
    ) => {
      const ph = slot.orbitPhase + angleOffset;
      const lx = Math.cos(ph) * radius;
      const ly = Math.sin(ph) * Math.sin(slot.orbitIncl) * radius;
      const lz = Math.sin(ph) * Math.cos(slot.orbitIncl) * radius;
      const cy = Math.cos(slot.orbitYaw);
      const sy = Math.sin(slot.orbitYaw);
      out.set(
        fwTarget.x + lx * cy - lz * sy,
        Math.max(0.25, fwTarget.y + ly),
        fwTarget.z + lx * sy + lz * cy
      );
      return out;
    };

    const launchFourthWallAttack = () => {
      fwStage = 'tense';
      fwStageTimer = 0;
      fwFinisherBursted = false;
      setWallReady(false);

      // Target nearest enemy; if none, a point 20 units in front of Kavya
      const { enemy } = getNearestEnemy();
      if (enemy) {
        fwTargetEnemy = enemy;
        fwTarget.set(enemy.position.x, enemy.position.y + 1.25, enemy.position.z);
      } else {
        fwTargetEnemy = null;
        fwTarget.set(
          kavya.position.x + Math.sin(kavya.rotation.y) * 20,
          kavya.position.y + 1.4,
          kavya.position.z + Math.cos(kavya.rotation.y) * 20
        );
      }

      // Compute orthonormal flight basis from wall center to target
      const wallCenter = new THREE.Vector3(
        fwWallAnchorPos.x + Math.sin(fwWallAnchorYaw) * 2.6,
        fwWallAnchorPos.y + 2.35,
        fwWallAnchorPos.z + Math.cos(fwWallAnchorYaw) * 2.6
      );
      fwAxisFwd.subVectors(fwTarget, wallCenter);
      if (fwAxisFwd.lengthSq() < 0.001) fwAxisFwd.set(0, 0, 1);
      fwAxisFwd.normalize();
      fwAxisRight.crossVectors(fwAxisFwd, _upAxis);
      if (fwAxisRight.lengthSq() < 0.001) fwAxisRight.set(1, 0, 0);
      fwAxisRight.normalize();
      fwAxisUp.crossVectors(fwAxisRight, fwAxisFwd).normalize();

      // Snapshot every page's exact current world transform so Tense tilts seamlessly
      for (let i = 0; i < PAGE_COUNT; i++) {
        const ps = pageSlots[i];
        getWallSlotWorldPos(ps, ps.startPos);
        _dummy.rotation.set(ps.rotX, ps.rotY + fwWallAnchorYaw, ps.rotZ);
        ps.startQuat.copy(_dummy.quaternion);
      }

      setCombatLabel('Fourth Wall · Launch!');
      pushPhase('Tense (0.4s) · Pages Aim Edges at Target');
    };

    const triggerAttack = (type: 'strike' | 'fourthwall' | 'realitybend' | 'jackpot', forceRestart = false) => {
      // Pressing E again while Fourth Wall is formed launches the page attack!
      if (type === 'fourthwall' && !forceRestart && combatState === 'fourthwall') {
        if (fwStage === 'ready' || (fwStage === 'forming' && fwStageTimer > 0.35)) {
          launchFourthWallAttack();
          return;
        }
        return; // Already mid-attack
      }

      cleanupVfx();
      combatState = type;
      attackTimer = 0;
      rbSlamFired = false;
      jpBurstFired = false;
      jpKickHit1 = false;
      jpKickHit2 = false;
      jpLandFired = false;

      if (type === 'strike') {
        // FORCE PUNCH — CLOSE-RANGE MELEE HIT
        fpContactFired = false;
        fpStartPos.copy(kavya.position);
        const { enemy, dist } = getNearestEnemy(8.0);
        if (enemy && dist <= 8.0) {
          fpHasTarget = true;
          fpTargetEnemy = enemy;
          fpPunchDir.set(enemy.position.x - kavya.position.x, 0, enemy.position.z - kavya.position.z);
          if (fpPunchDir.lengthSq() < 0.0001) fpPunchDir.set(0, 0, 1);
          fpPunchDir.normalize();
          kavya.rotation.y = Math.atan2(fpPunchDir.x, fpPunchDir.z);
          // Stop exactly 2 units away from the enemy!
          const dashDist = Math.max(0, dist - 2.0);
          fpDashEndPos.set(
            kavya.position.x + fpPunchDir.x * dashDist,
            Math.max(0.08, enemy.position.y),
            kavya.position.z + fpPunchDir.z * dashDist
          );
          fpEnemyStartPos.copy(enemy.position);
        } else {
          fpHasTarget = false;
          fpTargetEnemy = null;
          fpPunchDir.set(Math.sin(kavya.rotation.y), 0, Math.cos(kavya.rotation.y)).normalize();
          fpDashEndPos.copy(kavya.position);
        }
        velX = 0; velY = 0; velZ = 0; moveSpeed = 0;
        setCombatLabel('Force Punch');
        pushPhase(fpHasTarget ? '0.1s Dash -> Close-Range Melee Hit!' : 'Close-Range Air Punch');
      } else if (type === 'fourthwall') {
        preAttackFlyY = flyY;
        const { enemy } = getNearestEnemy();
        if (enemy) {
          kavya.rotation.y = Math.atan2(enemy.position.x - kavya.position.x, enemy.position.z - kavya.position.z);
        }
        velX = 0; velY = 0; velZ = 0; moveSpeed = 0;
        fwWallAnchorPos.set(kavya.position.x, 0.0, kavya.position.z);
        fwWallAnchorYaw = kavya.rotation.y;
        fwStage = 'forming';
        fwStageTimer = 0;
        setWallReady(false);
        setCombatLabel('Fourth Wall');
        pushPhase('Forming Wall · Press [E] Again to Launch');
      } else if (type === 'realitybend') {
        preAttackFlyY = flyY;
        kavya.position.set(0, 0.35, 0);
        kavya.rotation.y = 0;
        velX = 0; velY = 0; velZ = 0; moveSpeed = 0;
        flyY = 0.35;
        setCombatLabel('Reality Bend (6s)');
        pushPhase('0.0–1.1s · Desaturate & Freeze');
      } else {
        preAttackFlyY = flyY;
        jpAnchorPos.set(kavya.position.x, 0.04, kavya.position.z);
        jpAnchorYaw = kavya.rotation.y;
        kavya.position.copy(jpAnchorPos);
        velX = 0; velY = 0; velZ = 0; moveSpeed = 0;
        flyY = 0.04;
        setCombatLabel('Wild Card · Jackpot (6s)');
        pushPhase('0.0–1.6s · Holographic Cards Spin Like a Slot');
      }
    };

    triggerAttackRef.current = (t) => triggerAttack(t, false);
    resetCamRef.current = () => {
      targetRot.x = 0.12;
      targetRot.y = 1.04;
      targetZoom = 6.2;
    };

    const onDown = (e: PointerEvent) => { isDragging = true; prev.x = e.clientX; prev.y = e.clientY; };
    const onMove = (e: PointerEvent) => {
      if (!isDragging) return;
      targetRot.y -= (e.clientX - prev.x) * 0.0072;
      targetRot.x = THREE.MathUtils.clamp(targetRot.x + (e.clientY - prev.y) * 0.0058, -0.35, 1.25);
      prev.x = e.clientX;
      prev.y = e.clientY;
    };
    const onUp = () => { isDragging = false; };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetZoom = THREE.MathUtils.clamp(targetZoom + e.deltaY * 0.005, 2.4, 18.0);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (k in keys) keys[k as keyof typeof keys] = true;
      if (e.code === 'Space') { e.preventDefault(); triggerAttack('strike'); }
      if (k === 'e') triggerAttack('fourthwall', false);
      if (k === 'r') triggerAttack('fourthwall', true);
      if (k === 'f') triggerAttack('realitybend');
      if (k === 'g') triggerAttack('jackpot');
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k in keys) keys[k as keyof typeof keys] = false;
    };
    const onBlur = () => { keys.w = keys.a = keys.s = keys.d = keys.q = keys.c = keys.shift = false; };
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const pr = Math.min(window.devicePixelRatio || 1, 2);
      const nw = Math.max(1, Math.floor(w * pr));
      const nh = Math.max(1, Math.floor(h * pr));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      sceneRT.setSize(nw, nh);
      postMat.uniforms.uTexel.value.set(1 / nw, 1 / nh);
    };

    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('resize', onResize);

    // ========================================================================
    // MAIN ANIMATION LOOP
    // ========================================================================
    const clock = new THREE.Clock();
    let frameId = 0;

    const easeOutCubic = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
    const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      simTime += dt;

      wireMaterials.forEach((m) => { (m as THREE.MeshStandardMaterial).wireframe = wireRef.current; });

      trauma = Math.max(0, trauma - dt * 1.9);
      fovPunch = THREE.MathUtils.lerp(fovPunch, 0, Math.min(1, dt * 8.0));
      heroFxLight.intensity = THREE.MathUtils.lerp(heroFxLight.intensity, 0.55, Math.min(1, dt * 5.0));
      faceMat.emissiveIntensity = THREE.MathUtils.lerp(faceMat.emissiveIntensity, 0.0, Math.min(1, dt * 5.5));
      pageShaderMat.uniforms.uTime.value = simTime;
      inkGauntletMat.uniforms.uTime.value = simTime;
      brushStrokeMat.uniforms.uTime.value = simTime;
      ghostMat.uniforms.uTime.value = simTime;
      heroKickFlameMat.uniforms.uTime.value = simTime;
      ghostKickFlameMat.uniforms.uTime.value = simTime;
      slotCards.forEach((sc) => { sc.mat.uniforms.uTime.value = simTime; });

      // Ambient drifting golden motes
      const mp = moteGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < MOTE_COUNT; i++) {
        let my = mp.getY(i) - moteSpeeds[i] * dt * particleFreeze;
        if (my < 0.1) my = 15.0;
        mp.setY(i, my);
        mp.setX(i, mp.getX(i) + Math.sin(simTime * 0.8 + i) * 0.18 * dt * particleFreeze);
      }
      mp.needsUpdate = true;

      mistSprites.forEach((m) => {
        m.sp.position.x = m.bx + Math.sin(simTime * 0.25 + m.ph) * 0.8 * particleFreeze;
      });

      const curlVis = THREE.MathUtils.clamp(curlUniforms.uCurlProgress.value * 1.4, 0, 1);
      voidTextLayers.forEach((l, idx) => {
        const mat = l.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = curlVis * (idx === 0 ? 0.92 : 0.45);
        voidTextTex.offset.x += dt * 0.015 * (idx === 0 ? 1 : 0);
        l.mesh.position.z = 20 + Math.sin(simTime * 0.35 + idx) * 1.4;
      });

      // Enemy gentle recovery from recoil when idle
      if (enemyRecoilTimer > 0) {
        enemyRecoilTimer = Math.max(0, enemyRecoilTimer - dt);
        enemyGroup.rotation.x = Math.sin(enemyRecoilTimer * 24) * enemyRecoilTimer * 0.45;
      } else {
        enemyGroup.rotation.x = THREE.MathUtils.lerp(enemyGroup.rotation.x, 0, Math.min(1, dt * 8));
      }

      const lKnee = leftLeg.userData.knee as THREE.Group;
      const rKnee = rightLeg.userData.knee as THREE.Group;
      const lAnkle = leftLeg.userData.ankle as THREE.Group;
      const rAnkle = rightLeg.userData.ankle as THREE.Group;
      const lElbow = leftArm.userData.elbow as THREE.Group;
      const rElbow = rightArm.userData.elbow as THREE.Group;
      const lWrist = leftArm.userData.wrist as THREE.Group;
      const rWrist = rightArm.userData.wrist as THREE.Group;

      let desiredCamPos: THREE.Vector3 | null = null;
      let desiredCamLook: THREE.Vector3 | null = null;
      const poseRate = Math.min(1, dt * 16.0);

      // ======================================================================
      // STATE MACHINE
      // ======================================================================
      if (combatState === 'idle') {
        particleFreeze = THREE.MathUtils.lerp(particleFreeze, 1.0, Math.min(1, dt * 6));
        desatValue = THREE.MathUtils.lerp(desatValue, 0.0, Math.min(1, dt * 6));
        curlUniforms.uCurlProgress.value = THREE.MathUtils.lerp(curlUniforms.uCurlProgress.value, 0, Math.min(1, dt * 6));

        let mx = 0; let mz = 0; let my = 0;
        if (keys.w) mz -= 1; if (keys.s) mz += 1;
        if (keys.a) mx -= 1; if (keys.d) mx += 1;
        if (keys.q) my += 1; if (keys.c) my -= 1;
        const hasInput = mx !== 0 || mz !== 0 || my !== 0;
        const maxSpd = keys.shift ? 11.2 : 6.6;

        let tvx = 0; let tvz = 0;
        if (mx !== 0 || mz !== 0) {
          const len = Math.hypot(mx, mz);
          mx /= len; mz /= len;
          const sy = Math.sin(currentRot.y);
          const cy = Math.cos(currentRot.y);
          tvx = (mx * cy + mz * sy) * maxSpd;
          tvz = (-mx * sy + mz * cy) * maxSpd;
        }
        const tvy = my * (keys.shift ? 6.5 : 4.2);

        const blend = Math.min(1, (hasInput ? 18 : 12) * dt);
        velX = THREE.MathUtils.lerp(velX, tvx, blend);
        velZ = THREE.MathUtils.lerp(velZ, tvz, blend);
        velY = THREE.MathUtils.lerp(velY, tvy, blend);
        moveSpeed = Math.hypot(velX, velZ);

        kavya.position.x = THREE.MathUtils.clamp(kavya.position.x + velX * dt, -7.2, 7.2);
        kavya.position.z = THREE.MathUtils.clamp(kavya.position.z + velZ * dt, -11.5, 16.0);
        flyY = THREE.MathUtils.clamp(flyY + velY * dt, 0.0, 10.0);

        const hoverBob = Math.sin(simTime * 1.9) * (hasInput ? 0.04 : 0.08);
        kavya.position.y = THREE.MathUtils.lerp(kavya.position.y, flyY + hoverBob, Math.min(1, dt * 8.5));

        const isFlying = moveSpeed > 0.45;
        reclineBlend = THREE.MathUtils.lerp(reclineBlend, isFlying ? 0.0 : 1.0, Math.min(1, dt * (isFlying ? 11.0 : 6.5)));

        let tBank = 0;
        if (isFlying) {
          const ty = Math.atan2(velX, velZ);
          let diff = ty - kavya.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          kavya.rotation.y += diff * Math.min(1, dt * 12.0);
          tBank = THREE.MathUtils.clamp(-diff * 0.45 * Math.min(1, moveSpeed / 6.0), -0.5, 0.5);
        }
        turnBank = THREE.MathUtils.lerp(turnBank, tBank, Math.min(1, dt * 10));
        const sprintBlend = THREE.MathUtils.clamp((moveSpeed - 5.5) / 5.0, 0, 1);
        sprintFov = THREE.MathUtils.lerp(sprintFov, sprintBlend * 6.0, Math.min(1, dt * 8));

        const idleRate = Math.min(1, dt * 11.0);
        const flyPitch = 0.42 + sprintBlend * 0.48;
        const hoverPitch = -0.06 + Math.sin(simTime * 1.45) * 0.03;

        // Smoothly reset ALL bone axes so post-attack poses never get stuck or snap
        posePivot.rotation.x = THREE.MathUtils.lerp(posePivot.rotation.x, THREE.MathUtils.lerp(flyPitch, hoverPitch, reclineBlend), idleRate);
        posePivot.rotation.y = THREE.MathUtils.lerp(posePivot.rotation.y, 0, idleRate);
        posePivot.rotation.z = THREE.MathUtils.lerp(posePivot.rotation.z, THREE.MathUtils.lerp(turnBank * 0.55, Math.sin(simTime * 1.15) * 0.025, reclineBlend), idleRate);

        torso.position.y = -0.08;
        torso.rotation.x = THREE.MathUtils.lerp(torso.rotation.x, 0, idleRate);
        torso.rotation.y = THREE.MathUtils.lerp(torso.rotation.y, 0, idleRate);
        torso.rotation.z = THREE.MathUtils.lerp(torso.rotation.z, 0, idleRate);

        upperTorso.rotation.x = THREE.MathUtils.lerp(upperTorso.rotation.x, 0, idleRate);
        upperTorso.rotation.y = THREE.MathUtils.lerp(upperTorso.rotation.y, THREE.MathUtils.lerp(0, Math.sin(simTime * 0.9) * 0.04, reclineBlend), idleRate);
        upperTorso.rotation.z = THREE.MathUtils.lerp(upperTorso.rotation.z, 0, idleRate);

        head.position.y = THREE.MathUtils.lerp(head.position.y, 1.05, idleRate);
        head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, THREE.MathUtils.lerp(-flyPitch * 0.65, 0.04 + Math.sin(simTime * 1.45) * 0.025, reclineBlend), idleRate);
        head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, THREE.MathUtils.lerp(0, Math.sin(simTime * 0.7) * 0.08, reclineBlend), idleRate);
        head.rotation.z = THREE.MathUtils.lerp(head.rotation.z, 0, idleRate);

        leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, THREE.MathUtils.lerp(0.68 + sprintBlend * 0.35, 0.12 + Math.sin(simTime * 1.6) * 0.04, reclineBlend), idleRate);
        leftArm.rotation.y = THREE.MathUtils.lerp(leftArm.rotation.y, THREE.MathUtils.lerp(0.10, 0.08, reclineBlend), idleRate);
        leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, THREE.MathUtils.lerp(-0.32, -0.26, reclineBlend), idleRate);

        rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, THREE.MathUtils.lerp(0.62 + sprintBlend * 0.35, 0.08 - Math.sin(simTime * 1.6) * 0.04, reclineBlend), idleRate);
        rightArm.rotation.y = THREE.MathUtils.lerp(rightArm.rotation.y, THREE.MathUtils.lerp(-0.10, -0.08, reclineBlend), idleRate);
        rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, THREE.MathUtils.lerp(0.32, 0.26, reclineBlend), idleRate);

        lElbow.rotation.x = THREE.MathUtils.lerp(lElbow.rotation.x, THREE.MathUtils.lerp(-0.35, -0.44, reclineBlend), idleRate);
        rElbow.rotation.x = THREE.MathUtils.lerp(rElbow.rotation.x, THREE.MathUtils.lerp(-0.35, -0.38, reclineBlend), idleRate);
        lWrist.userData.setCurl(0.18);
        rWrist.userData.setCurl(0.18);

        const legSway = Math.sin(simTime * 1.65) * 0.045;
        leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, THREE.MathUtils.lerp(0.16 + legSway, 0.08 + legSway * 0.6, reclineBlend), idleRate);
        leftLeg.rotation.y = THREE.MathUtils.lerp(leftLeg.rotation.y, 0, idleRate);
        leftLeg.rotation.z = THREE.MathUtils.lerp(leftLeg.rotation.z, THREE.MathUtils.lerp(0, -0.05, reclineBlend), idleRate);
        lKnee.rotation.x = THREE.MathUtils.lerp(lKnee.rotation.x, THREE.MathUtils.lerp(0.24, 0.26, reclineBlend), idleRate);
        lAnkle.rotation.x = THREE.MathUtils.lerp(lAnkle.rotation.x, THREE.MathUtils.lerp(0.38, 0.18, reclineBlend), idleRate);

        rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, THREE.MathUtils.lerp(-0.22 - legSway, -0.24 - legSway * 0.6, reclineBlend), idleRate);
        rightLeg.rotation.y = THREE.MathUtils.lerp(rightLeg.rotation.y, 0, idleRate);
        rightLeg.rotation.z = THREE.MathUtils.lerp(rightLeg.rotation.z, THREE.MathUtils.lerp(0, 0.05, reclineBlend), idleRate);
        rKnee.rotation.x = THREE.MathUtils.lerp(rKnee.rotation.x, THREE.MathUtils.lerp(0.65, 0.56, reclineBlend), idleRate);
        rAnkle.rotation.x = THREE.MathUtils.lerp(rAnkle.rotation.x, THREE.MathUtils.lerp(0.35, 0.16, reclineBlend), idleRate);

        coatTailL.rotation.x = THREE.MathUtils.lerp(coatTailL.rotation.x, THREE.MathUtils.lerp(0.62 + sprintBlend * 0.45, 0.18 + Math.sin(simTime * 1.9) * 0.04, reclineBlend), idleRate);
        coatTailR.rotation.x = THREE.MathUtils.lerp(coatTailR.rotation.x, THREE.MathUtils.lerp(0.62 + sprintBlend * 0.45, 0.18 - Math.sin(simTime * 1.9) * 0.04, reclineBlend), idleRate);
        coatTailBack.rotation.x = THREE.MathUtils.lerp(coatTailBack.rotation.x, THREE.MathUtils.lerp(0.75 + sprintBlend * 0.5, 0.22 + Math.sin(simTime * 1.7) * 0.05, reclineBlend), idleRate);

        // Enemy hovers/breathes gently
        enemyGroup.position.y = ENEMY_HOME_Y + Math.sin(simTime * 2.1) * 0.08;
      } else if (combatState === 'strike') {
        // ====================================================================
        // FORCE PUNCH: CLOSE-RANGE MELEE HIT (NO FAR-FLYING FIST / RIBBONS)
        // ====================================================================
        attackTimer += dt;
        const dashDur = fpHasTarget ? 0.10 : 0.0;
        const windupDur = 0.06;
        const punchDur = 0.08;
        const contactTime = dashDur + windupDur + punchDur;
        const freezeDur = 0.10;
        const postFreezeEnd = contactTime + freezeDur + 0.50; // All letters vanish within 0.5s!

        reclineBlend = 0;
        head.position.y = 1.05;
        faceMat.emissiveIntensity = 1.85;
        rWrist.userData.setCurl(1.0); // Tight clenched fist inside gauntlet
        lWrist.userData.setCurl(0.85);

        // Gauntlet stays attached to right hand (~3x fist size)
        inkGauntletGroup.visible = true;
        const gauntFadeIn = easeOutCubic(Math.min(1, attackTimer / 0.10));
        const gauntFadeOut = attackTimer > contactTime + freezeDur + 0.25
          ? Math.max(0, 1 - (attackTimer - (contactTime + freezeDur + 0.25)) / 0.25)
          : 1.0;
        const gauntVis = gauntFadeIn * gauntFadeOut;
        inkGauntletGroup.scale.setScalar(0.55 + 0.45 * gauntVis);
        inkGauntletMat.uniforms.uOpacity.value = gauntVis;
        inkGauntletMat.uniforms.uFlash.value = (attackTimer >= contactTime && attackTimer < contactTime + freezeDur + 0.12) ? 1.0 : 0.2;
        gauntletGoldEdgeMat.opacity = gauntVis * 0.92;

        if (attackTimer < dashDur) {
          // 0.1s rapid dash to 2 units in front of enemy
          const du = easeOutCubic(attackTimer / dashDur);
          kavya.position.lerpVectors(fpStartPos, fpDashEndPos, du);
          flyY = kavya.position.y;
          posePivot.rotation.set(0.32, 0, 0);
          torso.rotation.set(0.18, -0.52 * du, 0);
          rightArm.rotation.set(0.45, -0.2, 0.28);
          rElbow.rotation.x = -1.45;
          leftArm.rotation.set(-0.65, 0.2, -0.25);
          lElbow.rotation.x = -0.8;
          leftLeg.rotation.set(-0.45, 0, 0);
          lKnee.rotation.x = 0.65;
          rightLeg.rotation.set(0.55, 0, 0);
          rKnee.rotation.x = 0.45;
          pushPhase('Dashing to Target (0.1s)');
        } else if (attackTimer < contactTime) {
          // Snap windup -> punch extension
          if (fpHasTarget) {
            kavya.position.copy(fpDashEndPos);
            flyY = kavya.position.y;
          }
          const p = THREE.MathUtils.clamp((attackTimer - dashDur) / (windupDur + punchDur), 0, 1);
          const snap = p < 0.4 ? 0 : easeOutCubic((p - 0.4) / 0.6);
          posePivot.rotation.set(0.18, 0, 0);
          torso.rotation.set(0.16, THREE.MathUtils.lerp(-0.62, 0.48, snap), 0);
          upperTorso.rotation.set(0, THREE.MathUtils.lerp(-0.22, 0.25, snap), 0);
          head.rotation.set(-0.1, THREE.MathUtils.lerp(0.45, -0.35, snap), 0);
          rightArm.rotation.set(THREE.MathUtils.lerp(0.45, -1.58, snap), 0.08, 0.06);
          rElbow.rotation.x = THREE.MathUtils.lerp(-1.45, -0.04, snap);
          leftArm.rotation.set(0.45, 0.2, -0.45);
          lElbow.rotation.x = -0.95;
          leftLeg.rotation.set(-0.42, 0, -0.1);
          lKnee.rotation.x = 0.55;
          rightLeg.rotation.set(0.46, 0, 0.1);
          rKnee.rotation.x = 0.35;

          // 3 short curved brush strokes behind the fist during punch swing
          rWrist.getWorldPosition(_palmWorldPos);
          punchBrushGroup.visible = snap > 0.15;
          punchBrushGroup.position.copy(_palmWorldPos);
          punchBrushGroup.rotation.set(0, kavya.rotation.y, 0);
          brushStrokeMat.uniforms.uOpacity.value = snap * 0.95;
        } else if (attackTimer < postFreezeEnd) {
          const postContactT = attackTimer - contactTime;
          const inFreeze = postContactT < freezeDur;

          // Hold full punch extension during 0.1s freeze & short follow-through
          posePivot.rotation.set(0.18, 0, 0);
          torso.rotation.set(0.16, 0.48, 0);
          upperTorso.rotation.set(0, 0.25, 0);
          head.rotation.set(-0.1, -0.35, 0);
          rightArm.rotation.set(-1.58, 0.08, 0.06);
          rElbow.rotation.x = -0.04;

          rWrist.getWorldPosition(_palmWorldPos);

          if (!fpContactFired) {
            fpContactFired = true;
            fpContactPos.copy(_palmWorldPos);
            trauma = 1.0; // Strong camera shake
            fovPunch = 6.5;

            heroFxLight.color.setHex(0xffd06e);
            heroFxLight.position.copy(fpContactPos);
            heroFxLight.intensity = 10.5;

            // 2 small shockwave rings perpendicular to punch direction
            const ringRotY = Math.atan2(fpPunchDir.x, fpPunchDir.z);
            fpRing1.visible = true;
            fpRing1.position.copy(fpContactPos).addScaledVector(fpPunchDir, 0.18);
            fpRing1.rotation.set(0, ringRotY, 0);
            fpRing1.scale.setScalar(0.35);
            fpRing1Mat.opacity = 1.0;

            fpRing2.visible = true;
            fpRing2.position.copy(fpContactPos).addScaledVector(fpPunchDir, 0.45);
            fpRing2.rotation.set(0, ringRotY, 0);
            fpRing2.scale.setScalar(0.25);
            fpRing2Mat.opacity = 0.95;

            // Build orthonormal basis for tight 3-unit cone burst
            const coneRight = new THREE.Vector3(-fpPunchDir.z, 0, fpPunchDir.x).normalize();
            const coneUp = new THREE.Vector3(0, 1, 0);

            // Seed letters in a tight cone (max distance strictly <= 3.0 units from fist!)
            lettersInstMesh.visible = true;
            for (let i = 0; i < LETTER_COUNT; i++) {
              const ld = letterData[i];
              if (i < FP_LETTER_COUNT) {
                const ang = Math.random() * Math.PI * 2;
                const spread = Math.random() * 0.46; // Tight cone (~26 deg)
                const spd = 4.2 + Math.random() * 5.6;
                const dx = fpPunchDir.x + (coneRight.x * Math.cos(ang) + coneUp.x * Math.sin(ang)) * spread;
                const dy = fpPunchDir.y + (coneRight.y * Math.cos(ang) + coneUp.y * Math.sin(ang)) * spread;
                const dz = fpPunchDir.z + (coneRight.z * Math.cos(ang) + coneUp.z * Math.sin(ang)) * spread;
                const len = Math.hypot(dx, dy, dz) || 1;
                ld.x = fpContactPos.x;
                ld.y = fpContactPos.y;
                ld.z = fpContactPos.z;
                ld.vx = (dx / len) * spd;
                ld.vy = (dy / len) * spd;
                ld.vz = (dz / len) * spd;
                ld.maxDist = 1.2 + Math.random() * 1.75; // Strictly <= 2.95 units!
                letterMixArr[i] = i % 4 === 0 ? 0.85 : 0.0;
                letterAlphaArr[i] = 1.0;
              } else {
                letterAlphaArr[i] = 0.0;
              }
            }
            letterMixAttr.needsUpdate = true;

            // Burst spark particles in the same tight 3-unit cone!
            for (let i = 0; i < 36; i++) {
              const ang = Math.random() * Math.PI * 2;
              const spread = Math.random() * 0.48;
              const spd = 4.8 + Math.random() * 6.0;
              const dx = fpPunchDir.x + (coneRight.x * Math.cos(ang) + coneUp.x * Math.sin(ang)) * spread;
              const dy = fpPunchDir.y + (coneRight.y * Math.cos(ang) + coneUp.y * Math.sin(ang)) * spread;
              const dz = fpPunchDir.z + (coneRight.z * Math.cos(ang) + coneUp.z * Math.sin(ang)) * spread;
              const len = Math.hypot(dx, dy, dz) || 1;
              spawnKickSpark(
                fpContactPos.x, fpContactPos.y, fpContactPos.z,
                (dx / len) * spd, (dy / len) * spd, (dz / len) * spd,
                i % 3 === 0 ? 0xfff3c4 : i % 3 === 1 ? 0xffc857 : 0xe62040,
                0.38,
                1.5,
                fpContactPos,
                2.95 // Never travels more than 3 units from right fist!
              );
            }
          }

          if (inFreeze) {
            pushPhase('Contact Hitstop (0.1s)!');
            punchBrushGroup.visible = true;
            punchBrushGroup.position.copy(fpContactPos);
            brushStrokeMat.uniforms.uOpacity.value = 0.95;
          } else {
            pushPhase('Force Punch Impact · 4u Knockback');
            const burstT = postContactT - freezeDur; // 0 -> 0.50s
            const u = THREE.MathUtils.clamp(burstT / 0.50, 0, 1);

            // Fade out the 3 short brush strokes cleanly
            punchBrushGroup.visible = u < 0.45;
            punchBrushGroup.position.copy(fpContactPos);
            brushStrokeMat.uniforms.uOpacity.value = Math.max(0, (1 - u / 0.45) * 0.9);

            // Expand 2 small shockwave rings (capped under 2.8 units radius!)
            const r1 = 0.35 + easeOutCubic(Math.min(1, u * 1.6)) * 1.95;
            const r2 = 0.25 + easeOutCubic(Math.min(1, u * 1.35)) * 2.45;
            fpRing1.scale.setScalar(r1);
            fpRing1Mat.opacity = Math.max(0, 1.0 - u * 1.55);
            fpRing2.scale.setScalar(r2);
            fpRing2Mat.opacity = Math.max(0, 0.95 - u * 1.35);

            // Enemy knocked back 4 units along punch direction!
            if (fpHasTarget && fpTargetEnemy) {
              const kbU = easeOutCubic(Math.min(1, burstT / 0.32));
              fpTargetEnemy.position.x = fpEnemyStartPos.x + fpPunchDir.x * 4.0 * kbU;
              fpTargetEnemy.position.z = fpEnemyStartPos.z + fpPunchDir.z * 4.0 * kbU;
              fpTargetEnemy.rotation.x = Math.sin(kbU * Math.PI) * 0.45;
              enemyRecoilTimer = 0.35;
            }

            // Update tight-cone letters: shrink & vanish completely within 0.5s!
            for (let i = 0; i < LETTER_COUNT; i++) {
              const ld = letterData[i];
              if (i < FP_LETTER_COUNT && u < 1.0) {
                ld.x += ld.vx * dt;
                ld.y += ld.vy * dt;
                ld.z += ld.vz * dt;
                ld.vx *= Math.exp(-3.4 * dt);
                ld.vy *= Math.exp(-3.4 * dt);
                ld.vz *= Math.exp(-3.4 * dt);

                // Strictly clamp within 3.0 units of fist contact point
                const ox = ld.x - fpContactPos.x;
                const oy = ld.y - fpContactPos.y;
                const oz = ld.z - fpContactPos.z;
                const d = Math.hypot(ox, oy, oz);
                if (d > ld.maxDist) {
                  const s = ld.maxDist / d;
                  ld.x = fpContactPos.x + ox * s;
                  ld.y = fpContactPos.y + oy * s;
                  ld.z = fpContactPos.z + oz * s;
                }
                // Keep above ground (none lying on ground)
                ld.y = Math.max(0.22, ld.y);

                const shrink = Math.max(0, 1.0 - u);
                letterAlphaArr[i] = shrink * shrink;
                _dummy.position.set(ld.x, ld.y, ld.z);
                _dummy.rotation.set(ld.rx + simTime * ld.spin, ld.ry + simTime * ld.spin, ld.rz);
                _dummy.scale.setScalar(shrink * 0.92);
                _dummy.updateMatrix();
                lettersInstMesh.setMatrixAt(i, _dummy.matrix);
              } else {
                letterAlphaArr[i] = 0.0;
                _dummy.scale.setScalar(0.0001);
                _dummy.updateMatrix();
                lettersInstMesh.setMatrixAt(i, _dummy.matrix);
              }
            }
            lettersInstMesh.instanceMatrix.needsUpdate = true;
            letterAlphaAttr.needsUpdate = true;
          }
        } else {
          // Cleanly finish Force Punch
          inkGauntletGroup.visible = false;
          punchBrushGroup.visible = false;
          fpRing1.visible = false;
          fpRing2.visible = false;
          lettersInstMesh.visible = false;
          combatState = 'idle';
          setCombatLabel('Hover · Idle');
          pushPhase('Ink City · Floating Mode');
        }

        // Close side view camera during Force Punch so both fist & enemy are visible, then returns!
        if (cineCamRef.current && !isDragging && attackTimer < postFreezeEnd - 0.08) {
          const sideX = -fpPunchDir.z;
          const sideZ = fpPunchDir.x;
          const focusPos = fpHasTarget && fpTargetEnemy
            ? _tmpV1.set(
                (kavya.position.x + fpTargetEnemy.position.x) * 0.5,
                kavya.position.y + 1.15,
                (kavya.position.z + fpTargetEnemy.position.z) * 0.5
              )
            : _tmpV1.set(
                kavya.position.x + fpPunchDir.x * 1.1,
                kavya.position.y + 1.15,
                kavya.position.z + fpPunchDir.z * 1.1
              );
          desiredCamPos = new THREE.Vector3(
            focusPos.x + sideX * 4.35 - fpPunchDir.x * 0.45,
            focusPos.y + 0.35,
            focusPos.z + sideZ * 4.35 - fpPunchDir.z * 0.45
          );
          desiredCamLook = focusPos.clone();
        }
      } else if (combatState === 'fourthwall') {
        // ====================================================================
        // FOURTH WALL: TWO-STAGE PAGE-BLADE ATTACK (NO BEAM!)
        // Press E -> Form Wall | Press E Again -> Tense -> Launch -> Swarm -> Finisher -> Return
        // ====================================================================
        fwStageTimer += dt;
        reclineBlend = 0;

        // Upright hovering casting stance
        posePivot.rotation.set(THREE.MathUtils.lerp(posePivot.rotation.x, 0.06, poseRate), 0, 0);
        head.position.y = 1.05;
        head.rotation.set(0, 0, 0);
        leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0.14, poseRate);
        lKnee.rotation.x = THREE.MathUtils.lerp(lKnee.rotation.x, 0.25, poseRate);
        rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, -0.34, poseRate);
        rKnee.rotation.x = THREE.MathUtils.lerp(rKnee.rotation.x, 0.68, poseRate);
        kavya.position.y = THREE.MathUtils.lerp(kavya.position.y, 1.45 + Math.sin(simTime * 2.4) * 0.09, Math.min(1, dt * 8));
        faceMat.emissiveIntensity = 2.0;

        const castP = easeOutCubic(Math.min(1, fwStageTimer / 0.18));
        torso.rotation.set(0.10, -0.18, 0);
        rightArm.rotation.set(fwStage === 'tense' ? -1.42 : -1.58 * (fwStage === 'forming' ? castP : 1), 0.05, 0.05);
        rElbow.rotation.x = fwStage === 'tense' ? -0.38 : -0.05;
        rWrist.userData.setCurl(fwStage === 'tense' || fwStage === 'finisher' ? 0.95 : 0.0);
        leftArm.rotation.set(-0.35, 0, -0.36);
        lElbow.rotation.x = -0.45;
        coatTailL.rotation.x = 0.45;
        coatTailR.rotation.x = 0.45;
        coatTailBack.rotation.x = 0.58;

        rWrist.getWorldPosition(_palmWorldPos);
        pagesInstMesh.visible = true;

        if (fwStage === 'forming' || fwStage === 'ready') {
          // Form curved wall & breathe/flutter until user presses E again!
          const formT = fwStage === 'forming' ? fwStageTimer : 10.0;
          pageTrailsInstMesh.visible = false;
          lettersInstMesh.visible = false;
          tornInstMesh.visible = false;

          for (let i = 0; i < PAGE_COUNT; i++) {
            const ps = pageSlots[i];
            const u = easeOutCubic(Math.max(0, Math.min(1, (formT - ps.delay) / 0.55)));
            getWallSlotWorldPos(ps, _tmpV1);

            const swirlR = (1.0 - u) * 1.45;
            const swirlA = ps.spiralPhase + (1.0 - u) * 5.2;
            const px = THREE.MathUtils.lerp(_palmWorldPos.x + Math.cos(swirlA) * swirlR, _tmpV1.x, u);
            const py = THREE.MathUtils.lerp(_palmWorldPos.y + Math.sin(swirlA) * swirlR, _tmpV1.y, u);
            let pz = THREE.MathUtils.lerp(_palmWorldPos.z + (1 - u) * 0.4, _tmpV1.z, u);

            const breath = Math.sin(simTime * 3.1 + ps.dist * 0.65) * 0.045 * u;
            const flutZ = Math.sin(simTime * 6.5 + ps.flutterSeed) * 0.032 * u;
            const flutRot = Math.cos(simTime * 5.2 + ps.flutterSeed) * 0.055 * u;
            pz += (breath + flutZ) * Math.cos(fwWallAnchorYaw);

            pageBurnArr[i] = 0.0;
            pageGlowArr[i] = (1.0 - u) * 0.7 + 0.15;

            _dummy.position.set(px, py, pz);
            _dummy.rotation.set(
              ps.rotX + (1 - u) * 2.5 + flutRot,
              ps.rotY + fwWallAnchorYaw + (1 - u) * 3.5,
              ps.rotZ + flutRot * 0.5
            );
            _dummy.scale.setScalar(0.32 + u * 0.68);
            _dummy.updateMatrix();
            pagesInstMesh.setMatrixAt(i, _dummy.matrix);
          }
          pagesInstMesh.instanceMatrix.needsUpdate = true;
          pageBurnAttr.needsUpdate = true;
          pageGlowAttr.needsUpdate = true;

          heroFxLight.color.setHex(0xffc95e);
          heroFxLight.position.set(
            fwWallAnchorPos.x + Math.sin(fwWallAnchorYaw) * 2.6,
            2.2,
            fwWallAnchorPos.z + Math.cos(fwWallAnchorYaw) * 2.6
          );
          heroFxLight.intensity = 4.2;

          if (fwStage === 'forming' && fwStageTimer >= 1.32) {
            fwStage = 'ready';
            fwStageTimer = 0;
            setWallReady(true);
            setCombatLabel('Fourth Wall · Ready');
            pushPhase('Wall Formed · Press [E] Again to Launch!');
          }
        } else if (fwStage === 'tense') {
          // 1. TENSE (0.4s): all pages stop, then tilt to point their edges at the target. Gold edges glow brighter.
          const u = easeInOutCubic(Math.min(1, fwStageTimer / 0.4));
          pageTrailsInstMesh.visible = false;

          for (let i = 0; i < PAGE_COUNT; i++) {
            const ps = pageSlots[i];
            _dummy.position.copy(ps.startPos);
            // Compute blade-edge-on orientation pointing straight at fwTarget!
            _tmpV2.subVectors(fwTarget, ps.startPos).normalize();
            _dummy2.position.copy(ps.startPos);
            _dummy2.lookAt(fwTarget);
            // Rotate 90 deg around Y so the thin paper EDGE points at the target like a razor blade!
            _dummy2.rotateY(Math.PI / 2);
            _tmpQuat.copy(ps.startQuat).slerp(_dummy2.quaternion, u);

            _dummy.quaternion.copy(_tmpQuat);
            _dummy.scale.setScalar(1.0);
            _dummy.updateMatrix();
            pagesInstMesh.setMatrixAt(i, _dummy.matrix);
            pageBurnArr[i] = 0.0;
            pageGlowArr[i] = 0.25 + u * 2.15; // Gold edges glow brighter!
          }
          pagesInstMesh.instanceMatrix.needsUpdate = true;
          pageGlowAttr.needsUpdate = true;
          heroFxLight.intensity = 4.5 + u * 4.5;

          if (fwStageTimer >= 0.4) {
            fwStage = 'launch';
            fwStageTimer = 0;
            pushPhase('Launch (1.2s) · 3 Spiralling Blade Streams');
          }
        } else if (fwStage === 'launch') {
          // 2. LAUNCH (1.2s): pages peel off center-outward in 3 spiralling streams with thin gold trails + loose letters
          const launchDur = 1.2;
          pageTrailsInstMesh.visible = true;
          lettersInstMesh.visible = true;

          for (let i = 0; i < PAGE_COUNT; i++) {
            const ps = pageSlots[i];
            const peelDelay = ps.centerOrder * 0.56;
            const flightDur = 0.64;
            const localT = fwStageTimer - peelDelay;

            if (localT <= 0) {
              // Still waiting on the wall edge-on
              _dummy.position.copy(ps.startPos);
              _dummy.lookAt(fwTarget);
              _dummy.rotateY(Math.PI / 2);
              _dummy.scale.setScalar(1.0);
              _dummy.updateMatrix();
              pagesInstMesh.setMatrixAt(i, _dummy.matrix);
              pageGlowArr[i] = 2.2;
              pageTrailAlphaArr[i] = 0.0;
              _dummy2.scale.setScalar(0.0001);
              _dummy2.updateMatrix();
              pageTrailsInstMesh.setMatrixAt(i, _dummy2.matrix);
            } else if (localT < flightDur) {
              // Flying along curved spiral stream facing its exact flight tangent!
              const u = easeInOutCubic(localT / flightDur);
              evalSpiralFlightPos(ps, u, _tmpV1);
              evalSpiralFlightPos(ps, Math.min(1, u + 0.025), _tmpV2);

              _dummy.position.copy(_tmpV1);
              _dummy.lookAt(_tmpV2);
              _dummy.rotateY(Math.PI / 2); // Razor-edge forward
              _dummy.scale.setScalar(0.95);
              _dummy.updateMatrix();
              pagesInstMesh.setMatrixAt(i, _dummy.matrix);
              pageGlowArr[i] = 2.1;

              // Short thin gold trail aligned to flight direction
              _dummy2.position.copy(_tmpV1);
              _dummy2.lookAt(_tmpV2);
              _dummy2.scale.set(1.0, 1.0, 0.85 + Math.sin(u * Math.PI) * 0.55);
              _dummy2.updateMatrix();
              pageTrailsInstMesh.setMatrixAt(i, _dummy2.matrix);
              pageTrailAlphaArr[i] = Math.sin(u * Math.PI) * 0.92;
            } else {
              // Arrived early -> already orbiting target in outer swarm sphere!
              const extraT = localT - flightDur;
              const angOff = extraT * ps.orbitSpeed;
              evalSwarmPos(ps, angOff, 2.75, _tmpV1);
              evalSwarmPos(ps, angOff + 0.14, 2.75, _tmpV2);

              _dummy.position.copy(_tmpV1);
              _dummy.lookAt(_tmpV2);
              _dummy.rotateY(Math.PI / 2);
              _dummy.scale.setScalar(0.88);
              _dummy.updateMatrix();
              pagesInstMesh.setMatrixAt(i, _dummy.matrix);
              pageGlowArr[i] = 1.9;

              _dummy2.position.copy(_tmpV1);
              _dummy2.lookAt(_tmpV2);
              _dummy2.scale.set(1.0, 1.0, 0.85);
              _dummy2.updateMatrix();
              pageTrailsInstMesh.setMatrixAt(i, _dummy2.matrix);
              pageTrailAlphaArr[i] = 0.72;
            }
          }
          pagesInstMesh.instanceMatrix.needsUpdate = true;
          pageGlowAttr.needsUpdate = true;
          pageTrailsInstMesh.instanceMatrix.needsUpdate = true;
          pageTrailAlphaAttr.needsUpdate = true;

          // Loose gold letters following the 3 spiralling streams
          for (let i = 0; i < LETTER_COUNT; i++) {
            const ld = letterData[i];
            const slot = pageSlots[(i * 7) % PAGE_COUNT];
            const peelDelay = ld.order * 0.58 + 0.08;
            const u = THREE.MathUtils.clamp((fwStageTimer - peelDelay) / 0.68, 0, 1);
            if (u > 0.02 && u < 0.99) {
              evalSpiralFlightPos(slot, u, _tmpV1);
              _dummy.position.set(
                _tmpV1.x + Math.sin(simTime * 5 + ld.scatterSeed) * 0.35,
                _tmpV1.y + Math.cos(simTime * 4.5 + ld.scatterSeed) * 0.35,
                _tmpV1.z + Math.sin(simTime * 4 + i) * 0.35
              );
              _dummy.rotation.set(ld.rx + simTime * ld.spin, ld.ry + simTime * ld.spin, ld.rz);
              _dummy.scale.setScalar(0.85);
              _dummy.updateMatrix();
              lettersInstMesh.setMatrixAt(i, _dummy.matrix);
              letterMixArr[i] = 0.0;
              letterAlphaArr[i] = Math.sin(u * Math.PI) * 0.9;
            } else {
              letterAlphaArr[i] = 0.0;
            }
          }
          lettersInstMesh.instanceMatrix.needsUpdate = true;
          letterMixAttr.needsUpdate = true;
          letterAlphaAttr.needsUpdate = true;

          if (cineCamRef.current && !isDragging) {
            desiredCamPos = new THREE.Vector3(
              fwTarget.x - fwAxisRight.x * 7.8 - fwAxisFwd.x * 3.2,
              fwTarget.y + 2.4,
              fwTarget.z - fwAxisRight.z * 7.8 - fwAxisFwd.z * 3.2
            );
            desiredCamLook = _tmpV3.lerpVectors(kavya.position, fwTarget, 0.65).setY(fwTarget.y + 0.2).clone();
          }

          if (fwStageTimer >= launchDur) {
            fwStage = 'swarm';
            fwStageTimer = 0;
            pushPhase('Swarm (0.8s) · Tight Spinning Page Sphere');
          }
        } else if (fwStage === 'swarm') {
          // 3. SWARM (0.8s): pages circle the target and close in as a tight sphere, spinning fast!
          const swarmDur = 0.8;
          const u = Math.min(1, fwStageTimer / swarmDur);
          const sphereR = THREE.MathUtils.lerp(2.75, 1.15, easeInOutCubic(u));
          const spinBoost = 1.0 + u * 1.45;
          pageTrailsInstMesh.visible = true;
          lettersInstMesh.visible = true;

          for (let i = 0; i < PAGE_COUNT; i++) {
            const ps = pageSlots[i];
            const angOff = (1.2 + fwStageTimer * spinBoost) * ps.orbitSpeed;
            evalSwarmPos(ps, angOff, sphereR, _tmpV1);
            evalSwarmPos(ps, angOff + 0.16, sphereR, _tmpV2);

            _dummy.position.copy(_tmpV1);
            _dummy.lookAt(_tmpV2);
            _dummy.rotateY(Math.PI / 2);
            _dummy.scale.setScalar(0.82);
            _dummy.updateMatrix();
            pagesInstMesh.setMatrixAt(i, _dummy.matrix);
            pageGlowArr[i] = 2.0 + u * 0.9;
            ps.finisherPos.copy(_tmpV1);

            _dummy2.position.copy(_tmpV1);
            _dummy2.lookAt(_tmpV2);
            _dummy2.scale.set(1.0, 1.0, 0.78);
            _dummy2.updateMatrix();
            pageTrailsInstMesh.setMatrixAt(i, _dummy2.matrix);
            pageTrailAlphaArr[i] = 0.82;
          }
          pagesInstMesh.instanceMatrix.needsUpdate = true;
          pageGlowAttr.needsUpdate = true;
          pageTrailsInstMesh.instanceMatrix.needsUpdate = true;
          pageTrailAlphaAttr.needsUpdate = true;

          // Letters swirl tightly around the closing sphere
          for (let i = 0; i < LETTER_COUNT; i++) {
            const ld = letterData[i];
            const a = ld.scatterSeed + simTime * 7.5;
            const r = sphereR * (0.85 + (i % 5) * 0.08);
            _dummy.position.set(
              fwTarget.x + Math.cos(a) * r,
              fwTarget.y + Math.sin(a * 1.3 + i) * r * 0.75,
              fwTarget.z + Math.sin(a) * r
            );
            _dummy.rotation.set(ld.rx + simTime * 6, ld.ry + simTime * 5, ld.rz);
            _dummy.scale.setScalar(0.75);
            _dummy.updateMatrix();
            lettersInstMesh.setMatrixAt(i, _dummy.matrix);
            letterMixArr[i] = u * 0.45;
            letterAlphaArr[i] = 0.85;
          }
          lettersInstMesh.instanceMatrix.needsUpdate = true;
          letterMixAttr.needsUpdate = true;
          letterAlphaAttr.needsUpdate = true;

          heroFxLight.position.copy(fwTarget);
          heroFxLight.intensity = 5.5 + u * 4.5;

          if (cineCamRef.current && !isDragging) {
            desiredCamPos = new THREE.Vector3(
              fwTarget.x - fwAxisRight.x * 6.2 - fwAxisFwd.x * 2.2,
              fwTarget.y + 1.8,
              fwTarget.z - fwAxisRight.z * 6.2 - fwAxisFwd.z * 2.2
            );
            desiredCamLook = fwTarget.clone();
          }

          if (fwStageTimer >= swarmDur) {
            fwStage = 'finisher';
            fwStageTimer = 0;
            fwFinisherBursted = false;
            pushPhase('Finisher (0.5s) · Freeze -> Slam -> Burst!');
          }
        } else if (fwStage === 'finisher') {
          // 4. FINISHER (0.5s): freeze 0.1s -> slam inward -> burst (gold shockwave, torn paper, crimson letters, short shake)
          const finDur = 0.5;
          const t = fwStageTimer;
          pageTrailsInstMesh.visible = t < 0.22;

          if (t < 0.10) {
            // 0.1s FREEZE!
            for (let i = 0; i < PAGE_COUNT; i++) {
              const ps = pageSlots[i];
              _dummy.position.copy(ps.finisherPos);
              _dummy.lookAt(fwTarget);
              _dummy.rotateY(Math.PI / 2);
              _dummy.scale.setScalar(0.84);
              _dummy.updateMatrix();
              pagesInstMesh.setMatrixAt(i, _dummy.matrix);
              pageGlowArr[i] = 3.0;
              pageTrailAlphaArr[i] = 0.35;
            }
            pagesInstMesh.instanceMatrix.needsUpdate = true;
            pageGlowAttr.needsUpdate = true;
            pageTrailAlphaAttr.needsUpdate = true;
          } else if (t < 0.22) {
            // Violent inward slam!
            const su = easeInOutCubic((t - 0.10) / 0.12);
            for (let i = 0; i < PAGE_COUNT; i++) {
              const ps = pageSlots[i];
              _tmpV1.lerpVectors(ps.finisherPos, fwTarget, su * 0.88);
              _dummy.position.copy(_tmpV1);
              _dummy.lookAt(fwTarget);
              _dummy.rotateY(Math.PI / 2);
              _dummy.scale.setScalar(0.84 * (1 - su * 0.35));
              _dummy.updateMatrix();
              pagesInstMesh.setMatrixAt(i, _dummy.matrix);
              pageGlowArr[i] = 3.4;
              pageTrailAlphaArr[i] = 0.9;
            }
            pagesInstMesh.instanceMatrix.needsUpdate = true;
            pageGlowAttr.needsUpdate = true;
            pageTrailAlphaAttr.needsUpdate = true;
          } else {
            // BURST!
            if (!fwFinisherBursted) {
              fwFinisherBursted = true;
              trauma = 0.78; // Short camera shake
              fovPunch = 5.4;
              triggerShockwave(fwTarget.x, fwTarget.y, fwTarget.z, 0xffd166, 0.55);
              heroFxLight.color.setHex(0xffd06e);
              heroFxLight.position.copy(fwTarget);
              heroFxLight.intensity = 12.0;

              if (fwTargetEnemy) {
                enemyRecoilTimer = 0.45;
              }

              // Seed torn paper pieces exploding outward!
              tornInstMesh.visible = true;
              for (let i = 0; i < TORN_COUNT; i++) {
                const td = tornData[i];
                const th = Math.random() * Math.PI * 2;
                const ph = Math.acos(2 * Math.random() - 1);
                const spd = 4.5 + Math.random() * 8.5;
                td.x = fwTarget.x;
                td.y = fwTarget.y;
                td.z = fwTarget.z;
                td.vx = Math.sin(ph) * Math.cos(th) * spd;
                td.vy = Math.cos(ph) * spd + 1.8;
                td.vz = Math.sin(ph) * Math.sin(th) * spd;
              }

              // Seed crimson letters bursting outward!
              lettersInstMesh.visible = true;
              for (let i = 0; i < LETTER_COUNT; i++) {
                const ld = letterData[i];
                const th = Math.random() * Math.PI * 2;
                const ph = Math.acos(2 * Math.random() - 1);
                const spd = 5.2 + Math.random() * 9.0;
                ld.x = fwTarget.x;
                ld.y = fwTarget.y;
                ld.z = fwTarget.z;
                ld.vx = Math.sin(ph) * Math.cos(th) * spd;
                ld.vy = Math.cos(ph) * spd + 1.2;
                ld.vz = Math.sin(ph) * Math.sin(th) * spd;
                letterMixArr[i] = 1.0; // Pure crimson letters!
                letterAlphaArr[i] = 1.0;
              }
              letterMixAttr.needsUpdate = true;

              // Precompute curved return control points for each page
              for (let i = 0; i < PAGE_COUNT; i++) {
                const ps = pageSlots[i];
                const dir = _tmpV1.subVectors(ps.finisherPos, fwTarget).normalize();
                ps.finisherPos.copy(fwTarget).addScaledVector(dir, 0.35);
                ps.returnCtrl.copy(fwTarget).addScaledVector(dir, 4.2);
                ps.returnCtrl.y = Math.max(0.5, ps.returnCtrl.y + 1.4);
              }
            }

            const burstU = Math.min(1, (t - 0.22) / (finDur - 0.22));

            // Expand pages outward slightly before they curve back in Return stage
            for (let i = 0; i < PAGE_COUNT; i++) {
              const ps = pageSlots[i];
              _tmpV1.lerpVectors(ps.finisherPos, ps.returnCtrl, easeOutCubic(burstU) * 0.45);
              _dummy.position.copy(_tmpV1);
              _dummy.rotation.set(ps.rotX + burstU * 3.0, ps.rotY + burstU * 4.0, ps.rotZ);
              _dummy.scale.setScalar(0.62 + burstU * 0.25);
              _dummy.updateMatrix();
              pagesInstMesh.setMatrixAt(i, _dummy.matrix);
              pageGlowArr[i] = 2.4 * (1 - burstU * 0.4);
            }
            pagesInstMesh.instanceMatrix.needsUpdate = true;
            pageGlowAttr.needsUpdate = true;

            // Update torn paper burst
            for (let i = 0; i < TORN_COUNT; i++) {
              const td = tornData[i];
              td.x += td.vx * dt;
              td.y += td.vy * dt;
              td.z += td.vz * dt;
              td.vy -= 9.5 * dt;
              td.vx *= Math.exp(-2.2 * dt);
              td.vz *= Math.exp(-2.2 * dt);
              td.rx += td.sx * dt;
              td.ry += td.sy * dt;
              _dummy.position.set(td.x, Math.max(0.08, td.y), td.z);
              _dummy.rotation.set(td.rx, td.ry, td.rz);
              _dummy.scale.setScalar(td.scale * (1 - burstU * 0.35));
              _dummy.updateMatrix();
              tornInstMesh.setMatrixAt(i, _dummy.matrix);
              tornAlphaArr[i] = Math.max(0, 1 - burstU * 0.6);
            }
            tornInstMesh.instanceMatrix.needsUpdate = true;
            tornAlphaAttr.needsUpdate = true;

            // Update crimson letters burst
            for (let i = 0; i < LETTER_COUNT; i++) {
              const ld = letterData[i];
              ld.x += ld.vx * dt;
              ld.y += ld.vy * dt;
              ld.z += ld.vz * dt;
              ld.vx *= Math.exp(-2.4 * dt);
              ld.vy *= Math.exp(-2.4 * dt);
              ld.vz *= Math.exp(-2.4 * dt);
              _dummy.position.set(ld.x, Math.max(0.2, ld.y), ld.z);
              _dummy.rotation.set(ld.rx + simTime * ld.spin, ld.ry + simTime * ld.spin, ld.rz);
              _dummy.scale.setScalar(0.95 * (1 - burstU * 0.3));
              _dummy.updateMatrix();
              lettersInstMesh.setMatrixAt(i, _dummy.matrix);
              letterAlphaArr[i] = Math.max(0, 1 - burstU * 0.55);
            }
            lettersInstMesh.instanceMatrix.needsUpdate = true;
            letterAlphaAttr.needsUpdate = true;
          }

          if (cineCamRef.current && !isDragging) {
            desiredCamPos = new THREE.Vector3(
              fwTarget.x - fwAxisRight.x * 6.8 - fwAxisFwd.x * 2.4,
              fwTarget.y + 1.9,
              fwTarget.z - fwAxisRight.z * 6.8 - fwAxisFwd.z * 2.4
            );
            desiredCamLook = fwTarget.clone();
          }

          if (fwStageTimer >= finDur) {
            fwStage = 'return';
            fwStageTimer = 0;
            pushPhase('Return (0.75s) · Pages Recall & Ink Dissolve');
          }
        } else if (fwStage === 'return') {
          // 5. RETURN (0.75s): pages curve back toward Kavya's palm and dissolve cleanly
          const retDur = 0.75;
          const u = Math.min(1, fwStageTimer / retDur);
          const eu = easeInOutCubic(u);
          pageTrailsInstMesh.visible = false;

          for (let i = 0; i < PAGE_COUNT; i++) {
            const ps = pageSlots[i];
            // Quadratic Bezier from burst pos -> returnCtrl -> Kavya's right palm
            const inv = 1 - eu;
            const p0x = THREE.MathUtils.lerp(ps.finisherPos.x, ps.returnCtrl.x, 0.45);
            const p0y = THREE.MathUtils.lerp(ps.finisherPos.y, ps.returnCtrl.y, 0.45);
            const p0z = THREE.MathUtils.lerp(ps.finisherPos.z, ps.returnCtrl.z, 0.45);

            const px = inv * inv * p0x + 2 * inv * eu * ps.returnCtrl.x + eu * eu * _palmWorldPos.x;
            const py = inv * inv * p0y + 2 * inv * eu * ps.returnCtrl.y + eu * eu * _palmWorldPos.y;
            const pz = inv * inv * p0z + 2 * inv * eu * ps.returnCtrl.z + eu * eu * _palmWorldPos.z;

            _dummy.position.set(px, py, pz);
            _dummy.rotation.set(ps.rotX + u * 6.0, ps.rotY + u * 7.5, ps.rotZ);
            _dummy.scale.setScalar(Math.max(0.05, 0.85 * (1 - u * 0.75)));
            _dummy.updateMatrix();
            pagesInstMesh.setMatrixAt(i, _dummy.matrix);
            pageBurnArr[i] = THREE.MathUtils.clamp((u - 0.35) / 0.65, 0, 1);
            pageGlowArr[i] = (1 - u) * 1.4;
          }
          pagesInstMesh.instanceMatrix.needsUpdate = true;
          pageBurnAttr.needsUpdate = true;
          pageGlowAttr.needsUpdate = true;

          // Fade out remaining torn scraps & crimson letters
          for (let i = 0; i < TORN_COUNT; i++) {
            const td = tornData[i];
            td.y = Math.max(0.06, td.y + td.vy * dt);
            td.vy -= 8.0 * dt;
            _dummy.position.set(td.x, td.y, td.z);
            _dummy.rotation.set(td.rx + u * 4, td.ry + u * 4, td.rz);
            _dummy.scale.setScalar(td.scale * Math.max(0.01, (1 - u) * 0.65));
            _dummy.updateMatrix();
            tornInstMesh.setMatrixAt(i, _dummy.matrix);
            tornAlphaArr[i] = Math.max(0, 0.4 * (1 - u));
          }
          tornInstMesh.instanceMatrix.needsUpdate = true;
          tornAlphaAttr.needsUpdate = true;

          for (let i = 0; i < LETTER_COUNT; i++) {
            const ld = letterData[i];
            _dummy.position.set(ld.x, ld.y, ld.z);
            _dummy.scale.setScalar(Math.max(0.01, (1 - u) * 0.6));
            _dummy.updateMatrix();
            lettersInstMesh.setMatrixAt(i, _dummy.matrix);
            letterAlphaArr[i] = Math.max(0, 0.45 * (1 - u));
          }
          lettersInstMesh.instanceMatrix.needsUpdate = true;
          letterAlphaAttr.needsUpdate = true;

          if (fwStageTimer >= retDur) {
            cleanupVfx();
            flyY = preAttackFlyY;
            combatState = 'idle';
            setCombatLabel('Hover · Idle');
            pushPhase('Ink City · Floating Mode');
          }
        }
      } else if (combatState === 'realitybend') {
        // ====================================================================
        // REALITY BEND (6.0s): DESATURATE -> PAGE-CURL CITY -> SLAM REALITY
        // ====================================================================
        attackTimer += dt;
        reclineBlend = 0;
        head.position.y = 1.05;
        faceMat.emissiveIntensity = 2.1;

        if (attackTimer < 1.1) {
          // 0.0 - 1.1s: Desaturate & freeze motes, Kavya levitates & draws arms back
          const u = easeInOutCubic(attackTimer / 1.1);
          desatValue = u * 0.88;
          particleFreeze = 1.0 - u * 0.96;
          curlUniforms.uCurlProgress.value = 0;

          kavya.position.y = THREE.MathUtils.lerp(0.35, 2.2, u);
          posePivot.rotation.set(-0.18 * u, 0, 0);
          torso.rotation.set(-0.14 * u, 0, 0);
          upperTorso.rotation.set(0, 0, 0);
          head.rotation.set(0.18 * u, 0, 0);
          leftArm.rotation.set(-1.1 * u, 0.25 * u, -0.78 * u);
          rightArm.rotation.set(-1.1 * u, -0.25 * u, 0.78 * u);
          lElbow.rotation.x = -0.65 * u;
          rElbow.rotation.x = -0.65 * u;
          lWrist.userData.setCurl(0.2);
          rWrist.userData.setCurl(0.2);
          leftLeg.rotation.x = 0.16;
          lKnee.rotation.x = 0.28;
          rightLeg.rotation.x = -0.35;
          rKnee.rotation.x = 0.72;
          coatTailL.rotation.x = 0.55 * u;
          coatTailR.rotation.x = 0.55 * u;
          coatTailBack.rotation.x = 0.65 * u;

          heroFxLight.color.setHex(0xffc95e);
          heroFxLight.position.set(0, kavya.position.y + 0.6, 1.2);
          heroFxLight.intensity = 2.0 + u * 5.0;
          pushPhase('0.0–1.1s · Desaturate & Freeze');

          if (cineCamRef.current && !isDragging) {
            desiredCamPos = new THREE.Vector3(-4.2, 2.8 + u * 0.9, -4.6);
            desiredCamLook = new THREE.Vector3(0, 2.1, 4.0);
          }
        } else if (attackTimer < 3.4) {
          // 1.1 - 3.4s: Raise arms to peel the entire ink city upward like a book page!
          const u = easeInOutCubic((attackTimer - 1.1) / 2.3);
          desatValue = 0.88;
          particleFreeze = 0.04;
          curlUniforms.uCurlProgress.value = u * 0.96;

          kavya.position.y = 2.2 + Math.sin(simTime * 3.5) * 0.08 + u * 0.55;
          posePivot.rotation.set(-0.26, 0, 0);
          torso.rotation.set(-0.22, 0, 0);
          head.rotation.set(0.24, 0, 0);
          leftArm.rotation.set(-2.45 * u - 0.55, 0.2, -0.52);
          rightArm.rotation.set(-2.45 * u - 0.55, -0.2, 0.52);
          lElbow.rotation.x = -0.35;
          rElbow.rotation.x = -0.35;
          lWrist.userData.setCurl(0.05);
          rWrist.userData.setCurl(0.05);
          coatTailL.rotation.x = 0.72;
          coatTailR.rotation.x = 0.72;
          coatTailBack.rotation.x = 0.85;

          heroFxLight.intensity = 7.0 + u * 3.5;
          pushPhase('1.1–3.4s · Page-Curl City & Expose Gold Void');

          if (cineCamRef.current && !isDragging) {
            desiredCamPos = new THREE.Vector3(-6.4 - u * 2.2, 4.2 + u * 1.4, -5.2);
            desiredCamLook = new THREE.Vector3(0, 2.6 + u * 2.0, 9.5);
          }
        } else if (attackTimer < 4.7) {
          // 3.4 - 4.7s: Snap both hands downward — SLAM reality back flat!
          const u = Math.min(1, (attackTimer - 3.4) / 0.36);
          const slamEase = easeOutCubic(u);
          curlUniforms.uCurlProgress.value = 0.96 * (1 - slamEase);
          desatValue = 0.88 * (1 - Math.min(1, (attackTimer - 3.65) / 0.8));
          particleFreeze = THREE.MathUtils.lerp(0.04, 1.0, slamEase);

          kavya.position.y = THREE.MathUtils.lerp(2.75, 0.85, slamEase);
          posePivot.rotation.set(THREE.MathUtils.lerp(-0.26, 0.32, slamEase), 0, 0);
          torso.rotation.set(0.24 * slamEase, 0, 0);
          head.rotation.set(-0.18 * slamEase, 0, 0);
          leftArm.rotation.set(THREE.MathUtils.lerp(-2.8, -0.42, slamEase), 0.12, -0.32);
          rightArm.rotation.set(THREE.MathUtils.lerp(-2.8, -0.42, slamEase), -0.12, 0.32);
          lElbow.rotation.x = -0.25;
          rElbow.rotation.x = -0.25;
          lWrist.userData.setCurl(0.95);
          rWrist.userData.setCurl(0.95);

          if (!rbSlamFired && attackTimer >= 3.74) {
            rbSlamFired = true;
            trauma = 1.0;
            fovPunch = 7.2;
            triggerShockwave(0, 0.18, 6.2, 0xffd166, 0.8);
            heroFxLight.color.setHex(0xffe08a);
            heroFxLight.position.set(0, 2.0, 6.2);
            heroFxLight.intensity = 13.5;
            enemyRecoilTimer = 0.65;
          }
          pushPhase('3.4–4.7s · Snap Reality Back Down!');

          if (cineCamRef.current && !isDragging) {
            desiredCamPos = new THREE.Vector3(-5.8, 3.4, -4.4);
            desiredCamLook = new THREE.Vector3(0, 1.6, 6.0);
          }
        } else if (attackTimer < 6.0) {
          const u = (attackTimer - 4.7) / 1.3;
          desatValue = 0;
          particleFreeze = 1.0;
          curlUniforms.uCurlProgress.value = 0;
          kavya.position.y = THREE.MathUtils.lerp(0.85, preAttackFlyY, easeOutCubic(u));
          pushPhase('4.7–6.0s · Reality Restored');
        } else {
          cleanupVfx();
          flyY = preAttackFlyY;
          combatState = 'idle';
          setCombatLabel('Hover · Idle');
          pushPhase('Ink City · Floating Mode');
        }
      } else if (combatState === 'jackpot') {
        // ====================================================================
        // WILD CARD · JACKPOT (6.0s): ASTRAL GHOST SUMMONED BEHIND KAVYA
        // ====================================================================
        attackTimer += dt;
        reclineBlend = 0;
        faceMat.emissiveIntensity = 2.0;

        const fwdX = Math.sin(jpAnchorYaw);
        const fwdZ = Math.cos(jpAnchorYaw);
        const rightX = Math.cos(jpAnchorYaw);
        const rightZ = -Math.sin(jpAnchorYaw);

        // Ghost hovers directly BEHIND Kavya (Stand-style positioning, zero clipping)
        const ghostBackX = jpAnchorPos.x - fwdX * 1.82;
        const ghostBackZ = jpAnchorPos.z - fwdZ * 1.82;
        const ghostHeightBoost = 0.46;
        const duoMidX = (jpAnchorPos.x + ghostBackX) * 0.5;
        const duoMidZ = (jpAnchorPos.z + ghostBackZ) * 0.5;

        if (attackTimer < 1.6) {
          // 0.0 - 1.6s: Holographic cards spin around Kavya like a slot machine & lock on 777!
          const u = attackTimer / 1.6;
          const spinDecel = 1.0 - Math.pow(1.0 - u, 3.2);
          const carouselAngle = jpAnchorYaw + spinDecel * Math.PI * 8.0;

          slotCarouselGroup.visible = true;
          slotCarouselGroup.position.set(jpAnchorPos.x, jpAnchorPos.y + 1.18, jpAnchorPos.z);
          slotCarouselGroup.rotation.y = carouselAngle;
          slotRailMat.opacity = Math.min(0.85, u * 2.5);

          slotCards.forEach((sc, idx) => {
            const a = sc.baseAngle;
            sc.mesh.position.set(Math.sin(a) * SLOT_RADIUS, 0, Math.cos(a) * SLOT_RADIUS);
            sc.mesh.rotation.y = a;
            sc.mat.uniforms.uOpacity.value = Math.min(0.95, u * 2.8);
            sc.mat.uniforms.uHighlight.value = idx === 0 && u > 0.78 ? ((u - 0.78) / 0.22) * 0.9 : 0.0;
          });

          // Kavya balanced upright ready stance in place
          kavya.position.copy(jpAnchorPos);
          kavya.rotation.y = jpAnchorYaw;
          posePivot.rotation.set(0.06, 0, 0);
          torso.rotation.set(0.04, 0, 0);
          upperTorso.rotation.set(0, 0, 0);
          head.position.y = 1.05;
          head.rotation.set(0, 0, 0);
          leftArm.rotation.set(-0.68, 0.2, -0.42);
          rightArm.rotation.set(-0.68, -0.2, 0.42);
          lElbow.rotation.x = -0.88;
          rElbow.rotation.x = -0.88;
          leftLeg.rotation.set(-0.08, 0, -0.05);
          lKnee.rotation.x = 0.22;
          lAnkle.rotation.x = -0.14;
          rightLeg.rotation.set(0.08, 0, 0.05);
          rKnee.rotation.x = 0.22;
          rAnkle.rotation.x = -0.14;

          heroFxLight.color.setHex(0xffd166);
          heroFxLight.position.set(jpAnchorPos.x + fwdX * 1.5, 1.8, jpAnchorPos.z + fwdZ * 1.5);
          heroFxLight.intensity = 3.2 + u * 4.5;
          pushPhase('0.0–1.6s · Holographic Cards Spin Like a Slot');

          if (cineCamRef.current && !isDragging) {
            const camAng = jpAnchorYaw + Math.sin(u * 1.2) * 0.65;
            desiredCamPos = new THREE.Vector3(
              jpAnchorPos.x + Math.sin(camAng) * 5.2,
              2.1,
              jpAnchorPos.z + Math.cos(camAng) * 5.2
            );
            desiredCamLook = new THREE.Vector3(jpAnchorPos.x, 1.25, jpAnchorPos.z);
          }
        } else if (attackTimer < 2.4) {
          // 1.6 - 2.4s: 777 JACKPOT Burst & Ghost Summon Directly Behind Kavya (100% Synced Windup)
          const u = (attackTimer - 1.6) / 0.8;
          if (!jpBurstFired) {
            jpBurstFired = true;
            trauma = 0.52;
            fovPunch = 4.5;
            triggerShockwave(ghostBackX, 0.22, ghostBackZ, 0x6ee7ff, 0.55);
            heroFxLight.color.setHex(0xfff0b8);
            heroFxLight.position.set(ghostBackX, 2.0, ghostBackZ);
            heroFxLight.intensity = 10.5;
            for (let i = 0; i < 28; i++) {
              const a = (i / 28) * Math.PI * 2;
              const spd = 4.2 + Math.random() * 4.8;
              spawnKickSpark(
                ghostBackX, 1.55, ghostBackZ,
                Math.cos(a) * spd, 2.0 + Math.random() * 3.2, Math.sin(a) * spd,
                i % 2 === 0 ? 0xffd166 : 0x6ee7ff, 0.55, 7.5
              );
            }
          }

          const fadeOut = Math.max(0, 1 - u * 2.2);
          slotCarouselGroup.visible = fadeOut > 0.01;
          slotRailMat.opacity = fadeOut * 0.7;
          slotCards.forEach((sc) => {
            sc.mat.uniforms.uOpacity.value = fadeOut;
            sc.mat.uniforms.uHighlight.value = 0.85;
          });

          burstFlare.visible = u < 0.65;
          burstFlare.position.set(ghostBackX, 1.65, ghostBackZ);
          const flareS = 2.0 + easeOutCubic(Math.min(1, u * 2.2)) * 5.5;
          burstFlare.scale.set(flareS, flareS, 1);
          burstFlareMat.opacity = Math.max(0, 1 - u / 0.65);

          // Ghost rises directly behind Kavya in synced windup
          const riseU = easeOutCubic(u);
          const sharedY = 0.08 + riseU * 0.44;
          const sharedWindup = easeInOutCubic(Math.min(1, u * 1.25));

          ghostRig.root.visible = true;
          ghostMat.uniforms.uOpacity.value = easeOutCubic(Math.min(1, u * 1.8));
          ghostMat.uniforms.uHeat.value = 0.25;

          kavya.position.set(jpAnchorPos.x, sharedY, jpAnchorPos.z);
          ghostRig.root.position.set(ghostBackX, sharedY + ghostHeightBoost * riseU, ghostBackZ);

          applySpinKickPose(kavyaRig, sharedWindup, 0, 0, jpAnchorYaw, 0, simTime);
          applySpinKickPose(ghostRig, sharedWindup, 0, 0, jpAnchorYaw, 0, simTime);
          pushPhase('1.6–2.4s · 777 JACKPOT! Ghost Summoned Behind Kavya');

          if (cineCamRef.current && !isDragging) {
            // Front-3/4 angled camera so Kavya is in front and the Ghost towers clearly behind him
            desiredCamPos = new THREE.Vector3(
              duoMidX + fwdX * 5.2 + rightX * 2.6,
              2.25,
              duoMidZ + fwdZ * 5.2 + rightZ * 2.6
            );
            desiredCamLook = new THREE.Vector3(duoMidX, 1.45, duoMidZ);
          }
        } else if (attackTimer < 4.7) {
          // 2.4 - 4.7s: 100% Synchronized Spin Kick with Astral Ghost Hovering Directly Behind Kavya
          const u = (attackTimer - 2.4) / 2.3;
          slotCarouselGroup.visible = false;
          burstFlare.visible = false;
          ghostRig.root.visible = true;
          ghostMat.uniforms.uOpacity.value = 0.95;
          ghostMat.uniforms.uHeat.value = 0.65 + Math.sin(simTime * 14) * 0.25;

          const spinTurns = u * Math.PI * 6.0;
          const hoverY = 0.52 + Math.sin(u * Math.PI) * 0.72;

          kavya.position.set(jpAnchorPos.x, hoverY, jpAnchorPos.z);
          ghostRig.root.position.set(ghostBackX, hoverY + ghostHeightBoost, ghostBackZ);

          applySpinKickPose(kavyaRig, 0, 1.0, 0, jpAnchorYaw, spinTurns, simTime);
          applySpinKickPose(ghostRig, 0, 1.0, 0, jpAnchorYaw, spinTurns, simTime);

          heroKickVfx.visible = true;
          heroKickVfx.position.set(kavya.position.x, kavya.position.y + 0.95, kavya.position.z);
          heroKickVfx.rotation.set(0.10, jpAnchorYaw + spinTurns, 0.08);
          heroKickFlameMat.uniforms.uOpacity.value = 0.92;

          ghostKickVfx.visible = true;
          ghostKickVfx.position.set(ghostRig.root.position.x, ghostRig.root.position.y + 1.08, ghostRig.root.position.z);
          ghostKickVfx.rotation.set(0.10, jpAnchorYaw + spinTurns, 0.08);
          ghostKickFlameMat.uniforms.uOpacity.value = 0.92;

          if (Math.random() < 0.72) {
            const a = Math.random() * Math.PI * 2;
            spawnKickSpark(
              kavya.position.x + Math.cos(a) * 1.1, hoverY + 0.9, kavya.position.z + Math.sin(a) * 1.1,
              Math.cos(a) * 4.2, 1.4 + Math.random() * 2.0, Math.sin(a) * 4.2,
              0xffaa2b, 0.36, 7.5
            );
            spawnKickSpark(
              ghostBackX + Math.cos(a) * 1.25, hoverY + ghostHeightBoost + 1.0, ghostBackZ + Math.sin(a) * 1.25,
              Math.cos(a) * 4.2, 1.4 + Math.random() * 2.0, Math.sin(a) * 4.2,
              0x6ee7ff, 0.36, 7.5
            );
          }

          if (!jpKickHit1 && attackTimer >= 3.0) {
            jpKickHit1 = true;
            triggerShockwave(jpAnchorPos.x, 0.25, jpAnchorPos.z, 0xffaa2b, 0.45);
          }
          if (!jpKickHit2 && attackTimer >= 4.0) {
            jpKickHit2 = true;
            triggerShockwave(ghostBackX, 0.25, ghostBackZ, 0x6ee7ff, 0.55);
          }

          heroFxLight.color.setHex(0xffb84d);
          heroFxLight.position.set(duoMidX, hoverY + 1.15, duoMidZ);
          heroFxLight.intensity = 8.5;
          pushPhase('2.4–4.7s · 100% Synced Astral Spin Behind Kavya');

          if (cineCamRef.current && !isDragging) {
            // Sweeping front-3/4 angle so Kavya and the Ghost behind him stay clearly layered
            const sway = 2.6 + Math.sin(u * Math.PI) * 1.35;
            desiredCamPos = new THREE.Vector3(
              duoMidX + fwdX * 5.4 + rightX * sway,
              hoverY + 1.75,
              duoMidZ + fwdZ * 5.4 + rightZ * sway
            );
            desiredCamLook = new THREE.Vector3(duoMidX, hoverY + 0.98, duoMidZ);
          }
        } else if (attackTimer < 6.0) {
          // 4.7 - 6.0s: Synced Landing -> Smooth Upright Recovery & Ghost Dissolve Behind Kavya
          const u = (attackTimer - 4.7) / 1.3;
          const lu = easeOutCubic(Math.min(1, u * 2.4));
          const standBlend = u < 0.35 ? easeOutCubic(u / 0.35) : Math.max(0, 1 - (u - 0.35) / 0.65);

          heroKickVfx.visible = false;
          ghostKickVfx.visible = false;

          const landY = THREE.MathUtils.lerp(0.52, preAttackFlyY, lu);
          kavya.position.set(jpAnchorPos.x, landY, jpAnchorPos.z);
          ghostRig.root.position.set(ghostBackX, landY + ghostHeightBoost * (1 - u * 0.35), ghostBackZ);

          applySpinKickPose(kavyaRig, 0, 0, standBlend, jpAnchorYaw, 0, simTime);
          applySpinKickPose(ghostRig, 0, 0, standBlend, jpAnchorYaw, 0, simTime);

          ghostMat.uniforms.uOpacity.value = Math.max(0, 0.95 * (1 - u));

          if (!jpLandFired) {
            jpLandFired = true;
            triggerShockwave(duoMidX, 0.14, duoMidZ, 0xffd166, 0.55);
          }
          pushPhase('4.7–6.0s · Synced Landing & Ghost Fade');

          if (cineCamRef.current && !isDragging) {
            desiredCamPos = new THREE.Vector3(
              duoMidX + fwdX * 5.2 + rightX * 2.3,
              2.1,
              duoMidZ + fwdZ * 5.2 + rightZ * 2.3
            );
            desiredCamLook = new THREE.Vector3(duoMidX, 1.3, duoMidZ);
          }
        } else {
          cleanupVfx();
          flyY = preAttackFlyY;
          combatState = 'idle';
          setCombatLabel('Hover · Idle');
          pushPhase('Ink City · Floating Mode');
        }
      }

      // ======================================================================
      // UPDATE POOLED SPARKS, SHOCKWAVE RING & GROUND MARKER
      // ======================================================================
      for (let i = 0; i < MAX_KICK_SPARKS; i++) {
        const s = kickSparkPool[i];
        if (!s.active) continue;
        s.age += dt;
        if (s.age >= s.life) {
          s.active = false;
          s.mesh.visible = false;
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        s.vy -= s.grav * dt;
        s.vx *= Math.exp(-2.6 * dt);
        s.vz *= Math.exp(-2.6 * dt);

        if (s.clampOrigin && s.maxRadius < 500) {
          const ox = s.x - s.clampOrigin.x;
          const oy = s.y - s.clampOrigin.y;
          const oz = s.z - s.clampOrigin.z;
          const d = Math.hypot(ox, oy, oz);
          if (d > s.maxRadius) {
            const sc = s.maxRadius / d;
            s.x = s.clampOrigin.x + ox * sc;
            s.y = s.clampOrigin.y + oy * sc;
            s.z = s.clampOrigin.z + oz * sc;
          }
        }
        s.y = Math.max(0.08, s.y);

        const lifeU = s.age / s.life;
        s.mesh.position.set(s.x, s.y, s.z);
        _sparkDir.set(s.vx, s.vy, s.vz);
        const spd = _sparkDir.length();
        if (spd > 0.05) {
          _sparkDir.divideScalar(spd);
          s.mesh.quaternion.setFromUnitVectors(_xAxis, _sparkDir);
        }
        s.mesh.scale.set(Math.max(0.18, Math.min(1.1, spd * 0.14)) * (1 - lifeU * 0.5), 1 - lifeU * 0.4, 1);
        s.mat.opacity = Math.max(0, 1 - lifeU * lifeU);
      }

      if (shockActive) {
        shockScale += dt * 16.5;
        shockAlpha -= dt * 2.15;
        shockRing.scale.setScalar(shockScale);
        shockRingMat.opacity = Math.max(0, shockAlpha);
        if (shockAlpha <= 0.01) {
          shockActive = false;
          shockRing.visible = false;
        }
      }

      // Ground marker under Kavya
      groundMarker.position.set(kavya.position.x, 0.024, kavya.position.z);
      const hoverScale = 1.0 + Math.min(0.45, kavya.position.y * 0.08);
      groundRing.scale.setScalar(hoverScale + Math.sin(simTime * 3.0) * 0.04);
      groundRingMat.opacity = Math.max(0.08, 0.28 - kavya.position.y * 0.03);
      groundPoolMat.opacity = Math.max(0.08, 0.30 - kavya.position.y * 0.03);

      // ======================================================================
      // CAMERA ORBIT, CINEMATIC BLENDING, FOV & TRAUMA SHAKE
      // ======================================================================
      currentRot.x = THREE.MathUtils.lerp(currentRot.x, targetRot.x, Math.min(1, dt * 10));
      currentRot.y = THREE.MathUtils.lerp(currentRot.y, targetRot.y, Math.min(1, dt * 10));
      currentZoom = THREE.MathUtils.lerp(currentZoom, targetZoom, Math.min(1, dt * 10));

      camFollow.lerp(
        _tmpV3.set(kavya.position.x, kavya.position.y + 0.92, kavya.position.z),
        Math.min(1, dt * 10)
      );

      _orbitPos.set(
        camFollow.x + Math.sin(currentRot.y) * Math.cos(currentRot.x) * currentZoom,
        Math.max(0.45, camFollow.y + Math.sin(currentRot.x) * currentZoom),
        camFollow.z + Math.cos(currentRot.y) * Math.cos(currentRot.x) * currentZoom
      );

      if (desiredCamPos && desiredCamLook) {
        camera.position.lerp(desiredCamPos, Math.min(1, dt * 7.5));
        camera.lookAt(desiredCamLook);
      } else {
        camera.position.lerp(_orbitPos, Math.min(1, dt * 10.5));
        camera.lookAt(camFollow);
      }

      if (trauma > 0.001) {
        const shake = trauma * trauma * 0.26;
        camera.position.x += (Math.random() - 0.5) * shake;
        camera.position.y += (Math.random() - 0.5) * shake;
        camera.position.z += (Math.random() - 0.5) * shake;
      }

      const targetFov = baseFov + fovPunch + sprintFov;
      if (Math.abs(camera.fov - targetFov) > 0.02) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 12));
        camera.updateProjectionMatrix();
      }

      // ======================================================================
      // RENDER TO HDR TARGET -> POST-PROCESS BLOOM + ACES + DESATURATION
      // ======================================================================
      postMat.uniforms.uDesat.value = desatValue;
      renderer.setRenderTarget(sceneRT);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(postScene, postCam);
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
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);

      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableTex.forEach((t) => t.dispose());
      postQuad.geometry.dispose();
      postMat.dispose();
      sceneRT.dispose();
      envRT.dispose();
      renderer.dispose();
      if (dom.parentElement === container) container.removeChild(dom);
    };
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#040407] select-none font-sans text-amber-50">
      {/* Three.js Canvas Mount */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top-Left Status HUD */}
      <div className="pointer-events-none absolute top-4 left-4 flex flex-col gap-1.5 max-w-xs sm:max-w-sm">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-black/65 px-3.5 py-1.5 backdrop-blur-md shadow-lg">
          <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
          <span className="text-xs font-semibold tracking-widest uppercase text-amber-200">
            Kavya 3D · Ink &amp; Gold
          </span>
        </div>
        <div className="rounded-xl border border-amber-500/20 bg-black/60 px-3.5 py-2 backdrop-blur-md">
          <div className="text-sm font-bold text-amber-100">{combatLabel}</div>
          <div className="text-xs text-amber-200/75 mt-0.5">{phaseLabel}</div>
        </div>
      </div>

      {/* Top-Right Camera & Debug Controls */}
      <div className="absolute top-4 right-4 flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => setCineCamEnabled((v) => !v)}
          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold backdrop-blur-md transition ${
            cineCamEnabled
              ? 'border-amber-400/60 bg-amber-500/20 text-amber-100'
              : 'border-white/15 bg-black/55 text-zinc-300 hover:bg-black/75'
          }`}
        >
          Cine Cam: {cineCamEnabled ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => setWireEnabled((v) => !v)}
          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold backdrop-blur-md transition ${
            wireEnabled
              ? 'border-amber-400/60 bg-amber-500/20 text-amber-100'
              : 'border-white/15 bg-black/55 text-zinc-300 hover:bg-black/75'
          }`}
        >
          Wireframe
        </button>
        <button
          type="button"
          onClick={() => resetCamRef.current()}
          className="rounded-lg border border-white/15 bg-black/55 px-3 py-1.5 text-xs font-semibold text-zinc-200 backdrop-blur-md hover:border-amber-400/40 hover:text-amber-100 transition"
        >
          Reset Cam
        </button>
      </div>

      {/* Bottom Action Bar */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 w-full max-w-2xl px-3">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => triggerAttackRef.current('strike')}
            className="rounded-xl border border-amber-400/45 bg-gradient-to-b from-zinc-900/90 to-black/95 px-4 py-2.5 text-xs sm:text-sm font-bold text-amber-100 shadow-lg hover:border-amber-300 hover:from-amber-950/60 active:scale-95 transition"
          >
            <span className="mr-1.5 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] text-amber-300">SPACE</span>
            Force Punch
          </button>

          <button
            type="button"
            onClick={() => triggerAttackRef.current('fourthwall')}
            className={`rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-bold shadow-lg active:scale-95 transition ${
              wallReady
                ? 'border-amber-300 bg-gradient-to-b from-amber-600/80 to-amber-900/90 text-white animate-pulse'
                : 'border-amber-400/45 bg-gradient-to-b from-zinc-900/90 to-black/95 text-amber-100 hover:border-amber-300 hover:from-amber-950/60'
            }`}
          >
            <span className="mr-1.5 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] text-amber-200">E</span>
            {wallReady ? 'Launch Pages!' : 'Fourth Wall'}
          </button>

          <button
            type="button"
            onClick={() => triggerAttackRef.current('realitybend')}
            className="rounded-xl border border-amber-400/45 bg-gradient-to-b from-zinc-900/90 to-black/95 px-4 py-2.5 text-xs sm:text-sm font-bold text-amber-100 shadow-lg hover:border-amber-300 hover:from-amber-950/60 active:scale-95 transition"
          >
            <span className="mr-1.5 rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] text-amber-300">F</span>
            Reality Bend
          </button>

          <button
            type="button"
            onClick={() => triggerAttackRef.current('jackpot')}
            className="rounded-xl border border-cyan-400/45 bg-gradient-to-b from-zinc-900/90 to-black/95 px-4 py-2.5 text-xs sm:text-sm font-bold text-amber-100 shadow-lg hover:border-cyan-300 hover:from-cyan-950/50 active:scale-95 transition"
          >
            <span className="mr-1.5 rounded bg-cyan-400/20 px-1.5 py-0.5 text-[10px] text-cyan-200">G</span>
            Wild Card · Jackpot
          </button>
        </div>

        <div className="pointer-events-none rounded-full border border-white/10 bg-black/55 px-4 py-1 text-[11px] text-zinc-300/90 backdrop-blur-md text-center">
          WASD Fly · Q/C Up/Down · Shift Boost · Drag Orbit · Scroll Zoom
        </div>
      </div>
    </div>
  );
}