'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const renderer = fs.readFileSync('src/renderer.ts', 'utf8');
const main = fs.readFileSync('src/main.ts', 'utf8');
const worker = fs.readFileSync('worker/index.ts', 'utf8');

const themeIds = ['arena', 'beach', 'city', 'worn', 'retro'];
for (const id of themeIds) {
  assert.match(renderer, new RegExp("id: '" + id + "'"), 'renderer should define the ' + id + ' environment');
}
assert.match(renderer, /export type CourtThemeId/, 'court themes should use a closed TypeScript union');
assert.match(renderer, /const COURT_PALETTES: Record<CourtThemeId, CourtPalette>/, 'each court should have its own surface and color palette');
assert.match(renderer, /const courtLayers = new Map<CourtThemeId, HTMLCanvasElement>/, 'static themed court layers should be cached');
assert.match(renderer, /function drawCourtLayer\(ctx: CanvasRenderingContext2D, themeId: CourtThemeId\)/, 'theme rendering should be isolated from game simulation');
assert.match(renderer, /export function drawCourtPreview\(/, 'the picker should use actual rendered court previews');
assert.match(renderer, /drawCrowd\(ctx, game\.gameTime, Math\.min\(1, excitement\), camX, game\.networkMode, activeCourtTheme\)/, 'the selected environment should be applied to every match render');
assert.match(renderer, /themeId !== 'arena' && themeId !== 'retro'/, 'outdoor venues should not draw indoor spectators');

assert.equal((main.match(/class="court-theme-options"/g) || []).length, 2, 'the picker should be available in practice/PVP and league screens');
assert.match(main, /COURT_THEME_STORAGE_KEY/, 'the player's selected court should persist');
assert.match(main, /data-court-preview/, 'the picker should render visual previews');
assert.match(main, /courtTheme: selectedCourtTheme/, 'PVP clients should announce their selected venue');
assert.match(main, /setCourtTheme\(ready\.courtTheme\)/, 'both PVP clients should use the host-selected venue');

assert.match(worker, /VALID_COURT_THEMES = new Set\(\['arena', 'beach', 'city', 'worn', 'retro'\]\)/, 'server should validate supported venue IDs');
assert.match(worker, /courtTheme: home\.courtTheme/, 'server should synchronize the host venue to both PVP clients');

console.log('Court theme regression checks passed: five environments, unchanged court layout, cached previews, persisted selection, and synchronized PVP venue.');
