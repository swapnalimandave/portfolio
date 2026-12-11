import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MUG_DIMENSIONS,
  PEN_CUP_DIMENSIONS,
  STATIONERY_ITEMS_SPEC,
  STEAM_WISP_COUNT,
  computeSteamWispState,
  getStationeryPointAtHeight
} from './accessorySpecs';

test('stationery items fit cleanly inside ceramic pen cup without wall penetration', () => {
  for (const item of STATIONERY_ITEMS_SPEC) {
    assert.ok(
      item.baseY >= PEN_CUP_DIMENSIONS.floorY,
      `${item.id} base sits at or above cup interior floor`
    );
    const basePt = getStationeryPointAtHeight(item, item.baseY);
    const rimPt = getStationeryPointAtHeight(item, PEN_CUP_DIMENSIONS.rimY);
    assert.ok(
      basePt.radialDist + item.outerRadius <= PEN_CUP_DIMENSIONS.innerRadius,
      `${item.id} base clears inner wall (${basePt.radialDist} + ${item.outerRadius})`
    );
    assert.ok(
      rimPt.radialDist + item.outerRadius <= PEN_CUP_DIMENSIONS.innerRadius,
      `${item.id} clears cup rim (${rimPt.radialDist} + ${item.outerRadius})`
    );
  }
});

test('steam wisps originate strictly inside coffee surface, rise smoothly, and fade cleanly', () => {
  assert.equal(STEAM_WISP_COUNT, 3);
  const early = computeSteamWispState(0, 0.0, STEAM_WISP_COUNT);
  const mid = computeSteamWispState(0, 2.0, STEAM_WISP_COUNT);
  const late = computeSteamWispState(0, 4.3, STEAM_WISP_COUNT);

  assert.ok(early.offsetY > MUG_DIMENSIONS.coffeeSurfaceY);
  assert.ok(mid.offsetY > early.offsetY);
  assert.ok(late.offsetY > mid.offsetY);
  assert.ok(mid.opacity > late.opacity);
  for (let i = 0; i < STEAM_WISP_COUNT; i++) {
    const s = computeSteamWispState(i, 1.5, STEAM_WISP_COUNT);
    assert.ok(Math.hypot(s.offsetX, s.offsetZ) < MUG_DIMENSIONS.coffeeRadius * 0.75);
  }
});
