import { COURT_SCALE } from './constants';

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
  const safeDistance = (Number.isFinite(distance) ? Math.max(0, distance) : 1000);
  const distanceFactor = Math.max(0, Math.min(1, (safeDistance - 90) / 420));
  const safeSkill = Number.isFinite(skill) ? Math.max(1, Math.min(10, skill)) : 1;
  const skillFactor = (safeSkill - 5) / 5;

  // The old formula gave three-point skill four times as much influence over
  // meter width as a two-point shot. That made a close jumper's green band
  // unexpectedly smaller than a perimeter shot. Keep the three-point curve
  // intact, but give two-point jumpers a generous baseline plus a clear
  // proximity reward that grows as the shooter moves toward the basket.
  const closeTwoPointFactor = Math.max(
    0,
    Math.min(1, (300 * COURT_SCALE - safeDistance) / (180 * COURT_SCALE))
  );
  const greenHalf = threePoint
    ? Math.max(0.035, 0.11 - distanceFactor * 0.055 + skillFactor * 0.10)
    : Math.max(0.16, Math.min(
      0.30,
      0.24 - distanceFactor * 0.025 + skillFactor * 0.035 + closeTwoPointFactor * 0.045
    ));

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
