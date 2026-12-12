export interface CurtainPanelTransform {
  zCenter: number;
  widthScale: number;
  depthScale: number;
}

export interface CurtainLightingScales {
  keyScale: number;
  areaScale: number;
  hemiScale: number;
  envScale: number;
  fabricTranslucency: number;
}

export const CURTAIN_SPEC = {
  openLeftZ: -0.48,
  openRightZ: 0.68,
  closedLeftZ: -0.3542,
  closedRightZ: 0.3542,
  openWidthScale: 1.0,
  closedWidthScale: 1.54,
  openDepthScale: 1.0,
  closedDepthScale: 0.74,
  panelBaseWidth: 0.46,
  ringOffsetsLocalZ: [-0.19, -0.114, -0.038, 0.038, 0.114, 0.19] as const
} as const;

export const DRAWER_SPEC = {
  count: 3,
  maxSlide: 0.245,
  labels: ['Top Utility Drawer', 'Middle Notebook Drawer', 'Bottom File Drawer'] as const
} as const;

export const DESK_SURFACE_SPEC = {
  topY: 0.76,
  matTopY: 0.7652,
  minX: -0.92,
  maxX: 0.92,
  minZ: -0.79,
  maxZ: -0.045,
  cornerRadius: 0.045,
  matMinX: -0.365,
  matMaxX: 0.475,
  matMinZ: -0.385,
  matMaxZ: -0.025
} as const;

export interface FixedDeskObstacle {
  id: string;
  kind: 'box' | 'circle';
  x: number;
  z: number;
  halfW?: number;
  halfD?: number;
  radius?: number;
}

export const FIXED_DESK_OBSTACLES: readonly FixedDeskObstacle[] = [
  // Monitor base & screen overhang shadow footprint
  { id: 'monitor-stand', kind: 'box', x: 0, z: -0.58, halfW: 0.125, halfD: 0.105 },
  { id: 'monitor-screen', kind: 'box', x: 0, z: -0.58, halfW: 0.44, halfD: 0.045 },
  // Articulated desk lamp base
  { id: 'lamp', kind: 'circle', x: -0.77, z: -0.56, radius: 0.095 },
  // Magic Keyboard & Magic Mouse on the wool felt mat
  { id: 'keyboard', kind: 'box', x: -0.045, z: -0.175, halfW: 0.225, halfD: 0.068 },
  { id: 'mouse', kind: 'box', x: 0.285, z: -0.172, halfW: 0.038, halfD: 0.065 }
] as const;

export type MovablePropKind = 'solid' | 'book' | 'paper' | 'stationery';

export interface MovablePropMeta {
  id: string;
  label: string;
  kind: MovablePropKind;
  radius: number;
  halfW: number;
  halfD: number;
  height: number;
  rotatable: boolean;
  defaultX: number;
  defaultY: number;
  defaultZ: number;
  defaultRotY: number;
  stackOrder?: number;
}

