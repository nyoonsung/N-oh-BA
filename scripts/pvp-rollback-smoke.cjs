'use strict';

// Rollback netcode network simulation.
// Usage: node scripts/pvp-rollback-smoke.cjs <outDir with game.js, players.js, pvp-rollback.js, random.js>
// Two clients play the same scripted match over a simulated room with latency, jitter and device
// hiccups. Both must finish in exactly the state of a perfect lockstep reference run, and the local
// player must see its own input without waiting for the network.

const assert = require('node:assert/strict');
const path = require('node:path');
const { performance } = require('node:perf_hooks');

const outDir = path.resolve(process.argv[2] || '/tmp/n-oh-ba-pvp-rollback');
const { GameEngine } = require(path.join(outDir, 'game.js'));
const { ALL_PLAYERS } = require(path.join(outDir, 'players.js'));
const { RollbackSession, captureSimulation, restoreSimulation } = require(path.join(outDir, 'pvp-rollback.js'));
const { swapGameRandomState, withSeededRandom } = require(path.join(outDir, 'random.js'));

const DT = 1 / 60;
const DT_MS = 1000 / 60;
const SEED = 0x2468ace1;

function scriptedInput(team, frame) {
  // Players change their mind every few frames so the opponent's guesses are often wrong.
  const phase = frame % 360;
  const flip = Math.floor(frame / 23) % 3;
  const sign = team === 0 ? 1 : -1;
  return {
    moveX: (phase < 180 ? 0.72 : -0.72) * sign * (flip === 2 ? -1 : 1),
    moveY: Math.round(Math.sin(frame * (team ? 0.031 : 0.035)) * 4) / 8,
    turbo: phase % (team ? 110 : 90) < 24,
    passPressed: phase === (team ? 35 : 0) || phase === (team ? 250 : 210),
    shootPressed: phase === (team ? 145 : 70),
    shootHeld: team ? phase >= 145 && phase < 157 : phase >= 70 && phase < 82,
    shootReleased: phase === (team ? 157 : 82),
    switchPressed: phase === (team ? 300 : 180)
  };
}

function newGame() {
  const game = new GameEngine();
  const rng = { value: SEED >>> 0 };
  withSeededRandom(rng, () => game.start(ALL_PLAYERS.slice(0, 3), ALL_PLAYERS.slice(3, 6), 0.7));
  return { game, rng };
}

// Frame at which the room resumes the second quarter (set from the reference run).
let RESUME_AT = Infinity;
function stepGame(client, home, away, frame) {
  const previous = swapGameRandomState(client.rng);
  try {
    // Same order as main.ts stepPvpFrame: resume inside the deterministic step.
    if (client.game.quarterBreak && frame >= RESUME_AT) client.game.continueQuarter();
    client.game.update(DT, home, away);
  } finally { swapGameRandomState(previous); }
}

function fingerprint(client) {
  const g = client.game;
  return JSON.stringify({
    rng: client.rng.value,
    score: g.score,
    time: g.timeLeft.toFixed(6),
    ball: g.ball && [g.ball.x, g.ball.y, g.ball.z, g.ball.mode, g.ball.ownerId],
    actors: g.actors.map((a) => [a.id, a.x, a.y, a.z, a.stamina, a.action, a.hasBall])
  });
}

// ---- reference lockstep run
const reference = newGame();
reference.game.enableNetworkControls(0);
// Play a whole match (both halves, overtime if tied) to its result.
let FRAMES = 0;
while (reference.game.state === 'playing' && FRAMES < 60 * 60 * 10) {
  if (reference.game.quarterBreak && RESUME_AT === Infinity) RESUME_AT = FRAMES + 120; // both press continue 2 s later
  stepGame(reference, scriptedInput(0, FRAMES), scriptedInput(1, FRAMES), FRAMES);
  FRAMES += 1;
}
assert.equal(reference.game.state, 'result', 'the scripted reference match must finish');
assert.ok(RESUME_AT < FRAMES, 'the reference match must pass through the half-time break');
const referenceFinal = fingerprint(reference);
console.log(`reference match: ${FRAMES} frames (${(FRAMES / 60).toFixed(0)} s), final score ${reference.game.score.join(':')}`);

