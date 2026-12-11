export interface SteamWispState {
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  rotation: number;
}

export interface StationeryItemSpec {
  id: string;
  kind: 'pencil' | 'click-pen' | 'capped-pen' | 'mechanical-pencil' | 'ruler';
  /** Base point resting near the inner cup floor (local to stationeryGroup) */
  baseX: number;
  baseY: number;
  baseZ: number;
  /** Direction vector pointing up along the item's axis */
  tiltX: number;
  tiltZ: number;
  length: number;
  outerRadius: number;
}

export const MUG_DIMENSIONS = {
  coasterRadius: 0.056,
  coasterHeight: 0.0085,
  mugOuterRadius: 0.042,
  mugRimY: 0.101,
  coffeeSurfaceY: 0.086,
  coffeeRadius: 0.0338
} as const;

export const PEN_CUP_DIMENSIONS = {
  outerRadius: 0.0435,
  innerRadius: 0.0325,
  floorY: 0.014,
  rimY: 0.116
} as const;

export const HEADPHONES_DIMENSIONS = {
  cupWidth: 0.078,
  cupHeight: 0.098,
  cushionThickness: 0.022,
  spanWidth: 0.175
} as const;

/**
 * Natural leaning arrangement inside the fluted ceramic pen stand.
 * Base positions sit cleanly inside the floor radius and lean gently toward
 * different sectors of the upper rim so items never pierce the ceramic wall.
 */
export const STATIONERY_ITEMS_SPEC: StationeryItemSpec[] = [
  {
    id: 'pencil-dusty-rose',
    kind: 'pencil',
    baseX: 0.008,
    baseY: 0.015,
    baseZ: -0.010,
    tiltX: -0.026,
    tiltZ: 0.019,
    length: 0.162,
    outerRadius: 0.0041
  },
  {
    id: 'pencil-ivory',
    kind: 'pencil',
    baseX: -0.010,
    baseY: 0.015,
    baseZ: -0.008,
    tiltX: 0.024,
    tiltZ: 0.020,
    length: 0.146,
    outerRadius: 0.0041
  },
  {
    id: 'click-pen-cream',
    kind: 'click-pen',
    baseX: -0.011,
    baseY: 0.015,
    baseZ: 0.009,
    tiltX: 0.022,
    tiltZ: -0.023,
    length: 0.150,
    outerRadius: 0.0052
  },
  {
    id: 'capped-pen-rose',
    kind: 'capped-pen',
    baseX: 0.002,
    baseY: 0.015,
    baseZ: 0.013,
    tiltX: -0.006,
    tiltZ: -0.026,
    length: 0.142,
    outerRadius: 0.0055
  },
  {
    id: 'mechanical-pencil-gold',
    kind: 'mechanical-pencil',
    baseX: 0.013,
    baseY: 0.015,
    baseZ: 0.004,
    tiltX: -0.026,
    tiltZ: -0.005,
    length: 0.155,
    outerRadius: 0.0042
  },
  {
    id: 'brass-ruler',
    kind: 'ruler',
    baseX: 0.005,
    baseY: 0.015,
    baseZ: -0.012,
    tiltX: -0.012,
    tiltZ: 0.026,
    length: 0.168,
    outerRadius: 0.0065
  }
];

/**
 * Computes radial distance from cup center at a given height along a stationery item's axis.
 */
export function getStationeryPointAtHeight(
  item: StationeryItemSpec,
  heightY: number
): { x: number; y: number; z: number; radialDist: number } {
  const axisLen = Math.hypot(item.tiltX, item.length, item.tiltZ);
  const t = Math.max(0, Math.min(1, (heightY - item.baseY) / Math.max(1e-5, item.length)));
  const x = item.baseX + item.tiltX * t * (item.length / axisLen);
  const z = item.baseZ + item.tiltZ * t * (item.length / axisLen);
  return {
    x,
    y: heightY,
    z,
    radialDist: Math.hypot(x, z)
  };
}

export const STEAM_WISP_COUNT = 3;

const WISP_CYCLES_SEC = [5.1, 6.4, 7.3] as const;
const WISP_PHASE_OFFSETS = [0.12, 0.48, 0.81] as const;
const WISP_ORIGIN_RADII = [0.005, 0.009, 0.007] as const;
const WISP_ORIGIN_ANGLES = [0.4, 2.5, 4.6] as const;

/**
 * Computes smooth, non-repetitive curling state for 3 thin, delicate steam wisps
 * originating strictly above the coffee liquid surface (well inside the mug rim).
 */
export function computeSteamWispState(
  index: number,
  elapsedSec: number,
  count: number = STEAM_WISP_COUNT
): SteamWispState {
  const safeIdx = ((index % Math.max(1, count)) + Math.max(1, count)) % Math.max(1, count);
  const cycleSec = WISP_CYCLES_SEC[safeIdx % WISP_CYCLES_SEC.length];
  const baseOffset = WISP_PHASE_OFFSETS[safeIdx % WISP_PHASE_OFFSETS.length];
  const rawPhase = elapsedSec / cycleSec + baseOffset;
  const normalized = rawPhase - Math.floor(rawPhase);

  const originR = Math.min(
    MUG_DIMENSIONS.coffeeRadius * 0.42,
    WISP_ORIGIN_RADII[safeIdx % WISP_ORIGIN_RADII.length]
  );
  const originTheta = WISP_ORIGIN_ANGLES[safeIdx % WISP_ORIGIN_ANGLES.length] + elapsedSec * 0.08;

  const swayAmp = 0.002 + normalized * 0.0065;
  const driftX = Math.sin(normalized * Math.PI * 2.1 + elapsedSec * 0.55 + safeIdx * 1.8) * swayAmp;
  const driftZ = Math.cos(normalized * Math.PI * 1.7 + elapsedSec * 0.43 + safeIdx * 2.3) * swayAmp;

  const offsetX = Math.cos(originTheta) * originR * (1 - normalized * 0.3) + driftX;
  const offsetZ = Math.sin(originTheta) * originR * (1 - normalized * 0.3) + driftZ;
  const offsetY = MUG_DIMENSIONS.coffeeSurfaceY + 0.002 + normalized * 0.068;

  const fadeIn = Math.sin(Math.min(1, normalized / 0.20) * (Math.PI / 2));
  const fadeOut = Math.pow(Math.max(0, 1 - normalized), 1.05);
  const opacity = fadeIn * fadeOut * 0.72;

  const scaleX = 0.85 + normalized * 0.35;
  const scaleY = 0.88 + normalized * 0.36;
  const rotation = Math.sin(elapsedSec * 0.35 + safeIdx * 2.1) * 0.22;

  return {
    offsetX,
    offsetY,
    offsetZ,
    scaleX,
    scaleY,
    opacity,
    rotation
  };
}
