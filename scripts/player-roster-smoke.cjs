const assert = require('node:assert/strict');

const [playersPath, economyPath] = process.argv.slice(2);
if (!playersPath || !economyPath) throw new Error('Compiled players.js and economy.js paths are required.');

const { PLAYERS, PLAYERS_BY_POSITION, ALL_PLAYERS, STARTER_PLAYERS } = require(playersPath);
const { poolSize, RARITY_ODDS } = require(economyPath);
const positions = ['PG', 'SG', 'SF', 'PF', 'C'];

assert.equal(PLAYERS.length, 350, 'The draw pool must contain exactly 350 players.');
assert.equal(STARTER_PLAYERS.length, 3, 'The three starter players must remain unchanged.');
assert.equal(ALL_PLAYERS.length, 353, 'All players must include 350 draw players and 3 starters.');
assert.equal(new Set(PLAYERS.map((player) => player.id)).size, 350, 'Every draw player ID must be unique.');
assert.equal(new Set(PLAYERS.map((player) => player.name.trim().toLowerCase())).size, 350, 'Every draw player name must be unique.');

for (const position of positions) {
  const list = PLAYERS_BY_POSITION[position];
  assert.equal(list.length, 70, position + ': there must be 70 players.');
  assert.deepEqual(
    list.slice(60).map((player) => player.id),
    Array.from({ length: 10 }, (_, index) => position + '-' + String(index + 61).padStart(2, '0')),
    position + ': the 10 newly added players must receive stable appended IDs.'
  );
  for (const player of list) {
    assert.equal(player.position, position);
    assert.ok(Number.isInteger(player.number) && player.number >= 0 && player.number <= 99);
    assert.ok(player.appearance.heightScale >= 0.9 && player.appearance.heightScale <= 1.28);
    assert.ok(player.appearance.bodyWidth >= 0.9 && player.appearance.bodyWidth <= 1.35);
    for (const rating of Object.values(player.stats)) {
      assert.ok(Number.isFinite(rating) && rating >= 1 && rating <= 10);
      assert.ok(Math.abs(rating * 10 - Math.round(rating * 10)) < 1e-8);
    }
  }
}

const featured = {
  PG: ['J. Kidd', 'O. Robertson'],
  SG: ['J. West', 'D. Thompson', 'B. James', 'D. Curry'],
  SF: ['J. Erving', 'S. Marion'],
  PF: ['B. Griffin', 'D. Green'],
  C: ['Y. Ming', 'D. Howard']
};
for (const [position, names] of Object.entries(featured)) {
  for (const name of names) {
    assert.ok(PLAYERS_BY_POSITION[position].some((player) => player.name === name), position + ': missing featured player ' + name);
  }
}

assert.equal(RARITY_ODDS.reduce((sum, [, odds]) => sum + odds, 0), 1, 'Draw odds must still add up to 100%.');
const tierSizes = ['common', 'rare', 'legend'].map((tier) => poolSize(tier));
assert.ok(tierSizes.every((size) => size > 0), 'Every draw rarity must have players.');
assert.equal(tierSizes.reduce((sum, size) => sum + size, 0), 300, 'Rarity pools must include every draw player exactly once.');

console.log('Player roster tests passed: 350 players, 70 per position, stable existing IDs, unique names, valid profiles, and draw pools.');
