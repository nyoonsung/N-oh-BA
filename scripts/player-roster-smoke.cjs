const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const [playersPath, economyPath, localizationPath] = process.argv.slice(2);
if (!playersPath || !economyPath || !localizationPath) throw new Error('Compiled players.js, economy.js and localization.js paths are required.');

const { PLAYERS, PLAYERS_BY_POSITION, ALL_PLAYERS, STARTER_PLAYERS, PHOTO_REVIEWED_PLAYER_SOURCES } = require(playersPath);
const { poolSize, rarityOf, rarityScore, playerOverallRating, RARITY_ODDS, sortPlayersByRarity, normalizePlayerCollection, addPlayersToCollection } = require(economyPath);
const { localizePlayerName } = require(localizationPath);
const gmSource = fs.readFileSync(path.join(__dirname, '../src/gm.ts'), 'utf8');
const positions = ['PG', 'SG', 'SF', 'PF', 'C'];
const withoutTwoPoint = (stats) => ({
  speed: stats.speed, threePoint: stats.threePoint, dunk: stats.dunk, defense: stats.defense
});

assert.equal(PLAYERS.length, 596, 'The draw pool must contain exactly 596 players.');
assert.equal(STARTER_PLAYERS.length, 5, 'The game must have five starter players.');
assert.equal(ALL_PLAYERS.length, 601, 'All players must include 596 draw players and 5 starters.');
const hanYumin = STARTER_PLAYERS.find((player) => player.name === '한유민');
const kimTaewan = STARTER_PLAYERS.find((player) => player.name === '김태완');
const nohYoonSung = STARTER_PLAYERS.find((player) => player.name === '노윤성');
const kimDaeHyun = STARTER_PLAYERS.find((player) => player.name === '김대현');
assert.ok(hanYumin && kimTaewan, 'Both newly added starter players must exist.');
assert.ok(nohYoonSung && kimDaeHyun, 'Both custom MY starters must exist.');
assert.equal(kimDaeHyun.stats.defense, 6, '김대현 defense must be increased by one.');
assert.equal(nohYoonSung.appearance.heightScale, 0.78, '노윤성 must retain the 174cm height value.');
assert.equal(kimDaeHyun.appearance.heightScale, 0.75, '김대현 must retain the 171cm height value.');
assert.deepEqual(withoutTwoPoint(hanYumin.stats), { speed: 6, threePoint: 3, dunk: 1, defense: 5 });
assert.equal(hanYumin.position, 'PG');
assert.equal(hanYumin.number, 17);
assert.equal(hanYumin.appearance.hairStyle, 'bowl');
assert.equal(hanYumin.appearance.accessories.glasses, true);
assert.deepEqual(withoutTwoPoint(kimTaewan.stats), { speed: 5, threePoint: 3, dunk: 1, defense: 4 });
assert.equal(kimTaewan.position, 'PG');
assert.equal(kimTaewan.number, 9);
assert.equal(kimTaewan.appearance.hairStyle, 'middle_part');
assert.equal(kimTaewan.appearance.beardStyle, 'stubble');
assert.equal(kimTaewan.appearance.accessories.bracelet, true);
assert.equal(new Set(PLAYERS.map((player) => player.id)).size, 596, 'Every draw player ID must be unique.');
assert.equal(new Set(PLAYERS.map((player) => player.name.trim().toLowerCase())).size, 596, 'Every draw player name must be unique.');
const untranslatedPlayers = PLAYERS.filter((player) => localizePlayerName(player.name) === player.name);
assert.deepEqual(untranslatedPlayers.map((player) => player.name), [], 'Every one of the 596 draw players must have a Korean display name.');
assert.equal(localizePlayerName('C. Flagg'), '쿠퍼 플래그');
assert.equal(localizePlayerName('Y. Kawamura'), '카와무라 유키');
assert.equal(localizePlayerName('S. Henderson'), '스쿳 헨더슨');
assert.equal(localizePlayerName('R. Sheppard'), '리드 셰퍼드');
assert.equal(localizePlayerName('S. Castle'), '스테폰 캐슬');
const playerByName = (name) => {
  const player = PLAYERS.find((entry) => entry.name === name);
  assert.ok(player, 'Missing photo-reviewed player ' + name);
  return player;
};
assert.equal(playerByName('S. Curry').appearance.beardStyle, 'full_beard');
assert.equal(playerByName('K. Irving').appearance.hairStyle, 'short');
assert.equal(playerByName('J. Holiday').appearance.hairStyle, 'braids');
assert.equal(playerByName('J. Holiday').appearance.beardStyle, 'full_beard');
assert.equal(playerByName('D. Rose').appearance.hairStyle, 'braids');
assert.equal(playerByName('J. Butler').appearance.accessories.headband, true);
assert.equal(playerByName('A. Wiggins').appearance.hairStyle, 'afro');
assert.equal(playerByName('A. Davis').appearance.accessories.headband, true);
assert.equal(playerByName('M. Turner').appearance.hairStyle, 'dreads');
assert.equal(playerByName('D. Ayton').appearance.hairStyle, 'braids');
assert.equal(playerByName('V. Wembanyama').appearance.beardStyle, 'goatee');
assert.equal(playerByName('D. Robinson').appearance.beardStyle, 'none');
assert.equal(playerByName('P. Ewing').appearance.beardStyle, 'mustache');
assert.equal(playerByName('M. Bridges').appearance.beardStyle, 'full_beard');
assert.equal(playerByName('P. George').appearance.hairStyle, 'short');
assert.equal(playerByName('J. Brown').appearance.hairStyle, 'short');
assert.equal(playerByName('O. Anunoby').appearance.hairStyle, 'afro');
assert.equal(playerByName('J. Williams SF').appearance.hairStyle, 'braids');
assert.equal(playerByName('P. Banchero').appearance.accessories.headband, true);
assert.equal(playerByName('F. Wagner').appearance.hairStyle, 'middle_part');
assert.equal(playerByName('R. Wallace').appearance.accessories.headband, true);
assert.equal(playerByName('B. Griffin').appearance.beardStyle, 'none');
assert.equal(playerByName('D. Booker').appearance.beardStyle, 'stubble');
assert.equal(playerByName('A. Edwards').appearance.beardStyle, 'none');
assert.equal(playerByName('Z. LaVine').appearance.beardStyle, 'full_beard');
assert.equal(playerByName('J. Green SG').appearance.hairStyle, 'braids');
assert.equal(playerByName('B. Davis').appearance.accessories.headband, true);
assert.equal(playerByName('M. Bibby').appearance.beardStyle, 'none');
assert.equal(playerByName('G. Arenas').appearance.beardStyle, 'none');
assert.equal(playerByName('S. Francis').appearance.hairStyle, 'short');
assert.equal(playerByName('K. Johnson').appearance.beardStyle, 'mustache');
assert.equal(playerByName('S. Cassell').appearance.hairStyle, 'bald');
assert.equal(playerByName('M. Bogues').appearance.beardStyle, 'mustache');
assert.equal(playerByName('M. Price').appearance.hairColor, '#8a674b');
assert.equal(playerByName('T. Hardaway PG').appearance.hairStyle, 'bald');
assert.equal(playerByName('P. Hardaway').appearance.beardStyle, 'goatee');
assert.equal(playerByName('T. Parker').appearance.hairStyle, 'buzz');
assert.equal(playerByName('K. Lowry').appearance.hairStyle, 'afro');
assert.equal(playerByName('B. Simmons').appearance.beardStyle, 'full_beard');
assert.equal(playerByName('T. Haliburton').appearance.hairStyle, 'afro');
assert.equal(playerByName('J. Brunson').appearance.hairStyle, 'braids');
assert.equal(playerByName('D. Garland').appearance.hairStyle, 'braids');
assert.equal(playerByName('D. Garland PG').appearance.hairStyle, 'braids');
assert.equal(playerByName('C. Cunningham').appearance.hairStyle, 'afro');
assert.equal(playerByName('J. Murray').appearance.hairStyle, 'afro');
assert.equal(playerByName('T. Maxey').appearance.hairStyle, 'braids');
assert.equal(playerByName('D. White').appearance.hairStyle, 'bald');
assert.equal(playerByName('C. Sexton').appearance.hairStyle, 'afro');
assert.equal(playerByName('F. VanVleet').appearance.beardStyle, 'full_beard');
assert.equal(playerByName('J. Giddey').appearance.beardStyle, 'none');
assert.equal(playerByName('C. Paul').appearance.beardStyle, 'stubble');
assert.equal(playerByName('T. Young').appearance.beardStyle, 'full_beard');
assert.equal(playerByName('S. Gilgeous-Alexander').appearance.accessories.headband, true);
assert.equal(playerByName('D. Rose').appearance.hairStyle, 'braids');
assert.equal(playerByName('D. Rose').appearance.beardStyle, 'full_beard');
assert.equal(playerByName('R. Rondo').appearance.beardStyle, 'none');
assert.equal(playerByName('J. Wall').appearance.beardStyle, 'full_beard');
assert.equal(playerByName('R. Rubio').appearance.beardStyle, 'full_beard');
assert.equal(playerByName('J. Kidd').appearance.hairStyle, 'bald');
assert.equal(playerByName('D. Robinson SG').appearance.beardStyle, 'none');
assert.equal(playerByName('J. Hart').appearance.accessories.headband, true);
assert.equal(playerByName('B. Hield').appearance.hairStyle, 'braids');
assert.equal(playerByName('M. Monk').appearance.hairStyle, 'afro');
assert.equal(playerByName('A. Simons').appearance.hairStyle, 'afro');
assert.equal(playerByName('B. Herro').appearance.hairStyle, 'buzz');
assert.equal(playerByName('D. DiVincenzo').appearance.beardStyle, 'full_beard');
assert.equal(playerByName('I. Thomas').appearance.beardStyle, 'stubble');
assert.equal(playerByName('T. Parker').appearance.beardStyle, 'stubble');
assert.equal(playerByName('A. Hardaway').appearance.hairStyle, 'buzz');
assert.equal(playerByName('J. Rose').appearance.hairStyle, 'short');
assert.equal(playerByName('C. Billups').appearance.beardStyle, 'full_beard');
assert.equal(playerByName('K. Walker').appearance.beardStyle, 'full_beard');
assert.equal(playerByName('J. Kidd').appearance.beardStyle, 'goatee');
assert.equal(playerByName('M. Smart').appearance.hairStyle, 'braids');
assert.equal(playerByName('T. Rozier').appearance.hairStyle, 'buzz');
assert.equal(playerByName('B. Davis').appearance.accessories.headband, true);
assert.equal(playerByName('C. Sexton').appearance.hairStyle, 'afro');
assert.equal(playerByName('M. Johnson').appearance.beardStyle, 'mustache');
assert.equal(playerByName('J. Holiday').appearance.hairStyle, 'braids');
assert.equal(playerByName('J. Holiday').appearance.accessories.headband, true);
assert.equal(playerByName('J. Morant').appearance.accessories.headband, false);
assert.equal(playerByName('D. Mitchell').appearance.hairStyle, 'short');
assert.equal(playerByName('R. Westbrook').appearance.beardStyle, 'none');
assert.equal(playerByName('G. Payton').appearance.hairStyle, 'buzz');
assert.equal(playerByName('J. Murray').appearance.hairStyle, 'afro');