export interface MovablePropPose {
  x: number;
  y: number;
  z: number;
  rotY: number;
  inCup?: boolean;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function computeCurtainPanelTransform(
  side: 'left' | 'right',
  closedMix: number
): CurtainPanelTransform {
  const t = clamp01(closedMix);
  const zCenter =
    side === 'left'
      ? lerp(CURTAIN_SPEC.openLeftZ, CURTAIN_SPEC.closedLeftZ, t)
      : lerp(CURTAIN_SPEC.openRightZ, CURTAIN_SPEC.closedRightZ, t);
  return {
    zCenter,
    widthScale: lerp(CURTAIN_SPEC.openWidthScale, CURTAIN_SPEC.closedWidthScale, t),
    depthScale: lerp(CURTAIN_SPEC.openDepthScale, CURTAIN_SPEC.closedDepthScale, t)
  };
}

/**
 * Computes natural daylight attenuation when the sheer cream curtains are drawn closed.
 * Softens directional sunlight while preserving warm interior ambient readability.
 */
export function computeCurtainLightingScales(closedMix: number): CurtainLightingScales {
  const t = clamp01(closedMix);
  return {
    keyScale: lerp(1.0, 0.56, t),
    areaScale: lerp(1.0, 0.62, t),
    hemiScale: lerp(1.0, 0.80, t),
    envScale: lerp(1.0, 0.78, t),
    fabricTranslucency: lerp(0.06, 0.16, t)
  };
}

export function isPointOnDeskMat(x: number, z: number): boolean {
  return (
    x >= DESK_SURFACE_SPEC.matMinX &&
    x <= DESK_SURFACE_SPEC.matMaxX &&
    z >= DESK_SURFACE_SPEC.matMinZ &&
    z <= DESK_SURFACE_SPEC.matMaxZ
  );
}

export function getDeskSurfaceHeightAt(x: number, z: number): number {
  return isPointOnDeskMat(x, z) ? DESK_SURFACE_SPEC.matTopY : DESK_SURFACE_SPEC.topY;
}

export function clampToDeskBounds(
  x: number,
  z: number,
  radius: number
): { x: number; z: number } {
  const pad = Math.max(0.015, radius);
  const minX = DESK_SURFACE_SPEC.minX + pad;
  const maxX = DESK_SURFACE_SPEC.maxX - pad;
  const minZ = DESK_SURFACE_SPEC.minZ + pad;
  const maxZ = DESK_SURFACE_SPEC.maxZ - pad;
  let cx = Math.max(minX, Math.min(maxX, x));
  let cz = Math.max(minZ, Math.min(maxZ, z));

  // Respect rounded front/back desk corners so props never hang over curved corners
  const cornerInset = DESK_SURFACE_SPEC.cornerRadius;
  const innerMinX = DESK_SURFACE_SPEC.minX + cornerInset;
  const innerMaxX = DESK_SURFACE_SPEC.maxX - cornerInset;
  const innerMinZ = DESK_SURFACE_SPEC.minZ + cornerInset;
  const innerMaxZ = DESK_SURFACE_SPEC.maxZ - cornerInset;
  if ((cx < innerMinX || cx > innerMaxX) && (cz < innerMinZ || cz > innerMaxZ)) {
    const cornerX = cx < innerMinX ? innerMinX : innerMaxX;
    const cornerZ = cz < innerMinZ ? innerMinZ : innerMaxZ;
    const dx = cx - cornerX;
    const dz = cz - cornerZ;
    const maxR = Math.max(0.008, cornerInset - pad * 0.35);
    const dist = Math.hypot(dx, dz);
    if (dist > maxR && dist > 1e-6) {
      cx = cornerX + (dx / dist) * maxR;
      cz = cornerZ + (dz / dist) * maxR;
    }
  }

  return { x: cx, z: cz };
}

function pushOutOfBox(
  px: number,
  pz: number,
  radius: number,
  bx: number,
  bz: number,
  halfW: number,
  halfD: number
): { x: number; z: number } {
  const nearestX = Math.max(bx - halfW, Math.min(bx + halfW, px));
  const nearestZ = Math.max(bz - halfD, Math.min(bz + halfD, pz));
  const dx = px - nearestX;
  const dz = pz - nearestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) {
    return { x: px, z: pz };
  }

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const push = radius - dist;
    return {
      x: px + (dx / dist) * push,
      z: pz + (dz / dist) * push
    };
  }

  // Center is inside box: push out toward nearest edge
  const penLeft = px - (bx - halfW);
  const penRight = bx + halfW - px;
  const penTop = pz - (bz - halfD);
  const penBot = bz + halfD - pz;
  const minPen = Math.min(penLeft, penRight, penTop, penBot);

  if (minPen === penLeft) return { x: bx - halfW - radius, z: pz };
  if (minPen === penRight) return { x: bx + halfW + radius, z: pz };
  if (minPen === penTop) return { x: px, z: bz - halfD - radius };
  return { x: px, z: bz + halfD + radius };
}

function pushOutOfCircle(
  px: number,
  pz: number,
  r1: number,
  ox: number,
  oz: number,
  r2: number
): { x: number; z: number } {
  const dx = px - ox;
  const dz = pz - oz;
  const minDist = r1 + r2;
  const distSq = dx * dx + dz * dz;
  if (distSq >= minDist * minDist) {
    return { x: px, z: pz };
  }
  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const push = minDist - dist;
    return {
      x: px + (dx / dist) * push,
      z: pz + (dz / dist) * push
    };
  }
  return { x: ox + minDist, z: oz };
}

/**
 * Resolves tabletop placement with boundary clamping, fixed equipment collision
 * avoidance, pairwise solid object separation, and vertical surface/book stacking.
 */
