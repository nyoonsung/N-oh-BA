const assert = require('node:assert/strict');
const {
  BACKCOURT_SHOT_CHANCE_MULTIPLIER,
  applyBackcourtShotPenalty,
  isBackcourtShot
} = require(process.argv[2]);

assert.equal(BACKCOURT_SHOT_CHANCE_MULTIPLIER, 0.25, 'Backcourt shot multiplier should keep only one quarter of the normal chance.');

// Team attacks the right basket: its own half is left of midcourt.
assert.equal(isBackcourtShot(300, 1130), true);
assert.equal(isBackcourtShot(900, 1130), false);
assert.equal(applyBackcourtShotPenalty(0.8, 300, 1130), 0.2);
assert.equal(applyBackcourtShotPenalty(0.8, 900, 1130), 0.8);

// Team attacks the left basket: its own half is right of midcourt.
assert.equal(isBackcourtShot(900, 70), true);
assert.equal(isBackcourtShot(300, 70), false);
assert.equal(applyBackcourtShotPenalty(0.8, 900, 70), 0.2);
assert.equal(applyBackcourtShotPenalty(0.8, 300, 70), 0.8);

// The halfway line itself is neutral regardless of attack direction.
assert.equal(isBackcourtShot(600, 70), false);
assert.equal(isBackcourtShot(600, 1130), false);

console.log('Backcourt shot tests passed: both court directions, midcourt boundary, and 75% chance reduction.');
