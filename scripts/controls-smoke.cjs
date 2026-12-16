const assert = require('node:assert/strict');
const { normalizePassKey, mapGameActionKeys, getShootKeyLabel } = require(process.argv[2]);

function map(passKey, pressed = [], held = [], released = []) {
  const pressedSet = new Set(pressed);
  const heldSet = new Set(held);
  const releasedSet = new Set(released);
  return mapGameActionKeys(passKey, pressedSet, (key) => heldSet.has(key), releasedSet);
}

assert.equal(normalizePassKey('x'), 'x');
assert.equal(normalizePassKey('r'), 'r');
assert.equal(normalizePassKey('z'), 'r');
assert.equal(normalizePassKey(null), 'r');
assert.equal(getShootKeyLabel('r'), 'X / SPACE');
assert.equal(getShootKeyLabel('x'), 'SPACE');

// R assignment: R passes; X and Space retain the existing shoot/block action.
assert.deepEqual(map('r', ['r']), {
  passPressed: true, shootPressed: false, shootHeld: false, shootReleased: false
});
assert.equal(map('r', ['x']).shootPressed, true);
assert.equal(map('r', [' ']).shootPressed, true);
assert.equal(map('r', [], ['x']).shootHeld, true);
assert.equal(map('r', [], [], ['x']).shootReleased, true);

// X assignment: X can only pass; Space becomes the keyboard shoot/block action.
assert.deepEqual(map('x', ['x'], ['x'], ['x']), {
  passPressed: true, shootPressed: false, shootHeld: false, shootReleased: false
});
assert.equal(map('x', [' ']).shootPressed, true);
assert.equal(map('x', [], [' ']).shootHeld, true);
assert.equal(map('x', [], [], [' ']).shootReleased, true);

// Touch buttons remain independent in either keyboard layout.
assert.equal(map('x', ['touch-pass']).passPressed, true);
assert.equal(map('x', ['touch-shoot']).shootPressed, true);
assert.equal(map('x', [], ['touch-shoot']).shootHeld, true);
assert.equal(map('x', [], [], ['touch-shoot']).shootReleased, true);
console.log('Keyboard pass-key bindings: all checks passed.');