const curry = playerByName('S. Curry');
const kyrie = playerByName('K. Irving');
const shaq = playerByName("S. O'Neal");
const haliburton = playerByName('T. Haliburton');
const westbrook = playerByName('R. Westbrook');
const dirk = playerByName('D. Nowitzki');
const duncan = playerByName('T. Duncan');
const malone = playerByName('K. Malone');
const barkley = playerByName('C. Barkley');
const garnett = playerByName('K. Garnett');
const kemp = playerByName('S. Kemp');
const webber = playerByName('C. Webber');
assert.deepEqual(withoutTwoPoint(curry.stats), { speed: 9.5, threePoint: 10, dunk: 4.2, defense: 6.3 });
assert.equal(curry.stats.twoPoint, 8.4);
assert.equal(kyrie.stats.twoPoint, 9.4);
assert.equal(shaq.stats.twoPoint, 3.6);
assert.equal(westbrook.stats.twoPoint, 7.6);
assert.equal(dirk.stats.twoPoint, 9.6);
assert.ok(PLAYERS.concat(STARTER_PLAYERS).every((player) =>
  Number.isFinite(player.stats.twoPoint) && player.stats.twoPoint >= 1 && player.stats.twoPoint <= 10
), 'All 601 players must have a valid independent two-point rating.');
assert.deepEqual(withoutTwoPoint(kyrie.stats), { speed: 9.4, threePoint: 9.2, dunk: 7.4, defense: 7.2 }, 'Kyrie must be a fast elite shot creator without inflated defense or dunking.');
assert.equal(playerOverallRating(kyrie), 8.89);
assert.equal(rarityScore(kyrie), 8.94);
assert.deepEqual(withoutTwoPoint(shaq.stats), { speed: 7.4, threePoint: 1.4, dunk: 10, defense: 9.6 }, 'Shaq must dominate inside and protect the rim while retaining a low outside shot.');
assert.equal(playerOverallRating(shaq), 8.32);
assert.equal(rarityScore(shaq), 8.57);
assert.equal(rarityOf(kyrie), 'legend');
assert.equal(rarityOf(shaq), 'legend');
assert.deepEqual(withoutTwoPoint(haliburton.stats), { speed: 7.7, threePoint: 9.9, dunk: 5.8, defense: 6.7 }, 'Haliburton must keep his original, untuned-up base ratings.');
assert.deepEqual(withoutTwoPoint(westbrook.stats), { speed: 10, threePoint: 6.8, dunk: 10, defense: 9 }, 'Russell Westbrook must retain elite burst and finishing without being overrated as a deep shooter.');
assert.deepEqual(withoutTwoPoint(dirk.stats), { speed: 7.5, threePoint: 10, dunk: 8, defense: 8.5 }, 'Dirk Nowitzki must have elite shooting with improved mobility, finishing and positioning.');
assert.ok(playerOverallRating(westbrook) >= 8.2, 'Westbrook must reach an appropriate Legend-level gameplay rating.');
assert.ok(playerOverallRating(dirk) >= 8.3, 'Dirk must reach an appropriate Legend-level gameplay rating.');
assert.equal(rarityOf(westbrook), 'legend', 'Russell Westbrook must be classified as Legend.');
assert.equal(rarityOf(dirk), 'legend', 'Dirk Nowitzki must be classified as Legend.');
assert.equal(dirk.position, 'PF');
assert.equal(dirk.number, 41);
assert.equal(dirk.appearance.hairStyle, 'short', 'Dirk should keep his short light-brown/blond signature hair.');
assert.equal(dirk.appearance.beardStyle, 'stubble', 'Dirk should keep his short beard/stubble from the official headshot.');
assert.equal(dirk.appearance.headShape, 'long');
assert.ok(PHOTO_REVIEWED_PLAYER_SOURCES.some(([name, source]) => name === 'D. Nowitzki' && source === 'turn268224image0'), 'Dirk official headshot must be recorded in the photo review audit.');
assert.ok(PHOTO_REVIEWED_PLAYER_SOURCES.some(([name, source]) => name === 'N. Young' && source === 'turn627843image0'), 'Nick Young official NBA headshot must be recorded in the photo review audit.');
assert.equal(duncan.appearance.hairStyle, 'short');
assert.equal(duncan.appearance.beardStyle, 'stubble');
assert.equal(malone.appearance.hairStyle, 'bald');
assert.equal(malone.appearance.beardStyle, 'mustache');
assert.equal(barkley.appearance.hairStyle, 'bald');
assert.equal(barkley.appearance.beardStyle, 'mustache');
assert.equal(garnett.appearance.hairStyle, 'bald');
assert.equal(garnett.appearance.beardStyle, 'goatee');
assert.equal(kemp.appearance.hairStyle, 'buzz', 'Shawn Kemp should have a close-cropped buzz cut, not a fully bald head.');
assert.equal(webber.appearance.hairStyle, 'short');
assert.equal(webber.appearance.beardStyle, 'goatee');
assert.equal(webber.appearance.headShape, 'square');
for (const [name, source] of [
  ['T. Duncan', 'turn719683image0'],
  ['K. Malone', 'turn719683image2'],
  ['C. Barkley', 'turn902297image0'],
  ['K. Garnett', 'turn719683image3'],
  ['S. Kemp', 'turn719683image4'],
  ['C. Webber', 'turn719683image1']
]) {
  assert.ok(PHOTO_REVIEWED_PLAYER_SOURCES.some(([reviewedName, reviewedSource]) => reviewedName === name && reviewedSource === source), name + ' official photo must be recorded in the audit.');
}
assert.equal(rarityOf(curry), 'legend', 'Stephen Curry must remain in the Legend tier.');
assert.equal(rarityOf(haliburton), 'epic', 'Tyrese Haliburton keeps his previous Epic tier without a rating boost.');

const sortSample = [
  PLAYERS.find((player) => rarityOf(player) === 'common'),
  STARTER_PLAYERS[0],
  PLAYERS.find((player) => rarityOf(player) === 'rare'),
  curry,
  PLAYERS.find((player) => rarityOf(player) === 'epic')
];
assert.ok(sortSample.every(Boolean), 'Every rarity tier should have a player available for the sort test.');
assert.deepEqual(
  sortPlayersByRarity(sortSample).map((player) => rarityOf(player)),
  ['legend', 'epic', 'rare', 'common', 'starter'],
  'Collection sorting must place the highest rarity first while keeping starters at the bottom.'
);

