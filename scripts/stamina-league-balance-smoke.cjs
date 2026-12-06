const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const physics = require(path.resolve(process.argv[2]));
const league = require(path.resolve(process.argv[3]));
const players = require(path.resolve(process.argv[4]));
const gameModulePath = process.argv[5];
const constantsModulePath = process.argv[6];
const aiModulePath = process.argv[7];
assert.ok(gameModulePath, 'Expected compiled game.js path.');
assert.ok(constantsModulePath, 'Expected compiled constants.js path.');
assert.ok(aiModulePath, 'Expected compiled ai.js path.');
const { GameEngine } = require(path.resolve(gameModulePath));
const constants = require(path.resolve(constantsModulePath));
const ai = require(path.resolve(aiModulePath));

assert.equal(physics.STAMINA_TURBO_DRAIN_PER_SECOND, 12);
assert.equal(physics.STAMINA_NORMAL_MOVE_DRAIN_PER_SECOND, 1);
assert.equal(physics.STAMINA_IDLE_RECOVERY_PER_SECOND, 18);
assert.equal(physics.STAMINA_TURBO_MINIMUM, 10);
assert.equal(physics.getShotStaminaCost('jumper'), 4);
assert.equal(physics.getShotStaminaCost('layup'), 6);
assert.equal(physics.getShotStaminaCost('dunk'), 10);

// Long-range attempts lose accuracy monotonically, and own-half heaves receive
// a severe multiplicative penalty even after ideal release timing.
assert.equal(constants.BACKCOURT_SHOT_CHANCE_MULTIPLIER, 0.06);
const nearMultiplier = constants.getShotDistanceMultiplier(70);
const midMultiplier = constants.getShotDistanceMultiplier(300);
const deepMultiplier = constants.getShotDistanceMultiplier(650);
assert.ok(nearMultiplier > midMultiplier && midMultiplier > deepMultiplier,
  'Shot accuracy must decline as distance from the basket increases.');
assert.ok(Math.abs(constants.applyBackcourtShotPenalty(0.8, 550, 1130) - 0.048) < 1e-9,
  'Own-half shots must be reduced to six percent of their adjusted chance.');
const nearShooter = physics.createActor(players.STARTER_PLAYERS[0], 0, 0, 1030, 300);
const fartherShooter = physics.createActor(players.STARTER_PLAYERS[0], 0, 0, 850, 300);
const nearShot = ai.estimateShotChance(nearShooter, [], 1130, false);
const fartherShot = ai.estimateShotChance(fartherShooter, [], 1130, false);
assert.equal(nearShot.value, 2);
assert.equal(fartherShot.value, 2);
assert.ok(nearShot.chance > fartherShot.chance,
  'A closer two-point attempt must have a better estimated success rate than a farther one.');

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

// A match must stop at the end of Q1, keep the clock frozen, and only enter Q2
// after the continue action is explicitly confirmed.
const intermissionGame = new GameEngine();
intermissionGame.start(players.STARTER_PLAYERS.slice(0, 3), players.PLAYERS.slice(0, 3), 0.4);
assert.ok(intermissionGame.ball);
intermissionGame.ball.mode = 'held';
intermissionGame.timeLeft = 0.01;
intermissionGame.update(0.02);
assert.equal(intermissionGame.quarterBreak, true, 'Q1 buzzer must open the intermission.');
assert.equal(intermissionGame.quarter, 1, 'The game must remain in Q1 until the player continues.');
assert.equal(intermissionGame.timeLeft, 0);
const frozenGameTime = intermissionGame.gameTime;
intermissionGame.update(0.05);
assert.equal(intermissionGame.gameTime, frozenGameTime, 'Game simulation must remain frozen during intermission.');
assert.equal(intermissionGame.quarter, 1);
intermissionGame.continueQuarter();
assert.equal(intermissionGame.quarterBreak, false);
assert.equal(intermissionGame.quarter, 2);
assert.equal(intermissionGame.timeLeft, 120, 'Q2 must receive a fresh two-minute clock.');

// Upgrade in-progress old Finals saves and verify the new two-win clinch.
const legacyFinals = {
  version: 1, favoriteTeamId: 'BOS', championships: 0, aiLevel: 1, seasonsPlayed: 1,
  season: {
    number: 1, teamId: 'BOS', conference: 'Eastern', stage: 'playoffs',
    fixtures: [], standings: [], playoffRound: 'nbaFinals',
    series: [{ teamAId: 'BOS', teamBId: 'LAL', winsA: 0, winsB: 0, bestOf: 5 }],
    playIn: null, otherConferenceChampionId: 'LAL'
  }
};
const migratedFinals = league.normalizeLeagueCareer(legacyFinals);
assert.equal(migratedFinals.season.series[0].bestOf, 3, 'Legacy NBA Finals must migrate to best-of-three.');
const finalsGameOne = league.applyLeagueResult(migratedFinals, [96, 88]).career;
assert.equal(finalsGameOne.season.series[0].winsA, 1);
assert.equal(finalsGameOne.season.stage, 'playoffs', 'One win must not clinch a best-of-three Finals.');
const finalsGameTwo = league.applyLeagueResult(finalsGameOne, [101, 94]).career;
assert.equal(finalsGameTwo.season.stage, 'champion', 'Two wins must clinch the NBA Finals.');
assert.equal(finalsGameTwo.championships, 1);
const alreadyClinchedLegacyFinals = league.normalizeLeagueCareer({
  ...legacyFinals,
  season: { ...legacyFinals.season, series: [{ ...legacyFinals.season.series[0], winsA: 2 }] }
});
assert.equal(alreadyClinchedLegacyFinals.season.stage, 'champion', 'Old 2-0 Finals saves must resolve as champions.');

