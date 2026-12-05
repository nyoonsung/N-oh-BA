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
assert.match(main, /PVP_SOCKET_BUFFER_LIMIT = 24 \* 1024/, 'PVP sends should apply WebSocket backpressure');
assert.match(main, /socket\.bufferedAmount > PVP_SOCKET_BUFFER_LIMIT/, 'PVP should avoid growing the browser send queue');
assert.match(main, /PVP_FRAME_QUEUE_CAPACITY = 600/, 'incoming PVP frames should use a bounded queue');
assert.match(main, /pvpFrameQueue: Array<PvpFramePair \| undefined>/, 'incoming PVP frames should use a ring buffer');
assert.match(main, /pvpFrameQueue\[queueIndex\]/, 'PVP simulation should consume frames by ring-buffer index');
assert.match(main, /function queuePvpFrame\(/, 'incoming frames should be range-checked before queueing');

assert.match(worker, /message\.type === 'input-batch'/, 'room should accept batched inputs');
assert.match(worker, /rawFrames\.length > 4/, 'room should cap batch size');
assert.match(worker, /inputBatch: message\.protocol === 2/, 'room should negotiate protocol versions');
assert.match(worker, /type: 'frames', frames: readyFrames/, 'room should broadcast batched frames to upgraded clients');
assert.match(worker, /type: 'frame', \.\.\.ready/, 'room should preserve legacy frame delivery');
assert.match(worker, /typeof turbo !== 'boolean'/, 'server input validation should avoid allocating per-frame flag arrays');
assert.match(worker, /typeof switchPressed !== 'boolean'/, 'server should validate every control flag directly');

assert.match(renderer, /function getPvpCrowdLayer\(/, 'PVP crowd should use a pre-rendered layer');
assert.match(renderer, /drawCrowd\(ctx, game\.gameTime, Math\.min\(1, excitement\), camX, game\.networkMode, activeCourtTheme\)/, 'network rendering should keep the selected venue');
assert.match(game, /const particleLimit = this\.networkMode \? 120 : 320/, 'PVP particle count should be capped');
assert.match(game, /const drag = Math\.pow\(0\.91, dt \* 60\)/, 'particle drag should be computed once per tick');
assert.match(game, /this\.particles\.length = particleWrite/, 'particle expiry should compact in place');
assert.match(game, /this\.texts\.length = textWrite/, 'floating-text expiry should compact in place');
assert.match(game, /const ballCarrier = this\.actors\.find/, 'ball carrier should be found once per simulation tick');
assert.match(renderer, /playerOverlayLabelCache/, 'player name measurements should be cached for rendering');
assert.match(renderer, /label\.width/, 'rendering should reuse cached player label width');

console.log('PVP performance regression checks passed: two-frame input batching, compatible frame relay, 60 FPS render cap, cached crowd, and reduced PVP particles.');