const curryCollectionId = PLAYERS.find((player) => player.name === 'S. Curry').id;
const haliburtonCollectionId = PLAYERS.find((player) => player.name === 'T. Haliburton').id;
const legacyCollection = normalizePlayerCollection(undefined, [curryCollectionId]);
assert.deepEqual(legacyCollection, [curryCollectionId], 'Legacy saves must seed the collection from their existing owned players.');
const afterSaleCollection = normalizePlayerCollection(legacyCollection, []);
assert.deepEqual(afterSaleCollection, legacyCollection, 'Selling a player must not erase their lifetime collection entry.');
const afterNewAcquisition = addPlayersToCollection(afterSaleCollection, [haliburtonCollectionId, curryCollectionId]);
assert.deepEqual(afterNewAcquisition, [curryCollectionId, haliburtonCollectionId], 'New acquisitions must be registered once without duplicating previous entries.');
assert.deepEqual(afterSaleCollection, [curryCollectionId], 'Adding a player must not mutate the previous save array.');

const revalidatedPhotos = require(playersPath).PHOTO_REVALIDATED_OFFICIAL_SOURCES;
assert.equal(revalidatedPhotos.length, 190, 'The visual recheck ledger must contain one hundred ninety individually opened official headshots.');
assert.equal(new Set(revalidatedPhotos.map(([name]) => name)).size, revalidatedPhotos.length, 'The rechecked headshot list must not contain duplicate player records.');
for (const [name, sourceUrl] of revalidatedPhotos) {
  assert.ok(PLAYERS.some((player) => player.name === name), 'Rechecked official photo must map to a roster player: ' + name);
  assert.ok(sourceUrl.startsWith('https://cdn.nba.com/headshots/nba/latest/') && (sourceUrl.endsWith('.png')) && /\/(1040x760|260x190)\/\d+\.png$/.test(sourceUrl), 'Official headshot URL must have a supported NBA CDN format: ' + name);
}
assert.equal(PLAYERS.find((player) => player.name === 'C. Paul').appearance.beardStyle, 'stubble');
assert.equal(PLAYERS.find((player) => player.name === 'I. Thomas').appearance.hairStyle, 'buzz');
assert.equal(PLAYERS.find((player) => player.name === 'I. Thomas').appearance.beardStyle, 'stubble');
assert.equal(PLAYERS.find((player) => player.name === 'I. Thomas').appearance.accessories.headband, true);
assert.equal(PLAYERS.find((player) => player.name === 'B. Beal').appearance.hairStyle, 'short');
assert.equal(PLAYERS.find((player) => player.name === 'B. Beal').appearance.beardStyle, 'goatee');
assert.equal(PLAYERS.find((player) => player.name === 'B. Beal').appearance.accessories.headband, true);
assert.equal(PLAYERS.find((player) => player.name === 'W. Frazier').appearance.hairStyle, 'afro');
assert.equal(PLAYERS.find((player) => player.name === 'S. Marbury').appearance.hairStyle, 'bald');
assert.equal(PLAYERS.find((player) => player.name === 'D. Williams PG').appearance.beardStyle, 'full_beard');
assert.equal(PLAYERS.find((player) => player.name === 'T. McConnell').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'J. Giddey').appearance.skinTone, 'light');
assert.equal(PLAYERS.find((player) => player.name === 'T. Burke').appearance.beardStyle, 'goatee');
assert.equal(PLAYERS.find((player) => player.name === 'J. Flynn').appearance.beardStyle, 'stubble');
assert.equal(PLAYERS.find((player) => player.name === 'J. Williams PG').appearance.accessories.armTattoos, true);
assert.equal(PLAYERS.find((player) => player.name === 'M. Bibby').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'M. Price').appearance.hairColor, '#8a674b');
assert.equal(PLAYERS.find((player) => player.name === 'D. Harper').appearance.hairStyle, 'short');
assert.equal(PLAYERS.find((player) => player.name === 'G. Dragic').appearance.beardStyle, 'full_beard');
assert.equal(PLAYERS.find((player) => player.name === 'K. Bryant').appearance.hairStyle, 'bald');
assert.equal(PLAYERS.find((player) => player.name === 'R. Allen').appearance.hairStyle, 'buzz');
assert.equal(PLAYERS.find((player) => player.name === 'M. Ginobili').appearance.beardStyle, 'stubble');
assert.equal(PLAYERS.find((player) => player.name === 'T. McGrady').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'C. Drexler').appearance.hairStyle, 'bald');
assert.equal(PLAYERS.find((player) => player.name === 'J. Crawford').appearance.hairStyle, 'short');
assert.equal(PLAYERS.find((player) => player.name === 'M. Richmond').appearance.beardStyle, 'mustache');
assert.equal(PLAYERS.find((player) => player.name === 'J. Terry').appearance.accessories.headband, true);
assert.equal(PLAYERS.find((player) => player.name === 'J. Stackhouse').appearance.hairStyle, 'bald');
assert.equal(PLAYERS.find((player) => player.name === 'B. Hield').appearance.accessories.headband, true);
assert.equal(PLAYERS.find((player) => player.name === 'M. Beasley').appearance.hairStyle, 'afro');
assert.equal(PLAYERS.find((player) => player.name === 'J. Poole').appearance.hairStyle, 'afro');
assert.equal(PLAYERS.find((player) => player.name === 'R. Hamilton').appearance.headbandColor, '#b82d36');
assert.equal(PLAYERS.find((player) => player.name === 'J. Richardson').appearance.beardStyle, 'full_beard');
assert.equal(PLAYERS.find((player) => player.name === 'A. Reaves').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'D. Bane').appearance.beardStyle, 'stubble');
assert.equal(PLAYERS.find((player) => player.name === 'H. Greer').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'W. Davis SG').appearance.beardStyle, 'mustache');
assert.equal(PLAYERS.find((player) => player.name === 'C. Mobley').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'B. Gordon').appearance.beardStyle, 'full_beard');
assert.equal(PLAYERS.find((player) => player.name === 'D. Waiters').appearance.hairStyle, 'buzz');
assert.equal(PLAYERS.find((player) => player.name === 'D. Waiters').appearance.beardStyle, 'stubble');
assert.equal(PLAYERS.find((player) => player.name === 'C. Thomas SG').appearance.hairStyle, 'braids');
assert.equal(PLAYERS.find((player) => player.name === 'D. Green PF').appearance.beardStyle, 'full_beard');
assert.equal(PLAYERS.find((player) => player.name === 'A. Afflalo').appearance.hairStyle, 'bald');
assert.equal(PLAYERS.find((player) => player.name === 'J. Smith SG').appearance.accessories.armTattoos, true);
assert.equal(PLAYERS.find((player) => player.name === 'B. Rush SG').appearance.hairStyle, 'braids');
assert.equal(PLAYERS.find((player) => player.name === 'E. Turner SG').appearance.hairStyle, 'afro');
assert.equal(PLAYERS.find((player) => player.name === 'O. Anunoby').appearance.beardStyle, 'goatee');
assert.equal(PLAYERS.find((player) => player.name === 'E. Baylor').appearance.hairStyle, 'afro');
assert.equal(PLAYERS.find((player) => player.name === 'E. Baylor').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'J. Worthy').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'D. Wilkins').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'P. Pierce').appearance.beardStyle, 'stubble');
assert.equal(PLAYERS.find((player) => player.name === 'P. Pierce').appearance.accessories.headband, true);
assert.equal(PLAYERS.find((player) => player.name === 'B. King').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'J. Havlicek').appearance.hairStyle, 'short');
assert.equal(PLAYERS.find((player) => player.name === 'J. Erving').appearance.beardStyle, 'mustache');
assert.equal(PLAYERS.find((player) => player.name === 'S. Marion').appearance.beardStyle, 'goatee');
assert.equal(PLAYERS.find((player) => player.name === 'R. Artest').appearance.hairStyle, 'buzz');
assert.equal(PLAYERS.find((player) => player.name === 'A. Iguodala').appearance.beardStyle, 'goatee');
assert.equal(PLAYERS.find((player) => player.name === 'T. Prince').appearance.beardStyle, 'full_beard');
assert.equal(PLAYERS.find((player) => player.name === 'S. Mullin').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'A. Kirilenko').appearance.hairStyle, 'long');
assert.equal(PLAYERS.find((player) => player.name === 'A. Kirilenko').appearance.hairColor, '#c6a06b');
assert.equal(PLAYERS.find((player) => player.name === 'R. Gay').appearance.beardStyle, 'full_beard');
assert.equal(PLAYERS.find((player) => player.name === 'P. Stojakovic').appearance.hairStyle, 'short');
assert.equal(PLAYERS.find((player) => player.name === 'K. Middleton').appearance.hairStyle, 'buzz');
assert.equal(PLAYERS.find((player) => player.name === 'D. Hunter').appearance.beardStyle, 'goatee');
assert.equal(PLAYERS.find((player) => player.name === 'J. Mashburn').appearance.hairStyle, 'buzz');
assert.equal(PLAYERS.find((player) => player.name === 'E. Jones').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'C. Butler').appearance.hairStyle, 'bald');
assert.equal(PLAYERS.find((player) => player.name === 'B. Miller').appearance.hairStyle, 'afro');
assert.equal(PLAYERS.find((player) => player.name === 'D. Finney-Smith').appearance.hairStyle, 'braids');
assert.equal(PLAYERS.find((player) => player.name === 'H. Barnes').appearance.beardStyle, 'goatee');
assert.equal(PLAYERS.find((player) => player.name === 'D. Brooks').appearance.hairStyle, 'braids');
assert.equal(PLAYERS.find((player) => player.name === 'J. McDaniels').appearance.hairStyle, 'braids');
assert.equal(PLAYERS.find((player) => player.name === 'K. Murray SF').appearance.beardStyle, 'goatee');
assert.equal(PLAYERS.find((player) => player.name === 'A. Dantley').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'S. Jackson SF').appearance.accessories.headband, true);
assert.equal(PLAYERS.find((player) => player.name === 'C. Maggette').appearance.hairStyle, 'bald');
assert.equal(PLAYERS.find((player) => player.name === 'M. Barnes SF').appearance.hairStyle, 'short');
assert.equal(PLAYERS.find((player) => player.name === 'K. Oubre Jr.').appearance.hairStyle, 'afro');
assert.equal(PLAYERS.find((player) => player.name === 'K. Oubre Jr.').appearance.beardStyle, 'goatee');
assert.equal(PLAYERS.find((player) => player.name === 'T. Murphy III').appearance.beardStyle, 'goatee');
assert.equal(PLAYERS.find((player) => player.name === 'M. Porter Jr.').appearance.skinTone, 'tan');
assert.equal(PLAYERS.find((player) => player.name === 'A. Nesmith').appearance.hairStyle, 'braids');
assert.equal(PLAYERS.find((player) => player.name === 'J. Isaac SF').appearance.beardStyle, 'full_beard');
assert.equal(PLAYERS.find((player) => player.name === 'J. Crowder').appearance.accessories.headband, true);
assert.equal(PLAYERS.find((player) => player.name === 'T. Ariza').appearance.hairStyle, 'dreads');
assert.equal(PLAYERS.find((player) => player.name === 'S. Battier').appearance.hairStyle, 'buzz');
assert.equal(PLAYERS.find((player) => player.name === 'C. Walker').appearance.beardStyle, 'mustache');
assert.equal(PLAYERS.find((player) => player.name === 'P. Arizin').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'M. Cooper').appearance.hairStyle, 'buzz');
assert.equal(PLAYERS.find((player) => player.name === 'C. Maxwell').appearance.hairStyle, 'bald');
assert.equal(PLAYERS.find((player) => player.name === 'C. Maxwell').appearance.beardStyle, 'mustache');
assert.equal(PLAYERS.find((player) => player.name === 'H. Turkoglu').appearance.beardStyle, 'goatee');
assert.equal(PLAYERS.find((player) => player.name === 'N. Batum').appearance.beardStyle, 'full_beard');
assert.equal(PLAYERS.find((player) => player.name === 'D. Gallinari').appearance.hairStyle, 'short');
assert.equal(PLAYERS.find((player) => player.name === 'Y. Watanabe').appearance.hairStyle, 'short');
assert.equal(PLAYERS.find((player) => player.name === 'J. Childress').appearance.hairStyle, 'afro');
assert.equal(PLAYERS.find((player) => player.name === 'A. Nocioni').appearance.beardStyle, 'stubble');
assert.equal(PLAYERS.find((player) => player.name === 'S. Barnes').appearance.hairStyle, 'braids');
assert.equal(PLAYERS.find((player) => player.name === 'R. Barrett').appearance.hairStyle, 'short');
assert.equal(PLAYERS.find((player) => player.name === 'R. Covington').appearance.accessories.headband, true);
assert.equal(PLAYERS.find((player) => player.name === 'P. Tucker SF').appearance.beardStyle, 'stubble');
assert.equal(PLAYERS.find((player) => player.name === 'J. Vanderbilt SF').appearance.accessories.headband, true);
assert.equal(PLAYERS.find((player) => player.name === 'G. Antetokounmpo').appearance.beardStyle, 'full_beard');
assert.equal(PLAYERS.find((player) => player.name === 'P. Siakam').appearance.beardStyle, 'goatee');
assert.equal(PLAYERS.find((player) => player.name === 'K. Porzingis').appearance.hairColor, '#49352d');
assert.equal(PLAYERS.find((player) => player.name === 'J. Randle').appearance.beardStyle, 'full_beard');
assert.equal(PLAYERS.find((player) => player.name === 'D. Sabonis').appearance.beardStyle, 'full_beard');
assert.equal(PLAYERS.find((player) => player.name === 'L. Markkanen').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'J. Jackson Jr.').appearance.beardStyle, 'goatee');
assert.equal(PLAYERS.find((player) => player.name === 'A. Gordon').appearance.hairStyle, 'dreads');
assert.equal(PLAYERS.find((player) => player.name === 'T. Duncan').appearance.beardStyle, 'stubble');
assert.equal(PLAYERS.find((player) => player.name === 'K. Malone').appearance.beardStyle, 'mustache');
assert.equal(PLAYERS.find((player) => player.name === 'C. Barkley').appearance.beardStyle, 'mustache');
assert.equal(PLAYERS.find((player) => player.name === 'D. Nowitzki').appearance.hairStyle, 'short');
assert.equal(PLAYERS.find((player) => player.name === 'K. Garnett').appearance.beardStyle, 'goatee');
assert.equal(PLAYERS.find((player) => player.name === 'D. Rodman').appearance.beardStyle, 'goatee');
assert.equal(PLAYERS.find((player) => player.name === 'K. McHale').appearance.hairStyle, 'short');
assert.equal(PLAYERS.find((player) => player.name === 'B. McAdoo').appearance.beardStyle, 'mustache');
assert.equal(PLAYERS.find((player) => player.name === 'P. Gasol').appearance.hairStyle, 'long');
assert.equal(PLAYERS.find((player) => player.name === 'S. Kemp').appearance.hairStyle, 'buzz');
assert.equal(PLAYERS.find((player) => player.name === 'B. Griffin').appearance.hairColor, '#8f5836');


