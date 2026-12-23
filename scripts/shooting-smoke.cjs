const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const moduleCache = new Map();

function loadTypeScript(relativePath) {
  const filename = path.resolve(process.cwd(), relativePath);
  if (moduleCache.has(filename)) return moduleCache.get(filename).exports;
  const source = fs.readFileSync(filename, 'utf8');
  const javascript = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      strict: true
    }
  }).outputText;
  const module = { exports: {} };
  moduleCache.set(filename, module);
  const localRequire = (request) => {
    if (!request.startsWith('.')) return require(request);
    const dependency = path.resolve(path.dirname(filename), request + '.ts');
    return loadTypeScript(path.relative(process.cwd(), dependency));
  };
  const wrapper = new Function('module', 'exports', 'require', javascript);
  wrapper(module, module.exports, localRequire);
  return module.exports;
}

const playersModule = loadTypeScript('src/players.ts');
const shooting = loadTypeScript('src/shooting.ts');
const constants = loadTypeScript('src/constants.ts');
const { COURT_SCALE } = constants;
const sprites = loadTypeScript('src/pixel-sprite.ts');
const shotMeter = loadTypeScript('src/shot-meter.ts');
const roster = [...playersModule.STARTER_PLAYERS, ...playersModule.PLAYERS];

assert.equal(roster.length, 601, 'Expected all 596 roster players and five starters');
const styles = new Set();
const views = ['side', 'front', 'back'];

for (const player of roster) {
  const mechanics = shooting.getShotMechanics(player);
  styles.add(mechanics.style);

  for (const [key, value] of Object.entries(mechanics)) {
    if (typeof value === 'number') {
      assert.ok(Number.isFinite(value), player.name + ': ' + key + ' must be finite');
    }
  }
  assert.ok(mechanics.releaseAt >= 0.30 && mechanics.releaseAt <= 0.58, player.name + ': release time out of range');
  assert.ok(mechanics.meterCenter >= 0.5 && mechanics.meterCenter <= 0.9, player.name + ': meter center out of range');
  assert.ok(mechanics.dipEnd > 0 && mechanics.dipEnd < mechanics.setEnd, player.name + ': invalid gather/set phase ordering');
  assert.ok(mechanics.setEnd < mechanics.meterCenter && mechanics.meterCenter < 1, player.name + ': invalid set/release phase ordering');
  assert.ok(mechanics.jumpVelocity > 0, player.name + ': jump velocity must be positive');

  const atRelease = shooting.getShotProgress(mechanics.releaseAt, mechanics.releaseAt, mechanics.meterCenter);
  assert.ok(Math.abs(atRelease - mechanics.meterCenter) < 1e-9, player.name + ': animation and green-window release must align');
  const autoRelease = shooting.getShotAutoReleaseTime(mechanics.releaseAt, mechanics.meterCenter);
  assert.ok(Math.abs(shooting.getShotProgress(autoRelease, mechanics.releaseAt, mechanics.meterCenter) - 1) < 1e-9,
    player.name + ': automatic late release must end the meter');
  assert.deepEqual(shooting.getShotMechanics(player), mechanics, player.name + ': signature timing must be deterministic');

  let previousProgress = -1;
  let previousFrame = -1;
  for (let sample = 0; sample <= 100; sample += 1) {
    const elapsed = autoRelease * sample / 100;
    const progress = shooting.getShotProgress(elapsed, mechanics.releaseAt, mechanics.meterCenter);
    const frame = shooting.getShotSpriteFrame(progress);
    assert.ok(progress >= previousProgress, player.name + ': shot meter progress must never move backwards');
    assert.ok(frame >= previousFrame, player.name + ': shot pose frame must never move backwards');
    previousProgress = progress;
    previousFrame = frame;
  }
  assert.ok(Math.abs(previousProgress - 1) < 1e-9, player.name + ': the final shot pose must reach the release frame');

  for (const view of views) {
    for (let frame = 0; frame < shooting.SHOT_SPRITE_FRAMES; frame += 1) {
      const hand = sprites.getShotBallHandOffset(player, view, frame);
      assert.ok(Number.isFinite(hand.x) && Number.isFinite(hand.y), player.name + ': hand coordinates must be finite');
      assert.ok(Math.abs(hand.x) < 32, player.name + ': hand x-coordinate fell outside the sprite body');
      assert.ok(hand.y > 0 && hand.y < 100, player.name + ': hand y-coordinate fell outside expected sprite height');
    }
  }
}

