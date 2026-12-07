'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const main = fs.readFileSync('src/main.ts', 'utf8');
const worker = fs.readFileSync('worker/index.ts', 'utf8');
const renderer = fs.readFileSync('src/renderer.ts', 'utf8');
const game = fs.readFileSync('src/game.ts', 'utf8');
const ai = fs.readFileSync('src/ai.ts', 'utf8');
const physics = fs.readFileSync('src/physics.ts', 'utf8');
const random = fs.readFileSync('src/random.ts', 'utf8');

assert.match(main, /PVP_INPUT_BATCH_SIZE = 2/, 'PVP should combine two ordinary fixed-step inputs to reduce WebSocket packet churn.');
assert.match(main, /function flushPvpInputBatch\(flushImmediately = false\)/, 'PVP action edges should be able to bypass ordinary input batching.');
assert.match(main, /rawInput\.passPressed \|\| rawInput\.shootPressed \|\|\s*rawInput\.shootReleased \|\| rawInput\.switchPressed/, 'PVP pass, shot and switch inputs should flush immediately.');
assert.match(main, /flushPvpInputBatch\(flushImmediately\)/, 'PVP should invoke the urgent flush when an action edge is present.');
assert.match(main, /protocol: 2/, 'new clients should negotiate batched frames');
assert.match(main, /type: 'input-batch', frames/, 'client should send batched inputs');
assert.match(main, /message\.type === 'frames'/, 'client should accept batched authoritative frames');
assert.match(main, /PVP_RENDER_INTERVAL = 1000 \/ 60/, 'PVP rendering should be capped at 60 FPS');
assert.match(main, /GAME_RENDER_INTERVAL = 1000 \/ 60/, 'all other game modes should render at no more than 60 FPS');
assert.match(main, /timestamp - lastGameRenderTimestamp < GAME_RENDER_INTERVAL/, 'non-PVP render work should be skipped between display frames');
assert.ok(main.indexOf('while (accumulator >= FIXED_DT)') < main.indexOf('timestamp - lastGameRenderTimestamp < GAME_RENDER_INTERVAL'), 'fixed-step simulation should continue before the render cap check');
assert.match(main, /pvpOutgoingBatch = \[\]/, 'outgoing input buffer should reset between matches');
assert.match(main, /PVP_SOCKET_BUFFER_LIMIT = 8 \* 1024/, 'PVP sends should apply a tighter WebSocket backpressure limit');
assert.match(main, /socket\.bufferedAmount > PVP_SOCKET_BUFFER_LIMIT/, 'PVP should avoid growing the browser send queue');
assert.match(main, /PVP_MIN_BUFFERED_FRAMES = 1/, 'PVP should begin with a single-frame cushion to limit baseline input delay.');
assert.match(main, /PVP_MAX_BUFFERED_FRAMES = 5/, 'PVP jitter buffering should remain strictly bounded.');
assert.match(main, /hasPvpBufferedFrames\(pvpTargetBufferFrames \+ 1\)/, 'PVP simulation should keep the adaptive input buffer ahead');
assert.match(main, /sentAt: performance\.now\(\)/, 'PVP inputs should carry a local monotonic send timestamp');
assert.match(main, /observePvpRoundTrip\(/, 'PVP should adapt its buffer from measured round-trip delay variation');
assert.match(main, /PVP_FRAME_QUEUE_CAPACITY = 600/, 'incoming PVP frames should use a bounded queue');
assert.match(main, /pvpFrameQueue: Array<PvpFramePair \| undefined>/, 'incoming PVP frames should use a ring buffer');
assert.match(main, /pvpFrameQueue\[queueIndex\]/, 'PVP simulation should consume frames by ring-buffer index');
assert.match(main, /function queuePvpFrame\(/, 'incoming frames should be range-checked before queueing');
assert.match(main, /PVP_MAX_PENDING_INPUT_FRAMES = 180/, 'outgoing pending inputs should have a hard upper bound');
assert.match(main, /pvpOutgoingBatch\.length < PVP_MAX_PENDING_INPUT_FRAMES/, 'PVP should stop accumulating input snapshots at its queue limit');
assert.match(main, /PVP_MAX_SIMULATION_STEPS_PER_FRAME = 4/, 'PVP catch-up work should be limited to four steps per display frame');
assert.match(main, /Math\.min\(pvpSimulationAccumulator \+ elapsed, FIXED_DT \* PVP_MAX_SIMULATION_STEPS_PER_FRAME\)/, 'PVP catch-up time should be bounded while waiting for paired frames');
assert.match(main, /swapGameRandomState\(pvpRandomState\)/, 'PVP fixed steps should not allocate a seeded-random callback');
assert.match(random, /export function swapGameRandomState\(/, 'deterministic random state should support allocation-free swapping');

assert.match(ai, /output\?: AIIntent/, 'AI intent calculation should accept a reusable result object');
assert.match(ai, /function setIntentToward\(/, 'AI steering should write directly into its result object');
assert.doesNotMatch(ai, /const intent: AIIntent = \{/, 'AI should not allocate a fresh intent for every player tick');
assert.match(game, /private readonly aiIntentBuffers: AIIntent\[\]/, 'the match should keep one reusable AI result per roster slot');
assert.match(game, /private homeAiContext: AIContext \| null = null/, 'team AI context objects should be reused across simulation ticks');
assert.match(game, /this\.homeAiContext \?\? \(this\.homeAiContext =/, 'home AI context should only allocate once per match');
assert.match(game, /this\.awayAiContext \?\? \(this\.awayAiContext =/, 'away AI context should only allocate once per match');
assert.match(game, /this\.aiIntentBuffers\[actorIndex\]/, 'the AI loop should pass its reusable result slot');

assert.match(physics, /const movementProfileCache = new WeakMap<PlayerProfile, MovementProfileCache>/, 'immutable player movement coefficients should be cached');
assert.match(physics, /profile\.accelRate/, 'movement should reuse cached acceleration coefficients');
assert.match(physics, /collisionMass: clamp\(profile\.appearance\.heightScale \* profile\.appearance\.bodyWidth \*\* 2/, 'actor contact mass should preserve the previous exact collision formula');
assert.match(physics, /getMovementProfile\(a\.profile\)\.collisionMass/, 'actor separation should reuse the cached collision mass');
assert.doesNotMatch(physics, /\['shoot', 'dunk', 'pass', 'block', 'jump'\]\.includes\(actor\.action\)/, 'movement should avoid action-state array allocation in the hot loop');

assert.match(game, /const HOOP_X_COORDINATES = \[HOOPS\.left\.x, HOOPS\.right\.x\]/, 'hoop effect iteration should use a static coordinate list');
assert.doesNotMatch(game, /Object\.keys\(this\.netSway\)/, 'simulation should not allocate object keys every frame');
assert.match(renderer, /const sceneDrawablePool: SceneDrawable\[\] = \[\]/, 'rendering should pool scene draw commands');
assert.match(renderer, /sceneDrawableOrder\.sort\(compareSceneDrawables\)/, 'render depth order should be sorted without callback closures');
assert.doesNotMatch(renderer, /const drawables: Array<\{ y: number; draw: \(\) => void \}>/, 'renderer should not allocate draw closures every frame');

assert.match(worker, /message\.type === 'input-batch'/, 'room should accept batched inputs');
assert.match(worker, /rawFrames\.length > 4/, 'room should cap batch size');
assert.match(worker, /inputBatch: message\.protocol === 2/, 'room should negotiate protocol versions');
assert.match(worker, /type: 'frames', frames: readyFrames/, 'room should broadcast batched frames to upgraded clients');
assert.match(worker, /homeSentAt: ready\.home\.sentAt/, 'server relay should echo each sender timestamp for RTT measurement');
assert.match(worker, /type: 'frame', \.\.\.ready/, 'room should preserve legacy frame delivery');
assert.match(worker, /typeof turbo !== 'boolean'/, 'server input validation should avoid allocating per-frame flag arrays');
assert.match(worker, /typeof switchPressed !== 'boolean'/, 'server should validate every control flag directly');

assert.match(renderer, /function getPvpCrowdLayer\(/, 'PVP crowd should use a pre-rendered layer');
assert.match(renderer, /function getStanchionLayer\(/, 'Static hoop supports should be pre-rendered and reused during PVP.');
assert.match(renderer, /const netTopX = new Float32Array\(/, 'Hoop net geometry should reuse typed-array scratch buffers.');
assert.match(renderer, /Submit the whole mesh as one path and one stroke/, 'Hoop net mesh should avoid repeated Canvas stroke submissions.');
assert.match(renderer, /ballCarrier: Actor \| null/, 'Actor pose selection should share one per-frame ball-carrier lookup.');
assert.match(main, /desynchronized: true/, 'Canvas should request low-latency desynchronized presentation where supported.');
assert.match(renderer, /drawCrowd\(ctx, game\.gameTime, Math\.min\(1, excitement\), camX, game\.networkMode, activeCourtTheme\)/, 'network rendering should keep the selected venue');
assert.match(game, /const particleLimit = this\.networkMode \? 120 : 320/, 'PVP particle count should be capped');
assert.match(game, /const drag = Math\.pow\(0\.91, dt \* 60\)/, 'particle drag should be computed once per tick');
assert.match(game, /this\.particles\.length = particleWrite/, 'particle expiry should compact in place');
assert.match(game, /this\.texts\.length = textWrite/, 'floating-text expiry should compact in place');
assert.match(game, /const ballCarrier = this\.actors\.find/, 'ball carrier should be found once per simulation tick');
assert.match(game, /private readonly aiTeamActors: \[Actor\[\], Actor\[\]\]/, 'team actor partitions should be reused');
assert.match(game, /const mine = this\.aiTeamActors\[teamId\]/, 'PVP auto-switching should reuse team partitions instead of filtering arrays per tick.');
assert.match(game, /teammates: homeActors, opponents: awayActors/, 'home AI should receive cached team partitions');
assert.match(game, /teammates: awayActors, opponents: homeActors/, 'away AI should receive cached team partitions');
assert.match(ai, /ctx\.teammates \?\? actors\.filter/, 'AI should reuse supplied teammate lists');
assert.match(ai, /ctx\.opponents \?\? actors\.filter/, 'AI should reuse supplied opponent lists');
assert.match(ai, /const ownDistance = distance2D\(actor\.x, actor\.y, px, py\)/, 'rebound ranking should avoid a sorting allocation');
assert.doesNotMatch(ai, /const chasers = \[\.\.\.actors\]\.sort/, 'AI should not sort a new chaser array each frame');
assert.doesNotMatch(ai, /opponents\.slice\(\)\.sort/, 'AI defensive matching should reuse sorted roster order');
assert.match(renderer, /playerOverlayLabelCache/, 'player name measurements should be cached for rendering');
assert.match(renderer, /label\.width/, 'rendering should reuse cached player label width');

console.log('PVP performance regression checks passed: single-frame input relay, adaptive jitter buffering, RTT sampling, compatible paired frames, 60 FPS render cap, cached crowd, and reduced PVP particles.');
