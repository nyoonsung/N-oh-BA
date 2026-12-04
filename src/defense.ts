import { clamp } from './constants';

export function stealAttemptReach(userControlled: boolean): number {
  return userControlled ? 64 : 46;
}

export function stealAttemptCooldown(userControlled: boolean): number {
  return userControlled ? 0.42 : 0.6;
}

export function stealFailureStun(userControlled: boolean): number {
  return userControlled ? 0.1 : 0.28;
}

export function stealAttemptChance(
  defense: number,
  carrierSpeed: number,
  ballSide: boolean,
  onFire: boolean,
  userControlled: boolean,
  distance: number
): number {
  if (!userControlled) {
    const fire = onFire ? 2 : 0;
    return 0.06 + Math.min(10, defense + fire) * 0.022
      - carrierSpeed * 0.008 + (ballSide ? 0.08 : -0.06);
  }
  const defensiveSkill = Math.min(10, defense + (onFire ? 2 : 0));
  const distancePenalty = Math.max(0, distance - 42) * 0.004;
  const chance = 0.10 + defensiveSkill * 0.024 - carrierSpeed * 0.006
    + (ballSide ? 0.12 : -0.05) - distancePenalty;
  return clamp(chance, 0.04, 0.65);
}

export function blockGatherReach(userControlled: boolean): number {
  return userControlled ? 48 : 30;
}

export function blockFlightReach(userControlled: boolean): number {
  return userControlled ? 44 : 28;
}

export function blockReachHeightBonus(userControlled: boolean): number {
  return userControlled ? 18 : 0;
}

export function blockGatherChance(
  defense: number,
  heightDifference: number,
  isDunk: boolean,
  userControlled: boolean
): number {
  if (!userControlled) {
    return 0.08 + defense * 0.026 + heightDifference * 0.7 - (isDunk ? 0.1 : 0);
  }
  return clamp(0.28 + defense * 0.034 + heightDifference * 0.55
    - (isDunk ? 0.12 : 0), 0.22, 0.76);
}

export function blockFlightChance(defense: number, userControlled: boolean): number {
  if (!userControlled) return 0.2 + defense * 0.025;
  return clamp(0.34 + defense * 0.028, 0.30, 0.72);
}
