import React, { useState, useEffect, useRef, useCallback } from 'react';

// ============================================================================
// DYNAMIC THREE.JS LOADER (r128 CDN, SAFE FOR ANY PREVIEW ENVIRONMENT)
// ============================================================================
const THREE_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';

function loadThree(): Promise<any> {
  return new Promise((resolve, reject) => {
    const win = window as any;
    if (win.THREE) {
      resolve(win.THREE);
      return;
    }
    const existing = document.querySelector(`script[src="${THREE_CDN}"]`) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener('load', () => resolve(win.THREE));
      existing.addEventListener('error', () => reject(new Error('Failed to load Three.js')));
      return;
    }
    const script = document.createElement('script');
    script.src = THREE_CDN;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onload = () => {
      if (win.THREE) resolve(win.THREE);
      else reject(new Error('Three.js loaded without global namespace'));
    };
    script.onerror = () => reject(new Error('Could not reach Three.js CDN'));
    document.head.appendChild(script);
  });
}

// ============================================================================
// PROCEDURAL WEB AUDIO ENGINE (NO EXTERNAL AUDIO FILES REQUIRED)
// ============================================================================
class SolarLionAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  public muted = false;

  public unlock() {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.buildNoiseBuffer();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      // Ignore audio restrictions silently
    }
  }

  private buildNoiseBuffer() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 2.0;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  public playSwipe(pitch = 1.0) {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650 * pitch, now);
    filter.frequency.exponentialRampToValueAtTime(180 * pitch, now + 0.18);
    filter.Q.value = 1.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.24);
  }

  public playImpact(heavy = false) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 115 : 160, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 28 : 42, now + (heavy ? 0.48 : 0.18));

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.42 : 0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.55 : 0.2));

    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + (heavy ? 0.58 : 0.22));

    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(heavy ? 1600 : 2400, now);
      lp.frequency.exponentialRampToValueAtTime(220, now + (heavy ? 0.45 : 0.12));

      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(heavy ? 0.28 : 0.14, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.48 : 0.14));

      n.connect(lp).connect(ng).connect(this.ctx.destination);
      n.start(now);
      n.stop(now + (heavy ? 0.5 : 0.16));
    }
  }

  public playLionRoar(intensity = 1.0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const dur = 1.15 * intensity;

    const freqs = [96, 144];
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 1.15, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + dur * 0.85);
      osc.frequency.exponentialRampToValueAtTime(f * 0.52, now + dur);

      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = idx === 0 ? 32 : 41;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 9 * intensity;
      lfo.connect(lfoGain).connect(osc.frequency);

      const formant = this.ctx.createBiquadFilter();
      formant.type = 'bandpass';
      formant.frequency.setValueAtTime(idx === 0 ? 480 : 920, now);
      formant.frequency.exponentialRampToValueAtTime(idx === 0 ? 220 : 410, now + dur);
      formant.Q.value = 2.4;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime((idx === 0 ? 0.18 : 0.1) * intensity, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(formant).connect(gain).connect(this.ctx.destination);
      lfo.start(now);
      osc.start(now);
      lfo.stop(now + dur + 0.05);
      osc.stop(now + dur + 0.05);
    });

    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1100, now);
      bp.frequency.exponentialRampToValueAtTime(280, now + dur);
      bp.Q.value = 0.9;

      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.24 * intensity, now + 0.1);
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur);

      n.connect(bp).connect(ng).connect(this.ctx.destination);
      n.start(now);
      n.stop(now + dur + 0.05);
    }
  }

  public playAwakenChord() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const chord = [110, 164.81, 220, 329.63, 440];
    chord.forEach((freq, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      osc.type = i < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq * 0.98, now);
      osc.frequency.exponentialRampToValueAtTime(freq, now + 0.3);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, now);
      lp.frequency.exponentialRampToValueAtTime(2600, now + 0.45);
      lp.frequency.exponentialRampToValueAtTime(650, now + 2.2);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.065, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.3);

      osc.connect(lp).connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 2.4);
    });
    this.playLionRoar(1.3);
  }

  public dispose() {
    try {
      if (this.ctx) {
        this.ctx.close().catch(() => {});
        this.ctx = null;
      }
    } catch {
      // Ignore cleanup errors
    }
  }
}

// ============================================================================
// UTILITY MATH & CUSTOM SCULPTED GEOMETRY BUILDERS
// ============================================================================
const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const damp = (a: number, b: number, lambda: number, dt: number) =>
  lerp(a, b, 1 - Math.exp(-lambda * dt));

