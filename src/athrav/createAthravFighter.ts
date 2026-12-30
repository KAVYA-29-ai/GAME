import * as THREE from 'three';

export type AthravAction = 'combo' | 'leap' | 'barrage' | 'ultimate' | 'idle';

export interface AthravFighterInput {
  worldMoveX?: number;
  worldMoveZ?: number;
  run?: boolean;
}

export interface AthravImpactInfo {
  kind: 'combo' | 'leap' | 'barrage' | 'ultimate';
  worldPos: THREE.Vector3;
  damage: number;
  isCrit: boolean;
  radius: number;
  knock: number;
  unblockable: boolean;
  lightTick?: boolean;
}

export interface AthravFighter {
  root: THREE.Group;
  getState: () => string;
  isAwakened: () => boolean;
  isBusy: () => boolean;
  triggerAction: (action: AthravAction, opponentPos?: THREE.Vector3) => void;
  setPosition: (x: number, z: number, yaw?: number) => void;
  flashHit: (kbX?: number, kbZ?: number) => void;
  setDefeated: (defeated: boolean) => void;
  update: (
    rawDt: number,
    t: number,
    camera: THREE.Camera,
    input?: AthravFighterInput
  ) => { bloomCapFactor: number; novaBoost: number };
  dispose: () => void;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const damp = (a: number, b: number, lambda: number, dt: number) =>
  lerp(a, b, 1 - Math.exp(-lambda * dt));

// ============================================================================
// SCULPTED GEOMETRY BUILDERS
// ============================================================================
function createBeveledBox(w: number, h: number, d: number, r = 0.04, bevelSeg = 3) {
  const cr = Math.min(r, w * 0.42, h * 0.42, d * 0.42);
  const iw = Math.max(0.004, w - cr * 2);
  const ih = Math.max(0.004, h - cr * 2);
  const id = Math.max(0.004, d - cr * 2);
  const hw = iw / 2;
  const hh = ih / 2;
  const corner = Math.min(cr, hw * 0.9, hh * 0.9);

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

function createCrescentSlashGeo(outerR: number, innerR: number, arcRad: number, segs = 28) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const angle = (t - 0.5) * arcRad;
    const taper = Math.sin(t * Math.PI);
    const curInner = lerp(outerR, innerR, taper);
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    positions.push(ca * curInner, 0, sa * curInner);
    positions.push(ca * outerR, 0, sa * outerR);
    uvs.push(t, 0, t, 1);
    if (i < segs) {
      const idx = i * 2;
      indices.push(idx, idx + 1, idx + 2, idx + 1, idx + 3, idx + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createFurBladeGeo(
  width = 0.28,
  length = 0.62,
  thickness = 0.14,
  archZ = 0.18,
  twist = 0.0,
  segs = 8
) {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const stride = 5;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const profileW = width * (0.68 + Math.sin(t * Math.PI * 0.85) * 0.48) * Math.pow(1 - t, 0.72);
    const profileD = thickness * (0.8 + (1 - t) * 0.45) * Math.pow(1 - t, 0.85);
    const y = t * length;
    const zCurve = Math.sin(t * Math.PI * 0.75) * archZ - t * t * archZ * 0.95;
    const xTwist = Math.sin(t * Math.PI * 0.9) * twist;
    const hw = Math.max(0.002, profileW * 0.5);
    const hd = Math.max(0.002, profileD * 0.5);

    const ring: Array<[number, number, number, number]> = [
      [xTwist - hw, y, zCurve - hd * 0.15, 0.0],
      [xTwist, y, zCurve + hd, 0.25],
      [xTwist + hw, y, zCurve - hd * 0.15, 0.5],
      [xTwist, y, zCurve - hd * 0.85, 0.75],
      [xTwist - hw, y, zCurve - hd * 0.15, 1.0]
    ];
    for (let j = 0; j < stride; j++) {
      positions.push(ring[j][0], ring[j][1], ring[j][2]);
      uvs.push(ring[j][3], t);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < stride - 1; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createHairLockGeo(width: number, length: number, archH: number, sideCurve = 0) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, -length * 0.52),
    new THREE.Vector3(sideCurve * 0.25, archH * 0.65, -length * 0.18),
    new THREE.Vector3(sideCurve * 0.75, archH, length * 0.22),
    new THREE.Vector3(sideCurve, archH * 0.55, length * 0.54)
  ]);
  const segs = 12;
  const radial = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const frames = curve.computeFrenetFrames(segs, false);

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPointAt(t);
    const rx = width * (0.42 + Math.sin(t * Math.PI) * 0.58) * Math.pow(1 - t * 0.45, 0.8);
    const ry = rx * 0.44;
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const ca = Math.cos(a) * rx;
      const sa = Math.sin(a) * ry;
      positions.push(
        p.x + B.x * ca + N.x * sa,
        p.y + B.y * ca + N.y * sa,
        p.z + B.z * ca + N.z * sa
      );
      uvs.push(j / radial, t);
    }
  }
  const ring = radial + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * ring + j;
      const b = a + 1;
      const c = a + ring;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedFangGeo(baseR: number, length: number, curveZ: number, curveX = 0) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(curveX * 0.4, -length * 0.5, curveZ * 0.65),
    new THREE.Vector3(curveX, -length, curveZ * 0.25)
  ]);
  const segs = 10;
  const radSeg = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const frames = curve.computeFrenetFrames(segs, false);

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPointAt(t);
    const r = Math.max(0.002, baseR * Math.pow(1 - t, 0.85));
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radSeg; j++) {
      const a = (j / radSeg) * Math.PI * 2;
      const vx = Math.cos(a) * r;
      const vz = Math.sin(a) * r;
      positions.push(
        p.x + N.x * vx + B.x * vz,
        p.y + N.y * vx + B.y * vz,
        p.z + N.z * vx + B.z * vz
      );
      uvs.push(j / radSeg, t);
    }
  }
  const stride = radSeg + 1;
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSeg; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createManeRibbonGeo(
  pts: Array<[number, number, number]>,
  baseWidth: number,
  phaseSeed: number,
  segs = 12
) {
  const curve = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const seeds: number[] = [];
  const upVec = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const side = new THREE.Vector3().crossVectors(tangent, upVec);
    if (side.lengthSq() < 0.001) side.set(1, 0, 0);
    side.normalize();
    const halfW = baseWidth * 0.5 * (0.65 + Math.sin(t * Math.PI * 0.72) * 0.55) * Math.pow(1 - t, 0.75);
    const arch = Math.sin(t * Math.PI) * baseWidth * 0.14;
    const normal = new THREE.Vector3().crossVectors(side, tangent).normalize();

    const left = p.clone().addScaledVector(side, -halfW);
    const mid = p.clone().addScaledVector(normal, arch);
    const right = p.clone().addScaledVector(side, halfW);

    positions.push(left.x, left.y, left.z, mid.x, mid.y, mid.z, right.x, right.y, right.z);
    uvs.push(0, t, 0.5, t, 1, t);
    seeds.push(phaseSeed, phaseSeed, phaseSeed);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 3;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    const e = a + 4;
    const f = a + 5;
    indices.push(a, d, b, b, d, e, b, e, c, c, e, f);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createLionSnoutGeo() {
  const sections = [
    { z: 0.18, y: 0.13, w: 0.36, ht: 0.24, hb: 0.12 },
    { z: 0.42, y: 0.11, w: 0.31, ht: 0.2, hb: 0.11 },
    { z: 0.68, y: 0.08, w: 0.25, ht: 0.16, hb: 0.1 },
    { z: 0.9, y: 0.05, w: 0.21, ht: 0.13, hb: 0.09 },
    { z: 1.04, y: 0.04, w: 0.16, ht: 0.1, hb: 0.07 }
  ];
  const radial = 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  sections.forEach((sec, si) => {
    const v = si / (sections.length - 1);
    for (let j = 0; j <= radial; j++) {
      const u = j / radial;
      const a = u * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const bridgeLift = sa > 0.3 ? Math.pow(sa, 2.0) * 0.045 : 0;
      const px = ca * sec.w * (sa > 0 ? 0.88 : 1.06);
      const py = sec.y + (sa >= 0 ? sa * sec.ht : sa * sec.hb) + bridgeLift;
      positions.push(px, py, sec.z);
      uvs.push(u, v);
    }
  });
  const stride = radial + 1;
  for (let i = 0; i < sections.length - 1; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ============================================================================
// PROCEDURAL PBR TEXTURES
// ============================================================================
export function createAthravTextures(anisotropy = 4) {
  const disposeList: THREE.Texture[] = [];
  const register = (canvas: HTMLCanvasElement, isColor = true) => {
    const tex = new THREE.CanvasTexture(canvas);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    tex.needsUpdate = true;
    disposeList.push(tex);
    return tex;
  };

  // 1. Face decal (1024x512) + strict eye-only emissive map
  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 1024;
  faceCanvas.height = 512;
  const fctx = faceCanvas.getContext('2d')!;
  fctx.clearRect(0, 0, 1024, 512);

  const eyeEmissiveCanvas = document.createElement('canvas');
  eyeEmissiveCanvas.width = 1024;
  eyeEmissiveCanvas.height = 512;
  const ectx = eyeEmissiveCanvas.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 1024, 512);

  const browShadeL = fctx.createRadialGradient(418, 178, 12, 418, 185, 118);
  browShadeL.addColorStop(0, 'rgba(92,50,24,0.34)');
  browShadeL.addColorStop(1, 'rgba(92,50,24,0)');
  fctx.fillStyle = browShadeL;
  fctx.fillRect(280, 90, 240, 170);

  const browShadeR = fctx.createRadialGradient(606, 178, 12, 606, 185, 118);
  browShadeR.addColorStop(0, 'rgba(92,50,24,0.34)');
  browShadeR.addColorStop(1, 'rgba(92,50,24,0)');
  fctx.fillStyle = browShadeR;
  fctx.fillRect(504, 90, 240, 170);

  for (const cx of [140, 884]) {
    const cg = fctx.createRadialGradient(cx, 265, 25, cx, 265, 195);
    cg.addColorStop(0, 'rgba(84,46,24,0.28)');
    cg.addColorStop(1, 'rgba(84,46,24,0)');
    fctx.fillStyle = cg;
    fctx.fillRect(0, 60, 1024, 452);
  }

  const noseLeft = fctx.createLinearGradient(470, 240, 502, 240);
  noseLeft.addColorStop(0, 'rgba(92,48,22,0)');
  noseLeft.addColorStop(1, 'rgba(92,48,22,0.32)');
  fctx.fillStyle = noseLeft;
  fctx.fillRect(468, 195, 36, 98);

  const noseRight = fctx.createLinearGradient(522, 240, 554, 240);
  noseRight.addColorStop(0, 'rgba(92,48,22,0.32)');
  noseRight.addColorStop(1, 'rgba(92,48,22,0)');
  fctx.fillStyle = noseRight;
  fctx.fillRect(520, 195, 36, 98);

  const noseUnder = fctx.createRadialGradient(512, 294, 4, 512, 294, 42);
  noseUnder.addColorStop(0, 'rgba(72,36,18,0.42)');
  noseUnder.addColorStop(1, 'rgba(72,36,18,0)');
  fctx.fillStyle = noseUnder;
  fctx.fillRect(464, 265, 96, 52);

  fctx.fillStyle = 'rgba(54,26,14,0.75)';
  fctx.beginPath();
  fctx.ellipse(492, 292, 10, 4.8, -0.28, 0, Math.PI * 2);
  fctx.ellipse(532, 292, 10, 4.8, 0.28, 0, Math.PI * 2);
  fctx.fill();

  fctx.fillStyle = 'rgba(255,228,198,0.16)';
  fctx.beginPath();
  fctx.moveTo(504, 206);
  fctx.lineTo(520, 206);
  fctx.lineTo(524, 282);
  fctx.lineTo(500, 282);
  fctx.closePath();
  fctx.fill();

  // Full beard & sideburns
  fctx.save();
  fctx.beginPath();
  fctx.moveTo(0, 62);
  fctx.lineTo(132, 62);
  fctx.lineTo(148, 250);
  fctx.quadraticCurveTo(175, 326, 265, 344);
  fctx.quadraticCurveTo(345, 356, 392, 368);
  fctx.quadraticCurveTo(432, 376, 444, 395);
  fctx.quadraticCurveTo(465, 420, 496, 420);
  fctx.lineTo(528, 420);
  fctx.quadraticCurveTo(559, 420, 580, 395);
  fctx.quadraticCurveTo(592, 376, 632, 368);
  fctx.quadraticCurveTo(679, 356, 759, 344);
  fctx.quadraticCurveTo(849, 326, 876, 250);
  fctx.lineTo(892, 62);
  fctx.lineTo(1024, 62);
  fctx.lineTo(1024, 512);
  fctx.lineTo(0, 512);
  fctx.closePath();
  fctx.clip();

  const beardGrad = fctx.createLinearGradient(0, 240, 0, 488);
  beardGrad.addColorStop(0.0, 'rgba(20,21,24,0.08)');
  beardGrad.addColorStop(0.28, 'rgba(20,21,24,0.62)');
  beardGrad.addColorStop(0.55, 'rgba(20,21,24,0.86)');
  beardGrad.addColorStop(1.0, 'rgba(15,16,19,0.96)');
  fctx.fillStyle = beardGrad;
  fctx.fillRect(0, 60, 1024, 452);

  for (const sx of [0, 882]) {
    const sbGrad = fctx.createLinearGradient(0, 60, 0, 310);
    sbGrad.addColorStop(0, 'rgba(20,21,24,0.20)');
    sbGrad.addColorStop(0.45, 'rgba(20,21,24,0.68)');
    sbGrad.addColorStop(1, 'rgba(20,21,24,0.90)');
    fctx.fillStyle = sbGrad;
    fctx.fillRect(sx, 60, 142, 260);
  }

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 1024;
    const y = 120 + Math.random() * 392;
    if (Math.abs(x - 512) < 340 && y < 318) continue;
    const shade = Math.random();
    fctx.fillStyle =
      shade < 0.65
        ? 'rgba(12,13,15,0.68)'
        : shade < 0.88
          ? 'rgba(42,36,32,0.44)'
          : 'rgba(72,58,48,0.22)';
    fctx.fillRect(x, y, 1.4 + Math.random() * 1.4, 4 + Math.random() * 5.5);
  }
  fctx.restore();

  for (let i = 0; i < 2400; i++) {
    const x = 148 + Math.random() * 728;
    const distC = Math.abs(x - 512) / 364;
    const baseY = 368 - distC * distC * 110;
    if (Math.abs(x - 512) < 92) continue;
    fctx.fillStyle = `rgba(20,21,24,${(0.18 + Math.random() * 0.42).toFixed(2)})`;
    fctx.fillRect(x, baseY - Math.random() * 28, 1.4, 3.2);
  }

  // Mustache
  fctx.fillStyle = '#141518';
  fctx.beginPath();
  fctx.moveTo(512, 316);
  fctx.quadraticCurveTo(466, 314, 428, 344);
  fctx.quadraticCurveTo(420, 366, 434, 376);
  fctx.quadraticCurveTo(450, 362, 466, 347);
  fctx.quadraticCurveTo(492, 336, 512, 336);
  fctx.quadraticCurveTo(532, 336, 558, 347);
  fctx.quadraticCurveTo(574, 362, 590, 376);
  fctx.quadraticCurveTo(604, 366, 596, 344);
  fctx.quadraticCurveTo(558, 314, 512, 316);
  fctx.closePath();
  fctx.fill();

  fctx.strokeStyle = 'rgba(8,9,11,0.75)';
  fctx.lineWidth = 1.6;
  for (let i = -32; i <= 32; i += 2.2) {
    const mx = 512 + i * 2.4;
    const droop = Math.abs(i) * 0.65;
    fctx.beginPath();
    fctx.moveTo(mx, 320 + droop * 0.42);
    fctx.lineTo(mx + Math.sign(i) * 5, 338 + droop * 0.85);
    fctx.stroke();
  }

  fctx.fillStyle = '#141518';
  fctx.beginPath();
  fctx.moveTo(496, 384);
  fctx.lineTo(528, 384);
  fctx.lineTo(520, 428);
  fctx.lineTo(504, 428);
  fctx.closePath();
  fctx.fill();

  fctx.fillStyle = 'rgba(138,84,62,0.72)';
  fctx.beginPath();
  fctx.moveTo(458, 364);
  fctx.quadraticCurveTo(512, 353, 566, 364);
  fctx.quadraticCurveTo(512, 376, 458, 364);
  fctx.fill();

  fctx.strokeStyle = '#2d150f';
  fctx.lineWidth = 4.6;
  fctx.lineCap = 'round';
  fctx.beginPath();
  fctx.moveTo(454, 366);
  fctx.quadraticCurveTo(512, 352, 570, 366);
  fctx.stroke();

  fctx.strokeStyle = 'rgba(66,34,22,0.62)';
  fctx.lineWidth = 3.2;
  fctx.beginPath();
  fctx.moveTo(486, 379);
  fctx.quadraticCurveTo(512, 384, 538, 379);
  fctx.stroke();

  fctx.strokeStyle = 'rgba(72,36,18,0.58)';
  fctx.lineWidth = 3.2;
  fctx.beginPath();
  fctx.moveTo(498, 152);
  fctx.quadraticCurveTo(494, 174, 498, 192);
  fctx.moveTo(526, 152);
  fctx.quadraticCurveTo(530, 174, 526, 192);
  fctx.stroke();

  const drawFierceEye = (cx: number, flip: number) => {
    const cy = 212;
    fctx.fillStyle = '#111113';
    fctx.beginPath();
    fctx.moveTo(cx + 58 * flip, 172);
    fctx.quadraticCurveTo(cx + 4 * flip, 148, cx - 64 * flip, 166);
    fctx.lineTo(cx - 72 * flip, 184);
    fctx.quadraticCurveTo(cx - 8 * flip, 168, cx + 52 * flip, 192);
    fctx.closePath();
    fctx.fill();

    fctx.strokeStyle = 'rgba(62,30,14,0.52)';
    fctx.lineWidth = 2.6;
    fctx.beginPath();
    fctx.moveTo(cx - 50 * flip, 196);
    fctx.quadraticCurveTo(cx + 2 * flip, 180, cx + 46 * flip, 200);
    fctx.stroke();

    const traceEye = (ctx2d: CanvasRenderingContext2D, pad = 0) => {
      ctx2d.beginPath();
      ctx2d.moveTo(cx - (48 + pad) * flip, cy - 2);
      ctx2d.quadraticCurveTo(cx - 4 * flip, cy - (28 + pad), cx + (46 + pad) * flip, cy + 5);
      ctx2d.quadraticCurveTo(cx + 2 * flip, cy + (26 + pad), cx - (48 + pad) * flip, cy + 2);
      ctx2d.closePath();
    };

    fctx.fillStyle = '#120d0a';
    traceEye(fctx, 6.5);
    fctx.fill();

    fctx.save();
    traceEye(fctx, 0);
    fctx.clip();
    const irisGrad = fctx.createRadialGradient(cx + 2 * flip, cy + 1, 2, cx + 2 * flip, cy + 1, 46);
    irisGrad.addColorStop(0.0, '#fffbe0');
    irisGrad.addColorStop(0.18, '#ffe985');
    irisGrad.addColorStop(0.42, '#ffd84d');
    irisGrad.addColorStop(0.75, '#f28c08');
    irisGrad.addColorStop(1.0, '#b54a00');
    fctx.fillStyle = irisGrad;
    fctx.fillRect(cx - 60, cy - 36, 120, 72);

    fctx.strokeStyle = 'rgba(180,76,0,0.65)';
    fctx.lineWidth = 3;
    fctx.beginPath();
    fctx.arc(cx + 2 * flip, cy + 1, 18, 0, Math.PI * 2);
    fctx.stroke();

    fctx.fillStyle = '#fffbe0';
    fctx.beginPath();
    fctx.ellipse(cx + 2 * flip, cy + 1, 9.5, 9.5, 0, 0, Math.PI * 2);
    fctx.fill();
    fctx.restore();

    fctx.strokeStyle = '#0c0b0d';
    fctx.lineWidth = 7.5;
    fctx.lineCap = 'round';
    fctx.beginPath();
    fctx.moveTo(cx - 52 * flip, cy - 2);
    fctx.quadraticCurveTo(cx - 4 * flip, cy - 30, cx + 49 * flip, cy + 5);
    fctx.stroke();

    ectx.save();
    traceEye(ectx, -1);
    ectx.clip();
    const emGrad = ectx.createRadialGradient(cx + 2 * flip, cy + 1, 2, cx + 2 * flip, cy + 1, 44);
    emGrad.addColorStop(0.0, '#fffce6');
    emGrad.addColorStop(0.28, '#ffda54');
    emGrad.addColorStop(0.68, '#ff8e0c');
    emGrad.addColorStop(1.0, '#8f3000');
    ectx.fillStyle = emGrad;
    ectx.fillRect(cx - 60, cy - 36, 120, 72);
    ectx.restore();
  };
  drawFierceEye(414, 1);
  drawFierceEye(610, -1);

  const faceDecalTex = register(faceCanvas, true);
  const faceEmissiveTex = register(eyeEmissiveCanvas, true);

  // 2. Hair fade + bump
  const hairCanvas = document.createElement('canvas');
  hairCanvas.width = 1024;
  hairCanvas.height = 512;
  const hctx = hairCanvas.getContext('2d')!;
  hctx.clearRect(0, 0, 1024, 512);
  hctx.fillStyle = '#141518';
  hctx.fillRect(0, 0, 1024, 118);
  hctx.fillRect(0, 114, 378, 92);
  hctx.fillRect(646, 114, 378, 92);
  hctx.fillRect(0, 200, 228, 225);
  hctx.fillRect(796, 200, 228, 225);
  const drawSideFade = (sx: number, w: number, startY: number, endY: number) => {
    const fg = hctx.createLinearGradient(0, startY, 0, endY);
    fg.addColorStop(0.0, 'rgba(20,21,24,1.0)');
    fg.addColorStop(0.32, 'rgba(20,21,24,0.82)');
    fg.addColorStop(0.68, 'rgba(24,23,26,0.34)');
    fg.addColorStop(1.0, 'rgba(24,23,26,0.0)');
    hctx.fillStyle = fg;
    hctx.fillRect(sx, startY, w, endY - startY);
  };
  drawSideFade(228, 150, 198, 410);
  drawSideFade(646, 150, 198, 410);
  drawSideFade(0, 228, 418, 496);
  drawSideFade(796, 228, 418, 496);
  for (const [cx, dir] of [[378, -1], [646, 1]]) {
    hctx.fillStyle = '#141518';
    hctx.beginPath();
    hctx.moveTo(cx, 112);
    hctx.lineTo(cx + dir * 24, 112);
    hctx.lineTo(cx + dir * 24, 215);
    hctx.quadraticCurveTo(cx + dir * 4, 165, cx, 112);
    hctx.fill();
  }
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 440;
    if (x > 380 && x < 644 && y > 116) continue;
    hctx.fillStyle = Math.random() > 0.35 ? 'rgba(10,11,13,0.45)' : 'rgba(54,56,64,0.22)';
    hctx.fillRect(x, y, 1.5, 4.5);
  }
  const hairFadeTex = register(hairCanvas, true);

  const hairBumpCanvas = document.createElement('canvas');
  hairBumpCanvas.width = 256;
  hairBumpCanvas.height = 256;
  const hbctx = hairBumpCanvas.getContext('2d')!;
  hbctx.fillStyle = '#707070';
  hbctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    hbctx.strokeStyle = Math.random() > 0.5 ? 'rgba(215,215,215,0.45)' : 'rgba(30,30,30,0.45)';
    hbctx.lineWidth = 1.2 + Math.random() * 1.8;
    hbctx.beginPath();
    hbctx.moveTo(x, 0);
    hbctx.bezierCurveTo(x + (Math.random() - 0.5) * 14, 90, x + (Math.random() - 0.5) * 14, 170, x, 256);
    hbctx.stroke();
  }
  const hairBumpTex = register(hairBumpCanvas, false);

  // 3. Fur mantle
  const furCanvas = document.createElement('canvas');
  furCanvas.width = 512;
  furCanvas.height = 512;
  const uctx = furCanvas.getContext('2d')!;
  const fg = uctx.createLinearGradient(0, 512, 0, 0);
  fg.addColorStop(0.0, '#3b220a');
  fg.addColorStop(0.28, '#663c12');
  fg.addColorStop(0.62, '#9c6a24');
  fg.addColorStop(0.88, '#c89132');
  fg.addColorStop(1.0, '#d49e3a');
  uctx.fillStyle = fg;
  uctx.fillRect(0, 0, 512, 512);

  const furBumpCanvas = document.createElement('canvas');
  furBumpCanvas.width = 256;
  furBumpCanvas.height = 256;
  const fbctx = furBumpCanvas.getContext('2d')!;
  fbctx.fillStyle = '#707070';
  fbctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 820; i++) {
    const x = Math.random() * 512;
    const isBright = Math.random() > 0.42;
    uctx.strokeStyle = isBright ? 'rgba(232,184,84,0.42)' : 'rgba(38,18,4,0.48)';
    uctx.lineWidth = 1.6 + Math.random() * 2.8;
    uctx.beginPath();
    const sway = (Math.random() - 0.5) * 26;
    uctx.moveTo(x, 512);
    uctx.bezierCurveTo(x + sway, 340, x - sway * 0.6, 170, x + sway * 0.4, 0);
    uctx.stroke();

    fbctx.strokeStyle = isBright ? 'rgba(235,235,235,0.45)' : 'rgba(25,25,25,0.45)';
    fbctx.lineWidth = 1.2 + Math.random() * 1.8;
    fbctx.beginPath();
    fbctx.moveTo(x * 0.5, 256);
    fbctx.lineTo(x * 0.5 + sway * 0.35, 0);
    fbctx.stroke();
  }
  const furTex = register(furCanvas, true);
  const furBumpTex = register(furBumpCanvas, false);

  // 4. Lion relief medallion
  const medAlbedoCanvas = document.createElement('canvas');
  medAlbedoCanvas.width = 512;
  medAlbedoCanvas.height = 512;
  const mactx = medAlbedoCanvas.getContext('2d')!;

  const medBumpCanvas = document.createElement('canvas');
  medBumpCanvas.width = 512;
  medBumpCanvas.height = 512;
  const mbctx = medBumpCanvas.getContext('2d')!;
  mbctx.fillStyle = '#080808';
  mbctx.fillRect(0, 0, 512, 512);

  const medAlphaCanvas = document.createElement('canvas');
  medAlphaCanvas.width = 512;
  medAlphaCanvas.height = 512;
  const malctx = medAlphaCanvas.getContext('2d')!;
  malctx.fillStyle = '#000000';
  malctx.fillRect(0, 0, 512, 512);

  const medEmissiveCanvas = document.createElement('canvas');
  medEmissiveCanvas.width = 512;
  medEmissiveCanvas.height = 512;
  const mectx = medEmissiveCanvas.getContext('2d')!;
  mectx.fillStyle = '#000000';
  mectx.fillRect(0, 0, 512, 512);

  mactx.fillStyle = '#2d1803';
  mactx.fillRect(0, 0, 512, 512);

  const drawMedallionLock = (angle: number, rIn: number, rOut: number, w: number, bright: number) => {
    const drawOn = (ctx2d: CanvasRenderingContext2D, fill: string, stroke?: string) => {
      ctx2d.save();
      ctx2d.translate(256, 256);
      ctx2d.rotate(angle);
      ctx2d.fillStyle = fill;
      ctx2d.beginPath();
      ctx2d.moveTo(-w, -rIn);
      ctx2d.quadraticCurveTo(-w * 1.15, -(rIn + rOut) * 0.52, -w * 0.25, -rOut);
      ctx2d.quadraticCurveTo(w * 0.45, -rOut * 0.96, w * 0.15, -rOut * 0.88);
      ctx2d.quadraticCurveTo(w * 1.15, -(rIn + rOut) * 0.52, w, -rIn);
      ctx2d.closePath();
      ctx2d.fill();
      if (stroke) {
        ctx2d.strokeStyle = stroke;
        ctx2d.lineWidth = 5;
        ctx2d.stroke();
      }
      ctx2d.restore();
    };
    drawOn(mactx, bright > 0.5 ? '#f0be4a' : '#c9912a', '#3a2104');
    drawOn(mbctx, bright > 0.5 ? '#d0d0d0' : '#969696', '#202020');
    drawOn(malctx, '#ffffff');
  };
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    drawMedallionLock(a, 118, Math.cos(a) < -0.5 ? 248 : 232, 29, i % 2);
  }
  for (let i = 0; i < 16; i++) {
    drawMedallionLock((i / 16) * Math.PI * 2 + 0.18, 102, 186, 26, (i + 1) % 2);
  }
  for (const [ctx2d, col] of [
    [mactx, '#d9a132'],
    [mbctx, '#b8b8b8'],
    [malctx, '#ffffff']
  ] as Array<[CanvasRenderingContext2D, string]>) {
    ctx2d.fillStyle = col;
    ctx2d.beginPath();
    ctx2d.ellipse(256, 244, 116, 128, 0, 0, Math.PI * 2);
    ctx2d.fill();
  }
  const drawLionFeature = (pathFn: (c: CanvasRenderingContext2D) => void, alb: string, bmp: string) => {
    pathFn(mactx); mactx.fillStyle = alb; mactx.fill();
    pathFn(mbctx); mbctx.fillStyle = bmp; mbctx.fill();
  };
  drawLionFeature((c) => {
    c.beginPath();
    c.moveTo(222, 142); c.lineTo(256, 188); c.lineTo(290, 142);
    c.lineTo(276, 134); c.lineTo(256, 162); c.lineTo(236, 134); c.closePath();
  }, '#4b2a05', '#2a2a2a');
  for (const s of [-1, 1]) {
    drawLionFeature((c) => {
      c.beginPath();
      c.moveTo(256 + s * 16, 198);
      c.quadraticCurveTo(256 + s * 58, 164, 256 + s * 98, 178);
      c.lineTo(256 + s * 92, 198);
      c.quadraticCurveTo(256 + s * 56, 188, 256 + s * 22, 214);
      c.closePath();
    }, '#f7cb5e', '#f2f2f2');
    drawLionFeature((c) => {
      c.beginPath(); c.ellipse(256 + s * 48, 214, 22, 13, s * 0.25, 0, Math.PI * 2);
    }, '#2c1402', '#121212');
    mactx.fillStyle = '#ffdf6b';
    mactx.beginPath(); mactx.ellipse(256 + s * 46, 214, 8.5, 6, s * 0.22, 0, Math.PI * 2); mactx.fill();
    mectx.fillStyle = '#ffbb30';
    mectx.beginPath(); mectx.ellipse(256 + s * 46, 214, 9.5, 6.5, s * 0.22, 0, Math.PI * 2); mectx.fill();
    drawLionFeature((c) => {
      c.beginPath(); c.ellipse(256 + s * 68, 260, 26, 18, s * -0.45, 0, Math.PI * 2);
    }, '#e8b444', '#d8d8d8');
    drawLionFeature((c) => {
      c.beginPath(); c.ellipse(256 + s * 30, 276, 26, 20, s * -0.18, 0, Math.PI * 2);
    }, '#f7cb5e', '#f5f5f5');
  }
  drawLionFeature((c) => {
    c.beginPath(); c.moveTo(234, 198); c.lineTo(278, 198); c.lineTo(286, 258); c.lineTo(226, 258); c.closePath();
  }, '#ffd972', '#ffffff');
  drawLionFeature((c) => {
    c.beginPath(); c.moveTo(228, 246); c.lineTo(284, 246); c.quadraticCurveTo(256, 286, 228, 246); c.closePath();
  }, '#3a2104', '#383838');
  drawLionFeature((c) => {
    c.beginPath(); c.moveTo(206, 294); c.quadraticCurveTo(256, 286, 306, 294);
    c.lineTo(298, 368); c.quadraticCurveTo(256, 386, 214, 368); c.closePath();
  }, '#1b0b02', '#040404');
  drawLionFeature((c) => {
    c.beginPath(); c.moveTo(206, 368); c.quadraticCurveTo(256, 396, 306, 368);
    c.lineTo(296, 396); c.quadraticCurveTo(256, 422, 216, 396); c.closePath();
  }, '#f0be4a', '#eaeaea');
  for (const s of [-1, 1]) {
    drawLionFeature((c) => {
      c.beginPath(); c.moveTo(256 + s * 28, 290); c.lineTo(256 + s * 43, 292); c.lineTo(256 + s * 33, 336); c.closePath();
    }, '#fff2bd', '#ffffff');
    drawLionFeature((c) => {
      c.beginPath(); c.moveTo(256 + s * 25, 370); c.lineTo(256 + s * 38, 368); c.lineTo(256 + s * 30, 338); c.closePath();
    }, '#ffe99d', '#ffffff');
  }
  for (let i = -2; i <= 2; i++) {
    drawLionFeature((c) => {
      c.beginPath(); c.moveTo(256 + i * 10 - 3, 290); c.lineTo(256 + i * 10 + 3, 290); c.lineTo(256 + i * 10, 308); c.closePath();
    }, '#ffe8a4', '#efefef');
  }

  const lionMedAlbedo = register(medAlbedoCanvas, true);
  const lionMedBump = register(medBumpCanvas, false);
  const lionMedAlpha = register(medAlphaCanvas, false);
  const lionMedEmissive = register(medEmissiveCanvas, true);

  // 5. Spirit contour overlay
  const spiritDetailCanvas = document.createElement('canvas');
  spiritDetailCanvas.width = 512;
  spiritDetailCanvas.height = 512;
  const sdctx = spiritDetailCanvas.getContext('2d')!;
  sdctx.fillStyle = '#808080';
  sdctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 650; i++) {
    const a = (Math.random() - 0.5) * Math.PI * 1.8;
    const r0 = 32 + Math.random() * 60;
    const r1 = r0 + 50 + Math.random() * 90;
    sdctx.strokeStyle = Math.random() > 0.45 ? 'rgba(255,255,255,0.22)' : 'rgba(24,24,24,0.28)';
    sdctx.lineWidth = 1.5 + Math.random() * 2;
    sdctx.beginPath();
    sdctx.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
    sdctx.lineTo(256 + Math.cos(a) * r1, 256 + Math.sin(a) * r1);
    sdctx.stroke();
  }
  const spiritContourTex = register(spiritDetailCanvas, false);

  // 6. Armor / Cape / VFX textures
  const bronzeCanvas = document.createElement('canvas');
  bronzeCanvas.width = 512;
  bronzeCanvas.height = 512;
  const bctx = bronzeCanvas.getContext('2d')!;
  bctx.fillStyle = '#332922';
  bctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1400; i++) {
    bctx.fillStyle = Math.random() > 0.5 ? 'rgba(92,74,56,0.12)' : 'rgba(18,14,11,0.16)';
    bctx.fillRect(Math.random() * 512, Math.random() * 512, 8 + Math.random() * 34, 1 + Math.random() * 2);
  }
  const bronzeTex = register(bronzeCanvas, true);
  bronzeTex.wrapS = bronzeTex.wrapT = THREE.RepeatWrapping;

  const bronzeBumpCanvas = document.createElement('canvas');
  bronzeBumpCanvas.width = 256;
  bronzeBumpCanvas.height = 256;
  const bbctx = bronzeBumpCanvas.getContext('2d')!;
  bbctx.fillStyle = '#808080';
  bbctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 800; i++) {
    bbctx.fillStyle = Math.random() > 0.5 ? 'rgba(220,220,220,0.16)' : 'rgba(40,40,40,0.16)';
    bbctx.beginPath();
    bbctx.arc(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 7, 0, Math.PI * 2);
    bbctx.fill();
  }
  const bronzeBump = register(bronzeBumpCanvas, false);
  bronzeBump.wrapS = bronzeBump.wrapT = THREE.RepeatWrapping;

  const goldCanvas = document.createElement('canvas');
  goldCanvas.width = 256;
  goldCanvas.height = 256;
  const gctx = goldCanvas.getContext('2d')!;
  const gg = gctx.createLinearGradient(0, 0, 256, 256);
  gg.addColorStop(0, '#c8922f');
  gg.addColorStop(0.5, '#e8bc54');
  gg.addColorStop(1, '#9f6c1f');
  gctx.fillStyle = gg;
  gctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 700; i++) {
    gctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,244,196,0.12)' : 'rgba(70,42,8,0.12)';
    gctx.fillRect(Math.random() * 256, Math.random() * 256, 18 + Math.random() * 30, 1.5);
  }
  const goldTex = register(goldCanvas, true);
  goldTex.wrapS = goldTex.wrapT = THREE.RepeatWrapping;

  const capeOutCanvas = document.createElement('canvas');
  capeOutCanvas.width = 256;
  capeOutCanvas.height = 512;
  const coctx = capeOutCanvas.getContext('2d')!;
  const cog = coctx.createLinearGradient(0, 0, 0, 512);
  cog.addColorStop(0, '#7c4c1c');
  cog.addColorStop(0.55, '#a86b24');
  cog.addColorStop(1, '#5b310f');
  coctx.fillStyle = cog;
  coctx.fillRect(0, 0, 256, 512);
  for (let y = 0; y < 512; y += 6) {
    coctx.fillStyle = y % 12 === 0 ? 'rgba(255,210,120,0.06)' : 'rgba(0,0,0,0.08)';
    coctx.fillRect(0, y, 256, 2);
  }
  coctx.strokeStyle = 'rgba(222,168,68,0.65)';
  coctx.lineWidth = 12;
  coctx.strokeRect(10, 8, 236, 480);
  const capeOuterTex = register(capeOutCanvas, true);

  const capeInCanvas = document.createElement('canvas');
  capeInCanvas.width = 256;
  capeInCanvas.height = 512;
  const cictx = capeInCanvas.getContext('2d')!;
  const cig = cictx.createLinearGradient(0, 0, 0, 512);
  cig.addColorStop(0, '#5a1612');
  cig.addColorStop(0.6, '#7c1e16');
  cig.addColorStop(1, '#340b08');
  cictx.fillStyle = cig;
  cictx.fillRect(0, 0, 256, 512);
  const capeInnerTex = register(capeInCanvas, true);

  const capeAlphaCanvas = document.createElement('canvas');
  capeAlphaCanvas.width = 256;
  capeAlphaCanvas.height = 512;
  const cactx = capeAlphaCanvas.getContext('2d')!;
  cactx.fillStyle = '#ffffff';
  cactx.fillRect(0, 0, 256, 425);
  cactx.beginPath();
  cactx.moveTo(0, 415);
  [
    [0, 485], [18, 435], [32, 504], [52, 428], [76, 492], [95, 444],
    [118, 508], [138, 438], [160, 498], [184, 422], [202, 488],
    [224, 442], [242, 496], [256, 455], [256, 390], [0, 390]
  ].forEach(([tx, ty]) => cactx.lineTo(tx, ty));
  cactx.closePath();
  cactx.fill();
  const capeAlphaTex = register(capeAlphaCanvas, false);

  const flameCanvas = document.createElement('canvas');
  flameCanvas.width = 128;
  flameCanvas.height = 128;
  const flctx = flameCanvas.getContext('2d')!;
  const flg = flctx.createRadialGradient(64, 82, 4, 64, 62, 58);
  flg.addColorStop(0, 'rgba(255,255,232,1)');
  flg.addColorStop(0.26, 'rgba(255,214,82,0.92)');
  flg.addColorStop(0.55, 'rgba(255,126,18,0.62)');
  flg.addColorStop(0.82, 'rgba(180,52,6,0.22)');
  flg.addColorStop(1, 'rgba(100,16,0,0)');
  flctx.fillStyle = flg;
  flctx.beginPath();
  flctx.moveTo(64, 6);
  flctx.bezierCurveTo(108, 44, 118, 92, 64, 122);
  flctx.bezierCurveTo(10, 92, 20, 44, 64, 6);
  flctx.fill();
  const flameSpriteTex = register(flameCanvas, true);

  const sparkCanvas = document.createElement('canvas');
  sparkCanvas.width = 64;
  sparkCanvas.height = 64;
  const sctx = sparkCanvas.getContext('2d')!;
  const spg = sctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  spg.addColorStop(0, 'rgba(255,248,200,1)');
  spg.addColorStop(0.35, 'rgba(255,190,62,0.9)');
  spg.addColorStop(0.7, 'rgba(232,102,14,0.4)');
  spg.addColorStop(1, 'rgba(200,45,0,0)');
  sctx.fillStyle = spg;
  sctx.fillRect(0, 0, 64, 64);
  const sparkTex = register(sparkCanvas, true);

  const crackCanvas = document.createElement('canvas');
  crackCanvas.width = 512;
  crackCanvas.height = 512;
  const kctx = crackCanvas.getContext('2d')!;
  kctx.clearRect(0, 0, 512, 512);
  const drawBolt = (sx: number, sy: number, angle: number, len: number, width: number, depth: number) => {
    if (depth <= 0 || len < 14) return;
    kctx.save();
    let x = sx;
    let y = sy;
    let a = angle;
    const pts: Array<[number, number]> = [[x, y]];
    for (let i = 1; i <= 5; i++) {
      a += (Math.random() - 0.5) * 0.65;
      x += Math.cos(a) * (len / 5);
      y += Math.sin(a) * (len / 5);
      pts.push([x, y]);
    }
    kctx.strokeStyle = 'rgba(10,7,6,0.92)';
    kctx.lineWidth = width * 2.8;
    kctx.lineCap = 'round';
    kctx.lineJoin = 'round';
    kctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? kctx.moveTo(px, py) : kctx.lineTo(px, py)));
    kctx.stroke();
    kctx.strokeStyle = 'rgba(255,132,12,0.85)';
    kctx.lineWidth = width * 1.45;
    kctx.stroke();
    kctx.strokeStyle = 'rgba(255,244,170,1)';
    kctx.lineWidth = Math.max(1.2, width * 0.52);
    kctx.stroke();
    kctx.restore();
    if (depth > 1 && Math.random() > 0.25) {
      const mid = pts[2];
      drawBolt(mid[0], mid[1], a + (Math.random() > 0.5 ? 0.65 : -0.65), len * 0.55, width * 0.58, depth - 1);
    }
    const end = pts[pts.length - 1];
    drawBolt(end[0], end[1], a + (Math.random() - 0.5) * 0.45, len * 0.68, width * 0.65, depth - 1);
  };
  for (let i = 0; i < 11; i++) {
    const ba = (i / 11) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
    drawBolt(256 + Math.cos(ba) * 14, 256 + Math.sin(ba) * 14, ba, 96 + Math.random() * 50, 6.2, 3);
  }
  const groundCrackTex = register(crackCanvas, true);

  const manCanvas = document.createElement('canvas');
  manCanvas.width = 512;
  manCanvas.height = 512;
  const mctx = manCanvas.getContext('2d')!;
  mctx.clearRect(0, 0, 512, 512);
  mctx.translate(256, 256);
  mctx.strokeStyle = 'rgba(255,212,90,0.95)';
  [236, 214, 152, 86].forEach((r, idx) => {
    mctx.lineWidth = idx === 0 ? 5 : idx === 2 ? 3.5 : 2;
    mctx.beginPath();
    mctx.arc(0, 0, r, 0, Math.PI * 2);
    mctx.stroke();
  });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    mctx.save();
    mctx.rotate(a);
    mctx.lineWidth = i % 3 === 0 ? 4 : 2;
    mctx.beginPath();
    mctx.moveTo(i % 3 === 0 ? 86 : 152, 0);
    mctx.lineTo(i % 3 === 0 ? 236 : 214, 0);
    mctx.stroke();
    if (i % 3 === 0) {
      mctx.beginPath();
      mctx.moveTo(192, -12); mctx.lineTo(222, 0); mctx.lineTo(192, 12);
      mctx.stroke();
    }
    mctx.restore();
  }
  mctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r = i % 2 === 0 ? 148 : 88;
    if (i === 0) mctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else mctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  mctx.closePath();
  mctx.lineWidth = 3;
  mctx.stroke();
  const magicMandalaTex = register(manCanvas, true);

  return {
    faceDecalTex,
    faceEmissiveTex,
    hairFadeTex,
    hairBumpTex,
    furTex,
    furBumpTex,
    lionMedAlbedo,
    lionMedBump,
    lionMedAlpha,
    lionMedEmissive,
    spiritContourTex,
    bronzeTex,
    bronzeBump,
    goldTex,
    capeOuterTex,
    capeInnerTex,
    capeAlphaTex,
    flameSpriteTex,
    sparkTex,
    groundCrackTex,
    magicMandalaTex,
    disposeAll: () => disposeList.forEach((t) => t.dispose())
  };
}

