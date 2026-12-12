import * as THREE from 'three';
import { MAGIC_KB_SLOPE_RAD, MAGIC_KB_SPEC, MAGIC_KEYBOARD_KEYS, MagicKeyDef } from './keyboardLayout';
import {
  MUG_DIMENSIONS,
  PEN_CUP_DIMENSIONS,
  STATIONERY_ITEMS_SPEC,
  STEAM_WISP_COUNT,
  computeSteamWispState
} from './accessorySpecs';
import {
  LAMP_BULB_EMISSIVE_HEX,
  LAMP_COLOR_HEX,
  LAMP_INDICATOR_ON_HEX,
  formatLampTooltip
} from './lampController';
import { MONITOR_SPEC, evalMonitorRearZ } from './monitorSpec';
import { CHAIR_SPEC } from './chairSpec';
import {
  DeskBookCoverTextures,
  FrontWallStudyTextures,
  LibraryBookshelfTextures,
  PbrStudioSurfaceTextures,
  PlushRugTextures,
  evalRugPatternHeight
} from './textures';
import { buildLibraryBookshelf } from './libraryBookshelf';
import {
  CURTAIN_SPEC,
  DRAWER_SPEC,
  MovablePropMeta,
  computeCurtainLightingScales,
  computeCurtainPanelTransform
} from './workspaceInteractions';

export interface InteractiveDrawerHandle {
  index: number;
  label: string;
  group: THREE.Group;
  hitMeshes: THREE.Object3D[];
  setOpenMix: (mix: number) => void;
}

export interface InteractiveCurtainsHandle {
  leftPanel: THREE.Group;
  rightPanel: THREE.Group;
  leftHitMesh: THREE.Object3D;
  rightHitMesh: THREE.Object3D;
  setCurtainClosed: (closedMix: number, timeSec: number, velL: number, velR: number) => void;
  updateCurtainSway: (timeSec: number, velL: number, velR: number) => void;
}

export interface MovablePropHandle {
  meta: MovablePropMeta;
  group: THREE.Group;
  hitMeshes: THREE.Object3D[];
  highlightMaterials: THREE.MeshStandardMaterial[];
  shadowMesh?: THREE.Mesh;
  snapToCup?: () => void;
  setDeskFlatPose?: (deskY: number) => void;
}

export interface WorkspaceHandles {
  root: THREE.Group;
  screenAnchor: THREE.Object3D;
  monitorScreenMesh: THREE.Mesh;
  lampGroup: THREE.Group;
  lampShadeMesh: THREE.Mesh;
  lampSpotLight: THREE.SpotLight;
  lampSpotTarget: THREE.Object3D;
  lampPointLight: THREE.PointLight;
  lampBulbMaterial: THREE.MeshPhysicalMaterial;
  lampReflectorMaterial: THREE.MeshStandardMaterial;
  lampIndicatorMaterial: THREE.MeshStandardMaterial;
  lampSwitchPivot: THREE.Group;
  lampInteractiveMaterials: THREE.MeshStandardMaterial[];
  hourHand: THREE.Object3D;
  minuteHand: THREE.Object3D;
  secondHand: THREE.Object3D;
  updateMugSteam: (elapsedSec: number) => void;
  curtains: InteractiveCurtainsHandle;
  drawers: InteractiveDrawerHandle[];
  movableProps: MovablePropHandle[];
  interactiveTargets: { mesh: THREE.Object3D; id: 'monitor' | 'lamp' | 'notes' | 'headphones'; label: string }[];
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[]; textures: THREE.Texture[] };
}

function makeRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw, hh);
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

/**
 * Generates an oval-cross-section, flared-root sculpted ceramic mug handle
 * along a planar XY CatmullRomCurve3 with guaranteed twist-free normals.
 */
