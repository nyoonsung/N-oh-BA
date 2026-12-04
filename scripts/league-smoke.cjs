const assert = require('node:assert/strict');

const leaguePath = process.argv[2];
if (!leaguePath) throw new Error('Compiled league module path is required.');

const {
  NBA_TEAMS,
  AI_LEVELS,
  createLeagueCareer,
  getConferenceTeams,
  getTeamRoster,
  getLeagueOpponent,
  startLeagueSeason,
  startNextLeagueSeason,
  applyLeagueResult
} = require(leaguePath);

assert.equal(NBA_TEAMS.length, 30, 'There must be 30 NBA franchises.');
assert.equal(getConferenceTeams('Eastern').length, 15, 'Eastern Conference must have 15 teams.');
assert.equal(getConferenceTeams('Western').length, 15, 'Western Conference must have 15 teams.');
assert.equal(AI_LEVELS.length, 10, 'There must be 10 AI difficulty levels.');

for (const team of NBA_TEAMS) {
  const season = startLeagueSeason(createLeagueCareer(), team.id).season;
  assert.ok(season, team.id + ': season should be created.');
  assert.equal(season.fixtures.length, 14, team.id + ': must have exactly 14 regular-season fixtures.');
  assert.equal(season.standings.length, 15, team.id + ': conference standings must include 15 teams.');
  assert.equal(new Set(season.fixtures.map((fixture) => fixture.opponentId)).size, 14, team.id + ': each conference opponent must appear once.');
  assert.ok(season.fixtures.every((fixture) => fixture.opponentId !== team.id), team.id + ': cannot play itself.');
  assert.ok(season.fixtures.every((fixture) => NBA_TEAMS.find((candidate) => candidate.id === fixture.opponentId)?.conference === team.conference), team.id + ': fixtures must stay inside the selected conference.');
  const roster = getTeamRoster(team.id);
  assert.equal(roster.length, 3, team.id + ': each arcade franchise must provide three active players.');
  assert.equal(new Set(roster.map((player) => player.id)).size, 3, team.id + ': franchise player IDs must be unique.');
  assert.ok(roster.every((player) => player.name && Number.isInteger(player.number)), team.id + ': franchise players must have names and jersey numbers.');
}

let career = startLeagueSeason(createLeagueCareer(), 'BOS');
let played = 0;
while (getLeagueOpponent(career) && played < 25) {
  const result = applyLeagueResult(career, [42, 24]);
  assert.equal(result.recorded, true, 'Every active league game should be recordable.');
  career = result.career;
  played += 1;
}
assert.equal(career.season.stage, 'champion', 'A perfect season run should reach the NBA championship.');
assert.equal(career.championships, 1, 'Winning the Finals should add one championship.');
assert.equal(career.aiLevel, 2, 'Winning the Finals should advance AI difficulty exactly one level.');

const next = startNextLeagueSeason(career);
assert.equal(next.aiLevel, 2, 'The next season should keep the newly unlocked AI level.');
assert.equal(next.season.fixtures.length, 14, 'Every new season should reset to 14 regular-season games.');
assert.equal(next.season.number, 2, 'The second season should be numbered correctly.');

console.log('League smoke tests passed: 30 teams, 15/15 conferences, 14 fixtures, 3-player rosters, playoffs, Finals, and AI progression.');
