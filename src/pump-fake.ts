import { COURT_SCALE, clamp } from './constants';

/** A quick tap is a pump fake; holding past this threshold begins the shot meter. */
export const PUMP_FAKE_TAP_THRESHOLD_SECONDS = 0.15;
/** Time the ball-handler visibly raises the ball before settling into a gathered stance. */
export const PUMP_FAKE_ANIMATION_SECONDS = 0.34;
/** One legal step of gathered footwork, in simulation-world units. */
export const PUMP_FAKE_STEP_LENGTH = 42 * COURT_SCALE;
/** Successful deception can spoil one block and one steal attempt during this window. */
export const PUMP_FAKE_DEFENSE_WINDOW_SECONDS = 0.95;

/**
 * Deception scales steeply with the existing three-point shooting rating.
 * A defender with strong defensive awareness can read the move slightly better.
 */
export function getPumpFakeSuccessChance(shootingRating: number, defenderDefense = 5): number {
  const rating = clamp(Number.isFinite(shootingRating) ? shootingRating : 1, 0, 10);
  const defense = clamp(Number.isFinite(defenderDefense) ? defenderDefense : 5, 0, 10);
  const skillRatio = rating / 10;
  const baseChance = 0.045 + 0.915 * Math.pow(skillRatio, 1.75);
  const defensiveReadPenalty = Math.max(0, defense - 5) * 0.012;
  return clamp(baseChance - defensiveReadPenalty, 0.025, 0.96);
}
