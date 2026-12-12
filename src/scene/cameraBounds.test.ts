import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMERA_PRESETS,
  clampCameraPosition,
  getNextComputerCameraMode,
  isFrontMonitorFacing
} from './cameraBounds';

test('clampCameraPosition keeps camera inside room bounds', () => {
  const clamped = clampCameraPosition({ x: 10, y: -5, z: 20 });
  assert.equal(clamped.x, 2.25);
  assert.equal(clamped.y, 0.42);
  assert.equal(clamped.z, 3.35);
});

test('clampCameraPosition pushes camera above solid desk surface', () => {
  const clamped = clampCameraPosition({ x: 0, y: 0.5, z: -0.3 });
  assert.ok(clamped.y >= 0.94 - 1e-6);
});

test('clampCameraPosition prevents camera clipping inside monitor chassis', () => {
  const clampedFront = clampCameraPosition({ x: 0, y: 1.15, z: -0.5 });
  assert.ok(clampedFront.z >= -0.39 - 1e-6);

  const clampedBack = clampCameraPosition({ x: 0, y: 1.15, z: -0.66 });
  assert.ok(clampedBack.z <= -0.78 + 1e-6);
});

test('isFrontMonitorFacing returns true for desk and focus presets and false behind or steeply oblique to monitor', () => {
  assert.equal(isFrontMonitorFacing(CAMERA_PRESETS.desk.position), true);
  assert.equal(isFrontMonitorFacing(CAMERA_PRESETS.focus.position), true);
  assert.equal(isFrontMonitorFacing({ x: 0, y: 1.2, z: -0.82 }), false);
  assert.equal(isFrontMonitorFacing({ x: 1.8, y: 1.2, z: -0.5 }), false);
});

test('getNextComputerCameraMode cycles smoothly orbit -> desk -> focus -> orbit', () => {
  assert.equal(getNextComputerCameraMode('orbit'), 'desk');
  assert.equal(getNextComputerCameraMode('desk'), 'focus');
  assert.equal(getNextComputerCameraMode('focus'), 'orbit');
});
