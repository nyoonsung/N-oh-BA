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
assert.equal(constants.BACKCOURT_SHOT_CHANCE_MULTIPLIER, 0.00001);
const nearMultiplier = constants.getShotDistanceMultiplier(70);
const midMultiplier = constants.getShotDistanceMultiplier(300);
const deepMultiplier = constants.getShotDistanceMultiplier(650);
assert.ok(nearMultiplier > midMultiplier && midMultiplier > deepMultiplier,
  'Shot accuracy must decline as distance from the basket increases.');
assert.ok(Math.abs(constants.applyBackcourtShotPenalty(0.8, 550, 1130) - 0.000008) < 1e-15,
  'Own-half shots must retain only 0.001 percent of their adjusted chance.');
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

// Simulate a lost shot-completion callback near the final buzzer. The match
// must recover to a result instead of waiting forever for the orphaned shot.
const stalledFinalGame = new GameEngine();
stalledFinalGame.start(players.STARTER_PLAYERS.slice(0, 3), players.PLAYERS.slice(0, 3), 0.4);
stalledFinalGame.quarter = 2;
stalledFinalGame.score = [12, 8];
stalledFinalGame.timeLeft = 0;
stalledFinalGame.pendingQuarterEnd = true;
stalledFinalGame.ball.mode = 'dead';
const orphanedShooter = stalledFinalGame.actors.find((actor) => actor.hasBall);
assert.ok(orphanedShooter, 'The test match must have a ball owner before simulating the stalled shot.');
orphanedShooter.action = 'dunk';
orphanedShooter.shot = {
  kind: 'dunk', elapsed: 0, dunkStyle: null, manual: false, releaseAt: 1000,
  chanceBase: 0.5, value: 2, hoopX: 1130, startX: 800, startY: 300,
  targetX: 1145, targetY: 300
};
for (let frame = 0; frame < 360 && stalledFinalGame.state === 'playing'; frame += 1) {
  stalledFinalGame.update(1 / 60);
}
assert.equal(stalledFinalGame.state, 'result', 'A stuck final buzzer shot must be cleared by the quarter-end failsafe.');
assert.deepEqual(stalledFinalGame.result.score, [12, 8]);
assert.equal(stalledFinalGame.buzzerReplay, null);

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
assert.match(leagueSource, /simulateSeries\(winners\[0\],winners\[1\],3,aiLevel,playoffStats\)/, 'AI playoffs must accumulate player box scores for awards.');
assert.match(leagueSource, /finalizeSeasonAwards\(career, season, season\.teamId\)/, 'NBA Finals champions must trigger the season awards ceremony.');
assert.match(leagueSource, /recordActualLeagueBox\(season, opponentId, playerLines, statStage, won\)/, 'User played games must be stored from actual box-score lines.');
assert.match(leagueSource, /bestOf:3/);

