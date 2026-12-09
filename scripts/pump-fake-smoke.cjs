const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function loadTypeScript(relativePath) {
  const filename = path.resolve(process.cwd(), relativePath);
  const source = fs.readFileSync(filename, 'utf8');
  const javascript = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, strict: true }
  }).outputText;
  const module = { exports: {} };
  const localRequire = (request) => {
    if (!request.startsWith('.')) return require(request);
    const dependency = path.resolve(path.dirname(filename), request + '.ts');
    return loadTypeScript(path.relative(process.cwd(), dependency));
  };
  new Function('module', 'exports', 'require', javascript)(module, module.exports, localRequire);
  return module.exports;
}

const pumpFake = loadTypeScript('src/pump-fake.ts');
const rating1 = pumpFake.getPumpFakeSuccessChance(1, 5);
const rating5 = pumpFake.getPumpFakeSuccessChance(5, 5);
const rating7 = pumpFake.getPumpFakeSuccessChance(7, 5);
const rating9 = pumpFake.getPumpFakeSuccessChance(9, 5);
const rating10 = pumpFake.getPumpFakeSuccessChance(10, 5);
const rating10AgainstEliteDefense = pumpFake.getPumpFakeSuccessChance(10, 10);

assert.ok(rating1 >= 0.025 && rating1 < 0.08, 'Rating 1 must rarely fool a defender.');
assert.ok(rating5 > rating1 + 0.20, 'Rating 5 must be meaningfully better than rating 1.');
assert.ok(rating7 > rating5 + 0.15, 'Rating 7 must have a clear deception advantage over rating 5.');
assert.ok(rating9 > rating7 + 0.15, 'Rating 9 must have a clear deception advantage over rating 7.');
assert.ok(rating10 >= 0.95, 'Rating 10 must be exceptionally effective against an average defender.');
assert.ok(rating10AgainstEliteDefense >= 0.89 && rating10AgainstEliteDefense < 1,
  'An elite shooter must still have a high, but not guaranteed, success chance against elite defense.');
assert.ok(rating10 > rating1 + 0.85, 'The skill gap must remain very large.');
assert.ok(rating10AgainstEliteDefense < rating10, 'Elite defensive awareness must slightly reduce deception success.');
assert.ok(pumpFake.PUMP_FAKE_TAP_THRESHOLD_SECONDS >= 0.12 && pumpFake.PUMP_FAKE_TAP_THRESHOLD_SECONDS <= 0.18,
  'Short taps must be distinguished from a deliberate held shot.');
assert.ok(pumpFake.PUMP_FAKE_ANIMATION_SECONDS > 0.2 && pumpFake.PUMP_FAKE_ANIMATION_SECONDS < 0.5,
  'The fake animation must be brief.');
assert.ok(pumpFake.PUMP_FAKE_STEP_LENGTH > 0, 'Each gathered step must have a positive distance.');

const game = fs.readFileSync(path.resolve('src/game.ts'), 'utf8');
const physics = fs.readFileSync(path.resolve('src/physics.ts'), 'utf8');
const ai = fs.readFileSync(path.resolve('src/ai.ts'), 'utf8');
const renderer = fs.readFileSync(path.resolve('src/renderer.ts'), 'utf8');
const main = fs.readFileSync(path.resolve('src/main.ts'), 'utf8');

assert.match(game, /actor\.shootInputPending = true/, 'A shot press must first enter the short/long press decision state.');
assert.match(game, /actor\.shootInputElapsed >= PUMP_FAKE_TAP_THRESHOLD_SECONDS/, 'A held press must transition to a real shot.');
assert.match(game, /if \(wasShortTap\) this\.beginPumpFake\(actor\)/, 'A short press must start a pump fake.');
assert.match(game, /actor\.pumpFakeStepsRemaining = 2/, 'A pump fake must grant exactly two steps.');
assert.match(game, /actor\.pumpFakeStepDistanceRemaining = PUMP_FAKE_STEP_LENGTH \* 2/, 'The two-step distance budget must be initialized.');
assert.match(physics, /const allowedDistance = Math\.min\(movedDistance, actor\.pumpFakeStepDistanceRemaining\)/, 'Shared physics must enforce the two-step cap in both authoritative and predicted movement.');
assert.match(game, /carrier\.pumpFakeStealShield > 0/, 'A successful fake must be able to spoil a steal attempt.');
assert.match(game, /shooter\.pumpFakeBlockShield > 0/, 'A successful fake must be able to spoil a gather block.');
assert.match(game, /flightShooter\.pumpFakeBlockShield > 0/, 'The block shield must also protect the early ball-flight window.');
assert.match(ai, /mark\.pumpFakeTimer > 0 && mark\.pumpFakeSucceeded/, 'AI defenders must react to a successful fake rather than blindly raising block odds.');
assert.match(physics, /actor\.hasBall && !actor.dribbleGathered/, 'A gathered ball must not resume dribbling.');
assert.match(physics, /owner\.dribbleGathered/, 'Held-ball physics must support the gathered ball state.');
assert.match(renderer, /actor\.dribbleGathered && actor\.pumpFakeTimer > 0/, 'The renderer must show the pump-fake pose.');
assert.match(main, /짧게: 페이크 · 길게: 슛/, 'Touch controls must explain the new short/long press behavior.');
assert.match(main, /짧게: 슛페이크 · 길게 눌렀다 떼기: 슛/, 'Keyboard controls must explain the new short/long press behavior.');

console.log('Pump fake input, two-step limit, skill scaling and defensive counters passed.');
