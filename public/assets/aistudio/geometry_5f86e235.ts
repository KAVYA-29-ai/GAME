import * as THREE from 'three';

/**
 * Watertight sculpted curved feather blade with rounded tip, subtle camber arch,
 * and softly raised central quill ridge so feathers overlap like real bird plumage.
 */
export function createSculptedFeatherGeometry(
  length = 1.0,
  width = 0.24,
  thickness = 0.022,
  curveBack = 0.08,
  asymmetry = 0.08,
  segsL = 16,
  segsW = 8
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Build front (+z) and back (-z) sculpted shells meeting cleanly at feather edges
  const buildSide = (signZ: number) => {
    const startIdx = positions.length / 3;
    for (let i = 0; i <= segsL; i++) {
      const v = i / segsL; // 0 = root, 1 = rounded tip
      // Full, soft rounded teardrop width profile (no harsh needle spikes!)
      const env =
        Math.pow(Math.sin(Math.pow(v, 0.72) * Math.PI), 0.62) *
        (v > 0.85 ? THREE.MathUtils.lerp(1, 0.56, (v - 0.85) / 0.15) : 1);
      const halfW = Math.max(0.002, width * 0.5 * env);

      // Gentle graceful longitudinal curve (arch along y->z)
      const y = v * length;
      const archZ = Math.sin(v * Math.PI * 0.85) * curveBack - v * v * curveBack * 0.45;
      const asymX = Math.sin(v * Math.PI) * asymmetry * width;

      for (let j = 0; j <= segsW; j++) {
        const u = j / segsW; // 0..1 across width
        const nx = (u - 0.5) * 2; // -1..1
        const x = nx * halfW + asymX;

        // Soft convex cross-section + prominent raised central quill ridge
        const edgeFade = Math.max(0, 1 - nx * nx);
        const quillRidge = Math.exp(-nx * nx * 18) * (1 - v * 0.65) * thickness * 0.92;
        const localThick = thickness * 0.5 * Math.pow(edgeFade, 0.65) * (1 - v * 0.48) + quillRidge;
        const camberZ = -nx * nx * width * 0.075 * Math.sin(v * Math.PI);

        positions.push(x, y, archZ + camberZ + signZ * localThick);
        uvs.push(u, v);
      }
    }

    for (let i = 0; i < segsL; i++) {
      for (let j = 0; j < segsW; j++) {
        const a = startIdx + i * (segsW + 1) + j;
        const b = a + 1;
        const c = a + (segsW + 1);
        const d = c + 1;
        if (signZ > 0) {
          indices.push(a, b, d, a, d, c);
        } else {
          indices.push(a, d, b, a, c, d);
        }
      }
    }
  };

  buildSide(1);
  buildSide(-1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted 3D almond eyelid bezel with raised upper & lower rims framing each eye flush.
 */
export function createAlmondBezelGeometry(rx = 0.145, ry = 0.088, depth = 0.036): THREE.BufferGeometry {
  const outer = new THREE.Shape();
  outer.moveTo(-rx, 0);
  outer.bezierCurveTo(-rx * 0.62, ry * 1.28, rx * 0.62, ry * 1.28, rx, 0);
  outer.bezierCurveTo(rx * 0.62, -ry * 1.24, -rx * 0.62, -ry * 1.24, -rx, 0);

  const irx = rx * 0.68;
  const iry = ry * 0.68;
  const hole = new THREE.Path();
  hole.moveTo(-irx, 0);
  hole.bezierCurveTo(-irx * 0.55, iry * 1.12, irx * 0.55, iry * 1.12, irx, 0);
  hole.bezierCurveTo(irx * 0.55, -iry * 1.10, -irx * 0.55, -iry * 1.10, -irx, 0);
  outer.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.44,
    bevelSize: rx * 0.062,
    bevelSegments: 5,
    curveSegments: 24
  });
  geo.center();

  // Slightly hood the upper & lower eyelids forward (+Z) for realistic 3D depth
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (z > 0) {
      const nx = x / rx;
      const ny = Math.abs(y) / ry;
      const arch = Math.max(0, 1 - nx * nx * 0.85);
      const hood = y > 0 ? 0.015 * arch * Math.min(1, ny) : 0.008 * arch * Math.min(1, ny);
      pos.setZ(i, z + hood);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Glossy convex almond eyeball geometry nested cleanly behind the sculpted 3D eyelids.
 */
export function createAlmondEyeballGeometry(rx = 0.106, ry = 0.068, rz = 0.032): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.56);
  geo.rotateX(Math.PI / 2);
  geo.scale(rx, ry, rz);

  // Remap planar front UVs so the crisp painted sclera/iris/pupil fills the almond evenly
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = 0.5 + (x / (rx * 2.02));
    const v = 0.5 + (y / (ry * 2.18));
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Forged flat wide architectural ring band with crisp chamfered bevels (oriented in XY plane
 * to match TorusGeometry). UVs wrap smoothly along circumference so engravings & scratches read sharply.
 */
export function createFlatRingBandGeometry(
  radius = 0.8,
  bandWidth = 0.16,
  thickness = 0.056,
  bevel = 0.014,
  radialSegs = 84
): THREE.BufferGeometry {
  const rIn = radius - thickness * 0.5;
  const rOut = radius + thickness * 0.5;
  const hw = bandWidth * 0.5;
  const b = Math.min(bevel, thickness * 0.35, hw * 0.35);

  // LatheGeometry revolves around Y axis; profile lies in (X = radial distance, Y = Z-width)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rIn + b, -hw),
    new THREE.Vector2(rOut - b, -hw),
    new THREE.Vector2(rOut, -hw + b),
    new THREE.Vector2(rOut, hw - b),
    new THREE.Vector2(rOut - b, hw),
    new THREE.Vector2(rIn + b, hw),
    new THREE.Vector2(rIn, hw - b),
    new THREE.Vector2(rIn, -hw + b),
    new THREE.Vector2(rIn + b, -hw)
  ];

  const geo = new THREE.LatheGeometry(pts, radialSegs);
  // Rotate so the ring lies flat in the XY plane facing +Z / -Z (matching TorusGeometry)
  geo.rotateX(Math.PI / 2);

  // Tile engraving UVs ~6 times around the ring circumference for crisp close-up detail
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    uv.setX(i, uv.getX(i) * 6.0);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build a complete flush-mounted gold-bezel Seraphim eye group.
 */
export function createFlushEye(
  bezelGeo: THREE.BufferGeometry,
  eyeballGeo: THREE.BufferGeometry,
  goldMat: THREE.Material,
  eyeMat: THREE.Material,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();
  const bezel = new THREE.Mesh(bezelGeo, goldMat);
  bezel.castShadow = true;
  bezel.receiveShadow = true;
  group.add(bezel);

  const eyeball = new THREE.Mesh(eyeballGeo, eyeMat);
  eyeball.position.z = -0.002;
  group.add(eyeball);

  group.scale.setScalar(scale);
  return group;
}

/**
 * Smooth lofted organic wing leading-edge covert ridge to bind feather rows seamlessly.
 */
export function createWingSpineLoft(
  curve: THREE.CatmullRomCurve3,
  radiusAt: (t: number) => number,
  mat: THREE.Material,
  tubSegs = 28,
  radSegs = 14
): THREE.Mesh {
  const tangents: THREE.Vector3[] = [];
  for (let i = 0; i <= tubSegs; i++) {
    tangents.push(curve.getTangentAt(i / tubSegs).normalize());
  }

  const normals: THREE.Vector3[] = [];
  const binormals: THREE.Vector3[] = [];
  const initUp = Math.abs(tangents[0].y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1);
  const n0 = new THREE.Vector3().crossVectors(initUp, tangents[0]).normalize();
  const b0 = new THREE.Vector3().crossVectors(tangents[0], n0).normalize();
  normals.push(n0);
  binormals.push(b0);

  for (let i = 1; i <= tubSegs; i++) {
    const prevN = normals[i - 1].clone();
    const ti = tangents[i];
    prevN.addScaledVector(ti, -prevN.dot(ti));
    if (prevN.lengthSq() < 1e-6) {
      prevN.copy(binormals[i - 1]).addScaledVector(ti, -binormals[i - 1].dot(ti));
    }
    prevN.normalize();
    const bi = new THREE.Vector3().crossVectors(ti, prevN).normalize();
    normals.push(prevN);
    binormals.push(bi);
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubSegs; i++) {
    const v = i / tubSegs;
    const c = curve.getPointAt(v);
    const r = radiusAt(v);
    const N = normals[i];
    const B = binormals[i];

    for (let j = 0; j <= radSegs; j++) {
      const u = j / radSegs;
      const ang = u * Math.PI * 2;
      const ca = Math.cos(ang) * r;
      const sa = Math.sin(ang) * r * 0.72;
      positions.push(
        c.x + N.x * ca + B.x * sa,
        c.y + N.y * ca + B.y * sa,
        c.z + N.z * ca + B.z * sa
      );
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < tubSegs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * (radSegs + 1) + j;
      const b = a + 1;
      const c = a + (radSegs + 1);
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
