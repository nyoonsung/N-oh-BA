import { clamp } from './constants';

/** Boost CPU effectiveness by 1.7x without collapsing upper difficulty tiers. */
export const AI_DIFFICULTY_BOOST_MULTIPLIER = 1.7;

export function boostAiDifficulty(skill: number): number {
  const normalized = Number.isFinite(skill) ? clamp(skill, 0, 1) : 0;
  return 1 - Math.pow(1 - normalized, AI_DIFFICULTY_BOOST_MULTIPLIER);
}

export function stealAttemptReach(userControlled: boolean): number {
  return userControlled ? 64 : 52;
}

export function stealAttemptCooldown(userControlled: boolean): number {
  return userControlled ? 0.42 : 0.48;
}

export function stealFailureStun(userControlled: boolean): number {
  return userControlled ? 0.1 : 0.23;
}

/** AI defenders close the gap enough to pressure the handle without reaching from across the court. */
export function aiStealTriggerReach(skill: number): number {
  return Math.min(stealAttemptReach(false), 13 * (2.9 + clamp(skill, 0, 1) * 1.5));
}

/** Per-update trigger chance; the separate stealAttemptChance still decides whether the reach-in succeeds. */
export function aiStealTriggerChance(skill: number, defense: number): number {
  return clamp((0.0035 + clamp(skill, 0, 1) * 0.007) * (Math.max(0, defense) / 7), 0, 0.018);
}

/** AI reacts sooner and from farther away as difficulty increases. */
export function aiBlockTriggerReach(skill: number): number {
  return 52 + clamp(skill, 0, 1) * 24;
}

export function aiBlockReactionDelay(skill: number): number {
  return 0.06 + (1 - clamp(skill, 0, 1)) * 0.12;
}

export function aiBlockTriggerChance(skill: number): number {
  return 0.34 + clamp(skill, 0, 1) * 0.56;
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
  return userControlled ? 48 : 38;
}

export function blockFlightReach(userControlled: boolean): number {
  return userControlled ? 44 : 36;
}

export function blockReachHeightBonus(userControlled: boolean): number {
  return userControlled ? 18 : 10;
}

export function blockGatherChance(
  defense: number,
  heightDifference: number,
  isDunk: boolean,
  userControlled: boolean
): number {
  if (!userControlled) {
    return clamp(0.15 + defense * 0.03 + heightDifference * 0.7 - (isDunk ? 0.08 : 0), 0.12, 0.62);
  }
  return clamp(0.28 + defense * 0.034 + heightDifference * 0.55
    - (isDunk ? 0.12 : 0), 0.22, 0.76);
}

export function blockFlightChance(defense: number, userControlled: boolean): number {
  if (!userControlled) return clamp(0.28 + defense * 0.028, 0.30, 0.72);
  return clamp(0.34 + defense * 0.028, 0.30, 0.72);
}

/**
 * Tall, agile finishers are substantially harder to block. Height uses the
 * roster's real-height sprite scale; speed is the game's agility rating.
 * The multiplier applies to both gather and flight blocks, never to steals.
 */
export function getShooterBlockChanceMultiplier(heightScale: number, agility: number): number {
  const safeHeight = Number.isFinite(heightScale) ? clamp(heightScale, 0.78, 1.30) : 0.78;
  const safeAgility = Number.isFinite(agility) ? clamp(agility, 1, 10) : 1;
  const heightAdvantage = clamp((safeHeight - 0.78) / 0.52, 0, 1);
  const agilityAdvantage = (safeAgility - 1) / 9;
  const heightFactor = 1 - heightAdvantage * 0.38;
  const agilityFactor = 1 - agilityAdvantage * 0.30;
  return clamp(heightFactor * agilityFactor, 0.30, 1);
}