assert.equal(PLAYERS.find((player) => player.name === 'K. Kuzma').appearance.hairStyle, 'buzz');
assert.equal(PLAYERS.find((player) => player.name === 'T. Prince SF').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'L. Deng').appearance.beardStyle, 'full_beard');
assert.equal(PLAYERS.find((player) => player.name === 'D. Schrempf').appearance.hairStyle, 'short');
assert.equal(PLAYERS.find((player) => player.name === 'D. Schrempf').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'M. Pietrus').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'D. Miles').appearance.accessories.headband, true);
assert.equal(PLAYERS.find((player) => player.name === 'C. Flagg').appearance.beardStyle, 'goatee');
assert.equal(PLAYERS.find((player) => player.name === 'V. Radmanovic').appearance.hairStyle, 'short');



assert.equal(PLAYERS.find((player) => player.name === 'T. Chambers').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'K. Vandeweghe').appearance.hairStyle, 'short');
assert.equal(PLAYERS.find((player) => player.name === 'K. Vandeweghe').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'B. Dandridge').appearance.beardStyle, 'none');
assert.equal(PLAYERS.find((player) => player.name === 'J. Posey').appearance.hairStyle, 'bald');
assert.equal(PLAYERS.find((player) => player.name === 'J. Posey').appearance.beardStyle, 'none');
















