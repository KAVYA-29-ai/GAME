import * as THREE from 'three';
import {
  createAlmondBezelGeometry,
  createAlmondEyeballGeometry,
  createSculptedFeatherGeometry,
  createWingSpineLoft
} from './geometry';

export interface WingMotionInput {
  time: number;
  dt: number;
  /** Kept for interface compatibility; wing motion follows the 4.5s bird-flap wave */
  moveIntensity: number;
  moveForward: number;
  moveRight: number;
  flightPhase: number;
  flapImpulse: number;
  novaSpread: number;
  attackSweep: number;
  flutter: number;
  foldOverride?: number;
  cameraPos?: THREE.Vector3;
}

export interface WingPairHandles {
  group: THREE.Group;
  leftPivot: THREE.Group;
  rightPivot: THREE.Group;
  leftTipAnchor: THREE.Object3D;
  rightTipAnchor: THREE.Object3D;
  leftInnerAnchor: THREE.Object3D;
  rightInnerAnchor: THREE.Object3D;
  update: (motion: WingMotionInput) => void;
}

export interface WingAssets {
  featherMat: THREE.Material;
  goldMat: THREE.Material;
  eyeMat: THREE.Material;
  eyeBezelGeo: THREE.BufferGeometry;
  eyeBallGeo: THREE.BufferGeometry;
  isDark?: boolean;
}

const DEG2RAD = Math.PI / 180;
const FLAP_PERIOD_SEC = 4.5;
const FLAP_OMEGA = (Math.PI * 2) / FLAP_PERIOD_SEC;

// Exact requested joint amplitudes for the primary (upper) pair
const SHOULDER_ANGLE = 14 * DEG2RAD;
const ELBOW_ANGLE = 10 * DEG2RAD;
const WRIST_ANGLE = 12 * DEG2RAD;

// Traveling phase lags down each wing: shoulder -> elbow -> wrist -> feather tips
const LAG_ELBOW = 0.65;
const LAG_WRIST = 1.30;
const LAG_TIP_BASE = 1.75;

// Anatomical hinge positions along each wing spine curve (0 = core, 1 = tip)
const T_ELBOW = 0.36;
const T_WRIST = 0.69;

/**
 * Mirror a BufferGeometry across the X axis and reverse triangle winding
 * so left wings have outward-facing normals and crisp shadows (no negative scale.x!).
 */
function mirrorGeometryX(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = src.clone();
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, -pos.getX(i));
  }
  pos.needsUpdate = true;

  const idx = geo.index;
  if (idx) {
    const arr = idx.array as Uint16Array | Uint32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    idx.needsUpdate = true;
  } else {
    for (let i = 0; i < pos.count; i += 3) {
      const bx = pos.getX(i + 1);
      const by = pos.getY(i + 1);
      const bz = pos.getZ(i + 1);
      pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
      pos.setXYZ(i + 2, bx, by, bz);
    }
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Sample a sub-section of a CatmullRomCurve3 shifted into a joint's local origin,
 * with a small overlap so bent joints stay watertight and seamless.
 */
function createSubSpineCurve(
  source: THREE.CatmullRomCurve3,
  tStart: number,
  tEnd: number,
  origin: THREE.Vector3,
  samples = 7
): THREE.CatmullRomCurve3 {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < samples; i++) {
    const t = THREE.MathUtils.lerp(tStart, tEnd, i / (samples - 1));
    pts.push(source.getPointAt(t).sub(origin));
  }
  return new THREE.CatmullRomCurve3(pts);
}

interface FeatherSlot {
  instancedMesh: THREE.InstancedMesh;
  index: number;
  pos: THREE.Vector3;
  baseRotX: number;
  baseRotY: number;
  baseRotZ: number;
  scaleX: number;
  scaleY: number;
  u: number;
  side: number;
  layerWeight: number;
}

interface EyeBallSlot {
  parent: THREE.Group;
  ballInst: THREE.InstancedMesh;
  pos: THREE.Vector3;
  baseRot: THREE.Euler;
  scale: number;
  seed: number;
  tracksCamera: boolean;
}

const _eyeWorldMat = new THREE.Matrix4();
const _eyeLocalCam = new THREE.Vector3();

interface WingSideRig {
  side: number;
  shoulderPivot: THREE.Group;
  elbowPivot: THREE.Group;
  wristPivot: THREE.Group;
  tipAnchor: THREE.Object3D;
  innerAnchor: THREE.Object3D;
}

interface FeatherSpec {
  pos: THREE.Vector3;
  rx: number;
  ry: number;
  rz: number;
  wid: number;
  len: number;
  u: number;
  side: number;
  layerWeight: number;
}

const _instDummy = new THREE.Object3D();

/**
 * Distribute a feather row across shoulder / elbow / wrist joints so every feather
 * rides and bends with its true anatomical bone segment while remaining InstancedMesh batched.
 */
