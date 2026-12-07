const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function loadTypeScript(relativePath) {
  const filename = path.resolve(process.cwd(), relativePath);
  const source = fs.readFileSync(filename, 'utf8');
  const javascript = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      strict: true
    }
  }).outputText;
  const module = { exports: {} };
  new Function('module', 'exports', javascript)(module, module.exports);
  return module.exports;
}

const buzzer = loadTypeScript('src/buzzer-replay.ts');
const {
  advanceBuzzerReplay,
  resolveBuzzerReplayState,
  getBuzzerZoom,
  BUZZER_RESULT_SECONDS,
  BUZZER_RETURN_SECONDS,
  BUZZER_MAX_FLIGHT_SECONDS,
  BUZZER_ZOOM
} = buzzer;

const flight = { phase: 'flight', outcome: 'pending', elapsed: 0, impactTimer: 0 };
assert.equal(getBuzzerZoom(null), 1, 'Normal gameplay must use the default camera zoom');
assert.equal(getBuzzerZoom(flight), 1, 'The replay should start without a camera jump');
assert.ok(getBuzzerZoom({ ...flight, elapsed: 0.23 }) > 1, 'The camera must ease toward the ball during flight');
assert.equal(getBuzzerZoom({ ...flight, elapsed: 0.46 }), BUZZER_ZOOM, 'Flight should reach the full cinematic zoom');
assert.equal(getBuzzerZoom({ phase: 'result', outcome: 'made', elapsed: 0, impactTimer: 0.32 }), BUZZER_ZOOM);
assert.equal(getBuzzerZoom({ phase: 'return', outcome: 'made', elapsed: 0, impactTimer: 0 }), BUZZER_ZOOM);
assert.ok(getBuzzerZoom({ phase: 'return', outcome: 'made', elapsed: BUZZER_RETURN_SECONDS / 2, impactTimer: 0 }) > 1);
assert.equal(getBuzzerZoom({ phase: 'return', outcome: 'made', elapsed: BUZZER_RETURN_SECONDS, impactTimer: 0 }), 1);

const made = resolveBuzzerReplayState(flight, 'made');
assert.deepEqual(made, { phase: 'result', outcome: 'made', elapsed: 0, impactTimer: 0.32 });
assert.deepEqual(flight, { phase: 'flight', outcome: 'pending', elapsed: 0, impactTimer: 0 }, 'Replay transitions must not mutate the previous state');
assert.equal(resolveBuzzerReplayState(made, 'missed'), made, 'A result must never be resolved twice');

const resultTick = advanceBuzzerReplay(made, 0.1);
assert.equal(resultTick.phase, 'result');
assert.ok(Math.abs(resultTick.elapsed - 0.1) < 1e-9);
assert.ok(Math.abs(resultTick.impactTimer - 0.22) < 1e-9);
const returnTick = advanceBuzzerReplay(resultTick, BUZZER_RESULT_SECONDS - 0.1);
assert.deepEqual(returnTick, { phase: 'return', outcome: 'made', elapsed: 0, impactTimer: 0 });
const ended = advanceBuzzerReplay(returnTick, BUZZER_RETURN_SECONDS);
assert.equal(ended, null, 'The camera replay must eventually end and return control to normal gameplay');
assert.equal(advanceBuzzerReplay(null, 1), null);
assert.equal(advanceBuzzerReplay(made, 0), made, 'Zero delta must not change replay state');
assert.equal(advanceBuzzerReplay(made, Number.NaN), made, 'Invalid delta must not corrupt replay state');

const largeStep = advanceBuzzerReplay(made, BUZZER_RESULT_SECONDS + 0.2);
assert.equal(largeStep.phase, 'return', 'A long frame must not skip the return phase');
assert.ok(Math.abs(largeStep.elapsed - 0.2) < 1e-9, 'Long frames must carry their remaining time into the next phase');

const missed = resolveBuzzerReplayState(flight, 'missed');
assert.equal(missed.outcome, 'missed');
assert.equal(missed.phase, 'result');
assert.equal(advanceBuzzerReplay(missed, BUZZER_RESULT_SECONDS).phase, 'return');

// Orphaned flight state must recover automatically, rather than keeping the
// quarter-end transition blocked forever when a shot callback is lost.
const orphanedFlight = advanceBuzzerReplay(flight, BUZZER_MAX_FLIGHT_SECONDS + 0.01);
assert.equal(orphanedFlight.phase, 'result');
assert.equal(orphanedFlight.outcome, 'missed');
assert.equal(advanceBuzzerReplay(orphanedFlight, BUZZER_RESULT_SECONDS + BUZZER_RETURN_SECONDS), null);
assert.ok(advanceBuzzerReplay(missed, 0.32).impactTimer >= 0, 'Impact timer must stay non-negative');

const game = fs.readFileSync(path.resolve('src/game.ts'), 'utf8');
const renderer = fs.readFileSync(path.resolve('src/renderer.ts'), 'utf8');
assert.match(game, /advanceBuzzerReplay\(this\.buzzerReplay, dt\)/);
assert.match(game, /QUARTER_END_FAILSAFE_SECONDS = 5\.5/);
assert.match(game, /this\.quarterEndElapsed >= QUARTER_END_FAILSAFE_SECONDS/);
assert.match(game, /private forceFinishPendingQuarter\(\): void/);
assert.match(game, /resolveBuzzerReplayState\(this\.buzzerReplay, outcome\)/);
assert.match(game, /this\.buzzerReplay = \{ phase: 'flight'/);
assert.match(game, /this\.resolveBuzzerReplay\('made'\)/);
assert.match(game, /this\.resolveBuzzerReplay\('missed'\)/);
assert.match(game, /beginShot\(actor: Actor, manual: boolean\): void \{\s*if \(this\.pendingQuarterEnd\) return/);
assert.match(game, /private executeAIAction\([\s\S]*?\): void \{\s*if \(this\.pendingQuarterEnd\) return/);
assert.match(game, /if \(!this\.pendingQuarterEnd && input\.switchPressed/);
assert.match(game, /if \(!this\.pendingQuarterEnd\) \{\s*this\.autoSwitchDefender/);
assert.match(renderer, /getBuzzerZoom\(game\.buzzerReplay\)/);
assert.match(renderer, /drawBuzzerImpact\(ctx, game, camX\)/);
assert.match(renderer, /drawBuzzerBanner\(ctx, game\)/);
assert.match(renderer, /if \(!game\.buzzerReplay\) drawShotMeter\(ctx, game\)/);
assert.match(renderer, /if \(game\.state === 'playing' && !game\.buzzerReplay\) drawBottomBar\(ctx, game\)/);

console.log('Buzzer replay checks passed: made/missed transitions, single resolution, frame-time carryover, impact decay, camera zoom/return, and gameplay action locks.');
