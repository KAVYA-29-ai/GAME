import * as THREE from 'three';
import { createSculptedFeatherGeometry } from './geometry';
import { createJudgmentAudio } from './JudgmentAudio';
import { ShadowEnemyHandles } from './ShadowEnemy';

export type JudgmentPhase =
  | 'idle'
  | 'charge'
  | 'expand'
  | 'eyes'
  | 'rings'
  | 'ringCharge'
  | 'beams'
  | 'finish'
  | 'end';

export interface JudgmentUiState {
  active: boolean;
  phase: JudgmentPhase;
  titleVisible: boolean;
  dimOpacity: number;
  flashOpacity: number;
  cooldownRemaining: number;
}

export interface JudgmentFrameOutput {
  active: boolean;
  wingFold: number; // -1 fold tightly inward, +1 snap wide open, 0 normal
  ringSpeedMult: number;
  enemyHitIntensity: number;
  hideWorldFactor: number; // 1 = completely hide grey studio floor/backdrop
  cameraOverride: {
    active: boolean;
    pos: THREE.Vector3;
    lookAt: THREE.Vector3;
    shake: number;
  };
  bloomCapFactor: number;
}

export interface HeavensJudgmentHandles {
  start: (currentCamPos: THREE.Vector3, currentLookAt: THREE.Vector3) => boolean;
  cancel: () => void;
  isActive: () => boolean;
  getCooldownRemaining: () => number;
  update: (time: number, dt: number, seraphPos: THREE.Vector3) => JudgmentFrameOutput;
  dispose: () => void;
}

// Sequence timing (total = 5.9s: 2.0s startup before beams + 2.0s beams + 1.2s finish + 0.7s shatter)
const T_CHARGE_END = 0.45;
const T_EXPAND_END = 0.90;
const T_EYES_END = 1.35;
const T_RINGS_END = 1.75;
const T_RING_CHARGE_END = 2.0; // 2.0s startup matching Blood Domain
const T_BEAMS_END = 4.0; // 2.0s thick shader beams + lightning + impacts
const T_FINISH_END = 5.2; // 1.2s sky magic circle + huge finish beam
const DURATION = 5.9; // 0.7s glass shatter end
const COOLDOWN_SEC = 0.0;

const EYE_COUNT = 12; // Only 12 bigger flying eyes in a wide arc
const LIGHTNING_REFRESH_SEC = 0.08;

// Pre-allocated math helpers (zero GC in render loop)
const _dummy = new THREE.Object3D();
const _wingDummy = new THREE.Object3D();
const _wingMat4 = new THREE.Matrix4();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _dir = new THREE.Vector3();
const _perpA = new THREE.Vector3();
const _perpB = new THREE.Vector3();
const _toCam = new THREE.Vector3();
const _side = new THREE.Vector3();
const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _endCamStart = new THREE.Vector3();
const _endLookStart = new THREE.Vector3();

/**
 * Procedural high-res Magic Circle CanvasTexture matching the reference image:
 * 2 concentric double-ring bands, crisp geometric runes between them, and an inscribed star.
 */