function addSegmentedFeatherRow(
  rig: WingSideRig,
  elbowOrigin: THREE.Vector3,
  wristOrigin: THREE.Vector3,
  curve: THREE.CatmullRomCurve3,
  count: number,
  featherGeoRight: THREE.BufferGeometry,
  featherGeoLeft: THREE.BufferGeometry,
  featherMat: THREE.Material,
  registry: FeatherSlot[],
  dirtyMeshes: Set<THREE.InstancedMesh>,
  opts: {
    angleStart: number;
    angleEnd: number;
    lengthScale: (t: number) => number;
    widthScale: (t: number) => number;
    zOffset: number;
    zStep: number;
    tiltX?: number;
    twistSpread?: number;
    tStart?: number;
    tEnd?: number;
    layerWeight: number;
    castShadow: boolean;
  }
) {
  const {
    angleStart,
    angleEnd,
    lengthScale,
    widthScale,
    zOffset,
    zStep,
    tiltX = 0.0,
    twistSpread = 0.05,
    tStart = 0.04,
    tEnd = 0.98,
    layerWeight,
    castShadow
  } = opts;

  const side = rig.side;
  const buckets: [FeatherSpec[], FeatherSpec[], FeatherSpec[]] = [[], [], []];

  for (let i = 0; i < count; i++) {
    const u = count > 1 ? i / (count - 1) : 0.5;
    const t = THREE.MathUtils.lerp(tStart, tEnd, u);
    const pt = curve.getPointAt(t);

    const ang = THREE.MathUtils.lerp(angleStart, angleEnd, u);
    const rz = side > 0 ? ang : -ang;
    const rx = tiltX + (u - 0.5) * 0.06;
    const ry = side * ((u - 0.5) * twistSpread - 0.06);

    const spec: FeatherSpec = {
      pos: new THREE.Vector3(pt.x, pt.y, pt.z + zOffset + u * zStep),
      rx,
      ry,
      rz,
      wid: widthScale(u),
      len: lengthScale(u),
      u,
      side,
      layerWeight
    };

    if (t < T_ELBOW) {
      buckets[0].push(spec);
    } else if (t < T_WRIST) {
      spec.pos.sub(elbowOrigin);
      buckets[1].push(spec);
    } else {
      spec.pos.sub(wristOrigin);
      buckets[2].push(spec);
    }
  }

  const geo = side > 0 ? featherGeoRight : featherGeoLeft;
  const parents = [rig.shoulderPivot, rig.elbowPivot, rig.wristPivot];

  for (let b = 0; b < 3; b++) {
    const list = buckets[b];
    if (list.length === 0) continue;

    const inst = new THREE.InstancedMesh(geo, featherMat, list.length);
    inst.castShadow = castShadow;
    inst.receiveShadow = true;
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    inst.frustumCulled = false;

    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      _instDummy.position.copy(s.pos);
      _instDummy.rotation.set(s.rx, s.ry, s.rz);
      _instDummy.scale.set(s.wid, s.len, 1.0);
      _instDummy.updateMatrix();
      inst.setMatrixAt(i, _instDummy.matrix);

      registry.push({
        instancedMesh: inst,
        index: i,
        pos: s.pos,
        baseRotX: s.rx,
        baseRotY: s.ry,
        baseRotZ: s.rz,
        scaleX: s.wid,
        scaleY: s.len,
        u: s.u,
        side: s.side,
        layerWeight: s.layerWeight
      });
    }

    inst.instanceMatrix.needsUpdate = true;
    parents[b].add(inst);
    dirtyMeshes.add(inst);
  }
}

/**
 * Attach a flush gold-bezel eye to its matching anatomical joint segment and register its eyeball
 * so it blinks and darts its gaze independently inside the fixed gold bezel.
 */
function addJointEye(
  parent: THREE.Group,
  pos: THREE.Vector3,
  jointOrigin: THREE.Vector3,
  rot: THREE.Euler,
  scale: number,
  assets: WingAssets,
  eyeRegistry: EyeBallSlot[],
  seed: number
) {
  const bezelInst = new THREE.InstancedMesh(assets.eyeBezelGeo, assets.goldMat, 1);
  const ballInst = new THREE.InstancedMesh(assets.eyeBallGeo, assets.eyeMat, 1);
  bezelInst.castShadow = false;
  bezelInst.receiveShadow = true;
  ballInst.castShadow = false;
  ballInst.receiveShadow = false;
  ballInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const localPos = pos.clone().sub(jointOrigin);
  _instDummy.position.copy(localPos);
  _instDummy.rotation.copy(rot);
  _instDummy.scale.setScalar(scale);
  _instDummy.updateMatrix();
  bezelInst.setMatrixAt(0, _instDummy.matrix);

  _instDummy.translateZ(-0.002);
  _instDummy.updateMatrix();
  ballInst.setMatrixAt(0, _instDummy.matrix);

  bezelInst.instanceMatrix.needsUpdate = true;
  ballInst.instanceMatrix.needsUpdate = true;
  bezelInst.computeBoundingSphere();
  ballInst.computeBoundingSphere();
  parent.add(bezelInst, ballInst);

  eyeRegistry.push({
    parent,
    ballInst,
    pos: localPos,
    baseRot: rot.clone(),
    scale,
    seed,
    tracksCamera: Math.abs(Math.sin(seed * 4.13)) > 0.38
  });
}