/** Creates a crisp rounded beveled box with exact outer dimensions (w, h, d). */
function createBeveledBox(THREE: any, w: number, h: number, d: number, r = 0.04, bevelSeg = 3) {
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
    curveSegments: bevelSeg + 2,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

/** Creates a curved crescent slash geometry used for melee claw arcs & barrages. */
function createCrescentSlashGeo(THREE: any, outerR: number, innerR: number, arcRad: number, segs = 28) {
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

/**
 * Builds an organic curved, tapered, faceted-ridge fur tuft blade for the lion-mane mantle.
 * Origin at root (0,0,0), grows outward along +Y with arch curving forward/downward (+Z).
 */
function createFurBladeGeo(
  THREE: any,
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
  // 5 cross-section verts per segment: left edge, front ridge, right edge, back ridge, repeat closed seam?
  // Using 4 distinct diamond verts duplicated for crisp stylized ridge shading gives rich sculpted fur facets.
  const stride = 5; // left, topRidge, right, backMid, leftClose
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    // Slight flare near root, smooth taper to sharp swept fur tip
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
      [xTwist - hw, y, zCurve - hd * 0.15, 1.0],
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

/** Builds a smooth curved, tapered hair lock (low-profile swept ribbon with rounded ridge). */
function createHairLockGeo(THREE: any, width: number, length: number, archH: number, sideCurve = 0) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, -length * 0.52),
    new THREE.Vector3(sideCurve * 0.25, archH * 0.65, -length * 0.18),
    new THREE.Vector3(sideCurve * 0.75, archH, length * 0.22),
    new THREE.Vector3(sideCurve, archH * 0.55, length * 0.54),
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
    const ry = rx * 0.44; // Low-profile flat rounded barber-cut lock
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

/** Builds a smooth tapered canine fang curving gently along a feline arc. */
function createCurvedFangGeo(THREE: any, baseR: number, length: number, curveZ: number, curveX = 0) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(curveX * 0.4, -length * 0.5, curveZ * 0.65),
    new THREE.Vector3(curveX, -length, curveZ * 0.25),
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

/**
 * Builds an undulating, swept-back, tapered plasma mane ribbon along a CatmullRomCurve3.
 * Used in 3 overlapping staggered shells for the roaring spectral lion spirit.
 */
function createManeRibbonGeo(
  THREE: any,
  pts: Array<[number, number, number]>,
  baseWidth: number,
  phaseSeed: number,
  segs = 14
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
    let side = new THREE.Vector3().crossVectors(tangent, upVec);
    if (side.lengthSq() < 0.001) side.set(1, 0, 0);
    side.normalize();
    // Slight wavy curl so ribbons read as layered fur locks rather than stiff fins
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

/** Builds a sculpted trapezoidal rounded feline snout/muzzle bridge extending along +Z. */
function createLionSnoutGeo(THREE: any) {
  const sections = [
    // [z, yCenter, halfW, halfHTop, halfHBot]
    { z: 0.18, y: 0.13, w: 0.36, ht: 0.24, hb: 0.12 },
    { z: 0.42, y: 0.11, w: 0.31, ht: 0.20, hb: 0.11 },
    { z: 0.68, y: 0.08, w: 0.25, ht: 0.16, hb: 0.10 },
    { z: 0.90, y: 0.05, w: 0.21, ht: 0.13, hb: 0.09 },
    { z: 1.04, y: 0.04, w: 0.16, ht: 0.10, hb: 0.07 },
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
      // Slight sculpted central nasal ridge flatness across top bridge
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
// PROCEDURAL CANVAS TEXTURE FACTORY (ZERO EXTERNAL IMAGE ASSETS)
// ============================================================================
function createTextures(THREE: any) {
  const disposeList: any[] = [];
  const register = (canvas: HTMLCanvasElement, isColor = true) => {
    const tex = new THREE.CanvasTexture(canvas);
    if (isColor) tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    disposeList.push(tex);
    return tex;
  };

  // --------------------------------------------------------------------------
  // 1. ATHRAV FRONT FACE DECAL (1024x512 — 1:1 ASPECT ON FRONT ARC PATCH!)
  //    + MATCHED EMISSIVE MAP (STRICTLY ONLY THE GLOWING AMBER-GOLD EYES!)
  // --------------------------------------------------------------------------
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

  // Subtle dimensional brow-ridge shadow & warm cheek/jaw contour shading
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

  // Soft lateral cheek/jaw contour shading so the cylinder feels sculpted
  for (const cx of [140, 884]) {
    const cg = fctx.createRadialGradient(cx, 265, 25, cx, 265, 195);
    cg.addColorStop(0, 'rgba(84,46,24,0.28)');
    cg.addColorStop(1, 'rgba(84,46,24,0)');
    fctx.fillStyle = cg;
    fctx.fillRect(0, 60, 1024, 452);
  }

  // Subtle 2D sculpted nose bridge shading & delicate nostrils (NO 3D nose!)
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

  // Nose base underside shadow & tiny dark nostrils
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

  // Gentle vertical nose bridge warmth (NO harsh specular line!)
  fctx.fillStyle = 'rgba(255,228,198,0.16)';
  fctx.beginPath();
  fctx.moveTo(504, 206);
  fctx.lineTo(520, 206);
  fctx.lineTo(524, 282);
  fctx.lineTo(500, 282);
  fctx.closePath();
  fctx.fill();

  // Full, symmetrical, neatly trimmed dark BEARD & SIDEBURNS connecting to fade
  fctx.save();
  fctx.beginPath();
  // Top left edge curving seamlessly from sideburn edge down along cheekbone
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

  // Solid base beard tone blended smoothly at upper rim
  const beardGrad = fctx.createLinearGradient(0, 240, 0, 488);
  beardGrad.addColorStop(0.0, 'rgba(20,21,24,0.08)');
  beardGrad.addColorStop(0.28, 'rgba(20,21,24,0.62)');
  beardGrad.addColorStop(0.55, 'rgba(20,21,24,0.86)');
  beardGrad.addColorStop(1.0, 'rgba(15,16,19,0.96)');
  fctx.fillStyle = beardGrad;
  fctx.fillRect(0, 60, 1024, 452);

  // Denser sideburn fade connecting upward cleanly at far left/right sides
  for (const sx of [0, 882]) {
    const sbGrad = fctx.createLinearGradient(0, 60, 0, 310);
    sbGrad.addColorStop(0, 'rgba(20,21,24,0.20)');
    sbGrad.addColorStop(0.45, 'rgba(20,21,24,0.68)');
    sbGrad.addColorStop(1, 'rgba(20,21,24,0.90)');
    fctx.fillStyle = sbGrad;
    fctx.fillRect(sx, 60, 142, 260);
  }

  // Dense fine stippled beard hair grain texture for realism (matching image_4ad0b8.jpg)
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 1024;
    const y = 120 + Math.random() * 392;
    const distEdge = Math.abs(x - 512);
    if (distEdge < 340 && y < 318) continue;
    const shade = Math.random();
    fctx.fillStyle =
      shade < 0.65
        ? 'rgba(12,13,15,0.68)'
        : shade < 0.88
          ? 'rgba(42,36,32,0.44)'
          : 'rgba(72,58,48,0.22)';
    const w = 1.4 + Math.random() * 1.4;
    const h = 4 + Math.random() * 5.5;
    fctx.fillRect(x, y, w, h);
  }
  fctx.restore();

  // Soft cheek/beard rim stipple feather right above the clipped beard line
  for (let i = 0; i < 2400; i++) {
    const t = Math.random();
    const x = 148 + t * 728;
    const distC = Math.abs(x - 512) / 364;
    const baseY = 368 - distC * distC * 110;
    if (Math.abs(x - 512) < 92) continue;
    const y = baseY - Math.random() * 28;
    fctx.fillStyle = `rgba(20,21,24,${(0.18 + Math.random() * 0.42).toFixed(2)})`;
    fctx.fillRect(x, y, 1.4, 3.2);
  }

  // Crisp neatly sculpted Mustache connecting cleanly down into beard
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

  // Fine mustache hair strokes for crisp closeup detail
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

  // Subtle soul patch beneath stern bottom lip
  fctx.fillStyle = '#141518';
  fctx.beginPath();
  fctx.moveTo(496, 384);
  fctx.lineTo(528, 384);
  fctx.lineTo(520, 428);
  fctx.lineTo(504, 428);
  fctx.closePath();
  fctx.fill();

  // Stern, serious, CLOSED superhero mouth (NO SMILE, zero teeth!)
  fctx.fillStyle = 'rgba(138,84,62,0.72)';
  fctx.beginPath();
  fctx.moveTo(458, 364);
  fctx.quadraticCurveTo(512, 353, 566, 364);
  fctx.quadraticCurveTo(512, 376, 458, 364);
  fctx.fill();

  // Tight dark closed mouth line with faint stern downward tension curve
  fctx.strokeStyle = '#2d150f';
  fctx.lineWidth = 4.6;
  fctx.lineCap = 'round';
  fctx.beginPath();
  fctx.moveTo(454, 366);
  fctx.quadraticCurveTo(512, 352, 570, 366);
  fctx.stroke();

  // Muted brown lower-lip shadow crease underneath
  fctx.strokeStyle = 'rgba(66,34,22,0.62)';
  fctx.lineWidth = 3.2;
  fctx.beginPath();
  fctx.moveTo(486, 379);
  fctx.quadraticCurveTo(512, 384, 538, 379);
  fctx.stroke();

  // Vertical fierce brow furrow crease lines right between the eyebrows
  fctx.strokeStyle = 'rgba(72,36,18,0.58)';
  fctx.lineWidth = 3.2;
  fctx.lineCap = 'round';
  fctx.beginPath();
  fctx.moveTo(498, 152);
  fctx.quadraticCurveTo(494, 174, 498, 192);
  fctx.moveTo(526, 152);
  fctx.quadraticCurveTo(530, 174, 526, 192);
  fctx.stroke();

  // Draw sharp ALMOND glowing AMBER-GOLD eyes & thick angled jet-black EYEBROWS
  const drawFierceEye = (cx: number, flip: number) => {
    const cy = 212;

    // 1. Thick jet-black stylized eyebrow angled sharply inward & downward
    fctx.fillStyle = '#111113';
    fctx.beginPath();
    fctx.moveTo(cx + 58 * flip, 172); // Inner fierce low corner
    fctx.quadraticCurveTo(cx + 4 * flip, 148, cx - 64 * flip, 166); // Strong upper arch
    fctx.lineTo(cx - 72 * flip, 184); // Outer tapered tail
    fctx.quadraticCurveTo(cx - 8 * flip, 168, cx + 52 * flip, 192); // Lower sharp brow ridge
    fctx.closePath();
    fctx.fill();

    // Subtle skin crease right above eye lid
    fctx.strokeStyle = 'rgba(62,30,14,0.52)';
    fctx.lineWidth = 2.6;
    fctx.beginPath();
    fctx.moveTo(cx - 50 * flip, 196);
    fctx.quadraticCurveTo(cx + 2 * flip, 180, cx + 46 * flip, 200);
    fctx.stroke();

    // 2. Almond eye silhouette clip helper
    const traceEye = (ctx2d: CanvasRenderingContext2D, pad = 0) => {
      ctx2d.beginPath();
      ctx2d.moveTo(cx - (48 + pad) * flip, cy - 2);
      ctx2d.quadraticCurveTo(cx - 4 * flip, cy - (28 + pad), cx + (46 + pad) * flip, cy + 5);
      ctx2d.quadraticCurveTo(cx + 2 * flip, cy + (26 + pad), cx - (48 + pad) * flip, cy + 2);
      ctx2d.closePath();
    };

    // Bold dark black upper/lower lash & eyelid outline frame (NO hollow gray circles!)
    fctx.fillStyle = '#120d0a';
    traceEye(fctx, 6.5);
    fctx.fill();

    // Rich glowing amber-gold fill inside almond outline
    fctx.save();
    traceEye(fctx, 0);
    fctx.clip();

    // Outer deep orange-amber sclera rim -> bright gold -> tiny piercing white-gold pupil core
    const irisGrad = fctx.createRadialGradient(cx + 2 * flip, cy + 1, 2, cx + 2 * flip, cy + 1, 46);
    irisGrad.addColorStop(0.0, '#fffbe0');
    irisGrad.addColorStop(0.18, '#ffe985');
    irisGrad.addColorStop(0.42, '#ffd84d');
    irisGrad.addColorStop(0.75, '#f28c08');
    irisGrad.addColorStop(1.0, '#b54a00');
    fctx.fillStyle = irisGrad;
    fctx.fillRect(cx - 60, cy - 36, 120, 72);

    // Distinct glowing golden iris ring for crisp character gaze
    fctx.strokeStyle = 'rgba(180,76,0,0.65)';
    fctx.lineWidth = 3;
    fctx.beginPath();
    fctx.arc(cx + 2 * flip, cy + 1, 18, 0, Math.PI * 2);
    fctx.stroke();

    // Piercing bright hot-white center gleam
    fctx.fillStyle = '#fffbe0';
    fctx.beginPath();
    fctx.ellipse(cx + 2 * flip, cy + 1, 9.5, 9.5, 0, 0, Math.PI * 2);
    fctx.fill();
    fctx.restore();

    // Thick sharp upper lash line over the eye for intensity
    fctx.strokeStyle = '#0c0b0d';
    fctx.lineWidth = 7.5;
    fctx.lineCap = 'round';
    fctx.beginPath();
    fctx.moveTo(cx - 52 * flip, cy - 2);
    fctx.quadraticCurveTo(cx - 4 * flip, cy - 30, cx + 49 * flip, cy + 5);
    fctx.stroke();

    // 3. STRICT EMISSIVE MAP (ONLY the glowing almond irises emit light!)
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

  // Left eye (viewer's left) flips +1 pointing inner corner right; right eye flips -1
  drawFierceEye(414, 1);
  drawFierceEye(610, -1);

  const faceDecalTex = register(faceCanvas, true);
  const faceEmissiveTex = register(eyeEmissiveCanvas, true);

  // --------------------------------------------------------------------------
  // 2. JET-BLACK MID-FADE HAIR TEXTURE (1024x512 wrapped 360°, u=0.5 FRONT)
  // --------------------------------------------------------------------------
  const hairCanvas = document.createElement('canvas');
  hairCanvas.width = 1024;
  hairCanvas.height = 512;
  const hctx = hairCanvas.getContext('2d')!;
  hctx.clearRect(0, 0, 1024, 512);

  // Upper solid charcoal-black scalp coverage (covers top dome, hairline & temples)
  hctx.fillStyle = '#141518';
  hctx.fillRect(0, 0, 1024, 118);

  // Front crisp rectangular hairline corners (x=378..646 stays clear below y=118!)
  hctx.fillRect(0, 114, 378, 92);
  hctx.fillRect(646, 114, 378, 92);

  // Back of skull solid charcoal-black coverage down to nape (x=0..228 and x=796..1024)
  hctx.fillRect(0, 200, 228, 225);
  hctx.fillRect(796, 200, 228, 225);

  // Soft mid-fade gradient down sides into transparent skin (meets sideburns seamlessly)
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
  // Nape gentle fade at bottom back
  drawSideFade(0, 228, 418, 496);
  drawSideFade(796, 228, 418, 496);

  // Diagonal temple taper corners curving sharply down forehead flanks
  for (const [cx, dir] of [[378, -1], [646, 1]]) {
    hctx.fillStyle = '#141518';
    hctx.beginPath();
    hctx.moveTo(cx, 112);
    hctx.lineTo(cx + dir * 24, 112);
    hctx.lineTo(cx + dir * 24, 215);
    hctx.quadraticCurveTo(cx + dir * 4, 165, cx, 112);
    hctx.fill();
  }

  // Fine barber-fade hair grain & top dark satin texture lines
  for (let i = 0; i < 4800; i++) {
    const x = Math.random() * 1024;
    const y = Math.random() * 440;
    if (x > 380 && x < 644 && y > 116) continue;
    const isDark = Math.random() > 0.35;
    hctx.fillStyle = isDark ? 'rgba(10,11,13,0.45)' : 'rgba(54,56,64,0.22)';
    hctx.fillRect(x, y, 1.5, 4.5);
  }
  const hairFadeTex = register(hairCanvas, true);

  // Subtle hair strand bump map for matte-satin top volume locks
  const hairBumpCanvas = document.createElement('canvas');
  hairBumpCanvas.width = 256;
  hairBumpCanvas.height = 256;
  const hbctx = hairBumpCanvas.getContext('2d')!;
  hbctx.fillStyle = '#707070';
  hbctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 480; i++) {
    const x = Math.random() * 256;
    hbctx.strokeStyle = Math.random() > 0.5 ? 'rgba(215,215,215,0.45)' : 'rgba(30,30,30,0.45)';
    hbctx.lineWidth = 1.2 + Math.random() * 1.8;
    hbctx.beginPath();
    hbctx.moveTo(x, 0);
    hbctx.bezierCurveTo(x + (Math.random() - 0.5) * 14, 90, x + (Math.random() - 0.5) * 14, 170, x, 256);
    hbctx.stroke();
  }
  const hairBumpTex = register(hairBumpCanvas, false);

  // --------------------------------------------------------------------------
  // 3. LION MANE SHOULDER MANTLE FUR TEXTURE & BUMP MAP
  // --------------------------------------------------------------------------
  const furCanvas = document.createElement('canvas');
  furCanvas.width = 512;
  furCanvas.height = 512;
  const uctx = furCanvas.getContext('2d')!;
  // Rich deep espresso root -> burnt bronze/amber mid -> sunlit golden tips
  const fg = uctx.createLinearGradient(0, 512, 0, 0); // v=0 root bottom, v=1 tip top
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

  for (let i = 0; i < 950; i++) {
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

  // --------------------------------------------------------------------------
  // 4. CRISP 512x512 ROARING GOLDEN LION RELIEF MEDALLION (CHEST & BELT!)
  // --------------------------------------------------------------------------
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

  // Base bronze circle background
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
    const tone = bright > 0.5 ? '#f0be4a' : '#c9912a';
    drawOn(mactx, tone, '#3a2104');
    drawOn(mbctx, bright > 0.5 ? '#d0d0d0' : '#969696', '#202020');
    drawOn(malctx, '#ffffff');
  };

  // Outer scalloped radiating mane ring (22 sweeping locks)
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const isBottom = Math.cos(a) < -0.5;
    drawMedallionLock(a, 118, isBottom ? 248 : 232, 29, i % 2);
  }
  // Inner crisp framing mane ring (16 overlapping highlights)
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.18;
    drawMedallionLock(a, 102, 186, 26, (i + 1) % 2);
  }
  // Fill central skull base
  for (const [ctx2d, col] of [
    [mactx, '#d9a132'],
    [mbctx, '#b8b8b8'],
    [malctx, '#ffffff'],
  ] as Array<[CanvasRenderingContext2D, string]>) {
    ctx2d.fillStyle = col;
    ctx2d.beginPath();
    ctx2d.ellipse(256, 244, 116, 128, 0, 0, Math.PI * 2);
    ctx2d.fill();
  }

  // Deep antique bronze brow & cheek hollows for unmistakable relief contrast
  const drawLionFeature = (
    pathFn: (c: CanvasRenderingContext2D) => void,
    alb: string,
    bmp: string
  ) => {
    pathFn(mactx);
    mactx.fillStyle = alb;
    mactx.fill();
    pathFn(mbctx);
    mbctx.fillStyle = bmp;
    mbctx.fill();
  };

  // Dark shadowed forehead creases
  drawLionFeature((c) => {
    c.beginPath();
    c.moveTo(222, 142); c.lineTo(256, 188); c.lineTo(290, 142);
    c.lineTo(276, 134); c.lineTo(256, 162); c.lineTo(236, 134); c.closePath();
  }, '#4b2a05', '#2a2a2a');

  // Raised golden fierce V-brows
  for (const s of [-1, 1]) {
    drawLionFeature((c) => {
      c.beginPath();
      c.moveTo(256 + s * 16, 198);
      c.quadraticCurveTo(256 + s * 58, 164, 256 + s * 98, 178);
      c.lineTo(256 + s * 92, 198);
      c.quadraticCurveTo(256 + s * 56, 188, 256 + s * 22, 214);
      c.closePath();
    }, '#f7cb5e', '#f2f2f2');

    // Deep eye orbital hollow
    drawLionFeature((c) => {
      c.beginPath();
      c.ellipse(256 + s * 48, 214, 22, 13, s * 0.25, 0, Math.PI * 2);
    }, '#2c1402', '#121212');

    // Glowing pin-dot amber eyes on chest lion!
    mactx.fillStyle = '#ffdf6b';
    mactx.beginPath();
    mactx.ellipse(256 + s * 46, 214, 8.5, 6, s * 0.22, 0, Math.PI * 2);
    mactx.fill();

    mectx.fillStyle = '#ffbb30';
    mectx.beginPath();
    mectx.ellipse(256 + s * 46, 214, 9.5, 6.5, s * 0.22, 0, Math.PI * 2);
    mectx.fill();

    // Raised sculpted cheekbone flare
    drawLionFeature((c) => {
      c.beginPath();
      c.ellipse(256 + s * 68, 260, 26, 18, s * -0.45, 0, Math.PI * 2);
    }, '#e8b444', '#d8d8d8');

    // Raised snarling whisker pads flanking nose
    drawLionFeature((c) => {
      c.beginPath();
      c.ellipse(256 + s * 30, 276, 26, 20, s * -0.18, 0, Math.PI * 2);
    }, '#f7cb5e', '#f5f5f5');
  }

  // Broad raised golden nose bridge
  drawLionFeature((c) => {
    c.beginPath();
    c.moveTo(234, 198); c.lineTo(278, 198); c.lineTo(286, 258); c.lineTo(226, 258); c.closePath();
  }, '#ffd972', '#ffffff');

  // Crisp dark bronze lion nose triangle pad
  drawLionFeature((c) => {
    c.beginPath();
    c.moveTo(228, 246); c.lineTo(284, 246); c.quadraticCurveTo(256, 286, 228, 246); c.closePath();
  }, '#3a2104', '#383838');

  // Deep roaring open mouth cavity darkened with antique bronze (#1c0c02)
  drawLionFeature((c) => {
    c.beginPath();
    c.moveTo(206, 294);
    c.quadraticCurveTo(256, 286, 306, 294);
    c.lineTo(298, 368);
    c.quadraticCurveTo(256, 386, 214, 368);
    c.closePath();
  }, '#1b0b02', '#040404');

  // Raised golden lower chin & jaw rim beneath mouth
  drawLionFeature((c) => {
    c.beginPath();
    c.moveTo(206, 368);
    c.quadraticCurveTo(256, 396, 306, 368);
    c.lineTo(296, 396);
    c.quadraticCurveTo(256, 422, 216, 396);
    c.closePath();
  }, '#f0be4a', '#eaeaea');

  // Crisp raised sharp white-gold canine fangs & incisors
  for (const s of [-1, 1]) {
    // Upper fang
    drawLionFeature((c) => {
      c.beginPath();
      c.moveTo(256 + s * 28, 290);
      c.lineTo(256 + s * 43, 292);
      c.lineTo(256 + s * 33, 336);
      c.closePath();
    }, '#fff2bd', '#ffffff');
    // Lower fang
    drawLionFeature((c) => {
      c.beginPath();
      c.moveTo(256 + s * 25, 370);
      c.lineTo(256 + s * 38, 368);
      c.lineTo(256 + s * 30, 338);
      c.closePath();
    }, '#ffe99d', '#ffffff');
  }
  for (let i = -2; i <= 2; i++) {
    drawLionFeature((c) => {
      c.beginPath();
      c.moveTo(256 + i * 10 - 3, 290);
      c.lineTo(256 + i * 10 + 3, 290);
      c.lineTo(256 + i * 10, 308);
      c.closePath();
    }, '#ffe8a4', '#efefef');
  }

  const lionMedAlbedo = register(medAlbedoCanvas, true);
  const lionMedBump = register(medBumpCanvas, false);
  const lionMedAlpha = register(medAlphaCanvas, false);
  const lionMedEmissive = register(medEmissiveCanvas, true);

  // --------------------------------------------------------------------------
  // 5. SPIRIT LION FACE FUR-LINE CONTOUR OVERLAY (512x512 for GLSL detail!)
  // --------------------------------------------------------------------------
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

  // --------------------------------------------------------------------------
  // 6. EXISTING ARMOR, CAPE, FLAME, SPARK, CRACK & MANDALA TEXTURES (PRESERVED)
  // --------------------------------------------------------------------------
  const bronzeCanvas = document.createElement('canvas');
  bronzeCanvas.width = 512;
  bronzeCanvas.height = 512;
  const bctx = bronzeCanvas.getContext('2d')!;
  bctx.fillStyle = '#332922';
  bctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const w = 8 + Math.random() * 34;
    bctx.fillStyle = Math.random() > 0.5 ? 'rgba(92,74,56,0.12)' : 'rgba(18,14,11,0.16)';
    bctx.fillRect(x, y, w, 1 + Math.random() * 2);
  }
  const bronzeTex = register(bronzeCanvas, true);
  bronzeTex.wrapS = bronzeTex.wrapT = THREE.RepeatWrapping;

  const bronzeBumpCanvas = document.createElement('canvas');
  bronzeBumpCanvas.width = 256;
  bronzeBumpCanvas.height = 256;
  const bbctx = bronzeBumpCanvas.getContext('2d')!;
  bbctx.fillStyle = '#808080';
  bbctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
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
  for (let i = 0; i < 800; i++) {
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
  const teeth = [
    [0, 485], [18, 435], [32, 504], [52, 428], [76, 492], [95, 444],
    [118, 508], [138, 438], [160, 498], [184, 422], [202, 488],
    [224, 442], [242, 496], [256, 455], [256, 390], [0, 390],
  ];
  teeth.forEach(([tx, ty]) => cactx.lineTo(tx, ty));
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
    const segs = 5;
    const pts: Array<[number, number]> = [[x, y]];
    for (let i = 1; i <= segs; i++) {
      a += (Math.random() - 0.5) * 0.65;
      x += Math.cos(a) * (len / segs);
      y += Math.sin(a) * (len / segs);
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
      const mid = pts[Math.floor(pts.length * 0.55)];
      drawBolt(mid[0], mid[1], a + (Math.random() > 0.5 ? 0.65 : -0.65), len * 0.55, width * 0.58, depth - 1);
    }
    const end = pts[pts.length - 1];
    drawBolt(end[0], end[1], a + (Math.random() - 0.5) * 0.45, len * 0.68, width * 0.65, depth - 1);
  };
  for (let i = 0; i < 11; i++) {
    const baseAngle = (i / 11) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
    drawBolt(256 + Math.cos(baseAngle) * 14, 256 + Math.sin(baseAngle) * 14, baseAngle, 96 + Math.random() * 50, 6.2, 3);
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
      mctx.moveTo(192, -12);
      mctx.lineTo(222, 0);
      mctx.lineTo(192, 12);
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

  // --------------------------------------------------------------------------
  // 7. HIGH-RES PBR ARENA FLOOR, STONE PILLAR & ATMOSPHERIC MIST TEXTURES
  // --------------------------------------------------------------------------
  const floorAlbCanvas = document.createElement('canvas');
  floorAlbCanvas.width = 512;
  floorAlbCanvas.height = 512;
  const fac = floorAlbCanvas.getContext('2d')!;
  fac.fillStyle = '#2d2d32';
  fac.fillRect(0, 0, 512, 512);

  const floorRoughCanvas = document.createElement('canvas');
  floorRoughCanvas.width = 512;
  floorRoughCanvas.height = 512;
  const frc = floorRoughCanvas.getContext('2d')!;
  frc.fillStyle = '#9a9a9a';
  frc.fillRect(0, 0, 512, 512);

  const floorBumpCanvas = document.createElement('canvas');
  floorBumpCanvas.width = 512;
  floorBumpCanvas.height = 512;
  const fbc = floorBumpCanvas.getContext('2d')!;
  fbc.fillStyle = '#808080';
  fbc.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 5;
    const bright = Math.random() > 0.5;
    fac.fillStyle = bright ? 'rgba(68,68,76,0.18)' : 'rgba(20,20,24,0.24)';
    fac.fillRect(x, y, r, r);
    frc.fillStyle = bright ? 'rgba(210,210,210,0.2)' : 'rgba(70,70,70,0.2)';
    frc.fillRect(x, y, r * 1.4, r * 1.4);
    fbc.fillStyle = bright ? 'rgba(185,185,185,0.22)' : 'rgba(55,55,55,0.22)';
    fbc.fillRect(x, y, r, r);
  }
  const floorAlbedoTex = register(floorAlbCanvas, true);
  const floorRoughTex = register(floorRoughCanvas, false);
  const floorBumpTex = register(floorBumpCanvas, false);
  [floorAlbedoTex, floorRoughTex, floorBumpTex].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 6);
  });

  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = 512;
  stoneCanvas.height = 512;
  const stc = stoneCanvas.getContext('2d')!;
  stc.fillStyle = '#232126';
  stc.fillRect(0, 0, 512, 512);
  const stoneBumpCanvas = document.createElement('canvas');
  stoneBumpCanvas.width = 512;
  stoneBumpCanvas.height = 512;
  const sbc = stoneBumpCanvas.getContext('2d')!;
  sbc.fillStyle = '#808080';
  sbc.fillRect(0, 0, 512, 512);

  // Subtle carved ashlar block seams + weathered basalt grain
  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    stc.fillStyle = 'rgba(10,9,12,0.55)';
    stc.fillRect(0, y, 512, 3);
    sbc.fillStyle = 'rgba(20,20,20,0.75)';
    sbc.fillRect(0, y, 512, 3);
    const offset = (row % 2) * 64;
    for (let x = offset; x < 512; x += 128) {
      stc.fillRect(x, y, 3, 64);
      sbc.fillRect(x, y, 3, 64);
    }
  }
  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const w = 2 + Math.random() * 14;
    const h = 1 + Math.random() * 4;
    const v = Math.random() > 0.5;
    stc.fillStyle = v ? 'rgba(68,62,56,0.12)' : 'rgba(12,11,14,0.18)';
    stc.fillRect(x, y, w, h);
    sbc.fillStyle = v ? 'rgba(205,205,205,0.16)' : 'rgba(42,42,42,0.18)';
    sbc.fillRect(x, y, w, h);
  }
  const stoneTex = register(stoneCanvas, true);
  const stoneBumpTex = register(stoneBumpCanvas, false);
  stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping;
  stoneBumpTex.wrapS = stoneBumpTex.wrapT = THREE.RepeatWrapping;

  const mistCanvas = document.createElement('canvas');
  mistCanvas.width = 256;
  mistCanvas.height = 256;
  const mic = mistCanvas.getContext('2d')!;
  const mig = mic.createRadialGradient(128, 128, 10, 128, 128, 120);
  mig.addColorStop(0.0, 'rgba(210,168,118,0.22)');
  mig.addColorStop(0.45, 'rgba(92,72,56,0.12)');
  mig.addColorStop(1.0, 'rgba(20,16,14,0.0)');
  mic.fillStyle = mig;
  mic.fillRect(0, 0, 256, 256);
  const mistTex = register(mistCanvas, true);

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
    floorAlbedoTex,
    floorRoughTex,
    floorBumpTex,
    stoneTex,
    stoneBumpTex,
    mistTex,
    disposeAll: () => disposeList.forEach((t) => t.dispose()),
  };
}

