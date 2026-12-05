'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const main = fs.readFileSync('src/main.ts', 'utf8');
const worker = fs.readFileSync('worker/index.ts', 'utf8');
const renderer = fs.readFileSync('src/renderer.ts', 'utf8');
const game = fs.readFileSync('src/game.ts', 'utf8');

assert.match(main, /PVP_INPUT_BATCH_SIZE = 2/, 'PVP input should be sent in two-frame batches');
assert.match(main, /protocol: 2/, 'new clients should negotiate batched frames');
assert.match(main, /type: 'input-batch', frames/, 'client should send batched inputs');
assert.match(main, /message\.type === 'frames'/, 'client should accept batched authoritative frames');
assert.match(main, /PVP_RENDER_INTERVAL = 1000 \/ 60/, 'PVP rendering should be capped at 60 FPS');
assert.match(main, /pvpOutgoingBatch = \[\]/, 'outgoing input buffer should reset between matches');

assert.match(worker, /message\.type === 'input-batch'/, 'room should accept batched inputs');
assert.match(worker, /rawFrames\.length > 4/, 'room should cap batch size');
assert.match(worker, /inputBatch: message\.protocol === 2/, 'room should negotiate protocol versions');
assert.match(worker, /type: 'frames', frames: readyFrames/, 'room should broadcast batched frames to upgraded clients');
assert.match(worker, /type: 'frame', \.\.\.ready/, 'room should preserve legacy frame delivery');

assert.match(renderer, /function getPvpCrowdLayer\(/, 'PVP crowd should use a pre-rendered layer');
assert.match(renderer, /drawCrowd\(ctx, game\.gameTime, Math\.min\(1, excitement\), camX, game\.networkMode, activeCourtTheme\)/, 'network rendering should keep the selected venue');
assert.match(game, /const particleLimit = this\.networkMode \? 120 : 320/, 'PVP particle count should be capped');

console.log('PVP performance regression checks passed: two-frame input batching, compatible frame relay, 60 FPS render cap, cached crowd, and reduced PVP particles.');
