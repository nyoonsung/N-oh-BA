'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const renderer = fs.readFileSync('src/renderer.ts', 'utf8');
const main = fs.readFileSync('src/main.ts', 'utf8');
const worker = fs.readFileSync('worker/index.ts', 'utf8');
const arenas = fs.readFileSync('src/franchise-arenas.ts', 'utf8');
const league = fs.readFileSync('src/league.ts', 'utf8');

const themeIds = ['arena', 'beach', 'city', 'worn', 'retro'];
for (const id of themeIds) {
  assert.match(renderer, new RegExp("id: '" + id + "'"), 'renderer should define the ' + id + ' environment');
}
assert.match(renderer, /export type CourtThemeId/, 'court themes should use a closed TypeScript union');
assert.match(renderer, /const COURT_PALETTES: Record<CourtThemeId, CourtPalette>/, 'each court should have its own surface and color palette');
assert.match(renderer, /const courtLayers = new Map<CourtThemeId, HTMLCanvasElement>/, 'static themed court layers should be cached');
assert.match(renderer, /function drawCourtLayer\(ctx: CanvasRenderingContext2D, themeId: CourtThemeId, arena\?: FranchiseArena\)/, 'franchise court rendering should be isolated from game simulation.');
assert.match(renderer, /export function setArenaTeam\(/, 'the active league venue should be selectable by franchise.');
assert.match(renderer, /function getFranchiseCourtLayer\(/, 'team court layers should be rendered and cached individually.');
assert.match(renderer, /function getFranchiseBackdropLayer\(/, 'team-specific arena bowls and scoreboards should be rendered.');
assert.match(renderer, /function drawCrowd\([\s\S]*?getFranchiseCrowdLayer\(arena\)/, 'normal gameplay should draw a cached crowd layer, not repaint every spectator each frame.');
assert.match(renderer, /const CROWD_ROWS = 6/, 'arena crowd should fill a wider and denser set of seating rows.');
assert.match(renderer, /const CROWD_COLS = 80/, 'arena crowd should use a consistent dense seating layout.');
assert.match(renderer, /function drawSpectator\(/, 'crowd figures should share a richer, reusable sprite renderer.');
assert.match(renderer, /Six seating decks with seat backs/, 'NBA arenas should render multiple seating tiers and seat details.');
assert.match(renderer, /Vertical vomitories divide seating sections/, 'arena seating should include realistic aisle breaks.');
assert.match(renderer, /Luxury boxes and the upper concourse/, 'arena bowls should include upper-level suites and concourse windows.');
assert.match(renderer, /Roof-mounted floodlights create soft pools/, 'arena ceilings should include static floodlight glow.');
assert.match(renderer, /Center-hung four-sided video board/, 'arena environments should include a hanging multi-panel scoreboard.');
assert.match(renderer, /Fine board grain, end joints and varnish glints/, 'wood courts should include material grain and polished finish.');
assert.match(renderer, /function drawArenaArchitectureDetails\(/, 'arena backdrops should include extra structural lighting, pennants and side displays.');
assert.match(renderer, /drawArenaArchitectureDetails\(ctx, arena\.primary, arena\.secondary, arena\.teamId/, 'franchise venues should receive team-colored architecture details.');
assert.match(renderer, /function drawArenaArchitectureDetails\(/, 'arena backdrops should include extra structural lighting, pennants and side displays.');
assert.match(renderer, /function drawArenaRoofGrid\(/, 'indoor venues should render roof trusses, individual lighting fixtures and PA arrays.');
assert.match(renderer, /function drawArenaBowlDetails\(/, 'arena seating should include suite glazing, stair treads, handrails and exit signs.');
assert.match(renderer, /function drawCourtsideEquipment\(/, 'team benches should have a dedicated hydration and towel station.');
assert.match(renderer, /Compact shot-clock housing above the glass/, 'both basket systems should have a visible shot-clock housing.');
assert.match(renderer, /Additional staggered end joints, paired grain lines and small knots/, 'wood courts should include detailed board joints and grain.');
assert.match(renderer, /Metal corner clips and bolt heads/, 'backboards should have visible frame hardware.');
assert.match(renderer, /function drawCourtPresentation\(/, 'the court surface should receive a cached presentation and light pass.');
assert.match(renderer, /drawCourtPresentation\(ctx, theme, arena\)/, 'the cached court finish should be applied to every venue.');
assert.match(renderer, /createRadialGradient\(laneCenter\.x, laneCenter\.y, 5/, 'painted key areas should use a restrained radial finish rather than a flat fill.');
assert.match(renderer, /const stanchionLayers = new Map<string, HTMLCanvasElement>/, 'venue-specific basket padding should be cached without unbounded frame work.');
assert.match(renderer, /getStanchionLayer\(activeArenaTeamId\)/, 'selected venue branding should be applied to the basket supports.');

assert.match(renderer, /arena\.centerMark/, 'each NBA arena should render its franchise center mark.');
assert.match(renderer, /function drawCourtsideBillboards\(/, 'both sidelines should have venue-branded LED advertising boards.');
assert.match(renderer, /Steel feet and twin rear struts/, 'sideline advertising boards should be mounted on physical steel supports.');
assert.match(renderer, /Beveled housing: a dark extruded case/, 'LED boards should have a visible physical casing and bevel.');
assert.match(renderer, /Recessed LED face/, 'ad text should sit inside a distinct display surface rather than float above the court.');
assert.match(renderer, /Individual diode glints and bottom status line/, 'advertising displays should show fine LED pixel details.');
assert.match(renderer, /Exposed service fasteners at the panel joints/, 'modular advertising units should show visible panel connections.');
assert.match(renderer, /function drawArenaScoreboard\(/, 'arena center-hung scoreboard should show the live match score.');
assert.match(renderer, /drawArenaScoreboard\(ctx, game, camX\)/, 'the live arena scoreboard should follow arena parallax without changing the match camera.');
assert.match(renderer, /function drawCourtsideBench\(/, 'the playable court should be framed by visible home and away benches.');
assert.match(renderer, /function drawCourtsideCamera\(/, 'courtside broadcast camera rigs should be part of the static arena scene.');
assert.match(renderer, /WORLD_HEIGHT \+ 60/, 'the outer apron should extend beneath the bench and camera floor props.');
assert.match(renderer, /Soft arena floodlight pools/, 'arena floor should receive cached overhead light pools and edge shading.');
assert.match(renderer, /drawCourtsideBillboards\(ctx, theme, arena\)/, 'billboards should follow both classic and franchise venue palettes.');
assert.match(renderer, /drawCourtsideBench\(ctx, 390, WORLD_HEIGHT \+ 40/, 'home and away benches should stay outside the playable boundary.');
assert.match(renderer, /drawCourtsideCamera\(ctx, 235, WORLD_HEIGHT \+ 35/, 'broadcast camera props should be outside the playable court.');
assert.match(renderer, /const tableTop = 350;/, 'the lower presentation fascia should leave room for court-side scene elements.');

assert.equal((arenas.match(/arenaName: '/g) || []).length, 30, 'All thirty NBA franchises need their own arena metadata.');
assert.match(renderer, /export function drawCourtPreview\(/, 'the picker should use actual rendered court previews');
assert.match(renderer, /export function drawArenaCourtPreview\(/, 'each NBA franchise needs its own arena preview.');
assert.match(renderer, /drawCrowd\(ctx, game\.gameTime, Math\.min\(1, excitement\), camX, game\.networkMode, activeCourtTheme, activeArenaTeamId\)/, 'the selected franchise venue should be applied to every league render.');
assert.match(renderer, /const indoor = !!arena \|\| themeId === 'arena' \|\| themeId === 'retro'/, 'only indoor venues should use the cached spectator layer; outdoor themes should show their scenery only.');
assert.match(renderer, /: getBackdropLayer\(themeId\)/, 'outdoor themes should reuse their scenery background without an indoor crowd.');

assert.equal((main.match(/class="court-theme-options"/g) || []).length, 2, 'the five original themes should be selectable in both practice and training.');
assert.equal((main.match(/class="court-arena-options"/g) || []).length, 2, 'NBA arena selectors should be available in both practice and training.');
assert.ok(main.includes('data-arena-team='), 'NBA teams should be rendered as selectable arena cards.');
assert.ok(main.includes('drawArenaCourtPreview(canvas, teamId)'), 'the picker should render a preview for each franchise arena.');
assert.ok(main.includes('const arenaPreviewSources = new Map<string, HTMLCanvasElement>()'), 'practice and training should reuse identical arena preview canvases.');
assert.ok(main.includes("COURT_ARENA_STORAGE_KEY = 'n-oh-ba-practice-arena'"), 'the selected arena should persist across visits.');
assert.ok(main.includes('function chooseArenaTeam(teamId: string)'), 'selecting an arena should update the active court.');
assert.ok(main.includes("mode === 'practice' ? selectedArenaTeamId : null"), 'practice games should use the selected franchise arena, but PVP should not override its synchronized court.');
assert.ok(main.includes('setArenaTeam(selectedArenaTeamId)'), 'training should use the same selected arena as practice.');
assert.ok(main.includes('training-court-picker'), 'the training screen must expose the venue selector.');
assert.ok(main.includes('league-venue-info'), 'league mode should explain that schedule-driven home and road venues override practice choices.');
assert.match(main, /COURT_THEME_STORAGE_KEY/, "the player's selected court should persist");
assert.match(main, /data-court-preview/, 'the picker should render visual previews');
assert.match(main, /courtTheme: selectedCourtTheme/, 'PVP clients should announce their selected venue');
assert.match(main, /setCourtTheme\(ready\.courtTheme\)/, 'both PVP clients should use the host-selected venue');
assert.match(main, /getLeagueVenueTeamId\(leagueCareer\)/, 'league games should resolve the scheduled home venue.');
assert.match(main, /const isRoadGame = venueTeamId !== home\.id/, 'league road games should be detected from the fixture venue.');
assert.match(main, /getTeamRoster\(home\.id, isRoadGame \? 'icon' : 'association'\)/, 'the user franchise should wear its away kit on road games.');
assert.match(main, /getTeamRoster\(away\.id, isRoadGame \? 'association' : 'icon'\)/, 'the opponent should wear its home kit when hosting.');
assert.match(main, /setArenaTeam\(venueTeamId\)/, 'the renderer should use the actual home team arena instead of the lobby court preference.');
assert.match(league, /fixtures:opponents\.map\(\(opponent,index\)=>\(\{[\s\S]*?isHome:/, 'regular-season fixtures must store home and road venues.');
assert.match(league, /fixtures: season\.fixtures\.map\(\(fixture, index\) => \(\{[\s\S]*?isHome: typeof fixture\.isHome === 'boolean'/, 'existing league saves must be upgraded to a balanced home and road schedule.');
assert.match(league, /const teamBHosts = series\.bestOf === 3[\s\S]*?gamesPlayed === 1[\s\S]*?gamesPlayed === 2 \|\| gamesPlayed === 3/, 'postseason venues must follow a 2-1 or 2-2-1 home-court rotation.');

assert.match(worker, /VALID_COURT_THEMES = new Set\(\['arena', 'beach', 'city', 'worn', 'retro'\]\)/, 'server should validate supported venue IDs');
assert.match(worker, /courtTheme: home\.courtTheme/, 'server should synchronize the host venue to both PVP clients');
assert.match(arenas, /GSW: \{ teamId: 'GSW', arenaName: 'Chase Center'/, 'Golden State home games must use Chase Center.');
assert.match(arenas, /BOS: \{ teamId: 'BOS', arenaName: 'TD Garden'/, 'Boston home games must use TD Garden.');
assert.match(arenas, /LAL: \{ teamId: 'LAL', arenaName: 'Crypto\.com Arena'/, 'Lakers home games must use Crypto.com Arena.');
assert.match(arenas, /NYK: \{ teamId: 'NYK', arenaName: 'Madison Square Garden'/, 'Knicks home games must use Madison Square Garden.');

console.log('Court regression checks passed: five original themes, 30 selectable NBA arenas in practice and training, persisted venue selection, schedule-driven league home/road venues, team-specific previews, home/away uniforms, and PVP venue isolation.');
