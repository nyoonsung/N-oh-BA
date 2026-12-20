const assert = require('node:assert/strict');
const { normalizePassKey, mapGameActionKeys, getShootKeyLabel } = require(process.argv[2]);

function map(passKey, pressed = [], held = [], released = []) {
  const pressedSet = new Set(pressed);
  const heldSet = new Set(held);
  const releasedSet = new Set(released);
  return mapGameActionKeys(passKey, pressedSet, (key) => heldSet.has(key), releasedSet);
}

assert.equal(normalizePassKey('z'), 'z');
assert.equal(normalizePassKey('r'), 'r');
assert.equal(normalizePassKey('x'), 'z');
assert.equal(normalizePassKey(null), 'z');
assert.equal(getShootKeyLabel(), 'X / SPACE');

// Z assignment: Z passes; X and Space always remain shoot/block.
assert.deepEqual(map('z', ['z']), {
  passPressed: true, shootPressed: false, shootHeld: false, shootReleased: false
});
assert.equal(map('z', ['r']).passPressed, false);
assert.equal(map('z', ['x']).shootPressed, true);
assert.equal(map('z', [' ']).shootPressed, true);
assert.equal(map('z', [], ['x']).shootHeld, true);
assert.equal(map('z', [], [' ']).shootHeld, true);
assert.equal(map('z', [], [], ['x']).shootReleased, true);
assert.equal(map('z', [], [], [' ']).shootReleased, true);

// R assignment: R passes; X and Space remain exactly the same shoot/block keys.
assert.deepEqual(map('r', ['r']), {
  passPressed: true, shootPressed: false, shootHeld: false, shootReleased: false
});
assert.equal(map('r', ['z']).passPressed, false);
assert.equal(map('r', ['x']).shootPressed, true);
assert.equal(map('r', [' ']).shootPressed, true);
assert.equal(map('r', [], ['x']).shootHeld, true);
assert.equal(map('r', [], [' ']).shootHeld, true);
assert.equal(map('r', [], [], ['x']).shootReleased, true);
assert.equal(map('r', [], [], [' ']).shootReleased, true);

// Touch buttons stay independent and keep their existing behavior.
for (const passKey of ['z', 'r']) {
  assert.equal(map(passKey, ['touch-pass']).passPressed, true);
  assert.equal(map(passKey, ['touch-shoot']).shootPressed, true);
  assert.equal(map(passKey, [], ['touch-shoot']).shootHeld, true);
  assert.equal(map(passKey, [], [], ['touch-shoot']).shootReleased, true);
}
console.log('Z/R pass selection and X/Space shooting: all checks passed.');