/**
 * Build a 3-joint articulated wing hierarchy (shoulder -> elbow -> wrist)
 * with overlapping watertight lofted spine segments.
 */
function buildArticulatedSide(
  pairGroup: THREE.Group,
  side: number,
  attachPos: THREE.Vector3,
  spineCurve: THREE.CatmullRomCurve3,
  radiusAt: (t: number) => number,
  featherMat: THREE.Material,
  geometries: THREE.BufferGeometry[],
  tipLocalPos: THREE.Vector3,
  innerLocalPos: THREE.Vector3,
  tubSegs: number,
  radSegs: number
): { rig: WingSideRig; elbowOrigin: THREE.Vector3; wristOrigin: THREE.Vector3 } {
  const elbowOrigin = spineCurve.getPointAt(T_ELBOW);
  const wristOrigin = spineCurve.getPointAt(T_WRIST);
  const zero = new THREE.Vector3(0, 0, 0);

  const shoulderPivot = new THREE.Group();
  shoulderPivot.position.copy(attachPos);
  pairGroup.add(shoulderPivot);

  const elbowPivot = new THREE.Group();
  elbowPivot.position.copy(elbowOrigin);
  shoulderPivot.add(elbowPivot);

  const wristPivot = new THREE.Group();
  wristPivot.position.copy(wristOrigin).sub(elbowOrigin);
  elbowPivot.add(wristPivot);

  // Overlapping sub-spines keep every joint rounded and gap-free while bending
  const shEnd = Math.min(1, T_ELBOW + 0.06);
  const elStart = Math.max(0, T_ELBOW - 0.05);
  const elEnd = Math.min(1, T_WRIST + 0.06);
  const wrStart = Math.max(0, T_WRIST - 0.05);

  const shMesh = createWingSpineLoft(
    createSubSpineCurve(spineCurve, 0, shEnd, zero),
    (s) => radiusAt(THREE.MathUtils.lerp(0, shEnd, s)),
    featherMat,
    Math.max(8, Math.round(tubSegs * 0.42)),
    radSegs
  );
  const elMesh = createWingSpineLoft(
    createSubSpineCurve(spineCurve, elStart, elEnd, elbowOrigin),
    (s) => radiusAt(THREE.MathUtils.lerp(elStart, elEnd, s)),
    featherMat,
    Math.max(8, Math.round(tubSegs * 0.42)),
    radSegs
  );
  const wrMesh = createWingSpineLoft(
    createSubSpineCurve(spineCurve, wrStart, 1, wristOrigin),
    (s) => radiusAt(THREE.MathUtils.lerp(wrStart, 1, s)),
    featherMat,
    Math.max(8, Math.round(tubSegs * 0.40)),
    radSegs
  );

  geometries.push(shMesh.geometry, elMesh.geometry, wrMesh.geometry);
  shoulderPivot.add(shMesh);
  elbowPivot.add(elMesh);
  wristPivot.add(wrMesh);

  // Tip anchor rides on wrist so wingtip trails follow the full 3-joint wave
  const tipAnchor = new THREE.Object3D();
  tipAnchor.position.copy(tipLocalPos).sub(wristOrigin);
  wristPivot.add(tipAnchor);

  // Inner launch anchor rides on elbow
  const innerAnchor = new THREE.Object3D();
  innerAnchor.position.copy(innerLocalPos).sub(elbowOrigin);
  elbowPivot.add(innerAnchor);

  return {
    rig: { side, shoulderPivot, elbowPivot, wristPivot, tipAnchor, innerAnchor },
    elbowOrigin,
    wristOrigin
  };
}

/**
 * Create all 3 lush Seraphim wing pairs with true 3-joint bird articulation
 * (shoulder -> elbow -> wrist -> feather tips) on a slow, heavy 4.5s smooth sine wave.
 */