assert.equal(styles.size, 7, 'Expected all seven signature shot families to be used');
const twoPointSkillBonuses = Array.from({ length: 10 }, (_, index) => shooting.getTwoPointSkillBonus(index + 1));
for (let index = 1; index < twoPointSkillBonuses.length; index += 1) {
  assert.ok(twoPointSkillBonuses[index] > twoPointSkillBonuses[index - 1],
    'The independent 2PT skill bonus must rise with each rating.');
}
assert.equal(shooting.getTwoPointSkillBonus(1), -0.16);
assert.equal(shooting.getTwoPointSkillBonus(10), 0.20);
assert.ok(roster.every((player) => player.stats.twoPoint >= 1 && player.stats.twoPoint <= 10),
  'All roster players must have a bounded twoPoint rating.');

const twoPointProximityBonuses = [300, 250, 200, 150, 100].map((distance) => shooting.getTwoPointCloseRangeBonus(distance * COURT_SCALE));
for (let index = 1; index < twoPointProximityBonuses.length; index += 1) {
  assert.ok(twoPointProximityBonuses[index] > twoPointProximityBonuses[index - 1],
    'Two-point jumper accuracy must rise as distance to the hoop falls.');
}
assert.equal(twoPointProximityBonuses[0], 0, 'The three-point line edge must not get a close-range bonus.');
assert.ok(Math.abs(twoPointProximityBonuses[4] - 0.08) < 1e-9,
  'A close two-point jumper must receive the full eight-point proximity bonus.');

const layupChances = [100, 75, 50, 25, 0].map((distance) => shooting.getLayupChanceBase(distance * COURT_SCALE, 7));
for (let index = 1; index < layupChances.length; index += 1) {
  assert.ok(layupChances[index] > layupChances[index - 1],
    'Layup base chance must rise smoothly and monotonically closer to the rim.');
}
assert.ok(layupChances[4] - layupChances[0] >= 0.12,
  'Finishing within a step of the rim must be meaningfully better than a long layup.');
assert.ok(layupChances[0] >= 0.85 && layupChances[4] >= 0.98,
  'Layups must start with a high base chance and become near-automatic directly under the rim.');

const dunkProximityBonuses = [100, 75, 50, 25, 0].map((distance) => shooting.getDunkCloseRangeBonus(distance * COURT_SCALE));
for (let index = 1; index < dunkProximityBonuses.length; index += 1) {
  assert.ok(dunkProximityBonuses[index] > dunkProximityBonuses[index - 1],
    'Dunk base chance must rise as the attacker gets closer to the hoop.');
}
assert.ok(Math.abs(dunkProximityBonuses[4] - 0.06) < 1e-9,
  'A dunk at the rim must receive the full six-point proximity bonus.');

const paintBonuses = [220, 190, 160, 130, 100, 70, 0].map((distance) => shooting.getPaintShotBonus(distance * COURT_SCALE));
for (let index = 1; index < paintBonuses.length; index += 1) {
  assert.ok(paintBonuses[index] > paintBonuses[index - 1], 'Paint shot accuracy must rise as the player gets closer to the rim.');
}
assert.equal(paintBonuses[0], 0, 'Shots outside the paint range must not receive the close-finish bonus.');
assert.ok(Math.abs(paintBonuses[6] - 0.19) < 1e-9, 'A close-range two-point shot must receive the full 19-point paint bonus.');

const threePointBonuses = Array.from({ length: 10 }, (_, index) => shooting.getThreePointSkillBonus(index + 1));
for (let index = 1; index < threePointBonuses.length; index += 1) {
  assert.ok(threePointBonuses[index] > threePointBonuses[index - 1], 'Three-point probability bonus must rise at every rating');
}
assert.ok(threePointBonuses[9] - threePointBonuses[0] >= 0.55,
  'A rating 10 shooter must receive at least a 35-point advantage over rating 1');
assert.equal(shooting.getThreePointSkillBonus(10), 0.28, 'Elite three-point rating must receive its full bonus');
assert.equal(shooting.getThreePointSkillBonus(1), -0.28, 'Weak three-point rating must receive its full penalty');
assert.equal(constants.SHOT_CHANCE_MULTIPLIER, 1.0, 'Normal-court shots must no longer receive the previous global 10% probability reduction.');
const lowSkillZones = shotMeter.getShotMeterZones(300, 1, true);
const eliteSkillZones = shotMeter.getShotMeterZones(300, 10, true);
assert.ok(eliteSkillZones.greenHalf >= lowSkillZones.greenHalf * 5,
  'Elite shooter green window must be at least four times wider than a rating 1 shooter');

const closeTwoPointZones = shotMeter.getShotMeterZones(260 * COURT_SCALE, 8, false);
const perimeterThreePointZones = shotMeter.getShotMeterZones(350 * COURT_SCALE, 8, true);
assert.ok(closeTwoPointZones.greenHalf >= perimeterThreePointZones.greenHalf * 1.8,
  'A close two-point jumper must have a dramatically wider green band than a perimeter three.');
assert.ok(closeTwoPointZones.perfectHalf >= perimeterThreePointZones.perfectHalf * 1.8,
  'A close two-point jumper must have a dramatically wider perfect-release band than a three.');
