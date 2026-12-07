export type DunkStyle =
  | 'one-hand'
  | 'two-hand'
  | 'tomahawk'
  | 'windmill'
  | 'cradle'
  | 'reverse'
  | 'double-clutch';

export const DUNK_SPRITE_FRAMES = 12;

interface WeightedDunk {
  style: DunkStyle;
  weight: number;
}

const DUNK_VARIANTS: Record<'skilled' | 'elite' | 'legend', WeightedDunk[]> = {
  skilled: [
    { style: 'one-hand', weight: 28 },
    { style: 'two-hand', weight: 24 },
    { style: 'tomahawk', weight: 18 },
    { style: 'cradle', weight: 14 },
    { style: 'reverse', weight: 9 },
    { style: 'windmill', weight: 5 },
    { style: 'double-clutch', weight: 2 }
  ],
  elite: [
    { style: 'one-hand', weight: 15 },
    { style: 'two-hand', weight: 15 },
    { style: 'tomahawk', weight: 20 },
    { style: 'cradle', weight: 13 },
    { style: 'reverse', weight: 12 },
    { style: 'windmill', weight: 15 },
    { style: 'double-clutch', weight: 10 }
  ],
  legend: [
    { style: 'one-hand', weight: 10 },
    { style: 'two-hand', weight: 10 },
    { style: 'tomahawk', weight: 16 },
    { style: 'cradle', weight: 12 },
    { style: 'reverse', weight: 14 },
    { style: 'windmill', weight: 20 },
    { style: 'double-clutch', weight: 18 }
  ]
};

/**
 * Every player with a raw dunk rating of 7 or higher receives one of the seven
 * signature finishes on every dunk. Temporary boosts never change eligibility.
 * Consecutive dunks avoid repeating the same move where possible.
 */
export function chooseDunkStyle(
  dunkRating: number,
  random: () => number = Math.random,
  previous: DunkStyle | null = null
): DunkStyle | null {
  if (!Number.isFinite(dunkRating) || dunkRating < 7) return null;

  const tier = dunkRating >= 9.5 ? 'legend' : dunkRating >= 8.5 ? 'elite' : 'skilled';
  const available = DUNK_VARIANTS[tier].filter((entry) => entry.style !== previous);
  const total = available.reduce((sum, entry) => sum + entry.weight, 0);
  let roll = Math.max(0, Math.min(0.999999999, random())) * total;

  for (const entry of available) {
    roll -= entry.weight;
    if (roll < 0) return entry.style;
  }
  return available[available.length - 1]?.style ?? DUNK_VARIANTS[tier][0].style;
}

/** Maps the approach-to-rim flight to a cached, evenly stepped sprite frame. */
export function getDunkAnimationFrame(elapsed: number, duration: number): number {
  const progress = Math.max(0, Math.min(1, elapsed / Math.max(0.01, duration)));
  return Math.round(progress * (DUNK_SPRITE_FRAMES - 1));
}
