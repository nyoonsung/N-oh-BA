import { PLAYERS, STARTER_PLAYERS, type PlayerProfile } from './players';

/** Shared by the browser (guest saves) and the server (account saves). */

/** Gold rewards for finishing a match. */
export const MATCH_REWARD = { win: 100, draw: 60, loss: 40 } as const;
/** Cost of one player draw. */
export const DRAW_COST = 100;
/** Gold given back when a draw lands on a player already owned. */
export const DUPLICATE_REFUND = 30;

export type Rarity = 'starter' | 'common' | 'rare' | 'legend';
export type DrawRarity = Exclude<Rarity, 'starter'>;
export type MatchOutcome = 'win' | 'draw' | 'loss';

export const RARITY_LABEL: Record<Rarity, string> = {
  starter: '기본',
  common: '일반',
  rare: '레어',
  legend: '전설'
};

/** Chance of each tier per draw; a player is then picked evenly inside the tier. */
export const RARITY_ODDS: Array<[DrawRarity, number]> = [
  ['common', 0.7],
  ['rare', 0.25],
  ['legend', 0.05]
];

export const STARTER_IDS = STARTER_PLAYERS.map((player) => player.id);
const starterSet = new Set(STARTER_IDS);

// Rounded to tenths: adding decimal ratings can give e.g. 31.099999… instead of 31.1.
const statTotal = (player: PlayerProfile): number =>
  Math.round((player.stats.speed + player.stats.threePoint + player.stats.dunk + player.stats.defense) * 10) / 10;

/** Tier by tuned total rating: 33.1+ legend (12 players), 31.1–33.0 rare (34), the rest common (54). */
export function rarityOf(player: PlayerProfile): Rarity {
  if (starterSet.has(player.id)) return 'starter';
  const total = statTotal(player);
  if (total >= 33.1) return 'legend';
  if (total >= 31.1) return 'rare';
  return 'common';
}

const POOL: Record<DrawRarity, PlayerProfile[]> = {
  common: PLAYERS.filter((player) => rarityOf(player) === 'common'),
  rare: PLAYERS.filter((player) => rarityOf(player) === 'rare'),
  legend: PLAYERS.filter((player) => rarityOf(player) === 'legend')
};

export function poolSize(rarity: DrawRarity): number {
  return POOL[rarity].length;
}

/** Picks a tier by the odds, then a player evenly inside it. */
export function rollDraw(random: () => number = Math.random): { player: PlayerProfile; rarity: DrawRarity } {
  let roll = random();
  let rarity: DrawRarity = 'common';
  for (const [tier, chance] of RARITY_ODDS) {
    if (roll < chance) { rarity = tier; break; }
    roll -= chance;
  }
  const pool = POOL[rarity];
  return { player: pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))], rarity };
}
