const assert = require('node:assert/strict');
const fs = require('node:fs');

const mainPath = process.argv[2] || 'src/main.ts';
const source = fs.readFileSync(mainPath, 'utf8');
const frameStart = source.indexOf('function frame(timestamp: number): void {');
assert.notEqual(frameStart, -1, 'Main frame loop must exist.');
const nextSection = source.indexOf('// Player and gold trading', frameStart);
assert.notEqual(nextSection, -1, 'Frame loop section boundary must exist.');
const frame = source.slice(frameStart, nextSection);

const resultHandlerAt = source.indexOf('function handleCompletedMatch(): boolean {');
const resultCall = frame.indexOf('if (handleCompletedMatch()) return;');
const playingGuard = frame.indexOf('if (!isGamePlaying()) {');
assert.ok(resultHandlerAt >= 0, 'A dedicated completed-match handler must exist.');
assert.ok(resultCall >= 0, 'The frame loop must call the completed-match handler.');
assert.ok(playingGuard > resultCall,
  'Completed matches must be handled before the playing-state guard stops the loop.');
const resultHandlerEnd = source.indexOf('\nfunction ', resultHandlerAt + 10);
const resultHandler = source.slice(resultHandlerAt, resultHandlerEnd);
assert.ok(resultHandler.includes("completedGame.state !== 'result'"),
  'The dedicated handler must detect the engine result state.');
assert.ok(resultHandler.includes('renderResult(completedGame.result)'),
  'The result screen and reward flow must run when the engine reaches result state.');
assert.ok(resultHandler.includes('stopFrameLoop()'),
  'The animation loop must stop after the result screen has been handled.');

const renderResultAt = source.indexOf('function renderResult(result: MatchResult): void {');
assert.notEqual(renderResultAt, -1, 'Result handler must exist.');
const renderResult = source.slice(renderResultAt, source.indexOf('\nfunction ', renderResultAt + 10));
assert.ok(renderResult.includes('if (showResult) return;'),
  'Result handling must be idempotent to prevent duplicate rewards.');
assert.ok(renderResult.includes('awardMatchGold(outcome)'),
  'A completed non-PVP match must continue through the reward path.');

console.log('Match-end tests passed: result state is handled before the frame-loop exit and rewards remain one-shot.');