// ---- snapshot cost
{
  const probe = newGame();
  for (let f = 0; f < 900; f += 1) stepGame(probe, scriptedInput(0, f), scriptedInput(1, f), f);
  const before = fingerprint(probe);
  const snap = { engine: captureSimulation(probe.game), rng: probe.rng.value };
  for (let f = 0; f < 30; f += 1) stepGame(probe, scriptedInput(0, f), scriptedInput(1, f), f);
  restoreSimulation(probe.game, snap.engine); probe.rng.value = snap.rng;
  assert.equal(fingerprint(probe), before, 'restore must return the exact captured state');
  // Shared references must survive (AI contexts and the id map point at the same actors).
  const actor = probe.game.actors[0];
  assert.equal(probe.game.controlledActor === undefined || probe.game.actors.includes(probe.game.controlledActor), true);
  assert.equal(probe.game.actorById.get(actor.id), actor, 'actor id map must reference the restored actors');
  assert.equal(actor.profile, ALL_PLAYERS[0], 'player profiles are shared, not copied');
  const samples = [];
  for (let i = 0; i < 400; i += 1) {
    const t0 = performance.now();
    const s = captureSimulation(probe.game);
    restoreSimulation(probe.game, s);
    samples.push(performance.now() - t0);
  }
  samples.sort((a, b) => a - b);
  const p95 = samples[Math.floor(samples.length * 0.95)];
  console.log(`snapshot capture+restore p50=${samples[200].toFixed(3)}ms p95=${p95.toFixed(3)}ms`);
  assert.ok(p95 < 2, 'capture + restore must stay far below one 60 Hz frame');
}

function summarize(clients) {
  const avg = (list) => list.reduce((sum, value) => sum + value, 0) / Math.max(1, list.length);
  const stall = Math.max(...clients.map((c) => 100 * c.stalledTicks / c.ticks));
  const freeze = Math.max(...clients.map((c) => c.maxStall));
  const latency = Math.max(...clients.map((c) => avg(c.latency)));
  return { stall, freeze, latency, text: `own-input delay ${latency.toFixed(0)} ms · frozen ticks ${stall.toFixed(1)}% · longest freeze ${(freeze * DT_MS).toFixed(0)} ms` };
}

// ---- deterministic pseudo-random network conditions
function lcg(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 0x1_0000_0000; };
}

