const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const moduleCache = new Map();
function loadTypeScript(relativePath) {
  const filename = path.resolve(process.cwd(), relativePath);
  if (moduleCache.has(filename)) return moduleCache.get(filename).exports;
  const source = fs.readFileSync(filename, 'utf8');
  const javascript = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, strict: true } }).outputText;
  const module = { exports: {} };
  moduleCache.set(filename, module);
  const localRequire = (request) => request.startsWith('.') ? loadTypeScript(path.relative(process.cwd(), path.resolve(path.dirname(filename), request + '.ts'))) : require(request);
  new Function('module', 'exports', 'require', javascript)(module, module.exports, localRequire);
  return module.exports;
}
const {
  BACKCOURT_SHOT_CHANCE_MULTIPLIER,
  BACKCOURT_THREE_POINT_CHANCE_CAP,
  SHOT_CHANCE_MULTIPLIER,
  COURT_CENTER_X,
  COURT_CENTER_Y,
  COURT_SCALE,
  HOOPS,
  WORLD_WIDTH,
  applyBackcourtShotPenalty,
  applyShotChanceBalance,
  isBackcourtShot,
  getShotDistanceMultiplier
} = require(process.argv[2]);
const leftHoopX = HOOPS.left.x;
const rightHoopX = HOOPS.right.x;
const midcourtX = WORLD_WIDTH / 2;

assert.equal(BACKCOURT_SHOT_CHANCE_MULTIPLIER, 0.00001, 'Backcourt heaves should retain only 0.001 percent of adjusted chance.');
assert.equal(SHOT_CHANCE_MULTIPLIER, 1.0, 'Normal-court user and AI shots must not receive the previous 10-percent reduction.');
assert.equal(BACKCOURT_THREE_POINT_CHANCE_CAP, 0.002, 'Backcourt threes must be capped at 0.2 percent.');

// Team attacks the right basket: its own half is left of midcourt.
assert.equal(isBackcourtShot(midcourtX * 0.25, rightHoopX), true);
assert.equal(isBackcourtShot(midcourtX * 1.5, rightHoopX), false);
assert.ok(Math.abs(applyBackcourtShotPenalty(0.8, midcourtX * 0.25, rightHoopX) - 0.000008) < 1e-15);
assert.ok(applyShotChanceBalance(0.8, midcourtX * 0.25, rightHoopX, 3) <= BACKCOURT_THREE_POINT_CHANCE_CAP,
  'A three from the shooter\'s own half must remain below the hard cap.');
assert.ok(applyShotChanceBalance(0.8, midcourtX * 0.25, rightHoopX, 3) < 0.001,
  'A backcourt three must have a virtually zero make chance.');
assert.ok(Math.abs(applyShotChanceBalance(0.8, midcourtX * 1.5, rightHoopX, 3) - 0.8) < 1e-12,
  'Open-frontcourt shots must keep their full adjusted base chance.');
assert.equal(applyBackcourtShotPenalty(0.8, midcourtX * 1.5, rightHoopX), 0.8);

// Team attacks the left basket: its own half is right of midcourt.
assert.equal(isBackcourtShot(midcourtX * 1.5, leftHoopX), true);
assert.equal(isBackcourtShot(midcourtX * 0.25, leftHoopX), false);
assert.ok(Math.abs(applyBackcourtShotPenalty(0.8, midcourtX * 1.5, leftHoopX) - 0.000008) < 1e-15);
assert.ok(applyShotChanceBalance(0.8, midcourtX * 1.5, leftHoopX, 3) <= BACKCOURT_THREE_POINT_CHANCE_CAP,
  'The opposite attacking direction must apply the same backcourt-three cap.');
assert.ok(Math.abs(applyShotChanceBalance(0.8, midcourtX * 0.25, leftHoopX, 3) - 0.8) < 1e-12);
assert.equal(applyBackcourtShotPenalty(0.8, midcourtX * 0.25, leftHoopX), 0.8);

// The halfway line itself is neutral regardless of attack direction.
assert.equal(isBackcourtShot(midcourtX, leftHoopX), false);
assert.equal(isBackcourtShot(midcourtX, rightHoopX), false);

assert.ok(getShotDistanceMultiplier(70) > getShotDistanceMultiplier(300));
assert.ok(getShotDistanceMultiplier(300) > getShotDistanceMultiplier(650));

const shooting = loadTypeScript('src/shooting.ts');
for (const shooter of [{ x: 0, y: COURT_CENTER_Y }, { x: WORLD_WIDTH, y: COURT_CENTER_Y }, { x: COURT_CENTER_X, y: 50 * COURT_SCALE }]) {
  for (const sign of [1, -1]) for (const lateral of [-0.4, 0, 0.4]) {
    const aim = shooting.getMissShotAim(shooter.x, shooter.y, COURT_CENTER_X, COURT_CENTER_Y, 21, sign, lateral);
    assert.ok(Math.hypot(aim.x - COURT_CENTER_X, aim.y - COURT_CENTER_Y) >= 21 - 1e-9,
      'A miss target must remain outside the requested minimum rim offset.');
  }
}
console.log('Backcourt shot tests passed: both court directions, strict backcourt-three cap, unchanged frontcourt base chance, and miss targets outside the scoring cylinder.');
