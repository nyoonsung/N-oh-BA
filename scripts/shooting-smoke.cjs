const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function loadTypeScript(relativePath) {
  const filename = path.join(process.cwd(), relativePath);
  const source = fs.readFileSync(filename, 'utf8');
  const javascript = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      strict: true
    }
  }).outputText;
  const module = { exports: {} };
  const wrapper = new Function('module', 'exports', 'require', javascript);
  wrapper(module, module.exports, require);
  return module.exports;
}

const playersModule = loadTypeScript('src/players.ts');
const shooting = loadTypeScript('src/shooting.ts');
const roster = [...playersModule.STARTER_PLAYERS, ...playersModule.PLAYERS];

assert.equal(roster.length, 355, 'Expected all 350 roster players and five starters');
const styles = new Set();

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

  const gather = shooting.getShotHandPosition(0, mechanics);
  const set = shooting.getShotHandPosition(mechanics.setEnd, mechanics);
  const release = shooting.getShotHandPosition(mechanics.meterCenter, mechanics);
  assert.equal(gather.height, mechanics.gatherHeight, player.name + ': gather hand height mismatch');
  assert.equal(set.height, mechanics.setPointHeight, player.name + ': set-point hand height mismatch');
  assert.equal(release.height, mechanics.releaseHeight, player.name + ': release hand height mismatch');
  assert.ok(Number.isFinite(gather.forward) && Number.isFinite(set.forward) && Number.isFinite(release.forward),
    player.name + ': hand path must be finite');
}

assert.equal(styles.size, 7, 'Expected all seven signature shot families to be used');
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
assert.match(shootingSource, /export const SHOT_SPRITE_FRAMES = 8/, 'Shot frame count must be centralized');
assert.match(rendererSource, /getShotSpriteFrame\(progress\)/, 'Renderer must select the matching shot frame');
assert.match(physicsSource, /getShotHandPosition\(getShotSpriteProgress\(progress\), mechanics\)/, 'Ball position must use the same quantized shot progress as the sprite');

console.log('Shooting mechanics checks passed: 355 players, seven shot families, release/meter alignment, hand-path endpoints, signature assignments, and sprite/ball integration.');
