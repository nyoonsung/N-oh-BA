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
assert.match(game, /if \(ball\.mode === 'inbound' \|\| this\.inboundProtectionTimer > 0\) return;/);
assert.match(game, /events\.caught && previousMode === 'pass' && this\.inboundProtectionTimer > 0/);
assert.match(game, /QUARTER_END_FAILSAFE_SECONDS = 5\.5/);
assert.match(game, /BALL_STALLED_STATE_SECONDS = 8/);
assert.match(game, /private recoverStalledBallState\(dt: number\): void/);
assert.match(game, /this\.recoverStalledBallState\(dt\)/);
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

const compiledDir = process.argv[2];
if (compiledDir) {
  const outputDir = path.resolve(compiledDir);
  const { GameEngine } = require(path.join(outputDir, 'game.js'));
  const { STARTER_PLAYERS } = require(path.join(outputDir, 'players.js'));
  const { releaseOwner } = require(path.join(outputDir, 'physics.js'));

  function makeStuckBuzzerGame(quarter) {
    const engine = new GameEngine();
    const roster = STARTER_PLAYERS.slice(0, 3);
    engine.start(roster, roster);
    engine.quarter = quarter;
    engine.score = [14, 10];
    engine.pendingQuarterEnd = true;
    engine.quarterEndElapsed = 1;
    engine.buzzerReplay = {
      phase: 'return', outcome: 'made', elapsed: BUZZER_RETURN_SECONDS, impactTimer: 0
    };
    engine.deadTimer = 0;
    engine.deadNext = null;
    // Simulate the exact bad end state: replay has completed, but the ball is
    // still marked as a live shot and would previously block finishQuarter().
    engine.ball.mode = 'shot';
    engine.ball.x = 600;
    engine.ball.y = 300;
    engine.ball.z = 400;
    engine.ball.vx = 0;
    engine.ball.vy = 0;
    engine.ball.vz = 0;
    return engine;
  }

  const finalGame = makeStuckBuzzerGame(2);
  finalGame.update(1 / 60);
  assert.equal(finalGame.state, 'result', 'A final-quarter buzzer shot must always reach the result state.');
  assert.deepEqual(finalGame.result.score, [14, 10], 'Buzzer cleanup must preserve the final score.');
  assert.equal(finalGame.pendingQuarterEnd, false);
  assert.equal(finalGame.ball.mode, 'dead', 'Orphaned live-shot state must be cleared.');

  const firstQuarterGame = makeStuckBuzzerGame(1);
  firstQuarterGame.update(1 / 60);
  assert.equal(firstQuarterGame.quarterBreak, true, 'A Q1 buzzer shot must reach the intermission state.');
  assert.equal(firstQuarterGame.state, 'playing');
  assert.equal(firstQuarterGame.pendingQuarterEnd, false);

  const watchdogGame = makeStuckBuzzerGame(2);
  watchdogGame.quarterEndElapsed = 5.49;
  watchdogGame.buzzerReplay = {
    phase: 'flight', outcome: 'pending', elapsed: 0, impactTimer: 0
  };
  watchdogGame.update(1 / 60);
  assert.equal(watchdogGame.state, 'result', 'The failsafe must release a buzzer replay that never resolves.');
  assert.equal(watchdogGame.pendingQuarterEnd, false);

  // Impossible possession states must self-heal instead of leaving the clock running
  // with nobody able to control or restart the ball.
  function makeOrphanedBall(mode) {
    const engine = new GameEngine();
    const roster = STARTER_PLAYERS.slice(0, 3);
    engine.start(roster, roster);
    releaseOwner(engine.ball, engine.actors);
    for (const actor of engine.actors) actor.hasBall = false;
    engine.ball.mode = mode;
    engine.deadTimer = 0;
    engine.deadNext = null;
    engine.inboundTimer = 0;
    engine.inboundPlan = null;
    return engine;
  }
  for (const mode of ['held', 'inbound', 'dead']) {
    const orphaned = makeOrphanedBall(mode);
    orphaned.update(1 / 60);
    assert.ok(orphaned.ball.ownerId, mode + ' orphan must be assigned to a valid inbounder.');
    assert.equal(orphaned.ball.mode, 'inbound', mode + ' orphan must recover into an inbound restart.');
    assert.ok(orphaned.actors.some((actor) => actor.id === orphaned.ball.ownerId && actor.hasBall),
      mode + ' restart owner must have possession.');
    for (let frame = 0; frame < 180; frame += 1) orphaned.update(1 / 60);
    assert.notEqual(orphaned.ball.mode, 'inbound', mode + ' recovery must complete the inbound instead of looping forever.');
  }

  const invalidDeltaGame = new GameEngine();
  invalidDeltaGame.start(STARTER_PLAYERS.slice(0, 3), STARTER_PLAYERS.slice(0, 3));
  const timeBeforeInvalidDelta = invalidDeltaGame.gameTime;
  invalidDeltaGame.update(Number.NaN);
  invalidDeltaGame.update(Number.POSITIVE_INFINITY);
  invalidDeltaGame.update(-1 / 60);
  assert.equal(invalidDeltaGame.gameTime, timeBeforeInvalidDelta,
    'Invalid or negative frame deltas must never poison the simulation clock.');
  assert.ok(Number.isFinite(invalidDeltaGame.gameTime));

  // A corrupted ball position must be repaired before it reaches physics/collision code.
  const nonFiniteBallGame = new GameEngine();
  nonFiniteBallGame.start(STARTER_PLAYERS.slice(0, 3), STARTER_PLAYERS.slice(0, 3));
  nonFiniteBallGame.ball.mode = 'loose';
  nonFiniteBallGame.ball.x = Number.NaN;
  nonFiniteBallGame.update(1 / 60);
  assert.equal(nonFiniteBallGame.ball.mode, 'inbound',
    'Non-finite ball physics must recover into a controlled inbound restart.');
  assert.ok(Number.isFinite(nonFiniteBallGame.ball.x) && Number.isFinite(nonFiniteBallGame.ball.y),
    'Ball recovery must restore finite coordinates.');

  // A valid but permanently stranded loose ball must not hold play forever.
  const stalledBallGame = new GameEngine();
  stalledBallGame.start(STARTER_PLAYERS.slice(0, 3), STARTER_PLAYERS.slice(0, 3));
  releaseOwner(stalledBallGame.ball, stalledBallGame.actors);
  stalledBallGame.ball.mode = 'loose';
  stalledBallGame.watchedBallMode = 'loose';
  stalledBallGame.watchedBallElapsed = 8.01;
  stalledBallGame.update(1 / 60);
  assert.equal(stalledBallGame.ball.mode, 'inbound',
    'A transient ball state beyond the watchdog limit must restart possession.');

  // Training uses a return pass rather than a 3v3 inbound; corrupted coordinates
  // must still recover without erasing the player's accumulated drill statistics.
  const stalledTraining = new GameEngine();
  stalledTraining.startTraining('shoot', STARTER_PLAYERS[0]);
  stalledTraining.ball.mode = 'loose';
  stalledTraining.ball.x = Number.NaN;
  for (let frame = 0; frame < 4; frame += 1) stalledTraining.update(1 / 60);
  assert.equal(stalledTraining.ball.mode, 'pass',
    'A corrupted shooting-drill ball must enter the safe return pass state.');
  assert.ok(Number.isFinite(stalledTraining.ball.x) && Number.isFinite(stalledTraining.ball.y) &&
    Number.isFinite(stalledTraining.ball.z), 'Training recovery must rebuild a finite return trajectory.');
  for (let frame = 0; frame < 8; frame += 1) stalledTraining.update(1 / 60);
  const trainee = stalledTraining.actors.find((actor) => actor.team === 0);
  assert.equal(stalledTraining.ball.mode, 'held',
    'The recovered return pass must be caught so the player can continue the drill.');
  assert.equal(stalledTraining.ball.ownerId, trainee.id,
    'The trainee must regain possession after the recovery pass.');

  // After an out-of-bounds call, defenders must not steal the ball from the
  // inbounder, even after the minimum inbound timer expires while the receiver
  // is still getting open. Human and AI actions share this protected path.
  const inboundGame = new GameEngine();
  const roster = STARTER_PLAYERS.slice(0, 3);
  inboundGame.start(roster, roster);
  const inboundBall = inboundGame.ball;
  const inbounder = inboundGame.actors.find((actor) => actor.hasBall);
  const defender = inboundGame.actors.find((actor) => actor.team !== inbounder.team);
  assert.ok(inboundBall && inbounder && defender, 'A match must start with a valid inbounder and defender.');
  defender.x = inbounder.x + 2;
  defender.y = inbounder.y;
  defender.cooldown = 0;
  inboundGame.inboundTimer = 0; // exercise the extended inbound-wait window
  const ownerBefore = inboundBall.ownerId;
  const stealsBefore = defender.box.steals;
  const inboundInput = {
    moveX: 0, moveY: 0, turbo: false, passPressed: true,
    shootPressed: false, shootHeld: false, shootReleased: false, switchPressed: false
  };
  inboundGame.applyHumanInput(defender, inboundInput, inboundBall);
  inboundGame.executeAIAction(defender, 'steal');
  inboundGame.handlePassOrSteal(defender);
  assert.equal(inboundBall.mode, 'inbound', 'The ball must remain in inbound mode while protected.');
  assert.equal(inboundBall.ownerId, ownerBefore, 'The inbounder must keep possession until the pass is thrown.');
  assert.equal(defender.box.steals, stealsBefore, 'Neither human nor AI reach-ins may steal the inbound ball.');
  assert.equal(defender.cooldown, 0, 'A blocked inbound steal must not consume the defender action.');

  // The restart pass also gets a brief grace window: opponents cannot pick
  // it off immediately, and the receiver cannot be stripped on the first touch.
  inboundGame.throwInbound(inbounder);
  assert.equal(inboundBall.mode, 'pass');
  assert.equal(inboundGame.inboundProtectionTimer, 0.65);
  const inboundReceiver = inboundGame.actors.find((actor) => actor.id === inboundBall.targetId);
  assert.ok(inboundReceiver, 'The inbound pass must have a valid teammate target.');
  inboundGame.handleCatch(inboundReceiver, 'pass');
  defender.x = inboundReceiver.x + 2;
  defender.y = inboundReceiver.y;
  defender.cooldown = 0;
  inboundGame.handlePassOrSteal(defender);
  assert.equal(defender.cooldown, 0, 'The first receiver touch must be protected from an immediate reach-in.');

  // Ordinary live-ball steals must remain available once the grace window ends.
  inboundGame.inboundProtectionTimer = 0;
  inboundGame.handlePassOrSteal(defender);
  assert.ok(defender.cooldown > 0, 'Steals must remain available against a live ball carrier after the grace window.');
}

console.log('Game recovery checks passed: buzzer watchdog, orphaned possession, stalled/non-finite ball recovery in matches and training, invalid-delta guards, protected inbound and live-ball steal availability.');
