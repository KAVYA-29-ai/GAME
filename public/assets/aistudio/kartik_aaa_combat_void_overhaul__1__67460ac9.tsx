import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// =====================================================================
// PROCEDURAL CANVAS TEXTURES & SPRITES (ZERO EXTERNAL URLS)
// =====================================================================

function createSoftGlowSprite(inner, mid, outer) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, inner);
  g.addColorStop(0.45, mid);
  g.addColorStop(1.0, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSmokePuffTexture() {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  const lobes = [
    [64, 64, 42, 0.55],
    [48, 56, 30, 0.42],
    [80, 58, 28, 0.42],
    [60, 44, 26, 0.38],
    [66, 80, 28, 0.36]
  ];
  lobes.forEach(([x, y, r, a]) => {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0.0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.55, `rgba(220,220,230,${a * 0.45})`);
    g.addColorStop(1.0, 'rgba(200,200,210,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCrackDecalTexture(isDark) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;

  // Soft crater scorch base
  const scorch = ctx.createRadialGradient(cx, cy, 8, cx, cy, 220);
  if (isDark) {
    scorch.addColorStop(0.0, 'rgba(2, 0, 5, 0.92)');
    scorch.addColorStop(0.5, 'rgba(18, 4, 34, 0.45)');
    scorch.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  } else {
    scorch.addColorStop(0.0, 'rgba(18, 8, 2, 0.85)');
    scorch.addColorStop(0.55, 'rgba(65, 28, 4, 0.35)');
    scorch.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  }
  ctx.fillStyle = scorch;
  ctx.fillRect(0, 0, size, size);

  let seed = isDark ? 913 : 317;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const drawBranch = (x, y, angle, len, width, depth) => {
    if (depth <= 0 || len < 10) return;
    const steps = 4 + Math.floor(rand() * 3);
    let px = x;
    let py = y;
    const pts = [[px, py]];
    for (let s = 1; s <= steps; s++) {
      angle += (rand() - 0.5) * 0.65;
      px += Math.cos(angle) * (len / steps);
      py += Math.sin(angle) * (len / steps);
      pts.push([px, py]);
      if (depth > 1 && rand() > 0.55) {
        drawBranch(px, py, angle + (rand() > 0.5 ? 0.65 : -0.65), len * 0.58, width * 0.62, depth - 1);
      }
    }
    // Outer glow edge
    ctx.beginPath();
    pts.forEach(([qx, qy], i) => (i === 0 ? ctx.moveTo(qx, qy) : ctx.lineTo(qx, qy)));
    ctx.strokeStyle = isDark ? 'rgba(155, 80, 255, 0.78)' : 'rgba(255, 130, 15, 0.85)';
    ctx.lineWidth = width * 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Inner razor core
    ctx.beginPath();
    pts.forEach(([qx, qy], i) => (i === 0 ? ctx.moveTo(qx, qy) : ctx.lineTo(qx, qy)));
    ctx.strokeStyle = isDark ? '#f4f6ff' : '#fff7c2';
    ctx.lineWidth = Math.max(1.5, width * 0.65);
    ctx.stroke();

    if (isDark) {
      // Pitch-black void ink hairline inside
      ctx.beginPath();
      pts.forEach(([qx, qy], i) => (i === 0 ? ctx.moveTo(qx, qy) : ctx.lineTo(qx, qy)));
      ctx.strokeStyle = '#010002';
      ctx.lineWidth = Math.max(1, width * 0.45);
      ctx.stroke();
    }
  };

  const count = 9;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.4;
    drawBranch(cx, cy, a, 120 + rand() * 105, 4.2 + rand() * 3.0, 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMaroonSuitMaps(anisotropy = 8) {
  const size = 256;
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
  };
  const aC = mk(), aCtx = aC.getContext('2d');
  aCtx.fillStyle = '#4A0A14';
  aCtx.fillRect(0, 0, size, size);

  const rC = mk(), rCtx = rC.getContext('2d');
  rCtx.fillStyle = '#bfbfbf';
  rCtx.fillRect(0, 0, size, size);

  const nC = mk(), nCtx = nC.getContext('2d');
  nCtx.fillStyle = '#8080ff';
  nCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    aCtx.fillStyle = y % 4 === 0 ? 'rgba(255,220,220,0.018)' : 'rgba(0,0,0,0.03)';
    aCtx.fillRect(0, y, size, 1);
    nCtx.fillStyle = y % 4 === 0 ? '#8480ff' : '#7c80ff';
    nCtx.fillRect(0, y, size, 1);
  }
  for (let x = 0; x < size; x += 2) {
    aCtx.fillStyle = x % 4 === 0 ? 'rgba(255,220,220,0.014)' : 'rgba(0,0,0,0.025)';
    aCtx.fillRect(x, 0, 1, size);
    rCtx.fillStyle = x % 4 === 0 ? 'rgba(205,205,205,0.3)' : 'rgba(175,175,175,0.3)';
    rCtx.fillRect(x, 0, 1, size);
  }
  const setup = (canvas, isColor) => {
    const t = new THREE.CanvasTexture(canvas);
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    t.anisotropy = anisotropy;
    return t;
  };
  return { map: setup(aC, true), normalMap: setup(nC, false), roughnessMap: setup(rC, false) };
}

function createDarkMaroonMaps(anisotropy = 8) {
  const size = 256;
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return c;
  };
  const aC = mk(), aCtx = aC.getContext('2d');
  aCtx.fillStyle = '#24070C';
  aCtx.fillRect(0, 0, size, size);

  const rC = mk(), rCtx = rC.getContext('2d');
  rCtx.fillStyle = '#c4c4c4';
  rCtx.fillRect(0, 0, size, size);

  const nC = mk(), nCtx = nC.getContext('2d');
  nCtx.fillStyle = '#8080ff';
  nCtx.fillRect(0, 0, size, size);

  for (let i = -size; i < size * 2; i += 4) {
    aCtx.strokeStyle = (i / 4) % 2 === 0 ? 'rgba(255,190,190,0.018)' : 'rgba(0,0,0,0.04)';
    aCtx.lineWidth = 1.5;
    aCtx.beginPath();
    aCtx.moveTo(i, 0);
    aCtx.lineTo(i - size, size);
    aCtx.stroke();

    nCtx.strokeStyle = (i / 4) % 2 === 0 ? '#8582ff' : '#7b7eff';
    nCtx.lineWidth = 1;
    nCtx.beginPath();
    nCtx.moveTo(i, 0);
    nCtx.lineTo(i - size, size);
    nCtx.stroke();
  }
  const setup = (canvas, isColor) => {
    const t = new THREE.CanvasTexture(canvas);
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    t.anisotropy = anisotropy;
    return t;
  };
  return { map: setup(aC, true), normalMap: setup(nC, false), roughnessMap: setup(rC, false) };
}

function createHeroFaceTexture(anisotropy = 8) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(38,28,22,0.14)';
  for (let i = 0; i < 650; i++) {
    const rx = 128 + Math.random() * 256;
    const ry = 318 + Math.random() * 145;
    if (Math.hypot((rx - 256) / 145, (ry - 375) / 90) <= 1.0) ctx.fillRect(rx, ry, 2.2, 2.2);
  }
  const drawEye = (cx, cy) => {
    ctx.fillStyle = '#181412';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 20, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 5, cy - 8, 5.5, 0, Math.PI * 2);
    ctx.fill();
  };
  drawEye(184, 226);
  drawEye(328, 226);

  ctx.strokeStyle = '#1b1614';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(138, 174);
  ctx.lineTo(222, 198);
  ctx.moveTo(374, 174);
  ctx.lineTo(290, 198);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(135,86,56,0.55)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(256, 240);
  ctx.lineTo(252, 282);
  ctx.lineTo(266, 282);
  ctx.stroke();

  ctx.strokeStyle = '#2d1c16';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(206, 336);
  ctx.quadraticCurveTo(256, 326, 306, 336);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createVoidEyesTexture(anisotropy = 8) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const drawGlowEye = (cx, cy, dir) => {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 98);
    g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.25, 'rgba(225,235,255,0.65)');
    g.addColorStop(0.6, 'rgba(160,120,255,0.18)');
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 108, 60, dir * -0.18, 0, Math.PI * 2);
    ctx.fill();

    // Sharp menacing slanted eye core
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - 48, cy + dir * 14);
    ctx.quadraticCurveTo(cx, cy - 26, cx + 48, cy - dir * 14);
    ctx.quadraticCurveTo(cx, cy + 16, cx - 48, cy + dir * 14);
    ctx.closePath();
    ctx.fill();

    // Wispy white mist trail streaming back
    const tG = ctx.createLinearGradient(cx, cy, cx + dir * 150, cy - 28);
    tG.addColorStop(0.0, 'rgba(255,255,255,0.9)');
    tG.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.strokeStyle = tG;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + dir * 24, cy - 4);
    ctx.quadraticCurveTo(cx + dir * 78, cy - 30, cx + dir * 144, cy - 16);
    ctx.stroke();
  };

  drawGlowEye(172, 224, -1);
  drawGlowEye(340, 224, 1);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createKBuckleTexture(anisotropy = 8) {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  const cx = size / 2, cy = size / 2, r = size * 0.42;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#31060D');
  bg.addColorStop(1, '#4A0A14');
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 11;
  ctx.strokeStyle = '#D4A537';
  ctx.stroke();
  ctx.fillStyle = '#D4A537';
  ctx.font = '900 132px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('K', cx + 2, cy + 5);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createSkyDomeTexture() {
  const w = 1024, h = 512;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.0, '#091124');
  g.addColorStop(0.42, '#142347');
  g.addColorStop(0.62, '#2d3f6b');
  g.addColorStop(0.76, '#b87638');
  g.addColorStop(0.84, '#f5b951');
  g.addColorStop(1.0, '#18141a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,248,224,0.8)';
  for (let i = 0; i < 160; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * w, Math.random() * h * 0.48, Math.random() * 1.4 + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createArenaFloorTexture(anisotropy = 8) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const cx = size / 2, cy = size / 2;
  const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, size * 0.5);
  bg.addColorStop(0.0, '#1f2b46');
  bg.addColorStop(0.55, '#141b2d');
  bg.addColorStop(1.0, '#0b0e17');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  [65, 118, 178, 232].forEach((r, idx) => {
    ctx.strokeStyle = idx % 2 === 0 ? 'rgba(255,208,92,0.5)' : 'rgba(92,152,255,0.34)';
    ctx.lineWidth = idx === 0 ? 4 : 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

// =====================================================================
// GLSL SHADER MATERIALS
// =====================================================================

const NOISE_GLSL = `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p *= 2.07;
      a *= 0.5;
    }
    return v;
  }
`;

function createSolarFBMShader() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uSpeed: { value: 3.4 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform float uSpeed;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      ${NOISE_GLSL}
      void main() {
        float n = fbm(vUv * vec2(6.0, 14.0) - vec2(uTime * 0.6, uTime * uSpeed));
        float n2 = fbm(vUv * vec2(11.0, 20.0) + vec2(uTime * 0.9, -uTime * uSpeed * 0.8));
        float plasma = smoothstep(0.22, 0.88, n * 0.62 + n2 * 0.45);
        float rim = pow(1.0 - abs(dot(vNormal, vViewDir)), 1.6);
        float edgeFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
        vec3 col = mix(vec3(1.0, 0.41, 0.0), vec3(1.0, 0.78, 0.24), smoothstep(0.18, 0.6, plasma));
        col = mix(col, vec3(1.0, 0.98, 0.86), smoothstep(0.65, 0.98, plasma));
        float alpha = (plasma * 0.78 + rim * 0.55) * edgeFade * uOpacity;
        gl_FragColor = vec4(col * (1.2 + plasma * 0.7), clamp(alpha, 0.0, 1.0));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

function createFresnelShockShader(colorHex = 0xffc83d) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uHotColor: { value: new THREE.Color(0xfff9db) }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      uniform float uTime;
      ${NOISE_GLSL}
      void main() {
        vUv = uv;
        float disp = (vnoise(uv * 8.0 + uTime * 2.8) - 0.5) * 0.08;
        vec3 p = position + normal * disp;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uColor;
      uniform vec3 uHotColor;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      ${NOISE_GLSL}
      void main() {
        float fres = pow(1.0 - abs(dot(vNormal, vViewDir)), 2.8);
        float n = fbm(vUv * 10.0 + vec2(uTime * 1.4, -uTime * 1.1));
        float streaks = smoothstep(0.42, 0.85, n);
        vec3 col = mix(uColor, uHotColor, fres * 0.75 + streaks * 0.35);
        float alpha = clamp((fres * 1.35 + streaks * 0.35 * fres) * uOpacity, 0.0, 1.0);
        gl_FragColor = vec4(col * 1.5, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

function createVoidRiftShader() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      ${NOISE_GLSL}
      void main() {
        vec2 p = vUv - 0.5;
        float n = fbm(vUv * 7.0 + vec2(uTime * 0.9, -uTime * 0.7));
        float dist = abs(p.x * 2.2) + abs(p.y * 0.85) + (n - 0.5) * 0.28;
        float core = 1.0 - smoothstep(0.06, 0.24, dist);
        float rimWhite = smoothstep(0.16, 0.25, dist) * (1.0 - smoothstep(0.25, 0.36, dist));
        float rimViolet = smoothstep(0.24, 0.38, dist) * (1.0 - smoothstep(0.38, 0.58, dist));
        vec3 col = vec3(0.004, 0.0, 0.008) * core;
        col += vec3(0.95, 0.96, 1.0) * rimWhite * 2.4;
        col += vec3(0.42, 0.08, 0.72) * rimViolet * 1.8;
        float alpha = clamp((core * 0.98 + rimWhite + rimViolet * 0.85) * uOpacity, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide
  });
}

function createEclipseDomeShader() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 }
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      ${NOISE_GLSL}
      void main() {
        float fres = pow(1.0 - abs(dot(vNormal, vViewDir)), 2.2);
        float n = fbm(vUv * 9.0 + vec2(uTime * 0.7, -uTime * 0.5));
        float crack = smoothstep(0.48, 0.52, n) * (1.0 - smoothstep(0.52, 0.56, n));
        vec3 col = vec3(0.01, 0.0, 0.02);
        col += vec3(0.96, 0.97, 1.0) * (crack * 2.8 + pow(fres, 4.0) * 1.6);
        col += vec3(0.36, 0.07, 0.66) * fres * 1.1;
        float alpha = clamp((0.72 + fres * 0.3 + crack * 0.5) * uOpacity, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide
  });
}

// =====================================================================
// GEOMETRY HELPERS
// =====================================================================

function createRoundedBox(w, h, d, radius = 0.055, mat, bevelSegments = 6) {
  const r = Math.min(radius, w * 0.42, h * 0.42, d * 0.42);
  const hw = Math.max(0.005, w / 2 - r);
  const hh = Math.max(0.005, h / 2 - r);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.005, d - r * 2),
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments
  });
  geo.center();
  const uv = geo.attributes.uv;
  const pos = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, pos.getX(i) * 0.65 + 0.5, pos.getY(i) * 0.65 + 0.5);
  }
  uv.needsUpdate = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createChunkyHairGroup(hairMat) {
  const group = new THREE.Group();
  const topCap = createRoundedBox(0.61, 0.24, 0.59, 0.085, hairMat, 7);
  topCap.position.set(0, 0.505, -0.025);
  group.add(topCap);
  const sweepMain = createRoundedBox(0.42, 0.16, 0.2, 0.068, hairMat, 6);
  sweepMain.position.set(-0.075, 0.545, 0.215);
  sweepMain.rotation.set(0.18, 0.1, -0.1);
  group.add(sweepMain);
  const sweepRight = createRoundedBox(0.28, 0.13, 0.18, 0.056, hairMat, 6);
  sweepRight.position.set(0.155, 0.535, 0.195);
  sweepRight.rotation.set(0.14, -0.16, 0.12);
  group.add(sweepRight);
  const backShell = createRoundedBox(0.6, 0.48, 0.22, 0.078, hairMat, 7);
  backShell.position.set(0, 0.34, -0.22);
  group.add(backShell);
  const nape = createRoundedBox(0.54, 0.22, 0.18, 0.065, hairMat, 6);
  nape.position.set(0, 0.145, -0.205);
  group.add(nape);
  const sideGeoL = createRoundedBox(0.115, 0.34, 0.34, 0.042, hairMat, 6);
  sideGeoL.position.set(-0.275, 0.325, -0.055);
  group.add(sideGeoL);
  const sideGeoR = createRoundedBox(0.115, 0.34, 0.34, 0.042, hairMat, 6);
  sideGeoR.position.set(0.275, 0.325, -0.055);
  group.add(sideGeoR);
  return group;
}

function createSmoothCapeGeometry() {
  const segX = 24, segY = 28;
  const geo = new THREE.PlaneGeometry(1.0, 1.0, segX, segY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2;
    const v = 0.5 - pos.getY(i);
    const halfWidth = THREE.MathUtils.lerp(0.46, 0.74, Math.pow(v, 0.9));
    const x = u * halfWidth;
    const y = -v * 1.56;
    const curveZ = -0.29 - Math.pow(v, 1.18) * 0.44 - Math.sin(v * Math.PI) * 0.05;
    const wrapZ = (1.0 - v * 0.55) * (u * u) * 0.09;
    pos.setXYZ(i, x, y, curveZ + wrapZ);
  }
  geo.computeVertexNormals();
  return geo;
}

function createKHexEmblem(buckleMat, goldTrimMat) {
  const group = new THREE.Group();
  const s = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * 0.195, y = Math.sin(a) * 0.195;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  const frameGeo = new THREE.ExtrudeGeometry(s, {
    depth: 0.028, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 3
  });
  frameGeo.center();
  const frame = new THREE.Mesh(frameGeo, goldTrimMat);
  frame.castShadow = true;
  group.add(frame);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.39, 0.39), buckleMat);
  face.position.z = 0.028;
  group.add(face);
  return group;
}

