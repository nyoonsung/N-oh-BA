export type ShotTiming = 'perfect' | 'green' | 'orange' | 'gray';

export interface ShotMeterZones {
  center: number;
  perfectHalf: number;
  greenHalf: number;
  orangeHalf: number;
}

/** Seconds of jump that map onto the full meter. */
export const SHOT_METER_WINDOW = 0.62;
/** Seconds after which a held shot releases automatically (late). */
export const SHOT_AUTO_RELEASE = 0.78;

export function getShotMeterZones(distance: number, skill = 7, threePoint = false, center = 0.7): ShotMeterZones {
  const distanceFactor = Math.max(0, Math.min(1, (distance - 90) / 420));
  const skillFactor = (skill - 5) / 5;
  const skillScale = threePoint ? 0.075 : 0.025;
  const greenHalf = Math.max(0.035, 0.11 - distanceFactor * 0.055 + skillFactor * skillScale);
  return {
    center: Math.max(0.5, Math.min(0.9, center)),
    perfectHalf: greenHalf * 0.32,
    greenHalf,
    orangeHalf: greenHalf + 0.13 - distanceFactor * 0.03
  };
}

export function getShotMeterPosition(elapsed: number, releaseAt = SHOT_METER_WINDOW * 0.7, center = 0.7): number {
  const fullWindow = Math.max(0.12, releaseAt / Math.max(0.5, Math.min(0.9, center)));
  return Math.max(0, Math.min(1, elapsed / fullWindow));
}

export function getShotTiming(distance: number, position: number, skill = 7, threePoint = false, center = 0.7): ShotTiming {
  const zones = getShotMeterZones(distance, skill, threePoint, center);
  const offset = Math.abs(position - zones.center);
  if (offset <= zones.perfectHalf) return 'perfect';
  if (offset <= zones.greenHalf) return 'green';
  if (offset <= zones.orangeHalf) return 'orange';
  return 'gray';
}

export function timingBonus(timing: ShotTiming): number {
  return timing === 'perfect' ? 0.3 : timing === 'green' ? 0.17 : timing === 'orange' ? -0.04 : -0.24;
}