export type AthravTextures = ReturnType<typeof createAthravTextures>;

function buildLionMedallion(
  tex: AthravTextures,
  bronzeMat: THREE.MeshStandardMaterial,
  goldMat: THREE.MeshStandardMaterial,
  opts: { radius: number; hasGlowingEyes?: boolean }
) {
  const { radius, hasGlowingEyes = false } = opts;
  const g = new THREE.Group();

  const backDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.92, radius * 0.98, radius * 0.24, 24),
    bronzeMat
  );
  backDisc.rotation.x = Math.PI / 2;
  backDisc.position.z = -radius * 0.08;
  backDisc.castShadow = true;
  g.add(backDisc);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.84, radius * 0.06, 8, 24),
    goldMat
  );
  rim.position.z = -radius * 0.01;
  g.add(rim);

  const reliefGeo = new THREE.SphereGeometry(radius * 1.16, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.42);
  reliefGeo.rotateX(Math.PI / 2);
  reliefGeo.scale(1.0, 1.0, 0.34);
  const pos = reliefGeo.attributes.position;
  const uv = reliefGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(
      i,
      clamp(pos.getX(i) / (radius * 2.15) + 0.5, 0, 1),
      clamp(pos.getY(i) / (radius * 2.15) + 0.5, 0, 1)
    );
  }
  uv.needsUpdate = true;

  const reliefMat = new THREE.MeshStandardMaterial({
    map: tex.lionMedAlbedo,
    bumpMap: tex.lionMedBump,
    bumpScale: radius * 0.14,
    alphaMap: tex.lionMedAlpha,
    alphaTest: 0.42,
    metalness: 0.9,
    roughness: 0.25,
    emissive: hasGlowingEyes ? 0xffa61a : 0x000000,
    emissiveMap: hasGlowingEyes ? tex.lionMedEmissive : null,
    emissiveIntensity: hasGlowingEyes ? 1.85 : 0.0
  });

  const reliefMesh = new THREE.Mesh(reliefGeo, reliefMat);
  reliefMesh.position.z = -radius * 0.16;
  reliefMesh.castShadow = true;
  g.add(reliefMesh);

  return { group: g, reliefMat };
}