export function resolveDeskPlacement(
  activeId: string,
  desiredX: number,
  desiredZ: number,
  metas: Record<string, MovablePropMeta>,
  poses: Record<string, MovablePropPose>
): { x: number; y: number; z: number } {
  const meta = metas[activeId];
  if (!meta) {
    return { x: desiredX, y: DESK_SURFACE_SPEC.topY, z: desiredZ };
  }

  let { x, z } = clampToDeskBounds(desiredX, desiredZ, meta.radius);

  // 1. Fixed desk equipment collision resolution (iterative for clean corners)
  for (let pass = 0; pass < 3; pass++) {
    for (const obs of FIXED_DESK_OBSTACLES) {
      // Allow thin paper sheets to slide closer to monitor screen overhang, only avoid stand & keyboard/mouse
      if (meta.kind === 'paper' && obs.id === 'monitor-screen') continue;

      if (obs.kind === 'box') {
        const res = pushOutOfBox(
          x,
          z,
          meta.radius,
          obs.x,
          obs.z,
          obs.halfW ?? 0.05,
          obs.halfD ?? 0.05
        );
        x = res.x;
        z = res.z;
      } else {
        const res = pushOutOfCircle(x, z, meta.radius, obs.x, obs.z, obs.radius ?? 0.05);
        x = res.x;
        z = res.z;
      }
    }

    // 2. Pairwise collisions against other movable items
    for (const [otherId, otherMeta] of Object.entries(metas)) {
      if (otherId === activeId) continue;
      const otherPose = poses[otherId];
      if (!otherPose) continue;
      // Stationery inside pen cup follows pen cup and shouldn't collide as independent floor item
      if (otherMeta.kind === 'stationery' && otherPose.inCup) continue;

      // Papers can slide beneath or beside each other & beside solid objects without hard bounce
      if (meta.kind === 'paper' || otherMeta.kind === 'paper') continue;

      // Books can stack onto lower-order books if their footprint overlaps tightly
      if (meta.kind === 'book' && otherMeta.kind === 'book') {
        const myOrder = meta.stackOrder ?? 0;
        const otherOrder = otherMeta.stackOrder ?? 0;
        if (myOrder > otherOrder) {
          // Allow upper book to stack onto lower book smoothly
          continue;
        }
        // Lower book also avoids popping upward when dragged underneath smaller books
        continue;
      }

      // Loose stationery resting on desk doesn't violently block heavy ceramic items, only gentle push
      const effectiveOtherRadius =
        otherMeta.kind === 'stationery' ? otherMeta.radius * 0.7 : otherMeta.radius;
      const effectiveMyRadius =
        meta.kind === 'stationery' ? meta.radius * 0.7 : meta.radius;

      const res = pushOutOfCircle(
        x,
        z,
        effectiveMyRadius,
        otherPose.x,
        otherPose.z,
        effectiveOtherRadius
      );
      x = res.x;
      z = res.z;
    }

    const clamped = clampToDeskBounds(x, z, meta.radius);
    x = clamped.x;
    z = clamped.z;
  }

  // 3. Compute exact grounded resting Y (desk surface, desk mat, book stack, or layered paper)
  let y = getDeskSurfaceHeightAt(x, z);

  if (meta.kind === 'book') {
    const myOrder = meta.stackOrder ?? 0;
    for (const [otherId, otherMeta] of Object.entries(metas)) {
      if (otherId === activeId || otherMeta.kind !== 'book') continue;
      if ((otherMeta.stackOrder ?? 0) >= myOrder) continue;
      const otherPose = poses[otherId];
      if (!otherPose) continue;
      const dist = Math.hypot(x - otherPose.x, z - otherPose.z);
      if (dist < Math.min(meta.radius, otherMeta.radius) * 0.72) {
        y = Math.max(y, otherPose.y + otherMeta.height);
      }
    }
  } else if (meta.kind === 'paper') {
    for (const [otherId, otherMeta] of Object.entries(metas)) {
      if (otherId === activeId || otherMeta.kind !== 'paper') continue;
      const otherPose = poses[otherId];
      if (!otherPose) continue;
      const dx = Math.abs(x - otherPose.x);
      const dz = Math.abs(z - otherPose.z);
      if (dx < meta.halfW + otherMeta.halfW && dz < meta.halfD + otherMeta.halfD) {
        if (otherPose.y >= y - 0.0005 && activeId === 'notes-sheet-1') {
          y = Math.max(y, otherPose.y + 0.0018);
        }
      }
    }
  } else if (meta.kind === 'stationery') {
    // Resting horizontally on desk at its half-diameter
    y += meta.radius;
  }

  return { x, y, z };
}

export function canSnapStationeryToCup(
  itemX: number,
  itemZ: number,
  cupX: number,
  cupZ: number
): boolean {
  return Math.hypot(itemX - cupX, itemZ - cupZ) <= 0.062;
}