export function createSeraphimWings(assets: WingAssets): {
  root: THREE.Group;
  upper: WingPairHandles;
  middle: WingPairHandles;
  lower: WingPairHandles;
  geometries: THREE.BufferGeometry[];
} {
  const root = new THREE.Group();

  const isDark = Boolean(assets.isDark);
  const primaryGeoR = isDark
    ? createSculptedFeatherGeometry(1.12, 0.21, 0.024, 0.14, 0.22, 14, 7)
    : createSculptedFeatherGeometry(1.0, 0.28, 0.026, 0.11, 0.14, 14, 7);
  const secondaryGeoR = isDark
    ? createSculptedFeatherGeometry(1.06, 0.24, 0.026, 0.11, 0.14, 12, 6)
    : createSculptedFeatherGeometry(1.0, 0.30, 0.028, 0.09, 0.08, 12, 6);
  const covertGeoR = createSculptedFeatherGeometry(1.0, 0.31, 0.032, 0.06, 0.04, 10, 6);

  const primaryGeoL = mirrorGeometryX(primaryGeoR);
  const secondaryGeoL = mirrorGeometryX(secondaryGeoR);
  const covertGeoL = mirrorGeometryX(covertGeoR);

  const geometries: THREE.BufferGeometry[] = [
    primaryGeoR,
    secondaryGeoR,
    covertGeoR,
    primaryGeoL,
    secondaryGeoL,
    covertGeoL
  ];

  const zero = new THREE.Vector3(0, 0, 0);
  const makeEyePos = (side: number, x: number, y: number, z: number) =>
    new THREE.Vector3(side * x, y, z);

  // =========================================================================
  // 1. UPPER MASSIVE SWEPT-UP V WING PAIR (moves most, leads wave)
  // =========================================================================
  const upperGroup = new THREE.Group();
  root.add(upperGroup);
  const upperFeathers: FeatherSlot[] = [];
  const upperDirty = new Set<THREE.InstancedMesh>();
  const upperEyes: EyeBallSlot[] = [];
  const upperRigs: WingSideRig[] = [];

  ([-1, 1] as const).forEach((side) => {
    const spineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.02, -0.18, -0.02),
      new THREE.Vector3(side * 0.22, 0.36, 0.02),
      new THREE.Vector3(side * 0.48, 0.94, 0.03),
      new THREE.Vector3(side * 0.88, 1.48, -0.02),
      new THREE.Vector3(side * 1.18, 1.84, -0.08)
    ]);

    const { rig, elbowOrigin, wristOrigin } = buildArticulatedSide(
      upperGroup,
      side,
      new THREE.Vector3(side * 0.36, 2.52, -0.34),
      spineCurve,
      (t) => THREE.MathUtils.lerp(0.24, 0.055, Math.pow(t, 0.9)),
      assets.featherMat,
      geometries,
      new THREE.Vector3(side * 2.22, 3.02, -0.05),
      new THREE.Vector3(side * 1.18, 1.82, 0.08),
      22,
      12
    );
    upperRigs.push(rig);

    addSegmentedFeatherRow(rig, elbowOrigin, wristOrigin, spineCurve, 15, primaryGeoR, primaryGeoL, assets.featherMat, upperFeathers, upperDirty, {
      angleStart: -1.16,
      angleEnd: -0.62,
      lengthScale: (u) => 0.72 + Math.sin(u * Math.PI * 0.78) * 0.78 + u * 0.32,
      widthScale: (u) => THREE.MathUtils.lerp(1.08, 0.78, u),
      zOffset: -0.055,
      zStep: 0.042,
      tiltX: 0.06,
      twistSpread: 0.08,
      tStart: 0.04,
      tEnd: 0.95,
      layerWeight: 1.0,
      castShadow: true
    });

    addSegmentedFeatherRow(rig, elbowOrigin, wristOrigin, spineCurve, 14, secondaryGeoR, secondaryGeoL, assets.featherMat, upperFeathers, upperDirty, {
      angleStart: -1.24,
      angleEnd: -0.66,
      lengthScale: (u) => 0.48 + Math.sin(u * Math.PI * 0.88) * 0.38,
      widthScale: (u) => THREE.MathUtils.lerp(1.06, 0.80, u),
      zOffset: 0.02,
      zStep: 0.032,
      tiltX: 0.09,
      twistSpread: 0.06,
      tStart: 0.04,
      tEnd: 0.92,
      layerWeight: 0.55,
      castShadow: false
    });

    addSegmentedFeatherRow(rig, elbowOrigin, wristOrigin, spineCurve, 16, covertGeoR, covertGeoL, assets.featherMat, upperFeathers, upperDirty, {
      angleStart: -1.28,
      angleEnd: -0.72,
      lengthScale: (u) => 0.30 + Math.sin(u * Math.PI * 0.9) * 0.24,
      widthScale: (u) => THREE.MathUtils.lerp(1.02, 0.72, u),
      zOffset: 0.085,
      zStep: 0.018,
      tiltX: 0.12,
      tStart: 0.02,
      tEnd: 0.89,
      layerWeight: 0.22,
      castShadow: false
    });

    // Dense small bone-concealing leading-edge crest feathers covering the smooth spine tube completely
    addSegmentedFeatherRow(rig, elbowOrigin, wristOrigin, spineCurve, 22, covertGeoR, covertGeoL, assets.featherMat, upperFeathers, upperDirty, {
      angleStart: -0.92,
      angleEnd: -0.45,
      lengthScale: (u) => THREE.MathUtils.lerp(0.36, 0.19, u),
      widthScale: (u) => THREE.MathUtils.lerp(1.22, 0.82, u),
      zOffset: 0.135,
      zStep: 0.008,
      tiltX: 0.16,
      tStart: 0.0,
      tEnd: 0.97,
      layerWeight: 0.14,
      castShadow: false
    });

    addJointEye(rig.shoulderPivot, makeEyePos(side, 0.26, 0.48, 0.22), zero, new THREE.Euler(-0.08, side * 0.14, side * -0.95), 1.66, assets, upperEyes, side * 1.1 + 0.3);
    addJointEye(rig.elbowPivot, makeEyePos(side, 0.68, 1.22, 0.18), elbowOrigin, new THREE.Euler(-0.05, side * 0.16, side * -0.52), 1.56, assets, upperEyes, side * 2.3 + 1.7);
  });

  // =========================================================================
  // 2. MIDDLE WIDE ARCHING WING PAIR (less, slightly later)
  // =========================================================================
  const midGroup = new THREE.Group();
  root.add(midGroup);
  const midFeathers: FeatherSlot[] = [];
  const midDirty = new Set<THREE.InstancedMesh>();
  const midEyes: EyeBallSlot[] = [];
  const midRigs: WingSideRig[] = [];

  ([-1, 1] as const).forEach((side) => {
    const spineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.0, 0.06, -0.02),
      new THREE.Vector3(side * 0.42, 0.46, 0.08),
      new THREE.Vector3(side * 0.88, 0.56, 0.1),
      new THREE.Vector3(side * 1.28, 0.26, 0.02),
      new THREE.Vector3(side * 1.56, -0.18, -0.08)
    ]);

    const { rig, elbowOrigin, wristOrigin } = buildArticulatedSide(
      midGroup,
      side,
      new THREE.Vector3(side * 0.62, 2.24, -0.22),
      spineCurve,
      (t) => THREE.MathUtils.lerp(0.22, 0.05, Math.pow(t, 0.88)),
      assets.featherMat,
      geometries,
      new THREE.Vector3(side * 2.35, -0.92, -0.02),
      new THREE.Vector3(side * 1.35, 0.05, 0.12),
      22,
      12
    );
    midRigs.push(rig);

    addSegmentedFeatherRow(rig, elbowOrigin, wristOrigin, spineCurve, 15, primaryGeoR, primaryGeoL, assets.featherMat, midFeathers, midDirty, {
      angleStart: -2.92,
      angleEnd: -2.28,
      lengthScale: (u) => 0.78 + Math.sin(u * Math.PI * 0.82) * 0.68 + u * 0.26,
      widthScale: (u) => THREE.MathUtils.lerp(1.08, 0.78, u),
      zOffset: -0.045,
      zStep: 0.032,
      tiltX: 0.05,
      twistSpread: 0.08,
      tStart: 0.04,
      tEnd: 0.96,
      layerWeight: 1.0,
      castShadow: true
    });

    addSegmentedFeatherRow(rig, elbowOrigin, wristOrigin, spineCurve, 14, secondaryGeoR, secondaryGeoL, assets.featherMat, midFeathers, midDirty, {
      angleStart: -2.96,
      angleEnd: -2.35,
      lengthScale: (u) => 0.52 + Math.sin(u * Math.PI * 0.88) * 0.36,
      widthScale: (u) => THREE.MathUtils.lerp(1.04, 0.78, u),
      zOffset: 0.035,
      zStep: 0.026,
      tiltX: 0.08,
      tStart: 0.04,
      tEnd: 0.93,
      layerWeight: 0.58,
      castShadow: false
    });

    addSegmentedFeatherRow(rig, elbowOrigin, wristOrigin, spineCurve, 16, covertGeoR, covertGeoL, assets.featherMat, midFeathers, midDirty, {
      angleStart: -3.02,
      angleEnd: -2.42,
      lengthScale: (u) => 0.32 + Math.sin(u * Math.PI * 0.88) * 0.24,
      widthScale: (u) => THREE.MathUtils.lerp(1.04, 0.72, u),
      zOffset: 0.095,
      zStep: 0.016,
      tiltX: 0.1,
      tStart: 0.02,
      tEnd: 0.89,
      layerWeight: 0.24,
      castShadow: false
    });

    // Bone-concealing leading-edge crest feathers
    addSegmentedFeatherRow(rig, elbowOrigin, wristOrigin, spineCurve, 22, covertGeoR, covertGeoL, assets.featherMat, midFeathers, midDirty, {
      angleStart: -2.45,
      angleEnd: -1.92,
      lengthScale: (u) => THREE.MathUtils.lerp(0.36, 0.18, u),
      widthScale: (u) => THREE.MathUtils.lerp(1.24, 0.84, u),
      zOffset: 0.145,
      zStep: 0.008,
      tiltX: 0.15,
      tStart: 0.0,
      tEnd: 0.97,
      layerWeight: 0.14,
      castShadow: false
    });

    addJointEye(rig.shoulderPivot, makeEyePos(side, 0.44, 0.32, 0.26), zero, new THREE.Euler(-0.08, side * 0.18, side * 0.32), 1.54, assets, midEyes, side * 3.1 + 0.9);
    addJointEye(rig.elbowPivot, makeEyePos(side, 0.98, 0.42, 0.25), elbowOrigin, new THREE.Euler(-0.06, side * 0.22, side * -0.45), 1.62, assets, midEyes, side * 1.9 + 2.8);
  });

  // =========================================================================
  // 3. LOWER CROSSED SACRED-X WING PAIR (subtle motion, Z-separated so zero clipping)
  // =========================================================================
  const lowerGroup = new THREE.Group();
  root.add(lowerGroup);
  const lowerFeathers: FeatherSlot[] = [];
  const lowerDirty = new Set<THREE.InstancedMesh>();
  const lowerEyes: EyeBallSlot[] = [];
  const lowerRigs: WingSideRig[] = [];

  ([-1, 1] as const).forEach((side) => {
    const spineCurve = isDark
      ? new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * -0.04, 0.08, -0.06),
          new THREE.Vector3(side * 0.56, -0.18, 0.08),
          new THREE.Vector3(side * 0.66, -0.62, 0.18),
          new THREE.Vector3(side * 0.42, -1.04, 0.24),
          new THREE.Vector3(side * 0.08, -1.24, 0.26)
        ])
      : new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * -0.04, 0.08, -0.06),
          new THREE.Vector3(side * 0.48, -0.14, 0.06),
          new THREE.Vector3(side * 0.56, -0.48, 0.14),
          new THREE.Vector3(side * 0.24, -0.82, 0.18),
          new THREE.Vector3(side * -0.22, -1.06, 0.16)
        ]);

    // Left stays cleanly in front (-0.02), right cleanly behind (-0.18) so crossed tips never pass through each other
    const attachZ = side < 0 ? -0.02 : -0.18;
    const { rig, elbowOrigin, wristOrigin } = buildArticulatedSide(
      lowerGroup,
      side,
      new THREE.Vector3(side * 0.34, 1.56, attachZ),
      spineCurve,
      (t) => THREE.MathUtils.lerp(0.19, 0.045, Math.pow(t, 0.85)),
      assets.featherMat,
      geometries,
      new THREE.Vector3(side * -0.75, -1.65, 0.12),
      new THREE.Vector3(side * 0.56, -0.45, 0.16),
      20,
      10
    );
    lowerRigs.push(rig);

    addSegmentedFeatherRow(rig, elbowOrigin, wristOrigin, spineCurve, 14, primaryGeoR, primaryGeoL, assets.featherMat, lowerFeathers, lowerDirty, {
      angleStart: 2.86,
      angleEnd: 2.02,
      lengthScale: (u) => 0.62 + Math.sin(u * Math.PI * 0.78) * 0.44 + u * 0.22,
      widthScale: (u) => THREE.MathUtils.lerp(0.98, 0.72, u),
      zOffset: -0.032,
      zStep: 0.024,
      tiltX: 0.04,
      twistSpread: 0.05,
      tStart: 0.06,
      tEnd: 0.96,
      layerWeight: 1.0,
      castShadow: true
    });

    addSegmentedFeatherRow(rig, elbowOrigin, wristOrigin, spineCurve, 12, secondaryGeoR, secondaryGeoL, assets.featherMat, lowerFeathers, lowerDirty, {
      angleStart: 2.94,
      angleEnd: 2.15,
      lengthScale: (u) => 0.44 + Math.sin(u * Math.PI * 0.88) * 0.28,
      widthScale: (u) => THREE.MathUtils.lerp(0.96, 0.74, u),
      zOffset: 0.032,
      zStep: 0.02,
      tiltX: 0.07,
      tStart: 0.04,
      tEnd: 0.93,
      layerWeight: 0.55,
      castShadow: false
    });

    addSegmentedFeatherRow(rig, elbowOrigin, wristOrigin, spineCurve, 14, covertGeoR, covertGeoL, assets.featherMat, lowerFeathers, lowerDirty, {
      angleStart: 2.98,
      angleEnd: 2.26,
      lengthScale: (u) => 0.28 + Math.sin(u * Math.PI * 0.86) * 0.18,
      widthScale: (u) => THREE.MathUtils.lerp(0.98, 0.68, u),
      zOffset: 0.082,
      zStep: 0.014,
      tiltX: 0.1,
      tStart: 0.02,
      tEnd: 0.9,
      layerWeight: 0.22,
      castShadow: false
    });

    // Bone-concealing leading-edge crest feathers for lower crossed wings
    addSegmentedFeatherRow(rig, elbowOrigin, wristOrigin, spineCurve, 18, covertGeoR, covertGeoL, assets.featherMat, lowerFeathers, lowerDirty, {
      angleStart: 2.35,
      angleEnd: 1.75,
      lengthScale: (u) => THREE.MathUtils.lerp(0.32, 0.17, u),
      widthScale: (u) => THREE.MathUtils.lerp(1.18, 0.78, u),
      zOffset: 0.132,
      zStep: 0.008,
      tiltX: 0.14,
      tStart: 0.0,
      tEnd: 0.96,
      layerWeight: 0.14,
      castShadow: false
    });

    // Two large sculpted eyes on each lower wing (matching 2 per wing across all 6 wings!)
    addJointEye(rig.shoulderPivot, makeEyePos(side, 0.34, -0.06, 0.24), zero, new THREE.Euler(-0.08, side * 0.12, side * 0.35), 1.46, assets, lowerEyes, side * 1.5 + 3.2);
    addJointEye(rig.elbowPivot, makeEyePos(side, 0.42, -0.44, 0.26), elbowOrigin, new THREE.Euler(-0.08, side * 0.14, side * -0.18), 1.48, assets, lowerEyes, side * 2.7 + 4.1);
  });

  // =========================================================================
  // SLOW, HEAVY 4.5s REAL-BIRD WAVE + LOWER WING FLIGHT LIFT & LIVING EYES
  // =========================================================================
  const makePairHandle = (
    group: THREE.Group,
    rigs: WingSideRig[],
    feathers: FeatherSlot[],
    dirtyMeshes: Set<THREE.InstancedMesh>,
    eyeSlots: EyeBallSlot[],
    opts: {
      pairScale: number;
      pairDelay: number;
      cupFactor: number;
      tipWaveAmp: number;
      moveScaleBoost?: number;
      moveLiftShDeg?: number;
      moveLiftElDeg?: number;
      moveLiftWrDeg?: number;
    }
  ): WingPairHandles => {
    const {
      pairScale,
      pairDelay,
      cupFactor,
      tipWaveAmp,
      moveScaleBoost = 0,
      moveLiftShDeg = 0,
      moveLiftElDeg = 0,
      moveLiftWrDeg = 0
    } = opts;
    const leftRig = rigs[0]; // side = -1
    const rightRig = rigs[1]; // side = +1
    const dirtyArr = Array.from(dirtyMeshes);
    let curMove = 0;

    return {
      group,
      leftPivot: leftRig.shoulderPivot,
      rightPivot: rightRig.shoulderPivot,
      leftTipAnchor: leftRig.tipAnchor,
      rightTipAnchor: rightRig.tipAnchor,
      leftInnerAnchor: leftRig.innerAnchor,
      rightInnerAnchor: rightRig.innerAnchor,
      update: (m: WingMotionInput) => {
        const safeDt = Math.min(0.05, Math.max(0.001, m.dt));
        const targetMove = Math.min(1.15, Math.max(0, m.moveIntensity));
        curMove = THREE.MathUtils.lerp(curMove, targetMove, 1 - Math.exp(-5.0 * safeDt));

        // Base 4.5s heavy sine wave; blend gently into faster flight phase when moving
        const activeScale = pairScale + curMove * moveScaleBoost;
        const idlePhase = FLAP_OMEGA * m.time - pairDelay;
        const moveBoostPhase = moveScaleBoost > 0 ? m.flightPhase * 0.55 * curMove : 0;
        const basePhase = idlePhase + moveBoostPhase;

        // Smooth sine wave traveling down the arm: shoulder -> elbow -> wrist
        const shWave = Math.sin(basePhase);
        const elWave = Math.sin(basePhase - LAG_ELBOW);
        const wrWave = Math.sin(basePhase - LAG_WRIST);

        // Smooth upward unfolding lift (used by lower crossed wings when moving forward/WASD)
        const liftSh = curMove * moveLiftShDeg * DEG2RAD;
        const liftEl = curMove * moveLiftElDeg * DEG2RAD;
        const liftWr = curMove * moveLiftWrDeg * DEG2RAD;

        // Optional cinematic wing fold (-1 inward shield, +1 heroic snap open)
        const fold = m.foldOverride ?? 0;
        const foldScale = Math.max(0.48, pairScale);
        const foldForward = -fold * foldScale; // negative fold -> positive forward wrap around core

        const shZ = shWave * SHOULDER_ANGLE * activeScale + liftSh + fold * 0.20 * foldScale;
        const elZ = elWave * ELBOW_ANGLE * activeScale + liftEl + fold * 0.14 * foldScale;
        const wrZ = wrWave * WRIST_ANGLE * activeScale + liftWr + fold * 0.10 * foldScale;

        // Gentle mirrored depth cupping gives heavy 3D bird volume without wing-to-wing clipping
        const shY = Math.sin(basePhase - 0.18) * SHOULDER_ANGLE * activeScale * cupFactor + foldForward * 0.54;
        const elY = Math.sin(basePhase - LAG_ELBOW - 0.18) * ELBOW_ANGLE * activeScale * cupFactor + foldForward * 0.34;
        const wrY = Math.sin(basePhase - LAG_WRIST - 0.18) * WRIST_ANGLE * activeScale * cupFactor + foldForward * 0.22;

        // Exact left/right mirror symmetry (both wings lift UP together & sweep DOWN together)
        leftRig.shoulderPivot.rotation.set(0, shY, -shZ);
        rightRig.shoulderPivot.rotation.set(0, -shY, shZ);

        leftRig.elbowPivot.rotation.set(0, elY, -elZ);
        rightRig.elbowPivot.rotation.set(0, -elY, elZ);

        leftRig.wristPivot.rotation.set(0, wrY, -wrZ);
        rightRig.wristPivot.rotation.set(0, -wrY, wrZ);

        // Feather tips trail smoothly behind the wrist wave
        for (let i = 0; i < feathers.length; i++) {
          const f = feathers[i];
          const tipWave = Math.sin(basePhase - LAG_TIP_BASE - f.u * 0.42);
          const flex = tipWave * tipWaveAmp * activeScale * f.layerWeight * (0.28 + 0.72 * f.u);

          _instDummy.position.copy(f.pos);
          _instDummy.rotation.set(
            f.baseRotX + flex * 0.35,
            f.baseRotY + f.side * flex * 0.55,
            f.baseRotZ + f.side * flex * 0.45
          );
          _instDummy.scale.set(f.scaleX, f.scaleY, 1.0);
          _instDummy.updateMatrix();
          f.instancedMesh.setMatrixAt(f.index, _instDummy.matrix);
        }

        for (let i = 0; i < dirtyArr.length; i++) {
          dirtyArr[i].instanceMatrix.needsUpdate = true;
        }

        // Living wing eyes: camera-tracking gaze on select eyes + darting saccades + random blinking
        const alertBoost = 1.0 + m.attackSweep * 1.6 + Math.abs(m.novaSpread) * 1.4 + curMove * 0.6;
        for (let i = 0; i < eyeSlots.length; i++) {
          const e = eyeSlots[i];
          let gazeX = (Math.sin(m.time * 1.5 + e.seed * 3.1) * 0.6 + Math.sin(m.time * 4.1 + e.seed * 7.7) * 0.4) * 0.24 * Math.min(1.25, alertBoost);
          let gazeY = Math.sin(m.time * 1.15 + e.seed * 5.2) * 0.14 * Math.min(1.25, alertBoost);

          if (e.tracksCamera && m.cameraPos) {
            e.parent.updateWorldMatrix(true, false);
            _eyeWorldMat.copy(e.parent.matrixWorld).invert();
            _eyeLocalCam.copy(m.cameraPos).applyMatrix4(_eyeWorldMat).sub(e.pos);
            gazeX = THREE.MathUtils.clamp(Math.atan2(_eyeLocalCam.x, Math.max(0.4, _eyeLocalCam.z)) * 0.55, -0.26, 0.26);
            gazeY = THREE.MathUtils.clamp(-Math.atan2(_eyeLocalCam.y, Math.max(0.4, _eyeLocalCam.z)) * 0.45, -0.16, 0.16);
          }

          // Random asynchronous blinking per eye (varied period 3.2s..6.2s)
          const period = 3.2 + (Math.abs(Math.sin(e.seed * 12.7)) * 3.0);
          const bCycle = (m.time + e.seed * 1.7) % period;
          const blink = bCycle > period - 0.22 ? Math.max(0.08, 1 - Math.sin(((bCycle - (period - 0.22)) / 0.22) * Math.PI) * 0.94) : 1.0;

          _instDummy.position.copy(e.pos);
          _instDummy.rotation.copy(e.baseRot);
          _instDummy.rotateY(gazeX);
          _instDummy.rotateX(gazeY);
          _instDummy.scale.set(e.scale, e.scale * blink, e.scale);
          _instDummy.updateMatrix();
          _instDummy.translateZ(0.004);
          _instDummy.updateMatrix();
          e.ballInst.setMatrixAt(0, _instDummy.matrix);
          e.ballInst.instanceMatrix.needsUpdate = true;
        }
      }
    };
  };

  return {
    root,
    // Upper moves most (14° / 10° / 12°), leads wave
    upper: makePairHandle(upperGroup, upperRigs, upperFeathers, upperDirty, upperEyes, {
      pairScale: 1.0,
      pairDelay: 0.0,
      cupFactor: 0.22,
      tipWaveAmp: 0.14
    }),
    // Middle moves less (~68%) and slightly later (0.55 rad ≈ 0.39s)
    middle: makePairHandle(midGroup, midRigs, midFeathers, midDirty, midEyes, {
      pairScale: 0.68,
      pairDelay: 0.55,
      cupFactor: 0.18,
      tipWaveAmp: 0.12
    }),
    // Lower stays subtle when idle (34%), then smoothly lifts up & flaps strongly like upper wings when moving!
    lower: makePairHandle(lowerGroup, lowerRigs, lowerFeathers, lowerDirty, lowerEyes, {
      pairScale: 0.34,
      pairDelay: 1.10,
      cupFactor: 0.14,
      tipWaveAmp: 0.12,
      moveScaleBoost: 0.68,
      moveLiftShDeg: 26,
      moveLiftElDeg: 14,
      moveLiftWrDeg: 11
    }),
    geometries
  };
}

/**
 * Create shared almond eye geometries once so all wings & rings share memory cleanly.
 */
export function createSharedEyeGeometries() {
  return {
    eyeBezelGeo: createAlmondBezelGeometry(0.118, 0.072, 0.032),
    eyeBallGeo: createAlmondEyeballGeometry(0.088, 0.056, 0.030)
  };
}
