const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const physics = require(path.resolve(process.argv[2]));
const league = require(path.resolve(process.argv[3]));
const players = require(path.resolve(process.argv[4]));

assert.equal(physics.STAMINA_TURBO_DRAIN_PER_SECOND, 20);
assert.equal(physics.STAMINA_MOVING_RECOVERY_PER_SECOND, 8);
assert.equal(physics.STAMINA_IDLE_RECOVERY_PER_SECOND, 18);

const idle = physics.createActor(players.STARTER_PLAYERS[0], 0, 0, 500, 300);
idle.stamina = 50;
physics.moveActor(idle, 0, 0, 1, false);
assert.equal(idle.stamina, 68, 'Standing still should restore 18 stamina per second.');

const jogging = physics.createActor(players.STARTER_PLAYERS[0], 0, 0, 500, 300);
jogging.stamina = 50;
physics.moveActor(jogging, 1, 0, 1, false);
assert.equal(jogging.stamina, 58, 'Moving without turbo should restore 8 stamina per second.');

const sprinting = physics.createActor(players.STARTER_PLAYERS[0], 0, 0, 500, 300);
sprinting.stamina = 50;
physics.moveActor(sprinting, 1, 0, 1, true);
assert.equal(sprinting.stamina, 30, 'Turbo movement should drain 20 stamina per second.');

const skills = league.AI_LEVELS.map((level) => level.skill);
assert.deepEqual(skills, [0.08, 0.14, 0.22, 0.32, 0.42, 0.54, 0.66, 0.78, 0.90, 1]);
assert.ok(skills.every((skill, index) => index === 0 || skill > skills[index - 1]), 'League difficulty must increase at every level.');

const gameSource = fs.readFileSync(path.resolve('src/game.ts'), 'utf8');
const mainSource = fs.readFileSync(path.resolve('src/main.ts'), 'utf8');
assert.match(gameSource, /Math\.max\(0\.08, Math\.min\(1/);
assert.match(gameSource, /chanceBase -= \(1 - this\.cpuSkill\) \* 0\.16/);
assert.match(gameSource, /actor\.team === 1 \? this\.cpuSkill : TEAMMATE_SKILL/);
assert.match(gameSource, /0\.80 \+ this\.cpuSkill \* 0\.20/);
assert.match(mainSource, /game\.start\(userRoster, opponentRoster, cpuSkill\)/);
assert.match(mainSource, /launchMatch\(selectedPlayers, cpuPlayers, 0\.38, 'practice'\)/);

console.log('Stamina and league difficulty balance tests passed.');
