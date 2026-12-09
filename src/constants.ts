export const VIEW_WIDTH = 640;
export const VIEW_HEIGHT = 360;
/** Full width of the rendered arena scene; the camera scrolls across it. */
export const SCENE_WIDTH = 960;
export const COURT_SCALE = 1.1;
export const WORLD_WIDTH = 1200 * COURT_SCALE;
export const WORLD_HEIGHT = 600 * COURT_SCALE;
export const COURT_CENTER_X = WORLD_WIDTH / 2;
export const COURT_CENTER_Y = WORLD_HEIGHT / 2;
export const FIXED_DT = 1 / 60;
export const GRAVITY = 980;
export const RIM_Z = 104;
export const RIM_RADIUS = 17;
export const RIM_TUBE = 1.6;
export const BALL_RADIUS = 8.5;
export const COURT_MARGIN = 28;
export const QUARTER_SECONDS = 120;
export const SHOT_CLOCK_SECONDS = 24;

/** Hoop geometry shared by physics, rules and rendering. */
export const HOOP_X_OFFSET = 70 * COURT_SCALE;
export const BACKBOARD_OFFSET = 26;
export const BACKBOARD_HALF_WIDTH = 46;
export const BACKBOARD_Z_MIN = 96;
export const BACKBOARD_Z_MAX = 162;
export const THREE_POINT_RADIUS = 300 * COURT_SCALE;
export const THREE_POINT_CORNER_Y = 262 * COURT_SCALE;
export const LANE_LENGTH = 190 * COURT_SCALE;
export const LANE_HALF_WIDTH = 80 * COURT_SCALE;
export const PLAYER_RADIUS = 13;

/** Screen-space footprint of the full court; the simulation floor itself is also expanded. */
export const COURT_SCREEN_LEFT = 26;
export const COURT_SCREEN_WIDTH = 907;
export const COURT_SCREEN_TOP = 102;
export const COURT_SCREEN_SPAN = 231;
export const Z_SCALE = 0.84;

export const HOOPS = {
  left: { x: HOOP_X_OFFSET, y: COURT_CENTER_Y, z: RIM_Z, facing: 1 as const },
  right: { x: WORLD_WIDTH - HOOP_X_OFFSET, y: COURT_CENTER_Y, z: RIM_Z, facing: -1 as const }
};

export type HoopSpec = (typeof HOOPS)['left'] | (typeof HOOPS)['right'];

/** Backcourt heaves retain only 0.001% of their otherwise adjusted make probability. */
export const BACKCOURT_SHOT_CHANCE_MULTIPLIER = 0.00001;
/** A modest global reduction applied equally to user and AI shot outcomes. */
export const SHOT_CHANCE_MULTIPLIER = 1.0;
/** Backcourt three-pointers can never exceed this already tiny make probability. */
export const BACKCOURT_THREE_POINT_CHANCE_CAP = 0.002;

/** Monotonic accuracy curve: shots near the rim keep their skill/timing edge, long shots lose it. */
export function getShotDistanceMultiplier(distance: number): number {
  const safeDistance = (Number.isFinite(distance) ? Math.max(0, distance) : 1000) / COURT_SCALE;
  return clamp(1.12 - Math.max(0, safeDistance - 50) * 0.001, 0.35, 1.12);
}

/** True when the shooter is on the half-court side of their own basket, not the target basket. */
export function isBackcourtShot(shooterX: number, targetHoopX: number): boolean {
  const midcourt = WORLD_WIDTH / 2;
  return targetHoopX < midcourt ? shooterX > midcourt : shooterX < midcourt;
}

/** Applies the same backcourt penalty to live shot odds and AI shot selection. */
export function applyBackcourtShotPenalty(chance: number, shooterX: number, targetHoopX: number): number {
  return isBackcourtShot(shooterX, targetHoopX)
    ? chance * BACKCOURT_SHOT_CHANCE_MULTIPLIER
    : chance;
}

/** Applies shared user/AI accuracy tuning and the strict own-half three-point limit. */
export function applyShotChanceBalance(
  chance: number,
  shooterX: number,
  targetHoopX: number,
  shotValue: 2 | 3
): number {
  const reducedChance = chance * SHOT_CHANCE_MULTIPLIER;
  const backcourtChance = applyBackcourtShotPenalty(reducedChance, shooterX, targetHoopX);
  return shotValue === 3 && isBackcourtShot(shooterX, targetHoopX)
    ? Math.min(backcourtChance, BACKCOURT_THREE_POINT_CHANCE_CAP)
    : backcourtChance;
}

/** True when a shot from (x, y) at the given hoop is worth three points. */
export function isThreePointSpot(x: number, y: number, hoopX: number, hoopY = COURT_CENTER_Y): boolean {
  const dx = Math.abs(x - hoopX);
  const dy = Math.abs(y - hoopY);
  const cornerDepth = Math.sqrt(THREE_POINT_RADIUS ** 2 - THREE_POINT_CORNER_Y ** 2);
  if (dy >= THREE_POINT_CORNER_Y && dx <= cornerDepth) return true;
  return Math.hypot(dx, dy) > THREE_POINT_RADIUS + 2;
}

export const PALETTE = {
  ink: '#111625',
  panel: '#1a2338',
  panelLight: '#26334d',
  cream: '#f8eccb',
  paper: '#fff5dc',
  wood: '#c98148',
  woodLight: '#e4a45f',
  woodDark: '#985333',
  line: '#ffe4ad',
  red: '#e6505a',
  redDark: '#9f303f',
  blue: '#4c8ee8',
  blueDark: '#28559f',
  gold: '#ffd45b',
  cyan: '#6fe5e8',
  lime: '#9be56c',
  orange: '#ff9c45'
} as const;

export const SKIN_COLORS = {
  light: '#f5d0b1',
  tan: '#e0ac69',
  medium: '#c68b59',
  brown: '#8d5524',
  dark: '#523218'
} as const;

export const TEAM_COLORS = [
  { jersey: '#e64b57', trim: '#fff0d4', shorts: '#b72e42', dark: '#76243a', glow: '#ff796e' },
  { jersey: '#397bd2', trim: '#f4f5ff', shorts: '#234f9a', dark: '#173565', glow: '#70b7ff' }
] as const;

export type TeamId = 0 | 1;
export type Vec2 = { x: number; y: number };

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function distance2D(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export function approach(value: number, target: number, amount: number): number {
  if (value < target) return Math.min(value + amount, target);
  return Math.max(value - amount, target);
}

export function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.ceil(seconds));
  return Math.floor(safe / 60) + ':' + String(safe % 60).padStart(2, '0');
}
