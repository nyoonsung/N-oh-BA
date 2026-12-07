'use strict';

const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');

const [gameModulePath, playersModulePath] = process.argv.slice(2);
if (!gameModulePath || !playersModulePath) {
  throw new Error('Usage: node pvp-runtime-benchmark.cjs <game.js> <players.js>');
}

const { GameEngine } = require(gameModulePath);
const { ALL_PLAYERS } = require(playersModulePath);
assert.ok(Array.isArray(ALL_PLAYERS) && ALL_PLAYERS.length >= 6, 'six PVP test players must be available');

const game = new GameEngine();
game.start(ALL_PLAYERS.slice(0, 3), ALL_PLAYERS.slice(3, 6), 0.7);
game.enableNetworkControls(0);
assert.equal(game.actors.length, 6, 'PVP runtime benchmark must simulate a full 3v3 roster');

const home = {
  moveX: 0, moveY: 0, turbo: false, passPressed: false,
  shootPressed: false, shootHeld: false, shootReleased: false, switchPressed: false
};
const away = { ...home };

function applyStressInputs(frame) {
  const phase = frame % 360;
  home.moveX = phase < 180 ? 0.72 : -0.72;
  home.moveY = Math.sin(frame * 0.035) * 0.45;
  home.turbo = phase % 90 < 24;
  home.passPressed = phase === 0 || phase === 210;
  home.shootPressed = phase === 70;
  home.shootHeld = phase >= 70 && phase < 82;
  home.shootReleased = phase === 82;
  home.switchPressed = phase === 180;

  away.moveX = phase < 180 ? -0.62 : 0.62;
  away.moveY = Math.cos(frame * 0.031) * 0.4;
  away.turbo = phase % 110 < 28;
  away.passPressed = phase === 35 || phase === 250;
  away.shootPressed = phase === 145;
  away.shootHeld = phase >= 145 && phase < 157;
  away.shootReleased = phase === 157;
  away.switchPressed = phase === 300;
}

const dt = 1 / 60;
let frame = 0;
for (; frame < 900; frame += 1) {
  applyStressInputs(frame);
  game.update(dt, home, away);
}

// Measure one full 100-second simulated PVP segment after the JIT warm-up.
if (global.gc) global.gc();
const heapBefore = process.memoryUsage().heapUsed;
const samples = new Array(6000);
const startedAt = performance.now();
for (let i = 0; i < samples.length; i += 1) {
  applyStressInputs(frame++);
  const before = performance.now();
  game.update(dt, home, away);
  samples[i] = performance.now() - before;
}
const elapsedMs = performance.now() - startedAt;
if (global.gc) global.gc();
const heapAfter = process.memoryUsage().heapUsed;

samples.sort((a, b) => a - b);
const percentile = (p) => samples[Math.min(samples.length - 1, Math.ceil(samples.length * p) - 1)];
const p50 = percentile(0.50);
const p95 = percentile(0.95);
const p99 = percentile(0.99);
const maximum = samples[samples.length - 1];

assert.equal(game.actors.length, 6, 'the actor roster must remain stable');
assert.ok(game.particles.length <= 120, 'PVP particle count must stay within its hard cap');
assert.ok(p95 < 1000 / 60, `PVP simulation p95 exceeded the 60 Hz CPU budget: ${p95.toFixed(3)} ms`);
assert.ok(p99 < 100, `PVP simulation p99 indicates a severe main-thread stall: ${p99.toFixed(3)} ms`);

console.log([
  'PVP runtime benchmark passed (3v3, 60 Hz fixed-step, 6000 measured updates).',
  `elapsed=${elapsedMs.toFixed(1)}ms`,
  `step p50=${p50.toFixed(3)}ms`,
  `p95=${p95.toFixed(3)}ms`,
  `p99=${p99.toFixed(3)}ms`,
  `max=${maximum.toFixed(3)}ms`,
  `heap delta after GC=${((heapAfter - heapBefore) / 1024 / 1024).toFixed(2)}MiB`
].join(' '));
