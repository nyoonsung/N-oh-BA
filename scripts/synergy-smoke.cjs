const assert = require('node:assert/strict');

const [playersPath, synergyPath] = process.argv.slice(2);
if (!playersPath || !synergyPath) throw new Error('Compiled players.js and synergy.js paths are required.');

const { PLAYERS, STARTER_PLAYERS } = require(playersPath);
const { TEAM_SYNERGIES, getActiveTeamSynergy, getEligibleTeamSynergies, getTeamSynergyProgress, getTeamSynergiesForPlayer, applyTeamSynergy } = require(synergyPath);
function player(id) {
  const found = [...PLAYERS, ...STARTER_PLAYERS].find((item) => item.id === id);
  assert.ok(found, 'Missing synergy roster player: ' + id);
  return found;
}
assert.equal(TEAM_SYNERGIES.length, 20);
for (const synergy of TEAM_SYNERGIES) for (const id of synergy.playerIds) player(id);
assert.deepEqual(getTeamSynergiesForPlayer('PG-01').map((item) => item.id), ['warriors-15-16','warriors-16-17']);
assert.deepEqual(getTeamSynergiesForPlayer('unknown-player'), []);

// The same Bulls core can represent three different seasons; the player picks the season.
const bulls = [player('SG-11'), player('SF-11'), player('PF-16')];
assert.deepEqual(getEligibleTeamSynergies(bulls).map((x) => x.id), ['bulls-95-96','bulls-96-97','bulls-97-98']);
assert.equal(getActiveTeamSynergy(bulls), null);
assert.equal(getActiveTeamSynergy(bulls, 'bulls-97-98')?.speedBonus, 0.3);
assert.equal(getActiveTeamSynergy(bulls, 'bulls-96-97')?.defenseBonus, 0.2);

// Curry, Klay and Draymond qualify for both Warriors eras and can choose either effect.
const warriors = [player('PG-01'), player('SG-08'), player('PF-37')];
assert.deepEqual(getEligibleTeamSynergies(warriors).map((x) => x.id), ['warriors-15-16','warriors-16-17']);
assert.equal(getActiveTeamSynergy(warriors), null);
assert.equal(getActiveTeamSynergy(warriors, 'warriors-15-16')?.threePointBonus, 0.5);
assert.equal(getActiveTeamSynergy(warriors, 'warriors-16-17')?.threePointBonus, 0.4);

// A sole eligible team triggers automatically.
const heat = [player('SF-01'), player('SG-13'), player('PF-26')];
assert.equal(getActiveTeamSynergy(heat)?.id, 'heat-12-13');

// Two matching players are progress only, not a completed synergy.
const progress = getTeamSynergyProgress([player('PG-01'), player('SG-08')]);
assert.ok(progress.some((x) => x.id === 'warriors-15-16' && x.matchedCount === 2 && !x.eligible));

// Stats receive a temporary capped bonus; the saved player object stays unchanged.
const curry = player('PG-01');
const synergy = getActiveTeamSynergy(warriors, 'warriors-15-16');
const boosted = applyTeamSynergy([curry], synergy)[0];
assert.equal(boosted.stats.speed, 9.8);
assert.equal(boosted.stats.threePoint, 10);
assert.equal(curry.stats.speed, 9.5);
assert.equal(curry.stats.threePoint, 10);

console.log('Team synergy tests passed: 20 teams, any-three activation, manual overlapping season choice, and capped temporary stats.');