// ============================================================================
// SCULPTED CHEST & BELT ROARING LION RELIEF MEDALLION BUILDER
// ============================================================================
function buildLionMedallion(
  THREE: any,
  tex: any,
  bronzeMat: any,
  goldMat: any,
  opts: { radius: number; hasGlowingEyes?: boolean }
) {
  const { radius, hasGlowingEyes = false } = opts;
  const g = new THREE.Group();

  // Heavy recessed antique bronze backing disc so edges never feel paper-thin
  const backDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.92, radius * 0.98, radius * 0.24, 24),
    bronzeMat
  );
  backDisc.rotation.x = Math.PI / 2;
  backDisc.position.z = -radius * 0.08;
  backDisc.castShadow = true;
  g.add(backDisc);

  // Subtle gold beveled halo rim framing medallion
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.84, radius * 0.06, 8, 24),
    goldMat
  );
  rim.position.z = -radius * 0.01;
  g.add(rim);

  // High-contrast relief sculpted roaring lion medallion face (512x512 height/bump + albedo + alpha)
  const reliefGeo = new THREE.SphereGeometry(radius * 1.16, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.42);
  reliefGeo.rotateX(Math.PI / 2);
  reliefGeo.scale(1.0, 1.0, 0.34);

  // Planar front UV mapping guarantees crisp razor-sharp lion emblem proportions
  const pos = reliefGeo.attributes.position;
  const uv = reliefGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    uv.setXY(i, clamp(px / (radius * 2.15) + 0.5, 0, 1), clamp(py / (radius * 2.15) + 0.5, 0, 1));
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
    emissiveIntensity: hasGlowingEyes ? 1.85 : 0.0,
  });

  const reliefMesh = new THREE.Mesh(reliefGeo, reliefMat);
  reliefMesh.position.z = -radius * 0.16;
  reliefMesh.castShadow = true;
  g.add(reliefMesh);

  return { group: g, reliefMat };
}

