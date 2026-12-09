const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const moduleCache = new Map();

function loadTypeScript(relativePath) {
  const filename = path.resolve(process.cwd(), relativePath);
  if (moduleCache.has(filename)) return moduleCache.get(filename).exports;
  const source = fs.readFileSync(filename, 'utf8');
  const javascript = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      strict: true
    }
  }).outputText;
  const module = { exports: {} };
  moduleCache.set(filename, module);
  const localRequire = (request) => {
    if (!request.startsWith('.')) return require(request);
    const dependency = path.resolve(path.dirname(filename), request + '.ts');
    return loadTypeScript(path.relative(process.cwd(), dependency));
  };
  new Function('module', 'exports', 'require', javascript)(module, module.exports, localRequire);
  return module.exports;
}

const playersModule = loadTypeScript('src/players.ts');
const dunking = loadTypeScript('src/dunking.ts');
const sprites = loadTypeScript('src/pixel-sprite.ts');
const roster = [...playersModule.STARTER_PLAYERS, ...playersModule.PLAYERS];
const styles = ['one-hand', 'two-hand', 'tomahawk', 'windmill', 'cradle', 'reverse', 'double-clutch'];
const views = ['side', 'front', 'back'];

assert.equal(roster.length, 601, 'Expected all 596 roster players and five starters');
assert.equal(dunking.DUNK_SPRITE_FRAMES, 12, 'Dunk finish should use twelve animation frames');
assert.equal(sprites.POSE_FRAMES.dunk, dunking.DUNK_SPRITE_FRAMES, 'Sprite and dunk timing frame counts must agree');

for (const rating of [4.99, 5, 6, 6.99]) {
  assert.equal(dunking.chooseDunkStyle(rating, () => 0), null, 'Ratings below 7 must keep the standard dunk');
}
for (const rating of [7, 7.01, 7.5, 8, 9, 10]) {
  for (const randomValue of [0, 0.01, 0.25, 0.5, 0.75, 0.99, 1]) {
    assert.ok(dunking.chooseDunkStyle(rating, () => randomValue), 'Every dunk with a raw rating of 7 or higher must select a signature animation');
  }
}

const selectable = new Set();
for (let i = 0; i < 10000; i += 1) {
  selectable.add(dunking.chooseDunkStyle(7, () => (i + 0.5) / 10000));
}
assert.deepEqual([...selectable].sort(), [...styles].sort(), 'All seven dunk styles must be selectable');

for (const rating of [7, 7.5, 8, 9, 10]) {
  for (const style of styles) {
    const next = dunking.chooseDunkStyle(rating, () => 0.5, style);
    assert.ok(next && next !== style, 'Consecutive dunks should not repeat the previous style');
  }
}

assert.equal(dunking.getDunkAnimationFrame(0, 0.5), 0, 'Dunk animation should start on frame zero');
assert.equal(dunking.getDunkAnimationFrame(0.5, 0.5), 11, 'Dunk animation should end on frame eleven');
assert.equal(dunking.getDunkAnimationFrame(-1, 0.5), 0, 'Dunk frames must clamp before the start');
assert.equal(dunking.getDunkAnimationFrame(2, 0.5), 11, 'Dunk frames must clamp after the end');
let previousFrame = -1;
for (let sample = 0; sample <= 100; sample += 1) {
  const frame = dunking.getDunkAnimationFrame(sample / 100 * 0.5, 0.5);
  assert.ok(frame >= previousFrame, 'Dunk animation frames must never move backwards');
  previousFrame = frame;
}

const eligible = roster.filter((player) => player.stats.dunk >= 7);
assert.ok(eligible.length > 0, 'The current roster should contain eligible dunkers');

let coordinateCount = 0;
for (const player of eligible) {
  for (const style of styles) {
    for (const view of views) {
      for (let frame = 0; frame < dunking.DUNK_SPRITE_FRAMES; frame += 1) {
        const hand = sprites.getDunkBallHandOffset(player, view, frame, style);
        assert.ok(Number.isFinite(hand.x) && Number.isFinite(hand.y), player.name + ': ' + style + ' hand coordinate must be finite');
        assert.ok(Math.abs(hand.x) < 32, player.name + ': ' + style + ' hand x-coordinate is outside the sprite body');
        assert.ok(hand.y > 0 && hand.y < 100, player.name + ': ' + style + ' hand y-coordinate is outside the sprite height');
        coordinateCount += 1;
      }
    }
  }
}

