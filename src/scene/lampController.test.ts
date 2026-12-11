import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLampLighting,
  formatLampTooltip,
  stepLampTransition
} from './lampController';

test('computeLampLighting disables light and bulb glow completely when lamp is OFF', () => {
  const offDay = computeLampLighting(0, 0);
  const offSleep = computeLampLighting(0, 1);

  assert.equal(offDay.spotIntensity, 0);
  assert.equal(offDay.fillPointIntensity, 0);
  assert.equal(offDay.bulbEmissiveIntensity, 0);
  assert.equal(offDay.reflectorEmissiveIntensity, 0);
  assert.ok(offDay.switchTiltRad < 0);

  assert.equal(offSleep.spotIntensity, 0);
  assert.equal(offSleep.fillPointIntensity, 0);
  assert.equal(offSleep.bulbEmissiveIntensity, 0);
});

test('computeLampLighting produces warm focused illumination and positive switch tilt when ON', () => {
  const onDay = computeLampLighting(1, 0);
  const onSleep = computeLampLighting(1, 1);

  assert.ok(onDay.spotIntensity > 2.0 && onDay.spotIntensity < 4.0);
  assert.ok(onSleep.spotIntensity > onDay.spotIntensity);
  assert.ok(onDay.bulbEmissiveIntensity > 1.5);
  assert.ok(onDay.indicatorEmissiveIntensity > 1.0);
  assert.ok(onDay.switchTiltRad > 0);
});

test('stepLampTransition glides smoothly between OFF and ON without abrupt jumps', () => {
  let mix = 1;
  const steps: number[] = [];
  for (let i = 0; i < 40; i++) {
    const res = stepLampTransition(mix, false, 0.032);
    mix = res.mix;
    steps.push(mix);
    if (res.settled) break;
  }

  assert.ok(steps.length > 3, 'transition should take multiple frames');
  assert.ok(steps[0] < 1 && steps[0] > 0.5, 'first step should ease smoothly');
  assert.equal(steps[steps.length - 1], 0, 'final step settles at 0');
});

test('formatLampTooltip reflects ON/OFF state clearly', () => {
  assert.match(formatLampTooltip(true), /ON/);
  assert.match(formatLampTooltip(false), /OFF/);
});
