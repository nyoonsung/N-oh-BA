const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const sourcePath = path.resolve('src/frame-loop.ts');
const source = fs.readFileSync(sourcePath, 'utf8');
const javascript = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, strict: true }
}).outputText;
const testModule = { exports: {} };
new Function('module', 'exports', javascript)(testModule, testModule.exports);
const { createFrameLoop } = testModule.exports;

function makeScheduler() {
  let nextHandle = 1;
  const pending = new Map();
  const cancelled = [];
  return {
    pending,
    cancelled,
    request(callback) {
      const handle = nextHandle++;
      pending.set(handle, callback);
      return handle;
    },
    cancel(handle) {
      cancelled.push(handle);
      pending.delete(handle);
    },
    take(handle) {
      const callback = pending.get(handle);
      assert.ok(callback, 'Expected a scheduled animation callback for handle ' + handle);
      pending.delete(handle);
      return callback;
    }
  };
}

const scheduler = makeScheduler();
let ticks = 0;
const loop = createFrameLoop(() => { ticks += 1; }, scheduler);
assert.equal(loop.running, false);
loop.start();
loop.start();
assert.equal(loop.running, true);
assert.equal(scheduler.pending.size, 1, 'Repeated starts must never create a second RAF chain.');

const firstHandle = [...scheduler.pending.keys()][0];
scheduler.take(firstHandle)(16);
assert.equal(ticks, 1, 'A live callback must execute exactly once.');
assert.equal(scheduler.pending.size, 1, 'A live callback must schedule only one successor.');
const staleHandle = [...scheduler.pending.keys()][0];
const staleCallback = scheduler.take(staleHandle);
loop.stop();
assert.equal(loop.running, false);
assert.equal(scheduler.pending.size, 0, 'Stopping must cancel the already-queued successor.');
assert.deepEqual(scheduler.cancelled, [staleHandle]);

// Simulate a browser delivering a callback even after cancellation, after a
// resume has already created a new generation. The stale callback must not
// tick, enqueue another frame, or overwrite the new request handle.
loop.start();
const resumedHandle = [...scheduler.pending.keys()][0];
staleCallback(32);
assert.equal(ticks, 1, 'A callback from an older generation must be ignored.');
assert.deepEqual([...scheduler.pending.keys()], [resumedHandle], 'A stale callback must not multiply the resumed RAF chain.');
scheduler.take(resumedHandle)(48);
assert.equal(ticks, 2);
assert.equal(scheduler.pending.size, 1);

// A callback is allowed to stop and immediately restart the loop (the same
// ordering that occurs when a quarter break or pause is exited).
const reentrantScheduler = makeScheduler();
let reentrantTicks = 0;
let reentrantLoop;
reentrantLoop = createFrameLoop(() => {
  reentrantTicks += 1;
  if (reentrantTicks === 1) {
    reentrantLoop.stop();
    reentrantLoop.start();
  }
}, reentrantScheduler);
reentrantLoop.start();
const beforeRestart = [...reentrantScheduler.pending.keys()][0];
const oldCallback = reentrantScheduler.take(beforeRestart);
oldCallback(64);
assert.equal(reentrantTicks, 1);
assert.equal(reentrantScheduler.pending.size, 1, 'Stop/start inside a frame must leave exactly one new request.');
const afterRestart = [...reentrantScheduler.pending.keys()][0];
oldCallback(80);
assert.equal(reentrantTicks, 1, 'The old callback must remain invalid after an in-frame restart.');
assert.deepEqual([...reentrantScheduler.pending.keys()], [afterRestart]);
reentrantScheduler.take(afterRestart)(96);
assert.equal(reentrantTicks, 2);
assert.equal(reentrantScheduler.pending.size, 1);
reentrantLoop.stop();
assert.equal(reentrantScheduler.pending.size, 0);

const main = fs.readFileSync(path.resolve('src/main.ts'), 'utf8');
assert.match(main, /createFrameLoop\(frame, \{/);
assert.match(main, /frameLoop\.start\(\)/);
assert.match(main, /frameLoop\.stop\(\)/);
assert.doesNotMatch(main, /requestAnimationFrame\(frame\)/);

console.log('Game-loop checks passed: single RAF ownership, cancellation, stale-generation rejection, reentrant restart and main-loop integration.');


const gameSource = fs.readFileSync(path.resolve('src/game.ts'), 'utf8');
assert.match(gameSource,
  /this\.shotClock = Math\.max\(0, this\.shotClock - dt\);[\s\S]{0,260}this\.shotClock <= 0 && ball\.mode !== 'shot' && !this\.anyShotInProgress\(\)/,
  'The 24-second clock must continue during shot flight but must not call a turnover until the airborne shot finishes.');
