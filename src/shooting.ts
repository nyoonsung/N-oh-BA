import { COURT_SCALE } from './constants';
import type { PlayerProfile } from './players';

export type ShotStyle =
  | 'one-motion'
  | 'high-release'
  | 'two-motion'
  | 'push-release'
  | 'compact-set'
  | 'fadeaway'
  | 'hook';

export const SHOT_SPRITE_FRAMES = 8;

const THREE_POINT_SKILL_BONUSES = [-0.28, -0.22, -0.16, -0.11, -0.06, 0, 0.07, 0.14, 0.21, 0.28] as const;
const TWO_POINT_SKILL_BONUSES = [-0.16, -0.12, -0.08, -0.04, 0, 0.04, 0.08, 0.12, 0.16, 0.20] as const;

/** Aggressive final-shot probability adjustment for a 1–10 three-point rating. */
export function getThreePointSkillBonus(skill: number): number {
  const safeSkill = Number.isFinite(skill) ? Math.max(1, Math.min(10, skill)) : 1;
  const lowerRating = Math.floor(safeSkill);
  const upperRating = Math.min(10, lowerRating + 1);
  const progress = safeSkill - lowerRating;
  const lowerBonus = THREE_POINT_SKILL_BONUSES[lowerRating - 1];
  const upperBonus = THREE_POINT_SKILL_BONUSES[upperRating - 1];
  return lowerBonus + (upperBonus - lowerBonus) * progress;
}

/** Independent skill curve for two-point jump shots. */
export function getTwoPointSkillBonus(skill: number): number {
  const safeSkill = Number.isFinite(skill) ? Math.max(1, Math.min(10, skill)) : 1;
  const lower = Math.floor(safeSkill);
  const upper = Math.min(10, lower + 1);
  const progress = safeSkill - lower;
  return TWO_POINT_SKILL_BONUSES[lower - 1]
    + (TWO_POINT_SKILL_BONUSES[upper - 1] - TWO_POINT_SKILL_BONUSES[lower - 1]) * progress;
}

/** Additional accuracy for two-point jumpers as they move inside the arc. */
export function getTwoPointCloseRangeBonus(distance: number): number {
  const safeDistance = (Number.isFinite(distance) ? Math.max(0, distance) : 1000) / COURT_SCALE;
  const proximity = Math.max(0, Math.min(1, (300 - safeDistance) / 200));
  return proximity * 0.08;
}

/** A smooth layup base chance: getting closer and having better finishing both help. */
export function getLayupChanceBase(distance: number, dunkSkill: number): number {
  const safeDistance = (Number.isFinite(distance) ? Math.max(0, distance) : 1000) / COURT_SCALE;
  const safeDunkSkill = Number.isFinite(dunkSkill) ? Math.max(1, Math.min(10, dunkSkill)) : 1;
  const proximity = Math.max(0, Math.min(1, (100 - safeDistance) / 100));
  // Paint finishes start from a much stronger base and become near-automatic at the rim.
  return Math.max(0.3, Math.min(0.995, 0.83 + proximity * 0.15 + safeDunkSkill * 0.006));
}

/** Extra post-balance accuracy for close two-point shots taken in the paint. */
export function getPaintShotBonus(distance: number): number {
  const safeDistance = (Number.isFinite(distance) ? Math.max(0, distance) : 1000) / COURT_SCALE;
  const proximity = Math.max(0, Math.min(1, (200 - safeDistance) / 200));
  return proximity * 0.19;
}

/** Small, monotonic close-rim advantage for dunks, separate from defender pressure. */
export function getDunkCloseRangeBonus(distance: number): number {
  const safeDistance = (Number.isFinite(distance) ? Math.max(0, distance) : 1000) / COURT_SCALE;
  const proximity = Math.max(0, Math.min(1, (100 - safeDistance) / 100));
  return proximity * 0.06;
}

export interface ShotMechanics {
  style: ShotStyle;
  /** Seconds from gather to the intended green-window center. */
  releaseAt: number;
  /** The green-window center as a normalized fraction of the meter. */
  meterCenter: number;
  /** Meter progress at which the gather/dip pose ends. */
  dipEnd: number;
  /** Meter progress at which the release extension begins. */
  setEnd: number;
  /** Initial upward velocity of the shooter's jump, in world units/sec. */
  jumpVelocity: number;
}

const PRESETS: Record<ShotStyle, Omit<ShotMechanics, 'style'>> = {
  'one-motion': {
    releaseAt: 0.355, meterCenter: 0.64, dipEnd: 0.16, setEnd: 0.57,
    jumpVelocity: 350
  },
  'high-release': {
    releaseAt: 0.465, meterCenter: 0.73, dipEnd: 0.22, setEnd: 0.67,
    jumpVelocity: 365
  },
  'two-motion': {
    releaseAt: 0.505, meterCenter: 0.76, dipEnd: 0.25, setEnd: 0.70,
    jumpVelocity: 395
  },
  'push-release': {
    releaseAt: 0.405, meterCenter: 0.66, dipEnd: 0.16, setEnd: 0.58,
    jumpVelocity: 318
  },
  'compact-set': {
    releaseAt: 0.425, meterCenter: 0.69, dipEnd: 0.13, setEnd: 0.62,
    jumpVelocity: 334
  },
  fadeaway: {
    releaseAt: 0.535, meterCenter: 0.77, dipEnd: 0.24, setEnd: 0.71,
    jumpVelocity: 420
  },
  hook: {
    releaseAt: 0.49, meterCenter: 0.74, dipEnd: 0.19, setEnd: 0.68,
    jumpVelocity: 384
  }
};

