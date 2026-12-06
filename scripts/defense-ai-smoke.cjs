const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const defense = require(path.resolve(process.argv[2]));
const league = require(path.resolve(process.argv[3]));

assert.equal(defense.stealAttemptReach(true), 64);
assert.equal(defense.stealAttemptReach(false), 52);
assert.equal(defense.stealAttemptCooldown(true), 0.42);
assert.equal(defense.stealAttemptCooldown(false), 0.48);
assert.equal(defense.stealFailureStun(true), 0.1);
assert.equal(defense.stealFailureStun(false), 0.23);
assert.ok(defense.aiStealTriggerReach(0.9) > defense.aiStealTriggerReach(0.1));
assert.ok(defense.aiStealTriggerChance(0.9, 7) > defense.aiStealTriggerChance(0.1, 7));
assert.ok(defense.aiStealTriggerChance(1, 10) <= 0.018);
assert.equal(defense.AI_DIFFICULTY_BOOST_MULTIPLIER, 1.7);
assert.equal(defense.boostAiDifficulty(0), 0);
assert.equal(defense.boostAiDifficulty(1), 1);
assert.ok(Math.abs(defense.boostAiDifficulty(0.32) - (1 - Math.pow(1 - 0.32, 1.7))) < 1e-12);
const boostedSkills = league.AI_LEVELS.map((level) => defense.boostAiDifficulty(level.skill));
assert.ok(boostedSkills.every((skill, index) => skill > league.AI_LEVELS[index].skill || skill === 1));
assert.ok(boostedSkills.every((skill, index) => index === 0 || skill > boostedSkills[index - 1]),
  'The 1.7x boost must preserve all ten increasing difficulty tiers.');
const playerSteal = defense.stealAttemptChance(6, 6, true, false, true, 46);
const cpuSteal = defense.stealAttemptChance(6, 6, true, false, false, 46);
assert.ok(playerSteal > cpuSteal, 'User-controlled steals should be more forgiving than CPU reach-ins.');

assert.equal(defense.blockGatherReach(true), 48);
assert.equal(defense.blockGatherReach(false), 38);
assert.equal(defense.blockFlightReach(true), 44);
assert.equal(defense.blockFlightReach(false), 36);
assert.equal(defense.blockReachHeightBonus(true), 18);
assert.equal(defense.blockReachHeightBonus(false), 10);
assert.ok(defense.aiBlockTriggerReach(0.9) > defense.aiBlockTriggerReach(0.1));
assert.ok(defense.aiBlockReactionDelay(0.9) < defense.aiBlockReactionDelay(0.1));
assert.ok(defense.aiBlockTriggerChance(0.9) > defense.aiBlockTriggerChance(0.1));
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
assert.match(aiSource, /aiBlockTriggerReach\(ctx\.skill\)/);
assert.match(aiSource, /aiBlockReactionDelay\(ctx\.skill\)/);
assert.match(aiSource, /aiBlockTriggerChance\(ctx\.skill\)/);
assert.match(aiSource, /aiStealTriggerReach\(ctx\.skill\)/);
assert.match(aiSource, /aiStealTriggerChance\(ctx\.skill, actor\.profile\.stats\.defense\)/);
assert.match(gameSource, /0\.88 \+ this\.cpuSkill \* 0\.12/);
assert.match(gameSource, /chanceBase -= \(1 - this\.cpuSkill\) \* 0\.18/);
assert.match(gameSource, /boostAiDifficulty\(Math\.max\(0\.08, Math\.min\(1, Number\.isFinite\(cpuSkill\) \? cpuSkill : CPU_SKILL\)\)\)/);
assert.match(gameSource, /this\.cpuSkill = boostAiDifficulty\(0\.52\)/);
assert.match(aiSource, /const threshold = 1\.02 - ctx\.skill \* 0\.12/);
assert.match(gameSource, /blockGatherReach\(userControlled\)/);
assert.match(gameSource, /stealAttemptReach\(userControlled\)/);
assert.match(mainSource, /const level = AI_LEVELS\[practiceAiLevel - 1\] \?\? AI_LEVELS\[3\]/, 'practice AI must use the selected shared difficulty level');
assert.match(mainSource, /launchMatch\(selectedPlayers, cpuPlayers, level\.skill, 'practice'\)/, 'selected difficulty skill must reach the practice match');

console.log('AI difficulty and player defense improvements passed.');