const showcase = eligible[0];
const trajectories = styles.map((style) => views.flatMap((view) =>
  Array.from({ length: dunking.DUNK_SPRITE_FRAMES }, (_, frame) => {
    const hand = sprites.getDunkBallHandOffset(showcase, view, frame, style);
    return hand.x.toFixed(2) + ',' + hand.y.toFixed(2);
  })
).join('|'));
assert.ok(new Set(trajectories).size === 7, 'All seven dunk styles should produce visibly distinct hand paths');

// Deterministic weighted samples verify that higher dunk tiers actually unlock
// more frequent advanced finishes without relying on nondeterministic Math.random.
const sampleStyleRates = (rating) => {
  const counts = Object.fromEntries(styles.map((style) => [style, 0]));
  const samples = 20000;
  for (let i = 0; i < samples; i += 1) {
    const style = dunking.chooseDunkStyle(rating, () => (i + 0.5) / samples);
    counts[style] += 1;
  }
  return Object.fromEntries(Object.entries(counts).map(([style, count]) => [style, count / samples]));
};
const skilledRates = sampleStyleRates(8.0);
const eliteRates = sampleStyleRates(9.0);
const legendRates = sampleStyleRates(9.8);
assert.ok(skilledRates.windmill < eliteRates.windmill && eliteRates.windmill < legendRates.windmill,
  'Windmill frequency must rise from skilled to elite to legend');
assert.ok(skilledRates['double-clutch'] < eliteRates['double-clutch'] && eliteRates['double-clutch'] < legendRates['double-clutch'],
  'Double-clutch frequency must rise from skilled to elite to legend');

const gameSource = fs.readFileSync(path.join(process.cwd(), 'src/game.ts'), 'utf8');
const physicsSource = fs.readFileSync(path.join(process.cwd(), 'src/physics.ts'), 'utf8');
const rendererSource = fs.readFileSync(path.join(process.cwd(), 'src/renderer.ts'), 'utf8');
const spriteSource = fs.readFileSync(path.join(process.cwd(), 'src/pixel-sprite.ts'), 'utf8');
assert.match(gameSource, /kind === 'dunk' && actor\.profile\.stats\.dunk >= 7[\s\S]*?chooseDunkStyle\(actor\.profile\.stats\.dunk, gameRandom, actor\.lastDunkStyle\)/,
  'Every dunk by a player with a raw dunk rating of 7 or higher must select a signature animation; temporary boosts cannot substitute for the threshold');
assert.match(gameSource, /actor\.lastDunkStyle = plan\.dunkStyle/,
  'The previous style should be retained to avoid consecutive repeats');
assert.match(gameSource, /manual \? 38 \+ dunkRating \* 6\.5 : 50 \+ Math\.max\(0, dunkRating - 8\) \* 4/,
  'Automatic AI finishers must use a much narrower dunk window than manually controlled players.');
assert.match(gameSource, /dunkRating >= 8 && actor\.stamina >= 35 && nearestFoe >= 58/,
  'AI dunks must require elite finishing, sufficient stamina and real separation from defenders.');
assert.match(gameSource, /0\.92 \+ dunkRating \* 0\.006[\s\S]*?0\.78,[\s\S]*?0\.985/,
  'Dunks should have a more forgiving base success rate without guaranteeing contested finishes.');
assert.match(physicsSource, /getDunkBallHandOffset\(owner\.profile, owner\.view, frame, owner\.shot\.dunkStyle\)/,
  'The ball must follow the chosen dunk hand path');
assert.match(rendererSource, /getDunkAnimationFrame\(actor\.shot\.elapsed, actor\.shot\.releaseAt\)/,
  'Dunk sprite frames must be synchronized with the flight');
assert.match(spriteSource, /pose === 'dunk' \? \(dunkStyle \?\? 'classic'\)/,
  'Each dunk style must be isolated in the sprite cache');

console.log('Dunk animation checks passed: strict raw-rating-7 threshold, all seven styles selectable, no immediate repeats, 12-frame timing, and ' + coordinateCount + ' valid hand positions across eligible players.');
