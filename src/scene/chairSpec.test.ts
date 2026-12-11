import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAIR_SPEC,
  getCasterGroundClearance,
  getChairFacingVector,
  getChairTotalHeight,
  getSeatTopY
} from './chairSpec';

test('CHAIR_SPEC keeps chair compact and proportionate to the desk', () => {
  assert.ok(CHAIR_SPEC.seatRadius * 2 <= 0.47, 'circular seat diameter stays compact (<= 47cm)');
  assert.ok(CHAIR_SPEC.backrestWidth <= 0.44, 'backrest stays compact and medium-width');
  const totalHeight = getChairTotalHeight();
  assert.ok(totalHeight >= 0.84 && totalHeight <= 0.92, 'medium-height ergonomic backrest');
  assert.ok(CHAIR_SPEC.baseRadius <= 0.27, 'five-star base stays compact');
});

test('CHAIR_SPEC ensures proper vertical clearance, rug contact, and clearances', () => {
  assert.equal(getCasterGroundClearance(), 0);
  assert.equal(CHAIR_SPEC.positionY, 0.014, 'chair sits flush on top of 14mm area rug');
  const seatTop = getSeatTopY();
  assert.ok(seatTop >= 0.47 && seatTop <= 0.52, 'ergonomic seat height below 0.76m desk');
  assert.ok(CHAIR_SPEC.backrestBottomY > seatTop - 0.02, 'backrest clears circular seat cleanly');
  assert.ok(CHAIR_SPEC.armTopY > seatTop + 0.08, 'armrest pads sit ergonomically above seat cushion');
  assert.ok(CHAIR_SPEC.armSideX > CHAIR_SPEC.seatRadius, 'armrest frames clear circular seat edge cleanly');
});

test('CHAIR_SPEC faces naturally toward the desk without clipping front edge', () => {
  const facing = getChairFacingVector();
  // Desk center is at (0, -0.42), keyboard at (0, -0.20), chair is at (+0.48, +0.45)
  assert.ok(facing.x < -0.25 && facing.z < -0.7, 'chair front (-Z) points toward desk center');
  const closestDeskClearance = CHAIR_SPEC.positionZ - CHAIR_SPEC.baseRadius - -0.02;
  assert.ok(closestDeskClearance > 0.15, 'chair clears front edge of desk apron cleanly');
});
