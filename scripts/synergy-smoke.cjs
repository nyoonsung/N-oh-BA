const assert = require('node:assert/strict');
const [playersPath, synergyPath] = process.argv.slice(2);
if (!playersPath || !synergyPath) throw new Error('Compiled players.js and synergy.js paths are required.');

const { PLAYERS, STARTER_PLAYERS } = require(playersPath);
const {
  TEAM_SYNERGIES, FAMILY_SYNERGIES, NATIONAL_SYNERGIES, ALL_SYNERGIES,
  getActiveTeamSynergy, getActiveTeamSynergies, getEligibleTeamSynergies, getTeamSynergyProgress,
  getTeamSynergiesForPlayer, requiresTeamSynergyChoice, applyTeamSynergy, applyTeamSynergies
} = require(synergyPath);
function player(id) {
  const found = [...PLAYERS, ...STARTER_PLAYERS].find((item) => item.id === id);
  assert.ok(found, 'Missing synergy roster player: ' + id);
  return found;
}

assert.equal(TEAM_SYNERGIES.length, 97);
assert.equal(FAMILY_SYNERGIES.length, 9);
assert.equal(NATIONAL_SYNERGIES.length, 22);
assert.equal(ALL_SYNERGIES.length, 128);
assert.equal(new Set(ALL_SYNERGIES.map((item) => item.id)).size, ALL_SYNERGIES.length);
for (const synergy of ALL_SYNERGIES) {
  for (const id of synergy.playerIds) player(id);
  assert.equal(new Set(synergy.playerIds).size, synergy.playerIds.length);
}
assert.deepEqual(getTeamSynergiesForPlayer('unknown-player'), []);
assert.ok(getTeamSynergiesForPlayer('PG-01').some((item) => item.id === 'family-curry'));
assert.ok(getTeamSynergiesForPlayer('SG-61').some((item) => item.id === 'family-james'));
assert.ok(getTeamSynergiesForPlayer('PG-01').some((item) => item.id === 'warriors-15-16'));
assert.ok(getTeamSynergiesForPlayer('SG-11').some((item) => item.id === 'bulls-95-96'));
for (const synergy of TEAM_SYNERGIES) {
  for (const id of synergy.playerIds) {
    assert.ok(getTeamSynergiesForPlayer(id).some((entry) => entry.id === synergy.id),
      'Every historical team synergy must be searchable from each listed player: ' + synergy.id + ' / ' + id);
  }
}

// Bulls seasons and Warriors seasons keep their manual overlapping-season choice.
const bulls = [player('SG-11'), player('SF-11'), player('PF-16')];
assert.deepEqual(getEligibleTeamSynergies(bulls).map((x) => x.id), ['bulls-95-96','bulls-96-97','bulls-97-98']);
assert.equal(getActiveTeamSynergy(bulls), null);
assert.equal(requiresTeamSynergyChoice(bulls), true, 'Overlapping historical seasons still require a manual choice.');
assert.equal(requiresTeamSynergyChoice(bulls, 'bulls-97-98'), false);
assert.equal(getActiveTeamSynergy(bulls, 'bulls-97-98')?.speedBonus, 0.3);
assert.equal(getActiveTeamSynergy(bulls, 'bulls-96-97')?.defenseBonus, 0.2);

const warriors = [player('PG-01'), player('SG-08'), player('PF-37')];
assert.deepEqual(getEligibleTeamSynergies(warriors).map((x) => x.id).sort(), [
  'warriors-14-15','warriors-15-16','warriors-16-17','warriors-17-18','warriors-18-19','warriors-21-22'
].sort());
assert.equal(getActiveTeamSynergy(warriors), null);
assert.equal(getActiveTeamSynergy(warriors, 'warriors-15-16')?.threePointBonus, 0.5);

// One old Heat season and the overlapping Big Three seasons.
const heat0607 = [player('SG-13'), player('C-14'), player('PF-78')];
assert.equal(getActiveTeamSynergy(heat0607)?.id, 'heat-05-06');
const heatBigThree = [player('SF-01'), player('SG-13'), player('PF-26')];
assert.deepEqual(getEligibleTeamSynergies(heatBigThree).map((x) => x.id).filter((id) => id.startsWith('heat-')), ['heat-12-13','heat-10-11']);

// LeBron and Bronny: two required relatives plus any third lineup player.
const jamesFamily = [player('SF-01'), player('SG-61'), player('PG-29')];
assert.deepEqual(getEligibleTeamSynergies(jamesFamily).map((x) => x.id), ['family-james']);
assert.equal(getActiveTeamSynergy(jamesFamily)?.id, 'family-james');

// Curry family: Dell, Stephen and Seth must all be in the three-player lineup.
const curryFamily = [player('PG-01'), player('SG-62'), player('SG-63')];
assert.deepEqual(getEligibleTeamSynergies(curryFamily).map((x) => x.id), ['family-curry']);
assert.equal(getActiveTeamSynergy(curryFamily)?.id, 'family-curry');
const incompleteCurry = getTeamSynergyProgress([player('PG-01'), player('SG-62'), player('PG-29')]);
assert.ok(incompleteCurry.some((x) => x.id === 'family-curry' && x.matchedCount === 2 && x.requiredCount === 3 && !x.eligible));