function runScenario(name, { oneWayA, oneWayB, jitter, hiccupEvery, hiccupMs, seed }) {
  const rand = lcg(seed);
  // A TCP link delivers in order: each message arrives no earlier than the previous one.
  const makeLink = (oneWay) => {
    let lastArrival = 0;
    return (sentAt) => {
      const spike = rand() < 0.02 ? rand() * jitter * 4 : 0;
      lastArrival = Math.max(lastArrival, sentAt + oneWay + rand() * jitter + spike);
      return lastArrival;
    };
  };
  const up = [makeLink(oneWayA), makeLink(oneWayB)];
  const down = [makeLink(oneWayA), makeLink(oneWayB)];
  // Min-heap event queue ordered by time, then insertion order.
  const events = [];
  let sequence = 0;
  const less = (a, b) => a.at < b.at || (a.at === b.at && a.seq < b.seq);
  const schedule = (at, run) => {
    const item = { at, run, seq: sequence++ };
    let i = events.push(item) - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (!less(events[i], events[p])) break; [events[i], events[p]] = [events[p], events[i]]; i = p; }
  };
  const pop = () => {
    const top = events[0]; const last = events.pop();
    if (events.length) {
      events[0] = last; let i = 0;
      for (;;) { const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < events.length && less(events[l], events[m])) m = l;
        if (r < events.length && less(events[r], events[m])) m = r;
        if (m === i) break; [events[i], events[m]] = [events[m], events[i]]; i = m; }
    }
    return top;
  };

  // Room: pairs frames and broadcasts in order (same rule as worker PvpRoom).
  const room = { inputs: [new Map(), new Map()], next: 0 };
  const roomReceive = (team, frame, input, at) => {
    room.inputs[team].set(frame, input);
    while (room.inputs[0].has(room.next) && room.inputs[1].has(room.next)) {
      const f = room.next;
      const home = room.inputs[0].get(f), away = room.inputs[1].get(f);
      room.inputs[0].delete(f); room.inputs[1].delete(f);
      room.next += 1;
      for (const t of [0, 1]) schedule(down[t](at), () => clients[t].session.addConfirmedFrame(f, home, away));
    }
  };

  const clients = [0, 1].map((team) => {
    const client = newGame();
    client.game.enableNetworkControls(team);
    client.team = team;
    client.session = new RollbackSession({
      step: (frame, home, away, replay) => {
        stepGame(client, home, away, frame);
        if (!replay && client.generatedAt[frame] !== undefined) client.latency.push(client.now - client.generatedAt[frame]);
      },
      capture: () => ({ engine: captureSimulation(client.game), rng: client.rng.value }),
      restore: (s) => { restoreSimulation(client.game, s.engine); client.rng.value = s.rng; },
      isPlaying: () => client.game.state === 'playing'
    }, team, { maxPredictionFrames: 30 });
    client.stalledTicks = 0;
    client.ticks = 0;
    client.generatedAt = [];
    client.latency = [];
    client.now = 0;
    client.jumps = [];
    client.maxStall = 0;
    client.currentStall = 0;
    return client;
  });

  // Render ticks at 60 Hz with occasional device hiccups.
  const endTime = FRAMES * DT_MS + 15000;
  for (const client of clients) {
    let t = rand() * DT_MS;
    let tick = 0;
    while (t < endTime) {
      const at = t;
      schedule(at, () => tickClient(client, at));
      tick += 1;
      t += DT_MS + (hiccupEvery && tick % hiccupEvery === 0 ? hiccupMs : 0);
    }
  }

  function tickClient(client, now) {
    const s = client.session;
    const clockFrame = Math.min(FRAMES, Math.floor(now / DT_MS));
    client.now = now;
    let produced = 0;
    while (s.localFrame < Math.min(FRAMES, clockFrame + 2) && s.canAddLocalInput() && produced < 8) {
      const f = s.localFrame;
      const input = scriptedInput(client.team, f);
      s.addLocalInput(input);
      client.generatedAt[f] = now;
      const arrive = up[client.team](now);
      schedule(arrive, () => roomReceive(client.team, f, input, arrive));
      produced += 1;
    }
    const before = s.simFrame;
    const local = client.game.actors.find((a) => a.id === client.game.localControlledId);
    const lx = local ? local.x : 0, ly = local ? local.y : 0;
    s.advance(clockFrame, {}, 8);
    client.ticks += 1;
    if (now > 1000 && now < FRAMES * DT_MS - 500) {
      if (s.simFrame === before && clockFrame > before) { client.stalledTicks += 1; client.currentStall += 1; }
      else client.currentStall = 0;
      client.maxStall = Math.max(client.maxStall, client.currentStall);
    }
    const after = client.game.actors.find((a) => a.id === client.game.localControlledId);
    if (local && after && local.id === after.id) client.jumps.push(Math.hypot(after.x - lx, after.y - ly));
  }

  while (events.length) pop().run();
  // Drain: confirm everything.
  for (const client of clients) {
    client.session.advance(FRAMES);
    assert.equal(client.session.confirmedFrame, FRAMES, `${name}: every frame up to the result must be confirmed`);
    assert.equal(client.game.state, 'result', `${name}: the match must end only on confirmed frames`);
    assert.equal(fingerprint(client), referenceFinal, `${name}: client ${client.team} must match the lockstep reference exactly`);
  }
  const summary = summarize(clients);
  console.log(`[rollback] ${name}: identical final state on both clients · ${summary.text} · rollbacks ${clients[0].session.rollbacks}/${clients[1].session.rollbacks}`);
  return summary;
}


