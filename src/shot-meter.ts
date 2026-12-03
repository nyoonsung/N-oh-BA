export type ShotTiming = 'green' | 'orange' | 'gray';

export interface ShotMeterZones {
  greenHalf: number;
  orangeHalf: number;
}

export function getShotMeterZones(distance: number): ShotMeterZones {
  const distanceFactor = Math.max(0, Math.min(1, (distance - 80) / 620));
  const greenHalf = 0.27 - distanceFactor * 0.21;
  return {
    greenHalf,
    orangeHalf: greenHalf + 0.15 - distanceFactor * 0.04
  };
}

export function getShotTiming(distance: number, position: number): ShotTiming {
  const zones = getShotMeterZones(distance);
  const offset = Math.abs(position - 0.72);
  if (offset <= zones.greenHalf) return 'green';
  if (offset <= zones.orangeHalf) return 'orange';
  return 'gray';
}

export function getShotMeterPosition(elapsed: number): number {
  const phase = (elapsed * 0.88) % 2;
  return phase <= 1 ? phase : 2 - phase;
}
