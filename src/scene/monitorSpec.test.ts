import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MONITOR_SPEC,
  evalMonitorRearZ,
  getMonitorClearanceAboveDesk
} from './monitorSpec';

test('MONITOR_SPEC reduces overall monitor footprint and uses a slim edge profile', () => {
  assert.ok(MONITOR_SPEC.bodyWidth < 0.92, 'monitor width should be noticeably slimmer than legacy 1.11m');
  assert.ok(MONITOR_SPEC.bodyHeight < 0.62, 'monitor height should be noticeably shorter than legacy 0.71m');
  assert.ok(MONITOR_SPEC.edgeDepth <= 0.013, 'display edge profile should stay slim');
  assert.ok(getMonitorClearanceAboveDesk() >= 0.075, 'chin should clear desk cleanly to reveal stand');
});

test('MONITOR_SPEC preserves exact 1040:625 display aspect ratio and 1:1 CSS3D scaling', () => {
  const expectedAspect = 1040 / 625;
  const actualAspect = MONITOR_SPEC.screenWidth / MONITOR_SPEC.screenHeight;
  assert.ok(Math.abs(actualAspect - expectedAspect) < 1e-6);
  assert.ok(Math.abs(MONITOR_SPEC.css3dScale * 1040 - MONITOR_SPEC.screenWidth) < 1e-6);
  assert.ok(Math.abs(MONITOR_SPEC.css3dScale * 625 - MONITOR_SPEC.screenHeight) < 1e-6);

  // Screen must fit cleanly inside body bezels and above chin
  const screenTop = MONITOR_SPEC.screenCenterY + MONITOR_SPEC.screenHeight * 0.5;
  const screenBot = MONITOR_SPEC.screenCenterY - MONITOR_SPEC.screenHeight * 0.5;
  const bodyHalfH = MONITOR_SPEC.bodyHeight * 0.5;
  assert.ok(Math.abs(bodyHalfH - screenTop - MONITOR_SPEC.topBezel) < 1e-6);
  assert.ok(Math.abs(screenBot - (-bodyHalfH) - MONITOR_SPEC.chinHeight) < 1e-6);
});

test('evalMonitorRearZ produces a smooth convex rear crown tapering to slim outer edge', () => {
  const zCenter = evalMonitorRearZ(0, 0);
  const zMid = evalMonitorRearZ(0.2, 0.1);
  const zEdge = evalMonitorRearZ(MONITOR_SPEC.bodyWidth * 0.5, 0);

  assert.ok(zCenter < zMid);
  assert.ok(zMid < zEdge);
  assert.ok(Math.abs(zEdge + MONITOR_SPEC.edgeDepth) < 1e-6);
});
