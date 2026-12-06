const assert = require('node:assert/strict');
const {
  BACKCOURT_SHOT_CHANCE_MULTIPLIER,
  applyBackcourtShotPenalty,
  isBackcourtShot,
  getShotDistanceMultiplier
} = require(process.argv[2]);

assert.equal(BACKCOURT_SHOT_CHANCE_MULTIPLIER, 0.00001, 'Backcourt heaves should retain only 0.001 percent of adjusted chance.');

// Team attacks the right basket: its own half is left of midcourt.
assert.equal(isBackcourtShot(300, 1130), true);
assert.equal(isBackcourtShot(900, 1130), false);
assert.ok(Math.abs(applyBackcourtShotPenalty(0.8, 300, 1130) - 0.000008) < 1e-15);
assert.equal(applyBackcourtShotPenalty(0.8, 900, 1130), 0.8);

// Team attacks the left basket: its own half is right of midcourt.
assert.equal(isBackcourtShot(900, 70), true);
assert.equal(isBackcourtShot(300, 70), false);
assert.ok(Math.abs(applyBackcourtShotPenalty(0.8, 900, 70) - 0.000008) < 1e-15);
assert.equal(applyBackcourtShotPenalty(0.8, 300, 70), 0.8);

// The halfway line itself is neutral regardless of attack direction.
assert.equal(isBackcourtShot(600, 70), false);
assert.equal(isBackcourtShot(600, 1130), false);

assert.ok(getShotDistanceMultiplier(70) > getShotDistanceMultiplier(300));
assert.ok(getShotDistanceMultiplier(300) > getShotDistanceMultiplier(650));
console.log('Backcourt shot tests passed: both court directions, midcourt boundary, 0.001-percent own-half multiplier, and decreasing accuracy with distance.');
