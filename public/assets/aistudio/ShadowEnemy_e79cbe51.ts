import * as THREE from 'three';

export interface ShadowEnemyHandles {
  group: THREE.Group;
  targetCenter: THREE.Vector3;
  isAlive: () => boolean;
  shatter: () => void;
  respawn: () => void;
  update: (time: number, dt: number, hitIntensity: number) => void;
  dispose: () => void;
}

/**
 * Create a soft round dark smoke puff texture (guaranteed zero alpha outside circle).
 */
function createSmokeTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size * 0.46);
  g.addColorStop(0.0, 'rgba(34, 22, 42, 0.72)');
  g.addColorStop(0.45, 'rgba(18, 12, 24, 0.36)');
  g.addColorStop(1.0, 'rgba(8, 6, 14, 0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.46, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Create a soft round crimson eye halo texture.
 */
function createEyeGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size * 0.46);
  g.addColorStop(0.0, 'rgba(255, 65, 55, 0.95)');
  g.addColorStop(0.32, 'rgba(220, 28, 48, 0.45)');
  g.addColorStop(1.0, 'rgba(120, 8, 28, 0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.46, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural thin glowing crimson fracture cracks on pure black for the matte shadow body.
 */
function createRedCracksTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  const drawCrack = (sx: number, sy: number, ang: number, segs: number, width: number) => {
    let x = sx;
    let y = sy;
    let a = ang;
    ctx.strokeStyle = 'rgba(255, 36, 26, 0.95)';
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let i = 0; i < segs; i++) {
      a += (Math.random() - 0.5) * 1.15;
      const len = 18 + Math.random() * 34;
      x += Math.cos(a) * len;
      y += Math.sin(a) * len;
      ctx.lineTo(x, y);
      // Occasional tiny branch
      if (i > 1 && i < segs - 1 && Math.random() < 0.34 && width > 1.0) {
        drawCrack(x, y, a + (Math.random() > 0.5 ? 0.85 : -0.85), Math.max(2, segs - i - 2), width * 0.62);
      }
    }
    ctx.stroke();

    // Faint warm crimson core hairline
    ctx.strokeStyle = 'rgba(255, 118, 86, 0.72)';
    ctx.lineWidth = Math.max(0.6, width * 0.36);
    ctx.stroke();
  };

  for (let i = 0; i < 18; i++) {
    drawCrack(
      Math.random() * size,
      Math.random() * size,
      Math.random() * Math.PI * 2,
      6 + Math.floor(Math.random() * 5),
      1.6 + Math.random() * 1.4
    );
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Dark Shadow Enemy standing in front of the Seraphim (target for Heaven's Judgment).
 * Matte black rough body with thin glowing red cracks (no pink outline), glowing red eyes,
 * rising soft round dark smoke, and a crisp round 220-ember shatter burst upon pillar impact.
 */
export function createShadowEnemy(
  scene: THREE.Scene,
  glowTex: THREE.Texture,
  position = new THREE.Vector3(1.75, -0.28, 3.2)
): ShadowEnemyHandles {
  const group = new THREE.Group();
  group.position.copy(position);
  // Turn slightly toward both the Seraphim and the pulled-back camera so the silhouette reads cleanly
  group.rotation.y = Math.PI - 0.35;
  scene.add(group);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const smokeTex = createSmokeTexture();
  const eyeGlowTex = createEyeGlowTexture();
  const cracksTex = createRedCracksTexture();
  textures.push(smokeTex, eyeGlowTex, cracksTex);

  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  // Matte black rough material with thin glowing crimson cracks — NO plastic shine, NO pink outline!
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x0b0a0e,
    roughness: 0.92,
    metalness: 0.0,
    emissive: new THREE.Color(0xe61e1c),
    emissiveMap: cracksTex,
    emissiveIntensity: 1.55,
    transparent: true,
    opacity: 1.0
  });
  materials.push(bodyMat);

  const eyeSlitMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(1.85, 0.18, 0.16),
    transparent: true,
    opacity: 1.0
  });
  materials.push(eyeSlitMat);

  const eyeSpriteMat = new THREE.SpriteMaterial({
    map: eyeGlowTex,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  materials.push(eyeSpriteMat);

  const addBodyPart = (geo: THREE.BufferGeometry, pos: [number, number, number], scale: [number, number, number] = [1, 1, 1]) => {
    const base = new THREE.Mesh(geo, bodyMat);
    base.position.set(pos[0], pos[1], pos[2]);
    base.scale.set(scale[0], scale[1], scale[2]);
    base.castShadow = true;
    base.receiveShadow = true;
    bodyGroup.add(base);
  };

  // Flowing sculpted tattered robe/body using LatheGeometry
  const robePts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.68, 0.02),
    new THREE.Vector2(0.52, 0.48),
    new THREE.Vector2(0.42, 0.98),
    new THREE.Vector2(0.50, 1.48),
    new THREE.Vector2(0.45, 1.82),
    new THREE.Vector2(0.22, 2.02),
    new THREE.Vector2(0.16, 2.15)
  ];
  const robeGeo = new THREE.LatheGeometry(robePts, 28);
  const rp = robeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rp.count; i++) {
    const x = rp.getX(i);
    const y = rp.getY(i);
    const z = rp.getZ(i);
    const ang = Math.atan2(z, x);
    const hemWave = y < 0.65 ? Math.sin(ang * 7.0) * 0.075 * (1 - y / 0.65) : 0;
    const fold = Math.sin(ang * 5.0 + y * 2.2) * 0.032;
    const stretch = 1.0 + fold + hemWave;
    rp.setXYZ(i, x * stretch, y, z * stretch * 0.82);
  }
  robeGeo.computeVertexNormals();
  geometries.push(robeGeo);
  addBodyPart(robeGeo, [0, 0, 0]);

  // Sculpted shoulder mantle silhouette
  const mantleGeo = new THREE.TorusGeometry(0.44, 0.13, 12, 24, Math.PI * 1.15);
  mantleGeo.rotateX(Math.PI * 0.52);
  mantleGeo.rotateZ(-0.18);
  geometries.push(mantleGeo);
  addBodyPart(mantleGeo, [0, 1.72, 0.04], [1.2, 0.88, 0.9]);

  // Curved shadowy arms
  ([-1, 1] as const).forEach((side) => {
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.44, 1.68, 0.05),
      new THREE.Vector3(side * 0.62, 1.24, 0.18),
      new THREE.Vector3(side * 0.49, 0.86, 0.34)
    ]);
    const armGeo = new THREE.TubeGeometry(armCurve, 14, 0.09, 10, false);
    geometries.push(armGeo);
    addBodyPart(armGeo, [0, 0, 0]);
  });

  // Hooded head & dark obsidian horns
  const headGeo = new THREE.SphereGeometry(0.23, 20, 16);
  headGeo.scale(0.92, 1.14, 1.08);
  geometries.push(headGeo);
  addBodyPart(headGeo, [0, 2.22, 0.04]);

  ([-1, 1] as const).forEach((side) => {
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.14, 2.38, 0.0),
      new THREE.Vector3(side * 0.30, 2.66, -0.06),
      new THREE.Vector3(side * 0.22, 2.92, 0.08)
    ]);
    const hornGeo = new THREE.TubeGeometry(hornCurve, 14, 0.034, 8, false);
    geometries.push(hornGeo);
    addBodyPart(hornGeo, [0, 0, 0]);
  });

  // Fierce red glowing eyes + soft round crimson halos
  const eyeSlitGeo = new THREE.PlaneGeometry(0.086, 0.024);
  geometries.push(eyeSlitGeo);
  ([-1, 1] as const).forEach((side) => {
    const e = new THREE.Mesh(eyeSlitGeo, eyeSlitMat);
    e.position.set(side * 0.076, 2.23, 0.265);
    e.rotation.z = side * 0.22;
    bodyGroup.add(e);

    const halo = new THREE.Sprite(eyeSpriteMat);
    halo.position.set(side * 0.076, 2.23, 0.275);
    halo.scale.set(0.22, 0.14, 1);
    bodyGroup.add(halo);
  });

  // Dark billowing rising smoke (soft round radial sprites, depthWrite: false, zero squares!)
  const smokeCount = 46;
  const smokePos = new Float32Array(smokeCount * 3);
  const smokeAlpha = new Float32Array(smokeCount);
  const smokeSize = new Float32Array(smokeCount);
  const smokeMeta = Array.from({ length: smokeCount }, () => ({
    angle: Math.random() * Math.PI * 2,
    rad: 0.18 + Math.random() * 0.36,
    phase: Math.random() * Math.PI * 2,
    speed: 0.38 + Math.random() * 0.44,
    offset: Math.random(),
    maxH: 2.3 + Math.random() * 1.15
  }));
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
  smokeGeo.setAttribute('aAlpha', new THREE.BufferAttribute(smokeAlpha, 1));
  smokeGeo.setAttribute('aSize', new THREE.BufferAttribute(smokeSize, 1));
  geometries.push(smokeGeo);

  const smokeMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: smokeTex },
      uGlobalOpacity: { value: 1.0 }
    },
    vertexShader: `
      attribute float aAlpha;
      attribute float aSize;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp((aSize * 210.0) / max(1.0, -mvPos.z), 0.0, 44.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uGlobalOpacity;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float circle = smoothstep(0.5, 0.08, d);
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float a = tex.a * circle * vAlpha * uGlobalOpacity;
        if (a < 0.015) discard;
        gl_FragColor = vec4(tex.rgb, a);
      }
    `,
    transparent: true,
    depthWrite: false
  });
  materials.push(smokeMat);
  const smokePts = new THREE.Points(smokeGeo, smokeMat);
  smokePts.frustumCulled = false;
  bodyGroup.add(smokePts);

  // Shatter explosion particle pool (220 small soft round glowing gold & purple-red embers!)
  const shatterCount = 220;
  const shPos = new Float32Array(shatterCount * 3);
  const shCol = new Float32Array(shatterCount * 3);
  const shAlpha = new Float32Array(shatterCount);
  const shState = Array.from({ length: shatterCount }, (_, i) => {
    const isGold = i % 2 === 0;
    const col = isGold ? new THREE.Color(1.25, 0.96, 0.42) : new THREE.Color(0.82, 0.22, 0.48);
    shCol[i * 3 + 0] = col.r;
    shCol[i * 3 + 1] = col.g;
    shCol[i * 3 + 2] = col.b;
    return {
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      age: 99,
      life: 1.8
    };
  });
  const shatterGeo = new THREE.BufferGeometry();
  shatterGeo.setAttribute('position', new THREE.BufferAttribute(shPos, 3));
  shatterGeo.setAttribute('aColor', new THREE.BufferAttribute(shCol, 3));
  shatterGeo.setAttribute('aAlpha', new THREE.BufferAttribute(shAlpha, 1));
  geometries.push(shatterGeo);

  const shatterMat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: glowTex } },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aAlpha;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp((105.0 * (0.35 + 0.65 * aAlpha)) / max(1.0, -mvPos.z), 0.0, 15.0);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float circle = smoothstep(0.5, 0.08, d);
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float a = tex.a * circle * vAlpha;
        if (a < 0.015) discard;
        gl_FragColor = vec4(vColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  materials.push(shatterMat);
  const shatterPoints = new THREE.Points(shatterGeo, shatterMat);
  shatterPoints.frustumCulled = false;
  group.add(shatterPoints);

  let alive = true;
  let respawnBlend = 1.0;
  let shatterActive = false;
  const targetCenter = new THREE.Vector3(position.x, position.y + 1.45, position.z);

  const shatter = () => {
    if (!alive) return;
    alive = false;
    respawnBlend = 0.0;
    shatterActive = true;
    bodyGroup.visible = false;

    for (let i = 0; i < shatterCount; i++) {
      const s = shState[i];
      const ang = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.42;
      const h = Math.random() * 2.25;
      s.pos.set(Math.cos(ang) * r, h, Math.sin(ang) * r);
      const spd = 2.0 + Math.random() * 4.8;
      s.vel.set(Math.cos(ang) * spd, 0.8 + Math.random() * 4.0, Math.sin(ang) * spd);
      s.age = 0;
      s.life = 1.15 + Math.random() * 1.1;
    }
  };

  const respawn = () => {
    alive = true;
    respawnBlend = 0.0;
    bodyGroup.visible = true;
    bodyMat.opacity = 0.0;
    eyeSlitMat.opacity = 0.0;
    eyeSpriteMat.opacity = 0.0;
    smokeMat.uniforms.uGlobalOpacity.value = 0.0;
  };

  const update = (time: number, dt: number, hitIntensity: number) => {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    if (alive) {
      respawnBlend = Math.min(1.0, respawnBlend + safeDt * 1.15);
      bodyGroup.visible = true;
      bodyMat.opacity = respawnBlend;
      eyeSlitMat.opacity = respawnBlend * (0.88 + Math.sin(time * 4.2) * 0.12);
      eyeSpriteMat.opacity = respawnBlend * (0.76 + Math.sin(time * 4.2) * 0.14);
      smokeMat.uniforms.uGlobalOpacity.value = respawnBlend * 0.85;

      // Subtle breathing sway + tense vibration while struck by beams
      const tremble = hitIntensity > 0.05 ? Math.sin(time * 42) * 0.04 * hitIntensity : 0;
      bodyGroup.position.x = tremble;
      bodyGroup.position.y = Math.sin(time * 1.8) * 0.032;
      bodyGroup.scale.set(1, 1 + Math.sin(time * 2.1) * 0.014, 1);

      // Pulse thin glowing crimson cracks brighter under attack
      const crackPulse = 1.4 + Math.sin(time * 2.6) * 0.25 + hitIntensity * 1.8;
      bodyMat.emissiveIntensity = crackPulse;
      if (hitIntensity > 0.02) {
        bodyMat.emissive.setRGB(0.95, 0.14 + hitIntensity * 0.56, 0.12 + hitIntensity * 0.16);
      } else {
        bodyMat.emissive.setHex(0xe61e1c);
      }

      // Soft billowing dark smoke rising from the body
      const sp = smokeGeo.attributes.position as THREE.BufferAttribute;
      const sa = smokeGeo.attributes.aAlpha as THREE.BufferAttribute;
      const ss = smokeGeo.attributes.aSize as THREE.BufferAttribute;
      for (let i = 0; i < smokeCount; i++) {
        const w = smokeMeta[i];
        const prog = (w.offset + time * w.speed * 0.32) % 1.0;
        const y = 0.08 + prog * w.maxH;
        const a = w.angle + time * 0.38 + w.phase + prog * 1.1;
        const r = w.rad * (0.65 + prog * 0.95);
        sp.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
        sa.setX(i, Math.sin(prog * Math.PI) * 0.65);
        ss.setX(i, 0.9 + prog * 1.35);
      }
      sp.needsUpdate = true;
      sa.needsUpdate = true;
      ss.needsUpdate = true;
    }

    if (shatterActive) {
      let anyAlive = false;
      const sp = shatterGeo.attributes.position as THREE.BufferAttribute;
      const sa = shatterGeo.attributes.aAlpha as THREE.BufferAttribute;
      for (let i = 0; i < shatterCount; i++) {
        const s = shState[i];
        if (s.age < s.life) {
          anyAlive = true;
          s.age += safeDt;
          const p = s.age / s.life;
          s.vel.y -= 2.8 * safeDt;
          s.vel.multiplyScalar(Math.pow(0.32, safeDt));
          s.pos.addScaledVector(s.vel, safeDt);
          sp.setXYZ(i, s.pos.x, s.pos.y, s.pos.z);
          sa.setX(i, Math.max(0, 1 - p * p));
        } else {
          sp.setXYZ(i, 0, -100, 0);
          sa.setX(i, 0);
        }
      }
      sp.needsUpdate = true;
      sa.needsUpdate = true;
      if (!anyAlive) shatterActive = false;
    }
  };

  const dispose = () => {
    scene.remove(group);
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return {
    group,
    targetCenter,
    isAlive: () => alive,
    shatter,
    respawn,
    update,
    dispose
  };
}