function createJaggedRockGeo() {
  const geo = new THREE.IcosahedronGeometry(1, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    const k = 0.72 + Math.abs(Math.sin(vx * 7.3 + vy * 11.1 + vz * 5.7)) * 0.48;
    pos.setXYZ(i, vx * k, vy * k * 0.82, vz * k);
  }
  geo.computeVertexNormals();
  return geo;
}

function createLightningLine(mat, segments = 12) {
  const pts = new Float32Array((segments + 1) * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  const line = new THREE.Line(geo, mat);
  line.visible = false;
  return line;
}

function updateLightningBolt(line, start, end, jitter = 0.32) {
  const attr = line.geometry.attributes.position;
  const count = attr.count;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const envelope = Math.sin(t * Math.PI);
    const x = THREE.MathUtils.lerp(start.x, end.x, t) + (Math.random() - 0.5) * jitter * envelope;
    const y = THREE.MathUtils.lerp(start.y, end.y, t) + (Math.random() - 0.5) * jitter * envelope;
    const z = THREE.MathUtils.lerp(start.z, end.z, t) + (Math.random() - 0.5) * jitter * envelope;
    attr.setXYZ(i, x, y, z);
  }
  attr.needsUpdate = true;
}

const easeOutExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));

// =====================================================================
// MAIN COMPONENT
// =====================================================================

