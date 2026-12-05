const assert = require('node:assert/strict');

const [playersPath, economyPath] = process.argv.slice(2);
if (!playersPath || !economyPath) throw new Error('Compiled players.js and economy.js paths are required.');

const { PLAYERS, PLAYERS_BY_POSITION, ALL_PLAYERS, STARTER_PLAYERS } = require(playersPath);
const { poolSize, rarityOf, rarityScore, playerOverallRating, RARITY_ODDS } = require(economyPath);
const positions = ['PG', 'SG', 'SF', 'PF', 'C'];

assert.equal(PLAYERS.length, 400, 'The draw pool must contain exactly 350 players.');
assert.equal(STARTER_PLAYERS.length, 5, 'The game must have five starter players.');
assert.equal(ALL_PLAYERS.length, 405, 'All players must include 400 draw players and 5 starters.');
const hanYumin = STARTER_PLAYERS.find((player) => player.name === '한유민');
const kimTaewan = STARTER_PLAYERS.find((player) => player.name === '김태완');
assert.ok(hanYumin && kimTaewan, 'Both newly added starter players must exist.');
assert.deepEqual(hanYumin.stats, { speed: 6, threePoint: 3, dunk: 1, defense: 5 });
assert.equal(hanYumin.position, 'PG');
assert.equal(hanYumin.number, 17);
assert.equal(hanYumin.appearance.hairStyle, 'bowl');
assert.equal(hanYumin.appearance.accessories.glasses, true);
assert.deepEqual(kimTaewan.stats, { speed: 5, threePoint: 3, dunk: 1, defense: 4 });
assert.equal(kimTaewan.position, 'PG');
assert.equal(kimTaewan.number, 9);
assert.equal(kimTaewan.appearance.hairStyle, 'middle_part');
assert.equal(kimTaewan.appearance.beardStyle, 'stubble');
assert.equal(kimTaewan.appearance.accessories.bracelet, true);
assert.equal(new Set(PLAYERS.map((player) => player.id)).size, 400, 'Every draw player ID must be unique.');
assert.equal(new Set(PLAYERS.map((player) => player.name.trim().toLowerCase())).size, 400, 'Every draw player name must be unique.');


const addedByPosition = {
  "PG": [
    "J. Lin",
    "Y. Tabuse",
    "G. Dragic",
    "J. Calderon",
    "P. Mills",
    "J. Barea",
    "F. Campazzo",
    "S. Rodriguez",
    "G. Vasquez",
    "R. Alston"
  ],
  "SG": [
    "S. Vujacic",
    "M. Belinelli",
    "B. Bogdanovic",
    "E. Fournier",
    "A. Parker",
    "C. Miles",
    "G. Neal",
    "R. Bell",
    "E. House",
    "J. Meeks"
  ],
  "SF": [
    "Y. Watanabe",
    "L. Deng",
    "H. Turkoglu",
    "N. Batum",
    "D. Gallinari",
    "D. Schrempf",
    "J. Childress",
    "M. Pietrus",
    "A. Nocioni",
    "D. Miles"
  ],
  "PF": [
    "Y. Jianlian",
    "W. Zhizhi",
    "L. Scola",
    "B. Diaw",
    "Nene",
    "S. Ibaka",
    "C. Andersen",
    "U. Haslem",
    "A. Harrington",
    "J.J. Hickson"
  ],
  "C": [
    "H. Seung-jin",
    "Z. Qi",
    "M. Gortat",
    "A. Varejao",
    "N. Pekovic",
    "O. Asik",
    "K. Koufos",
    "C. Kaman",
    "G. Oden",
    "R. Hibbert"
  ]
};
for (const [position, expectedNames] of Object.entries(addedByPosition)) {
  assert.deepEqual(
    PLAYERS_BY_POSITION[position].slice(70).map((player) => player.name),
    expectedNames,
    position + ': the newly appended international player group must be complete and ordered.'
  );
}
const jeremyLin = PLAYERS_BY_POSITION.PG.find((player) => player.name === 'J. Lin');
const haSeungJin = PLAYERS_BY_POSITION.C.find((player) => player.name === 'H. Seung-jin');
assert.ok(jeremyLin, 'Jeremy Lin must be included in the PG pool.');
assert.equal(jeremyLin.number, 17);
assert.ok(haSeungJin, 'Ha Seung-jin must be included in the C pool.');
assert.equal(haSeungJin.number, 5);
assert.equal(haSeungJin.appearance.heightScale, 1.28);

for (const position of positions) {
  const list = PLAYERS_BY_POSITION[position];
  assert.equal(list.length, 80, position + ': there must be 80 players.');
  assert.deepEqual(
    list.slice(70).map((player) => player.id),
    Array.from({ length: 10 }, (_, index) => position + '-' + String(index + 71).padStart(2, '0')),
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
const tierSizes = ['common', 'rare', 'epic', 'legend'].map((tier) => poolSize(tier));
assert.ok(tierSizes.every((size) => size > 0), 'Every draw rarity must have players.');
assert.equal(tierSizes.reduce((sum, size) => sum + size, 0), 400, 'Rarity pools must include every draw player exactly once.');

const tierFor = (name) => {
  const player = PLAYERS.find((entry) => entry.name === name);
  assert.ok(player, 'Missing rarity test player: ' + name);
  return rarityOf(player);
};
assert.equal(tierFor('S. Curry'), 'legend', 'Stephen Curry must remain legend through elite game ratings plus career recognition.');
assert.equal(tierFor('T. Haliburton'), 'epic', 'Tyrese Haliburton must be graded highly by his current in-game ratings, not pushed down by career length.');
assert.ok(playerOverallRating(PLAYERS.find((player) => player.name === 'S. Curry')) >= 8.4, 'Stephen Curry must retain a top game-ability rating.');
assert.ok(rarityScore(PLAYERS.find((player) => player.name === 'S. Curry')) > playerOverallRating(PLAYERS.find((player) => player.name === 'S. Curry')), 'Career recognition must be a small additive correction, not a replacement rating.');
assert.equal(tierFor('D. Curry'), 'rare', 'Dell Curry must be rare.');
assert.equal(tierFor('B. James'), 'common', 'Bronny James must be common based on his current career résumé.');
assert.equal(tierFor('A. Ginobili'), 'epic', 'Manu Ginobili must remain a high-tier player under the stat-led system.');
assert.equal(tierFor('M. Ginobili'), 'epic', 'Duplicate Manu Ginobili roster entry must share the same rarity.');
assert.equal(playerOverallRating(PLAYERS.find((player) => player.name === 'A. Ginobili')), playerOverallRating(PLAYERS.find((player) => player.name === 'M. Ginobili')), 'Duplicate Manu Ginobili entries must use matched game attributes.');

console.log('Current rarity pool sizes:', {
  common: poolSize('common'),
  rare: poolSize('rare'),
  epic: poolSize('epic'),
  legend: poolSize('legend')
});

console.log('Player roster and rarity tests passed: 400 players, 80 per position, stat-led hybrid rarity, reviewed star players, unique names, stable IDs, and valid profiles.');
