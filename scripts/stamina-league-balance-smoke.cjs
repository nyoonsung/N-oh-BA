const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const physics = require(path.resolve(process.argv[2]));
const league = require(path.resolve(process.argv[3]));
const players = require(path.resolve(process.argv[4]));

assert.equal(physics.STAMINA_TURBO_DRAIN_PER_SECOND, 12);
assert.equal(physics.STAMINA_NORMAL_MOVE_DRAIN_PER_SECOND, 1);
assert.equal(physics.STAMINA_IDLE_RECOVERY_PER_SECOND, 18);
assert.equal(physics.STAMINA_TURBO_MINIMUM, 10);
assert.equal(physics.getShotStaminaCost('jumper'), 4);
assert.equal(physics.getShotStaminaCost('layup'), 6);
assert.equal(physics.getShotStaminaCost('dunk'), 10);

const idle = physics.createActor(players.STARTER_PLAYERS[0], 0, 0, 500, 300);
idle.stamina = 50;
physics.moveActor(idle, 0, 0, 1, false);
assert.equal(idle.stamina, 68, 'Standing still should restore 18 stamina per second.');

const jogging = physics.createActor(players.STARTER_PLAYERS[0], 0, 0, 500, 300);
jogging.stamina = 50;
physics.moveActor(jogging, 1, 0, 1, false);
assert.equal(jogging.stamina, 49, 'Ordinary movement should use 1 stamina per second.');

const sprinting = physics.createActor(players.STARTER_PLAYERS[0], 0, 0, 500, 300);
sprinting.stamina = 50;
physics.moveActor(sprinting, 1, 0, 1, true);
assert.equal(sprinting.stamina, 38, 'Turbo movement should drain 12 stamina per second.');

const longSprint = physics.createActor(players.STARTER_PLAYERS[0], 0, 0, 100, 300);
longSprint.stamina = 100;
for (let frame = 0; frame < 360; frame += 1) physics.moveActor(longSprint, 1, 0, 1 / 60, true);
assert.ok(longSprint.stamina >= 25, 'A continuous six-second sprint should leave a usable stamina reserve.');

const recovery = physics.createActor(players.STARTER_PLAYERS[0], 0, 0, 500, 300);
recovery.stamina = 40;
physics.moveActor(recovery, 0, 0, 2, false);
assert.equal(recovery.stamina, 76, 'Two seconds of standing recovery should restore 36 stamina.');

const inShot = physics.createActor(players.STARTER_PLAYERS[0], 0, 0, 500, 300);
inShot.stamina = 50;
inShot.action = 'shoot';
inShot.shot = { kind: 'jumper' };
inShot.z = 20;
physics.moveActor(inShot, 0, 0, 1, false);
assert.equal(inShot.stamina, 50, 'Players must not regenerate stamina during a shot.');

const fresh = physics.createActor(players.STARTER_PLAYERS[0], 0, 0, 100, 300);
const exhausted = physics.createActor(players.STARTER_PLAYERS[0], 0, 0, 100, 300);
fresh.stamina = 100;
exhausted.stamina = 0;
physics.moveActor(fresh, 1, 0, 0.4, false);
physics.moveActor(exhausted, 1, 0, 0.4, false);
assert.ok(fresh.x > exhausted.x, 'Low stamina should reduce player movement speed.');

const skills = league.AI_LEVELS.map((level) => level.skill);
assert.deepEqual(skills, [0.08, 0.14, 0.22, 0.32, 0.42, 0.54, 0.66, 0.78, 0.90, 1]);
assert.ok(skills.every((skill, index) => index === 0 || skill > skills[index - 1]), 'League difficulty must increase at every level.');

const gameSource = fs.readFileSync(path.resolve('src/game.ts'), 'utf8');
const mainSource = fs.readFileSync(path.resolve('src/main.ts'), 'utf8');
assert.match(gameSource, /Math\.max\(0\.08, Math\.min\(1/);
assert.match(gameSource, /actor\.stamina >= 22/);
assert.match(gameSource, /getShotStaminaCost\(kind\)/);
assert.match(gameSource, /chanceBase \+= \(actor\.stamina - 60\) \* 0\.0017/);
assert.match(gameSource, /chanceBase -= \(1 - this\.cpuSkill\) \* 0\.16/);
assert.match(gameSource, /actor\.team === 1 \? this\.cpuSkill : TEAMMATE_SKILL/);
assert.match(gameSource, /0\.80 \+ this\.cpuSkill \* 0\.20/);
assert.match(mainSource, /game\.start\(userRoster, opponentRoster, cpuSkill\)/);
assert.match(mainSource, /launchMatch\(selectedPlayers, cpuPlayers, 0\.38, 'practice'\)/);

console.log('Stamina and league difficulty balance tests passed: 12/s sprint drain, 1/s movement drain, 18/s recovery, reduced shot costs, and six-second sprint endurance.');