function buildSpiritLion(tex: AthravTextures) {
  const spiritGroup = new THREE.Group();
  const uniforms = {
    uTime: { value: 0 },
    uRoarIntensity: { value: 0 },
    uAwakened: { value: 0 },
    uContourTex: { value: tex.spiritContourTex }
  };

  const bodyShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: uniforms.uTime,
      uRoarIntensity: uniforms.uRoarIntensity,
      uAwakened: uniforms.uAwakened,
      uContourTex: uniforms.uContourTex,
      uAlpha: { value: 0.86 },
      uFresnelPower: { value: 2.15 }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      varying vec3 vLocalPos;
      void main() {
        vUv = uv;
        vLocalPos = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uRoarIntensity;
      uniform float uAwakened;
      uniform sampler2D uContourTex;
      uniform float uAlpha;
      uniform float uFresnelPower;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vUv;
      varying vec3 vLocalPos;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, uFresnelPower);
        vec3 L = normalize(vec3(0.45, 0.85, 0.65));
        float diff = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);
        float contour = texture2D(uContourTex, vUv).r;
        float plasma = noise(vUv * 5.0 + vec2(0.0, -uTime * 0.85));

        vec3 deepOrange = vec3(0.478, 0.133, 0.000);
        vec3 moltenAmber = vec3(0.910, 0.580, 0.110);
        vec3 warmGold = vec3(1.000, 0.812, 0.329);

        float shade = clamp(diff * 0.65 + contour * 0.35 + plasma * 0.14 - 0.12, 0.0, 1.0);
        vec3 col = mix(deepOrange, moltenAmber, smoothstep(0.08, 0.62, shade));
        col = mix(col, warmGold, smoothstep(0.62, 0.98, shade) * 0.72 + fresnel * 0.68);
        col *= (1.0 + uRoarIntensity * 0.25 + uAwakened * 0.18);
        col = min(col, vec3(1.0, 0.87, 0.44));

        float neckFade = smoothstep(-1.45, -0.35, vLocalPos.z);
        float alpha = uAlpha * (0.68 + fresnel * 0.32) * mix(0.22, 1.0, neckFade);
        gl_FragColor = vec4(col, alpha);
      }
    `
  });

  const noseMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: { uTime: uniforms.uTime },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.2);
        gl_FragColor = vec4(mix(vec3(0.30, 0.09, 0.01), vec3(0.84, 0.36, 0.06), fresnel * 0.85), 0.94);
      }
    `
  });

  const mouthCavityMat = new THREE.MeshBasicMaterial({
    color: 0x1d0600,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: true
  });
  const tongueMat = new THREE.MeshBasicMaterial({ color: 0x6f2205, transparent: true, opacity: 0.88 });
  const eyeCoreMat = new THREE.MeshBasicMaterial({ color: 0xfff6bd, transparent: true, opacity: 0.98 });
  const eyeHaloMat = new THREE.MeshBasicMaterial({ color: 0xffa818, transparent: true, opacity: 0.85 });
  const fangMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        gl_FragColor = vec4(mix(vec3(0.91, 0.58, 0.12), vec3(1.0, 0.965, 0.741), smoothstep(0.15, 0.92, vUv.y)), 0.96);
      }
    `
  });

  const maneShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: uniforms.uTime,
      uRoarIntensity: uniforms.uRoarIntensity,
      uAwakened: uniforms.uAwakened
    },
    vertexShader: `
      attribute float aSeed;
      uniform float uTime;
      uniform float uRoarIntensity;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vSeed = aSeed;
        vec3 p = position;
        float wave = sin(uTime * (2.6 + uRoarIntensity * 2.2) - uv.y * 5.2 + aSeed * 6.28);
        float flutter = cos(uTime * 1.9 + uv.y * 3.8 + aSeed * 11.1);
        float amp = pow(uv.y, 1.35) * (0.09 + uRoarIntensity * 0.08);
        p.x += wave * amp;
        p.y += flutter * amp * 0.75;
        p.z += (wave * 0.5) * amp;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uRoarIntensity;
      uniform float uAwakened;
      varying vec2 vUv;
      varying float vSeed;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0; float a = 0.52;
        for (int i = 0; i < 3; i++) { v += a * noise(p); p *= 2.06; a *= 0.48; }
        return v;
      }
      void main() {
        vec2 flowUv = vec2(vUv.x * 2.4 + vSeed * 3.1, vUv.y * 3.2 - uTime * (0.9 + uRoarIntensity * 0.75));
        float n = fbm(flowUv);
        float edgeX = smoothstep(0.0, 0.28, vUv.x) * smoothstep(1.0, 0.72, vUv.x);
        float tipY = smoothstep(1.0, 0.14 + n * 0.34, vUv.y);
        float rootY = smoothstep(0.0, 0.12, vUv.y);
        float alpha = edgeX * tipY * rootY * smoothstep(0.18, 0.78, n + 0.32 - vUv.y * 0.36);
        vec3 col = mix(vec3(0.478, 0.133, 0.0), vec3(0.91, 0.58, 0.11), smoothstep(0.18, 0.62, n + (1.0 - vUv.y) * 0.25));
        col = mix(col, vec3(1.0, 0.812, 0.329), smoothstep(0.68, 0.98, n * (1.0 - vUv.y * 0.45)) * 0.65);
        float finalAlpha = clamp(alpha * (0.38 + uRoarIntensity * 0.14 + uAwakened * 0.08), 0.0, 0.52);
        gl_FragColor = vec4(col * finalAlpha * 1.45, finalAlpha);
      }
    `
  });

  const innerManeMat = maneShaderMat.clone();
  innerManeMat.blending = THREE.NormalBlending;
  innerManeMat.depthWrite = false;

  const headCore = new THREE.Group();
  spiritGroup.add(headCore);

  const skullGeo = new THREE.SphereGeometry(0.62, 24, 18);
  const sPos = skullGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    let x = sPos.getX(i);
    let y = sPos.getY(i);
    const z = sPos.getZ(i);
    if (y > 0.22) y *= 0.8;
    if (Math.abs(x) > 0.28 && y < 0.16 && y > -0.22) x *= 1.24;
    if (z < -0.15) { x *= 0.88; y *= 0.9; }
    sPos.setXYZ(i, x * 1.06, y * 0.9, z * 1.16);
  }
  skullGeo.computeVertexNormals();
  const skull = new THREE.Mesh(skullGeo, bodyShaderMat);
  skull.position.set(0, 0.06, 0.04);
  headCore.add(skull);

  const neckGeo = new THREE.CylinderGeometry(0.52, 0.34, 1.35, 18, 6, true);
  neckGeo.rotateX(Math.PI * 0.42);
  const neck = new THREE.Mesh(neckGeo, innerManeMat);
  neck.position.set(0, -0.34, -0.82);
  headCore.add(neck);

  for (const s of [-1, 1]) {
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.06, 0.2, 0.72),
      new THREE.Vector3(s * 0.25, 0.31, 0.64),
      new THREE.Vector3(s * 0.49, 0.34, 0.38)
    ]);
    headCore.add(new THREE.Mesh(new THREE.TubeGeometry(browCurve, 10, 0.115, 7, false), bodyShaderMat));

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), bodyShaderMat);
    cheek.scale.set(1.18, 0.66, 1.32);
    cheek.position.set(s * 0.44, -0.04, 0.36);
    cheek.rotation.y = s * -0.48;
    headCore.add(cheek);
  }

  headCore.add(new THREE.Mesh(createLionSnoutGeo(), bodyShaderMat));

  const noseGeo = new THREE.ConeGeometry(0.145, 0.15, 4);
  noseGeo.rotateX(Math.PI);
  noseGeo.rotateY(Math.PI / 4);
  noseGeo.scale(1.22, 0.78, 0.72);
  const nosePad = new THREE.Mesh(noseGeo, noseMat);
  nosePad.position.set(0, 0.055, 1.07);
  headCore.add(nosePad);

  for (const s of [-1, 1]) {
    const wPad = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 10), bodyShaderMat);
    wPad.scale.set(1.02, 0.74, 1.28);
    wPad.position.set(s * 0.17, -0.085, 0.9);
    wPad.rotation.z = s * -0.26;
    wPad.rotation.y = s * 0.18;
    headCore.add(wPad);
  }

  const mouthCavity = new THREE.Mesh(new THREE.SphereGeometry(0.39, 14, 10), mouthCavityMat);
  mouthCavity.scale.set(0.86, 0.82, 1.38);
  mouthCavity.position.set(0, -0.34, 0.48);
  headCore.add(mouthCavity);

  const upperFangGeo = createCurvedFangGeo(0.052, 0.28, 0.05);
  for (const s of [-1, 1]) {
    const uf = new THREE.Mesh(upperFangGeo, fangMat);
    uf.position.set(s * 0.21, -0.17, 0.9);
    uf.rotation.z = s * -0.08;
    headCore.add(uf);
  }
  for (let i = -2; i <= 2; i++) {
    if (i === 0) continue;
    const inc = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.08, 6), fangMat);
    inc.rotation.x = Math.PI;
    inc.position.set((i > 0 ? i - 0.5 : i + 0.5) * 0.078, -0.17, 0.99);
    headCore.add(inc);
  }

  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.22, 0.25);
  const jawBone = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), bodyShaderMat);
  jawBone.scale.set(0.92, 0.44, 1.65);
  jawBone.position.set(0, -0.12, 0.34);
  jawGroup.add(jawBone);

  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), tongueMat);
  tongue.scale.set(0.88, 0.35, 1.48);
  tongue.position.set(0, -0.03, 0.36);
  tongue.rotation.x = 0.22;
  jawGroup.add(tongue);

  for (let i = -2; i <= 2; i++) {
    const tuft = new THREE.Mesh(createFurBladeGeo(0.19, 0.42 - Math.abs(i) * 0.05, 0.09, 0.12), bodyShaderMat);
    tuft.position.set(i * 0.09, -0.22, 0.48 - Math.abs(i) * 0.04);
    tuft.rotation.x = Math.PI - 0.35;
    tuft.rotation.z = i * 0.16;
    jawGroup.add(tuft);
  }

  const lowerFangGeo = createCurvedFangGeo(0.046, 0.23, -0.04);
  for (const s of [-1, 1]) {
    const lf = new THREE.Mesh(lowerFangGeo, fangMat);
    lf.position.set(s * 0.18, -0.05, 0.65);
    lf.rotation.x = Math.PI - 0.12;
    lf.rotation.z = s * 0.08;
    jawGroup.add(lf);
  }
  for (let i = -2; i <= 2; i++) {
    if (i === 0) continue;
    const linc = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.072, 6), fangMat);
    linc.position.set((i > 0 ? i - 0.5 : i + 0.5) * 0.068, -0.03, 0.72);
    jawGroup.add(linc);
  }
  jawGroup.rotation.x = 0.52;
  headCore.add(jawGroup);

  for (const s of [-1, 1]) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), mouthCavityMat);
    socket.scale.set(1.32, 0.56, 0.68);
    socket.position.set(s * 0.28, 0.18, 0.58);
    socket.rotation.z = s * 0.34;
    socket.rotation.y = s * 0.34;
    headCore.add(socket);

    const eyeGlow = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), eyeHaloMat);
    eyeGlow.scale.set(1.42, 0.42, 0.6);
    eyeGlow.position.set(s * 0.285, 0.185, 0.64);
    eyeGlow.rotation.z = s * 0.34;
    eyeGlow.rotation.y = s * 0.36;
    headCore.add(eyeGlow);

    const eyeCore = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), eyeCoreMat);
    eyeCore.scale.set(1.15, 0.48, 0.58);
    eyeCore.position.set(s * 0.288, 0.185, 0.69);
    eyeCore.rotation.z = s * 0.34;
    eyeCore.rotation.y = s * 0.36;
    headCore.add(eyeCore);
  }

  const earGroups: Array<{ group: THREE.Group; baseRotZ: number; side: number }> = [];
  for (const s of [-1, 1]) {
    const eg = new THREE.Group();
    eg.position.set(s * 0.48, 0.48, -0.14);
    eg.rotation.set(-0.34, s * 0.28, s * -0.58);
    const outerEar = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 8), bodyShaderMat);
    outerEar.scale.set(1.05, 1.0, 0.48);
    eg.add(outerEar);
    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.14, 6), noseMat);
    innerEar.scale.set(0.95, 0.9, 0.35);
    innerEar.position.set(0, -0.01, 0.045);
    eg.add(innerEar);
    headCore.add(eg);
    earGroups.push({ group: eg, baseRotZ: s * -0.58, side: s });
  }

  const spiritManeBladeA = createFurBladeGeo(0.36, 0.88, 0.16, 0.24, 0.05, 6);
  const spiritManeBladeB = createFurBladeGeo(0.42, 1.24, 0.18, 0.34, -0.06, 7);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const lock = new THREE.Mesh(spiritManeBladeA, bodyShaderMat);
    lock.position.set(Math.cos(a) * 0.54, Math.sin(a) * 0.48 + 0.08, 0.1 - (Math.sin(a) < 0 ? 0.08 : 0));
    lock.rotation.order = 'YXZ';
    lock.rotation.y = -a + Math.PI / 2;
    lock.rotation.x = 1.18 + (i % 2) * 0.16;
    lock.scale.set(1.0 + (i % 2) * 0.18, 0.92 + (i % 3) * 0.16, 1.0);
    headCore.add(lock);
  }
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + 0.13;
    const lock = new THREE.Mesh(spiritManeBladeB, bodyShaderMat);
    lock.position.set(Math.cos(a) * 0.66, Math.sin(a) * 0.62 + 0.12, -0.14);
    lock.rotation.order = 'YXZ';
    lock.rotation.y = -a + Math.PI / 2;
    lock.rotation.x = 1.48 + (i % 2) * 0.18;
    lock.scale.set(1.05 + (i % 2) * 0.2, 0.95 + (i % 3) * 0.18, 1.0);
    headCore.add(lock);
  }

  [
    { count: 18, rStart: 0.62, rEnd: 1.15, zStart: -0.04, zEnd: -0.95, width: 0.46, mat: innerManeMat },
    { count: 22, rStart: 0.72, rEnd: 1.56, zStart: -0.16, zEnd: -1.48, width: 0.6, mat: maneShaderMat },
    { count: 18, rStart: 0.8, rEnd: 1.98, zStart: -0.28, zEnd: -2.05, width: 0.72, mat: maneShaderMat }
  ].forEach((layer, li) => {
    for (let i = 0; i < layer.count; i++) {
      const a = (i / layer.count) * Math.PI * 2 + li * 0.21;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const vary = 0.88 + Math.sin(i * 2.7 + li * 1.9) * 0.16;
      const r0 = layer.rStart * (0.94 + (i % 2) * 0.08);
      const rMid = lerp(layer.rStart, layer.rEnd, 0.58) * vary;
      const r1 = layer.rEnd * vary;
      const rib = new THREE.Mesh(
        createManeRibbonGeo(
          [
            [cosA * r0, sinA * r0 * 1.02 + 0.08, layer.zStart],
            [cosA * rMid, sinA * rMid * 1.06 + 0.22, lerp(layer.zStart, layer.zEnd, 0.45)],
            [cosA * r1, sinA * r1 * 1.05 + 0.12 - (sinA < 0 ? 0.35 : 0), layer.zEnd]
          ],
          layer.width * vary,
          (i * 0.37 + li * 0.19) % 1.0,
          10
        ),
        layer.mat
      );
      headCore.add(rib);
    }
  });

  const moteCount = 28;
  const motePos = new Float32Array(moteCount * 3);
  const moteSpeed = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 2.6;
    motePos[i * 3 + 1] = -1.6 + Math.random() * 2.8;
    motePos[i * 3 + 2] = -0.5 - Math.random() * 1.9;
    moteSpeed[i] = 0.35 + Math.random() * 0.65;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motePoints = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      map: tex.sparkTex,
      size: 0.19,
      color: 0xffb336,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  spiritGroup.add(motePoints);

  const spiritLight = new THREE.PointLight(0xffa828, 1.35, 7.0);
  spiritLight.position.set(0.1, 0.25, 0.9);
  spiritGroup.add(spiritLight);

  spiritGroup.position.set(1.26, 3.24, -0.96);
  spiritGroup.rotation.y = 0.26;
  spiritGroup.rotation.x = -0.04;

  return {
    spiritGroup,
    headCore,
    jawGroup,
    spiritLight,
    update: (elapsed: number, dt: number, roarIntensity: number, isAwakened: boolean) => {
      uniforms.uTime.value = elapsed;
      uniforms.uRoarIntensity.value = roarIntensity;
      uniforms.uAwakened.value = isAwakened ? 1.0 : 0.0;
      headCore.rotation.z = Math.sin(elapsed * 1.45) * 0.035;
      earGroups.forEach((e) => {
        e.group.rotation.z = e.baseRotZ - e.side * roarIntensity * 0.22;
      });
      const mp = moteGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < moteCount; i++) {
        let my = mp.getY(i) + moteSpeed[i] * dt * (1 + roarIntensity * 1.2);
        if (my > 1.55) my = -1.65;
        mp.setY(i, my);
        mp.setX(i, mp.getX(i) + Math.sin(elapsed * 1.8 + i) * dt * 0.16);
      }
      mp.needsUpdate = true;
      spiritLight.intensity = (isAwakened ? 2.1 : 1.3) + roarIntensity * 0.75 + Math.sin(elapsed * 5.2) * 0.15;
    }
  };
}

export function buildAthravRig(tex: AthravTextures) {
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x3b3129,
    map: tex.bronzeTex,
    bumpMap: tex.bronzeBump,
    bumpScale: 0.018,
    metalness: 0.84,
    roughness: 0.34
  });
  const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x201d1c, metalness: 0.62, roughness: 0.46 });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6b64c,
    map: tex.goldTex,
    metalness: 0.92,
    roughness: 0.23,
    emissive: 0x241300,
    emissiveIntensity: 0.18
  });
  const goldGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd56a,
    emissive: 0xff9f1a,
    emissiveIntensity: 1.5,
    metalness: 0.5,
    roughness: 0.2
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc98f63, metalness: 0.0, roughness: 0.82 });
  const faceDecalMat = new THREE.MeshStandardMaterial({
    map: tex.faceDecalTex,
    emissive: 0xffaa1d,
    emissiveMap: tex.faceEmissiveTex,
    emissiveIntensity: 1.35,
    metalness: 0.0,
    roughness: 0.8,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const hairFadeMat = new THREE.MeshStandardMaterial({
    map: tex.hairFadeTex,
    bumpMap: tex.hairBumpTex,
    bumpScale: 0.004,
    metalness: 0.02,
    roughness: 0.78,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const hairSolidMat = new THREE.MeshStandardMaterial({
    color: 0x0e0f12,
    bumpMap: tex.hairBumpTex,
    bumpScale: 0.008,
    metalness: 0.02,
    roughness: 0.76
  });
  const furMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.furTex,
    bumpMap: tex.furBumpTex,
    bumpScale: 0.025,
    metalness: 0.08,
    roughness: 0.78,
    side: THREE.DoubleSide
  });

  const root = new THREE.Group();
  root.userData.preserveMorphMaterials = true;
  const hips = new THREE.Group();
  hips.position.set(0, 1.38, 0);
  root.add(hips);

  const pelvis = new THREE.Mesh(createBeveledBox(1.06, 0.42, 0.72, 0.08, 2), darkIronMat);
  pelvis.castShadow = true;
  hips.add(pelvis);

  const belt = new THREE.Mesh(createBeveledBox(1.18, 0.24, 0.82, 0.05, 2), bronzeMat);
  belt.position.set(0, 0.14, 0);
  belt.castShadow = true;
  hips.add(belt);
  for (const ry of [0.25, 0.03]) {
    const rim = new THREE.Mesh(createBeveledBox(1.21, 0.045, 0.85, 0.015, 1), goldMat);
    rim.position.set(0, ry, 0);
    hips.add(rim);
  }
  for (const sx of [-0.46, -0.3, 0.3, 0.46]) {
    const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 10), goldMat);
    stud.rotation.x = Math.PI / 2;
    stud.position.set(sx, 0.14, 0.415);
    hips.add(stud);
  }

  const beltLion = buildLionMedallion(tex, bronzeMat, goldMat, { radius: 0.22, hasGlowingEyes: false });
  beltLion.group.position.set(0, 0.14, 0.44);
  hips.add(beltLion.group);

  const makeTasset = (x: number, y: number, z: number, rz: number, ry: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.set(0, ry, rz);
    const p = new THREE.Mesh(createBeveledBox(0.44, 0.56, 0.12, 0.03, 2), bronzeMat);
    p.castShadow = true;
    g.add(p);
    const tr = new THREE.Mesh(createBeveledBox(0.48, 0.6, 0.08, 0.02, 1), goldMat);
    tr.position.z = -0.01;
    g.add(tr);
    const st = new THREE.Mesh(createBeveledBox(0.34, 0.06, 0.14, 0.015, 1), goldMat);
    st.position.y = -0.1;
    g.add(st);
    return g;
  };
  hips.add(
    makeTasset(-0.42, -0.18, 0.38, -0.18, 0.22),
    makeTasset(0.42, -0.18, 0.38, 0.18, -0.22),
    makeTasset(-0.62, -0.16, 0, -0.24, Math.PI / 2),
    makeTasset(0.62, -0.16, 0, 0.24, -Math.PI / 2)
  );

  const torso = new THREE.Group();
  torso.position.set(0, 0.26, 0);
  hips.add(torso);

  const abCore = new THREE.Mesh(createBeveledBox(1.06, 0.52, 0.72, 0.08, 2), bronzeMat);
  abCore.position.set(0, 0.28, 0);
  abCore.castShadow = true;
  torso.add(abCore);
  for (let i = 0; i < 2; i++) {
    const vp = new THREE.Mesh(createBeveledBox(0.78 - i * 0.14, 0.09, 0.77, 0.02, 1), goldMat);
    vp.position.set(0, 0.16 + i * 0.16, 0);
    torso.add(vp);
  }

  const chest = new THREE.Mesh(createBeveledBox(1.44, 0.86, 0.88, 0.1, 3), bronzeMat);
  chest.position.set(0, 0.78, 0);
  chest.castShadow = true;
  torso.add(chest);

  const chestTrimFront = new THREE.Mesh(createBeveledBox(1.38, 0.78, 0.12, 0.04, 2), goldMat);
  chestTrimFront.position.set(0, 0.78, 0.4);
  torso.add(chestTrimFront);
  const chestInset = new THREE.Mesh(createBeveledBox(1.24, 0.64, 0.12, 0.04, 2), bronzeMat);
  chestInset.position.set(0, 0.78, 0.42);
  torso.add(chestInset);

  for (const s of [-1, 1]) {
    const strap = new THREE.Mesh(createBeveledBox(0.24, 0.65, 0.92, 0.04, 1), darkIronMat);
    strap.position.set(s * 0.56, 0.82, 0);
    torso.add(strap);
    for (const ry of [0.56, 0.96]) {
      const riv = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), goldMat);
      riv.position.set(s * 0.56, ry, 0.47);
      torso.add(riv);
    }
  }

  const backPlate = new THREE.Mesh(createBeveledBox(1.18, 0.92, 0.2, 0.06, 2), bronzeMat);
  backPlate.position.set(0, 0.78, -0.44);
  torso.add(backPlate);

  const chestLion = buildLionMedallion(tex, bronzeMat, goldMat, { radius: 0.36, hasGlowingEyes: true });
  chestLion.group.position.set(0, 0.81, 0.51);
  torso.add(chestLion.group);

  const chestLight = new THREE.PointLight(0xff9e1a, 0.55, 2.4);
  chestLight.position.set(0, 0.84, 0.86);
  torso.add(chestLight);

  // Layered Lion-Mane Fur Mantle
  const furMantle = new THREE.Group();
  furMantle.position.set(0, 1.24, -0.02);
  torso.add(furMantle);
  const neckGorget = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 0.18, 20), bronzeMat);
  neckGorget.position.set(0, -0.02, 0.02);
  furMantle.add(neckGorget);

  const innerBladeGeo = createFurBladeGeo(0.28, 0.52, 0.15, 0.16, 0.04, 6);
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2;
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);
    if (sinA > 0.72 && Math.abs(cosA) < 0.42) continue;
    const blade = new THREE.Mesh(innerBladeGeo, furMat);
    blade.position.set(cosA * (0.62 + (i % 2) * 0.05), 0.04 + (sinA < 0 ? 0.05 : 0), sinA * (0.42 + (i % 2) * 0.04));
    blade.rotation.order = 'YXZ';
    blade.rotation.y = -a + Math.PI / 2;
    blade.rotation.x = 1.05 + (sinA < 0 ? 0.25 : -0.05) + (i % 2) * 0.12;
    blade.scale.set(0.95 + (i % 3) * 0.1, 0.88 + (i % 2) * 0.22, 1.0);
    blade.castShadow = true;
    furMantle.add(blade);
  }

  const outerBladeGeo = createFurBladeGeo(0.34, 0.74, 0.16, 0.22, -0.05, 7);
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2 + 0.095;
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);
    if (sinA > 0.66 && Math.abs(cosA) < 0.48) continue;
    const isBack = sinA < -0.25;
    const isShoulder = Math.abs(cosA) > 0.68;
    const blade = new THREE.Mesh(outerBladeGeo, furMat);
    blade.position.set(cosA * (isShoulder ? 0.78 : 0.68), isBack ? 0.02 : -0.04, sinA * (isBack ? 0.5 : 0.46));
    blade.rotation.order = 'YXZ';
    blade.rotation.y = -a + Math.PI / 2;
    blade.rotation.x = isBack ? 1.98 : isShoulder ? 1.56 : 1.38;
    blade.scale.set(1.0 + (i % 2) * 0.15, (isBack ? 1.24 : isShoulder ? 1.12 : 0.92) + (i % 3) * 0.08, 1.0);
    blade.castShadow = true;
    furMantle.add(blade);
  }

  for (const s of [-1, 1]) {
    const clasp = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.175, 0.1, 8), goldMat);
    clasp.rotation.x = Math.PI / 2;
    clasp.position.set(s * 0.5, 1.16, 0.48);
    torso.add(clasp);
    const innerGem = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.115, 8), bronzeMat);
    innerGem.rotation.x = Math.PI / 2;
    innerGem.position.set(s * 0.5, 1.16, 0.48);
    torso.add(innerGem);
  }

  // Tattered Crimson-Gold Cape
  const capeGeo = new THREE.PlaneGeometry(1.72, 2.38, 12, 16);
  const cPos = capeGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const vx = cPos.getX(i);
    const vy = cPos.getY(i);
    const t = 1 - (vy + 1.19) / 2.38;
    cPos.setX(i, vx * (0.76 + t * 0.56));
    cPos.setY(i, vy - 1.19);
    cPos.setZ(i, -t * 0.36);
  }
  capeGeo.computeVertexNormals();
  const capeBasePositions = new Float32Array(cPos.array);

  const capeOuterMat = new THREE.MeshStandardMaterial({
    map: tex.capeOuterTex, alphaMap: tex.capeAlphaTex, alphaTest: 0.45, roughness: 0.85, metalness: 0.14, side: THREE.BackSide
  });
  const capeInnerMat = new THREE.MeshStandardMaterial({
    map: tex.capeInnerTex, alphaMap: tex.capeAlphaTex, alphaTest: 0.45, roughness: 0.88, metalness: 0.06, side: THREE.FrontSide
  });
  const capeGroup = new THREE.Group();
  capeGroup.position.set(0, 1.24, -0.45);
  const capeOuter = new THREE.Mesh(capeGeo, capeOuterMat);
  capeOuter.castShadow = true;
  const capeInner = new THREE.Mesh(capeGeo, capeInnerMat);
  capeGroup.add(capeOuter, capeInner);
  torso.add(capeGroup);

  // Cylindrical bearded head + fade hair + 11 swept locks
  const head = new THREE.Group();
  head.position.set(0, 1.38, 0.04);
  torso.add(head);

  const headR = 0.425;
  const headH = 0.78;
  const headGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0, 0), new THREE.Vector2(0.32, 0), new THREE.Vector2(0.38, 0.025),
    new THREE.Vector2(0.415, 0.065), new THREE.Vector2(headR, 0.09), new THREE.Vector2(headR, 0.67),
    new THREE.Vector2(0.415, 0.715), new THREE.Vector2(0.37, 0.755), new THREE.Vector2(0.28, 0.775),
    new THREE.Vector2(0, headH)
  ], 40);
  headGeo.computeVertexNormals();
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  head.add(headMesh);

  const faceArc = 2.72;
  const facePatch = new THREE.Mesh(
    new THREE.CylinderGeometry(headR + 0.005, headR + 0.005, 0.58, 32, 1, true, -faceArc / 2, faceArc),
    faceDecalMat
  );
  facePatch.position.y = 0.38;
  facePatch.renderOrder = 3;
  head.add(facePatch);

  const hairShellGeo = new THREE.LatheGeometry([
    new THREE.Vector2(headR + 0.006, 0.09), new THREE.Vector2(headR + 0.012, 0.67),
    new THREE.Vector2(0.426, 0.72), new THREE.Vector2(0.382, 0.76),
    new THREE.Vector2(0.292, 0.784), new THREE.Vector2(0, headH + 0.016)
  ], 40);
  const hPos = hairShellGeo.attributes.position;
  const hUv = hairShellGeo.attributes.uv;
  for (let i = 0; i < hPos.count; i++) {
    hUv.setY(i, clamp((hPos.getY(i) - 0.09) / (headH + 0.016 - 0.09), 0, 1));
  }
  hUv.needsUpdate = true;
  hairShellGeo.computeVertexNormals();
  const hairShell = new THREE.Mesh(hairShellGeo, hairFadeMat);
  hairShell.rotation.y = Math.PI;
  hairShell.castShadow = true;
  hairShell.renderOrder = 2;
  head.add(hairShell);

  const crownCap = new THREE.Mesh(
    new THREE.SphereGeometry(headR + 0.018, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.44),
    hairSolidMat
  );
  crownCap.scale.set(1.01, 0.46, 1.03);
  crownCap.position.set(0, 0.675, -0.02);
  crownCap.castShadow = true;
  head.add(crownCap);

  ([
    [-0.24, 0.77, 0.08, 0.16, 0.56, 0.09, 0.06, 0.16],
    [-0.12, 0.785, 0.12, 0.18, 0.62, 0.12, 0.08, 0.1],
    [0.01, 0.79, 0.13, 0.19, 0.64, 0.13, 0.09, 0.06],
    [0.14, 0.782, 0.11, 0.17, 0.6, 0.11, 0.08, -0.04],
    [0.25, 0.768, 0.07, 0.15, 0.54, 0.08, 0.06, -0.14],
    [-0.18, 0.77, -0.08, 0.17, 0.52, 0.09, 0.04, 0.12],
    [-0.04, 0.78, -0.09, 0.19, 0.55, 0.1, 0.04, 0.02],
    [0.1, 0.775, -0.09, 0.18, 0.54, 0.09, 0.03, -0.06],
    [0.22, 0.762, -0.08, 0.16, 0.5, 0.08, 0.02, -0.18],
    [-0.31, 0.74, 0.02, 0.14, 0.44, 0.06, 0.04, 0.28],
    [0.31, 0.74, 0.02, 0.14, 0.44, 0.06, 0.03, -0.28]
  ] as Array<[number, number, number, number, number, number, number, number]>).forEach(
    ([px, py, pz, w, len, arch, curve, ry]) => {
      const lock = new THREE.Mesh(createHairLockGeo(w, len, arch, curve), hairSolidMat);
      lock.position.set(px, py, pz);
      lock.rotation.y = ry;
      lock.rotation.x = -0.08;
      lock.castShadow = true;
      head.add(lock);
    }
  );

  // Arms + pauldrons + blazing clawed gauntlets
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.96, 1.06, 0);
    torso.add(shoulder);

    const pTop = new THREE.Mesh(createBeveledBox(0.58, 0.36, 0.72, 0.1, 2), bronzeMat);
    pTop.position.set(side * 0.14, 0.08, 0);
    pTop.rotation.z = side * -0.28;
    pTop.castShadow = true;
    shoulder.add(pTop);
    const pTrim = new THREE.Mesh(createBeveledBox(0.62, 0.09, 0.76, 0.025, 1), goldMat);
    pTrim.position.set(side * 0.16, -0.08, 0);
    pTrim.rotation.z = side * -0.28;
    shoulder.add(pTrim);
    const pLow = new THREE.Mesh(createBeveledBox(0.5, 0.2, 0.64, 0.06, 2), bronzeMat);
    pLow.position.set(side * 0.18, -0.2, 0);
    pLow.rotation.z = side * -0.34;
    shoulder.add(pLow);
    const pStud = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), goldMat);
    pStud.position.set(side * 0.44, 0.06, 0);
    shoulder.add(pStud);

    const bicep = new THREE.Mesh(createBeveledBox(0.44, 0.48, 0.46, 0.08, 2), darkIronMat);
    bicep.position.set(side * 0.12, -0.36, 0);
    bicep.castShadow = true;
    shoulder.add(bicep);

    const forearm = new THREE.Group();
    forearm.position.set(side * 0.12, -0.58, 0);
    shoulder.add(forearm);

    const cuff = new THREE.Mesh(createBeveledBox(0.52, 0.18, 0.54, 0.04, 2), goldMat);
    cuff.position.set(0, -0.04, 0);
    forearm.add(cuff);
    const bracer = new THREE.Mesh(createBeveledBox(0.56, 0.46, 0.58, 0.08, 2), bronzeMat);
    bracer.position.set(0, -0.3, 0);
    bracer.castShadow = true;
    forearm.add(bracer);
    const bracerEdge = new THREE.Mesh(createBeveledBox(0.6, 0.1, 0.62, 0.025, 1), goldMat);
    bracerEdge.position.set(0, -0.52, 0);
    forearm.add(bracerEdge);
    const fist = new THREE.Mesh(createBeveledBox(0.52, 0.42, 0.5, 0.09, 2), goldMat);
    fist.position.set(0, -0.78, 0.03);
    fist.castShadow = true;
    forearm.add(fist);
    const knuckleBar = new THREE.Mesh(createBeveledBox(0.18, 0.12, 0.54, 0.03, 1), bronzeMat);
    knuckleBar.position.set(side * 0.23, -0.74, 0.04);
    forearm.add(knuckleBar);

    for (let c = 0; c < 4; c++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.28, 6), goldGlowMat);
      claw.position.set(side * 0.23, -0.98, -0.15 + c * 0.11);
      claw.rotation.z = side * -0.42;
      claw.rotation.x = 0.08;
      forearm.add(claw);
    }

    const fistLight = new THREE.PointLight(0xff9b1f, 1.1, 4.2);
    fistLight.position.set(side * 0.05, -0.78, 0.15);
    forearm.add(fistLight);

    const flameAnchor = new THREE.Object3D();
    flameAnchor.position.set(0, -0.62, 0.05);
    forearm.add(flameAnchor);

    return { shoulder, forearm, fistLight, flameAnchor };
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Legs + hex knee plates + lion-paw boots
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.36, -0.18, 0);
    hips.add(leg);

    const thigh = new THREE.Mesh(createBeveledBox(0.46, 0.56, 0.5, 0.08, 2), darkIronMat);
    thigh.position.set(0, -0.26, 0);
    thigh.castShadow = true;
    leg.add(thigh);
    const thighBand = new THREE.Mesh(createBeveledBox(0.49, 0.1, 0.53, 0.025, 1), bronzeMat);
    thighBand.position.set(0, -0.34, 0);
    leg.add(thighBand);

    const shin = new THREE.Group();
    shin.position.set(0, -0.52, 0);
    leg.add(shin);

    const kneeGold = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 6), goldMat);
    kneeGold.rotation.x = Math.PI / 2;
    kneeGold.position.set(0, 0.02, 0.24);
    shin.add(kneeGold);
    const kneeBronze = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.18, 6), bronzeMat);
    kneeBronze.rotation.x = Math.PI / 2;
    kneeBronze.position.set(0, 0.02, 0.25);
    shin.add(kneeBronze);

    const greave = new THREE.Mesh(createBeveledBox(0.54, 0.52, 0.58, 0.08, 2), bronzeMat);
    greave.position.set(0, -0.28, 0.02);
    greave.castShadow = true;
    shin.add(greave);
    const greaveTrim = new THREE.Mesh(createBeveledBox(0.58, 0.08, 0.62, 0.02, 1), goldMat);
    greaveTrim.position.set(0, -0.46, 0.02);
    shin.add(greaveTrim);

    const boot = new THREE.Mesh(createBeveledBox(0.6, 0.3, 0.84, 0.07, 2), bronzeMat);
    boot.position.set(0, -0.54, 0.12);
    boot.castShadow = true;
    shin.add(boot);
    const bootGold = new THREE.Mesh(createBeveledBox(0.63, 0.16, 0.34, 0.05, 2), goldMat);
    bootGold.position.set(0, -0.61, 0.42);
    shin.add(bootGold);
    for (let c = 0; c < 4; c++) {
      const toeClaw = new THREE.Mesh(createBeveledBox(0.095, 0.17, 0.2, 0.03, 2), goldMat);
      toeClaw.position.set(-0.2 + c * 0.133, -0.6, 0.56);
      toeClaw.rotation.x = 0.25;
      shin.add(toeClaw);
    }
    return { leg, shin };
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  const spiritLion = buildSpiritLion(tex);
  root.add(spiritLion.spiritGroup);

  const flashableMats = [bronzeMat, darkIronMat, goldMat, skinMat, furMat];
  const origEmissives = flashableMats.map((m) => ({
    color: m.emissive.clone(),
    intensity: m.emissiveIntensity
  }));

  return {
    root,
    hips,
    torso,
    head,
    faceDecalMat,
    capeGeo,
    capeBasePositions,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    chestLight,
    spiritGroup: spiritLion.spiritGroup,
    spiritLion,
    goldGlowMat,
    flashableMats,
    origEmissives
  };
}

// ============================================================================
// REUSABLE COMBAT FIGHTER FACTORY (40 / 80 / 60 / 140 EXACT DAMAGES)
// ============================================================================
export function createAthravFighter({
  scene,
  anisotropy = 4,
  arenaRadius = 11.2,
  scale = 0.52,
  onImpact,
  onSwipe,
  onRoar,
  onAwaken
}: {
  scene: THREE.Scene;
  anisotropy?: number;
  arenaRadius?: number;
  scale?: number;
  onImpact?: (info: AthravImpactInfo) => void;
  onSwipe?: (pitch: number) => void;
  onRoar?: (intensity: number) => void;
  onAwaken?: () => void;
}): AthravFighter {
  const tex = createAthravTextures(anisotropy);
  const rig = buildAthravRig(tex);
  rig.root.scale.setScalar(scale);
  scene.add(rig.root);

  // Arena mandala attached under Athrav during Awakening
  const mandalaMat = new THREE.MeshBasicMaterial({
    map: tex.magicMandalaTex,
    color: 0xffc84a,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const mandala = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 10.5), mandalaMat);
  mandala.rotation.x = -Math.PI / 2;
  mandala.position.y = 0.03;
  scene.add(mandala);

  const debrisGeo = new THREE.DodecahedronGeometry(0.2, 0);
  const debrisMat = new THREE.MeshStandardMaterial({ color: 0x2d2b30, roughness: 0.85 });

  const flameSprites: Array<{
    sprite: THREE.Sprite;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
    baseScale: number;
  }> = [];

  const tempVFX: Array<{
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    rotX: number;
    rotY: number;
    rotZ: number;
    life: number;
    maxLife: number;
    gravity: number;
    scaleStart: number;
    scaleEnd: number;
    fadeOpacity: number;
  }> = [];

  const spawnFlamePuff = (pos: THREE.Vector3, vel: [number, number, number], size: number, life: number, tint = 0xffb33a) => {
    if (flameSprites.length > 48) return;
    const mat = new THREE.SpriteMaterial({
      map: tex.flameSpriteTex,
      color: tint,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const s = new THREE.Sprite(mat);
    s.position.copy(pos);
    s.scale.set(size, size * 1.25, 1);
    scene.add(s);
    flameSprites.push({ sprite: s, vx: vel[0], vy: vel[1], vz: vel[2], life: 0, maxLife: life, baseScale: size });
  };

  const spawnShockwave = (x: number, y: number, z: number, startR: number, endR: number, dur: number, color = 0xffb433) => {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 1.0, 40),
      new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    scene.add(mesh);
    tempVFX.push({
      mesh, vx: 0, vy: 0, vz: 0, rotX: 0, rotY: 0, rotZ: 0, life: 0, maxLife: dur, gravity: 0,
      scaleStart: startR, scaleEnd: endR, fadeOpacity: 0.9
    });
  };

  const spawnSlashArc = (x: number, y: number, z: number, yaw: number, tiltZ: number, radius: number, color = 0xffbd3a) => {
    const mesh = new THREE.Mesh(
      createCrescentSlashGeo(radius, radius * 0.56, Math.PI * 0.92, 22),
      new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.94, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
      })
    );
    mesh.position.set(x, y, z);
    mesh.rotation.set(0, yaw - Math.PI / 2, tiltZ);
    scene.add(mesh);
    tempVFX.push({
      mesh, vx: Math.sin(yaw) * 2.2, vy: 0.25, vz: Math.cos(yaw) * 2.2,
      rotX: 0, rotY: 1.6, rotZ: 0, life: 0, maxLife: 0.34, gravity: 0,
      scaleStart: 0.85, scaleEnd: 1.38, fadeOpacity: 0.94
    });
  };

  const spawnDebrisBurst = (x: number, z: number, count: number, power = 1) => {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(debrisGeo, debrisMat);
      const a = Math.random() * Math.PI * 2;
      const r = 0.4 + Math.random() * 1.1;
      m.position.set(x + Math.cos(a) * r, 0.2, z + Math.sin(a) * r);
      scene.add(m);
      tempVFX.push({
        mesh: m,
        vx: Math.cos(a) * (3 + Math.random() * 5) * power,
        vy: (4.5 + Math.random() * 5.2) * power,
        vz: Math.sin(a) * (3 + Math.random() * 5) * power,
        rotX: Math.random() * 8, rotY: Math.random() * 8, rotZ: Math.random() * 8,
        life: 0, maxLife: 0.85 + Math.random() * 0.35, gravity: 18,
        scaleStart: 0.7 + Math.random() * 0.8, scaleEnd: 0.05, fadeOpacity: 1
      });
    }
  };

  const spawnCrackDecal = (x: number, z: number, size: number, life = 2.6) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({
        map: tex.groundCrackTex, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.random() * Math.PI * 2;
    m.position.set(x, 0.025, z);
    scene.add(m);
    tempVFX.push({
      mesh: m, vx: 0, vy: 0, vz: 0, rotX: 0, rotY: 0, rotZ: 0, life: 0, maxLife: life, gravity: 0,
      scaleStart: 0.35, scaleEnd: 1.05, fadeOpacity: 0.92
    });
  };

  let move: 'idle' | 'combo1' | 'combo2' | 'combo3' | 'leap' | 'barrage' | 'ultimate' = 'idle';
  let moveTime = 0;
  let comboStep = 0;
  let py = 0;
  let vy = 0;
  let kbVx = 0;
  let kbVz = 0;
  let leapImpacted = false;
  let barrageHitsDone = 0;
  let barrageFinisherDone = false;
  let ultBurstDone = false;
  let awakenedTimer = 0;
  let roarIntensity = 0;
  let flameTimer = 0;
  let defeated = false;
  let hitFlash = 0;
  let wasFlashing = false;
  let recoilPitch = 0;

  const _tmpWorld = new THREE.Vector3();

  const clampArena = () => {
    const d = Math.hypot(rig.root.position.x, rig.root.position.z);
    if (d > arenaRadius) {
      rig.root.position.x = (rig.root.position.x / d) * arenaRadius;
      rig.root.position.z = (rig.root.position.z / d) * arenaRadius;
    }
  };

  const restoreFlash = () => {
    if (!wasFlashing) return;
    wasFlashing = false;
    rig.flashableMats.forEach((m, i) => {
      m.emissive.copy(rig.origEmissives[i].color);
      m.emissiveIntensity = rig.origEmissives[i].intensity;
    });
  };

  const triggerAction = (action: AthravAction, opponentPos?: THREE.Vector3) => {
    if (defeated) return;
    if (action === 'idle') {
      move = 'idle';
      moveTime = 0;
      py = 0;
      vy = 0;
      rig.root.position.y = 0;
      return;
    }
    if (move !== 'idle') return;

    if (opponentPos) {
      const dx = opponentPos.x - rig.root.position.x;
      const dz = opponentPos.z - rig.root.position.z;
      if (Math.hypot(dx, dz) > 0.05) {
        rig.root.rotation.y = Math.atan2(dx, dz);
      }
    }

    const fx = rig.root.position.x + Math.sin(rig.root.rotation.y) * 2.1;
    const fz = rig.root.position.z + Math.cos(rig.root.rotation.y) * 2.1;

    if (action === 'combo') {
      comboStep = (comboStep % 3) + 1;
      move = `combo${comboStep}` as 'combo1' | 'combo2' | 'combo3';
      moveTime = 0;
      onSwipe?.(0.9 + comboStep * 0.14);
      spawnSlashArc(
        fx,
        (1.9 + (comboStep === 2 ? 0.45 : 0)) * scale,
        fz,
        rig.root.rotation.y,
        comboStep === 1 ? 0.4 : comboStep === 2 ? -0.9 : 0.0,
        (awakenedTimer > 0 ? 2.5 : 1.95) * scale,
        comboStep === 3 ? 0xffe066 : 0xffaa22
      );
      if (comboStep === 3) {
        spawnShockwave(fx, 0.16, fz, 0.5, 3.4, 0.38);
      }
      // Exact 40 DMG per Solar Combo hit (normal — blockable/parryable by Guard)
      onImpact?.({
        kind: 'combo',
        worldPos: new THREE.Vector3(fx, 1.5, fz),
        damage: 40,
        isCrit: comboStep === 3,
        radius: 3.4,
        knock: comboStep === 3 ? 8.5 : 4.2,
        unblockable: false
      });
    } else if (action === 'leap') {
      move = 'leap';
      moveTime = 0;
      vy = 10.6;
      leapImpacted = false;
      onSwipe?.(0.75);
      spawnShockwave(rig.root.position.x, 0.14, rig.root.position.z, 0.5, 3.2, 0.38);
    } else if (action === 'barrage') {
      move = 'barrage';
      moveTime = 0;
      barrageHitsDone = 0;
      barrageFinisherDone = false;
      onRoar?.(0.65);
    } else if (action === 'ultimate') {
      move = 'ultimate';
      moveTime = 0;
      ultBurstDone = false;
      awakenedTimer = 12.0;
      onAwaken?.();
    }
  };

  const setPosition = (x: number, z: number, yaw = 0) => {
    rig.root.position.set(x, 0, z);
    rig.root.rotation.y = yaw;
  };

  const flashHit = (kbX = 0, kbZ = 0) => {
    hitFlash = 0.24;
    recoilPitch = 0.26;
    kbVx += kbX;
    kbVz += kbZ;
  };

  const setDefeated = (isDefeated: boolean) => {
    defeated = isDefeated;
    if (defeated) {
      move = 'idle';
      moveTime = 0;
      py = 0;
      vy = 0;
      kbVx = 0;
      kbVz = 0;
      restoreFlash();
      rig.root.rotation.x = -Math.PI * 0.48;
      rig.root.position.y = 0.16;
    } else {
      rig.root.rotation.x = 0;
      rig.root.position.y = 0;
    }
  };

  const update = (rawDt: number, t: number, _camera: THREE.Camera, input?: AthravFighterInput) => {
    const dt = Math.min(rawDt, 0.05);
    if (hitFlash > 0) hitFlash = Math.max(0, hitFlash - rawDt);
    if (recoilPitch > 0) recoilPitch *= Math.exp(-rawDt * 14);

    if (defeated) {
      restoreFlash();
      return { bloomCapFactor: 1, novaBoost: 0 };
    }

    if (Math.abs(kbVx) > 0.01 || Math.abs(kbVz) > 0.01) {
      rig.root.position.x += kbVx * dt;
      rig.root.position.z += kbVz * dt;
      const d = Math.exp(-7.4 * dt);
      kbVx *= d;
      kbVz *= d;
      clampArena();
    }

    if (awakenedTimer > 0) awakenedTimer = Math.max(0, awakenedTimer - dt);
    const isAwakened = awakenedTimer > 0;

    let moving = false;
    if (move === 'idle' && input && (input.worldMoveX || input.worldMoveZ)) {
      const mx = input.worldMoveX || 0;
      const mz = input.worldMoveZ || 0;
      const len = Math.hypot(mx, mz);
      if (len > 0.02) {
        moving = true;
        const speed = (input.run ? 6.8 : 4.9) * (isAwakened ? 1.15 : 1.0);
        rig.root.position.x += (mx / len) * speed * dt;
        rig.root.position.z += (mz / len) * speed * dt;
        clampArena();
        const targetYaw = Math.atan2(mx, mz);
        let diff = targetYaw - rig.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        rig.root.rotation.y += diff * Math.min(1, dt * 11);
      }
    }

    moveTime += dt;
    let targetHipsY = 1.38;
    let targetTorsoRx = 0.05;
    let targetTorsoRy = 0;
    let targetHeadRx = 0;
    let lArmRx = 0.18, lArmRz = -0.24, lForeRx = -0.58;
    let rArmRx = 0.18, rArmRz = 0.24, rForeRx = -0.58;
    let lLegRx = -0.05, rLegRx = 0.05;
    let lShinRx = 0.05, rShinRx = 0.05;
    let spiritTargetX = 1.26, spiritTargetY = 3.24, spiritTargetZ = -0.96;
    let spiritTargetScale = isAwakened ? 1.24 : 1.0;
    let spiritJawOpen = 0.52 + Math.sin(t * 2.2) * 0.06;
    let targetRoarIntensity = isAwakened ? 0.45 : 0.0;
    let capeBillow = moving ? 0.6 : 0.18;

    const fwdX = Math.sin(rig.root.rotation.y);
    const fwdZ = Math.cos(rig.root.rotation.y);

    if (move === 'idle') {
      const br = Math.sin(t * 2.3);
      if (moving) {
        const stride = Math.sin(t * 10.8);
        targetHipsY = 1.36 + Math.abs(Math.cos(t * 10.8)) * 0.1;
        targetTorsoRx = 0.2;
        lLegRx = stride * 0.62;
        rLegRx = -stride * 0.62;
        lShinRx = Math.max(0, -stride * 0.55);
        rShinRx = Math.max(0, stride * 0.55);
        lArmRx = -stride * 0.52 + 0.2;
        rArmRx = stride * 0.52 + 0.2;
        lForeRx = -0.75; rForeRx = -0.75;
      } else {
        targetHipsY = 1.36 + br * 0.032;
        targetTorsoRx = 0.04 + br * 0.025;
        lArmRx = 0.12; lArmRz = -0.34 - br * 0.03; lForeRx = -0.62;
        rArmRx = 0.12; rArmRz = 0.34 + br * 0.03; rForeRx = -0.62;
      }
    } else if (move === 'combo1') {
      const p = clamp(moveTime / 0.32, 0, 1);
      targetTorsoRy = lerp(-0.5, 0.72, Math.sin(p * Math.PI * 0.8));
      lArmRx = -1.48; lArmRz = -0.15; lForeRx = -0.85;
      rArmRx = 0.35; rArmRz = 0.4; rForeRx = -0.7;
      capeBillow = 0.85;
      if (moveTime > 0.34) move = 'idle';
    } else if (move === 'combo2') {
      const p = clamp(moveTime / 0.34, 0, 1);
      targetTorsoRy = lerp(0.55, -0.75, Math.sin(p * Math.PI * 0.85));
      targetTorsoRx = -0.12;
      rArmRx = -2.25; rArmRz = 0.1; rForeRx = -0.5;
      lArmRx = 0.4; lArmRz = -0.45;
      capeBillow = 0.9;
      if (moveTime > 0.36) move = 'idle';
    } else if (move === 'combo3') {
      const p = clamp(moveTime / 0.46, 0, 1);
      targetTorsoRx = 0.38 * Math.sin(p * Math.PI);
      lArmRx = -1.65; rArmRx = -1.65;
      lArmRz = 0.15; rArmRz = -0.15;
      lForeRx = -0.2; rForeRx = -0.2;
      spiritTargetZ = 0.6; spiritTargetScale = 1.22; spiritJawOpen = 0.72;
      targetRoarIntensity = 0.65;
      capeBillow = 1.3;
      if (moveTime > 0.48) move = 'idle';
    } else if (move === 'leap') {
      vy -= 26.5 * dt;
      py += vy * dt;
      if (py > 0) {
        rig.root.position.x += fwdX * 5.2 * dt;
        rig.root.position.z += fwdZ * 5.2 * dt;
        clampArena();
        targetTorsoRx = vy > 0 ? -0.24 : 0.48;
        rArmRx = vy > 0 ? -2.4 : -1.5;
        lArmRx = vy > 0 ? -1.4 : 0.6;
        lLegRx = -0.6; rLegRx = 0.5;
        capeBillow = 1.6;
        spiritTargetY = 3.55; spiritTargetScale = 1.18;
      } else {
        py = 0;
        vy = 0;
        if (!leapImpacted) {
          leapImpacted = true;
          const ix = rig.root.position.x;
          const iz = rig.root.position.z;
          spawnCrackDecal(ix, iz, 6.2, 3.0);
          spawnShockwave(ix, 0.16, iz, 0.7, 6.8, 0.56);
          spawnShockwave(ix, 0.28, iz, 0.45, 5.2, 0.46, 0xffe885);
          spawnDebrisBurst(ix, iz, 12, 1.0);
          // Exact 80 DMG Meteor Leap (unblockable special)
          onImpact?.({
            kind: 'leap',
            worldPos: new THREE.Vector3(ix, 1.2, iz),
            damage: 80,
            isCrit: true,
            radius: 5.4,
            knock: 11.5,
            unblockable: true
          });
        }
        targetHipsY = 0.95;
        targetTorsoRx = 0.52;
        rArmRx = -0.82; rForeRx = -0.18;
        lArmRx = 0.55; lArmRz = -0.68;
        lLegRx = -0.95; lShinRx = 1.1;
        rLegRx = 0.65; rShinRx = 0.9;
        capeBillow = 1.25;
        if (moveTime > 1.05) move = 'idle';
      }
    } else if (move === 'barrage') {
      const p = moveTime;
      targetTorsoRx = 0.26;
      const flur = Math.sin(p * 42);
      targetTorsoRy = flur * 0.35;
      lArmRx = -1.42 + flur * 0.45; lForeRx = -0.35;
      rArmRx = -1.42 - flur * 0.45; rForeRx = -0.35;
      capeBillow = 1.4;
      spiritJawOpen = 0.68;
      targetRoarIntensity = 0.5;

      // 4 flurry ticks x 10 DMG = 40 DMG
      const hitInterval = 0.18;
      if (barrageHitsDone < 4 && p >= (barrageHitsDone + 1) * hitInterval) {
        barrageHitsDone += 1;
        onSwipe?.(1.15 + Math.random() * 0.35);
        const bx = rig.root.position.x + fwdX * 2.2;
        const bz = rig.root.position.z + fwdZ * 2.2;
        spawnSlashArc(
          bx + (Math.random() - 0.5) * 0.9,
          1.4 + Math.random() * 0.9,
          bz + (Math.random() - 0.5) * 0.9,
          rig.root.rotation.y,
          (Math.random() - 0.5) * 2.2,
          (1.6 + Math.random() * 0.6) * scale,
          barrageHitsDone % 2 === 0 ? 0xfff099 : 0xffaa22
        );
        onImpact?.({
          kind: 'barrage',
          worldPos: new THREE.Vector3(bx, 1.5, bz),
          damage: 10,
          isCrit: false,
          radius: 3.9,
          knock: 2.0,
          unblockable: true,
          lightTick: true
        });
      }
      // Finisher = 20 DMG (40 + 20 = 60 DMG total!)
      if (!barrageFinisherDone && p >= 0.92) {
        barrageFinisherDone = true;
        const fx = rig.root.position.x + fwdX * 2.5;
        const fz = rig.root.position.z + fwdZ * 2.5;
        spawnShockwave(fx, 0.18, fz, 0.55, 4.8, 0.42);
        spawnDebrisBurst(fx, fz, 8, 0.85);
        onImpact?.({
          kind: 'barrage',
          worldPos: new THREE.Vector3(fx, 1.5, fz),
          damage: 20,
          isCrit: true,
          radius: 4.5,
          knock: 10.0,
          unblockable: true
        });
      }
      if (p > 1.25) move = 'idle';
    } else if (move === 'ultimate') {
      const p = moveTime;
      capeBillow = 2.4;
      if (p < 0.55) {
        targetHipsY = 1.22;
        targetTorsoRx = 0.22;
        lArmRx = -1.15; lArmRz = 0.55; lForeRx = -1.1;
        rArmRx = -1.15; rArmRz = -0.55; rForeRx = -1.1;
        spiritTargetScale = 1.4;
        spiritJawOpen = 0.4;
        targetRoarIntensity = 0.55;
      } else {
        targetHipsY = 1.5 + Math.sin(p * 12) * 0.04;
        targetTorsoRx = -0.22;
        targetHeadRx = -0.18;
        lArmRx = -0.2; lArmRz = -1.35; lForeRx = -0.15;
        rArmRx = -0.2; rArmRz = 1.35; rForeRx = -0.15;
        spiritTargetX = 0.1; spiritTargetY = 4.05; spiritTargetZ = -1.15;
        spiritTargetScale = 1.78;
        spiritJawOpen = 0.86;
        targetRoarIntensity = 1.15;
        if (!ultBurstDone) {
          ultBurstDone = true;
          const ix = rig.root.position.x;
          const iz = rig.root.position.z;
          spawnCrackDecal(ix, iz, 9.6, 5.2);
          spawnShockwave(ix, 0.2, iz, 0.8, 12.0, 0.85, 0xffe066);
          spawnShockwave(ix, 0.45, iz, 0.6, 9.4, 0.65, 0xff9812);
          spawnDebrisBurst(ix, iz, 18, 1.3);
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            spawnFlamePuff(
              new THREE.Vector3(ix + Math.cos(a) * 1.4, 0.5, iz + Math.sin(a) * 1.4),
              [Math.cos(a) * 5.2, 4.2 + Math.random() * 3.8, Math.sin(a) * 5.2],
              1.4,
              0.7,
              i % 2 === 0 ? 0xffe888 : 0xff9a1a
            );
          }
          // Exact 140 DMG Lion Awakening (unblockable ultimate)
          onImpact?.({
            kind: 'ultimate',
            worldPos: new THREE.Vector3(ix, 1.6, iz),
            damage: 140,
            isCrit: true,
            radius: 8.6,
            knock: 15.0,
            unblockable: true
          });
        }
      }
      if (p > 1.75) move = 'idle';
    }

    rig.root.position.y = py;
    rig.hips.position.y = damp(rig.hips.position.y, targetHipsY, 14, dt);
    rig.torso.rotation.x = damp(rig.torso.rotation.x, targetTorsoRx, 14, dt) - (move === 'idle' ? recoilPitch : 0);
    rig.torso.rotation.y = damp(rig.torso.rotation.y, targetTorsoRy, 14, dt);
    rig.head.rotation.x = damp(rig.head.rotation.x, targetHeadRx, 12, dt);

    rig.leftArm.shoulder.rotation.x = damp(rig.leftArm.shoulder.rotation.x, lArmRx, 16, dt);
    rig.leftArm.shoulder.rotation.z = damp(rig.leftArm.shoulder.rotation.z, lArmRz, 16, dt);
    rig.leftArm.forearm.rotation.x = damp(rig.leftArm.forearm.rotation.x, lForeRx, 16, dt);

    rig.rightArm.shoulder.rotation.x = damp(rig.rightArm.shoulder.rotation.x, rArmRx, 16, dt);
    rig.rightArm.shoulder.rotation.z = damp(rig.rightArm.shoulder.rotation.z, rArmRz, 16, dt);
    rig.rightArm.forearm.rotation.x = damp(rig.rightArm.forearm.rotation.x, rForeRx, 16, dt);

    rig.leftLeg.leg.rotation.x = damp(rig.leftLeg.leg.rotation.x, lLegRx, 14, dt);
    rig.rightLeg.leg.rotation.x = damp(rig.rightLeg.leg.rotation.x, rLegRx, 14, dt);
    rig.leftLeg.shin.rotation.x = damp(rig.leftLeg.shin.rotation.x, lShinRx, 14, dt);
    rig.rightLeg.shin.rotation.x = damp(rig.rightLeg.shin.rotation.x, rShinRx, 14, dt);

    // Cape wave
    const capePos = rig.capeGeo.attributes.position as THREE.BufferAttribute;
    const base = rig.capeBasePositions;
    for (let i = 0; i < capePos.count; i++) {
      const bx = base[i * 3];
      const by = base[i * 3 + 1];
      const bz = base[i * 3 + 2];
      const hang = clamp(-by / 2.38, 0, 1);
      const wave = Math.sin(t * (3.6 + capeBillow * 3.0) - hang * 4.5 + bx * 1.4) * (0.14 + capeBillow * 0.28) * hang;
      const sway = Math.cos(t * 2.1 + hang * 2.2) * 0.08 * hang;
      capePos.setXYZ(i, bx + sway, by, bz - hang * (0.12 + capeBillow * 0.42) + wave);
    }
    capePos.needsUpdate = true;
    rig.capeGeo.computeVertexNormals();

    // Spirit Lion
    roarIntensity = damp(roarIntensity, targetRoarIntensity, 7, dt);
    rig.spiritGroup.position.x = damp(rig.spiritGroup.position.x, spiritTargetX, 7, dt);
    rig.spiritGroup.position.y = damp(rig.spiritGroup.position.y, spiritTargetY + Math.sin(t * 1.75) * 0.12, 7, dt);
    rig.spiritGroup.position.z = damp(rig.spiritGroup.position.z, spiritTargetZ, 7, dt);
    const curScale = damp(rig.spiritGroup.scale.x, spiritTargetScale, 6, dt);
    rig.spiritGroup.scale.setScalar(curScale);
    rig.spiritLion.jawGroup.rotation.x = damp(rig.spiritLion.jawGroup.rotation.x, spiritJawOpen, 10, dt);
    rig.spiritLion.update(t, dt, roarIntensity, isAwakened);

    // Mandala floor ring
    mandala.position.set(rig.root.position.x, 0.03, rig.root.position.z);
    mandala.rotation.z += dt * (isAwakened ? 0.55 : 0.12);
    mandalaMat.opacity = damp(mandalaMat.opacity, isAwakened ? 0.78 : 0.0, 5, dt);

    // Gauntlet flames & hit flash
    const firePulse = 1 + Math.sin(t * 16) * 0.18 + (isAwakened ? 0.55 : 0);
    rig.leftArm.fistLight.intensity = 1.05 * firePulse;
    rig.rightArm.fistLight.intensity = 1.05 * firePulse;
    rig.chestLight.intensity = (isAwakened ? 0.95 : 0.5) + Math.sin(t * 6) * 0.1;
    rig.goldGlowMat.emissiveIntensity = isAwakened ? 2.1 : 1.45;
    rig.faceDecalMat.emissiveIntensity = (isAwakened ? 1.8 : 1.35) + Math.sin(t * 4.5) * 0.1;

    flameTimer += dt;
    if (flameTimer >= 0.055) {
      flameTimer = 0;
      [rig.leftArm.flameAnchor, rig.rightArm.flameAnchor].forEach((anchor) => {
        anchor.getWorldPosition(_tmpWorld);
        spawnFlamePuff(
          _tmpWorld.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.25)),
          [(Math.random() - 0.5) * 0.5, 1.1 + Math.random() * 0.9, (Math.random() - 0.5) * 0.5],
          (isAwakened ? 0.65 : 0.45) * scale,
          0.32 + Math.random() * 0.14,
          Math.random() > 0.35 ? 0xffb32c : 0xffdf7a
        );
      });
    }

    for (let i = flameSprites.length - 1; i >= 0; i--) {
      const f = flameSprites[i];
      f.life += dt;
      if (f.life >= f.maxLife) {
        scene.remove(f.sprite);
        (f.sprite.material as THREE.SpriteMaterial).dispose();
        flameSprites.splice(i, 1);
        continue;
      }
      const p = f.life / f.maxLife;
      f.sprite.position.x += f.vx * dt;
      f.sprite.position.y += f.vy * dt;
      f.sprite.position.z += f.vz * dt;
      const sc = f.baseScale * (1 - p * 0.52);
      f.sprite.scale.set(sc, sc * 1.35, 1);
      (f.sprite.material as THREE.SpriteMaterial).opacity = (1 - p) * 0.68;
    }

    for (let i = tempVFX.length - 1; i >= 0; i--) {
      const v = tempVFX[i];
      v.life += dt;
      if (v.life >= v.maxLife) {
        scene.remove(v.mesh);
        if (v.mesh.geometry && v.mesh.geometry !== debrisGeo) v.mesh.geometry.dispose();
        if (v.mesh.material && v.mesh.material !== debrisMat) (v.mesh.material as THREE.Material).dispose();
        tempVFX.splice(i, 1);
        continue;
      }
      const p = v.life / v.maxLife;
      v.vy -= v.gravity * dt;
      v.mesh.position.x += v.vx * dt;
      v.mesh.position.y += v.vy * dt;
      v.mesh.position.z += v.vz * dt;
      if (v.gravity > 0 && v.mesh.position.y < 0.14) {
        v.mesh.position.y = 0.14;
        v.vy *= -0.45;
        v.vx *= 0.7;
        v.vz *= 0.7;
      }
      v.mesh.rotation.x += v.rotX * dt;
      v.mesh.rotation.y += v.rotY * dt;
      v.mesh.rotation.z += v.rotZ * dt;
      const sc = lerp(v.scaleStart, v.scaleEnd, 1 - Math.pow(1 - p, 3));
      v.mesh.scale.setScalar(sc);
      if (v.mesh.material && v.mesh.material !== debrisMat) {
        (v.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * v.fadeOpacity;
      }
    }

    if (hitFlash > 0) {
      wasFlashing = true;
      const f = Math.min(1, hitFlash / 0.14);
      rig.flashableMats.forEach((m) => {
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = 0.88 * f;
      });
    } else {
      restoreFlash();
    }

    return {
      bloomCapFactor: move === 'ultimate' ? 0.82 : isAwakened ? 0.9 : 1.0,
      novaBoost: move === 'ultimate' ? 0.28 : isAwakened ? 0.12 : 0
    };
  };

  const dispose = () => {
    scene.remove(rig.root);
    scene.remove(mandala);
    flameSprites.forEach((f) => {
      scene.remove(f.sprite);
      (f.sprite.material as THREE.SpriteMaterial).dispose();
    });
    flameSprites.length = 0;
    tempVFX.forEach((v) => {
      scene.remove(v.mesh);
      if (v.mesh.geometry && v.mesh.geometry !== debrisGeo) v.mesh.geometry.dispose();
      if (v.mesh.material && v.mesh.material !== debrisMat) (v.mesh.material as THREE.Material).dispose();
    });
    tempVFX.length = 0;
    mandala.geometry.dispose();
    mandalaMat.dispose();
    debrisGeo.dispose();
    debrisMat.dispose();
    tex.disposeAll();
  };

  return {
    root: rig.root,
    getState: () => move,
    isAwakened: () => awakenedTimer > 0,
    isBusy: () => move !== 'idle',
    triggerAction,
    setPosition,
    flashHit,
    setDefeated,
    update,
    dispose
  };
}