assert.match(gameSource, /Math\.max\(0\.08, Math\.min\(1/);
assert.match(gameSource, /actor\.stamina >= 22/);
assert.match(gameSource, /boostAiDifficulty\(Math\.max\(0\.08, Math\.min\(1, Number\.isFinite\(cpuSkill\) \? cpuSkill : CPU_SKILL\)\)\)/);
assert.match(gameSource, /getShotStaminaCost\(kind\)/);
assert.match(gameSource, /chanceBase \+= \(actor\.stamina - 60\) \* 0\.0017/);
assert.match(gameSource, /chanceBase -= \(1 - this\.cpuSkill\) \* 0\.18/);
assert.match(gameSource, /chance \*= getShotDistanceMultiplier\(shotDistance\)/);
assert.match(gameSource, /chance \*= 0\.65/);
assert.match(gameSource, /chance = applyShotChanceBalance\(chance, plan\.startX, plan\.hoopX, plan\.value\)/);
assert.match(gameSource, /clamp\(chance, inBackcourt \? 0\.000001 : 0\.03, 0\.97\)/,
  'Live backcourt shots must not keep the old 0.1 percent probability floor.');
assert.match(aiModuleSource, /chance \*= getShotDistanceMultiplier\(distance\)/);
assert.match(aiModuleSource, /applyBackcourtPenalty && inBackcourt \? 0\.000001 : 0\.04/,
  'AI backcourt shot estimates must use the same near-zero probability floor.');
assert.match(gameSource, /actor\.team === 1 \? this\.cpuSkill : TEAMMATE_SKILL/);
assert.match(gameSource, /0\.88 \+ this\.cpuSkill \* 0\.12/);
assert.match(mainSource, /const boostedHomeRoster = applyTeamSynergies\(userRoster, homeSynergies\)/, 'all active home synergies must be applied to temporary match profiles');
assert.match(mainSource, /const boostedAwayRoster = applyTeamSynergies\(opponentRoster, awaySynergies\)/, 'all active away synergies must be applied to temporary match profiles');
assert.match(mainSource, /const activeHomeRoster = mode === 'league' \? boostedHomeRoster : dressRosterForTeam\(boostedHomeRoster, homeTeamId, 'association'\)/, 'non-league modes must keep the selected player roster, apply synergy and use the favorite club kit');
assert.match(mainSource, /const activeAwayRoster = mode === 'league' \? boostedAwayRoster : dressRosterForTeam\(boostedAwayRoster, awayTeamId, 'icon'\)/, 'the opponent roster must keep its kit after synergy is applied');
assert.match(mainSource, /game\.start\(activeHomeRoster, activeAwayRoster, cpuSkill\)/, 'the selected player lineup with its franchise uniform and synergy must enter the match');
assert.match(mainSource, /const level = AI_LEVELS\[practiceAiLevel - 1\] \?\? AI_LEVELS\[3\]/, 'practice difficulty must resolve through the shared League difficulty table');
assert.match(mainSource, /launchMatch\(selectedPlayers, cpuPlayers, level\.skill, 'practice', opponentTeamId\)/, 'practice match must receive the selected AI skill and selected opponent franchise.');
assert.match(mainSource, /id="practice-opponent-team"/, 'practice mode must expose opponent team selection.');
assert.match(mainSource, /getTeamRoster\(teamId, 'icon'\)/, 'practice mode must use the selected franchise representative roster.');
assert.match(mainSource, /id="practice-ai-level"/, 'practice lobby must expose the difficulty selector');
assert.match(mainSource, /localStorage\.setItem\(PRACTICE_AI_LEVEL_STORAGE_KEY/, 'practice difficulty selection must persist');

console.log('Gameplay checks passed: stamina balance, distance-based shooting and backcourt nerf, Q1 intermission/resume, synchronized PVP readiness, and best-of-three Finals.');


// Season awards use accumulated 30-team player stats, actual box scores, and playoffs.
const awardCareer = league.startLeagueSeason(league.createLeagueCareer(), 'NYK');
const awardSeason = awardCareer.season;
assert.ok(awardSeason.playerStats.length > 0, 'AI regular-season box scores must populate player stats before the first user game.');
assert.ok(awardSeason.otherConferenceStandings.length === 15, 'The other conference standings must be simulated for league-wide awards.');
const mikel = awardSeason.playerStats.find((row) => row.name === 'Mikel Brown Jr.');
assert.ok(mikel?.rookie, 'The 2026 first-round rookie flag must survive simulated stat generation.');
assert.equal(mikel.gamesPlayed, 13, 'Same-conference AI rosters should have 13 simulated games before user fixtures are played.');
assert.equal(awardSeason.playerStats.some((row) => row.teamId === 'NYK'), false, 'The user franchise must wait for actual game box scores.');

const fixtureOpponent = awardSeason.fixtures[0].opponentId;
const boxLines = [
  ...league.getTeamRoster('NYK').map((player) => ({
    name: player.name, number: player.number, position: player.position, team: 0,
    box: { points: 15, rebounds: 5, assists: 4, steals: 1, blocks: 1 }
  })),
  ...league.getTeamRoster(fixtureOpponent).map((player) => ({
    name: player.name, number: player.number, position: player.position, team: 1,
    box: { points: 12, rebounds: 4, assists: 3, steals: 1, blocks: 0 }
  }))
];
const actualRecorded = league.applyLeagueResult(awardCareer, [80,72], boxLines);
assert.equal(actualRecorded.recorded, true);
assert.ok(actualRecorded.career.season.playerStats.some((row) => row.teamId === 'NYK' && row.gamesPlayed === 1),
  'The user team player stats must come from the actual game result.');
assert.ok(actualRecorded.career.season.playerStats.some((row) => row.teamId === fixtureOpponent && row.gamesPlayed === 14),
  'The opponent must finish its 14-game regular season after its actual fixture.');

const syntheticAwardsSeason = {
  number: 3, teamId: 'BKN', conference: 'Eastern', stage: 'champion',
  fixtures: [], standings: [], playoffRound: null, series: [], playIn: null,
  nbaChampionTeamId: 'BKN',
  playerStats: [
    { playerKey:'BKN|Mikel Brown Jr.|0', teamId:'BKN', name:'Mikel Brown Jr.', position:'PG', number:0, rookie:true, gamesPlayed:14, points:350, rebounds:70, assists:84, steals:21, blocks:7, wins:10, losses:4 },
    { playerKey:'BOS|Jayson Tatum|0', teamId:'BOS', name:'Jayson Tatum', position:'SF', number:0, rookie:false, gamesPlayed:14, points:420, rebounds:112, assists:56, steals:14, blocks:14, wins:12, losses:2 },
    { playerKey:'LAL|Luka Doncic|77', teamId:'LAL', name:'Luka Doncic', position:'PG', number:77, rookie:false, gamesPlayed:14, points:390, rebounds:98, assists:140, steals:14, blocks:7, wins:8, losses:6 },
    { playerKey:'DEN|Nikola Jokic|15', teamId:'DEN', name:'Nikola Jokic', position:'C', number:15, rookie:false, gamesPlayed:14, points:300, rebounds:168, assists:112, steals:14, blocks:28, wins:11, losses:3 }
  ],
  playoffStats: [
    { playerKey:'BKN|Mikel Brown Jr.|0', teamId:'BKN', name:'Mikel Brown Jr.', position:'PG', number:0, rookie:true, gamesPlayed:8, points:200, rebounds:45, assists:60, steals:14, blocks:5, wins:6, losses:2 }
  ],
  finalsStats: [
    { playerKey:'BKN|Mikel Brown Jr.|0', teamId:'BKN', name:'Mikel Brown Jr.', position:'PG', number:0, rookie:true, gamesPlayed:3, points:81, rebounds:21, assists:30, steals:9, blocks:3, wins:2, losses:1 }
  ]
};
const previousRows = [{
  playerKey:'BKN|Mikel Brown Jr.|0', teamId:'BKN', name:'Mikel Brown Jr.', position:'PG', number:0, rookie:true,
  gamesPlayed:14, points:140, rebounds:42, assists:56, steals:7, blocks:2, wins:5, losses:9
}];
const seasonAwards = league.generateLeagueSeasonAwards(syntheticAwardsSeason, previousRows);
assert.equal(seasonAwards.championTeamId, 'BKN');
assert.ok(seasonAwards.categories.find((item) => item.id === 'mvp')?.winner);
assert.equal(seasonAwards.categories.find((item) => item.id === 'rookie')?.winner?.name, 'Mikel Brown Jr.');
assert.equal(seasonAwards.categories.find((item) => item.id === 'most-improved')?.winner?.name, 'Mikel Brown Jr.');
assert.equal(seasonAwards.finalsMvp?.name, 'Mikel Brown Jr.');
assert.equal(seasonAwards.allNbaTeams.length, 3);
assert.equal(seasonAwards.allDefensiveTeams.length, 2);
assert.ok(seasonAwards.allNbaTeams[0].players.length <= 5);
assert.ok(seasonAwards.allDefensiveTeams[0].players.length <= 5);
console.log('NBA awards checks passed: 30-team player stats, actual game box-score recording, Rookie of the Year, Most Improved, regular-season leaders, All-NBA, All-Defensive and Finals MVP.');


// Every award won by the user's franchise pays 150G once per season. Individual
// categories, Finals MVP and each All-League team selection are separate honors.
const rewardPlayer = seasonAwards.finalsMvp;
assert.ok(rewardPlayer && rewardPlayer.teamId === 'BKN');
const opponentAwardPlayer = {
  ...rewardPlayer,
  playerKey: 'BOS|Derrick White|9',
  teamId: 'BOS',
  name: 'Derrick White'
};
const rewardAwards = {
  ...seasonAwards,
  categories: [
    { id: 'mvp', title: '정규시즌 MVP', winner: rewardPlayer },
    { id: 'dpoy', title: '올해의 수비수', winner: opponentAwardPlayer }
  ],
  finalsMvp: rewardPlayer,
  allNbaTeams: [{ title: '올-NBA 퍼스트 팀', players: [rewardPlayer] }],
  allDefensiveTeams: [{ title: '올-디펜시브 퍼스트 팀', players: [rewardPlayer] }],
  allRookieTeam: [rewardPlayer]
};
const rewardCareer = {
  version: 1, favoriteTeamId: 'BKN', championships: 0, aiLevel: 1, seasonsPlayed: 3,
  season: { ...syntheticAwardsSeason, awards: rewardAwards }
};
const firstSettlement = league.settleSeasonAwardRewards(league.createLeagueCareer(), rewardCareer);
assert.equal(firstSettlement.awardCount, 5, 'Only honors won by the selected franchise should count.');
assert.equal(firstSettlement.rewardGold, 750, 'Each of five franchise honors must pay 150G.');
assert.equal(firstSettlement.career.awardRewardClaims.length, 5);
const repeatedSettlement = league.settleSeasonAwardRewards(firstSettlement.career, rewardCareer);
assert.equal(repeatedSettlement.rewardGold, 0, 'Saving the same season awards again must never pay twice.');
assert.equal(repeatedSettlement.awardCount, 0);
const nextSeasonWithoutAwards = {
  ...rewardCareer,
  seasonsPlayed: 4,
  season: { ...rewardCareer.season, number: 4, awards: undefined }
};
const carriedLedger = league.settleSeasonAwardRewards(firstSettlement.career, nextSeasonWithoutAwards);
const staleSeasonReplay = league.settleSeasonAwardRewards(carriedLedger.career, rewardCareer);
assert.equal(staleSeasonReplay.rewardGold, 0, 'A stale tab replaying a prior season must not re-claim its awards.');
assert.equal(staleSeasonReplay.career.awardRewardClaims.length, 5);
console.log('Season award reward checks passed: franchise-only honors, 150G per honor, and lifetime duplicate-claim protection.');
