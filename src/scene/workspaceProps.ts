import * as THREE from 'three';
import { MAGIC_KB_SLOPE_RAD, MAGIC_KB_SPEC, MAGIC_KEYBOARD_KEYS, MagicKeyDef } from './keyboardLayout';
import {
  LAMP_BULB_EMISSIVE_HEX,
  LAMP_COLOR_HEX,
  LAMP_INDICATOR_ON_HEX,
  formatLampTooltip
} from './lampController';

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
  windowGlowMaterial: THREE.MeshBasicMaterial;
  hourHand: THREE.Object3D;
  minuteHand: THREE.Object3D;
  secondHand: THREE.Object3D;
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
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a contoured ergonomic wraparound backrest + integrated armrests
 * for the baby-pink studio swivel chair (smooth lofted shell, zero gaps).
 */
function createSculptedChairBackrestGeometry(): THREE.BufferGeometry {
  const arcSegs = 28;
  const heightSegs = 12;
  const thickSegs = 2; // 0 = outer face, 1 = inner cushion face

  // Parametric vertical cross-section across angular sweep theta ∈ [-1.72, +1.72]
  // theta = 0 is directly behind sitter (+Z local), ±1.72 sweeps forward to armrests (-Z local)
  const thetaMax = 1.72;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const rows = heightSegs + 1;
  const cols = arcSegs + 1;

  // Helper to evaluate point on inner or outer shell
  const evalShell = (u: number, v: number, isOuter: boolean): [number, number, number] => {
    const theta = (u - 0.5) * 2 * thetaMax; // -1.72 .. +1.72
    const absNorm = Math.abs(theta) / thetaMax; // 0 = back center, 1 = armrest tip

    // Height tapers smoothly from tall lumbar backrest (0.40m) down into rounded armrests
    const backHeight = 0.395;
    const armHeight = 0.155;
    const taper = Math.pow(absNorm, 1.75);
    const tipRound = absNorm > 0.84 ? Math.sqrt(Math.max(0.08, 1 - Math.pow((absNorm - 0.84) / 0.16, 2))) : 1.0;
    const localHeight = THREE.MathUtils.lerp(backHeight, armHeight, taper) * tipRound;

    // Base starts cleanly along seat outer rim and rises to localHeight
    const yBase = THREE.MathUtils.lerp(0.0, 0.045, taper) + (1 - tipRound) * 0.045;
    const y = yBase + v * localHeight;

    // Radius wraps cleanly around the sculpted seat cushion rim and flares gently outward
    const baseR = 0.246 + 0.018 * Math.sin(absNorm * Math.PI * 0.85);
    const flareR = v * 0.028 * (1 - 0.4 * taper);
    const tipPinch = 1 - 0.58 * Math.pow(absNorm, 6);
    const thickness =
      THREE.MathUtils.lerp(0.054, 0.040, taper) * tipPinch * (0.76 + 0.24 * Math.sin(v * Math.PI));
    const r = baseR + flareR + (isOuter ? thickness * 0.5 : -thickness * 0.5);

    const x = Math.sin(theta) * r;
    const z = Math.cos(theta) * r;

    // Subtle lumbar pillow bulge on inner back face
    const lumbarPush = !isOuter ? -Math.sin(v * Math.PI) * (1 - taper) * 0.016 : 0;
    return [x, y, z + lumbarPush];
  };

  // Build closed solid ring-grid: wrap v around [inner bottom -> inner top -> outer top -> outer bottom]
  const loopSegs = heightSegs * 2 + 2;
  for (let iu = 0; iu <= arcSegs; iu++) {
    const u = iu / arcSegs;
    for (let ip = 0; ip <= loopSegs; ip++) {
      let x = 0;
      let y = 0;
      let z = 0;
      if (ip <= heightSegs) {
        [x, y, z] = evalShell(u, ip / heightSegs, false);
      } else if (ip === heightSegs + 1) {
        const [ix, iy, iz] = evalShell(u, 1, false);
        const [ox, oy, oz] = evalShell(u, 1, true);
        x = (ix + ox) * 0.5;
        y = Math.max(iy, oy) + 0.010;
        z = (iz + oz) * 0.5;
      } else if (ip <= heightSegs * 2 + 1) {
        const vOut = 1 - (ip - (heightSegs + 2)) / heightSegs;
        [x, y, z] = evalShell(u, Math.max(0, vOut), true);
      } else {
        const [ix, iy, iz] = evalShell(u, 0, false);
        const [ox, oy, oz] = evalShell(u, 0, true);
        x = (ix + ox) * 0.5;
        y = (iy + oy) * 0.5 - 0.005;
        z = (iz + oz) * 0.5;
      }

      positions.push(x, y, z);
      uvs.push(u * 3, (ip / loopSegs) * 2);
    }
  }

  const stride = loopSegs + 1;
  for (let iu = 0; iu < arcSegs; iu++) {
    for (let ip = 0; ip < loopSegs; ip++) {
      const a = iu * stride + ip;
      const b = a + stride;
      const c = a + 1;
      const d = b + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  // Cap both rounded armrest noses with slight outward dome
  const capEnd = (iu: number, flip: boolean) => {
    const baseIdx = iu * stride;
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let ip = 0; ip < loopSegs; ip++) {
      cx += positions[(baseIdx + ip) * 3];
      cy += positions[(baseIdx + ip) * 3 + 1];
      cz += positions[(baseIdx + ip) * 3 + 2];
    }
    const centerIdx = positions.length / 3;
    positions.push(cx / loopSegs, cy / loopSegs, cz / loopSegs - 0.012);
    uvs.push(0.5, 0.5);
    for (let ip = 0; ip < loopSegs; ip++) {
      const next = (ip + 1) % loopSegs;
      if (flip) {
        indices.push(centerIdx, baseIdx + ip, baseIdx + next);
      } else {
        indices.push(centerIdx, baseIdx + next, baseIdx + ip);
      }
    }
  };
  capEnd(0, false);
  capEnd(arcSegs, true);

  void rows;
  void cols;
  void thickSegs;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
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

export function buildBlushWorkspace(params: {
  woodFloor: { map: THREE.Texture; bumpMap: THREE.Texture };
  deskTextures: { map: THREE.Texture; bumpMap: THREE.Texture; roughnessMap: THREE.Texture };
  boucle: { map: THREE.Texture; bumpMap: THREE.Texture; roughnessMap: THREE.Texture };
  curtains: { map: THREE.Texture; bumpMap: THREE.Texture };
  rugMap: THREE.Texture;
  clockFaceMap: THREE.Texture;
  editorialArtMap: THREE.Texture;
  botanicalArtMap: THREE.Texture;
  abstractArchArtMap: THREE.Texture;
  leafTextures: { map: THREE.Texture; bumpMap: THREE.Texture };
  soilTextures: { map: THREE.Texture; bumpMap: THREE.Texture };
  bookPagesMap: THREE.Texture;
  rulerMap: THREE.Texture;
  kbLegendsMap: THREE.Texture;
  cloudNotes: { sheet1: THREE.Texture; sheet2: THREE.Texture };
  contactShadowMap: THREE.Texture;
  monitorFallbackMap: THREE.Texture;
}): WorkspaceHandles {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [
    params.woodFloor.map,
    params.woodFloor.bumpMap,
    params.deskTextures.map,
    params.deskTextures.bumpMap,
    params.deskTextures.roughnessMap,
    params.boucle.map,
    params.boucle.bumpMap,
    params.boucle.roughnessMap,
    params.curtains.map,
    params.curtains.bumpMap,
    params.rugMap,
    params.clockFaceMap,
    params.editorialArtMap,
    params.botanicalArtMap,
    params.abstractArchArtMap,
    params.leafTextures.map,
    params.leafTextures.bumpMap,
    params.soilTextures.map,
    params.soilTextures.bumpMap,
    params.bookPagesMap,
    params.rulerMap,
    params.kbLegendsMap,
    params.cloudNotes.sheet1,
    params.cloudNotes.sheet2,
    params.contactShadowMap,
    params.monitorFallbackMap
  ];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Curated physically calibrated materials (varied roughness, metalness, sheen, clearcoat)
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#EDE0E4', roughness: 0.93, metalness: 0.0 })
  );
  const sideWallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#E8D8DF', roughness: 0.93, metalness: 0.0 })
  );
  const wainscotingMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#FAF5F1', roughness: 0.78, metalness: 0.02 })
  );
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: params.woodFloor.map,
      bumpMap: params.woodFloor.bumpMap,
      bumpScale: 0.008,
      roughness: 0.62,
      metalness: 0.03
    })
  );
  const deskWoodMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: params.deskTextures.map,
      bumpMap: params.deskTextures.bumpMap,
      bumpScale: 0.0025,
      roughnessMap: params.deskTextures.roughnessMap,
      roughness: 0.45,
      metalness: 0.02,
      clearcoat: 0.12,
      clearcoatRoughness: 0.36
    })
  );
  const blushApronMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#E2ABC0', roughness: 0.50, metalness: 0.03 })
  );
  const blushAluminumMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#EABFD0', roughness: 0.30, metalness: 0.48 })
  );
  const blushChassisMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#F0CAD7', roughness: 0.32, metalness: 0.36 })
  );
  const warmOakMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#DBC2B2', roughness: 0.64, metalness: 0.03 })
  );
  const roseGoldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#D8A89E', roughness: 0.22, metalness: 0.84 })
  );
  const champagneMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#E4C9BF', roughness: 0.24, metalness: 0.82 })
  );
  const matteWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#FAF7F5', roughness: 0.44, metalness: 0.02 })
  );
  const ceramicIvoryMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FAF4EE',
      roughness: 0.24,
      metalness: 0.04,
      clearcoat: 0.42,
      clearcoatRoughness: 0.18
    })
  );
  const ceramicBlushMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#F2CAD6',
      roughness: 0.26,
      metalness: 0.04,
      clearcoat: 0.38,
      clearcoatRoughness: 0.22
    })
  );
  const dustyRoseMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#C58295', roughness: 0.58, metalness: 0.03 })
  );
  const darkRecessMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#3E2B32', roughness: 0.65, metalness: 0.2 })
  );
  const woodyStemMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#6E5B4B', roughness: 0.84, metalness: 0.0 })
  );
  const greenStemMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#58785B', roughness: 0.65, metalness: 0.02 })
  );
  const ficusLeafMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: params.leafTextures.map,
      bumpMap: params.leafTextures.bumpMap,
      bumpScale: 0.004,
      roughness: 0.44,
      metalness: 0.02,
      side: THREE.DoubleSide
    })
  );
  const soilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: params.soilTextures.map,
      bumpMap: params.soilTextures.bumpMap,
      bumpScale: 0.012,
      roughness: 0.96,
      metalness: 0.0
    })
  );
  const contactShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: params.contactShadowMap,
      transparent: true,
      opacity: 0.58,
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

  // =========================================================
  // 1. ROOM ARCHITECTURE (Flush Wall-to-Desk Alignment)
  // =========================================================
  const roomGroup = new THREE.Group();
  root.add(roomGroup);

  const floor = addShadowMesh(roomGroup, trackGeo(new THREE.PlaneGeometry(5.6, 5.6)), floorMat, {
    cast: false,
    receive: true
  });
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 1.25;

  // Back wall brought forward to z = -0.90 so desk sits naturally against wall
  const backWall = addShadowMesh(roomGroup, trackGeo(new THREE.PlaneGeometry(5.6, 3.4)), wallMat, {
    cast: false,
    receive: true
  });
  backWall.position.set(0, 1.7, -0.90);

  const baseboard = addShadowMesh(
    roomGroup,
    trackGeo(new THREE.BoxGeometry(5.5, 0.14, 0.028)),
    wainscotingMat,
    { cast: false, receive: true }
  );
  baseboard.position.set(0, 0.07, -0.886);

  const wainscotPanel = addShadowMesh(
    roomGroup,
    trackGeo(new THREE.BoxGeometry(5.5, 0.92, 0.014)),
    wainscotingMat,
    { cast: false, receive: true }
  );
  wainscotPanel.position.set(0, 0.52, -0.892);

  // Subtle vertical wainscoting stiles for architectural craftsmanship
  for (let wx = -2.2; wx <= 2.21; wx += 0.55) {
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
    trackGeo(new THREE.BoxGeometry(5.5, 0.048, 0.036)),
    wainscotingMat,
    { cast: false, receive: true }
  );
  chairRail.position.set(0, 0.99, -0.882);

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

  // Soft woven area rug beneath desk & chair (y=0.014, zero z-fighting)
  const rugMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: params.rugMap,
      roughness: 0.94,
      metalness: 0.0
    })
  );
  const rug = addShadowMesh(
    roomGroup,
    trackGeo(new THREE.BoxGeometry(2.65, 0.014, 2.05)),
    rugMat,
    { cast: false, receive: true }
  );
  rug.position.set(0.08, 0.007, 0.16);

  // =========================================================
  // 2. WINDOW WITH NATURAL SHEER PLEATED CURTAINS
  // =========================================================
  const windowGroup = new THREE.Group();
  windowGroup.position.set(-1.76, 1.69, -0.26);
  roomGroup.add(windowGroup);

  const windowGlowMaterial = trackMat(new THREE.MeshBasicMaterial({ color: '#FFF7EF' }));
  const skyBackdrop = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.44, 1.72)), windowGlowMaterial);
  skyBackdrop.position.set(-0.06, 0, 0);
  skyBackdrop.rotation.y = Math.PI / 2;
  windowGroup.add(skyBackdrop);

  const frameDepth = 0.08;
  const topFrame = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(frameDepth, 0.07, 1.48)), wainscotingMat);
  topFrame.position.set(0, 0.835, 0);
  const botSill = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(0.14, 0.055, 1.56)), wainscotingMat);
  botSill.position.set(0.03, -0.84, 0);
  const leftJamb = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(frameDepth, 1.7, 0.07)), wainscotingMat);
  leftJamb.position.set(0, 0, -0.71);
  const rightJamb = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(frameDepth, 1.7, 0.07)), wainscotingMat);
  rightJamb.position.set(0, 0, 0.71);
  addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(0.038, 1.64, 0.032)), wainscotingMat);
  const hMullion = addShadowMesh(windowGroup, trackGeo(new THREE.BoxGeometry(0.038, 0.032, 1.4)), wainscotingMat);
  hMullion.position.set(0, 0.08, 0);

  // Brass curtain rod + finials + rings
  const curtainRod = addShadowMesh(
    windowGroup,
    trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 1.78, 16)),
    roseGoldMat
  );
  curtainRod.rotation.x = Math.PI / 2;
  curtainRod.position.set(0.095, 0.96, 0.04);

  [-0.85, 0.93].forEach((fz) => {
    const finial = addShadowMesh(windowGroup, trackGeo(new THREE.SphereGeometry(0.024, 16, 16)), roseGoldMat);
    finial.position.set(0.095, 0.96, fz);
  });

  const curtainMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: params.curtains.map,
      bumpMap: params.curtains.bumpMap,
      bumpScale: 0.004,
      roughness: 0.86,
      metalness: 0.0,
      sheen: 0.42,
      sheenRoughness: 0.7,
      sheenColor: new THREE.Color('#FFF8F5'),
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide
    })
  );

  const curtainPanelGeo = trackGeo(createDrapedCurtainGeometry(0.46, 2.58));
  const hemGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.035, 0.49));

  const addCurtainPanel = (zCenter: number) => {
    const cg = new THREE.Group();
    cg.position.set(0.115, -0.36, zCenter);
    windowGroup.add(cg);

    const drape = addShadowMesh(cg, curtainPanelGeo, curtainMat, { cast: true, receive: true });
    drape.rotation.y = Math.PI / 2;

    // Weighted stitched bottom hem bar near floor
    const hem = addShadowMesh(cg, hemGeo, curtainMat, { cast: false, receive: true });
    hem.position.set(0, -1.275, 0);

    // Gathered brass curtain rings along rod
    for (let r = 0; r < 6; r++) {
      const rz = -0.19 + (r / 5) * 0.38;
      const ring = addShadowMesh(
        windowGroup,
        trackGeo(new THREE.TorusGeometry(0.017, 0.0028, 8, 16)),
        roseGoldMat
      );
      ring.position.set(0.098, 0.955, zCenter + rz);
    }
  };
  addCurtainPanel(-0.48);
  addCurtainPanel(0.68);

  // =========================================================
  // 3. FLOATING WALL SHELVES & MITERED WALL FRAMES (z = -0.88)
  // =========================================================
  const buildWallShelf = (x: number, y: number, width: number) => {
    const sg = new THREE.Group();
    sg.position.set(x, y, -0.785);
    roomGroup.add(sg);

    const plank = addShadowMesh(sg, trackGeo(new THREE.BoxGeometry(width, 0.034, 0.21)), warmOakMat);
    plank.position.set(0, 0, 0);

    [-width * 0.34, width * 0.34].forEach((bx) => {
      const bracket = addShadowMesh(sg, trackGeo(new THREE.BoxGeometry(0.018, 0.068, 0.16)), roseGoldMat);
      bracket.position.set(bx, -0.05, -0.02);
    });
    return sg;
  };

  const upperShelf = buildWallShelf(-1.02, 1.94, 0.76);
  const vasePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.042, 0),
    new THREE.Vector2(0.054, 0.055),
    new THREE.Vector2(0.038, 0.13),
    new THREE.Vector2(0.025, 0.18),
    new THREE.Vector2(0.033, 0.20),
    new THREE.Vector2(0.022, 0.20)
  ];
  const shelfVase = addShadowMesh(upperShelf, trackGeo(new THREE.LatheGeometry(vasePts, 24)), ceramicBlushMat);
  shelfVase.position.set(-0.18, 0.017, 0.01);

  const sBook1 = addShadowMesh(upperShelf, trackGeo(new THREE.BoxGeometry(0.21, 0.032, 0.14)), ceramicIvoryMat);
  sBook1.position.set(0.14, 0.033, 0.01);
  const sBook2 = addShadowMesh(upperShelf, trackGeo(new THREE.BoxGeometry(0.18, 0.028, 0.13)), blushApronMat);
  sBook2.position.set(0.13, 0.063, 0.01);
  sBook2.rotation.y = 0.07;

  const lowerShelf = buildWallShelf(1.06, 1.88, 0.72);
  const miniPot = addShadowMesh(
    lowerShelf,
    trackGeo(new THREE.CylinderGeometry(0.052, 0.04, 0.095, 20)),
    ceramicIvoryMat
  );
  miniPot.position.set(0.15, 0.064, 0.01);
  const miniLeafGeo = trackGeo(createCurvedLeafGeometry());
  for (let i = 0; i < 6; i++) {
    const leaf = addShadowMesh(lowerShelf, miniLeafGeo, ficusLeafMat);
    const a = (i / 6) * Math.PI * 2;
    leaf.position.set(0.15 + Math.cos(a) * 0.015, 0.105, 0.01 + Math.sin(a) * 0.015);
    leaf.scale.setScalar(0.58);
    leaf.rotation.order = 'YXZ';
    leaf.rotation.y = a;
    leaf.rotation.x = 0.75 + (i % 2) * 0.22;
  }

  const miniArch = addShadowMesh(
    lowerShelf,
    trackGeo(new THREE.TorusGeometry(0.055, 0.013, 12, 24, Math.PI)),
    ceramicBlushMat
  );
  miniArch.position.set(-0.14, 0.017, 0.01);

  // Decorative wall frames with real outer molding thickness & subtle glass pane
  const frameGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.08,
      roughness: 0.08,
      clearcoat: 0.9,
      depthWrite: false
    })
  );

  const buildWallFrame = (x: number, y: number, w: number, h: number, artMap: THREE.Texture) => {
    const fg = new THREE.Group();
    fg.position.set(x, y, -0.888);
    roomGroup.add(fg);

    const railW = 0.022;
    const depth = 0.026;
    // Top, bottom, left, right frame rails
    const topRail = addShadowMesh(fg, trackGeo(new THREE.BoxGeometry(w, railW, depth)), warmOakMat);
    topRail.position.set(0, h / 2 - railW / 2, depth / 2);
    const botRail = addShadowMesh(fg, trackGeo(new THREE.BoxGeometry(w, railW, depth)), warmOakMat);
    botRail.position.set(0, -h / 2 + railW / 2, depth / 2);
    const leftRail = addShadowMesh(fg, trackGeo(new THREE.BoxGeometry(railW, h - railW * 2, depth)), warmOakMat);
    leftRail.position.set(-w / 2 + railW / 2, 0, depth / 2);
    const rightRail = addShadowMesh(fg, trackGeo(new THREE.BoxGeometry(railW, h - railW * 2, depth)), warmOakMat);
    rightRail.position.set(w / 2 - railW / 2, 0, depth / 2);

    // Recessed mat board + artwork print + subtle glass glaze
    const matBoard = addShadowMesh(fg, trackGeo(new THREE.BoxGeometry(w - railW * 2, h - railW * 2, 0.006)), ceramicIvoryMat, {
      cast: false,
      receive: true
    });
    matBoard.position.z = 0.008;

    const artMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: artMap, roughness: 0.56, metalness: 0.0 })
    );
    const artMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w - 0.086, h - 0.086)), artMat);
    artMesh.position.z = 0.0125;
    fg.add(artMesh);

    const glassMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w - railW * 2, h - railW * 2)), frameGlassMat);
    glassMesh.position.z = 0.022;
    fg.add(glassMesh);
  };

  buildWallFrame(-0.36, 1.94, 0.34, 0.45, params.botanicalArtMap);
  buildWallFrame(0.05, 1.99, 0.31, 0.41, params.abstractArchArtMap);
  buildWallFrame(0.45, 1.91, 0.29, 0.37, params.editorialArtMap);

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
  // Normalize UV scale across extruded painted wood top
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

  // 4 Tapered oak legs with brass ferrules (grounded flush at y=0)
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

    const ferrule = addShadowMesh(
      legGroup,
      trackGeo(new THREE.CylinderGeometry(0.0165, 0.0135, 0.08, 18)),
      roseGoldMat
    );
    ferrule.position.y = 0.04;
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
  const deskMatFeltMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#EFE1E5', roughness: 0.92, metalness: 0.0 })
  );
  const deskMatMesh = addShadowMesh(deskGroup, deskMatGeo, deskMatFeltMat, { cast: false, receive: true });
  deskMatMesh.position.set(0.055, 0.764, -0.205);

  // =========================================================
  // 5. REDESIGNED BABY-PINK UPHOLSTERED SWIVEL CHAIR
  //    (Angled slightly outward & visible in Desk View without blocking desk)
  // =========================================================
  const chairGroup = new THREE.Group();
  chairGroup.position.set(0.54, 0, 0.42);
  chairGroup.rotation.y = -0.72;
  root.add(chairGroup);

  const chairFabricMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: params.boucle.map,
      bumpMap: params.boucle.bumpMap,
      bumpScale: 0.006,
      roughnessMap: params.boucle.roughnessMap,
      roughness: 0.88,
      metalness: 0.0,
      sheen: 0.42,
      sheenRoughness: 0.68,
      sheenColor: new THREE.Color('#FFEFF4')
    })
  );

  addContactShadow(chairGroup, 0, 0.016, 0, 0.38, 0.38, 0.56);

  // Pneumatic stem, outer collar & under-seat tilt mechanism plate
  const stemInner = addShadowMesh(chairGroup, trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 18)), champagneMat);
  stemInner.position.y = 0.34;
  const stemOuter = addShadowMesh(chairGroup, trackGeo(new THREE.CylinderGeometry(0.028, 0.032, 0.19, 18)), champagneMat);
  stemOuter.position.y = 0.19;
  const seatBracket = addShadowMesh(chairGroup, trackGeo(new THREE.BoxGeometry(0.16, 0.026, 0.18)), champagneMat);
  seatBracket.position.set(0, 0.405, 0.02);

  const baseHub = addShadowMesh(chairGroup, trackGeo(new THREE.CylinderGeometry(0.044, 0.05, 0.044, 20)), champagneMat);
  baseHub.position.y = 0.096;

  // 5 Tapered star spokes + twin-wheel hooded casters grounded at y=0
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const arm = new THREE.Group();
    arm.rotation.y = angle;
    chairGroup.add(arm);

    const spoke = addShadowMesh(arm, trackGeo(new THREE.BoxGeometry(0.025, 0.02, 0.25)), champagneMat);
    spoke.position.set(0, 0.072, 0.13);
    spoke.rotation.x = 0.12;

    const casterStem = addShadowMesh(arm, trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.03, 10)), champagneMat);
    casterStem.position.set(0, 0.044, 0.245);

    const casterHood = addShadowMesh(
      arm,
      trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.032, 16, 1, false, -0.4, Math.PI * 1.2)),
      champagneMat
    );
    casterHood.rotation.z = Math.PI / 2;
    casterHood.position.set(0, 0.025, 0.245);

    [-0.011, 0.011].forEach((wx) => {
      const wheel = addShadowMesh(arm, trackGeo(new THREE.CylinderGeometry(0.023, 0.023, 0.011, 18)), matteWhiteMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.023, 0.245);
    });
  }

  // Contoured plush petal seat cushion (tapered rounded profile)
  const seatShape = makeRoundedRectShape(0.47, 0.45, 0.135);
  const seatGeo = trackGeo(
    new THREE.ExtrudeGeometry(seatShape, {
      depth: 0.056,
      bevelEnabled: true,
      bevelThickness: 0.026,
      bevelSize: 0.024,
      bevelSegments: 4,
      curveSegments: 24
    })
  );
  seatGeo.rotateX(Math.PI / 2);
  const seatMesh = addShadowMesh(chairGroup, seatGeo, chairFabricMat);
  seatMesh.position.set(0, 0.468, 0.01);

  // Seamless sculpted wraparound backrest + integrated armrests
  const backrestGeo = trackGeo(createSculptedChairBackrestGeometry());
  const backrestMesh = addShadowMesh(chairGroup, backrestGeo, chairFabricMat);
  backrestMesh.position.set(0, 0.44, 0.02);

  // =========================================================
  // 6. iMAC-INSPIRED BLUSH-PINK ALL-IN-ONE COMPUTER
  //    (Opaque rear shell, I/O ports, cable, front-only screen)
  // =========================================================
  const computerGroup = new THREE.Group();
  computerGroup.position.set(0, 0.76, -0.58);
  root.add(computerGroup);

  addContactShadow(computerGroup, 0, 0.002, -0.02, 0.17, 0.12, 0.46);

  const standFootShape = makeRoundedRectShape(0.26, 0.17, 0.022);
  const standFootGeo = trackGeo(
    new THREE.ExtrudeGeometry(standFootShape, {
      depth: 0.006,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.003,
      bevelSegments: 3
    })
  );
  standFootGeo.rotateX(Math.PI / 2);
  const standFoot = addShadowMesh(computerGroup, standFootGeo, blushAluminumMat);
  standFoot.position.set(0, 0.008, -0.02);

  // Tapered aluminum neck with authentic oval cable pass-through hole
  const neckShape = new THREE.Shape();
  neckShape.moveTo(-0.058, 0);
  neckShape.lineTo(0.058, 0);
  neckShape.lineTo(0.048, 0.28);
  neckShape.lineTo(-0.048, 0.28);
  neckShape.closePath();

  const cableHole = new THREE.Path();
  cableHole.absellipse(0, 0.095, 0.015, 0.032, 0, Math.PI * 2, true, 0);
  neckShape.holes.push(cableHole);

  const neckGeo = trackGeo(
    new THREE.ExtrudeGeometry(neckShape, {
      depth: 0.010,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 2
    })
  );
  const standNeck = addShadowMesh(computerGroup, neckGeo, blushAluminumMat);
  standNeck.position.set(0, 0.008, -0.088);
  standNeck.rotation.x = 0.20;

  const hingeBar = addShadowMesh(
    computerGroup,
    trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.10, 18)),
    roseGoldMat
  );
  hingeBar.rotation.z = Math.PI / 2;
  hingeBar.position.set(0, 0.285, -0.035);

  const monitorHead = new THREE.Group();
  monitorHead.position.set(0, 0.37, 0);
  monitorHead.rotation.x = -0.045;
  computerGroup.add(monitorHead);

  // Solid opaque sculpted iMac chassis (never double-sided)
  const bodyW = 1.11;
  const bodyH = 0.71;
  const bodyShape = makeRoundedRectShape(bodyW, bodyH, 0.024);
  const bodyGeo = trackGeo(
    new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.018,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 3
    })
  );
  const monitorBody = addShadowMesh(monitorHead, bodyGeo, blushChassisMat);
  monitorBody.position.set(0, 0, -0.016);

  // Sculpted rear details (clearly visible when orbiting behind desk)
  const rearBadge = addShadowMesh(
    monitorHead,
    trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.002, 28)),
    blushAluminumMat
  );
  rearBadge.rotation.x = Math.PI / 2;
  rearBadge.position.set(0, 0.03, -0.021);

  // Recessed rear I/O port bay + 4 Thunderbolt/USB-C ports
  const portBay = addShadowMesh(
    monitorHead,
    trackGeo(new THREE.BoxGeometry(0.20, 0.032, 0.005)),
    darkRecessMat
  );
  portBay.position.set(-0.26, -0.22, -0.019);
  for (let p = 0; p < 4; p++) {
    const port = addShadowMesh(
      monitorHead,
      trackGeo(new THREE.BoxGeometry(0.016, 0.007, 0.004)),
      champagneMat
    );
    port.position.set(-0.32 + p * 0.038, -0.22, -0.0205);
  }

  // Subtle rear intake ventilation louver slots along bottom rear edge
  for (let v = 0; v < 12; v++) {
    const vent = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.026, 0.003, 0.006)),
      darkRecessMat
    );
    vent.position.set(-0.22 + v * 0.04, -0.348, -0.008);
    monitorHead.add(vent);
  }

  // Magnetic rear power port + braided cable routed cleanly through stand cutout
  const powerPort = addShadowMesh(
    monitorHead,
    trackGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 18)),
    roseGoldMat
  );
  powerPort.rotation.x = Math.PI / 2;
  powerPort.position.set(0, -0.20, -0.021);

  const cableCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.17, -0.024),
    new THREE.Vector3(0, 0.135, -0.045),
    new THREE.Vector3(0, 0.10, -0.072),
    new THREE.Vector3(0, 0.02, -0.14),
    new THREE.Vector3(0, -0.01, -0.23)
  ]);
  const powerCable = addShadowMesh(
    computerGroup,
    trackGeo(new THREE.TubeGeometry(cableCurve, 24, 0.005, 10, false)),
    ceramicBlushMat
  );
  void powerCable;

  // Front ivory glass surround + iMac signature lower blush aluminum chin
  const bezelShape = makeRoundedRectShape(1.094, 0.692, 0.019);
  const frontBezel = new THREE.Mesh(
    trackGeo(new THREE.ShapeGeometry(bezelShape)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#FDF7F8', roughness: 0.2, metalness: 0.02 }))
  );
  frontBezel.position.set(0, 0, 0.0065);
  monitorHead.add(frontBezel);

  const chinShape = makeRoundedRectShape(1.094, 0.058, 0.012);
  const chinMesh = new THREE.Mesh(trackGeo(new THREE.ShapeGeometry(chinShape)), blushChassisMat);
  chinMesh.position.set(0, -0.315, 0.0072);
  monitorHead.add(chinMesh);

  // Webcam lens + glint
  const camDot = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.0055, 16)),
    darkRecessMat
  );
  camDot.position.set(0, 0.33, 0.0076);
  monitorHead.add(camDot);

  // CRITICAL: Screen mesh uses strictly THREE.FrontSide facing +Z ONLY (no rear bleed, no UV mirror)
  const screenMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: params.monitorFallbackMap,
      side: THREE.FrontSide,
      toneMapped: false
    })
  );
  const monitorScreenMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.04, 0.625)), screenMat);
  monitorScreenMesh.position.set(0, 0.022, 0.0085);
  monitorHead.add(monitorScreenMesh);

  // Subtle physical glass reflection overlay (1.5mm in front of screen mesh)
  const screenGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.06,
      roughness: 0.06,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      depthWrite: false,
      side: THREE.FrontSide
    })
  );
  const screenGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.076, 0.648)), screenGlassMat);
  screenGlass.position.set(0, 0.022, 0.0102);
  monitorHead.add(screenGlass);

  // Exact world-synced anchor for live interactive HTML CSS3DRenderer BlushOS desktop
  const screenAnchor = new THREE.Object3D();
  screenAnchor.position.set(0, 0.022, 0.0112);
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

  // Recessed anodized blush-rose key-well floor inside outer aluminum perimeter bezel
  const kbWellFloor = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(MAGIC_KB_SPEC.bodyWidth - 0.014, MAGIC_KB_SPEC.bodyDepth - 0.012)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#AD8A97', roughness: 0.72, metalness: 0.08 }))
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
      keyColor.set(k.accent ? '#F7E3EA' : '#FFFFFF');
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
      color: '#FAF7F5',
      roughness: 0.15,
      metalness: 0.0,
      clearcoat: 0.78,
      clearcoatRoughness: 0.11,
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

  addContactShadow(lampGroup, 0, 0.0018, 0, 0.105, 0.105, 0.50);

  // Dedicated lamp materials (isolated for crisp hover highlights & clearcoat fidelity)
  const lampEnamelMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#F2C9D5',
      roughness: 0.28,
      metalness: 0.05,
      clearcoat: 0.42,
      clearcoatRoughness: 0.20
    })
  );
  const lampRoseGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#DBA99D',
      roughness: 0.22,
      metalness: 0.85
    })
  );
  const lampRubberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#46323A',
      roughness: 0.82,
      metalness: 0.04
    })
  );
  const lampCordMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#C996A6',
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
  // 9. REFINED ANALOG CLOCK (Glass Lens + Brass Housing)
  // =========================================================
  const clockGroup = new THREE.Group();
  clockGroup.position.set(-0.63, 0.76, -0.44);
  clockGroup.rotation.y = 0.28;
  root.add(clockGroup);

  addContactShadow(clockGroup, 0, 0.002, 0, 0.078, 0.048, 0.44);

  const clockFoot = addShadowMesh(
    clockGroup,
    trackGeo(new THREE.BoxGeometry(0.084, 0.015, 0.042)),
    roseGoldMat
  );
  clockFoot.position.y = 0.0075;

  const clockBody = new THREE.Group();
  clockBody.position.set(0, 0.090, 0);
  clockBody.rotation.x = -0.10;
  clockGroup.add(clockBody);

  const clockRim = addShadowMesh(
    clockBody,
    trackGeo(new THREE.CylinderGeometry(0.076, 0.076, 0.034, 36)),
    roseGoldMat
  );
  clockRim.rotation.x = Math.PI / 2;

  const clockFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: params.clockFaceMap,
      roughness: 0.45,
      metalness: 0.02
    })
  );
  const clockFace = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.068, 36)), clockFaceMat);
  clockFace.position.z = 0.0175;
  clockBody.add(clockFace);

  const handMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4E2F3A', roughness: 0.28, metalness: 0.55 }));
  const secHandMat = trackMat(new THREE.MeshStandardMaterial({ color: '#C66D84', roughness: 0.28, metalness: 0.45 }));

  const hourHand = new THREE.Object3D();
  hourHand.position.z = 0.0195;
  const hMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.0045, 0.033, 0.002)), handMat);
  hMesh.position.y = 0.013;
  hourHand.add(hMesh);
  clockBody.add(hourHand);

  const minuteHand = new THREE.Object3D();
  minuteHand.position.z = 0.021;
  const mMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.0032, 0.046, 0.002)), handMat);
  mMesh.position.y = 0.019;
  minuteHand.add(mMesh);
  clockBody.add(minuteHand);

  const secondHand = new THREE.Object3D();
  secondHand.position.z = 0.0225;
  const sMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.0018, 0.052, 0.0015)), secHandMat);
  sMesh.position.y = 0.021;
  secondHand.add(sMesh);
  clockBody.add(secondHand);

  const centerPin = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0045, 12, 12)), roseGoldMat);
  centerPin.position.z = 0.0235;
  clockBody.add(centerPin);

  const clockGlass = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.068, 36)), frameGlassMat);
  clockGlass.position.z = 0.025;
  clockBody.add(clockGlass);

  // =========================================================
  // 10. GLAZED CERAMIC MUG ON BEVELED OAK COASTER
  // =========================================================
  const mugGroup = new THREE.Group();
  mugGroup.position.set(0.57, 0.76, -0.34);
  mugGroup.rotation.y = -0.35;
  root.add(mugGroup);

  addContactShadow(mugGroup, 0, 0.002, 0, 0.066, 0.066, 0.44);

  const coaster = addShadowMesh(
    mugGroup,
    trackGeo(new THREE.CylinderGeometry(0.054, 0.056, 0.007, 28)),
    warmOakMat
  );
  coaster.position.y = 0.0035;

  const mugPts = [
    new THREE.Vector2(0, 0.007),
    new THREE.Vector2(0.034, 0.007),
    new THREE.Vector2(0.041, 0.042),
    new THREE.Vector2(0.040, 0.098),
    new THREE.Vector2(0.037, 0.102),
    new THREE.Vector2(0.034, 0.098),
    new THREE.Vector2(0.033, 0.020),
    new THREE.Vector2(0, 0.020)
  ];
  addShadowMesh(mugGroup, trackGeo(new THREE.LatheGeometry(mugPts, 32)), ceramicIvoryMat);

  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.036, 0.082, 0),
    new THREE.Vector3(0.064, 0.080, 0),
    new THREE.Vector3(0.066, 0.056, 0),
    new THREE.Vector3(0.060, 0.034, 0),
    new THREE.Vector3(0.036, 0.030, 0)
  ]);
  addShadowMesh(mugGroup, trackGeo(new THREE.TubeGeometry(handleCurve, 20, 0.0062, 12, false)), ceramicIvoryMat);

  const coffeeSurface = new THREE.Mesh(
    trackGeo(new THREE.CircleGeometry(0.0335, 24)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#784E3E', roughness: 0.16, metalness: 0.06 }))
  );
  coffeeSurface.rotation.x = -Math.PI / 2;
  coffeeSurface.position.y = 0.086;
  mugGroup.add(coffeeSurface);

  // =========================================================
  // 11. DESIGNER CERAMIC STATIONERY ORGANISER + SHARPENED PENCILS
  // =========================================================
  const stationeryGroup = new THREE.Group();
  stationeryGroup.position.set(0.80, 0.76, -0.22);
  root.add(stationeryGroup);

  addContactShadow(stationeryGroup, 0, 0.002, 0, 0.056, 0.056, 0.44);

  const cupPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.035, 0),
    new THREE.Vector2(0.041, 0.058),
    new THREE.Vector2(0.043, 0.112),
    new THREE.Vector2(0.039, 0.115),
    new THREE.Vector2(0.035, 0.112),
    new THREE.Vector2(0.033, 0.012),
    new THREE.Vector2(0, 0.012)
  ];
  addShadowMesh(stationeryGroup, trackGeo(new THREE.LatheGeometry(cupPts, 28)), ceramicBlushMat);

  // Dark inner base so cup looks authentically hollow
  const cupInner = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.033, 24)), darkRecessMat);
  cupInner.rotation.x = -Math.PI / 2;
  cupInner.position.y = 0.014;
  stationeryGroup.add(cupInner);

  const rawWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: '#E3C39E', roughness: 0.76, metalness: 0.0 }));
  const graphiteMat = trackMat(new THREE.MeshStandardMaterial({ color: '#2F2A2D', roughness: 0.45, metalness: 0.35 }));
  const eraserMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F098AC', roughness: 0.82, metalness: 0.0 }));

  const buildSharpenedPencil = (x: number, z: number, rx: number, rz: number, bodyLen: number, barrelMat: THREE.Material) => {
    const pg = new THREE.Group();
    pg.position.set(x, 0.072, z);
    pg.rotation.set(rx, 0, rz);
    stationeryGroup.add(pg);

    // Hexagonal painted barrel
    const barrel = addShadowMesh(pg, trackGeo(new THREE.CylinderGeometry(0.0038, 0.0038, bodyLen, 6)), barrelMat);
    barrel.position.y = 0;

    // Shaved wooden cone + exposed graphite lead tip at top
    const woodCone = addShadowMesh(pg, trackGeo(new THREE.ConeGeometry(0.0038, 0.016, 12)), rawWoodMat);
    woodCone.position.y = bodyLen / 2 + 0.008;

    const leadTip = addShadowMesh(pg, trackGeo(new THREE.ConeGeometry(0.0014, 0.006, 10)), graphiteMat);
    leadTip.position.y = bodyLen / 2 + 0.016;

    // Brass ferrule + blush eraser on bottom end
    const ferrule = addShadowMesh(pg, trackGeo(new THREE.CylinderGeometry(0.004, 0.004, 0.011, 12)), roseGoldMat);
    ferrule.position.y = -bodyLen / 2 - 0.005;
    const eraser = addShadowMesh(pg, trackGeo(new THREE.CylinderGeometry(0.0036, 0.0036, 0.008, 12)), eraserMat);
    eraser.position.y = -bodyLen / 2 - 0.013;
  };

  buildSharpenedPencil(-0.012, 0.009, 0.14, 0.15, 0.138, dustyRoseMat);
  buildSharpenedPencil(0.010, 0.012, 0.12, -0.14, 0.128, ceramicIvoryMat);

  // Sleek metallic pen with clip and tapered nib
  const penGroup = new THREE.Group();
  penGroup.position.set(0.013, 0.082, -0.008);
  penGroup.rotation.set(-0.15, 0.2, -0.12);
  stationeryGroup.add(penGroup);
  addShadowMesh(penGroup, trackGeo(new THREE.CylinderGeometry(0.0046, 0.0042, 0.135, 14)), roseGoldMat);
  const penClip = addShadowMesh(penGroup, trackGeo(new THREE.BoxGeometry(0.0022, 0.036, 0.003)), champagneMat);
  penClip.position.set(0.005, 0.04, 0);
  const penNib = addShadowMesh(penGroup, trackGeo(new THREE.ConeGeometry(0.0042, 0.016, 12)), champagneMat);
  penNib.position.y = 0.075;

  // Graduated brass ruler with crisp tick marks
  const rulerMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: params.rulerMap, roughness: 0.28, metalness: 0.72 })
  );
  const ruler = addShadowMesh(stationeryGroup, trackGeo(new THREE.BoxGeometry(0.022, 0.165, 0.0026)), rulerMat);
  ruler.position.set(-0.011, 0.088, -0.013);
  ruler.rotation.set(-0.17, 0.26, 0.14);

  // =========================================================
  // 12. PREMIUM OVER-EAR WIRELESS HEADPHONES (AirPods Max Style)
  // =========================================================
  const headphonesGroup = new THREE.Group();
  headphonesGroup.position.set(0.58, 0.76, -0.14);
  headphonesGroup.rotation.y = -0.52;
  root.add(headphonesGroup);

  addContactShadow(headphonesGroup, 0, 0.002, 0, 0.115, 0.095, 0.44);

  const cushionFabricMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: params.curtains.map,
      roughness: 0.88,
      metalness: 0.0,
      sheen: 0.45,
      sheenColor: new THREE.Color('#FFF8F6')
    })
  );

  // Headphones rest naturally flat on their ear cushions at y = 0.76
  const hpBody = new THREE.Group();
  hpBody.position.set(0, 0.024, 0.02);
  hpBody.rotation.x = Math.PI / 2;
  headphonesGroup.add(hpBody);

  const cupShape = makeRoundedRectShape(0.064, 0.084, 0.028);
  const cupShellGeo = trackGeo(
    new THREE.ExtrudeGeometry(cupShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.004,
      bevelSegments: 3
    })
  );

  [-0.054, 0.054].forEach((cx, idx) => {
    const dir = idx === 0 ? -1 : 1;
    const cupGroup = new THREE.Group();
    cupGroup.position.set(cx, -0.036, 0);
    hpBody.add(cupGroup);

    // Anodized blush aluminum cup shell facing upward
    const shell = addShadowMesh(cupGroup, cupShellGeo, blushChassisMat);
    shell.position.z = -0.022;

    // Knit-mesh acoustic ear cushion ring sitting flush on desk
    const cushion = addShadowMesh(
      cupGroup,
      trackGeo(new THREE.TorusGeometry(0.026, 0.010, 14, 28)),
      cushionFabricMat
    );
    cushion.scale.set(0.86, 1.16, 1);
    cushion.position.z = 0.004;

    // Dark inner acoustic driver mesh
    const driver = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.023, 20)), darkRecessMat);
    driver.scale.set(0.84, 1.14, 1);
    driver.position.z = 0.001;
    cupGroup.add(driver);

    // Subtle Digital Crown dial on outer edge of right cup
    if (idx === 1) {
      const crown = addShadowMesh(
        cupGroup,
        trackGeo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 16)),
        roseGoldMat
      );
      crown.rotation.z = Math.PI / 2;
      crown.position.set(0.030, 0.020, -0.014);
    }

    // Telescoping stainless stem joining top of aluminum cup cleanly to headband arch
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + dir * 0.002, -0.002, -0.012),
      new THREE.Vector3(cx + dir * 0.004, 0.044, -0.012),
      new THREE.Vector3(cx * 0.90, 0.084, -0.012)
    ]);
    addShadowMesh(hpBody, trackGeo(new THREE.TubeGeometry(armCurve, 14, 0.0038, 10, false)), champagneMat);
  });

  // Curved dual-rail stainless headband + breathable mesh canopy strip in same plane
  const bandCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.049, 0.084, -0.012),
    new THREE.Vector3(-0.028, 0.112, -0.012),
    new THREE.Vector3(0, 0.118, -0.012),
    new THREE.Vector3(0.028, 0.112, -0.012),
    new THREE.Vector3(0.049, 0.084, -0.012)
  ]);
  [-0.006, 0.006].forEach((bz) => {
    const rail = addShadowMesh(hpBody, trackGeo(new THREE.TubeGeometry(bandCurve, 22, 0.0034, 10, false)), champagneMat);
    rail.position.z = bz;
  });
  const canopyMesh = addShadowMesh(
    hpBody,
    trackGeo(new THREE.TubeGeometry(bandCurve, 22, 0.0075, 12, false)),
    cushionFabricMat
  );
  canopyMesh.scale.set(1, 0.55, 1.35);

  // =========================================================
  // 13. STACKED HARDCOVER BOOKS (Defined Boards, Spine & Pages)
  // =========================================================
  const booksGroup = new THREE.Group();
  booksGroup.position.set(-0.76, 0.76, -0.22);
  booksGroup.rotation.y = 0.24;
  root.add(booksGroup);

  addContactShadow(booksGroup, 0, 0.002, 0, 0.135, 0.105, 0.45);

  const pagesMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: params.bookPagesMap,
      roughness: 0.88,
      metalness: 0.0
    })
  );

  const addDetailedBook = (y: number, w: number, h: number, d: number, rotY: number, coverMat: THREE.Material) => {
    const bg = new THREE.Group();
    bg.position.set(0, y + h / 2, 0);
    bg.rotation.y = rotY;
    booksGroup.add(bg);

    const boardT = 0.0035;
    // Top & bottom overhanging hardcover boards
    const topCover = addShadowMesh(bg, trackGeo(new THREE.BoxGeometry(w, boardT, d)), coverMat);
    topCover.position.y = h / 2 - boardT / 2;
    const botCover = addShadowMesh(bg, trackGeo(new THREE.BoxGeometry(w, boardT, d)), coverMat);
    botCover.position.y = -h / 2 + boardT / 2;

    // Rounded spine on left edge (-X)
    const spine = addShadowMesh(bg, trackGeo(new THREE.CylinderGeometry(h / 2, h / 2, d, 14)), coverMat);
    spine.rotation.x = Math.PI / 2;
    spine.scale.set(0.45, 1, 1);
    spine.position.x = -w / 2 + 0.004;

    // Recessed lined page block
    const pages = addShadowMesh(
      bg,
      trackGeo(new THREE.BoxGeometry(w - 0.012, h - boardT * 2, d - 0.010)),
      pagesMat
    );
    pages.position.x = 0.003;
  };
  addDetailedBook(0, 0.215, 0.032, 0.155, 0, dustyRoseMat);
  addDetailedBook(0.032, 0.195, 0.028, 0.142, -0.09, ceramicBlushMat);
  addDetailedBook(0.060, 0.178, 0.023, 0.130, 0.06, ceramicIvoryMat);

  // =========================================================
  // 14. CLOUD COMPUTING STUDY NOTES (2 Overlapping Physical Sheets)
  // =========================================================
  const notesGroup = new THREE.Group();
  notesGroup.position.set(-0.49, 0.76, -0.18);
  root.add(notesGroup);

  addContactShadow(notesGroup, 0, 0.0018, 0, 0.135, 0.165, 0.36);

  const paperSideMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ECE4D8', roughness: 0.9, metalness: 0.0 }));
  const sheet2Mat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: params.cloudNotes.sheet2,
      roughness: 0.96,
      metalness: 0.0
    })
  );
  const sheet1Mat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: params.cloudNotes.sheet1,
      roughness: 0.96,
      metalness: 0.0
    })
  );

  // Sheet 2 underneath (Public/Private/Hybrid Cloud Deployment Notes)
  const sheet2Mesh = addShadowMesh(
    notesGroup,
    trackGeo(new THREE.BoxGeometry(0.18, 0.0012, 0.25)),
    [paperSideMat, paperSideMat, sheet2Mat, paperSideMat, paperSideMat, paperSideMat],
    { cast: false, receive: true }
  );
  sheet2Mesh.position.set(-0.024, 0.0028, 0.012);
  sheet2Mesh.rotation.y = 0.16;

  // Sheet 1 on top (Cloud Architecture, IaaS/PaaS/SaaS & Client-Server Flow)
  const sheet1Mesh = addShadowMesh(
    notesGroup,
    trackGeo(new THREE.BoxGeometry(0.18, 0.0012, 0.25)),
    [paperSideMat, paperSideMat, sheet1Mat, paperSideMat, paperSideMat, paperSideMat],
    { cast: true, receive: true }
  );
  sheet1Mesh.position.set(0.012, 0.0046, -0.006);
  sheet1Mesh.rotation.y = -0.07;

  // =========================================================
  // 15. REALISTIC FICUS-STYLE INDOOR PLANTS (Branching + 3D Leaves + Soil)
  // =========================================================
  const curvedLeafGeo = trackGeo(createCurvedLeafGeometry());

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

        const leafMesh = addShadowMesh(pg, curvedLeafGeo, ficusLeafMat);
        leafMesh.position.copy(leafBase);
        const lScale = scaleFactor * (0.68 + ((li + bi) % 3) * 0.14);
        leafMesh.scale.setScalar(lScale);
        leafMesh.rotation.order = 'YXZ';
        leafMesh.rotation.y = -leafAz + Math.PI / 2;
        leafMesh.rotation.x = 0.72 + (1 - t) * 0.25;
        leafMesh.rotation.z = ((li % 2 === 0 ? 1 : -1) * 0.12);
      }
    });
  };

  // Compact Desk Ficus (right-rear desk corner)
  addContactShadow(root, 0.77, 0.761, -0.56, 0.088, 0.088, 0.45);
  buildRealisticFicusPlant(root, 0.77, 0.76, -0.56, 0.068, 0.115, 0.78);

  // Studio Corner Floor Ficus (left of desk near window)
  addContactShadow(root, -1.24, 0.016, -0.56, 0.24, 0.24, 0.52);
  buildRealisticFicusPlant(root, -1.24, 0, -0.56, 0.165, 0.30, 1.85);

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
    windowGlowMaterial,
    hourHand,
    minuteHand,
    secondHand,
    interactiveTargets: [
      { mesh: monitorScreenMesh, id: 'monitor', label: 'Click to focus computer screen' },
      { mesh: lampGroup, id: 'lamp', label: formatLampTooltip(true) },
      { mesh: sheet1Mesh, id: 'notes', label: 'Cloud Computing Study Notes' },
      { mesh: headphonesGroup, id: 'headphones', label: 'Studio Wireless Headphones' }
    ],
    disposables: { geometries, materials, textures }
  };
}
