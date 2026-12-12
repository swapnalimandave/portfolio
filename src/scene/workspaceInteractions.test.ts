import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CURTAIN_SPEC,
  DESK_SURFACE_SPEC,
  MovablePropMeta,
  MovablePropPose,
  canSnapStationeryToCup,
  clampToDeskBounds,
  computeCurtainLightingScales,
  computeCurtainPanelTransform,
  getDeskSurfaceHeightAt,
  resolveDeskPlacement
} from './workspaceInteractions';

test('curtain panel transforms preserve initial open positions and meet cleanly when closed', () => {
  const openL = computeCurtainPanelTransform('left', 0);
  const openR = computeCurtainPanelTransform('right', 0);
  assert.equal(openL.zCenter, CURTAIN_SPEC.openLeftZ);
  assert.equal(openR.zCenter, CURTAIN_SPEC.openRightZ);
  assert.equal(openL.widthScale, 1);

  const closedL = computeCurtainPanelTransform('left', 1);
  const closedR = computeCurtainPanelTransform('right', 1);
  const halfSpanL = (CURTAIN_SPEC.panelBaseWidth * closedL.widthScale) / 2;
  const halfSpanR = (CURTAIN_SPEC.panelBaseWidth * closedR.widthScale) / 2;
  assert.ok(Math.abs(closedL.zCenter + halfSpanL - (closedR.zCenter - halfSpanR)) < 1e-4);
});

test('curtain lighting scales soften daylight without plunging the studio into darkness', () => {
  const open = computeCurtainLightingScales(0);
  const closed = computeCurtainLightingScales(1);
  assert.equal(open.keyScale, 1);
  assert.ok(closed.keyScale >= 0.5 && closed.keyScale < open.keyScale);
  assert.ok(closed.hemiScale >= 0.7 && closed.hemiScale < open.hemiScale);
  assert.ok(closed.fabricTranslucency > open.fabricTranslucency);
});

test('desk clamping and surface height respect desk bounds and wool-felt desk mat elevation', () => {
  const clamped = clampToDeskBounds(2.5, 0.9, 0.07);
  assert.ok(clamped.x <= DESK_SURFACE_SPEC.maxX - 0.07);
  assert.ok(clamped.z <= DESK_SURFACE_SPEC.maxZ - 0.07);

  assert.equal(getDeskSurfaceHeightAt(-0.7, -0.4), DESK_SURFACE_SPEC.topY);
  assert.equal(getDeskSurfaceHeightAt(0.0, -0.2), DESK_SURFACE_SPEC.matTopY);
});

test('resolveDeskPlacement avoids fixed obstacles, separates solid props, and stacks books cleanly', () => {
  const metas: Record<string, MovablePropMeta> = {
    mug: {
      id: 'mug',
      label: 'Coffee Mug',
      kind: 'solid',
      radius: 0.064,
      halfW: 0.064,
      halfD: 0.064,
      height: 0.11,
      rotatable: true,
      defaultX: 0.57,
      defaultY: 0.76,
      defaultZ: -0.34,
      defaultRotY: -0.35
    },
    clock: {
      id: 'clock',
      label: 'Desk Clock',
      kind: 'solid',
      radius: 0.072,
      halfW: 0.072,
      halfD: 0.04,
      height: 0.13,
      rotatable: true,
      defaultX: -0.63,
      defaultY: 0.76,
      defaultZ: -0.44,
      defaultRotY: 0.28
    },
    'book-1': {
      id: 'book-1',
      label: 'Algorithms Book',
      kind: 'book',
      radius: 0.11,
      halfW: 0.108,
      halfD: 0.078,
      height: 0.032,
      rotatable: true,
      defaultX: -0.76,
      defaultY: 0.76,
      defaultZ: -0.22,
      defaultRotY: 0.24,
      stackOrder: 1
    },
    'book-2': {
      id: 'book-2',
      label: 'Clean UI Book',
      kind: 'book',
      radius: 0.10,
      halfW: 0.098,
      halfD: 0.071,
      height: 0.028,
      rotatable: true,
      defaultX: -0.76,
      defaultY: 0.792,
      defaultZ: -0.22,
      defaultRotY: 0.15,
      stackOrder: 2
    }
  };

  const poses: Record<string, MovablePropPose> = {
    mug: { x: 0.57, y: 0.76, z: -0.34, rotY: -0.35 },
    clock: { x: 0.57, y: 0.76, z: -0.34, rotY: 0.28 },
    'book-1': { x: -0.76, y: 0.76, z: -0.22, rotY: 0.24 },
    'book-2': { x: -0.76, y: 0.792, z: -0.22, rotY: 0.15 }
  };

  // Dragging mug right onto clock pushes it away so radii do not intersect
  const mugRes = resolveDeskPlacement('mug', 0.57, -0.34, metas, poses);
  const sep = Math.hypot(mugRes.x - poses.clock.x, mugRes.z - poses.clock.z);
  assert.ok(sep >= metas.mug.radius + metas.clock.radius - 1e-4);

  // Dragging mug onto keyboard pushes it outside keyboard bounds
  const mugOnKb = resolveDeskPlacement('mug', -0.04, -0.175, metas, poses);
  assert.ok(Math.abs(mugOnKb.z - -0.175) > 0.06 || Math.abs(mugOnKb.x - -0.04) > 0.22);

  // Placing book-2 over book-1 stacks cleanly at y = 0.76 + 0.032 = 0.792
  const bookStack = resolveDeskPlacement('book-2', -0.76, -0.22, metas, poses);
  assert.ok(Math.abs(bookStack.y - 0.792) < 1e-5);
});

test('canSnapStationeryToCup snaps items within cup rim radius and detaches outside', () => {
  assert.equal(canSnapStationeryToCup(0.81, -0.21, 0.80, -0.22), true);
  assert.equal(canSnapStationeryToCup(0.60, -0.21, 0.80, -0.22), false);
});
