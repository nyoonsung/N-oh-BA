import { PLAYERS, STARTER_PLAYERS, type PlayerProfile, type Position } from './players';

/** Shared by the browser (guest saves) and the server (account saves). */
export const MATCH_REWARD = { win: 100, draw: 60, loss: 40 } as const;
export const DRAW_COST = 100;
export const DUPLICATE_REFUND = 30;

export type Rarity = 'starter' | 'common' | 'rare' | 'epic' | 'legend';
export type DrawRarity = Exclude<Rarity, 'starter'>;
export type MatchOutcome = 'win' | 'draw' | 'loss';

export const RARITY_LABEL: Record<Rarity, string> = {
  starter: '기본', common: '일반', rare: '레어', epic: '에픽', legend: '전설'
};

/** Tier odds are applied first; the player is then selected evenly inside that tier. */
export const RARITY_ODDS: Array<[DrawRarity, number]> = [
  ['common', 0.50],
  ['rare', 0.30],
  ['epic', 0.15],
  ['legend', 0.05]
];

export const STARTER_IDS = STARTER_PLAYERS.map((player) => player.id);
const starterSet = new Set(STARTER_IDS);

/**
 * Curated career tiers, intentionally independent of gameplay attributes.
 * Legend: NBA 75 selection or equivalent multiple-MVP / historic award résumé.
 * Epic: MVP/DPOY/Finals-MVP level seasons, repeated All-NBA/All-Star selections,
 * Hall-of-Fame careers, or major championship contributions.
 * Rare: established NBA starters, rotation players, and notable one-time honors.
 * Common: limited NBA résumé / early-career players in this roster.
 *
 * Use roster IDs rather than stat totals, so tuning game balance never alters rarity.
 */
function ids(position: Position, numbers: number[]): string[] {
  return numbers.map((number) => position + '-' + String(number).padStart(2, '0'));
}

const LEGEND_IDS = new Set<string>([
  ...ids('PG', [1,3,5,6,12,13,14,15,16,17,20,21,38,39]),
  ...ids('SG', [11,12,13,14,15,16,19,20,21,22,52]),
  ...ids('SF', [1,2,4,10,11,12,13,14,15,16,19,21,67]),
  ...ids('PF', [1,2,11,12,13,14,15,16,17,18,59,61,62,63]),
  ...ids('C', [1,11,12,13,14,15,16,17,18,19,24,25,37,38])
]);

const EPIC_IDS = new Set<string>([
  ...ids('PG', [2,7,8,9,10,18,19,22,25,26,28,29,30,32,33,34,35,36,42,43,49,51,62,65,66,69]),
  ...ids('SG', [1,2,3,4,6,7,8,9,17,18,23,28,36,37,38,39,64,66,68,69]),
  ...ids('SF', [3,5,17,18,22,23,24,25,27,28,31,32,35,38,39,40,41,42,64,68,69,70]),
  ...ids('PF', [4,5,6,7,8,9,19,20,21,22,23,24,25,26,27,28,30,35,37,38,39,41,43,44,45,46,47,48,57,65,66,67]),
  ...ids('C', [2,3,4,5,9,10,20,21,22,23,26,40,57,59,61,63,65,69,70])
]);

const COMMON_IDS = new Set<string>([
  ...ids('PG', [52,53,54,56,57,58,59]),
  ...ids('SG', [33,34,35,41,42,44,45,50,53,54,56,57,61]),
  ...ids('SF', [34,36,43,44,45,47,48,49,50,51,52,53,56,57,58,59,60]),
  ...ids('PF', [29,31,32,33,34,49,50,51,52,53,54,55,56,58,60]),
  ...ids('C', [31,32,33,34,35,36,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,58,60])
]);

const rosterIds = new Set(PLAYERS.map((player) => player.id));
for (const [tier, tierIds] of [['전설', LEGEND_IDS], ['에픽', EPIC_IDS], ['일반', COMMON_IDS]] as const) {
  for (const id of tierIds) {
    if (!rosterIds.has(id)) throw new Error('등급표에 존재하지 않는 선수가 있습니다: ' + tier + ' / ' + id);
  }
}
for (const id of LEGEND_IDS) {
  if (EPIC_IDS.has(id) || COMMON_IDS.has(id)) throw new Error('중복 등급 배정: ' + id);
}
for (const id of EPIC_IDS) {
  if (COMMON_IDS.has(id)) throw new Error('중복 등급 배정: ' + id);
}

export function rarityOf(player: PlayerProfile): Rarity {
  if (starterSet.has(player.id)) return 'starter';
  if (LEGEND_IDS.has(player.id)) return 'legend';
  if (EPIC_IDS.has(player.id)) return 'epic';
  if (COMMON_IDS.has(player.id)) return 'common';
  return 'rare';
}

const POOL: Record<DrawRarity, PlayerProfile[]> = {
  common: PLAYERS.filter((player) => rarityOf(player) === 'common'),
  rare: PLAYERS.filter((player) => rarityOf(player) === 'rare'),
  epic: PLAYERS.filter((player) => rarityOf(player) === 'epic'),
  legend: PLAYERS.filter((player) => rarityOf(player) === 'legend')
};
if (Object.values(POOL).some((pool) => pool.length === 0)) {
  throw new Error('모든 뽑기 등급에는 최소 한 명의 선수가 있어야 합니다.');
}

export function poolSize(rarity: DrawRarity): number {
  return POOL[rarity].length;
}

export function rarityCounts(): Record<DrawRarity, number> {
  return {
    common: POOL.common.length,
    rare: POOL.rare.length,
    epic: POOL.epic.length,
    legend: POOL.legend.length
  };
}

/** Picks a tier by odds, then picks one player uniformly inside that tier. */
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
