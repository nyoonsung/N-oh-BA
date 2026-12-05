const assert = require('node:assert/strict');

const leaguePath = process.argv[2];
if (!leaguePath) throw new Error('Compiled league.js path is required.');
const { NBA_TEAMS, getTeamRoster, getTeam } = require(leaguePath);

const expectedPatterns = new Set([
  'classic', 'minimal', 'pinstripe', 'side-panel', 'diagonal',
  'double-stripe', 'chevron', 'color-block', 'gradient-band', 'vertical-stripe'
]);
assert.equal(NBA_TEAMS.length, 30, 'All 30 NBA franchise uniforms must be configured.');
assert.equal(new Set(NBA_TEAMS.map((team) => team.id)).size, 30, 'Franchise IDs must be unique.');

const uniformIds = new Set();
for (const team of NBA_TEAMS) {
  const home = getTeamRoster(team.id, 'association');
  const away = getTeamRoster(team.id, 'icon');
  assert.equal(home.length, 3, team.id + ': association lineup must contain three players.');
  assert.equal(away.length, 3, team.id + ': icon lineup must contain three players.');
  const homeUniform = home[0].uniform;
  const awayUniform = away[0].uniform;
  assert.ok(homeUniform && awayUniform, team.id + ': both editions need a uniform theme.');
  assert.equal(homeUniform.id, team.id + '-association');
  assert.equal(awayUniform.id, team.id + '-icon');
  assert.equal(homeUniform.base, '#F4F2EA', team.id + ': Association base should be light.');
  assert.equal(awayUniform.base, team.colors[0], team.id + ': Icon base must use the franchise primary color.');
  assert.equal(homeUniform.trim, team.colors[0]);
  assert.equal(awayUniform.trim, team.colors[1]);
  assert.equal(homeUniform.mark, team.id);
  assert.equal(awayUniform.mark, team.id);
  assert.ok(expectedPatterns.has(homeUniform.pattern), team.id + ': unsupported home pattern.');
  assert.ok(expectedPatterns.has(awayUniform.pattern), team.id + ': unsupported away pattern.');
  assert.ok(homeUniform.number && awayUniform.number, team.id + ': jersey numbers need contrast colors.');
  for (const player of [...home, ...away]) {
    assert.ok(player.uniform && player.uniform.id.startsWith(team.id + '-'));
    assert.equal(player.uniform.mark, team.id);
  }
  assert.ok(home.every((player) => player.uniform.id === homeUniform.id), team.id + ': same-team players must share one home uniform.');
  assert.ok(away.every((player) => player.uniform.id === awayUniform.id), team.id + ': same-team players must share one away uniform.');
  assert.notEqual(homeUniform.base, awayUniform.base, team.id + ': home and away uniforms must remain distinguishable.');
  uniformIds.add(homeUniform.id);
  uniformIds.add(awayUniform.id);
}
assert.equal(uniformIds.size, 60, 'Every franchise edition must have a distinct cache identity.');
assert.equal(getTeamRoster(NBA_TEAMS[0].id)[0].uniform.edition, 'icon', 'Default roster edition must remain compatible with existing callers.');
assert.equal(getTeam('HOU').colors[1], '#FEC524', 'Houston primary set should retain its updated red-and-gold identity.');

console.log('Franchise uniform checks passed: 30 teams, 60 editions, consistent three-player kits, team color bindings, unique sprite cache IDs, and preserved home/away contrast.');