export default function App() {
  const mountRef = useRef(null);
  const [giOn, setGiOn] = useState(true);
  const [wireframeOn, setWireframeOn] = useState(false);
  const [slowMoOn, setSlowMoOn] = useState(false);
  const [voidMode, setVoidMode] = useState(false);
  const [combatLabel, setCombatLabel] = useState('Idle');
  const [moveState, setMoveState] = useState('Grounded');

  const controlsRef = useRef({
    setGI: () => {},
    setWireframe: () => {},
    setSlowMo: () => {},
    toggleVoid: () => {},
    triggerAttack: () => {},
    setView: () => {},
    resetCamera: () => {}
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const baseBg = new THREE.Color(0x111726);
    const voidBg = new THREE.Color(0x050308);
    scene.background = baseBg.clone();
    scene.fog = new THREE.FogExp2(0x141b2e, 0.017);

    const BASE_FOV = 38;
    const camera = new THREE.PerspectiveCamera(BASE_FOV, width / height, 0.1, 140);
    camera.position.set(0.0, 2.0, 5.6);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.72;

    const anisotropy = renderer.capabilities.getMaxAnisotropy();
    const maroonMaps = createMaroonSuitMaps(anisotropy);
    const darkMaroonMaps = createDarkMaroonMaps(anisotropy);
    const faceTex = createHeroFaceTexture(anisotropy);
    const voidEyesTex = createVoidEyesTexture(anisotropy);
    const buckleTex = createKBuckleTexture(anisotropy);
    const smokeTex = createSmokePuffTexture();
    const solarCrackTex = createCrackDecalTexture(false);
    const voidCrackTex = createCrackDecalTexture(true);

    // === MATERIALS ===
    const maroonSuitMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: maroonMaps.map,
      normalMap: maroonMaps.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: maroonMaps.roughnessMap,
      roughness: 0.75,
      metalness: 0.1,
      envMapIntensity: 0.35
    });
    const darkMaroonMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: darkMaroonMaps.map,
      normalMap: darkMaroonMaps.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughnessMap: darkMaroonMaps.roughnessMap,
      roughness: 0.78,
      metalness: 0.1,
      envMapIntensity: 0.3,
      side: THREE.DoubleSide
    });
    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xd4a537,
      roughness: 0.3,
      metalness: 1.0,
      envMapIntensity: 1.25
    });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6b48e, roughness: 0.62, metalness: 0.02 });
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex, transparent: true, roughness: 0.58, metalness: 0.02,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x181719, roughness: 0.48, metalness: 0.12 });
    const buckleMat = new THREE.MeshStandardMaterial({
      map: buckleTex, transparent: true, roughness: 0.32, metalness: 0.85,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, map: createArenaFloorTexture(anisotropy), roughness: 0.72, metalness: 0.28
    });

    // Horror Void Body (#010102 light-devouring matte black + zero golden seams)
    const voidBodyMat = new THREE.MeshStandardMaterial({ color: 0x010102, roughness: 0.95, metalness: 0.0 });
    const voidCapeMat = new THREE.MeshStandardMaterial({ color: 0x020104, roughness: 0.92, metalness: 0.0, side: THREE.DoubleSide });
    const voidEyesMat = new THREE.MeshBasicMaterial({
      map: voidEyesTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false
    });

    const allMaterials = [
      maroonSuitMat, darkMaroonMat, goldTrimMat, skinMat, faceMat, hairMat, buckleMat, floorMat,
      voidBodyMat, voidCapeMat
    ];

    // === LIGHTING ===
    const hemiLight = new THREE.HemisphereLight(0x8aa8dc, 0x3b221a, 0.95);
    scene.add(hemiLight);
    const keyLight = new THREE.DirectionalLight(0xfff0d4, 1.55);
    keyLight.position.set(4.5, 7.2, 5.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 26;
    const sc = 5.5;
    keyLight.shadow.camera.left = -sc;
    keyLight.shadow.camera.right = sc;
    keyLight.shadow.camera.top = sc;
    keyLight.shadow.camera.bottom = -sc;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const warmRimLight = new THREE.DirectionalLight(0xffb46e, 1.75);
    warmRimLight.position.set(-4.2, 4.0, -4.8);
    scene.add(warmRimLight);
    const rimLight = new THREE.DirectionalLight(0x9fb8ff, 0.8);
    rimLight.position.set(4.0, 3.2, -4.5);
    scene.add(rimLight);
    const auraLight = new THREE.PointLight(0xd4a537, 0.75, 14, 1.6);
    auraLight.position.set(0, 1.4, 0.8);
    scene.add(auraLight);

    // === SKYLINE & ARENA (Same geometry in Normal & VOID) ===
    const skyDomeMat = new THREE.MeshBasicMaterial({ map: createSkyDomeTexture(), side: THREE.BackSide, fog: false });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(58, 36, 24), skyDomeMat);
    scene.add(skyDome);

    const cityGroup = new THREE.Group();
    const bldgMat = new THREE.MeshStandardMaterial({ color: 0x0d1322, roughness: 0.85, metalness: 0.25 });
    const goldWinMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
    const blueWinMat = new THREE.MeshBasicMaterial({ color: 0x6ba8ff });
    let cSeed = 42;
    const cRand = () => ((cSeed = (cSeed * 1664525 + 1013904223) % 4294967296) / 4294967296);
    for (let i = 0; i < 38; i++) {
      const a = (i / 38) * Math.PI * 2 + (cRand() - 0.5) * 0.08;
      const dist = 20 + cRand() * 14;
      const tw = 1.6 + cRand() * 2.8, th = 5 + cRand() * 16, td = 1.6 + cRand() * 2.8;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(tw, th, td), bldgMat);
      tower.position.set(Math.cos(a) * dist, th * 0.5 - 0.5, Math.sin(a) * dist);
      tower.rotation.y = -a + Math.PI / 2;
      cityGroup.add(tower);
      if (cRand() > 0.35) {
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, th * (0.28 + cRand() * 0.35), 0.14),
          cRand() > 0.45 ? goldWinMat : blueWinMat
        );
        strip.position.set(Math.cos(a) * (dist - td * 0.52), th * (0.38 + cRand() * 0.25), Math.sin(a) * (dist - td * 0.52));
        strip.rotation.y = tower.rotation.y;
        cityGroup.add(strip);
      }
    }
    scene.add(cityGroup);

    const floor = new THREE.Mesh(new THREE.CircleGeometry(15, 72), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.2),
      new THREE.MeshBasicMaterial({
        map: createSoftGlowSprite('rgba(0,0,0,0.82)', 'rgba(0,0,0,0.3)', 'rgba(0,0,0,0)'),
        transparent: true, depthWrite: false
      })
    );
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.008;
    scene.add(contactShadow);

    // === HERO RIG (Boot soles grounded flush at y = 0!) ===
    const hero = new THREE.Group();
    scene.add(hero);

    const goldSeams = []; // Track ALL golden seam lines so VOID Form hides them completely!
    const registerSeam = (mesh) => {
      goldSeams.push(mesh);
      return mesh;
    };

    // Exact leg math: hip y = 0.8225, knee offset = -0.43, foot offset = -0.31, foot height = 0.165 => bottom = 0.8225 - 0.43 - 0.31 - 0.0825 = 0.000!
    const createLeg = (side) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.225, 0.8225, 0);

      const hipSphere = new THREE.Mesh(new THREE.SphereGeometry(0.185, 20, 16), maroonSuitMat);
      hipSphere.position.set(0, -0.02, 0);
      hip.add(hipSphere);

      const thigh = createRoundedBox(0.37, 0.44, 0.37, 0.062, maroonSuitMat, 6);
      thigh.position.set(0, -0.21, 0);
      hip.add(thigh);

      const thighSeam = registerSeam(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.34, 0.01), goldTrimMat));
      thighSeam.position.set(0, -0.2, 0.186);
      hip.add(thighSeam);

      const knee = new THREE.Group();
      knee.position.set(0, -0.43, 0);
      hip.add(knee);

      const kneeBand = createRoundedBox(0.392, 0.056, 0.392, 0.018, goldTrimMat, 4);
      knee.add(kneeBand);

      const bootShaft = createRoundedBox(0.38, 0.28, 0.385, 0.056, darkMaroonMat, 6);
      bootShaft.position.set(0, -0.14, 0);
      knee.add(bootShaft);

      const bootLowerTrim = createRoundedBox(0.396, 0.026, 0.4, 0.01, goldTrimMat, 3);
      bootLowerTrim.position.set(0, -0.24, 0);
      knee.add(bootLowerTrim);

      const foot = createRoundedBox(0.395, 0.165, 0.48, 0.055, darkMaroonMat, 6);
      foot.position.set(0, -0.31, 0.055);
      knee.add(foot);

      return { hip, knee, upperMeshes: [hipSphere, thigh], lowerMeshes: [bootShaft, foot], trimMeshes: [kneeBand, bootLowerTrim] };
    };
    const rightLeg = createLeg(-1);
    const leftLeg = createLeg(1);
    hero.add(rightLeg.hip, leftLeg.hip);

    const torso = new THREE.Group();
    torso.position.set(0, 0.8225, 0);
    hero.add(torso);

    const chest = createRoundedBox(0.92, 0.88, 0.5, 0.088, maroonSuitMat, 7);
    chest.position.set(0, 0.45, 0);
    torso.add(chest);

    const centerSeam = registerSeam(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.68, 0.012), goldTrimMat));
    centerSeam.position.set(0, 0.46, 0.251);
    torso.add(centerSeam);

    [-1, 1].forEach((side) => {
      const dSeam = registerSeam(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.52, 0.012), goldTrimMat));
      dSeam.position.set(side * 0.24, 0.46, 0.251);
      dSeam.rotation.z = side * -0.34;
      torso.add(dSeam);

      const bSeam = registerSeam(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.54, 0.012), goldTrimMat));
      bSeam.position.set(side * 0.22, 0.46, -0.251);
      bSeam.rotation.z = side * 0.25;
      torso.add(bSeam);
    });

    const belt = createRoundedBox(0.94, 0.145, 0.52, 0.036, goldTrimMat, 6);
    belt.position.set(0, 0.055, 0);
    torso.add(belt);
    const beltInset = createRoundedBox(0.95, 0.045, 0.528, 0.012, darkMaroonMat, 4);
    beltInset.position.set(0, 0.055, 0);
    torso.add(beltInset);
    const kBuckle = createKHexEmblem(buckleMat, goldTrimMat);
    kBuckle.position.set(0, 0.055, 0.278); // slightly forward to prevent thigh clipping
    torso.add(kBuckle);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.17, 0.18, 24), skinMat);
    neck.position.set(0, 0.9, 0);
    torso.add(neck);

    const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.082, 18, 36), darkMaroonMat);
    collarRing.rotation.x = Math.PI / 2;
    collarRing.scale.set(1.22, 0.92, 0.85);
    collarRing.position.set(0, 0.88, -0.02);
    collarRing.castShadow = true;
    torso.add(collarRing);

    const mantleTrim = registerSeam(new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.02, 12, 36), goldTrimMat));
    mantleTrim.rotation.x = Math.PI / 2;
    mantleTrim.scale.set(1.2, 0.9, 0.9);
    mantleTrim.position.set(0, 0.855, -0.02);
    torso.add(mantleTrim);

    const capeGeo = createSmoothCapeGeometry();
    const capeBasePositions = new Float32Array(capeGeo.attributes.position.array);
    const capeMesh = new THREE.Mesh(capeGeo, darkMaroonMat);
    capeMesh.position.set(0, 0.87, 0.02);
    capeMesh.castShadow = true;
    capeMesh.receiveShadow = true;
    torso.add(capeMesh);

    const head = new THREE.Group();
    head.position.set(0, 0.94, 0);
    torso.add(head);

    const headBox = createRoundedBox(0.54, 0.54, 0.51, 0.135, skinMat, 8);
    headBox.position.set(0, 0.28, 0);
    head.add(headBox);

    const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.44), faceMat);
    facePlane.position.set(0, 0.265, 0.258);
    head.add(facePlane);

    const voidEyesPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.52), voidEyesMat);
    voidEyesPlane.position.set(0, 0.275, 0.268);
    voidEyesPlane.visible = false;
    head.add(voidEyesPlane);

    const hairGroup = createChunkyHairGroup(hairMat);
    head.add(hairGroup);

    const createArm = (side) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.625, 0.74, 0);

      const shoulderPad = new THREE.Mesh(new THREE.SphereGeometry(0.185, 24, 18), goldTrimMat);
      shoulderPad.scale.set(1.06, 0.88, 1.06);
      shoulderPad.position.set(-side * 0.02, 0.02, 0);
      shoulderPad.castShadow = true;
      shoulder.add(shoulderPad);

      const upper = createRoundedBox(0.32, 0.38, 0.32, 0.072, maroonSuitMat, 6);
      upper.position.set(0, -0.18, 0);
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.36, 0);
      shoulder.add(elbow);

      const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.155, 20, 16), maroonSuitMat);
      elbow.add(elbowJoint);

      const cuffTrim = createRoundedBox(0.345, 0.048, 0.345, 0.014, goldTrimMat, 4);
      cuffTrim.position.set(0, -0.03, 0);
      elbow.add(cuffTrim);

      const gauntlet = createRoundedBox(0.325, 0.29, 0.325, 0.068, darkMaroonMat, 6);
      gauntlet.position.set(0, -0.18, 0);
      elbow.add(gauntlet);

      const wristBridge = new THREE.Mesh(new THREE.SphereGeometry(0.125, 20, 16), darkMaroonMat);
      wristBridge.position.set(0, -0.3, 0);
      elbow.add(wristBridge);

      const hand = new THREE.Group();
      hand.position.set(0, -0.38, 0.01);
      const palm = createRoundedBox(0.24, 0.16, 0.18, 0.055, darkMaroonMat, 6);
      const fingers = createRoundedBox(0.22, 0.115, 0.11, 0.046, darkMaroonMat, 6);
      fingers.position.set(0, -0.095, 0.032);
      fingers.rotation.x = 0.42;
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.065, 8, 12), darkMaroonMat);
      thumb.position.set(-side * 0.125, -0.02, 0.058);
      thumb.rotation.set(0.38, 0, side * 0.48);
      hand.add(palm, fingers, thumb);
      elbow.add(hand);

      const fistGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createSoftGlowSprite('rgba(255,220,145,0.5)', 'rgba(212,165,55,0.18)', 'rgba(0,0,0,0)'),
          transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false
        })
      );
      fistGlow.scale.set(0.52, 0.52, 1);
      fistGlow.position.set(0, -0.38, 0.02);
      elbow.add(fistGlow);

      return {
        shoulder, elbow, hand, fistGlow,
        pad: shoulderPad, upper, elbowJoint, cuffTrim,
        darkMeshes: [gauntlet, wristBridge, palm, fingers, thumb]
      };
    };
    const rightArm = createArm(-1);
    const leftArm = createArm(1);
    torso.add(rightArm.shoulder, leftArm.shoulder);

    // Ghost afterimages for Void Rend dash
    const afterimageGroup = new THREE.Group();
    scene.add(afterimageGroup);
    const afterimages = [];
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.38, 1.05, 6, 12),
        new THREE.MeshBasicMaterial({ color: 0x05020a, transparent: true, opacity: 0, depthWrite: false })
      );
      g.visible = false;
      afterimageGroup.add(g);
      afterimages.push({ mesh: g, life: 0 });
    }

    // =====================================================================
    // VFX SYSTEMS (GLSL Domes, Beams, Rifts, Floor Cracks, Rocks, Smoke, Bolts)
    // =====================================================================

    // Solar & Void ground crack decals
    const crackMatSolar = new THREE.MeshBasicMaterial({ map: solarCrackTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const crackMatVoid = new THREE.MeshBasicMaterial({ map: voidCrackTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const groundCrack = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), crackMatSolar);
    groundCrack.rotation.x = -Math.PI / 2;
    groundCrack.position.y = 0.015;
    groundCrack.visible = false;
    scene.add(groundCrack);

    // Supernova 3 layered Fresnel shockwave shells
    const domeMats = [createFresnelShockShader(0xffc83d), createFresnelShockShader(0xff7700), createFresnelShockShader(0xfff5c0)];
    const domeMeshes = domeMats.map((m) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), m);
      s.visible = false;
      scene.add(s);
      return s;
    });

    // Eclipse Domain Dome
    const eclipseMat = createEclipseDomeShader();
    const eclipseDome = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 26), eclipseMat);
    eclipseDome.visible = false;
    scene.add(eclipseDome);

    // Conical air-compression shockwave shell (Solar Blitz)
    const blitzConeMat = createFresnelShockShader(0xffd66e);
    const blitzCone = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.2, 28, 1, true), blitzConeMat);
    blitzCone.rotation.x = Math.PI / 2;
    blitzCone.visible = false;
    scene.add(blitzCone);

    // Ground expanding shockwave rings
    const ringMats = [
      new THREE.MeshBasicMaterial({ color: 0xffcf5a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
    ];
    const shockRings = ringMats.map((m) => {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.76, 1.0, 48), m);
      r.rotation.x = -Math.PI / 2;
      r.position.y = 0.03;
      r.visible = false;
      scene.add(r);
      return r;
    });

    // Multi-layered Helios Overdrive Beam + Oblivion Maw Beam
    const beamGroup = new THREE.Group();
    beamGroup.visible = false;
    scene.add(beamGroup);

    const beamCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    const beamCore = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.24, 14, 16, 1, true), beamCoreMat);
    beamCore.rotation.x = Math.PI / 2;
    beamCore.position.z = 7.0;
    beamGroup.add(beamCore);

    const solarBeamShaderA = createSolarFBMShader();
    const solarBeamShaderB = createSolarFBMShader();
    const beamSheathA = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.56, 14, 20, 1, true), solarBeamShaderA);
    beamSheathA.rotation.x = Math.PI / 2;
    beamSheathA.position.z = 7.0;
    const beamSheathB = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.85, 14, 20, 1, true), solarBeamShaderB);
    beamSheathB.rotation.x = Math.PI / 2;
    beamSheathB.position.z = 7.0;
    beamGroup.add(beamSheathA, beamSheathB);

    const beamMuzzleRings = [];
    for (let i = 0; i < 4; i++) {
      const mr = new THREE.Mesh(
        new THREE.TorusGeometry(0.46, 0.035, 10, 32),
        new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      beamGroup.add(mr);
      beamMuzzleRings.push(mr);
    }

    // Floating Spatial Rift (Void Rend)
    const riftMat = createVoidRiftShader();
    const riftMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.4), riftMat);
    riftMesh.visible = false;
    scene.add(riftMesh);

    // 10 Giant Shadow Spikes (Abyssal Eclipse)
    const spikeGroup = new THREE.Group();
    scene.add(spikeGroup);
    const shadowSpikes = [];
    for (let i = 0; i < 10; i++) {
      const sp = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 3.6, 5),
        new THREE.MeshStandardMaterial({ color: 0x030106, roughness: 0.9, emissive: 0x26064a, emissiveIntensity: 0.45 })
      );
      sp.visible = false;
      spikeGroup.add(sp);
      shadowSpikes.push({ mesh: sp, angle: (i / 10) * Math.PI * 2, radius: 2.3 + (i % 3) * 0.75 });
    }

    // Jagged Lightning Bolts Pool
    const goldBoltMat = new THREE.LineBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending });
    const voidBoltMat = new THREE.LineBasicMaterial({ color: 0xf4f6ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending });
    const bolts = Array.from({ length: 6 }, (_, i) => {
      const l = createLightningLine(i < 3 ? goldBoltMat : voidBoltMat, 14);
      scene.add(l);
      return l;
    });

    // === INSTANCED 3D FRACTURED STONE DEBRIS (Bouncing + Dark Form Reverse Gravity) ===
    const ROCK_COUNT = 40;
    const rockGeo = createJaggedRockGeo();
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x242028, roughness: 0.92, metalness: 0.08, flatShading: true });
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_COUNT);
    rockInst.castShadow = true;
    rockInst.receiveShadow = true;
    scene.add(rockInst);
    const rocks = Array.from({ length: ROCK_COUNT }, () => ({
      pos: new THREE.Vector3(0, -10, 0),
      vel: new THREE.Vector3(),
      rot: new THREE.Euler(),
      angVel: new THREE.Vector3(),
      scale: 0,
      life: 0,
      levitate: 0
    }));
    const _dummy = new THREE.Object3D();

    const spawnRocks = (origin, count, speed = 5.5, upward = 6.2, levitateSec = 0) => {
      let spawned = 0;
      for (let i = 0; i < ROCK_COUNT && spawned < count; i++) {
        const r = rocks[i];
        if (r.life > 0) continue;
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.4 + Math.random() * 0.85);
        r.pos.set(origin.x + (Math.random() - 0.5) * 0.8, Math.max(0.18, origin.y), origin.z + (Math.random() - 0.5) * 0.8);
        r.vel.set(Math.cos(a) * sp, upward * (0.55 + Math.random() * 0.7), Math.sin(a) * sp);
        r.angVel.set((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
        r.scale = 0.08 + Math.random() * 0.16;
        r.life = 2.1 + Math.random() * 0.9;
        r.levitate = levitateSec;
        spawned++;
      }
    };

    // === VOLUMETRIC SMOKE / DARK MIASMA & SPARK STREAKS ===
    const SMOKE_COUNT = 36;
    const smokePool = [];
    for (let i = 0; i < SMOKE_COUNT; i++) {
      const m = new THREE.SpriteMaterial({ map: smokeTex, color: 0xffc864, transparent: true, opacity: 0, depthWrite: false });
      const s = new THREE.Sprite(m);
      s.visible = false;
      scene.add(s);
      smokePool.push({ sp: s, vel: new THREE.Vector3(), life: 0, maxLife: 1, grow: 1.5 });
    }
    const spawnSmoke = (origin, count, colorHex, speed = 2.4, upward = 1.6, baseScale = 0.9) => {
      let n = 0;
      for (let i = 0; i < SMOKE_COUNT && n < count; i++) {
        const p = smokePool[i];
        if (p.life > 0) continue;
        p.life = 0.65 + Math.random() * 0.6;
        p.maxLife = p.life;
        p.sp.position.copy(origin);
        p.sp.material.color.setHex(colorHex);
        p.sp.scale.setScalar(baseScale * (0.7 + Math.random() * 0.6));
        p.sp.visible = true;
        const a = Math.random() * Math.PI * 2;
        p.vel.set(Math.cos(a) * speed * Math.random(), upward * (0.4 + Math.random() * 0.8), Math.sin(a) * speed * Math.random());
        n++;
      }
    };

    // Velocity-stretched sparks pool
    const SPARK_COUNT = 64;
    const sparkPool = [];
    const sparkGeo = new THREE.BoxGeometry(0.032, 0.032, 0.34);
    for (let i = 0; i < SPARK_COUNT; i++) {
      const m = new THREE.MeshBasicMaterial({
        color: 0xffd66e,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(sparkGeo, m);
      mesh.visible = false;
      scene.add(mesh);
      sparkPool.push({ mesh, vel: new THREE.Vector3(), life: 0, maxLife: 0.6 });
    }
    const spawnSparks = (origin, count, colorHex, speed = 8.0, upward = 3.5) => {
      let n = 0;
      for (let i = 0; i < SPARK_COUNT && n < count; i++) {
        const p = sparkPool[i];
        if (p.life > 0) continue;
        p.life = 0.38 + Math.random() * 0.35;
        p.maxLife = p.life;
        p.mesh.position.copy(origin);
        p.mesh.material.color.setHex(colorHex);
        p.mesh.visible = true;
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.85);
        p.vel.set(Math.cos(a) * sp, upward * (0.4 + Math.random() * 0.85), Math.sin(a) * sp);
        n++;
      }
    };

    // Reverse-gravity rising dark ash embers (Void Form)
    const ASH_COUNT = 120;
    const ashGeo = new THREE.BufferGeometry();
    const ashPos = new Float32Array(ASH_COUNT * 3);
    for (let i = 0; i < ASH_COUNT; i++) {
      ashPos[i * 3] = (Math.random() - 0.5) * 14;
      ashPos[i * 3 + 1] = Math.random() * 5.2;
      ashPos[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }
    ashGeo.setAttribute('position', new THREE.BufferAttribute(ashPos, 3));
    const ashMat = new THREE.PointsMaterial({
      color: 0xd8c8ff,
      size: 0.065,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    const ashPoints = new THREE.Points(ashGeo, ashMat);
    scene.add(ashPoints);

    // =====================================================================
    // === COMBAT & FORM STATE MACHINE ===
    // =====================================================================

    let giEnabled = true;
    let slowMoEnabled = false;
    let isVoid = false;
    let voidBlend = 0;
    let voidMorph = 0; // Smooth 0.0 (Normal Maroon/Gold) -> 1.0 (Full Void)
    let transformPhase = 'none'; // 'none' | 'toVoid' | 'toNormal'
    let transformElapsed = 0;
    let transformBurstDone = false;
    let transformTimer = 0;
    let combatState = 'idle'; // 'idle' | 'blitz' | 'dome' | 'beam'
    let attackTimer = 0;
    let impactTriggered = false;
    let hitStopTimer = 0;
    let trauma = 0;
    let fovPunch = 0;
    let crackLife = 0;
    let capeSpringPos = 0;
    let capeSpringVel = 0;
    let capeVacuumPull = 0;
    let heroSquash = 1;
    let attackWeight = 0;
    const _vA = new THREE.Vector3();
    const _vB = new THREE.Vector3();

    // Base color constants for smooth voidMorph interpolation (zero instant snaps)
    const _cMaroonSuit = new THREE.Color(0xffffff);
    const _cDarkMaroon = new THREE.Color(0xffffff);
    const _cGold = new THREE.Color(0xd4a537);
    const _cSkin = new THREE.Color(0xe6b48e);
    const _cVoidBlack = new THREE.Color(0x010102);
    const _cVoidCape = new THREE.Color(0x020104);
    const _cFloorNormal = new THREE.Color(0xffffff);
    const _cFloorVoid = new THREE.Color(0x9b89c9);
    const _cAuraNormal = new THREE.Color(0xffb830);
    const _cAuraVoid = new THREE.Color(0x9c55ff);

    // Vacuum implosion shell (Phase 2 of NORMAL -> VOID)
    const vacuumShellMat = new THREE.MeshBasicMaterial({
      color: 0x06010c,
      transparent: true,
      opacity: 0,
      side: THREE.BackSide,
      depthWrite: false
    });
    const vacuumShell = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), vacuumShellMat);
    vacuumShell.visible = false;
    scene.add(vacuumShell);

    const applyMorphVisuals = (m, goldFlicker = 1.0) => {
      const clamped = THREE.MathUtils.clamp(m, 0, 1);

      maroonSuitMat.color.copy(_cMaroonSuit).lerp(_cVoidBlack, clamped);
      maroonSuitMat.roughness = THREE.MathUtils.lerp(0.75, 0.95, clamped);
      maroonSuitMat.metalness = THREE.MathUtils.lerp(0.1, 0.0, clamped);
      maroonSuitMat.envMapIntensity = THREE.MathUtils.lerp(0.35, 0.02, clamped);

      darkMaroonMat.color.copy(_cDarkMaroon).lerp(_cVoidCape, clamped);
      darkMaroonMat.roughness = THREE.MathUtils.lerp(0.78, 0.92, clamped);
      darkMaroonMat.metalness = THREE.MathUtils.lerp(0.1, 0.0, clamped);
      darkMaroonMat.envMapIntensity = THREE.MathUtils.lerp(0.3, 0.02, clamped);

      goldTrimMat.color.copy(_cGold).lerp(_cVoidBlack, clamped).multiplyScalar(clamped < 0.85 ? goldFlicker : 1.0);
      goldTrimMat.roughness = THREE.MathUtils.lerp(0.3, 0.95, clamped);
      goldTrimMat.metalness = THREE.MathUtils.lerp(1.0, 0.0, clamped);
      goldTrimMat.envMapIntensity = THREE.MathUtils.lerp(1.25, 0.02, clamped);

      skinMat.color.copy(_cSkin).lerp(_cVoidBlack, clamped);
      skinMat.roughness = THREE.MathUtils.lerp(0.62, 0.95, clamped);

      floorMat.color.copy(_cFloorNormal).lerp(_cFloorVoid, clamped * 0.45);
      auraLight.color.copy(_cAuraNormal).lerp(_cAuraVoid, clamped);

      // Smooth fade of gold seams, face decal, K buckle, and glowing Void eyes
      const showNormal = clamped < 0.72;
      goldSeams.forEach((s) => {
        s.visible = showNormal;
      });
      faceMat.opacity = 1.0 - THREE.MathUtils.smoothstep(clamped, 0.25, 0.72);
      facePlane.visible = faceMat.opacity > 0.02;
      buckleMat.opacity = 1.0 - THREE.MathUtils.smoothstep(clamped, 0.25, 0.78);
      kBuckle.visible = buckleMat.opacity > 0.02;

      const eyeOpacity = THREE.MathUtils.smoothstep(clamped, 0.68, 1.0);
      voidEyesMat.opacity = eyeOpacity;
      voidEyesPlane.visible = eyeOpacity > 0.01;
    };

    const applyVoidVisuals = (enable) => {
      voidMorph = enable ? 1.0 : 0.0;
      applyMorphVisuals(voidMorph, 1.0);
    };

    const hideAllAttackVfx = () => {
      domeMeshes.forEach((m) => (m.visible = false));
      eclipseDome.visible = false;
      blitzCone.visible = false;
      shockRings.forEach((r) => (r.visible = false));
      beamGroup.visible = false;
      riftMesh.visible = false;
      shadowSpikes.forEach((s) => (s.mesh.visible = false));
      bolts.forEach((b) => (b.visible = false));
      vacuumShell.visible = false;
    };

    const toggleVoid = () => {
      // Lock out mid-transform spam so limbs, scale, and lights never get stuck
      if (transformPhase !== 'none') return;
      hideAllAttackVfx();
      combatState = 'idle';
      attackTimer = 0;
      transformElapsed = 0;
      transformBurstDone = false;
      transformTimer = 0;
      if (!isVoid) {
        transformPhase = 'toVoid';
        setCombatLabel('Transforming -> VOID');
      } else {
        transformPhase = 'toNormal';
        setCombatLabel('Dispelling VOID');
      }
    };

    const getAttackLabel = (type) => {
      if (isVoid) {
        if (type === 'blitz') return 'Void Rend [Space]';
        if (type === 'dome') return 'Abyssal Eclipse [Q]';
        if (type === 'beam') return 'Oblivion Maw [F]';
      } else {
        if (type === 'blitz') return 'Solar Blitz [Space]';
        if (type === 'dome') return 'Supernova Dome [Q]';
        if (type === 'beam') return 'Helios Beam [F]';
      }
      return 'Idle';
    };

    const triggerAttack = (type) => {
      if (transformPhase !== 'none') return;
      hideAllAttackVfx();
      combatState = type;
      attackTimer = 0;
      impactTriggered = false;
      setCombatLabel(getAttackLabel(type));
    };

    // === CAMERA ORBIT & INPUT ===
    const dom = renderer.domElement;
    let isDragging = false;
    const prev = { x: 0, y: 0 };
    const targetRot = { x: 0.16, y: 0 };
    const currentRot = { x: 0.16, y: 0 };
    let targetZoom = 5.6;
    let currentZoom = 5.6;
    const camFollow = new THREE.Vector3(0, 1.25, 0);
    const keys = {};
    let lastMoving = false;
    const _fwd = new THREE.Vector3();
    const _right = new THREE.Vector3();

    const dampJoint = (obj, rx, ry, rz, alpha) => {
      obj.rotation.x = THREE.MathUtils.lerp(obj.rotation.x, rx, alpha);
      obj.rotation.y = THREE.MathUtils.lerp(obj.rotation.y, ry, alpha);
      obj.rotation.z = THREE.MathUtils.lerp(obj.rotation.z, rz, alpha);
    };

    const onDown = (e) => {
      isDragging = true;
      prev.x = e.clientX;
      prev.y = e.clientY;
    };
    const onMove = (e) => {
      if (!isDragging) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      prev.x = e.clientX;
      prev.y = e.clientY;
      targetRot.y -= dx * 0.0075;
      targetRot.x = THREE.MathUtils.clamp(targetRot.x + dy * 0.006, -0.22, 1.15);
    };
    const onUp = () => {
      isDragging = false;
    };
    const onWheel = (e) => {
      targetZoom = THREE.MathUtils.clamp(targetZoom + e.deltaY * 0.004, 2.8, 13);
    };
    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      keys[k] = true;
      if (k === ' ') {
        e.preventDefault();
        triggerAttack('blitz');
      } else if (k === 'q') {
        triggerAttack('dome');
      } else if (k === 'f') {
        triggerAttack('beam');
      } else if (k === 'e') {
        toggleVoid();
      } else if (k === 't') {
        slowMoEnabled = !slowMoEnabled;
        setSlowMoOn(slowMoEnabled);
      }
    };
    const onKeyUp = (e) => {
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

    controlsRef.current = {
      setGI: (v) => {
        giEnabled = v;
        setGiOn(v);
      },
      setWireframe: (v) => {
        allMaterials.forEach((m) => {
          m.wireframe = v;
        });
        setWireframeOn(v);
      },
      setSlowMo: (v) => {
        slowMoEnabled = v;
        setSlowMoOn(v);
      },
      toggleVoid,
      triggerAttack,
      setView: (yaw) => {
        targetRot.y = yaw;
        targetRot.x = 0.14;
      },
      resetCamera: () => {
        targetRot.x = 0.16;
        targetRot.y = 0;
        targetZoom = 5.6;
      }
    };

    let frameId = 0;
    let lastTime = performance.now();
    let simTime = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      const now = performance.now();
      const rawDt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const timeScale = slowMoEnabled ? 0.32 : 1.0;

      if (hitStopTimer > 0) {
        hitStopTimer -= rawDt;
        renderer.render(scene, camera);
        return;
      }

      const dt = rawDt * timeScale;
      simTime += dt;

      // Update GLSL shader clocks
      solarBeamShaderA.uniforms.uTime.value = simTime;
      solarBeamShaderB.uniforms.uTime.value = simTime;
      domeMats.forEach((m) => (m.uniforms.uTime.value = simTime));
      eclipseMat.uniforms.uTime.value = simTime;
      blitzConeMat.uniforms.uTime.value = simTime;
      riftMat.uniforms.uTime.value = simTime;

      // Decay camera trauma, FOV punch, and squash-and-stretch
      trauma = Math.max(0, trauma - rawDt * 1.9);
      fovPunch = THREE.MathUtils.lerp(fovPunch, 0, rawDt * 7.5);
      heroSquash = THREE.MathUtils.lerp(heroSquash, 1.0, rawDt * 12.0);

      // Environment Eclipse shift for Void Form (smoothly synced to voidMorph)
      voidBlend = THREE.MathUtils.lerp(voidBlend, voidMorph, rawDt * 12.0);
      scene.background.copy(baseBg).lerp(voidBg, voidBlend);
      scene.fog.color.copy(baseBg).lerp(voidBg, voidBlend);
      scene.fog.density = THREE.MathUtils.lerp(0.017, 0.036, voidBlend);
      ashMat.opacity = voidBlend * 0.72;

      // Input movement (locked out cleanly during transformation)
      let inF = 0, inR = 0;
      if (combatState === 'idle' && transformPhase === 'none') {
        if (keys['w'] || keys['arrowup']) inF += 1;
        if (keys['s'] || keys['arrowdown']) inF -= 1;
        if (keys['a'] || keys['arrowleft']) inR -= 1;
        if (keys['d'] || keys['arrowright']) inR += 1;
      }
      const isMoving = inF !== 0 || inR !== 0;
      if (isMoving !== lastMoving) {
        lastMoving = isMoving;
        setMoveState(isMoving ? 'Moving' : 'Grounded');
      }

      const fwdX = Math.sin(hero.rotation.y);
      const fwdZ = Math.cos(hero.rotation.y);
      attackWeight = THREE.MathUtils.lerp(attackWeight, combatState === 'idle' && transformPhase === 'none' ? 0 : 1, 0.2);

      // === 5-STAGE VOID TRANSFORMATION SEQUENCE (scaled by Slow [T]) ===
      capeVacuumPull = THREE.MathUtils.lerp(capeVacuumPull, 0, dt * 8);
      if (transformPhase === 'toVoid') {
        transformElapsed += dt;
        const t = transformElapsed;

        if (t < 0.35) {
          // Phase 1: Dread Stagger / Corruption Grip (0.00s - 0.35s)
          const p = t / 0.35;
          hero.position.y = THREE.MathUtils.lerp(hero.position.y, -0.26, 0.22);
          dampJoint(torso, 0.45 + Math.sin(simTime * 55) * 0.015, -0.14, Math.sin(simTime * 48) * 0.02, 0.28);
          dampJoint(head, 0.48 + Math.sin(simTime * 62) * 0.025, 0.08, 0.06, 0.3);
          dampJoint(leftLeg.hip, -0.45, 0, 0, 0.25);
          dampJoint(leftLeg.knee, 0.72, 0, 0, 0.25);
          dampJoint(rightLeg.hip, -0.35, 0, 0, 0.25);
          dampJoint(rightLeg.knee, 0.62, 0, 0, 0.25);
          dampJoint(rightArm.shoulder, -0.95, 0.55, 0.28, 0.3);
          dampJoint(rightArm.elbow, -1.35, 0, 0, 0.3);
          dampJoint(leftArm.shoulder, 0.32, -0.15, 0.28, 0.24);
          dampJoint(leftArm.elbow, -0.45, 0, 0, 0.24);

          const flicker = Math.sin(t * 72) > 0.2 ? 1.35 : 0.35;
          voidMorph = THREE.MathUtils.lerp(0.0, 0.14, p);
          applyMorphVisuals(voidMorph, flicker);
          trauma = Math.max(trauma, 0.18 + p * 0.14);

          if (Math.random() > 0.45) {
            _vA.set(hero.position.x + (Math.random() - 0.5) * 0.9, 0.08, hero.position.z + (Math.random() - 0.5) * 0.9);
            spawnSmoke(_vA, 1, 0x090312, 0.4, 1.35, 0.65);
          }
        } else if (t < 0.80) {
          // Phase 2: Light Collapse & Vacuum Implosion (0.35s - 0.80s)
          const p = (t - 0.35) / 0.45;
          hero.position.y = THREE.MathUtils.lerp(hero.position.y, 0.62, 0.14);
          dampJoint(torso, THREE.MathUtils.lerp(0.45, -0.32, p), 0, 0, 0.2);
          dampJoint(head, THREE.MathUtils.lerp(0.48, -0.42, p), 0, 0, 0.2);
          dampJoint(leftLeg.hip, 0.18, 0, 0, 0.18);
          dampJoint(leftLeg.knee, 0.28, 0, 0, 0.18);
          dampJoint(rightLeg.hip, 0.12, 0, 0, 0.18);
          dampJoint(rightLeg.knee, 0.24, 0, 0, 0.18);
          dampJoint(leftArm.shoulder, -0.25, -0.2, 0.72 + p * 0.25, 0.2);
          dampJoint(leftArm.elbow, -0.35, 0, 0, 0.2);
          dampJoint(rightArm.shoulder, -0.25, 0.2, -0.72 - p * 0.25, 0.2);
          dampJoint(rightArm.elbow, -0.35, 0, 0, 0.2);

          voidMorph = THREE.MathUtils.lerp(0.14, 0.85, p);
          applyMorphVisuals(voidMorph, 1.0);
          capeVacuumPull = p * 0.38;

          vacuumShell.visible = true;
          vacuumShell.position.set(hero.position.x, hero.position.y + 1.18, hero.position.z);
          vacuumShell.scale.setScalar(Math.max(0.08, (1 - p) * 2.6));
          vacuumShellMat.opacity = Math.sin(p * Math.PI) * 0.68;

          if (Math.random() > 0.25) {
            const ang = Math.random() * Math.PI * 2;
            const rad = 1.6 + (1 - p) * 1.4;
            _vA.set(hero.position.x + Math.cos(ang) * rad, hero.position.y + 1.0 + (Math.random() - 0.5) * 1.4, hero.position.z + Math.sin(ang) * rad);
            spawnSparks(_vA, 1, p > 0.5 ? 0xf4f6ff : 0xffd66e, 1.4, 0.2);
          }
          auraLight.intensity = Math.max(0.05, 0.75 * (1 - p));
          trauma = Math.max(trauma, 0.28 + p * 0.22);
        } else if (t < 0.92) {
          // Phase 3: Peak Blackout & Eclipse Shockwave (0.80s - 0.92s)
          vacuumShell.visible = false;
          if (!transformBurstDone) {
            transformBurstDone = true;
            isVoid = true;
            setVoidMode(true);
            voidMorph = 1.0;
            applyMorphVisuals(1.0, 1.0);
            hitStopTimer = 0.07; // crisp 70ms hit-stop
            trauma = 0.92;
            fovPunch = 9;
            heroSquash = 0.86;

            _vA.set(hero.position.x, 0.16, hero.position.z);
            eclipseDome.position.set(hero.position.x, hero.position.y + 1.1, hero.position.z);
            eclipseDome.scale.setScalar(0.5);
            eclipseDome.visible = true;
            eclipseMat.uniforms.uOpacity.value = 1.0;

            shockRings[0].position.set(hero.position.x, 0.035, hero.position.z);
            shockRings[0].scale.setScalar(0.6);
            shockRings[0].visible = true;
            ringMats[0].color.setHex(0xf4f6ff);
            ringMats[0].opacity = 0.95;

            spawnRocks(_vA, 24, 6.2, 5.4, 0.35);
            spawnSmoke(_vA, 16, 0x0b0314, 3.8, 2.2, 1.5);
            spawnSparks(_vA, 32, 0xf4f6ff, 9.2, 4.0);
          }
        } else if (t < 1.35) {
          // Phase 4: Void Awakening — Head Snap & Aura Eruption (0.92s - 1.35s)
          const p = (t - 0.92) / 0.43;
          hero.position.y = THREE.MathUtils.lerp(hero.position.y, 0.48, 0.16);
          dampJoint(torso, -0.18, 0, 0, 0.3);
          dampJoint(head, 0.04, 0, 0.16, 0.34); // unnatural side tilt locked ahead
          dampJoint(leftArm.shoulder, -0.1, -0.15, 1.25, 0.32);
          dampJoint(leftArm.elbow, -0.35, 0, 0, 0.28);
          dampJoint(rightArm.shoulder, -0.1, 0.15, -1.25, 0.32);
          dampJoint(rightArm.elbow, -0.35, 0, 0, 0.28);
          capeSpringPos = 0.62 * (1 - p * 0.45); // violent backward cape wave blast

          eclipseDome.scale.setScalar(0.6 + easeOutExpo(p) * 5.2);
          eclipseMat.uniforms.uOpacity.value = Math.max(0, 1 - p * 1.15);
          shockRings[0].scale.addScalar(dt * 14);
          ringMats[0].opacity = Math.max(0, 1 - p * 1.35);
          auraLight.intensity = 1.6 * (1 - p * 0.65);
        } else if (t < 1.75) {
          // Phase 5: Menacing Landing & Idle Settle (1.35s - 1.75s)
          const p = (t - 1.35) / 0.40;
          eclipseDome.visible = false;
          shockRings[0].visible = false;
          const absorb = p < 0.45 ? -0.14 * Math.sin((p / 0.45) * Math.PI) : 0;
          hero.position.y = THREE.MathUtils.lerp(hero.position.y, absorb, 0.26);
          dampJoint(torso, THREE.MathUtils.lerp(-0.18, 0.08, p), 0, 0, 0.22);
          dampJoint(head, THREE.MathUtils.lerp(0.04, 0.12, p), 0, THREE.MathUtils.lerp(0.16, 0.08, p), 0.22);
          dampJoint(leftLeg.hip, absorb * 1.6, 0, 0, 0.24);
          dampJoint(leftLeg.knee, Math.abs(absorb) * 2.8, 0, 0, 0.24);
          dampJoint(rightLeg.hip, absorb * 1.6, 0, 0, 0.24);
          dampJoint(rightLeg.knee, Math.abs(absorb) * 2.8, 0, 0, 0.24);
          dampJoint(leftArm.shoulder, -0.04, 0, THREE.MathUtils.lerp(1.25, 0.18, p), 0.22);
          dampJoint(rightArm.shoulder, -0.04, 0, THREE.MathUtils.lerp(-1.25, -0.18, p), 0.22);
        } else {
          hero.position.y = 0.0;
          transformPhase = 'none';
          eclipseDome.visible = false;
          shockRings[0].visible = false;
          vacuumShell.visible = false;
          setCombatLabel('VOID Form [E]');
        }
      } else if (transformPhase === 'toNormal') {
        // Reverse Dispel VOID -> NORMAL (~0.95s)
        transformElapsed += dt;
        const t = transformElapsed;
        const p = Math.min(1, t / 0.95);
        voidMorph = 1.0 - p;
        applyMorphVisuals(voidMorph, 1.0);

        const crouch = Math.sin(p * Math.PI) * -0.18;
        hero.position.y = THREE.MathUtils.lerp(hero.position.y, crouch, 0.22);
        dampJoint(torso, Math.sin(p * Math.PI) * 0.22, 0, 0, 0.22);
        dampJoint(head, Math.sin(p * Math.PI) * 0.26, 0, 0, 0.22);
        dampJoint(leftLeg.hip, crouch * 1.5, 0, 0, 0.22);
        dampJoint(leftLeg.knee, Math.abs(crouch) * 2.5, 0, 0, 0.22);
        dampJoint(rightLeg.hip, crouch * 1.5, 0, 0, 0.22);
        dampJoint(rightLeg.knee, Math.abs(crouch) * 2.5, 0, 0, 0.22);
        dampJoint(leftArm.shoulder, -0.04, 0, 0.18 + Math.sin(p * Math.PI) * 0.25, 0.2);
        dampJoint(rightArm.shoulder, -0.04, 0, -0.18 - Math.sin(p * Math.PI) * 0.25, 0.2);

        if (Math.random() > 0.35 && p < 0.8) {
          _vA.set(hero.position.x + (Math.random() - 0.5) * 0.9, 0.7 + Math.random() * 0.8, hero.position.z + (Math.random() - 0.5) * 0.9);
          spawnSmoke(_vA, 1, 0x0b0314, 1.8, 1.1, 0.95);
        }

        if (t >= 0.95) {
          isVoid = false;
          setVoidMode(false);
          voidMorph = 0.0;
          applyMorphVisuals(0.0, 1.0);
          hero.position.y = 0.0;
          transformPhase = 'none';
          setCombatLabel('Idle');
        }
      } else if (isMoving) {
        camera.getWorldDirection(_fwd);
        _fwd.y = 0;
        if (_fwd.lengthSq() > 1e-5) _fwd.normalize();
        _right.crossVectors(_fwd, THREE.Object3D.DEFAULT_UP).normalize();
        let dx = _fwd.x * inF + _right.x * inR;
        let dz = _fwd.z * inF + _right.z * inR;
        const len = Math.hypot(dx, dz) || 1;
        dx /= len; dz /= len;
        hero.position.x = THREE.MathUtils.clamp(hero.position.x + dx * 4.4 * dt, -9, 9);
        hero.position.z = THREE.MathUtils.clamp(hero.position.z + dz * 4.4 * dt, -9, 9);
        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - hero.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        hero.rotation.y += diff * Math.min(1, dt * 11);

        hero.position.y = THREE.MathUtils.lerp(hero.position.y, 0.24 + Math.sin(simTime * 6) * 0.04, 0.16);
        dampJoint(torso, 0.28, 0, 0, 0.16);
        dampJoint(head, -0.18, 0, 0, 0.16);
        dampJoint(leftLeg.hip, 0.22, 0, 0, 0.16);
        dampJoint(leftLeg.knee, 0.34, 0, 0, 0.16);
        dampJoint(rightLeg.hip, 0.44, 0, 0, 0.16);
        dampJoint(rightLeg.knee, 0.42, 0, 0, 0.16);
        dampJoint(leftArm.shoulder, 0.34, 0, 0.26, 0.16);
        dampJoint(leftArm.elbow, -0.35, 0, 0, 0.16);
        dampJoint(rightArm.shoulder, 0.34, 0, -0.26, 0.16);
        dampJoint(rightArm.elbow, -0.35, 0, 0, 0.16);
      } else if (combatState === 'idle') {
        // Boot soles squarely grounded at y = 0!
        hero.position.y = THREE.MathUtils.lerp(hero.position.y, 0.0, 0.14);
        dampJoint(torso, isVoid ? 0.08 : 0.0 + Math.sin(simTime * 1.9) * 0.02, 0, 0, 0.12);
        dampJoint(head, isVoid ? 0.12 : 0, isVoid ? Math.sin(simTime * 0.8) * 0.08 : 0, isVoid ? 0.08 : 0, 0.12);
        dampJoint(leftLeg.hip, 0, 0, 0, 0.14);
        dampJoint(leftLeg.knee, 0, 0, 0, 0.14);
        dampJoint(rightLeg.hip, 0, 0, 0, 0.14);
        dampJoint(rightLeg.knee, 0, 0, 0, 0.14);
        dampJoint(leftArm.shoulder, -0.04, 0, 0.18 + Math.sin(simTime * 1.9) * 0.02, 0.12);
        dampJoint(leftArm.elbow, -0.18, 0, 0, 0.12);
        dampJoint(rightArm.shoulder, -0.04, 0, -0.18 - Math.sin(simTime * 1.9) * 0.02, 0.12);
        dampJoint(rightArm.elbow, -0.18, 0, 0, 0.12);
      } else {
        attackTimer += dt;

        // =============================================================
        // ATTACK 1: SOLAR BLITZ STRIKE / VOID REND [SPACE]
        // =============================================================
        if (combatState === 'blitz') {
          if (attackTimer < 0.09) {
            const p = attackTimer / 0.09;
            hero.position.y = THREE.MathUtils.lerp(hero.position.y, -0.04, 0.42);
            dampJoint(torso, isVoid ? 0.36 : 0.26, -0.85 * p, -0.1, 0.48);
            dampJoint(head, -0.15, 0.65 * p, isVoid ? 0.25 : 0, 0.46);
            dampJoint(leftLeg.hip, -0.42, 0, 0, 0.45);
            dampJoint(leftLeg.knee, 0.68, 0, 0, 0.45);
            dampJoint(rightLeg.hip, -0.22, 0, 0, 0.45);
            dampJoint(rightLeg.knee, 0.56, 0, 0, 0.45);
            dampJoint(rightArm.shoulder, 0.52, -0.35, -0.42, 0.48);
            dampJoint(rightArm.elbow, -1.28, 0, 0, 0.48);
            dampJoint(leftArm.shoulder, -0.48, 0.25, 0.35, 0.42);
            dampJoint(leftArm.elbow, -0.82, 0, 0, 0.42);
          } else if (attackTimer < 0.30) {
            const p = easeOutExpo(Math.min(1, (attackTimer - 0.09) / 0.08));
            hero.position.x = THREE.MathUtils.clamp(hero.position.x + fwdX * 13.5 * dt, -9, 9);
            hero.position.z = THREE.MathUtils.clamp(hero.position.z + fwdZ * 13.5 * dt, -9, 9);
            dampJoint(torso, 0.22, THREE.MathUtils.lerp(-0.85, 0.92, p), 0.1, 0.58);
            dampJoint(head, -0.1, -0.45, isVoid ? -0.22 : 0, 0.52);
            dampJoint(rightArm.shoulder, -1.52, 0.18, -0.05, 0.62);
            dampJoint(rightArm.elbow, -0.14, 0, 0, 0.62);
            dampJoint(leftArm.shoulder, 0.65, 0, 0.48, 0.45);
            dampJoint(leftArm.elbow, -0.42, 0, 0, 0.45);
            dampJoint(leftLeg.hip, -0.46, 0, 0, 0.45);
            dampJoint(leftLeg.knee, 0.52, 0, 0, 0.45);
            dampJoint(rightLeg.hip, 0.46, 0, 0, 0.45);
            dampJoint(rightLeg.knee, 0.2, 0, 0, 0.45);

            if (!impactTriggered && p > 0.35) {
              impactTriggered = true;
              hitStopTimer = isVoid ? 0.05 : 0.04;
              trauma = isVoid ? 0.85 : 0.72;
              fovPunch = isVoid ? 10 : 7;
              heroSquash = 0.88;
              rightArm.hand.getWorldPosition(_vA);
              groundCrack.material = isVoid ? crackMatVoid : crackMatSolar;
              groundCrack.position.set(_vA.x + fwdX * 1.1, 0.015, _vA.z + fwdZ * 1.1);
              groundCrack.visible = true;
              crackLife = 2.6;

              if (isVoid) {
                riftMesh.position.set(hero.position.x + fwdX * 2.1, 1.55, hero.position.z + fwdZ * 2.1);
                riftMesh.rotation.set(0, hero.rotation.y, 0.26);
                riftMesh.scale.setScalar(0.15);
                riftMesh.visible = true;
                afterimages.forEach((a, idx) => {
                  a.mesh.position.set(hero.position.x - fwdX * (0.45 + idx * 0.55), 0.95, hero.position.z - fwdZ * (0.45 + idx * 0.55));
                  a.mesh.rotation.y = hero.rotation.y;
                  a.mesh.material.opacity = 0.58 - idx * 0.14;
                  a.mesh.visible = true;
                  a.life = 0.45;
                });
                spawnRocks(_vA, 22, 6.2, 4.2, 0.45);
                spawnSparks(_vA, 26, 0xf4f6ff, 9.0, 3.8);
                spawnSmoke(_vA, 12, 0x0b0314, 3.2, 2.0, 1.35);
              } else {
                blitzCone.visible = true;
                blitzConeMat.uniforms.uOpacity.value = 0.95;
                shockRings[0].visible = true;
                shockRings[0].position.set(_vA.x, 0.04, _vA.z);
                shockRings[0].scale.setScalar(0.6);
                ringMats[0].color.setHex(0xffc83d);
                ringMats[0].opacity = 0.9;
                spawnRocks(_vA, 22, 6.5, 5.4, 0);
                spawnSparks(_vA, 28, 0xffd66e, 9.5, 3.8);
                spawnSmoke(_vA, 10, 0xd8a862, 3.0, 1.6, 1.1);
              }
            }
            if (!isVoid && blitzCone.visible) {
              rightArm.hand.getWorldPosition(_vA);
              blitzCone.position.set(_vA.x + fwdX * 0.4, _vA.y, _vA.z + fwdZ * 0.4);
              blitzCone.lookAt(_vA.x + fwdX * 4, _vA.y, _vA.z + fwdZ * 4);
              blitzConeMat.uniforms.uOpacity.value = Math.max(0, 1 - (attackTimer - 0.09) * 4.8);
              shockRings[0].scale.addScalar(dt * 16);
              ringMats[0].opacity = Math.max(0, ringMats[0].opacity - dt * 3.6);
            }
            if (isVoid && riftMesh.visible) {
              riftMesh.scale.lerp(new THREE.Vector3(1.15, 1.15, 1.15), dt * 16);
              riftMat.uniforms.uOpacity.value = 1.0;
            }
            // Lightning bolts snapping around fist/rift
            bolts.forEach((b, idx) => {
              if (idx < 3) {
                b.visible = true;
                b.material = isVoid ? voidBoltMat : goldBoltMat;
                rightArm.hand.getWorldPosition(_vA);
                _vB.set(_vA.x + (Math.random() - 0.5) * 2.6, Math.max(0.1, _vA.y + (Math.random() - 0.5) * 2.2), _vA.z + (Math.random() - 0.5) * 2.6);
                updateLightningBolt(b, _vA, _vB, 0.35);
              }
            });
          } else if (attackTimer < 0.52) {
            const fp = (attackTimer - 0.30) / 0.22;
            riftMat.uniforms.uOpacity.value = Math.max(0, 1 - fp * 1.4);
            blitzConeMat.uniforms.uOpacity.value = 0;
            bolts.forEach((b) => (b.visible = false));
            dampJoint(torso, 0, THREE.MathUtils.lerp(0.92, 0, fp), 0, 0.34);
            dampJoint(rightArm.shoulder, THREE.MathUtils.lerp(-1.52, -0.04, fp), 0, -0.18, 0.34);
            dampJoint(rightArm.elbow, -0.18, 0, 0, 0.34);
          } else {
            hideAllAttackVfx();
            combatState = 'idle';
            setCombatLabel(isVoid ? 'VOID Form [E]' : 'Idle');
          }
        }

        // =============================================================
        // ATTACK 2: SUPERNOVA DOME / ABYSSAL ECLIPSE [Q]
        // =============================================================
        else if (combatState === 'dome') {
          if (attackTimer < 0.46) {
            const p = attackTimer / 0.46;
            hero.position.y = THREE.MathUtils.lerp(hero.position.y, isVoid ? 0.95 : 0.65, 0.12);
            dampJoint(torso, isVoid ? 0.18 : 0.28, 0, 0, 0.2);
            dampJoint(head, isVoid ? 0.32 : -0.18, 0, isVoid ? 0.28 : 0, 0.2);
            dampJoint(leftLeg.hip, -0.35, 0, 0, 0.18);
            dampJoint(leftLeg.knee, 0.62, 0, 0, 0.18);
            dampJoint(rightLeg.hip, -0.25, 0, 0, 0.18);
            dampJoint(rightLeg.knee, 0.56, 0, 0, 0.18);
            dampJoint(leftArm.shoulder, -0.8, 0.6, -0.5, 0.2);
            dampJoint(leftArm.elbow, -1.45, 0, 0, 0.2);
            dampJoint(rightArm.shoulder, -0.8, -0.6, 0.5, 0.2);
            dampJoint(rightArm.elbow, -1.45, 0, 0, 0.2);
            if (isVoid) auraLight.intensity = Math.max(0.1, 0.5 * (1 - p));
          } else if (attackTimer < 1.25) {
            const ep = (attackTimer - 0.46) / 0.79;
            hero.position.y = THREE.MathUtils.lerp(hero.position.y, isVoid ? 0.42 : 0.0, 0.28);
            dampJoint(torso, -0.26, 0, 0, 0.32);
            dampJoint(head, -0.35, 0, 0, 0.26);
            dampJoint(leftArm.shoulder, -0.1, -0.2, 1.45, 0.32);
            dampJoint(leftArm.elbow, -0.25, 0, 0, 0.32);
            dampJoint(rightArm.shoulder, -0.1, 0.2, -1.45, 0.32);
            dampJoint(rightArm.elbow, -0.25, 0, 0, 0.32);

            if (!impactTriggered) {
              impactTriggered = true;
              hitStopTimer = isVoid ? 0.075 : 0.06;
              trauma = 0.95;
              fovPunch = isVoid ? 12 : 9;
              heroSquash = 0.84;
              _vA.set(hero.position.x, 0.15, hero.position.z);
              groundCrack.material = isVoid ? crackMatVoid : crackMatSolar;
              groundCrack.position.set(_vA.x, 0.015, _vA.z);
              groundCrack.visible = true;
              crackLife = 3.2;

              if (isVoid) {
                eclipseDome.position.set(hero.position.x, 0.8, hero.position.z);
                eclipseDome.scale.setScalar(0.5);
                eclipseDome.visible = true;
                shadowSpikes.forEach((s) => {
                  s.mesh.position.set(hero.position.x + Math.cos(s.angle) * s.radius, -1.8, hero.position.z + Math.sin(s.angle) * s.radius);
                  s.mesh.visible = true;
                });
                spawnRocks(_vA, 34, 6.2, 5.2, 0.7);
                spawnSmoke(_vA, 22, 0x0b0314, 4.5, 2.8, 1.8);
                spawnSparks(_vA, 32, 0xf4f6ff, 9.5, 4.2);
              } else {
                domeMeshes.forEach((m, i) => {
                  m.position.set(hero.position.x, 0.9, hero.position.z);
                  m.scale.setScalar(0.5 + i * 0.25);
                  m.visible = true;
                });
                shockRings.forEach((r, i) => {
                  r.position.set(hero.position.x, 0.04 + i * 0.06, hero.position.z);
                  r.scale.setScalar(0.7);
                  r.visible = true;
                  ringMats[i].color.setHex(i === 0 ? 0xffb830 : 0xfff5c0);
                  ringMats[i].opacity = 0.95;
                });
                spawnRocks(_vA, 35, 8.2, 7.2, 0);
                spawnSmoke(_vA, 20, 0xe8a84e, 4.8, 2.4, 1.55);
                spawnSparks(_vA, 36, 0xffd66e, 11.0, 5.0);
              }
            }

            if (isVoid) {
              const rad = 0.6 + easeOutExpo(ep) * 5.8;
              eclipseDome.scale.setScalar(rad);
              eclipseMat.uniforms.uOpacity.value = Math.max(0, 1 - ep * 0.92);
              shadowSpikes.forEach((s) => {
                s.mesh.position.y = THREE.MathUtils.lerp(s.mesh.position.y, 1.35 * (1 - ep * 0.35), dt * 9);
              });
            } else {
              domeMeshes.forEach((m, i) => {
                const rad = 0.6 + easeOutExpo(Math.min(1, ep * (1.15 - i * 0.14))) * (5.2 + i * 0.85);
                m.scale.setScalar(rad);
                domeMats[i].uniforms.uOpacity.value = Math.max(0, (1 - ep) * 1.1);
              });
              shockRings.forEach((r, i) => {
                r.scale.addScalar(dt * (12 + i * 4));
                ringMats[i].opacity = Math.max(0, 1 - ep * 1.25);
              });
              auraLight.intensity = 3.2 * (1 - ep * 0.65);
            }
          } else {
            hideAllAttackVfx();
            combatState = 'idle';
            setCombatLabel(isVoid ? 'VOID Form [E]' : 'Idle');
          }
        }

        // =============================================================
        // ATTACK 3: HELIOS OVERDRIVE BEAM / OBLIVION MAW [F]
        // =============================================================
        else if (combatState === 'beam') {
          if (attackTimer < 0.28) {
            dampJoint(torso, isVoid ? -0.35 : 0.22, 0, 0, 0.25);
            dampJoint(leftArm.shoulder, -0.7, 0.4, 0.55, 0.24);
            dampJoint(rightArm.shoulder, -0.7, -0.4, -0.55, 0.24);
            dampJoint(leftArm.elbow, -1.1, 0, 0, 0.24);
            dampJoint(rightArm.elbow, -1.1, 0, 0, 0.24);
            hero.position.y = THREE.MathUtils.lerp(hero.position.y, isVoid ? 0.55 : 0.0, 0.18);
          } else if (attackTimer < 1.55) {
            if (!impactTriggered) {
              impactTriggered = true;
              hitStopTimer = 0.055;
              fovPunch = isVoid ? -8 : 7;
              beamGroup.visible = true;
              if (isVoid) {
                beamCoreMat.color.setHex(0x010002);
                beamCoreMat.blending = THREE.NormalBlending;
              } else {
                beamCoreMat.color.setHex(0xfffbe0);
                beamCoreMat.blending = THREE.AdditiveBlending;
              }
            }
            const tB = (attackTimer - 0.28) / 1.27;
            trauma = 0.35 + Math.sin(simTime * 35) * 0.08;
            // Braced recoil pose (Normal) vs Terrifying arched levitation (Void)
            if (isVoid) {
              hero.position.y = THREE.MathUtils.lerp(hero.position.y, 0.72, 0.14);
              dampJoint(torso, -0.38, Math.sin(simTime * 38) * 0.04, 0, 0.28);
              dampJoint(leftArm.shoulder, -1.15, 0.35, 0.95, 0.28);
              dampJoint(rightArm.shoulder, -1.15, -0.35, -0.95, 0.28);
            } else {
              hero.position.y = 0.0;
              dampJoint(torso, 0.28, Math.sin(simTime * 32) * 0.03, 0, 0.28);
              dampJoint(leftLeg.hip, -0.42, 0, 0, 0.26);
              dampJoint(leftLeg.knee, 0.62, 0, 0, 0.26);
              dampJoint(rightLeg.hip, 0.48, 0, 0, 0.26);
              dampJoint(rightLeg.knee, 0.15, 0, 0, 0.26);
              dampJoint(leftArm.shoulder, -1.52, -0.18, 0.18, 0.3);
              dampJoint(rightArm.shoulder, -1.52, 0.18, -0.18, 0.3);
              dampJoint(leftArm.elbow, -0.18, 0, 0, 0.3);
              dampJoint(rightArm.elbow, -0.18, 0, 0, 0.3);
            }

            beamGroup.position.set(hero.position.x + fwdX * 0.7, hero.position.y + 1.28, hero.position.z + fwdZ * 0.7);
            beamGroup.rotation.set(0, hero.rotation.y, 0);
            const fade = Math.sin(Math.min(1, tB * 1.15) * Math.PI);
            solarBeamShaderA.uniforms.uOpacity.value = isVoid ? 0.45 * fade : 0.95 * fade;
            solarBeamShaderB.uniforms.uOpacity.value = isVoid ? 0.35 * fade : 0.8 * fade;
            beamSheathA.rotation.y += dt * 7;
            beamSheathB.rotation.y -= dt * 5;
            beamMuzzleRings.forEach((mr, i) => {
              const p = ((simTime * 3.8 + i * 0.25) % 1);
              mr.position.z = 0.6 + p * 10.5;
              mr.scale.setScalar(0.85 + p * 1.1);
              mr.material.color.setHex(isVoid ? 0xf4f6ff : 0xffd166);
              mr.material.opacity = (1 - p) * 0.75 * fade;
            });

            // Floor scar + crackling sparks along beam path
            if (Math.random() > 0.38) {
              const dist = 1.5 + Math.random() * 8.5;
              _vA.set(hero.position.x + fwdX * dist, 0.25, hero.position.z + fwdZ * dist);
              spawnSparks(_vA, 2, isVoid ? 0xf4f6ff : 0xffd66e, 6.2, 3.0);
              spawnSmoke(_vA, 1, isVoid ? 0x100422 : 0xffa838, 2.0, 2.2, 0.9);
            }
            bolts.forEach((b, i) => {
              b.visible = true;
              b.material = isVoid ? voidBoltMat : goldBoltMat;
              _vA.set(hero.position.x + fwdX * 0.9, hero.position.y + 1.28, hero.position.z + fwdZ * 0.9);
              _vB.set(hero.position.x + fwdX * (3.5 + i * 1.4), hero.position.y + 1.28 + (Math.random() - 0.5) * 1.6, hero.position.z + fwdZ * (3.5 + i * 1.4));
              updateLightningBolt(b, _vA, _vB, 0.65);
            });
          } else {
            hideAllAttackVfx();
            combatState = 'idle';
            setCombatLabel(isVoid ? 'VOID Form [E]' : 'Idle');
          }
        }
      }

      // === SQUASH & STRETCH ===
      hero.scale.set(1 / Math.sqrt(heroSquash), heroSquash, 1 / Math.sqrt(heroSquash));

      // === DYNAMIC CAPE PHYSICS ===
      const capeTarget = (isMoving ? 0.36 : 0.04) + (combatState === 'beam' ? 0.55 : combatState === 'blitz' ? 0.32 : 0) - capeVacuumPull;
      capeSpringVel += ((capeTarget - capeSpringPos) * 28 - capeSpringVel * 5.0) * dt;
      capeSpringPos += capeSpringVel * dt;
      const capePos = capeGeo.attributes.position;
      const swayAmp = isVoid ? 0.14 : isMoving ? 0.13 : 0.045;
      for (let i = 0; i < capePos.count; i++) {
        const bx = capeBasePositions[i * 3], by = capeBasePositions[i * 3 + 1], bz = capeBasePositions[i * 3 + 2];
        const v = Math.min(1, Math.max(0, -by / 1.56));
        const sway = Math.sin(simTime * (isVoid ? 6.5 : isMoving ? 7.2 : 2.3) - v * 2.5) * swayAmp * v * v;
        capePos.setXYZ(i, bx, by, bz - capeSpringPos * v * 0.95 + sway);
      }
      capePos.needsUpdate = true;
      capeGeo.computeVertexNormals();

      // === UPDATE AFTERIMAGES ===
      afterimages.forEach((a) => {
        if (a.life > 0) {
          a.life -= dt;
          a.mesh.material.opacity = Math.max(0, a.life * 1.1);
          if (a.life <= 0) a.mesh.visible = false;
        }
      });

      // === UPDATE GROUND CRACK FADE ===
      if (crackLife > 0) {
        crackLife -= dt;
        const op = Math.min(1, crackLife * 0.85);
        crackMatSolar.opacity = op;
        crackMatVoid.opacity = op;
        if (crackLife <= 0) groundCrack.visible = false;
      }

      // === UPDATE INSTANCED 3D ROCKS (BOUNCE + DARK FORM REVERSE GRAVITY) ===
      for (let i = 0; i < ROCK_COUNT; i++) {
        const r = rocks[i];
        if (r.life <= 0) {
          _dummy.position.set(0, -20, 0);
          _dummy.scale.setScalar(0.001);
          _dummy.updateMatrix();
          rockInst.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        r.life -= dt;
        if (r.levitate > 0) {
          r.levitate -= dt;
          r.vel.y += 4.5 * dt; // Eerie reverse gravity float!
          r.vel.multiplyScalar(0.96);
        } else {
          r.vel.y -= 26 * dt;
        }
        r.pos.addScaledVector(r.vel, dt);
        if (r.pos.y < r.scale) {
          r.pos.y = r.scale;
          r.vel.y = Math.abs(r.vel.y) * 0.36;
          r.vel.x *= 0.82;
          r.vel.z *= 0.82;
        }
        r.rot.x += r.angVel.x * dt;
        r.rot.y += r.angVel.y * dt;
        r.rot.z += r.angVel.z * dt;
        _dummy.position.copy(r.pos);
        _dummy.rotation.copy(r.rot);
        _dummy.scale.setScalar(r.scale * Math.min(1, r.life * 1.4));
        _dummy.updateMatrix();
        rockInst.setMatrixAt(i, _dummy.matrix);
      }
      rockInst.instanceMatrix.needsUpdate = true;

      // === UPDATE SMOKE & SPARKS ===
      for (let i = 0; i < SMOKE_COUNT; i++) {
        const p = smokePool[i];
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) { p.sp.visible = false; continue; }
        p.sp.position.addScaledVector(p.vel, dt);
        p.sp.scale.addScalar(dt * 1.25);
        p.sp.material.opacity = (p.life / p.maxLife) * 0.55;
      }
      for (let i = 0; i < SPARK_COUNT; i++) {
        const p = sparkPool[i];
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) { p.mesh.visible = false; continue; }
        p.vel.y -= 16 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        if (p.mesh.position.y < 0.04) {
          p.mesh.position.y = 0.04;
          p.vel.y = Math.abs(p.vel.y) * 0.45;
        }
        p.mesh.lookAt(p.mesh.position.x + p.vel.x, p.mesh.position.y + p.vel.y, p.mesh.position.z + p.vel.z);
        p.mesh.material.opacity = p.life / p.maxLife;
      }

      // Rising Dark Ash Embers
      if (voidBlend > 0.05) {
        const ap = ashGeo.attributes.position;
        for (let i = 0; i < ASH_COUNT; i++) {
          let y = ap.getY(i) + dt * (0.65 + (i % 3) * 0.2);
          if (y > 5.4) y = 0.05;
          ap.setY(i, y);
        }
        ap.needsUpdate = true;
      }

      // === CAMERA JUICE (Shake + FOV Punch) ===
      currentRot.x += (targetRot.x - currentRot.x) * 0.1;
      currentRot.y += (targetRot.y - currentRot.y) * 0.1;
      currentZoom += (targetZoom - currentZoom) * 0.1;
      camFollow.x = THREE.MathUtils.lerp(camFollow.x, hero.position.x, 0.12);
      camFollow.z = THREE.MathUtils.lerp(camFollow.z, hero.position.z, 0.12);
      camFollow.y = THREE.MathUtils.lerp(camFollow.y, hero.position.y + 1.25, 0.12);

      const shake = trauma * trauma * 0.3;
      camera.fov = BASE_FOV + fovPunch;
      camera.updateProjectionMatrix();
      camera.position.set(
        camFollow.x + Math.sin(currentRot.y) * Math.cos(currentRot.x) * currentZoom + shake * (Math.random() - 0.5),
        Math.max(0.55, Math.sin(currentRot.x) * currentZoom + camFollow.y + shake * (Math.random() - 0.5)),
        camFollow.z + Math.cos(currentRot.y) * Math.cos(currentRot.x) * currentZoom
      );
      camera.lookAt(camFollow);

      contactShadow.position.set(hero.position.x, 0.008, hero.position.z);
      auraLight.position.set(hero.position.x, hero.position.y + 1.35, hero.position.z + 0.7);
      if (combatState === 'idle') auraLight.intensity = giEnabled ? (isVoid ? 0.55 : 0.75) : 0.25;
      hemiLight.intensity = giEnabled ? (isVoid ? 0.42 : 0.95) : 0.28;
      keyLight.intensity = isVoid ? 0.65 : 1.55;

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
      envRT.dispose();
      pmrem.dispose();
      if (dom.parentNode) dom.parentNode.removeChild(dom);
      renderer.dispose();
    };
  }, []);

  return (
    <div className="relative w-full h-screen overflow-hidden select-none bg-[#101114] text-amber-50 font-sans">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing touch-none" />

      {/* Top-Left HUD */}
      <div className="fixed top-4 left-4 px-4 py-2.5 rounded-xl bg-black/55 backdrop-blur-md border border-amber-300/30 shadow-xl pointer-events-none">
        <div className="text-xs font-bold tracking-[0.2em] uppercase text-amber-300">
          {voidMode ? 'Kartik — VOID Sovereign' : 'Kartik — Maroon Sovereign'}
        </div>
        <div className="text-[10px] text-amber-100/75 mt-0.5">
          {combatLabel} · {moveState} · WASD Move · Drag Orbit · Scroll Zoom
        </div>
      </div>

      {/* Top-Right Quick Silhouette Views */}
      <div className="fixed top-4 right-4 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-black/55 backdrop-blur-md border border-white/15 shadow-lg">
        <button type="button" onClick={() => controlsRef.current.setView(0)} className="px-2.5 py-1 rounded-lg text-[10px] font-semibold uppercase tracking-wide bg-white/10 hover:bg-amber-400/30 text-amber-100 transition">Front 0°</button>
        <button type="button" onClick={() => controlsRef.current.setView(Math.PI / 2)} className="px-2.5 py-1 rounded-lg text-[10px] font-semibold uppercase tracking-wide bg-white/10 hover:bg-amber-400/30 text-amber-100 transition">Side 90°</button>
        <button type="button" onClick={() => controlsRef.current.setView(Math.PI)} className="px-2.5 py-1 rounded-lg text-[10px] font-semibold uppercase tracking-wide bg-white/10 hover:bg-amber-400/30 text-amber-100 transition">Back 180°</button>
      </div>

      {/* Bottom Action Bar */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 flex flex-wrap items-center justify-center gap-1.5 px-3 py-2 rounded-2xl bg-black/65 backdrop-blur-md border border-amber-400/25 shadow-2xl max-w-[96vw]">
        <button type="button" onClick={() => controlsRef.current.triggerAttack('blitz')} className={`px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase border transition ${voidMode ? 'bg-violet-900/50 hover:bg-violet-700/60 border-violet-300/70 text-violet-100' : 'bg-amber-500/30 hover:bg-amber-400/45 border-amber-300/60 text-amber-100'}`}>
          {voidMode ? 'Void Rend [Space]' : 'Solar Blitz [Space]'}
        </button>
        <button type="button" onClick={() => controlsRef.current.triggerAttack('dome')} className={`px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase border transition ${voidMode ? 'bg-purple-950/70 hover:bg-purple-800/70 border-purple-300/70 text-purple-100' : 'bg-yellow-500/25 hover:bg-yellow-400/40 border-yellow-300/60 text-yellow-100'}`}>
          {voidMode ? 'Abyssal Eclipse [Q]' : 'Supernova [Q]'}
        </button>
        <button type="button" onClick={() => controlsRef.current.triggerAttack('beam')} className={`px-3 py-1.5 rounded-xl text-[11px] font-bold uppercase border transition ${voidMode ? 'bg-zinc-900/90 hover:bg-violet-950 border-white/60 text-white' : 'bg-rose-700/40 hover:bg-rose-600/55 border-rose-300/60 text-rose-100'}`}>
          {voidMode ? 'Oblivion Maw [F]' : 'Helios Beam [F]'}
        </button>
        <button type="button" onClick={() => controlsRef.current.toggleVoid()} className={`px-3.5 py-1.5 rounded-xl text-[11px] font-bold uppercase border transition ${voidMode ? 'bg-violet-600/50 border-violet-200/90 text-white shadow-lg shadow-violet-900/50' : 'bg-zinc-900/80 hover:bg-violet-900/40 border-violet-400/50 text-violet-100'}`}>
          {voidMode ? 'VOID: ON [E]' : 'VOID [E]'}
        </button>

        <div className="w-px h-5 bg-white/15 mx-1" />

        <button type="button" onClick={() => controlsRef.current.setSlowMo(!slowMoOn)} className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition ${slowMoOn ? 'bg-amber-400/30 border-amber-300/70 text-amber-100' : 'bg-white/5 border-white/10 text-stone-300 hover:bg-white/10'}`}>
          {slowMoOn ? 'Slow: ON' : 'Slow [T]'}
        </button>
        <button type="button" onClick={() => controlsRef.current.setGI(!giOn)} className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition ${giOn ? 'bg-amber-400/25 border-amber-300/60 text-amber-100' : 'bg-white/5 border-white/10 text-stone-300'}`}>
          {giOn ? 'GI: ON' : 'GI: OFF'}
        </button>
        <button type="button" onClick={() => controlsRef.current.setWireframe(!wireframeOn)} className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition ${wireframeOn ? 'bg-white/20 border-white/40 text-white' : 'bg-white/5 border-white/10 text-stone-300'}`}>
          {wireframeOn ? 'Wire: ON' : 'Wire: OFF'}
        </button>
        <button type="button" onClick={() => controlsRef.current.resetCamera()} className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-white/5 hover:bg-white/15 border border-white/10 text-stone-200 transition">
          Reset Cam
        </button>
      </div>
    </div>
  );
}