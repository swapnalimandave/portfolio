export type CameraMode = 'desk' | 'focus' | 'orbit' | 'sleep';

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface CameraPreset {
  mode: CameraMode;
  label: string;
  position: Vec3Tuple;
  target: Vec3Tuple;
  minDistance: number;
  maxDistance: number;
  minPolarAngle: number;
  maxPolarAngle: number;
  minAzimuthAngle: number;
  maxAzimuthAngle: number;
  enableZoom: boolean;
  enableRotate: boolean;
}

export const MONITOR_CENTER: Vec3Tuple = { x: 0, y: 1.13, z: -0.58 };

export const CAMERA_PRESETS: Record<CameraMode, CameraPreset> = {
  desk: {
    mode: 'desk',
    label: 'Desk View',
    position: { x: 0.24, y: 1.38, z: 1.72 },
    target: { x: 0.02, y: 1.04, z: -0.42 },
    minDistance: 0.95,
    maxDistance: 3.3,
    minPolarAngle: 0.36,
    maxPolarAngle: Math.PI / 2 - 0.06,
    minAzimuthAngle: -0.95,
    maxAzimuthAngle: 0.95,
    enableZoom: true,
    enableRotate: true
  },
  focus: {
    mode: 'focus',
    label: 'Focus Screen',
    position: { x: 0, y: 1.15, z: 0.44 },
    target: { x: 0, y: 1.145, z: -0.58 },
    minDistance: 0.65,
    maxDistance: 1.65,
    minPolarAngle: 1.12,
    maxPolarAngle: 1.85,
    minAzimuthAngle: -0.26,
    maxAzimuthAngle: 0.26,
    enableZoom: true,
    enableRotate: true
  },
  orbit: {
    mode: 'orbit',
    label: 'Orbit Room',
    position: { x: 1.66, y: 1.60, z: 2.16 },
    target: { x: 0.02, y: 0.94, z: -0.38 },
    minDistance: 0.42,
    maxDistance: 4.1,
    minPolarAngle: 0.24,
    maxPolarAngle: Math.PI / 2 - 0.04,
    minAzimuthAngle: -Math.PI,
    maxAzimuthAngle: Math.PI,
    enableZoom: true,
    enableRotate: true
  },
  sleep: {
    mode: 'sleep',
    label: 'Sleep',
    position: { x: -0.58, y: 1.46, z: 1.82 },
    target: { x: -0.04, y: 1.10, z: -0.46 },
    minDistance: 1.05,
    maxDistance: 3.6,
    minPolarAngle: 0.32,
    maxPolarAngle: Math.PI / 2 - 0.05,
    minAzimuthAngle: -1.3,
    maxAzimuthAngle: 1.3,
    enableZoom: true,
    enableRotate: true
  }
};

export interface RoomBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export const ROOM_INTERIOR_BOUNDS: RoomBounds = {
  minX: -1.62,
  maxX: 2.25,
  minY: 0.42,
  maxY: 2.75,
  minZ: -0.83,
  maxZ: 3.35
};

/**
 * Prevents the camera from clipping through room walls, floor, ceiling,
 * or colliding inside the solid desk/monitor volume.
 */
export function clampCameraPosition(pos: Vec3Tuple, bounds: RoomBounds = ROOM_INTERIOR_BOUNDS): Vec3Tuple {
  let x = Math.min(bounds.maxX, Math.max(bounds.minX, pos.x));
  let y = Math.min(bounds.maxY, Math.max(bounds.minY, pos.y));
  let z = Math.min(bounds.maxZ, Math.max(bounds.minZ, pos.z));

  // Solid desk bounding box collision (desk top y=0.76, width=[-0.98, 0.98], depth=[-0.82, -0.02])
  const deskMargin = 0.16;
  const inDeskX = x > -0.98 - deskMargin && x < 0.98 + deskMargin;
  const inDeskZ = z > -0.82 - deskMargin && z < -0.02 + deskMargin;
  const inDeskY = y < 0.78 + deskMargin;
  if (inDeskX && inDeskZ && inDeskY) {
    y = 0.78 + deskMargin;
  }

  // Solid monitor chassis collision (monitor sits at z=-0.58, width=[-0.56, 0.56], y=[0.76, 1.50])
  const monMargin = 0.16;
  const inMonX = x > -0.56 - monMargin && x < 0.56 + monMargin;
  const inMonZ = z > -0.62 - monMargin && z < -0.55 + monMargin;
  const inMonY = y > 0.76 && y < 1.50 + monMargin;
  if (inMonX && inMonZ && inMonY) {
    if (z >= -0.58) {
      z = -0.55 + monMargin;
    } else {
      z = Math.max(bounds.minZ, -0.62 - monMargin);
    }
  }

  return { x, y, z };
}

/**
 * Returns true only when the camera lies cleanly in front of the tilted
 * display glass plane (~30 degree half-cone), preventing the interactive HTML
 * overlay from ever overlapping foreground desk props or bezel edges at oblique angles.
 */
export function isFrontMonitorFacing(cameraPos: Vec3Tuple, monitorPos: Vec3Tuple = MONITOR_CENTER): boolean {
  const dx = cameraPos.x - monitorPos.x;
  const dy = cameraPos.y - monitorPos.y;
  const dz = cameraPos.z - monitorPos.z;
  if (dz <= 0.15) return false;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 0.15) return false;
  // Monitor head is tilted slightly upward (-0.045 rad around X)
  const ny = 0.045;
  const nz = 0.999;
  const cosAngle = (dy * ny + dz * nz) / dist;
  return cosAngle > 0.86;
}

/**
 * Three-stage computer click cycle:
 * Orbital View -> Desk View -> Focus Mode -> Orbital View.
 */
export function getNextComputerCameraMode(current: CameraMode): CameraMode {
  if (current === 'orbit') return 'desk';
  if (current === 'desk') return 'focus';
  return 'orbit';
}