// ============================================================================
// BUILD ANATOMICALLY RECOGNIZABLE ROARING GOLDEN SPECTRAL LION SPIRIT
// (MOLTEN-GOLD FRESNEL GLSL + 3-OCTAVE FBM PLASMA MANE — ZERO STARBURST!)
// ============================================================================
function buildSpiritLion(THREE: any, tex: any) {
  const spiritGroup = new THREE.Group();
  const uniforms = {
    uTime: { value: 0 },
    uRoarIntensity: { value: 0 },
    uAwakened: { value: 0 },
    uContourTex: { value: tex.spiritContourTex },
  };

  // Molten-gold / amber Fresnel plasma GLSL material for lion head anatomy
  // Strict anti-blowout palette: #7a2200 -> #e8941c -> #ffcf54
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
      uFresnelPower: { value: 2.15 },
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

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, uFresnelPower);

        // Directional top-front shading gives unmistakable 3D feline skull readability
        vec3 L = normalize(vec3(0.45, 0.85, 0.65));
        float diff = clamp(dot(N, L) * 0.5 + 0.5, 0.0, 1.0);

        float contour = texture2D(uContourTex, vUv).r;
        float plasma = noise(vUv * 5.0 + vec2(0.0, -uTime * 0.85));

        vec3 deepOrange = vec3(0.478, 0.133, 0.000);  // #7a2200 shadow edge
        vec3 moltenAmber = vec3(0.910, 0.580, 0.110); // #e8941c midtone body
        vec3 warmGold = vec3(1.000, 0.812, 0.329);    // #ffcf54 highlight

        float shade = clamp(diff * 0.65 + contour * 0.35 + plasma * 0.14 - 0.12, 0.0, 1.0);
        vec3 col = mix(deepOrange, moltenAmber, smoothstep(0.08, 0.62, shade));
        col = mix(col, warmGold, smoothstep(0.62, 0.98, shade) * 0.72 + fresnel * 0.68);
        col *= (1.0 + uRoarIntensity * 0.25 + uAwakened * 0.18);

        // Clamp brightness so lion anatomy NEVER washes out pure white
        col = min(col, vec3(1.0, 0.87, 0.44));

        // Gently dissolve far back neck edge seamlessly
        float neckFade = smoothstep(-1.45, -0.35, vLocalPos.z);
        float alpha = uAlpha * (0.68 + fresnel * 0.32) * mix(0.22, 1.0, neckFade);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  // Dark bronze-orange nose leather shader (distinct silhouette contrast!)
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
        vec3 baseCol = vec3(0.30, 0.09, 0.01);
        vec3 rimCol = vec3(0.84, 0.36, 0.06);
        gl_FragColor = vec4(mix(baseCol, rimCol, fresnel * 0.85), 0.94);
      }
    `,
  });

  // Deep dark translucent throat/mouth cavity (CRITICAL for instant roaring lion contrast!)
  const mouthCavityMat = new THREE.MeshBasicMaterial({
    color: 0x1d0600,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: true,
  });

  const tongueMat = new THREE.MeshBasicMaterial({
    color: 0x6f2205,
    transparent: true,
    opacity: 0.88,
  });

  // Piercing pale-gold glowing cores strictly ONLY for pupils/fangs/eye slits (#fff6bd)
  const eyeCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfff6bd,
    transparent: true,
    opacity: 0.98,
  });
  const eyeHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffa818,
    transparent: true,
    opacity: 0.85,
  });
  const fangMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {},
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        vec3 root = vec3(0.91, 0.58, 0.12);
        vec3 tip = vec3(1.0, 0.965, 0.741); // #fff6bd piercing tip
        gl_FragColor = vec4(mix(root, tip, smoothstep(0.15, 0.92, vUv.y)), 0.96);
      }
    `,
  });

  // Scrolling 3-octave FBM Noise Fire/Plasma GLSL shader for flowing lion mane ribbons!
  const maneShaderMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: uniforms.uTime,
      uRoarIntensity: uniforms.uRoarIntensity,
      uAwakened: uniforms.uAwakened,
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

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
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
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 3; i++) {
          v += a * noise(p);
          p *= 2.06;
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec2 flowUv = vec2(vUv.x * 2.4 + vSeed * 3.1, vUv.y * 3.2 - uTime * (0.9 + uRoarIntensity * 0.75));
        float n = fbm(flowUv);

        // Soft side & tip alpha erosion so ribbons dissolve like organic golden flames
        float edgeX = smoothstep(0.0, 0.28, vUv.x) * smoothstep(1.0, 0.72, vUv.x);
        float tipY = smoothstep(1.0, 0.14 + n * 0.34, vUv.y);
        float rootY = smoothstep(0.0, 0.12, vUv.y);
        float alpha = edgeX * tipY * rootY * smoothstep(0.18, 0.78, n + 0.32 - vUv.y * 0.36);

        // Anti-blowout color ramp (NO pure white flood!)
        vec3 burntOrange = vec3(0.478, 0.133, 0.000); // #7a2200
        vec3 goldenAmber = vec3(0.910, 0.580, 0.110); // #e8941c
        vec3 warmGold = vec3(1.000, 0.812, 0.329);    // #ffcf54

        vec3 col = mix(burntOrange, goldenAmber, smoothstep(0.18, 0.62, n + (1.0 - vUv.y) * 0.25));
        col = mix(col, warmGold, smoothstep(0.68, 0.98, n * (1.0 - vUv.y * 0.45)) * 0.65);

        float finalAlpha = clamp(alpha * (0.38 + uRoarIntensity * 0.14 + uAwakened * 0.08), 0.0, 0.52);
        gl_FragColor = vec4(col * finalAlpha * 1.45, finalAlpha);
      }
    `,
  });

  // Inner thicker normal-blended base mane collar so the silhouette stays solid & readable
  const innerManeMat = maneShaderMat.clone();
  innerManeMat.blending = THREE.NormalBlending;
  innerManeMat.depthWrite = false;

  // ---------------- 1. SCULPTED FELINE CRANIUM & POWERFUL NECK ----------------
  const headCore = new THREE.Group();
  spiritGroup.add(headCore);

  const skullGeo = new THREE.SphereGeometry(0.62, 28, 22);
  const sPos = skullGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    let x = sPos.getX(i);
    let y = sPos.getY(i);
    let z = sPos.getZ(i);
    // Fiercer angular lion skull: wider cheekbones, flatter predator crown, tapered back
    if (y > 0.22) y *= 0.80;
    if (Math.abs(x) > 0.28 && y < 0.16 && y > -0.22) x *= 1.24;
    if (z < -0.15) {
      x *= 0.88;
      y *= 0.90;
    }
    sPos.setXYZ(i, x * 1.06, y * 0.90, z * 1.16);
  }
  skullGeo.computeVertexNormals();
  const skull = new THREE.Mesh(skullGeo, bodyShaderMat);
  skull.position.set(0, 0.06, 0.04);
  headCore.add(skull);

  // Subtle fading spirit neck cone (no bulky banana tube sticking out near arm!)
  const neckGeo = new THREE.CylinderGeometry(0.52, 0.34, 1.35, 20, 8, true);
  neckGeo.rotateX(Math.PI * 0.42);
  const neck = new THREE.Mesh(neckGeo, innerManeMat);
  neck.position.set(0, -0.34, -0.82);
  headCore.add(neck);

  // ---------------- 2. AGGRESSIVE FURROWED BROW RIDGES ----------------
  for (const s of [-1, 1]) {
    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.06, 0.20, 0.72),
      new THREE.Vector3(s * 0.25, 0.31, 0.64),
      new THREE.Vector3(s * 0.49, 0.34, 0.38),
    ]);
    const brow = new THREE.Mesh(new THREE.TubeGeometry(browCurve, 12, 0.115, 8, false), bodyShaderMat);
    headCore.add(brow);

    // Swept sculptural muscular cheekbones
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.23, 14, 12), bodyShaderMat);
    cheek.scale.set(1.18, 0.66, 1.32);
    cheek.position.set(s * 0.44, -0.04, 0.36);
    cheek.rotation.y = s * -0.48;
    headCore.add(cheek);
  }

  // ---------------- 3. WIDE FELINE SNOUT, NOSE & SNARLING WHISKER PADS ----------------
  const snout = new THREE.Mesh(createLionSnoutGeo(THREE), bodyShaderMat);
  headCore.add(snout);

  // Sharp inverted-triangle feline nose leather pad (no round bear button!)
  const noseGeo = new THREE.ConeGeometry(0.145, 0.15, 4);
  noseGeo.rotateX(Math.PI);
  noseGeo.rotateY(Math.PI / 4);
  noseGeo.scale(1.22, 0.78, 0.72);
  const nosePad = new THREE.Mesh(noseGeo, noseMat);
  nosePad.position.set(0, 0.055, 1.07);
  headCore.add(nosePad);

  // Twin puffy split upper whisker muzzle pads curving upward in a ferocious snarl
  for (const s of [-1, 1]) {
    const wPad = new THREE.Mesh(new THREE.SphereGeometry(0.175, 14, 12), bodyShaderMat);
    wPad.scale.set(1.02, 0.74, 1.28);
    wPad.position.set(s * 0.17, -0.085, 0.90);
    wPad.rotation.z = s * -0.26;
    wPad.rotation.y = s * 0.18;
    headCore.add(wPad);
  }

  // ---------------- 4. DEEP DARK ROARING MOUTH CAVITY & TONGUE ----------------
  const mouthCavity = new THREE.Mesh(new THREE.SphereGeometry(0.39, 16, 12), mouthCavityMat);
  mouthCavity.scale.set(0.86, 0.82, 1.38);
  mouthCavity.position.set(0, -0.34, 0.48);
  headCore.add(mouthCavity);

  // Upper sharp curved canine fangs & small upper incisors
  const upperFangGeo = createCurvedFangGeo(THREE, 0.052, 0.28, 0.05);
  for (const s of [-1, 1]) {
    const uf = new THREE.Mesh(upperFangGeo, fangMat);
    uf.position.set(s * 0.21, -0.17, 0.90);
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

  // ---------------- 5. ARTICULATED ROARING LOWER JAW (`jawGroup`) ----------------
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.22, 0.25);

  const jawBone = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), bodyShaderMat);
  jawBone.scale.set(0.92, 0.44, 1.65);
  jawBone.position.set(0, -0.12, 0.34);
  jawGroup.add(jawBone);

  // Recessed tongue curled upward inside roaring jaw
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), tongueMat);
  tongue.scale.set(0.88, 0.35, 1.48);
  tongue.position.set(0, -0.03, 0.36);
  tongue.rotation.x = 0.22;
  jawGroup.add(tongue);

  // Sculpted chin beard fur tufts beneath jaw
  for (let i = -2; i <= 2; i++) {
    const tuft = new THREE.Mesh(
      createFurBladeGeo(THREE, 0.19, 0.42 - Math.abs(i) * 0.05, 0.09, 0.12),
      bodyShaderMat
    );
    tuft.position.set(i * 0.09, -0.22, 0.48 - Math.abs(i) * 0.04);
    tuft.rotation.x = Math.PI - 0.35;
    tuft.rotation.z = i * 0.16;
    jawGroup.add(tuft);
  }

  // Prominent curved lower canine fangs + incisors
  const lowerFangGeo = createCurvedFangGeo(THREE, 0.046, 0.23, -0.04);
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

  // ---------------- 6. RECESSED ORBITAL SOCKETS & FIERCE GLOWING CAT EYES ----------------
  for (const s of [-1, 1]) {
    // Dark socket recess so narrow predator eyes snap sharply
    const socket = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), mouthCavityMat);
    socket.scale.set(1.32, 0.56, 0.68);
    socket.position.set(s * 0.28, 0.18, 0.58);
    socket.rotation.z = s * 0.34;
    socket.rotation.y = s * 0.34;
    headCore.add(socket);

    // Narrow fiercely slanted golden cat eye slit
    const eyeGlow = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), eyeHaloMat);
    eyeGlow.scale.set(1.42, 0.42, 0.6);
    eyeGlow.position.set(s * 0.285, 0.185, 0.64);
    eyeGlow.rotation.z = s * 0.34;
    eyeGlow.rotation.y = s * 0.36;
    headCore.add(eyeGlow);

    // Piercing pale-gold (#fff6bd) narrow cat pupil core
    const eyeCore = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), eyeCoreMat);
    eyeCore.scale.set(1.15, 0.48, 0.58);
    eyeCore.position.set(s * 0.288, 0.185, 0.69);
    eyeCore.rotation.z = s * 0.34;
    eyeCore.rotation.y = s * 0.36;
    headCore.add(eyeCore);
  }

  // ---------------- 7. SMALL TUCKED FELINE LION EARS (NO BEAR EARS!) ----------------
  const earGroups: any[] = [];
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

  // ---------------- 8. SCULPTED SOLID-CORE GOLDEN MANE + FLOWING PLASMA RIBBONS ----------------
  // Inner crisp spiky golden mane ring framing the face directly (kills the bare bald sphere look!)
  const spiritManeBladeA = createFurBladeGeo(THREE, 0.36, 0.88, 0.16, 0.24, 0.05, 7);
  const spiritManeBladeB = createFurBladeGeo(THREE, 0.42, 1.24, 0.18, 0.34, -0.06, 8);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);
    const lock = new THREE.Mesh(spiritManeBladeA, bodyShaderMat);
    lock.position.set(cosA * 0.54, sinA * 0.48 + 0.08, 0.10 - (sinA < 0 ? 0.08 : 0));
    lock.rotation.order = 'YXZ';
    lock.rotation.y = -a + Math.PI / 2;
    lock.rotation.x = 1.18 + (i % 2) * 0.16;
    lock.scale.set(1.0 + (i % 2) * 0.18, 0.92 + (i % 3) * 0.16, 1.0);
    headCore.add(lock);
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + 0.13;
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);
    const lock = new THREE.Mesh(spiritManeBladeB, bodyShaderMat);
    lock.position.set(cosA * 0.66, sinA * 0.62 + 0.12, -0.14);
    lock.rotation.order = 'YXZ';
    lock.rotation.y = -a + Math.PI / 2;
    lock.rotation.x = 1.48 + (i % 2) * 0.18;
    lock.scale.set(1.05 + (i % 2) * 0.2, 0.95 + (i % 3) * 0.18, 1.0);
    headCore.add(lock);
  }

  // Flowing additive plasma flame ribbons billowing behind the sculpted mane
  const maneLayers = [
    { count: 24, rStart: 0.62, rEnd: 1.15, zStart: -0.04, zEnd: -0.95, width: 0.46, mat: innerManeMat },
    { count: 28, rStart: 0.72, rEnd: 1.56, zStart: -0.16, zEnd: -1.48, width: 0.60, mat: maneShaderMat },
    { count: 22, rStart: 0.80, rEnd: 1.98, zStart: -0.28, zEnd: -2.05, width: 0.72, mat: maneShaderMat },
  ];
  maneLayers.forEach((layer, li) => {
    for (let i = 0; i < layer.count; i++) {
      const a = (i / layer.count) * Math.PI * 2 + li * 0.21;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      const vary = 0.88 + Math.sin(i * 2.7 + li * 1.9) * 0.16;
      const r0 = layer.rStart * (0.94 + (i % 2) * 0.08);
      const rMid = lerp(layer.rStart, layer.rEnd, 0.58) * vary;
      const r1 = layer.rEnd * vary;

      const ribbonGeo = createManeRibbonGeo(
        THREE,
        [
          [cosA * r0, sinA * r0 * 1.02 + 0.08, layer.zStart],
          [cosA * rMid, sinA * rMid * 1.06 + 0.22, lerp(layer.zStart, layer.zEnd, 0.45)],
          [cosA * r1, sinA * r1 * 1.05 + 0.12 - (sinA < 0 ? 0.35 : 0), layer.zEnd],
        ],
        layer.width * vary,
        (i * 0.37 + li * 0.19) % 1.0,
        12
      );
      const rib = new THREE.Mesh(ribbonGeo, layer.mat);
      headCore.add(rib);
    }
  });

  // Subtle trailing amber embers behind the lion's neck/shoulders (NO blinding starburst!)
  const moteCount = 34;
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
      depthWrite: false,
    })
  );
  spiritGroup.add(motePoints);

  // Warm grazing amber light illuminating hero shoulder armor & mane softly
  const spiritLight = new THREE.PointLight(0xffa828, 1.65, 7.5);
  spiritLight.position.set(0.1, 0.25, 0.9);
  spiritGroup.add(spiritLight);

  // Base framing scaled dramatically (~1.5x–1.7x hero head size!)
  spiritGroup.position.set(1.26, 3.24, -0.96);
  spiritGroup.rotation.y = 0.26;
  spiritGroup.rotation.x = -0.04;

  return {
    spiritGroup,
    headCore,
    jawGroup,
    earGroups,
    spiritLight,
    update: (elapsed: number, dt: number, roarIntensity: number, isAwakened: boolean) => {
      uniforms.uTime.value = elapsed;
      uniforms.uRoarIntensity.value = roarIntensity;
      uniforms.uAwakened.value = isAwakened ? 1.0 : 0.0;

      // Subtle fierce breathing tilt & ear flare back during roar
      headCore.rotation.z = Math.sin(elapsed * 1.45) * 0.035;
      earGroups.forEach((e: any) => {
        e.group.rotation.z = e.baseRotZ - e.side * roarIntensity * 0.22;
      });

      // Gentle upward ember mote drift behind the mane
      const mp = moteGeo.attributes.position as any;
      for (let i = 0; i < moteCount; i++) {
        let my = mp.getY(i) + moteSpeed[i] * dt * (1 + roarIntensity * 1.2);
        if (my > 1.55) my = -1.65;
        mp.setY(i, my);
        mp.setX(i, mp.getX(i) + Math.sin(elapsed * 1.8 + i) * dt * 0.16);
      }
      mp.needsUpdate = true;

      spiritLight.intensity = (isAwakened ? 2.55 : 1.65) + roarIntensity * 0.85 + Math.sin(elapsed * 5.2) * 0.18;
    },
  };
}

// ============================================================================
// BUILD ATHRAV'S FULL ARTICULATED 3D COLLECTIBLE / ACTION-FIGURE RIG
// ============================================================================
function buildAthravRig(THREE: any, tex: any) {
  // Core Armor PBR Materials (STRICTLY PRESERVED!)
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0x3b3129,
    map: tex.bronzeTex,
    bumpMap: tex.bronzeBump,
    bumpScale: 0.018,
    metalness: 0.84,
    roughness: 0.34,
  });
  const darkIronMat = new THREE.MeshStandardMaterial({
    color: 0x201d1c,
    metalness: 0.62,
    roughness: 0.46,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe6b64c,
    map: tex.goldTex,
    metalness: 0.92,
    roughness: 0.23,
    emissive: 0x241300,
    emissiveIntensity: 0.18,
  });
  const goldGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd56a,
    emissive: 0xff9f1a,
    emissiveIntensity: 1.55,
    metalness: 0.5,
    roughness: 0.2,
  });

  // OVERHAULED Matte Warm Wheatish Skin Material (NO shiny specular stripe, zero bleaching!)
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xc98f63,
    metalness: 0.0,
    roughness: 0.82,
  });

  // OVERHAULED High-Res Front Face Decal Material (emissive ONLY on amber eyes!)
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
    polygonOffsetUnits: -2,
  });

  // OVERHAULED Jet-Black Short Mid-Fade Hair Materials (NO grey/gold glare, NO depth occlusion!)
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
    polygonOffsetUnits: -1,
  });
  const hairSolidMat = new THREE.MeshStandardMaterial({
    color: 0x0e0f12,
    bumpMap: tex.hairBumpTex,
    bumpScale: 0.008,
    metalness: 0.02,
    roughness: 0.76,
  });

  // OVERHAULED Lion Mane Fur Mantle Material (rich amber/bronze/espresso!)
  const furMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.furTex,
    bumpMap: tex.furBumpTex,
    bumpScale: 0.025,
    metalness: 0.08,
    roughness: 0.78,
    side: THREE.DoubleSide,
  });

  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.set(0, 1.38, 0);
  root.add(hips);

  // ---------------- WAIST & BELT + SHARP ROARING LION BUCKLE MEDALLION ----------------
  const pelvis = new THREE.Mesh(createBeveledBox(THREE, 1.06, 0.42, 0.72, 0.08, 2), darkIronMat);
  pelvis.castShadow = true;
  hips.add(pelvis);

  const belt = new THREE.Mesh(createBeveledBox(THREE, 1.18, 0.24, 0.82, 0.05, 2), bronzeMat);
  belt.position.set(0, 0.14, 0);
  belt.castShadow = true;
  hips.add(belt);

  for (const ry of [0.25, 0.03]) {
    const rim = new THREE.Mesh(createBeveledBox(THREE, 1.21, 0.045, 0.85, 0.015, 1), goldMat);
    rim.position.set(0, ry, 0);
    hips.add(rim);
  }
  for (const sx of [-0.46, -0.3, 0.3, 0.46]) {
    const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 10), goldMat);
    stud.rotation.x = Math.PI / 2;
    stud.position.set(sx, 0.14, 0.415);
    hips.add(stud);
  }

  // Crisp Sculpted Belt Lion Medallion
  const beltLion = buildLionMedallion(THREE, tex, bronzeMat, goldMat, {
    radius: 0.22,
    hasGlowingEyes: false,
  });
  beltLion.group.position.set(0, 0.14, 0.44);
  hips.add(beltLion.group);

  // Armored Hip Tassets (preserved)
  const makeTasset = (x: number, y: number, z: number, rz: number, ry: number) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(x, y, z);
    tGroup.rotation.set(0, ry, rz);
    const plate = new THREE.Mesh(createBeveledBox(THREE, 0.44, 0.56, 0.12, 0.03, 2), bronzeMat);
    plate.castShadow = true;
    tGroup.add(plate);
    const trim = new THREE.Mesh(createBeveledBox(THREE, 0.48, 0.6, 0.08, 0.02, 1), goldMat);
    trim.position.set(0, 0, -0.01);
    tGroup.add(trim);
    const stripe = new THREE.Mesh(createBeveledBox(THREE, 0.34, 0.06, 0.14, 0.015, 1), goldMat);
    stripe.position.set(0, -0.1, 0);
    tGroup.add(stripe);
    return tGroup;
  };
  hips.add(makeTasset(-0.42, -0.18, 0.38, -0.18, 0.22));
  hips.add(makeTasset(0.42, -0.18, 0.38, 0.18, -0.22));
  hips.add(makeTasset(-0.62, -0.16, 0.0, -0.24, Math.PI / 2));
  hips.add(makeTasset(0.62, -0.16, 0.0, 0.24, -Math.PI / 2));

  // ---------------- TORSO & CHESTPLATE + SHARP HERO LION MEDALLION ----------------
  const torso = new THREE.Group();
  torso.position.set(0, 0.26, 0);
  hips.add(torso);

  const abCore = new THREE.Mesh(createBeveledBox(THREE, 1.06, 0.52, 0.72, 0.08, 2), bronzeMat);
  abCore.position.set(0, 0.28, 0);
  abCore.castShadow = true;
  torso.add(abCore);

  for (let i = 0; i < 2; i++) {
    const vPlate = new THREE.Mesh(createBeveledBox(THREE, 0.78 - i * 0.14, 0.09, 0.77, 0.02, 1), goldMat);
    vPlate.position.set(0, 0.16 + i * 0.16, 0);
    torso.add(vPlate);
  }

  const chest = new THREE.Mesh(createBeveledBox(THREE, 1.44, 0.86, 0.88, 0.1, 3), bronzeMat);
  chest.position.set(0, 0.78, 0);
  chest.castShadow = true;
  torso.add(chest);

  const chestTrimFront = new THREE.Mesh(createBeveledBox(THREE, 1.38, 0.78, 0.12, 0.04, 2), goldMat);
  chestTrimFront.position.set(0, 0.78, 0.4);
  torso.add(chestTrimFront);
  const chestInset = new THREE.Mesh(createBeveledBox(THREE, 1.24, 0.64, 0.12, 0.04, 2), bronzeMat);
  chestInset.position.set(0, 0.78, 0.42);
  torso.add(chestInset);

  for (const s of [-1, 1]) {
    const strap = new THREE.Mesh(createBeveledBox(THREE, 0.24, 0.65, 0.92, 0.04, 1), darkIronMat);
    strap.position.set(s * 0.56, 0.82, 0);
    torso.add(strap);
    for (const ry of [0.56, 0.96]) {
      const riv = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), goldMat);
      riv.position.set(s * 0.56, ry, 0.47);
      torso.add(riv);
    }
  }

  const backPlate = new THREE.Mesh(createBeveledBox(THREE, 1.18, 0.92, 0.2, 0.06, 2), bronzeMat);
  backPlate.position.set(0, 0.78, -0.44);
  torso.add(backPlate);

  // Hero Centerpiece: Sharp Sculpted/Textured Roaring Golden Lion Relief Medallion
  const chestLion = buildLionMedallion(THREE, tex, bronzeMat, goldMat, {
    radius: 0.36,
    hasGlowingEyes: true,
  });
  chestLion.group.position.set(0, 0.81, 0.51);
  torso.add(chestLion.group);

  // Soft amber glow strictly warming chest emblem without blowing out armor
  const chestLight = new THREE.PointLight(0xff9e1a, 0.55, 2.4);
  chestLight.position.set(0, 0.84, 0.86);
  torso.add(chestLight);

  // ---------------- OVERHAULED LAYERED SCULPTED LION-MANE FUR MANTLE ----------------
  // (REPLACES STIFF DONUT/TORUS RING COMPLETELY!)
  const furMantle = new THREE.Group();
  furMantle.position.set(0, 1.24, -0.02);
  torso.add(furMantle);

  // Recessed dark bronze armored gorget collar underneath fur roots (zero hollow neck gaps!)
  const neckGorget = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 0.18, 24), bronzeMat);
  neckGorget.position.set(0, -0.02, 0.02);
  furMantle.add(neckGorget);

  // Staggered Inner Ring (32 raised swept-out sculpted fur blades framing collar & shoulders)
  const innerBladeGeo = createFurBladeGeo(THREE, 0.28, 0.52, 0.15, 0.16, 0.04, 7);
  const innerCount = 32;
  for (let i = 0; i < innerCount; i++) {
    const a = (i / innerCount) * Math.PI * 2;
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);
    // Leave clean front center gap so Athrav's chest lion emblem & bearded chin stay completely clear
    if (sinA > 0.72 && Math.abs(cosA) < 0.42) continue;

    const blade = new THREE.Mesh(innerBladeGeo, furMat);
    const radX = 0.62 + (i % 2) * 0.05;
    const radZ = 0.42 + (i % 2) * 0.04;
    blade.position.set(cosA * radX, 0.04 + (sinA < 0 ? 0.05 : 0.0), sinA * radZ);
    // Orient blade radially outward and swept gently backward/downward
    blade.rotation.order = 'YXZ';
    blade.rotation.y = -a + Math.PI / 2;
    blade.rotation.x = 1.05 + (sinA < 0 ? 0.25 : -0.05) + (i % 2) * 0.12;
    blade.scale.set(0.95 + (i % 3) * 0.1, 0.88 + (i % 2) * 0.22, 1.0);
    blade.castShadow = true;
    furMantle.add(blade);
  }

  // Staggered Outer Cascading Ring (34 longer ferocious fur blades draping over pauldrons & upper back!)
  const outerBladeGeo = createFurBladeGeo(THREE, 0.34, 0.74, 0.16, 0.22, -0.05, 8);
  const outerCount = 34;
  for (let i = 0; i < outerCount; i++) {
    const a = (i / outerCount) * Math.PI * 2 + 0.095;
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);
    if (sinA > 0.66 && Math.abs(cosA) < 0.48) continue;

    const isBack = sinA < -0.25;
    const isShoulder = Math.abs(cosA) > 0.68;
    const blade = new THREE.Mesh(outerBladeGeo, furMat);
    const radX = isShoulder ? 0.78 : 0.68;
    const radZ = isBack ? 0.50 : 0.46;
    blade.position.set(cosA * radX, isBack ? 0.02 : -0.04, sinA * radZ);
    blade.rotation.order = 'YXZ';
    blade.rotation.y = -a + Math.PI / 2;
    blade.rotation.x = isBack ? 1.98 : isShoulder ? 1.56 : 1.38;
    blade.scale.set(1.0 + (i % 2) * 0.15, (isBack ? 1.24 : isShoulder ? 1.12 : 0.92) + (i % 3) * 0.08, 1.0);
    blade.castShadow = true;
    furMantle.add(blade);
  }

  // Twin Octagonal Gold Mantle Clasps framing upper collar (preserved!)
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

  // ---------------- TATTERED CRIMSON-GOLD CAPE (VERTEX WAVE PHYSICS — PRESERVED) ----------------
  const capeCols = 14;
  const capeRows = 18;
  const capeGeo = new THREE.PlaneGeometry(1.72, 2.38, capeCols, capeRows);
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
    map: tex.capeOuterTex,
    alphaMap: tex.capeAlphaTex,
    alphaTest: 0.45,
    roughness: 0.85,
    metalness: 0.14,
    side: THREE.BackSide,
  });
  const capeInnerMat = new THREE.MeshStandardMaterial({
    map: tex.capeInnerTex,
    alphaMap: tex.capeAlphaTex,
    alphaTest: 0.45,
    roughness: 0.88,
    metalness: 0.06,
    side: THREE.FrontSide,
  });

  const capeGroup = new THREE.Group();
  capeGroup.position.set(0, 1.24, -0.45);
  const capeOuter = new THREE.Mesh(capeGeo, capeOuterMat);
  capeOuter.castShadow = true;
  const capeInner = new THREE.Mesh(capeGeo, capeInnerMat);
  capeGroup.add(capeOuter, capeInner);
  torso.add(capeGroup);

  // ---------------- OVERHAULED ROBLOX CYLINDRICAL HEAD, FACE DECAL & FADE HAIR ----------------
  const head = new THREE.Group();
  head.position.set(0, 1.38, 0.04);
  torso.add(head);

  // Classic smooth cylindrical Roblox head with gentle rounded top/bottom bevels
  // Zero ears, zero 3D nose, zero harsh seams, 48 radial segments!
  const headR = 0.425;
  const headH = 0.78;
  const headPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.32, 0.0),
    new THREE.Vector2(0.38, 0.025),
    new THREE.Vector2(0.415, 0.065),
    new THREE.Vector2(headR, 0.09),    // Bottom of clean straight vertical face wall
    new THREE.Vector2(headR, 0.67),    // Top of clean straight vertical face wall
    new THREE.Vector2(0.415, 0.715),
    new THREE.Vector2(0.37, 0.755),
    new THREE.Vector2(0.28, 0.775),
    new THREE.Vector2(0.0, headH),
  ];
  const headGeo = new THREE.LatheGeometry(headPts, 48);
  headGeo.computeVertexNormals();
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  head.add(headMesh);

  // Curved Front Face Decal Patch (exact 1:1 2.000:1 arc matching 1024x512 CanvasTexture!)
  // arc length = 0.4265 * 2.72 = 1.160, height = 0.580 -> aspect = 2.000:1 -> ZERO stretching!
  const faceArc = 2.72;
  const facePatchGeo = new THREE.CylinderGeometry(headR + 0.005, headR + 0.005, 0.58, 36, 1, true, -faceArc / 2, faceArc);
  const facePatch = new THREE.Mesh(facePatchGeo, faceDecalMat);
  facePatch.position.y = 0.38; // Spans y = 0.09..0.67 cleanly on straight vertical wall!
  facePatch.renderOrder = 3;
  head.add(facePatch);

  // Full-Coverage Jet-Black Mid-Fade Scalp Cap (ZERO bald gap in BACK or ORBIT view!)
  const hairPts = [
    new THREE.Vector2(headR + 0.006, 0.09),
    new THREE.Vector2(headR + 0.012, 0.67),
    new THREE.Vector2(0.426, 0.72),
    new THREE.Vector2(0.382, 0.76),
    new THREE.Vector2(0.292, 0.784),
    new THREE.Vector2(0.0, headH + 0.016),
  ];
  const hairShellGeo = new THREE.LatheGeometry(hairPts, 48);
  // Arc-linear Y UV mapping so barber fade aligns cleanly with exact head coordinates
  const hPos = hairShellGeo.attributes.position;
  const hUv = hairShellGeo.attributes.uv;
  for (let i = 0; i < hPos.count; i++) {
    hUv.setY(i, clamp((hPos.getY(i) - 0.09) / (headH + 0.016 - 0.09), 0, 1));
  }
  hUv.needsUpdate = true;
  hairShellGeo.computeVertexNormals();
  const hairShell = new THREE.Mesh(hairShellGeo, hairFadeMat);
  // Rotate so u=0.5 (clear forehead hairline) faces +Z front!
  hairShell.rotation.y = Math.PI;
  hairShell.castShadow = true;
  hairShell.renderOrder = 2;
  head.add(hairShell);

  // Solid matte-satin charcoal-black upper hair crown base cap
  const crownCap = new THREE.Mesh(
    new THREE.SphereGeometry(headR + 0.018, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.44),
    hairSolidMat
  );
  crownCap.scale.set(1.01, 0.46, 1.03);
  crownCap.position.set(0, 0.675, -0.02);
  crownCap.castShadow = true;
  head.add(crownCap);

  // 11 Smooth, Low-Profile, Rounded/Beveled Swept Textured Hair Locks (NO grey spikes!)
  // Leaves 100% of eyebrows & glowing amber eyes completely uncovered!
  const lockSpecs: Array<[number, number, number, number, number, number, number, number]> = [
    // [x, y, z, width, length, archH, sideCurve, rotY]
    [-0.24, 0.77, 0.08, 0.16, 0.56, 0.09, 0.06, 0.16],
    [-0.12, 0.785, 0.12, 0.18, 0.62, 0.12, 0.08, 0.10],
    [0.01, 0.79, 0.13, 0.19, 0.64, 0.13, 0.09, 0.06],
    [0.14, 0.782, 0.11, 0.17, 0.60, 0.11, 0.08, -0.04],
    [0.25, 0.768, 0.07, 0.15, 0.54, 0.08, 0.06, -0.14],
    [-0.18, 0.77, -0.08, 0.17, 0.52, 0.09, 0.04, 0.12],
    [-0.04, 0.78, -0.09, 0.19, 0.55, 0.10, 0.04, 0.02],
    [0.10, 0.775, -0.09, 0.18, 0.54, 0.09, 0.03, -0.06],
    [0.22, 0.762, -0.08, 0.16, 0.50, 0.08, 0.02, -0.18],
    [-0.31, 0.74, 0.02, 0.14, 0.44, 0.06, 0.04, 0.28],
    [0.31, 0.74, 0.02, 0.14, 0.44, 0.06, 0.03, -0.28],
  ];
  lockSpecs.forEach(([px, py, pz, w, len, arch, curve, ry]) => {
    const lock = new THREE.Mesh(createHairLockGeo(THREE, w, len, arch, curve), hairSolidMat);
    lock.position.set(px, py, pz);
    lock.rotation.y = ry;
    lock.rotation.x = -0.08; // Swept softly upward toward front forehead
    lock.castShadow = true;
    head.add(lock);
  });

  // ---------------- ARMS, PAULDRONS & BLAZING CLAWED GAUNTLETS (PRESERVED!) ----------------
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.96, 1.06, 0);
    torso.add(shoulder);

    const pTop = new THREE.Mesh(createBeveledBox(THREE, 0.58, 0.36, 0.72, 0.1, 2), bronzeMat);
    pTop.position.set(side * 0.14, 0.08, 0);
    pTop.rotation.z = side * -0.28;
    pTop.castShadow = true;
    shoulder.add(pTop);
    const pTrim = new THREE.Mesh(createBeveledBox(THREE, 0.62, 0.09, 0.76, 0.025, 1), goldMat);
    pTrim.position.set(side * 0.16, -0.08, 0);
    pTrim.rotation.z = side * -0.28;
    shoulder.add(pTrim);
    const pLow = new THREE.Mesh(createBeveledBox(THREE, 0.5, 0.2, 0.64, 0.06, 2), bronzeMat);
    pLow.position.set(side * 0.18, -0.2, 0);
    pLow.rotation.z = side * -0.34;
    shoulder.add(pLow);
    const pStud = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), goldMat);
    pStud.position.set(side * 0.44, 0.06, 0);
    shoulder.add(pStud);

    const bicep = new THREE.Mesh(createBeveledBox(THREE, 0.44, 0.48, 0.46, 0.08, 2), darkIronMat);
    bicep.position.set(side * 0.12, -0.36, 0);
    bicep.castShadow = true;
    shoulder.add(bicep);

    const forearm = new THREE.Group();
    forearm.position.set(side * 0.12, -0.58, 0);
    shoulder.add(forearm);

    const cuff = new THREE.Mesh(createBeveledBox(THREE, 0.52, 0.18, 0.54, 0.04, 2), goldMat);
    cuff.position.set(0, -0.04, 0);
    forearm.add(cuff);

    const bracer = new THREE.Mesh(createBeveledBox(THREE, 0.56, 0.46, 0.58, 0.08, 2), bronzeMat);
    bracer.position.set(0, -0.3, 0);
    bracer.castShadow = true;
    forearm.add(bracer);

    const bracerEdge = new THREE.Mesh(createBeveledBox(THREE, 0.6, 0.1, 0.62, 0.025, 1), goldMat);
    bracerEdge.position.set(0, -0.52, 0);
    forearm.add(bracerEdge);

    const fist = new THREE.Mesh(createBeveledBox(THREE, 0.52, 0.42, 0.5, 0.09, 2), goldMat);
    fist.position.set(0, -0.78, 0.03);
    fist.castShadow = true;
    forearm.add(fist);

    const knuckleBar = new THREE.Mesh(createBeveledBox(THREE, 0.18, 0.12, 0.54, 0.03, 1), bronzeMat);
    knuckleBar.position.set(side * 0.23, -0.74, 0.04);
    forearm.add(knuckleBar);

    for (let c = 0; c < 4; c++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.28, 6), goldGlowMat);
      claw.position.set(side * 0.23, -0.98, -0.15 + c * 0.11);
      claw.rotation.z = side * -0.42;
      claw.rotation.x = 0.08;
      forearm.add(claw);
    }

    const fistLight = new THREE.PointLight(0xff9b1f, 1.35, 4.6);
    fistLight.position.set(side * 0.05, -0.78, 0.15);
    forearm.add(fistLight);

    const flameAnchor = new THREE.Object3D();
    flameAnchor.position.set(0, -0.62, 0.05);
    forearm.add(flameAnchor);

    return { shoulder, forearm, fistLight, flameAnchor };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // ---------------- LEGS, HEX KNEE PLATES & LION-PAW CLAWED BOOTS (PRESERVED!) ----------------
  const makeLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.36, -0.18, 0);
    hips.add(leg);

    const thigh = new THREE.Mesh(createBeveledBox(THREE, 0.46, 0.56, 0.5, 0.08, 2), darkIronMat);
    thigh.position.set(0, -0.26, 0);
    thigh.castShadow = true;
    leg.add(thigh);

    const thighBand = new THREE.Mesh(createBeveledBox(THREE, 0.49, 0.1, 0.53, 0.025, 1), bronzeMat);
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

    const greave = new THREE.Mesh(createBeveledBox(THREE, 0.54, 0.52, 0.58, 0.08, 2), bronzeMat);
    greave.position.set(0, -0.28, 0.02);
    greave.castShadow = true;
    shin.add(greave);
    const greaveTrim = new THREE.Mesh(createBeveledBox(THREE, 0.58, 0.08, 0.62, 0.02, 1), goldMat);
    greaveTrim.position.set(0, -0.46, 0.02);
    shin.add(greaveTrim);

    const boot = new THREE.Mesh(createBeveledBox(THREE, 0.6, 0.3, 0.84, 0.07, 2), bronzeMat);
    boot.position.set(0, -0.54, 0.12);
    boot.castShadow = true;
    shin.add(boot);

    const bootGold = new THREE.Mesh(createBeveledBox(THREE, 0.63, 0.16, 0.34, 0.05, 2), goldMat);
    bootGold.position.set(0, -0.61, 0.42);
    shin.add(bootGold);

    for (let c = 0; c < 4; c++) {
      const cx = -0.2 + c * 0.133;
      const toeClaw = new THREE.Mesh(createBeveledBox(THREE, 0.095, 0.17, 0.2, 0.03, 2), goldMat);
      toeClaw.position.set(cx, -0.6, 0.56);
      toeClaw.rotation.x = 0.25;
      shin.add(toeClaw);
    }

    return { leg, shin };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // ---------------- OVERHAULED SPECTRAL ROARING LION SPIRIT ----------------
  const spiritLion = buildSpiritLion(THREE, tex);
  root.add(spiritLion.spiritGroup);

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
    chestLion,
    beltLion,
    chestLight,
    spiritGroup: spiritLion.spiritGroup,
    spiritLion,
    goldGlowMat,
  };
}

// ============================================================================
// BUILD STUDDED BASEPLATE ARENA, MOLTEN CRACKS & INTERACTIVE SENTINEL PILLARS
// (HIGH-POLY PBR UPGRADE + ATMOSPHERIC BACKDROP DOME & TEMPLE RING)
// ============================================================================
function buildArena(THREE: any, tex: any) {
  const arena = new THREE.Group();

  // Atmospheric gradient backdrop dome (smooth obsidian -> warm golden horizon glow)
  const skyGeo = new THREE.SphereGeometry(56, 48, 32);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(0x0c0b0e) },
      uMidColor: { value: new THREE.Color(0x1f1914) },
      uHorizonColor: { value: new THREE.Color(0x4a2e12) },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, -0.2, 1.0);
        float horBand = exp(-pow((h - 0.02) * 5.2, 2.0));
        vec3 col = mix(uMidColor, uTopColor, smoothstep(0.05, 0.72, h));
        col = mix(col, uHorizonColor, horBand * 0.52);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  arena.add(new THREE.Mesh(skyGeo, skyMat));

  // High-poly PBR Arena Floor
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.floorAlbedoTex,
    roughnessMap: tex.floorRoughTex,
    bumpMap: tex.floorBumpTex,
    bumpScale: 0.035,
    metalness: 0.44,
    roughness: 0.68,
  });
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(24, 24.5, 0.6, 96), floorMat);
  floor.position.y = -0.3;
  floor.receiveShadow = true;
  arena.add(floor);

  // Outer carved stone parapet ring with gold trim
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.stoneTex,
    bumpMap: tex.stoneBumpTex,
    bumpScale: 0.06,
    metalness: 0.28,
    roughness: 0.78,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xdca43e,
    map: tex.goldTex,
    bumpMap: tex.bronzeBump,
    bumpScale: 0.015,
    metalness: 0.92,
    roughness: 0.24,
  });

  const rimWall = new THREE.Mesh(
    new THREE.TorusGeometry(23.8, 0.68, 16, 96),
    pillarMat
  );
  rimWall.rotation.x = Math.PI / 2;
  rimWall.position.y = 0.25;
  rimWall.receiveShadow = true;
  arena.add(rimWall);

  const rimGold = new THREE.Mesh(
    new THREE.TorusGeometry(23.2, 0.12, 12, 96),
    goldTrimMat
  );
  rimGold.rotation.x = Math.PI / 2;
  rimGold.position.y = 0.72;
  arena.add(rimGold);

  const heroCrackMat = new THREE.MeshBasicMaterial({
    map: tex.groundCrackTex,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const heroCrack = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 6.6), heroCrackMat);
  heroCrack.rotation.x = -Math.PI / 2;
  heroCrack.position.y = 0.018;
  arena.add(heroCrack);

  const mandalaMat = new THREE.MeshBasicMaterial({
    map: tex.magicMandalaTex,
    color: 0xffc84a,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mandala = new THREE.Mesh(new THREE.PlaneGeometry(16.5, 16.5), mandalaMat);
  mandala.rotation.x = -Math.PI / 2;
  mandala.position.y = 0.028;
  arena.add(mandala);

  const brazierLights: any[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const dist = 16.5;
    const px = Math.cos(a) * dist;
    const pz = Math.sin(a) * dist;
    const h = i % 2 === 0 ? 8.4 : 5.4;

    const pGroup = new THREE.Group();
    pGroup.position.set(px, 0, pz);
    pGroup.rotation.y = -a + Math.PI / 2;

    // Stepped stone pedestal base
    const basePlinth = new THREE.Mesh(createBeveledBox(THREE, 2.55, 0.75, 2.55, 0.1, 2), pillarMat);
    basePlinth.position.y = 0.375;
    basePlinth.receiveShadow = true;
    pGroup.add(basePlinth);
    const baseTrim = new THREE.Mesh(createBeveledBox(THREE, 2.32, 0.16, 2.32, 0.03, 1), goldTrimMat);
    baseTrim.position.y = 0.82;
    pGroup.add(baseTrim);

    // Fluted high-poly shaft column
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.96, h - 1.1, 16), pillarMat);
    shaft.position.y = 0.85 + (h - 1.1) / 2;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    pGroup.add(shaft);

    // Capital crown & gilded bands
    const cap = new THREE.Mesh(createBeveledBox(THREE, 2.35, 0.55, 2.35, 0.08, 2), pillarMat);
    cap.position.y = h - 0.18;
    pGroup.add(cap);
    const ring = new THREE.Mesh(createBeveledBox(THREE, 2.18, 0.22, 2.18, 0.04, 1), goldTrimMat);
    ring.position.y = h * 0.82;
    pGroup.add(ring);

    if (i % 2 === 1) {
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 0.48, 0.62, 16), goldTrimMat);
      bowl.position.y = h + 0.38;
      pGroup.add(bowl);

      const flame = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: tex.flameSpriteTex,
          color: 0xffa822,
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      flame.scale.set(2.5, 3.0, 1);
      flame.position.y = h + 1.55;
      pGroup.add(flame);

      const bl = new THREE.PointLight(0xff8c1a, 1.55, 13.5);
      bl.position.y = h + 1.75;
      pGroup.add(bl);
      brazierLights.push({ light: bl, flame, phase: i * 1.4 });
    }
    arena.add(pGroup);
  }

  // Soft perimeter mist clouds for atmospheric studio depth
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const d = 12.5 + (i % 3) * 3.8;
    const mist = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: tex.mistTex,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    );
    mist.position.set(Math.cos(a) * d, 1.8 + (i % 3) * 1.1, Math.sin(a) * d);
    const ms = 8.5 + (i % 3) * 2.8;
    mist.scale.set(ms, ms * 0.62, 1);
    arena.add(mist);
  }

  const sentinels: any[] = [];
  const spawnCoords = [
    [0, 5.8],
    [-4.8, 3.6],
    [4.8, 3.6],
  ];
  spawnCoords.forEach(([sx, sz], idx) => {
    const sg = new THREE.Group();
    sg.position.set(sx, 0, sz);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 0.35, 8), pillarMat);
    base.position.y = 0.175;
    base.castShadow = true;
    sg.add(base);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x2a2730,
      metalness: 0.6,
      roughness: 0.4,
      emissive: 0x000000,
    });
    const body = new THREE.Mesh(createBeveledBox(THREE, 0.92, 2.5, 0.92, 0.1, 2), bodyMat);
    body.position.y = 1.6;
    body.castShadow = true;
    sg.add(body);

    const band = new THREE.Mesh(createBeveledBox(THREE, 1.06, 0.2, 1.06, 0.04, 1), goldTrimMat);
    band.position.y = 2.05;
    sg.add(band);

    const coreMat = new THREE.MeshBasicMaterial({ color: 0xff8a22 });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), coreMat);
    core.position.y = 3.25;
    sg.add(core);

    arena.add(sg);
    sentinels.push({
      id: idx,
      group: sg,
      bodyMat,
      core,
      homeX: sx,
      homeZ: sz,
      vx: 0,
      vz: 0,
      tiltX: 0,
      tiltZ: 0,
      flash: 0,
      hp: 1000,
      maxHp: 1000,
    });
  });

  return { arena, heroCrack, heroCrackMat, mandala, mandalaMat, brazierLights, sentinels };
}

// ============================================================================
// CUSTOM INLINE SVG ICONS (PRESERVED!)
// ============================================================================
const IconLeap = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2L6 10h4v6h4v-6h4L12 2z" />
    <path d="M4 19c2.5-1.5 5.5-2 8-2s5.5.5 8 2" />
    <path d="M2 22c3-1 6.5-1.5 10-1.5s7 .5 10 1.5" />
  </svg>
);
const IconRoar = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 9v6h3l5 4V5L7 9H4z" />
    <path d="M16 8c1.6 1.5 1.6 6.5 0 8" />
    <path d="M19.5 5c3 3 3 11 0 14" />
  </svg>
);
const IconBarrage = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12h12" />
    <path d="M13 6l6 6-6 6" />
    <path d="M3 6h6M3 18h6" />
  </svg>
);
const IconCrown = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 18l-1-10 6 4 4-7 4 7 6-4-1 10H3z" />
    <path d="M4 21h16" />
  </svg>
);
const IconClaw = () => (
  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
    <path d="M5 20C8 12 11 7 15 4" />
    <path d="M10 21c2.5-7 5-12 9-15" />
    <path d="M15 21c2-5 3.5-8 6-11" />
  </svg>
);
const IconSound = ({ muted }: { muted: boolean }) => (
  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 5L6 9H2v6h4l5 4V5z" />
    {muted ? (
      <>
        <line x1="23" y1="9" x2="17" y2="15" />
        <line x1="17" y1="9" x2="23" y2="15" />
      </>
    ) : (
      <>
        <path d="M15.5 8.5a5 5 0 010 7" />
        <path d="M19 5a9 9 0 010 14" />
      </>
    )}
  </svg>
);

// ============================================================================
// MAIN REACT APPLICATION COMPONENT (DEFAULT EXPORT — HUD PRESERVED!)
// ============================================================================
type CameraPreset = 'hero' | 'arena' | 'closeup' | 'back';

interface DamagePopup {
  id: number;
  text: string;
  x: number;
  y: number;
  crit: boolean;
}

const ABILITY_COOLDOWNS = {
  leap: 3.5,
  barrage: 5.0,
  ultimate: 14.0,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<SolarLionAudio | null>(null);
  const apiRef = useRef<any>(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('hero');
  const [muted, setMuted] = useState(false);
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [slowMo, setSlowMo] = useState(false);
  const [spiritVisible, setSpiritVisible] = useState(true);
  const [dummiesVisible, setDummiesVisible] = useState(true);
  const [awakened, setAwakened] = useState(false);
  const [fury, setFury] = useState(35);
  const [comboCount, setComboCount] = useState(0);
  const [activeMoveLabel, setActiveMoveLabel] = useState('STANCE READY');
  const [popups, setPopups] = useState<DamagePopup[]>([]);

  const cdBarRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const cdTextRefs = useRef<Record<string, HTMLSpanElement | null>>({});

  const optsRef = useRef({
    autoOrbit: false,
    slowMo: false,
    spiritVisible: true,
    dummiesVisible: true,
  });

  useEffect(() => {
    optsRef.current.autoOrbit = autoOrbit;
  }, [autoOrbit]);
  useEffect(() => {
    optsRef.current.slowMo = slowMo;
  }, [slowMo]);
  useEffect(() => {
    optsRef.current.spiritVisible = spiritVisible;
  }, [spiritVisible]);
  useEffect(() => {
    optsRef.current.dummiesVisible = dummiesVisible;
  }, [dummiesVisible]);

  const handleTrigger = useCallback((move: 'combo' | 'leap' | 'barrage' | 'ultimate') => {
    audioRef.current?.unlock();
    apiRef.current?.triggerMove(move);
  }, []);

  const handlePreset = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    setAutoOrbit(false);
    apiRef.current?.setCameraPreset(preset);
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      if (audioRef.current) audioRef.current.muted = next;
      return next;
    });
  }, []);

  const handleReset = useCallback(() => {
    apiRef.current?.resetArena();
    setComboCount(0);
  }, []);

  // ============================================================================
  // THREE.JS ENGINE BOOTSTRAP, VFX, COMBAT & ANIMATION LOOP
  // ============================================================================
  useEffect(() => {
    let disposed = false;
    let rafId = 0;
    const cleanupFns: Array<() => void> = [];

    audioRef.current = new SolarLionAudio();

    loadThree()
      .then((THREE) => {
        if (disposed || !mountRef.current) return;
        const container = mountRef.current;

        const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(container.clientWidth, container.clientHeight);
        renderer.outputEncoding = THREE.sRGBEncoding;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.04;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        container.innerHTML = '';
        container.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        scene.background = new THREE.Color(0x141315);
        scene.fog = new THREE.FogExp2(0x18130f, 0.026);

        // Procedural Studio PMREM Environment Map so ALL metallic PBR materials gleam accurately!
        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        const envCanvas = document.createElement('canvas');
        envCanvas.width = 512;
        envCanvas.height = 256;
        const evctx = envCanvas.getContext('2d')!;
        const evg = evctx.createLinearGradient(0, 0, 0, 256);
        evg.addColorStop(0.0, '#181920');
        evg.addColorStop(0.42, '#3a2c1e');
        evg.addColorStop(0.68, '#1a1715');
        evg.addColorStop(1.0, '#0c0b0d');
        evctx.fillStyle = evg;
        evctx.fillRect(0, 0, 512, 256);
        // Warm studio softbox panels for crisp gold/bronze specular reflections
        const softboxes: Array<[number, number, number, string]> = [
          [110, 62, 54, 'rgba(255,220,150,0.92)'],
          [385, 72, 62, 'rgba(255,190,105,0.72)'],
          [256, 36, 48, 'rgba(215,225,255,0.58)'],
        ];
        softboxes.forEach(([sx, sy, sr, col]) => {
          const rg = evctx.createRadialGradient(sx, sy, 2, sx, sy, sr);
          rg.addColorStop(0, col);
          rg.addColorStop(1, 'rgba(0,0,0,0)');
          evctx.fillStyle = rg;
          evctx.beginPath();
          evctx.arc(sx, sy, sr, 0, Math.PI * 2);
          evctx.fill();
        });
        const envTex = new THREE.CanvasTexture(envCanvas);
        envTex.mapping = THREE.EquirectangularReflectionMapping;
        envTex.encoding = THREE.sRGBEncoding;
        const envRT = pmrem.fromEquirectangular(envTex);
        scene.environment = envRT.texture;
        envTex.dispose();
        pmrem.dispose();

        const camera = new THREE.PerspectiveCamera(
          42,
          container.clientWidth / Math.max(1, container.clientHeight),
          0.1,
          120
        );

        // Studio lighting mood preserved, angled gently so zero vertical specular stripe splits face!
        const hemi = new THREE.HemisphereLight(0xffdfb0, 0x24262e, 0.62);
        scene.add(hemi);

        const keyLight = new THREE.DirectionalLight(0xffdfa8, 1.72);
        keyLight.position.set(6.5, 10.5, 6.2);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(2048, 2048);
        keyLight.shadow.camera.near = 2;
        keyLight.shadow.camera.far = 32;
        const sd = 12;
        keyLight.shadow.camera.left = -sd;
        keyLight.shadow.camera.right = sd;
        keyLight.shadow.camera.top = sd;
        keyLight.shadow.camera.bottom = -sd;
        keyLight.shadow.bias = -0.0006;
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0x88a8df, 1.05);
        rimLight.position.set(-7.5, 6.2, -6.5);
        scene.add(rimLight);

        const floorGlowLight = new THREE.PointLight(0xff9c1c, 2.0, 8.5);
        floorGlowLight.position.set(0, 0.45, 0.4);
        scene.add(floorGlowLight);

        const textures = createTextures(THREE);
        const arenaData = buildArena(THREE, textures);
        scene.add(arenaData.arena);
        const rig = buildAthravRig(THREE, textures);
        scene.add(rig.root);

        // VFX Pools (preserved)
        const flameSprites: Array<{
          sprite: any;
          vx: number;
          vy: number;
          vz: number;
          life: number;
          maxLife: number;
          baseScale: number;
        }> = [];
        const tempVFX: Array<{
          mesh: any;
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

        const emberCount = 150;
        const emberPos = new Float32Array(emberCount * 3);
        const emberSpeed = new Float32Array(emberCount);
        for (let i = 0; i < emberCount; i++) {
          emberPos[i * 3] = (Math.random() - 0.5) * 14;
          emberPos[i * 3 + 1] = Math.random() * 7.5;
          emberPos[i * 3 + 2] = (Math.random() - 0.5) * 14;
          emberSpeed[i] = 0.35 + Math.random() * 0.9;
        }
        const emberGeo = new THREE.BufferGeometry();
        emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
        const emberPoints = new THREE.Points(
          emberGeo,
          new THREE.PointsMaterial({
            map: textures.sparkTex,
            size: 0.22,
            color: 0xffc65a,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        scene.add(emberPoints);

        const spawnFlamePuff = (pos: any, vel: [number, number, number], size: number, life: number, tint = 0xffb33a) => {
          const mat = new THREE.SpriteMaterial({
            map: textures.flameSpriteTex,
            color: tint,
            transparent: true,
            opacity: 0.84,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const s = new THREE.Sprite(mat);
          s.position.copy(pos);
          s.scale.set(size, size * 1.25, 1);
          scene.add(s);
          flameSprites.push({
            sprite: s,
            vx: vel[0],
            vy: vel[1],
            vz: vel[2],
            life: 0,
            maxLife: life,
            baseScale: size,
          });
        };

        const spawnShockwave = (x: number, y: number, z: number, startR: number, endR: number, dur: number, color = 0xffb433) => {
          const mesh = new THREE.Mesh(
            new THREE.RingGeometry(0.65, 1.0, 48),
            new THREE.MeshBasicMaterial({
              color,
              transparent: true,
              opacity: 0.92,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          mesh.rotation.x = -Math.PI / 2;
          mesh.position.set(x, y, z);
          scene.add(mesh);
          tempVFX.push({
            mesh,
            vx: 0, vy: 0, vz: 0, rotX: 0, rotY: 0, rotZ: 0,
            life: 0, maxLife: dur, gravity: 0,
            scaleStart: startR, scaleEnd: endR, fadeOpacity: 0.92,
          });
        };

        const spawnSonicRing = (x: number, y: number, z: number, yaw: number, speed: number, endScale: number) => {
          const mesh = new THREE.Mesh(
            new THREE.TorusGeometry(0.9, 0.14, 10, 32),
            new THREE.MeshBasicMaterial({
              color: 0xffd058,
              transparent: true,
              opacity: 0.9,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          mesh.position.set(x, y, z);
          mesh.rotation.y = yaw;
          scene.add(mesh);
          tempVFX.push({
            mesh,
            vx: Math.sin(yaw) * speed,
            vy: 0,
            vz: Math.cos(yaw) * speed,
            rotX: 0, rotY: 0, rotZ: 0.8,
            life: 0, maxLife: 0.82, gravity: 0,
            scaleStart: 0.7, scaleEnd: endScale, fadeOpacity: 0.9,
          });
        };

        const spawnSlashArc = (x: number, y: number, z: number, yaw: number, tiltZ: number, radius: number, color = 0xffbd3a) => {
          const geo = createCrescentSlashGeo(THREE, radius, radius * 0.56, Math.PI * 0.92);
          const mesh = new THREE.Mesh(
            geo,
            new THREE.MeshBasicMaterial({
              color,
              transparent: true,
              opacity: 0.95,
              side: THREE.DoubleSide,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          mesh.position.set(x, y, z);
          mesh.rotation.set(0, yaw - Math.PI / 2, tiltZ);
          scene.add(mesh);
          tempVFX.push({
            mesh,
            vx: Math.sin(yaw) * 2.2,
            vy: 0.25,
            vz: Math.cos(yaw) * 2.2,
            rotX: 0, rotY: 1.6, rotZ: 0,
            life: 0, maxLife: 0.34, gravity: 0,
            scaleStart: 0.85, scaleEnd: 1.38, fadeOpacity: 0.95,
          });
        };

        const debrisGeo = new THREE.DodecahedronGeometry(0.24, 0);
        const debrisMat = new THREE.MeshStandardMaterial({ color: 0x2d2b30, roughness: 0.85 });
        const spawnDebrisBurst = (x: number, z: number, count: number, power = 1) => {
          for (let i = 0; i < count; i++) {
            const m = new THREE.Mesh(debrisGeo, debrisMat);
            const a = Math.random() * Math.PI * 2;
            const r = 0.5 + Math.random() * 1.4;
            m.position.set(x + Math.cos(a) * r, 0.2, z + Math.sin(a) * r);
            m.castShadow = true;
            scene.add(m);
            tempVFX.push({
              mesh: m,
              vx: Math.cos(a) * (3 + Math.random() * 5) * power,
              vy: (4.5 + Math.random() * 5.5) * power,
              vz: Math.sin(a) * (3 + Math.random() * 5) * power,
              rotX: Math.random() * 8, rotY: Math.random() * 8, rotZ: Math.random() * 8,
              life: 0, maxLife: 0.9 + Math.random() * 0.45, gravity: 18,
              scaleStart: 0.7 + Math.random() * 0.9, scaleEnd: 0.05, fadeOpacity: 1,
            });
          }
        };

        const spawnCrackDecal = (x: number, z: number, size: number, life = 2.8) => {
          const m = new THREE.Mesh(
            new THREE.PlaneGeometry(size, size),
            new THREE.MeshBasicMaterial({
              map: textures.groundCrackTex,
              transparent: true,
              opacity: 0.95,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          m.rotation.x = -Math.PI / 2;
          m.rotation.z = Math.random() * Math.PI * 2;
          m.position.set(x, 0.02, z);
          scene.add(m);
          tempVFX.push({
            mesh: m,
            vx: 0, vy: 0, vz: 0, rotX: 0, rotY: 0, rotZ: 0,
            life: 0, maxLife: life, gravity: 0,
            scaleStart: 0.35, scaleEnd: 1.05, fadeOpacity: 0.95,
          });
        };

        let popupId = 1;
        const projVec = new THREE.Vector3();
        const dealDamage = (cx: number, cz: number, radius: number, dmg: number, knock = 5, crit = false) => {
          if (!optsRef.current.dummiesVisible) return;
          let hitAny = false;
          arenaData.sentinels.forEach((s) => {
            const dx = s.group.position.x - cx;
            const dz = s.group.position.z - cz;
            const dist = Math.hypot(dx, dz);
            if (dist <= radius) {
              hitAny = true;
              const inv = dist > 0.05 ? 1 / dist : 1;
              s.vx += (dist > 0.05 ? dx * inv : Math.sin(state.yaw)) * knock;
              s.vz += (dist > 0.05 ? dz * inv : Math.cos(state.yaw)) * knock;
              s.flash = 1.0;
              s.hp = Math.max(0, s.hp - dmg);
              if (s.hp <= 0) {
                spawnDebrisBurst(s.group.position.x, s.group.position.z, 10, 0.85);
                s.hp = s.maxHp;
              }
              projVec.set(s.group.position.x + (Math.random() - 0.5) * 0.6, 3.6, s.group.position.z);
              projVec.project(camera);
              const px = (projVec.x * 0.5 + 0.5) * container.clientWidth;
              const py = (-projVec.y * 0.5 + 0.5) * container.clientHeight;
              const curId = popupId++;
              setPopups((prev) => [...prev.slice(-10), { id: curId, text: `${dmg}${crit ? '!' : ''}`, x: px, y: py, crit }]);
              window.setTimeout(() => {
                if (!disposed) setPopups((prev) => prev.filter((p) => p.id !== curId));
              }, 760);
            }
          });
          if (hitAny) {
            state.combo += 1;
            state.comboTimer = 2.6;
            setComboCount(state.combo);
            state.fury = clamp(state.fury + (crit ? 14 : 6), 0, 100);
            setFury(Math.round(state.fury));
          }
        };

        const state = {
          px: 0,
          pz: 0,
          yaw: 0,
          vx: 0,
          vz: 0,
          vy: 0,
          move: 'idle' as 'idle' | 'combo1' | 'combo2' | 'combo3' | 'leap' | 'barrage' | 'ultimate',
          moveTime: 0,
          comboStep: 0,
          comboResetTimer: 0,
          leapImpacted: false,
          barrageTick: 0,
          ultBurstDone: false,
          ultSlamDone: false,
          awakenedTimer: 0,
          fury: 35,
          combo: 0,
          comboTimer: 0,
          hitStop: 0,
          shake: 0,
          cooldowns: { leap: 0, barrage: 0, ultimate: 0 },
          camTheta: 0.14,
          camPhi: 0.16,
          camDist: 7.4,
          targetTheta: 0.14,
          targetPhi: 0.16,
          targetDist: 7.4,
          camLookY: 2.05,
          targetLookY: 2.05,
        };

        const keys = new Set<string>();
        const worldPosTmp = new THREE.Vector3();

        const triggerMove = (move: 'combo' | 'leap' | 'barrage' | 'ultimate') => {
          const isAwakened = state.awakenedTimer > 0;
          if (move === 'combo') {
            if (state.move === 'leap' || state.move === 'ultimate') return;
            state.comboStep = (state.comboStep % 3) + 1;
            state.move = `combo${state.comboStep}` as any;
            state.moveTime = 0;
            state.comboResetTimer = 0.85;
            setActiveMoveLabel(
              state.comboStep === 1 ? 'SOLAR HOOK' : state.comboStep === 2 ? 'GOLDEN UPPERCUT' : 'LION CROSS SLAM'
            );
            audioRef.current?.playSwipe(0.9 + state.comboStep * 0.15);
            const fx = state.px + Math.sin(state.yaw) * 2.1;
            const fz = state.pz + Math.cos(state.yaw) * 2.1;
            spawnSlashArc(
              fx,
              1.9 + (state.comboStep === 2 ? 0.45 : 0),
              fz,
              state.yaw,
              state.comboStep === 1 ? 0.4 : state.comboStep === 2 ? -0.9 : 0.0,
              isAwakened ? 2.8 : 2.1,
              state.comboStep === 3 ? 0xffe066 : 0xffaa22
            );
            if (state.comboStep === 3) {
              spawnShockwave(fx, 0.18, fz, 0.6, 3.8, 0.42);
              audioRef.current?.playImpact(false);
              state.shake = Math.max(state.shake, 0.35);
              dealDamage(fx, fz, 3.6, isAwakened ? 165 : 95, 7, true);
            } else {
              dealDamage(fx, fz, 2.9, isAwakened ? 92 : 54, 4, false);
            }
            return;
          }

          if (state.cooldowns[move] > 0) return;

          if (move === 'leap') {
            state.move = 'leap';
            state.moveTime = 0;
            state.vy = 11.2;
            state.leapImpacted = false;
            state.cooldowns.leap = ABILITY_COOLDOWNS.leap;
            setActiveMoveLabel("LION'S METEOR LEAP");
            audioRef.current?.playSwipe(0.75);
            spawnShockwave(state.px, 0.16, state.pz, 0.6, 3.6, 0.4);
          } else if (move === 'barrage') {
            state.move = 'barrage';
            state.moveTime = 0;
            state.barrageTick = 0;
            state.cooldowns.barrage = ABILITY_COOLDOWNS.barrage;
            setActiveMoveLabel('SOLAR CLAW BARRAGE');
            audioRef.current?.playSwipe(1.1);
          } else if (move === 'ultimate') {
            state.move = 'ultimate';
            state.moveTime = 0;
            state.ultBurstDone = false;
            state.ultSlamDone = false;
            state.cooldowns.ultimate = ABILITY_COOLDOWNS.ultimate;
            state.awakenedTimer = 12.0;
            state.fury = 100;
            setFury(100);
            setAwakened(true);
            setActiveMoveLabel('GOLDEN SOVEREIGN AWAKENING');
            audioRef.current?.playAwakenChord();
            state.targetDist = Math.max(state.targetDist, 9.2);
          }
        };

        const setCamPreset = (preset: CameraPreset) => {
          if (preset === 'hero') {
            state.targetTheta = 0.14; state.targetPhi = 0.16; state.targetDist = 7.4; state.targetLookY = 2.05;
          } else if (preset === 'arena') {
            state.targetTheta = 0.65; state.targetPhi = 0.46; state.targetDist = 14.5; state.targetLookY = 1.6;
          } else if (preset === 'closeup') {
            state.targetTheta = 0.08; state.targetPhi = 0.09; state.targetDist = 4.25; state.targetLookY = 2.95;
          } else if (preset === 'back') {
            state.targetTheta = Math.PI - 0.18; state.targetPhi = 0.22; state.targetDist = 7.8; state.targetLookY = 2.25;
          }
        };

        const resetArena = () => {
          state.px = 0; state.pz = 0; state.yaw = 0; state.vy = 0;
          state.move = 'idle'; state.moveTime = 0; state.awakenedTimer = 0;
          state.combo = 0;
          setAwakened(false);
          setActiveMoveLabel('STANCE READY');
          arenaData.sentinels.forEach((s) => {
            s.group.position.set(s.homeX, 0, s.homeZ);
            s.vx = 0; s.vz = 0; s.tiltX = 0; s.tiltZ = 0; s.hp = s.maxHp;
          });
          setCamPreset('hero');
        };

        apiRef.current = { triggerMove, setCameraPreset: setCamPreset, resetArena };

        let dragging = false;
        let lastX = 0;
        let lastY = 0;
        let downX = 0;
        let downY = 0;
        let pinchDist = 0;

        const onPointerDown = (e: MouseEvent) => {
          audioRef.current?.unlock();
          dragging = true;
          lastX = downX = e.clientX;
          lastY = downY = e.clientY;
        };
        const onPointerMove = (e: MouseEvent) => {
          if (!dragging) return;
          const dx = e.clientX - lastX;
          const dy = e.clientY - lastY;
          lastX = e.clientX;
          lastY = e.clientY;
          state.targetTheta -= dx * 0.0075;
          state.targetPhi = clamp(state.targetPhi + dy * 0.006, 0.03, 1.18);
        };
        const onPointerUp = (e: MouseEvent) => {
          if (dragging && Math.hypot(e.clientX - downX, e.clientY - downY) < 6) {
            triggerMove('combo');
          }
          dragging = false;
        };
        const onWheel = (e: WheelEvent) => {
          e.preventDefault();
          state.targetDist = clamp(state.targetDist + e.deltaY * 0.008, 3.2, 21.0);
        };

        const onTouchStart = (e: TouchEvent) => {
          audioRef.current?.unlock();
          if (e.touches.length === 1) {
            dragging = true;
            lastX = e.touches[0].clientX;
            lastY = e.touches[0].clientY;
          } else if (e.touches.length === 2) {
            dragging = false;
            pinchDist = Math.hypot(
              e.touches[0].clientX - e.touches[1].clientX,
              e.touches[0].clientY - e.touches[1].clientY
            );
          }
        };
        const onTouchMove = (e: TouchEvent) => {
          if (e.touches.length === 1 && dragging) {
            const dx = e.touches[0].clientX - lastX;
            const dy = e.touches[0].clientY - lastY;
            lastX = e.touches[0].clientX;
            lastY = e.touches[0].clientY;
            state.targetTheta -= dx * 0.008;
            state.targetPhi = clamp(state.targetPhi + dy * 0.006, 0.03, 1.18);
          } else if (e.touches.length === 2) {
            const nd = Math.hypot(
              e.touches[0].clientX - e.touches[1].clientX,
              e.touches[0].clientY - e.touches[1].clientY
            );
            state.targetDist = clamp(state.targetDist - (nd - pinchDist) * 0.02, 3.2, 21.0);
            pinchDist = nd;
          }
        };
        const onTouchEnd = () => {
          dragging = false;
        };

        const onKeyDown = (e: KeyboardEvent) => {
          if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
            e.preventDefault();
          }
          audioRef.current?.unlock();
          keys.add(e.code);
          if (e.repeat) return;
          if (e.code === 'Space') triggerMove('combo');
          else if (e.code === 'KeyE') triggerMove('leap');
          else if (e.code === 'KeyF') triggerMove('barrage');
          else if (e.code === 'KeyL') triggerMove('ultimate');
        };
        const onKeyUp = (e: KeyboardEvent) => {
          keys.delete(e.code);
        };

        const onResize = () => {
          if (!container) return;
          const w = container.clientWidth;
          const h = Math.max(1, container.clientHeight);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        };

        const dom = renderer.domElement;
        dom.addEventListener('mousedown', onPointerDown);
        window.addEventListener('mousemove', onPointerMove);
        window.addEventListener('mouseup', onPointerUp);
        dom.addEventListener('wheel', onWheel, { passive: false });
        dom.addEventListener('touchstart', onTouchStart, { passive: true });
        dom.addEventListener('touchmove', onTouchMove, { passive: true });
        dom.addEventListener('touchend', onTouchEnd);
        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        window.addEventListener('resize', onResize);

        cleanupFns.push(() => {
          dom.removeEventListener('mousedown', onPointerDown);
          window.removeEventListener('mousemove', onPointerMove);
          window.removeEventListener('mouseup', onPointerUp);
          dom.removeEventListener('wheel', onWheel);
          dom.removeEventListener('touchstart', onTouchStart);
          dom.removeEventListener('touchmove', onTouchMove);
          dom.removeEventListener('touchend', onTouchEnd);
          window.removeEventListener('keydown', onKeyDown);
          window.removeEventListener('keyup', onKeyUp);
          window.removeEventListener('resize', onResize);
        });

        setLoading(false);

        let lastTime = performance.now();
        let elapsed = 0;
        let flameTimer = 0;
        let py = 0;
        let roarIntensity = 0;

        const animate = (now: number) => {
          rafId = requestAnimationFrame(animate);
          const rawDt = Math.min((now - lastTime) / 1000, 0.05);
          lastTime = now;

          if (state.hitStop > 0) {
            state.hitStop = Math.max(0, state.hitStop - rawDt);
            renderer.render(scene, camera);
            return;
          }

          const dt = rawDt * (optsRef.current.slowMo ? 0.35 : 1.0);
          elapsed += dt;

          (['leap', 'barrage', 'ultimate'] as const).forEach((k) => {
            if (state.cooldowns[k] > 0) {
              state.cooldowns[k] = Math.max(0, state.cooldowns[k] - dt);
            }
            const frac = state.cooldowns[k] / ABILITY_COOLDOWNS[k];
            const bar = cdBarRefs.current[k];
            const txt = cdTextRefs.current[k];
            if (bar) bar.style.height = `${frac * 100}%`;
            if (txt) txt.textContent = state.cooldowns[k] > 0.05 ? state.cooldowns[k].toFixed(1) : '';
          });

          if (state.comboTimer > 0) {
            state.comboTimer -= dt;
            if (state.comboTimer <= 0) {
              state.combo = 0;
              setComboCount(0);
            }
          }
          if (state.awakenedTimer > 0) {
            state.awakenedTimer -= dt;
            if (state.awakenedTimer <= 0) {
              setAwakened(false);
              setActiveMoveLabel('STANCE READY');
            }
          }
          const isAwakened = state.awakenedTimer > 0;

          arenaData.sentinels.forEach((s) => {
            s.group.visible = optsRef.current.dummiesVisible;
          });

          let moveX = 0;
          let moveZ = 0;
          if (keys.has('KeyW') || keys.has('ArrowUp')) moveZ -= 1;
          if (keys.has('KeyS') || keys.has('ArrowDown')) moveZ += 1;
          if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
          if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
          const moving = (moveX !== 0 || moveZ !== 0) && state.move !== 'ultimate';

          if (moving) {
            const len = Math.hypot(moveX, moveZ);
            moveX /= len;
            moveZ /= len;
            const sinT = Math.sin(state.camTheta);
            const cosT = Math.cos(state.camTheta);
            const dirX = moveX * cosT + moveZ * sinT;
            const dirZ = -moveX * sinT + moveZ * cosT;
            const speed = isAwakened ? 7.8 : 5.8;
            state.px += dirX * speed * dt;
            state.pz += dirZ * speed * dt;
            const rDist = Math.hypot(state.px, state.pz);
            if (rDist > 13.5) {
              state.px = (state.px / rDist) * 13.5;
              state.pz = (state.pz / rDist) * 13.5;
            }
            const targetYaw = Math.atan2(dirX, dirZ);
            let diff = targetYaw - state.yaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            state.yaw += diff * Math.min(1, dt * 11);
          }

          arenaData.heroCrack.position.x = damp(arenaData.heroCrack.position.x, state.px, 6, dt);
          arenaData.heroCrack.position.z = damp(arenaData.heroCrack.position.z, state.pz, 6, dt);
          arenaData.heroCrackMat.opacity = (isAwakened ? 1.0 : 0.85) + Math.sin(elapsed * 4) * 0.12;
          floorGlowLight.position.set(state.px, 0.5, state.pz + 0.3);
          floorGlowLight.intensity = (isAwakened ? 3.5 : 2.0) + Math.sin(elapsed * 7) * 0.35;

          arenaData.mandala.position.set(state.px, 0.028, state.pz);
          arenaData.mandala.rotation.z += dt * (isAwakened ? 0.55 : 0.12);
          arenaData.mandalaMat.opacity = damp(arenaData.mandalaMat.opacity, isAwakened ? 0.88 : 0.0, 5, dt);

          state.moveTime += dt;
          let targetHipsY = 1.38;
          let targetTorsoRx = 0.05;
          let targetTorsoRy = 0;
          let targetHeadRx = 0;
          let targetHeadRy = 0;
          let lArmRx = 0.18, lArmRz = -0.22, lForeRx = -0.58;
          let rArmRx = 0.18, rArmRz = 0.22, rForeRx = -0.58;
          let lLegRx = -0.05, rLegRx = 0.05;
          let lShinRx = 0.05, rShinRx = 0.05;
          // Lion Spirit hovering majestically over right-rear shoulder (scaled ~1.5x-1.7x hero head!)
          let spiritTargetX = 1.26, spiritTargetY = 3.24, spiritTargetZ = -0.96;
          let spiritTargetScale = isAwakened ? 1.28 : 1.02;
          let spiritJawOpen = 0.52 + Math.sin(elapsed * 2.2) * 0.06;
          let targetRoarIntensity = isAwakened ? 0.45 : 0.0;
          let capeBillow = moving ? 0.6 : 0.18;

          if (state.move === 'idle') {
            const br = Math.sin(elapsed * 2.3);
            if (moving) {
              const stride = Math.sin(elapsed * 10.5);
              targetHipsY = 1.36 + Math.abs(Math.cos(elapsed * 10.5)) * 0.1;
              targetTorsoRx = 0.22;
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
              lLegRx = -0.06;
              rLegRx = -0.04;
            }
          } else if (state.move === 'combo1') {
            const p = clamp(state.moveTime / 0.32, 0, 1);
            targetTorsoRy = lerp(-0.5, 0.72, Math.sin(p * Math.PI * 0.8));
            lArmRx = -1.48; lArmRz = -0.15; lForeRx = -0.85;
            rArmRx = 0.35; rArmRz = 0.4; rForeRx = -0.7;
            capeBillow = 0.85;
            if (state.moveTime > 0.34) state.move = 'idle';
          } else if (state.move === 'combo2') {
            const p = clamp(state.moveTime / 0.34, 0, 1);
            targetTorsoRy = lerp(0.55, -0.75, Math.sin(p * Math.PI * 0.85));
            targetTorsoRx = -0.12;
            rArmRx = -2.25; rArmRz = 0.1; rForeRx = -0.5;
            lArmRx = 0.4; lArmRz = -0.45;
            capeBillow = 0.9;
            if (state.moveTime > 0.36) state.move = 'idle';
          } else if (state.move === 'combo3') {
            const p = clamp(state.moveTime / 0.46, 0, 1);
            targetTorsoRx = 0.38 * Math.sin(p * Math.PI);
            lArmRx = -1.65; rArmRx = -1.65;
            lArmRz = 0.15; rArmRz = -0.15;
            lForeRx = -0.2; rForeRx = -0.2;
            spiritTargetZ = 0.65; spiritTargetScale = 1.24; spiritJawOpen = 0.72;
            targetRoarIntensity = 0.65;
            capeBillow = 1.3;
            if (state.moveTime > 0.48) state.move = 'idle';
          } else if (state.move === 'leap') {
            state.vy -= 26.5 * dt;
            py += state.vy * dt;
            if (py > 0) {
              state.px += Math.sin(state.yaw) * 4.4 * dt;
              state.pz += Math.cos(state.yaw) * 4.4 * dt;
              targetTorsoRx = state.vy > 0 ? -0.24 : 0.48;
              rArmRx = state.vy > 0 ? -2.4 : -1.5;
              lArmRx = state.vy > 0 ? -1.4 : 0.6;
              lLegRx = -0.6; rLegRx = 0.5;
              capeBillow = 1.6;
              spiritTargetY = 3.55; spiritTargetScale = 1.18;
            } else {
              py = 0;
              state.vy = 0;
              if (!state.leapImpacted) {
                state.leapImpacted = true;
                audioRef.current?.playImpact(true);
                state.hitStop = 0.065;
                state.shake = 0.92;
                spawnCrackDecal(state.px, state.pz, isAwakened ? 9.5 : 7.0, 3.8);
                spawnShockwave(state.px, 0.18, state.pz, 0.8, isAwakened ? 10.5 : 7.8, 0.65);
                spawnShockwave(state.px, 0.3, state.pz, 0.5, isAwakened ? 8.2 : 5.6, 0.52, 0xffe885);
                spawnDebrisBurst(state.px, state.pz, 18, isAwakened ? 1.35 : 1.0);
                dealDamage(state.px, state.pz, isAwakened ? 8.5 : 6.5, isAwakened ? 260 : 165, 11, true);
                for (let i = 0; i < 16; i++) {
                  const a = (i / 16) * Math.PI * 2;
                  spawnFlamePuff(
                    new THREE.Vector3(state.px + Math.cos(a) * 1.2, 0.4, state.pz + Math.sin(a) * 1.2),
                    [Math.cos(a) * 5.2, 2.2 + Math.random() * 2.5, Math.sin(a) * 5.2],
                    1.45,
                    0.55
                  );
                }
              }
              targetHipsY = 0.95;
              targetTorsoRx = 0.52;
              rArmRx = -0.82; rForeRx = -0.18;
              lArmRx = 0.55; lArmRz = -0.68;
              lLegRx = -0.95; lShinRx = 1.1;
              rLegRx = 0.65; rShinRx = 0.9;
              capeBillow = 1.25;
              if (state.moveTime > 1.25) {
                state.move = 'idle';
                setActiveMoveLabel('STANCE READY');
              }
            }
          } else if (state.move === 'barrage') {
            const p = state.moveTime;
            targetTorsoRx = 0.26;
            const flur = Math.sin(p * 42);
            targetTorsoRy = flur * 0.35;
            lArmRx = -1.42 + flur * 0.45; lForeRx = -0.35;
            rArmRx = -1.42 - flur * 0.45; rForeRx = -0.35;
            capeBillow = 1.4;
            spiritJawOpen = 0.68;
            targetRoarIntensity = 0.5;
            if (p < 1.0 && p - state.barrageTick > 0.085) {
              state.barrageTick = p;
              audioRef.current?.playSwipe(1.15 + Math.random() * 0.4);
              const bx = state.px + Math.sin(state.yaw) * 2.7;
              const bz = state.pz + Math.cos(state.yaw) * 2.7;
              spawnSlashArc(
                bx + (Math.random() - 0.5) * 1.4,
                1.3 + Math.random() * 1.6,
                bz + (Math.random() - 0.5) * 1.4,
                state.yaw,
                (Math.random() - 0.5) * 2.2,
                1.8 + Math.random() * 0.8,
                Math.random() > 0.35 ? 0xffaa22 : 0xfff099
              );
              spawnFlamePuff(
                new THREE.Vector3(bx + (Math.random() - 0.5) * 1.2, 1.9 + (Math.random() - 0.5), bz),
                [Math.sin(state.yaw) * 8, Math.random() * 2, Math.cos(state.yaw) * 8],
                1.05,
                0.35
              );
              state.shake = Math.max(state.shake, 0.22);
              dealDamage(bx, bz, 4.2, isAwakened ? 42 : 26, 2.2, false);
            }
            if (p > 1.05 && state.barrageTick < 99) {
              state.barrageTick = 99;
              audioRef.current?.playImpact(true);
              state.shake = 0.72;
              const fx = state.px + Math.sin(state.yaw) * 3.0;
              const fz = state.pz + Math.cos(state.yaw) * 3.0;
              spawnShockwave(fx, 0.2, fz, 0.7, 5.5, 0.45);
              spawnDebrisBurst(fx, fz, 10, 0.85);
              dealDamage(fx, fz, 4.8, isAwakened ? 190 : 120, 10, true);
            }
            if (p > 1.35) {
              state.move = 'idle';
              setActiveMoveLabel('STANCE READY');
            }
          } else if (state.move === 'ultimate') {
            const p = state.moveTime;
            capeBillow = 2.4;
            if (p < 0.65) {
              targetHipsY = 1.22;
              targetTorsoRx = 0.22;
              lArmRx = -1.15; lArmRz = 0.55; lForeRx = -1.1;
              rArmRx = -1.15; rArmRz = -0.55; rForeRx = -1.1;
              spiritTargetScale = 1.45;
              spiritJawOpen = 0.4;
              targetRoarIntensity = 0.55;
            } else {
              targetHipsY = 1.5 + Math.sin(p * 12) * 0.04;
              targetTorsoRx = -0.22;
              targetHeadRx = -0.18;
              lArmRx = -0.2; lArmRz = -1.35; lForeRx = -0.15;
              rArmRx = -0.2; rArmRz = 1.35; rForeRx = -0.15;
              spiritTargetX = 0.1;
              spiritTargetY = 4.1;
              spiritTargetZ = -1.15;
              spiritTargetScale = 1.85;
              spiritJawOpen = 0.86;
              targetRoarIntensity = 1.15;
              if (!state.ultBurstDone) {
                state.ultBurstDone = true;
                state.hitStop = 0.08;
                state.shake = 1.18;
                spawnCrackDecal(state.px, state.pz, 12.5, 6.0);
                spawnShockwave(state.px, 0.2, state.pz, 0.8, 16.0, 0.95, 0xffe066);
                spawnShockwave(state.px, 0.5, state.pz, 0.6, 12.5, 0.72, 0xff9812);
                spawnDebrisBurst(state.px, state.pz, 26, 1.45);
                dealDamage(state.px, state.pz, 10.5, 480, 16, true);
                for (let i = 0; i < 24; i++) {
                  const a = (i / 24) * Math.PI * 2;
                  spawnFlamePuff(
                    new THREE.Vector3(state.px + Math.cos(a) * 1.8, 0.6, state.pz + Math.sin(a) * 1.8),
                    [Math.cos(a) * 6.5, 5.5 + Math.random() * 5.0, Math.sin(a) * 6.5],
                    1.85,
                    0.85,
                    i % 2 === 0 ? 0xffe888 : 0xff9a1a
                  );
                }
              }
            }
            if (p > 1.85) {
              state.move = 'idle';
              setActiveMoveLabel('AWAKENED SOVEREIGN');
            }
          }

          rig.root.position.set(state.px, py, state.pz);
          rig.root.rotation.y = state.yaw;
          rig.hips.position.y = damp(rig.hips.position.y, targetHipsY, 14, dt);
          rig.torso.rotation.x = damp(rig.torso.rotation.x, targetTorsoRx, 14, dt);
          rig.torso.rotation.y = damp(rig.torso.rotation.y, targetTorsoRy, 14, dt);
          rig.head.rotation.x = damp(rig.head.rotation.x, targetHeadRx, 12, dt);
          rig.head.rotation.y = damp(rig.head.rotation.y, targetHeadRy, 12, dt);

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

          // Cape cloth wave simulation (preserved!)
          const capePos = rig.capeGeo.attributes.position;
          const base = rig.capeBasePositions;
          for (let i = 0; i < capePos.count; i++) {
            const bx = base[i * 3];
            const by = base[i * 3 + 1];
            const bz = base[i * 3 + 2];
            const hang = clamp(-by / 2.38, 0, 1);
            const wave =
              Math.sin(elapsed * (3.6 + capeBillow * 3.0) - hang * 4.5 + bx * 1.4) * (0.14 + capeBillow * 0.28) * hang;
            const sway = Math.cos(elapsed * 2.1 + hang * 2.2) * 0.08 * hang;
            capePos.setXYZ(i, bx + sway, by, bz - hang * (0.12 + capeBillow * 0.42) + wave);
          }
          capePos.needsUpdate = true;
          rig.capeGeo.computeVertexNormals();

          // Animate OVERHAULED Spectral Roaring Lion Spirit!
          roarIntensity = damp(roarIntensity, targetRoarIntensity, 7, dt);
          rig.spiritGroup.visible = optsRef.current.spiritVisible;
          rig.spiritGroup.position.x = damp(rig.spiritGroup.position.x, spiritTargetX, 7, dt);
          rig.spiritGroup.position.y = damp(
            rig.spiritGroup.position.y,
            spiritTargetY + Math.sin(elapsed * 1.75) * 0.12,
            7,
            dt
          );
          rig.spiritGroup.position.z = damp(rig.spiritGroup.position.z, spiritTargetZ, 7, dt);
          const curScale = damp(rig.spiritGroup.scale.x, spiritTargetScale, 6, dt);
          rig.spiritGroup.scale.setScalar(curScale);
          rig.spiritLion.jawGroup.rotation.x = damp(rig.spiritLion.jawGroup.rotation.x, spiritJawOpen, 10, dt);
          rig.spiritLion.update(elapsed, dt, roarIntensity, isAwakened);

          // Glowing gauntlets & strict eye-only emissive pulse (ZERO face blowout!)
          const firePulse = 1 + Math.sin(elapsed * 16) * 0.18 + (isAwakened ? 0.75 : 0);
          rig.leftArm.fistLight.intensity = 1.45 * firePulse;
          rig.rightArm.fistLight.intensity = 1.45 * firePulse;
          rig.chestLight.intensity = (isAwakened ? 1.15 : 0.55) + Math.sin(elapsed * 6) * 0.12;
          rig.goldGlowMat.emissiveIntensity = isAwakened ? 2.6 : 1.55;
          rig.faceDecalMat.emissiveIntensity = (isAwakened ? 1.85 : 1.45) + Math.sin(elapsed * 4.5) * 0.12;

          // Persistent blazing flames strictly on gauntlets (subtle warm wisp on lion neck only!)
          flameTimer += dt;
          if (flameTimer >= 0.028) {
            flameTimer = 0;
            const hands = [rig.leftArm.flameAnchor, rig.rightArm.flameAnchor];
            hands.forEach((anchor) => {
              anchor.getWorldPosition(worldPosTmp);
              spawnFlamePuff(
                worldPosTmp.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.36, (Math.random() - 0.5) * 0.28, (Math.random() - 0.5) * 0.36)),
                [(Math.random() - 0.5) * 0.7, 1.35 + Math.random() * 1.15, (Math.random() - 0.5) * 0.7],
                (isAwakened ? 0.88 : 0.62) + Math.random() * 0.28,
                0.38 + Math.random() * 0.18,
                Math.random() > 0.35 ? 0xffb32c : 0xffdf7a
              );
            });
            // Very gentle amber plasma drift behind the lion spirit neck so face stays crystal clear
            if (optsRef.current.spiritVisible && Math.random() < 0.24) {
              rig.spiritGroup.getWorldPosition(worldPosTmp);
              spawnFlamePuff(
                worldPosTmp.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.6, -0.5 + (Math.random() - 0.5) * 0.9, -1.35)),
                [(Math.random() - 0.5) * 0.4, 0.75 + Math.random() * 0.6, -0.3],
                0.78 + Math.random() * 0.35,
                0.55,
                0xd96b08
              );
            }
          }

          for (let i = flameSprites.length - 1; i >= 0; i--) {
            const f = flameSprites[i];
            f.life += dt;
            if (f.life >= f.maxLife) {
              scene.remove(f.sprite);
              f.sprite.material.dispose();
              flameSprites.splice(i, 1);
              continue;
            }
            const t = f.life / f.maxLife;
            f.sprite.position.x += f.vx * dt;
            f.sprite.position.y += f.vy * dt;
            f.sprite.position.z += f.vz * dt;
            const sc = f.baseScale * (1 - t * 0.52);
            f.sprite.scale.set(sc, sc * 1.35, 1);
            f.sprite.material.opacity = (1 - t) * 0.72;
          }

          for (let i = tempVFX.length - 1; i >= 0; i--) {
            const v = tempVFX[i];
            v.life += dt;
            if (v.life >= v.maxLife) {
              scene.remove(v.mesh);
              if (v.mesh.geometry && v.mesh.geometry !== debrisGeo) v.mesh.geometry.dispose();
              if (v.mesh.material && v.mesh.material !== debrisMat) v.mesh.material.dispose();
              tempVFX.splice(i, 1);
              continue;
            }
            const t = v.life / v.maxLife;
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
            const s = lerp(v.scaleStart, v.scaleEnd, 1 - Math.pow(1 - t, 3));
            v.mesh.scale.setScalar(s);
            if (v.mesh.material && v.mesh.material !== debrisMat) {
              v.mesh.material.opacity = (1 - t) * v.fadeOpacity;
            }
          }

          const ep = emberGeo.attributes.position as any;
          for (let i = 0; i < emberCount; i++) {
            let ey = ep.getY(i) + emberSpeed[i] * dt * (isAwakened ? 2.4 : 1.0);
            if (ey > 7.6) ey = 0.1;
            ep.setY(i, ey);
            ep.setX(i, ep.getX(i) + Math.sin(elapsed + i) * dt * 0.28);
          }
          ep.needsUpdate = true;

          arenaData.brazierLights.forEach((b) => {
            b.light.intensity = 1.2 + Math.sin(elapsed * 9 + b.phase) * 0.28;
            const fs = 2.3 + Math.sin(elapsed * 11 + b.phase) * 0.25;
            b.flame.scale.set(fs, fs * 1.2, 1);
          });

          arenaData.sentinels.forEach((s) => {
            s.group.position.x += s.vx * dt;
            s.group.position.z += s.vz * dt;
            s.vx *= Math.exp(-6.5 * dt);
            s.vz *= Math.exp(-6.5 * dt);
            s.group.position.x = damp(s.group.position.x, s.homeX, 1.3, dt);
            s.group.position.z = damp(s.group.position.z, s.homeZ, 1.3, dt);
            s.core.rotation.y += dt * 1.8;
            s.core.position.y = 3.25 + Math.sin(elapsed * 3 + s.id) * 0.14;
            if (s.flash > 0) {
              s.flash = Math.max(0, s.flash - dt * 5.0);
              s.bodyMat.emissive.setRGB(s.flash * 1.0, s.flash * 0.55, s.flash * 0.08);
            } else {
              s.bodyMat.emissive.setRGB(0, 0, 0);
            }
          });

          if (optsRef.current.autoOrbit) state.targetTheta += dt * 0.35;
          state.camTheta = damp(state.camTheta, state.targetTheta, 8, rawDt);
          state.camPhi = damp(state.camPhi, state.targetPhi, 8, rawDt);
          state.camDist = damp(state.camDist, state.targetDist, 8, rawDt);
          state.camLookY = damp(state.camLookY, state.targetLookY, 8, rawDt);

          state.shake = Math.max(0, state.shake - rawDt * 1.9);
          const sh = state.shake * state.shake * 0.42;
          const shX = (Math.random() - 0.5) * sh;
          const shY = (Math.random() - 0.5) * sh;

          const cx = state.px + Math.sin(state.camTheta) * Math.cos(state.camPhi) * state.camDist + shX;
          const cy = Math.max(0.6, state.camLookY + Math.sin(state.camPhi) * state.camDist) + shY;
          const cz = state.pz + Math.cos(state.camTheta) * Math.cos(state.camPhi) * state.camDist;
          camera.position.set(cx, cy, cz);
          camera.lookAt(state.px, state.camLookY, state.pz);

          renderer.render(scene, camera);
        };

        rafId = requestAnimationFrame(animate);

        cleanupFns.push(() => {
          cancelAnimationFrame(rafId);
          envRT.dispose();
          textures.disposeAll();
          renderer.dispose();
          scene.traverse((obj: any) => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
              if (Array.isArray(obj.material)) obj.material.forEach((m: any) => m.dispose());
              else obj.material.dispose();
            }
          });
        });
      })
      .catch((err) => {
        if (!disposed) {
          setLoadError(err?.message || 'Unable to initialize 3D engine');
          setLoading(false);
        }
      });

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      cleanupFns.forEach((fn) => fn());
      audioRef.current?.dispose();
    };
  }, []);

  const abilities = [
    { id: 'leap' as const, key: 'E', label: 'Meteor Leap', icon: <IconLeap /> },
    { id: 'barrage' as const, key: 'F', label: 'Flame Barrage', icon: <IconBarrage /> },
    { id: 'ultimate' as const, key: 'L', label: 'Lion Awakening', icon: <IconCrown />, ult: true },
  ];

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#111013] select-none font-sans text-amber-50">
      {/* FULL-VIEWPORT THREE.JS CANVAS */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

      {/* SUBTLE CINEMATIC VIGNETTE */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(0,0,0,0) 48%, rgba(8,6,5,0.68) 100%)',
        }}
      />

      {/* AWAKENED GOLDEN BORDER FLASH */}
      {awakened && (
        <div
          className="pointer-events-none absolute inset-0 border-2 border-amber-400/45 transition-opacity duration-500"
          style={{ boxShadow: 'inset 0 0 90px rgba(255,170,25,0.22)' }}
        />
      )}

      {/* PROJECTED 3D DAMAGE POPUPS */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {popups.map((p) => (
          <div
            key={p.id}
            style={{
              left: `${p.x}px`,
              top: `${p.y}px`,
              transform: 'translate(-50%, -100%)',
            }}
            className={`absolute font-black tracking-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] animate-bounce ${
              p.crit ? 'text-2xl sm:text-3xl text-amber-300' : 'text-lg sm:text-xl text-orange-200'
            }`}
          >
            {p.text}
          </div>
        ))}
      </div>

      {/* LOADING SCREEN */}
      {loading && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#121114] gap-4">
          <div className="w-14 h-14 rounded-full border-4 border-amber-500/20 border-t-amber-400 animate-spin" />
          <p className="text-amber-300 tracking-[0.28em] text-xs uppercase font-bold">
            Summoning Golden Lion...
          </p>
        </div>
      )}

      {/* ERROR FALLBACK */}
      {loadError && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#121114] p-6">
          <div className="max-w-sm rounded-2xl border border-amber-500/35 bg-zinc-950/90 p-6 text-center shadow-2xl">
            <h2 className="text-lg font-bold text-amber-300 mb-2">3D Renderer Unavailable</h2>
            <p className="text-xs text-zinc-300">{loadError}</p>
          </div>
        </div>
      )}

      {/* TOP-LEFT HERO NAMEPLATE & FURY METER */}
      <div className="pointer-events-none absolute top-3 left-3 sm:top-5 sm:left-5 flex flex-col gap-2 max-w-[260px]">
        <div className="rounded-xl border border-amber-500/40 bg-zinc-950/70 backdrop-blur-md px-3.5 py-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.55)]">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-400 shadow-[0_0_10px_#ffbe33]" />
            <h1 className="text-base sm:text-lg font-black tracking-[0.18em] text-amber-300 leading-none">
              ATHRAV
            </h1>
          </div>
          <p className="text-[10px] tracking-[0.22em] text-amber-100/70 uppercase mt-1">
            {awakened ? 'Sovereign Awakened' : 'Golden Lion Sovereign'}
          </p>

          <div className="mt-2.5">
            <div className="flex items-center justify-between text-[9px] uppercase tracking-wider text-amber-200/80 mb-1">
              <span>Solar Fury</span>
              <span>{fury}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden border border-amber-500/25">
              <div
                className="h-full transition-all duration-200"
                style={{
                  width: `${fury}%`,
                  background: awakened
                    ? 'linear-gradient(90deg, #ffdd55, #ff9911, #fff3b0)'
                    : 'linear-gradient(90deg, #b45309, #f59e0b, #fde047)',
                  boxShadow: '0 0 10px rgba(255,190,50,0.75)',
                }}
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center rounded-md border border-amber-500/30 bg-zinc-950/65 backdrop-blur-sm px-2.5 py-1 text-[10px] font-bold tracking-[0.16em] text-amber-300/95">
            {activeMoveLabel}
          </span>
          {comboCount > 1 && (
            <span className="inline-flex items-center rounded-md border border-orange-400/50 bg-orange-950/70 px-2.5 py-1 text-[10px] font-black tracking-wider text-amber-200 shadow-[0_0_12px_rgba(255,140,20,0.45)]">
              {comboCount} HIT
            </span>
          )}
        </div>
      </div>

      {/* TOP-RIGHT COMPACT CONTROLS STRIP */}
      <div className="absolute top-3 right-3 sm:top-5 sm:right-5 flex flex-col items-end gap-2">
        <div className="flex flex-wrap justify-end gap-1 rounded-xl border border-amber-500/30 bg-zinc-950/70 backdrop-blur-md p-1 shadow-xl">
          {(['hero', 'closeup', 'arena', 'back'] as CameraPreset[]).map((p) => (
            <button
              key={p}
              onClick={() => handlePreset(p)}
              className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${
                cameraPreset === p && !autoOrbit
                  ? 'bg-amber-500/90 text-zinc-950 shadow-[0_0_12px_rgba(251,191,36,0.5)]'
                  : 'text-amber-100/75 hover:bg-amber-500/15 hover:text-amber-200'
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap justify-end gap-1.5">
          <button
            onClick={() => setAutoOrbit((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition-all ${
              autoOrbit
                ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                : 'border-amber-500/25 bg-zinc-950/65 text-zinc-300 hover:border-amber-400/60'
            }`}
          >
            Orbit
          </button>
          <button
            onClick={() => setSlowMo((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition-all ${
              slowMo
                ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                : 'border-amber-500/25 bg-zinc-950/65 text-zinc-300 hover:border-amber-400/60'
            }`}
          >
            0.35x
          </button>
          <button
            onClick={() => setSpiritVisible((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition-all ${
              spiritVisible
                ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                : 'border-zinc-700 bg-zinc-950/65 text-zinc-400'
            }`}
          >
            Lion
          </button>
          <button
            onClick={() => setDummiesVisible((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-bold uppercase tracking-wider backdrop-blur-md transition-all ${
              dummiesVisible
                ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                : 'border-zinc-700 bg-zinc-950/65 text-zinc-400'
            }`}
          >
            Targets
          </button>
          <button
            onClick={toggleMute}
            aria-label="Toggle Sound"
            className="p-1.5 rounded-lg border border-amber-500/25 bg-zinc-950/65 text-amber-200 hover:border-amber-400/60 backdrop-blur-md"
          >
            <IconSound muted={muted} />
          </button>
          <button
            onClick={handleReset}
            className="px-2.5 py-1.5 rounded-lg border border-amber-500/25 bg-zinc-950/65 text-[10px] font-bold uppercase tracking-wider text-zinc-300 hover:border-amber-400/60 backdrop-blur-md"
          >
            Reset
          </button>
        </div>
      </div>

      {/* BOTTOM-CENTER ACTION BAR */}
      <div className="absolute bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 w-full max-w-[96vw] px-2">
        <div className="flex items-stretch justify-center gap-1.5 sm:gap-2.5">
          <button
            onClick={() => handleTrigger('combo')}
            className="group relative flex flex-col items-center justify-center w-16 sm:w-20 h-16 sm:h-[72px] rounded-xl border border-amber-500/45 bg-gradient-to-b from-zinc-900/90 to-zinc-950/95 backdrop-blur-md shadow-[0_6px_22px_rgba(0,0,0,0.65)] hover:border-amber-300 active:scale-95 transition-all"
          >
            <span className="text-amber-300 group-hover:scale-110 transition-transform">
              <IconClaw />
            </span>
            <span className="text-[9px] font-bold uppercase tracking-wider text-amber-100/90 mt-1">
              Combo
            </span>
            <span className="absolute -top-2 px-1.5 py-0.5 rounded bg-zinc-900 border border-amber-500/40 text-[8px] font-black text-amber-300 tracking-wider">
              SPACE
            </span>
          </button>

          {abilities.map((ab) => (
            <button
              key={ab.id}
              onClick={() => handleTrigger(ab.id)}
              className={`group relative overflow-hidden flex flex-col items-center justify-center w-16 sm:w-24 h-16 sm:h-[72px] rounded-xl border backdrop-blur-md shadow-[0_6px_22px_rgba(0,0,0,0.65)] active:scale-95 transition-all ${
                ab.ult
                  ? 'border-amber-400/80 bg-gradient-to-b from-amber-900/55 via-zinc-900/90 to-zinc-950/95 hover:border-yellow-200 shadow-[0_0_24px_rgba(251,191,36,0.28)]'
                  : 'border-amber-500/45 bg-gradient-to-b from-zinc-900/90 to-zinc-950/95 hover:border-amber-300'
              }`}
            >
              <div
                ref={(el) => {
                  cdBarRefs.current[ab.id] = el;
                }}
                style={{ height: '0%' }}
                className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/75 transition-none"
              />
              <span
                ref={(el) => {
                  cdTextRefs.current[ab.id] = el;
                }}
                className="pointer-events-none absolute inset-0 flex items-center justify-center text-base font-black text-amber-200 drop-shadow"
              />

              <span className={`relative z-10 ${ab.ult ? 'text-yellow-300' : 'text-amber-300'} group-hover:scale-110 transition-transform`}>
                {ab.icon}
              </span>
              <span className="relative z-10 text-[9px] font-bold uppercase tracking-wide text-amber-100/90 mt-1 text-center leading-tight px-1">
                {ab.label}
              </span>
              <span className="absolute -top-0.5 right-1 px-1.5 py-0.5 rounded-b bg-zinc-950/90 border-x border-b border-amber-500/40 text-[8px] font-black text-amber-300 tracking-wider">
                {ab.key}
              </span>
            </button>
          ))}
        </div>

        <p className="hidden sm:block text-[10px] tracking-[0.18em] uppercase text-amber-100/45">
          Drag to Orbit • Scroll to Zoom • WASD Move • Space / E / F / L Attack
        </p>
      </div>
    </div>
  );
}