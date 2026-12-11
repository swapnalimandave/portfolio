import test from 'node:test';
import assert from 'node:assert/strict';
import { MAGIC_KB_SPEC, MAGIC_KEYBOARD_KEYS } from './keyboardLayout';

test('full-size Magic Keyboard includes all 3 zones and expected 109 keys', () => {
  assert.equal(MAGIC_KEYBOARD_KEYS.length, 109);
  const mainKeys = MAGIC_KEYBOARD_KEYS.filter((k) => k.zone === 'main');
  const navKeys = MAGIC_KEYBOARD_KEYS.filter((k) => k.zone === 'nav');
  const numKeys = MAGIC_KEYBOARD_KEYS.filter((k) => k.zone === 'numpad');

  assert.equal(mainKeys.length, 74);
  assert.equal(navKeys.length, 13);
  assert.equal(numKeys.length, 22);

  const ids = new Set(MAGIC_KEYBOARD_KEYS.map((k) => k.id));
  for (const requiredId of [
    'esc',
    'f12',
    'tab',
    'caps',
    'return',
    'lshift',
    'rshift',
    'space',
    'arrow-up',
    'arrow-left',
    'arrow-down',
    'arrow-right',
    'num-clear',
    'num-0',
    'num-enter'
  ]) {
    assert.ok(ids.has(requiredId), `Missing expected key ${requiredId}`);
  }
});

test('all keys fit cleanly inside keyboard housing with zero inter-key overlap', () => {
  const halfW = MAGIC_KB_SPEC.bodyWidth / 2 - 0.004;
  const halfD = MAGIC_KB_SPEC.bodyDepth / 2 - 0.004;

  for (const k of MAGIC_KEYBOARD_KEYS) {
    assert.ok(k.x - k.width / 2 >= -halfW, `${k.id} overflows left housing edge`);
    assert.ok(k.x + k.width / 2 <= halfW, `${k.id} overflows right housing edge`);
    assert.ok(k.z - k.depth / 2 >= -halfD, `${k.id} overflows rear housing edge`);
    assert.ok(k.z + k.depth / 2 <= halfD, `${k.id} overflows front housing edge`);
  }

  for (let i = 0; i < MAGIC_KEYBOARD_KEYS.length; i++) {
    const a = MAGIC_KEYBOARD_KEYS[i];
    for (let j = i + 1; j < MAGIC_KEYBOARD_KEYS.length; j++) {
      const b = MAGIC_KEYBOARD_KEYS[j];
      const overlapX = Math.abs(a.x - b.x) < (a.width + b.width) / 2 - 0.0005;
      const overlapZ = Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 - 0.0005;
      assert.equal(
        overlapX && overlapZ,
        false,
        `Keys ${a.id} and ${b.id} overlap geometrically`
      );
    }
  }
});
