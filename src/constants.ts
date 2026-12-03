export const VIEW_WIDTH = 960;
export const VIEW_HEIGHT = 540;
export const WORLD_WIDTH = 1200;
export const WORLD_HEIGHT = 600;
export const FIXED_DT = 1 / 60;
export const GRAVITY = 980;
export const RIM_Z = 104;
export const RIM_RADIUS = 17;
export const COURT_MARGIN = 28;
export const QUARTER_SECONDS = 120;
export const SHOT_CLOCK_SECONDS = 24;

export const HOOPS = {
  left: { x: 76, y: 300, z: RIM_Z, facing: 1 as const },
  right: { x: 1124, y: 300, z: RIM_Z, facing: -1 as const }
};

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
