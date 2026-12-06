const assert = require('node:assert/strict');

const [playersPath, synergyPath] = process.argv.slice(2);
if (!playersPath || !synergyPath) {
  throw new Error('Compiled players.js and synergy.js paths are required.');
}

const { PLAYERS, STARTER_PLAYERS } = require(playersPath);
const {
  getActiveTeamSynergy,
  getTeamSynergyProgress,
  applyTeamSynergy
} = require(synergyPath);

function player(id) {
  const entry = [...PLAYERS, ...STARTER_PLAYERS].find((item) => item.id === id);
  assert.ok(entry, 'Missing synergy roster player: ' + id);
  return entry;
}

const bulls = [player('SG-11'), player('SF-11'), player('PF-16')];
const bullsSynergy = getActiveTeamSynergy(bulls);
assert.equal(bullsSynergy?.id, 'bulls-97-98');
assert.equal(bullsSynergy?.speedBonus, 0.3);

const warriors1516 = [player('PG-01'), player('SG-08'), player('SF-46')];
const warriors1516Synergy = getActiveTeamSynergy(warriors1516);
assert.equal(warriors1516Synergy?.id, 'warriors-15-16');
assert.equal(warriors1516Synergy?.speedBonus, 0.3);
assert.equal(warriors1516Synergy?.threePointBonus, 0.5);

const warriors1617 = [player('PG-01'), player('SG-08'), player('SF-02')];
const warriors1617Synergy = getActiveTeamSynergy(warriors1617);
assert.equal(warriors1617Synergy?.id, 'warriors-16-17');
assert.equal(warriors1617Synergy?.speedBonus, 0.2);
assert.equal(warriors1617Synergy?.threePointBonus, 0.4);

// The three shared Warriors core players cannot accidentally trigger both eras.
const sharedCore = [player('PG-01'), player('SG-08'), player('PF-37')];
assert.equal(getActiveTeamSynergy(sharedCore), null);
const sharedProgress = getTeamSynergyProgress(sharedCore);
assert.ok(sharedProgress.some((entry) => entry.id === 'warriors-15-16' && entry.matchedCount === 3 && entry.needsKeyPlayer));
assert.ok(sharedProgress.some((entry) => entry.id === 'warriors-16-17' && entry.matchedCount === 3 && entry.needsKeyPlayer));

// An incomplete lineup never activates a bonus.
assert.equal(getActiveTeamSynergy(bulls.slice(0, 2)), null);

// Bonuses are applied to temporary player profiles and capped at 10.0.
const curry = player('PG-01');
const boosted = applyTeamSynergy([curry], warriors1617Synergy)[0];
assert.equal(boosted.stats.speed, 9.7);
assert.equal(boosted.stats.threePoint, 10);
assert.equal(curry.stats.speed, 9.5);
assert.equal(curry.stats.threePoint, 10);

const bullsBoost = applyTeamSynergy(bulls, bullsSynergy);
assert.equal(bullsBoost[0].stats.speed, Number((bulls[0].stats.speed + 0.3).toFixed(1)));
assert.equal(bullsBoost[1].stats.speed, Number((bulls[1].stats.speed + 0.3).toFixed(1)));

console.log('Team synergy tests passed: Bulls 97-98, Warriors 15-16 / 16-17, key-player gating, temporary stat bonuses and caps.');