const gameSource = fs.readFileSync(path.resolve('src/game.ts'), 'utf8');
const leagueSource = fs.readFileSync(path.resolve('src/league.ts'), 'utf8');
const mainSource = fs.readFileSync(path.resolve('src/main.ts'), 'utf8');
const workerSource = fs.readFileSync(path.resolve('worker/index.ts'), 'utf8');
const aiModuleSource = fs.readFileSync(path.resolve('src/ai.ts'), 'utf8');
assert.match(gameSource, /continueQuarter\(\): void/);
assert.match(gameSource, /this\.quarterBreak = true/);
assert.match(gameSource, /this\.quarterBreak\) return/);
assert.match(mainSource, /id="quarter-continue-btn"/);
assert.match(mainSource, /type: 'quarter-ready'/);
assert.match(mainSource, /message\.type === 'quarter-resume'/);
assert.match(workerSource, /message\.type === 'quarter-ready'/);
assert.match(workerSource, /type: 'quarter-resume', quarter, frame: this\.nextFrame/);
assert.match(leagueSource, /simulateSeries\(winners\[0\],winners\[1\],3,aiLevel\)/);
assert.match(leagueSource, /bestOf:3/);

assert.match(gameSource, /Math\.max\(0\.08, Math\.min\(1/);
assert.match(gameSource, /actor\.stamina >= 22/);
assert.match(gameSource, /getShotStaminaCost\(kind\)/);
assert.match(gameSource, /chanceBase \+= \(actor\.stamina - 60\) \* 0\.0017/);
assert.match(gameSource, /chanceBase -= \(1 - this\.cpuSkill\) \* 0\.16/);
assert.match(gameSource, /chance \*= getShotDistanceMultiplier\(shotDistance\)/);
assert.match(gameSource, /chance \*= 0\.65/);
assert.match(gameSource, /applyBackcourtShotPenalty\(chance, plan\.startX, plan\.hoopX\)/);
assert.match(aiModuleSource, /chance \*= getShotDistanceMultiplier\(distance\)/);
assert.match(gameSource, /actor\.team === 1 \? this\.cpuSkill : TEAMMATE_SKILL/);
assert.match(gameSource, /0\.80 \+ this\.cpuSkill \* 0\.20/);
assert.match(mainSource, /const boostedHomeRoster = applyTeamSynergy\(userRoster, homeSynergy\)/, 'home synergy must be applied to temporary match profiles');
assert.match(mainSource, /const boostedAwayRoster = applyTeamSynergy\(opponentRoster, awaySynergy\)/, 'away synergy must be applied to temporary match profiles');
assert.match(mainSource, /const activeHomeRoster = mode === 'league' \? boostedHomeRoster : dressRosterForTeam\(boostedHomeRoster, homeTeamId, 'association'\)/, 'non-league modes must keep the selected player roster, apply synergy and use the favorite club kit');
assert.match(mainSource, /const activeAwayRoster = mode === 'league' \? boostedAwayRoster : dressRosterForTeam\(boostedAwayRoster, awayTeamId, 'icon'\)/, 'the opponent roster must keep its kit after synergy is applied');
assert.match(mainSource, /game\.start\(activeHomeRoster, activeAwayRoster, cpuSkill\)/, 'the selected player lineup with its franchise uniform and synergy must enter the match');
assert.match(mainSource, /const level = AI_LEVELS\[practiceAiLevel - 1\] \?\? AI_LEVELS\[3\]/, 'practice difficulty must resolve through the shared League difficulty table');
assert.match(mainSource, /launchMatch\(selectedPlayers, cpuPlayers, level\.skill, 'practice'\)/, 'practice match must receive the selected AI skill');
assert.match(mainSource, /id="practice-ai-level"/, 'practice lobby must expose the difficulty selector');
assert.match(mainSource, /localStorage\.setItem\(PRACTICE_AI_LEVEL_STORAGE_KEY/, 'practice difficulty selection must persist');

console.log('Gameplay checks passed: stamina balance, distance-based shooting and backcourt nerf, Q1 intermission/resume, synchronized PVP readiness, and best-of-three Finals.');
