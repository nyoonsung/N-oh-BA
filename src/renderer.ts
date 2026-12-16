import {
  BACKBOARD_HALF_WIDTH, BACKBOARD_OFFSET, BACKBOARD_Z_MAX, BACKBOARD_Z_MIN, BALL_RADIUS, COURT_CENTER_X, COURT_CENTER_Y, COURT_SCALE, COURT_SCREEN_LEFT,
  COURT_SCREEN_SPAN, COURT_SCREEN_TOP, COURT_SCREEN_WIDTH, HOOPS, LANE_HALF_WIDTH, LANE_LENGTH, RIM_RADIUS, RIM_Z, SCENE_WIDTH, TEAM_COLORS, THREE_POINT_CORNER_Y,
  THREE_POINT_RADIUS, VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH, Z_SCALE, clamp, formatClock
} from './constants';
import { drawPixelText } from './pixel-font';
import type { GameEngine } from './game';
import type { Actor } from './physics';
import { localizePlayerName } from './localization';
import { getShotMeterZones } from './shot-meter';
import { getShotMechanics, getShotProgress, getShotSpriteFrame } from './shooting';
import { DUNK_SPRITE_FRAMES, getDunkAnimationFrame } from './dunking';
import { getBuzzerZoom } from './buzzer-replay';
import { getDeterministicCameraShake } from './pvp-sync';
import { getFranchiseArena, type FranchiseArena } from './franchise-arenas';
import { ANCHOR_X, ANCHOR_Y, BALL_ANCHOR, getBallSprite, getPlayerSprite, type SpritePose } from './pixel-sprite';

// ---------------------------------------------------------------------------
// Projection

function depthFactor(y: number): number {
  return y / WORLD_HEIGHT;
}

export function worldX(x: number, y = WORLD_HEIGHT / 2): number {
  const depth = depthFactor(y);
  const left = COURT_SCREEN_LEFT - 14 * depth;
  const right = COURT_SCREEN_LEFT + COURT_SCREEN_WIDTH + 14 * depth;
  return left + (x / WORLD_WIDTH) * (right - left);
}

export function worldY(y: number, z = 0): number {
  return COURT_SCREEN_TOP + depthFactor(y) * COURT_SCREEN_SPAN - z * Z_SCALE;
}

function pt(x: number, y: number, z = 0): { x: number; y: number } {
  return { x: worldX(x, y), y: worldY(y, z) };
}

function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
}

function polygon(ctx: CanvasRenderingContext2D, points: Array<[number, number]>, z = 0): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => {
    const p = pt(x, y, z);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
}

function polyline(ctx: CanvasRenderingContext2D, points: Array<[number, number]>): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => {
    const p = pt(x, y);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
}

function arcPoints(cx: number, cy: number, r: number, a0: number, a1: number, steps = 40): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = a0 + (a1 - a0) * i / steps;
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
}

// ---------------------------------------------------------------------------
export const COURT_THEMES = [
  { id: 'arena', name: '네온 실내 체육관', tagline: '광택 원목 · 관중석 · 전광판' },
  { id: 'beach', name: '해변 코트', tagline: '모래빛 바닥 · 바다 · 야자수' },
  { id: 'city', name: '도시 야외 코트', tagline: '야간 스카이라인 · 콘크리트 · 네온' },
  { id: 'worn', name: '낡은 우레탄 구장', tagline: '바랜 고무 바닥 · 금 간 라인 · 철망' },
  { id: 'retro', name: '레트로 체육관', tagline: '짙은 원목 · 오래된 관중석 · 빈티지' }
] as const;

export type CourtThemeId = typeof COURT_THEMES[number]['id'];
export const DEFAULT_COURT_THEME: CourtThemeId = 'arena';

interface CourtPalette {
  surface: 'wood' | 'sand' | 'concrete' | 'rubber' | 'retro';
  floorBase: string;
  floorTones: string[];
  apron: string;
  apronStripe: string;
  wall: string;
  wallAccent: string;
  ledA: string;
  ledB: string;
  lines: string;
  laneHome: string;
  laneAway: string;
  centerFill: string;
  centerText: string;
  table: string;
  tableAccent: string;
  seam: string;
}

const COURT_PALETTES: Record<CourtThemeId, CourtPalette> = {
  arena: {
    surface: 'wood', floorBase: '#d9a86c', floorTones: ['#dcae72', '#d4a265', '#e0b57b', '#d8a96d'],
    apron: '#23345a', apronStripe: '#2d4372', wall: '#121a2d', wallAccent: '#34456b',
    ledA: '#1f2c4a', ledB: '#24345a', lines: '#fbf5e6', laneHome: '#b8424c', laneAway: '#3c6fc4',
    centerFill: 'rgba(37,56,96,0.85)', centerText: '#ffd45b', table: '#0d1324', tableAccent: '#c79b52', seam: 'rgba(120,74,36,0.35)'
  },
  beach: {
    surface: 'sand', floorBase: '#d9bd83', floorTones: ['#e5cb95', '#d7b77b', '#e9d09a', '#d2b477'],
    apron: '#247b86', apronStripe: '#55c2bd', wall: '#14566b', wallAccent: '#54c3c1',
    ledA: '#287b87', ledB: '#165d70', lines: '#fff9df', laneHome: 'rgba(20,145,151,0.68)', laneAway: 'rgba(236,133,91,0.62)',
    centerFill: 'rgba(22,139,148,0.30)', centerText: '#fff5cf', table: '#174d58', tableAccent: '#f5ce83', seam: 'rgba(137,104,57,0.22)'
  },
  city: {
    surface: 'concrete', floorBase: '#55575c', floorTones: ['#5d6065', '#505359', '#62646a', '#55585d'],
    apron: '#252b35', apronStripe: '#16a9be', wall: '#121a26', wallAccent: '#19bfd0',
    ledA: '#153746', ledB: '#39264b', lines: '#f4e5b5', laneHome: 'rgba(197,65,91,0.62)', laneAway: 'rgba(28,155,180,0.58)',
    centerFill: 'rgba(12,30,42,0.52)', centerText: '#73e2e5', table: '#101721', tableAccent: '#e4a94f', seam: 'rgba(15,20,27,0.4)'
  },
  worn: {
    surface: 'rubber', floorBase: '#51776b', floorTones: ['#5c8174', '#496e64', '#557b6e', '#4b7065'],
    apron: '#77786f', apronStripe: '#a6a18c', wall: '#39463f', wallAccent: '#8b927e',
    ledA: '#56675b', ledB: '#6a715f', lines: '#e7dfb6', laneHome: 'rgba(192,112,75,0.48)', laneAway: 'rgba(76,125,159,0.45)',
    centerFill: 'rgba(50,77,68,0.48)', centerText: '#f1e4b8', table: '#343b37', tableAccent: '#a59b78', seam: 'rgba(31,53,47,0.34)'
  },
  retro: {
    surface: 'retro', floorBase: '#9a6548', floorTones: ['#a66e4e', '#925b41', '#ad7655', '#9d6749'],
    apron: '#51352f', apronStripe: '#855044', wall: '#291e25', wallAccent: '#6e4a3d',
    ledA: '#503329', ledB: '#644336', lines: '#f3e6c8', laneHome: '#b66b4d', laneAway: '#527d91',
    centerFill: 'rgba(83,49,43,0.48)', centerText: '#f8d995', table: '#241b1c', tableAccent: '#c18a59', seam: 'rgba(54,29,21,0.38)'
  }
};

let activeCourtTheme: CourtThemeId = DEFAULT_COURT_THEME;
let activeArenaTeamId: string | null = null;
const courtLayers = new Map<CourtThemeId, HTMLCanvasElement>();
const pvpCrowdLayers = new Map<CourtThemeId, HTMLCanvasElement>();
const franchiseCourtLayers = new Map<string, HTMLCanvasElement>();
const franchiseCrowdLayers = new Map<string, HTMLCanvasElement>();
const franchiseBackdropLayers = new Map<string, HTMLCanvasElement>();

const CROWD_SHIRTS = ['#e8505b', '#f2c14e', '#57b8a8', '#5b8de0', '#e9e4d8', '#c97bb8', '#f08a4b', '#3c4b6b'];
const CROWD_SKIN = ['#f1c5a0', '#dea672', '#c68a58', '#9a6137', '#6c4429'];
const CROWD_ROWS = 6;
const CROWD_COLS = 80;

let softShadowSprite: HTMLCanvasElement | null = null;
let ballGlowSprite: HTMLCanvasElement | null = null;
let rimGlowSprite: HTMLCanvasElement | null = null;
let scoreFlashSprite: HTMLCanvasElement | null = null;