// ---- the previous model (server-paired lockstep + fixed playout delay), for comparison
function runLegacyScenario(name, { oneWayA, oneWayB, jitter, hiccupEvery, hiccupMs, seed }) {
  const rand = lcg(seed);
  const makeLink = (oneWay) => {
    let lastArrival = 0;
    return (sentAt) => {
      const spike = rand() < 0.02 ? rand() * jitter * 4 : 0;
      lastArrival = Math.max(lastArrival, sentAt + oneWay + rand() * jitter + spike);
      return lastArrival;
    };
  };
  const up = [makeLink(oneWayA), makeLink(oneWayB)];
  const down = [makeLink(oneWayA), makeLink(oneWayB)];
  const events = [];
  let sequence = 0;
  const schedule = (at, run) => events.push({ at, run, seq: sequence++ });
  const playout = Math.min(220, Math.max(45, Math.ceil(2 * Math.max(oneWayA, oneWayB) + 25)));
  const room = { inputs: [new Map(), new Map()], next: 0 };
  const roomReceive = (team, frame, input, at) => {
    room.inputs[team].set(frame, input);
    while (room.inputs[0].has(room.next) && room.inputs[1].has(room.next)) {
      const f = room.next;
      const home = room.inputs[0].get(f), away = room.inputs[1].get(f);
      room.inputs[0].delete(f); room.inputs[1].delete(f);
      room.next += 1;
      for (const t of [0, 1]) schedule(down[t](at), () => clients[t].queue.set(f, [home, away]));
    }
  };
  const clients = [0, 1].map((team) => {
    const client = newGame();
    client.game.enableNetworkControls(team);
    Object.assign(client, { team, queue: new Map(), nextOut: 0, nextIn: 0, acc: 0, last: 0, generatedAt: [], latency: [], stalledTicks: 0, ticks: 0, maxStall: 0, currentStall: 0 });
    return client;
  });
  const endTime = FRAMES * DT_MS + 15000;
  for (const client of clients) {
    let t = rand() * DT_MS, tick = 0;
    while (t < endTime) { const at = t; schedule(at, () => tick_(client, at)); tick += 1; t += DT_MS + (hiccupEvery && tick % hiccupEvery === 0 ? hiccupMs : 0); }
  }
  function tick_(client, now) {
    const elapsed = Math.min(100, client.last ? now - client.last : DT_MS);
    client.last = now;
    // Same accumulator limits as the old frame(): lost time is never made up.
    client.acc = Math.min(client.acc + elapsed, DT_MS * 3);
    let sent = 0;
    while (client.acc >= DT_MS && sent < 3 && client.nextOut < FRAMES) {
      const f = client.nextOut++;
      const input = scriptedInput(client.team, f);
      client.generatedAt[f] = now;
      const arrive = up[client.team](now);
      schedule(arrive, () => roomReceive(client.team, f, input, arrive));
      client.acc -= DT_MS; sent += 1;
    }
    const before = client.nextIn;
    let steps = 0;
    while (steps < 4 && client.nextIn < FRAMES && client.game.state === 'playing') {
      if (now < client.nextIn * DT_MS + playout) break;
      const pair = client.queue.get(client.nextIn);
      if (!pair) break;
      stepGame(client, pair[0], pair[1], client.nextIn);
      client.latency.push(now - client.generatedAt[client.nextIn]);
      client.queue.delete(client.nextIn);
      client.nextIn += 1; steps += 1;
    }
    client.ticks += 1;
    const due = Math.floor((now - playout) / DT_MS);
    if (now > 1000 && now < FRAMES * DT_MS - 500) {
      if (client.nextIn === before && due > before) { client.stalledTicks += 1; client.currentStall += 1; }
      else client.currentStall = 0;
      client.maxStall = Math.max(client.maxStall, client.currentStall);
    }
  }
  events.sort((a, b) => a.at - b.at || a.seq - b.seq);
  // Events only schedule later events, so a sorted insertion keeps order.
  while (events.length) {
    const event = events.shift();
    const pending = events.length;
    event.run();
    if (events.length > pending) events.sort((a, b) => a.at - b.at || a.seq - b.seq);
  }
  for (const client of clients) assert.equal(fingerprint(client), referenceFinal, `${name}: legacy client must also match`);
  const summary = summarize(clients);
  console.log(`[before]   ${name}: ${summary.text} (playout delay ${playout} ms)`);
  return summary;
}

// Typical Korean mobile / Wi-Fi conditions to a Cloudflare edge.
const scenarios = [
  ['good network (15 ms + 10 ms jitter)', { oneWayA: 15, oneWayB: 15, jitter: 10, hiccupEvery: 0, hiccupMs: 0, seed: 1 }],
  ['mobile (35/55 ms + 40 ms jitter, 80 ms device hiccups)', { oneWayA: 35, oneWayB: 55, jitter: 40, hiccupEvery: 240, hiccupMs: 80, seed: 2 }],
  ['bad network (90/120 ms + 60 ms jitter, 120 ms hiccups)', { oneWayA: 90, oneWayB: 120, jitter: 60, hiccupEvery: 180, hiccupMs: 120, seed: 3 }]
];
const compare = process.argv.includes('--compare');
for (const [name, options] of scenarios) {
  const after = runScenario(name, options);
  assert.ok(after.latency < 60, `${name}: own input must reach the screen within a few frames`);
  if (compare) runLegacyScenario(name, options);
}

console.log('PVP rollback smoke passed: rewinds and replays stay bit-identical to lockstep.');