function createSculptedMugHandleGeometry(
  curve: THREE.CatmullRomCurve3,
  curveSegs = 36,
  radialSegs = 16
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const binormal = new THREE.Vector3(0, 0, 1);
  const normal = new THREE.Vector3();

  for (let i = 0; i <= curveSegs; i++) {
    const t = i / curveSegs;
    const center = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    normal.crossVectors(binormal, tangent).normalize();

    const endDist = Math.min(t, 1 - t);
    const flare = 1 + 0.44 * Math.pow(Math.max(0, 1 - endDist / 0.16), 2);
    const rx = 0.0044 * flare; // in-plane thickness
    const rz = 0.0068 * flare; // wider comfortable thumb/finger grip depth

    for (let j = 0; j <= radialSegs; j++) {
      const v = j / radialSegs;
      const theta = v * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const px = center.x + normal.x * cosT * rx + binormal.x * sinT * rz;
      const py = center.y + normal.y * cosT * rx + binormal.y * sinT * rz;
      const pz = center.z + normal.z * cosT * rx + binormal.z * sinT * rz;
      positions.push(px, py, pz);
      uvs.push(t, v);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < curveSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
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
 * Generates a realistic 3D curved ovate Ficus leaf geometry with a gentle
 * V-fold along the central midrib and natural downward tip arch.
 */
function createCurvedLeafGeometry(): THREE.BufferGeometry {
  const uSegs = 6;
  const vSegs = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs; // 0 = stem base, 1 = leaf tip
    // Ovate Ficus profile width along length
    const profile = Math.sin(Math.pow(v, 0.72) * Math.PI) * (1 - 0.18 * v);
    const lengthY = v * 0.135;
    const archZ = -0.022 * Math.pow(v, 1.8) + 0.008 * Math.sin(v * Math.PI);

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs; // 0..1 across width
      const s = (u - 0.5) * 2; // -1..1
      const x = s * profile * 0.044;
      // Subtle natural V-fold cupping along midrib
      const vCup = Math.abs(s) * 0.006 * profile;
      const y = lengthY;
      const z = archZ + vCup;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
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
 * Generates an organic pleated sheer curtain panel with multi-harmonic folds,
 * tight header gathering, relaxed lower hem flare, and front/back edge wrap.
 */
function createDrapedCurtainGeometry(width: number, height: number): THREE.BufferGeometry {
  const segX = 36;
  const segY = 20;
  const geo = new THREE.PlaneGeometry(width, height, segX, segY);
  const pos = geo.attributes.position;
  const pinFactors = new Float32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const u = (px + width / 2) / width; // 0..1 across panel
    const v = (py + height / 2) / height; // 0 = bottom hem, 1 = top rod

    // Natural multi-harmonic irregular drape folds
    const gatherFactor = 0.85 + 0.35 * (1 - v);
    const primaryPleat = Math.sin(u * Math.PI * 11.5 + 0.4) * 0.036;
    const secondaryWave = Math.sin(u * Math.PI * 21.0 + v * 0.9) * 0.011 * (1 - v * 0.65);
    const edgeReturn = Math.sin(u * Math.PI) < 0.14 ? -0.014 : 0;
    const zOffset = (primaryPleat + secondaryWave) * gatherFactor + edgeReturn;

    // Slight natural flare from rod rings toward floor
    const xFlare = (px * (1 + (1 - v) * 0.08));
    pos.setX(i, xFlare);
    pos.setZ(i, zOffset);
    pinFactors[i] = 1 - v; // 0 at top rings, 1 at bottom hem
  }

  geo.setAttribute('aPinFactor', new THREE.Float32BufferAttribute(pinFactors, 1));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sweeps a beveled rounded-rectangle cross-section smoothly along a 3D CatmullRomCurve3
 * using parallel-transport (Bishop) frames to guarantee twist-free highlights on curved frames.
 */
function createSweptRoundedBarGeometry(
  curve: THREE.CatmullRomCurve3,
  halfW: number,
  halfT: number,
  cornerR: number,
  curveSegs = 28
): THREE.BufferGeometry {
  const ringPts = sampleRoundedRectPerimeter(halfW * 2, halfT * 2, cornerR, 3);
  const ringCount = ringPts.length;
  const frames = curve.computeFrenetFrames(curveSegs, false);

  // Align initial frame deterministically whether curve starts along YZ or X
  const t0 = frames.tangents[0].clone().normalize();
  const worldRight = new THREE.Vector3(1, 0, 0);
  const side0 = new THREE.Vector3().crossVectors(t0, worldRight);
  let prevNormal: THREE.Vector3;
  if (side0.lengthSq() > 1e-4) {
    prevNormal = new THREE.Vector3().crossVectors(side0, t0).normalize();
  } else {
    const worldUp = new THREE.Vector3(0, 1, 0);
    const sideUp = new THREE.Vector3().crossVectors(t0, worldUp);
    prevNormal = new THREE.Vector3().crossVectors(sideUp, t0).normalize();
  }
  let prevTangent = t0.clone();

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= curveSegs; i++) {
    const u = i / curveSegs;
    const center = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).normalize();

    if (i > 0) {
      const rotAxis = new THREE.Vector3().crossVectors(prevTangent, tangent);
      const sinA = rotAxis.length();
      if (sinA > 1e-6) {
        rotAxis.divideScalar(sinA);
        const angle = Math.atan2(sinA, THREE.MathUtils.clamp(prevTangent.dot(tangent), -1, 1));
        prevNormal.applyAxisAngle(rotAxis, angle).normalize();
      }
      prevTangent.copy(tangent);
    }

    const binormal = new THREE.Vector3().crossVectors(tangent, prevNormal).normalize();
    const normal = new THREE.Vector3().crossVectors(binormal, tangent).normalize();

    for (let j = 0; j <= ringCount; j++) {
      const [rx, ry] = ringPts[j % ringCount];
      // rx along horizontal normal/binormal depending on curve plane; here X stays side-to-side
      const px = center.x + normal.x * rx + binormal.x * ry;
      const py = center.y + normal.y * rx + binormal.y * ry;
      const pz = center.z + normal.z * rx + binormal.z * ry;
      positions.push(px, py, pz);
      uvs.push(j / ringCount, u);
    }
  }

  const stride = ringCount + 1;
  for (let i = 0; i < curveSegs; i++) {
    for (let j = 0; j < ringCount; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  // Cap both ends cleanly
  const capEnd = (iIdx: number, flip: boolean) => {
    const u = iIdx / curveSegs;
    const center = curve.getPointAt(u);
    const cIdx = positions.length / 3;
    positions.push(center.x, center.y, center.z);
    uvs.push(0.5, 0.5);
    const base = iIdx * stride;
    for (let j = 0; j < ringCount; j++) {
      if (flip) indices.push(cIdx, base + j, base + j + 1);
      else indices.push(cIdx, base + j + 1, base + j);
    }
  };
  capEnd(0, false);
  capEnd(curveSegs, true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a thick, plush revolved circular upholstered seat cushion (with smooth
 * SplineCurve crown & rounded edge + distortion-free fabric UVs) and matching
 * contoured white under-seat support shell.
 */
function createCircularSeatGeometries(
  radius: number,
  thickness: number
): { cushionGeo: THREE.BufferGeometry; underPanGeo: THREE.BufferGeometry } {
  const ht = thickness * 0.5;
  const cushionCurve = new THREE.SplineCurve([
    new THREE.Vector2(0, -ht * 0.86),
    new THREE.Vector2(radius * 0.55, -ht * 0.84),
    new THREE.Vector2(radius * 0.88, -ht * 0.62),
    new THREE.Vector2(radius * 0.978, -ht * 0.28),
    new THREE.Vector2(radius, ht * 0.08),
    new THREE.Vector2(radius * 0.955, ht * 0.50),
    new THREE.Vector2(radius * 0.84, ht * 0.78),
    new THREE.Vector2(radius * 0.60, ht * 0.92),
    new THREE.Vector2(radius * 0.28, ht * 0.96),
    new THREE.Vector2(0, ht * 0.95)
  ]);
  const cushionGeo = new THREE.LatheGeometry(cushionCurve.getPoints(30), 60);
  // Normalize UVs to match upholstery weave scale across top and curved rounded edges
  const cUv = cushionGeo.attributes.uv;
  if (cUv) {
    for (let i = 0; i < cUv.count; i++) {
      cUv.setXY(i, cUv.getX(i) * 4.1, cUv.getY(i) * 0.96);
    }
    cUv.needsUpdate = true;
  }

  const panCurve = new THREE.SplineCurve([
    new THREE.Vector2(0, -ht * 1.16),
    new THREE.Vector2(radius * 0.38, -ht * 1.15),
    new THREE.Vector2(radius * 0.70, -ht * 1.00),
    new THREE.Vector2(radius * 0.91, -ht * 0.66),
    new THREE.Vector2(radius * 0.965, -ht * 0.30),
    new THREE.Vector2(radius * 0.92, -ht * 0.38),
    new THREE.Vector2(radius * 0.62, -ht * 0.84),
    new THREE.Vector2(0, -ht * 0.86)
  ]);
  const underPanGeo = new THREE.LatheGeometry(panCurve.getPoints(24), 56);

  return { cushionGeo, underPanGeo };
}

/**
 * Generates a rounded, medium-height ergonomic upholstered backrest cushion,
 * perimeter piping welt, and seamless smooth white structural rear cover shell
 * (zero exposed plates or fasteners).
 */
function createErgonomicBackrestGeometries(
  width: number,
  height: number,
  thickness: number
): { cushionGeo: THREE.BufferGeometry; weltGeo: THREE.BufferGeometry; rearCoverGeo: THREE.BufferGeometry } {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const ht = thickness * 0.5;
  const thetaSegs = 48;
  const rSegs = 12;
  const totalRings = rSegs * 2;

  const evalOutline = (theta: number): [number, number] => {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const exp = 2 / 2.38;
    let ox = Math.sign(c) * Math.pow(Math.abs(c), exp) * hw;
    const oy = Math.sign(s) * Math.pow(Math.abs(s), exp) * hh;
    const yNorm = oy / hh;
    const taper = 0.93 + 0.08 * ((yNorm + 1) * 0.5);
    ox *= taper;
    return [ox, oy];
  };

  const evalWrapZ = (x: number, y: number): number => {
    const xNorm = x / hw;
    const yNorm = y / hh;
    return -0.036 * (xNorm * xNorm) + 0.012 * yNorm;
  };

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let ir = 0; ir <= totalRings; ir++) {
    const isFront = ir <= rSegs;
    const r = isFront ? ir / rSegs : (totalRings - ir) / rSegs;

    for (let it = 0; it <= thetaSegs; it++) {
      const theta = (it / thetaSegs) * Math.PI * 2;
      const [rimX, rimY] = evalOutline(theta);
      const x = rimX * r;
      const y = rimY * r;
      const wrapZ = evalWrapZ(x, y);
      // Fuller rounded pillow shoulder & plush ergonomic dome
      const dome = Math.pow(Math.max(0, 1 - Math.pow(r, 2.85)), 0.44);
      const zOffset = isFront ? -ht * 1.08 * dome : ht * 0.86 * dome;

      positions.push(x, y, wrapZ + zOffset);
      uvs.push((x / width + 0.5) * 1.2, (y / height + 0.5) * 1.2);
    }
  }

  const stride = thetaSegs + 1;
  for (let ir = 0; ir < totalRings; ir++) {
    for (let it = 0; it < thetaSegs; it++) {
      const a = ir * stride + it;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const cushionGeo = new THREE.BufferGeometry();
  cushionGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  cushionGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  cushionGeo.setIndex(indices);
  cushionGeo.computeVertexNormals();

  // Continuous perimeter French-seam piping welt tucked cleanly on cushion seam
  const weltPts: THREE.Vector3[] = [];
  for (let it = 0; it < thetaSegs; it++) {
    const theta = (it / thetaSegs) * Math.PI * 2;
    const [x, y] = evalOutline(theta);
    const wrapZ = evalWrapZ(x, y);
    weltPts.push(new THREE.Vector3(x * 0.996, y * 0.996, wrapZ - 0.001));
  }
  const weltCurve = new THREE.CatmullRomCurve3(weltPts, true);
  const weltGeo = new THREE.TubeGeometry(weltCurve, 68, 0.0036, 10, true);

  // Clean, smooth, contoured white structural rear cover hugging the cushion back face
  // with zero exposed screws, plates, or gaps.
  const coverPos: number[] = [];
  const coverUv: number[] = [];
  const coverIdx: number[] = [];
  const coverRings = 12; // 0..10 outer shell dome + lip tucking into pink cushion

  const evalCoverOutline = (theta: number): [number, number] => {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const exp = 2 / 2.25;
    const wScale = 0.56;
    const hScale = 0.62;
    let cx = Math.sign(c) * Math.pow(Math.abs(c), exp) * hw * wScale;
    const cy = Math.sign(s) * Math.pow(Math.abs(s), exp) * hh * hScale - 0.024;
    const yLocalNorm = (cy + 0.024) / (hh * hScale);
    // Subtle tapered shield narrowing gracefully toward the lumbar spine
    cx *= 0.82 + 0.22 * ((yLocalNorm + 1) * 0.5);
    return [cx, cy];
  };

  for (let ir = 0; ir <= coverRings; ir++) {
    const isLip = ir >= coverRings - 1;
    const r = ir <= coverRings - 2 ? ir / (coverRings - 2) : 1.0;
    const xyScale = ir === coverRings ? 0.955 : r;

    for (let it = 0; it <= thetaSegs; it++) {
      const theta = (it / thetaSegs) * Math.PI * 2;
      const [rimX, rimY] = evalCoverOutline(theta);
      const x = rimX * xyScale;
      const y = rimY * xyScale - 0.024 * (1 - xyScale);
      const wrapZ = evalWrapZ(x, y);

      // Compute pink cushion rear face Z at (x, y) so cover edge seats completely flush
      const rBack = Math.min(0.98, Math.hypot(x / hw, y / hh));
      const cushionBackDome = Math.pow(Math.max(0, 1 - Math.pow(rBack, 2.85)), 0.44);
      const cushionBackZ = wrapZ + ht * 0.86 * cushionBackDome;

      let z: number;
      if (ir === coverRings) {
        // Tuck cleanly inside cushion back so edge shows zero gap
        z = cushionBackZ - 0.006;
      } else if (isLip) {
        z = cushionBackZ + 0.0015;
      } else {
        const shellArch = Math.pow(Math.max(0, 1 - Math.pow(r, 2.3)), 0.56);
        z = cushionBackZ + 0.002 + 0.024 * shellArch;
      }

      coverPos.push(x, y, z);
      coverUv.push(x / width + 0.5, y / height + 0.5);
    }
  }

  for (let ir = 0; ir < coverRings; ir++) {
    for (let it = 0; it < thetaSegs; it++) {
      const a = ir * stride + it;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      coverIdx.push(a, d, b);
      coverIdx.push(a, c, d);
    }
  }

  const rearCoverGeo = new THREE.BufferGeometry();
  rearCoverGeo.setAttribute('position', new THREE.Float32BufferAttribute(coverPos, 3));
  rearCoverGeo.setAttribute('uv', new THREE.Float32BufferAttribute(coverUv, 2));
  rearCoverGeo.setIndex(coverIdx);
  rearCoverGeo.computeVertexNormals();

  return { cushionGeo, weltGeo, rearCoverGeo };
}

/**
 * Generates plush rounded-pill pink armrest cushion pads, matching seam piping,
 * and sculpted white structural cradle shells with uniform upholstery UVs.
 */
function createArmrestPadGeometries(
  width: number,
  length: number,
  thickness: number
): { padGeo: THREE.BufferGeometry; padWeltGeo: THREE.BufferGeometry; cradleGeo: THREE.BufferGeometry } {
  const hw = width * 0.5;
  const hl = length * 0.5;
  const ht = thickness * 0.5;
  const thetaSegs = 40;
  const rSegs = 8;
  const totalRings = rSegs * 2;

  const evalArmOutline = (theta: number): [number, number] => {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const exp = 2 / 3.1;
    return [Math.sign(c) * Math.pow(Math.abs(c), exp) * hw, Math.sign(s) * Math.pow(Math.abs(s), exp) * hl];
  };

  const pPos: number[] = [];
  const pUv: number[] = [];
  const pIdx: number[] = [];

  for (let ir = 0; ir <= totalRings; ir++) {
    const isTop = ir <= rSegs;
    const r = isTop ? ir / rSegs : (totalRings - ir) / rSegs;

    for (let it = 0; it <= thetaSegs; it++) {
      const theta = (it / thetaSegs) * Math.PI * 2;
      const [rx, rz] = evalArmOutline(theta);
      const x = rx * r;
      const z = rz * r;
      const dome = Math.pow(Math.max(0, 1 - Math.pow(r, 2.6)), 0.45);
      const y = isTop ? ht * 1.05 * dome : -ht * 0.55 * dome;
      pPos.push(x, y, z);
      pUv.push(x * 2.87 + 0.5, z * 2.87 + 0.5);
    }
  }

  const stride = thetaSegs + 1;
  for (let ir = 0; ir < totalRings; ir++) {
    for (let it = 0; it < thetaSegs; it++) {
      const a = ir * stride + it;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      pIdx.push(a, b, d);
      pIdx.push(a, d, c);
    }
  }

  const padGeo = new THREE.BufferGeometry();
  padGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
  padGeo.setAttribute('uv', new THREE.Float32BufferAttribute(pUv, 2));
  padGeo.setIndex(pIdx);
  padGeo.computeVertexNormals();

  const weltPts: THREE.Vector3[] = [];
  for (let it = 0; it < thetaSegs; it++) {
    const theta = (it / thetaSegs) * Math.PI * 2;
    const [rx, rz] = evalArmOutline(theta);
    weltPts.push(new THREE.Vector3(rx * 0.975, -0.0022, rz * 0.975));
  }
  const padWeltGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(weltPts, true), 48, 0.0024, 8, true);

  const cradleShape = makeRoundedRectShape(width * 0.91, length * 0.93, width * 0.36);
  const cradleGeo = new THREE.ExtrudeGeometry(cradleShape, {
    depth: 0.010,
    bevelEnabled: true,
    bevelThickness: 0.0035,
    bevelSize: 0.0035,
    bevelSegments: 3,
    curveSegments: 14
  });
  cradleGeo.rotateX(Math.PI / 2);

  return { padGeo, padWeltGeo, cradleGeo };
}

/**
 * Builds a clean molded open-bottom arch hood for twin-wheel chair casters
 * (zero internal pie spokes).
 */
function createCasterHoodGeometry(wheelRadius: number, width: number): THREE.BufferGeometry {
  const outerR = wheelRadius + 0.0055;
  const innerR = wheelRadius + 0.0018;
  const startA = -0.22;
  const endA = Math.PI + 0.22;
  const segs = 18;

  const shape = new THREE.Shape();
  for (let i = 0; i <= segs; i++) {
    const a = startA + (i / segs) * (endA - startA);
    const px = Math.cos(a) * outerR;
    const py = Math.sin(a) * outerR;
    if (i === 0) shape.moveTo(px, py);
    else shape.lineTo(px, py);
  }
  for (let i = segs; i >= 0; i--) {
    const a = startA + (i / segs) * (endA - startA);
    shape.lineTo(Math.cos(a) * innerR, Math.sin(a) * innerR);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.0015,
    bevelSize: 0.0015,
    bevelSegments: 2
  });
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(Math.PI / 2);
  return geo;
}

/**
 * Samples a closed CCW rounded-rectangle perimeter in the XZ plane (looking down from +Y).
 */
function sampleRoundedRectPerimeter(
  width: number,
  depth: number,
  radius: number,
  cornerSegs = 4
): [number, number][] {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const r = Math.min(radius, hw * 0.45, hd * 0.45);
  const pts: [number, number][] = [];

  // Corner 0: Front-Right (+X, +Z) sweeping +Z edge -> +X edge
  for (let i = 0; i <= cornerSegs; i++) {
    const a = (i / cornerSegs) * (Math.PI * 0.5);
    pts.push([hw - r + Math.sin(a) * r, hd - r + Math.cos(a) * r]);
  }
  // Corner 1: Back-Right (+X, -Z) sweeping +X edge -> -Z edge
  for (let i = 0; i <= cornerSegs; i++) {
    const a = (i / cornerSegs) * (Math.PI * 0.5);
    pts.push([hw - r + Math.cos(a) * r, -hd + r - Math.sin(a) * r]);
  }
  // Corner 2: Back-Left (-X, -Z) sweeping -Z edge -> -X edge
  for (let i = 0; i <= cornerSegs; i++) {
    const a = (i / cornerSegs) * (Math.PI * 0.5);
    pts.push([-hw + r - Math.sin(a) * r, -hd + r - Math.cos(a) * r]);
  }
  // Corner 3: Front-Left (-X, +Z) sweeping -X edge -> +Z edge
  for (let i = 0; i <= cornerSegs; i++) {
    const a = (i / cornerSegs) * (Math.PI * 0.5);
    pts.push([-hw + r - Math.cos(a) * r, hd - r + Math.sin(a) * r]);
  }
  return pts;
}

/**
 * Builds the machined aluminum wedge unibody chassis for the full-size Magic Keyboard
 * with flat underside, subtle bottom edge chamfer, and sloped top deck.
 */
function createWedgeKeyboardHousingGeometry(
  width: number,
  depth: number,
  backH: number,
  frontH: number,
  cornerRadius: number
): THREE.BufferGeometry {
  const perim0 = sampleRoundedRectPerimeter(width - 0.0022, depth - 0.0022, Math.max(0.002, cornerRadius - 0.0011), 6);
  const perim1 = sampleRoundedRectPerimeter(width, depth, cornerRadius, 6);
  const perim2 = sampleRoundedRectPerimeter(width - 0.0006, depth - 0.0006, Math.max(0.002, cornerRadius - 0.0003), 6);
  const count = perim1.length;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const topYAtZ = (z: number) => {
    const t = THREE.MathUtils.clamp((z + depth * 0.5) / depth, 0, 1);
    return THREE.MathUtils.lerp(backH, frontH, t) - 0.0004;
  };

  // Side-wall quad strip (3 rings: bottom chamfer, lower shoulder, top deck rim)
  const ringBase = 0;
  for (let i = 0; i <= count; i++) {
    const idx = i % count;
    const [x0, z0] = perim0[idx];
    const [x1, z1] = perim1[idx];
    const [x2, z2] = perim2[idx];
    const u = i / count;

    positions.push(x0, 0.0, z0);
    uvs.push(u, 0);
    positions.push(x1, Math.min(0.0014, topYAtZ(z1) * 0.35), z1);
    uvs.push(u, 0.3);
    positions.push(x2, topYAtZ(z2), z2);
    uvs.push(u, 1.0);
  }

  for (let i = 0; i < count; i++) {
    const col0 = ringBase + i * 3;
    const col1 = ringBase + (i + 1) * 3;
    for (let r = 0; r < 2; r++) {
      const a = col0 + r;
      const b = col1 + r;
      const c = col0 + r + 1;
      const d = col1 + r + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  // Crisp flat top cap (unshared vertices so top normals stay planar)
  const topCenterIdx = positions.length / 3;
  positions.push(0, (backH + frontH) * 0.5 - 0.0004, 0);
  uvs.push(0.5, 0.5);
  const topRingStart = positions.length / 3;
  for (let i = 0; i < count; i++) {
    const [x, z] = perim2[i];
    positions.push(x, topYAtZ(z), z);
    uvs.push(x / width + 0.5, z / depth + 0.5);
  }
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count;
    indices.push(topCenterIdx, topRingStart + i, topRingStart + next);
  }

  // Flat underside cap facing -Y
  const botCenterIdx = positions.length / 3;
  positions.push(0, 0, 0);
  uvs.push(0.5, 0.5);
  const botRingStart = positions.length / 3;
  for (let i = 0; i < count; i++) {
    const [x, z] = perim0[i];
    positions.push(x, 0, z);
    uvs.push(x / width + 0.5, z / depth + 0.5);
  }
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count;
    indices.push(botCenterIdx, botRingStart + next, botRingStart + i);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds the milled perimeter aluminum bezel frame around the keyboard well using
 * explicit outer-to-inner quad strips (zero earcut/hole triangulation artifacts).
 */
function createKeyboardBezelRimGeometry(
  outerW: number,
  outerD: number,
  outerR: number,
  innerW: number,
  innerD: number,
  innerR: number,
  rimHeight: number
): THREE.BufferGeometry {
  const outer = sampleRoundedRectPerimeter(outerW, outerD, outerR, 6);
  const inner = sampleRoundedRectPerimeter(innerW, innerD, innerR, 6);
  const count = outer.length;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pushStrip = (
    ringA: [number, number][],
    yA: number,
    ringB: [number, number][],
    yB: number
  ) => {
    const start = positions.length / 3;
    for (let i = 0; i <= count; i++) {
      const idx = i % count;
      const u = i / count;
      positions.push(ringA[idx][0], yA, ringA[idx][1]);
      uvs.push(u, 0);
      positions.push(ringB[idx][0], yB, ringB[idx][1]);
      uvs.push(u, 1);
    }
    for (let i = 0; i < count; i++) {
      const a = start + i * 2;
      const b = a + 2;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  };

  // Top bezel ring (+Y), inner well wall (inward), outer rim lip (outward)
  pushStrip(outer, rimHeight, inner, rimHeight);
  pushStrip(inner, rimHeight, inner, 0);
  pushStrip(outer, -0.0002, outer, rimHeight);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an individual scissor-switch beveled keycap with realistic tapered walls,
 * softly rounded corners, and crisp top bevel for sharp key shadows and highlights.
 */
function createTaperedKeycapGeometry(width: number, depth: number, height: number): THREE.BufferGeometry {
  const basePts = sampleRoundedRectPerimeter(width, depth, 0.0016, 4);
  const midPts = sampleRoundedRectPerimeter(width - 0.0011, depth - 0.0011, 0.0013, 4);
  const topPts = sampleRoundedRectPerimeter(width - 0.0017, depth - 0.0017, 0.0011, 4);
  const count = basePts.length;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= count; i++) {
    const idx = i % count;
    const [x0, z0] = basePts[idx];
    const [x1, z1] = midPts[idx];
    const [x2, z2] = topPts[idx];
    const u = i / count;

    positions.push(x0, 0, z0);
    uvs.push(u, 0);
    positions.push(x1, height * 0.80, z1);
    uvs.push(u, 0.78);
    positions.push(x2, height, z2);
    uvs.push(u, 1.0);
  }

  for (let i = 0; i < count; i++) {
    const col0 = i * 3;
    const col1 = (i + 1) * 3;
    for (let r = 0; r < 2; r++) {
      const a = col0 + r;
      const b = col1 + r;
      const c = col0 + r + 1;
      const d = col1 + r + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  // Planar top face (unshared vertices for crisp specular rim vs top transition)
  const topCenterIdx = positions.length / 3;
  positions.push(0, height, 0);
  uvs.push(0.5, 0.5);
  const topRingStart = positions.length / 3;
  for (let i = 0; i < count; i++) {
    const [x, z] = topPts[i];
    positions.push(x, height, z);
    uvs.push(x / width + 0.5, z / depth + 0.5);
  }
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count;
    indices.push(topCenterIdx, topRingStart + i, topRingStart + next);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function evalMagicMouseRim(theta: number, width: number, length: number): [number, number] {
  const hw = width * 0.5;
  const hl = length * 0.5;
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const exp = 2 / 2.65;
  const rx = Math.sign(c) * Math.pow(Math.abs(c), exp) * hw;
  const rz = Math.sign(s) * Math.pow(Math.abs(s), exp) * hl;
  return [rx, rz];
}

function makeMagicMousePlanformShape(width: number, length: number, segs = 48): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < segs; i++) {
    const theta = (i / segs) * Math.PI * 2;
    const [x, z] = evalMagicMouseRim(theta, width, length);
    if (i === 0) shape.moveTo(x, z);
    else shape.lineTo(x, z);
  }
  shape.closePath();
  return shape;
}

/**
 * Generates the signature low-profile, doubly curved satin-white multi-touch shell
 * of the Apple Magic Mouse using a seamless polar grid tied to the exact squircle rim.
 */
function createMagicMouseTopGeometry(
  width: number,
  length: number,
  peakHeight: number,
  seamY: number
): THREE.BufferGeometry {
  const radialSegs = 18;
  const thetaSegs = 56;
  const crownZ = length * 0.04; // Subtle asymmetric crown slightly behind midpoint

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Rings 0..radialSegs span crown (r=0) to outer rim (r=1); ring radialSegs+1 tucks 0.7mm into seam
  const totalRings = radialSegs + 1;
  for (let ir = 0; ir <= totalRings; ir++) {
    const isSkirt = ir === totalRings;
    const r = isSkirt ? 1.0 : ir / radialSegs;
    const scaleXY = isSkirt ? 0.992 : r;

    for (let it = 0; it <= thetaSegs; it++) {
      const theta = (it / thetaSegs) * Math.PI * 2;
      const [rimX, rimZ] = evalMagicMouseRim(theta, width, length);

      const x = rimX * scaleXY;
      const z = THREE.MathUtils.lerp(crownZ, rimZ, scaleXY);

      let y = seamY - 0.0007;
      if (!isSkirt) {
        // Low-slung front nose, sculpted arched crown, smooth continuous edge roll-off
        const zNorm = THREE.MathUtils.clamp(z / (length * 0.5), -1, 1);
        const noseTaper = 1.0 - 0.12 * Math.max(0, -zNorm);
        const dome = Math.pow(Math.max(0, 1 - Math.pow(r, 2.38)), 0.56);
        y = seamY + (peakHeight - seamY) * dome * noseTaper;
      }

      positions.push(x, y, z);
      uvs.push(x / width + 0.5, z / length + 0.5);
    }
  }

  const stride = thetaSegs + 1;
  for (let ir = 0; ir < totalRings; ir++) {
    for (let it = 0; it < thetaSegs; it++) {
      const a = ir * stride + it;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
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
 * Generates an ultra-slim, anodized all-in-one display unibody housing:
 * - Crisp chamfered metallic perimeter lip around the front glass & chin pocket
 * - Flat 11.5mm machined side profile
 * - Smoothly curved, pillowed rear aluminum unibody shell
 * Returns { perimeterGeo, rearShellGeo } with unshared edge vertices so flat side
 * bands, chamfers, and curved back reflect studio highlights cleanly without normal bleed.
 */
function createSculptedMonitorBodyGeometries(
  width: number,
  height: number,
  cornerRadius: number,
  edgeDepth: number,
  rearCrownDepth: number
): { perimeterGeo: THREE.BufferGeometry; rearShellGeo: THREE.BufferGeometry } {
  const outer = sampleRoundedRectPerimeter(width, height, cornerRadius, 8);
  const chamferOuter = sampleRoundedRectPerimeter(
    width - 0.0022,
    height - 0.0022,
    Math.max(0.004, cornerRadius - 0.0011),
    8
  );
  const innerPocket = sampleRoundedRectPerimeter(
    width - 0.0038,
    height - 0.0038,
    Math.max(0.004, cornerRadius - 0.0019),
    8
  );
  const count = outer.length;

  // 1. Perimeter metallic frame + solid front inner backing (XY plane, depth along Z)
  const pPos: number[] = [];
  const pUv: number[] = [];
  const pIdx: number[] = [];

  const pushZStrip = (
    ringA: [number, number][],
    zA: number,
    ringB: [number, number][],
    zB: number
  ) => {
    const start = pPos.length / 3;
    for (let i = 0; i <= count; i++) {
      const idx = i % count;
      const u = i / count;
      pPos.push(ringA[idx][0], ringA[idx][1], zA);
      pUv.push(u, 0);
      pPos.push(ringB[idx][0], ringB[idx][1], zB);
      pUv.push(u, 1);
    }
    for (let i = 0; i < count; i++) {
      const a = start + i * 2;
      const b = a + 2;
      const c = a + 1;
      const d = b + 1;
      pIdx.push(a, b, d);
      pIdx.push(a, d, c);
    }
  };

  // Front inner pocket backing wall (z = +0.0028) -> inner lip -> chamfer -> flat side -> rear chamfer
  pushZStrip(innerPocket, 0.0028, innerPocket, 0.0058);
  pushZStrip(innerPocket, 0.0058, chamferOuter, 0.0058);
  pushZStrip(chamferOuter, 0.0058, outer, 0.0046);
  pushZStrip(outer, 0.0046, outer, -edgeDepth + 0.0014);
  pushZStrip(outer, -edgeDepth + 0.0014, chamferOuter, -edgeDepth);

  // Solid front backing disc at z = +0.0028 (guarantees zero backlight bleed)
  const fCenterIdx = pPos.length / 3;
  pPos.push(0, 0, 0.0028);
  pUv.push(0.5, 0.5);
  const fStart = pPos.length / 3;
  for (let i = 0; i < count; i++) {
    const [x, y] = innerPocket[i];
    pPos.push(x, y, 0.0028);
    pUv.push(x / width + 0.5, y / height + 0.5);
  }
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count;
    pIdx.push(fCenterIdx, fStart + i, fStart + next);
  }

  const perimeterGeo = new THREE.BufferGeometry();
  perimeterGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
  perimeterGeo.setAttribute('uv', new THREE.Float32BufferAttribute(pUv, 2));
  perimeterGeo.setIndex(pIdx);
  perimeterGeo.computeVertexNormals();

  // 2. Smooth curved & polished rear unibody shell (polar grid meeting chamferOuter at -edgeDepth)
  const radialSegs = 16;
  const rPos: number[] = [];
  const rUv: number[] = [];
  const rIdx: number[] = [];

  for (let ir = 0; ir <= radialSegs; ir++) {
    const r = ir / radialSegs;
    for (let ip = 0; ip <= count; ip++) {
      const idx = ip % count;
      const [rimX, rimY] = chamferOuter[idx];
      const px = rimX * r;
      const py = rimY * r;
      // Evaluate exact rear curvature while ensuring outer ring meets -edgeDepth flush
      const pz = ir === radialSegs ? -edgeDepth : evalMonitorRearZ(px, py);
      rPos.push(px, py, pz);
      rUv.push(px / width + 0.5, py / height + 0.5);
    }
  }

  const stride = count + 1;
  for (let ir = 0; ir < radialSegs; ir++) {
    for (let ip = 0; ip < count; ip++) {
      const a = ir * stride + ip;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      // Winding faces -Z (away from viewer in front, toward rear camera)
      rIdx.push(a, d, b);
      rIdx.push(a, c, d);
    }
  }

  const rearShellGeo = new THREE.BufferGeometry();
  rearShellGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
  rearShellGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
  rearShellGeo.setIndex(rIdx);
  rearShellGeo.computeVertexNormals();

  void rearCrownDepth;
  return { perimeterGeo, rearShellGeo };
}

/**
 * Builds a cushioned, rounded-corner sculpted plush rug base with 3D carved
 * geometric relief, tailored serged edge binding, and 3 graduated fibre tip shells
 * so soft pile fibres and carved grooves catch light naturally from every angle.
 */
function createPlushCarvedRugGeometries(
  width: number,
  depth: number,
  cornerRadius: number
): {
  baseGeo: THREE.BufferGeometry;
  shellGeos: THREE.BufferGeometry[];
  bindingGeo: THREE.BufferGeometry;
} {
  const perim = sampleRoundedRectPerimeter(width, depth, cornerRadius, 12);
  const pCount = perim.length;
  const stride = pCount + 1;

  // 1. Sculpted plush base (44 radial rings across top + 3 cushioned edge-roll rings to floor)
  const topRings = 44;
  const totalRings = topRings + 3;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let ir = 0; ir <= totalRings; ir++) {
    const isTop = ir <= topRings;
    const r = isTop ? ir / topRings : 1.0;

    for (let ip = 0; ip <= pCount; ip++) {
      const [rimX, rimZ] = perim[ip % pCount];
      let scaleXZ = r;
      let y = 0;

      if (isTop) {
        const px = rimX * r;
        const pz = rimZ * r;
        const u = px / width + 0.5;
        const v = 0.5 - pz / depth;
        const patH = evalRugPatternHeight(u, v);
        const edgeRoll = 1.0 - 0.16 * Math.pow(Math.max(0, (r - 0.94) / 0.06), 2);
        y = (0.0094 + patH * 0.0028) * edgeRoll;
        pos.push(px, y, pz);
        uvs.push(u, v);
      } else {
        const bevelStep = ir - topRings; // 1, 2, 3
        if (bevelStep === 1) {
          scaleXZ = 1.003;
          y = 0.0072;
        } else if (bevelStep === 2) {
          scaleXZ = 1.004;
          y = 0.0034;
        } else {
          scaleXZ = 0.996;
          y = 0.0002;
        }
        const px = rimX * scaleXZ;
        const pz = rimZ * scaleXZ;
        pos.push(px, y, pz);
        uvs.push(THREE.MathUtils.clamp(px / width + 0.5, 0, 1), THREE.MathUtils.clamp(0.5 - pz / depth, 0, 1));
      }
    }
  }

  for (let ir = 0; ir < totalRings; ir++) {
    for (let ip = 0; ip < pCount; ip++) {
      const a = ir * stride + ip;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      idx.push(a, c, d);
      idx.push(a, d, b);
    }
  }

  const baseGeo = new THREE.BufferGeometry();
  baseGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  baseGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  baseGeo.setAttribute('uv2', new THREE.Float32BufferAttribute(uvs.slice(), 2));
  baseGeo.setIndex(idx);
  baseGeo.computeVertexNormals();
  baseGeo.computeTangents();

  // 2. Three graduated plush fibre tip shells (+1.0mm, +2.1mm, +3.1mm above sculpted base)
  const shellOffsets = [0.0010, 0.0021, 0.0031];
  const shellRings = 30;
  const shellGeos = shellOffsets.map((yLift) => {
    const sPos: number[] = [];
    const sUv: number[] = [];
    const sIdx: number[] = [];

    for (let ir = 0; ir <= shellRings; ir++) {
      const r = (ir / shellRings) * 0.994;
      for (let ip = 0; ip <= pCount; ip++) {
        const [rimX, rimZ] = perim[ip % pCount];
        const px = rimX * r;
        const pz = rimZ * r;
        const u = px / width + 0.5;
        const v = 0.5 - pz / depth;
        const patH = evalRugPatternHeight(u, v);
        const edgeRoll = 1.0 - 0.16 * Math.pow(Math.max(0, (r - 0.94) / 0.06), 2);
        const y = (0.0094 + patH * 0.0028) * edgeRoll + yLift * (0.45 + 0.55 * patH);
        sPos.push(px, y, pz);
        sUv.push(u, v);
      }
    }

    for (let ir = 0; ir < shellRings; ir++) {
      for (let ip = 0; ip < pCount; ip++) {
        const a = ir * stride + ip;
        const b = a + 1;
        const c = a + stride;
        const d = c + 1;
        sIdx.push(a, c, d);
        sIdx.push(a, d, b);
      }
    }

    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
    sg.setAttribute('uv2', new THREE.Float32BufferAttribute(sUv.slice(), 2));
    sg.setIndex(sIdx);
    sg.computeVertexNormals();
    sg.computeTangents();
    return sg;
  });

  // 3. Tailored serged/overlocked perimeter edge binding welt
  const bindingPts = perim.map(([px, pz]) => new THREE.Vector3(px * 1.001, 0.0052, pz * 1.001));
  const bindingCurve = new THREE.CatmullRomCurve3(bindingPts, true);
  const bindingGeo = new THREE.TubeGeometry(bindingCurve, 140, 0.0046, 10, true);

  return { baseGeo, shellGeos, bindingGeo };
}

export function buildBlushWorkspace(params: {
  woodFloor: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };
  deskTextures: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };
  lightWoodTextures: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };
  boucle: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };
  curtains: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };
  rugTextures: PlushRugTextures;
  clockFaceMap: THREE.Texture;
  editorialArtMap: THREE.Texture;
  frontWallTextures: FrontWallStudyTextures;
  leafTextures: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };
  soilTextures: { map: THREE.Texture; normalMap: THREE.Texture; roughnessMap: THREE.Texture };
  bookPagesMap: THREE.Texture;
  deskBookCovers: DeskBookCoverTextures;
  shelfSpineLabels: THREE.Texture[];
  rulerMap: THREE.Texture;
  kbLegendsMap: THREE.Texture;
  cloudNotes: { sheet1: THREE.Texture; sheet2: THREE.Texture };
  contactShadowMap: THREE.Texture;
  monitorFallbackMap: THREE.Texture;
  coffeeMap: THREE.Texture;
  steamWispMap: THREE.Texture;
  surfaceTextures: PbrStudioSurfaceTextures;
  libraryBookshelfTextures: LibraryBookshelfTextures;
}): WorkspaceHandles {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [
    params.woodFloor.map,
    params.woodFloor.normalMap,
    params.woodFloor.roughnessMap,
    params.deskTextures.map,
    params.deskTextures.normalMap,
    params.deskTextures.roughnessMap,
    params.lightWoodTextures.map,
    params.lightWoodTextures.normalMap,
    params.lightWoodTextures.roughnessMap,
    params.boucle.map,
    params.boucle.normalMap,
    params.boucle.roughnessMap,
    params.curtains.map,
    params.curtains.normalMap,
    params.curtains.roughnessMap,
    params.rugTextures.map,
    params.rugTextures.normalMap,
    params.rugTextures.roughnessMap,
    params.rugTextures.aoMap,
    params.rugTextures.pileAlphaMap,
    params.clockFaceMap,
    params.editorialArtMap,
    params.frontWallTextures.pegboardMap,
    params.frontWallTextures.pegboardBumpMap,
    params.frontWallTextures.pegboardNormalMap,
    params.frontWallTextures.pegboardRoughnessMap,
    params.frontWallTextures.motivationalPrintMap,
    params.frontWallTextures.creativeArtworkMap,
    params.frontWallTextures.studyDiagramMap,
    params.frontWallTextures.studyChecklistMap,
    params.frontWallTextures.javaNotesMap,
    params.frontWallTextures.htmlCssNotesMap,
    params.frontWallTextures.sqlNotesMap,
    params.frontWallTextures.washiTapeMap,
    params.frontWallTextures.bookClothBumpMap,
    params.frontWallTextures.bookClothNormalMap,
    params.frontWallTextures.bookPagesEdgeMap,
    params.frontWallTextures.paperBumpMap,
    params.frontWallTextures.paperNormalMap,
    ...params.frontWallTextures.stickyNotes,
    ...params.frontWallTextures.photoCards,
    params.leafTextures.map,
    params.leafTextures.normalMap,
    params.leafTextures.roughnessMap,
    params.soilTextures.map,
    params.soilTextures.normalMap,
    params.soilTextures.roughnessMap,
    params.bookPagesMap,
    params.deskBookCovers.book1.coverMap,
    params.deskBookCovers.book1.spineMap,
    params.deskBookCovers.book2.coverMap,
    params.deskBookCovers.book2.spineMap,
    params.deskBookCovers.book3.coverMap,
    params.deskBookCovers.book3.spineMap,
    ...params.shelfSpineLabels,
    params.rulerMap,
    params.kbLegendsMap,
    params.cloudNotes.sheet1,
    params.cloudNotes.sheet2,
    params.contactShadowMap,
    params.monitorFallbackMap,
    params.coffeeMap,
    params.steamWispMap,
    params.surfaceTextures.plasterNormalMap,
    params.surfaceTextures.plasterRoughnessMap,
    params.surfaceTextures.paintedTrimNormalMap,
    params.surfaceTextures.paintedTrimRoughnessMap,
    params.surfaceTextures.warmOakMap,
    params.surfaceTextures.warmOakNormalMap,
    params.surfaceTextures.warmOakRoughnessMap,
    params.surfaceTextures.woolFeltMap,
    params.surfaceTextures.woolFeltNormalMap,
    params.surfaceTextures.woolFeltRoughnessMap,
    params.surfaceTextures.brushedMetalNormalMap,
    params.surfaceTextures.brushedMetalRoughnessMap,
    params.surfaceTextures.ceramicGlazeNormalMap,
    params.surfaceTextures.ceramicGlazeRoughnessMap,
    params.surfaceTextures.leatheretteNormalMap,
    params.surfaceTextures.leatheretteRoughnessMap,
    params.surfaceTextures.acousticMeshMap,
    params.surfaceTextures.acousticMeshNormalMap,
    params.surfaceTextures.corkMap,
    params.surfaceTextures.corkNormalMap,
    params.surfaceTextures.corkRoughnessMap,
    params.surfaceTextures.woodyBarkMap,
    params.surfaceTextures.woodyBarkNormalMap,
    params.libraryBookshelfTextures.verticalWoodMap,
    params.libraryBookshelfTextures.verticalWoodNormalMap,
    params.libraryBookshelfTextures.verticalWoodRoughnessMap,
    params.libraryBookshelfTextures.backPanelMap,
    params.libraryBookshelfTextures.backPanelNormalMap,
    params.libraryBookshelfTextures.backPanelRoughnessMap,
    params.libraryBookshelfTextures.spineAtlasMap,
    params.libraryBookshelfTextures.coverAtlasMap
  ];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const safeComputeTangents = <T extends THREE.BufferGeometry>(g: T): T => {
    if (g.index && g.attributes.position && g.attributes.normal && g.attributes.uv) {
      g.computeTangents();
    }
    return g;
  };

  // Curated physically calibrated materials (varied roughness, metalness, sheen, clearcoat, normal detail)
  // Palette: Dusty blush #E8BFC8, Warm ivory #F5EDE4, Muted rose #C98F9F, Soft sage #A7B39A, Warm taupe #B99580, Deep mauve #654B50
  const wallMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#F5EDE4',
      normalMap: params.surfaceTextures.plasterNormalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughnessMap: params.surfaceTextures.plasterRoughnessMap,
      roughness: 0.94,
      metalness: 0.0,
      specularIntensity: 0.12
    })
  );
  const sideWallMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#EFE4D6',
      normalMap: params.surfaceTextures.plasterNormalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughnessMap: params.surfaceTextures.plasterRoughnessMap,
      roughness: 0.94,
      metalness: 0.0,
      specularIntensity: 0.12
    })
  );
  const wainscotingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FAF4EC',
      normalMap: params.surfaceTextures.paintedTrimNormalMap,
      normalScale: new THREE.Vector2(0.16, 0.16),
      roughnessMap: params.surfaceTextures.paintedTrimRoughnessMap,
      roughness: 0.68,
      metalness: 0.01
    })
  );
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: params.woodFloor.map,
      normalMap: params.woodFloor.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: params.woodFloor.roughnessMap,
      roughness: 0.60,
      metalness: 0.02
    })
  );
  const deskWoodMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: params.deskTextures.map,
      normalMap: params.deskTextures.normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap: params.deskTextures.roughnessMap,
      roughness: 0.46,
      metalness: 0.02,
      clearcoat: 0.16,
      clearcoatRoughness: 0.30
    })
  );
  const blushApronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#D4A1AE',
      normalMap: params.deskTextures.normalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughnessMap: params.deskTextures.roughnessMap,
      roughness: 0.56,
      metalness: 0.02
    })
  );
  const blushAluminumMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#E8BFC8',
      normalMap: params.surfaceTextures.brushedMetalNormalMap,
      normalScale: new THREE.Vector2(0.12, 0.12),
      roughnessMap: params.surfaceTextures.brushedMetalRoughnessMap,
      roughness: 0.28,
      metalness: 0.64,
      anisotropy: 0.42,
      clearcoat: 0.08,
      clearcoatRoughness: 0.24
    })
  );
  const warmTaupeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#EADFD5',
      map: params.surfaceTextures.warmOakMap,
      normalMap: params.surfaceTextures.warmOakNormalMap,
      normalScale: new THREE.Vector2(0.40, 0.40),
      roughnessMap: params.surfaceTextures.warmOakRoughnessMap,
      roughness: 0.58,
      metalness: 0.02
    })
  );
  const warmOakMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F3EAE1',
      map: params.surfaceTextures.warmOakMap,
      normalMap: params.surfaceTextures.warmOakNormalMap,
      normalScale: new THREE.Vector2(0.44, 0.44),
      roughnessMap: params.surfaceTextures.warmOakRoughnessMap,
      roughness: 0.60,
      metalness: 0.02
    })
  );
  const lightWoodMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: params.lightWoodTextures.map,
      normalMap: params.lightWoodTextures.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: params.lightWoodTextures.roughnessMap,
      roughness: 0.48,
      metalness: 0.02,
      clearcoat: 0.14,
      clearcoatRoughness: 0.32
    })
  );
  const roseGoldMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#C8948A',
      normalMap: params.surfaceTextures.brushedMetalNormalMap,
      normalScale: new THREE.Vector2(0.14, 0.14),
      roughnessMap: params.surfaceTextures.brushedMetalRoughnessMap,
      roughness: 0.24,
      metalness: 0.86,
      anisotropy: 0.52,
      clearcoat: 0.08,
      clearcoatRoughness: 0.22
    })
  );
  const champagneMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#DEC1B4',
      normalMap: params.surfaceTextures.brushedMetalNormalMap,
      normalScale: new THREE.Vector2(0.14, 0.14),
      roughnessMap: params.surfaceTextures.brushedMetalRoughnessMap,
      roughness: 0.25,
      metalness: 0.84,
      anisotropy: 0.48
    })
  );
  const matteWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F5EDE4',
      normalMap: params.surfaceTextures.ceramicGlazeNormalMap,
      normalScale: new THREE.Vector2(0.10, 0.10),
      roughness: 0.46,
      metalness: 0.02
    })
  );
  const ceramicIvoryMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FAF4EB',
      normalMap: params.surfaceTextures.ceramicGlazeNormalMap,
      normalScale: new THREE.Vector2(0.12, 0.12),
      roughnessMap: params.surfaceTextures.ceramicGlazeRoughnessMap,
      roughness: 0.20,
      metalness: 0.02,
      clearcoat: 0.64,
      clearcoatRoughness: 0.14
    })
  );
  const ceramicBlushMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#E8BFC8',
      normalMap: params.surfaceTextures.ceramicGlazeNormalMap,
      normalScale: new THREE.Vector2(0.12, 0.12),
      roughnessMap: params.surfaceTextures.ceramicGlazeRoughnessMap,
      roughness: 0.24,
      metalness: 0.02,
      clearcoat: 0.52,
      clearcoatRoughness: 0.18
    })
  );
  const ceramicSageMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#A7B39A',
      normalMap: params.surfaceTextures.ceramicGlazeNormalMap,
      normalScale: new THREE.Vector2(0.12, 0.12),
      roughnessMap: params.surfaceTextures.ceramicGlazeRoughnessMap,
      roughness: 0.24,
      metalness: 0.02,
      clearcoat: 0.52,
      clearcoatRoughness: 0.18
    })
  );
  const mutedRoseMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#C98F9F', roughness: 0.56, metalness: 0.03 })
  );
  const deepMauveMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#654B50',
      normalMap: params.frontWallTextures.bookClothNormalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.78,
      metalness: 0.01,
      sheen: 0.22,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color('#FFF4F0')
    })
  );
  const bookSageMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#A7B39A',
      normalMap: params.frontWallTextures.bookClothNormalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.80,
      metalness: 0.01,
      sheen: 0.22,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color('#FFF8F4')
    })
  );
  const bookIvoryMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#F5EDE4',
      normalMap: params.frontWallTextures.bookClothNormalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.78,
      metalness: 0.01,
      sheen: 0.22,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color('#FFFDF9')
    })
  );
  const dustyRoseMat = mutedRoseMat;
  const darkRecessMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#4B363C', roughness: 0.68, metalness: 0.14 })
  );
  const woodyStemMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: params.surfaceTextures.woodyBarkMap,
      normalMap: params.surfaceTextures.woodyBarkNormalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.86,
      metalness: 0.0
    })
  );
  const greenStemMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#58785B', roughness: 0.64, metalness: 0.02 })
  );
  const makeFicusLeafMat = (tintHex: string) =>
    trackMat(
      new THREE.MeshPhysicalMaterial({
        color: tintHex,
        map: params.leafTextures.map,
        normalMap: params.leafTextures.normalMap,
        normalScale: new THREE.Vector2(0.52, 0.52),
        roughnessMap: params.leafTextures.roughnessMap,
        roughness: 0.52,
        metalness: 0.01,
        sheen: 0.16,
        sheenRoughness: 0.55,
        sheenColor: new THREE.Color('#CBE2C0'),
        side: THREE.DoubleSide
      })
    );
  const ficusLeafMat = makeFicusLeafMat('#FFFFFF');
  const ficusLeafVariants = [
    ficusLeafMat,
    makeFicusLeafMat('#F2F7EE'),
    makeFicusLeafMat('#E6F0E0')
  ];
  const soilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: params.soilTextures.map,
      normalMap: params.soilTextures.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: params.soilTextures.roughnessMap,
      roughness: 0.96,
      metalness: 0.0
    })
  );
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: params.contactShadowMap,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    })
  );

  const addShadowMesh = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    mat: THREE.Material | THREE.Material[],
    { cast = true, receive = true } = {}
  ) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = receive;
    parent.add(m);
    return m;
  };

  const addContactShadow = (parent: THREE.Object3D, x: number, y: number, z: number, rx: number, rz: number, opacity = 0.52) => {
    const mat =
      opacity === 0.58
        ? contactShadowMat
        : trackMat(
            new THREE.MeshBasicMaterial({
              map: params.contactShadowMap,
              transparent: true,
              opacity,
              depthWrite: false,
              polygonOffset: true,
              polygonOffsetFactor: -1,
              polygonOffsetUnits: -1
            })
          );
    const disc = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(rx * 2, rz * 2)), mat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, y, z);
    parent.add(disc);
    return disc;
  };

  // Normalize planar UVs on extruded wood slabs so grain stays crisp and unstretched
  const normalizeBoxExtrudeUVs = (geo: THREE.BufferGeometry, spanX: number, spanY: number) => {
    const uvAttr = geo.attributes.uv;
    const posAttr = geo.attributes.position;
    if (!uvAttr || !posAttr) return;
    for (let i = 0; i < uvAttr.count; i++) {
      const px = posAttr.getX(i);
      const py = posAttr.getY(i);
      const pz = posAttr.getZ(i);
      uvAttr.setXY(i, px / spanX + 0.5, (py + pz * 0.5) / spanY + 0.5);
    }
    uvAttr.needsUpdate = true;
  };

  // =========================================================
  // 1. ROOM ARCHITECTURE (Flush Wall-to-Desk Alignment)
  // =========================================================
  const roomGroup = new THREE.Group();
  root.add(roomGroup);

  const floorGeo = trackGeo(new THREE.PlaneGeometry(4.28, 5.6));
  const floorUv = floorGeo.attributes.uv;
  if (floorUv) {
    for (let i = 0; i < floorUv.count; i++) {
      floorUv.setX(i, floorUv.getX(i) * (4.28 / 5.6));
    }
    floorUv.needsUpdate = true;
  }
  const floor = addShadowMesh(roomGroup, floorGeo, floorMat, {
    cast: false,
    receive: true
  });
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0.34, 0, 1.25);

  // Back wall brought forward to z = -0.90 so desk sits naturally against wall
  const backWall = addShadowMesh(roomGroup, trackGeo(new THREE.PlaneGeometry(4.28, 3.4)), wallMat, {
    cast: false,
    receive: true
  });
  backWall.position.set(0.34, 1.7, -0.90);

  const baseboard = addShadowMesh(
    roomGroup,
    trackGeo(new THREE.BoxGeometry(4.26, 0.14, 0.028)),
    wainscotingMat,
    { cast: false, receive: true }
  );
  baseboard.position.set(0.34, 0.07, -0.886);

  const wainscotPanel = addShadowMesh(
    roomGroup,
    trackGeo(new THREE.BoxGeometry(4.26, 0.92, 0.014)),
    wainscotingMat,
    { cast: false, receive: true }
  );
  wainscotPanel.position.set(0.34, 0.52, -0.892);

  // Subtle vertical wainscoting stiles for architectural craftsmanship
  for (let wx = -1.65; wx <= 2.21; wx += 0.55) {
    const stile = addShadowMesh(
      roomGroup,
      trackGeo(new THREE.BoxGeometry(0.036, 0.78, 0.008)),
      wainscotingMat,
      { cast: false, receive: true }
    );
    stile.position.set(wx, 0.56, -0.883);
  }

  const chairRail = addShadowMesh(
    roomGroup,
    trackGeo(new THREE.BoxGeometry(4.26, 0.048, 0.036)),
    wainscotingMat,
    { cast: false, receive: true }
  );
  chairRail.position.set(0.34, 0.99, -0.882);

  // Right wall
  const rightWall = addShadowMesh(roomGroup, trackGeo(new THREE.PlaneGeometry(5.6, 3.4)), sideWallMat, {
    cast: false,
    receive: true
  });
  rightWall.position.set(2.45, 1.7, 1.88);
  rightWall.rotation.y = -Math.PI / 2;

  // Left wall with recessed window opening (x = -1.78, window centered at z = -0.35)
  const leftWallGroup = new THREE.Group();
  leftWallGroup.position.set(-1.78, 0, 0);
  roomGroup.add(leftWallGroup);

  const leftWallLower = addShadowMesh(
    leftWallGroup,
    trackGeo(new THREE.BoxGeometry(0.06, 0.84, 5.4)),
    sideWallMat,
    { cast: false, receive: true }
  );
  leftWallLower.position.set(-0.03, 0.42, 1.78);

  const leftWallUpper = addShadowMesh(
    leftWallGroup,
    trackGeo(new THREE.BoxGeometry(0.06, 0.86, 5.4)),
    sideWallMat,
    { cast: false, receive: true }
  );
  leftWallUpper.position.set(-0.03, 2.97, 1.78);

  const leftWallBack = addShadowMesh(
    leftWallGroup,
    trackGeo(new THREE.BoxGeometry(0.06, 1.7, 0.14)),
    sideWallMat,
    { cast: false, receive: true }
  );
  leftWallBack.position.set(-0.03, 1.69, -0.97);

  const leftWallFront = addShadowMesh(
    leftWallGroup,
    trackGeo(new THREE.BoxGeometry(0.06, 1.7, 4.15)),
    sideWallMat,
    { cast: false, receive: true }
  );
  leftWallFront.position.set(-0.03, 1.69, 2.43);

  // Matching ivory wainscoting along left wall below window sill (eliminates shadow void)
  const leftBaseboard = addShadowMesh(
    leftWallGroup,
    trackGeo(new THREE.BoxGeometry(0.028, 0.14, 5.4)),
    wainscotingMat,
    { cast: false, receive: true }
  );
  leftBaseboard.position.set(0.014, 0.07, 1.78);

  const leftWainscot = addShadowMesh(
    leftWallGroup,
    trackGeo(new THREE.BoxGeometry(0.014, 0.72, 5.4)),
    wainscotingMat,
    { cast: false, receive: true }
  );
  leftWainscot.position.set(0.007, 0.48, 1.78);

  const leftChairRail = addShadowMesh(
    leftWallGroup,
    trackGeo(new THREE.BoxGeometry(0.034, 0.044, 5.4)),
    wainscotingMat,
    { cast: false, receive: true }
  );
  leftChairRail.position.set(0.016, 0.84, 1.78);

  // Plush, soft high-pile dusty-blush carved area rug beneath desk & chair
  const rugGroup = new THREE.Group();
  rugGroup.position.set(0.08, 0, 0.16);
  roomGroup.add(rugGroup);

  addContactShadow(rugGroup, 0, 0.0008, 0, 1.40, 1.10, 0.34);

  const rugBaseMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: params.rugTextures.map,
      normalMap: params.rugTextures.normalMap,
      normalScale: new THREE.Vector2(1.45, 1.45),
      roughnessMap: params.rugTextures.roughnessMap,
      roughness: 0.92,
      metalness: 0.0,
      aoMap: params.rugTextures.aoMap,
      aoMapIntensity: 0.65,
      sheen: 0.88,
      sheenRoughness: 0.60,
      sheenColor: new THREE.Color('#FFF0F4')
    })
  );

  const rugBindingMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#D5AAB5',
      roughness: 0.88,
      metalness: 0.0,
      sheen: 0.72,
      sheenRoughness: 0.58,
      sheenColor: new THREE.Color('#FFEDF2')
    })
  );

  const { baseGeo: rugBaseGeo, shellGeos: rugShellGeos, bindingGeo: rugBindingGeo } =
    createPlushCarvedRugGeometries(2.65, 2.05, 0.055);
  trackGeo(rugBaseGeo);
  trackGeo(rugBindingGeo);
  rugShellGeos.forEach((sg) => trackGeo(sg));

  addShadowMesh(rugGroup, rugBaseGeo, rugBaseMat, { cast: false, receive: true });
  addShadowMesh(rugGroup, rugBindingGeo, rugBindingMat, { cast: false, receive: true });

  const shellSpecs = [
    { alphaTest: 0.44, tint: '#FCEFF2', sheen: 0.86 },
    { alphaTest: 0.62, tint: '#FFF5F7', sheen: 0.92 },
    { alphaTest: 0.78, tint: '#FFF9FA', sheen: 0.98 }
  ];
  rugShellGeos.forEach((sg, idx) => {
    const spec = shellSpecs[idx];
    const shellMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: spec.tint,
        map: params.rugTextures.map,
        normalMap: params.rugTextures.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        alphaMap: params.rugTextures.pileAlphaMap,
        alphaTest: spec.alphaTest,
        roughness: 0.88,
        metalness: 0.0,
        sheen: spec.sheen,
        sheenRoughness: 0.52,
        sheenColor: new THREE.Color('#FFF2F6')
      })
    );
    addShadowMesh(rugGroup, sg, shellMat, { cast: false, receive: true });
  });

  // =========================================================
  // 2. ARCHITECTURAL WINDOW (CLEAR GLASS) & SHEER CREAM CURTAINS
  // =========================================================
  const windowGroup = new THREE.Group();
  windowGroup.position.set(-1.76, 1.69, -0.26);
  roomGroup.add(windowGroup);

  const windowIvoryMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#F7F0E6',
      normalMap: params.surfaceTextures.paintedTrimNormalMap,
      normalScale: new THREE.Vector2(0.14, 0.14),
      roughnessMap: params.surfaceTextures.paintedTrimRoughnessMap,
      roughness: 0.52,
      metalness: 0.01,
      clearcoat: 0.12,
      clearcoatRoughness: 0.36
    })
  );
  const windowTrimShadowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#EAE0D2',
      normalMap: params.surfaceTextures.paintedTrimNormalMap,
      normalScale: new THREE.Vector2(0.14, 0.14),
      roughness: 0.64,
      metalness: 0.01
    })
  );

  // Clean, clear transparent architectural glass with very subtle natural Fresnel reflection
  const windowGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#0E171B',
      transparent: true,
      opacity: 1.0,
      roughness: 0.015,
      metalness: 0.0,
      ior: 1.52,
      reflectivity: 0.9,
      specularIntensity: 1.0,
      clearcoat: 0.9,
      clearcoatRoughness: 0.015,
      envMapIntensity: 1.25,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide
    })
  );
  windowGlassMat.customProgramCacheKey = () => 'architectural-clear-glass-v1';
  windowGlassMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float glassNdotV = clamp(abs(dot(normalize(geometryNormal), normalize(geometryViewDir))), 0.0, 1.0);
      float glassFresnel = 0.022 + 0.15 * pow(1.0 - glassNdotV, 4.0);
      diffuseColor.a = glassFresnel;
      #include <opaque_fragment>
      `
    );
  };
  const windowGlassPane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.38, 1.64)), windowGlassMat);
  windowGlassPane.position.set(-0.008, 0, 0);
  windowGlassPane.rotation.y = Math.PI / 2;
  windowGlassPane.renderOrder = -1;
  windowGroup.add(windowGlassPane);

  // Outer recessed jamb box
  const frameDepth = 0.11;
  const topFrame = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(frameDepth, 0.068, 1.48)), windowIvoryMat);
  topFrame.position.set(-0.012, 0.835, 0);
  const botFrame = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(frameDepth, 0.052, 1.48)), windowIvoryMat);
  botFrame.position.set(-0.012, -0.822, 0);
  const leftJamb = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(frameDepth, 1.70, 0.068)), windowIvoryMat);
  leftJamb.position.set(-0.012, 0, -0.71);
  const rightJamb = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(frameDepth, 1.70, 0.068)), windowIvoryMat);
  rightJamb.position.set(-0.012, 0, 0.71);

  // Stepped interior architectural architrave casing, sculpted cornice & bullnose sill
  const casingLeft = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(0.028, 1.76, 0.072)), windowIvoryMat);
  casingLeft.position.set(0.036, 0.02, -0.735);
  const casingRight = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(0.028, 1.76, 0.072)), windowIvoryMat);
  casingRight.position.set(0.036, 0.02, 0.735);
  const casingHeader = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(0.034, 0.088, 1.56)), windowIvoryMat);
  casingHeader.position.set(0.039, 0.875, 0);
  const corniceCrown = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(0.052, 0.034, 1.62)), windowIvoryMat);
  corniceCrown.position.set(0.048, 0.928, 0);

  const botSill = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(0.16, 0.044, 1.60)), windowIvoryMat);
  botSill.position.set(0.036, -0.842, 0);
  const sillApron = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(0.030, 0.064, 1.50)), windowTrimShadowMat);
  sillApron.position.set(0.032, -0.892, 0);

  // Recessed dual casement sashes, central meeting stile, upper transom bar & mullions
  const topSashRail = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(0.046, 0.042, 1.38)), windowIvoryMat);
  topSashRail.position.set(-0.008, 0.788, 0);
  const botSashRail = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(0.046, 0.042, 1.38)), windowIvoryMat);
  botSashRail.position.set(-0.008, -0.782, 0);
  const leftSashStile = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(0.046, 1.59, 0.040)), windowIvoryMat);
  leftSashStile.position.set(-0.008, 0, -0.662);
  const rightSashStile = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(0.046, 1.59, 0.040)), windowIvoryMat);
  rightSashStile.position.set(-0.008, 0, 0.662);

  // Central double-stile vertical mullion & transom/pane bars
  const centerStile = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(0.046, 1.60, 0.046)), windowIvoryMat);
  centerStile.position.set(-0.002, 0, 0);
  const transomBar = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(0.044, 0.036, 1.38)), windowIvoryMat);
  transomBar.position.set(-0.004, 0.26, 0);
  const lowerMullion = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(0.028, 0.024, 1.36)), windowIvoryMat);
  lowerMullion.position.set(-0.006, -0.25, 0);
  [-0.335, 0.335].forEach((mz) => {
    const subVert = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(0.024, 1.56, 0.020)), windowIvoryMat);
    subVert.position.set(-0.008, 0, mz);
  });

  // Delicate brushed rose-gold casement latch handle
  const latchPlate = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(0.010, 0.068, 0.020)), roseGoldMat);
  latchPlate.position.set(0.024, -0.06, 0);
  const latchLever = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(0.018, 0.056, 0.011)), roseGoldMat);
  latchLever.position.set(0.036, -0.082, 0);

  // Brushed rose-gold curtain rod + finials + rings (spaced cleanly in front of deeper casing)
  const curtainRod = addShadowMesh(
    windowGroup,
    trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 1.82, 16)),
    roseGoldMat
  );
  curtainRod.rotation.x = Math.PI / 2;
  curtainRod.position.set(0.108, 0.96, 0.04);

  [-0.87, 0.95].forEach((fz) => {
    const finial = addShadowMesh(windowGroup, trackGeo(new THREE.SphereGeometry(0.024, 16, 16)), roseGoldMat);
    finial.position.set(0.108, 0.96, fz);
  });

  const createAnimatedCurtainMaterial = (phaseOffset: number) => {
    const uniforms = {
      uCurtainTime: { value: 0 },
      uCurtainVel: { value: 0 },
      uPhase: { value: phaseOffset }
    };
    const mat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#FFFFFF',
        map: params.curtains.map,
        normalMap: params.curtains.normalMap,
        normalScale: new THREE.Vector2(0.28, 0.28),
        roughnessMap: params.curtains.roughnessMap,
        roughness: 0.90,
        metalness: 0.0,
        sheen: 0.68,
        sheenRoughness: 0.62,
        sheenColor: new THREE.Color('#FFF8EE'),
        emissive: new THREE.Color('#FFF5EA'),
        emissiveIntensity: 0.06,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide
      })
    );
    mat.customProgramCacheKey = () => `curtain-sway-${phaseOffset.toFixed(1)}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uCurtainTime = uniforms.uCurtainTime;
      shader.uniforms.uCurtainVel = uniforms.uCurtainVel;
      shader.uniforms.uPhase = uniforms.uPhase;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `
          #include <common>
          attribute float aPinFactor;
          uniform float uCurtainTime;
          uniform float uCurtainVel;
          uniform float uPhase;
          `
        )
        .replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float swayAmp = aPinFactor * aPinFactor;
          float gentleBreeze = sin(uCurtainTime * 1.15 + position.x * 5.2 + uPhase) * 0.0085
            + cos(uCurtainTime * 0.72 + position.y * 1.8 - uPhase) * 0.0055;
          float inertiaTrail = clamp(uCurtainVel, -1.6, 1.6) * 0.042 * pow(aPinFactor, 1.35);
          transformed.z += gentleBreeze * swayAmp;
          transformed.x -= inertiaTrail;
          `
        );
    };
    return { mat, uniforms };
  };

  const leftCurtainShader = createAnimatedCurtainMaterial(0.0);
  const rightCurtainShader = createAnimatedCurtainMaterial(1.7);

  const curtainPanelGeo = safeComputeTangents(
    trackGeo(createDrapedCurtainGeometry(CURTAIN_SPEC.panelBaseWidth, 2.58))
  );
  const hemGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.035, 0.49));
  const hemPinAttr = new Float32Array(hemGeo.attributes.position.count).fill(1.0);
  hemGeo.setAttribute('aPinFactor', new THREE.Float32BufferAttribute(hemPinAttr, 1));

  const buildCurtainPanel = (side: 'left' | 'right', mat: THREE.MeshPhysicalMaterial) => {
    const initialTf = computeCurtainPanelTransform(side, 0);
    const cg = new THREE.Group();
    cg.position.set(0.128, -0.36, initialTf.zCenter);
    cg.scale.set(initialTf.depthScale, 1, initialTf.widthScale);
    windowGroup.add(cg);

    const drape = addShadowMesh(cg, curtainPanelGeo, mat, { cast: true, receive: true });
    drape.rotation.y = Math.PI / 2;

    // Weighted stitched bottom hem bar near floor
    const hem = addShadowMesh(cg, hemGeo, mat, { cast: false, receive: true });
    hem.position.set(0, -1.275, 0);

    // Gathered rose-gold curtain rings along rod (tracked so they slide smoothly with panel)
    const rings: THREE.Mesh[] = [];
    for (let r = 0; r < CURTAIN_SPEC.ringOffsetsLocalZ.length; r++) {
      const rz = CURTAIN_SPEC.ringOffsetsLocalZ[r];
      const ring = addShadowMesh(
        windowGroup,
        trackGeo(new THREE.TorusGeometry(0.017, 0.0028, 8, 16)),
        roseGoldMat
      );
      ring.position.set(0.111, 0.955, initialTf.zCenter + rz * initialTf.widthScale);
      rings.push(ring);
    }

    return { group: cg, hitMesh: drape, rings };
  };

  const leftCurtain = buildCurtainPanel('left', leftCurtainShader.mat);
  const rightCurtain = buildCurtainPanel('right', rightCurtainShader.mat);

  const updateCurtainSway = (timeSec: number, velL: number, velR: number) => {
    leftCurtainShader.uniforms.uCurtainTime.value = timeSec;
    leftCurtainShader.uniforms.uCurtainVel.value = velL;
    rightCurtainShader.uniforms.uCurtainTime.value = timeSec;
    rightCurtainShader.uniforms.uCurtainVel.value = velR;
  };

  const setCurtainClosed = (closedMix: number, timeSec: number, velL: number, velR: number) => {
    const leftTf = computeCurtainPanelTransform('left', closedMix);
    const rightTf = computeCurtainPanelTransform('right', closedMix);

    leftCurtain.group.position.z = leftTf.zCenter;
    leftCurtain.group.scale.set(leftTf.depthScale, 1, leftTf.widthScale);
    leftCurtain.rings.forEach((ring, i) => {
      ring.position.z = leftTf.zCenter + CURTAIN_SPEC.ringOffsetsLocalZ[i] * leftTf.widthScale;
    });

    rightCurtain.group.position.z = rightTf.zCenter;
    rightCurtain.group.scale.set(rightTf.depthScale, 1, rightTf.widthScale);
    rightCurtain.rings.forEach((ring, i) => {
      ring.position.z = rightTf.zCenter + CURTAIN_SPEC.ringOffsetsLocalZ[i] * rightTf.widthScale;
    });

    const lightScales = computeCurtainLightingScales(closedMix);
    leftCurtainShader.mat.emissiveIntensity = lightScales.fabricTranslucency;
    rightCurtainShader.mat.emissiveIntensity = lightScales.fabricTranslucency;
    updateCurtainSway(timeSec, velL, velR);
  };

  const curtainsHandle: InteractiveCurtainsHandle = {
    leftPanel: leftCurtain.group,
    rightPanel: rightCurtain.group,
    leftHitMesh: leftCurtain.hitMesh,
    rightHitMesh: rightCurtain.hitMesh,
    setCurtainClosed,
    updateCurtainSway
  };

  // =========================================================
  // 3. CREATIVE WORKSPACE FRONT WALL (z = -0.90)
  //    3 Light-Wood Floating Shelves, 2 Vertically Aligned Mitered Frames,
  //    & Compact Study Pegboard with Pinned Photos, Diagrams, Notes & Greenery
  // =========================================================
  const frontWallDecorGroup = new THREE.Group();
  roomGroup.add(frontWallDecorGroup);

  const frameWoodMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#EDE2D4',
      map: params.lightWoodTextures.map,
      normalMap: params.lightWoodTextures.normalMap,
      normalScale: new THREE.Vector2(0.24, 0.24),
      roughnessMap: params.lightWoodTextures.roughnessMap,
      roughness: 0.82,
      metalness: 0.0,
      clearcoat: 0.0,
      specularIntensity: 0.14,
      envMapIntensity: 0.22
    })
  );
  const frameInnerLipMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#DDD3C4',
      normalMap: params.frontWallTextures.paperNormalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughness: 0.94,
      metalness: 0.0,
      specularIntensity: 0.08,
      envMapIntensity: 0.16
    })
  );
  const antiGlareFrameGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#E6DDD2',
      transparent: true,
      opacity: 0.024,
      roughness: 0.46,
      metalness: 0.0,
      ior: 1.42,
      reflectivity: 0.06,
      specularIntensity: 0.10,
      clearcoat: 0.0,
      envMapIntensity: 0.08,
      depthWrite: false
    })
  );
  const pictureGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#182024',
      transparent: true,
      opacity: 1.0,
      roughness: 0.014,
      metalness: 0.0,
      ior: 1.52,
      reflectivity: 0.95,
      specularIntensity: 1.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.012,
      envMapIntensity: 1.55,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      depthWrite: false
    })
  );
  pictureGlassMat.customProgramCacheKey = () => 'picture-frame-clear-glass-v2';
  pictureGlassMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float frameNdotV = clamp(abs(dot(normalize(geometryNormal), normalize(geometryViewDir))), 0.0, 1.0);
      float frameFresnel = 0.022 + 0.16 * pow(1.0 - frameNdotV, 3.6);
      diffuseColor.a = frameFresnel;
      #include <opaque_fragment>
      `
    );
  };

  const frameWallShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: params.contactShadowMap,
      transparent: true,
      opacity: 0.38,
      depthWrite: false
    })
  );
  const shelfPagesMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: params.frontWallTextures.bookPagesEdgeMap,
      normalMap: params.frontWallTextures.paperNormalMap,
      normalScale: new THREE.Vector2(0.16, 0.16),
      roughness: 0.90,
      metalness: 0.0
    })
  );
  const makeClothBookMat = (hex: string) =>
    trackMat(
      new THREE.MeshPhysicalMaterial({
        color: hex,
        normalMap: params.frontWallTextures.bookClothNormalMap,
        normalScale: new THREE.Vector2(0.28, 0.28),
        roughness: 0.82,
        metalness: 0.01,
        sheen: 0.25,
        sheenRoughness: 0.72,
        sheenColor: new THREE.Color('#FFF8F4')
      })
    );
  const clothIvoryMat = makeClothBookMat('#F4ECE0');
  const clothBlushMat = makeClothBookMat('#E4B8C4');
  const clothSageMat = makeClothBookMat('#A3B198');
  const clothMauveMat = makeClothBookMat('#684C52');
  const clothRoseMat = makeClothBookMat('#C68C9C');
  const clothTaupeMat = makeClothBookMat('#BC9C86');
  const creamNotebookMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F7EFE3',
      normalMap: params.frontWallTextures.paperNormalMap,
      normalScale: new THREE.Vector2(0.16, 0.16),
      roughness: 0.80,
      metalness: 0.01
    })
  );
  const washiTapeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: params.frontWallTextures.washiTapeMap,
      normalMap: params.frontWallTextures.paperNormalMap,
      normalScale: new THREE.Vector2(0.10, 0.10),
      roughness: 0.64,
      metalness: 0.0,
      transparent: true,
      alphaTest: 0.08,
      opacity: 0.94,
      depthWrite: false
    })
  );

  const wallLeafGeo = safeComputeTangents(trackGeo(createCurvedLeafGeometry()));

  // --- 3A. Furniture-Grade Light Natural Wood Floating Shelves ---
  const buildFloatingWoodShelf = (x: number, y: number, width: number, depth = 0.185) => {
    const sg = new THREE.Group();
    sg.position.set(x, y, -0.90 + depth * 0.5 + 0.001);
    frontWallDecorGroup.add(sg);

    // Subtle multi-layered wall shadow beneath shelf plank
    const wallDrop = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(width + 0.064, 0.11)),
      frameWallShadowMat
    );
    wallDrop.position.set(0.005, -0.044, -depth * 0.5 + 0.0015);
    sg.add(wallDrop);

    const plankShape = makeRoundedRectShape(width, depth, 0.006);
    const plankGeo = trackGeo(
      new THREE.ExtrudeGeometry(plankShape, {
        depth: 0.022,
        bevelEnabled: true,
        bevelThickness: 0.0028,
        bevelSize: 0.0028,
        bevelSegments: 3,
        curveSegments: 8
      })
    );
    plankGeo.rotateX(Math.PI / 2);
    normalizeBoxExtrudeUVs(plankGeo, width, depth);
    const plank = addShadowMesh(sg, plankGeo, lightWoodMat);
    plank.position.set(0, 0.011, 0); // top surface sits cleanly at local y = +0.0138

    // Cast brushed rose-gold architectural wall brackets with screw pins & curved struts
    const bracketWallZ = -depth * 0.5 + 0.0035;
    [-width * 0.34, width * 0.34].forEach((bx) => {
      const vArm = addShadowMesh(
        sg,
        trackGeo(new THREE.BoxGeometry(0.015, 0.068, 0.005)),
        roseGoldMat
      );
      vArm.position.set(bx, -0.046, bracketWallZ);

      [-0.034, -0.062].forEach((sy) => {
        const screw = addShadowMesh(
          sg,
          trackGeo(new THREE.CylinderGeometry(0.0022, 0.0022, 0.003, 10)),
          champagneMat
        );
        screw.rotation.x = Math.PI / 2;
        screw.position.set(bx, sy, bracketWallZ + 0.003);
      });

      const hArm = addShadowMesh(
        sg,
        trackGeo(new THREE.BoxGeometry(0.015, 0.005, depth * 0.72)),
        roseGoldMat
      );
      hArm.position.set(bx, -0.016, bracketWallZ + depth * 0.36);

      const braceCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(bx, -0.068, bracketWallZ + 0.003),
        new THREE.Vector3(bx, -0.044, bracketWallZ + depth * 0.22),
        new THREE.Vector3(bx, -0.017, bracketWallZ + depth * 0.45)
      ]);
      addShadowMesh(
        sg,
        trackGeo(new THREE.TubeGeometry(braceCurve, 10, 0.0024, 8, false)),
        roseGoldMat
      );
    });

    return { group: sg, topY: 0.0138 };
  };

  const addUprightShelfBook = (
    parent: THREE.Object3D,
    x: number,
    shelfTopY: number,
    z: number,
    thickness: number,
    height: number,
    depth: number,
    coverMat: THREE.Material,
    tiltZ = 0,
    spineLabelTex?: THREE.Texture
  ) => {
    const bg = new THREE.Group();
    bg.position.set(x, shelfTopY, z);
    bg.rotation.z = tiltZ;
    parent.add(bg);

    const boardT = 0.0032;
    const leftBoard = addShadowMesh(bg, trackGeo(new THREE.BoxGeometry(boardT, height, depth)), coverMat);
    leftBoard.position.set(-thickness * 0.5 + boardT * 0.5, height * 0.5, 0);

    const rightBoard = addShadowMesh(bg, trackGeo(new THREE.BoxGeometry(boardT, height, depth)), coverMat);
    rightBoard.position.set(thickness * 0.5 - boardT * 0.5, height * 0.5, 0);

    const spine = addShadowMesh(
      bg,
      trackGeo(new THREE.CylinderGeometry(thickness * 0.5, thickness * 0.5, height, 14)),
      coverMat
    );
    spine.scale.set(1, 1, 0.44);
    spine.position.set(0, height * 0.5, depth * 0.5 - 0.003);

    // Subtle cream headband & foil spine title strip for authentic physical binding detail
    const headband = addShadowMesh(
      bg,
      trackGeo(new THREE.BoxGeometry(thickness * 0.55, 0.004, 0.006)),
      creamNotebookMat
    );
    headband.position.set(0, height - 0.005, depth * 0.5 - 0.004);

    const foilBand = addShadowMesh(
      bg,
      trackGeo(new THREE.BoxGeometry(thickness * 0.62, 0.014, 0.002)),
      roseGoldMat
    );
    foilBand.position.set(0, height * 0.84, depth * 0.5 + 0.0018);

    if (spineLabelTex) {
      const labelMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FFFFFF',
          map: spineLabelTex,
          roughness: 0.42,
          metalness: 0.14
        })
      );
      const spinePlate = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(height * 0.46, thickness * 0.68)),
        labelMat
      );
      spinePlate.rotation.z = -Math.PI / 2;
      spinePlate.position.set(0, height * 0.45, depth * 0.5 + 0.0026);
      bg.add(spinePlate);
    }

    // Recessed textured paper page block (overhung by 3mm on top, bottom & rear)
    const pages = addShadowMesh(
      bg,
      trackGeo(new THREE.BoxGeometry(thickness - boardT * 2, height - 0.007, depth - 0.009)),
      shelfPagesMat
    );
    pages.position.set(0, height * 0.5, -0.0025);
  };

  const addFlatShelfBook = (
    parent: THREE.Object3D,
    x: number,
    baseY: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rotY: number,
    coverMat: THREE.Material,
    isSpiral = false
  ) => {
    const bg = new THREE.Group();
    bg.position.set(x, baseY + h * 0.5, z);
    bg.rotation.y = rotY;
    parent.add(bg);

    const boardT = 0.0032;
    const topCover = addShadowMesh(bg, trackGeo(new THREE.BoxGeometry(w, boardT, d)), coverMat);
    topCover.position.y = h * 0.5 - boardT * 0.5;
    const botCover = addShadowMesh(bg, trackGeo(new THREE.BoxGeometry(w, boardT, d)), coverMat);
    botCover.position.y = -h * 0.5 + boardT * 0.5;

    if (isSpiral) {
      // Twin-wire rose-gold spiral binding along left spine edge + pastel elastic closure band
      for (let r = -3; r <= 3; r++) {
        const ring = addShadowMesh(
          bg,
          trackGeo(new THREE.TorusGeometry(h * 0.48, 0.0014, 8, 14)),
          roseGoldMat
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.set(-w * 0.5 - 0.001, 0, r * (d * 0.125));
      }
      const elastic = addShadowMesh(
        bg,
        trackGeo(new THREE.BoxGeometry(0.007, h + 0.001, d + 0.0015)),
        clothBlushMat
      );
      elastic.position.set(w * 0.34, 0, 0);
    } else {
      const spine = addShadowMesh(bg, trackGeo(new THREE.CylinderGeometry(h * 0.5, h * 0.5, d, 14)), coverMat);
      spine.rotation.x = Math.PI / 2;
      spine.scale.set(0.44, 1, 1);
      spine.position.x = -w * 0.5 + 0.0035;
    }

    const pages = addShadowMesh(
      bg,
      trackGeo(new THREE.BoxGeometry(w - 0.011, h - boardT * 2, d - 0.009)),
      shelfPagesMat
    );
    pages.position.x = 0.0025;
  };

  // --- Shelf 1: Upper Left (x = -1.04, y = 1.68) ---
  const leftUpperShelf = buildFloatingWoodShelf(-1.04, 1.68, 0.62, 0.185);
  addContactShadow(leftUpperShelf.group, -0.155, leftUpperShelf.topY + 0.001, 0.008, 0.105, 0.072, 0.38);

  addUprightShelfBook(
    leftUpperShelf.group,
    -0.215,
    leftUpperShelf.topY,
    0.006,
    0.028,
    0.174,
    0.128,
    clothIvoryMat,
    0,
    params.shelfSpineLabels[0]
  );
  addUprightShelfBook(
    leftUpperShelf.group,
    -0.184,
    leftUpperShelf.topY,
    0.008,
    0.025,
    0.158,
    0.122,
    clothBlushMat,
    0,
    params.shelfSpineLabels[1]
  );
  addUprightShelfBook(
    leftUpperShelf.group,
    -0.155,
    leftUpperShelf.topY,
    0.004,
    0.026,
    0.182,
    0.126,
    clothSageMat,
    0,
    params.shelfSpineLabels[2]
  );
  addUprightShelfBook(
    leftUpperShelf.group,
    -0.120,
    leftUpperShelf.topY,
    0.006,
    0.024,
    0.148,
    0.118,
    clothMauveMat,
    -0.08,
    params.shelfSpineLabels[3]
  );

  // Sculpted brushed rose-gold arch bookend holding the upright books
  const bookendGroup = new THREE.Group();
  bookendGroup.position.set(-0.076, leftUpperShelf.topY, 0.006);
  leftUpperShelf.group.add(bookendGroup);
  const bookendFoot = addShadowMesh(
    bookendGroup,
    trackGeo(new THREE.BoxGeometry(0.052, 0.004, 0.080)),
    roseGoldMat
  );
  bookendFoot.position.set(-0.018, 0.002, 0);
  const bookendArch = addShadowMesh(
    bookendGroup,
    trackGeo(new THREE.TorusGeometry(0.035, 0.0048, 10, 24, Math.PI)),
    roseGoldMat
  );
  bookendArch.rotation.y = Math.PI / 2;
  bookendArch.position.set(0.004, 0.037, 0);

  // Ivory ceramic planter with natural trailing vine draping softly past shelf front edge
  const trailingPotGroup = new THREE.Group();
  trailingPotGroup.position.set(0.155, leftUpperShelf.topY, 0.012);
  leftUpperShelf.group.add(trailingPotGroup);
  addContactShadow(trailingPotGroup, 0, 0.001, 0, 0.060, 0.060, 0.42);

  const tPotPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.038, 0),
    new THREE.Vector2(0.051, 0.084),
    new THREE.Vector2(0.054, 0.092),
    new THREE.Vector2(0.046, 0.092),
    new THREE.Vector2(0.043, 0.074),
    new THREE.Vector2(0, 0.074)
  ];
  addShadowMesh(trailingPotGroup, trackGeo(new THREE.LatheGeometry(tPotPts, 28)), ceramicIvoryMat);
  const tPotSoil = addShadowMesh(
    trailingPotGroup,
    trackGeo(new THREE.SphereGeometry(0.042, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.4)),
    soilMat
  );
  tPotSoil.scale.y = 0.22;
  tPotSoil.position.y = 0.073;

  const vinePaths: THREE.Vector3[][] = [
    [
      new THREE.Vector3(-0.012, 0.080, 0.012),
      new THREE.Vector3(-0.032, 0.115, 0.042),
      new THREE.Vector3(-0.048, 0.042, 0.088),
      new THREE.Vector3(-0.056, -0.058, 0.098)
    ],
    [
      new THREE.Vector3(0.016, 0.080, 0.016),
      new THREE.Vector3(0.038, 0.110, 0.054),
      new THREE.Vector3(0.052, 0.016, 0.095),
      new THREE.Vector3(0.058, -0.086, 0.105)
    ],
    [
      new THREE.Vector3(0.002, 0.083, -0.010),
      new THREE.Vector3(-0.018, 0.138, -0.004),
      new THREE.Vector3(-0.044, 0.152, 0.014)
    ],
    [
      new THREE.Vector3(0.014, 0.082, -0.006),
      new THREE.Vector3(0.032, 0.132, 0.006),
      new THREE.Vector3(0.054, 0.134, 0.022)
    ]
  ];
  vinePaths.forEach((pts, vi) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    addShadowMesh(
      trailingPotGroup,
      trackGeo(new THREE.TubeGeometry(curve, 14, 0.0022, 6, false)),
      greenStemMat
    );
    const leafCount = vi < 2 ? 4 : 3;
    for (let li = 0; li < leafCount; li++) {
      const t = 0.32 + (li / Math.max(1, leafCount - 1)) * 0.66;
      const p = curve.getPoint(t);
      const leaf = addShadowMesh(trailingPotGroup, wallLeafGeo, ficusLeafMat);
      leaf.position.copy(p);
      leaf.scale.setScalar(0.42 + ((li + vi) % 3) * 0.06);
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = (vi % 2 === 0 ? -0.6 : 0.6) + li * 0.55;
      leaf.rotation.x = vi < 2 ? 1.25 + li * 0.15 : 0.62;
    }
  });

  // --- Shelf 2: Lower Left (x = -1.06, y = 1.32) ---
  const leftLowerShelf = buildFloatingWoodShelf(-1.06, 1.32, 0.56, 0.175);
  addContactShadow(leftLowerShelf.group, -0.105, leftLowerShelf.topY + 0.001, 0.010, 0.10, 0.072, 0.38);

  addFlatShelfBook(
    leftLowerShelf.group,
    -0.110,
    leftLowerShelf.topY,
    0.008,
    0.184,
    0.020,
    0.130,
    0.03,
    clothRoseMat
  );
  addFlatShelfBook(
    leftLowerShelf.group,
    -0.104,
    leftLowerShelf.topY + 0.020,
    0.010,
    0.164,
    0.015,
    0.118,
    -0.08,
    creamNotebookMat,
    true
  );

  // Brushed rose-gold fountain pen resting diagonally on the spiral notebook
  const shelfPenGroup = new THREE.Group();
  shelfPenGroup.position.set(-0.095, leftLowerShelf.topY + 0.038, 0.016);
  shelfPenGroup.rotation.set(0, 0.32, Math.PI / 2);
  leftLowerShelf.group.add(shelfPenGroup);
  addShadowMesh(shelfPenGroup, trackGeo(new THREE.CylinderGeometry(0.0038, 0.0035, 0.112, 12)), roseGoldMat);
  const shelfPenTip = addShadowMesh(
    shelfPenGroup,
    trackGeo(new THREE.ConeGeometry(0.0035, 0.016, 12)),
    champagneMat
  );
  shelfPenTip.position.y = -0.064;

  // Warm ivory ceramic reed diffuser vessel
  const diffuserGroup = new THREE.Group();
  diffuserGroup.position.set(0.088, leftLowerShelf.topY, 0.008);
  leftLowerShelf.group.add(diffuserGroup);
  addContactShadow(diffuserGroup, 0, 0.001, 0, 0.042, 0.042, 0.38);

  const diffPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.028, 0),
    new THREE.Vector2(0.032, 0.038),
    new THREE.Vector2(0.024, 0.068),
    new THREE.Vector2(0.012, 0.080),
    new THREE.Vector2(0.015, 0.088),
    new THREE.Vector2(0.009, 0.088)
  ];
  addShadowMesh(diffuserGroup, trackGeo(new THREE.LatheGeometry(diffPts, 24)), ceramicIvoryMat);
  const diffCollar = addShadowMesh(
    diffuserGroup,
    trackGeo(new THREE.CylinderGeometry(0.0155, 0.0155, 0.010, 18)),
    lightWoodMat
  );
  diffCollar.position.y = 0.085;
  [
    [0.08, -0.12],
    [-0.10, 0.10],
    [0.18, 0.08],
    [-0.16, -0.08]
  ].forEach(([rx, rz]) => {
    const reed = addShadowMesh(
      diffuserGroup,
      trackGeo(new THREE.CylinderGeometry(0.0015, 0.0015, 0.112, 8)),
      warmTaupeMat
    );
    reed.position.y = 0.118;
    reed.rotation.set(rx, 0, rz);
  });

  // Small matte dusty-blush ceramic sculptural arch on right end of lower shelf
  const archGroup = new THREE.Group();
  archGroup.position.set(0.190, leftLowerShelf.topY, 0.010);
  archGroup.rotation.y = -0.22;
  leftLowerShelf.group.add(archGroup);
  addContactShadow(archGroup, 0, 0.001, 0, 0.048, 0.022, 0.34);
  const archPlinth = addShadowMesh(archGroup, trackGeo(new THREE.BoxGeometry(0.084, 0.008, 0.032)), creamNotebookMat);
  archPlinth.position.y = 0.004;
  const miniArch = addShadowMesh(
    archGroup,
    trackGeo(new THREE.TorusGeometry(0.033, 0.010, 12, 24, Math.PI)),
    ceramicBlushMat
  );
  miniArch.position.y = 0.008;

  // --- Shelf 3: Center Above Monitor (x = -0.02, y = 1.60) ---
  const centerTopShelf = buildFloatingWoodShelf(-0.02, 1.60, 0.72, 0.180);

  // Compact dusty-blush ceramic herb planter on left end of center shelf
  const herbPotGroup = new THREE.Group();
  herbPotGroup.position.set(-0.235, centerTopShelf.topY, 0.012);
  centerTopShelf.group.add(herbPotGroup);
  addContactShadow(herbPotGroup, 0, 0.001, 0, 0.056, 0.056, 0.38);

  const herbPotPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.036, 0),
    new THREE.Vector2(0.048, 0.074),
    new THREE.Vector2(0.050, 0.082),
    new THREE.Vector2(0.042, 0.082),
    new THREE.Vector2(0.039, 0.066),
    new THREE.Vector2(0, 0.066)
  ];
  addShadowMesh(herbPotGroup, trackGeo(new THREE.LatheGeometry(herbPotPts, 24)), ceramicBlushMat);
  const herbSoil = addShadowMesh(
    herbPotGroup,
    trackGeo(new THREE.SphereGeometry(0.039, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.4)),
    soilMat
  );
  herbSoil.scale.y = 0.22;
  herbSoil.position.y = 0.065;

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + (i % 2) * 0.2;
    const leaf = addShadowMesh(herbPotGroup, wallLeafGeo, ficusLeafMat);
    leaf.position.set(Math.cos(a) * 0.012, 0.073 + (i % 2) * 0.012, Math.sin(a) * 0.012);
    leaf.scale.setScalar(0.48 + (i % 3) * 0.07);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = a;
    leaf.rotation.x = 0.68 + (i % 3) * 0.16;
  }

  // Horizontal books + delicate brushed rose-gold & glass sand hourglass in center
  addContactShadow(centerTopShelf.group, 0.015, centerTopShelf.topY + 0.001, 0.006, 0.108, 0.076, 0.38);
  addFlatShelfBook(
    centerTopShelf.group,
    0.015,
    centerTopShelf.topY,
    0.006,
    0.202,
    0.025,
    0.140,
    0.02,
    clothIvoryMat
  );
  addFlatShelfBook(
    centerTopShelf.group,
    0.022,
    centerTopShelf.topY + 0.025,
    0.008,
    0.178,
    0.021,
    0.126,
    -0.05,
    clothTaupeMat
  );

  const hourglassGroup = new THREE.Group();
  hourglassGroup.position.set(0.022, centerTopShelf.topY + 0.046, 0.012);
  centerTopShelf.group.add(hourglassGroup);

  const hgEndGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.005, 24));
  const hgBot = addShadowMesh(hourglassGroup, hgEndGeo, roseGoldMat);
  hgBot.position.y = 0.0025;
  const hgTop = addShadowMesh(hourglassGroup, hgEndGeo, roseGoldMat);
  hgTop.position.y = 0.088;

  for (let p = 0; p < 3; p++) {
    const a = (p / 3) * Math.PI * 2 + 0.4;
    const pillar = addShadowMesh(
      hourglassGroup,
      trackGeo(new THREE.CylinderGeometry(0.0018, 0.0018, 0.083, 10)),
      roseGoldMat
    );
    pillar.position.set(Math.cos(a) * 0.020, 0.045, Math.sin(a) * 0.020);
  }
  const sandMat = trackMat(new THREE.MeshStandardMaterial({ color: '#EDD8C9', roughness: 0.78, metalness: 0.0 }));
  const botSand = addShadowMesh(hourglassGroup, trackGeo(new THREE.ConeGeometry(0.016, 0.024, 20)), sandMat);
  botSand.position.y = 0.017;
  const topBulbGlass = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.016, 0.002, 0.036, 20)),
    pictureGlassMat
  );
  topBulbGlass.position.y = 0.065;
  hourglassGroup.add(topBulbGlass);
  const botBulbGlass = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.002, 0.017, 0.038, 20)),
    pictureGlassMat
  );
  botBulbGlass.position.y = 0.025;
  hourglassGroup.add(botBulbGlass);

  // Mini ribbed ivory stationery cup holding pastel highlighters & stylus on right end of center shelf
  const shelfCupGroup = new THREE.Group();
  shelfCupGroup.position.set(0.245, centerTopShelf.topY, 0.012);
  centerTopShelf.group.add(shelfCupGroup);
  addContactShadow(shelfCupGroup, 0, 0.001, 0, 0.036, 0.036, 0.36);

  const miniCupPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.025, 0),
    new THREE.Vector2(0.028, 0.068),
    new THREE.Vector2(0.024, 0.068),
    new THREE.Vector2(0.022, 0.008),
    new THREE.Vector2(0, 0.008)
  ];
  addShadowMesh(shelfCupGroup, trackGeo(new THREE.LatheGeometry(miniCupPts, 24)), ceramicIvoryMat);
  [
    { x: -0.008, z: 0.003, rz: 0.14, rx: 0.06, mat: clothBlushMat, h: 0.095 },
    { x: 0.007, z: -0.004, rz: -0.12, rx: -0.07, mat: clothSageMat, h: 0.098 },
    { x: 0.001, z: 0.006, rz: -0.04, rx: 0.12, mat: roseGoldMat, h: 0.108 }
  ].forEach((st) => {
    const stick = addShadowMesh(
      shelfCupGroup,
      trackGeo(new THREE.CylinderGeometry(0.0042, 0.0042, st.h, 10)),
      st.mat
    );
    stick.position.set(st.x, 0.058, st.z);
    stick.rotation.set(st.rx, 0, st.rz);
  });

  // --- 3B. Two Vertically Aligned Mitered Light-Wood Frames (Center-Right Line x = +0.62) ---
  const buildMiteredFrameRails = (
    parent: THREE.Object3D,
    w: number,
    h: number,
    railW: number,
    depth: number,
    woodMat: THREE.Material = lightWoodMat
  ) => {
    const hw = w * 0.5;
    const hh = h * 0.5;
    const extrudeOpts: THREE.ExtrudeGeometryOptions = {
      depth: depth - 0.004,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.0016,
      bevelSegments: 3
    };

    const makeRail = (pts: [number, number][], horizontalGrain: boolean) => {
      const s = new THREE.Shape();
      pts.forEach(([px, py], i) => {
        if (i === 0) s.moveTo(px, py);
        else s.lineTo(px, py);
      });
      s.closePath();
      const geo = trackGeo(new THREE.ExtrudeGeometry(s, extrudeOpts));
      const uvAttr = geo.attributes.uv;
      const posAttr = geo.attributes.position;
      if (uvAttr && posAttr) {
        const spanMain = horizontalGrain ? w : h;
        for (let i = 0; i < uvAttr.count; i++) {
          const px = posAttr.getX(i);
          const py = posAttr.getY(i);
          const pz = posAttr.getZ(i);
          if (horizontalGrain) {
            uvAttr.setXY(i, px / spanMain + 0.5, (py + pz) / 0.14 + 0.5);
          } else {
            uvAttr.setXY(i, py / spanMain + 0.5, (px + pz) / 0.14 + 0.5);
          }
        }
        uvAttr.needsUpdate = true;
      }
      const mesh = addShadowMesh(parent, geo, woodMat);
      mesh.position.z = 0.002;
    };

    // 4 true 45-degree mitered rails
    makeRail(
      [
        [-hw, hh],
        [hw, hh],
        [hw - railW, hh - railW],
        [-hw + railW, hh - railW]
      ],
      true
    );
    makeRail(
      [
        [-hw + railW, -hh + railW],
        [hw - railW, -hh + railW],
        [hw, -hh],
        [-hw, -hh]
      ],
      true
    );
    makeRail(
      [
        [-hw, -hh],
        [-hw + railW, -hh + railW],
        [-hw + railW, hh - railW],
        [-hw, hh]
      ],
      false
    );
    makeRail(
      [
        [hw - railW, -hh + railW],
        [hw, -hh],
        [hw, hh],
        [hw - railW, hh - railW]
      ],
      false
    );
  };

  const buildWallFrame = (
    x: number,
    y: number,
    w: number,
    h: number,
    artMap: THREE.Texture,
    matBorder = 0.020
  ) => {
    const fg = new THREE.Group();
    fg.position.set(x, y, -0.892);
    frontWallDecorGroup.add(fg);

    const wallShadow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(w + 0.056, h + 0.056)),
      frameWallShadowMat
    );
    wallShadow.position.set(0.009, -0.013, -0.0058);
    fg.add(wallShadow);

    const railW = 0.018;
    const depth = 0.030;
    buildMiteredFrameRails(fg, w, h, railW, depth, frameWoodMat);

    // Subtle inner wood rabbet shadow lip separating wood molding from cream passe-partout
    const innerW = w - railW * 2;
    const innerH = h - railW * 2;
    const artW = innerW - matBorder * 2;
    const artH = innerH - matBorder * 2;

    const rabbetShadowMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#4B3429',
        transparent: true,
        opacity: 0.18,
        depthWrite: false
      })
    );
    const rabbetShape = makeRoundedRectShape(innerW, innerH, 0.0005);
    const rabbetHole = new THREE.Path();
    rabbetHole.moveTo(-(innerW * 0.5 - 0.003), -(innerH * 0.5 - 0.003));
    rabbetHole.lineTo(-(innerW * 0.5 - 0.003), innerH * 0.5 - 0.003);
    rabbetHole.lineTo(innerW * 0.5 - 0.003, innerH * 0.5 - 0.003);
    rabbetHole.lineTo(innerW * 0.5 - 0.003, -(innerH * 0.5 - 0.003));
    rabbetHole.closePath();
    rabbetShape.holes.push(rabbetHole);
    const rabbetMesh = new THREE.Mesh(trackGeo(new THREE.ShapeGeometry(rabbetShape)), rabbetShadowMat);
    rabbetMesh.position.z = 0.0188;
    fg.add(rabbetMesh);

    // Real 45-degree beveled warm ivory cotton passe-partout matboard
    const matShape = makeRoundedRectShape(innerW, innerH, 0.001);
    const holePath = new THREE.Path();
    holePath.moveTo(-artW * 0.5, -artH * 0.5);
    holePath.lineTo(-artW * 0.5, artH * 0.5);
    holePath.lineTo(artW * 0.5, artH * 0.5);
    holePath.lineTo(artW * 0.5, -artH * 0.5);
    holePath.closePath();
    matShape.holes.push(holePath);

    const matGeo = trackGeo(
      new THREE.ExtrudeGeometry(matShape, {
        depth: 0.0042,
        bevelEnabled: true,
        bevelThickness: 0.0024,
        bevelSize: 0.0022,
        bevelSegments: 2
      })
    );
    const matMesh = addShadowMesh(fg, matGeo, frameInnerLipMat, { cast: true, receive: true });
    matMesh.position.z = 0.0122;

    // Recessed crisp archival art print on warm ivory textured cotton paper (matte, zero glare)
    const artMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#E8DFD2',
        map: artMap,
        normalMap: params.frontWallTextures.paperNormalMap,
        normalScale: new THREE.Vector2(0.18, 0.18),
        roughness: 0.94,
        metalness: 0.0,
        specularIntensity: 0.06,
        envMapIntensity: 0.14
      })
    );
    const artMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(artW + 0.012, artH + 0.012)),
      artMat
    );
    artMesh.position.z = 0.0092;
    artMesh.receiveShadow = true;
    fg.add(artMesh);

    // Crisp recessed mat bevel shadow rim cast onto top & left print edge
    const printRimShadowTop = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(artW, 0.0048)),
      rabbetShadowMat
    );
    printRimShadowTop.position.set(0, artH * 0.5 - 0.0024, 0.0096);
    fg.add(printRimShadowTop);

    const printRimShadowLeft = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.0038, artH)),
      rabbetShadowMat
    );
    printRimShadowLeft.position.set(-artW * 0.5 + 0.0019, 0, 0.0096);
    fg.add(printRimShadowLeft);

    // Subtle matte anti-glare museum glass (eliminates white reflections & glare patches)
    const glassMesh = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(innerW, innerH)),
      antiGlareFrameGlassMat
    );
    glassMesh.position.z = 0.0246;
    fg.add(glassMesh);
  };

  // Top Frame (Larger Motivational Print) + Bottom Frame (Smaller Creative Artwork)
  // Aligned vertically on the exact same vertical centre line x = +0.62
  buildWallFrame(0.62, 1.67, 0.34, 0.405, params.frontWallTextures.motivationalPrintMap, 0.020);
  buildWallFrame(0.62, 1.29, 0.24, 0.265, params.frontWallTextures.creativeArtworkMap, 0.015);

  // --- 3C. Compact Developer Study Pegboard (Right Zone x = +1.18, y = 1.48) ---
  const pegboardGroup = new THREE.Group();
  pegboardGroup.position.set(1.18, 1.48, -0.892);
  frontWallDecorGroup.add(pegboardGroup);

  const pegW = 0.58;
  const pegH = 0.48;
  const pegFrameT = 0.016;
  const pegDepth = 0.022;

  const pegShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(pegW + 0.052, pegH + 0.052)),
    frameWallShadowMat
  );
  pegShadow.position.set(0.009, -0.012, -0.0052);
  pegboardGroup.add(pegShadow);

  // True 45-degree mitered light-wood outer frame around the perforated pegboard
  buildMiteredFrameRails(pegboardGroup, pegW, pegH, pegFrameT, pegDepth);

  const pegBackW = pegW - pegFrameT * 2; // 0.548
  const pegBackH = pegH - pegFrameT * 2; // 0.448

  // Dark recessed backing shadow plate behind the perforated board so holes look genuinely hollow
  const pegCavityMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#3A2A29',
      roughness: 0.92,
      metalness: 0.0
    })
  );
  const pegCavityBack = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(pegBackW - 0.002, pegBackH - 0.002, 0.002)),
    pegCavityMat
  );
  pegCavityBack.position.z = 0.0038;
  pegboardGroup.add(pegCavityBack);

  const pegBoardMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: params.frontWallTextures.pegboardMap,
      normalMap: params.frontWallTextures.pegboardNormalMap,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: params.frontWallTextures.pegboardRoughnessMap,
      roughness: 0.72,
      metalness: 0.02,
      clearcoat: 0.08,
      clearcoatRoughness: 0.48
    })
  );
  const pegBackboard = addShadowMesh(
    pegboardGroup,
    trackGeo(new THREE.BoxGeometry(pegBackW, pegBackH, 0.009)),
    pegBoardMat,
    { cast: false, receive: true }
  );
  pegBackboard.position.z = 0.0095;

  // Inner rabbet shadow border where perforated panel recesses into the mitered wooden frame
  const pegRabbetShape = makeRoundedRectShape(pegBackW, pegBackH, 0.0005);
  const pegRabbetHole = new THREE.Path();
  pegRabbetHole.moveTo(-(pegBackW * 0.5 - 0.0032), -(pegBackH * 0.5 - 0.0032));
  pegRabbetHole.lineTo(-(pegBackW * 0.5 - 0.0032), pegBackH * 0.5 - 0.0032);
  pegRabbetHole.lineTo(pegBackW * 0.5 - 0.0032, pegBackH * 0.5 - 0.0032);
  pegRabbetHole.lineTo(pegBackW * 0.5 - 0.0032, -(pegBackH * 0.5 - 0.0032));
  pegRabbetHole.closePath();
  pegRabbetShape.holes.push(pegRabbetHole);
  const pegRabbetShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#4B3429',
      transparent: true,
      opacity: 0.22,
      depthWrite: false
    })
  );
  const pegRabbetMesh = new THREE.Mesh(trackGeo(new THREE.ShapeGeometry(pegRabbetShape)), pegRabbetShadowMat);
  pegRabbetMesh.position.z = 0.0144;
  pegboardGroup.add(pegRabbetMesh);

  // 4 Precision turned rose-gold corner standoff bolts (collar washer + cap screw + slot)
  const screwSlotMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#634345',
      roughness: 0.72,
      metalness: 0.25
    })
  );
  [
    [-pegBackW * 0.5 + 0.018, pegBackH * 0.5 - 0.018],
    [pegBackW * 0.5 - 0.018, pegBackH * 0.5 - 0.018],
    [-pegBackW * 0.5 + 0.018, -pegBackH * 0.5 + 0.018],
    [pegBackW * 0.5 - 0.018, -pegBackH * 0.5 + 0.018]
  ].forEach(([sx, sy], idx) => {
    const boltShadow = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(0.0068, 16)),
      frameWallShadowMat
    );
    boltShadow.position.set(sx + 0.001, sy - 0.0012, 0.0143);
    pegboardGroup.add(boltShadow);

    const washer = addShadowMesh(
      pegboardGroup,
      trackGeo(new THREE.CylinderGeometry(0.0056, 0.0059, 0.0018, 16)),
      roseGoldMat
    );
    washer.rotation.x = Math.PI / 2;
    washer.position.set(sx, sy, 0.0151);

    const cap = addShadowMesh(
      pegboardGroup,
      trackGeo(new THREE.CylinderGeometry(0.0036, 0.0040, 0.0050, 16)),
      roseGoldMat
    );
    cap.rotation.x = Math.PI / 2;
    cap.position.set(sx, sy, 0.0184);

    const slot = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.0048, 0.0008, 0.0012)),
      screwSlotMat
    );
    slot.position.set(sx, sy, 0.0209);
    slot.rotation.z = 0.35 * (idx % 2 === 0 ? 1 : -1);
    pegboardGroup.add(slot);
  });

  // Pushpin material variants (rose gold, blush enamel, warm cream enamel) & steel needle
  const blushPinMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#D895A7',
      roughness: 0.28,
      metalness: 0.04,
      clearcoat: 0.72,
      clearcoatRoughness: 0.18
    })
  );
  const creamPinMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#F3EAE0',
      roughness: 0.32,
      metalness: 0.02,
      clearcoat: 0.65,
      clearcoatRoughness: 0.22
    })
  );
  const pinNeedleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#CFC8C4',
      roughness: 0.24,
      metalness: 0.88
    })
  );

  // Reusable sculpted hourglass pushpin LatheGeometry
  const pushPinHeadGeo = trackGeo(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0, 0),
        new THREE.Vector2(0.0038, 0),
        new THREE.Vector2(0.0038, 0.0012),
        new THREE.Vector2(0.0021, 0.0032),
        new THREE.Vector2(0.0042, 0.0052),
        new THREE.Vector2(0.0042, 0.0068),
        new THREE.Vector2(0.0024, 0.0074),
        new THREE.Vector2(0, 0.0075)
      ],
      16
    )
  );

  // Helper for realistic 3D undulating/curled paper sheets, photos & sticky notes
  const addPinnedBoardItem = (opts: {
    x: number;
    y: number;
    zOffset: number;
    w: number;
    h: number;
    rotZ: number;
    map: THREE.Texture;
    pinMode: 'singlePin' | 'doublePin' | 'washiTape' | 'clipped';
    pinColor?: 'roseGold' | 'blushEnamel' | 'creamEnamel';
    curlAmount?: number;
  }) => {
    const ig = new THREE.Group();
    ig.position.set(opts.x, opts.y, 0.0154 + opts.zOffset);
    ig.rotation.z = opts.rotZ;
    pegboardGroup.add(ig);

    const drop = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(opts.w + 0.012, opts.h + 0.012)),
      frameWallShadowMat
    );
    drop.position.set(0.0032, -0.0042, -0.0009);
    ig.add(drop);

    const faceMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#FFFFFF',
        map: opts.map,
        normalMap: params.frontWallTextures.paperNormalMap,
        normalScale: new THREE.Vector2(0.15, 0.15),
        roughness: 0.90,
        metalness: 0.0,
        sheen: 0.24,
        sheenRoughness: 0.72,
        sheenColor: new THREE.Color('#FFFDF9'),
        side: THREE.DoubleSide
      })
    );

    const curl = opts.curlAmount ?? 0.0019;
    const sheetGeo = trackGeo(new THREE.PlaneGeometry(opts.w, opts.h, 8, 12));
    const posAttr = sheetGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i);
      const py = posAttr.getY(i);
      const normFromTop = Math.max(0, (opts.h * 0.5 - py) / opts.h);
      const cornerFactor = Math.max(0, px / (opts.w * 0.5)) * normFromTop;
      const sideWave = Math.sin((px / opts.w) * Math.PI) * 0.0007;
      posAttr.setZ(
        i,
        Math.pow(normFromTop, 1.8) * curl +
          Math.pow(cornerFactor, 2.0) * curl * 0.45 +
          sideWave * normFromTop
      );
    }
    sheetGeo.computeVertexNormals();
    const sheetMesh = addShadowMesh(ig, sheetGeo, faceMat, { cast: true, receive: true });
    sheetMesh.position.z = 0.0006;

    const pinMat =
      opts.pinColor === 'blushEnamel'
        ? blushPinMat
        : opts.pinColor === 'creamEnamel'
          ? creamPinMat
          : roseGoldMat;

    const addPushPin = (px: number, py: number) => {
      const pinShadow = new THREE.Mesh(
        trackGeo(new THREE.CircleGeometry(0.0052, 14)),
        frameWallShadowMat
      );
      pinShadow.position.set(px + 0.0012, py - 0.0014, 0.0009);
      ig.add(pinShadow);

      const needle = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.00065, 0.0005, 0.0038, 8)),
        pinNeedleMat
      );
      needle.rotation.x = Math.PI / 2;
      needle.position.set(px, py, 0.0006);
      ig.add(needle);

      const pinMesh = addShadowMesh(ig, pushPinHeadGeo, pinMat);
      pinMesh.rotation.x = Math.PI / 2;
      pinMesh.position.set(px, py, 0.0014);
    };

    if (opts.pinMode === 'singlePin') {
      addPushPin(0, opts.h * 0.5 - 0.0085);
    } else if (opts.pinMode === 'doublePin') {
      addPushPin(-opts.w * 0.36, opts.h * 0.5 - 0.0095);
      addPushPin(opts.w * 0.36, opts.h * 0.5 - 0.0095);
    } else if (opts.pinMode === 'washiTape') {
      const tapeW = Math.min(0.044, opts.w * 0.46);
      const tapeGeo = trackGeo(new THREE.PlaneGeometry(tapeW, 0.0125, 4, 1));
      const tPos = tapeGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < tPos.count; i++) {
        const tx = tPos.getX(i);
        tPos.setZ(i, Math.cos((tx / tapeW) * Math.PI) * 0.0005);
      }
      tapeGeo.computeVertexNormals();

      const tapeShadow = new THREE.Mesh(
        trackGeo(new THREE.PlaneGeometry(tapeW + 0.002, 0.012)),
        frameWallShadowMat
      );
      tapeShadow.position.set(0.0012, opts.h * 0.5 - 0.002, 0.0010);
      tapeShadow.rotation.z = -opts.rotZ * 0.55;
      ig.add(tapeShadow);

      const tape = addShadowMesh(ig, tapeGeo, washiTapeMat, { cast: false, receive: true });
      tape.position.set(0, opts.h * 0.5 - 0.001, 0.0016);
      tape.rotation.z = -opts.rotZ * 0.55;
    }
  };

  // --- Row 1 (Upper Zone): Polaroid Photo + DSA Flowchart + Weekly Dev To-Do + Polaroid Photo ---
  addPinnedBoardItem({
    x: -0.204,
    y: 0.126,
    zOffset: 0,
    w: 0.074,
    h: 0.092,
    rotZ: 0.052,
    map: params.frontWallTextures.photoCards[0],
    pinMode: 'singlePin',
    pinColor: 'blushEnamel',
    curlAmount: 0.0015
  });
  addPinnedBoardItem({
    x: -0.066,
    y: 0.096,
    zOffset: 0.0008,
    w: 0.132,
    h: 0.165,
    rotZ: -0.018,
    map: params.frontWallTextures.studyDiagramMap,
    pinMode: 'doublePin',
    pinColor: 'roseGold',
    curlAmount: 0.0022
  });
  addPinnedBoardItem({
    x: 0.088,
    y: 0.098,
    zOffset: 0.0014,
    w: 0.124,
    h: 0.155,
    rotZ: 0.022,
    map: params.frontWallTextures.studyChecklistMap,
    pinMode: 'washiTape',
    curlAmount: 0.0022
  });
  addPinnedBoardItem({
    x: 0.206,
    y: 0.130,
    zOffset: 0.0010,
    w: 0.072,
    h: 0.090,
    rotZ: -0.048,
    map: params.frontWallTextures.photoCards[1],
    pinMode: 'singlePin',
    pinColor: 'creamEnamel',
    curlAmount: 0.0015
  });

  // --- Row 2 (Middle Zone): Java Concepts + DBMS & SQL + HTML & CSS + Two Motivational Sticky Notes ---
  addPinnedBoardItem({
    x: -0.194,
    y: -0.002,
    zOffset: 0.0016,
    w: 0.094,
    h: 0.094,
    rotZ: -0.036,
    map: params.frontWallTextures.javaNotesMap,
    pinMode: 'washiTape',
    curlAmount: 0.0018
  });
  addPinnedBoardItem({
    x: -0.068,
    y: -0.060,
    zOffset: 0.0018,
    w: 0.104,
    h: 0.096,
    rotZ: 0.026,
    map: params.frontWallTextures.sqlNotesMap,
    pinMode: 'singlePin',
    pinColor: 'roseGold',
    curlAmount: 0.0020
  });
  addPinnedBoardItem({
    x: 0.056,
    y: -0.056,
    zOffset: 0.0020,
    w: 0.102,
    h: 0.094,
    rotZ: -0.024,
    map: params.frontWallTextures.htmlCssNotesMap,
    pinMode: 'washiTape',
    curlAmount: 0.0020
  });
  addPinnedBoardItem({
    x: 0.206,
    y: 0.034,
    zOffset: 0.0024,
    w: 0.054,
    h: 0.054,
    rotZ: 0.058,
    map: params.frontWallTextures.stickyNotes[0],
    pinMode: 'singlePin',
    pinColor: 'roseGold',
    curlAmount: 0.0042
  });
  addPinnedBoardItem({
    x: 0.138,
    y: -0.032,
    zOffset: 0.0028,
    w: 0.050,
    h: 0.050,
    rotZ: -0.048,
    map: params.frontWallTextures.stickyNotes[1],
    pinMode: 'singlePin',
    pinColor: 'blushEnamel',
    curlAmount: 0.0040
  });

  // Two compact light-wood pegboard mini-ledges with L-shaped rose-gold wire brackets, stationery & greenery
  const buildPegLedge = (lx: number, ly: number, lw: number, ld: number) => {
    const lg = new THREE.Group();
    lg.position.set(lx, ly, 0.014 + ld * 0.5);
    pegboardGroup.add(lg);
    const tray = addShadowMesh(lg, trackGeo(new THREE.BoxGeometry(lw, 0.010, ld)), lightWoodMat);
    tray.position.y = -0.005;
    const frontLip = addShadowMesh(lg, trackGeo(new THREE.BoxGeometry(lw, 0.006, 0.005)), lightWoodMat);
    frontLip.position.set(0, 0.001, ld * 0.5 - 0.0025);
    [-lw * 0.34, lw * 0.34].forEach((px) => {
      const collar = addShadowMesh(
        lg,
        trackGeo(new THREE.CylinderGeometry(0.0036, 0.0036, 0.0018, 12)),
        roseGoldMat
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.set(px, -0.015, -ld * 0.5 + 0.001);

      const bracketCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(px, -0.015, -ld * 0.5 - 0.003),
        new THREE.Vector3(px, -0.015, -ld * 0.5 + 0.008),
        new THREE.Vector3(px, -0.0108, -ld * 0.15),
        new THREE.Vector3(px, -0.0105, ld * 0.24)
      ]);
      addShadowMesh(
        lg,
        trackGeo(new THREE.TubeGeometry(bracketCurve, 12, 0.0014, 8, false)),
        roseGoldMat
      );
    });
    return lg;
  };

  // Left mini-ledge: blush stationery mini-cup + pens + index cards
  const leftPegLedge = buildPegLedge(-0.175, -0.165, 0.138, 0.064);
  const pegCupPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.018, 0),
    new THREE.Vector2(0.021, 0.050),
    new THREE.Vector2(0.017, 0.050),
    new THREE.Vector2(0.015, 0.006),
    new THREE.Vector2(0, 0.006)
  ];
  const pegCup = addShadowMesh(leftPegLedge, trackGeo(new THREE.LatheGeometry(pegCupPts, 20)), ceramicBlushMat);
  pegCup.position.set(-0.032, 0, 0.002);
  [
    { x: -0.036, rz: 0.11, mat: clothIvoryMat },
    { x: -0.028, rz: -0.09, mat: roseGoldMat }
  ].forEach((p) => {
    const pen = addShadowMesh(leftPegLedge, trackGeo(new THREE.CylinderGeometry(0.0028, 0.0028, 0.076, 10)), p.mat);
    pen.position.set(p.x, 0.045, 0.002);
    pen.rotation.z = p.rz;
  });
  const indexCards = addShadowMesh(
    leftPegLedge,
    trackGeo(new THREE.BoxGeometry(0.048, 0.013, 0.034)),
    creamNotebookMat
  );
  indexCards.position.set(0.028, 0.0065, 0.004);
  indexCards.rotation.y = 0.08;

  // Right mini-ledge: small ivory bud vase with eucalyptus sprig + pocket memo pad
  const rightPegLedge = buildPegLedge(0.180, -0.165, 0.136, 0.064);
  const budPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.015, 0),
    new THREE.Vector2(0.021, 0.026),
    new THREE.Vector2(0.010, 0.052),
    new THREE.Vector2(0.012, 0.060),
    new THREE.Vector2(0.007, 0.060)
  ];
  const budVase = addShadowMesh(rightPegLedge, trackGeo(new THREE.LatheGeometry(budPts, 20)), ceramicIvoryMat);
  budVase.position.set(0.030, 0, 0.002);
  const sprigCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.030, 0.050, 0.002),
    new THREE.Vector3(0.034, 0.092, 0.006),
    new THREE.Vector3(0.040, 0.126, 0.012)
  ]);
  addShadowMesh(rightPegLedge, trackGeo(new THREE.TubeGeometry(sprigCurve, 10, 0.0018, 6, false)), greenStemMat);
  [0.45, 0.72, 0.96].forEach((t, si) => {
    const pt = sprigCurve.getPoint(t);
    const leaf = addShadowMesh(rightPegLedge, wallLeafGeo, ficusLeafMat);
    leaf.position.copy(pt);
    leaf.scale.setScalar(0.36);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = si % 2 === 0 ? 0.8 : -0.8;
    leaf.rotation.x = 0.58;
  });

  const pocketMemoGroup = new THREE.Group();
  pocketMemoGroup.position.set(-0.026, 0.0308, -0.005);
  pocketMemoGroup.rotation.x = -0.16;
  pocketMemoGroup.rotation.y = 0.12;
  rightPegLedge.add(pocketMemoGroup);

  addShadowMesh(
    pocketMemoGroup,
    trackGeo(new THREE.BoxGeometry(0.044, 0.058, 0.010)),
    clothBlushMat
  );
  const pocketMemoPages = addShadowMesh(
    pocketMemoGroup,
    trackGeo(new THREE.BoxGeometry(0.041, 0.055, 0.0075)),
    creamNotebookMat
  );
  pocketMemoPages.position.set(0.0012, 0.0012, 0.0004);
  const pocketMemoBand = addShadowMesh(
    pocketMemoGroup,
    trackGeo(new THREE.BoxGeometry(0.0448, 0.012, 0.0106)),
    creamNotebookMat
  );
  pocketMemoBand.position.set(0, 0.005, 0);
  const pocketMemoStitch = addShadowMesh(
    pocketMemoGroup,
    trackGeo(new THREE.BoxGeometry(0.0022, 0.0584, 0.0108)),
    roseGoldMat
  );
  pocketMemoStitch.position.set(-0.0195, 0, 0);

  // --- Hanging Rose-Gold J-Hooks & Foldback Binder Clips Holding Sage Sticky Note & Mini Dev Polaroid ---
  const addPegHookClipAssembly = (opts: {
    hx: number;
    hy: number;
    cardW: number;
    cardH: number;
    rotZ: number;
    map: THREE.Texture;
  }) => {
    // Pegboard hole anchor plate
    const plate = addShadowMesh(
      pegboardGroup,
      trackGeo(new THREE.CylinderGeometry(0.0046, 0.0046, 0.0020, 14)),
      roseGoldMat
    );
    plate.rotation.x = Math.PI / 2;
    plate.position.set(opts.hx, opts.hy, 0.0148);

    // Sculpted J-hook wire curving out of the pegboard hole
    const hookCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(opts.hx, opts.hy, 0.012),
      new THREE.Vector3(opts.hx, opts.hy, 0.021),
      new THREE.Vector3(opts.hx, opts.hy - 0.006, 0.0245),
      new THREE.Vector3(opts.hx, opts.hy - 0.003, 0.0285)
    ]);
    addShadowMesh(
      pegboardGroup,
      trackGeo(new THREE.TubeGeometry(hookCurve, 14, 0.0014, 8, false)),
      roseGoldMat
    );

    const hookTip = addShadowMesh(
      pegboardGroup,
      trackGeo(new THREE.SphereGeometry(0.0022, 10, 10)),
      roseGoldMat
    );
    hookTip.position.set(opts.hx, opts.hy - 0.003, 0.0285);

    // Foldback binder clip suspended cleanly from the J-hook
    const clipGroup = new THREE.Group();
    clipGroup.position.set(opts.hx, opts.hy - 0.014, 0.022);
    clipGroup.rotation.z = opts.rotZ;
    pegboardGroup.add(clipGroup);

    // Wire loop hanging on the J-hook
    const topWireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.0042, 0.001, 0),
      new THREE.Vector3(-0.0048, 0.009, 0.001),
      new THREE.Vector3(0, 0.0115, 0.0012),
      new THREE.Vector3(0.0048, 0.009, 0.001),
      new THREE.Vector3(0.0042, 0.001, 0)
    ]);
    addShadowMesh(
      clipGroup,
      trackGeo(new THREE.TubeGeometry(topWireCurve, 16, 0.0008, 8, false)),
      champagneMat
    );

    // Triangular folded metal clip jaw
    const clipTri = new THREE.Shape();
    clipTri.moveTo(-0.0032, 0.002);
    clipTri.lineTo(0.0032, 0.002);
    clipTri.lineTo(0.0050, -0.009);
    clipTri.lineTo(-0.0050, -0.009);
    clipTri.closePath();
    const clipBodyGeo = trackGeo(
      new THREE.ExtrudeGeometry(clipTri, {
        depth: 0.014,
        bevelEnabled: true,
        bevelThickness: 0.0008,
        bevelSize: 0.0007,
        bevelSegments: 2
      })
    );
    clipBodyGeo.rotateY(Math.PI / 2);
    clipBodyGeo.translate(-0.007, 0, 0);
    const clipBody = addShadowMesh(clipGroup, clipBodyGeo, roseGoldMat);
    clipBody.position.set(0, -0.002, 0);

    // Top curled clip spine
    const clipRoll = addShadowMesh(
      clipGroup,
      trackGeo(new THREE.CylinderGeometry(0.0021, 0.0021, 0.015, 10)),
      roseGoldMat
    );
    clipRoll.rotation.z = Math.PI / 2;
    clipRoll.position.set(0, 0.0005, 0);

    // Secondary front wire handle resting downward against the clipped card
    const frontWireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.0042, -0.001, 0.0032),
      new THREE.Vector3(-0.0046, -0.011, 0.0044),
      new THREE.Vector3(0, -0.0135, 0.0046),
      new THREE.Vector3(0.0046, -0.011, 0.0044),
      new THREE.Vector3(0.0042, -0.001, 0.0032)
    ]);
    addShadowMesh(
      clipGroup,
      trackGeo(new THREE.TubeGeometry(frontWireCurve, 14, 0.00075, 8, false)),
      champagneMat
    );

    // Suspended study card/note pinched cleanly inside the clip jaws
    const cardY = -0.007 - opts.cardH * 0.5;
    const cardDrop = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(opts.cardW + 0.010, opts.cardH + 0.010)),
      frameWallShadowMat
    );
    cardDrop.position.set(0.0028, cardY - 0.0036, -0.0032);
    clipGroup.add(cardDrop);

    const cardMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#FFFFFF',
        map: opts.map,
        normalMap: params.frontWallTextures.paperNormalMap,
        normalScale: new THREE.Vector2(0.14, 0.14),
        roughness: 0.90,
        metalness: 0.0,
        sheen: 0.22,
        sheenRoughness: 0.72,
        sheenColor: new THREE.Color('#FFFDF9'),
        side: THREE.DoubleSide
      })
    );
    const cardMesh = addShadowMesh(
      clipGroup,
      trackGeo(new THREE.PlaneGeometry(opts.cardW, opts.cardH)),
      cardMat,
      { cast: true, receive: true }
    );
    cardMesh.position.set(0, cardY, -0.0005);
  };

  addPegHookClipAssembly({
    hx: -0.050,
    hy: -0.130,
    cardW: 0.054,
    cardH: 0.054,
    rotZ: -0.025,
    map: params.frontWallTextures.stickyNotes[2]
  });

  addPegHookClipAssembly({
    hx: 0.046,
    hy: -0.130,
    cardW: 0.058,
    cardH: 0.072,
    rotZ: 0.030,
    map: params.frontWallTextures.photoCards[2]
  });

  // --- 3D. Tall Traditional Wooden Library Bookshelf (Right-Side Wall, Rightmost Corner) ---
  const libraryBookshelfGroup = buildLibraryBookshelf({
    lightWoodTextures: params.lightWoodTextures,
    libraryTextures: params.libraryBookshelfTextures,
    bookPagesMap: params.bookPagesMap,
    paperNormalMap: params.frontWallTextures.paperNormalMap,
    bookClothNormalMap: params.frontWallTextures.bookClothNormalMap,
    contactShadowMap: params.contactShadowMap,
    roseGoldMat,
    creamNotebookMat,
    trackGeo,
    trackMat,
    addShadowMesh,
    addContactShadow
  });
  roomGroup.add(libraryBookshelfGroup);

  // =========================================================
  // 4. CONTINUOUS PAINTED-WOOD BLUSH DESK (Zero Edge Seam)
  // =========================================================
  const deskGroup = new THREE.Group();
  root.add(deskGroup);

  const deskTopShape = makeRoundedRectShape(1.92, 0.80, 0.045);
  const deskTopGeo = trackGeo(
    new THREE.ExtrudeGeometry(deskTopShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 4,
      curveSegments: 24
    })
  );
  deskTopGeo.rotateX(Math.PI / 2);
  normalizeBoxExtrudeUVs(deskTopGeo, 1.92, 0.80);
  const deskTop = addShadowMesh(deskGroup, deskTopGeo, deskWoodMat, { cast: true, receive: true });
  deskTop.position.set(0, 0.754, -0.42); // top surface sits cleanly at y = 0.760, rear edge at z = -0.826

  // Seamless flush under-desk apron overlapping cleanly inside tabletop bottom (no front black seam!)
  const apron = addShadowMesh(
    deskGroup,
    trackGeo(new THREE.BoxGeometry(1.74, 0.084, 0.66)),
    blushApronMat,
    { cast: true, receive: true }
  );
  apron.position.set(0, 0.674, -0.43);

  [-0.56, 0.56].forEach((dx) => {
    const drawerShape = makeRoundedRectShape(0.52, 0.068, 0.008);
    const drawerGeo = trackGeo(
      new THREE.ExtrudeGeometry(drawerShape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelThickness: 0.002,
        bevelSize: 0.002,
        bevelSegments: 2
      })
    );
    normalizeBoxExtrudeUVs(drawerGeo, 0.52, 0.072);
    const drawerFront = addShadowMesh(deskGroup, drawerGeo, deskWoodMat);
    drawerFront.position.set(dx, 0.674, -0.102);

    const pull = addShadowMesh(
      deskGroup,
      trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.115, 14)),
      roseGoldMat
    );
    pull.rotation.z = Math.PI / 2;
    pull.position.set(dx, 0.674, -0.080);
  });

  // 4 Tapered oak legs with brass ferrules, subtle upper collar joint & floor glides (grounded flush at y=0)
  const legPositions: [number, number, number, number][] = [
    [-0.84, -0.73, 0.055, -0.045],
    [0.84, -0.73, 0.055, 0.045],
    [-0.84, -0.11, -0.055, -0.045],
    [0.84, -0.11, -0.055, 0.045]
  ];
  legPositions.forEach(([lx, lz, rx, rz]) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(lx, 0, lz);
    legGroup.rotation.set(rx, 0, rz);
    deskGroup.add(legGroup);

    const legShaft = addShadowMesh(
      legGroup,
      trackGeo(new THREE.CylinderGeometry(0.023, 0.0155, 0.64, 18)),
      warmOakMat
    );
    legShaft.position.y = 0.36;

    const upperCollar = addShadowMesh(
      legGroup,
      trackGeo(new THREE.CylinderGeometry(0.0255, 0.0245, 0.014, 18)),
      roseGoldMat
    );
    upperCollar.position.y = 0.655;

    const ferrule = addShadowMesh(
      legGroup,
      trackGeo(new THREE.CylinderGeometry(0.0165, 0.0135, 0.08, 18)),
      roseGoldMat
    );
    ferrule.position.y = 0.04;

    const floorGlide = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.0136, 0.0138, 0.0025, 16)),
      darkRecessMat
    );
    floorGlide.position.y = 0.0012;
    legGroup.add(floorGlide);
  });

  // Soft wool-felt desk mat proportioned cleanly for full-size Magic Keyboard + Magic Mouse
  const deskMatShape = makeRoundedRectShape(0.84, 0.36, 0.022);
  const deskMatGeo = trackGeo(
    new THREE.ExtrudeGeometry(deskMatShape, {
      depth: 0.003,
      bevelEnabled: true,
      bevelThickness: 0.001,
      bevelSize: 0.002,
      bevelSegments: 2
    })
  );
  deskMatGeo.rotateX(Math.PI / 2);
  normalizeBoxExtrudeUVs(deskMatGeo, 0.84, 0.36);
  const deskMatFeltMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: params.surfaceTextures.woolFeltMap,
      normalMap: params.surfaceTextures.woolFeltNormalMap,
      normalScale: new THREE.Vector2(0.36, 0.36),
      roughnessMap: params.surfaceTextures.woolFeltRoughnessMap,
      roughness: 0.94,
      metalness: 0.0,
      sheen: 0.34,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color('#FFFBF5')
    })
  );
  const deskMatMesh = addShadowMesh(deskGroup, deskMatGeo, deskMatFeltMat, { cast: false, receive: true });
  deskMatMesh.position.set(0.055, 0.764, -0.205);

  // =========================================================
  // 4.5 UNDER-DESK 3-DRAWER STORAGE CABINET (Left Desk Bay)
  //     Light natural birch wood finish, beveled drawers, subtle blush reveal & rose-gold pulls
  // =========================================================
  const cabinetGroup = new THREE.Group();
  cabinetGroup.position.set(-0.55, 0.013, -0.40);
  root.add(cabinetGroup);

  const cabinetBlushAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#E6B9C5',
      roughness: 0.50,
      metalness: 0.03
    })
  );

  // Soft grounding shadow on the plush rug beneath cabinet feet
  addContactShadow(cabinetGroup, 0, 0.0028, 0, 0.24, 0.29, 0.42);

  const cabW = 0.40;
  const cabD = 0.52;
  const cabWallT = 0.018;
  const cabLegH = 0.034;
  const cabInnerH = 0.504;
  const cabCarcassBottomY = cabLegH;
  const cabTopInnerY = cabCarcassBottomY + cabWallT + cabInnerH; // 0.556
  const cabHalfD = cabD * 0.5;

  // 4 Tapered light-wood feet with brushed rose-gold ferrule tips
  const cabLegCoords: [number, number][] = [
    [-cabW * 0.5 + 0.034, -cabHalfD + 0.042],
    [cabW * 0.5 - 0.034, -cabHalfD + 0.042],
    [-cabW * 0.5 + 0.034, cabHalfD - 0.042],
    [cabW * 0.5 - 0.034, cabHalfD - 0.042]
  ];
  cabLegCoords.forEach(([lx, lz]) => {
    const legUpper = addShadowMesh(
      cabinetGroup,
      trackGeo(new THREE.CylinderGeometry(0.015, 0.012, 0.025, 16)),
      lightWoodMat
    );
    legUpper.position.set(lx, 0.022, lz);

    const legFoot = addShadowMesh(
      cabinetGroup,
      trackGeo(new THREE.CylinderGeometry(0.012, 0.0105, 0.010, 16)),
      roseGoldMat
    );
    legFoot.position.set(lx, 0.005, lz);
  });

  // Beveled top slab (local y = 0.556..0.574 -> world y = 0.587, 4.5cm clear below desk apron)
  const cabTopShape = makeRoundedRectShape(cabW, cabD, 0.010);
  const cabTopGeo = trackGeo(
    new THREE.ExtrudeGeometry(cabTopShape, {
      depth: 0.014,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 3,
      curveSegments: 10
    })
  );
  cabTopGeo.rotateX(Math.PI / 2);
  normalizeBoxExtrudeUVs(cabTopGeo, cabW, cabD);
  const cabTop = addShadowMesh(cabinetGroup, cabTopGeo, lightWoodMat);
  cabTop.position.set(0, cabTopInnerY + 0.016, 0);

  // Beveled bottom base deck
  const cabBotGeo = cabTopGeo.clone();
  trackGeo(cabBotGeo);
  const cabBot = addShadowMesh(cabinetGroup, cabBotGeo, lightWoodMat);
  cabBot.position.set(0, cabCarcassBottomY + 0.016, 0);

  // Side panels, back panel, and recessed dark shadow cavity behind drawer gaps
  const sidePanelGeo = trackGeo(new THREE.BoxGeometry(cabWallT, cabInnerH, cabD - 0.006));
  const leftPanel = addShadowMesh(cabinetGroup, sidePanelGeo, lightWoodMat);
  leftPanel.position.set(-cabW * 0.5 + cabWallT * 0.5, cabCarcassBottomY + cabWallT + cabInnerH * 0.5, 0);

  const rightPanel = addShadowMesh(cabinetGroup, sidePanelGeo, lightWoodMat);
  rightPanel.position.set(cabW * 0.5 - cabWallT * 0.5, cabCarcassBottomY + cabWallT + cabInnerH * 0.5, 0);

  const backPanel = addShadowMesh(
    cabinetGroup,
    trackGeo(new THREE.BoxGeometry(cabW - cabWallT * 2, cabInnerH, 0.016)),
    lightWoodMat
  );
  backPanel.position.set(0, cabCarcassBottomY + cabWallT + cabInnerH * 0.5, -cabHalfD + 0.012);

  // Deep interior shadow back panel behind drawers + side runner channels + front frame dividers
  const innerCavityW = cabW - cabWallT * 2; // 0.364
  const recessFace = addShadowMesh(
    cabinetGroup,
    trackGeo(new THREE.BoxGeometry(innerCavityW, cabInnerH, 0.008)),
    darkRecessMat,
    { cast: false, receive: true }
  );
  recessFace.position.set(0, cabCarcassBottomY + cabWallT + cabInnerH * 0.5, -cabHalfD + 0.024);

  // Subtle dusty-blush recessed inner side jambs & horizontal divider rails (flush with front edge)
  [-innerCavityW * 0.5 + 0.002, innerCavityW * 0.5 - 0.002].forEach((rx) => {
    const blushJamb = addShadowMesh(
      cabinetGroup,
      trackGeo(new THREE.BoxGeometry(0.004, cabInnerH, 0.012)),
      cabinetBlushAccentMat,
      { cast: false, receive: true }
    );
    blushJamb.position.set(rx, cabCarcassBottomY + cabWallT + cabInnerH * 0.5, cabHalfD - 0.024);
  });

  const drawerFeltLinerMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#E5BCC7',
      normalMap: params.surfaceTextures.woolFeltNormalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: 0.94,
      metalness: 0.0,
      sheen: 0.32,
      sheenColor: new THREE.Color('#FFF6F8')
    })
  );

  // 3 Graduated Functional Sliding Drawers (top utility, mid notebook, deep bottom file drawer)
  const drawerHeights = [0.130, 0.156, 0.202]; // top-to-bottom heights (sum = 0.488 + 4 * 0.004 gaps = 0.504)
  const drawerGap = 0.004;
  const drawerW = innerCavityW - 0.008; // 0.356 (4mm side shadow gaps)
  const boxW = drawerW - 0.022;
  const boxD = cabD - 0.072; // 0.448 physical drawer depth inside 0.52m cabinet
  const boxWallT = 0.010;
  const boxCenterZ = cabHalfD - 0.018 - boxD * 0.5;
  let cursorTopY = cabTopInnerY - drawerGap;
  const drawers: InteractiveDrawerHandle[] = [];

  drawerHeights.forEach((dh, idx) => {
    const centerY = cursorTopY - dh * 0.5;
    const boxH = dh - 0.022;
    const boxBottomY = centerY - dh * 0.5 + 0.006;

    // Subtle dusty-blush recessed divider rail behind the gap above each drawer
    if (idx > 0) {
      const dividerRail = addShadowMesh(
        cabinetGroup,
        trackGeo(new THREE.BoxGeometry(innerCavityW - 0.004, 0.004, 0.010)),
        cabinetBlushAccentMat,
        { cast: false, receive: true }
      );
      dividerRail.position.set(0, cursorTopY + drawerGap * 0.5, cabHalfD - 0.024);
    }

    // Fixed cabinet-side brushed steel runner channels along left & right interior walls
    [-innerCavityW * 0.5 + 0.005, innerCavityW * 0.5 - 0.005].forEach((rx) => {
      const cabRail = addShadowMesh(
        cabinetGroup,
        trackGeo(new THREE.BoxGeometry(0.005, 0.014, boxD + 0.01)),
        champagneMat,
        { cast: false, receive: true }
      );
      cabRail.position.set(rx, centerY - 0.012, boxCenterZ);
    });

    const drawerGroup = new THREE.Group();
    cabinetGroup.add(drawerGroup);
    const hitMeshes: THREE.Object3D[] = [];

    // Beveled light natural wood drawer front
    const frontShape = makeRoundedRectShape(drawerW - 0.004, dh - 0.004, 0.005);
    const frontGeo = trackGeo(
      new THREE.ExtrudeGeometry(frontShape, {
        depth: 0.014,
        bevelEnabled: true,
        bevelThickness: 0.0022,
        bevelSize: 0.0022,
        bevelSegments: 3,
        curveSegments: 8
      })
    );
    normalizeBoxExtrudeUVs(frontGeo, drawerW, 0.22);
    const drawerFront = addShadowMesh(drawerGroup, frontGeo, lightWoodMat);
    drawerFront.position.set(0, centerY, cabHalfD - 0.018);
    hitMeshes.push(drawerFront);

    // Elegant brushed rose-gold bar pull with subtle dusty-blush inlay accent
    const pullZ = cabHalfD + 0.008;
    [-0.036, 0.036].forEach((px) => {
      const post = addShadowMesh(
        drawerGroup,
        trackGeo(new THREE.CylinderGeometry(0.0032, 0.0032, 0.012, 12)),
        roseGoldMat
      );
      post.rotation.x = Math.PI / 2;
      post.position.set(px, centerY, cabHalfD + 0.003);
      hitMeshes.push(post);
    });

    const pullShape = makeRoundedRectShape(0.104, 0.0085, 0.004);
    const pullGeo = trackGeo(
      new THREE.ExtrudeGeometry(pullShape, {
        depth: 0.0055,
        bevelEnabled: true,
        bevelThickness: 0.0012,
        bevelSize: 0.0012,
        bevelSegments: 2,
        curveSegments: 6
      })
    );
    const pullBar = addShadowMesh(drawerGroup, pullGeo, roseGoldMat);
    pullBar.position.set(0, centerY, pullZ);
    hitMeshes.push(pullBar);

    const inlay = addShadowMesh(
      drawerGroup,
      trackGeo(new THREE.BoxGeometry(0.084, 0.0038, 0.002)),
      cabinetBlushAccentMat,
      { cast: false, receive: true }
    );
    inlay.position.set(0, centerY, pullZ + 0.0062);
    hitMeshes.push(inlay);

    // Physical birch-plywood drawer box (sides, rear wall, bottom deck & dusty-blush felt liner)
    const boxLeft = addShadowMesh(
      drawerGroup,
      trackGeo(new THREE.BoxGeometry(boxWallT, boxH, boxD)),
      lightWoodMat
    );
    boxLeft.position.set(-boxW * 0.5 + boxWallT * 0.5, boxBottomY + boxH * 0.5, boxCenterZ);

    const boxRight = addShadowMesh(
      drawerGroup,
      trackGeo(new THREE.BoxGeometry(boxWallT, boxH, boxD)),
      lightWoodMat
    );
    boxRight.position.set(boxW * 0.5 - boxWallT * 0.5, boxBottomY + boxH * 0.5, boxCenterZ);

    const boxBack = addShadowMesh(
      drawerGroup,
      trackGeo(new THREE.BoxGeometry(boxW - boxWallT * 2, boxH, boxWallT)),
      lightWoodMat
    );
    boxBack.position.set(0, boxBottomY + boxH * 0.5, boxCenterZ - boxD * 0.5 + boxWallT * 0.5);

    const boxBottom = addShadowMesh(
      drawerGroup,
      trackGeo(new THREE.BoxGeometry(boxW - boxWallT * 2, 0.008, boxD - boxWallT)),
      lightWoodMat
    );
    boxBottom.position.set(0, boxBottomY + 0.004, boxCenterZ + boxWallT * 0.5);

    const feltLiner = addShadowMesh(
      drawerGroup,
      trackGeo(new THREE.BoxGeometry(boxW - boxWallT * 2 - 0.002, 0.0022, boxD - boxWallT - 0.004)),
      drawerFeltLinerMat,
      { cast: false, receive: true }
    );
    feltLiner.position.set(0, boxBottomY + 0.0091, boxCenterZ + boxWallT * 0.5);
    hitMeshes.push(boxLeft, boxRight, boxBottom, feltLiner);

    // Drawer-side metallic slide rails
    [-boxW * 0.5 - 0.0025, boxW * 0.5 + 0.0025].forEach((sx) => {
      const slideRail = addShadowMesh(
        drawerGroup,
        trackGeo(new THREE.BoxGeometry(0.004, 0.011, boxD - 0.01)),
        roseGoldMat,
        { cast: false, receive: true }
      );
      slideRail.position.set(sx, centerY - 0.012, boxCenterZ);
    });

    // Curated physical contents inside each drawer (safely recessed below drawer top edge)
    const interiorY = boxBottomY + 0.0102;
    const frontItemZ = boxCenterZ + boxD * 0.20;
    const midItemZ = boxCenterZ + boxD * 0.02;

    if (idx === 0) {
      // Top Utility Drawer: Sticky note pads, organizer tray & extra studio pens
      const tray = addShadowMesh(
        drawerGroup,
        trackGeo(new THREE.BoxGeometry(0.145, 0.016, 0.165)),
        creamNotebookMat
      );
      tray.position.set(-0.075, interiorY + 0.008, frontItemZ - 0.02);

      const blushPad = addShadowMesh(
        drawerGroup,
        trackGeo(new THREE.BoxGeometry(0.076, 0.012, 0.076)),
        cabinetBlushAccentMat
      );
      blushPad.position.set(0.072, interiorY + 0.006, frontItemZ + 0.018);

      const ivoryPad = addShadowMesh(
        drawerGroup,
        trackGeo(new THREE.BoxGeometry(0.076, 0.012, 0.076)),
        creamNotebookMat
      );
      ivoryPad.position.set(0.068, interiorY + 0.006, frontItemZ - 0.074);

      [-0.105, -0.082, -0.056].forEach((px, pi) => {
        const sparePen = addShadowMesh(
          drawerGroup,
          trackGeo(new THREE.CylinderGeometry(0.0042, 0.0042, 0.135, 10)),
          pi === 0 ? roseGoldMat : pi === 1 ? clothSageMat : clothRoseMat
        );
        sparePen.rotation.x = Math.PI / 2;
        sparePen.rotation.z = (pi - 1) * 0.06;
        sparePen.position.set(px, interiorY + 0.021, frontItemZ - 0.02);
      });
    } else if (idx === 1) {
      // Middle Notebook Drawer: Two bound studio journals with page edges & bookmark ribbon
      const journal1 = addShadowMesh(
        drawerGroup,
        trackGeo(new THREE.BoxGeometry(0.148, 0.022, 0.205)),
        clothBlushMat
      );
      journal1.position.set(-0.078, interiorY + 0.011, midItemZ + 0.025);
      journal1.rotation.y = 0.04;

      const journal1Pages = addShadowMesh(
        drawerGroup,
        trackGeo(new THREE.BoxGeometry(0.140, 0.017, 0.198)),
        shelfPagesMat
      );
      journal1Pages.position.set(-0.076, interiorY + 0.011, midItemZ + 0.025);
      journal1Pages.rotation.y = 0.04;

      const journal2 = addShadowMesh(
        drawerGroup,
        trackGeo(new THREE.BoxGeometry(0.140, 0.018, 0.195)),
        creamNotebookMat
      );
      journal2.position.set(0.080, interiorY + 0.009, midItemZ + 0.032);
      journal2.rotation.y = -0.05;
    } else {
      // Bottom File Drawer: Standing pastel & ivory hanging file folders with staggered tabs
      const folderMats = [cabinetBlushAccentMat, creamNotebookMat, clothSageMat, clothRoseMat];
      folderMats.forEach((fMat, fi) => {
        const fz = boxCenterZ + 0.12 - fi * 0.068;
        const folder = addShadowMesh(
          drawerGroup,
          trackGeo(new THREE.BoxGeometry(boxW - 0.038, 0.125, 0.008)),
          fMat
        );
        folder.position.set(0, interiorY + 0.0625, fz);

        const tab = addShadowMesh(
          drawerGroup,
          trackGeo(new THREE.BoxGeometry(0.056, 0.014, 0.007)),
          fMat
        );
        tab.position.set(-0.088 + fi * 0.058, interiorY + 0.130, fz);
      });
    }

    drawers.push({
      index: idx,
      label: DRAWER_SPEC.labels[idx],
      group: drawerGroup,
      hitMeshes,
      setOpenMix: (mix: number) => {
        const clamped = THREE.MathUtils.clamp(mix, 0, 1);
        drawerGroup.position.z = clamped * DRAWER_SPEC.maxSlide;
      }
    });

    cursorTopY -= dh + drawerGap;
  });

  // =========================================================
  // 5. ERGONOMIC PINK-AND-WHITE CIRCULAR-SEAT OFFICE CHAIR
  //    (Rounded blush backrest w/ clean white rear cover, plush circular seat,
  //     white curved frame, symmetrical pink-padded armrests, white gas lift & 5-star casters)
  // =========================================================
  const chairGroup = new THREE.Group();
  chairGroup.position.set(CHAIR_SPEC.positionX, CHAIR_SPEC.positionY, CHAIR_SPEC.positionZ);
  chairGroup.rotation.y = CHAIR_SPEC.rotationY;
  root.add(chairGroup);

  const chairFabricMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: params.boucle.map,
      normalMap: params.boucle.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: params.boucle.roughnessMap,
      roughness: 0.88,
      metalness: 0.0,
      sheen: 0.64,
      sheenRoughness: 0.60,
      sheenColor: new THREE.Color('#FFF0F5')
    })
  );
  const chairPipingMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#E7B0C4',
      normalMap: params.boucle.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.74,
      metalness: 0.0,
      sheen: 0.38,
      sheenColor: new THREE.Color('#FFF3F7')
    })
  );
  const chairWhiteFrameMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FAF7F6',
      roughness: 0.24,
      metalness: 0.04,
      clearcoat: 0.28,
      clearcoatRoughness: 0.18
    })
  );
  const chairMetalAccentMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#DAD3D1',
      normalMap: params.surfaceTextures.brushedMetalNormalMap,
      normalScale: new THREE.Vector2(0.12, 0.12),
      roughness: 0.26,
      metalness: 0.74,
      anisotropy: 0.42
    })
  );
  const casterTireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#DDD5D4',
      roughness: 0.72,
      metalness: 0.04
    })
  );

  // Soft contact shadow sitting cleanly 2mm above rug surface (chairGroup.y = 0.014)
  addContactShadow(chairGroup, 0, 0.002, 0, 0.36, 0.36, 0.52);

  // White five-star swivel base with arched tapered legs & 5 dual-wheel hooded casters
  const baseHubPts = [
    new THREE.Vector2(0, CHAIR_SPEC.hubBottomY),
    new THREE.Vector2(0.046, CHAIR_SPEC.hubBottomY),
    new THREE.Vector2(0.058, 0.092),
    new THREE.Vector2(0.054, 0.118),
    new THREE.Vector2(0.040, CHAIR_SPEC.hubTopY),
    new THREE.Vector2(0, CHAIR_SPEC.hubTopY)
  ];
  addShadowMesh(chairGroup, trackGeo(new THREE.LatheGeometry(baseHubPts, 32)), chairWhiteFrameMat);

  // Sculpted arched white leg with rounded tip nose over caster socket
  const legSideShape = new THREE.Shape();
  legSideShape.moveTo(0.038, 0.118);
  legSideShape.quadraticCurveTo(0.145, 0.106, CHAIR_SPEC.baseRadius - 0.010, 0.076);
  legSideShape.quadraticCurveTo(CHAIR_SPEC.baseRadius + 0.012, 0.075, CHAIR_SPEC.baseRadius + 0.012, 0.065);
  legSideShape.quadraticCurveTo(CHAIR_SPEC.baseRadius + 0.012, 0.055, CHAIR_SPEC.baseRadius - 0.016, 0.057);
  legSideShape.quadraticCurveTo(0.145, 0.080, 0.038, 0.082);
  legSideShape.closePath();

  const legGeo = trackGeo(
    new THREE.ExtrudeGeometry(legSideShape, {
      depth: 0.025,
      bevelEnabled: true,
      bevelThickness: 0.0035,
      bevelSize: 0.0028,
      bevelSegments: 3,
      curveSegments: 16
    })
  );
  legGeo.translate(0, 0, -0.0125);
  legGeo.rotateY(-Math.PI / 2);

  const casterSocketGeo = trackGeo(new THREE.CylinderGeometry(0.0175, 0.0195, 0.024, 20));
  const casterStemGeo = trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.026, 12));
  const casterHoodGeo = trackGeo(
    createCasterHoodGeometry(CHAIR_SPEC.wheelRadius, CHAIR_SPEC.wheelPairOffset * 2 + CHAIR_SPEC.wheelWidth + 0.006)
  );
  const casterAxleGeo = trackGeo(
    new THREE.CylinderGeometry(0.0042, 0.0042, CHAIR_SPEC.wheelPairOffset * 2 + CHAIR_SPEC.wheelWidth + 0.004, 10)
  );
  casterAxleGeo.rotateZ(Math.PI / 2);

  // Inner molded white wheel disc + outer soft matte tire tread (crisp separation & floor contact)
  const wheelDiscProfile = [
    new THREE.Vector2(0.004, -CHAIR_SPEC.wheelWidth * 0.5),
    new THREE.Vector2(CHAIR_SPEC.wheelRadius * 0.78, -CHAIR_SPEC.wheelWidth * 0.5),
    new THREE.Vector2(CHAIR_SPEC.wheelRadius * 0.84, -CHAIR_SPEC.wheelWidth * 0.34),
    new THREE.Vector2(CHAIR_SPEC.wheelRadius * 0.84, CHAIR_SPEC.wheelWidth * 0.34),
    new THREE.Vector2(CHAIR_SPEC.wheelRadius * 0.78, CHAIR_SPEC.wheelWidth * 0.5),
    new THREE.Vector2(0.004, CHAIR_SPEC.wheelWidth * 0.5)
  ];
  const casterWheelDiscGeo = trackGeo(new THREE.LatheGeometry(wheelDiscProfile, 24));
  casterWheelDiscGeo.rotateZ(Math.PI / 2);

  const tireProfile = [
    new THREE.Vector2(CHAIR_SPEC.wheelRadius * 0.82, -CHAIR_SPEC.wheelWidth * 0.44),
    new THREE.Vector2(CHAIR_SPEC.wheelRadius, -CHAIR_SPEC.wheelWidth * 0.36),
    new THREE.Vector2(CHAIR_SPEC.wheelRadius, CHAIR_SPEC.wheelWidth * 0.36),
    new THREE.Vector2(CHAIR_SPEC.wheelRadius * 0.82, CHAIR_SPEC.wheelWidth * 0.44),
    new THREE.Vector2(CHAIR_SPEC.wheelRadius * 0.82, -CHAIR_SPEC.wheelWidth * 0.44)
  ];
  const casterTireGeo = trackGeo(new THREE.LatheGeometry(tireProfile, 24));
  casterTireGeo.rotateZ(Math.PI / 2);

  const casterCapGeo = trackGeo(new THREE.CylinderGeometry(0.0095, 0.0095, 0.0025, 16));
  casterCapGeo.rotateZ(Math.PI / 2);

  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + 0.16;
    const arm = new THREE.Group();
    arm.rotation.y = angle;
    chairGroup.add(arm);

    addShadowMesh(arm, legGeo, chairWhiteFrameMat);

    const boss = addShadowMesh(arm, casterSocketGeo, chairWhiteFrameMat);
    boss.position.set(0, 0.065, CHAIR_SPEC.baseRadius);

    const swivelGroup = new THREE.Group();
    swivelGroup.position.set(0, 0, CHAIR_SPEC.baseRadius);
    swivelGroup.rotation.y = i % 2 === 0 ? 0.32 : -0.42;
    arm.add(swivelGroup);

    const stem = addShadowMesh(swivelGroup, casterStemGeo, chairMetalAccentMat);
    stem.position.set(0, CHAIR_SPEC.wheelRadius * 2 - 0.002, 0);

    const hood = addShadowMesh(swivelGroup, casterHoodGeo, chairWhiteFrameMat);
    hood.position.set(0, CHAIR_SPEC.wheelRadius, 0);

    const axle = addShadowMesh(swivelGroup, casterAxleGeo, chairMetalAccentMat);
    axle.position.set(0, CHAIR_SPEC.wheelRadius, 0);

    [-CHAIR_SPEC.wheelPairOffset, CHAIR_SPEC.wheelPairOffset].forEach((wx) => {
      const disc = addShadowMesh(swivelGroup, casterWheelDiscGeo, chairWhiteFrameMat);
      disc.position.set(wx, CHAIR_SPEC.wheelRadius, 0);

      const tire = addShadowMesh(swivelGroup, casterTireGeo, casterTireMat);
      tire.position.set(wx, CHAIR_SPEC.wheelRadius, 0);

      const cap = new THREE.Mesh(casterCapGeo, chairMetalAccentMat);
      cap.position.set(wx + Math.sign(wx) * (CHAIR_SPEC.wheelWidth * 0.46), CHAIR_SPEC.wheelRadius, 0);
      swivelGroup.add(cap);
    });
  }

  // White central height-adjustment pneumatic gas lift (clean white shroud + collar + piston)
  const gasLiftOuter = addShadowMesh(
    chairGroup,
    trackGeo(
      new THREE.CylinderGeometry(
        CHAIR_SPEC.gasLiftOuterRadius - 0.002,
        CHAIR_SPEC.gasLiftOuterRadius + 0.0025,
        0.180,
        28
      )
    ),
    chairWhiteFrameMat
  );
  gasLiftOuter.position.set(0, 0.205, 0);

  const gasLiftCollar = addShadowMesh(
    chairGroup,
    trackGeo(new THREE.CylinderGeometry(0.023, 0.027, 0.016, 26)),
    chairWhiteFrameMat
  );
  gasLiftCollar.position.set(0, 0.298, 0);

  const gasLiftDustSeal = addShadowMesh(
    chairGroup,
    trackGeo(new THREE.CylinderGeometry(0.021, 0.021, 0.005, 24)),
    chairMetalAccentMat
  );
  gasLiftDustSeal.position.set(0, 0.307, 0);

  const gasLiftInner = addShadowMesh(
    chairGroup,
    trackGeo(
      new THREE.CylinderGeometry(
        CHAIR_SPEC.gasLiftInnerRadius,
        CHAIR_SPEC.gasLiftInnerRadius,
        0.105,
        24
      )
    ),
    chairWhiteFrameMat
  );
  gasLiftInner.position.set(0, 0.358, 0);

  // Smooth sculpted white under-seat shroud hiding mechanism hardware cleanly
  const mechShroudShape = makeRoundedRectShape(0.155, 0.175, 0.058);
  const mechShroudGeo = trackGeo(
    new THREE.ExtrudeGeometry(mechShroudShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 4,
      curveSegments: 16
    })
  );
  mechShroudGeo.rotateX(Math.PI / 2);
  const mechHousing = addShadowMesh(chairGroup, mechShroudGeo, chairWhiteFrameMat);
  mechHousing.position.set(0, CHAIR_SPEC.underSeatMechY + 0.014, 0.008);

  const liftSocketCollar = addShadowMesh(
    chairGroup,
    trackGeo(new THREE.CylinderGeometry(0.032, 0.026, 0.018, 24)),
    chairWhiteFrameMat
  );
  liftSocketCollar.position.set(0, CHAIR_SPEC.underSeatMechY - 0.014, 0);

  const chairTensionKnob = addShadowMesh(
    chairGroup,
    trackGeo(new THREE.CylinderGeometry(0.014, 0.017, 0.034, 18)),
    chairWhiteFrameMat
  );
  chairTensionKnob.position.set(0, CHAIR_SPEC.underSeatMechY - 0.022, -0.048);

  const leverStem = addShadowMesh(
    chairGroup,
    trackGeo(new THREE.CylinderGeometry(0.004, 0.004, 0.135, 12)),
    chairWhiteFrameMat
  );
  leverStem.rotation.z = Math.PI / 2;
  leverStem.position.set(0.112, CHAIR_SPEC.underSeatMechY - 0.002, -0.015);

  const leverPaddleShape = makeRoundedRectShape(0.054, 0.026, 0.009);
  const leverPaddleGeo = trackGeo(
    new THREE.ExtrudeGeometry(leverPaddleShape, {
      depth: 0.007,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 3
    })
  );
  leverPaddleGeo.rotateX(Math.PI / 2);
  const leverPaddle = addShadowMesh(chairGroup, leverPaddleGeo, chairWhiteFrameMat);
  leverPaddle.position.set(0.184, CHAIR_SPEC.underSeatMechY + 0.001, -0.015);

  // Thick, plush, circular cushioned blush-pink seat + white under-seat shell + crisp stitched welts
  const { cushionGeo: seatCushionGeo, underPanGeo: seatPanGeo } = createCircularSeatGeometries(
    CHAIR_SPEC.seatRadius,
    CHAIR_SPEC.seatThickness
  );
  safeComputeTangents(seatCushionGeo);
  const seatPanMesh = addShadowMesh(chairGroup, trackGeo(seatPanGeo), chairWhiteFrameMat);
  seatPanMesh.position.set(0, CHAIR_SPEC.seatCenterY, 0);

  const seatCushionMesh = addShadowMesh(chairGroup, trackGeo(seatCushionGeo), chairFabricMat);
  seatCushionMesh.position.set(0, CHAIR_SPEC.seatCenterY, 0);

  const seatUpperWelt = addShadowMesh(
    chairGroup,
    trackGeo(new THREE.TorusGeometry(CHAIR_SPEC.seatRadius * 0.855, 0.0028, 10, 56)),
    chairPipingMat
  );
  seatUpperWelt.rotation.x = Math.PI / 2;
  seatUpperWelt.position.set(0, CHAIR_SPEC.seatCenterY + CHAIR_SPEC.seatThickness * 0.38, 0);

  const seatLowerWelt = addShadowMesh(
    chairGroup,
    trackGeo(new THREE.TorusGeometry(CHAIR_SPEC.seatRadius * 0.962, 0.0030, 10, 56)),
    chairPipingMat
  );
  seatLowerWelt.rotation.x = Math.PI / 2;
  seatLowerWelt.position.set(0, CHAIR_SPEC.seatCenterY - CHAIR_SPEC.seatThickness * 0.145, 0);

  // Backrest coordinates & tilt (positive X rotation gives natural 5-degree recline)
  const backCenterY = CHAIR_SPEC.backrestBottomY + CHAIR_SPEC.backrestHeight * 0.5;
  const backCenterZ = CHAIR_SPEC.backrestCenterZ;
  const tilt = CHAIR_SPEC.backrestTiltRad;
  const toChairSpace = (ly: number, lz: number): [number, number] => [
    backCenterY + ly * Math.cos(tilt) - lz * Math.sin(tilt),
    backCenterZ + ly * Math.sin(tilt) + lz * Math.cos(tilt)
  ];
  const [spineJoinY, spineJoinZ] = toChairSpace(-0.070, 0.036);
  const [spineEndY, spineEndZ] = toChairSpace(-0.005, 0.028);

  // Continuous white structural L-spine sweeping cleanly from under-seat housing right into
  // the sculpted white rear cover (zero gap, zero visible bracket hardware)
  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, CHAIR_SPEC.underSeatMechY + 0.002, 0.035),
    new THREE.Vector3(0, CHAIR_SPEC.underSeatMechY + 0.004, 0.155),
    new THREE.Vector3(0, 0.448, 0.228),
    new THREE.Vector3(0, 0.548, 0.240),
    new THREE.Vector3(0, spineJoinY, spineJoinZ),
    new THREE.Vector3(0, spineEndY, spineEndZ)
  ]);
  const spineGeo = trackGeo(createSweptRoundedBarGeometry(spineCurve, 0.026, 0.0135, 0.006, 36));
  addShadowMesh(chairGroup, spineGeo, chairWhiteFrameMat);

  // Rounded blush-pink ergonomic backrest + perimeter piping welt + smooth white rear structural cover
  const {
    cushionGeo: backrestCushionGeo,
    weltGeo: backrestWeltGeo,
    rearCoverGeo: backrestRearCoverGeo
  } = createErgonomicBackrestGeometries(
    CHAIR_SPEC.backrestWidth,
    CHAIR_SPEC.backrestHeight,
    CHAIR_SPEC.backrestThickness
  );
  safeComputeTangents(backrestCushionGeo);
  const backrestGroup = new THREE.Group();
  backrestGroup.position.set(0, backCenterY, backCenterZ);
  backrestGroup.rotation.x = tilt;
  chairGroup.add(backrestGroup);

  addShadowMesh(backrestGroup, trackGeo(backrestCushionGeo), chairFabricMat);
  addShadowMesh(backrestGroup, trackGeo(backrestWeltGeo), chairPipingMat);
  addShadowMesh(backrestGroup, trackGeo(backrestRearCoverGeo), chairWhiteFrameMat);

  // Symmetrical white armrests with clean circular pivot joints & plush pink padded tops
  const jointHubProfile = [
    new THREE.Vector2(0, -0.014),
    new THREE.Vector2(0.025, -0.014),
    new THREE.Vector2(0.029, -0.009),
    new THREE.Vector2(0.029, 0.009),
    new THREE.Vector2(0.025, 0.014),
    new THREE.Vector2(0, 0.014)
  ];
  const jointOuterGeo = trackGeo(new THREE.LatheGeometry(jointHubProfile, 28));
  jointOuterGeo.rotateZ(Math.PI / 2);

  const jointRingGeo = trackGeo(new THREE.CylinderGeometry(0.019, 0.019, 0.030, 26));
  jointRingGeo.rotateZ(Math.PI / 2);
  const jointCapGeo = trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.032, 22));
  jointCapGeo.rotateZ(Math.PI / 2);

  const { padGeo: armPadGeo, padWeltGeo: armPadWeltGeo, cradleGeo: armCradleGeo } =
    createArmrestPadGeometries(CHAIR_SPEC.armPadWidth, CHAIR_SPEC.armPadLength, CHAIR_SPEC.armPadThickness);
  safeComputeTangents(armPadGeo);
  trackGeo(armPadGeo);
  trackGeo(armPadWeltGeo);
  trackGeo(armCradleGeo);

  [-1, 1].forEach((side) => {
    const sx = side * CHAIR_SPEC.armSideX;

    // White under-seat mounting arm flowing cleanly to circular side joint
    const strutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.095, CHAIR_SPEC.underSeatMechY + 0.004, CHAIR_SPEC.armJointZ),
      new THREE.Vector3(side * 0.198, CHAIR_SPEC.underSeatMechY + 0.016, CHAIR_SPEC.armJointZ),
      new THREE.Vector3(sx - side * 0.006, CHAIR_SPEC.armJointY, CHAIR_SPEC.armJointZ)
    ]);
    addShadowMesh(
      chairGroup,
      trackGeo(createSweptRoundedBarGeometry(strutCurve, 0.0145, 0.0105, 0.0045, 16)),
      chairWhiteFrameMat
    );

    // Clean circular white pivot drum with satin bezel ring
    const jOuter = addShadowMesh(chairGroup, jointOuterGeo, chairWhiteFrameMat);
    jOuter.position.set(sx, CHAIR_SPEC.armJointY, CHAIR_SPEC.armJointZ);

    const jRing = addShadowMesh(chairGroup, jointRingGeo, chairMetalAccentMat);
    jRing.position.set(sx, CHAIR_SPEC.armJointY, CHAIR_SPEC.armJointZ);

    const jCap = addShadowMesh(chairGroup, jointCapGeo, chairWhiteFrameMat);
    jCap.position.set(sx, CHAIR_SPEC.armJointY, CHAIR_SPEC.armJointZ);

    // Curved white support stem sweeping up cleanly into white cradle under pink pad
    const armStemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, CHAIR_SPEC.armJointY, CHAIR_SPEC.armJointZ),
      new THREE.Vector3(sx, CHAIR_SPEC.armJointY + 0.074, CHAIR_SPEC.armJointZ + 0.028),
      new THREE.Vector3(sx, CHAIR_SPEC.armTopY - 0.036, CHAIR_SPEC.armJointZ + 0.012),
      new THREE.Vector3(sx, CHAIR_SPEC.armTopY - 0.012, -0.020)
    ]);
    addShadowMesh(
      chairGroup,
      trackGeo(createSweptRoundedBarGeometry(armStemCurve, 0.0135, 0.0105, 0.0045, 22)),
      chairWhiteFrameMat
    );

    // Contoured white armrest cradle + plush blush-pink upholstered pad + piping seam
    const cradle = addShadowMesh(chairGroup, armCradleGeo, chairWhiteFrameMat);
    cradle.position.set(sx, CHAIR_SPEC.armTopY - 0.006, -0.020);

    const pad = addShadowMesh(chairGroup, armPadGeo, chairFabricMat);
    pad.position.set(sx, CHAIR_SPEC.armTopY + 0.004, -0.020);

    const padWelt = addShadowMesh(chairGroup, armPadWeltGeo, chairPipingMat);
    padWelt.position.set(sx, CHAIR_SPEC.armTopY + 0.004, -0.020);
  });

  // =========================================================
  // 6. BLUSH-PINK 24" iMAC-INSPIRED ALL-IN-ONE DESKTOP
  //    (Slim profile, curved anodized back, clean bezels & chin, zero branding)
  // =========================================================
  const computerGroup = new THREE.Group();
  computerGroup.position.set(MONITOR_SPEC.deskX, MONITOR_SPEC.deskY, MONITOR_SPEC.deskZ);
  root.add(computerGroup);

  const monitorStandAlumMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#E8BFC8',
      normalMap: params.surfaceTextures.brushedMetalNormalMap,
      normalScale: new THREE.Vector2(0.08, 0.08),
      roughnessMap: params.surfaceTextures.brushedMetalRoughnessMap,
      roughness: 0.24,
      metalness: 0.64,
      anisotropy: 0.42,
      clearcoat: 0.18,
      clearcoatRoughness: 0.20
    })
  );
  const monitorRearAlumMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#D69FAD',
      normalMap: params.surfaceTextures.brushedMetalNormalMap,
      normalScale: new THREE.Vector2(0.06, 0.06),
      roughness: 0.20,
      metalness: 0.70,
      anisotropy: 0.36,
      clearcoat: 0.32,
      clearcoatRoughness: 0.16
    })
  );
  const monitorBezelGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#F5EDE4',
      roughness: 0.10,
      metalness: 0.02,
      clearcoat: 0.72,
      clearcoatRoughness: 0.08
    })
  );
  const monitorChinSeamMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#C98F9F',
      roughness: 0.24,
      metalness: 0.48
    })
  );

  addContactShadow(computerGroup, 0, 0.002, -0.036, 0.145, 0.105, 0.52);

  // Ultra-thin stamped metallic desk foot with chamfered edge & hidden micro silicone pad
  const footPadShape = makeRoundedRectShape(
    MONITOR_SPEC.standFootWidth - 0.008,
    MONITOR_SPEC.standFootDepth - 0.008,
    0.014
  );
  const footPadGeo = trackGeo(new THREE.ExtrudeGeometry(footPadShape, { depth: 0.001, bevelEnabled: false }));
  footPadGeo.rotateX(Math.PI / 2);
  const footPad = new THREE.Mesh(footPadGeo, darkRecessMat);
  footPad.position.set(0, 0.001, -0.036);
  computerGroup.add(footPad);

  const standFootShape = makeRoundedRectShape(
    MONITOR_SPEC.standFootWidth,
    MONITOR_SPEC.standFootDepth,
    0.016
  );
  const standFootGeo = trackGeo(
    new THREE.ExtrudeGeometry(standFootShape, {
      depth: MONITOR_SPEC.standFootThickness - 0.0016,
      bevelEnabled: true,
      bevelThickness: 0.0008,
      bevelSize: 0.0014,
      bevelSegments: 3
    })
  );
  standFootGeo.rotateX(Math.PI / 2);
  const standFoot = addShadowMesh(computerGroup, standFootGeo, monitorStandAlumMat);
  standFoot.position.set(0, MONITOR_SPEC.standFootThickness + 0.0002, -0.036);

  // Smooth curved L-bend gusset joining the flat desk foot tangentially to the tilted aluminum neck
  const bendProfile = new THREE.Shape();
  bendProfile.moveTo(-0.026, 0.0012);
  bendProfile.lineTo(-0.072, 0.0012);
  bendProfile.quadraticCurveTo(-0.095, 0.0012, -0.090, 0.028);
  bendProfile.lineTo(-0.083, 0.0295);
  bendProfile.quadraticCurveTo(-0.086, 0.0062, -0.068, 0.0052);
  bendProfile.lineTo(-0.026, 0.0050);
  bendProfile.closePath();

  const bendGeo = trackGeo(
    new THREE.ExtrudeGeometry(bendProfile, {
      depth: MONITOR_SPEC.standNeckWidthBase - 0.004,
      bevelEnabled: true,
      bevelThickness: 0.0018,
      bevelSize: 0.001,
      bevelSegments: 3,
      curveSegments: 16
    })
  );
  // Rotate profile from XY into ZY plane (extruded symmetrically across X)
  bendGeo.translate(0, 0, -(MONITOR_SPEC.standNeckWidthBase - 0.004) * 0.5);
  bendGeo.rotateY(-Math.PI / 2);
  addShadowMesh(computerGroup, bendGeo, monitorStandAlumMat);

  // Sleek tapered aluminum neck with clean beveled oval cable pass-through hole
  const neckShape = new THREE.Shape();
  const nb = MONITOR_SPEC.standNeckWidthBase * 0.5;
  const nt = MONITOR_SPEC.standNeckWidthTop * 0.5;
  const neckLen = 0.294;
  neckShape.moveTo(-nb, 0);
  neckShape.lineTo(nb, 0);
  neckShape.lineTo(nt, neckLen);
  neckShape.lineTo(-nt, neckLen);
  neckShape.closePath();

  const cableHole = new THREE.Path();
  cableHole.absellipse(0, 0.092, 0.0115, 0.024, 0, Math.PI * 2, true, 0);
  neckShape.holes.push(cableHole);

  const neckGeo = trackGeo(
    new THREE.ExtrudeGeometry(neckShape, {
      depth: MONITOR_SPEC.standNeckThickness,
      bevelEnabled: true,
      bevelThickness: 0.0016,
      bevelSize: 0.0016,
      bevelSegments: 3,
      curveSegments: 20
    })
  );
  neckGeo.translate(0, 0, -MONITOR_SPEC.standNeckThickness * 0.5);
  const standNeck = addShadowMesh(computerGroup, neckGeo, monitorStandAlumMat);
  standNeck.position.set(0, 0.025, -0.086);
  standNeck.rotation.x = 0.215;

  // Concealed machined rose-gold & aluminum tilt hinge knuckle joining top of neck to rear shell
  const hingeY = MONITOR_SPEC.headOffsetY + MONITOR_SPEC.hingeLocalY;
  const hingeTongue = addShadowMesh(
    computerGroup,
    trackGeo(new THREE.BoxGeometry(0.068, 0.012, 0.022)),
    monitorStandAlumMat
  );
  hingeTongue.position.set(0, hingeY, -0.020);
  hingeTongue.rotation.x = -0.045;

  const hingePin = addShadowMesh(
    computerGroup,
    trackGeo(new THREE.CylinderGeometry(0.0085, 0.0085, 0.074, 20)),
    roseGoldMat
  );
  hingePin.rotation.z = Math.PI / 2;
  hingePin.position.set(0, hingeY, -0.023);

  const monitorHead = new THREE.Group();
  monitorHead.position.set(0, MONITOR_SPEC.headOffsetY, 0);
  monitorHead.rotation.x = MONITOR_SPEC.headTiltX;
  computerGroup.add(monitorHead);

  // Slim CNC-chamfered metallic perimeter rail + smooth curved polished rear unibody
  const { perimeterGeo, rearShellGeo } = createSculptedMonitorBodyGeometries(
    MONITOR_SPEC.bodyWidth,
    MONITOR_SPEC.bodyHeight,
    MONITOR_SPEC.cornerRadius,
    MONITOR_SPEC.edgeDepth,
    MONITOR_SPEC.rearCrownDepth
  );
  addShadowMesh(monitorHead, trackGeo(perimeterGeo), monitorStandAlumMat);
  addShadowMesh(monitorHead, trackGeo(rearShellGeo), monitorRearAlumMat);

  // Flush circular hinge collar seat integrated smoothly into rear housing
  const hingeBossZ = evalMonitorRearZ(0, MONITOR_SPEC.hingeLocalY);
  const hingeCollar = addShadowMesh(
    monitorHead,
    trackGeo(new THREE.CylinderGeometry(0.042, 0.046, 0.004, 28)),
    monitorStandAlumMat
  );
  hingeCollar.rotation.x = Math.PI / 2;
  hingeCollar.position.set(0, MONITOR_SPEC.hingeLocalY, hingeBossZ + 0.001);

  // Recessed rear I/O bay + 4 Thunderbolt / USB-C ports contoured to curved rear shell (NO logo/branding)
  const portCenterY = -0.178;
  const portCenterX = -0.225;
  const portBayZ = evalMonitorRearZ(portCenterX, portCenterY);
  const portBayShape = makeRoundedRectShape(0.148, 0.022, 0.009);
  const portBayGeo = trackGeo(
    new THREE.ExtrudeGeometry(portBayShape, {
      depth: 0.003,
      bevelEnabled: true,
      bevelThickness: 0.0006,
      bevelSize: 0.0006,
      bevelSegments: 2
    })
  );
  const portBay = new THREE.Mesh(portBayGeo, darkRecessMat);
  portBay.position.set(portCenterX, portCenterY, portBayZ - 0.001);
  portBay.rotation.y = -0.032;
  monitorHead.add(portBay);

  for (let p = 0; p < 4; p++) {
    const px = portCenterX - 0.045 + p * 0.030;
    const pz = evalMonitorRearZ(px, portCenterY);
    const portRing = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.013, 0.0055, 0.0022)),
      roseGoldMat
    );
    portRing.position.set(px, portCenterY, pz - 0.0007);
    portRing.rotation.y = -0.032;
    monitorHead.add(portRing);

    const portSlot = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.009, 0.0030, 0.0024)),
      darkRecessMat
    );
    portSlot.position.set(px, portCenterY, pz - 0.0010);
    portSlot.rotation.y = -0.032;
    monitorHead.add(portSlot);
  }

  // Flush circular rear power button in lower-left corner (signature back-edge tactile switch)
  const pwrBtnX = -MONITOR_SPEC.bodyWidth * 0.5 + 0.056;
  const pwrBtnY = -MONITOR_SPEC.bodyHeight * 0.5 + 0.058;
  const pwrBtnZ = evalMonitorRearZ(pwrBtnX, pwrBtnY);
  const pwrBtnRim = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0105, 0.0105, 0.0025, 24)),
    roseGoldMat
  );
  pwrBtnRim.rotation.x = Math.PI / 2;
  pwrBtnRim.position.set(pwrBtnX, pwrBtnY, pwrBtnZ - 0.0006);
  monitorHead.add(pwrBtnRim);

  const pwrBtnCap = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0085, 0.0085, 0.0028, 24)),
    monitorStandAlumMat
  );
  pwrBtnCap.rotation.x = Math.PI / 2;
  pwrBtnCap.position.set(pwrBtnX, pwrBtnY, pwrBtnZ - 0.0009);
  monitorHead.add(pwrBtnCap);

  // Subtle side 3.5mm headphone jack detail along left slim metallic edge
  const jackTrim = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0032, 0.0032, 0.0015, 16)),
    roseGoldMat
  );
  jackTrim.rotation.z = Math.PI / 2;
  jackTrim.position.set(-MONITOR_SPEC.bodyWidth * 0.5 - 0.0002, -0.185, -0.0028);
  monitorHead.add(jackTrim);

  const jackHole = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0020, 0.0020, 0.0018, 16)),
    darkRecessMat
  );
  jackHole.rotation.z = Math.PI / 2;
  jackHole.position.set(-MONITOR_SPEC.bodyWidth * 0.5 - 0.0003, -0.185, -0.0028);
  monitorHead.add(jackHole);

  // Precision speaker/cooling perforation strip recessed along bottom underside of chin
  for (let v = 0; v < 14; v++) {
    const vent = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.018, 0.0016, 0.004)),
      darkRecessMat
    );
    vent.position.set(-0.208 + v * 0.032, -MONITOR_SPEC.bodyHeight * 0.5 + 0.0006, -0.0025);
    monitorHead.add(vent);
  }

  // Magnetic rear power socket + color-matched braided cable passing cleanly through stand hole
  const pwrSocketY = -0.178;
  const pwrSocketZ = evalMonitorRearZ(0, pwrSocketY);
  const powerPort = addShadowMesh(
    monitorHead,
    trackGeo(new THREE.CylinderGeometry(0.0125, 0.0125, 0.004, 22)),
    roseGoldMat
  );
  powerPort.rotation.x = Math.PI / 2;
  powerPort.position.set(0, pwrSocketY, pwrSocketZ - 0.0014);

  const powerPlugCap = addShadowMesh(
    monitorHead,
    trackGeo(new THREE.CylinderGeometry(0.0085, 0.0085, 0.006, 20)),
    monitorStandAlumMat
  );
  powerPlugCap.rotation.x = Math.PI / 2;
  powerPlugCap.position.set(0, pwrSocketY, pwrSocketZ - 0.0035);

  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.194, -0.024),
    new THREE.Vector3(0, 0.155, -0.044),
    new THREE.Vector3(0, 0.115, -0.066),
    new THREE.Vector3(0, 0.032, -0.132),
    new THREE.Vector3(0, -0.014, -0.245)
  ]);
  const powerCable = addShadowMesh(
    computerGroup,
    trackGeo(new THREE.TubeGeometry(cableCurve, 26, 0.0038, 12, false)),
    ceramicBlushMat
  );
  void powerCable;

  // Upper warm-ivory glass bezel frame (top, left, right borders with exact circular arcs matching pocket)
  const pocketW = MONITOR_SPEC.bodyWidth - 0.0038;
  const pocketInnerR = Math.max(0.004, MONITOR_SPEC.cornerRadius - 0.0019);
  const bodyHalfH = MONITOR_SPEC.bodyHeight * 0.5;
  const screenBottomY = MONITOR_SPEC.screenCenterY - MONITOR_SPEC.screenHeight * 0.5;
  const bezelTopY = bodyHalfH - 0.0019;
  const bezelBotY = screenBottomY - 0.0016;
  const hwBez = pocketW * 0.5;
  const arcSegs = 8;

  const bezelShape = new THREE.Shape();
  bezelShape.moveTo(-hwBez, bezelBotY);
  bezelShape.lineTo(hwBez, bezelBotY);
  // Top-right circular corner (+hwBez, bezelTopY)
  for (let i = 0; i <= arcSegs; i++) {
    const a = (i / arcSegs) * (Math.PI * 0.5);
    bezelShape.lineTo(hwBez - pocketInnerR + Math.cos(a) * pocketInnerR, bezelTopY - pocketInnerR + Math.sin(a) * pocketInnerR);
  }
  // Top-left circular corner (-hwBez, bezelTopY)
  for (let i = 0; i <= arcSegs; i++) {
    const a = (i / arcSegs) * (Math.PI * 0.5);
    bezelShape.lineTo(-hwBez + pocketInnerR - Math.sin(a) * pocketInnerR, bezelTopY - pocketInnerR + Math.cos(a) * pocketInnerR);
  }
  bezelShape.closePath();

  const screenCutout = new THREE.Path();
  const cw = MONITOR_SPEC.screenWidth;
  const ch = MONITOR_SPEC.screenHeight;
  const cy = MONITOR_SPEC.screenCenterY;
  const cr = 0.0035;
  const x0 = -cw * 0.5;
  const x1 = cw * 0.5;
  const y0 = cy - ch * 0.5;
  const y1 = cy + ch * 0.5;
  // Clockwise cutout winding inside CCW outer bezel shape
  screenCutout.moveTo(x0 + cr, y0);
  screenCutout.quadraticCurveTo(x0, y0, x0, y0 + cr);
  screenCutout.lineTo(x0, y1 - cr);
  screenCutout.quadraticCurveTo(x0, y1, x0 + cr, y1);
  screenCutout.lineTo(x1 - cr, y1);
  screenCutout.quadraticCurveTo(x1, y1, x1, y1 - cr);
  screenCutout.lineTo(x1, y0 + cr);
  screenCutout.quadraticCurveTo(x1, y0, x1 - cr, y0);
  screenCutout.lineTo(x0 + cr, y0);
  bezelShape.holes.push(screenCutout);

  const frontBezel = new THREE.Mesh(
    trackGeo(
      new THREE.ExtrudeGeometry(bezelShape, {
        depth: 0.0028,
        bevelEnabled: false,
        curveSegments: 14
      })
    ),
    monitorBezelGlassMat
  );
  frontBezel.position.set(0, 0, 0.0028);
  monitorHead.add(frontBezel);

  // Subtle pastel blush-pink metallic lower chin with exact circular bottom corners (no logos/branding)
  const chinTopY = bezelBotY - 0.0004;
  const chinBotY = -bodyHalfH + 0.0019;
  const chinShape = new THREE.Shape();
  chinShape.moveTo(-hwBez + pocketInnerR, chinBotY);
  chinShape.lineTo(hwBez - pocketInnerR, chinBotY);
  // Bottom-right circular corner (+hwBez, chinBotY)
  for (let i = 0; i <= arcSegs; i++) {
    const a = (i / arcSegs) * (Math.PI * 0.5);
    chinShape.lineTo(hwBez - pocketInnerR + Math.sin(a) * pocketInnerR, chinBotY + pocketInnerR - Math.cos(a) * pocketInnerR);
  }
  chinShape.lineTo(hwBez, chinTopY);
  chinShape.lineTo(-hwBez, chinTopY);
  // Bottom-left circular corner (-hwBez, chinBotY)
  for (let i = 0; i <= arcSegs; i++) {
    const a = (i / arcSegs) * (Math.PI * 0.5);
    chinShape.lineTo(-hwBez + pocketInnerR - Math.cos(a) * pocketInnerR, chinBotY + pocketInnerR - Math.sin(a) * pocketInnerR);
  }
  chinShape.closePath();

  const chinMesh = new THREE.Mesh(
    trackGeo(
      new THREE.ExtrudeGeometry(chinShape, {
        depth: 0.0028,
        bevelEnabled: false,
        curveSegments: 14
      })
    ),
    monitorStandAlumMat
  );
  chinMesh.position.set(0, 0, 0.0028);
  monitorHead.add(chinMesh);

  // Hair-thin rose-quartz glass-to-chin seam accent bar
  const chinSeam = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(pocketW, 0.00045, 0.00285)),
    monitorChinSeamMat
  );
  chinSeam.position.set(0, bezelBotY - 0.0002, 0.00422);
  monitorHead.add(chinSeam);

  // Centered webcam optical lens + subtle rose-gold bezel ring in top white bezel
  const camY = (bezelTopY + y1) * 0.5;
  const camRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.0028, 0.0040, 20)),
    roseGoldMat
  );
  camRing.position.set(0, camY, 0.00568);
  monitorHead.add(camRing);

  const camDot = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.0027, 18)),
    darkRecessMat
  );
  camDot.position.set(0, camY, 0.00572);
  monitorHead.add(camDot);

  // CRITICAL: Single display surface using strictly THREE.FrontSide facing +Z ONLY (no rear bleed, no fog washout)
  const screenMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: params.monitorFallbackMap,
      side: THREE.FrontSide,
      toneMapped: false,
      fog: false
    })
  );
  const monitorScreenMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(MONITOR_SPEC.screenWidth, MONITOR_SPEC.screenHeight)),
    screenMat
  );
  monitorScreenMesh.position.set(0, MONITOR_SPEC.screenCenterY, MONITOR_SPEC.screenZ);
  monitorHead.add(monitorScreenMesh);

  // Calibrated low-glare cover glass seated inside bezel opening (avoids milky Fresnel washout at grazing angles)
  const screenGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.014,
      roughness: 0.14,
      metalness: 0.0,
      ior: 1.32,
      reflectivity: 0.22,
      specularIntensity: 0.25,
      clearcoat: 0.16,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.18,
      depthWrite: false,
      side: THREE.FrontSide
    })
  );
  const screenGlass = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(MONITOR_SPEC.screenWidth, MONITOR_SPEC.screenHeight)),
    screenGlassMat
  );
  screenGlass.position.set(0, MONITOR_SPEC.screenCenterY, MONITOR_SPEC.glassZ);
  monitorHead.add(screenGlass);

  // Exact world-synced anchor for live interactive HTML CSS3DRenderer BlushOS desktop
  const screenAnchor = new THREE.Object3D();
  screenAnchor.position.set(0, MONITOR_SPEC.screenCenterY, MONITOR_SPEC.screenZ + 0.0002);
  monitorHead.add(screenAnchor);

  // =========================================================
  // 7. APPLE MAGIC KEYBOARD WITH NUMERIC KEYPAD (109 Keys)
  //    & APPLE MAGIC MOUSE (Continuous Multi-Touch Shell)
  // =========================================================
  const kbGroup = new THREE.Group();
  kbGroup.position.set(-0.045, 0.7652, -0.175);
  root.add(kbGroup);

  addContactShadow(kbGroup, 0, -0.0001, 0, 0.245, 0.080, 0.44);

  // Subtle dark rubberized feet pads grounding wedge chassis flush onto desk mat
  [
    [-0.205, -0.052],
    [0.205, -0.052],
    [-0.205, 0.052],
    [0.205, 0.052]
  ].forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.005, 0.005, 0.0008, 12)), darkRecessMat);
    foot.position.set(fx, 0.0004, fz);
    kbGroup.add(foot);
  });

  // Machined blush-aluminum wedge unibody chassis (flat bottom, sloped top deck)
  const kbHousingGeo = trackGeo(
    createWedgeKeyboardHousingGeometry(
      MAGIC_KB_SPEC.bodyWidth,
      MAGIC_KB_SPEC.bodyDepth,
      MAGIC_KB_SPEC.backHeight,
      MAGIC_KB_SPEC.frontHeight,
      0.009
    )
  );
  addShadowMesh(kbGroup, kbHousingGeo, blushAluminumMat, { cast: true, receive: true });

  const midDeckY = (MAGIC_KB_SPEC.backHeight + MAGIC_KB_SPEC.frontHeight) * 0.5;
  const slopeGroup = new THREE.Group();
  slopeGroup.position.set(0, midDeckY, 0);
  slopeGroup.rotation.x = MAGIC_KB_SLOPE_RAD;
  kbGroup.add(slopeGroup);

  // Recessed anodized deep-mauve key-well floor inside outer aluminum perimeter bezel
  const kbWellFloor = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(MAGIC_KB_SPEC.bodyWidth - 0.014, MAGIC_KB_SPEC.bodyDepth - 0.012)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#74565C', roughness: 0.68, metalness: 0.10 }))
  );
  kbWellFloor.rotation.x = -Math.PI / 2;
  kbWellFloor.position.y = 0.0002;
  kbWellFloor.receiveShadow = true;
  slopeGroup.add(kbWellFloor);

  // Precision-milled perimeter aluminum bezel frame creating real cavity depth around key field
  const rimGeo = trackGeo(
    createKeyboardBezelRimGeometry(
      MAGIC_KB_SPEC.bodyWidth - 0.0014,
      MAGIC_KB_SPEC.bodyDepth - 0.0014,
      0.0086,
      MAGIC_KB_SPEC.bodyWidth - 0.017,
      MAGIC_KB_SPEC.bodyDepth - 0.013,
      0.0055,
      0.0015
    )
  );
  addShadowMesh(slopeGroup, rimGeo, blushAluminumMat, { cast: true, receive: true });

  // Subtle rear edge charging port & power switch
  const kbPort = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.010, 0.0032, 0.002)), darkRecessMat);
  kbPort.position.set(0.0, MAGIC_KB_SPEC.backHeight * 0.56, -MAGIC_KB_SPEC.bodyDepth * 0.5 + 0.0002);
  kbGroup.add(kbPort);
  const kbSwitch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.008, 0.0028, 0.002)), roseGoldMat);
  kbSwitch.position.set(0.028, MAGIC_KB_SPEC.backHeight * 0.56, -MAGIC_KB_SPEC.bodyDepth * 0.5 + 0.0002);
  kbGroup.add(kbSwitch);

  // Satin-matte sculpted keycaps batched by exact (width x depth) so every key has identical crisp bevels
  const keyCapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.42,
      metalness: 0.02
    })
  );

  const keyGroupsBySize = new Map<string, MagicKeyDef[]>();
  for (const k of MAGIC_KEYBOARD_KEYS) {
    const key = `${k.width.toFixed(4)}x${k.depth.toFixed(4)}`;
    const bucket = keyGroupsBySize.get(key);
    if (bucket) bucket.push(k);
    else keyGroupsBySize.set(key, [k]);
  }

  const keyDummy = new THREE.Object3D();
  const keyColor = new THREE.Color();
  const keyHeight = 0.0044;

  for (const bucket of keyGroupsBySize.values()) {
    const sample = bucket[0];
    const geo = trackGeo(createTaperedKeycapGeometry(sample.width, sample.depth, keyHeight));
    const inst = new THREE.InstancedMesh(geo, keyCapMat, bucket.length);
    inst.castShadow = true;
    inst.receiveShadow = true;
    bucket.forEach((k, idx) => {
      keyDummy.position.set(k.x, 0.00035, k.z);
      keyDummy.rotation.set(0, 0, 0);
      keyDummy.scale.set(1, 1, 1);
      keyDummy.updateMatrix();
      inst.setMatrixAt(idx, keyDummy.matrix);
      keyColor.set(k.accent ? '#E8BFC8' : '#FAF6F0');
      inst.setColorAt(idx, keyColor);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    slopeGroup.add(inst);
  }

  // Crisp 1:1 Apple keycap legend sheet strictly above flat key tops (gaps stay 100% transparent)
  const kbLegendsMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: params.kbLegendsMap,
      transparent: true,
      alphaTest: 0.04,
      depthWrite: false,
      roughness: 0.45,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1
    })
  );
  const kbLegendsMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(MAGIC_KB_SPEC.bodyWidth, MAGIC_KB_SPEC.bodyDepth)),
    kbLegendsMat
  );
  kbLegendsMesh.rotation.x = -Math.PI / 2;
  kbLegendsMesh.position.y = 0.00035 + keyHeight + 0.00018;
  slopeGroup.add(kbLegendsMesh);

  // =========================================================
  // APPLE MAGIC MOUSE (Continuous Satin Multi-Touch Shell)
  // =========================================================
  const mouseGroup = new THREE.Group();
  mouseGroup.position.set(0.285, 0.7652, -0.172);
  mouseGroup.rotation.y = -0.05;
  root.add(mouseGroup);

  addContactShadow(mouseGroup, 0, -0.0001, 0, 0.042, 0.072, 0.42);

  // PTFE glide rails resting cleanly on desk mat
  [-0.017, 0.017].forEach((gx) => {
    const glide = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.0032, 0.0008, 0.076)), darkRecessMat);
    glide.position.set(gx, 0.0004, 0);
    mouseGroup.add(glide);
  });

  // Lower machined blush-aluminum tray
  const mouseBaseShape = makeMagicMousePlanformShape(0.0588, 0.1145);
  const mouseBaseGeo = trackGeo(
    new THREE.ExtrudeGeometry(mouseBaseShape, {
      depth: 0.0028,
      bevelEnabled: true,
      bevelThickness: 0.0007,
      bevelSize: 0.0008,
      bevelSegments: 3
    })
  );
  mouseBaseGeo.rotateX(Math.PI / 2);
  const mouseBaseMesh = addShadowMesh(mouseGroup, mouseBaseGeo, blushAluminumMat, { cast: true, receive: true });
  mouseBaseMesh.position.y = 0.0040;

  // Recessed dark anodized perimeter seam groove between upper white shell & aluminum base
  const mouseSeamShape = makeMagicMousePlanformShape(0.0576, 0.1128);
  const mouseSeamGeo = trackGeo(
    new THREE.ExtrudeGeometry(mouseSeamShape, {
      depth: 0.0012,
      bevelEnabled: false
    })
  );
  mouseSeamGeo.rotateX(Math.PI / 2);
  const mouseSeamMesh = new THREE.Mesh(mouseSeamGeo, darkRecessMat);
  mouseSeamMesh.position.y = 0.0056;
  mouseGroup.add(mouseSeamMesh);

  // Smooth continuous curved upper satin-white multi-touch shell
  const mouseTopMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FAF5EE',
      roughness: 0.13,
      metalness: 0.0,
      clearcoat: 0.84,
      clearcoatRoughness: 0.09,
      ior: 1.48
    })
  );
  const mouseTopGeo = trackGeo(createMagicMouseTopGeometry(0.060, 0.116, 0.0222, 0.0054));
  addShadowMesh(mouseGroup, mouseTopGeo, mouseTopMat, { cast: true, receive: true });

  // =========================================================
  // 8. ARCHITECTURAL ARTICULATED DESK LAMP (Blush Enamel & Brushed Rose-Gold)
  // =========================================================
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-0.77, 0.76, -0.56);
  lampGroup.rotation.y = 0.58;
  root.add(lampGroup);

  addContactShadow(lampGroup, 0, 0.0018, 0, 0.105, 0.105, 0.56);

  // Dedicated lamp materials (isolated for crisp hover highlights & clearcoat fidelity)
  const lampEnamelMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#E8BFC8',
      roughness: 0.22,
      metalness: 0.04,
      clearcoat: 0.52,
      clearcoatRoughness: 0.16
    })
  );
  const lampRoseGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#C8948A',
      roughness: 0.20,
      metalness: 0.86
    })
  );
  const lampRubberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#654B50',
      roughness: 0.84,
      metalness: 0.04
    })
  );
  const lampCordMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#C98F9F',
      roughness: 0.86,
      metalness: 0.02
    })
  );
  const lampReflectorMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F8ECE4',
      emissive: '#FFBE78',
      emissiveIntensity: 0.28,
      roughness: 0.26,
      metalness: 0.34
    })
  );
  const lampBulbMaterial = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFF9F0',
      emissive: LAMP_BULB_EMISSIVE_HEX,
      emissiveIntensity: 2.2,
      roughness: 0.28,
      metalness: 0.0,
      clearcoat: 0.25,
      clearcoatRoughness: 0.24
    })
  );
  const lampIndicatorMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: LAMP_INDICATOR_ON_HEX,
      emissive: LAMP_INDICATOR_ON_HEX,
      emissiveIntensity: 1.35,
      roughness: 0.22,
      metalness: 0.1
    })
  );

  // --- 8A. Weighted Rounded Base + Brushed Rose-Gold Trim + Anti-Slip Pad ---
  const baseRubberPad = addShadowMesh(
    lampGroup,
    trackGeo(new THREE.CylinderGeometry(0.0835, 0.0845, 0.0028, 48)),
    lampRubberMat,
    { cast: false, receive: true }
  );
  baseRubberPad.position.y = 0.0014;

  const baseTrimProfile = [
    new THREE.Vector2(0.072, 0.0028),
    new THREE.Vector2(0.085, 0.0028),
    new THREE.Vector2(0.0862, 0.0055),
    new THREE.Vector2(0.0835, 0.0088),
    new THREE.Vector2(0.074, 0.0088)
  ];
  addShadowMesh(
    lampGroup,
    trackGeo(new THREE.LatheGeometry(baseTrimProfile, 48)),
    lampRoseGoldMat
  );

  const baseBodyProfile = [
    new THREE.Vector2(0.0, 0.0028),
    new THREE.Vector2(0.0825, 0.0085),
    new THREE.Vector2(0.082, 0.0125),
    new THREE.Vector2(0.0775, 0.0175),
    new THREE.Vector2(0.068, 0.0212),
    new THREE.Vector2(0.044, 0.0226),
    new THREE.Vector2(0.0, 0.0228)
  ];
  addShadowMesh(
    lampGroup,
    trackGeo(new THREE.LatheGeometry(baseBodyProfile, 48)),
    lampEnamelMat
  );

  // --- 8B. Physical Front Toggle Switch & Glowing State Jewel (angled clear of clock) ---
  const baseControlGroup = new THREE.Group();
  baseControlGroup.rotation.y = -0.62;
  lampGroup.add(baseControlGroup);

  const switchBezel = addShadowMesh(
    baseControlGroup,
    trackGeo(new THREE.CylinderGeometry(0.012, 0.0138, 0.0046, 24)),
    lampRoseGoldMat
  );
  switchBezel.position.set(0, 0.0235, 0.042);

  const switchWell = addShadowMesh(
    baseControlGroup,
    trackGeo(new THREE.BoxGeometry(0.0082, 0.0038, 0.012)),
    darkRecessMat
  );
  switchWell.position.set(0, 0.0245, 0.042);

  const lampSwitchPivot = new THREE.Group();
  lampSwitchPivot.position.set(0, 0.0258, 0.042);
  lampSwitchPivot.rotation.x = 0.30; // Default ON: tilted forward
  baseControlGroup.add(lampSwitchPivot);

  const switchAxle = addShadowMesh(
    lampSwitchPivot,
    trackGeo(new THREE.CylinderGeometry(0.0030, 0.0030, 0.009, 14)),
    lampRoseGoldMat
  );
  switchAxle.rotation.z = Math.PI / 2;

  const switchBat = addShadowMesh(
    lampSwitchPivot,
    trackGeo(new THREE.CylinderGeometry(0.0028, 0.0016, 0.0155, 14)),
    lampRoseGoldMat
  );
  switchBat.position.y = 0.0075;

  const switchTip = addShadowMesh(
    lampSwitchPivot,
    trackGeo(new THREE.SphereGeometry(0.0029, 12, 10)),
    lampRoseGoldMat
  );
  switchTip.position.y = 0.0152;

  const indicatorRing = addShadowMesh(
    baseControlGroup,
    trackGeo(new THREE.TorusGeometry(0.0042, 0.0010, 10, 24)),
    lampRoseGoldMat
  );
  indicatorRing.rotation.x = Math.PI / 2;
  indicatorRing.position.set(0, 0.0226, 0.060);

  const indicatorJewel = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.0034, 14, 10)),
    lampIndicatorMaterial
  );
  indicatorJewel.scale.set(1, 0.58, 1);
  indicatorJewel.position.set(0, 0.0228, 0.060);
  baseControlGroup.add(indicatorJewel);

  // --- 8C. Stepped Swivel Turret & Lower Clevis Fork Yoke ---
  const baseTurretCollar = addShadowMesh(
    lampGroup,
    trackGeo(new THREE.TorusGeometry(0.021, 0.0018, 12, 32)),
    lampRoseGoldMat
  );
  baseTurretCollar.rotation.x = Math.PI / 2;
  baseTurretCollar.position.set(0, 0.0235, -0.028);

  const baseTurret = addShadowMesh(
    lampGroup,
    trackGeo(new THREE.CylinderGeometry(0.014, 0.0185, 0.018, 28)),
    lampRoseGoldMat
  );
  baseTurret.position.set(0, 0.032, -0.028);

  const baseYokeStem = addShadowMesh(
    lampGroup,
    trackGeo(new THREE.CylinderGeometry(0.011, 0.0135, 0.010, 24)),
    lampRoseGoldMat
  );
  baseYokeStem.position.set(0, 0.044, -0.028);

  const clevisEarGeo = trackGeo(new THREE.BoxGeometry(0.0046, 0.019, 0.0145));
  const clevisBossGeo = trackGeo(new THREE.CylinderGeometry(0.0074, 0.0074, 0.0052, 20));
  for (const side of [-1, 1] as const) {
    const ear = addShadowMesh(lampGroup, clevisEarGeo, lampRoseGoldMat);
    ear.position.set(side * 0.0102, 0.049, -0.028);
    const boss = addShadowMesh(lampGroup, clevisBossGeo, lampRoseGoldMat);
    boss.rotation.z = Math.PI / 2;
    boss.position.set(side * 0.0102, 0.053, -0.028);
  }
  const baseHingePin = addShadowMesh(
    lampGroup,
    trackGeo(new THREE.CylinderGeometry(0.0042, 0.0042, 0.029, 16)),
    lampRoseGoldMat
  );
  baseHingePin.rotation.z = Math.PI / 2;
  baseHingePin.position.set(0, 0.053, -0.028);

  const baseHingeCapGeo = trackGeo(new THREE.CylinderGeometry(0.0052, 0.0052, 0.0032, 16));
  for (const side of [-1, 1] as const) {
    const cap = addShadowMesh(lampGroup, baseHingeCapGeo, champagneMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.set(side * 0.0148, 0.053, -0.028);
  }

  // --- 8D. Articulated Dual-Strut Lower Arm -> Elbow Drum -> Upper Arm ---
  const baseJointPos = new THREE.Vector3(0, 0.053, -0.028);
  const elbowPos = new THREE.Vector3(0, 0.278, -0.105);
  const wristPos = new THREE.Vector3(0, 0.435, 0.088);

  const lowerDy = elbowPos.y - baseJointPos.y;
  const lowerDz = elbowPos.z - baseJointPos.z;
  const lowerLen = Math.hypot(lowerDy, lowerDz);
  const lowerArmGroup = new THREE.Group();
  lowerArmGroup.position.copy(baseJointPos);
  lowerArmGroup.rotation.x = Math.atan2(lowerDz, lowerDy);
  lampGroup.add(lowerArmGroup);

  const lowerStrutGeo = trackGeo(new THREE.CylinderGeometry(0.0039, 0.0041, lowerLen - 0.018, 16));
  const lowerFerruleGeo = trackGeo(new THREE.CylinderGeometry(0.0048, 0.0048, 0.018, 16));
  for (const side of [-1, 1] as const) {
    const strut = addShadowMesh(lowerArmGroup, lowerStrutGeo, lampEnamelMat);
    strut.position.set(side * 0.0068, lowerLen * 0.5, 0);

    const botFerrule = addShadowMesh(lowerArmGroup, lowerFerruleGeo, lampRoseGoldMat);
    botFerrule.position.set(side * 0.0068, 0.012, 0);

    const topFerrule = addShadowMesh(lowerArmGroup, lowerFerruleGeo, lampRoseGoldMat);
    topFerrule.position.set(side * 0.0068, lowerLen - 0.012, 0);
  }

  const spacerPinGeo = trackGeo(new THREE.CylinderGeometry(0.0024, 0.0024, 0.017, 12));
  for (const frac of [0.34, 0.68]) {
    const spacer = addShadowMesh(lowerArmGroup, spacerPinGeo, lampRoseGoldMat);
    spacer.rotation.z = Math.PI / 2;
    spacer.position.set(0, lowerLen * frac, 0);
  }

  // Subtle fabric-braided cord curving neatly from rear base strain relief behind elbow
  const cordStrainRelief = addShadowMesh(
    lampGroup,
    trackGeo(new THREE.CylinderGeometry(0.0042, 0.0052, 0.010, 14)),
    lampRubberMat
  );
  cordStrainRelief.rotation.x = -Math.PI / 2.2;
  cordStrainRelief.position.set(0, 0.013, -0.078);

  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.012, -0.080),
    new THREE.Vector3(-0.006, 0.045, -0.072),
    new THREE.Vector3(-0.007, 0.165, -0.106),
    new THREE.Vector3(-0.008, 0.276, -0.136),
    new THREE.Vector3(-0.005, 0.308, -0.095),
    new THREE.Vector3(0, 0.312, -0.062)
  ]);
  addShadowMesh(
    lampGroup,
    trackGeo(new THREE.TubeGeometry(cordCurve, 28, 0.0022, 10, false)),
    lampCordMat,
    { cast: false, receive: true }
  );

  // Machined Elbow Hinge Drum + Knurled Tension Thumb-Knob
  const elbowDrum = addShadowMesh(
    lampGroup,
    trackGeo(new THREE.CylinderGeometry(0.013, 0.013, 0.025, 24)),
    lampRoseGoldMat
  );
  elbowDrum.rotation.z = Math.PI / 2;
  elbowDrum.position.copy(elbowPos);

  const elbowCheekGeo = trackGeo(new THREE.CylinderGeometry(0.0108, 0.0108, 0.0032, 24));
  for (const side of [-1, 1] as const) {
    const cheek = addShadowMesh(lampGroup, elbowCheekGeo, lampEnamelMat);
    cheek.rotation.z = Math.PI / 2;
    cheek.position.set(elbowPos.x + side * 0.0132, elbowPos.y, elbowPos.z);
  }

  const tensionStem = addShadowMesh(
    lampGroup,
    trackGeo(new THREE.CylinderGeometry(0.0052, 0.0052, 0.008, 16)),
    lampRoseGoldMat
  );
  tensionStem.rotation.z = Math.PI / 2;
  tensionStem.position.set(elbowPos.x + 0.0175, elbowPos.y, elbowPos.z);

  const tensionKnob = addShadowMesh(
    lampGroup,
    trackGeo(new THREE.CylinderGeometry(0.0098, 0.0098, 0.0075, 20)),
    lampRoseGoldMat
  );
  tensionKnob.rotation.z = Math.PI / 2;
  tensionKnob.position.set(elbowPos.x + 0.0225, elbowPos.y, elbowPos.z);

  const tensionCap = addShadowMesh(
    lampGroup,
    trackGeo(new THREE.CylinderGeometry(0.0056, 0.0056, 0.002, 16)),
    champagneMat
  );
  tensionCap.rotation.z = Math.PI / 2;
  tensionCap.position.set(elbowPos.x + 0.0268, elbowPos.y, elbowPos.z);

  // Tapered Upper Arm
  const upperDy = wristPos.y - elbowPos.y;
  const upperDz = wristPos.z - elbowPos.z;
  const upperLen = Math.hypot(upperDy, upperDz);
  const upperArmGroup = new THREE.Group();
  upperArmGroup.position.copy(elbowPos);
  upperArmGroup.rotation.x = Math.atan2(upperDz, upperDy);
  lampGroup.add(upperArmGroup);

  const upperBaseCollar = addShadowMesh(
    upperArmGroup,
    trackGeo(new THREE.CylinderGeometry(0.0074, 0.0082, 0.026, 18)),
    lampRoseGoldMat
  );
  upperBaseCollar.position.y = 0.015;

  const upperTube = addShadowMesh(
    upperArmGroup,
    trackGeo(new THREE.CylinderGeometry(0.0049, 0.0066, upperLen - 0.036, 18)),
    lampEnamelMat
  );
  upperTube.position.y = upperLen * 0.5;

  const upperTipFerrule = addShadowMesh(
    upperArmGroup,
    trackGeo(new THREE.CylinderGeometry(0.0058, 0.0053, 0.020, 16)),
    lampRoseGoldMat
  );
  upperTipFerrule.position.y = upperLen - 0.012;

  // Wrist Ball-and-Clevis Swivel Joint
  const wristBall = addShadowMesh(
    lampGroup,
    trackGeo(new THREE.SphereGeometry(0.0102, 18, 16)),
    lampRoseGoldMat
  );
  wristBall.position.copy(wristPos);

  const wristCheekGeo = trackGeo(new THREE.CylinderGeometry(0.0075, 0.0075, 0.0036, 18));
  for (const side of [-1, 1] as const) {
    const cheek = addShadowMesh(lampGroup, wristCheekGeo, lampRoseGoldMat);
    cheek.rotation.z = Math.PI / 2;
    cheek.position.set(wristPos.x + side * 0.0085, wristPos.y, wristPos.z);
  }

  const wristThumbKnob = addShadowMesh(
    lampGroup,
    trackGeo(new THREE.CylinderGeometry(0.0052, 0.0052, 0.0055, 16)),
    champagneMat
  );
  wristThumbKnob.rotation.z = Math.PI / 2;
  wristThumbKnob.position.set(wristPos.x + 0.012, wristPos.y, wristPos.z);

  // --- 8E. Curved Thick-Walled Dome Shade, Vented Crown, Inner Reflector & Frosted LED Bulb ---
  const shadeGroup = new THREE.Group();
  shadeGroup.position.copy(wristPos);
  shadeGroup.rotation.order = 'YXZ';
  shadeGroup.rotation.x = -0.34; // Aims shade mouth down & forward (+Z) over desk notes/books
  shadeGroup.rotation.z = 0.08;
  lampGroup.add(shadeGroup);

  // Brushed rose-gold swivel neck & vented stepped crown cap above dome
  const crownNeck = addShadowMesh(
    shadeGroup,
    trackGeo(new THREE.CylinderGeometry(0.0085, 0.0135, 0.016, 24)),
    lampRoseGoldMat
  );
  crownNeck.position.y = 0.006;

  const crownFinialCap = addShadowMesh(
    shadeGroup,
    trackGeo(new THREE.CylinderGeometry(0.0145, 0.0195, 0.011, 28)),
    lampRoseGoldMat
  );
  crownFinialCap.position.y = -0.0035;

  // Vented heat-dissipation slots around rose-gold crown ring
  const ventSlotGeo = trackGeo(new THREE.BoxGeometry(0.0028, 0.0048, 0.0018));
  for (let vi = 0; vi < 8; vi++) {
    const va = (vi / 8) * Math.PI * 2;
    const slot = addShadowMesh(shadeGroup, ventSlotGeo, darkRecessMat, { cast: false, receive: false });
    slot.position.set(Math.sin(va) * 0.0172, -0.003, Math.cos(va) * 0.0172);
    slot.rotation.y = va;
  }

  // Genuine double-walled curved dome bell with outward-rolled rim thickness (~3mm wall)
  const shadeWallPts = [
    new THREE.Vector2(0.0185, -0.007),
    new THREE.Vector2(0.032, -0.010),
    new THREE.Vector2(0.049, -0.020),
    new THREE.Vector2(0.064, -0.037),
    new THREE.Vector2(0.0755, -0.059),
    new THREE.Vector2(0.0825, -0.083),
    new THREE.Vector2(0.0852, -0.094),
    new THREE.Vector2(0.0842, -0.099),
    new THREE.Vector2(0.0812, -0.1005),
    new THREE.Vector2(0.0785, -0.0975),
    new THREE.Vector2(0.0782, -0.092),
    new THREE.Vector2(0.0715, -0.063),
    new THREE.Vector2(0.060, -0.040),
    new THREE.Vector2(0.045, -0.024),
    new THREE.Vector2(0.029, -0.0135),
    new THREE.Vector2(0.016, -0.010)
  ];
  const lampShadeMesh = addShadowMesh(
    shadeGroup,
    trackGeo(new THREE.LatheGeometry(shadeWallPts, 42)),
    lampEnamelMat
  );

  // Subtle decorative rose-gold rim bead near upper bell shoulder
  const shoulderRing = addShadowMesh(
    shadeGroup,
    trackGeo(new THREE.TorusGeometry(0.0315, 0.0012, 10, 36)),
    lampRoseGoldMat
  );
  shoulderRing.rotation.x = Math.PI / 2;
  shoulderRing.position.y = -0.010;

  // Nested champagne-pearl inner reflector dome
  const reflectorPts = [
    new THREE.Vector2(0.014, -0.0115),
    new THREE.Vector2(0.027, -0.015),
    new THREE.Vector2(0.043, -0.025),
    new THREE.Vector2(0.058, -0.041),
    new THREE.Vector2(0.0695, -0.063),
    new THREE.Vector2(0.0772, -0.091),
    new THREE.Vector2(0.0762, -0.0915),
    new THREE.Vector2(0.0685, -0.0635),
    new THREE.Vector2(0.057, -0.0415),
    new THREE.Vector2(0.042, -0.0255),
    new THREE.Vector2(0.026, -0.0155),
    new THREE.Vector2(0.013, -0.0125)
  ];
  const reflectorMesh = new THREE.Mesh(
    trackGeo(new THREE.LatheGeometry(reflectorPts, 40)),
    lampReflectorMaterial
  );
  shadeGroup.add(reflectorMesh);

  // Brass lamp holder socket + ceramic heat-sink collar + frosted opal LED A19 globe
  const bulbSocket = addShadowMesh(
    shadeGroup,
    trackGeo(new THREE.CylinderGeometry(0.0125, 0.014, 0.016, 20)),
    lampRoseGoldMat,
    { cast: false, receive: true }
  );
  bulbSocket.position.y = -0.020;

  const bulbHeatsink = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0155, 0.0115, 0.012, 20)),
    matteWhiteMat
  );
  bulbHeatsink.position.y = -0.033;
  shadeGroup.add(bulbHeatsink);

  const bulbProfile = [
    new THREE.Vector2(0.0, -0.038),
    new THREE.Vector2(0.0125, -0.039),
    new THREE.Vector2(0.0185, -0.047),
    new THREE.Vector2(0.0218, -0.058),
    new THREE.Vector2(0.0205, -0.069),
    new THREE.Vector2(0.0135, -0.077),
    new THREE.Vector2(0.0, -0.080)
  ];
  const bulbMesh = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(bulbProfile, 28)), lampBulbMaterial);
  shadeGroup.add(bulbMesh);

  // --- 8F. Directional Warm 2850K Desk SpotLight + Gentle Interior Bounce ---
  const lampSpotTarget = new THREE.Object3D();
  lampSpotTarget.position.set(0.05, 0.005, 0.36);
  lampGroup.add(lampSpotTarget);

  const lampSpotLight = new THREE.SpotLight(LAMP_COLOR_HEX, 2.75, 2.4, 0.62, 0.88, 1.55);
  lampSpotLight.position.set(0, -0.098, 0);
  lampSpotLight.target = lampSpotTarget;
  lampSpotLight.castShadow = true;
  lampSpotLight.shadow.mapSize.set(1024, 1024);
  lampSpotLight.shadow.camera.near = 0.12;
  lampSpotLight.shadow.camera.far = 2.4;
  lampSpotLight.shadow.bias = -0.0005;
  lampSpotLight.shadow.normalBias = 0.02;
  lampSpotLight.shadow.radius = 4;
  shadeGroup.add(lampSpotLight);

  const lampPointLight = new THREE.PointLight('#FFC682', 0.42, 1.45, 1.8);
  lampPointLight.position.set(0, -0.078, 0);
  shadeGroup.add(lampPointLight);

  // =========================================================
  // 9. RETRO VINTAGE ROUNDED-RECTANGULAR DESK CLOCK
  // =========================================================
  const clockGroup = new THREE.Group();
  clockGroup.position.set(-0.63, 0.76, -0.44);
  clockGroup.rotation.y = 0.28;
  root.add(clockGroup);

  addContactShadow(clockGroup, 0, 0.002, 0, 0.088, 0.048, 0.44);

  // Subtle non-slip dark rubberized foot pads grounding the clock flush on the desk
  [
    [-0.046, -0.016],
    [0.046, -0.016],
    [-0.046, 0.016],
    [0.046, 0.016]
  ].forEach(([fx, fz]) => {
    const pad = addShadowMesh(
      clockGroup,
      trackGeo(new THREE.CylinderGeometry(0.006, 0.0065, 0.0022, 14)),
      darkRecessMat
    );
    pad.position.set(fx, 0.0011, fz);
  });

  // Stepped brushed rose-gold pedestal base with rounded vintage corners
  const clockBaseShape = makeRoundedRectShape(0.124, 0.048, 0.014);
  const clockBaseGeo = trackGeo(
    new THREE.ExtrudeGeometry(clockBaseShape, {
      depth: 0.007,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.0022,
      bevelSegments: 3
    })
  );
  const clockBaseMesh = addShadowMesh(clockGroup, clockBaseGeo, roseGoldMat);
  clockBaseMesh.rotation.x = -Math.PI / 2;
  clockBaseMesh.position.y = 0.0042;

  const clockCradleShape = makeRoundedRectShape(0.106, 0.036, 0.010);
  const clockCradleGeo = trackGeo(
    new THREE.ExtrudeGeometry(clockCradleShape, {
      depth: 0.0035,
      bevelEnabled: true,
      bevelThickness: 0.001,
      bevelSize: 0.0012,
      bevelSegments: 2
    })
  );
  const clockCradleMesh = addShadowMesh(clockGroup, clockCradleGeo, roseGoldMat);
  clockCradleMesh.rotation.x = -Math.PI / 2;
  clockCradleMesh.position.y = 0.0122;

  // Slightly glossy, ceramic-style dusty blush-pink rounded rectangular casing (calibrated, no harsh glare)
  const clockCasingMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#DFB2BD',
      normalMap: params.surfaceTextures.ceramicGlazeNormalMap,
      normalScale: new THREE.Vector2(0.08, 0.08),
      roughnessMap: params.surfaceTextures.ceramicGlazeRoughnessMap,
      roughness: 0.28,
      metalness: 0.02,
      clearcoat: 0.42,
      clearcoatRoughness: 0.26,
      specularIntensity: 0.46,
      envMapIntensity: 0.62
    })
  );

  const clockBody = new THREE.Group();
  clockBody.position.set(0, 0.072, 0);
  clockBody.rotation.x = -0.075;
  clockGroup.add(clockBody);

  const casingW = 0.134;
  const casingH = 0.104;
  const casingR = 0.026;
  const casingShape = makeRoundedRectShape(casingW, casingH, casingR);
  const casingGeo = trackGeo(
    new THREE.ExtrudeGeometry(casingShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.0072,
      bevelSize: 0.0062,
      bevelSegments: 6,
      curveSegments: 20
    })
  );
  const clockCasingMesh = addShadowMesh(clockBody, casingGeo, clockCasingMat);
  clockCasingMesh.position.z = -0.018;

  // Top brushed rose-gold vintage snooze / alarm plunger crown
  const crownCollar = addShadowMesh(
    clockBody,
    trackGeo(new THREE.CylinderGeometry(0.010, 0.0115, 0.0022, 24)),
    roseGoldMat
  );
  crownCollar.position.set(0, casingH * 0.5 + 0.0068, -0.001);

  const crownBtn = addShadowMesh(
    clockBody,
    trackGeo(new THREE.CylinderGeometry(0.0082, 0.0088, 0.0042, 24)),
    roseGoldMat
  );
  crownBtn.position.set(0, casingH * 0.5 + 0.0095, -0.001);

  // Rear cream backplate & knurled rose-gold time-set dial for 360-degree physical realism
  const backPlateGeo = trackGeo(
    new THREE.ExtrudeGeometry(makeRoundedRectShape(0.104, 0.076, 0.016), {
      depth: 0.0025,
      bevelEnabled: true,
      bevelThickness: 0.0008,
      bevelSize: 0.0008,
      bevelSegments: 2
    })
  );
  const backPlateMesh = addShadowMesh(clockBody, backPlateGeo, matteWhiteMat);
  backPlateMesh.position.z = -0.0262;

  const rearKnob = addShadowMesh(
    clockBody,
    trackGeo(new THREE.CylinderGeometry(0.0072, 0.0072, 0.0048, 16)),
    roseGoldMat
  );
  rearKnob.rotation.x = Math.PI / 2;
  rearKnob.position.set(0, 0.006, -0.0286);

  // Brushed rose-gold rounded-rectangular inner bezel ring framing the ivory dial
  const clockBezelOuterW = 0.118;
  const clockBezelOuterH = 0.088;
  const clockBezelInnerW = 0.108;
  const clockBezelInnerH = 0.078;
  const clockBezelShape = makeRoundedRectShape(clockBezelOuterW, clockBezelOuterH, 0.020);
  const clockBezelHolePath = makeRoundedRectShape(clockBezelInnerW, clockBezelInnerH, 0.016);
  clockBezelShape.holes.push(clockBezelHolePath);

  const clockBezelGeo = trackGeo(
    new THREE.ExtrudeGeometry(clockBezelShape, {
      depth: 0.0052,
      bevelEnabled: true,
      bevelThickness: 0.0015,
      bevelSize: 0.0014,
      bevelSegments: 3,
      curveSegments: 20
    })
  );
  const clockBezelMesh = addShadowMesh(clockBody, clockBezelGeo, roseGoldMat);
  clockBezelMesh.position.z = 0.0218;

  // Warm ivory rounded-rectangular dial face with planar normalized UVs
  const faceW = 0.110;
  const faceH = 0.080;
  const clockFaceGeo = trackGeo(new THREE.ShapeGeometry(makeRoundedRectShape(faceW, faceH, 0.0165), 20));
  const faceUv = clockFaceGeo.attributes.uv;
  const facePos = clockFaceGeo.attributes.position;
  if (faceUv && facePos) {
    for (let i = 0; i < faceUv.count; i++) {
      faceUv.setXY(i, facePos.getX(i) / faceW + 0.5, facePos.getY(i) / faceH + 0.5);
    }
    faceUv.needsUpdate = true;
  }

  const clockFaceMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#F4EDE2',
      map: params.clockFaceMap,
      normalMap: params.frontWallTextures.paperNormalMap,
      normalScale: new THREE.Vector2(0.12, 0.12),
      roughness: 0.80,
      metalness: 0.0,
      specularIntensity: 0.12,
      envMapIntensity: 0.22
    })
  );
  const clockFace = new THREE.Mesh(clockFaceGeo, clockFaceMat);
  clockFace.position.z = 0.0226;
  clockFace.receiveShadow = true;
  clockBody.add(clockFace);

  // Realistic tapered vintage hands (warm metallic rose-bronze hour/minute + rose-gold sweep second)
  const handMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#5F3842',
      roughness: 0.26,
      metalness: 0.68
    })
  );

  const buildTaperedClockHand = (
    tipLen: number,
    tailLen: number,
    baseHalfW: number,
    tipHalfW: number,
    thickness: number
  ) => {
    const hs = new THREE.Shape();
    hs.moveTo(-baseHalfW * 0.75, -tailLen);
    hs.lineTo(baseHalfW * 0.75, -tailLen);
    hs.lineTo(baseHalfW, 0.002);
    hs.lineTo(tipHalfW, tipLen - 0.003);
    hs.lineTo(0, tipLen);
    hs.lineTo(-tipHalfW, tipLen - 0.003);
    hs.lineTo(-baseHalfW, 0.002);
    hs.closePath();
    return trackGeo(
      new THREE.ExtrudeGeometry(hs, {
        depth: thickness,
        bevelEnabled: true,
        bevelThickness: 0.00035,
        bevelSize: 0.00025,
        bevelSegments: 2
      })
    );
  };

  const hourHand = new THREE.Object3D();
  hourHand.position.z = 0.0240;
  const hMesh = addShadowMesh(
    hourHand,
    buildTaperedClockHand(0.0215, 0.0052, 0.0021, 0.0009, 0.0010),
    handMat,
    { cast: true, receive: false }
  );
  hMesh.position.z = -0.0005;
  clockBody.add(hourHand);

  const minuteHand = new THREE.Object3D();
  minuteHand.position.z = 0.0253;
  const mMesh = addShadowMesh(
    minuteHand,
    buildTaperedClockHand(0.0305, 0.0068, 0.0016, 0.00065, 0.0009),
    handMat,
    { cast: true, receive: false }
  );
  mMesh.position.z = -0.00045;
  clockBody.add(minuteHand);

  const secondHand = new THREE.Object3D();
  secondHand.position.z = 0.0265;
  const sMesh = addShadowMesh(
    secondHand,
    buildTaperedClockHand(0.0325, 0.0085, 0.0008, 0.00032, 0.00065),
    roseGoldMat,
    { cast: false, receive: false }
  );
  sMesh.position.z = -0.0003;
  const sCounterweight = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0018, 0.0018, 0.0009, 14)),
    roseGoldMat
  );
  sCounterweight.rotation.x = Math.PI / 2;
  sCounterweight.position.y = -0.0072;
  secondHand.add(sCounterweight);
  clockBody.add(secondHand);

  // Brushed rose-gold center collet & pin
  const centerCollet = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0038, 0.0044, 0.0038, 20)),
    roseGoldMat
  );
  centerCollet.rotation.x = Math.PI / 2;
  centerCollet.position.z = 0.0256;
  clockBody.add(centerCollet);

  const centerPin = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0026, 16, 12)), roseGoldMat);
  centerPin.position.z = 0.0273;
  clockBody.add(centerPin);

  // Subtle low-glare clear rounded-rectangular crystal lens seated inside bezel rim
  const clockCrystalMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FBF7F2',
      transparent: true,
      opacity: 0.048,
      roughness: 0.20,
      metalness: 0.0,
      ior: 1.48,
      reflectivity: 0.25,
      specularIntensity: 0.28,
      clearcoat: 0.24,
      clearcoatRoughness: 0.20,
      envMapIntensity: 0.30,
      depthWrite: false
    })
  );
  const clockGlass = new THREE.Mesh(
    trackGeo(new THREE.ShapeGeometry(makeRoundedRectShape(clockBezelInnerW, clockBezelInnerH, 0.016), 20)),
    clockCrystalMat
  );
  clockGlass.position.z = 0.0282;
  clockBody.add(clockGlass);

  // =========================================================
  // 10. GLOSSY IVORY CERAMIC MUG, ESPRESSO & ANIMATED STEAM
  // =========================================================
  const mugGroup = new THREE.Group();
  mugGroup.position.set(0.57, 0.76, -0.34);
  mugGroup.rotation.y = -0.35;
  root.add(mugGroup);

  addContactShadow(mugGroup, 0, 0.002, 0, 0.068, 0.068, 0.52);

  // Turned beveled warm-taupe oak coaster with recessed center & natural cork inlay
  const coasterPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.051, 0),
    new THREE.Vector2(0.055, 0.0022),
    new THREE.Vector2(0.056, 0.0072),
    new THREE.Vector2(0.0535, 0.0086),
    new THREE.Vector2(0.0455, 0.0084),
    new THREE.Vector2(0.0435, 0.0056),
    new THREE.Vector2(0, 0.0056)
  ];
  addShadowMesh(mugGroup, trackGeo(new THREE.LatheGeometry(coasterPts, 40)), warmTaupeMat);

  const corkPadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: params.surfaceTextures.corkMap,
      normalMap: params.surfaceTextures.corkNormalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: params.surfaceTextures.corkRoughnessMap,
      roughness: 0.90,
      metalness: 0.0
    })
  );
  const coasterInlay = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.0422, 0.0422, 0.0008, 36)),
    corkPadMat
  );
  coasterInlay.position.y = 0.0058;
  mugGroup.add(coasterInlay);

  // High-gloss ivory porcelain glaze & matte unglazed bisque foot ring
  const glossyIvoryMugMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FAF4EB',
      normalMap: params.surfaceTextures.ceramicGlazeNormalMap,
      normalScale: new THREE.Vector2(0.07, 0.07),
      roughness: 0.12,
      metalness: 0.02,
      clearcoat: 0.92,
      clearcoatRoughness: 0.05,
      ior: 1.52,
      envMapIntensity: 1.05
    })
  );
  const bisqueFootMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#E5D9CC', roughness: 0.88, metalness: 0.0 })
  );

  // Unglazed foot ring seated cleanly on the coaster inlay (y = 0.0062)
  const mugFootPts = [
    new THREE.Vector2(0, 0.0062),
    new THREE.Vector2(0.0305, 0.0062),
    new THREE.Vector2(0.0322, 0.0088),
    new THREE.Vector2(0.0315, 0.0110),
    new THREE.Vector2(0, 0.0110)
  ];
  addShadowMesh(mugGroup, trackGeo(new THREE.LatheGeometry(mugFootPts, 44)), bisqueFootMat);

  // Sculpted glazed tulip mug profile with smooth 3.5mm rounded drinking rim & concave interior
  const mugPts = [
    new THREE.Vector2(0.0312, 0.0096),
    new THREE.Vector2(0.0345, 0.0125),
    new THREE.Vector2(0.0392, 0.024),
    new THREE.Vector2(0.0416, 0.044),
    new THREE.Vector2(0.0406, 0.068),
    new THREE.Vector2(0.0408, 0.088),
    new THREE.Vector2(0.0422, 0.0985),
    new THREE.Vector2(0.0408, 0.1014),
    new THREE.Vector2(0.0386, 0.1018),
    new THREE.Vector2(0.0365, 0.1006),
    new THREE.Vector2(0.0352, 0.0972),
    new THREE.Vector2(0.0340, 0.0860),
    new THREE.Vector2(0.0332, 0.0560),
    new THREE.Vector2(0.0305, 0.0250),
    new THREE.Vector2(0.0220, 0.0175),
    new THREE.Vector2(0, 0.0165)
  ];
  addShadowMesh(mugGroup, trackGeo(new THREE.LatheGeometry(mugPts, 48)), glossyIvoryMugMat);

  // Ergonomic swept oval-section ear handle with smoothly flared ceramic roots
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0365, 0.084, 0),
    new THREE.Vector3(0.0510, 0.085, 0),
    new THREE.Vector3(0.0645, 0.077, 0),
    new THREE.Vector3(0.0675, 0.058, 0),
    new THREE.Vector3(0.0620, 0.039, 0),
    new THREE.Vector3(0.0495, 0.029, 0),
    new THREE.Vector3(0.0355, 0.028, 0)
  ]);
  addShadowMesh(
    mugGroup,
    trackGeo(createSculptedMugHandleGeometry(handleCurve, 36, 16)),
    glossyIvoryMugMat
  );

  // Glossy hot coffee with rich espresso/crema texture + surface-tension meniscus ring
  const coffeeLiquidMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: params.coffeeMap,
      roughness: 0.05,
      metalness: 0.02,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      ior: 1.34,
      envMapIntensity: 1.15
    })
  );
  const coffeeSurface = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(MUG_DIMENSIONS.coffeeRadius, 40)),
    coffeeLiquidMat
  );
  coffeeSurface.rotation.x = -Math.PI / 2;
  coffeeSurface.position.y = MUG_DIMENSIONS.coffeeSurfaceY;
  mugGroup.add(coffeeSurface);

  const meniscusMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#C7926A',
      roughness: 0.08,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05
    })
  );
  const coffeeMeniscus = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(MUG_DIMENSIONS.coffeeRadius - 0.0005, 0.0011, 10, 40)),
    meniscusMat
  );
  coffeeMeniscus.rotation.x = Math.PI / 2;
  coffeeMeniscus.position.y = MUG_DIMENSIONS.coffeeSurfaceY + 0.0003;
  mugGroup.add(coffeeMeniscus);

  // 3 thin, gently curved warm-white steam wisps rising continuously above the coffee surface
  const steamGroup = new THREE.Group();
  mugGroup.add(steamGroup);

  const wispRibbons: {
    group: THREE.Group;
    material: THREE.MeshBasicMaterial;
    geometries: THREE.PlaneGeometry[];
    basePositions: Float32Array[];
  }[] = [];

  for (let i = 0; i < STEAM_WISP_COUNT; i++) {
    const wispHolder = new THREE.Group();
    steamGroup.add(wispHolder);

    const wMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: params.steamWispMap,
        color: '#FFFDF9',
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide
      })
    );

    const geos: THREE.PlaneGeometry[] = [];
    const bases: Float32Array[] = [];
    // Two slim crossed strips per wisp (60 deg apart) so thin curved vapor stays 3D from every camera angle
    [0, Math.PI / 3].forEach((rotY) => {
      const geo = trackGeo(new THREE.PlaneGeometry(0.030, 0.078, 2, 18));
      geo.translate(0, 0.039, 0); // anchor bottom edge right above coffee surface
      const posAttr = geo.attributes.position as THREE.BufferAttribute;
      bases.push(new Float32Array(posAttr.array as Float32Array));
      geos.push(geo);

      const strip = new THREE.Mesh(geo, wMat);
      strip.rotation.y = rotY;
      wispHolder.add(strip);
    });

    wispRibbons.push({
      group: wispHolder,
      material: wMat,
      geometries: geos,
      basePositions: bases
    });
  }

  const updateMugSteam = (elapsedSec: number) => {
    for (let i = 0; i < wispRibbons.length; i++) {
      const st = computeSteamWispState(i, elapsedSec, wispRibbons.length);
      const ribbon = wispRibbons[i];
      ribbon.group.position.set(st.offsetX, st.offsetY, st.offsetZ);
      ribbon.group.scale.set(st.scaleX, st.scaleY, st.scaleX);
      ribbon.group.rotation.y = i * 1.15 + st.rotation;
      ribbon.material.opacity = st.opacity;

      for (let g = 0; g < ribbon.geometries.length; g++) {
        const geo = ribbon.geometries[g];
        const base = ribbon.basePositions[g];
        const posAttr = geo.attributes.position as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        for (let v = 0; v < posAttr.count; v++) {
          const ix = v * 3;
          const bx = base[ix];
          const by = base[ix + 1];
          const bz = base[ix + 2];
          const t = Math.max(0, Math.min(1, by / 0.078));
          const wave = Math.sin(t * 4.2 - elapsedSec * 1.55 + i * 2.1 + g * 0.7) * (0.0012 + t * 0.0046);
          const waveZ = Math.cos(t * 3.4 - elapsedSec * 1.18 + i * 1.7) * (0.0008 + t * 0.0032);
          arr[ix] = bx + wave;
          arr[ix + 1] = by;
          arr[ix + 2] = bz + waveZ;
        }
        posAttr.needsUpdate = true;
      }
    }
  };
  updateMugSteam(2.15);

  // =========================================================
  // 11. FLUTED CERAMIC PEN STAND & DETAILED STATIONERY (Movable Cup + Pullable Items)
  // =========================================================
  const penCupGroup = new THREE.Group();
  penCupGroup.position.set(0.80, 0.76, -0.22);
  root.add(penCupGroup);

  const penCupShadow = addContactShadow(penCupGroup, 0, 0.002, 0, 0.058, 0.058, 0.52);
  const penCupHitMeshes: THREE.Object3D[] = [];

  // Stepped ivory ceramic glazed foot & top collar + soft sage (#A7B39A) fluted main cylinder
  const cupFootPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.0365, 0),
    new THREE.Vector2(0.0388, 0.0025),
    new THREE.Vector2(0.0394, 0.011),
    new THREE.Vector2(0.0332, 0.011),
    new THREE.Vector2(0.0326, 0.014),
    new THREE.Vector2(0, 0.014)
  ];
  penCupHitMeshes.push(
    addShadowMesh(penCupGroup, trackGeo(new THREE.LatheGeometry(cupFootPts, 40)), ceramicIvoryMat)
  );

  // Brushed rose-gold accent collar above foot
  const cupGoldRing = addShadowMesh(
    penCupGroup,
    trackGeo(new THREE.TorusGeometry(0.0394, 0.0011, 10, 40)),
    roseGoldMat
  );
  cupGoldRing.rotation.x = Math.PI / 2;
  cupGoldRing.position.y = 0.0112;
  penCupHitMeshes.push(cupGoldRing);

  // Soft sage ceramic vessel body + smooth cream glazed rim lip
  const cupBodyPts = [
    new THREE.Vector2(0.0392, 0.0115),
    new THREE.Vector2(0.0402, 0.062),
    new THREE.Vector2(0.0406, 0.111),
    new THREE.Vector2(0.0390, 0.1145),
    new THREE.Vector2(0.0358, PEN_CUP_DIMENSIONS.rimY),
    new THREE.Vector2(0.0334, 0.114),
    new THREE.Vector2(0.0326, 0.109),
    new THREE.Vector2(0.0326, 0.014),
    new THREE.Vector2(0, 0.014)
  ];
  penCupHitMeshes.push(
    addShadowMesh(penCupGroup, trackGeo(new THREE.LatheGeometry(cupBodyPts, 42)), ceramicSageMat)
  );

  // Smooth cream glazed top lip collar ring
  const cupTopRim = addShadowMesh(
    penCupGroup,
    trackGeo(new THREE.TorusGeometry(0.0368, 0.0038, 12, 42)),
    ceramicIvoryMat
  );
  cupTopRim.rotation.x = Math.PI / 2;
  cupTopRim.position.y = 0.1132;
  penCupHitMeshes.push(cupTopRim);

  // 28 sculpted vertical 3D ceramic flutes catching natural specular highlights & grooves
  const fluteGeo = trackGeo(new THREE.CylinderGeometry(0.0022, 0.0021, 0.095, 10));
  const fluteCount = 28;
  for (let f = 0; f < fluteCount; f++) {
    const angle = (f / fluteCount) * Math.PI * 2;
    const flute = addShadowMesh(penCupGroup, fluteGeo, ceramicSageMat);
    flute.position.set(Math.cos(angle) * 0.0408, 0.0615, Math.sin(angle) * 0.0408);
    penCupHitMeshes.push(flute);
  }

  // Soft interior bottom shadow pad so deep well reads naturally recessed
  const cupInner = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.0324, 28)),
    darkRecessMat
  );
  cupInner.rotation.x = -Math.PI / 2;
  cupInner.position.y = 0.0145;
  penCupGroup.add(cupInner);

  const rawWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: '#DEC09A', roughness: 0.78, metalness: 0.0 }));
  const graphiteMat = trackMat(new THREE.MeshStandardMaterial({ color: '#2B2629', roughness: 0.36, metalness: 0.42 }));
  const eraserMat = trackMat(new THREE.MeshStandardMaterial({ color: '#E8BFC8', roughness: 0.80, metalness: 0.0 }));
  const blushGripMat = trackMat(new THREE.MeshStandardMaterial({ color: '#E8BFC8', roughness: 0.72, metalness: 0.02 }));
  const lacquerRoseMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#B57688',
      roughness: 0.22,
      metalness: 0.06,
      clearcoat: 0.82,
      clearcoatRoughness: 0.12
    })
  );
  const creamBarrelMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#F5EDE4',
      roughness: 0.24,
      metalness: 0.04,
      clearcoat: 0.68,
      clearcoatRoughness: 0.15
    })
  );

  // Shaved cedar wood + graphite point Lathe profile for sharpened pencils
  const woodTipPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.0038, 0),
    new THREE.Vector2(0.0035, 0.002),
    new THREE.Vector2(0.0014, 0.0145),
    new THREE.Vector2(0, 0.0145)
  ];
  const pencilWoodTipGeo = trackGeo(new THREE.LatheGeometry(woodTipPts, 16));
  const pencilLeadGeo = trackGeo(new THREE.ConeGeometry(0.0014, 0.0068, 14));
  const pencilFerruleRingGeo = trackGeo(new THREE.TorusGeometry(0.00395, 0.00045, 8, 18));

  const stationeryLabelMap: Record<string, string> = {
    'pencil-dusty-rose': 'Dusty-Rose Pencil',
    'pencil-ivory': 'Ivory Pencil',
    'click-pen-cream': 'Cream Ballpoint Pen',
    'capped-pen-rose': 'Rose Rollerball Pen',
    'mechanical-pencil-gold': 'Drafting Mechanical Pencil',
    'brass-ruler': 'Rose-Gold Scale Ruler'
  };

  const stationeryHandles: MovablePropHandle[] = [];

  const registerStationeryHandle = (
    outerGroup: THREE.Group,
    innerGroup: THREE.Group,
    spec: (typeof STATIONERY_ITEMS_SPEC)[number],
    extraCupRotY = 0
  ) => {
    const flatShadowMat = trackMat(
      new THREE.MeshBasicMaterial({
        map: params.contactShadowMap,
        transparent: true,
        opacity: 0.34,
        depthWrite: false
      })
    );
    const flatShadow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(Math.max(0.022, spec.outerRadius * 4.6), spec.length * 1.08)),
      flatShadowMat
    );
    // When outerGroup lies flat via rotation.x = +PI/2, local -Z faces world +Y (up)
    flatShadow.rotation.x = Math.PI;
    flatShadow.position.set(0, 0, spec.outerRadius - 0.0012);
    flatShadow.visible = false;
    outerGroup.add(flatShadow);

    const dir = new THREE.Vector3(spec.tiltX, spec.length, spec.tiltZ).normalize();
    const snapToCup = () => {
      penCupGroup.attach(outerGroup);
      outerGroup.rotation.order = 'XYZ';
      innerGroup.position.set(0, 0, 0);
      outerGroup.position.set(spec.baseX, spec.baseY, spec.baseZ);
      outerGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      if (extraCupRotY !== 0) outerGroup.rotateY(extraCupRotY);
      flatShadow.visible = false;
    };

    const setDeskFlatPose = (deskY: number) => {
      if (outerGroup.parent !== root) {
        root.attach(outerGroup);
      }
      innerGroup.position.set(0, -spec.length * 0.5, 0);
      outerGroup.rotation.order = 'YXZ';
      outerGroup.rotation.x = Math.PI / 2;
      outerGroup.rotation.z = 0;
      outerGroup.position.y = deskY + spec.outerRadius;
      flatShadow.visible = true;
    };

    snapToCup();

    const hitMeshes = innerGroup.children.slice();
    const isRuler = spec.kind === 'ruler';
    stationeryHandles.push({
      meta: {
        id: `stationery-${spec.id}`,
        label: stationeryLabelMap[spec.id] ?? spec.id,
        kind: 'stationery',
        radius: isRuler ? 0.011 : spec.outerRadius,
        halfW: isRuler ? 0.011 : spec.outerRadius,
        halfD: spec.length * 0.5,
        height: spec.outerRadius * 2,
        rotatable: true,
        defaultX: penCupGroup.position.x + spec.baseX,
        defaultY: penCupGroup.position.y + spec.baseY,
        defaultZ: penCupGroup.position.z + spec.baseZ,
        defaultRotY: 0.35
      },
      group: outerGroup,
      hitMeshes,
      highlightMaterials: [],
      shadowMesh: flatShadow,
      snapToCup,
      setDeskFlatPose
    });
  };

  // Helper: Sharpened Hexagonal Wooden Pencil (origin at bottom of eraser)
  const buildDetailedPencil = (
    spec: (typeof STATIONERY_ITEMS_SPEC)[number],
    barrelMat: THREE.Material
  ) => {
    const outer = new THREE.Group();
    const pg = new THREE.Group();
    outer.add(pg);
    const eraserH = 0.009;
    const ferruleH = 0.012;
    const tipH = 0.021;
    const barrelLen = spec.length - eraserH - ferruleH - tipH;

    // Beveled pink eraser at bottom
    const eraser = addShadowMesh(
      pg,
      trackGeo(new THREE.CylinderGeometry(0.0035, 0.0034, eraserH, 16)),
      eraserMat
    );
    eraser.position.y = eraserH / 2;

    // Brass / rose-gold ferrule with double crimp ribs
    const ferrule = addShadowMesh(
      pg,
      trackGeo(new THREE.CylinderGeometry(0.0039, 0.0038, ferruleH, 16)),
      roseGoldMat
    );
    ferrule.position.y = eraserH + ferruleH / 2;
    [eraserH + 0.0032, eraserH + 0.0086].forEach((ry) => {
      const rib = new THREE.Mesh(pencilFerruleRingGeo, champagneMat);
      rib.rotation.x = Math.PI / 2;
      rib.position.y = ry;
      pg.add(rib);
    });

    // Crisp 6-sided hexagonal painted barrel
    const barrel = addShadowMesh(
      pg,
      trackGeo(new THREE.CylinderGeometry(0.0038, 0.0038, barrelLen, 6)),
      barrelMat
    );
    barrel.position.y = eraserH + ferruleH + barrelLen / 2;

    // Shaved cedar wood collar + cone + sharp metallic graphite tip
    const woodCone = addShadowMesh(pg, pencilWoodTipGeo, rawWoodMat);
    woodCone.position.y = eraserH + ferruleH + barrelLen;

    const leadTip = addShadowMesh(pg, pencilLeadGeo, graphiteMat);
    leadTip.position.y = eraserH + ferruleH + barrelLen + 0.0145 + 0.0032;

    registerStationeryHandle(outer, pg, spec);
  };

  // Helper: Premium Click Ballpoint Pen (Cream & Rose Gold, tip down or clicker up)
  const buildClickBallpointPen = (spec: (typeof STATIONERY_ITEMS_SPEC)[number]) => {
    const outer = new THREE.Group();
    const pg = new THREE.Group();
    outer.add(pg);
    const L = spec.length;

    // Lower brushed rose-gold writing cone + tiny ballpoint tip resting inside cup
    const noseCone = addShadowMesh(
      pg,
      trackGeo(new THREE.CylinderGeometry(0.0044, 0.0014, 0.018, 18)),
      roseGoldMat
    );
    noseCone.position.y = 0.011;
    const tipPin = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.0011, 0.0005, 0.004, 10)),
      graphiteMat
    );
    tipPin.position.y = 0.002;
    pg.add(tipPin);

    // Tactile matte blush grip section with 4 micro grip rings
    const grip = addShadowMesh(
      pg,
      trackGeo(new THREE.CylinderGeometry(0.0047, 0.0045, 0.032, 18)),
      blushGripMat
    );
    grip.position.y = 0.036;
    for (let r = 0; r < 4; r++) {
      const ring = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.00465, 0.00035, 8, 20)),
        roseGoldMat
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.025 + r * 0.0065;
      pg.add(ring);
    }

    // Center rose-gold accent collar + glossy cream upper barrel
    const midBand = addShadowMesh(
      pg,
      trackGeo(new THREE.CylinderGeometry(0.0049, 0.0048, 0.0045, 18)),
      roseGoldMat
    );
    midBand.position.y = 0.054;

    const upperLen = L - 0.068;
    const upperBarrel = addShadowMesh(
      pg,
      trackGeo(new THREE.CylinderGeometry(0.0044, 0.0048, upperLen, 18)),
      creamBarrelMat
    );
    upperBarrel.position.y = 0.056 + upperLen / 2;

    // Rose-gold clip collar + contoured pocket clip + top clicker plunger
    const clipCollar = addShadowMesh(
      pg,
      trackGeo(new THREE.CylinderGeometry(0.0046, 0.0046, 0.0055, 18)),
      roseGoldMat
    );
    clipCollar.position.y = L - 0.014;

    const clipArm = addShadowMesh(
      pg,
      trackGeo(new THREE.BoxGeometry(0.0016, 0.036, 0.0030)),
      champagneMat
    );
    clipArm.position.set(0.0053, L - 0.031, 0);
    const clipBall = addShadowMesh(pg, trackGeo(new THREE.SphereGeometry(0.0016, 10, 10)), champagneMat);
    clipBall.position.set(0.0050, L - 0.049, 0);

    const plunger = addShadowMesh(
      pg,
      trackGeo(new THREE.CylinderGeometry(0.0028, 0.0032, 0.010, 14)),
      champagneMat
    );
    plunger.position.y = L - 0.005;

    registerStationeryHandle(outer, pg, spec);
  };

  // Helper: Capped Dusty-Rose Lacquered Roller Pen with Champagne Trim
  const buildCappedPen = (spec: (typeof STATIONERY_ITEMS_SPEC)[number]) => {
    const outer = new THREE.Group();
    const pg = new THREE.Group();
    outer.add(pg);
    const L = spec.length;

    const lowerLen = L * 0.56;
    const lowerBody = addShadowMesh(
      pg,
      trackGeo(new THREE.CylinderGeometry(0.0048, 0.0036, lowerLen, 18)),
      lacquerRoseMat
    );
    lowerBody.position.y = lowerLen / 2 + 0.002;

    const capRing = addShadowMesh(
      pg,
      trackGeo(new THREE.CylinderGeometry(0.0054, 0.0054, 0.0042, 20)),
      champagneMat
    );
    capRing.position.y = lowerLen + 0.004;

    const capLen = L - lowerLen - 0.010;
    const capBody = addShadowMesh(
      pg,
      trackGeo(new THREE.CylinderGeometry(0.0047, 0.0053, capLen, 20)),
      lacquerRoseMat
    );
    capBody.position.y = lowerLen + 0.006 + capLen / 2;

    const finial = addShadowMesh(
      pg,
      trackGeo(new THREE.CylinderGeometry(0.0038, 0.0048, 0.005, 18)),
      champagneMat
    );
    finial.position.y = L - 0.0025;

    const clipBar = addShadowMesh(
      pg,
      trackGeo(new THREE.BoxGeometry(0.0018, 0.038, 0.0032)),
      champagneMat
    );
    clipBar.position.set(0.0057, L - 0.026, 0);

    registerStationeryHandle(outer, pg, spec);
  };

  // Helper: Minimalist Cream & Rose-Gold Drafting Mechanical Pencil
  const buildMechanicalPencil = (spec: (typeof STATIONERY_ITEMS_SPEC)[number]) => {
    const outer = new THREE.Group();
    const pg = new THREE.Group();
    outer.add(pg);
    const L = spec.length;

    const lowerLen = L - 0.044;
    const barrel = addShadowMesh(
      pg,
      trackGeo(new THREE.CylinderGeometry(0.0036, 0.0036, lowerLen, 12)),
      creamBarrelMat
    );
    barrel.position.y = lowerLen / 2 + 0.002;

    // Knurled rose-gold upper grip & tapered precision drafting tip pointing upward
    const grip = addShadowMesh(
      pg,
      trackGeo(new THREE.CylinderGeometry(0.0040, 0.0040, 0.024, 16)),
      roseGoldMat
    );
    grip.position.y = lowerLen + 0.014;

    const stepCone = addShadowMesh(
      pg,
      trackGeo(new THREE.CylinderGeometry(0.0012, 0.0039, 0.012, 14)),
      champagneMat
    );
    stepCone.position.y = lowerLen + 0.032;

    const needleSleeve = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.0007, 0.0007, 0.0055, 8)),
      champagneMat
    );
    needleSleeve.position.y = L - 0.003;
    pg.add(needleSleeve);

    const lead = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.0004, 0.0004, 0.0028, 8)),
      graphiteMat
    );
    lead.position.y = L;
    pg.add(lead);

    const clip = addShadowMesh(
      pg,
      trackGeo(new THREE.BoxGeometry(0.0014, 0.028, 0.0024)),
      roseGoldMat
    );
    clip.position.set(0.0044, lowerLen - 0.018, 0);

    registerStationeryHandle(outer, pg, spec);
  };

  const rulerMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: params.rulerMap, roughness: 0.28, metalness: 0.72 })
  );

  for (const item of STATIONERY_ITEMS_SPEC) {
    if (item.id === 'pencil-dusty-rose') {
      buildDetailedPencil(item, dustyRoseMat);
    } else if (item.id === 'pencil-ivory') {
      buildDetailedPencil(item, creamBarrelMat);
    } else if (item.kind === 'click-pen') {
      buildClickBallpointPen(item);
    } else if (item.kind === 'capped-pen') {
      buildCappedPen(item);
    } else if (item.kind === 'mechanical-pencil') {
      buildMechanicalPencil(item);
    } else if (item.kind === 'ruler') {
      const outer = new THREE.Group();
      const rg = new THREE.Group();
      outer.add(rg);
      const ruler = addShadowMesh(
        rg,
        trackGeo(new THREE.BoxGeometry(0.020, item.length, 0.0026)),
        rulerMat
      );
      ruler.position.y = item.length / 2;
      registerStationeryHandle(outer, rg, item, 0.45);
    }
  }

  // =========================================================
  // 12. PREMIUM OVER-EAR WIRELESS HEADPHONES
  //     (Sculpted Blush-Pink, Cream Leatherette & Brushed Rose-Gold)
  // =========================================================
  const headphonesGroup = new THREE.Group();
  headphonesGroup.position.set(0.58, 0.76, -0.14);
  headphonesGroup.rotation.y = -0.52;
  root.add(headphonesGroup);

  addContactShadow(headphonesGroup, 0, 0.002, 0, 0.125, 0.105, 0.50);

  const hpBlushShellMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#E8BFC8',
      normalMap: params.surfaceTextures.brushedMetalNormalMap,
      normalScale: new THREE.Vector2(0.08, 0.08),
      roughness: 0.24,
      metalness: 0.46,
      anisotropy: 0.32,
      clearcoat: 0.34,
      clearcoatRoughness: 0.18
    })
  );
  const hpCreamPlateMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#C98F9F',
      normalMap: params.surfaceTextures.brushedMetalNormalMap,
      normalScale: new THREE.Vector2(0.10, 0.10),
      roughness: 0.28,
      metalness: 0.18,
      clearcoat: 0.30,
      clearcoatRoughness: 0.20
    })
  );
  const hpCollarCreamMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#F5EDE4',
      roughness: 0.34,
      metalness: 0.04,
      clearcoat: 0.24,
      clearcoatRoughness: 0.24
    })
  );
  const hpCushionMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#F5EDE4',
      normalMap: params.surfaceTextures.leatheretteNormalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: params.surfaceTextures.leatheretteRoughnessMap,
      roughness: 0.68,
      metalness: 0.0,
      sheen: 0.70,
      sheenRoughness: 0.62,
      sheenColor: new THREE.Color('#FFFBF5')
    })
  );
  const hpBandLeatherMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#C98F9F',
      normalMap: params.surfaceTextures.leatheretteNormalMap,
      normalScale: new THREE.Vector2(0.36, 0.36),
      roughnessMap: params.surfaceTextures.leatheretteRoughnessMap,
      roughness: 0.50,
      metalness: 0.03,
      sheen: 0.32,
      sheenColor: new THREE.Color('#FCEAF0')
    })
  );
  const hpMeshDriverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: params.surfaceTextures.acousticMeshMap,
      normalMap: params.surfaceTextures.acousticMeshNormalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.88,
      metalness: 0.05
    })
  );

  // Rotate body into natural desk-resting pose where local +Z points straight DOWN to desk (y=0.76)
  // Cushion front sits at local z = +0.022, so hpBody.position.y = 0.022 grounds pads flush at y=0.
  const hpBody = new THREE.Group();
  hpBody.position.set(0, 0.022, 0.018);
  hpBody.rotation.x = Math.PI / 2;
  headphonesGroup.add(hpBody);

  // Outer pillowed anodized blush ear-cup shell
  const cupOuterShape = makeRoundedRectShape(0.068, 0.090, 0.032);
  const cupShellGeo = trackGeo(
    new THREE.ExtrudeGeometry(cupOuterShape, {
      depth: 0.015,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.005,
      bevelSegments: 5
    })
  );

  // Outer chamfered rose-gold trim ring framing the cream acoustic emblem plate
  const trimOuterShape = makeRoundedRectShape(0.056, 0.076, 0.026);
  const trimHole = new THREE.Path();
  {
    const hw = 0.0235;
    const hh = 0.0335;
    const r = 0.021;
    trimHole.moveTo(-hw + r, -hh);
    trimHole.quadraticCurveTo(-hw, -hh, -hw, -hh + r);
    trimHole.lineTo(-hw, hh - r);
    trimHole.quadraticCurveTo(-hw, hh, -hw + r, hh);
    trimHole.lineTo(hw - r, hh);
    trimHole.quadraticCurveTo(hw, hh, hw, hh - r);
    trimHole.lineTo(hw, -hh + r);
    trimHole.quadraticCurveTo(hw, -hh, hw - r, -hh);
    trimHole.lineTo(-hw + r, -hh);
    trimOuterShape.holes.push(trimHole);
  }
  const cupTrimGeo = trackGeo(
    new THREE.ExtrudeGeometry(trimOuterShape, {
      depth: 0.0022,
      bevelEnabled: true,
      bevelThickness: 0.0007,
      bevelSize: 0.0007,
      bevelSegments: 2
    })
  );

  const cupPlateShape = makeRoundedRectShape(0.047, 0.067, 0.021);
  const cupPlateGeo = trackGeo(
    new THREE.ExtrudeGeometry(cupPlateShape, {
      depth: 0.0022,
      bevelEnabled: true,
      bevelThickness: 0.0008,
      bevelSize: 0.0008,
      bevelSegments: 3
    })
  );

  // Plush beveled oval memory-foam ear cushion (extruded oval ring -> rounded pillow profile)
  const cushionOuterShape = makeRoundedRectShape(0.064, 0.086, 0.030);
  const cushionHole = new THREE.Path();
  {
    const hw = 0.017;
    const hh = 0.027;
    const r = 0.015;
    cushionHole.moveTo(-hw + r, -hh);
    cushionHole.quadraticCurveTo(-hw, -hh, -hw, -hh + r);
    cushionHole.lineTo(-hw, hh - r);
    cushionHole.quadraticCurveTo(-hw, hh, -hw + r, hh);
    cushionHole.lineTo(hw - r, hh);
    cushionHole.quadraticCurveTo(hw, hh, hw, hh - r);
    cushionHole.lineTo(hw, -hh + r);
    cushionHole.quadraticCurveTo(hw, -hh, hw - r, -hh);
    cushionHole.lineTo(-hw + r, -hh);
    cushionOuterShape.holes.push(cushionHole);
  }
  const cushionGeo = trackGeo(
    new THREE.ExtrudeGeometry(cushionOuterShape, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.0055,
      bevelSegments: 6
    })
  );

  const driverShape = makeRoundedRectShape(0.044, 0.064, 0.020);
  const driverGeo = trackGeo(new THREE.ShapeGeometry(driverShape));

  [-0.060, 0.060].forEach((cx, idx) => {
    const dir = idx === 0 ? -1 : 1;
    const cupGroup = new THREE.Group();
    cupGroup.position.set(cx, -0.040, 0);
    // Subtle natural 3 deg toe-in so cups nest naturally on the desk
    cupGroup.rotation.y = dir * -0.04;
    hpBody.add(cupGroup);

    // Anodized blush aluminum outer cup shell (z = -0.021 .. 0.006)
    const shell = addShadowMesh(cupGroup, cupShellGeo, hpBlushShellMat);
    shell.position.z = -0.016;

    // Brushed rose-gold chamfered bezel trim & cream acoustic outer cap
    const bezel = addShadowMesh(cupGroup, cupTrimGeo, roseGoldMat);
    bezel.position.z = -0.0228;
    const plate = addShadowMesh(cupGroup, cupPlateGeo, hpCreamPlateMat);
    plate.position.z = -0.0226;

    // Plush cream memory-foam ear cushion (front pillow touches local z = +0.022)
    const cushion = addShadowMesh(cupGroup, cushionGeo, hpCushionMat);
    cushion.position.z = 0.008;

    // Recessed acoustic mesh driver baffle & subtle rose-gold inner seam
    const driver = new THREE.Mesh(driverGeo, hpMeshDriverMat);
    driver.position.z = 0.0055;
    cupGroup.add(driver);

    // Physical cup hardware controls
    if (idx === 1) {
      // Knurled-style rose-gold volume crown dial on right cup top-rear edge
      const crownStem = addShadowMesh(
        cupGroup,
        trackGeo(new THREE.CylinderGeometry(0.0038, 0.0038, 0.004, 16)),
        champagneMat
      );
      crownStem.rotation.z = Math.PI / 2;
      crownStem.position.set(0.038, 0.018, -0.010);

      const crownCap = addShadowMesh(
        cupGroup,
        trackGeo(new THREE.CylinderGeometry(0.0058, 0.0058, 0.0048, 22)),
        roseGoldMat
      );
      crownCap.rotation.z = Math.PI / 2;
      crownCap.position.set(0.041, 0.018, -0.010);

      // Flush rose-gold ANC / mode pill button
      const ancBtn = addShadowMesh(
        cupGroup,
        trackGeo(new THREE.CapsuleGeometry(0.0022, 0.007, 4, 10)),
        roseGoldMat
      );
      ancBtn.position.set(0.038, -0.002, -0.010);
    }

    // Dual rose-gold swivel pivot caps bolted onto cup shoulders + C-shaped Yoke Fork
    [-0.036, 0.036].forEach((sideX) => {
      const pivotCap = addShadowMesh(
        cupGroup,
        trackGeo(new THREE.CylinderGeometry(0.0048, 0.0048, 0.0042, 16)),
        roseGoldMat
      );
      pivotCap.rotation.z = Math.PI / 2;
      pivotCap.position.set(sideX + Math.sign(sideX) * 0.003, -0.004, -0.010);
    });

    const yokeLeftCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx - 0.039, -0.044, -0.010),
      new THREE.Vector3(cx - 0.041, -0.012, -0.010),
      new THREE.Vector3(cx - 0.025, 0.014, -0.010),
      new THREE.Vector3(cx, 0.022, -0.010)
    ]);
    const yokeRightCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + 0.039, -0.044, -0.010),
      new THREE.Vector3(cx + 0.041, -0.012, -0.010),
      new THREE.Vector3(cx + 0.025, 0.014, -0.010),
      new THREE.Vector3(cx, 0.022, -0.010)
    ]);
    addShadowMesh(hpBody, trackGeo(new THREE.TubeGeometry(yokeLeftCurve, 14, 0.0028, 10, false)), roseGoldMat);
    addShadowMesh(hpBody, trackGeo(new THREE.TubeGeometry(yokeRightCurve, 14, 0.0028, 10, false)), roseGoldMat);

    // Yoke hub collar + telescoping rose-gold slider stem into headband end-cap
    const yokeHub = addShadowMesh(
      hpBody,
      trackGeo(new THREE.CylinderGeometry(0.0054, 0.0054, 0.010, 16)),
      hpCollarCreamMat
    );
    yokeHub.position.set(cx, 0.024, -0.010);

    const sliderCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx, 0.028, -0.010),
      new THREE.Vector3(cx + dir * 0.001, 0.048, -0.010),
      new THREE.Vector3(cx * 0.90, 0.068, -0.010)
    ]);
    addShadowMesh(hpBody, trackGeo(new THREE.TubeGeometry(sliderCurve, 12, 0.0036, 12, false)), champagneMat);

    const endCap = addShadowMesh(
      hpBody,
      trackGeo(new THREE.CylinderGeometry(0.0082, 0.0068, 0.012, 16)),
      roseGoldMat
    );
    endCap.position.set(cx * 0.90, 0.069, -0.010);
    endCap.rotation.z = dir * 0.24;
  });

  // Contoured 22mm-wide blush headband arch + brushed rose-gold edge trim + plush cream crown pad
  const buildArchShape = (
    rOuterX: number,
    rOuterY: number,
    rInnerX: number,
    rInnerY: number,
    yCenter: number,
    startRatio = 0.11,
    endRatio = 0.89
  ) => {
    const s = new THREE.Shape();
    const steps = 28;
    const startA = Math.PI * startRatio;
    const endA = Math.PI * endRatio;
    for (let i = 0; i <= steps; i++) {
      const a = startA + (i / steps) * (endA - startA);
      const px = Math.cos(a) * rOuterX;
      const py = yCenter + Math.sin(a) * rOuterY;
      if (i === 0) s.moveTo(px, py);
      else s.lineTo(px, py);
    }
    for (let i = steps; i >= 0; i--) {
      const a = startA + (i / steps) * (endA - startA);
      const px = Math.cos(a) * rInnerX;
      const py = yCenter + Math.sin(a) * rInnerY;
      s.lineTo(px, py);
    }
    s.closePath();
    return s;
  };

  // Outer blush leather-wrapped spring headband strap
  const bandStrapGeo = trackGeo(
    new THREE.ExtrudeGeometry(buildArchShape(0.062, 0.072, 0.055, 0.065, 0.052, 0.11, 0.89), {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.0018,
      bevelSize: 0.0014,
      bevelSegments: 3
    })
  );
  const bandStrap = addShadowMesh(hpBody, bandStrapGeo, hpBandLeatherMat);
  bandStrap.position.z = -0.021;

  // Plush cream memory-foam cushion nestled cleanly along the crown arch
  const innerPadGeo = trackGeo(
    new THREE.ExtrudeGeometry(buildArchShape(0.0555, 0.0655, 0.0475, 0.0575, 0.052, 0.21, 0.79), {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.0032,
      bevelSize: 0.0022,
      bevelSegments: 4
    })
  );
  const innerPad = addShadowMesh(hpBody, innerPadGeo, hpCushionMat);
  innerPad.position.z = -0.018;

  // Brushed rose-gold edge trim rails along front & back edges of the headband
  const railPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 20; i++) {
    const a = Math.PI * (0.89 - (i / 20) * 0.78);
    railPts.push(new THREE.Vector3(Math.cos(a) * 0.0595, 0.052 + Math.sin(a) * 0.0695, 0));
  }
  const railCurve = new THREE.CatmullRomCurve3(railPts);
  const railGeo = trackGeo(new THREE.TubeGeometry(railCurve, 26, 0.0016, 8, false));
  [-0.0215, 0.0015].forEach((rz) => {
    const rail = addShadowMesh(hpBody, railGeo, roseGoldMat);
    rail.position.z = rz;
  });

  // =========================================================
  // 13. STACKED HARDCOVER BOOKS (Individually Movable + Crisp Covers & Spines)
  // =========================================================
  const pagesMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: params.bookPagesMap,
      normalMap: params.frontWallTextures.paperNormalMap,
      normalScale: new THREE.Vector2(0.16, 0.16),
      roughness: 0.88,
      metalness: 0.0
    })
  );

  interface DeskBookSpec {
    id: string;
    label: string;
    stackOrder: number;
    baseY: number;
    w: number;
    h: number;
    d: number;
    rotY: number;
    coverMat: THREE.Material;
    coverSet: { coverMap: THREE.Texture; spineMap: THREE.Texture };
  }

  const deskBookSpecs: DeskBookSpec[] = [
    {
      id: 'desk-book-1',
      label: 'Algorithms & Data Structures',
      stackOrder: 0,
      baseY: 0.76,
      w: 0.215,
      h: 0.032,
      d: 0.155,
      rotY: 0.24,
      coverMat: deepMauveMat,
      coverSet: params.deskBookCovers.book1
    },
    {
      id: 'desk-book-2',
      label: 'Designing Interfaces',
      stackOrder: 1,
      baseY: 0.792,
      w: 0.195,
      h: 0.028,
      d: 0.142,
      rotY: 0.15,
      coverMat: bookSageMat,
      coverSet: params.deskBookCovers.book2
    },
    {
      id: 'desk-book-3',
      label: 'Cloud Architecture',
      stackOrder: 2,
      baseY: 0.820,
      w: 0.178,
      h: 0.023,
      d: 0.130,
      rotY: 0.30,
      coverMat: bookIvoryMat,
      coverSet: params.deskBookCovers.book3
    }
  ];

  const deskBookHandles: MovablePropHandle[] = deskBookSpecs.map((spec) => {
    const bg = new THREE.Group();
    bg.position.set(-0.76, spec.baseY, -0.22);
    bg.rotation.y = spec.rotY;
    root.add(bg);

    const bookShadow = addContactShadow(
      bg,
      0,
      0.0012,
      0,
      spec.w * 0.62,
      spec.d * 0.68,
      spec.stackOrder === 0 ? 0.48 : 0.26
    );

    const boardT = 0.0035;
    const centerY = spec.h * 0.5;

    const topFaceTexturedMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#FFFFFF',
        map: spec.coverSet.coverMap,
        normalMap: params.frontWallTextures.bookClothNormalMap,
        normalScale: new THREE.Vector2(0.22, 0.22),
        roughness: 0.74,
        metalness: 0.02,
        sheen: 0.18,
        sheenRoughness: 0.72,
        sheenColor: new THREE.Color('#FFF8F4')
      })
    );
    const spinePlateMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        map: spec.coverSet.spineMap,
        roughness: 0.55,
        metalness: 0.06
      })
    );

    // Top & bottom overhanging hardcover boards (crisp printed cover on +Y face)
    const topCover = addShadowMesh(
      bg,
      trackGeo(new THREE.BoxGeometry(spec.w, boardT, spec.d)),
      [spec.coverMat, spec.coverMat, topFaceTexturedMat, spec.coverMat, spec.coverMat, spec.coverMat]
    );
    topCover.position.y = spec.h - boardT / 2;

    const botCover = addShadowMesh(
      bg,
      trackGeo(new THREE.BoxGeometry(spec.w, boardT, spec.d)),
      spec.coverMat
    );
    botCover.position.y = boardT / 2;

    // Rounded spine on left edge (-X) + crisp planar spine title plate
    const spine = addShadowMesh(
      bg,
      trackGeo(new THREE.CylinderGeometry(spec.h / 2, spec.h / 2, spec.d, 14)),
      spec.coverMat
    );
    spine.rotation.x = Math.PI / 2;
    spine.scale.set(0.45, 1, 1);
    spine.position.set(-spec.w / 2 + 0.004, centerY, 0);

    const spinePlate = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(spec.d * 0.80, spec.h * 0.70)),
      spinePlateMat
    );
    spinePlate.rotation.y = -Math.PI / 2;
    spinePlate.position.set(-spec.w / 2 - 0.0036, centerY, 0);
    bg.add(spinePlate);

    // Tactile spine binding raised cords framing the title plate cleanly
    [-spec.d * 0.44, spec.d * 0.44].forEach((sz) => {
      const rib = addShadowMesh(
        bg,
        trackGeo(new THREE.BoxGeometry(0.0022, spec.h * 0.72, 0.0045)),
        roseGoldMat
      );
      rib.position.set(-spec.w / 2 - 0.0012, centerY, sz);
    });

    // Cream woven headbands at both ends of the spine
    [-spec.d * 0.5 + 0.004, spec.d * 0.5 - 0.004].forEach((hz) => {
      const hb = addShadowMesh(
        bg,
        trackGeo(new THREE.BoxGeometry(0.0045, spec.h - boardT * 2.2, 0.004)),
        creamNotebookMat
      );
      hb.position.set(-spec.w / 2 + 0.006, centerY, hz);
    });

    // Recessed lined page block
    const pages = addShadowMesh(
      bg,
      trackGeo(new THREE.BoxGeometry(spec.w - 0.012, spec.h - boardT * 2, spec.d - 0.010)),
      pagesMat
    );
    pages.position.set(0.003, centerY, 0);

    return {
      meta: {
        id: spec.id,
        label: spec.label,
        kind: 'book',
        radius: Math.hypot(spec.w, spec.d) * 0.42,
        halfW: spec.w * 0.5,
        halfD: spec.d * 0.5,
        height: spec.h,
        rotatable: true,
        defaultX: -0.76,
        defaultY: spec.baseY,
        defaultZ: -0.22,
        defaultRotY: spec.rotY,
        stackOrder: spec.stackOrder
      },
      group: bg,
      hitMeshes: [topCover, botCover, spine, spinePlate, pages],
      highlightMaterials: [],
      shadowMesh: bookShadow
    };
  });

  // =========================================================
  // 14. CLOUD COMPUTING STUDY NOTES (2 Individually Movable Physical Sheets)
  // =========================================================
  const paperSideMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ECE4D8', roughness: 0.9, metalness: 0.0 }));
  const sheet2Mat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: params.cloudNotes.sheet2,
      normalMap: params.frontWallTextures.paperNormalMap,
      normalScale: new THREE.Vector2(0.14, 0.14),
      roughness: 0.94,
      metalness: 0.0
    })
  );
  const sheet1Mat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: params.cloudNotes.sheet1,
      normalMap: params.frontWallTextures.paperNormalMap,
      normalScale: new THREE.Vector2(0.14, 0.14),
      roughness: 0.94,
      metalness: 0.0
    })
  );

  // Sheet 2 underneath (Public/Private/Hybrid Cloud Deployment Notes)
  const notesSheet2Group = new THREE.Group();
  notesSheet2Group.position.set(-0.514, 0.76, -0.168);
  notesSheet2Group.rotation.y = 0.16;
  root.add(notesSheet2Group);
  const sheet2Shadow = addContactShadow(notesSheet2Group, 0, 0.0005, 0, 0.105, 0.142, 0.24);
  const sheet2Mesh = addShadowMesh(
    notesSheet2Group,
    trackGeo(new THREE.BoxGeometry(0.18, 0.0012, 0.25)),
    [paperSideMat, paperSideMat, sheet2Mat, paperSideMat, paperSideMat, paperSideMat],
    { cast: false, receive: true }
  );
  sheet2Mesh.position.set(0, 0.0012, 0);

  // Sheet 1 on top (Cloud Architecture, IaaS/PaaS/SaaS & Client-Server Flow)
  const notesSheet1Group = new THREE.Group();
  notesSheet1Group.position.set(-0.478, 0.7618, -0.186);
  notesSheet1Group.rotation.y = -0.07;
  root.add(notesSheet1Group);
  const sheet1Shadow = addContactShadow(notesSheet1Group, 0, 0.0004, 0, 0.105, 0.142, 0.26);
  const sheet1Mesh = addShadowMesh(
    notesSheet1Group,
    trackGeo(new THREE.BoxGeometry(0.18, 0.0012, 0.25)),
    [paperSideMat, paperSideMat, sheet1Mat, paperSideMat, paperSideMat, paperSideMat],
    { cast: true, receive: true }
  );
  sheet1Mesh.position.set(0, 0.0012, 0);

  // Delicate rose-gold paperclip gripping top-left edge of top study sheet
  const clipHolder = new THREE.Group();
  clipHolder.position.set(-0.056, 0.0011, -0.114);
  clipHolder.rotation.y = 0.18;
  sheet1Mesh.add(clipHolder);
  const paperClipLoop = addShadowMesh(
    clipHolder,
    trackGeo(new THREE.TorusGeometry(0.0065, 0.00055, 8, 18, Math.PI * 1.65)),
    roseGoldMat,
    { cast: false, receive: true }
  );
  paperClipLoop.rotation.x = Math.PI / 2;
  paperClipLoop.scale.set(0.55, 1.5, 1);

  // =========================================================
  // 15. REALISTIC FICUS-STYLE INDOOR PLANTS (Branching + 3D Leaves + Soil)
  // =========================================================
  const curvedLeafGeo = safeComputeTangents(trackGeo(createCurvedLeafGeometry()));

  const buildRealisticFicusPlant = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    potRadius: number,
    potHeight: number,
    scaleFactor: number
  ) => {
    const pg = new THREE.Group();
    pg.position.set(x, y, z);
    parent.add(pg);

    // Ceramic saucer beneath pot
    const saucerPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(potRadius * 0.84, 0),
      new THREE.Vector2(potRadius * 0.92, potHeight * 0.08),
      new THREE.Vector2(potRadius * 0.87, potHeight * 0.08),
      new THREE.Vector2(potRadius * 0.78, potHeight * 0.02),
      new THREE.Vector2(0, potHeight * 0.02)
    ];
    addShadowMesh(pg, trackGeo(new THREE.LatheGeometry(saucerPts, 28)), ceramicIvoryMat);

    // Tapered ivory ceramic planter with realistic rim thickness
    const potPts = [
      new THREE.Vector2(0, potHeight * 0.025),
      new THREE.Vector2(potRadius * 0.74, potHeight * 0.025),
      new THREE.Vector2(potRadius, potHeight * 0.95),
      new THREE.Vector2(potRadius * 1.04, potHeight),
      new THREE.Vector2(potRadius * 0.92, potHeight),
      new THREE.Vector2(potRadius * 0.87, potHeight * 0.78),
      new THREE.Vector2(0, potHeight * 0.78)
    ];
    addShadowMesh(pg, trackGeo(new THREE.LatheGeometry(potPts, 28)), ceramicIvoryMat);

    // Textured potting soil mound inside rim
    const soil = addShadowMesh(
      pg,
      trackGeo(new THREE.SphereGeometry(potRadius * 0.89, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42)),
      soilMat
    );
    soil.scale.y = 0.25;
    soil.position.y = potHeight * 0.77;

    // Branching woody stems + secondary twigs + petiole-attached curved 3D veined leaves
    const branchConfigs = [
      { az: 0.4, lean: 0.22, h: potHeight * 1.55, leafCount: 5 },
      { az: 2.3, lean: 0.26, h: potHeight * 1.35, leafCount: 4 },
      { az: 4.3, lean: 0.20, h: potHeight * 1.45, leafCount: 5 }
    ];

    branchConfigs.forEach((b, bi) => {
      const basePos = new THREE.Vector3(Math.cos(b.az) * potRadius * 0.14, potHeight * 0.80, Math.sin(b.az) * potRadius * 0.14);
      const midPos = new THREE.Vector3(
        Math.cos(b.az) * potRadius * 0.45,
        potHeight * 0.82 + b.h * 0.52,
        Math.sin(b.az) * potRadius * 0.45
      );
      const topPos = new THREE.Vector3(
        Math.cos(b.az + 0.18) * potRadius * (0.65 + b.lean),
        potHeight * 0.82 + b.h,
        Math.sin(b.az + 0.18) * potRadius * (0.65 + b.lean)
      );

      const stemCurve = new THREE.CatmullRomCurve3([basePos, midPos, topPos]);
      addShadowMesh(
        pg,
        trackGeo(new THREE.TubeGeometry(stemCurve, 12, 0.0045 * scaleFactor, 8, false)),
        woodyStemMat
      );

      for (let li = 0; li < b.leafCount; li++) {
        const t = 0.35 + (li / Math.max(1, b.leafCount - 1)) * 0.65;
        const attachPt = stemCurve.getPoint(t);
        const leafAz = b.az + (li % 2 === 0 ? 1 : -1) * (0.7 + li * 0.42) + bi * 0.3;

        // Short curved petiole twig connecting stem to leaf base
        const leafBase = new THREE.Vector3(
          attachPt.x + Math.cos(leafAz) * 0.032 * scaleFactor,
          attachPt.y + 0.018 * scaleFactor,
          attachPt.z + Math.sin(leafAz) * 0.032 * scaleFactor
        );
        const petioleCurve = new THREE.CatmullRomCurve3([
          attachPt,
          attachPt.clone().lerp(leafBase, 0.5).add(new THREE.Vector3(0, 0.008 * scaleFactor, 0)),
          leafBase
        ]);
        addShadowMesh(
          pg,
          trackGeo(new THREE.TubeGeometry(petioleCurve, 6, 0.0018 * scaleFactor, 6, false)),
          greenStemMat
        );

        const leafMat = ficusLeafVariants[(li + bi) % ficusLeafVariants.length];
        const leafMesh = addShadowMesh(pg, curvedLeafGeo, leafMat);
        leafMesh.position.copy(leafBase);
        const lScale = scaleFactor * (0.68 + ((li + bi) % 3) * 0.14);
        leafMesh.scale.setScalar(lScale);
        leafMesh.rotation.order = 'YXZ';
        leafMesh.rotation.y = -leafAz + Math.PI / 2;
        leafMesh.rotation.x = 0.72 + (1 - t) * 0.25;
        leafMesh.rotation.z = ((li % 2 === 0 ? 1 : -1) * 0.12);
      }
    });

    return pg;
  };

  // Compact Desk Ficus (right-rear desk corner, movable on desk)
  const deskPlantGroup = new THREE.Group();
  deskPlantGroup.position.set(0.77, 0.76, -0.56);
  root.add(deskPlantGroup);
  const deskPlantShadow = addContactShadow(deskPlantGroup, 0, 0.0012, 0, 0.088, 0.088, 0.52);
  buildRealisticFicusPlant(deskPlantGroup, 0, 0, 0, 0.068, 0.115, 0.78);

  // Studio Corner Floor Ficus (left of desk near window)
  addContactShadow(root, -1.24, 0.016, -0.56, 0.24, 0.24, 0.58);
  buildRealisticFicusPlant(root, -1.24, 0, -0.56, 0.165, 0.30, 1.85);

  const movableProps: MovablePropHandle[] = [
    ...stationeryHandles,
    {
      meta: {
        id: 'desk-clock',
        label: 'Vintage Desk Clock',
        kind: 'solid',
        radius: 0.072,
        halfW: 0.072,
        halfD: 0.042,
        height: 0.132,
        rotatable: true,
        defaultX: -0.63,
        defaultY: 0.76,
        defaultZ: -0.44,
        defaultRotY: 0.28
      },
      group: clockGroup,
      hitMeshes: [clockGroup],
      highlightMaterials: []
    },
    {
      meta: {
        id: 'coffee-mug',
        label: 'Ceramic Coffee Mug & Coaster',
        kind: 'solid',
        radius: 0.068,
        halfW: 0.068,
        halfD: 0.068,
        height: 0.105,
        rotatable: true,
        defaultX: 0.57,
        defaultY: 0.76,
        defaultZ: -0.34,
        defaultRotY: -0.35
      },
      group: mugGroup,
      hitMeshes: [mugGroup],
      highlightMaterials: []
    },
    {
      meta: {
        id: 'headphones',
        label: 'Studio Wireless Headphones',
        kind: 'solid',
        radius: 0.102,
        halfW: 0.102,
        halfD: 0.095,
        height: 0.056,
        rotatable: true,
        defaultX: 0.58,
        defaultY: 0.76,
        defaultZ: -0.14,
        defaultRotY: -0.52
      },
      group: headphonesGroup,
      hitMeshes: [headphonesGroup],
      highlightMaterials: []
    },
    {
      meta: {
        id: 'pen-cup',
        label: 'Fluted Pen Cup',
        kind: 'solid',
        radius: 0.048,
        halfW: 0.048,
        halfD: 0.048,
        height: 0.118,
        rotatable: true,
        defaultX: 0.80,
        defaultY: 0.76,
        defaultZ: -0.22,
        defaultRotY: 0
      },
      group: penCupGroup,
      hitMeshes: penCupHitMeshes,
      highlightMaterials: [],
      shadowMesh: penCupShadow
    },
    {
      meta: {
        id: 'desk-plant',
        label: 'Desk Ficus Plant',
        kind: 'solid',
        radius: 0.072,
        halfW: 0.072,
        halfD: 0.072,
        height: 0.24,
        rotatable: true,
        defaultX: 0.77,
        defaultY: 0.76,
        defaultZ: -0.56,
        defaultRotY: 0
      },
      group: deskPlantGroup,
      hitMeshes: [deskPlantGroup],
      highlightMaterials: [],
      shadowMesh: deskPlantShadow
    },
    ...deskBookHandles,
    {
      meta: {
        id: 'notes-sheet-1',
        label: 'Cloud Computing Notes (Sheet 1)',
        kind: 'paper',
        radius: 0.075,
        halfW: 0.09,
        halfD: 0.125,
        height: 0.0014,
        rotatable: true,
        defaultX: -0.478,
        defaultY: 0.7618,
        defaultZ: -0.186,
        defaultRotY: -0.07
      },
      group: notesSheet1Group,
      hitMeshes: [sheet1Mesh, clipHolder],
      highlightMaterials: [],
      shadowMesh: sheet1Shadow
    },
    {
      meta: {
        id: 'notes-sheet-2',
        label: 'Cloud Deployment Notes (Sheet 2)',
        kind: 'paper',
        radius: 0.075,
        halfW: 0.09,
        halfD: 0.125,
        height: 0.0014,
        rotatable: true,
        defaultX: -0.514,
        defaultY: 0.76,
        defaultZ: -0.168,
        defaultRotY: 0.16
      },
      group: notesSheet2Group,
      hitMeshes: [sheet2Mesh],
      highlightMaterials: [],
      shadowMesh: sheet2Shadow
    }
  ];

  return {
    root,
    screenAnchor,
    monitorScreenMesh,
    lampGroup,
    lampShadeMesh,
    lampSpotLight,
    lampSpotTarget,
    lampPointLight,
    lampBulbMaterial,
    lampReflectorMaterial,
    lampIndicatorMaterial,
    lampSwitchPivot,
    lampInteractiveMaterials: [lampEnamelMat, lampRoseGoldMat],
    hourHand,
    minuteHand,
    secondHand,
    updateMugSteam,
    curtains: curtainsHandle,
    drawers,
    movableProps,
    interactiveTargets: [
      { mesh: computerGroup, id: 'monitor', label: 'Click computer to zoom in' },
      { mesh: lampGroup, id: 'lamp', label: formatLampTooltip(true) },
      { mesh: notesSheet1Group, id: 'notes', label: 'Cloud Computing Study Notes' },
      { mesh: headphonesGroup, id: 'headphones', label: 'Studio Wireless Headphones' }
    ],
    disposables: { geometries, materials, textures }
  };
}
