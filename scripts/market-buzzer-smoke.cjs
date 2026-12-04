const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const playersModulePath = process.argv[2];
const economyModulePath = process.argv[3];
assert.ok(playersModulePath, 'Expected compiled players.js path.');
assert.ok(economyModulePath, 'Expected compiled economy.js path.');

const playersModule = require(path.resolve(playersModulePath));
const economy = require(path.resolve(economyModulePath));
const { PLAYERS, STARTER_PLAYERS } = playersModule;
const { STARTER_IDS, SELL_PRICE, rarityOf } = economy;

assert.deepEqual(SELL_PRICE, { common: 50, rare: 100, epic: 200, legend: 400 });
assert.deepEqual(Object.keys(SELL_PRICE), ['common', 'rare', 'epic', 'legend']);
assert.ok(STARTER_IDS.length > 0);
for (const starter of STARTER_PLAYERS) {
  assert.ok(STARTER_IDS.includes(starter.id), 'Starter list must protect every starter player.');
  assert.equal(rarityOf(starter), 'starter', 'Starter rarity must never produce a sale tier.');
}
for (const player of PLAYERS) {
  const rarity = rarityOf(player);
  if (STARTER_IDS.includes(player.id)) {
    assert.equal(rarity, 'starter');
  } else {
    assert.ok(Object.hasOwn(SELL_PRICE, rarity), 'Every collectible player must map to a valid sale tier.');
    assert.ok(SELL_PRICE[rarity] > 0);
  }
}

const read = (file) => fs.readFileSync(path.resolve(file), 'utf8');
const progress = read('src/progress.ts');
const main = read('src/main.ts');
const worker = read('worker/index.ts');
const game = read('src/game.ts');
const renderer = read('src/renderer.ts');

assert.match(progress, /apiRequest<[^>]+>\('\/api\/sell'/);
assert.match(progress, /save\.owned = save\.owned\.filter/);
assert.match(progress, /save\.lineup = save\.lineup\.filter/);
assert.match(main, /id="roster-sell-tab"/);
assert.match(main, /data-sell-player=/);
assert.match(main, /SELL_PRICE\[rarity\]/);
assert.match(main, /await sellOwnedPlayer\(playerId\)/);
assert.match(main, /activeRosterView !== 'select'/);

assert.match(worker, /case 'sell': data = this\.sellPlayer\(token, body\.playerId\)/);
assert.match(worker, /private sellPlayer\(token: string \| null/);
assert.match(worker, /STARTER_IDS\.includes\(playerId\)/);
assert.match(worker, /save\.lineup\.filter/);
assert.match(worker, /'draw', 'sell', 'match\/start'/);

assert.match(game, /this\.buzzerReplay = \{ phase: 'flight'/);
assert.match(game, /this\.resolveBuzzerReplay\('made'\)/);
assert.match(game, /this\.resolveBuzzerReplay\('missed'\)/);
assert.match(game, /private tickBuzzerReplay\(dt: number\)/);
assert.match(game, /this\.pendingQuarterEnd && !this\.buzzerReplay/);
assert.match(game, /if \(this\.pendingQuarterEnd\) return/);
assert.match(game, /beginShot\(actor: Actor, manual: boolean\): void \{\s*if \(this\.pendingQuarterEnd\) return/);
assert.match(game, /private executeAIAction\([^\\n]+\): void \{\s*if \(this\.pendingQuarterEnd\) return/);

assert.match(renderer, /function getBuzzerZoom\(game: GameEngine\)/);
assert.match(renderer, /const followRate = game\.buzzerReplay \? 10 : 4\.5/);
assert.match(renderer, /function drawBuzzerImpact/);
assert.match(renderer, /function drawBuzzerBanner/);

console.log(
  'Market and buzzer checks passed: four rarity sale prices, protected starters, ' +
  'guest/account lineup cleanup, server validation, and made/missed buzzer replay flow.'
);