// Other family combinations represented in the player collection.
for (const [id, ids] of [
  ['family-hardaway', ['PG-66','SG-57','PG-29']],
  ['family-sabonis', ['C-20','PF-06','PG-29']],
  ['family-nance', ['PF-91','PF-92','PG-29']],
  ['family-barry', ['SF-90','SG-60','SG-92']],
  ['family-gasol', ['PF-19','C-22','PG-29']],
  ['family-lopez', ['C-29','C-92','PG-29']],
  ['family-morris', ['SF-56','PF-89','PG-29']]
]) {
  assert.ok(getEligibleTeamSynergies(ids.map(player)).some((item) => item.id === id), id + ' should activate');
}

// Additional historical teams.
assert.ok(getEligibleTeamSynergies(['PG-64','SG-59','SF-31'].map(player)).some((item) => item.id === 'kings-01-02'));
assert.ok(getEligibleTeamSynergies(['PG-10','SF-03','SG-06'].map(player)).some((item) => item.id === 'celtics-23-24'));

const progress = getTeamSynergyProgress([player('PG-01'), player('SG-08')]);
assert.ok(progress.some((x) => x.id === 'warriors-15-16' && x.matchedCount === 2 && x.requiredCount === 3 && !x.eligible));

const kkLineup = [player('MY-01'), player('MY-02'), player('MY-03')];
assert.deepEqual(
  ALL_SYNERGIES.filter((item) => item.stackable).map((item) => item.id).sort(),
  ['crew-kkamang', 'school-pungsan'].sort(),
  'Only Pungsan High School and Kkamang may bypass the synergy selection limit.'
);
assert.equal(requiresTeamSynergyChoice(kkLineup), false,
  'The two requested school synergies must not require a manual choice before starting.');
assert.deepEqual(
  getEligibleTeamSynergies(kkLineup).map((x) => x.id).sort(),
  ['crew-kkamang', 'school-pungsan'].sort()
);
assert.deepEqual(
  getActiveTeamSynergies(kkLineup).map((x) => x.id).sort(),
  ['crew-kkamang', 'school-pungsan'].sort(),
  'Both requested school synergies must stack on the exact three-player lineup.'
);
const kkBoost = applyTeamSynergies(kkLineup, getActiveTeamSynergies(kkLineup));
for (let i = 0; i < kkLineup.length; i++) {
  for (const stat of ['speed', 'threePoint', 'twoPoint', 'dunk', 'defense']) {
    assert.equal(kkBoost[i].stats[stat], Math.min(10, Number((kkLineup[i].stats[stat] + 2.5).toFixed(1))));
  }
}
assert.ok(getTeamSynergiesForPlayer('MY-01').some((x) => x.id === 'school-pungsan'));
assert.ok(getTeamSynergiesForPlayer('MY-03').some((x) => x.id === 'crew-kkamang'));


// Bonuses are temporary and capped at 10.0; base collection data is unchanged.
const curry = player('PG-01');
const active = getActiveTeamSynergy(warriors, 'warriors-15-16');
const boosted = applyTeamSynergy([curry], active)[0];
assert.equal(boosted.stats.speed, 9.8);
assert.equal(boosted.stats.threePoint, 10);
assert.equal(boosted.stats.twoPoint, curry.stats.twoPoint, 'Existing synergies without a 2PT bonus must not change the new stat.');
assert.equal(curry.stats.speed, 9.5);
assert.equal(curry.stats.threePoint, 10);


  // National rosters: Dream Team, requested Paris 2024 USA lineup, and international teams.
  const dreamTeam = [player('SG-11'), player('SF-11'), player('PF-13')];
  assert.deepEqual(getEligibleTeamSynergies(dreamTeam).map((x) => x.id), ['usa-1992-dream-team']);
  assert.equal(getActiveTeamSynergy(dreamTeam)?.kind, 'national');

  const usaParis = [player('PG-01'), player('SF-01'), player('SG-04')];
  assert.ok(getEligibleTeamSynergies(usaParis).some((x) => x.id === 'usa-2024-paris-24-25'));
  assert.equal(getActiveTeamSynergy(usaParis, 'usa-2024-paris-24-25')?.kind, 'national');

  const argentina = [player('SG-16'), player('SF-79'), player('PF-73')];
  assert.deepEqual(getEligibleTeamSynergies(argentina).map((x) => x.id), ['argentina-2004-golden-generation']);
  assert.equal(getActiveTeamSynergy(argentina)?.kind, 'national');

  const france = [player('SF-74'), player('SG-74'), player('C-09')];
  assert.ok(getEligibleTeamSynergies(france).some((x) => x.id === 'france-2024-paris'));

  const canada = [player('PG-09'), player('PG-34'), player('SF-83')];
  assert.ok(getEligibleTeamSynergies(canada).some((x) => x.id === 'canada-2023-world-cup'));

  const germany = [player('PG-37'), player('SF-35'), player('C-90')];
  assert.ok(getEligibleTeamSynergies(germany).some((x) => x.id === 'germany-2023-world-cup'));

  const australia = [player('PG-75'), player('C-39'), player('C-87')];
  assert.ok(getEligibleTeamSynergies(australia).some((x) => x.id === 'australia-2019-world-cup'));

  console.log('Synergy tests passed: 97 team/special combinations, 22 national teams, 9 family combinations, and stacked school bonuses.');