/**
 * Signature shot families are assigned from documented, recognizable traits.
 * Players not in this list receive a stable, role-aware archetype so every
 * roster member has a repeatable individual timing curve rather than one global
 * release time.
 */
const SIGNATURE_STYLES: Record<string, ShotStyle> = {
  'S. Curry': 'one-motion',
  'K. Thompson': 'high-release',
  'R. Allen': 'two-motion',
  'M. Jordan': 'two-motion',
  'K. Bryant': 'fadeaway',
  'K. Durant': 'high-release',
  'D. Nowitzki': 'fadeaway',
  'T. Haliburton': 'push-release',
  'J. Harden': 'two-motion',
  'D. Lillard': 'one-motion',
  'T. Young': 'one-motion',
  'J. Morant': 'one-motion',
  'L. Doncic': 'fadeaway',
  'L. James': 'two-motion',
  'J. Tatum': 'high-release',
  'N. Jokic': 'compact-set',
  'R. Miller': 'one-motion',
  'D. Booker': 'two-motion',
  'S. Gilgeous-Alexander': 'fadeaway',
  'P. Stojakovic': 'high-release',
  'D. DeRozan': 'fadeaway',
  'C. Anthony': 'two-motion',
  'L. Bird': 'high-release',
  'K. Abdul-Jabbar': 'hook',
  'H. Olajuwon': 'hook',
  'T. McGrady': 'fadeaway',
  'V. Carter': 'one-motion',
  'P. Pierce': 'two-motion',
  'K. Irving': 'one-motion',
  'D. Rose': 'one-motion',
  'J. Brunson': 'push-release',
  'B. Ingram': 'high-release',
  'K. Korver': 'compact-set',
  'D. Lillard PG': 'one-motion'
};

function stableHash(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function fallbackStyle(player: Pick<PlayerProfile, 'name' | 'position' | 'stats'>): ShotStyle {
  const hash = stableHash(player.name);
  const pool: ShotStyle[] = player.position === 'C'
    ? ['compact-set', 'hook', 'high-release', 'two-motion']
    : player.position === 'PF'
      ? ['high-release', 'fadeaway', 'compact-set', 'two-motion']
      : player.position === 'PG'
        ? ['one-motion', 'push-release', 'compact-set', 'two-motion']
        : player.stats.threePoint >= 8
          ? ['one-motion', 'high-release', 'compact-set', 'two-motion']
          : ['push-release', 'two-motion', 'high-release', 'fadeaway'];
  return pool[hash % pool.length];
}

const mechanicsCache = new Map<string, ShotMechanics>();

export function getShotMechanics(player: Pick<PlayerProfile, 'name' | 'position' | 'stats'>): ShotMechanics {
  const cached = mechanicsCache.get(player.name);
  if (cached) return cached;
  const style = SIGNATURE_STYLES[player.name] ?? fallbackStyle(player);
  const base = PRESETS[style];
  // Subtle, stable player-specific offsets prevent teammates with the same
  // archetype from feeling mechanically identical without making timing random.
  const hash = stableHash(player.name);
  const timeOffset = ((hash % 7) - 3) * 0.004;
  const mechanics: ShotMechanics = {
    style,
    ...base,
    releaseAt: Math.max(0.30, Math.min(0.58, base.releaseAt + timeOffset)),
    jumpVelocity: base.jumpVelocity + ((hash >>> 8) % 17) - 8,

  };
  mechanicsCache.set(player.name, mechanics);
  return mechanics;
}

export function getShotProgress(elapsed: number, releaseAt: number, center: number): number {
  const fullWindow = Math.max(0.12, releaseAt / Math.max(0.5, Math.min(0.9, center)));
  return Math.max(0, Math.min(1, elapsed / fullWindow));
}

export function getShotSpriteFrame(progress: number): number {
  return Math.round(Math.max(0, Math.min(1, progress)) * (SHOT_SPRITE_FRAMES - 1));
}

export function getShotAutoReleaseTime(releaseAt: number, center: number): number {
  return Math.max(0.35, releaseAt / Math.max(0.5, Math.min(0.9, center)));
}

/**
 * Places a deliberately missed shot outside the scoring cylinder.
 * alongSign chooses a short/long miss; lateral adds a small side-to-side variation.
 */
export function getMissShotAim(
  shooterX: number,
  shooterY: number,
  hoopX: number,
  hoopY: number,
  missDistance: number,
  alongSign: 1 | -1,
  lateral: number
): { x: number; y: number } {
  const dirX = hoopX - shooterX;
  const dirY = hoopY - shooterY;
  const length = Math.max(1, Math.hypot(dirX, dirY));
  return {
    x: hoopX + (dirX / length * alongSign - dirY / length * lateral) * missDistance,
    y: hoopY + (dirY / length * alongSign + dirX / length * lateral) * missDistance
  };
}