const twoPointError = closeTwoPointZones.center +
  (closeTwoPointZones.perfectHalf + perimeterThreePointZones.perfectHalf) / 2;
assert.equal(
  shotMeter.getShotTiming(260 * COURT_SCALE, twoPointError, 8, false),
  'perfect',
  'A release error inside the two-point perfect band must receive Perfect.'
);
assert.equal(
  shotMeter.getShotTiming(350 * COURT_SCALE, twoPointError, 8, true),
  'green',
  'The same release error must be less generous from three-point range.'
);
const twoPointGoodError = closeTwoPointZones.center +
  (closeTwoPointZones.greenHalf + perimeterThreePointZones.greenHalf) / 2;
assert.equal(
  shotMeter.getShotTiming(260 * COURT_SCALE, twoPointGoodError, 8, false),
  'green',
  'The larger close two-point band must retain a Good/Green release at a wider timing error.'
);
assert.equal(
  shotMeter.getShotTiming(350 * COURT_SCALE, twoPointGoodError, 8, true),
  'orange',
  'The same wider timing error must fall outside the three-point green band.'
);
const closeTwoPointWindows = [300, 275, 250, 225, 200].map((distance) =>
  shotMeter.getShotMeterZones(distance * COURT_SCALE, 8, false).greenHalf
);
for (let index = 1; index < closeTwoPointWindows.length; index += 1) {
  assert.ok(closeTwoPointWindows[index] > closeTwoPointWindows[index - 1],
    'Two-point green windows must expand monotonically as the shooter moves closer to the basket.');
}
assert.ok(
  shotMeter.getShotMeterZones(260 * COURT_SCALE, 10, false).greenHalf >
    shotMeter.getShotMeterZones(260 * COURT_SCALE, 1, false).greenHalf,
  'Better mid-range shooting skill must still widen the two-point timing window.'
);
assert.equal(shooting.getShotSpriteFrame(-1), 0, 'Shot sprite frames must clamp below zero');
assert.equal(shooting.getShotSpriteFrame(2), 7, 'Shot sprite frames must clamp above the final frame');
const signatureExpectations = {
  'S. Curry': 'one-motion',
  'K. Thompson': 'high-release',
  'R. Allen': 'two-motion',
  'T. Haliburton': 'push-release',
  'D. Nowitzki': 'fadeaway',
  'K. Abdul-Jabbar': 'hook'
};
for (const [name, expected] of Object.entries(signatureExpectations)) {
  const player = roster.find((entry) => entry.name === name);
  assert.ok(player, 'Missing signature player: ' + name);
  assert.equal(shooting.getShotMechanics(player).style, expected, name + ': wrong signature shot family');
}

const shootingSource = fs.readFileSync(path.join(process.cwd(), 'src/shooting.ts'), 'utf8');
const spriteSource = fs.readFileSync(path.join(process.cwd(), 'src/pixel-sprite.ts'), 'utf8');
const rendererSource = fs.readFileSync(path.join(process.cwd(), 'src/renderer.ts'), 'utf8');
const physicsSource = fs.readFileSync(path.join(process.cwd(), 'src/physics.ts'), 'utf8');
assert.match(spriteSource, /shoot:\s*SHOT_SPRITE_FRAMES/, 'Sprite system must use the shared shot frame count');
assert.match(spriteSource, /frame \/ \(POSE_FRAMES\.shoot - 1\)/, 'Sprite pose must interpolate across shot frames');
assert.match(spriteSource, /export function getShotBallHandOffset/, 'Pixel-sprite must expose its actual ball-hand joint');
assert.match(shootingSource, /export const SHOT_SPRITE_FRAMES = 8/, 'Shot frame count must be centralized');
assert.match(rendererSource, /getShotSpriteFrame\(progress\)/, 'Renderer must select the matching shot frame');
assert.match(physicsSource, /getShotBallHandOffset\(owner\.profile, owner\.view, frame\)/, 'Physics must attach the ball to the rendered hand joint');
const gameSource = fs.readFileSync(path.join(process.cwd(), 'src/game.ts'), 'utf8');
const aiSource = fs.readFileSync(path.join(process.cwd(), 'src/ai.ts'), 'utf8');
assert.match(aiSource, /screener\.aiMode = 'screen'/, 'AI must initiate coordinated high-screen actions.');
assert.match(aiSource, /actor\.aiMode = 'use-screen'/, 'AI ball handlers must actively use a teammate screen.');
assert.match(aiSource, /actor\.aiMode = 'roll'/, 'AI screeners must roll toward the basket after setting the screen.');
assert.match(aiSource, /actor\.aiMode = 'cut'/, 'AI wings must make occasional back-door cuts.');
assert.match(aiSource, /helpDefenders >= 2/, 'AI ball handlers must recognize help defense and kick the ball out.');
assert.match(aiSource, /receiver\.aiMode === 'cut' \|\| receiver\.aiMode === 'roll'/, 'AI must recognize cutters and rollers as pass targets.');
assert.match(aiSource, /shooterSkill >= 6/, 'AI must consider capable six-plus rated perimeter shooters rather than only seven-plus shooters.');
assert.match(gameSource, /chance \+= getThreePointSkillBonus\(threePointSkill\)/, "Live 3PT results must apply the player's stat bonus");
assert.match(gameSource, /getLayupChanceBase\(dist, dunkRating\)/, 'Live layups must use a smooth proximity-based finishing curve.');
assert.match(gameSource, /getDunkCloseRangeBonus\(dist\)/, 'Live dunks must gain accuracy closer to the rim.');
assert.match(gameSource, /getTwoPointSkillBonus\(twoPointSkill\)/, 'Live 2PT jumpers must use their independent rating.');
assert.match(gameSource, /getTwoPointCloseRangeBonus\(shotDistance\)/, 'Live 2PT jumpers must improve as the shooter moves inside the arc.');
assert.match(gameSource, /stats\.twoPoint \+ fire/, 'The 2PT shot meter must read the twoPoint stat.');
assert.doesNotMatch(gameSource, /\(actor\.profile\.stats\.threePoint \+ actor\.profile\.stats\.dunk\) \/ 2/,
  'Two-point jumpers must not average 3PT and Dunk.');
