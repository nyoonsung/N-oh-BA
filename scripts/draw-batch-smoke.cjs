const assert = require('node:assert/strict');
const fs = require('node:fs');

const progressPath = process.argv[2];
const workerPath = process.argv[3];
const progressSourcePath = process.argv[4];
const mainSourcePath = process.argv[5];
assert.ok(progressPath && workerPath && progressSourcePath && mainSourcePath,
  'Expected compiled progress.js and source paths for worker, progress and main.');

const values = new Map();
global.window = {
  localStorage: {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); }
  }
};

const progress = require(progressPath);
const economy = require(progressPath.replace('progress.js', 'economy.js'));
const worker = fs.readFileSync(workerPath, 'utf8');
const progressSource = fs.readFileSync(progressSourcePath, 'utf8');
const main = fs.readFileSync(mainSourcePath, 'utf8');

function storedSave() {
  const raw = values.get('nohba-progress-v1');
  assert.ok(raw, 'Guest save should be persisted.');
  return JSON.parse(raw);
}

async function run() {
  assert.equal(economy.DRAW_COST, 100);
  assert.equal(economy.DRAW_TEN_COST, 1000);
  assert.equal(economy.DRAW_TEN_COST, economy.DRAW_COST * 10);
  assert.deepEqual(
    Object.fromEntries(Object.entries(economy.SELL_PRICE).map(([tier, price]) => [tier, economy.getDuplicateRefund(tier)])),
    economy.SELL_PRICE,
    'Duplicate refunds must exactly match each rarity sale price.'
  );
  assert.equal(progress.getOwnedPlayers().length, 5, 'New saves should start with five protected players.');

  // 900G must not partially execute or charge a ten-draw request.
  for (let i = 0; i < 9; i += 1) await progress.awardMatchGold('win');
  const beforeRejectedDraw = storedSave();
  assert.equal(progress.canDraw(10), false);
  assert.deepEqual(await progress.drawPlayers(10), []);
  assert.equal(progress.getGold(), 900, 'Insufficient funds must not be deducted.');
  assert.deepEqual(storedSave(), beforeRejectedDraw, 'A rejected ten-draw must not change the save.');

  await progress.awardMatchGold('win');
  assert.equal(progress.getGold(), 1000);
  const originalIds = new Set(progress.getOwnedPlayers().map((player) => player.id));
  const results = await progress.drawPlayers(10);
  assert.equal(results.length, 10, 'A ten-draw must return exactly ten player results.');

  const seen = new Set(originalIds);
  let newCount = 0;
  let duplicateCount = 0;
  for (const result of results) {
    assert.ok(result.player && result.player.id, 'Every draw result must resolve to a real player.');
    assert.ok(['common', 'rare', 'epic', 'legend'].includes(result.rarity), 'Every result must have a valid draw tier.');
    const expectedNew = !seen.has(result.player.id);
    assert.equal(result.isNew, expectedNew, 'New/duplicate status must account for earlier results in the same batch.');
    assert.equal(result.refund, expectedNew ? 0 : economy.getDuplicateRefund(result.rarity));
    if (expectedNew) { newCount += 1; seen.add(result.player.id); }
    else duplicateCount += 1;
  }

  assert.equal(progress.getGold(), results.reduce((sum, result) => sum + result.refund, 0),
    'The full batch price must be charged and only duplicate refunds returned.');
  assert.equal(progress.getOwnedPlayers().length, 5 + newCount);
  const savedAfterBatch = storedSave();
  assert.equal(savedAfterBatch.draws, 10, 'The draw counter must advance by ten.');
  assert.equal(savedAfterBatch.owned.length, 5 + newCount);
  assert.equal(progress.canDraw(10), false, 'The refunded balance must never fund an accidental partial ten-draw.');

  // Keep the original one-draw API compatible.
  await progress.awardMatchGold('win');
  const single = await progress.drawPlayer();
  assert.ok(single && single.player && single.rarity, 'The one-draw wrapper must still return one result.');
  assert.equal(storedSave().draws, 11, 'A one-draw after a ten-draw must increment the total by one.');

  assert.match(worker, /countRaw === undefined \? 1 : Number\(countRaw\)/);
  assert.match(worker, /count !== 1 && count !== 10/);
  assert.match(worker, /const cost = count === 10 \? DRAW_TEN_COST : DRAW_COST/);
  assert.match(worker, /getDuplicateRefund/, 'The account-server draw path must use the same rarity-specific duplicate refund.');
  assert.match(worker, /save\.draws \+= count/);
  assert.match(worker, /return \{ results, save \}/);
  assert.ok(progressSource.includes("apiRequest<{") && progressSource.includes("('/api/draw', { count })"), 'Logged-in ten-draw requests must send the count to the server.');
  assert.match(progressSource, /export async function drawPlayer\(\): Promise<DrawResult \| null>/);
  assert.match(main, /id="draw10-btn"/);
  assert.match(main, /drawTenButton\.addEventListener\('click', \(\) => \{ void doDraw\(10\); \}\)/);
  assert.match(main, /results\.length === 10/);

  console.log(
    'Ten-draw checks passed: insufficient-funds safety, exactly ten results, in-batch duplicate handling, ' +
    'rarity-based duplicate refunds, saved draw count, and backward-compatible single draws.'
  );
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
