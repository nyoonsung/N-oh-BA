const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const defense = require(path.resolve(process.argv[2]));
const league = require(path.resolve(process.argv[3]));

assert.equal(defense.stealAttemptReach(true), 64);
assert.equal(defense.stealAttemptReach(false), 46);
assert.equal(defense.stealAttemptCooldown(true), 0.42);
assert.equal(defense.stealFailureStun(true), 0.1);
const playerSteal = defense.stealAttemptChance(6, 6, true, false, true, 46);
const cpuSteal = defense.stealAttemptChance(6, 6, true, false, false, 46);
assert.ok(playerSteal > cpuSteal, 'User-controlled steals should be more forgiving than CPU reach-ins.');

assert.equal(defense.blockGatherReach(true), 48);
assert.equal(defense.blockGatherReach(false), 30);
assert.equal(defense.blockFlightReach(true), 44);
assert.equal(defense.blockReachHeightBonus(true), 18);
const playerGatherBlock = defense.blockGatherChance(6, 0, false, true);
const cpuGatherBlock = defense.blockGatherChance(6, 0, false, false);
assert.ok(playerGatherBlock > cpuGatherBlock, 'User-controlled blocks should be more reliable.');
assert.ok(defense.blockFlightChance(6, true) > defense.blockFlightChance(6, false));

const skills = league.AI_LEVELS.map((level) => level.skill);
assert.deepEqual(skills, [0.08, 0.14, 0.22, 0.32, 0.42, 0.54, 0.66, 0.78, 0.90, 1]);
assert.ok(skills.every((skill, i) => i === 0 || skill > skills[i - 1]));

const aiSource = fs.readFileSync(path.resolve('src/ai.ts'), 'utf8');
const gameSource = fs.readFileSync(path.resolve('src/game.ts'), 'utf8');
const mainSource = fs.readFileSync(path.resolve('src/main.ts'), 'utf8');
assert.match(aiSource, /0\.30 \+ ctx\.skill \* 0\.38/);
assert.match(aiSource, /0\.18 \+ ctx\.skill \* 0\.42/);
assert.match(aiSource, /0\.001 \+ ctx\.skill \* 0\.0028/);
assert.match(gameSource, /0\.80 \+ this\.cpuSkill \* 0\.20/);
assert.match(gameSource, /chanceBase -= \(1 - this\.cpuSkill\) \* 0\.16/);
assert.match(gameSource, /blockGatherReach\(userControlled\)/);
assert.match(gameSource, /stealAttemptReach\(userControlled\)/);
assert.match(mainSource, /const level = AI_LEVELS\[practiceAiLevel - 1\] \?\? AI_LEVELS\[3\]/, 'practice AI must use the selected shared difficulty level');
assert.match(mainSource, /launchMatch\(selectedPlayers, cpuPlayers, level\.skill, 'practice'\)/, 'selected difficulty skill must reach the practice match');

console.log('AI difficulty and player defense improvements passed.');