assert.match(aiSource, /getLayupChanceBase\(distance, Math\.min\(10, stats\.dunk \+ fire\)\)/, 'AI layup estimates must use the same smooth distance curve.');
assert.match(aiSource, /getTwoPointSkillBonus\(twoPointSkill\)/, 'AI must use the independent 2PT rating.');
assert.match(aiSource, /stats\.twoPoint \+ fire/, 'AI must use twoPoint and its on-fire bonus.');
assert.match(aiSource, /getTwoPointCloseRangeBonus\(distance\)/, 'AI two-point estimates must include the same close-range reward.');
assert.match(gameSource, /chance = applyShotChanceBalance\(chance, plan\.startX, plan\.hoopX, plan\.value\)/,
  'Live user and AI shots must use the shared accuracy and backcourt rules.');
assert.match(gameSource, /getMissShotAim\(actor\.x, actor\.y, hoop\.x, hoop\.y, missDistance, along, lateral\)/,
  'Misses must be aimed outside the scoring cylinder rather than inside the rim.');
assert.match(gameSource, /plan\.chanceBase \* SHOT_CHANCE_MULTIPLIER \+ 0\.09/,
  'Dunks must receive the increased close-finish make-rate bonus after the shared chance multiplier.');
assert.match(gameSource, /plan\.kind === 'layup' \? 0\.06 : 0\.055/,
  'Live layups and two-point jumpers must receive additional finishing accuracy.');
assert.match(gameSource, /plan\.value === 2 && !inBackcourt/, 'Close two-point accuracy bonuses must not weaken the own-half shot penalty.');
assert.match(aiSource, /value === 2 && !inBackcourt/, 'AI shot estimates must keep own-half two-point attempts at desperation-shot odds.');
assert.match(gameSource, /getPaintShotBonus\(shotDistance\)/,
  'Live paint jumpers must receive the dedicated close-range scoring bonus.');
assert.match(aiSource, /getPaintShotBonus\(distance\)/,
  'AI evaluations must include the same paint scoring bonus.');
assert.match(aiSource, /distance < 100 \* COURT_SCALE \? 0\.06 : 0\.055/,
  'AI estimates must apply the same close two-point finishing boost as live shots.');
assert.match(aiSource, /getThreePointSkillBonus\(threePointSkill\)/, 'AI shot evaluation must use the same 3PT stat curve');
assert.match(aiSource, /applyShotChanceBalance\(chance, shooter\.x, hoopX, value\)/,
  'AI shot evaluation must use the same shared accuracy/backcourt balance.');
assert.match(gameSource, /clamp\(chance, inBackcourt \? 0\.000001 : 0\.03, 0\.97\)/, 'Live backcourt attempts must not receive a generous probability floor');
assert.match(aiSource, /applyBackcourtPenalty && inBackcourt \? 0\.000001 : 0\.04/, 'AI must not inflate backcourt shot odds with a probability floor');
assert.match(gameSource, /updateHeldBall\(ball, actor\);\s*actor\.shot = null;/, 'Ball must be snapped to the live hand pose immediately before release');

console.log('Shooting checks passed: 601 players, seven shot families, shot animation alignment, all player views, steep 3PT rating curve, skill-scaled meter windows, AI/live probability consistency, and exact ball/hand attachment.');