function getSoftShadowSprite(): HTMLCanvasElement {
  if (softShadowSprite) return softShadowSprite;
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 18;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const gradient = ctx.createRadialGradient(24, 9, 1, 24, 9, 23);
  gradient.addColorStop(0, 'rgba(9,13,20,0.54)');
  gradient.addColorStop(0.46, 'rgba(13,17,23,0.26)');
  gradient.addColorStop(1, 'rgba(13,17,23,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  softShadowSprite = canvas;
  return canvas;
}

function getBallGlowSprite(): HTMLCanvasElement {
  if (ballGlowSprite) return ballGlowSprite;
  const canvas = document.createElement('canvas');
  canvas.width = 40;
  canvas.height = 40;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const gradient = ctx.createRadialGradient(20, 20, 1, 20, 20, 19);
  gradient.addColorStop(0, 'rgba(255,239,184,0.52)');
  gradient.addColorStop(0.34, 'rgba(255,174,78,0.26)');
  gradient.addColorStop(0.72, 'rgba(255,124,53,0.09)');
  gradient.addColorStop(1, 'rgba(255,124,53,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ballGlowSprite = canvas;
  return canvas;
}

function getRimGlowSprite(): HTMLCanvasElement {
  if (rimGlowSprite) return rimGlowSprite;
  const canvas = document.createElement('canvas');
  canvas.width = 56;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const gradient = ctx.createRadialGradient(28, 15, 1, 28, 15, 27);
  gradient.addColorStop(0, 'rgba(255,237,170,0.55)');
  gradient.addColorStop(0.36, 'rgba(255,166,74,0.24)');
  gradient.addColorStop(1, 'rgba(255,134,59,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  rimGlowSprite = canvas;
  return canvas;
}

function getScoreFlashSprite(): HTMLCanvasElement {
  if (scoreFlashSprite) return scoreFlashSprite;
  const canvas = document.createElement('canvas');
  canvas.width = VIEW_WIDTH;
  canvas.height = VIEW_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const gradient = ctx.createRadialGradient(
    VIEW_WIDTH / 2, VIEW_HEIGHT * 0.43, 16,
    VIEW_WIDTH / 2, VIEW_HEIGHT * 0.43, VIEW_WIDTH * 0.62
  );
  gradient.addColorStop(0, 'rgba(255,248,215,0.48)');
  gradient.addColorStop(0.34, 'rgba(255,211,127,0.20)');
  gradient.addColorStop(0.72, 'rgba(255,156,82,0.055)');
  gradient.addColorStop(1, 'rgba(255,156,82,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  scoreFlashSprite = canvas;
  return canvas;
}

const spectators = Array.from({ length: CROWD_ROWS * CROWD_COLS }, (_, i) => {
  const row = Math.floor(i / CROWD_COLS);
  const col = i % CROWD_COLS;
  return {
    index: i,
    x: 5 + col * 11.5 + Math.floor(col / 20) * 1.5 + Math.sin(i * 7.7) * 1.3,
    y: 21 + row * 10.6 + Math.sin(i * 2.3) * 0.45,
    row,
    shirt: CROWD_SHIRTS[(i * 5 + row * 3) % CROWD_SHIRTS.length],
    skin: CROWD_SKIN[(i * 7 + 2) % CROWD_SKIN.length],
    hair: ['#1d1716', '#3b2a22', '#6b4a2e', '#c49a5c', '#1d1716'][(i * 3) % 5],
    phase: (i * 0.73) % 6.28,
    empty: (i * 37) % 31 === 0 || col % 20 === 19
  };
});

let backdropLayers = new Map<CourtThemeId, HTMLCanvasElement>();
const BACKDROP_WIDTH = 940;

export function setCourtTheme(themeId: CourtThemeId): void {
  if (!COURT_THEMES.some((theme) => theme.id === themeId)) return;
  activeCourtTheme = themeId;
}

export function getCourtTheme(): CourtThemeId {
  return activeCourtTheme;
}

export function setArenaTeam(teamId: string | null | undefined): void {
  activeArenaTeamId = getFranchiseArena(teamId) ? String(teamId) : null;
}

export function getArenaTeamId(): string | null {
  return activeArenaTeamId;
}

function rgbaFromHex(hex: string, alpha: number): string {
  const value = hex.replace('#', '');
  if (!/^[a-f0-9]{6}$/i.test(value)) return `rgba(80,100,130,${alpha})`;
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function franchiseCourtPalette(arena: FranchiseArena): CourtPalette {
  const parquet = arena.style === 'parquet';
  const dark = arena.style === 'dark' || arena.style === 'neon';
  const floorBase = parquet ? '#d7ad75' : arena.style === 'desert' ? '#d9ad76' : '#d8a96e';
  const floorTones = parquet
    ? ['#dfbd8b', '#d1a977', '#e4c493', '#c99d6c']
    : ['#dfb57e', '#d5a66f', '#e4bc86', '#d2a16a'];
  return {
    surface: 'wood',
    floorBase,
    floorTones,
    apron: dark ? '#171b25' : rgbaFromHex(arena.primary, 0.82),
    apronStripe: arena.secondary,
    wall: dark ? '#080d17' : '#101827',
    wallAccent: arena.primary,
    ledA: arena.primary,
    ledB: arena.secondary,
    lines: '#f8f3e7',
    laneHome: rgbaFromHex(arena.primary, 0.26),
    laneAway: rgbaFromHex(arena.secondary, 0.18),
    centerFill: rgbaFromHex(arena.primary, 0.18),
    centerText: dark ? '#ffffff' : arena.secondary,
    table: '#0a101b',
    tableAccent: arena.primary,
    seam: parquet ? 'rgba(99,63,34,0.36)' : 'rgba(120,74,36,0.30)'
  };
}

function drawPalm(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
  ctx.strokeStyle = '#5b4932';
  ctx.lineWidth = Math.max(2, 4 * scale);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 7 * scale, y - 22 * scale, x - 2 * scale, y - 48 * scale);
  ctx.stroke();
  ctx.strokeStyle = '#286b56';
  ctx.lineWidth = Math.max(2, 3 * scale);
  for (let i = 0; i < 6; i += 1) {
    const angle = -Math.PI * 0.95 + i * Math.PI * 0.31;
    ctx.beginPath();
    ctx.moveTo(x - 2 * scale, y - 47 * scale);
    ctx.quadraticCurveTo(x + Math.cos(angle) * 18 * scale, y - 66 * scale + Math.sin(angle) * 8 * scale, x + Math.cos(angle) * 34 * scale, y - 45 * scale + Math.sin(angle) * 24 * scale);
    ctx.stroke();
  }
}

/**
 * Extra static arena dressing: light shafts, championship pennants and side video displays.
 * It is baked into the cached venue backdrop, so it adds no per-frame drawing cost.
 */
function drawArenaArchitectureDetails(
  ctx: CanvasRenderingContext2D,
  primary: string,
  secondary: string,
  label: string,
  retro = false
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (const beamX of [148, 326, 614, 792]) {
    const beam = ctx.createLinearGradient(0, 17, 0, 96);
    beam.addColorStop(0, retro ? 'rgba(255,221,180,0.12)' : 'rgba(230,241,255,0.11)');
    beam.addColorStop(0.52, retro ? 'rgba(255,213,160,0.055)' : 'rgba(208,228,255,0.045)');
    beam.addColorStop(1, 'rgba(220,232,255,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(beamX - 2, 17);
    ctx.lineTo(beamX + 2, 17);
    ctx.lineTo(beamX + 44, 96);
    ctx.lineTo(beamX - 44, 96);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Small hanging pennants break up the continuous seating wall without
  // covering the center-hung scoreboard or the main spectator sections.
  const bannerXs = [190, 286, 654, 750];
  for (let i = 0; i < bannerXs.length; i += 1) {
    const x = bannerXs[i];
    rect(ctx, x + 6, 18, 2, 8, '#9aa8b9');
    ctx.fillStyle = '#07101d';
    ctx.fillRect(x, 25, 15, 23);
    ctx.beginPath();
    ctx.moveTo(x + 1, 26);
    ctx.lineTo(x + 14, 26);
    ctx.lineTo(x + 14, 43);
    ctx.lineTo(x + 7, 49);
    ctx.lineTo(x + 1, 43);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? primary : secondary;
    ctx.fill();
    rect(ctx, x + 2, 28, 11, 1, 'rgba(255,255,255,0.62)');
    drawPixelText(ctx, label.slice(0, 5), x + 7, 35, '#ffffff', { align: 'center', scale: 1, shadow: '#07101d' });
    rect(ctx, x + 3, 40, 9, 1, rgbaFromHex('#ffffff', 0.44));
  }

  // Side-hung information screens add another readable scale cue to the bowl.
  for (const x of [18, 862]) {
    rect(ctx, x, 52, 58, 20, '#030812');
    rect(ctx, x + 1, 53, 56, 1, secondary);
    rect(ctx, x + 2, 55, 54, 14, '#101d30');
    rect(ctx, x + 3, 56, 52, 1, rgbaFromHex(primary, 0.86));
    drawPixelText(ctx, label.slice(0, 8), x + 29, 61, '#ffffff', { align: 'center', scale: 1, shadow: '#030812' });
    drawPixelText(ctx, 'ARENA', x + 29, 67, secondary, { align: 'center', scale: 1 });
    rect(ctx, x + 1, 71, 56, 1, primary);
  }
}

/**
 * Static court polish: elliptical overhead reflections, center-court bounce light,
 * and a fine inner boundary trim. The entire pass is cached with the court bitmap.
 */
function drawCourtPresentation(ctx: CanvasRenderingContext2D, theme: CourtPalette, arena?: FranchiseArena): void {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  if (theme.surface === 'wood' || theme.surface === 'retro') {
    for (const worldXPosition of [COURT_CENTER_X - 410 * COURT_SCALE, COURT_CENTER_X, COURT_CENTER_X + 410 * COURT_SCALE]) {
      const center = pt(worldXPosition, COURT_CENTER_Y);
      const light = ctx.createRadialGradient(center.x, center.y, 3, center.x, center.y, 136);
      light.addColorStop(0, 'rgba(255,247,222,0.17)');
      light.addColorStop(0.34, 'rgba(255,239,205,0.085)');
      light.addColorStop(0.72, 'rgba(255,229,183,0.025)');
      light.addColorStop(1, 'rgba(255,229,183,0)');
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.ellipse(center.x, center.y, 132, 38, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const center = pt(WORLD_WIDTH / 2, WORLD_HEIGHT / 2);
  const centerLight = ctx.createRadialGradient(center.x, center.y, 6, center.x, center.y, 92);
  centerLight.addColorStop(0, rgbaFromHex(arena?.primary ?? theme.centerText, 0.13));
  centerLight.addColorStop(0.48, rgbaFromHex(arena?.secondary ?? theme.apronStripe, 0.055));
  centerLight.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = centerLight;
  ctx.beginPath();
  ctx.arc(center.x, center.y, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // A subtle second edge catches the light and makes the playing surface read as
  // a finished, inset floor rather than a flat rectangle.
  polyline(ctx, [[10, 10], [WORLD_WIDTH - 10, 10], [WORLD_WIDTH - 10, WORLD_HEIGHT - 10], [10, WORLD_HEIGHT - 10], [10, 10]]);
  ctx.strokeStyle = rgbaFromHex(arena?.secondary ?? theme.wallAccent, 0.34);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  polyline(ctx, [[14, 14], [WORLD_WIDTH - 14, 14], [WORLD_WIDTH - 14, WORLD_HEIGHT - 14], [14, WORLD_HEIGHT - 14], [14, 14]]);
  ctx.strokeStyle = 'rgba(255,250,232,0.22)';
  ctx.lineWidth = 0.7;
  ctx.stroke();
}

/**
 * Roof infrastructure for indoor arenas: truss webs, catwalks, LED fixtures and
 * suspended PA arrays. Drawn once into the venue backdrop, never per game frame.
 */
function drawArenaRoofGrid(
  ctx: CanvasRenderingContext2D,
  primary: string,
  secondary: string,
  retro = false
): void {
  const steel = retro ? '#77533e' : '#53647b';
  const steelLight = retro ? '#bd9165' : '#a7b6c8';
  rect(ctx, 0, 1, BACKDROP_WIDTH, 2, '#03070d');
  rect(ctx, 0, 12, BACKDROP_WIDTH, 2, retro ? '#4a3026' : '#152236');
  ctx.strokeStyle = rgbaFromHex(steelLight, 0.48);
  ctx.lineWidth = 1;
  for (let x = -8; x < BACKDROP_WIDTH; x += 104) {
    ctx.beginPath();
    ctx.moveTo(x, 2);
    ctx.lineTo(x + 52, 19);
    ctx.lineTo(x + 104, 2);
    ctx.moveTo(x + 26, 10);
    ctx.lineTo(x + 78, 10);
    ctx.moveTo(x + 26, 10);
    ctx.lineTo(x + 52, 19);
    ctx.lineTo(x + 78, 10);
    ctx.stroke();
    rect(ctx, x + 50, 17, 4, 2, steel);
    rect(ctx, x + 51, 17, 1, 1, steelLight);
  }
  // Service walkways and cable trays.
  rect(ctx, 0, 18, BACKDROP_WIDTH, 1, steel);
  rect(ctx, 0, 20, BACKDROP_WIDTH, 1, rgbaFromHex(secondary, 0.62));
  for (let x = 18; x < BACKDROP_WIDTH; x += 52) {
    rect(ctx, x, 16, 1, 5, steelLight);
    rect(ctx, x + 2, 19, 12, 1, '#0a111d');
  }

  // Individual multi-tube floodlight housings with reflectors and mounting yokes.
  for (const lightX of [105, 292, 648, 835]) {
    rect(ctx, lightX - 13, 2, 26, 2, '#080e18');
    rect(ctx, lightX - 11, 4, 22, 3, steel);
    rect(ctx, lightX - 9, 5, 18, 1, steelLight);
    for (let tube = 0; tube < 4; tube += 1) {
      rect(ctx, lightX - 8 + tube * 5, 8, 3, 2, '#fff5d6');
      rect(ctx, lightX - 8 + tube * 5, 10, 3, 1, rgbaFromHex(primary, 0.48));
    }
    rect(ctx, lightX - 2, 11, 4, 3, '#26364c');
  }

  // Paired line-array speaker clusters hang outside the central video board.
  for (const speakerX of [338, 602]) {
    rect(ctx, speakerX + 3, 16, 1, 8, steelLight);
    rect(ctx, speakerX - 4, 22, 15, 23, '#050a12');
    rect(ctx, speakerX - 3, 23, 13, 20, '#1a2738');
    for (let cone = 0; cone < 3; cone += 1) {
      ctx.fillStyle = '#070d16';
      ctx.beginPath();
      ctx.arc(speakerX + 3, 26 + cone * 6, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rgbaFromHex(secondary, 0.54);
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
    rect(ctx, speakerX - 5, 21, 17, 1, steelLight);
    rect(ctx, speakerX - 3, 45, 13, 1, '#03070d');
  }
}

/**
 * Seating-bowl finish: individual suite mullions, stair treads, handrails,
 * vomitory lips and small exit markers make each tier read as built architecture.
 */
function drawArenaBowlDetails(
  ctx: CanvasRenderingContext2D,
  primary: string,
  secondary: string,
  retro = false
): void {
  const frame = retro ? '#a77a54' : '#8194ad';
  const glass = retro ? 'rgba(248,211,165,0.22)' : 'rgba(184,218,245,0.24)';
  // Suite glazing: mullions, interior light bands and a continuous balcony rail.
  for (let x = 8; x < BACKDROP_WIDTH - 28; x += 46) {
    rect(ctx, x + 1, 18, 1, 7, frame);
    rect(ctx, x + 11, 19, 1, 5, glass);
    rect(ctx, x + 23, 19, 1, 5, glass);
    rect(ctx, x + 34, 18, 1, 7, frame);
    rect(ctx, x + 4, 23, 28, 1, rgbaFromHex(primary, 0.42));
    rect(ctx, x + 5, 26, 26, 1, retro ? '#684631' : '#0a1422');
  }
  rect(ctx, 0, 26, BACKDROP_WIDTH, 1, frame);
  rect(ctx, 0, 27, BACKDROP_WIDTH, 1, '#080f19');

  // Recessed stair aisles: dark floor, repeated tread edges and metal handrails.
  for (let aisle = 112; aisle < BACKDROP_WIDTH - 12; aisle += 116) {
    rect(ctx, aisle - 1, 28, 7, 59, '#070e19');
    rect(ctx, aisle, 29, 1, 57, rgbaFromHex(secondary, 0.24));
    for (let step = 0; step < 8; step += 1) {
      const y = 33 + step * 7;
      rect(ctx, aisle - 1, y, 7, 1, retro ? '#8f6848' : '#71839a');
      rect(ctx, aisle, y + 1, 5, 1, 'rgba(0,0,0,0.48)');
    }
    ctx.strokeStyle = rgbaFromHex(frame, 0.76);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(aisle - 2, 30);
    ctx.lineTo(aisle - 2, 83);
    ctx.moveTo(aisle + 7, 30);
    ctx.lineTo(aisle + 7, 83);
    ctx.stroke();
    if (aisle === 112 || aisle === 344 || aisle === 576 || aisle === 808) {
      rect(ctx, aisle - 3, 29, 12, 5, '#071b1b');
      rect(ctx, aisle - 2, 30, 10, 1, '#8ce2bd');
      drawPixelText(ctx, 'EXIT', aisle + 2, 33, '#b8f6d4', { align: 'center', scale: 1, shadow: '#071b1b' });
    }
  }

  // Tier fascia and safety rails are separated by a crisp highlight line.
  for (let tier = 0; tier < 6; tier += 1) {
    const y = 36 + tier * 10;
    rect(ctx, 0, y, BACKDROP_WIDTH, 1, rgbaFromHex(frame, 0.44));
    rect(ctx, 0, y + 1, BACKDROP_WIDTH, 1, 'rgba(3,8,15,0.48)');
    rect(ctx, 0, y + 2, BACKDROP_WIDTH, 1, rgbaFromHex(primary, 0.14));
  }
}

function getBackdropLayer(themeId: CourtThemeId = activeCourtTheme): HTMLCanvasElement {
  const cached = backdropLayers.get(themeId);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = BACKDROP_WIDTH;
  canvas.height = 100;
  const ctx = canvas.getContext('2d')!;
  if (themeId === 'arena' || themeId === 'retro') {
    const retro = themeId === 'retro';
    const wall = ctx.createLinearGradient(0, 0, 0, 100);
    wall.addColorStop(0, retro ? '#21191a' : '#050a14');
    wall.addColorStop(0.52, retro ? '#49332b' : '#14223a');
    wall.addColorStop(1, retro ? '#6b4935' : '#24344f');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, BACKDROP_WIDTH, 100);

    // Exposed roof girders and lighting rails.
    const roof = ctx.createLinearGradient(0, 0, 0, 22);
    roof.addColorStop(0, '#03060d');
    roof.addColorStop(1, retro ? '#493126' : '#19263b');
    ctx.fillStyle = roof;
    ctx.fillRect(0, 0, BACKDROP_WIDTH, 22);
    ctx.strokeStyle = retro ? 'rgba(194,145,99,0.58)' : 'rgba(162,187,218,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 5);
    for (let x = 0; x <= BACKDROP_WIDTH; x += 78) {
      ctx.lineTo(x + 39, 17);
      ctx.lineTo(Math.min(BACKDROP_WIDTH, x + 78), 5);
    }
    ctx.stroke();
    for (let x = 20; x < BACKDROP_WIDTH; x += 156) {
      rect(ctx, x, 3, 3, 15, retro ? '#6b4935' : '#3a4c67');
      rect(ctx, x + 3, 15, 72, 1, retro ? '#a77a54' : '#637a98');
    }

    // Upper concourse windows and repeated balcony fascia.
    rect(ctx, 0, 17, BACKDROP_WIDTH, 10, retro ? '#2c201e' : '#0a1424');
    rect(ctx, 0, 17, BACKDROP_WIDTH, 1, retro ? '#b98b5e' : '#74849c');
    for (let x = 8; x < BACKDROP_WIDTH - 28; x += 46) {
      rect(ctx, x, 19, 36, 6, retro ? '#6b4a34' : '#233a52');
      rect(ctx, x + 2, 20, 32, 1, retro ? '#d0a06c' : '#91abc8');
      rect(ctx, x + 3, 22, 30, 2, retro ? '#392922' : '#14283d');
    }

    // Six distinct seating levels, including chair backs, rails and access aisles.
    for (let tier = 0; tier < 6; tier += 1) {
      const y = 27 + tier * 10;
      const tierFill = ctx.createLinearGradient(0, y, 0, y + 10);
      tierFill.addColorStop(0, retro ? '#604333' : '#263750');
      tierFill.addColorStop(1, retro ? '#33241f' : '#0b1524');
      ctx.fillStyle = tierFill;
      ctx.fillRect(0, y, BACKDROP_WIDTH, 10);
      rect(ctx, 0, y, BACKDROP_WIDTH, 1, retro ? 'rgba(220,177,128,0.40)' : 'rgba(221,234,249,0.22)');
      for (let x = 3; x < BACKDROP_WIDTH - 7; x += 9) {
        if (x % 116 < 5) continue;
        const variation = Math.floor(x * 3 + tier * 19) % 6;
        const seat = retro
          ? (variation < 2 ? '#8b5c3f' : ['#573b30','#694733','#79523a','#47322b'][variation % 4])
          : (variation < 2 ? '#526987' : ['#34445d','#283a53','#43536a','#2b3d56'][variation % 4]);
        rect(ctx, x, y + 2, 6, 4, seat);
        rect(ctx, x + 1, y + 2, 4, 1, retro ? 'rgba(255,218,166,0.25)' : 'rgba(255,255,255,0.18)');
        rect(ctx, x, y + 6, 1, 2, '#080f1a');
      }
      for (let aisle = 112; aisle < BACKDROP_WIDTH; aisle += 116) {
        rect(ctx, aisle, y, 5, 9, retro ? '#261e1b' : '#09111d');
        rect(ctx, aisle + 1, y, 1, 9, 'rgba(224,235,248,0.24)');
      }
      rect(ctx, 0, y + 8, BACKDROP_WIDTH, 1, retro ? '#a77a54' : '#526782');
    }
    drawArenaBowlDetails(ctx, retro ? '#b98b63' : '#dce6f0', retro ? '#e6c08c' : '#9cb6d2', retro);
    drawArenaRoofGrid(ctx, retro ? '#b98b63' : '#dce6f0', retro ? '#e6c08c' : '#9cb6d2', retro);

    // Roof floodlights create soft, static pools of light; no per-frame gradients.
    for (const lightX of [105, 292, 648, 835]) {
      const glow = ctx.createRadialGradient(lightX, 7, 1, lightX, 48, 92);
      glow.addColorStop(0, retro ? 'rgba(255,220,174,0.21)' : 'rgba(255,247,222,0.22)');
      glow.addColorStop(0.34, 'rgba(216,229,247,0.07)');
      glow.addColorStop(1, 'rgba(216,229,247,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(lightX - 92, 0, 184, 96);
      rect(ctx, lightX - 7, 5, 14, 3, retro ? '#e6c08c' : '#dce6f0');
      rect(ctx, lightX - 4, 8, 8, 1, '#fff8dc');
    }

    drawArenaArchitectureDetails(ctx, retro ? '#b98b63' : '#dce6f0', retro ? '#e6c08c' : '#9cb6d2', retro ? 'CLASSIC' : 'N-OH', retro);



    // Center-hung scoreboard and lower LED fascia.
    rect(ctx, 408, 0, 4, 8, retro ? '#a77a54' : '#899bb3');
    rect(ctx, 528, 0, 4, 8, retro ? '#a77a54' : '#899bb3');
    rect(ctx, 382, 5, 176, 34, '#03070d');
    rect(ctx, 385, 8, 170, 28, retro ? '#37251f' : '#17243a');
    rect(ctx, 387, 10, 32, 24, '#07111e');
    rect(ctx, 521, 10, 32, 24, '#07111e');
    rect(ctx, 422, 9, 96, 26, retro ? '#251b18' : '#091523');
    rect(ctx, 422, 9, 96, 2, retro ? '#c79b63' : '#d7e3f2');
    rect(ctx, 422, 33, 96, 2, retro ? '#85563c' : '#587ba5');
    drawPixelText(ctx, 'H 00', 403, 19, '#f5f7fb', { align: 'center' });
    drawPixelText(ctx, 'A 00', 537, 19, '#f5f7fb', { align: 'center' });
    drawPixelText(ctx, 'N-OH-BA', 470, 18, retro ? '#f3d4a5' : '#ffffff', { align: 'center' });
    drawPixelText(ctx, retro ? 'CLASSIC NIGHT' : 'ARENA LIVE', 470, 27, retro ? '#d9ad7a' : '#83dbe5', { align: 'center' });
    rect(ctx, 0, 89, BACKDROP_WIDTH, 2, retro ? '#704b35' : '#0a111d');
    for (let x = 4; x < BACKDROP_WIDTH; x += 18) {
      rect(ctx, x, 91, 12, 2, retro ? (x % 3 ? '#a77a54' : '#d2a06a') : (x % 3 ? '#d2ad63' : '#4b91c9'));
    }
    rect(ctx, 0, 97, BACKDROP_WIDTH, 3, '#050a12');
    if (retro) {
      for (let x = 45; x < BACKDROP_WIDTH; x += 160) {
        rect(ctx, x, 18, 38, 2, '#c99b63');
        rect(ctx, x + 5, 21, 28, 1, '#81533a');
      }
    }
    } else if (themeId === 'beach') {
    const sky = ctx.createLinearGradient(0, 0, 0, 52);
    sky.addColorStop(0, '#43a6c1'); sky.addColorStop(1, '#b9d9c8');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, BACKDROP_WIDTH, 54);
    ctx.fillStyle = '#ffe0a0'; ctx.beginPath(); ctx.arc(770, 22, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#238b9b'; ctx.fillRect(0, 49, BACKDROP_WIDTH, 51);
    for (let row = 0; row < 5; row += 1) {
      ctx.strokeStyle = row % 2 ? 'rgba(214,245,224,0.55)' : 'rgba(20,93,117,0.42)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= BACKDROP_WIDTH; x += 24) {
        const y = 54 + row * 9 + Math.sin(x * 0.025 + row) * 2;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    rect(ctx, 0, 88, BACKDROP_WIDTH, 12, '#d6b47a');
    drawPalm(ctx, 74, 85, 0.78);
    drawPalm(ctx, 860, 88, 0.62);
  } else if (themeId === 'city') {
    const sky = ctx.createLinearGradient(0, 0, 0, 100);
    sky.addColorStop(0, '#151d32'); sky.addColorStop(1, '#3b3449');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, BACKDROP_WIDTH, 100);
    const buildings = [
      [0, 35, 86, 65], [72, 18, 74, 82], [135, 30, 94, 70], [220, 9, 80, 91],
      [291, 27, 105, 73], [390, 14, 72, 86], [452, 34, 100, 66], [543, 6, 92, 94],
      [624, 25, 82, 75], [700, 13, 100, 87], [792, 31, 76, 69], [858, 20, 82, 80]
    ];
    for (let i = 0; i < buildings.length; i += 1) {
      const [x, y, w, h] = buildings[i];
      rect(ctx, x, y, w, h, i % 2 ? '#242b40' : '#1d2638');
      rect(ctx, x + 4, y + 4, w - 8, 2, '#46506a');
      for (let wy = y + 11; wy < 94; wy += 13) for (let wx = x + 7; wx < x + w - 5; wx += 14) {
        if ((Math.floor(wx + wy + i * 3) % 4) !== 0) rect(ctx, wx, wy, 5, 5, (wx + wy) % 3 ? '#d9a65e' : '#5ab2c0');
      }
    }
    rect(ctx, 0, 94, BACKDROP_WIDTH, 6, '#151c29');
    for (const x of [54, 438, 824]) {
      rect(ctx, x, 20, 2, 73, '#111923');
      ctx.fillStyle = 'rgba(43,202,221,0.18)';
      ctx.beginPath(); ctx.arc(x + 1, 22, 13, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, 100);
    sky.addColorStop(0, '#819083'); sky.addColorStop(1, '#b5ad91');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, BACKDROP_WIDTH, 100);
    for (let x = 0; x < BACKDROP_WIDTH; x += 34) {
      const h = 22 + (x * 13 % 25);
      rect(ctx, x, 78 - h, 36, h, x % 2 ? '#596b59' : '#63745d');
      rect(ctx, x + 7, 76 - h, 3, 4, '#8b9873');
    }
    rect(ctx, 0, 80, BACKDROP_WIDTH, 20, '#7b7868');
    // Old chain-link fence, drawn behind the playable area.
    ctx.strokeStyle = 'rgba(36,53,47,0.56)';
    ctx.lineWidth = 1;
    for (let x = -20; x < BACKDROP_WIDTH + 30; x += 14) {
      ctx.beginPath(); ctx.moveTo(x, 18); ctx.lineTo(x + 40, 100); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 40, 18); ctx.lineTo(x, 100); ctx.stroke();
    }
    for (const y of [32, 64, 94]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(BACKDROP_WIDTH, y); ctx.stroke(); }
    rect(ctx, 0, 16, BACKDROP_WIDTH, 2, '#414e46');
    rect(ctx, 0, 95, BACKDROP_WIDTH, 3, '#414e46');
  }
  backdropLayers.set(themeId, canvas);
  return canvas;
}

function drawCourtsideBillboards(
  ctx: CanvasRenderingContext2D,
  theme: CourtPalette,
  arena?: FranchiseArena
): void {
  const labels = arena
    ? [arena.teamId, arena.city.slice(0, 11), arena.centerMark.slice(0, 11), 'HOME COURT', arena.teamId, arena.city.slice(0, 11), arena.arenaName.toUpperCase().slice(0, 11)]
    : ['N-OH-BA', 'HOME COURT', '3 ON 3', 'N-OH-BA', 'HOME COURT', 'ARENA LIVE', 'N-OH-BA'];
  const rows = [-18, WORLD_HEIGHT + 18];

  const fillQuad = (
    points: Array<{ x: number; y: number }>,
    fill: string | CanvasGradient
  ): void => {
    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };

  const strokeLine = (
    points: Array<{ x: number; y: number }>,
    color: string,
    width: number
  ): void => {
    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.stroke();
  };

  for (let row = 0; row < rows.length; row += 1) {
    const worldYPosition = rows[row];
    const outward = row === 0 ? -1 : 1;
    const faceHeight = row === 0 ? 13 : 16;
    const bodyDepth = 5;

    for (let panel = 0; panel < 7; panel += 1) {
      const x0 = 132 + panel * 134;
      const x1 = x0 + 126;
      const left = pt(x0, worldYPosition);
      const right = pt(x1, worldYPosition);
      const rearLeft = pt(x0, worldYPosition + outward * bodyDepth);
      const rearRight = pt(x1, worldYPosition + outward * bodyDepth);
      const topLeft = { x: left.x, y: left.y - faceHeight };
      const topRight = { x: right.x, y: right.y - faceHeight };
      const color = arena
        ? (panel % 2 === 0 ? arena.primary : arena.secondary)
        : (panel % 2 === 0 ? theme.ledA : theme.ledB);
      const darkColor = arena ? '#09111d' : theme.table;

      // Steel feet and twin rear struts are drawn first so the sign is visibly
      // mounted to the apron instead of floating above the sideline.
      const supportXs = [x0 + 17, x0 + 109];
      for (const supportX of supportXs) {
        const mount = pt(supportX, worldYPosition);
        const foot = pt(supportX + outward * 8, worldYPosition + outward * 9);
        const topMount = { x: mount.x, y: mount.y - faceHeight + 2 };
        const footPlate = [
          { x: foot.x - 6, y: foot.y - 2 },
          { x: foot.x + 6, y: foot.y - 2 },
          { x: foot.x + 5, y: foot.y + 2 },
          { x: foot.x - 5, y: foot.y + 2 }
        ];
        fillQuad(footPlate, '#070d16');
        strokeLine([topMount, foot], '#0a111b', 5);
        strokeLine([{ x: topMount.x - 0.7, y: topMount.y }, { x: foot.x - 0.7, y: foot.y }], '#7f91a7', 1.2);
        strokeLine([
          { x: foot.x, y: foot.y - 1 },
          { x: mount.x + outward * 3, y: mount.y - 4 },
          { x: mount.x + outward * 3, y: mount.y - faceHeight + 2 }
        ], '#26374d', 2);
        rect(ctx, foot.x - 2, foot.y - 1, 4, 1, '#c4d0dc');
        rect(ctx, foot.x - 1, foot.y + 1, 2, 1, '#53667d');
      }

      // Rear service rail and the heavy lower chassis create visible depth.
      const rearMidLeft = { x: rearLeft.x, y: rearLeft.y - 3 };
      const rearMidRight = { x: rearRight.x, y: rearRight.y - 3 };
      fillQuad([left, right, rearRight, rearLeft], '#070c14');
      fillQuad([left, right, rearMidRight, rearMidLeft], '#1d2a3b');
      strokeLine([rearMidLeft, rearMidRight], '#71839a', 1);
      strokeLine([rearLeft, rearRight], '#03070d', 1.5);

      // Beveled housing: a dark extruded case with an aluminum top rim and end caps.
      fillQuad([topLeft, topRight, right, left], '#080e18');
      fillQuad([
        { x: topLeft.x, y: topLeft.y - 2 },
        { x: topRight.x, y: topRight.y - 2 },
        topRight,
        topLeft
      ], '#53657b');
      strokeLine([
        { x: topLeft.x + 1, y: topLeft.y - 1 },
        { x: topRight.x - 1, y: topRight.y - 1 }
      ], '#d4dee8', 0.8);
      fillQuad([
        topLeft,
        { x: topLeft.x + 3, y: topLeft.y + 1 },
        { x: left.x + 3, y: left.y - 1 },
        left
      ], '#26364b');
      fillQuad([
        { x: topRight.x - 3, y: topRight.y + 1 },
        topRight,
        right,
        { x: right.x - 3, y: right.y - 1 }
      ], '#101a2a');

      // Recessed LED face, with a colored inner lip and a dark display surface.
      const screenLeft = { x: left.x + 4, y: left.y - faceHeight + 4 };
      const screenRight = { x: right.x - 4, y: right.y - faceHeight + 4 };
      const screenBottomLeft = { x: left.x + 4, y: left.y - 3 };
      const screenBottomRight = { x: right.x - 4, y: right.y - 3 };
      const screen = ctx.createLinearGradient(screenLeft.x, screenLeft.y, screenRight.x, screenRight.y);
      screen.addColorStop(0, '#0b1524');
      screen.addColorStop(0.48, '#14283a');
      screen.addColorStop(1, '#080f1b');
      fillQuad([screenLeft, screenRight, screenBottomRight, screenBottomLeft], screen);

      // Diffused LED spill is subtle and remains baked into the static court bitmap.
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.34;
      ctx.shadowColor = color;
      ctx.shadowBlur = 5;
      strokeLine([screenLeft, screenRight], rgbaFromHex(color, 0.85), 1.2);
      ctx.restore();

      // Left sponsor monogram plate, central campaign copy and right-hand light motif.
      const faceCenterY = (screenLeft.y + screenBottomLeft.y) / 2;
      rect(ctx, screenLeft.x + 2, faceCenterY - 3, 8, 7, color);
      rect(ctx, screenLeft.x + 3, faceCenterY - 2, 6, 1, 'rgba(255,255,255,0.65)');
      drawPixelText(ctx, arena ? arena.teamId.slice(0, 1) : 'N', screenLeft.x + 6, faceCenterY + 2, '#ffffff', {
        align: 'center', scale: 1, shadow: '#07101b'
      });
      const labelX = (screenLeft.x + screenRight.x) / 2 + 2;
      drawPixelText(ctx, labels[panel], labelX, faceCenterY + 2, '#ffffff', {
        align: 'center',
        shadow: '#03070d',
        scale: 1
      });
      const motifX = screenRight.x - 9;
      rect(ctx, motifX, faceCenterY - 3, 5, 1, color);
      rect(ctx, motifX + 1, faceCenterY - 1, 4, 1, rgbaFromHex(color, 0.76));
      rect(ctx, motifX + 2, faceCenterY + 1, 3, 1, rgbaFromHex(color, 0.5));

      // Individual diode glints and bottom status line make it read as an LED module.
      const dotCount = Math.max(8, Math.floor((screenRight.x - screenLeft.x) / 5));
      for (let dot = 0; dot < dotCount; dot += 1) {
        const dotX = screenLeft.x + 2 + dot * ((screenRight.x - screenLeft.x - 4) / dotCount);
        rect(ctx, dotX, screenLeft.y - 1, 1, 1, rgbaFromHex(color, 0.85));
        rect(ctx, dotX, screenBottomLeft.y + 1, 1, 1, rgbaFromHex(color, 0.48));
      }
      strokeLine([screenBottomLeft, screenBottomRight], rgbaFromHex(color, 0.72), 1);
      strokeLine([left, right], '#bbc6d2', 0.7);

      // Exposed service fasteners at the panel joints.
      for (const boltX of [left.x + 2, right.x - 3]) {
        rect(ctx, boltX, faceCenterY - 1, 1.5, 1.5, '#c2cfdb');
        rect(ctx, boltX + 0.5, faceCenterY - 0.5, 0.5, 0.5, '#27384d');
      }
    }
  }
}
function drawCourtsideBench(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  primary: string,
  secondary: string,
  label: string
): void {
  const anchor = pt(x, y);
  const left = Math.round(anchor.x - 35);
  const top = Math.round(anchor.y - 4);

  // Raised steel platform, rubber feet, front fascia and recessed team plaque.
  rect(ctx, left - 3, top + 9, 74, 3, '#080e17');
  rect(ctx, left - 1, top + 7, 70, 2, '#35465a');
  rect(ctx, left, top + 1, 68, 7, '#111c2b');
  rect(ctx, left + 1, top + 1, 66, 1, '#9aa8b9');
  rect(ctx, left + 2, top + 3, 64, 3, primary);
  rect(ctx, left + 3, top + 3, 62, 1, 'rgba(255,255,255,0.34)');
  rect(ctx, left + 3, top + 6, 62, 1, rgbaFromHex(secondary, 0.9));

  // Five individual padded seats with backs, arm rests, seams and seated staff.
  for (let seat = 0; seat < 5; seat += 1) {
    const sx = left + 4 + seat * 12;
    rect(ctx, sx, top - 5, 9, 9, '#080f19');
    rect(ctx, sx + 1, top - 5, 7, 7, secondary);
    rect(ctx, sx + 2, top - 4, 5, 1, 'rgba(255,255,255,0.42)');
    rect(ctx, sx + 1, top + 1, 7, 3, primary);
    rect(ctx, sx, top + 2, 1, 3, '#74859a');
    rect(ctx, sx + 8, top + 2, 1, 3, '#74859a');
    rect(ctx, sx + 2, top - 10, 5, 4, '#c99d78');
    rect(ctx, sx + 2, top - 11, 5, 2, '#211b1a');
    rect(ctx, sx + 1, top - 5, 7, 1, 'rgba(255,255,255,0.22)');
  }
  drawPixelText(ctx, label, left + 34, top + 5, '#ffffff', { align: 'center', scale: 1, shadow: '#07101a' });
  for (const boltX of [left + 4, left + 63]) {
    rect(ctx, boltX, top + 8, 2, 2, '#a9b6c5');
    rect(ctx, boltX, top + 10, 2, 1, '#182536');
  }
}

/** Small water station and towel crate beside each team bench. */
function drawCourtsideEquipment(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  accent: string
): void {
  const anchor = pt(x, y);
  const sx = Math.round(anchor.x);
  const sy = Math.round(anchor.y);
  // Wheeled insulated cooler.
  rect(ctx, sx - 9, sy - 10, 18, 10, '#101a29');
  rect(ctx, sx - 8, sy - 9, 16, 8, '#293b53');
  rect(ctx, sx - 8, sy - 9, 16, 2, accent);
  rect(ctx, sx - 6, sy - 6, 12, 1, 'rgba(255,255,255,0.34)');
  rect(ctx, sx - 10, sy, 2, 2, '#080f19');
  rect(ctx, sx + 8, sy, 2, 2, '#080f19');
  // Cups, bottles and a folded towel on top.
  rect(ctx, sx - 6, sy - 13, 3, 4, '#eaf0f4');
  rect(ctx, sx - 5, sy - 14, 1, 1, accent);
  rect(ctx, sx - 1, sy - 13, 3, 4, '#eaf0f4');
  rect(ctx, sx, sy - 14, 1, 1, '#f6ad53');
  rect(ctx, sx + 4, sy - 12, 5, 2, '#f0eee4');
  rect(ctx, sx + 4, sy - 11, 5, 1, rgbaFromHex(accent, 0.75));
  // Towel bin.
  rect(ctx, sx + 12, sy - 8, 8, 8, '#101a29');
  rect(ctx, sx + 13, sy - 7, 6, 1, '#90a0b3');
  rect(ctx, sx + 13, sy - 5, 6, 4, '#e8e7df');
  rect(ctx, sx + 13, sy - 5, 6, 1, accent);
}

function drawCourtsideCamera(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  accent: string
): void {
  const anchor = pt(x, y);
  const sx = Math.round(anchor.x);
  const sy = Math.round(anchor.y);
  // Broadcast operator behind a compact shoulder camera.
  rect(ctx, sx - 12, sy - 8, 7, 6, '#25354a');
  rect(ctx, sx - 11, sy - 11, 5, 4, '#c89a75');
  rect(ctx, sx - 11, sy - 12, 5, 2, '#231c1b');
  rect(ctx, sx - 13, sy - 7, 10, 7, '#18283b');
  rect(ctx, sx - 13, sy - 7, 2, 6, accent);
  // Camera body, lens hood, tally lamp and viewfinder.
  rect(ctx, sx - 5, sy - 12, 11, 6, '#0a111c');
  rect(ctx, sx - 4, sy - 13, 8, 3, '#394c65');
  rect(ctx, sx + 5, sy - 11, 6, 3, '#101b2a');
  rect(ctx, sx + 10, sy - 10, 3, 2, accent);
  rect(ctx, sx - 3, sy - 14, 3, 1, '#ff514f');
  rect(ctx, sx + 1, sy - 8, 4, 2, '#9fb0c3');
  // Tripod head and three locking legs.
  rect(ctx, sx - 2, sy - 5, 7, 3, '#b2bdc9');
  ctx.strokeStyle = '#0b1422';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(sx + 1, sy - 2); ctx.lineTo(sx - 6, sy + 8);
  ctx.moveTo(sx + 1, sy - 2); ctx.lineTo(sx + 8, sy + 8);
  ctx.moveTo(sx + 1, sy - 2); ctx.lineTo(sx + 1, sy + 8);
  ctx.stroke();
  rect(ctx, sx - 7, sy + 7, 16, 1, '#718096');
  // Field monitor with a tiny live tally strip.
  rect(ctx, sx + 12, sy - 8, 10, 7, '#080e17');
  rect(ctx, sx + 13, sy - 7, 8, 5, '#243d50');
  rect(ctx, sx + 14, sy - 6, 6, 2, rgbaFromHex(accent, 0.86));
  rect(ctx, sx + 19, sy - 8, 2, 1, '#ff514f');
}

function drawCourtLayer(ctx: CanvasRenderingContext2D, themeId: CourtThemeId, arena?: FranchiseArena): void {
  const theme = arena ? franchiseCourtPalette(arena) : COURT_PALETTES[themeId];
  const themeName = arena?.arenaName ?? ({
    arena: 'N-OH-BA ARENA',
    beach: 'COASTLINE COURT',
    city: 'CITY NIGHT COURT',
    worn: 'OLD SCHOOL COURT',
    retro: 'RETRO GYM'
  } as Record<CourtThemeId, string>)[themeId];
  // Environment fascia: the scenery changes, while the playable court footprint stays fixed.
  rect(ctx, 0, 86, SCENE_WIDTH, 16, theme.wall);
  rect(ctx, 0, 86, SCENE_WIDTH, 2, theme.wallAccent);
  for (let x = 0; x < SCENE_WIDTH; x += 4) rect(ctx, x, 91, 3, 6, Math.floor(x / 64) % 2 ? theme.ledA : theme.ledB);
  drawPixelText(ctx, arena ? themeName.toUpperCase() : (themeId === 'arena' ? 'N-OH-BA ARENA' : themeName), 180, 91, theme.centerText, { shadow: null });
  drawPixelText(ctx, arena ? arena.city + '  /  ' + arena.teamId : '3 ON 3 ARCADE', 640, 91, theme.wallAccent, { shadow: null });

  // Out-of-bounds apron. Its dimensions never change between themes.
  polygon(ctx, [[-60, -26], [WORLD_WIDTH + 60, -26], [WORLD_WIDTH + 60, WORLD_HEIGHT + 60], [-60, WORLD_HEIGHT + 60]]);
  ctx.fillStyle = theme.apron;
  ctx.fill();
  polygon(ctx, [[-60, -26], [WORLD_WIDTH + 60, -26], [WORLD_WIDTH + 60, -18], [-60, -18]]);
  ctx.fillStyle = theme.apronStripe;
  ctx.fill();

  // Surface material only: the court's world dimensions and every marking remain identical.
  polygon(ctx, [[0, 0], [WORLD_WIDTH, 0], [WORLD_WIDTH, WORLD_HEIGHT], [0, WORLD_HEIGHT]]);
  ctx.fillStyle = theme.floorBase;
  ctx.fill();
  if (theme.surface === 'wood' || theme.surface === 'retro') {
    for (let row = 0; row < 24; row += 1) {
      const y0 = row * (WORLD_HEIGHT / 24), y1 = y0 + WORLD_HEIGHT / 24;
      let x = -((row * 137) % 160), k = 0;
      while (x < WORLD_WIDTH) {
        const len = 150 + ((row * 31 + k * 57) % 90);
        const x0 = Math.max(0, x), x1 = Math.min(WORLD_WIDTH, x + len);
        polygon(ctx, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
        ctx.fillStyle = theme.floorTones[(row * 3 + k * 5) % theme.floorTones.length];
        ctx.fill();
        polyline(ctx, [[x1, y0], [x1, y1]]);
        ctx.strokeStyle = theme.seam;
        ctx.lineWidth = 1;
        ctx.stroke();
        x += len; k += 1;
      }
      polyline(ctx, [[0, y1], [WORLD_WIDTH, y1]]);
      ctx.strokeStyle = theme.seam;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  } else if (theme.surface === 'sand') {
    for (let row = 0; row < 18; row += 1) {
      const y0 = row * (WORLD_HEIGHT / 18), y1 = y0 + WORLD_HEIGHT / 18;
      polygon(ctx, [[0, y0], [WORLD_WIDTH, y0], [WORLD_WIDTH, y1], [0, y1]]);
      ctx.fillStyle = theme.floorTones[row % theme.floorTones.length];
      ctx.globalAlpha = 0.18;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    for (let i = 0; i < 180; i += 1) {
      const x = (i * 83) % WORLD_WIDTH, y = (i * 47) % WORLD_HEIGHT, p = pt(x, y);
      rect(ctx, p.x, p.y, 2, 1, i % 2 ? 'rgba(118,91,53,0.24)' : 'rgba(255,241,199,0.30)');
    }
  } else {
    // Concrete slab seams for the city court; worn rubber uses subtle scuffs and patches.
    for (let row = 0; row < 12; row += 1) {
      const y = row * (WORLD_HEIGHT / 12);
      polyline(ctx, [[0, y], [WORLD_WIDTH, y]]);
      ctx.strokeStyle = theme.seam;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    for (let x = 0; x <= WORLD_WIDTH; x += theme.surface === 'concrete' ? 96 : 160) {
      polyline(ctx, [[x, 0], [x, WORLD_HEIGHT]]);
      ctx.strokeStyle = theme.seam;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    for (let i = 0; i < 130; i += 1) {
      const x = (i * 71) % WORLD_WIDTH, y = (i * 53) % WORLD_HEIGHT, p = pt(x, y);
      rect(ctx, p.x, p.y, i % 3 === 0 ? 4 : 2, 1, theme.surface === 'rubber' ? 'rgba(222,208,163,0.12)' : 'rgba(12,18,22,0.18)');
    }
    if (theme.surface === 'rubber') {
      for (let i = 0; i < 8; i += 1) {
        const x = 80 + i * 137, y = 90 + (i * 61) % 390;
        polyline(ctx, [[x, y], [x + 14, y - 3], [x + 21, y + 2], [x + 34, y - 1]]);
        ctx.strokeStyle = 'rgba(28,47,42,0.36)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  if (arena?.style === 'parquet') {
    // TD Garden / Gainbridge-inspired parquet block seams, kept subtle so play remains readable.
    for (let row = 0; row < 18; row += 1) {
      for (let col = 0; col < 18; col += 1) {
        const x0 = col * WORLD_WIDTH / 18, x1 = x0 + WORLD_WIDTH / 18;
        const y0 = row * WORLD_HEIGHT / 18, y1 = y0 + WORLD_HEIGHT / 18;
        polygon(ctx, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
        ctx.fillStyle = (row + col) % 2 ? 'rgba(108,70,37,0.045)' : 'rgba(255,237,198,0.055)';
        ctx.fill();
      }
    }
  }

  if (theme.surface === 'wood' || theme.surface === 'retro') {
    const top = worldY(0), bottom = worldY(WORLD_HEIGHT);
    const gloss = ctx.createLinearGradient(0, top, 0, bottom);
    gloss.addColorStop(0, theme.surface === 'retro' ? 'rgba(255,226,181,0.10)' : 'rgba(255,240,210,0.16)');
    gloss.addColorStop(0.35, 'rgba(255,240,210,0.02)');
    gloss.addColorStop(0.6, 'rgba(255,255,255,0.0)');
    gloss.addColorStop(1, 'rgba(20,12,8,0.10)');
    polygon(ctx, [[0, 0], [WORLD_WIDTH, 0], [WORLD_WIDTH, WORLD_HEIGHT], [0, WORLD_HEIGHT]]);
    ctx.fillStyle = gloss;
    ctx.fill();
  }

  if (theme.surface === 'wood' || theme.surface === 'retro') {
    // Fine board grain, end joints and varnish glints are baked into the static court layer.
    for (let row = 0; row < 24; row += 1) {
      const y = row * (WORLD_HEIGHT / 24);
      for (let mark = 0; mark < 5; mark += 1) {
        const x = (row * 113 + mark * 229 + 31) % (WORLD_WIDTH - 70);
        polyline(ctx, [[x, y + 4 + mark * 3], [x + 18, y + 3 + mark * 3], [x + 46, y + 4 + mark * 3]]);
        ctx.strokeStyle = mark % 2 === 0 ? 'rgba(91,55,30,0.16)' : 'rgba(255,238,203,0.18)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
    }
    // Additional staggered end joints, paired grain lines and small knots give
    // the maple floor a finer board-by-board finish while remaining static.
    for (let row = 0; row < 24; row += 1) {
      const y0 = row * (WORLD_HEIGHT / 24);
      const y1 = y0 + WORLD_HEIGHT / 24;
      for (let joint = 0; joint < 7; joint += 1) {
        const x = (row * 97 + joint * 173 + 61) % (WORLD_WIDTH - 12);
        polyline(ctx, [[x, y0 + 1], [x, y1 - 1]]);
        ctx.strokeStyle = 'rgba(76,47,28,0.24)';
        ctx.lineWidth = 1;
        ctx.stroke();
        polyline(ctx, [[x + 1, y0 + 2], [x + 1, y1 - 2]]);
        ctx.strokeStyle = 'rgba(255,240,210,0.22)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
      }
      for (let grain = 0; grain < 3; grain += 1) {
        const x = (row * 139 + grain * 311 + 19) % (WORLD_WIDTH - 90);
        const yy = y0 + 2 + grain * 2;
        polyline(ctx, [[x, yy], [x + 18, yy - 0.5], [x + 34, yy + 0.2], [x + 54, yy]]);
        ctx.strokeStyle = grain === 1 ? 'rgba(255,242,214,0.22)' : 'rgba(91,56,33,0.12)';
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }
      if (row % 4 === 1) {
        const knot = pt((row * 181 + 83) % (WORLD_WIDTH - 40), y0 + 5);
        ctx.strokeStyle = 'rgba(100,62,36,0.20)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.ellipse(knot.x, knot.y, 2.6, 0.9, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    const varnish = ctx.createLinearGradient(0, worldY(0), 0, worldY(WORLD_HEIGHT));
    varnish.addColorStop(0, 'rgba(255,250,226,0.08)');
    varnish.addColorStop(0.22, 'rgba(255,255,255,0.015)');
    varnish.addColorStop(0.52, 'rgba(255,255,255,0.055)');
    varnish.addColorStop(0.78, 'rgba(255,255,255,0.008)');
    varnish.addColorStop(1, 'rgba(34,20,12,0.12)');
    polygon(ctx, [[0, 0], [WORLD_WIDTH, 0], [WORLD_WIDTH, WORLD_HEIGHT], [0, WORLD_HEIGHT]]);
    ctx.fillStyle = varnish;
    ctx.fill();
  }

  if (arena) {
    // Soft arena floodlight pools and a restrained edge vignette are baked into the
    // court bitmap. This adds depth without introducing per-frame lighting work.
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const lightX of [worldX(COURT_CENTER_X - 300 * COURT_SCALE, COURT_CENTER_Y), worldX(COURT_CENTER_X, COURT_CENTER_Y), worldX(COURT_CENTER_X + 300 * COURT_SCALE, COURT_CENTER_Y)]) {
      const lightY = worldY(COURT_CENTER_Y) - 18;
      const light = ctx.createRadialGradient(lightX, lightY, 4, lightX, lightY, 188);
      light.addColorStop(0, 'rgba(255,247,225,0.11)');
      light.addColorStop(0.36, 'rgba(231,239,250,0.045)');
      light.addColorStop(1, 'rgba(231,239,250,0)');
      ctx.fillStyle = light;
      ctx.fillRect(lightX - 188, worldY(0), 376, worldY(WORLD_HEIGHT) - worldY(0));
    }
    ctx.restore();
    const edgeShade = ctx.createLinearGradient(0, 0, SCENE_WIDTH, 0);
    edgeShade.addColorStop(0, 'rgba(5,9,16,0.14)');
    edgeShade.addColorStop(0.16, 'rgba(5,9,16,0.02)');
    edgeShade.addColorStop(0.84, 'rgba(5,9,16,0.02)');
    edgeShade.addColorStop(1, 'rgba(5,9,16,0.14)');
    polygon(ctx, [[0, 0], [WORLD_WIDTH, 0], [WORLD_WIDTH, WORLD_HEIGHT], [0, WORLD_HEIGHT]]);
    ctx.fillStyle = edgeShade;
    ctx.fill();
  }

  drawCourtPresentation(ctx, theme, arena);



  const LINE = theme.lines;
  const strokeLine = (points: Array<[number, number]>, width = 2, color = LINE): void => {
    polyline(ctx, points);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.stroke();
  };

  for (const hoop of SCENE_HOOPS) {
    const f = hoop.facing;
    const baseX = hoop.x - f * HOOP_TO_BASELINE;
    const laneEnd = hoop.x + f * (LANE_LENGTH - HOOP_TO_BASELINE + 0);
    const ftX = baseX + f * LANE_LENGTH;
    void laneEnd;
    polygon(ctx, [[baseX, COURT_CENTER_Y - LANE_HALF_WIDTH], [ftX, COURT_CENTER_Y - LANE_HALF_WIDTH], [ftX, COURT_CENTER_Y + LANE_HALF_WIDTH], [baseX, COURT_CENTER_Y + LANE_HALF_WIDTH]]);
    const laneCenter = pt((baseX + ftX) / 2, COURT_CENTER_Y);
    const laneColor = hoop === HOOPS.left ? theme.laneHome : theme.laneAway;
    const laneGlow = ctx.createRadialGradient(laneCenter.x, laneCenter.y, 5, laneCenter.x, laneCenter.y, 96);
    laneGlow.addColorStop(0, laneColor);
    laneGlow.addColorStop(0.72, laneColor);
    laneGlow.addColorStop(1, rgbaFromHex(arena?.primary ?? theme.wallAccent, 0.12));
    ctx.fillStyle = laneGlow;
    ctx.fill();
    polygon(ctx, [[baseX, COURT_CENTER_Y - LANE_HALF_WIDTH + 6], [ftX - f * 6, COURT_CENTER_Y - LANE_HALF_WIDTH + 6], [ftX - f * 6, COURT_CENTER_Y + LANE_HALF_WIDTH - 6], [baseX, COURT_CENTER_Y + LANE_HALF_WIDTH - 6]]);
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fill();
    strokeLine([[baseX, COURT_CENTER_Y - LANE_HALF_WIDTH], [ftX, COURT_CENTER_Y - LANE_HALF_WIDTH], [ftX, COURT_CENTER_Y + LANE_HALF_WIDTH], [baseX, COURT_CENTER_Y + LANE_HALF_WIDTH]]);
    strokeLine(arcPoints(ftX, COURT_CENTER_Y, 60 * COURT_SCALE, f > 0 ? -Math.PI / 2 : Math.PI / 2, f > 0 ? Math.PI / 2 : Math.PI * 1.5, 30));
    ctx.setLineDash([5, 5]);
    strokeLine(arcPoints(ftX, COURT_CENTER_Y, 60 * COURT_SCALE, f > 0 ? Math.PI / 2 : -Math.PI / 2, f > 0 ? Math.PI * 1.5 : Math.PI / 2, 30), 1.5);
    ctx.setLineDash([]);
    for (const off of [50, 82, 114].map((value) => value * COURT_SCALE)) {
      const hx = baseX + f * off;
      strokeLine([[hx, COURT_CENTER_Y - LANE_HALF_WIDTH], [hx, COURT_CENTER_Y - LANE_HALF_WIDTH - 9]], 2);
      strokeLine([[hx, COURT_CENTER_Y + LANE_HALF_WIDTH], [hx, COURT_CENTER_Y + LANE_HALF_WIDTH + 9]], 2);
    }
    strokeLine(arcPoints(hoop.x, COURT_CENTER_Y, 40 * COURT_SCALE, f > 0 ? -Math.PI / 2 : Math.PI / 2, f > 0 ? Math.PI / 2 : Math.PI * 1.5, 20), 1.5);
    const cornerDepth = Math.sqrt(THREE_POINT_RADIUS ** 2 - THREE_POINT_CORNER_Y ** 2);
    const angle = Math.atan2(THREE_POINT_CORNER_Y, cornerDepth);
    const arc = arcPoints(hoop.x, COURT_CENTER_Y, THREE_POINT_RADIUS, f > 0 ? -angle : Math.PI + angle, f > 0 ? angle : Math.PI - angle, 56);
    strokeLine([[baseX, COURT_CENTER_Y - THREE_POINT_CORNER_Y], [hoop.x + f * cornerDepth, COURT_CENTER_Y - THREE_POINT_CORNER_Y]], 2.2);
    strokeLine([[baseX, COURT_CENTER_Y + THREE_POINT_CORNER_Y], [hoop.x + f * cornerDepth, COURT_CENTER_Y + THREE_POINT_CORNER_Y]], 2.2);
    strokeLine(arc, 2.2);
  }

  // Midcourt markings are deliberately identical for every surface.
  strokeLine([[WORLD_WIDTH / 2, 0], [WORLD_WIDTH / 2, WORLD_HEIGHT]]);
  polygon(ctx, arcPoints(WORLD_WIDTH / 2, COURT_CENTER_Y, 72 * COURT_SCALE, 0, Math.PI * 2, 48));
  ctx.fillStyle = theme.centerFill;
  ctx.fill();
  strokeLine(arcPoints(WORLD_WIDTH / 2, COURT_CENTER_Y, 72 * COURT_SCALE, 0, Math.PI * 2, 48));
  strokeLine(arcPoints(WORLD_WIDTH / 2, COURT_CENTER_Y, 24 * COURT_SCALE, 0, Math.PI * 2, 24), 1.5);
  const c = pt(WORLD_WIDTH / 2, COURT_CENTER_Y);
  if (arena) {
    const markRadius = 48 * COURT_SCALE;
    ctx.strokeStyle = arena.primary;
    ctx.lineWidth = arena.style === 'halo' || arena.style === 'neon' ? 5 : 3;
    ctx.beginPath(); ctx.arc(c.x, c.y, markRadius, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = arena.secondary;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(c.x, c.y, markRadius - 7, 0, Math.PI * 2); ctx.stroke();
    if (arena.style === 'glass' && arena.teamId === 'GSW') {
      // A simplified Bay Bridge cable silhouette for the Warriors' Chase Center floor identity.
      ctx.strokeStyle = arena.secondary; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(c.x - 29, c.y + 15); ctx.lineTo(c.x - 29, c.y - 14);
      ctx.lineTo(c.x + 29, c.y - 14); ctx.lineTo(c.x + 29, c.y + 15);
      ctx.moveTo(c.x - 29, c.y - 10); ctx.lineTo(c.x - 8, c.y + 8);
      ctx.lineTo(c.x + 8, c.y - 10); ctx.lineTo(c.x + 29, c.y + 8);
      ctx.stroke();
    } else if (arena.style === 'mountain') {
      ctx.fillStyle = rgbaFromHex(arena.secondary, 0.9);
      polygon(ctx, [[c.x - 34,c.y + 11],[c.x - 10,c.y - 17],[c.x + 2,c.y - 2],[c.x + 15,c.y - 20],[c.x + 35,c.y + 11]]);
      ctx.fill();
    } else if (arena.style === 'neon' || arena.style === 'halo') {
      for (let ray = 0; ray < 8; ray += 1) {
        const a = ray * Math.PI / 4;
        ctx.strokeStyle = arena.secondary; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(c.x + Math.cos(a) * 29, c.y + Math.sin(a) * 29);
        ctx.lineTo(c.x + Math.cos(a) * 39, c.y + Math.sin(a) * 39);
        ctx.stroke();
      }
    }
    drawPixelText(ctx, arena.centerMark, c.x, c.y + 3, '#ffffff', { align: 'center', shadow: '#0b1326', scale: arena.centerMark.length > 8 ? 1 : 2 });
    drawPixelText(ctx, arena.courtWordmark, c.x, worldY(24) + 2, arena.primary, { align: 'center', shadow: '#ffffff' });
    drawPixelText(ctx, arena.courtWordmark, c.x, worldY(WORLD_HEIGHT - 24) - 4, arena.primary, { align: 'center', shadow: '#ffffff' });
  } else {
    drawPixelText(ctx, 'N-OH-BA', c.x, c.y - 3, theme.centerText, { align: 'center', shadow: themeId === 'beach' ? '#24616a' : '#0b1326' });
  }

  strokeLine([[0, 0], [WORLD_WIDTH, 0], [WORLD_WIDTH, WORLD_HEIGHT], [0, WORLD_HEIGHT], [0, 0]], 2.6);

  // Courtside LED advertising boards live just beyond the painted boundary.
  drawCourtsideBillboards(ctx, theme, arena);
  const homeColor = arena?.primary ?? theme.wallAccent;
  const awayColor = arena?.secondary ?? theme.apronStripe;
  drawCourtsideBench(ctx, COURT_CENTER_X - 210 * COURT_SCALE, WORLD_HEIGHT + 40 * COURT_SCALE, homeColor, awayColor, 'HOME');
  drawCourtsideBench(ctx, COURT_CENTER_X + 210 * COURT_SCALE, WORLD_HEIGHT + 40 * COURT_SCALE, awayColor, homeColor, 'AWAY');
  drawCourtsideEquipment(ctx, COURT_CENTER_X - 268 * COURT_SCALE, WORLD_HEIGHT + 43 * COURT_SCALE, homeColor);
  drawCourtsideEquipment(ctx, COURT_CENTER_X + 268 * COURT_SCALE, WORLD_HEIGHT + 43 * COURT_SCALE, awayColor);
  drawCourtsideCamera(ctx, COURT_CENTER_X - 365 * COURT_SCALE, WORLD_HEIGHT + 35 * COURT_SCALE, awayColor);
  drawCourtsideCamera(ctx, COURT_CENTER_X + 365 * COURT_SCALE, WORLD_HEIGHT + 35 * COURT_SCALE, homeColor);



  // Scorer's rail / display strip. Its position and dimensions also stay fixed.
  const tableTop = 350;
  rect(ctx, 0, tableTop, SCENE_WIDTH, VIEW_HEIGHT - tableTop, theme.table);
  rect(ctx, 0, tableTop, SCENE_WIDTH, 2, theme.tableAccent);
  rect(ctx, 0, tableTop + 2, SCENE_WIDTH, 1, theme.wallAccent);
  for (let x = 0; x < SCENE_WIDTH; x += 2) {
    for (let y = tableTop + 5; y < VIEW_HEIGHT - 2; y += 2) rect(ctx, x, y, 1, 1, theme.ledA);
  }
}

const HOOP_TO_BASELINE = HOOPS.left.x;

function getFranchiseCourtLayer(teamId: string): HTMLCanvasElement {
  const cached = franchiseCourtLayers.get(teamId);
  if (cached) {
    franchiseCourtLayers.delete(teamId);
    franchiseCourtLayers.set(teamId, cached);
    return cached;
  }
  const arena = getFranchiseArena(teamId);
  if (!arena) return getCourtLayer();
  const layer = document.createElement('canvas');
  layer.width = SCENE_WIDTH;
  layer.height = VIEW_HEIGHT;
  const ctx = layer.getContext('2d')!;
  drawCourtLayer(ctx, activeCourtTheme, arena);
  franchiseCourtLayers.set(teamId, layer);
  while (franchiseCourtLayers.size > 4) {
    const oldest = franchiseCourtLayers.keys().next().value;
    if (!oldest) break;
    franchiseCourtLayers.delete(oldest);
  }
  return layer;
}

function getCourtLayer(themeId: CourtThemeId = activeCourtTheme): HTMLCanvasElement {
  const cached = courtLayers.get(themeId);
  if (cached) return cached;
  const layer = document.createElement('canvas');
  layer.width = SCENE_WIDTH;
  layer.height = VIEW_HEIGHT;
  const ctx = layer.getContext('2d')!;
  drawCourtLayer(ctx, themeId);
  courtLayers.set(themeId, layer);
  return layer;
}

function drawSpectator(
  ctx: CanvasRenderingContext2D,
  person: typeof spectators[number],
  y = person.y,
  arena?: FranchiseArena,
  excitement = 0
): void {
  const x = Math.round(person.x);
  // Keep the hanging center-hung display unobstructed.
  if (x > 368 && x < 572 && y < 43) return;
  const useHomeColor = !!arena && person.index % 5 < 2;
  const shirt = useHomeColor
    ? (person.index % 2 === 0 ? arena!.primary : arena!.secondary)
    : person.shirt;
  const pose = person.index % 11;
  const torso = pose < 3 ? 7 : 8;
  // Seat shadow and padded back remain visible around each spectator silhouette.
  rect(ctx, x - 5, y + 10, 10, 2, 'rgba(0,0,0,0.34)');
  rect(ctx, x - 5, y + 5, 10, 6, '#172236');
  rect(ctx, x - 4, y + 5, 8, 5, shirt);
  rect(ctx, x - 4, y + 5, 8, 1, 'rgba(255,255,255,0.38)');
  rect(ctx, x - 3, y + 9, 6, 1, rgbaFromHex(shirt, 0.68));
  // Shoulders, forearms and small hands give the crowd a readable human shape.
  rect(ctx, x - 6, y + 6, 2, 4, shirt);
  rect(ctx, x + 4, y + 6, 2, 4, shirt);
  if (pose === 1 || pose === 6) {
    rect(ctx, x - 6, y - 1, 2, 7, person.skin);
    rect(ctx, x + 5, y - 1, 2, 7, person.skin);
    rect(ctx, x - 6, y - 2, 2, 2, '#f2d1ad');
    rect(ctx, x + 5, y - 2, 2, 2, '#f2d1ad');
  } else {
    rect(ctx, x - 6, y + 7, 2, 4, person.skin);
    rect(ctx, x + 5, y + 7, 2, 4, person.skin);
  }
  rect(ctx, x - 2, y - 1, 5, 5, person.skin);
  rect(ctx, x - 2, y - 2, 5, 2, person.hair);
  rect(ctx, x - 3, y, 1, 3, person.skin);
  rect(ctx, x + 3, y, 1, 3, person.skin);
  rect(ctx, x - 1, y + 2, 1, 1, '#241915');
  rect(ctx, x + 1, y + 2, 1, 1, '#241915');
  if (pose === 4 || pose === 9) {
    rect(ctx, x - 1, y - 5, 4, 2, '#f2d1ad');
    rect(ctx, x, y - 7, 2, 2, '#f2d1ad');
  }
  if (pose === 7) {
    // A handful of tiny team-color rally towels adds visual variety to the stands.
    rect(ctx, x + 6, y - 3, 2, 5, shirt);
  }
  void torso;
}

function getFranchiseBackdropLayer(arena: FranchiseArena): HTMLCanvasElement {
  const cached = franchiseBackdropLayers.get(arena.teamId);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = BACKDROP_WIDTH;
  canvas.height = 100;
  const ctx = canvas.getContext('2d')!;
  const dark = arena.style === 'dark' || arena.style === 'neon';
  const top = dark ? '#030711' : '#07101e';
  const bottom = dark ? '#182033' : '#223149';
  const sky = ctx.createLinearGradient(0, 0, 0, 100);
  sky.addColorStop(0, top);
  sky.addColorStop(0.58, '#111c2e');
  sky.addColorStop(1, bottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, BACKDROP_WIDTH, 100);

  // Roof deck, exposed steel trusses and hanging service rails.
  const roof = ctx.createLinearGradient(0, 0, 0, 22);
  roof.addColorStop(0, '#02050b');
  roof.addColorStop(1, '#172337');
  ctx.fillStyle = roof;
  ctx.fillRect(0, 0, BACKDROP_WIDTH, 22);
  ctx.strokeStyle = 'rgba(151,174,201,0.36)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 5);
  for (let x = 0; x <= BACKDROP_WIDTH; x += 78) {
    ctx.lineTo(x + 39, 17);
    ctx.lineTo(Math.min(BACKDROP_WIDTH, x + 78), 5);
  }
  ctx.stroke();
  for (let x = 12; x < BACKDROP_WIDTH; x += 78) {
    rect(ctx, x, 4, 2, 14, '#40516a');
    rect(ctx, x + 2, 15, 37, 1, 'rgba(178,196,219,0.38)');
  }

  // Luxury boxes and the upper concourse sit between the roof and the seating bowl.
  rect(ctx, 0, 17, BACKDROP_WIDTH, 10, '#0a1423');
  rect(ctx, 0, 17, BACKDROP_WIDTH, 1, '#65748a');
  for (let x = 8; x < BACKDROP_WIDTH - 28; x += 46) {
    const suite = ctx.createLinearGradient(0, 18, 0, 26);
    suite.addColorStop(0, '#26364a');
    suite.addColorStop(1, '#101b2a');
    ctx.fillStyle = suite;
    ctx.fillRect(x, 18, 36, 7);
    rect(ctx, x + 2, 19, 32, 1, rgbaFromHex(arena.secondary, 0.78));
    rect(ctx, x + 3, 21, 30, 3, (Math.floor(x / 46) % 3) ? '#182b3d' : '#20384b');
    rect(ctx, x + 1, 25, 34, 1, '#8190a3');
  }

  // Six seating decks with seat backs, aisle gaps, retaining walls and rail highlights.
  for (let tier = 0; tier < 6; tier += 1) {
    const y = 27 + tier * 10;
    const tierGradient = ctx.createLinearGradient(0, y, 0, y + 10);
    tierGradient.addColorStop(0, tier % 2 ? '#18263a' : '#202d41');
    tierGradient.addColorStop(1, '#0b1422');
    ctx.fillStyle = tierGradient;
    ctx.fillRect(0, y, BACKDROP_WIDTH, 10);
    rect(ctx, 0, y, BACKDROP_WIDTH, 1, 'rgba(224,235,247,0.20)');
    for (let x = 3; x < BACKDROP_WIDTH - 7; x += 9) {
      if (Math.floor(x / 116) % 1 === 0 && x % 116 < 5) continue;
      const variation = (Math.floor(x * 3 + tier * 17) % 7);
      const seatColor = variation < 2
        ? rgbaFromHex(arena.primary, 0.92)
        : variation === 2
          ? rgbaFromHex(arena.secondary, 0.82)
          : ['#38465a', '#2a3a50', '#465064', '#27364b'][variation % 4];
      rect(ctx, x, y + 2, 6, 4, seatColor);
      rect(ctx, x + 1, y + 2, 4, 1, 'rgba(255,255,255,0.18)');
      rect(ctx, x, y + 6, 1, 2, '#0a1220');
    }
    // Vertical vomitories divide seating sections into believable blocks.
    for (let aisle = 112; aisle < BACKDROP_WIDTH; aisle += 116) {
      rect(ctx, aisle, y, 5, 9, '#0a1220');
      rect(ctx, aisle + 1, y, 1, 9, 'rgba(211,223,238,0.28)');
    }
    rect(ctx, 0, y + 8, BACKDROP_WIDTH, 1, rgbaFromHex(arena.secondary, 0.48));
  }
  drawArenaBowlDetails(ctx, arena.primary, arena.secondary, arena.style === 'heritage' || arena.style === 'classic');
  drawArenaRoofGrid(ctx, arena.primary, arena.secondary, arena.style === 'heritage' || arena.style === 'classic');

  // Roof-mounted floodlights create soft pools over the seating and court.
  for (const lightX of [105, 292, 648, 835]) {
    const glow = ctx.createRadialGradient(lightX, 7, 1, lightX, 48, 92);
    glow.addColorStop(0, 'rgba(255,247,222,0.22)');
    glow.addColorStop(0.32, 'rgba(216,229,247,0.075)');
    glow.addColorStop(1, 'rgba(216,229,247,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lightX - 92, 0, 184, 96);
    rect(ctx, lightX - 7, 5, 14, 3, '#dce6f0');
    rect(ctx, lightX - 4, 8, 8, 1, '#fff8dc');
  }

  drawArenaArchitectureDetails(ctx, arena.primary, arena.secondary, arena.teamId, arena.style === 'heritage' || arena.style === 'classic');



  // Venue-specific silhouettes keep the thirty arenas from becoming recolors of one room.
  ctx.strokeStyle = rgbaFromHex(arena.secondary, 0.48);
  ctx.lineWidth = arena.style === 'classic' || arena.style === 'heritage' ? 3 : 2;
  ctx.beginPath();
  if (arena.style === 'glass') {
    ctx.moveTo(0, 5); ctx.lineTo(160, 0); ctx.lineTo(320, 13); ctx.lineTo(470, 0);
    ctx.lineTo(620, 13); ctx.lineTo(780, 0); ctx.lineTo(BACKDROP_WIDTH, 5);
  } else if (arena.style === 'halo') {
    ctx.ellipse(BACKDROP_WIDTH / 2, 12, 340, 42, 0, Math.PI, Math.PI * 2);
  } else if (arena.style === 'mountain' || arena.style === 'desert') {
    ctx.moveTo(0, 14); ctx.lineTo(116, 2); ctx.lineTo(220, 15); ctx.lineTo(340, 1);
    ctx.lineTo(470, 15); ctx.lineTo(600, 2); ctx.lineTo(740, 15); ctx.lineTo(860, 1);
    ctx.lineTo(BACKDROP_WIDTH, 14);
  } else {
    ctx.moveTo(0, 16); ctx.lineTo(150, 1); ctx.lineTo(315, 15);
    ctx.lineTo(470, 0); ctx.lineTo(625, 15); ctx.lineTo(790, 1); ctx.lineTo(BACKDROP_WIDTH, 16);
  }
  ctx.stroke();

  if (arena.style === 'parquet' || arena.style === 'classic' || arena.style === 'heritage') {
    for (let x = 48; x < BACKDROP_WIDTH; x += 112) {
      rect(ctx, x, 4, 13, 23, '#101a2a');
      rect(ctx, x + 2, 6, 9, 2, arena.secondary);
      rect(ctx, x + 3, 12, 7, 11, rgbaFromHex(arena.primary, 0.86));
      rect(ctx, x + 4, 14, 5, 1, 'rgba(255,255,255,0.52)');
    }
  } else if (arena.style === 'glass' || arena.style === 'steel') {
    ctx.strokeStyle = rgbaFromHex(arena.secondary, 0.58);
    ctx.lineWidth = 2;
    for (let x = 22; x < BACKDROP_WIDTH; x += 84) {
      ctx.beginPath(); ctx.moveTo(x, 2); ctx.lineTo(x + 34, 84); ctx.stroke();
    }
    rect(ctx, 0, 4, BACKDROP_WIDTH, 2, '#64748b');
  } else if (arena.style === 'halo' || arena.style === 'neon') {
    ctx.strokeStyle = arena.secondary;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(BACKDROP_WIDTH / 2, 24, 310, 19, 0, 0.05, Math.PI - 0.05); ctx.stroke();
    ctx.strokeStyle = rgbaFromHex(arena.primary, 0.8);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(BACKDROP_WIDTH / 2, 28, 270, 13, 0, 0.05, Math.PI - 0.05); ctx.stroke();
  } else if (arena.style === 'industrial') {
    for (let x = 10; x < BACKDROP_WIDTH; x += 120) {
      rect(ctx, x, 3, 5, 86, '#354255');
      rect(ctx, x + 8, 3, 2, 86, rgbaFromHex(arena.primary, 0.75));
    }
  }

  // Center-hung four-sided video board with twin side displays and visible suspension.
  rect(ctx, 408, 0, 4, 10, '#8594a8');
  rect(ctx, 528, 0, 4, 10, '#8594a8');
  rect(ctx, 368, 5, 204, 36, '#03070d');
  rect(ctx, 371, 8, 198, 30, '#182337');
  rect(ctx, 373, 10, 38, 25, '#07111e');
  rect(ctx, 531, 10, 38, 25, '#07111e');
  rect(ctx, 413, 9, 114, 27, '#0a1422');
  rect(ctx, 413, 9, 114, 2, arena.secondary);
  rect(ctx, 413, 34, 114, 2, arena.primary);
  rect(ctx, 374, 11, 36, 2, arena.primary);
  rect(ctx, 532, 11, 36, 2, arena.secondary);
  drawPixelText(ctx, 'H 00', 392, 19, '#f5f7fb', { align: 'center', scale: 1 });
  drawPixelText(ctx, 'A 00', 550, 19, '#f5f7fb', { align: 'center', scale: 1 });
  drawPixelText(ctx, arena.city, 470, 16, '#ffffff', { align: 'center', scale: 1 });
  const venueWords = arena.arenaName.toUpperCase().split(' ');
  let venueLineA = '';
  let venueLineB = '';
  for (const word of venueWords) {
    const next = venueLineA ? venueLineA + ' ' + word : word;
    if (next.length <= 18 && !venueLineB) venueLineA = next;
    else venueLineB = venueLineB ? venueLineB + ' ' + word : word;
  }
  drawPixelText(ctx, venueLineA, 470, 24, arena.secondary, { align: 'center', scale: 1 });
  if (venueLineB) drawPixelText(ctx, venueLineB, 470, 32, arena.secondary, { align: 'center', scale: 1 });

  // Continuous LED ribbon boards and the lower arena fascia.
  rect(ctx, 0, 88, BACKDROP_WIDTH, 3, '#070d17');
  rect(ctx, 0, 89, BACKDROP_WIDTH, 1, arena.primary);
  for (let x = 4; x < BACKDROP_WIDTH; x += 18) {
    rect(ctx, x, 91, 12, 2, x % 3 ? arena.secondary : arena.primary);
    rect(ctx, x + 2, 94, 8, 1, 'rgba(255,255,255,0.22)');
  }
  rect(ctx, 0, 97, BACKDROP_WIDTH, 3, '#050a12');
  rect(ctx, 0, 97, BACKDROP_WIDTH, 1, rgbaFromHex(arena.secondary, 0.84));

  franchiseBackdropLayers.set(arena.teamId, canvas);
  return canvas;
}

function getFranchiseCrowdLayer(arena: FranchiseArena): HTMLCanvasElement {
  const cached = franchiseCrowdLayers.get(arena.teamId);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = BACKDROP_WIDTH;
  canvas.height = 100;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(getFranchiseBackdropLayer(arena), 0, 0);
  for (const person of spectators) {
    if (person.empty) continue;
    drawSpectator(ctx, person, person.y, arena);
  }
  franchiseCrowdLayers.set(arena.teamId, canvas);
  return canvas;
}

function getPvpCrowdLayer(themeId: CourtThemeId): HTMLCanvasElement {
  const cached = pvpCrowdLayers.get(themeId);
  if (cached) return cached;
  const layerCanvas = document.createElement('canvas');
  layerCanvas.width = BACKDROP_WIDTH;
  layerCanvas.height = 100;
  const layer = layerCanvas.getContext('2d')!;
  layer.drawImage(getBackdropLayer(themeId), 0, 0);
  for (const person of spectators) {
    if (person.empty) continue;
    drawSpectator(layer, person);
  }
  pvpCrowdLayers.set(themeId, layerCanvas);
  return layerCanvas;
}

export function drawCourtPreview(canvas: HTMLCanvasElement, themeId: CourtThemeId): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  const backdropHeight = Math.max(12, Math.round(canvas.height * 0.25));
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(getBackdropLayer(themeId), 0, 0, BACKDROP_WIDTH, 100, 0, 0, canvas.width, backdropHeight);
  ctx.drawImage(getCourtLayer(themeId), 0, 0, SCENE_WIDTH, VIEW_HEIGHT, 0, backdropHeight, canvas.width, canvas.height - backdropHeight);
}

/** Paint a compact, true-to-render preview of one NBA franchise's court and arena bowl. */
export function drawArenaCourtPreview(canvas: HTMLCanvasElement, teamId: string): void {
  const arena = getFranchiseArena(teamId);
  const ctx = canvas.getContext('2d');
  if (!ctx || !arena) return;
  ctx.imageSmoothingEnabled = false;
  const backdropHeight = Math.max(12, Math.round(canvas.height * 0.25));
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(getFranchiseBackdropLayer(arena), 0, 0, BACKDROP_WIDTH, 100, 0, 0, canvas.width, backdropHeight);
  ctx.drawImage(getFranchiseCourtLayer(teamId), 0, 0, SCENE_WIDTH, VIEW_HEIGHT, 0, backdropHeight, canvas.width, canvas.height - backdropHeight);
}

function drawCrowd(ctx: CanvasRenderingContext2D, time: number, excitement: number, camX: number, lowCost = false, themeId: CourtThemeId = activeCourtTheme, arenaTeamId: string | null = activeArenaTeamId): void {
  const offset = Math.round(camX * 0.8);
  const arena = getFranchiseArena(arenaTeamId);
  const indoor = !!arena || themeId === 'arena' || themeId === 'retro';
  // Offline and network matches reuse one pre-painted crowd instead of
  // submitting hundreds of individual seat/person rectangles on every frame.
  const layer = arena
    ? getFranchiseCrowdLayer(arena)
    : indoor
      ? getPvpCrowdLayer(themeId)
      : getBackdropLayer(themeId);
  ctx.drawImage(layer, -offset, 0);
  void lowCost;

  // A capped set of deterministic raised hands retains a little celebration
  // motion without repainting complete spectator figures at 60 Hz.
  if (!indoor || excitement < 0.24) return;
  ctx.save();
  ctx.translate(-offset, 0);
  ctx.globalAlpha = Math.min(0.72, excitement * 0.7);
  const beat = Math.floor(time * 5);
  for (let i = 0; i < 12; i += 1) {
    const person = spectators[(i * 37 + beat * 11) % spectators.length];
    if (person.empty || (person.x > 368 && person.x < 572 && person.y < 43)) continue;
    const x = Math.round(person.x);
    const y = Math.round(person.y + Math.sin(time * 10 + person.phase) * 1.4);
    rect(ctx, x - 6, y - 2, 2, 5, person.skin);
    rect(ctx, x + 5, y - 2, 2, 5, person.skin);
    rect(ctx, x - 6, y - 3, 2, 2, '#f4d9ac');
    rect(ctx, x + 5, y - 3, 2, 2, '#f4d9ac');
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Hoops
// ---------------------------------------------------------------------------
// Hoops

function drawStanchion(
  ctx: CanvasRenderingContext2D,
  hoop: typeof HOOPS.left | typeof HOOPS.right,
  arena?: FranchiseArena
): void {
  const f = hoop.facing;
  const boardX = hoop.x - f * BACKBOARD_OFFSET;
  const baseX = hoop.x - f * (HOOP_TO_BASELINE + 34);
  const base = pt(baseX, COURT_CENTER_Y);
  const poleTop = pt(baseX, COURT_CENTER_Y, 172);
  const armEnd = pt(boardX - f * 4, COURT_CENTER_Y, 150);
  const primary = arena?.primary ?? TEAM_COLORS[hoop === HOOPS.left ? 0 : 1].jersey;
  const secondary = arena?.secondary ?? TEAM_COLORS[hoop === HOOPS.left ? 0 : 1].trim;

  // Weighted floor base with visible protective padding and anchor plates.
  rect(ctx, base.x - 19, base.y - 15, 38, 17, '#0b1422');
  rect(ctx, base.x - 18, base.y - 14, 36, 13, '#25354c');
  rect(ctx, base.x - 18, base.y - 14, 36, 2, '#8291a5');
  rect(ctx, base.x - 17, base.y - 2, 34, 2, '#101a2a');
  rect(ctx, base.x - 13, base.y + 1, 4, 2, '#8493a5');
  rect(ctx, base.x + 9, base.y + 1, 4, 2, '#8493a5');
  rect(ctx, base.x - 15, base.y - 10, 30, 7, primary);
  rect(ctx, base.x - 15, base.y - 10, 30, 1, 'rgba(255,255,255,0.35)');
  rect(ctx, base.x - 15, base.y - 4, 30, 1, secondary);
  if (arena) {
    drawPixelText(ctx, arena.teamId, base.x, base.y - 8, '#ffffff', { align: 'center', scale: 1, shadow: '#09101b' });
  }

  // Heavy steel mast, diagonal brace and a second highlight edge.
  ctx.lineCap = 'square';
  ctx.strokeStyle = '#0a111c';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y - 12);
  ctx.lineTo(poleTop.x, poleTop.y);
  ctx.lineTo(armEnd.x, armEnd.y);
  ctx.stroke();
  ctx.strokeStyle = '#60738b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(base.x - 2, base.y - 12);
  ctx.lineTo(poleTop.x - 2, poleTop.y + 1);
  ctx.lineTo(armEnd.x, armEnd.y - 1);
  ctx.stroke();
  ctx.strokeStyle = '#b6c3d0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(base.x + 2, base.y - 16);
  ctx.lineTo(poleTop.x + 1, poleTop.y + 1);
  ctx.lineTo(armEnd.x + 1, armEnd.y);
  ctx.stroke();

  const braceStart = pt(baseX, COURT_CENTER_Y, 48);
  const braceEnd = pt(boardX - f * 30, COURT_CENTER_Y, 126);
  ctx.strokeStyle = '#23344b';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(braceStart.x, braceStart.y); ctx.lineTo(braceEnd.x, braceEnd.y); ctx.stroke();
  ctx.strokeStyle = rgbaFromHex(secondary, 0.86);
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(braceStart.x - 1, braceStart.y); ctx.lineTo(braceEnd.x - 1, braceEnd.y); ctx.stroke();

  // Compact shot-clock housing above the glass, including a red LED 24 readout.
  const clock = pt(boardX - f * 4, COURT_CENTER_Y, 178);
  rect(ctx, clock.x - 13, clock.y - 5, 26, 13, '#050a12');
  rect(ctx, clock.x - 12, clock.y - 4, 24, 11, '#1c2a3c');
  rect(ctx, clock.x - 11, clock.y - 3, 22, 1, '#8c9aac');
  drawPixelText(ctx, '24', clock.x, clock.y + 5, '#ff625d', { align: 'center', scale: 2, shadow: '#210909' });
  rect(ctx, clock.x - 13, clock.y + 8, 26, 1, secondary);
}

const stanchionLayers = new Map<string, HTMLCanvasElement>();

/** Static venue-specific basket systems are rasterized once and reused during play. */
function getStanchionLayer(arenaTeamId: string | null = activeArenaTeamId): HTMLCanvasElement {
  const key = arenaTeamId ?? 'default';
  const cached = stanchionLayers.get(key);
  if (cached) return cached;
  const layer = document.createElement('canvas');
  layer.width = SCENE_WIDTH;
  layer.height = VIEW_HEIGHT;
  const layerContext = layer.getContext('2d')!;
  const arena = getFranchiseArena(arenaTeamId);
  drawStanchion(layerContext, HOOPS.left, arena);
  drawStanchion(layerContext, HOOPS.right, arena);
  stanchionLayers.set(key, layer);
  while (stanchionLayers.size > 8) {
    const oldest = stanchionLayers.keys().next().value;
    if (!oldest) break;
    stanchionLayers.delete(oldest);
  }
  return layer;
}

function drawBackboardAndBackRim(ctx: CanvasRenderingContext2D, hoop: typeof HOOPS.left | typeof HOOPS.right, game: GameEngine): void {
  const f = hoop.facing;
  const boardX = hoop.x - f * BACKBOARD_OFFSET;
  const shake = Math.sin(game.gameTime * 60) * (game.rimShake[hoop.x] ?? 0) * 1.5;
  // The board is cheated a little toward the camera so it reads as a panel, not an edge.
  const skew = (y: number): number => boardX - f * (y - COURT_CENTER_Y) * 0.26;
  const corners = [
    pt(skew(COURT_CENTER_Y - BACKBOARD_HALF_WIDTH), COURT_CENTER_Y - BACKBOARD_HALF_WIDTH, BACKBOARD_Z_MAX),
    pt(skew(COURT_CENTER_Y + BACKBOARD_HALF_WIDTH), COURT_CENTER_Y + BACKBOARD_HALF_WIDTH, BACKBOARD_Z_MAX),
    pt(skew(COURT_CENTER_Y + BACKBOARD_HALF_WIDTH), COURT_CENTER_Y + BACKBOARD_HALF_WIDTH, BACKBOARD_Z_MIN),
    pt(skew(COURT_CENTER_Y - BACKBOARD_HALF_WIDTH), COURT_CENTER_Y - BACKBOARD_HALF_WIDTH, BACKBOARD_Z_MIN)
  ].map((p) => ({ x: p.x, y: p.y + shake * 0.4 }));
  ctx.beginPath();
  corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  const glassGradient = ctx.createLinearGradient(0, corners[0].y, 0, corners[2].y);
  glassGradient.addColorStop(0, 'rgba(244,252,255,0.70)');
  glassGradient.addColorStop(0.38, 'rgba(170,211,230,0.34)');
  glassGradient.addColorStop(1, 'rgba(226,244,250,0.58)');
  ctx.fillStyle = glassGradient;
  ctx.fill();
  ctx.strokeStyle = '#101828';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = '#f4f8fb';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Glass glint.
  // Metal corner clips and bolt heads make the tempered-glass frame read as hardware.
  for (const corner of corners) {
    rect(ctx, corner.x - 3, corner.y - 3, 6, 3, '#65788d');
    rect(ctx, corner.x - 2, corner.y - 2, 4, 1, '#d9e5ed');
    rect(ctx, corner.x, corner.y - 2, 1, 1, '#25364a');
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  const g0 = pt(skew(COURT_CENTER_Y - BACKBOARD_HALF_WIDTH + 12), COURT_CENTER_Y - BACKBOARD_HALF_WIDTH + 12, BACKBOARD_Z_MAX - 8);
  const g1 = pt(skew(COURT_CENTER_Y - BACKBOARD_HALF_WIDTH + 34), COURT_CENTER_Y - BACKBOARD_HALF_WIDTH + 34, BACKBOARD_Z_MIN + 12);
  ctx.beginPath(); ctx.moveTo(g0.x, g0.y); ctx.lineTo(g1.x, g1.y); ctx.stroke();
  // Shooter's square.
  const squareNear = COURT_CENTER_Y - 18 * COURT_SCALE;
  const squareFar = COURT_CENTER_Y + 18 * COURT_SCALE;
  const s = [
    pt(skew(squareNear), squareNear, RIM_Z + 34), pt(skew(squareFar), squareFar, RIM_Z + 34),
    pt(skew(squareFar), squareFar, RIM_Z + 4), pt(skew(squareNear), squareNear, RIM_Z + 4)
  ];
  ctx.beginPath();
  s.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y + shake * 0.4) : ctx.moveTo(p.x, p.y + shake * 0.4)));
  ctx.closePath();
  ctx.strokeStyle = '#e2533f';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Bracket.
  const bracket = pt(boardX, COURT_CENTER_Y, RIM_Z - 2);
  const rimBack = pt(hoop.x - f * RIM_RADIUS, COURT_CENTER_Y, RIM_Z);
  ctx.strokeStyle = '#1b2436';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(bracket.x, bracket.y + shake); ctx.lineTo(rimBack.x, rimBack.y + shake); ctx.stroke();
  // Back half of the rim.
  const rim = pt(hoop.x, COURT_CENTER_Y, RIM_Z);
  const rx = RIM_RADIUS * COURT_SCREEN_WIDTH / WORLD_WIDTH;
  const ry = RIM_RADIUS * COURT_SCREEN_SPAN / WORLD_HEIGHT;
  ctx.strokeStyle = '#8f2f22';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(rim.x, rim.y + shake, rx, ry, 0, Math.PI, Math.PI * 2); ctx.stroke();
}

const NET_DIVISIONS = 10;
// Reused scratch geometry avoids allocating 22 point objects for each rim per frame.
const netTopX = new Float32Array(NET_DIVISIONS + 1);
const netTopY = new Float32Array(NET_DIVISIONS + 1);
const netBottomX = new Float32Array(NET_DIVISIONS + 1);
const netBottomY = new Float32Array(NET_DIVISIONS + 1);

function drawNetAndFrontRim(ctx: CanvasRenderingContext2D, hoop: typeof HOOPS.left | typeof HOOPS.right, game: GameEngine): void {
  const rim = pt(hoop.x, COURT_CENTER_Y, RIM_Z);
  const shake = Math.sin(game.gameTime * 60) * (game.rimShake[hoop.x] ?? 0) * 1.5;
  const sway = game.netSway[hoop.x] ?? 0;
  const rx = RIM_RADIUS * COURT_SCREEN_WIDTH / WORLD_WIDTH;
  const ry = RIM_RADIUS * COURT_SCREEN_SPAN / WORLD_HEIGHT;
  const cy = rim.y + shake;
  const depth = 19 + sway * 6;
  const bottomR = rx * 0.55;
  const rimMotion = Math.max(Math.abs(sway), game.rimShake[hoop.x] ?? 0);
  if (rimMotion > 0.035) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(0.38, rimMotion * 0.72);
    ctx.drawImage(getRimGlowSprite(), rim.x - 28, cy - 15);
    ctx.restore();
  }
  for (let i = 0; i <= NET_DIVISIONS; i += 1) {
    const angle = Math.PI * i / NET_DIVISIONS;
    const wobble = Math.sin(game.gameTime * 22 + i) * sway * 2;
    netTopX[i] = rim.x + Math.cos(angle) * rx;
    netTopY[i] = cy + Math.sin(angle) * ry;
    netBottomX[i] = rim.x + Math.cos(angle) * bottomR + wobble;
    netBottomY[i] = cy + depth + Math.sin(angle) * ry * 0.5;
  }

  // Submit the whole mesh as one path and one stroke instead of 23 tiny strokes.
  ctx.strokeStyle = 'rgba(250,250,244,0.92)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= NET_DIVISIONS; i += 1) {
    const next = Math.min(NET_DIVISIONS, i + 1);
    const previous = Math.max(0, i - 1);
    ctx.moveTo(netTopX[i], netTopY[i]);
    ctx.lineTo(netBottomX[next], netBottomY[next]);
    ctx.moveTo(netTopX[i], netTopY[i]);
    ctx.lineTo(netBottomX[previous], netBottomY[previous]);
  }
  ctx.moveTo(netBottomX[0], netBottomY[0]);
  for (let i = 1; i <= NET_DIVISIONS; i += 1) ctx.lineTo(netBottomX[i], netBottomY[i]);
  ctx.stroke();

  // Front half of the rim.
  ctx.strokeStyle = '#7a2216';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(rim.x, cy + 0.5, rx, ry, 0, 0, Math.PI); ctx.stroke();
  ctx.strokeStyle = '#ff6a3d';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(rim.x, cy - 0.5, rx, ry, 0, 0.15, Math.PI - 0.15); ctx.stroke();
  rect(ctx, rim.x - 2, cy + ry - 2, 3, 1, '#ffc29a');
}

// ---------------------------------------------------------------------------
// Actors

function choosePose(actor: Actor, game: GameEngine, ballCarrier: Actor | null): { pose: SpritePose; frame: number } {
  const speed = Math.hypot(actor.vx, actor.vy);
  const t = actor.animTime;
  if (actor.shot) {
    if (actor.shot.kind === 'dunk') return {
      pose: 'dunk',
      frame: actor.shot.dunkStyle ? getDunkAnimationFrame(actor.shot.elapsed, actor.shot.releaseAt) : 0
    };
    const mechanics = getShotMechanics(actor.profile);
    const progress = getShotProgress(actor.shot.elapsed, actor.shot.releaseAt, mechanics.meterCenter);
    return { pose: 'shoot', frame: getShotSpriteFrame(progress) };
  }
  if (actor.dribbleGathered && actor.pumpFakeTimer > 0) return { pose: 'shoot', frame: getShotSpriteFrame(1) };
  if (actor.dribbleGathered) return { pose: 'hold', frame: 0 };
  switch (actor.action) {
    case 'shoot': return { pose: 'shootRelease', frame: 0 };
    case 'dunk': return { pose: 'dunk', frame: actor.dunkStyle ? DUNK_SPRITE_FRAMES - 1 : 0 };
    case 'block': return { pose: 'block', frame: 0 };
    case 'jump': return { pose: 'jump', frame: 0 };
    case 'pass': return { pose: 'pass', frame: 0 };
  }
  if (actor.hasBall) {
    if (speed > 40) return { pose: 'dribble', frame: Math.floor(t * 9) };
    return { pose: 'dribbleIdle', frame: Math.floor(actor.dribblePhase / Math.PI) };
  }
  const defending = ballCarrier && ballCarrier.team !== actor.team &&
    Math.hypot(ballCarrier.x - actor.x, ballCarrier.y - actor.y) < 120;
  if (defending && speed < 150) return { pose: 'defend', frame: Math.floor(t * 4) };
  if (speed > 40) return { pose: 'run', frame: Math.floor(t * 9) };
  return { pose: 'idle', frame: Math.floor(t * 1.6) };
}

function drawActorShadow(ctx: CanvasRenderingContext2D, actor: Actor, game: GameEngine): void {
  const x = Math.round(worldX(actor.x, actor.y));
  const y = Math.round(worldY(actor.y));
  const lift = Math.min(1, actor.z / 120);
  const w = (13 + actor.profile.appearance.bodyWidth * 4) * (1 - lift * 0.4);
  const shadowWidth = w * 2.85;
  const shadowHeight = 14 * (1 - lift * 0.22);
  ctx.globalAlpha = 1 - lift * 0.3;
  ctx.drawImage(getSoftShadowSprite(), x - shadowWidth / 2, y - shadowHeight / 2, shadowWidth, shadowHeight);
  ctx.globalAlpha = 1;
  // Team ring and the user's selection ring remain crisp above the soft shadow.
  const controlled = actor.id === game.localControlledId;
  ctx.lineWidth = controlled ? 2 : 1;
  ctx.strokeStyle = controlled ? '#ffe45c' : actor.team === 0 ? 'rgba(255,110,110,0.55)' : 'rgba(120,170,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(x, y, controlled ? 18 : 15, controlled ? 6 : 5, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawActor(ctx: CanvasRenderingContext2D, actor: Actor, game: GameEngine, ballCarrier: Actor | null): void {
  const sx = Math.round(worldX(actor.x, actor.y));
  const sy = Math.round(worldY(actor.y, actor.z));
  const { pose, frame } = choosePose(actor, game, ballCarrier);
  const shotStyle = pose === 'shoot' || pose === 'shootRelease' ? getShotMechanics(actor.profile).style : undefined;
  const dunkStyle = pose === 'dunk' ? (actor.shot?.kind === 'dunk' ? actor.shot.dunkStyle : actor.dunkStyle) : null;
  const sprite = getPlayerSprite(actor.profile, actor.team, actor.view, pose, frame, shotStyle, dunkStyle);
  const flip = actor.view === 'side' && actor.facing < 0;
  ctx.save();
  if (flip) {
    ctx.translate(sx, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(sprite, -ANCHOR_X, sy - ANCHOR_Y);
  } else {
    ctx.drawImage(sprite, sx - ANCHOR_X, sy - ANCHOR_Y);
  }
  ctx.restore();
  if (actor.stunned > 0) {
    for (let i = 0; i < 3; i += 1) {
      const a = game.gameTime * 8 + i * 2.1;
      rect(ctx, sx + Math.cos(a) * 9 - 1, sy - 66 + Math.sin(a) * 3, 2, 2, '#ffe45c');
    }
  }
  if (game.onFireTeam === actor.team && Math.floor(game.gameTime * 12 + actor.index) % 2 === 0) {
    rect(ctx, sx - 12 + ((actor.index * 7 + Math.floor(game.gameTime * 20)) % 24), sy - 30 - (Math.floor(game.gameTime * 30) % 16), 2, 3, '#ff8b35');
  }
}

const playerOverlayLabelCache = new Map<string, { name: string; width: number }>();
const PLAYER_OVERLAY_FONT = 'bold 8px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';

function drawActorOverlay(ctx: CanvasRenderingContext2D, actor: Actor, game: GameEngine): void {
  if (actor.id !== game.localControlledId) return;
  const sx = Math.round(worldX(actor.x, actor.y));
  const sy = Math.round(worldY(actor.y, actor.z));
  const headTop = sy - 66 - (actor.profile.appearance.heightScale - 1) * 30;
  const bob = Math.round(Math.sin(game.gameTime * 6) * 1.5);
  ctx.fillStyle = '#10182c';
  ctx.beginPath(); ctx.moveTo(sx - 6, headTop - 9 + bob); ctx.lineTo(sx + 6, headTop - 9 + bob); ctx.lineTo(sx, headTop - 1 + bob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffe45c';
  ctx.beginPath(); ctx.moveTo(sx - 4, headTop - 8 + bob); ctx.lineTo(sx + 4, headTop - 8 + bob); ctx.lineTo(sx, headTop - 3 + bob); ctx.closePath(); ctx.fill();
  // Stamina pip bar.
  const w = 20;
  rect(ctx, sx - w / 2 - 1, headTop - 14 + bob, w + 2, 4, '#10182c');
  rect(ctx, sx - w / 2, headTop - 13 + bob, w * actor.stamina / 100, 2, actor.stamina > 30 ? '#8be56c' : '#ff8a5c');
  // Name tag.
  let label = playerOverlayLabelCache.get(actor.profile.id);
  if (!label) {
    const name = localizePlayerName(actor.profile.name);
    ctx.font = PLAYER_OVERLAY_FONT;
    label = { name, width: Math.ceil(ctx.measureText(name).width) + 8 };
    playerOverlayLabelCache.set(actor.profile.id, label);
  }
  const { name } = label;
  const tw = label.width;
  ctx.font = PLAYER_OVERLAY_FONT;
  const ty = Math.round(worldY(actor.y)) + 7;
  rect(ctx, sx - tw / 2, ty, tw, 11, 'rgba(10,15,28,0.85)');
  rect(ctx, sx - tw / 2, ty, 2, 11, '#ffe45c');
  ctx.fillStyle = '#fff4d8';
  ctx.textAlign = 'center';
  ctx.fillText(name, sx + 1, ty + 8);
}

// ---------------------------------------------------------------------------
// Ball

const BALL_TRAIL_CAPACITY = 8;
const BALL_TRAIL_DURATION = 0.12;
const ballTrailX = new Float32Array(BALL_TRAIL_CAPACITY);
const ballTrailY = new Float32Array(BALL_TRAIL_CAPACITY);
const ballTrailTime = new Float64Array(BALL_TRAIL_CAPACITY);
let ballTrailStart = 0;
let ballTrailCount = 0;
let ballTrailLastGameTime = 0;

function resetBallTrail(): void {
  ballTrailStart = 0;
  ballTrailCount = 0;
  ballTrailLastGameTime = 0;
}

function drawBallShadow(ctx: CanvasRenderingContext2D, game: GameEngine, offsetX = 0, offsetY = 0): void {
  const ball = game.ball;
  if (!ball) return;
  const x = worldX(ball.x + offsetX, ball.y + offsetY);
  const y = worldY(ball.y + offsetY);
  const h = Math.max(0, ball.z - BALL_RADIUS);
  const s = Math.max(0.35, 1 - h / 260);
  ctx.globalAlpha = 0.82 * s;
  ctx.drawImage(getSoftShadowSprite(), Math.round(x) - 9 * s, Math.round(y) - 3.4 * s, 18 * s, 6.8 * s);
  ctx.globalAlpha = 1;
}

function drawBall(ctx: CanvasRenderingContext2D, game: GameEngine, ballCarrier: Actor | null, offsetX = 0, offsetY = 0): void {
  const ball = game.ball;
  if (!ball) return;
  const x = Math.round(worldX(ball.x + offsetX, ball.y + offsetY));
  const y = Math.round(worldY(ball.y + offsetY, ball.z));

  if (game.gameTime < ballTrailLastGameTime) resetBallTrail();
  ballTrailLastGameTime = game.gameTime;
  if (ball.mode === 'shot' || ball.mode === 'pass') {
    if (ballTrailCount === BALL_TRAIL_CAPACITY) {
      ballTrailStart = (ballTrailStart + 1) % BALL_TRAIL_CAPACITY;
      ballTrailCount -= 1;
    }
    const write = (ballTrailStart + ballTrailCount) % BALL_TRAIL_CAPACITY;
    ballTrailX[write] = x;
    ballTrailY[write] = y;
    ballTrailTime[write] = game.gameTime;
    ballTrailCount += 1;
  }
  while (ballTrailCount > 0 && game.gameTime - ballTrailTime[ballTrailStart] > BALL_TRAIL_DURATION) {
  const isHotBall = game.onFireTeam !== null && ball.ownerId !== null &&
    ballCarrier?.id === ball.ownerId && ballCarrier.team === game.onFireTeam;
  if (ball.mode === 'shot' || ball.mode === 'pass' || isHotBall) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = ball.mode === 'shot' ? 0.62 : 0.34;
    ctx.drawImage(getBallGlowSprite(), x - 20, y - 20);
    ctx.restore();
  }

    ballTrailStart = (ballTrailStart + 1) % BALL_TRAIL_CAPACITY;
    ballTrailCount -= 1;
  }
  for (let i = 0; i < ballTrailCount; i += 1) {
    const index = (ballTrailStart + i) % BALL_TRAIL_CAPACITY;
    const alpha = 1 - (game.gameTime - ballTrailTime[index]) / BALL_TRAIL_DURATION;
    ctx.fillStyle = `rgba(255,190,110,${0.35 * alpha})`;
    ctx.fillRect(ballTrailX[index] - 3, ballTrailY[index] - 3, 6, 6);
  }
  const spinFrame = ball.mode === 'held'
    ? Math.floor(game.gameTime * 10)
    : Math.floor(game.gameTime * Math.max(4, Math.abs(ball.spin) * 2 + Math.hypot(ball.vx, ball.vy) / 40));
  ctx.drawImage(getBallSprite(spinFrame), x - BALL_ANCHOR, y - BALL_ANCHOR);
  if (game.onFireTeam !== null && ball.ownerId && ballCarrier?.id === ball.ownerId && ballCarrier.team === game.onFireTeam) {
    const f = Math.floor(game.gameTime * 14) % 3;
    rect(ctx, x - 3 + f, y - 10 - f, 2, 3, '#ffb437');
    rect(ctx, x + 2 - f, y - 9, 2, 2, '#ff6d45');
  }
}

// ---------------------------------------------------------------------------
// HUD

const KOREAN_FONT = '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

function hangulText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, size = 10, align: CanvasTextAlign = 'center', shadow = '#05080f'): void {
  ctx.font = `bold ${size}px ${KOREAN_FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = shadow;
  ctx.fillText(text, x + 1, y + 1);
  ctx.fillText(text, x, y + 1);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

const isAscii = (t: string): boolean => /^[\x20-\x7e]*$/.test(t);

export interface ScoreboardTeamInfo {
  shortName: string;
  primary: string;
  accent: string;
}

const SCOREBOARD_TEAM_INDICES = [0, 1] as const;

let scoreboardTeams: [ScoreboardTeamInfo, ScoreboardTeamInfo] = [
  { shortName: 'HOME', primary: '#b8424b', accent: '#f4c5c8' },
  { shortName: 'AWAY', primary: '#345e91', accent: '#b8d9ff' }
];

/** Sets the club labels and colors shown in the in-game score bug. */
export function setScoreboardTeams(home: ScoreboardTeamInfo, away: ScoreboardTeamInfo): void {
  scoreboardTeams = [{ ...home }, { ...away }];
}

function drawScoreboard(ctx: CanvasRenderingContext2D, game: GameEngine): void {
  // Compact two-row broadcast score bug, anchored outside the moving camera.
  const left = 8, top = 8;
  const teamW = 44, scoreW = 27, clockW = 62;
  const rowH = 14, gap = 1;
  const w = teamW + scoreW + clockW;
  const h = rowH * 2 + gap + 4;
  const clockX = left + teamW + scoreW;

  rect(ctx, left - 2, top - 2, w + 4, h + 4, '#03070d');
  rect(ctx, left, top, w, h, '#111a28');
  rect(ctx, left, top, w, 1, '#d8e1eb');

  for (const team of SCOREBOARD_TEAM_INDICES) {
    const y = top + 2 + team * (rowH + gap);
    const info = scoreboardTeams[team];
    const flash = game.scoreFlash > 0 && game.lastScoreTeam === team && Math.floor(game.gameTime * 16) % 2 === 0;

    rect(ctx, left + 1, y, teamW - 1, rowH, info.primary);
    rect(ctx, left + 1, y, 2, rowH, info.accent);
    drawPixelText(ctx, info.shortName.slice(0, 4), left + teamW / 2 + 1, y + 4, '#ffffff', { align: 'center' });

    rect(ctx, left + teamW, y, scoreW, rowH, flash ? '#fff0bd' : '#edf0f3');
    drawPixelText(ctx, String(game.score[team]).padStart(2, '0'), left + teamW + scoreW / 2, y + 4,
      '#151b24', { align: 'center' });

    if (game.onFireTeam === team) {
      rect(ctx, left + teamW - 3, y + 2, 2, rowH - 4, '#ff9c45');
    } else if (game.possession === team) {
      rect(ctx, left + teamW - 3, y + 4, 2, 6, '#f6b84d');
    }
  }

  rect(ctx, clockX, top + 1, clockW - 1, h - 2, '#182334');
  rect(ctx, clockX, top + 1, 1, h - 2, '#53647d');
  if (game.trainingMode) {
    const drill = game.trainingMode === 'shoot' ? 'SHOT' : game.trainingMode === 'block' ? 'BLOCK' : 'STEAL';
    drawPixelText(ctx, 'TRAIN', clockX + clockW / 2, top + 8, '#f3d27f', { align: 'center' });
    drawPixelText(ctx, drill, clockX + clockW / 2, top + 23, '#e5edf6', { align: 'center' });
  } else {
    const period = game.quarter <= 2
      ? (game.quarter === 1 ? '1ST' : '2ND')
      : game.quarter === 3 ? 'OT' : 'OT' + (game.quarter - 2);
    drawPixelText(ctx, formatClock(game.timeLeft), clockX + clockW / 2, top + 8,
      game.timeLeft < 10 ? '#ff877d' : '#ffffff', { align: 'center' });
    drawPixelText(ctx, period + ' ' + String(Math.ceil(game.shotClock)).padStart(2, '0'),
      clockX + clockW / 2, top + 23, game.shotClock <= 5 ? '#ff7e73' : '#c8d4e3', { align: 'center' });
  }
}

function drawShotMeter(ctx: CanvasRenderingContext2D, game: GameEngine): void {
  const meter = game.shotMeter;
  if (!meter) return;
  const shooter = game.actors.find((a) => a.id === meter.actorId);
  if (!shooter) return;
  const zones = getShotMeterZones(meter.distance, meter.skill, meter.threePoint, meter.center);
  const h = 38, w = 5;
  const sx = Math.round(worldX(shooter.x, shooter.y)) + 16;
  const sy = Math.round(worldY(shooter.y, shooter.z)) - 66;
  const at = (p: number): number => Math.round(sy + h - p * h);
  rect(ctx, sx - 1, sy - 1, w + 2, h + 2, '#05080f');
  rect(ctx, sx, sy, w, h, '#3a4254');
  const o0 = at(Math.min(1, zones.center + zones.orangeHalf)), o1 = at(Math.max(0, zones.center - zones.orangeHalf));
  rect(ctx, sx, o0, w, o1 - o0, '#e18b36');
  const g0 = at(Math.min(1, zones.center + zones.greenHalf)), g1 = at(Math.max(0, zones.center - zones.greenHalf));
  rect(ctx, sx, g0, w, g1 - g0, '#4fd66a');
  const p0 = at(zones.center + zones.perfectHalf), p1 = at(zones.center - zones.perfectHalf);
  rect(ctx, sx, p0, w, Math.max(1, p1 - p0), '#d8ffe0');
  const level = at(meter.position);
  const fill = meter.result ? ({ perfect: '#7dffa0', green: '#4fd66a', orange: '#ffb04e', gray: '#c4c8cc' })[meter.result] : '#ffe45c';
  rect(ctx, sx, level, w, sy + h - level, 'rgba(255,255,255,0.18)');
  rect(ctx, sx - 2, level - 1, w + 4, 2, '#ffffff');
  rect(ctx, sx - 2, level, w + 4, 1, fill);
}

function drawTexts(ctx: CanvasRenderingContext2D, game: GameEngine): void {
  for (const t of game.texts) {
    const a = Math.min(1, t.life / t.maxLife * 2);
    ctx.globalAlpha = a;
    const x = Math.round(worldX(t.x, t.y));
    const y = Math.round(worldY(t.y, t.z));
    if (isAscii(t.text)) drawPixelText(ctx, t.text, x, y - 6, t.color, { align: 'center' });
    else hangulText(ctx, t.text, x, y, t.color, 9);
    ctx.globalAlpha = 1;
  }
}

function drawAnnouncement(ctx: CanvasRenderingContext2D, game: GameEngine): void {
  if (game.announcementTimer <= 0 || !game.announcement) return;
  const t = game.announcementTimer;
  const fire = game.announcement.includes('🔥');
  const open = Math.min(1, t * 6);
  ctx.font = `bold 11px ${KOREAN_FONT}`;
  const w = Math.max(120, Math.ceil(ctx.measureText(game.announcement).width) + 28);
  const h = Math.max(2, Math.round(18 * open));
  const x = Math.round(VIEW_WIDTH / 2 - w / 2);
  const y = Math.round(72 + (18 - h) / 2);
  ctx.globalAlpha = Math.min(1, t * 3);
  rect(ctx, x - 1, y - 1, w + 2, h + 2, '#05080f');
  rect(ctx, x, y, w, h, fire ? '#5a1d12' : '#16213a');
  rect(ctx, x, y, w, 1, fire ? '#ff8a45' : '#f3d17d');
  rect(ctx, x, y + h - 1, w, 1, fire ? '#b2401f' : '#8a6d33');
  if (h > 12) hangulText(ctx, game.announcement, VIEW_WIDTH / 2, y + 13, fire ? '#ffc061' : '#fff1ca', 11);
  ctx.globalAlpha = 1;
}

let controlHintMode: 'keyboard' | 'touch' = 'keyboard';
let controlPassKey: 'r' | 'x' = 'r';

/** Switches the in-canvas control hints between keyboard keys and touch buttons. */
export function setControlHintMode(mode: 'keyboard' | 'touch', passKey: 'r' | 'x' = 'r'): void {
  controlHintMode = mode;
  controlPassKey = passKey;
}

function drawBottomBar(ctx: CanvasRenderingContext2D, game: GameEngine): void {
  const passKeyLabel = controlPassKey.toUpperCase();
  const shootKeyLabel = controlPassKey === 'x' ? 'SPACE' : 'X/SPACE';
  if (game.trainingMode === 'shoot') {
    const hint = controlHintMode === 'touch'
      ? '조이스틱 이동 · 슛 버튼 짧게: 페이크 · 길게 눌렀다 떼기: 슛 · 성공/실패 후 공 자동 반환'
      : `방향키/WASD 이동 · SHIFT 질주 · ${shootKeyLabel} 짧게: 슛페이크 · 길게 눌렀다 떼기: 슛`;
    hangulText(ctx, hint, VIEW_WIDTH / 2, VIEW_HEIGHT - 6, '#aebbd6', 8);
    return;
  }
  if (game.trainingMode === 'block' || game.trainingMode === 'steal') {
    const hint = game.trainingMode === 'block'
      ? (controlHintMode === 'touch' ? '상대 돌파를 따라가며 블록 버튼으로 점프 · 반복 수비 훈련' : `이동으로 상대 앞을 막기 · ${shootKeyLabel} 점프 블록 · SHIFT 질주`)
      : (controlHintMode === 'touch' ? '상대에게 접근해 스틸 버튼 · 성공하면 상대가 다시 돌파' : `이동으로 상대에게 접근 · ${passKeyLabel} 스틸 · SHIFT 질주`);
    hangulText(ctx, hint, VIEW_WIDTH / 2, VIEW_HEIGHT - 6, '#aebbd6', 8);
    return;
  }
  const offense = game.possession === 0;
  const hints = controlHintMode === 'touch'
    ? offense
      ? '패스: 조이스틱 방향의 동료 · 슛 짧게: 페이크 · 길게 눌렀다 떼기: 슛 · 골밑 덩크'
      : '스틸 · 블록 · 교체 · 조이스틱을 끝까지 밀면 질주'
    : offense
      ? `${passKeyLabel} 패스 · ${shootKeyLabel} 짧게: 슛페이크 · 길게 눌렀다 떼기: 슛 · 골밑 덩크 · SHIFT 질주`
      : `${passKeyLabel} 스틸 · ${shootKeyLabel} 점프 블록 · C 공에 가까운 선수로 교체 · SHIFT 질주`;
  hangulText(ctx, hints, VIEW_WIDTH / 2, VIEW_HEIGHT - 6, '#aebbd6', 8);
}

// ---------------------------------------------------------------------------
// Camera

const camera = { x: (SCENE_WIDTH - VIEW_WIDTH) / 2, time: -1, game: null as GameEngine | null };

function updateCamera(game: GameEngine, predictedLocalActor?: Actor): number {
  const maxX = SCENE_WIDTH - VIEW_WIDTH;
  let focusX = VIEW_WIDTH / 2;
  if (game.ball) {
    const ball = game.ball;
    const carrier = game.ballCarrier;
    const predictsCarrier = !!predictedLocalActor && carrier?.id === predictedLocalActor.id &&
      (ball.mode === 'held' || ball.mode === 'inbound');
    const ballOffsetX = predictsCarrier ? predictedLocalActor!.x - carrier!.x : 0;
    const ballOffsetY = predictsCarrier ? predictedLocalActor!.y - carrier!.y : 0;
    focusX = worldX(ball.x + ballOffsetX, ball.y + ballOffsetY);
    if (carrier) {
      const hoop = game.hoopFor(carrier.team);
      focusX += (worldX(hoop.x, COURT_CENTER_Y) - focusX) * 0.25;
    } else if (ball.mode === 'loose') {
      let nearest: Actor | null = null;
      let nearestDistanceSquared = Number.POSITIVE_INFINITY;
      for (const actor of game.actors) {
        const candidate = predictedLocalActor?.id === actor.id ? predictedLocalActor : actor;
        const dx=candidate.x-ball.x, dy=candidate.y-ball.y, d2=dx*dx+dy*dy;
        if(d2<nearestDistanceSquared){nearestDistanceSquared=d2;nearest=actor;}
      }
      if(nearest) focusX=(focusX*2+worldX(nearest.x,nearest.y))/3;
    }
  }
  const target = clamp(focusX - VIEW_WIDTH / 2, 0, maxX);
  if (camera.game !== game || game.gameTime < camera.time) {
    camera.x = target;
  } else {
    const dt = Math.max(0, game.gameTime - camera.time);
    const followRate = game.buzzerReplay ? 10 : 4.5;
    camera.x += (target - camera.x) * (1 - Math.exp(-dt * followRate));
  }
  camera.game = game;
  camera.time = game.gameTime;
  return Math.round(camera.x);
}

// ---------------------------------------------------------------------------



function drawArenaScoreboard(ctx: CanvasRenderingContext2D, game: GameEngine, camX: number): void {
  if (!activeArenaTeamId && activeCourtTheme !== 'arena' && activeCourtTheme !== 'retro') return;
  // The center-hung board follows the same parallax offset as the seating bowl.
  ctx.save();
  ctx.translate(-Math.round(camX * 0.8), 0);
  const leftX = activeArenaTeamId ? 392 : 403;
  const rightX = activeArenaTeamId ? 550 : 537;
  const home = String(game.score[0]).padStart(2, '0');
  const away = String(game.score[1]).padStart(2, '0');
  drawPixelText(ctx, 'H ' + home, leftX, 19, '#ffffff', { align: 'center', scale: 1, shadow: '#03070d' });
  drawPixelText(ctx, 'A ' + away, rightX, 19, '#ffffff', { align: 'center', scale: 1, shadow: '#03070d' });
  ctx.restore();
}

function drawBuzzerImpact(ctx: CanvasRenderingContext2D, game: GameEngine, camX: number): void {
  const replay = game.buzzerReplay;
  const ball = game.ball;
  if (!replay || !ball || replay.impactTimer <= 0) return;
  const progress = 1 - replay.impactTimer / 0.32;
  const x = worldX(ball.x, ball.y) - camX;
  const y = worldY(ball.y, ball.z);
  const color = replay.outcome === 'made' ? '#fff0a6' : replay.outcome === 'missed' ? '#ffb07e' : '#ffffff';
  ctx.save();
  ctx.globalAlpha = Math.max(0, 1 - progress);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (let ring = 0; ring < 2; ring += 1) {
    const radius = 7 + progress * 30 + ring * 8;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBuzzerBanner(ctx: CanvasRenderingContext2D, game: GameEngine): void {
  const replay = game.buzzerReplay;
  if (!replay) return;
  const y = 43;
  const title = replay.phase === 'flight' ? 'BUZZER BEATER' : replay.outcome === 'made' ? 'GOOD!' : 'NO GOOD';
  const subtitle = replay.phase === 'flight' ? '마지막 슛이 림을 향합니다' :
    replay.phase === 'return' ? '카메라 복귀 중' : replay.outcome === 'made' ? '종료 직전 극적인 득점!' : '림을 맞고 튀어나왔습니다';
  const accent = replay.outcome === 'missed' ? '#ffad82' : '#ffe18a';
  rect(ctx, 160, y - 2, VIEW_WIDTH - 320, 36, '#05080f');
  rect(ctx, 162, y, VIEW_WIDTH - 324, 32, '#17243a');
  rect(ctx, 162, y, VIEW_WIDTH - 324, 2, accent);
  drawPixelText(ctx, title, VIEW_WIDTH / 2, y + 5, accent, { align: 'center', scale: 2, shadow: '#05080f' });
  hangulText(ctx, subtitle, VIEW_WIDTH / 2, y + 27, '#f7efd9', 8);
}

type SceneHoop = typeof HOOPS.left | typeof HOOPS.right;
const SCENE_HOOPS: readonly SceneHoop[] = [HOOPS.left, HOOPS.right];
type SceneDrawableKind = 'actor' | 'backboard' | 'rim' | 'ball';
interface SceneDrawable {
  y: number;
  kind: SceneDrawableKind;
  actor?: Actor;
  hoop?: SceneHoop;
}

// Reuse command objects and the order array; no closures or short-lived draw
// command objects are created during a 60 FPS match render.
const sceneDrawablePool: SceneDrawable[] = [];
const sceneDrawableOrder: SceneDrawable[] = [];

function addSceneDrawable(kind: SceneDrawableKind, y: number, actor?: Actor, hoop?: SceneHoop): void {
  const index = sceneDrawableOrder.length;
  let item = sceneDrawablePool[index];
  if (!item) {
    item = { kind, y };
    sceneDrawablePool[index] = item;
  }
  item.kind = kind;
  item.y = y;
  item.actor = actor;
  item.hoop = hoop;
  sceneDrawableOrder.push(item);
}

function sortSceneDrawablesInPlace(): void {
  // The draw list has at most nine entries; insertion sort avoids Array.sort machinery each frame.
  for (let i = 1; i < sceneDrawableOrder.length; i += 1) {
    const item = sceneDrawableOrder[i];
    let j = i - 1;
    while (j >= 0 && sceneDrawableOrder[j].y > item.y) {
      sceneDrawableOrder[j + 1] = sceneDrawableOrder[j];
      j -= 1;
    }
    sceneDrawableOrder[j + 1] = item;
  }
}

export function renderGame(ctx: CanvasRenderingContext2D, game: GameEngine, predictedLocalActor?: Actor): void {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const predicted = predictedLocalActor?.id === game.localControlledId ? predictedLocalActor : undefined;
  const actualBallCarrier = game.ballCarrier;
  const predictsHeldBall = !!predicted && actualBallCarrier?.id === predicted.id &&
    (game.ball?.mode === 'held' || game.ball?.mode === 'inbound');
  const ballOffsetX = predictsHeldBall ? predicted!.x - actualBallCarrier!.x : 0;
  const ballOffsetY = predictsHeldBall ? predicted!.y - actualBallCarrier!.y : 0;
  const ballCarrier = predicted && actualBallCarrier?.id === predicted.id ? predicted : actualBallCarrier;
  const camX = updateCamera(game, predicted);
  let shakeX = 0, shakeY = 0;
  if (game.cameraShake > 0) {
    const shake = getDeterministicCameraShake(game.gameTime, game.cameraShake * 14);
    shakeX=shake[0]; shakeY=shake[1];
  }
  ctx.translate(shakeX, shakeY);
  ctx.save();
  const zoom = getBuzzerZoom(game.buzzerReplay);
  if (zoom > 1.001 && game.ball) {
    const focusX = worldX(game.ball.x, game.ball.y) - camX;
    const focusY = worldY(game.ball.y, game.ball.z);
    ctx.translate(focusX, focusY);
    ctx.scale(zoom, zoom);
    ctx.translate(-focusX, -focusY);
  }
  const excitement = Math.max(game.scoreFlash * 3, game.onFireTeam !== null ? 0.3 : 0);
  drawCrowd(ctx, game.gameTime, Math.min(1, excitement), camX, game.networkMode, activeCourtTheme, activeArenaTeamId);
  drawArenaScoreboard(ctx, game, camX);
  ctx.translate(-camX, 0);
  ctx.drawImage(
    activeArenaTeamId ? getFranchiseCourtLayer(activeArenaTeamId) : getCourtLayer(),
    0,
    0
  );
  ctx.drawImage(getStanchionLayer(activeArenaTeamId), 0, 0);
  for (const actor of game.actors) {
    drawActorShadow(ctx, predicted?.id === actor.id ? predicted : actor, game);
  }
  drawBallShadow(ctx, game, ballOffsetX, ballOffsetY);

  sceneDrawableOrder.length = 0;
  for (const actor of game.actors) {
    const renderActor = predicted?.id === actor.id ? predicted : actor;
    addSceneDrawable('actor', renderActor.y, renderActor);
  }
  for (const hoop of SCENE_HOOPS) {
    addSceneDrawable('backboard', COURT_CENTER_Y - BACKBOARD_HALF_WIDTH, undefined, hoop);
    addSceneDrawable('rim', COURT_CENTER_Y + 0.5, undefined, hoop);
  }
  if (game.ball) {
    const ball = game.ball;
    const nearHoop = Math.abs(ball.x - HOOPS.left.x) < RIM_RADIUS + 4 || Math.abs(ball.x - HOOPS.right.x) < RIM_RADIUS + 4;
    const by = nearHoop && Math.abs(ball.y - COURT_CENTER_Y) < RIM_RADIUS && ball.z < RIM_Z + 12 && ball.z > RIM_Z - 30 ? COURT_CENTER_Y + 0.2 : ball.y + 0.1;
    addSceneDrawable('ball', by);
  }
  sortSceneDrawablesInPlace();
  for (let i = 0; i < sceneDrawableOrder.length; i += 1) {
    const drawable = sceneDrawableOrder[i];
    if (drawable.kind === 'actor' && drawable.actor) drawActor(ctx, drawable.actor, game, ballCarrier);
    else if (drawable.kind === 'backboard' && drawable.hoop) drawBackboardAndBackRim(ctx, drawable.hoop, game);
    else if (drawable.kind === 'rim' && drawable.hoop) drawNetAndFrontRim(ctx, drawable.hoop, game);
    else if (drawable.kind === 'ball') drawBall(ctx, game, ballCarrier, ballOffsetX, ballOffsetY);
  }
  for (const actor of game.actors) {
    drawActorOverlay(ctx, predicted?.id === actor.id ? predicted : actor, game);
  }

  for (const p of game.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    rect(ctx, worldX(p.x, p.y) - p.size / 2, worldY(p.y, p.z) - p.size / 2, p.size, p.size, p.color);
  }
  ctx.globalAlpha = 1;
  drawTexts(ctx, game);
  if (!game.buzzerReplay) drawShotMeter(ctx, game);
  drawBuzzerImpact(ctx, game, camX);
  ctx.restore();

  drawScoreboard(ctx, game);
  if (!game.buzzerReplay) drawAnnouncement(ctx, game);
  drawBuzzerBanner(ctx, game);
  if (game.state === 'playing' && !game.buzzerReplay) drawBottomBar(ctx, game);
  if (game.scoreFlash > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(0.3, game.scoreFlash * 0.28);
    ctx.drawImage(getScoreFlashSprite(), -shakeX, -shakeY);
    ctx.restore();
  }
  ctx.restore();
}

export function clearCanvas(ctx: CanvasRenderingContext2D): void {
  ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
}

export function getCanvasSize(): { width: number; height: number } {
  return { width: VIEW_WIDTH, height: VIEW_HEIGHT };
}
