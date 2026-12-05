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
const { STARTER_IDS, SELL_PRICE, rarityOf, calculatePlayerSale } = economy;

assert.deepEqual(SELL_PRICE, { common: 40, rare: 75, epic: 140, legend: 260 });
assert.ok(SELL_PRICE.common > economy.DUPLICATE_REFUND, 'Selling a new common player should beat duplicate compensation');
assert.ok(SELL_PRICE.common < SELL_PRICE.rare && SELL_PRICE.rare < SELL_PRICE.epic && SELL_PRICE.epic < SELL_PRICE.legend, 'Sale value must rise strictly with rarity');
const expectedSaleValue = Object.entries(SELL_PRICE).reduce((sum, [tier, price]) => {
  const odds = economy.RARITY_ODDS.find(([rarity]) => rarity === tier)?.[1] ?? 0;
  return sum + odds * price;
}, 0);
assert.ok(expectedSaleValue < economy.DRAW_COST, 'Expected sale proceeds must remain below draw cost to prevent gold farming');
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

const tiersPresent = new Set();
for (const rarity of Object.keys(SELL_PRICE)) {
  const player = PLAYERS.find((entry) => rarityOf(entry) === rarity);
  assert.ok(player, 'Missing collectible for sale tier: ' + rarity);
  tiersPresent.add(rarity);
  const protectedIds = STARTER_IDS.slice(0, 3);
  const before = {
    gold: 25,
    owned: [...protectedIds, player.id, player.id],
    lineup: [protectedIds[0], player.id, protectedIds[1]]
  };
  const sale = calculatePlayerSale(player.id, before);
  assert.equal(sale.ok, true, rarity + ': valid owned player should be sellable');
  if (!sale.ok) throw new Error(sale.error);
  assert.equal(sale.rarity, rarity);
  assert.equal(sale.goldEarned, SELL_PRICE[rarity]);
  assert.equal(sale.gold, 25 + SELL_PRICE[rarity]);
  assert.deepEqual(sale.owned, protectedIds, rarity + ': sale must remove every owned copy');
  assert.deepEqual(sale.lineup, [protectedIds[0], protectedIds[1]], rarity + ': sale must remove the player from the lineup');
  assert.deepEqual(before.owned, [...protectedIds, player.id, player.id], 'Sale calculation must not mutate the input save');
}
assert.equal(tiersPresent.size, 4);
const starterState = { gold: 100, owned: [...STARTER_IDS], lineup: STARTER_IDS.slice(0, 3) };
assert.equal(calculatePlayerSale(STARTER_IDS[0], starterState).ok, false, 'Starter players must be protected');
assert.equal(calculatePlayerSale('not-a-real-player', starterState).ok, false, 'Unknown players must be rejected');
const unownedPlayer = PLAYERS.find((player) => !STARTER_IDS.includes(player.id));
assert.ok(unownedPlayer);
assert.equal(calculatePlayerSale(unownedPlayer.id, starterState).ok, false, 'Unowned players must be rejected');
const overflowState = { gold: Number.MAX_SAFE_INTEGER, owned: [unownedPlayer.id], lineup: [unownedPlayer.id] };
assert.equal(calculatePlayerSale(unownedPlayer.id, overflowState).ok, false, 'Gold overflow must be rejected safely');

const read = (file) => fs.readFileSync(path.resolve(file), 'utf8');
const progress = read('src/progress.ts');
const main = read('src/main.ts');
const worker = read('worker/index.ts');
const game = read('src/game.ts');
const renderer = read('src/renderer.ts');

assert.match(progress, /apiRequest<[^>]+>\('\/api\/sell'/);
assert.match(progress, /calculatePlayerSale\(playerId, save\)/);
assert.match(progress, /save\.owned = sale\.owned/);
assert.match(progress, /save\.lineup = sale\.lineup/);
assert.match(main, /id="roster-sell-tab"/);
assert.match(main, /data-sell-player=/);
assert.match(main, /SELL_PRICE\[rarity\]/);
assert.match(main, /await sellOwnedPlayer\(playerId\)/);
assert.match(main, /activeRosterView !== 'select'/);
const styles = read('src/style.css');
assert.match(styles, /\.player-roster-panel \.roster-grid\.sale-view\\s*\\{[^}]*grid-template-columns:\\s*minmax\\(0,\\s*1fr\\)/s,
  'Sale tab must stay a single full-width list despite shared responsive roster rules.');
assert.match(styles, /\.player-roster-panel \.sale-player-card\\s*\\{[^}]*grid-template-columns:\\s*54px\\s+minmax\\(0,\\s*1fr\\)\\s+116px/s,
  'Each sale row must reserve a third grid column beside the player info for the sale action.');
assert.match(styles, /\.player-roster-panel \.sale-player-card \.sale-player-action\\s*\\{[^}]*grid-column:\\s*3/s,
  'The sale price and button must remain beside the player card, not wrap below it.');
assert.match(styles, /@media \\(max-width: 420px\\)[\\s\\S]*?\.player-roster-panel \.sale-player-card\\s*\\{[^}]*grid-template-columns:\\s*40px\\s+minmax\\(0,\\s*1fr\\)\\s+78px/s,
  'Narrow phones must retain a dedicated sale button column.');

assert.match(worker, /case 'sell': data = this\.sellPlayer\(token, body\.playerId\)/);
assert.match(worker, /private sellPlayer\(token: string \| null/);
assert.match(worker, /calculatePlayerSale\(String\(playerIdRaw \?\? ''\), save\)/);
assert.match(worker, /sale\.gold, JSON\.stringify\(sale\.owned\), JSON\.stringify\(sale\.lineup\)/);
assert.match(worker, /'draw', 'sell', 'match\/start'/);

assert.match(game, /this\.buzzerReplay = \{ phase: 'flight'/);
assert.match(game, /this\.resolveBuzzerReplay\('made'\)/);
assert.match(game, /this\.resolveBuzzerReplay\('missed'\)/);
assert.match(game, /private tickBuzzerReplay\(dt: number\)/);
assert.match(game, /advanceBuzzerReplay\(this\.buzzerReplay, dt\)/);
assert.match(game, /resolveBuzzerReplayState\(this\.buzzerReplay, outcome\)/);
assert.match(game, /this\.pendingQuarterEnd && !this\.buzzerReplay/);
assert.match(game, /beginShot\(actor: Actor, manual: boolean\): void \{\s*if \(this\.pendingQuarterEnd\) return/);
assert.match(game, /private executeAIAction\([\s\S]*?\): void \{\s*if \(this\.pendingQuarterEnd\) return/);
assert.match(game, /if \(this\.buzzerReplay\?\.phase === 'flight'\) \{\s*this\.buzzerReplay\.impactTimer = 0\.32;[\s\S]*?events\.board/s);

assert.match(renderer, /import \{ getBuzzerZoom \} from '\.\/buzzer-replay'/);
assert.match(renderer, /if \(!game\.buzzerReplay\) drawShotMeter\(ctx, game\)/);
assert.match(renderer, /const followRate = game\.buzzerReplay \? 10 : 4\.5/);
assert.match(renderer, /function drawBuzzerImpact/);
assert.match(renderer, /function drawBuzzerBanner/);

console.log(
  'Market and buzzer checks passed: four real sale calculations, protected starters, ' +
  'lineup cleanup, safe gold bounds, account API validation, and buzzer state-machine wiring.'
);
