import * as THREE from 'three';

// =====================================================================
// PROCEDURAL CANVAS TEXTURES & SPRITES (ZERO EXTERNAL URLS)
// =====================================================================

function createSoftGlowSprite(inner: string, mid: string, outer: string): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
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

function createSmokePuffTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const lobes: Array<[number, number, number, number]> = [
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

function createCrackDecalTexture(isDark: boolean): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;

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

  const drawBranch = (x: number, y: number, angle: number, len: number, width: number, depth: number) => {
    if (depth <= 0 || len < 10) return;
    const steps = 4 + Math.floor(rand() * 3);
    let px = x;
    let py = y;
    const pts: Array<[number, number]> = [[px, py]];
    for (let s = 1; s <= steps; s++) {
      angle += (rand() - 0.5) * 0.65;
      px += Math.cos(angle) * (len / steps);
      py += Math.sin(angle) * (len / steps);
      pts.push([px, py]);
      if (depth > 1 && rand() > 0.55) {
        drawBranch(px, py, angle + (rand() > 0.5 ? 0.65 : -0.65), len * 0.58, width * 0.62, depth - 1);
      }
    }
    ctx.beginPath();
    pts.forEach(([qx, qy], i) => (i === 0 ? ctx.moveTo(qx, qy) : ctx.lineTo(qx, qy)));
    ctx.strokeStyle = isDark ? 'rgba(155, 80, 255, 0.78)' : 'rgba(255, 130, 15, 0.85)';
    ctx.lineWidth = width * 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.beginPath();
    pts.forEach(([qx, qy], i) => (i === 0 ? ctx.moveTo(qx, qy) : ctx.lineTo(qx, qy)));
    ctx.strokeStyle = isDark ? '#f4f6ff' : '#fff7c2';
    ctx.lineWidth = Math.max(1.5, width * 0.65);
    ctx.stroke();

    if (isDark) {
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
  const aC = mk(), aCtx = aC.getContext('2d')!;
  aCtx.fillStyle = '#4A0A14';
  aCtx.fillRect(0, 0, size, size);

  const rC = mk(), rCtx = rC.getContext('2d')!;
  rCtx.fillStyle = '#bfbfbf';
  rCtx.fillRect(0, 0, size, size);

  const nC = mk(), nCtx = nC.getContext('2d')!;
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
  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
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
  const aC = mk(), aCtx = aC.getContext('2d')!;
  aCtx.fillStyle = '#24070C';
  aCtx.fillRect(0, 0, size, size);

  const rC = mk(), rCtx = rC.getContext('2d')!;
  rCtx.fillStyle = '#c4c4c4';
  rCtx.fillRect(0, 0, size, size);

  const nC = mk(), nCtx = nC.getContext('2d')!;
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
  const setup = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const t = new THREE.CanvasTexture(canvas);
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    t.anisotropy = anisotropy;
    return t;
  };
  return { map: setup(aC, true), normalMap: setup(nC, false), roughnessMap: setup(rC, false) };
}

function createHeroFaceTexture(anisotropy = 8): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(38,28,22,0.14)';
  for (let i = 0; i < 650; i++) {
    const rx = 128 + Math.random() * 256;
    const ry = 318 + Math.random() * 145;
    if (Math.hypot((rx - 256) / 145, (ry - 375) / 90) <= 1.0) ctx.fillRect(rx, ry, 2.2, 2.2);
  }
  const drawEye = (cx: number, cy: number) => {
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

function createVoidEyesTexture(anisotropy = 8): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const drawGlowEye = (cx: number, cy: number, dir: number) => {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 98);
    g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
    g.addColorStop(0.25, 'rgba(225,235,255,0.65)');
    g.addColorStop(0.6, 'rgba(160,120,255,0.18)');
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 108, 60, dir * -0.18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - 48, cy + dir * 14);
    ctx.quadraticCurveTo(cx, cy - 26, cx + 48, cy - dir * 14);
    ctx.quadraticCurveTo(cx, cy + 16, cx - 48, cy + dir * 14);
    ctx.closePath();
    ctx.fill();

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

function createKBuckleTexture(anisotropy = 8): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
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

function createRoundedBox(w: number, h: number, d: number, radius: number, mat: THREE.Material, bevelSegments = 6) {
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

function createChunkyHairGroup(hairMat: THREE.Material) {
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
  const segX = 22, segY = 24;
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

function createKHexEmblem(buckleMat: THREE.Material, goldTrimMat: THREE.Material) {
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

function createLightningLine(mat: THREE.LineBasicMaterial, segments = 12) {
  const pts = new Float32Array((segments + 1) * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  const line = new THREE.Line(geo, mat);
  line.visible = false;
  return line;
}

function updateLightningBolt(line: THREE.Line, start: THREE.Vector3, end: THREE.Vector3, jitter = 0.32) {
  const attr = line.geometry.attributes.position as THREE.BufferAttribute;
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

const easeOutExpo = (x: number) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));

// =====================================================================
// KARTIK FIGHTER FACTORY (SHARED BY ARENA & SHOWCASE)
// =====================================================================

export type KartikAction = 'idle' | 'blitz' | 'dome' | 'beam' | 'void';
export type KartikImpactKind = 'blitz' | 'dome' | 'beam' | 'voidAwaken';

export interface KartikInput {
  forward?: number;
  right?: number;
  run?: boolean;
}

export interface KartikFighterOptions {
  scene: THREE.Scene;
  anisotropy?: number;
  arenaRadius?: number;
  scale?: number;
  allowRevert?: boolean;
  onImpact?: (kind: KartikImpactKind, worldPos: THREE.Vector3, isVoid: boolean) => void;
  onVoidChange?: (isVoid: boolean) => void;
  onStateChange?: (state: KartikAction) => void;
}

export interface KartikFighter {
  root: THREE.Group;
  getState: () => KartikAction;
  isVoid: () => boolean;
  isTransforming: () => boolean;
  isBusy: () => boolean;
  triggerAction: (action: KartikAction) => void;
  setPosition: (x: number, z: number, yaw?: number) => void;
  flashHit: (kbX?: number, kbZ?: number) => void;
  setDefeated: (dead: boolean) => void;
  update: (
    rawDt: number,
    t: number,
    camera: THREE.Camera,
    input?: KartikInput
  ) => { shake: number; bloomBoost: number; voidBlend: number };
  dispose: () => void;
}

export function createKartikFighter(opts: KartikFighterOptions): KartikFighter {
  const {
    scene,
    anisotropy = 8,
    arenaRadius = 10.6,
    scale = 0.88,
    allowRevert = false,
    onImpact,
    onVoidChange,
    onStateChange
  } = opts;

  const maroonMaps = createMaroonSuitMaps(anisotropy);
  const darkMaroonMaps = createDarkMaroonMaps(anisotropy);
  const faceTex = createHeroFaceTexture(anisotropy);
  const voidEyesTex = createVoidEyesTexture(anisotropy);
  const buckleTex = createKBuckleTexture(anisotropy);
  const smokeTex = createSmokePuffTexture();
  const solarCrackTex = createCrackDecalTexture(false);
  const voidCrackTex = createCrackDecalTexture(true);
  const fistGlowTex = createSoftGlowSprite('rgba(255,220,145,0.55)', 'rgba(212,165,55,0.18)', 'rgba(0,0,0,0)');

  const texturesToDispose: THREE.Texture[] = [
    maroonMaps.map, maroonMaps.normalMap, maroonMaps.roughnessMap,
    darkMaroonMaps.map, darkMaroonMaps.normalMap, darkMaroonMaps.roughnessMap,
    faceTex, voidEyesTex, buckleTex, smokeTex, solarCrackTex, voidCrackTex, fistGlowTex
  ];

  // === MATERIALS ===
  const maroonSuitMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: maroonMaps.map,
    normalMap: maroonMaps.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: maroonMaps.roughnessMap,
    roughness: 0.72,
    metalness: 0.14,
    envMapIntensity: 0.48
  });
  const darkMaroonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: darkMaroonMaps.map,
    normalMap: darkMaroonMaps.normalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughnessMap: darkMaroonMaps.roughnessMap,
    roughness: 0.76,
    metalness: 0.12,
    envMapIntensity: 0.4,
    side: THREE.DoubleSide
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd9aa3c,
    roughness: 0.24,
    metalness: 0.96,
    envMapIntensity: 1.55
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6b48e, roughness: 0.58, metalness: 0.02 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    transparent: true,
    roughness: 0.54,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x181719, roughness: 0.44, metalness: 0.16 });
  const buckleMat = new THREE.MeshStandardMaterial({
    map: buckleTex,
    transparent: true,
    roughness: 0.28,
    metalness: 0.88,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const voidEyesMat = new THREE.MeshBasicMaterial({
    map: voidEyesTex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  // === ROOT & FX GROUPS ===
  const root = new THREE.Group();
  root.userData.preserveMorphMaterials = true; // Protect smooth VOID color morph from global material enhancer!
  scene.add(root);

  const vfxRoot = new THREE.Group();
  scene.add(vfxRoot);

  const hero = new THREE.Group();
  hero.scale.setScalar(scale);
  root.add(hero);

  const goldSeams: THREE.Mesh[] = [];
  const registerSeam = (mesh: THREE.Mesh) => {
    goldSeams.push(mesh);
    return mesh;
  };

  // Exact leg math: bottom flush at y = 0 in local hero space
  const createLeg = (side: number) => {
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

    return { hip, knee };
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
  kBuckle.position.set(0, 0.055, 0.278);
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

  const createArm = (side: number) => {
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
        map: fistGlowTex,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    fistGlow.scale.set(0.55, 0.55, 1);
    fistGlow.position.set(0, -0.38, 0.02);
    elbow.add(fistGlow);

    return { shoulder, elbow, hand, fistGlow };
  };
  const rightArm = createArm(-1);
  const leftArm = createArm(1);
  torso.add(rightArm.shoulder, leftArm.shoulder);

  const auraLight = new THREE.PointLight(0xd9a83c, 0.85, 10, 1.5);
  auraLight.position.set(0, 1.35 * scale, 0.8);
  root.add(auraLight);

  // Ghost afterimages for Void Rend dash
  const afterimages: Array<{ mesh: THREE.Mesh; life: number }> = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.38 * scale, 1.05 * scale, 6, 12),
      new THREE.MeshBasicMaterial({ color: 0x05020a, transparent: true, opacity: 0, depthWrite: false })
    );
    g.visible = false;
    vfxRoot.add(g);
    afterimages.push({ mesh: g, life: 0 });
  }

  // =====================================================================
  // VFX SYSTEMS
  // =====================================================================

  const crackMatSolar = new THREE.MeshBasicMaterial({ map: solarCrackTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const crackMatVoid = new THREE.MeshBasicMaterial({ map: voidCrackTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const groundCrack = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 6.2), crackMatSolar);
  groundCrack.rotation.x = -Math.PI / 2;
  groundCrack.position.y = 0.025;
  groundCrack.visible = false;
  vfxRoot.add(groundCrack);

  const domeMats = [createFresnelShockShader(0xffc83d), createFresnelShockShader(0xff7700), createFresnelShockShader(0xfff5c0)];
  const domeMeshes = domeMats.map((m) => {
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), m);
    s.visible = false;
    vfxRoot.add(s);
    return s;
  });

  const eclipseMat = createEclipseDomeShader();
  const eclipseDome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 22), eclipseMat);
  eclipseDome.visible = false;
  vfxRoot.add(eclipseDome);

  const blitzConeMat = createFresnelShockShader(0xffd66e);
  const blitzCone = new THREE.Mesh(new THREE.ConeGeometry(1.05, 2.5, 24, 1, true), blitzConeMat);
  blitzCone.rotation.x = Math.PI / 2;
  blitzCone.visible = false;
  vfxRoot.add(blitzCone);

  const ringMats = [
    new THREE.MeshBasicMaterial({ color: 0xffcf5a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
  ];
  const shockRings = ringMats.map((m) => {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.76, 1.0, 44), m);
    r.rotation.x = -Math.PI / 2;
    r.position.y = 0.04;
    r.visible = false;
    vfxRoot.add(r);
    return r;
  });

  // Helios / Oblivion Beam
  const beamGroup = new THREE.Group();
  beamGroup.visible = false;
  vfxRoot.add(beamGroup);

  const beamCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  const beamCore = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.28, 12.5, 16, 1, true), beamCoreMat);
  beamCore.rotation.x = Math.PI / 2;
  beamCore.position.z = 6.25;
  beamGroup.add(beamCore);

  const solarBeamShaderA = createSolarFBMShader();
  const solarBeamShaderB = createSolarFBMShader();
  const beamSheathA = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.62, 12.5, 18, 1, true), solarBeamShaderA);
  beamSheathA.rotation.x = Math.PI / 2;
  beamSheathA.position.z = 6.25;
  const beamSheathB = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.92, 12.5, 18, 1, true), solarBeamShaderB);
  beamSheathB.rotation.x = Math.PI / 2;
  beamSheathB.position.z = 6.25;
  beamGroup.add(beamSheathA, beamSheathB);

  const beamMuzzleRings: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const mr = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.04, 10, 28),
      new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    beamGroup.add(mr);
    beamMuzzleRings.push(mr);
  }

  // Spatial Rift (Void Rend)
  const riftMat = createVoidRiftShader();
  const riftMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4.6), riftMat);
  riftMesh.visible = false;
  vfxRoot.add(riftMesh);

  // Shadow Spikes (Abyssal Eclipse)
  const shadowSpikes: Array<{ mesh: THREE.Mesh; angle: number; radius: number }> = [];
  for (let i = 0; i < 10; i++) {
    const sp = new THREE.Mesh(
      new THREE.ConeGeometry(0.36, 4.0, 5),
      new THREE.MeshStandardMaterial({ color: 0x030106, roughness: 0.9, emissive: 0x2a0854, emissiveIntensity: 0.55 })
    );
    sp.visible = false;
    vfxRoot.add(sp);
    shadowSpikes.push({ mesh: sp, angle: (i / 10) * Math.PI * 2, radius: 2.5 + (i % 3) * 0.8 });
  }

  // Jagged Lightning Bolts
  const goldBoltMat = new THREE.LineBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending });
  const voidBoltMat = new THREE.LineBasicMaterial({ color: 0xf4f6ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending });
  const bolts = Array.from({ length: 6 }, (_, i) => {
    const l = createLightningLine(i < 3 ? goldBoltMat : voidBoltMat, 12);
    vfxRoot.add(l);
    return l;
  });

  // Vacuum Implosion Shell
  const vacuumShellMat = new THREE.MeshBasicMaterial({
    color: 0x06010c,
    transparent: true,
    opacity: 0,
    side: THREE.BackSide,
    depthWrite: false
  });
  const vacuumShell = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 16), vacuumShellMat);
  vacuumShell.visible = false;
  vfxRoot.add(vacuumShell);

  // Instanced Rocks
  const ROCK_COUNT = 32;
  const rockGeo = createJaggedRockGeo();
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x242028, roughness: 0.92, metalness: 0.08, flatShading: true });
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_COUNT);
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  rockInst.frustumCulled = false;
  vfxRoot.add(rockInst);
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

  const spawnRocks = (origin: THREE.Vector3, count: number, speed = 5.5, upward = 6.2, levitateSec = 0) => {
    let spawned = 0;
    for (let i = 0; i < ROCK_COUNT && spawned < count; i++) {
      const r = rocks[i];
      if (r.life > 0) continue;
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.85);
      r.pos.set(origin.x + (Math.random() - 0.5) * 0.8, Math.max(0.18, origin.y), origin.z + (Math.random() - 0.5) * 0.8);
      r.vel.set(Math.cos(a) * sp, upward * (0.55 + Math.random() * 0.7), Math.sin(a) * sp);
      r.angVel.set((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
      r.scale = 0.09 + Math.random() * 0.18;
      r.life = 1.8 + Math.random() * 0.8;
      r.levitate = levitateSec;
      spawned++;
    }
  };

  // Smoke & Sparks pools
  const SMOKE_COUNT = 28;
  const smokePool: Array<{ sp: THREE.Sprite; vel: THREE.Vector3; life: number; maxLife: number }> = [];
  for (let i = 0; i < SMOKE_COUNT; i++) {
    const m = new THREE.SpriteMaterial({ map: smokeTex, color: 0xffc864, transparent: true, opacity: 0, depthWrite: false });
    const s = new THREE.Sprite(m);
    s.visible = false;
    vfxRoot.add(s);
    smokePool.push({ sp: s, vel: new THREE.Vector3(), life: 0, maxLife: 1 });
  }
  const spawnSmoke = (origin: THREE.Vector3, count: number, colorHex: number, speed = 2.4, upward = 1.6, baseScale = 0.9) => {
    let n = 0;
    for (let i = 0; i < SMOKE_COUNT && n < count; i++) {
      const p = smokePool[i];
      if (p.life > 0) continue;
      p.life = 0.6 + Math.random() * 0.55;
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

  const SPARK_COUNT = 48;
  const sparkGeo = new THREE.BoxGeometry(0.036, 0.036, 0.36);
  const sparkPool: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number; maxLife: number }> = [];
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
    vfxRoot.add(mesh);
    sparkPool.push({ mesh, vel: new THREE.Vector3(), life: 0, maxLife: 0.6 });
  }
  const spawnSparks = (origin: THREE.Vector3, count: number, colorHex: number, speed = 8.0, upward = 3.5) => {
    let n = 0;
    for (let i = 0; i < SPARK_COUNT && n < count; i++) {
      const p = sparkPool[i];
      if (p.life > 0) continue;
      p.life = 0.36 + Math.random() * 0.32;
      p.maxLife = p.life;
      p.mesh.position.copy(origin);
      (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
      p.mesh.visible = true;
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.35 + Math.random() * 0.85);
      p.vel.set(Math.cos(a) * sp, upward * (0.4 + Math.random() * 0.85), Math.sin(a) * sp);
      n++;
    }
  };

  // Rising dark ash embers around Kartik when in VOID form
  const ASH_COUNT = 80;
  const ashGeo = new THREE.BufferGeometry();
  const ashPos = new Float32Array(ASH_COUNT * 3);
  for (let i = 0; i < ASH_COUNT; i++) {
    ashPos[i * 3] = (Math.random() - 0.5) * 4.5;
    ashPos[i * 3 + 1] = Math.random() * 4.2;
    ashPos[i * 3 + 2] = (Math.random() - 0.5) * 4.5;
  }
  ashGeo.setAttribute('position', new THREE.BufferAttribute(ashPos, 3));
  const ashCanvas = document.createElement('canvas');
  ashCanvas.width = ashCanvas.height = 64;
  const ashCtx = ashCanvas.getContext('2d')!;
  const ashGrad = ashCtx.createRadialGradient(32, 32, 1, 32, 32, 31);
  ashGrad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  ashGrad.addColorStop(0.4, 'rgba(216,200,255,0.6)');
  ashGrad.addColorStop(1.0, 'rgba(216,200,255,0.0)');
  ashCtx.fillStyle = ashGrad;
  ashCtx.fillRect(0, 0, 64, 64);
  const ashTex = new THREE.CanvasTexture(ashCanvas);
  ashTex.colorSpace = THREE.SRGBColorSpace;
  const ashMat = new THREE.PointsMaterial({
    map: ashTex,
    color: 0xd8c8ff,
    size: 0.14,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const ashPoints = new THREE.Points(ashGeo, ashMat);
  root.add(ashPoints);

  // =====================================================================
  // STATE MACHINE
  // =====================================================================

  let isVoidForm = false;
  let voidUsed = false;
  let voidMorph = 0;
  let voidBlend = 0;
  let transformPhase: 'none' | 'toVoid' | 'toNormal' = 'none';
  let transformElapsed = 0;
  let transformBurstDone = false;
  let combatState: KartikAction = 'idle';
  let attackTimer = 0;
  let impactTriggered = false;
  let crackLife = 0;
  let capeSpringPos = 0;
  let capeSpringVel = 0;
  let capeVacuumPull = 0;
  let heroSquash = 1;
  let hitFlash = 0;
  let knockX = 0;
  let knockZ = 0;
  let defeated = false;
  let beamDamageTicks = 0;

  const _vA = new THREE.Vector3();
  const _vB = new THREE.Vector3();
  const _fwd = new THREE.Vector3();
  const _right = new THREE.Vector3();

  const _cMaroonSuit = new THREE.Color(0xffffff);
  const _cDarkMaroon = new THREE.Color(0xffffff);
  const _cGold = new THREE.Color(0xd9aa3c);
  const _cSkin = new THREE.Color(0xe6b48e);
  const _cVoidBlack = new THREE.Color(0x010102);
  const _cVoidCape = new THREE.Color(0x020104);
  const _cAuraNormal = new THREE.Color(0xffb830);
  const _cAuraVoid = new THREE.Color(0x9c55ff);
  const _cHitRed = new THREE.Color(0xff4433);
  const _cBlack = new THREE.Color(0x000000);

  const clampToArena = () => {
    const d = Math.hypot(root.position.x, root.position.z);
    if (d > arenaRadius) {
      root.position.x = (root.position.x / d) * arenaRadius;
      root.position.z = (root.position.z / d) * arenaRadius;
    }
  };

  const dampJoint = (obj: THREE.Object3D, rx: number, ry: number, rz: number, alpha: number) => {
    obj.rotation.x = THREE.MathUtils.lerp(obj.rotation.x, rx, alpha);
    obj.rotation.y = THREE.MathUtils.lerp(obj.rotation.y, ry, alpha);
    obj.rotation.z = THREE.MathUtils.lerp(obj.rotation.z, rz, alpha);
  };

  const applyMorphVisuals = (m: number, goldFlicker = 1.0) => {
    const clamped = THREE.MathUtils.clamp(m, 0, 1);

    maroonSuitMat.color.copy(_cMaroonSuit).lerp(_cVoidBlack, clamped);
    maroonSuitMat.roughness = THREE.MathUtils.lerp(0.72, 0.95, clamped);
    maroonSuitMat.metalness = THREE.MathUtils.lerp(0.14, 0.0, clamped);
    maroonSuitMat.envMapIntensity = THREE.MathUtils.lerp(0.48, 0.02, clamped);

    darkMaroonMat.color.copy(_cDarkMaroon).lerp(_cVoidCape, clamped);
    darkMaroonMat.roughness = THREE.MathUtils.lerp(0.76, 0.92, clamped);
    darkMaroonMat.metalness = THREE.MathUtils.lerp(0.12, 0.0, clamped);
    darkMaroonMat.envMapIntensity = THREE.MathUtils.lerp(0.4, 0.02, clamped);

    goldTrimMat.color.copy(_cGold).lerp(_cVoidBlack, clamped).multiplyScalar(clamped < 0.85 ? goldFlicker : 1.0);
    goldTrimMat.roughness = THREE.MathUtils.lerp(0.24, 0.95, clamped);
    goldTrimMat.metalness = THREE.MathUtils.lerp(0.96, 0.0, clamped);
    goldTrimMat.envMapIntensity = THREE.MathUtils.lerp(1.55, 0.02, clamped);

    skinMat.color.copy(_cSkin).lerp(_cVoidBlack, clamped);
    skinMat.roughness = THREE.MathUtils.lerp(0.58, 0.95, clamped);

    auraLight.color.copy(_cAuraNormal).lerp(_cAuraVoid, clamped);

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

  const triggerAction = (action: KartikAction) => {
    if (defeated) return;
    if (action === 'idle') {
      hideAllAttackVfx();
      combatState = 'idle';
      transformPhase = 'none';
      onStateChange?.('idle');
      return;
    }
    if (transformPhase !== 'none') return;

    if (action === 'void') {
      if (!allowRevert && voidUsed) return;
      hideAllAttackVfx();
      combatState = 'void';
      attackTimer = 0;
      transformElapsed = 0;
      transformBurstDone = false;
      if (!isVoidForm) {
        voidUsed = true;
        transformPhase = 'toVoid';
      } else if (allowRevert) {
        transformPhase = 'toNormal';
      }
      onStateChange?.('void');
      return;
    }

    hideAllAttackVfx();
    combatState = action;
    attackTimer = 0;
    impactTriggered = false;
    beamDamageTicks = 0;
    onStateChange?.(action);
  };

  const setPosition = (x: number, z: number, yaw = 0) => {
    root.position.set(x, 0, z);
    root.rotation.y = yaw;
  };

  const flashHit = (kbX = 0, kbZ = 0) => {
    hitFlash = 1.0;
    knockX = kbX;
    knockZ = kbZ;
    heroSquash = 0.88;
  };

  const setDefeated = (dead: boolean) => {
    defeated = dead;
    if (dead) {
      hideAllAttackVfx();
      combatState = 'idle';
      transformPhase = 'none';
    }
  };

  const update = (
    rawDt: number,
    simTime: number,
    camera: THREE.Camera,
    input: KartikInput = {}
  ) => {
    const dt = Math.min(0.05, Math.max(0, rawDt));
    let shake = 0;
    let bloomBoost = 0;

    // Update shader clocks
    solarBeamShaderA.uniforms.uTime.value = simTime;
    solarBeamShaderB.uniforms.uTime.value = simTime;
    domeMats.forEach((m) => (m.uniforms.uTime.value = simTime));
    eclipseMat.uniforms.uTime.value = simTime;
    blitzConeMat.uniforms.uTime.value = simTime;
    riftMat.uniforms.uTime.value = simTime;

    // Decay hit knockback & subtle hit tint (zero white-hot blowout!)
    if (hitFlash > 0) {
      hitFlash = Math.max(0, hitFlash - dt * 5.2);
      const eAmt = hitFlash * 0.42;
      maroonSuitMat.emissive.copy(_cBlack).lerp(_cHitRed, eAmt);
      darkMaroonMat.emissive.copy(_cBlack).lerp(_cHitRed, eAmt);
      skinMat.emissive.copy(_cBlack).lerp(_cHitRed, eAmt * 0.8);
    } else {
      maroonSuitMat.emissive.setHex(0x000000);
      darkMaroonMat.emissive.setHex(0x000000);
      skinMat.emissive.setHex(0x000000);
    }

    if (Math.abs(knockX) > 0.05 || Math.abs(knockZ) > 0.05) {
      root.position.x += knockX * dt;
      root.position.z += knockZ * dt;
      knockX *= Math.exp(-7.5 * dt);
      knockZ *= Math.exp(-7.5 * dt);
      clampToArena();
    }

    heroSquash = THREE.MathUtils.lerp(heroSquash, 1.0, Math.min(1, dt * 12.0));
    voidBlend = THREE.MathUtils.lerp(voidBlend, voidMorph, Math.min(1, dt * 10.0));
    ashMat.opacity = voidBlend * 0.82;
    capeVacuumPull = THREE.MathUtils.lerp(capeVacuumPull, 0, Math.min(1, dt * 8));

    const fwdX = Math.sin(root.rotation.y);
    const fwdZ = Math.cos(root.rotation.y);

    if (defeated) {
      hero.position.y = THREE.MathUtils.lerp(hero.position.y, -0.35, Math.min(1, dt * 6));
      dampJoint(torso, 1.38, 0, 0.15, Math.min(1, dt * 6));
      dampJoint(leftArm.shoulder, -0.2, 0, 0.85, Math.min(1, dt * 6));
      dampJoint(rightArm.shoulder, -0.2, 0, -0.85, Math.min(1, dt * 6));
    } else if (transformPhase === 'toVoid') {
      transformElapsed += dt;
      const t = transformElapsed;
      bloomBoost = 0.65;

      if (t < 0.35) {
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
        shake = 0.16;

        if (Math.random() > 0.45) {
          _vA.set(root.position.x + (Math.random() - 0.5) * 1.1, 0.1, root.position.z + (Math.random() - 0.5) * 1.1);
          spawnSmoke(_vA, 1, 0x090312, 0.45, 1.45, 0.75);
        }
      } else if (t < 0.80) {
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
        vacuumShell.position.set(root.position.x, 1.2 * scale, root.position.z);
        vacuumShell.scale.setScalar(Math.max(0.08, (1 - p) * 3.0));
        vacuumShellMat.opacity = Math.sin(p * Math.PI) * 0.68;

        if (Math.random() > 0.25) {
          const ang = Math.random() * Math.PI * 2;
          const rad = 1.8 + (1 - p) * 1.6;
          _vA.set(root.position.x + Math.cos(ang) * rad, 1.3 + (Math.random() - 0.5) * 1.4, root.position.z + Math.sin(ang) * rad);
          spawnSparks(_vA, 1, p > 0.5 ? 0xf4f6ff : 0xffd66e, 1.5, 0.2);
        }
        auraLight.intensity = Math.max(0.08, 0.85 * (1 - p));
        shake = 0.24;
      } else if (t < 0.92) {
        vacuumShell.visible = false;
        if (!transformBurstDone) {
          transformBurstDone = true;
          isVoidForm = true;
          voidMorph = 1.0;
          applyMorphVisuals(1.0, 1.0);
          shake = 0.55;
          heroSquash = 0.86;
          bloomBoost = 1.0;

          _vA.set(root.position.x, 0.16, root.position.z);
          eclipseDome.position.set(root.position.x, 1.1 * scale, root.position.z);
          eclipseDome.scale.setScalar(0.5);
          eclipseDome.visible = true;
          eclipseMat.uniforms.uOpacity.value = 1.0;

          shockRings[0].position.set(root.position.x, 0.05, root.position.z);
          shockRings[0].scale.setScalar(0.7);
          shockRings[0].visible = true;
          ringMats[0].color.setHex(0xf4f6ff);
          ringMats[0].opacity = 0.95;

          spawnRocks(_vA, 22, 6.2, 5.4, 0.4);
          spawnSmoke(_vA, 14, 0x0b0314, 3.8, 2.2, 1.7);
          spawnSparks(_vA, 28, 0xf4f6ff, 9.2, 4.0);

          onVoidChange?.(true);
          onImpact?.('voidAwaken', root.position.clone(), true);
        }
      } else if (t < 1.35) {
        const p = (t - 0.92) / 0.43;
        hero.position.y = THREE.MathUtils.lerp(hero.position.y, 0.48, 0.16);
        dampJoint(torso, -0.18, 0, 0, 0.3);
        dampJoint(head, 0.04, 0, 0.16, 0.34);
        dampJoint(leftArm.shoulder, -0.1, -0.15, 1.25, 0.32);
        dampJoint(leftArm.elbow, -0.35, 0, 0, 0.28);
        dampJoint(rightArm.shoulder, -0.1, 0.15, -1.25, 0.32);
        dampJoint(rightArm.elbow, -0.35, 0, 0, 0.28);
        capeSpringPos = 0.62 * (1 - p * 0.45);

        eclipseDome.scale.setScalar(0.7 + easeOutExpo(p) * 5.8);
        eclipseMat.uniforms.uOpacity.value = Math.max(0, 1 - p * 1.15);
        shockRings[0].scale.addScalar(dt * 15);
        ringMats[0].opacity = Math.max(0, 1 - p * 1.35);
        auraLight.intensity = 1.9 * (1 - p * 0.55);
      } else if (t < 1.72) {
        const p = (t - 1.35) / 0.37;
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
        combatState = 'idle';
        eclipseDome.visible = false;
        shockRings[0].visible = false;
        vacuumShell.visible = false;
        onStateChange?.('idle');
      }
    } else if (transformPhase === 'toNormal') {
      transformElapsed += dt;
      const p = Math.min(1, transformElapsed / 0.85);
      voidMorph = 1.0 - p;
      applyMorphVisuals(voidMorph, 1.0);
      const crouch = Math.sin(p * Math.PI) * -0.16;
      hero.position.y = THREE.MathUtils.lerp(hero.position.y, crouch, 0.22);
      dampJoint(torso, Math.sin(p * Math.PI) * 0.2, 0, 0, 0.22);
      dampJoint(head, Math.sin(p * Math.PI) * 0.22, 0, 0, 0.22);
      if (Math.random() > 0.4 && p < 0.8) {
        _vA.set(root.position.x + (Math.random() - 0.5) * 1.0, 0.9 + Math.random() * 0.9, root.position.z + (Math.random() - 0.5) * 1.0);
        spawnSmoke(_vA, 1, 0x0b0314, 1.8, 1.1, 1.0);
      }
      if (p >= 1) {
        isVoidForm = false;
        voidMorph = 0.0;
        applyMorphVisuals(0.0, 1.0);
        hero.position.y = 0.0;
        transformPhase = 'none';
        combatState = 'idle';
        onVoidChange?.(false);
        onStateChange?.('idle');
      }
    } else if (combatState === 'idle') {
      const inF = input.forward ?? 0;
      const inR = input.right ?? 0;
      const isMoving = Math.abs(inF) > 0.05 || Math.abs(inR) > 0.05;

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
        const spd = input.run ? 6.8 : 4.8;
        root.position.x += dx * spd * dt;
        root.position.z += dz * spd * dt;
        clampToArena();

        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        root.rotation.y += diff * Math.min(1, dt * 11);

        hero.position.y = THREE.MathUtils.lerp(hero.position.y, 0.18 + Math.sin(simTime * 7.5) * 0.04, 0.16);
        dampJoint(torso, 0.28, 0, 0, 0.16);
        dampJoint(head, -0.16, 0, 0, 0.16);
        dampJoint(leftLeg.hip, 0.24, 0, 0, 0.16);
        dampJoint(leftLeg.knee, 0.34, 0, 0, 0.16);
        dampJoint(rightLeg.hip, 0.44, 0, 0, 0.16);
        dampJoint(rightLeg.knee, 0.42, 0, 0, 0.16);
        dampJoint(leftArm.shoulder, 0.34, 0, 0.26, 0.16);
        dampJoint(leftArm.elbow, -0.35, 0, 0, 0.16);
        dampJoint(rightArm.shoulder, 0.34, 0, -0.26, 0.16);
        dampJoint(rightArm.elbow, -0.35, 0, 0, 0.16);
      } else {
        hero.position.y = THREE.MathUtils.lerp(hero.position.y, 0.0, 0.14);
        dampJoint(torso, isVoidForm ? 0.08 : Math.sin(simTime * 1.9) * 0.025, 0, 0, 0.12);
        dampJoint(head, isVoidForm ? 0.12 : 0, isVoidForm ? Math.sin(simTime * 0.8) * 0.08 : 0, isVoidForm ? 0.08 : 0, 0.12);
        dampJoint(leftLeg.hip, 0, 0, 0, 0.14);
        dampJoint(leftLeg.knee, 0, 0, 0, 0.14);
        dampJoint(rightLeg.hip, 0, 0, 0, 0.14);
        dampJoint(rightLeg.knee, 0, 0, 0, 0.14);
        dampJoint(leftArm.shoulder, -0.04, 0, 0.18 + Math.sin(simTime * 1.9) * 0.02, 0.12);
        dampJoint(leftArm.elbow, -0.18, 0, 0, 0.12);
        dampJoint(rightArm.shoulder, -0.04, 0, -0.18 - Math.sin(simTime * 1.9) * 0.02, 0.12);
        dampJoint(rightArm.elbow, -0.18, 0, 0, 0.12);
      }
    } else {
      attackTimer += dt;

      // === SOLAR BLITZ / VOID REND ===
      if (combatState === 'blitz') {
        if (attackTimer < 0.09) {
          const p = attackTimer / 0.09;
          hero.position.y = THREE.MathUtils.lerp(hero.position.y, -0.04, 0.42);
          dampJoint(torso, isVoidForm ? 0.36 : 0.26, -0.85 * p, -0.1, 0.48);
          dampJoint(head, -0.15, 0.65 * p, isVoidForm ? 0.25 : 0, 0.46);
          dampJoint(leftLeg.hip, -0.42, 0, 0, 0.45);
          dampJoint(leftLeg.knee, 0.68, 0, 0, 0.45);
          dampJoint(rightLeg.hip, -0.22, 0, 0, 0.45);
          dampJoint(rightLeg.knee, 0.56, 0, 0, 0.45);
          dampJoint(rightArm.shoulder, 0.52, -0.35, -0.42, 0.48);
          dampJoint(rightArm.elbow, -1.28, 0, 0, 0.48);
          dampJoint(leftArm.shoulder, -0.48, 0.25, 0.35, 0.42);
          dampJoint(leftArm.elbow, -0.82, 0, 0, 0.42);
        } else if (attackTimer < 0.32) {
          const p = easeOutExpo(Math.min(1, (attackTimer - 0.09) / 0.09));
          root.position.x += fwdX * 12.2 * dt;
          root.position.z += fwdZ * 12.2 * dt;
          clampToArena();
          dampJoint(torso, 0.22, THREE.MathUtils.lerp(-0.85, 0.92, p), 0.1, 0.58);
          dampJoint(head, -0.1, -0.45, isVoidForm ? -0.22 : 0, 0.52);
          dampJoint(rightArm.shoulder, -1.52, 0.18, -0.05, 0.62);
          dampJoint(rightArm.elbow, -0.14, 0, 0, 0.62);
          dampJoint(leftArm.shoulder, 0.65, 0, 0.48, 0.45);
          dampJoint(leftArm.elbow, -0.42, 0, 0, 0.45);
          dampJoint(leftLeg.hip, -0.46, 0, 0, 0.45);
          dampJoint(leftLeg.knee, 0.52, 0, 0, 0.45);
          dampJoint(rightLeg.hip, 0.46, 0, 0, 0.45);
          dampJoint(rightLeg.knee, 0.2, 0, 0, 0.45);

          if (!impactTriggered && p > 0.32) {
            impactTriggered = true;
            shake = isVoidForm ? 0.38 : 0.26;
            heroSquash = 0.88;
            bloomBoost = isVoidForm ? 0.55 : 0.35;
            rightArm.hand.getWorldPosition(_vA);
            groundCrack.material = isVoidForm ? crackMatVoid : crackMatSolar;
            groundCrack.position.set(_vA.x + fwdX * 1.1, 0.025, _vA.z + fwdZ * 1.1);
            groundCrack.visible = true;
            crackLife = 2.0;

            if (isVoidForm) {
              riftMesh.position.set(root.position.x + fwdX * 2.0, 1.55 * scale, root.position.z + fwdZ * 2.0);
              riftMesh.rotation.set(0, root.rotation.y, 0.26);
              riftMesh.scale.setScalar(0.15);
              riftMesh.visible = true;
              afterimages.forEach((a, idx) => {
                a.mesh.position.set(root.position.x - fwdX * (0.5 + idx * 0.58), 0.95 * scale, root.position.z - fwdZ * (0.5 + idx * 0.58));
                a.mesh.rotation.y = root.rotation.y;
                (a.mesh.material as THREE.MeshBasicMaterial).opacity = 0.58 - idx * 0.14;
                a.mesh.visible = true;
                a.life = 0.45;
              });
              spawnRocks(_vA, 16, 6.2, 4.2, 0.42);
              spawnSparks(_vA, 22, 0xf4f6ff, 9.0, 3.8);
              spawnSmoke(_vA, 10, 0x0b0314, 3.2, 2.0, 1.45);
            } else {
              blitzCone.visible = true;
              blitzConeMat.uniforms.uOpacity.value = 0.95;
              shockRings[0].visible = true;
              shockRings[0].position.set(_vA.x, 0.05, _vA.z);
              shockRings[0].scale.setScalar(0.7);
              ringMats[0].color.setHex(0xffc83d);
              ringMats[0].opacity = 0.9;
              spawnRocks(_vA, 14, 6.5, 5.2, 0);
              spawnSparks(_vA, 22, 0xffd66e, 9.5, 3.8);
              spawnSmoke(_vA, 8, 0xd8a862, 3.0, 1.6, 1.2);
            }
            onImpact?.('blitz', _vA.clone(), isVoidForm);
          }

          if (!isVoidForm && blitzCone.visible) {
            rightArm.hand.getWorldPosition(_vA);
            blitzCone.position.set(_vA.x + fwdX * 0.45, _vA.y, _vA.z + fwdZ * 0.45);
            blitzCone.lookAt(_vA.x + fwdX * 4, _vA.y, _vA.z + fwdZ * 4);
            blitzConeMat.uniforms.uOpacity.value = Math.max(0, 1 - (attackTimer - 0.09) * 4.5);
            shockRings[0].scale.addScalar(dt * 15);
            ringMats[0].opacity = Math.max(0, ringMats[0].opacity - dt * 3.6);
          }
          if (isVoidForm && riftMesh.visible) {
            riftMesh.scale.lerp(new THREE.Vector3(1.15, 1.15, 1.15), dt * 15);
            riftMat.uniforms.uOpacity.value = 1.0;
          }
          bolts.forEach((b, idx) => {
            if (idx < 3) {
              b.visible = true;
              b.material = isVoidForm ? voidBoltMat : goldBoltMat;
              rightArm.hand.getWorldPosition(_vA);
              _vB.set(_vA.x + (Math.random() - 0.5) * 2.6, Math.max(0.15, _vA.y + (Math.random() - 0.5) * 2.2), _vA.z + (Math.random() - 0.5) * 2.6);
              updateLightningBolt(b, _vA, _vB, 0.35);
            }
          });
        } else if (attackTimer < 0.52) {
          const fp = (attackTimer - 0.32) / 0.2;
          riftMat.uniforms.uOpacity.value = Math.max(0, 1 - fp * 1.4);
          blitzConeMat.uniforms.uOpacity.value = 0;
          bolts.forEach((b) => (b.visible = false));
          dampJoint(torso, 0, THREE.MathUtils.lerp(0.92, 0, fp), 0, 0.34);
          dampJoint(rightArm.shoulder, THREE.MathUtils.lerp(-1.52, -0.04, fp), 0, -0.18, 0.34);
          dampJoint(rightArm.elbow, -0.18, 0, 0, 0.34);
        } else {
          hideAllAttackVfx();
          combatState = 'idle';
          onStateChange?.('idle');
        }
      }

      // === SUPERNOVA DOME / ABYSSAL ECLIPSE ===
      else if (combatState === 'dome') {
        if (attackTimer < 0.42) {
          const p = attackTimer / 0.42;
          hero.position.y = THREE.MathUtils.lerp(hero.position.y, isVoidForm ? 0.85 : 0.58, 0.14);
          dampJoint(torso, isVoidForm ? 0.18 : 0.28, 0, 0, 0.2);
          dampJoint(head, isVoidForm ? 0.32 : -0.18, 0, isVoidForm ? 0.28 : 0, 0.2);
          dampJoint(leftLeg.hip, -0.35, 0, 0, 0.18);
          dampJoint(leftLeg.knee, 0.62, 0, 0, 0.18);
          dampJoint(rightLeg.hip, -0.25, 0, 0, 0.18);
          dampJoint(rightLeg.knee, 0.56, 0, 0, 0.18);
          dampJoint(leftArm.shoulder, -0.8, 0.6, -0.5, 0.2);
          dampJoint(leftArm.elbow, -1.45, 0, 0, 0.2);
          dampJoint(rightArm.shoulder, -0.8, -0.6, 0.5, 0.2);
          dampJoint(rightArm.elbow, -1.45, 0, 0, 0.2);
          if (isVoidForm) auraLight.intensity = Math.max(0.1, 0.55 * (1 - p));
        } else if (attackTimer < 1.2) {
          const ep = (attackTimer - 0.42) / 0.78;
          hero.position.y = THREE.MathUtils.lerp(hero.position.y, isVoidForm ? 0.38 : 0.0, 0.28);
          dampJoint(torso, -0.26, 0, 0, 0.32);
          dampJoint(head, -0.35, 0, 0, 0.26);
          dampJoint(leftArm.shoulder, -0.1, -0.2, 1.45, 0.32);
          dampJoint(leftArm.elbow, -0.25, 0, 0, 0.32);
          dampJoint(rightArm.shoulder, -0.1, 0.2, -1.45, 0.32);
          dampJoint(rightArm.elbow, -0.25, 0, 0, 0.32);
          bloomBoost = 0.85 * (1 - ep * 0.5);

          if (!impactTriggered) {
            impactTriggered = true;
            shake = 0.62;
            heroSquash = 0.84;
            _vA.set(root.position.x, 0.18, root.position.z);
            groundCrack.material = isVoidForm ? crackMatVoid : crackMatSolar;
            groundCrack.position.set(_vA.x, 0.025, _vA.z);
            groundCrack.visible = true;
            crackLife = 2.6;

            if (isVoidForm) {
              eclipseDome.position.set(root.position.x, 0.92 * scale, root.position.z);
              eclipseDome.scale.setScalar(0.6);
              eclipseDome.visible = true;
              shadowSpikes.forEach((s) => {
                s.mesh.position.set(root.position.x + Math.cos(s.angle) * s.radius, -1.8, root.position.z + Math.sin(s.angle) * s.radius);
                s.mesh.visible = true;
              });
              spawnRocks(_vA, 26, 6.2, 5.2, 0.65);
              spawnSmoke(_vA, 16, 0x0b0314, 4.5, 2.8, 1.9);
              spawnSparks(_vA, 26, 0xf4f6ff, 9.5, 4.2);
            } else {
              domeMeshes.forEach((m, i) => {
                m.position.set(root.position.x, 1.1, root.position.z);
                m.scale.setScalar(0.6 + i * 0.28);
                m.visible = true;
              });
              shockRings.forEach((r, i) => {
                r.position.set(root.position.x, 0.05 + i * 0.06, root.position.z);
                r.scale.setScalar(0.8);
                r.visible = true;
                ringMats[i].color.setHex(i === 0 ? 0xffb830 : 0xfff5c0);
                ringMats[i].opacity = 0.95;
              });
              spawnRocks(_vA, 26, 8.2, 7.2, 0);
              spawnSmoke(_vA, 16, 0xe8a84e, 4.8, 2.4, 1.7);
              spawnSparks(_vA, 30, 0xffd66e, 11.0, 5.0);
            }
            onImpact?.('dome', root.position.clone(), isVoidForm);
          }

          if (isVoidForm) {
            const rad = 0.7 + easeOutExpo(ep) * 6.4;
            eclipseDome.scale.setScalar(rad);
            eclipseMat.uniforms.uOpacity.value = Math.max(0, 1 - ep * 0.92);
            shadowSpikes.forEach((s) => {
              s.mesh.position.y = THREE.MathUtils.lerp(s.mesh.position.y, 1.55 * (1 - ep * 0.35), dt * 9);
            });
          } else {
            domeMeshes.forEach((m, i) => {
              const rad = 0.7 + easeOutExpo(Math.min(1, ep * (1.15 - i * 0.14))) * (5.6 + i * 0.95);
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
          onStateChange?.('idle');
        }
      }

      // === HELIOS BEAM / OBLIVION MAW ===
      else if (combatState === 'beam') {
        if (attackTimer < 0.24) {
          dampJoint(torso, isVoidForm ? -0.35 : 0.22, 0, 0, 0.25);
          dampJoint(leftArm.shoulder, -0.7, 0.4, 0.55, 0.24);
          dampJoint(rightArm.shoulder, -0.7, -0.4, -0.55, 0.24);
          dampJoint(leftArm.elbow, -1.1, 0, 0, 0.24);
          dampJoint(rightArm.elbow, -1.1, 0, 0, 0.24);
          hero.position.y = THREE.MathUtils.lerp(hero.position.y, isVoidForm ? 0.5 : 0.0, 0.18);
        } else if (attackTimer < 1.38) {
          if (!impactTriggered) {
            impactTriggered = true;
            beamGroup.visible = true;
            if (isVoidForm) {
              beamCoreMat.color.setHex(0x010002);
              beamCoreMat.blending = THREE.NormalBlending;
            } else {
              beamCoreMat.color.setHex(0xfffbe0);
              beamCoreMat.blending = THREE.AdditiveBlending;
            }
          }
          const tB = (attackTimer - 0.24) / 1.14;
          shake = 0.22;
          bloomBoost = 0.65;

          if (beamDamageTicks === 0 && tB >= 0.12) {
            beamDamageTicks = 1;
            onImpact?.('beam', root.position.clone(), isVoidForm);
          }

          if (isVoidForm) {
            hero.position.y = THREE.MathUtils.lerp(hero.position.y, 0.65, 0.14);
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

          beamGroup.position.set(root.position.x + fwdX * 0.85, (hero.position.y + 1.28) * scale, root.position.z + fwdZ * 0.85);
          beamGroup.rotation.set(0, root.rotation.y, 0);
          const fade = Math.sin(Math.min(1, tB * 1.1) * Math.PI);
          solarBeamShaderA.uniforms.uOpacity.value = isVoidForm ? 0.55 * fade : 0.95 * fade;
          solarBeamShaderB.uniforms.uOpacity.value = isVoidForm ? 0.45 * fade : 0.8 * fade;
          beamSheathA.rotation.y += dt * 7;
          beamSheathB.rotation.y -= dt * 5;
          beamMuzzleRings.forEach((mr, i) => {
            const p = (simTime * 3.8 + i * 0.25) % 1;
            mr.position.z = 0.6 + p * 9.5;
            mr.scale.setScalar(0.85 + p * 1.1);
            (mr.material as THREE.MeshBasicMaterial).color.setHex(isVoidForm ? 0xf4f6ff : 0xffd166);
            (mr.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.75 * fade;
          });

          if (Math.random() > 0.45) {
            const dist = 1.5 + Math.random() * 8.0;
            _vA.set(root.position.x + fwdX * dist, 0.3, root.position.z + fwdZ * dist);
            spawnSparks(_vA, 2, isVoidForm ? 0xf4f6ff : 0xffd66e, 6.2, 3.0);
            spawnSmoke(_vA, 1, isVoidForm ? 0x100422 : 0xffa838, 2.0, 2.2, 0.95);
          }
          bolts.forEach((b, i) => {
            b.visible = true;
            b.material = isVoidForm ? voidBoltMat : goldBoltMat;
            _vA.set(root.position.x + fwdX * 1.0, (hero.position.y + 1.28) * scale, root.position.z + fwdZ * 1.0);
            _vB.set(root.position.x + fwdX * (3.2 + i * 1.4), (hero.position.y + 1.28) * scale + (Math.random() - 0.5) * 1.6, root.position.z + fwdZ * (3.2 + i * 1.4));
            updateLightningBolt(b, _vA, _vB, 0.65);
          });
        } else {
          hideAllAttackVfx();
          combatState = 'idle';
          onStateChange?.('idle');
        }
      }
    }

    // === SQUASH & STRETCH ===
    const invSq = 1 / Math.sqrt(Math.max(0.5, heroSquash));
    hero.scale.set(scale * invSq, scale * heroSquash, scale * invSq);

    // === DYNAMIC CAPE PHYSICS ===
    const movingNow = Math.abs(input.forward ?? 0) > 0.05 || Math.abs(input.right ?? 0) > 0.05;
    const capeTarget = (movingNow ? 0.36 : 0.04) + (combatState === 'beam' ? 0.55 : combatState === 'blitz' ? 0.32 : 0) - capeVacuumPull;
    capeSpringVel += ((capeTarget - capeSpringPos) * 28 - capeSpringVel * 5.0) * dt;
    capeSpringPos += capeSpringVel * dt;
    const capePos = capeGeo.attributes.position as THREE.BufferAttribute;
    const swayAmp = isVoidForm ? 0.14 : movingNow ? 0.13 : 0.045;
    for (let i = 0; i < capePos.count; i++) {
      const bx = capeBasePositions[i * 3], by = capeBasePositions[i * 3 + 1], bz = capeBasePositions[i * 3 + 2];
      const v = Math.min(1, Math.max(0, -by / 1.56));
      const sway = Math.sin(simTime * (isVoidForm ? 6.5 : movingNow ? 7.2 : 2.3) - v * 2.5) * swayAmp * v * v;
      capePos.setXYZ(i, bx, by, bz - capeSpringPos * v * 0.95 + sway);
    }
    capePos.needsUpdate = true;
    capeGeo.computeVertexNormals();

    // === AFTERIMAGES ===
    afterimages.forEach((a) => {
      if (a.life > 0) {
        a.life -= dt;
        (a.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, a.life * 1.1);
        if (a.life <= 0) a.mesh.visible = false;
      }
    });

    // === GROUND CRACK ===
    if (crackLife > 0) {
      crackLife -= dt;
      const op = Math.min(1, crackLife * 0.85);
      crackMatSolar.opacity = op;
      crackMatVoid.opacity = op;
      if (crackLife <= 0) groundCrack.visible = false;
    }

    // === ROCKS ===
    let rocksDirty = false;
    for (let i = 0; i < ROCK_COUNT; i++) {
      const r = rocks[i];
      if (r.life <= 0) {
        _dummy.position.set(0, -20, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        rockInst.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      rocksDirty = true;
      r.life -= dt;
      if (r.levitate > 0) {
        r.levitate -= dt;
        r.vel.y += 4.5 * dt;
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
    if (rocksDirty || simTime < 0.2) rockInst.instanceMatrix.needsUpdate = true;

    // === SMOKE & SPARKS ===
    for (let i = 0; i < SMOKE_COUNT; i++) {
      const p = smokePool[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.sp.visible = false;
        continue;
      }
      p.sp.position.addScaledVector(p.vel, dt);
      p.sp.scale.addScalar(dt * 1.25);
      p.sp.material.opacity = (p.life / p.maxLife) * 0.55;
    }
    for (let i = 0; i < SPARK_COUNT; i++) {
      const p = sparkPool[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= 16 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      if (p.mesh.position.y < 0.04) {
        p.mesh.position.y = 0.04;
        p.vel.y = Math.abs(p.vel.y) * 0.45;
      }
      p.mesh.lookAt(p.mesh.position.x + p.vel.x, p.mesh.position.y + p.vel.y, p.mesh.position.z + p.vel.z);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = p.life / p.maxLife;
    }

    // Rising dark ash embers
    if (voidBlend > 0.05) {
      const ap = ashGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < ASH_COUNT; i++) {
        let y = ap.getY(i) + dt * (0.75 + (i % 3) * 0.22);
        if (y > 4.4) y = 0.05;
        ap.setY(i, y);
      }
      ap.needsUpdate = true;
    }

    if (combatState === 'idle' && transformPhase === 'none') {
      auraLight.intensity = isVoidForm ? 0.95 + Math.sin(simTime * 3.5) * 0.2 : 0.78;
    }

    return { shake, bloomBoost, voidBlend };
  };

  const dispose = () => {
    scene.remove(root);
    scene.remove(vfxRoot);
    texturesToDispose.forEach((t) => t.dispose());
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      }
    });
    vfxRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite || obj instanceof THREE.Line) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      }
    });
    ashTex.dispose();
  };

  return {
    root,
    getState: () => combatState,
    isVoid: () => isVoidForm,
    isTransforming: () => transformPhase !== 'none',
    isBusy: () => combatState !== 'idle' || transformPhase !== 'none',
    triggerAction,
    setPosition,
    flashHit,
    setDefeated,
    update,
    dispose
  };
}