const photoReviewed = require(playersPath).PHOTO_REVIEWED_PLAYER_SOURCES;
assert.equal(photoReviewed.length, 55, 'The visual-review audit list must contain 55 individually checked players.');
assert.equal(new Set(photoReviewed.map(([name]) => name)).size, photoReviewed.length, 'Every photo-reviewed player must be listed once.');
for (const [name, sourceRef] of photoReviewed) {
  assert.ok(PLAYERS.some((player) => player.name === name), 'Photo review must map to a roster player: ' + name);
  assert.ok(new RegExp('^turn[0-9]+image[0-9]+$').test(sourceRef), 'Photo review must retain its image source reference: ' + name);
}
assert.equal(playerByName('P. Siakam').appearance.accessories.headband, true);
assert.equal(playerByName('J. Allen').appearance.accessories.headband, true);
assert.equal(playerByName('J. Allen').appearance.headbandColor, '#8c2942');
assert.equal(playerByName('N. Reid').appearance.hairStyle, 'dreads');
assert.equal(playerByName('C. Capela').appearance.hairStyle, 'buzz');
assert.equal(playerByName('A. Horford').appearance.beardStyle, 'none');
assert.equal(playerByName('N. Vucevic').appearance.beardStyle, 'stubble');
assert.equal(playerByName('T. Harris').appearance.beardStyle, 'full_beard');
assert.equal(playerByName('K. Love').appearance.hairColor, '#98724d');
assert.equal(playerByName('D. Green').appearance.beardStyle, 'full_beard');
assert.equal(playerByName('D. Green PF').appearance.accessories.armTattoos, true);
assert.equal(playerByName('M. Robinson').appearance.accessories.headband, true);
assert.equal(playerByName('N. Claxton').appearance.hairStyle, 'dreads');
assert.equal(playerByName('J. Grant').appearance.hairStyle, 'dreads');
assert.equal(playerByName('S. Adams').appearance.hairStyle, 'long');
assert.equal(playerByName('B. Clarke').appearance.hairStyle, 'dreads');
assert.equal(playerByName('C. Bosh').appearance.hairStyle, 'buzz');
assert.equal(localizePlayerName('M. Bridges'), '마이칼 브리지스');
const playerSource = fs.readFileSync(path.resolve('src/players.ts'), 'utf8');
const signatureStart = playerSource.indexOf('const SIGNATURE_LOOKS:');
const signatureEnd = playerSource.indexOf('\n};', signatureStart);
assert.ok(signatureStart >= 0 && signatureEnd > signatureStart, 'Signature look table must exist.');
const signatureKeys = [...playerSource.slice(signatureStart, signatureEnd).matchAll(/^\s*(['"])((?:\\.|[^'"])*)\1\s*:/gm)]
  .map((match) => match[2].replace(/\\'/g, "'"));
assert.equal(new Set(signatureKeys).size, signatureKeys.length, 'Every signature look must have a unique player key.');
const orphanSignatureKeys = signatureKeys.filter((name) => !PLAYERS.some((player) => player.name === name));
assert.deepEqual(orphanSignatureKeys, [], 'Every signature look must refer to a real roster player.');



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
    PLAYERS_BY_POSITION[position].slice(70, 80).map((player) => player.name),
    expectedNames,
    position + ': the newly appended international player group must be complete and ordered.'
  );
}
const newestByPosition = {
  "PG": [
    "Y. Kawamura",
    "S. Henderson",
    "R. Sheppard",
    "S. Castle",
    "I. Quickley",
    "T. Jones",
    "D. Russell",
    "M. Brogdon",
    "J. Nelson",
    "D. Johnson",
    "N. Archibald",
    "B. Cousy",
    "M. Jackson",
    "A. Hardaway",
    "T. Ford",
    "J. Tinsley",
    "D. Fisher",
    "J. Jack",
    "M. Carter-Williams",
    "R. Felton"
  ],
  "SG": [
    "D. Bane",
    "A. Reaves",
    "S. Moncrief",
    "H. Greer",
    "W. Davis SG",
    "R. Blackman",
    "C. Mobley",
    "B. Gordon",
    "Q. Richardson",
    "M. Ellis",
    "T. Allen SG",
    "J. Barry",
    "D. Waiters",
    "C. Thomas SG",
    "S. Jones",
    "D. Green SG",
    "A. Afflalo",
    "J. Smith SG",
    "B. Rush SG",
    "E. Turner SG"
  ],
  "SF": [
    "C. Flagg",
    "S. Barnes",
    "R. Barrett",
    "C. Johnson SF",
    "D. Brooks",
    "J. McDaniels",
    "K. Murray SF",
    "G. Hayward",
    "A. Dantley",
    "R. Barry",
    "S. Jackson SF",
    "C. Maggette",
    "J. Wilkes",
    "M. Barnes SF",
    "R. Covington",
    "P. Tucker SF",
    "V. Radmanovic",
    "D. Posey SF",
    "K. Johnson SF",
    "J. Vanderbilt SF"
  ],
  "PF": [
    "J. Johnson PF",
    "T. Harris PF",
    "T. Lyles",
    "P. Washington",
    "C. Laettner",
    "D. DeBusschere",
    "M. Harrell",
    "K. Martin PF",
    "M. Morris PF",
    "J. Williams PF",
    "L. Nance",
    "L. Nance Jr.",
    "C. Hayes PF",
    "C. Villanueva",
    "J. Sullinger",
    "D. Favors PF",
    "P. Patterson",
    "S. Williams PF",
    "R. Evans PF",
    "C. Williamson PF"
  ],
  "C": [
    "J. Noah",
    "D. Jordan C",
    "W. Unseld",
    "W. Reed",
    "J. Sikma",
    "E. Okafor",
    "A. Baynes",
    "M. Bamba",
    "J. Poeltl",
    "D. Theis",
    "B. Marjanovic",
    "R. Lopez",
    "Z. Pachulia",
    "J. Henson",
    "E. Kanter",
    "N. Thurmond",
    "R. LaFrentz",
    "T. Thompson C",
    "J. Thompson C",
    "K. Perkins C"
  ]
};
for (const [position, expectedNames] of Object.entries(newestByPosition)) {
  assert.deepEqual(
    PLAYERS_BY_POSITION[position].slice(80, 100).map((player) => player.name),
    expectedNames,
    position + ': the 20 new star players must be complete and ordered.'
  );
}

const appendedPlayersByPosition = {
  PG: ["J. Teague","D. Collison","E. Bledsoe","R. Jackson","D.J. Augustin","I. Smith","S. Livingston","A. Miller","K. Hinrich","M. James","D. Lue","T. Lawson","F. Lever","M. Blaylock","R. Strickland","N. Van Exel","R. Harper","M. Abdul-Rauf"],
  SG: ["N. Young","W. Matthews","C. Lee","O.J. Mayo","A. Morrow","R. Stuckey","S. Brown","S. Smith","D. Ellis","P. Westphal","V. Maxwell","R. Pierce","B. Phills","J. Starks","D. Majerle","B. Scott","H. Hawkins","J. Malone","W. Free","F. Brown","N. Anderson"],
  SF: ["T. Sefolosha","W. Chandler","J. Dudley","A. Aminu","K. Singler","M. Dunleavy","K. Van Horn","S. Elliott","B. Bowen","J. Kersey","G. Wallace","A. McKey","C. Hawkins","B. Cunningham","C. Hagan","B. Bradley","J. Twyman","J. Jackson SF"],
  PF: ["C. Frye","M. Williams PF","A. Johnson PF","R. Anderson","D. Gooden","C. Landry","A. Tolliver","B. Williams","T. Cummings","C. Oakley","B. Jones","M. Lucas","C. Robinson","A. Walker","T. Heinsohn","S. Abdur-Rahim PF","C. Gatling","O. Thorpe","V. Baker","D. Manning PF","G. McGinnis"],
  C: ["B. Haywood","S. Hawes","T. Splitter","G. Monroe","J. Collins C","J. Przybilla","A. Adams","W. Embry","S. Nater","R. Seikaly","O. Polynice","G. Muresan","D. Cowens","B. Lanier","R. Sampson","D. Dawkins","W. Bellamy","Z. Beaty"]
};
for (const [position, expectedNames] of Object.entries(appendedPlayersByPosition)) {
  assert.deepEqual(
    PLAYERS_BY_POSITION[position].slice(100).map((player) => player.name),
    expectedNames,
    position + ': all new players must be appended after the original 100-player position group.'
  );
  assert.deepEqual(
    PLAYERS_BY_POSITION[position].slice(100).map((player) => player.id),
    Array.from({ length: expectedNames.length }, (_, index) => position + '-' + String(index + 101).padStart(2, '0')),
    position + ': newly added players must have stable sequential IDs from 101.'
  );
}

const cooperFlagg = PLAYERS_BY_POSITION.SF.find((player) => player.name === 'C. Flagg');
const yukiKawamura = PLAYERS_BY_POSITION.PG.find((player) => player.name === 'Y. Kawamura');
assert.ok(cooperFlagg, 'Cooper Flagg must be included as a small forward.');
assert.equal(cooperFlagg.number, 32);
assert.equal(cooperFlagg.appearance.heightScale, 1.16);
assert.ok(cooperFlagg.stats.defense >= 9.7, 'Flagg must have elite defensive ratings.');
assert.ok(yukiKawamura, 'Yuki Kawamura must be included as a point guard.');
assert.equal(yukiKawamura.number, 8);
assert.equal(yukiKawamura.appearance.heightScale, 0.9);
assert.ok(yukiKawamura.stats.speed >= 9.7, 'Kawamura must stand out for speed.');

const jeremyLin = PLAYERS_BY_POSITION.PG.find((player) => player.name === 'J. Lin');
const haSeungJin = PLAYERS_BY_POSITION.C.find((player) => player.name === 'H. Seung-jin');
assert.ok(jeremyLin, 'Jeremy Lin must be included in the PG pool.');
assert.equal(jeremyLin.number, 17);
assert.ok(haSeungJin, 'Ha Seung-jin must be included in the C pool.');
assert.equal(haSeungJin.number, 5);
assert.equal(haSeungJin.appearance.heightScale, 1.28);

for (const position of positions) {
  const list = PLAYERS_BY_POSITION[position];
  assert.equal(list.length, ({ PG: 118, SG: 121, SF: 118, PF: 121, C: 118 })[position], position + ': updated player count must match the balanced roster.');
  assert.deepEqual(
    list.slice(80, 100).map((player) => player.id),
    Array.from({ length: 20 }, (_, index) => position + '-' + String(index + 81).padStart(2, '0')),
    position + ': the 20 newly added players must receive stable appended IDs.'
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
assert.equal(tierSizes.reduce((sum, size) => sum + size, 0), 596, 'Rarity pools must include every draw player exactly once.');

const tierFor = (name) => {
  const player = PLAYERS.find((entry) => entry.name === name);
  assert.ok(player, 'Missing rarity test player: ' + name);
  return rarityOf(player);
};

assert.deepEqual(
  { common: poolSize('common'), rare: poolSize('rare'), epic: poolSize('epic'), legend: poolSize('legend') },
  { common: 159, rare: 259, epic: 144, legend: 34 },
  'Adding 32 players per target tier must increase only Common, Rare and Epic pools.'
);
for (const name of ["J. Teague","D. Collison","E. Bledsoe","R. Jackson","D.J. Augustin","I. Smith","N. Young","W. Matthews","C. Lee","O.J. Mayo","A. Morrow","R. Stuckey","S. Brown","T. Sefolosha","W. Chandler","J. Dudley","A. Aminu","K. Singler","M. Dunleavy","C. Frye","M. Williams PF","A. Johnson PF","R. Anderson","D. Gooden","C. Landry","A. Tolliver","B. Haywood","S. Hawes","T. Splitter","G. Monroe","J. Collins C","J. Przybilla"]) assert.equal(tierFor(name), 'common', name + ' must be Common.');
for (const name of ["S. Livingston","A. Miller","K. Hinrich","M. James","D. Lue","T. Lawson","S. Smith","D. Ellis","P. Westphal","V. Maxwell","R. Pierce","B. Phills","J. Starks","K. Van Horn","S. Elliott","B. Bowen","J. Kersey","G. Wallace","A. McKey","B. Williams","T. Cummings","C. Oakley","B. Jones","M. Lucas","C. Robinson","A. Walker","A. Adams","W. Embry","S. Nater","R. Seikaly","O. Polynice","G. Muresan"]) assert.equal(tierFor(name), 'rare', name + ' must be Rare.');
for (const name of ["F. Lever","M. Blaylock","R. Strickland","N. Van Exel","R. Harper","M. Abdul-Rauf","D. Majerle","B. Scott","H. Hawkins","J. Malone","W. Free","F. Brown","N. Anderson","C. Hawkins","B. Cunningham","C. Hagan","B. Bradley","J. Twyman","J. Jackson SF","T. Heinsohn","S. Abdur-Rahim PF","C. Gatling","O. Thorpe","V. Baker","D. Manning PF","G. McGinnis","D. Cowens","B. Lanier","R. Sampson","D. Dawkins","W. Bellamy","Z. Beaty"]) assert.equal(tierFor(name), 'epic', name + ' must be Epic.');

assert.equal(tierFor('S. Curry'), 'legend', 'Stephen Curry must remain legend through elite game ratings plus career recognition.');
assert.equal(tierFor('R. Westbrook'), 'legend', 'Russell Westbrook must receive the explicit Legend career classification.');
assert.equal(tierFor('M. Johnson'), 'legend', 'Magic Johnson must be promoted to Legend.');
assert.equal(tierFor('L. Bird'), 'legend', 'Larry Bird must be promoted to Legend.');
assert.equal(tierFor('K. Abdul-Jabbar'), 'legend', 'Kareem Abdul-Jabbar must be promoted to Legend.');
assert.equal(tierFor('B. Russell'), 'legend', 'Bill Russell must be promoted to Legend.');
assert.equal(tierFor('D. Rodman'), 'epic', 'Dennis Rodman must be promoted to Epic without inflating his game ratings.');
assert.equal(tierFor('T. Haliburton'), 'epic', 'Tyrese Haliburton keeps his previous Epic tier without a rating boost.');

assert.deepEqual(withoutTwoPoint(playerByName('M. Johnson').stats), { speed: 9.3, threePoint: 7.4, dunk: 7.5, defense: 8.5 });
assert.equal(playerOverallRating(playerByName('M. Johnson')), 8.1);
assert.deepEqual(withoutTwoPoint(playerByName('L. Bird').stats), { speed: 8.1, threePoint: 9.8, dunk: 7.0, defense: 8.8 });
assert.equal(playerOverallRating(playerByName('L. Bird')), 8.45);
assert.deepEqual(withoutTwoPoint(playerByName('K. Abdul-Jabbar').stats), { speed: 7.3, threePoint: 4.0, dunk: 9.3, defense: 9.9 });
assert.equal(playerOverallRating(playerByName('K. Abdul-Jabbar')), 8.77);
assert.deepEqual(withoutTwoPoint(playerByName('B. Russell').stats), { speed: 8.8, threePoint: 3.2, dunk: 8.8, defense: 10.0 });
assert.equal(playerOverallRating(playerByName('B. Russell')), 8.72);
assert.deepEqual(withoutTwoPoint(playerByName('D. Rodman').stats), { speed: 8.5, threePoint: 3.0, dunk: 7.3, defense: 10.0 });
assert.equal(playerOverallRating(playerByName('D. Rodman')), 7.86);

assert.deepEqual(withoutTwoPoint(playerByName("J. Teague").stats), { speed: 7.8, threePoint: 7.3, dunk: 6.5, defense: 6.5 });
assert.deepEqual(withoutTwoPoint(playerByName("D. Collison").stats), { speed: 8.2, threePoint: 6.8, dunk: 5.5, defense: 6.5 });
assert.deepEqual(withoutTwoPoint(playerByName("E. Bledsoe").stats), { speed: 8.6, threePoint: 6, dunk: 8.4, defense: 7.2 });
assert.deepEqual(withoutTwoPoint(playerByName("R. Jackson").stats), { speed: 8, threePoint: 7.2, dunk: 8, defense: 6.4 });
assert.deepEqual(withoutTwoPoint(playerByName("D.J. Augustin").stats), { speed: 7.5, threePoint: 7.5, dunk: 4.5, defense: 5.7 });
assert.deepEqual(withoutTwoPoint(playerByName("I. Smith").stats), { speed: 8.4, threePoint: 5.2, dunk: 6.5, defense: 7.2 });
assert.deepEqual(withoutTwoPoint(playerByName("N. Young").stats), { speed: 7.3, threePoint: 7.8, dunk: 7.5, defense: 5.6 });
assert.deepEqual(withoutTwoPoint(playerByName("W. Matthews").stats), { speed: 7, threePoint: 7.7, dunk: 6.4, defense: 7.2 });
assert.deepEqual(withoutTwoPoint(playerByName("C. Lee").stats), { speed: 7.2, threePoint: 6.8, dunk: 6.2, defense: 7.4 });
assert.deepEqual(withoutTwoPoint(playerByName("O.J. Mayo").stats), { speed: 7.4, threePoint: 7.5, dunk: 7.6, defense: 5.8 });
assert.deepEqual(withoutTwoPoint(playerByName("A. Morrow").stats), { speed: 6.8, threePoint: 8.2, dunk: 5.4, defense: 5.3 });
assert.deepEqual(withoutTwoPoint(playerByName("R. Stuckey").stats), { speed: 7.9, threePoint: 6.5, dunk: 8, defense: 6.2 });
assert.deepEqual(withoutTwoPoint(playerByName("S. Brown").stats), { speed: 8.2, threePoint: 6, dunk: 8.5, defense: 6.2 });
assert.deepEqual(withoutTwoPoint(playerByName("T. Sefolosha").stats), { speed: 7, threePoint: 5.5, dunk: 6, defense: 8.4 });
assert.deepEqual(withoutTwoPoint(playerByName("W. Chandler").stats), { speed: 7.2, threePoint: 6.2, dunk: 7.8, defense: 6.7 });
assert.deepEqual(withoutTwoPoint(playerByName("J. Dudley").stats), { speed: 5.8, threePoint: 7, dunk: 5.8, defense: 7 });
assert.deepEqual(withoutTwoPoint(playerByName("A. Aminu").stats), { speed: 7.8, threePoint: 5, dunk: 7.2, defense: 7.3 });
assert.deepEqual(withoutTwoPoint(playerByName("K. Singler").stats), { speed: 6.4, threePoint: 6.4, dunk: 6.2, defense: 6 });
assert.deepEqual(withoutTwoPoint(playerByName("M. Dunleavy").stats), { speed: 6, threePoint: 7.8, dunk: 5.5, defense: 6 });
assert.deepEqual(withoutTwoPoint(playerByName("C. Frye").stats), { speed: 5.4, threePoint: 8.4, dunk: 6.4, defense: 6.1 });
assert.deepEqual(withoutTwoPoint(playerByName("M. Williams PF").stats), { speed: 6.9, threePoint: 6.7, dunk: 7.4, defense: 6.9 });
assert.deepEqual(withoutTwoPoint(playerByName("A. Johnson PF").stats), { speed: 7.2, threePoint: 4.5, dunk: 7.2, defense: 8 });
assert.deepEqual(withoutTwoPoint(playerByName("R. Anderson").stats), { speed: 5.4, threePoint: 8.8, dunk: 6.6, defense: 5.8 });
assert.deepEqual(withoutTwoPoint(playerByName("D. Gooden").stats), { speed: 5.7, threePoint: 5.3, dunk: 8, defense: 6.7 });
assert.deepEqual(withoutTwoPoint(playerByName("C. Landry").stats), { speed: 6.7, threePoint: 5.3, dunk: 8.2, defense: 6.3 });
assert.deepEqual(withoutTwoPoint(playerByName("A. Tolliver").stats), { speed: 6.2, threePoint: 7.5, dunk: 6.1, defense: 6.4 });
assert.deepEqual(withoutTwoPoint(playerByName("B. Haywood").stats), { speed: 5, threePoint: 1.8, dunk: 7.4, defense: 8 });
assert.deepEqual(withoutTwoPoint(playerByName("S. Hawes").stats), { speed: 5.7, threePoint: 7, dunk: 7, defense: 6.3 });
assert.deepEqual(withoutTwoPoint(playerByName("T. Splitter").stats), { speed: 5.5, threePoint: 3.5, dunk: 7.5, defense: 8.2 });
assert.deepEqual(withoutTwoPoint(playerByName("G. Monroe").stats), { speed: 5.8, threePoint: 5, dunk: 8.5, defense: 6.6 });
assert.deepEqual(withoutTwoPoint(playerByName("J. Collins C").stats), { speed: 4.8, threePoint: 2, dunk: 6.8, defense: 8.2 });
assert.deepEqual(withoutTwoPoint(playerByName("J. Przybilla").stats), { speed: 4.8, threePoint: 2, dunk: 7.5, defense: 8.2 });
assert.deepEqual(withoutTwoPoint(playerByName("S. Livingston").stats), { speed: 8.2, threePoint: 7, dunk: 8, defense: 8 });
assert.deepEqual(withoutTwoPoint(playerByName("A. Miller").stats), { speed: 7.7, threePoint: 7.2, dunk: 6.5, defense: 8 });
assert.deepEqual(withoutTwoPoint(playerByName("K. Hinrich").stats), { speed: 7.4, threePoint: 7.5, dunk: 6.2, defense: 8.2 });
assert.deepEqual(withoutTwoPoint(playerByName("M. James").stats), { speed: 7.8, threePoint: 7.4, dunk: 6.8, defense: 7.2 });
assert.deepEqual(withoutTwoPoint(playerByName("D. Lue").stats), { speed: 7.4, threePoint: 7.5, dunk: 6, defense: 7.8 });
assert.deepEqual(withoutTwoPoint(playerByName("T. Lawson").stats), { speed: 8.5, threePoint: 7.1, dunk: 8, defense: 6.8 });
assert.deepEqual(withoutTwoPoint(playerByName("S. Smith").stats), { speed: 7.7, threePoint: 7.5, dunk: 7.3, defense: 7.3 });
assert.deepEqual(withoutTwoPoint(playerByName("D. Ellis").stats), { speed: 7.2, threePoint: 8.2, dunk: 6.7, defense: 6.7 });
assert.deepEqual(withoutTwoPoint(playerByName("P. Westphal").stats), { speed: 8, threePoint: 8.2, dunk: 7.5, defense: 6 });
assert.deepEqual(withoutTwoPoint(playerByName("V. Maxwell").stats), { speed: 7.9, threePoint: 7, dunk: 8.3, defense: 7.2 });
assert.deepEqual(withoutTwoPoint(playerByName("R. Pierce").stats), { speed: 7.4, threePoint: 8.2, dunk: 7.2, defense: 7 });
assert.deepEqual(withoutTwoPoint(playerByName("B. Phills").stats), { speed: 7, threePoint: 7.4, dunk: 7.4, defense: 8.8 });
assert.deepEqual(withoutTwoPoint(playerByName("J. Starks").stats), { speed: 8, threePoint: 7.8, dunk: 7.5, defense: 8 });
assert.deepEqual(withoutTwoPoint(playerByName("K. Van Horn").stats), { speed: 7, threePoint: 8, dunk: 7.5, defense: 7.3 });
assert.deepEqual(withoutTwoPoint(playerByName("S. Elliott").stats), { speed: 7, threePoint: 8.8, dunk: 7.1, defense: 7.5 });
assert.deepEqual(withoutTwoPoint(playerByName("B. Bowen").stats), { speed: 6.8, threePoint: 6.5, dunk: 6.5, defense: 9.5 });
assert.deepEqual(withoutTwoPoint(playerByName("J. Kersey").stats), { speed: 8, threePoint: 5.8, dunk: 8.4, defense: 7.8 });
assert.deepEqual(withoutTwoPoint(playerByName("G. Wallace").stats), { speed: 8, threePoint: 6.2, dunk: 8, defense: 8 });
assert.deepEqual(withoutTwoPoint(playerByName("A. McKey").stats), { speed: 7.4, threePoint: 6, dunk: 7, defense: 9.1 });
assert.deepEqual(withoutTwoPoint(playerByName("B. Williams").stats), { speed: 6.8, threePoint: 4.8, dunk: 8.4, defense: 8.5 });
assert.deepEqual(withoutTwoPoint(playerByName("T. Cummings").stats), { speed: 7.1, threePoint: 6, dunk: 9, defense: 7 });
assert.deepEqual(withoutTwoPoint(playerByName("C. Oakley").stats), { speed: 6.6, threePoint: 4, dunk: 7.8, defense: 9 });
assert.deepEqual(withoutTwoPoint(playerByName("B. Jones").stats), { speed: 7.5, threePoint: 5, dunk: 7.5, defense: 9.5 });
assert.deepEqual(withoutTwoPoint(playerByName("M. Lucas").stats), { speed: 7.5, threePoint: 4.2, dunk: 8.5, defense: 8 });
assert.deepEqual(withoutTwoPoint(playerByName("C. Robinson").stats), { speed: 7, threePoint: 7, dunk: 7.8, defense: 7.8 });
assert.deepEqual(withoutTwoPoint(playerByName("A. Walker").stats), { speed: 8, threePoint: 7.5, dunk: 8.5, defense: 7.2 });
assert.deepEqual(withoutTwoPoint(playerByName("A. Adams").stats), { speed: 6.8, threePoint: 7, dunk: 8.2, defense: 8 });
assert.deepEqual(withoutTwoPoint(playerByName("W. Embry").stats), { speed: 5.8, threePoint: 3.5, dunk: 8.2, defense: 8.8 });
assert.deepEqual(withoutTwoPoint(playerByName("S. Nater").stats), { speed: 5.8, threePoint: 4.2, dunk: 8.3, defense: 8 });
assert.deepEqual(withoutTwoPoint(playerByName("R. Seikaly").stats), { speed: 6.2, threePoint: 7.1, dunk: 8.2, defense: 7.3 });
assert.deepEqual(withoutTwoPoint(playerByName("O. Polynice").stats), { speed: 5.8, threePoint: 3.5, dunk: 7.8, defense: 8.6 });
assert.deepEqual(withoutTwoPoint(playerByName("G. Muresan").stats), { speed: 4.2, threePoint: 1.5, dunk: 8.5, defense: 9.2 });
assert.deepEqual(withoutTwoPoint(playerByName("F. Lever").stats), { speed: 8.6, threePoint: 7.7, dunk: 8, defense: 8.5 });
assert.deepEqual(withoutTwoPoint(playerByName("M. Blaylock").stats), { speed: 8.5, threePoint: 7.5, dunk: 7.5, defense: 9.4 });
assert.deepEqual(withoutTwoPoint(playerByName("R. Strickland").stats), { speed: 9.2, threePoint: 7.6, dunk: 8, defense: 8.2 });
assert.deepEqual(withoutTwoPoint(playerByName("N. Van Exel").stats), { speed: 8.4, threePoint: 8, dunk: 7.4, defense: 8 });
assert.deepEqual(withoutTwoPoint(playerByName("R. Harper").stats), { speed: 8.5, threePoint: 7.5, dunk: 8.1, defense: 9 });
assert.deepEqual(withoutTwoPoint(playerByName("M. Abdul-Rauf").stats), { speed: 8.7, threePoint: 9.5, dunk: 6.2, defense: 6.6 });
assert.deepEqual(withoutTwoPoint(playerByName("D. Majerle").stats), { speed: 8, threePoint: 8.2, dunk: 8, defense: 9 });
assert.deepEqual(withoutTwoPoint(playerByName("B. Scott").stats), { speed: 8, threePoint: 8.2, dunk: 8.5, defense: 7.5 });
assert.deepEqual(withoutTwoPoint(playerByName("H. Hawkins").stats), { speed: 8, threePoint: 8.6, dunk: 7.5, defense: 8 });
assert.deepEqual(withoutTwoPoint(playerByName("J. Malone").stats), { speed: 7.8, threePoint: 9, dunk: 7.5, defense: 7.1 });
assert.deepEqual(withoutTwoPoint(playerByName("W. Free").stats), { speed: 9, threePoint: 8.6, dunk: 8.5, defense: 6 });
assert.deepEqual(withoutTwoPoint(playerByName("F. Brown").stats), { speed: 7.5, threePoint: 8.7, dunk: 7.5, defense: 8 });
assert.deepEqual(withoutTwoPoint(playerByName("N. Anderson").stats), { speed: 7.8, threePoint: 7.9, dunk: 8.3, defense: 8.5 });
assert.deepEqual(withoutTwoPoint(playerByName("C. Hawkins").stats), { speed: 8.8, threePoint: 8, dunk: 9, defense: 7.8 });
assert.deepEqual(withoutTwoPoint(playerByName("B. Cunningham").stats), { speed: 8.2, threePoint: 7.8, dunk: 8.7, defense: 8 });
assert.deepEqual(withoutTwoPoint(playerByName("C. Hagan").stats), { speed: 7.6, threePoint: 8.4, dunk: 8, defense: 8.2 });
assert.deepEqual(withoutTwoPoint(playerByName("B. Bradley").stats), { speed: 7.5, threePoint: 9.8, dunk: 6.3, defense: 8.8 });
assert.deepEqual(withoutTwoPoint(playerByName("J. Twyman").stats), { speed: 8.5, threePoint: 8, dunk: 7.5, defense: 8.5 });
assert.deepEqual(withoutTwoPoint(playerByName("J. Jackson SF").stats), { speed: 7.8, threePoint: 8.5, dunk: 8.2, defense: 8 });
assert.deepEqual(withoutTwoPoint(playerByName("T. Heinsohn").stats), { speed: 7.4, threePoint: 7.6, dunk: 8.2, defense: 8.6 });
assert.deepEqual(withoutTwoPoint(playerByName("S. Abdur-Rahim PF").stats), { speed: 8.1, threePoint: 7.2, dunk: 9, defense: 7.6 });
assert.deepEqual(withoutTwoPoint(playerByName("C. Gatling").stats), { speed: 7.8, threePoint: 7, dunk: 9, defense: 7.8 });
assert.deepEqual(withoutTwoPoint(playerByName("O. Thorpe").stats), { speed: 7.4, threePoint: 6, dunk: 8.5, defense: 9 });
assert.deepEqual(withoutTwoPoint(playerByName("V. Baker").stats), { speed: 7.2, threePoint: 7.7, dunk: 8.7, defense: 8 });
assert.deepEqual(withoutTwoPoint(playerByName("D. Manning PF").stats), { speed: 8.4, threePoint: 7.2, dunk: 9, defense: 7.5 });
assert.deepEqual(withoutTwoPoint(playerByName("G. McGinnis").stats), { speed: 7.7, threePoint: 7, dunk: 9, defense: 8.4 });
assert.deepEqual(withoutTwoPoint(playerByName("D. Cowens").stats), { speed: 7.2, threePoint: 4.2, dunk: 8.8, defense: 9.4 });
assert.deepEqual(withoutTwoPoint(playerByName("B. Lanier").stats), { speed: 7.4, threePoint: 7.4, dunk: 9, defense: 8.8 });
assert.deepEqual(withoutTwoPoint(playerByName("R. Sampson").stats), { speed: 8, threePoint: 7.5, dunk: 9.1, defense: 8.4 });
assert.deepEqual(withoutTwoPoint(playerByName("D. Dawkins").stats), { speed: 7.3, threePoint: 3, dunk: 9.8, defense: 8.7 });
assert.deepEqual(withoutTwoPoint(playerByName("W. Bellamy").stats), { speed: 7.5, threePoint: 4, dunk: 9.1, defense: 8.5 });
assert.deepEqual(withoutTwoPoint(playerByName("Z. Beaty").stats), { speed: 7, threePoint: 4, dunk: 8.5, defense: 9.4 });
const jamesHarden = playerByName('J. Harden');
assert.deepEqual(withoutTwoPoint(jamesHarden.stats), { speed: 8.4, threePoint: 9.5, dunk: 6.0, defense: 6.6 }, 'James Harden must retain his signature ratings without generic roster nerfs.');
assert.equal(playerOverallRating(jamesHarden), 8.47, 'James Harden must have the expected position-weighted ability score.');
assert.equal(rarityScore(jamesHarden), 8.72, 'James Harden must receive the 0.25 all-time career bonus.');
assert.equal(tierFor('J. Harden'), 'legend', 'James Harden must be classified as a Legend.');
assert.ok(playerOverallRating(PLAYERS.find((player) => player.name === 'S. Curry')) >= 8.4, 'Stephen Curry must retain a top game-ability rating.');
assert.ok(rarityScore(PLAYERS.find((player) => player.name === 'S. Curry')) > playerOverallRating(PLAYERS.find((player) => player.name === 'S. Curry')), 'Career recognition must be a small additive correction, not a replacement rating.');
assert.equal(tierFor('D. Curry'), 'rare', 'Dell Curry must be rare.');
assert.equal(tierFor('B. James'), 'common', 'Bronny James must be common based on his current career résumé.');
assert.equal(tierFor('A. Ginobili'), 'epic', 'Manu Ginobili must remain a high-tier player under the stat-led system.');
assert.equal(tierFor('M. Ginobili'), 'epic', 'Duplicate Manu Ginobili roster entry must share the same rarity.');
assert.equal(playerOverallRating(PLAYERS.find((player) => player.name === 'A. Ginobili')), playerOverallRating(PLAYERS.find((player) => player.name === 'M. Ginobili')), 'Duplicate Manu Ginobili entries must use matched game attributes.');

assert.ok(gmSource.includes('let accountSelectionVersion = 0;'), 'GM account view must track account selection versions.');
assert.ok(gmSource.includes('function isCurrentSelection(username: string, selectionVersion: number)'), 'GM mutations must check which account is currently selected.');
assert.ok(gmSource.includes('normalizeAccountDetail(result.account, username)'), 'GM account detail responses must match the selected username before rendering.');
assert.ok(gmSource.includes('await afterChange(result,') && gmSource.includes('targetUsername, selectionVersion'), 'Late GM mutation responses must not replace another selected account.');
assert.ok(gmSource.includes('const ownedPlayers = sortPlayersByRarity('), 'GM owned players must be sorted by rarity.');
assert.ok(gmSource.includes('sortPlayersByRarity(matches)'), 'GM player browser must sort search results by rarity.');
assert.ok(gmSource.includes("if (!selected) { renderAccounts(); return; }"), 'GM account list must clear the previous active row while the next account is loading.');
assert.ok(gmSource.includes('playerRarityFilter.addEventListener'), 'GM player browser must support rarity selection.');
for (const tierOption of ['value="legend"', 'value="epic"', 'value="rare"', 'value="common"', 'value="starter"', 'value="all"']) {
  assert.ok(gmSource.includes(tierOption), 'GM rarity browser must expose tier option ' + tierOption);
}

console.log('Current rarity pool sizes:', {
  common: poolSize('common'),
  rare: poolSize('rare'),
  epic: poolSize('epic'),
  legend: poolSize('legend')
});

console.log('Player roster and rarity tests passed: 596 players, balanced position counts, stat-led rarity, reviewed looks, Korean names, unique IDs, and valid profiles.');