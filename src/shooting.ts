import type { PlayerProfile } from './players';

export type ShotStyle =
  | 'one-motion'
  | 'high-release'
  | 'two-motion'
  | 'push-release'
  | 'compact-set'
  | 'fadeaway'
  | 'hook';

export type ShotPhase = 'dip' | 'set' | 'release';

export const SHOT_SPRITE_FRAMES = 8;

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
  /** Ball hand-height offsets in sprite-pixel units for the three shot phases. */
  gatherHeight: number;
  setPointHeight: number;
  releaseHeight: number;
  /** Small forward/backward hand offsets in sprite-pixel units. */
  gatherForward: number;
  setPointForward: number;
  releaseForward: number;
}

const PRESETS: Record<ShotStyle, Omit<ShotMechanics, 'style'>> = {
  'one-motion': {
    releaseAt: 0.355, meterCenter: 0.64, dipEnd: 0.16, setEnd: 0.57,
    jumpVelocity: 350, gatherHeight: 34, setPointHeight: 51, releaseHeight: 65,
    gatherForward: 4, setPointForward: 5, releaseForward: 7
  },
  'high-release': {
    releaseAt: 0.465, meterCenter: 0.73, dipEnd: 0.22, setEnd: 0.67,
    jumpVelocity: 365, gatherHeight: 36, setPointHeight: 63, releaseHeight: 78,
    gatherForward: 4, setPointForward: 5, releaseForward: 7
  },
  'two-motion': {
    releaseAt: 0.505, meterCenter: 0.76, dipEnd: 0.25, setEnd: 0.70,
    jumpVelocity: 395, gatherHeight: 32, setPointHeight: 65, releaseHeight: 79,
    gatherForward: 3, setPointForward: 5, releaseForward: 7
  },
  'push-release': {
    releaseAt: 0.405, meterCenter: 0.66, dipEnd: 0.16, setEnd: 0.58,
    jumpVelocity: 318, gatherHeight: 29, setPointHeight: 43, releaseHeight: 57,
    gatherForward: 3, setPointForward: 9, releaseForward: 12
  },
  'compact-set': {
    releaseAt: 0.425, meterCenter: 0.69, dipEnd: 0.13, setEnd: 0.62,
    jumpVelocity: 334, gatherHeight: 36, setPointHeight: 55, releaseHeight: 70,
    gatherForward: 4, setPointForward: 5, releaseForward: 7
  },
  fadeaway: {
    releaseAt: 0.535, meterCenter: 0.77, dipEnd: 0.24, setEnd: 0.71,
    jumpVelocity: 420, gatherHeight: 34, setPointHeight: 67, releaseHeight: 82,
    gatherForward: 2, setPointForward: 4, releaseForward: 6
  },
  hook: {
    releaseAt: 0.49, meterCenter: 0.74, dipEnd: 0.19, setEnd: 0.68,
    jumpVelocity: 384, gatherHeight: 42, setPointHeight: 70, releaseHeight: 84,
    gatherForward: 2, setPointForward: 5, releaseForward: 8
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
  const heightOffset = ((hash >>> 4) % 5) - 2;
  const mechanics: ShotMechanics = {
    style,
    ...base,
    releaseAt: Math.max(0.30, Math.min(0.58, base.releaseAt + timeOffset)),
    jumpVelocity: base.jumpVelocity + ((hash >>> 8) % 17) - 8,
    gatherHeight: base.gatherHeight + heightOffset,
    setPointHeight: base.setPointHeight + heightOffset,
    releaseHeight: base.releaseHeight + heightOffset,
    gatherForward: base.gatherForward + ((hash >>> 12) % 3) - 1,
    setPointForward: base.setPointForward + ((hash >>> 14) % 3) - 1,
    releaseForward: base.releaseForward + ((hash >>> 16) % 3) - 1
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

export function getShotSpriteProgress(progress: number): number {
  return getShotSpriteFrame(progress) / (SHOT_SPRITE_FRAMES - 1);
}

export function getShotPhase(elapsed: number, releaseAt: number, mechanics: ShotMechanics): ShotPhase {
  const progress = getShotProgress(elapsed, releaseAt, mechanics.meterCenter);
  if (progress < mechanics.dipEnd) return 'dip';
  if (progress < mechanics.setEnd) return 'set';
  return 'release';
}

export interface ShotHandPosition {
  height: number;
  forward: number;
}

/** Eased hand path shared by the sprite pose and the physical ball. */
export function getShotHandPosition(progress: number, mechanics: ShotMechanics): ShotHandPosition {
  const p = Math.max(0, Math.min(1, progress));
  const keys = [
    { at: 0, height: mechanics.gatherHeight, forward: mechanics.gatherForward },
    { at: mechanics.dipEnd, height: mechanics.gatherHeight, forward: mechanics.gatherForward },
    { at: mechanics.setEnd, height: mechanics.setPointHeight, forward: mechanics.setPointForward },
    { at: mechanics.meterCenter, height: mechanics.releaseHeight, forward: mechanics.releaseForward },
    { at: 1, height: mechanics.releaseHeight, forward: mechanics.releaseForward }
  ];
  let segment = 0;
  while (segment < keys.length - 2 && p > keys[segment + 1].at) segment += 1;
  const from = keys[segment];
  const to = keys[segment + 1];
  const span = Math.max(0.0001, to.at - from.at);
  const raw = Math.max(0, Math.min(1, (p - from.at) / span));
  const eased = raw * raw * (3 - 2 * raw);
  return {
    height: from.height + (to.height - from.height) * eased,
    forward: from.forward + (to.forward - from.forward) * eased
  };
}

export function getShotAutoReleaseTime(releaseAt: number, center: number): number {
  return Math.max(0.35, releaseAt / Math.max(0.5, Math.min(0.9, center)));
}