function createMagicCircleTexture(innerVariant = false, isDark = false): THREE.CanvasTexture {
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Subtle soft golden aura behind the linework (restrained so bloom stays crisp)
  const bg = ctx.createRadialGradient(cx, cy, size * 0.02, cx, cy, size * 0.49);
  bg.addColorStop(0.0, 'rgba(255, 224, 130, 0.22)');
  bg.addColorStop(0.45, 'rgba(232, 178, 64, 0.08)');
  bg.addColorStop(0.84, 'rgba(218, 160, 48, 0.11)');
  bg.addColorStop(1.0, 'rgba(218, 160, 48, 0.0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
  ctx.fill();

  const drawGlowStroke = (fn: () => void, width: number, color = '#ffe394', glowBlur = 12) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(255, 198, 72, 0.85)';
    ctx.shadowBlur = glowBlur;
    ctx.beginPath();
    fn();
    ctx.stroke();
    ctx.restore();
  };

  // Outer concentric circle pair
  const rOuter = size * 0.455;
  const rOuterIn = size * 0.432;
  drawGlowStroke(() => ctx.arc(cx, cy, rOuter, 0, Math.PI * 2), 6, '#fff0be', 14);
  drawGlowStroke(() => ctx.arc(cx, cy, rOuterIn, 0, Math.PI * 2), 3, '#f5c75d', 8);

  // Fine compass tick marks around outer perimeter
  drawGlowStroke(() => {
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const len = i % 6 === 0 ? 18 : 8;
      ctx.moveTo(cx + Math.cos(a) * (rOuter + 2), cy + Math.sin(a) * (rOuter + 2));
      ctx.lineTo(cx + Math.cos(a) * (rOuter + len), cy + Math.sin(a) * (rOuter + len));
    }
  }, 2.2, '#ffd97a', 4);

  // Inner concentric circle pair
  const rInner = size * 0.315;
  const rInnerIn = size * 0.292;
  drawGlowStroke(() => ctx.arc(cx, cy, rInner, 0, Math.PI * 2), 5.5, '#fff0be', 12);
  drawGlowStroke(() => ctx.arc(cx, cy, rInnerIn, 0, Math.PI * 2), 2.8, '#f0be4e', 8);

  // Crisp celestial rune glyphs inside the ring band between rInner and rOuterIn
  const runeCount = innerVariant ? 32 : 24;
  const rMid = (rInner + rOuterIn) * 0.5;
  ctx.save();
  ctx.strokeStyle = '#ffebb0';
  ctx.shadowColor = 'rgba(255, 194, 66, 0.9)';
  ctx.shadowBlur = 8;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  for (let i = 0; i < runeCount; i++) {
    const a = (i / runeCount) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * rMid, cy + Math.sin(a) * rMid);
    ctx.rotate(a + Math.PI / 2);
    const s = innerVariant ? 18 : 22;
    const g = i % 6;
    ctx.beginPath();
    if (g === 0) {
      // Nordic-celestial diamond rune
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.55, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.55, 0);
      ctx.closePath();
      ctx.moveTo(0, -s * 0.45);
      ctx.lineTo(0, s * 0.45);
    } else if (g === 1) {
      // Vertical staff with dual chevrons
      ctx.moveTo(0, -s);
      ctx.lineTo(0, s);
      ctx.moveTo(-s * 0.5, -s * 0.35);
      ctx.lineTo(0, -s * 0.8);
      ctx.lineTo(s * 0.5, -s * 0.35);
      ctx.moveTo(-s * 0.45, s * 0.35);
      ctx.lineTo(s * 0.45, 0);
    } else if (g === 2) {
      // Angelic trident rune
      ctx.moveTo(0, -s);
      ctx.lineTo(0, s);
      ctx.moveTo(-s * 0.55, -s * 0.45);
      ctx.lineTo(0, s * 0.15);
      ctx.lineTo(s * 0.55, -s * 0.45);
    } else if (g === 3) {
      // Crossed sun glyph
      ctx.moveTo(-s * 0.5, -s * 0.85);
      ctx.lineTo(s * 0.5, s * 0.85);
      ctx.moveTo(s * 0.5, -s * 0.85);
      ctx.lineTo(-s * 0.5, s * 0.85);
      ctx.moveTo(-s * 0.55, 0);
      ctx.lineTo(s * 0.55, 0);
    } else if (g === 4) {
      // Radiant hour rune
      ctx.moveTo(-s * 0.5, -s * 0.85);
      ctx.lineTo(s * 0.5, -s * 0.85);
      ctx.lineTo(-s * 0.5, s * 0.85);
      ctx.lineTo(s * 0.5, s * 0.85);
      ctx.closePath();
    } else {
      // Crescent wing rune
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.45, -s * 0.1);
      ctx.lineTo(0, s);
      ctx.moveTo(-s * 0.45, -s * 0.1);
      ctx.lineTo(s * 0.45, -s * 0.1);
    }
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Inscribed geometric star (octagram for standard rings, hexagram+octagram accent for inner variant)
  const starR = rInnerIn * 0.96;
  const drawPolygon = (sides: number, offsetAngle: number, radius: number, width: number, col: string) => {
    drawGlowStroke(() => {
      for (let i = 0; i <= sides; i++) {
        const a = offsetAngle + (i / sides) * Math.PI * 2;
        const px = cx + Math.cos(a) * radius;
        const py = cy + Math.sin(a) * radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    }, width, col, 10);
  };

  if (isDark) {
    // Demonic inverted 5-point pentagram seal
    drawGlowStroke(() => {
      for (let i = 0; i <= 5; i++) {
        const idx = (i * 2) % 5;
        const a = Math.PI / 2 + (idx / 5) * Math.PI * 2;
        const px = cx + Math.cos(a) * starR;
        const py = cy + Math.sin(a) * starR;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    }, 6.0, '#ff3428', 14);
    drawGlowStroke(() => ctx.arc(cx, cy, starR * 0.62, 0, Math.PI * 2), 3.2, '#e01818', 10);
  } else if (innerVariant) {
    // 6-pointed sacred hexagram
    drawPolygon(3, -Math.PI / 2, starR, 4.8, '#fff4cf');
    drawPolygon(3, Math.PI / 2, starR, 4.8, '#fff4cf');
    drawGlowStroke(() => ctx.arc(cx, cy, starR * 0.58, 0, Math.PI * 2), 3.0, '#ffd470', 8);
  } else {
    // 8-pointed interlocking star (2 rotated squares)
    drawPolygon(4, 0, starR, 5.2, '#fff4cf');
    drawPolygon(4, Math.PI / 4, starR, 5.2, '#ffe08a');
    drawGlowStroke(() => ctx.arc(cx, cy, starR * 0.68, 0, Math.PI * 2), 2.6, '#f4c65c', 6);
    // Cardinal radiant spokes
    drawGlowStroke(() => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.moveTo(cx + Math.cos(a) * starR * 0.30, cy + Math.sin(a) * starR * 0.30);
        ctx.lineTo(cx + Math.cos(a) * starR * 0.98, cy + Math.sin(a) * starR * 0.98);
      }
    }, 2.4, '#ffdf88', 6);
  }

  // Luminous vertex nodes on the star
  for (let i = 0; i < (innerVariant ? 6 : 8); i++) {
    const a = (innerVariant ? -Math.PI / 2 : 0) + (i / (innerVariant ? 6 : 8)) * Math.PI * 2;
    const vx = cx + Math.cos(a) * starR;
    const vy = cy + Math.sin(a) * starR;
    const vg = ctx.createRadialGradient(vx, vy, 1, vx, vy, 16);
    vg.addColorStop(0, 'rgba(255, 252, 232, 0.98)');
    vg.addColorStop(0.45, 'rgba(255, 206, 86, 0.55)');
    vg.addColorStop(1, 'rgba(255, 190, 50, 0.0)');
    ctx.fillStyle = vg;
    ctx.beginPath();
    ctx.arc(vx, vy, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  // Central focal ring
  drawGlowStroke(() => ctx.arc(cx, cy, size * 0.095, 0, Math.PI * 2), 3.2, '#fff5d6', 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft billowing dust cloud puff texture (warm dusty stone gold-taupe, strictly round fade).
 */
function createDustPuffTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  // Overlapping soft blobs strictly inside radius 0.48 so zero square edges appear
  const blobs = [
    { x: 0, y: 0, r: 0.40, a: 0.52 },
    { x: -0.14, y: -0.08, r: 0.28, a: 0.42 },
    { x: 0.16, y: -0.04, r: 0.27, a: 0.38 },
    { x: -0.05, y: 0.14, r: 0.25, a: 0.34 },
    { x: 0.10, y: 0.12, r: 0.24, a: 0.32 }
  ];
  blobs.forEach((b) => {
    const gx = cx + b.x * size;
    const gy = cy + b.y * size;
    const gr = b.r * size;
    const g = ctx.createRadialGradient(gx, gy, gr * 0.08, gx, gy, gr);
    g.addColorStop(0.0, `rgba(210, 178, 128, ${b.a})`);
    g.addColorStop(0.5, `rgba(148, 122, 88, ${b.a * 0.55})`);
    g.addColorStop(1.0, 'rgba(92, 76, 56, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fill();
  });

  // Strict radial mask
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(cx, cy, size * 0.18, cx, cy, size * 0.48);
  mask.addColorStop(0, 'rgba(255,255,255,1)');
  mask.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Faceted jagged rock chunk geometry with non-uniform displacement for flying impact debris.
 */
function createRockChunkGeometry(): THREE.BufferGeometry {
  const geo = new THREE.DodecahedronGeometry(0.145, 0);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 0.72 + Math.abs(Math.sin(x * 19.3 + y * 13.7 + z * 23.1)) * 0.56;
    pos.setXYZ(i, x * n * 1.18, y * n * 0.82, z * n * 1.05);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Near-black reflective marble texture with faint veins and radial edge alpha fade.
 */
function createNearBlackMarbleTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  alphaMap: THREE.CanvasTexture;
} {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const r = document.createElement('canvas');
  r.width = r.height = size;
  const rctx = r.getContext('2d')!;
  const a = document.createElement('canvas');
  a.width = a.height = size;
  const actx = a.getContext('2d')!;

  ctx.fillStyle = '#040407';
  ctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#2d2d2d';
  rctx.fillRect(0, 0, size, size);

  for (let v = 0; v < 20; v++) {
    let x = Math.random() * size;
    let y = Math.random() * size;
    const goldVein = v % 3 === 0;
    ctx.strokeStyle = goldVein ? 'rgba(135, 98, 42, 0.11)' : 'rgba(64, 70, 92, 0.09)';
    ctx.lineWidth = goldVein ? 1.0 : 0.8 + Math.random() * 1.2;
    rctx.strokeStyle = 'rgba(72, 72, 72, 0.24)';
    rctx.lineWidth = ctx.lineWidth + 0.8;
    ctx.beginPath();
    rctx.beginPath();
    ctx.moveTo(x, y);
    rctx.moveTo(x, y);
    let ang = Math.random() * Math.PI * 2;
    for (let s = 0; s < 10; s++) {
      ang += (Math.random() - 0.5) * 0.95;
      const step = 28 + Math.random() * 34;
      x += Math.cos(ang) * step;
      y += Math.sin(ang) * step;
      ctx.lineTo(x, y);
      rctx.lineTo(x, y);
    }
    ctx.stroke();
    rctx.stroke();
  }

  actx.fillStyle = '#000000';
  actx.fillRect(0, 0, size, size);
  const ag = actx.createRadialGradient(size / 2, size / 2, size * 0.10, size / 2, size / 2, size * 0.48);
  ag.addColorStop(0.0, '#ffffff');
  ag.addColorStop(0.56, '#d8d8d8');
  ag.addColorStop(0.84, '#444444');
  ag.addColorStop(1.0, '#000000');
  actx.fillStyle = ag;
  actx.fillRect(0, 0, size, size);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(r);
  const alphaMap = new THREE.CanvasTexture(a);
  return { map, roughnessMap, alphaMap };
}

/**
 * Glossy glowing gold-iris eye texture for the 12 large flying winged eyes.
 */
function createGlowingGoldIrisTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const sg = ctx.createRadialGradient(cx, cy, 40, cx, cy, 128);
  sg.addColorStop(0.0, '#f3ebd8');
  sg.addColorStop(0.76, '#d8ccb2');
  sg.addColorStop(1.0, '#4f3a1c');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#382204';
  ctx.beginPath();
  ctx.arc(cx, cy, 74, 0, Math.PI * 2);
  ctx.fill();

  const ig = ctx.createRadialGradient(cx, cy, 14, cx, cy, 70);
  ig.addColorStop(0.0, '#fff2a6');
  ig.addColorStop(0.32, '#ffd452');
  ig.addColorStop(0.72, '#d99a1e');
  ig.addColorStop(1.0, '#6c4208');
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.arc(cx, cy, 70, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 48; i++) {
    const ang = (i / 48) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 245, 175, 0.55)' : 'rgba(110, 62, 6, 0.42)';
    ctx.lineWidth = i % 3 === 0 ? 2.2 : 1.1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * 20, cy + Math.sin(ang) * 20);
    ctx.lineTo(cx + Math.cos(ang) * 66, cy + Math.sin(ang) * 66);
    ctx.stroke();
  }

  ctx.fillStyle = '#090603';
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 253, 240, 0.96)';
  ctx.beginPath();
  ctx.ellipse(cx - 22, cy - 22, 13, 8, -0.45, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Shared GLSL shader for volumetric crossed shader-plane beams:
 * tight white-hot core + wider soft golden glow + fast downward scrolling plasma noise.
 * Controlled HDR levels prevent whiteout while keeping runes, rings, and Seraphim crisp.
 */
function createBeamShaderMaterial(isDark = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uSeed: { value: 0 },
      uExtend: { value: 1.0 } // 0..1 downward beam travel reveal
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uIntensity;
      uniform float uSeed;
      uniform float uExtend;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 3; i++) {
          v += a * vnoise(p);
          p *= 2.1;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        // vUv.y: 1.0 = ring origin (top), 0.0 = floor impact (bottom)
        float fromTop = 1.0 - vUv.y;
        float tipMask = smoothstep(uExtend + 0.05, uExtend - 0.06, fromTop);
        if (tipMask <= 0.01) discard;

        float x = (vUv.x - 0.5) * 2.0; // -1..1 across beam plane
        float scrollY = vUv.y * 5.2 + uTime * 7.5 + uSeed * 11.3;
        float n1 = fbm(vec2(x * 2.6 + uSeed, scrollY));
        float n2 = fbm(vec2(x * 5.5 - uSeed * 0.7, scrollY * 1.65));

        // Slight energetic width wobble from scrolling noise
        float warp = (n1 - 0.5) * 0.11;
        float ax = abs(x + warp);

        // Crisp narrow white-gold core + wider radiant amber-gold plasma glow
        float core = exp(-pow(ax * 11.5, 2.0)) * (0.95 + 0.25 * n2);
        float midGlow = exp(-pow(ax * 3.4, 2.0)) * (0.64 + 0.44 * n1);
        float outerAura = exp(-pow(ax * 1.65, 2.0)) * smoothstep(1.0, 0.14, abs(x)) * (0.34 + 0.36 * n2);

        // Fine bright internal plasma streaks scrolling downward
        float streak = smoothstep(0.60, 0.90, fbm(vec2(x * 8.0 + uSeed, scrollY * 1.9))) * exp(-ax * ax * 5.2);

        // Soft fade at ring origin & radiant flare toward floor impact
        float topFade = smoothstep(1.0, 0.90, vUv.y);
        float bottomFlare = 1.0 + exp(-pow(vUv.y * 6.0, 2.0)) * 0.38;

        float alpha = (core * 0.76 + midGlow * 0.46 + outerAura * 0.28 + streak * 0.24) * topFade * tipMask * uIntensity;
        if (alpha < 0.01) discard;

        vec3 goldOuter = ${isDark ? 'vec3(0.16, 0.01, 0.02)' : 'vec3(1.18, 0.74, 0.16)'};
        vec3 goldMid = ${isDark ? 'vec3(1.15, 0.06, 0.08)' : 'vec3(1.48, 1.06, 0.38)'};
        vec3 whiteCore = ${isDark ? 'vec3(1.65, 0.18, 0.15)' : 'vec3(1.88, 1.68, 1.18)'};
        vec3 col = mix(goldOuter, goldMid, clamp(midGlow * 1.35, 0.0, 1.0));
        col = mix(col, whiteCore, clamp(core * 1.15 + streak * 0.32, 0.0, 1.0));

        gl_FragColor = vec4(col * bottomFlare, min(0.78, alpha));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
}

/**
 * Full 8.5s cinematic Domain Expansion attack: "HEAVEN'S JUDGMENT" — MAGIC CIRCLE BEAMS & LIGHTNING
 * Matches attached reference:
 *  - 12 large flying winged eyes in a wide arc above and beside the Seraphim
 *  - 1. RINGS (1.0s): rotating additive canvas-texture magic circles (2 concentric rings, runes, star)
 *  - 2. CHARGE (0.6s): inward particles & bright growing orb inside each ring
 *  - 3. BEAMS (2.0s): thick crossed shader-plane beams (white-hot core + soft gold glow + scrolling noise)
 *  - 4. LIGHTNING: jagged glowing ribbons with branching forks wrapping beams, reshaped every 0.08s
 *  - 5. IMPACT: burst of light, round sparks, flying 3D rock chunks, dust puffs, glowing orange cracks, shake
 *  - 6. FINISH (1.2s): large magic circle opens in the sky and drops one huge beam straight on the enemy!
 * Zero spears. Zero THREE.Line. Zero solid cylinders. Zero cooldown!
 */
export function createHeavensJudgment(
  scene: THREE.Scene,
  assets: {
    goldMat: THREE.Material;
    eyeMat: THREE.Material;
    featherMat: THREE.Material;
    eyeBezelGeo: THREE.BufferGeometry;
    eyeBallGeo: THREE.BufferGeometry;
    glowTex: THREE.Texture;
    isDark?: boolean;
  },
  enemy: ShadowEnemyHandles,
  onUiChange: (state: JudgmentUiState) => void
): HeavensJudgmentHandles {
  const isDark = Boolean(assets.isDark);
  const audio = createJudgmentAudio();
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  // Shared crisp magic circle canvas textures (primary octagram/pentagram + inner variant)
  const magicCircleTex = createMagicCircleTexture(false, isDark);
  const magicCircleInnerTex = createMagicCircleTexture(true, isDark);
  const dustTex = createDustPuffTexture();
  textures.push(magicCircleTex, magicCircleInnerTex, dustTex);

  // =========================================================================
  // 1. INITIAL CHARGE: INWARD ROUND LIGHT-SUCTION PARTICLES
  // =========================================================================
  const sucCount = 96;
  const sucPos = new Float32Array(sucCount * 3);
  const sucAlpha = new Float32Array(sucCount);
  const sucData = Array.from({ length: sucCount }, () => ({
    angle: Math.random() * Math.PI * 2,
    elev: (Math.random() - 0.5) * 2.2,
    dist: 2.0 + Math.random() * 4.2,
    speed: 1.8 + Math.random() * 2.0,
    phase: Math.random()
  }));
  const sucGeo = new THREE.BufferGeometry();
  sucGeo.setAttribute('position', new THREE.BufferAttribute(sucPos, 3));
  sucGeo.setAttribute('aAlpha', new THREE.BufferAttribute(sucAlpha, 1));
  geometries.push(sucGeo);

  const roundSparkMat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: assets.glowTex } },
    vertexShader: `
      attribute float aAlpha;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp((92.0 * aAlpha) / max(1.0, -mvPos.z), 0.0, 12.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float circle = smoothstep(0.5, 0.08, d);
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float a = tex.a * circle * vAlpha;
        if (a < 0.015) discard;
        gl_FragColor = vec4(${isDark ? 'vec3(1.45, 0.14, 0.14)' : 'vec3(1.24, 0.98, 0.44)'}, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  materials.push(roundSparkMat);
  const sucPoints = new THREE.Points(sucGeo, roundSparkMat);
  sucPoints.frustumCulled = false;
  root.add(sucPoints);

  // =========================================================================
  // 2. DOMAIN: SHOCKWAVE + SEAMLESS 3D-NOISE SKY + 2 RUNE RINGS + NEAR-BLACK FLOOR
  // =========================================================================
  const shockGeo = new THREE.SphereGeometry(1, 36, 24);
  geometries.push(shockGeo);
  const shockMat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0 } },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      uniform float uOpacity;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(vNormalView), normalize(vViewDir))), 2.1);
        gl_FragColor = vec4(${isDark ? 'vec3(1.35, 0.12, 0.12)' : 'vec3(1.12, 0.86, 0.34)'}, (0.12 + rim * 0.78) * uOpacity);
      }
    `,
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  materials.push(shockMat);
  const shockSphere = new THREE.Mesh(shockGeo, shockMat);
  root.add(shockSphere);

  // Seamless 3D-noise sky sphere (sampled purely by direction — zero seam!)
  const domeGeo = new THREE.SphereGeometry(42, 48, 32);
  geometries.push(domeGeo);
  const domeMat = new THREE.ShaderMaterial({
    uniforms: {
      uOpacity: { value: 0 },
      uTime: { value: 0 }
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform float uOpacity;
      uniform float uTime;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      float noise3(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float n000 = hash31(i);
        float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
        float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
        float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
        float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
        float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
        float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
        float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
        return mix(
          mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
          mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
          f.z
        );
      }
      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise3(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 abyss = ${isDark ? 'vec3(0.018, 0.003, 0.005)' : 'vec3(0.008, 0.007, 0.012)'};
        vec3 navy = ${isDark ? 'vec3(0.085, 0.008, 0.012)' : 'vec3(0.028, 0.032, 0.068)'};
        vec3 zenith = ${isDark ? 'vec3(0.024, 0.004, 0.008)' : 'vec3(0.010, 0.010, 0.018)'};
        vec3 col = mix(abyss, navy, smoothstep(0.46, 0.65, h));
        col = mix(col, zenith, smoothstep(0.68, 0.96, h));

        // Nebula clouds (crimson-black abyssal storm for Dark, golden storm for Light)
        float neb = fbm3(d * 3.1 + vec3(uTime * 0.016, uTime * 0.008, 0.0));
        float nebBand = exp(-pow((d.y - 0.24) * 2.5, 2.0));
        col += ${isDark ? 'vec3(0.68, 0.04, 0.06)' : 'vec3(0.56, 0.41, 0.16)'} * smoothstep(0.42, 0.85, neb) * nebBand * 0.24;

        vec3 sc = d * 46.0;
        vec3 sid = floor(sc);
        vec3 sl = fract(sc) - 0.5;
        float r = hash31(sid);
        if (r > 0.968 && d.y > 0.02) {
          vec3 j = (vec3(hash31(sid + 1.3), hash31(sid + 2.7), hash31(sid + 4.1)) - 0.5) * 0.36;
          float dist = length(sl - j);
          float dotR = 0.08 + fract(r * 17.3) * 0.07;
          float star = smoothstep(dotR, dotR * 0.12, dist);
          float tw = 0.55 + 0.45 * sin(uTime * (1.8 + r * 3.2) + r * 52.0);
          vec3 starCol = ${isDark ? 'mix(vec3(1.0, 0.12, 0.12), vec3(0.65, 0.04, 0.06), fract(r * 7.1))' : 'mix(vec3(0.86, 0.90, 1.0), vec3(1.0, 0.90, 0.66), fract(r * 7.1))'};
          col += starCol * star * tw * 0.65 * smoothstep(0.02, 0.18, d.y);
        }
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false
  });
  materials.push(domeMat);
  const domainDome = new THREE.Mesh(domeGeo, domeMat);
  root.add(domainDome);

  // 2 thin rune-marked additive gold halo rings behind the Seraphim
  const giantRingsGroup = new THREE.Group();
  giantRingsGroup.position.set(0, 3.55, -3.4);
  const runeRingSpecs = [
    { inner: 2.38, outer: 2.86, speed: 0.12, runeCount: 36 },
    { inner: 3.16, outer: 3.68, speed: -0.09, runeCount: 48 }
  ];
  const runeRingMats: THREE.ShaderMaterial[] = [];
  const giantRingMeshes = runeRingSpecs.map((s) => {
    const geo = new THREE.RingGeometry(s.inner, s.outer, 128);
    geometries.push(geo);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uOpacity: { value: 0 },
        uTime: { value: 0 },
        uInner: { value: s.inner },
        uOuter: { value: s.outer },
        uRunes: { value: s.runeCount }
      },
      vertexShader: `
        varying vec2 vLocalPos;
        void main() {
          vLocalPos = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vLocalPos;
        uniform float uOpacity;
        uniform float uInner;
        uniform float uOuter;
        uniform float uRunes;
        void main() {
          float r = length(vLocalPos);
          float rn = clamp((r - uInner) / (uOuter - uInner), 0.0, 1.0);
          float ang = atan(vLocalPos.y, vLocalPos.x);
          float edgeFade = smoothstep(0.0, 0.35, rn) * smoothstep(1.0, 0.65, rn);
          float thinCore = exp(-pow((rn - 0.5) * 16.0, 2.0));
          float subCore = exp(-pow((rn - 0.28) * 28.0, 2.0)) * 0.42 + exp(-pow((rn - 0.72) * 28.0, 2.0)) * 0.42;
          float seg = fract((ang / 6.2831853 + 0.5) * uRunes);
          float id = floor((ang / 6.2831853 + 0.5) * uRunes);
          float tickMask = smoothstep(0.18, 0.06, abs(seg - 0.5)) * smoothstep(0.32, 0.38, rn) * smoothstep(0.68, 0.62, rn);
          float dotMask = smoothstep(0.11, 0.02, abs(seg - 0.5)) * smoothstep(0.06, 0.01, abs(rn - 0.5));
          float runes = (mod(id, 3.0) < 1.5 ? tickMask : dotMask) * 0.62;
          float alpha = (thinCore * 0.85 + subCore + runes * edgeFade) * edgeFade * uOpacity;
          if (alpha < 0.01) discard;
          gl_FragColor = vec4(${isDark ? 'mix(vec3(0.75, 0.04, 0.06), vec3(1.45, 0.16, 0.16), thinCore)' : 'mix(vec3(0.92, 0.68, 0.22), vec3(1.25, 1.04, 0.52), thinCore)'}, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide
    });
    materials.push(mat);
    runeRingMats.push(mat);
    const m = new THREE.Mesh(geo, mat);
    giantRingsGroup.add(m);
    return m;
  });
  root.add(giantRingsGroup);

  // Near-black marble floor fading into darkness
  const marbleMaps = createNearBlackMarbleTextures();
  textures.push(marbleMaps.map, marbleMaps.roughnessMap, marbleMaps.alphaMap);
  const floorGeo = new THREE.CircleGeometry(28, 72);
  geometries.push(floorGeo);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: marbleMaps.map,
    roughnessMap: marbleMaps.roughnessMap,
    alphaMap: marbleMaps.alphaMap,
    metalness: 0.72,
    roughness: 0.24,
    envMapIntensity: 0.70,
    transparent: true,
    opacity: 0
  });
  materials.push(floorMat);
  const domainFloor = new THREE.Mesh(floorGeo, floorMat);
  domainFloor.rotation.x = -Math.PI / 2;
  domainFloor.position.y = -0.275;
  root.add(domainFloor);

  // Subtle floor sacred rings
  const sacredGeo = new THREE.PlaneGeometry(16, 16);
  geometries.push(sacredGeo);
  const sacredMat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uOpacity;
      uniform float uTime;
      float ring(float r, float rad, float w) { return smoothstep(w, w * 0.15, abs(r - rad)); }
      void main() {
        float r = length(vUv);
        if (r > 1.0) discard;
        float a = atan(vUv.y, vUv.x);
        float g = ring(r, 0.24, 0.008) + ring(r, 0.42, 0.009) + ring(r, 0.62, 0.007) + ring(r, 0.82, 0.009);
        float ticks = smoothstep(0.015, 0.003, abs(sin((a + uTime * 0.04) * 6.0))) * smoothstep(0.41, 0.43, r) * smoothstep(0.83, 0.81, r);
        float hexLine = smoothstep(0.014, 0.003, abs(r * (0.55 + 0.45 * abs(cos((a - uTime * 0.03) * 3.0))) - 0.34));
        float pattern = clamp(g + ticks * 0.45 + hexLine * 0.52, 0.0, 1.0);
        float alpha = pattern * smoothstep(1.0, 0.62, r) * uOpacity;
        if (alpha < 0.012) discard;
        gl_FragColor = vec4(${isDark ? 'vec3(1.25, 0.12, 0.12)' : 'vec3(1.04, 0.78, 0.26)'}, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  materials.push(sacredMat);
  const sacredMesh = new THREE.Mesh(sacredGeo, sacredMat);
  sacredMesh.rotation.x = -Math.PI / 2;
  sacredMesh.position.set(0.65, -0.268, 1.4);
  root.add(sacredMesh);

  // =========================================================================
  // 3. 12 BIGGER FLYING EYES IN A WIDE ARC + MAGIC CIRCLES + BEAMS + CRACKS
  // =========================================================================
  const goldEyeTex = createGlowingGoldIrisTexture();
  textures.push(goldEyeTex);
  const goldEyeMat = new THREE.MeshPhysicalMaterial({
    map: goldEyeTex,
    emissive: new THREE.Color(0xdca834),
    emissiveMap: goldEyeTex,
    emissiveIntensity: 0.72,
    roughness: 0.08,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02
  });
  materials.push(goldEyeMat);

  interface BeamSlot {
    index: number;
    waveIdx: number;
    fireDelay: number;
    eyePos: THREE.Vector3;
    eyeScale: number;
    ringPos: THREE.Vector3;
    ringRadius: number;
    ringSpinSpeed: number;
    impactPos: THREE.Vector3;
    beamLen: number;
    beamWidth: number;
    phase: number;
    impactFired: boolean;
    impactTime: number;
    beamGroup: THREE.Group;
    beamMat: THREE.ShaderMaterial;
    ringPivot: THREE.Group;
    ringMesh: THREE.Mesh;
    ringMat: THREE.MeshBasicMaterial;
    orbSprite: THREE.Sprite;
    orbMat: THREE.SpriteMaterial;
    crackMesh: THREE.Mesh;
    crackMat: THREE.ShaderMaterial;
    flareMesh: THREE.Mesh;
    flareMat: THREE.ShaderMaterial;
  }

  const slots: BeamSlot[] = [];
  const ringPlaneGeo = new THREE.PlaneGeometry(2.0, 2.0);
  const beamPlaneGeo = new THREE.PlaneGeometry(1.0, 1.0);
  const crackDecalGeo = new THREE.PlaneGeometry(2.6, 2.6);
  const flareGeo = new THREE.PlaneGeometry(2.4, 2.4);
  geometries.push(ringPlaneGeo, beamPlaneGeo, crackDecalGeo, flareGeo);

  const createOrangeCrackMat = () => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uCrack: { value: 0 }, uSeed: { value: Math.random() * 10.0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uCrack;
        uniform float uSeed;
        void main() {
          float r = length(vUv);
          if (r > 1.0) discard;
          float a = atan(vUv.y, vUv.x) + uSeed;
          float j1 = sin(a * 7.0 + r * 8.5) * 0.14 + cos(a * 13.0 - r * 11.0) * 0.08;
          float spokes = smoothstep(0.085, 0.008, abs(sin((a + j1) * 5.0))) * smoothstep(0.98, 0.14, r);
          float branch = smoothstep(0.055, 0.005, abs(sin((a * 2.0 + r * 6.0 - j1) * 4.0))) * smoothstep(0.85, 0.25, r) * smoothstep(0.18, 0.45, r);
          float core = exp(-r * r * 12.0);
          float mask = clamp(spokes + branch * 0.72 + core * 0.85, 0.0, 1.0) * uCrack;
          if (mask < 0.02) discard;
          // Molten glowing orange cracks with bright amber-white crater center!
          vec3 col = ${isDark ? 'mix(vec3(0.85, 0.04, 0.06), vec3(1.55, 0.18, 0.14), clamp(core * 1.15 + spokes * 0.35, 0.0, 1.0))' : 'mix(vec3(1.18, 0.42, 0.06), vec3(1.38, 0.92, 0.34), clamp(core * 1.15 + spokes * 0.35, 0.0, 1.0))'};
          gl_FragColor = vec4(col, mask * 0.88);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    materials.push(mat);
    return mat;
  };

  const createFlareMat = () => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uIntensity: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv * 2.0 - 1.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uIntensity;
        void main() {
          float r = length(vUv);
          if (r > 1.0) discard;
          float hot = exp(-r * r * 11.0);
          float ring = smoothstep(0.32, 0.56, r) * smoothstep(0.95, 0.60, r) * 0.38;
          float a = (hot * 0.52 + ring) * uIntensity;
          if (a < 0.015) discard;
          gl_FragColor = vec4(${isDark ? 'mix(vec3(0.85, 0.06, 0.06), vec3(1.5, 0.18, 0.16), hot)' : 'mix(vec3(1.04, 0.58, 0.12), vec3(1.18, 0.98, 0.52), hot)'}, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    materials.push(mat);
    return mat;
  };

  // Arrange 12 bigger eyes in a majestic wide arc above and beside the Seraphim
  const _ringLookTarget = new THREE.Vector3();
  const _camRefPos = new THREE.Vector3(-1.5, 3.0, 13.8);
  for (let i = 0; i < EYE_COUNT; i++) {
    const frac = i / (EYE_COUNT - 1);
    const theta = (frac - 0.5) * Math.PI * 1.06; // sweeps gracefully wide beside & over Seraphim
    const depthJitter = Math.sin(i * 1.9 + 0.5) * 0.30;
    const eyePos = new THREE.Vector3(
      Math.sin(theta) * 6.25,
      2.75 + Math.cos(theta) * 3.15,
      -0.95 + (1 - Math.cos(theta)) * 1.35 + depthJitter
    );

    // Impact positions: mix of hits AROUND the enemy AND directly ON the enemy!
    let impactPos: THREE.Vector3;
    if (i % 4 === 1) {
      // Directly on / tightly hugging enemy
      const jitterAng = i * 2.1;
      impactPos = new THREE.Vector3(
        enemy.targetCenter.x + Math.cos(jitterAng) * 0.42,
        -0.255,
        enemy.targetCenter.z + Math.sin(jitterAng) * 0.42
      );
    } else {
      // Surrounding explosion ring flanking enemy like the reference image
      const ringAng = (i / EYE_COUNT) * Math.PI * 2 + 0.25;
      const ringRad = 1.65 + (i % 3) * 0.58;
      impactPos = new THREE.Vector3(
        enemy.targetCenter.x + Math.cos(ringAng) * ringRad,
        -0.255,
        enemy.targetCenter.z + Math.sin(ringAng) * ringRad * 0.85
      );
    }

    // Small magic circle positioned clearly in front of each eye (never occluded by wings!)
    _dir.subVectors(impactPos, eyePos).normalize();
    const ringPos = eyePos.clone().addScaledVector(_dir, 0.92);
    ringPos.z += 0.32;
    const beamLen = ringPos.distanceTo(impactPos);
    const ringRadius = 0.82 + (i % 3) * 0.10;

    // 1. Magic Circle wrapped in ringPivot Group so local rotation.z spins cleanly around normal!
    // Blend orientation between camera and downward/impact direction so ALL 12 circles stay open & readable!
    const ringPivot = new THREE.Group();
    ringPivot.position.copy(ringPos);
    _ringLookTarget.copy(impactPos).lerp(_camRefPos, 0.62);
    ringPivot.lookAt(_ringLookTarget);
    ringPivot.visible = false;
    root.add(ringPivot);

    const ringMat = new THREE.MeshBasicMaterial({
      map: i % 2 === 0 ? magicCircleTex : magicCircleInnerTex,
      color: isDark ? new THREE.Color(1.45, 0.12, 0.14) : new THREE.Color(1.06, 0.88, 0.40),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    materials.push(ringMat);
    const ringMesh = new THREE.Mesh(ringPlaneGeo, ringMat);
    ringMesh.renderOrder = 3;
    ringPivot.add(ringMesh);

    // 2. Charging golden-white orb at center of each magic circle
    const orbMat = new THREE.SpriteMaterial({
      map: assets.glowTex,
      color: isDark ? new THREE.Color(1.45, 0.12, 0.14) : new THREE.Color(1.12, 0.92, 0.46),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    materials.push(orbMat);
    const orbSprite = new THREE.Sprite(orbMat);
    orbSprite.position.copy(ringPos);
    orbSprite.visible = false;
    root.add(orbSprite);

    // 3. Crossed shader-plane Beam (2 orthogonal planes — sleek golden, zero whiteout, zero THREE.Line!)
    const beamMat = createBeamShaderMaterial(isDark);
    beamMat.uniforms.uSeed.value = i * 1.73;
    materials.push(beamMat);

    const beamGroup = new THREE.Group();
    _mid.copy(ringPos).lerp(impactPos, 0.5);
    beamGroup.position.copy(_mid);
    // Align local -Y from ringPos down to impactPos (local +Y points up to ring)
    _dir.subVectors(ringPos, impactPos).normalize();
    beamGroup.quaternion.setFromUnitVectors(_upAxis, _dir);
    for (let k = 0; k < 2; k++) {
      const plane = new THREE.Mesh(beamPlaneGeo, beamMat);
      plane.rotation.y = (k / 2) * Math.PI;
      plane.renderOrder = 1;
      beamGroup.add(plane);
    }
    const beamWidth = 0.52 + (i % 3) * 0.08;
    beamGroup.scale.set(beamWidth, beamLen, beamWidth);
    beamGroup.visible = false;
    root.add(beamGroup);

    // 4. Per-impact glowing orange floor crack decal
    const crackMat = createOrangeCrackMat();
    const crackMesh = new THREE.Mesh(crackDecalGeo, crackMat);
    crackMesh.rotation.x = -Math.PI / 2;
    crackMesh.position.set(impactPos.x, -0.258, impactPos.z);
    crackMesh.visible = false;
    root.add(crackMesh);

    // 5. Per-impact burst flare & ring on the floor
    const flareMat = createFlareMat();
    const flareMesh = new THREE.Mesh(flareGeo, flareMat);
    flareMesh.rotation.x = -Math.PI / 2;
    flareMesh.position.set(impactPos.x, -0.248, impactPos.z);
    flareMesh.visible = false;
    root.add(flareMesh);

    // Quick staggered waves (3 waves across 2.0s beam window)
    const waveIdx = i % 3;
    const fireDelay = waveIdx * 0.24 + (Math.floor(i / 3) * 0.08);

    slots.push({
      index: i,
      waveIdx,
      fireDelay,
      eyePos,
      eyeScale: 1.88 + (i % 3) * 0.14,
      ringPos,
      ringRadius,
      ringSpinSpeed: (i % 2 === 0 ? 1 : -1) * (1.1 + (i % 3) * 0.28),
      impactPos,
      beamLen,
      beamWidth,
      phase: i * 0.55,
      impactFired: false,
      impactTime: 0,
      beamGroup,
      beamMat,
      ringPivot,
      ringMesh,
      ringMat,
      orbSprite,
      orbMat,
      crackMesh,
      crackMat,
      flareMesh,
      flareMat
    });
  }

  // Instanced meshes for the 12 large flying winged eyes
  const eyeBezelInst = new THREE.InstancedMesh(assets.eyeBezelGeo, assets.goldMat, EYE_COUNT);
  const eyeBallInst = new THREE.InstancedMesh(assets.eyeBallGeo, isDark ? assets.eyeMat : goldEyeMat, EYE_COUNT);
  const miniFeatherGeo = createSculptedFeatherGeometry(0.19, 0.074, 0.012, 0.022, 0.0, 8, 4);
  geometries.push(miniFeatherGeo);
  const miniFeathersPerSide = 2;
  const eyeWingInst = new THREE.InstancedMesh(miniFeatherGeo, assets.featherMat, EYE_COUNT * miniFeathersPerSide * 2);

  [eyeBezelInst, eyeBallInst, eyeWingInst].forEach((inst) => {
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    inst.frustumCulled = false;
    root.add(inst);
  });

  const updateEyeMeshes = (time: number, openProgress: number, fadeIn: number, flapAmp: number) => {
    let wIdx = 0;
    for (let i = 0; i < EYE_COUNT; i++) {
      const s = slots[i];
      const stagger = THREE.MathUtils.clamp((openProgress * 1.4 - (i / EYE_COUNT) * 0.45), 0, 1);
      const blink = 0.06 + stagger * 0.94;

      _dummy.position.copy(s.eyePos);
      _dummy.position.y += Math.sin(time * 1.55 + s.phase) * 0.07;
      _dummy.lookAt(s.impactPos);
      _dummy.scale.setScalar(s.eyeScale * fadeIn);
      _dummy.updateMatrix();
      eyeBezelInst.setMatrixAt(i, _dummy.matrix);

      _wingDummy.position.set(0, 0, 0.004);
      _wingDummy.rotation.set(0, 0, 0);
      _wingDummy.scale.set(1, blink, 1);
      _wingDummy.updateMatrix();
      _wingMat4.multiplyMatrices(_dummy.matrix, _wingDummy.matrix);
      eyeBallInst.setMatrixAt(i, _wingMat4);

      const flap = Math.sin(time * 4.5 + s.phase) * flapAmp;
      for (let side = -1; side <= 1; side += 2) {
        for (let f = 0; f < miniFeathersPerSide; f++) {
          _wingDummy.position.set(side * 0.115, f === 0 ? 0.02 : -0.012, -0.016 - f * 0.006);
          _wingDummy.rotation.set(0.06, side * flap, side * (f === 0 ? -1.2 : -1.68));
          _wingDummy.scale.set(1.0 - f * 0.12, 1.24 - f * 0.2, 1);
          _wingDummy.updateMatrix();
          _wingMat4.multiplyMatrices(_dummy.matrix, _wingDummy.matrix);
          eyeWingInst.setMatrixAt(wIdx++, _wingMat4);
        }
      }
    }
    eyeBezelInst.instanceMatrix.needsUpdate = true;
    eyeBallInst.instanceMatrix.needsUpdate = true;
    eyeWingInst.instanceMatrix.needsUpdate = true;
  };

  // =========================================================================
  // 4. FINISH: LARGE SKY MAGIC CIRCLE + ONE HUGE SHADER-PLANE BEAM + CRATER CRACKS
  // =========================================================================
  const skyCirclePos = new THREE.Vector3(enemy.targetCenter.x, 7.6, enemy.targetCenter.z);
  const skyCircleGroup = new THREE.Group();
  skyCircleGroup.position.copy(skyCirclePos);
  skyCircleGroup.rotation.x = Math.PI / 2; // faces straight down onto the enemy
  skyCircleGroup.visible = false;
  root.add(skyCircleGroup);

  const skyOuterMat = new THREE.MeshBasicMaterial({
    map: magicCircleTex,
    color: isDark ? new THREE.Color(1.45, 0.12, 0.14) : new THREE.Color(1.12, 0.90, 0.44),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  const skyInnerMat = new THREE.MeshBasicMaterial({
    map: magicCircleInnerTex,
    color: isDark ? new THREE.Color(1.65, 0.16, 0.18) : new THREE.Color(1.16, 0.96, 0.54),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  materials.push(skyOuterMat, skyInnerMat);
  const skyOuterMesh = new THREE.Mesh(ringPlaneGeo, skyOuterMat);
  skyOuterMesh.scale.setScalar(3.3);
  const skyInnerMesh = new THREE.Mesh(ringPlaneGeo, skyInnerMat);
  skyInnerMesh.scale.setScalar(2.15);
  skyInnerMesh.position.z = 0.04;
  skyCircleGroup.add(skyOuterMesh, skyInnerMesh);

  // Huge crossed shader-plane finish beam dropping from sky circle straight onto the enemy
  const bigBeamMat = createBeamShaderMaterial(isDark);
  bigBeamMat.uniforms.uSeed.value = 42.0;
  materials.push(bigBeamMat);
  const bigBeamGroup = new THREE.Group();
  const bigBeamLen = skyCirclePos.y - (-0.26);
  bigBeamGroup.position.set(enemy.targetCenter.x, -0.26 + bigBeamLen * 0.5, enemy.targetCenter.z);
  for (let k = 0; k < 4; k++) {
    const p = new THREE.Mesh(beamPlaneGeo, bigBeamMat);
    p.rotation.y = (k / 4) * Math.PI;
    bigBeamGroup.add(p);
  }
  bigBeamGroup.scale.set(2.55, bigBeamLen, 2.55);
  bigBeamGroup.visible = false;
  root.add(bigBeamGroup);

  // Giant glowing orange crack field beneath the finish beam
  const bigCrackGeo = new THREE.PlaneGeometry(7.8, 7.8);
  geometries.push(bigCrackGeo);
  const bigCrackMat = createOrangeCrackMat();
  const bigCrackMesh = new THREE.Mesh(bigCrackGeo, bigCrackMat);
  bigCrackMesh.rotation.x = -Math.PI / 2;
  bigCrackMesh.position.set(enemy.targetCenter.x, -0.254, enemy.targetCenter.z);
  bigCrackMesh.visible = false;
  root.add(bigCrackMesh);

  // Expanding floor shockwave ring on finale impact
  const pShockGeo = new THREE.RingGeometry(0.45, 0.96, 72);
  geometries.push(pShockGeo);
  const pShockMat = new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uOpacity;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float band = smoothstep(0.46, 0.74, r) * smoothstep(1.0, 0.78, r);
        float a = band * uOpacity;
        if (a < 0.015) discard;
        gl_FragColor = vec4(${isDark ? 'vec3(1.45, 0.14, 0.14)' : 'vec3(1.24, 0.92, 0.36)'}, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  materials.push(pShockMat);
  const pShockRing = new THREE.Mesh(pShockGeo, pShockMat);
  pShockRing.rotation.x = -Math.PI / 2;
  pShockRing.position.set(enemy.targetCenter.x, -0.244, enemy.targetCenter.z);
  pShockRing.visible = false;
  root.add(pShockRing);

  // =========================================================================
  // 5. JAGGED BRANCHING LIGHTNING RIBBONS (Dynamic BufferGeometry, zero THREE.Line!)
  // =========================================================================
  const MAX_LIGHTNING_QUADS = 1200; // generous pool for 12 beams + giant beam + branches
  const lPosArr = new Float32Array(MAX_LIGHTNING_QUADS * 4 * 3);
  const lUvArr = new Float32Array(MAX_LIGHTNING_QUADS * 4 * 2);
  const lAlphaArr = new Float32Array(MAX_LIGHTNING_QUADS * 4);
  const lIndices: number[] = [];
  for (let q = 0; q < MAX_LIGHTNING_QUADS; q++) {
    const b = q * 4;
    lUvArr[b * 2 + 0] = 0; lUvArr[b * 2 + 1] = 0;
    lUvArr[(b + 1) * 2 + 0] = 0; lUvArr[(b + 1) * 2 + 1] = 1;
    lUvArr[(b + 2) * 2 + 0] = 1; lUvArr[(b + 2) * 2 + 1] = 0;
    lUvArr[(b + 3) * 2 + 0] = 1; lUvArr[(b + 3) * 2 + 1] = 1;
    lIndices.push(b, b + 1, b + 3, b, b + 3, b + 2);
  }
  const lightningGeo = new THREE.BufferGeometry();
  lightningGeo.setAttribute('position', new THREE.BufferAttribute(lPosArr, 3));
  lightningGeo.setAttribute('uv', new THREE.BufferAttribute(lUvArr, 2));
  lightningGeo.setAttribute('aAlpha', new THREE.BufferAttribute(lAlphaArr, 1));
  lightningGeo.setIndex(lIndices);
  lightningGeo.setDrawRange(0, 0);
  geometries.push(lightningGeo);

  const lightningMat = new THREE.ShaderMaterial({
    vertexShader: `
      attribute float aAlpha;
      varying vec2 vUv;
      varying float vAlpha;
      void main() {
        vUv = uv;
        vAlpha = aAlpha;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying float vAlpha;
      void main() {
        float across = sin(vUv.y * 3.14159265);
        float core = pow(max(0.0, across), 3.2);
        float glow = pow(max(0.0, across), 1.3) * 0.36;
        float a = (core * 0.85 + glow) * vAlpha;
        if (a < 0.02) discard;
        vec3 col = ${isDark ? 'mix(vec3(0.95, 0.08, 0.08), vec3(1.65, 0.22, 0.18), core)' : 'mix(vec3(1.06, 0.74, 0.22), vec3(1.22, 1.12, 0.82), core)'};
        gl_FragColor = vec4(col, min(0.76, a));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  materials.push(lightningMat);
  const lightningMesh = new THREE.Mesh(lightningGeo, lightningMat);
  lightningMesh.frustumCulled = false;
  root.add(lightningMesh);

  let quadCursor = 0;
  let lightningTimer = 99;
  const cachedBolts: Array<{ pts: THREE.Vector3[]; width: number; alpha: number }> = [];

  const emitRibbonQuad = (a: THREE.Vector3, b: THREE.Vector3, halfW: number, alpha: number, camPos: THREE.Vector3) => {
    if (quadCursor >= MAX_LIGHTNING_QUADS) return;
    _dir.subVectors(b, a);
    if (_dir.lengthSq() < 1e-6) return;
    _dir.normalize();
    _toCam.subVectors(camPos, a).normalize();
    _side.crossVectors(_dir, _toCam);
    if (_side.lengthSq() < 1e-6) _side.set(1, 0, 0);
    _side.normalize().multiplyScalar(halfW);

    const v = quadCursor * 4;
    const pOff = v * 3;
    lPosArr[pOff + 0] = a.x + _side.x; lPosArr[pOff + 1] = a.y + _side.y; lPosArr[pOff + 2] = a.z + _side.z;
    lPosArr[pOff + 3] = a.x - _side.x; lPosArr[pOff + 4] = a.y - _side.y; lPosArr[pOff + 5] = a.z - _side.z;
    lPosArr[pOff + 6] = b.x + _side.x; lPosArr[pOff + 7] = b.y + _side.y; lPosArr[pOff + 8] = b.z + _side.z;
    lPosArr[pOff + 9] = b.x - _side.x; lPosArr[pOff + 10] = b.y - _side.y; lPosArr[pOff + 11] = b.z - _side.z;

    lAlphaArr[v + 0] = alpha;
    lAlphaArr[v + 1] = alpha;
    lAlphaArr[v + 2] = alpha;
    lAlphaArr[v + 3] = alpha;
    quadCursor++;
  };

  const buildHelicalLightningForBeam = (
    top: THREE.Vector3,
    bottom: THREE.Vector3,
    helixRadius: number,
    jitterAmp: number,
    segs: number,
    baseWidth: number,
    alpha: number,
    boltCount: number
  ) => {
    _dir.subVectors(bottom, top).normalize();
    if (Math.abs(_dir.y) < 0.9) _perpA.crossVectors(_dir, _upAxis).normalize();
    else _perpA.set(1, 0, 0);
    _perpB.crossVectors(_dir, _perpA).normalize();

    for (let b = 0; b < boltCount; b++) {
      const startAng = Math.random() * Math.PI * 2;
      const twists = (1.6 + Math.random() * 1.4) * (b % 2 === 0 ? 1 : -1);
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const p = new THREE.Vector3().lerpVectors(top, bottom, t);
        const ang = startAng + t * Math.PI * 2 * twists;
        const taper = Math.sin(t * Math.PI) * 0.65 + 0.35;
        const rad = helixRadius * taper + (Math.random() - 0.5) * jitterAmp;
        p.addScaledVector(_perpA, Math.cos(ang) * rad + (Math.random() - 0.5) * jitterAmp * 0.65);
        p.addScaledVector(_perpB, Math.sin(ang) * rad + (Math.random() - 0.5) * jitterAmp * 0.65);
        pts.push(p);
      }
      cachedBolts.push({ pts, width: baseWidth, alpha });

      // Jagged branching forks splitting outward from trunk vertices!
      for (let i = 2; i < segs - 1; i++) {
        if (Math.random() < 0.30) {
          const branchPts: THREE.Vector3[] = [pts[i].clone()];
          const branchAng = Math.random() * Math.PI * 2;
          const bDir = new THREE.Vector3()
            .addScaledVector(_perpA, Math.cos(branchAng))
            .addScaledVector(_perpB, Math.sin(branchAng))
            .addScaledVector(_dir, 0.35)
            .normalize();
          const bLen = 0.28 + Math.random() * 0.38;
          const cur = pts[i].clone();
          for (let step = 1; step <= 3; step++) {
            cur.addScaledVector(bDir, bLen * 0.5);
            cur.x += (Math.random() - 0.5) * jitterAmp * 0.85;
            cur.y += (Math.random() - 0.5) * jitterAmp * 0.65;
            cur.z += (Math.random() - 0.5) * jitterAmp * 0.85;
            branchPts.push(cur.clone());
          }
          cachedBolts.push({ pts: branchPts, width: baseWidth * 0.52, alpha: alpha * 0.78 });
        }
      }
    }
  };

  // =========================================================================
  // 6. RING CHARGE PARTICLES + IMPACT SPARKS + FLYING 3D ROCK CHUNKS + DUST
  // =========================================================================
  const chargePartCount = EYE_COUNT * 8;
  const chgPos = new Float32Array(chargePartCount * 3);
  const chgAlpha = new Float32Array(chargePartCount);
  const chgGeo = new THREE.BufferGeometry();
  chgGeo.setAttribute('position', new THREE.BufferAttribute(chgPos, 3));
  chgGeo.setAttribute('aAlpha', new THREE.BufferAttribute(chgAlpha, 1));
  geometries.push(chgGeo);
  const chgPoints = new THREE.Points(chgGeo, roundSparkMat);
  chgPoints.frustumCulled = false;
  chgPoints.visible = false;
  root.add(chgPoints);

  // Impact sparks pool
  const impSparkCount = 180;
  const impPos = new Float32Array(impSparkCount * 3);
  const impAlpha = new Float32Array(impSparkCount);
  const impState = Array.from({ length: impSparkCount }, () => ({
    pos: new THREE.Vector3(0, -100, 0),
    vel: new THREE.Vector3(),
    age: 99,
    life: 0.7
  }));
  let impCursor = 0;
  const impGeo = new THREE.BufferGeometry();
  impGeo.setAttribute('position', new THREE.BufferAttribute(impPos, 3));
  impGeo.setAttribute('aAlpha', new THREE.BufferAttribute(impAlpha, 1));
  geometries.push(impGeo);
  const impPoints = new THREE.Points(impGeo, roundSparkMat);
  impPoints.frustumCulled = false;
  root.add(impPoints);

  const spawnSparks = (origin: THREE.Vector3, count: number, speed = 4.2) => {
    for (let i = 0; i < count; i++) {
      const s = impState[impCursor % impSparkCount];
      impCursor++;
      const a = Math.random() * Math.PI * 2;
      const spd = 1.0 + Math.random() * speed;
      s.pos.set(origin.x, -0.22, origin.z);
      s.vel.set(Math.cos(a) * spd, 2.2 + Math.random() * 4.5, Math.sin(a) * spd);
      s.age = 0;
      s.life = 0.5 + Math.random() * 0.55;
    }
  };

  // Flying 3D Rock Chunks (InstancedMesh tumbling out of every crater!)
  const rockCount = 108;
  const rockGeo = createRockChunkGeometry();
  geometries.push(rockGeo);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x3b352d,
    emissive: new THREE.Color(0x3a1c06),
    emissiveIntensity: 0.32,
    roughness: 0.90,
    metalness: 0.05
  });
  materials.push(rockMat);
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rockInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  rockInst.frustumCulled = false;
  rockInst.visible = false;
  root.add(rockInst);

  const rockState = Array.from({ length: rockCount }, () => ({
    pos: new THREE.Vector3(0, -100, 0),
    vel: new THREE.Vector3(),
    rot: new THREE.Euler(),
    spin: new THREE.Vector3(),
    scale: 1,
    age: 99,
    life: 1.4
  }));
  let rockCursor = 0;

  const spawnRocks = (origin: THREE.Vector3, count: number, speed = 4.4, scaleMult = 1.0) => {
    for (let i = 0; i < count; i++) {
      const r = rockState[rockCursor % rockCount];
      rockCursor++;
      const a = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * speed;
      r.pos.set(origin.x + Math.cos(a) * 0.25, -0.18, origin.z + Math.sin(a) * 0.25);
      r.vel.set(Math.cos(a) * spd, 2.8 + Math.random() * 5.2, Math.sin(a) * spd);
      r.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      r.spin.set((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
      r.scale = (0.55 + Math.random() * 1.15) * scaleMult;
      r.age = 0;
      r.life = 1.05 + Math.random() * 0.85;
    }
  };

  // Billowing dust puff sprites around beam impacts
  const dustCount = 64;
  const dustPool: Array<{
    sprite: THREE.Sprite;
    mat: THREE.SpriteMaterial;
    vel: THREE.Vector3;
    age: number;
    life: number;
    baseScale: number;
  }> = [];
  let dustCursor = 0;
  for (let i = 0; i < dustCount; i++) {
    const mat = new THREE.SpriteMaterial({
      map: dustTex,
      color: 0xcab08a,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    materials.push(mat);
    const sp = new THREE.Sprite(mat);
    sp.visible = false;
    root.add(sp);
    dustPool.push({
      sprite: sp,
      mat,
      vel: new THREE.Vector3(),
      age: 99,
      life: 1.2,
      baseScale: 1.0
    });
  }

  const spawnDust = (origin: THREE.Vector3, count: number, spread = 2.0, scaleMult = 1.0) => {
    for (let i = 0; i < count; i++) {
      const d = dustPool[dustCursor % dustCount];
      dustCursor++;
      const a = Math.random() * Math.PI * 2;
      const spd = 0.6 + Math.random() * spread;
      d.sprite.position.set(origin.x + Math.cos(a) * 0.25, -0.05 + Math.random() * 0.25, origin.z + Math.sin(a) * 0.25);
      d.vel.set(Math.cos(a) * spd, 0.55 + Math.random() * 1.35, Math.sin(a) * spd);
      d.baseScale = (0.95 + Math.random() * 1.15) * scaleMult;
      d.sprite.scale.setScalar(d.baseScale * 0.45);
      d.sprite.visible = true;
      d.age = 0;
      d.life = 0.9 + Math.random() * 0.7;
    }
  };

  // END: Shattering glass domain shards
  const shardCount = 84;
  const shardGeo = new THREE.ConeGeometry(0.68, 1.75, 3);
  shardGeo.scale(1.0, 1.0, 0.06);
  geometries.push(shardGeo);
  const shardMat = new THREE.MeshPhysicalMaterial({
    color: 0x222638,
    emissive: new THREE.Color(0x523b0d),
    emissiveIntensity: 0.42,
    metalness: 0.35,
    roughness: 0.14,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide
  });
  materials.push(shardMat);
  const shardInst = new THREE.InstancedMesh(shardGeo, shardMat, shardCount);
  shardInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  shardInst.frustumCulled = false;
  root.add(shardInst);

  const shardData = Array.from({ length: shardCount }, (_, i) => {
    const theta = Math.acos(2 * Math.random() - 1);
    const phi = (i / shardCount) * Math.PI * 2 * 5.3;
    const r = 4.2 + Math.random() * 6.5;
    const dir = new THREE.Vector3(
      Math.sin(theta) * Math.cos(phi),
      Math.cos(theta) * 0.72 + 0.15,
      Math.sin(theta) * Math.sin(phi)
    ).normalize();
    return {
      dir,
      startDist: r,
      speed: 7.0 + Math.random() * 8.0,
      rot: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
      spin: new THREE.Vector3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6),
      scale: 0.5 + Math.random() * 0.85
    };
  });

  // =========================================================================
  // STATE MACHINE
  // =========================================================================
  let active = false;
  let elapsed = 0;
  let cooldown = 0;
  let phase: JudgmentPhase = 'idle';
  let expandPlayed = false;
  let eyesPlayed = false;
  let ringsPlayed = false;
  let lastWavePlayed = -1;
  let finishImpactPlayed = false;
  let shatterPlayed = false;
  let microFlashTimer = 0;

  const savedCamPos = new THREE.Vector3();
  const savedLookAt = new THREE.Vector3();
  const camPosOut = new THREE.Vector3();
  const camLookOut = new THREE.Vector3();

  let lastUiActive = false;
  let lastUiPhase: JudgmentPhase = 'idle';
  let lastUiTitle = false;
  let lastUiDim = -1;
  let lastUiFlash = -1;

  const emitUi = (dimOpacity: number, flashOpacity: number, titleVisible: boolean, force = false) => {
    const qDim = Math.round(dimOpacity * 50);
    const qFlash = Math.round(flashOpacity * 50);
    if (
      !force &&
      active === lastUiActive &&
      phase === lastUiPhase &&
      titleVisible === lastUiTitle &&
      qDim === lastUiDim &&
      qFlash === lastUiFlash
    ) {
      return;
    }
    lastUiActive = active;
    lastUiPhase = phase;
    lastUiTitle = titleVisible;
    lastUiDim = qDim;
    lastUiFlash = qFlash;
    onUiChange({
      active,
      phase,
      titleVisible,
      dimOpacity,
      flashOpacity,
      cooldownRemaining: cooldown
    });
  };

  const resetEffects = () => {
    slots.forEach((s) => {
      s.impactFired = false;
      s.impactTime = 0;
      s.ringPivot.visible = false;
      s.orbSprite.visible = false;
      s.beamGroup.visible = false;
      s.crackMesh.visible = false;
      s.flareMesh.visible = false;
    });
    skyCircleGroup.visible = false;
    bigBeamGroup.visible = false;
    bigCrackMesh.visible = false;
    pShockRing.visible = false;
    cachedBolts.length = 0;
    lightningGeo.setDrawRange(0, 0);
    lightningTimer = 99;
    impState.forEach((s) => { s.age = 99; });
    rockState.forEach((r) => { r.age = 99; });
    dustPool.forEach((d) => { d.age = 99; d.sprite.visible = false; });
    microFlashTimer = 0;
  };

  const start = (currentCamPos: THREE.Vector3, currentLookAt: THREE.Vector3): boolean => {
    if (active) return false;
    audio.unlock();
    if (!enemy.isAlive()) enemy.respawn();
    resetEffects();

    active = true;
    elapsed = 0;
    cooldown = 0;
    phase = 'charge';
    expandPlayed = false;
    eyesPlayed = false;
    ringsPlayed = false;
    lastWavePlayed = -1;
    finishImpactPlayed = false;
    shatterPlayed = false;

    savedCamPos.copy(currentCamPos);
    savedLookAt.copy(currentLookAt);
    root.visible = true;
    audio.playCharge();
    emitUi(0, 0, false, true);
    return true;
  };

  const hideEyes = () => {
    eyeBezelInst.visible = false;
    eyeBallInst.visible = false;
    eyeWingInst.visible = false;
  };

  const update = (time: number, dt: number, seraphPos: THREE.Vector3): JudgmentFrameOutput => {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    // Keep updating lingering sparks, rocks & dust even after active ends so nothing pops out
    let anyImpSpark = false;
    const ip = impGeo.attributes.position as THREE.BufferAttribute;
    const ia = impGeo.attributes.aAlpha as THREE.BufferAttribute;
    for (let i = 0; i < impSparkCount; i++) {
      const s = impState[i];
      if (s.age < s.life) {
        anyImpSpark = true;
        s.age += safeDt;
        const p = s.age / s.life;
        s.vel.y -= 8.0 * safeDt;
        s.vel.multiplyScalar(Math.pow(0.28, safeDt));
        s.pos.addScaledVector(s.vel, safeDt);
        if (s.pos.y < -0.25) { s.pos.y = -0.25; s.vel.y *= -0.32; }
        ip.setXYZ(i, s.pos.x, s.pos.y, s.pos.z);
        ia.setX(i, Math.max(0, 1 - p * p));
      } else {
        ip.setXYZ(i, 0, -100, 0);
        ia.setX(i, 0);
      }
    }
    ip.needsUpdate = true;
    ia.needsUpdate = true;
    impPoints.visible = anyImpSpark;

    let anyRock = false;
    for (let i = 0; i < rockCount; i++) {
      const r = rockState[i];
      if (r.age < r.life) {
        anyRock = true;
        r.age += safeDt;
        const p = r.age / r.life;
        r.vel.y -= 11.2 * safeDt;
        r.pos.addScaledVector(r.vel, safeDt);
        if (r.pos.y < -0.22) {
          r.pos.y = -0.22;
          r.vel.y *= -0.35;
          r.vel.x *= 0.72;
          r.vel.z *= 0.72;
        }
        r.rot.x += r.spin.x * safeDt;
        r.rot.y += r.spin.y * safeDt;
        r.rot.z += r.spin.z * safeDt;
        _dummy.position.copy(r.pos);
        _dummy.rotation.copy(r.rot);
        _dummy.scale.setScalar(r.scale * Math.max(0.01, 1 - p * p * 0.85));
        _dummy.updateMatrix();
        rockInst.setMatrixAt(i, _dummy.matrix);
      } else {
        _dummy.position.set(0, -100, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        rockInst.setMatrixAt(i, _dummy.matrix);
      }
    }
    rockInst.instanceMatrix.needsUpdate = true;
    rockInst.visible = anyRock;

    let anyDust = false;
    for (let i = 0; i < dustCount; i++) {
      const d = dustPool[i];
      if (d.age < d.life) {
        anyDust = true;
        d.age += safeDt;
        const p = d.age / d.life;
        d.vel.multiplyScalar(Math.pow(0.24, safeDt));
        d.sprite.position.addScaledVector(d.vel, safeDt);
        d.sprite.scale.setScalar(d.baseScale * (0.45 + p * 1.45));
        d.mat.opacity = Math.sin(p * Math.PI) * 0.42;
      } else {
        d.sprite.visible = false;
        d.mat.opacity = 0;
      }
    }

    if (!active) {
      root.visible = anyImpSpark || anyRock || anyDust;
      return {
        active: false,
        wingFold: 0,
        ringSpeedMult: 1,
        enemyHitIntensity: 0,
        hideWorldFactor: 0,
        cameraOverride: { active: false, pos: camPosOut, lookAt: camLookOut, shake: 0 },
        bloomCapFactor: 1.0
      };
    }

    elapsed += safeDt;
    if (microFlashTimer > 0) microFlashTimer = Math.max(0, microFlashTimer - safeDt);

    let wingFold = 0;
    let ringSpeedMult = 1;
    let enemyHitIntensity = 0;
    let hideWorldFactor = 0;
    let dimOpacity = 0;
    let flashOpacity = microFlashTimer > 0 ? (microFlashTimer / 0.12) * 0.16 : 0;
    let titleVisible = false;
    let shake = 0;
    let bloomCapFactor = 1.0;

    sucPoints.visible = false;
    shockSphere.visible = false;
    chgPoints.visible = false;
    pShockRing.visible = false;
    shardInst.visible = false;
    skyCircleGroup.visible = false;
    bigBeamGroup.visible = false;

    const tgt = enemy.targetCenter;
    const coreX = seraphPos.x;
    const coreY = 2.32 + seraphPos.y;
    const coreZ = seraphPos.z;

    // Dynamically track Seraphim -> Target so eyes, magic circles, beams & finish strike
    // actively swarm and trace the moving target instead of staying fixed in the background!
    const toTgtX = tgt.x - seraphPos.x;
    const toTgtZ = tgt.z - seraphPos.z;
    const toTgtLen = Math.hypot(toTgtX, toTgtZ) || 1;
    const fwdX = toTgtX / toTgtLen;
    const fwdZ = toTgtZ / toTgtLen;
    const rightX = -fwdZ;
    const rightZ = fwdX;

    for (let i = 0; i < EYE_COUNT; i++) {
      const s = slots[i];
      const frac = i / (EYE_COUNT - 1);
      const theta = (frac - 0.5) * Math.PI * 1.06;
      const sway = Math.sin(time * 2.1 + s.phase) * 0.42;
      const bob = Math.cos(time * 1.7 + s.phase) * 0.28;
      const lateral = Math.sin(theta) * 5.8 + sway;
      const arcForward = 1.65 + (1 - Math.cos(theta)) * 1.15;

      // Anchor arc in front of/around Seraphim facing the target, with live flight motion
      s.eyePos.set(
        seraphPos.x + rightX * lateral + fwdX * arcForward,
        seraphPos.y + 2.75 + Math.cos(theta) * 3.05 + bob,
        seraphPos.z + rightZ * lateral + fwdZ * arcForward
      );

      // Impact traces the live target position!
      if (i % 4 === 1) {
        const jitterAng = i * 2.1 + time * 0.4;
        s.impactPos.set(
          tgt.x + Math.cos(jitterAng) * 0.45,
          -0.255,
          tgt.z + Math.sin(jitterAng) * 0.45
        );
      } else {
        const ringAng = (i / EYE_COUNT) * Math.PI * 2 + 0.25;
        const ringRad = 1.45 + (i % 3) * 0.48;
        s.impactPos.set(
          tgt.x + Math.cos(ringAng) * ringRad,
          -0.255,
          tgt.z + Math.sin(ringAng) * ringRad * 0.85
        );
      }

      _dir.subVectors(s.impactPos, s.eyePos).normalize();
      s.ringPos.copy(s.eyePos).addScaledVector(_dir, 0.95);
      s.ringPivot.position.copy(s.ringPos);
      _ringLookTarget.copy(s.impactPos);
      s.ringPivot.lookAt(_ringLookTarget);

      s.orbSprite.position.copy(s.ringPos);

      s.beamLen = s.ringPos.distanceTo(s.impactPos);
      _mid.copy(s.ringPos).lerp(s.impactPos, 0.5);
      s.beamGroup.position.copy(_mid);
      _dir.subVectors(s.ringPos, s.impactPos).normalize();
      s.beamGroup.quaternion.setFromUnitVectors(_upAxis, _dir);
      s.beamGroup.scale.set(s.beamWidth, s.beamLen, s.beamWidth);

      s.crackMesh.position.set(s.impactPos.x, -0.258, s.impactPos.z);
      s.flareMesh.position.set(s.impactPos.x, -0.248, s.impactPos.z);
    }

    skyCircleGroup.position.set(tgt.x, 7.6, tgt.z);
    bigBeamGroup.position.set(tgt.x, -0.26 + bigBeamLen * 0.5, tgt.z);
    bigCrackMesh.position.set(tgt.x, -0.254, tgt.z);

    const setDomainOpacity = (op: number) => {
      domeMat.uniforms.uOpacity.value = op;
      domeMat.uniforms.uTime.value = time;
      floorMat.opacity = op;
      sacredMat.uniforms.uOpacity.value = op * 0.38;
      sacredMat.uniforms.uTime.value = time;
      runeRingMats.forEach((m) => {
        m.uniforms.uOpacity.value = op * 0.80;
        m.uniforms.uTime.value = time;
      });
      hideWorldFactor = op;
    };

    let needsLightning = false;
    let bigBeamActiveForLightning = false;
    let bigBeamLightningAlpha = 0;

    // -----------------------------------------------------------------------
    // PHASE 1: INITIAL CHARGE (0.0 - 1.0s)
    // -----------------------------------------------------------------------
    if (elapsed < T_CHARGE_END) {
      phase = 'charge';
      const p = elapsed / T_CHARGE_END;
      const ease = p * p * (3 - 2 * p);
      dimOpacity = ease * 0.34;
      wingFold = -ease * 1.0;
      ringSpeedMult = 1.0 + ease * 10.0;
      setDomainOpacity(0);
      hideEyes();

      sucPoints.visible = true;
      const sp = sucGeo.attributes.position as THREE.BufferAttribute;
      const sa = sucGeo.attributes.aAlpha as THREE.BufferAttribute;
      for (let i = 0; i < sucCount; i++) {
        const s = sucData[i];
        const prog = (s.phase + elapsed * s.speed * 0.85) % 1.0;
        const r = s.dist * (1.0 - prog);
        const a = s.angle + prog * 3.5;
        sp.setXYZ(i, coreX + Math.cos(a) * r, coreY + s.elev * (1.0 - prog), coreZ + Math.sin(a) * r);
        sa.setX(i, Math.sin(prog * Math.PI) * ease);
      }
      sp.needsUpdate = true;
      sa.needsUpdate = true;

      camPosOut.set(
        THREE.MathUtils.lerp(savedCamPos.x, -1.4, ease),
        THREE.MathUtils.lerp(savedCamPos.y, 1.98, ease),
        THREE.MathUtils.lerp(savedCamPos.z, 9.8, ease)
      );
      camLookOut.set(0.35, 2.08, 0.7);
      shake = ease * 0.02;
      bloomCapFactor = 0.65;
    }
    // -----------------------------------------------------------------------
    // PHASE 2: EXPAND (1.0 - 1.9s)
    // -----------------------------------------------------------------------
    else if (elapsed < T_EXPAND_END) {
      if (!expandPlayed) { expandPlayed = true; audio.playExpand(); }
      phase = 'expand';
      titleVisible = true;
      const p = (elapsed - T_CHARGE_END) / (T_EXPAND_END - T_CHARGE_END);
      const easeOut = 1 - Math.pow(1 - p, 3);
      dimOpacity = (1 - easeOut) * 0.34;
      wingFold = Math.sin(Math.min(1, p * 2.2) * Math.PI * 0.5) * (1 - p * 0.45);
      ringSpeedMult = THREE.MathUtils.lerp(11, 2.6, easeOut);
      flashOpacity = elapsed - T_CHARGE_END < 0.14 ? (1 - (elapsed - T_CHARGE_END) / 0.14) * 0.22 : 0;

      shockSphere.visible = true;
      shockSphere.position.set(coreX, coreY, coreZ);
      shockSphere.scale.setScalar(0.5 + easeOut * 28.0);
      shockMat.uniforms.uOpacity.value = (1 - p) * 0.30;
      setDomainOpacity(easeOut);
      hideEyes();

      camPosOut.set(
        THREE.MathUtils.lerp(-1.4, -1.6, easeOut),
        THREE.MathUtils.lerp(1.98, 3.0, easeOut),
        THREE.MathUtils.lerp(9.8, 13.8, easeOut)
      );
      camLookOut.set(0.32, 2.25, 0.55);
      shake = (1 - p) * 0.07;
      bloomCapFactor = 0.55;
    }
    // -----------------------------------------------------------------------
    // PHASE 3: 12 BIGGER EYES APPEAR & OPEN (1.9 - 2.9s)
    // -----------------------------------------------------------------------
    else if (elapsed < T_EYES_END) {
      if (!eyesPlayed) { eyesPlayed = true; audio.playEyeOpen(0); }
      phase = 'eyes';
      const p = (elapsed - T_EXPAND_END) / (T_EYES_END - T_EXPAND_END);
      wingFold = THREE.MathUtils.lerp(0.45, 0.14, p);
      ringSpeedMult = 1.8;
      setDomainOpacity(1.0);

      eyeBezelInst.visible = true;
      eyeBallInst.visible = true;
      eyeWingInst.visible = true;
      updateEyeMeshes(time, p, THREE.MathUtils.clamp(p * 2.8, 0, 1), 0.36);

      camPosOut.set(-1.8 + p * 0.7, 3.2 - p * 0.1, 13.9);
      camLookOut.set(0.32, 2.38, 0.45);
      bloomCapFactor = 0.50;
    }
    // -----------------------------------------------------------------------
    // PHASE 4: RINGS (2.9 - 3.9s, 1.0s) — Magic circles scale up from zero & spin!
    // -----------------------------------------------------------------------
    else if (elapsed < T_RINGS_END) {
      if (!ringsPlayed) { ringsPlayed = true; audio.playEyeOpen(1); }
      phase = 'rings';
      const p = (elapsed - T_EYES_END) / (T_RINGS_END - T_EYES_END);
      const easeOut = 1 - Math.pow(1 - p, 2.5);
      wingFold = 0.16;
      ringSpeedMult = 2.4;
      setDomainOpacity(1.0);

      eyeBezelInst.visible = true;
      eyeBallInst.visible = true;
      eyeWingInst.visible = true;
      updateEyeMeshes(time, 1.0, 1.0, 0.40);

      for (let i = 0; i < EYE_COUNT; i++) {
        const s = slots[i];
        s.ringPivot.visible = true;
        s.ringPivot.scale.setScalar(Math.max(0.001, easeOut * s.ringRadius));
        s.ringMesh.rotation.z += safeDt * s.ringSpinSpeed;
        s.ringMat.opacity = Math.min(0.96, easeOut * 0.96);
        s.orbSprite.visible = false;
        s.beamGroup.visible = false;
      }

      camPosOut.set(-1.1 + p * 0.8, 3.1, 13.9);
      camLookOut.set(0.34, 2.36, 0.5);
      bloomCapFactor = 0.46;
    }
    // -----------------------------------------------------------------------
    // PHASE 5: RING CHARGE (3.9 - 4.5s, 0.6s) — Particles pulled into rings, bright orb grows!
    // -----------------------------------------------------------------------
    else if (elapsed < T_RING_CHARGE_END) {
      phase = 'ringCharge';
      const p = (elapsed - T_RINGS_END) / (T_RING_CHARGE_END - T_RINGS_END);
      const ease = p * p * (3 - 2 * p);
      wingFold = 0.14;
      ringSpeedMult = 3.8;
      setDomainOpacity(1.0);

      eyeBezelInst.visible = true;
      eyeBallInst.visible = true;
      eyeWingInst.visible = true;
      updateEyeMeshes(time, 1.0, 1.0, 0.42);

      chgPoints.visible = true;
      const cp = chgGeo.attributes.position as THREE.BufferAttribute;
      const ca = chgGeo.attributes.aAlpha as THREE.BufferAttribute;
      let k = 0;

      for (let i = 0; i < EYE_COUNT; i++) {
        const s = slots[i];
        s.ringPivot.visible = true;
        s.ringPivot.scale.setScalar(s.ringRadius * (1.0 + ease * 0.08));
        s.ringMesh.rotation.z += safeDt * s.ringSpinSpeed * (1.0 + ease * 1.9);
        s.ringMat.opacity = 0.96;

        // Growing luminous charge orb in each ring center
        s.orbSprite.visible = true;
        const orbScale = 0.12 + ease * 0.72 + Math.sin(time * 28 + i) * 0.04;
        s.orbSprite.scale.setScalar(orbScale);
        s.orbMat.opacity = 0.25 + ease * 0.68;

        // Inward swirling charge sparks pulled into each magic circle center
        for (let j = 0; j < 8; j++) {
          const prog = (p * 1.45 + j * 0.125 + s.phase * 0.2) % 1.0;
          const r = (1 - prog) * 1.15;
          const ang = prog * Math.PI * 3.5 + j * 0.785 + s.phase;
          cp.setXYZ(
            k,
            s.ringPos.x + Math.cos(ang) * r,
            s.ringPos.y + Math.sin(ang) * r * 0.85,
            s.ringPos.z + Math.sin(ang * 2.0) * r * 0.45
          );
          ca.setX(k, Math.sin(prog * Math.PI) * 0.92);
          k++;
        }
      }
      cp.needsUpdate = true;
      ca.needsUpdate = true;

      camPosOut.set(-0.3 + p * 0.5, 3.05, 13.7);
      camLookOut.set(0.38, 2.30, 0.65);
      bloomCapFactor = 0.45;
    }
    // -----------------------------------------------------------------------
    // PHASE 6: BEAMS + LIGHTNING + IMPACTS (4.5 - 6.5s, 2.0s)
    // -----------------------------------------------------------------------
    else if (elapsed < T_BEAMS_END) {
      phase = 'beams';
      const rel = elapsed - T_RING_CHARGE_END; // 0..2.0s
      wingFold = 0.28;
      ringSpeedMult = 4.6;
      setDomainOpacity(1.0);
      needsLightning = true;

      eyeBezelInst.visible = true;
      eyeBallInst.visible = true;
      eyeWingInst.visible = true;
      updateEyeMeshes(time, 1.0, 1.0, 0.46);

      const curWave = Math.min(2, Math.floor(rel / 0.24));
      if (rel < 0.75 && curWave > lastWavePlayed) {
        lastWavePlayed = curWave;
        audio.playBeamWave(curWave);
      }

      let activeBeamsCount = 0;
      for (let i = 0; i < EYE_COUNT; i++) {
        const s = slots[i];
        s.ringPivot.visible = true;
        s.ringPivot.scale.setScalar(s.ringRadius * 1.08);
        s.ringMesh.rotation.z += safeDt * s.ringSpinSpeed * 2.4;
        s.ringMat.opacity = 0.96;

        const age = rel - s.fireDelay;
        if (age < 0) {
          // Charged & trembling right before wave fires
          s.orbSprite.visible = true;
          s.orbSprite.scale.setScalar(0.84 + Math.sin(time * 36 + i) * 0.08);
          s.orbMat.opacity = 0.92;
          s.beamGroup.visible = false;
        } else {
          activeBeamsCount++;
          const extend = Math.min(1.0, age / 0.14);
          // Fade beams gently during final 0.25s so the sky finale reads cleanly
          const tailFade = THREE.MathUtils.clamp((2.0 - rel) / 0.28, 0.0, 1.0);
          const pulse = 0.88 + Math.sin(time * 24 + i * 1.9) * 0.12;

          s.orbSprite.visible = true;
          s.orbSprite.scale.setScalar(0.68 * tailFade + 0.12);
          s.orbMat.opacity = 0.65 * tailFade;

          s.beamGroup.visible = tailFade > 0.02;
          s.beamMat.uniforms.uTime.value = time;
          s.beamMat.uniforms.uExtend.value = extend;
          s.beamMat.uniforms.uIntensity.value = pulse * tailFade * 0.96;

          if (extend >= 0.94) {
            if (!s.impactFired) {
              s.impactFired = true;
              s.impactTime = elapsed;
              spawnSparks(s.impactPos, 14, 4.2);
              spawnRocks(s.impactPos, 6, 4.0, 0.92);
              spawnDust(s.impactPos, 3, 1.6, 0.95);
              microFlashTimer = Math.max(microFlashTimer, 0.07);
              shake = Math.max(shake, 0.12);
            } else {
              shake = Math.max(shake, 0.045 * tailFade);
            }
            const impAge = elapsed - s.impactTime;
            s.crackMesh.visible = true;
            s.crackMat.uniforms.uCrack.value = Math.min(1.0, impAge * 4.5);

            s.flareMesh.visible = tailFade > 0.02;
            const flarePulse = 0.85 + Math.sin(time * 18 + i) * 0.15;
            s.flareMesh.scale.setScalar(0.85 + Math.min(0.6, impAge * 0.9) * 0.45);
            s.flareMat.uniforms.uIntensity.value = flarePulse * tailFade * 0.88;
          }
        }
      }

      enemyHitIntensity = Math.min(1.0, activeBeamsCount / 7.0);

      // Wide dramatic frame showing Seraphim + 12 magic circles + beams + impacts + enemy!
      camPosOut.set(-1.9 + (rel / 2.0) * 0.8, 2.85, 13.6);
      camLookOut.set(0.42, 2.15, 0.82);
      bloomCapFactor = 0.58;
    }
    // -----------------------------------------------------------------------
    // PHASE 7: FINISH (6.5 - 7.7s, 1.2s) — Large sky magic circle + huge finish beam!
    // -----------------------------------------------------------------------
    else if (elapsed < T_FINISH_END) {
      phase = 'finish';
      const rel = elapsed - T_BEAMS_END; // 0..1.2s
      wingFold = 0.34;
      ringSpeedMult = 5.2;
      setDomainOpacity(1.0);
      needsLightning = true;
      bigBeamActiveForLightning = rel >= 0.24;

      eyeBezelInst.visible = true;
      eyeBallInst.visible = true;
      eyeWingInst.visible = true;
      updateEyeMeshes(time, 1.0, 1.0, 0.48);

      // Keep outer small rings fading softly while floor orange cracks stay blazing
      const ringFade = Math.max(0, 1 - rel / 0.55);
      for (let i = 0; i < EYE_COUNT; i++) {
        const s = slots[i];
        s.ringPivot.visible = ringFade > 0.02;
        s.ringMesh.rotation.z += safeDt * s.ringSpinSpeed * 2.0;
        s.ringMat.opacity = ringFade * 0.68;
        s.orbSprite.visible = false;
        s.beamGroup.visible = false;
        s.flareMesh.visible = false;
        s.crackMesh.visible = true;
        s.crackMat.uniforms.uCrack.value = 0.88;
      }

      // Giant ornate sky magic circle opens overhead!
      const openT = Math.min(1.0, rel / 0.26);
      const easeOpen = 1 - Math.pow(1 - openT, 3);
      skyCircleGroup.visible = true;
      skyCircleGroup.scale.setScalar(Math.max(0.01, easeOpen));
      skyOuterMesh.rotation.z += safeDt * 0.95;
      skyInnerMesh.rotation.z -= safeDt * 1.6;
      const circleFade = rel > 0.96 ? Math.max(0, 1 - (rel - 0.96) / 0.24) : 1.0;
      skyOuterMat.opacity = easeOpen * circleFade * 0.96;
      skyInnerMat.opacity = easeOpen * circleFade * 0.92;

      // Huge beam plunges straight down from sky circle onto enemy at rel = 0.24s!
      if (rel >= 0.24) {
        const bRel = rel - 0.24;
        const extend = Math.min(1.0, bRel / 0.12);
        const tailFade = rel > 0.94 ? Math.max(0, 1 - (rel - 0.94) / 0.26) : 1.0;
        bigBeamLightningAlpha = tailFade;

        bigBeamGroup.visible = tailFade > 0.02;
        bigBeamMat.uniforms.uTime.value = time;
        bigBeamMat.uniforms.uExtend.value = extend;
        bigBeamMat.uniforms.uIntensity.value = tailFade * (1.18 + Math.sin(time * 26) * 0.10);

        if (extend >= 0.92) {
          if (!finishImpactPlayed) {
            finishImpactPlayed = true;
            audio.playImpactPillar();
            enemy.shatter();
            spawnSparks(tgt, 56, 6.2);
            spawnRocks(tgt, 36, 6.4, 1.35);
            spawnDust(tgt, 18, 2.8, 1.45);
          }
          const postRel = Math.max(0, bRel - 0.10);
          const postT = Math.min(1.0, postRel / 0.85);

          bigCrackMesh.visible = true;
          bigCrackMat.uniforms.uCrack.value = 1.0;

          pShockRing.visible = true;
          pShockRing.scale.setScalar(0.85 + postT * 6.8);
          pShockMat.uniforms.uOpacity.value = Math.max(0, (1 - postT) * 0.82);

          // Brief controlled flash (max 0.30 for 0.15s — zero whiteout!)
          flashOpacity = postRel < 0.15 ? (1 - postRel / 0.15) * 0.30 : 0;
          shake = Math.max(0.05, (1 - postT) * 0.30);
        }
      }

      camPosOut.set(-2.3, 2.95, 14.2);
      camLookOut.set(0.45, 2.4, 0.95);
      bloomCapFactor = 0.58;
    }
    // -----------------------------------------------------------------------
    // PHASE 8: END (7.7 - 8.5s) — Domain shatters like glass!
    // -----------------------------------------------------------------------
    else if (elapsed < DURATION) {
      if (!shatterPlayed) { shatterPlayed = true; audio.playShatter(); }
      phase = 'end';
      const p = (elapsed - T_FINISH_END) / (DURATION - T_FINISH_END);
      const easeOut = 1 - Math.pow(1 - p, 2);

      hideEyes();
      setDomainOpacity(Math.max(0, 1 - p * 1.35));
      for (let i = 0; i < EYE_COUNT; i++) {
        const s = slots[i];
        s.ringPivot.visible = false;
        s.orbSprite.visible = false;
        s.beamGroup.visible = false;
        s.flareMesh.visible = false;
        s.crackMat.uniforms.uCrack.value = Math.max(0, 0.88 * (1 - p * 1.4));
      }
      bigCrackMat.uniforms.uCrack.value = Math.max(0, 1 - p * 1.4);

      shardInst.visible = true;
      shardMat.opacity = Math.max(0, (1 - p) * 0.72);
      for (let i = 0; i < shardCount; i++) {
        const s = shardData[i];
        const dist = s.startDist + easeOut * s.speed;
        _dummy.position.set(
          tgt.x * 0.5 + s.dir.x * dist,
          tgt.y + s.dir.y * dist - p * p * 3.0,
          tgt.z * 0.3 + s.dir.z * dist
        );
        _dummy.rotation.set(s.rot.x + s.spin.x * p, s.rot.y + s.spin.y * p, s.rot.z + s.spin.z * p);
        _dummy.scale.setScalar(s.scale * (1 - p * 0.45));
        _dummy.updateMatrix();
        shardInst.setMatrixAt(i, _dummy.matrix);
      }
      shardInst.instanceMatrix.needsUpdate = true;

      _endCamStart.set(-2.3, 2.95, 14.2);
      _endLookStart.set(0.45, 2.4, 0.95);
      camPosOut.lerpVectors(_endCamStart, savedCamPos, easeOut);
      camLookOut.lerpVectors(_endLookStart, savedLookAt, easeOut);
      bloomCapFactor = THREE.MathUtils.lerp(0.42, 1.0, p);
    }
    // -----------------------------------------------------------------------
    // FINISH -> ZERO COOLDOWN, respawn enemy right away!
    // -----------------------------------------------------------------------
    else {
      active = false;
      phase = 'idle';
      cooldown = COOLDOWN_SEC;
      enemy.respawn();
      slots.forEach((s) => { s.crackMesh.visible = false; });
      bigCrackMesh.visible = false;
      lightningGeo.setDrawRange(0, 0);
      emitUi(0, 0, false, true);
      return {
        active: false,
        wingFold: 0,
        ringSpeedMult: 1,
        enemyHitIntensity: 0,
        hideWorldFactor: 0,
        cameraOverride: { active: false, pos: camPosOut, lookAt: camLookOut, shake: 0 },
        bloomCapFactor: 1.0
      };
    }

    // =========================================================================
    // RESHAPE JAGGED BRANCHING LIGHTNING RIBBONS EVERY 0.08s
    // =========================================================================
    if (needsLightning) {
      lightningTimer += safeDt;
      if (lightningTimer >= LIGHTNING_REFRESH_SEC) {
        lightningTimer = 0;
        cachedBolts.length = 0;

        if (phase === 'beams') {
          const rel = elapsed - T_RING_CHARGE_END;
          const tailFade = THREE.MathUtils.clamp((2.0 - rel) / 0.28, 0.0, 1.0);
          for (let i = 0; i < EYE_COUNT; i++) {
            const s = slots[i];
            if (rel >= s.fireDelay && tailFade > 0.04) {
              buildHelicalLightningForBeam(
                s.ringPos,
                s.impactPos,
                s.beamWidth * 0.56,
                0.13,
                10,
                0.024,
                0.68 * tailFade,
                1
              );
            }
          }
        } else if (bigBeamActiveForLightning && bigBeamLightningAlpha > 0.04) {
          _pA.set(enemy.targetCenter.x, skyCirclePos.y, enemy.targetCenter.z);
          _pB.set(enemy.targetCenter.x, -0.24, enemy.targetCenter.z);
          buildHelicalLightningForBeam(
            _pA,
            _pB,
            1.35,
            0.34,
            15,
            0.056,
            0.84 * bigBeamLightningAlpha,
            3
          );
        }
      }

      // Billboards cached jagged ribbons to active camera position
      quadCursor = 0;
      for (let b = 0; b < cachedBolts.length; b++) {
        const bolt = cachedBolts[b];
        for (let i = 0; i < bolt.pts.length - 1; i++) {
          emitRibbonQuad(bolt.pts[i], bolt.pts[i + 1], bolt.width, bolt.alpha, camPosOut);
        }
      }
      lightningGeo.attributes.position.needsUpdate = true;
      lightningGeo.attributes.aAlpha.needsUpdate = true;
      lightningGeo.setDrawRange(0, quadCursor * 6);
      lightningMesh.visible = quadCursor > 0;
    } else {
      lightningMesh.visible = false;
      lightningGeo.setDrawRange(0, 0);
      lightningTimer = 99;
    }

    giantRingMeshes[0].rotation.z += safeDt * runeRingSpecs[0].speed;
    giantRingMeshes[1].rotation.z += safeDt * runeRingSpecs[1].speed;

    emitUi(dimOpacity, flashOpacity, titleVisible);

    return {
      active: true,
      wingFold,
      ringSpeedMult,
      enemyHitIntensity,
      hideWorldFactor,
      cameraOverride: {
        active: true,
        pos: camPosOut,
        lookAt: camLookOut,
        shake
      },
      bloomCapFactor
    };
  };

  const cancel = () => {
    if (!active) return;
    active = false;
    phase = 'idle';
    resetEffects();
    root.visible = false;
    emitUi(0, 0, false, true);
  };

  const dispose = () => {
    audio.dispose();
    scene.remove(root);
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return {
    start,
    cancel,
    isActive: () => active,
    getCooldownRemaining: () => cooldown,
    update,
    dispose
  };
}
