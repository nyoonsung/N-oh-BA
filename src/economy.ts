import { PLAYERS, STARTER_PLAYERS, findPlayer, type PlayerProfile, type Position } from './players';

/** Shared by the browser (guest saves) and the server (account saves). */
export const MATCH_REWARD = { win: 100, draw: 60, loss: 40 } as const;
/** Gold paid for each individual or All-League team honor earned by the user's franchise. */
export const SEASON_AWARD_REWARD_GOLD = 150;
export const DRAW_COST = 100;
export const DRAW_TEN_COST = DRAW_COST * 10;

export type Rarity = 'starter' | 'common' | 'rare' | 'epic' | 'legend';
export type DrawRarity = Exclude<Rarity, 'starter'>;
export type MatchOutcome = 'win' | 'draw' | 'loss';

export const RARITY_LABEL: Record<Rarity, string> = {
  starter: '기본', common: '일반', rare: '레어', epic: '에픽', legend: '전설'
};

/** Gold paid when a non-starter player is sold from the collection. */
export const SELL_PRICE: Record<DrawRarity, number> = {
  common: 40,
  rare: 75,
  epic: 140,
  legend: 260
};

/** Duplicate draws reimburse the same amount as selling that rarity. */
export function getDuplicateRefund(rarity: DrawRarity): number {
  return SELL_PRICE[rarity];
}
export interface PlayerSaleState {
  gold: number;
  owned: readonly string[];
  lineup: readonly string[];
}

export type PlayerSaleCalculation =
  | {
      ok: true;
      playerId: string;
      rarity: DrawRarity;
      goldEarned: number;
      gold: number;
      owned: string[];
      lineup: string[];
      player: PlayerProfile;
    }
  | { ok: false; error: string };

/** Pure sale calculation shared by guest saves and the account API. */
export function calculatePlayerSale(playerIdRaw: string, state: PlayerSaleState): PlayerSaleCalculation {
  const playerId = typeof playerIdRaw === 'string' ? playerIdRaw.trim() : '';
  const player = findPlayer(playerId);
  if (!player) return { ok: false, error: '선수 목록에서 판매할 선수를 선택해 주세요.' };
  if (STARTER_IDS.includes(playerId)) return { ok: false, error: '기본 지급 선수는 판매할 수 없습니다.' };
  if (!Array.isArray(state.owned) || !state.owned.includes(playerId)) {
    return { ok: false, error: '판매할 선수를 보유하고 있지 않습니다.' };
  }
  if (!Array.isArray(state.lineup) || !Number.isSafeInteger(state.gold) || state.gold < 0) {
    return { ok: false, error: '보유 선수 정보가 올바르지 않습니다.' };
  }
  const rarity = rarityOf(player);
  if (rarity === 'starter') return { ok: false, error: '기본 지급 선수는 판매할 수 없습니다.' };
  const goldEarned = SELL_PRICE[rarity];
  const gold = state.gold + goldEarned;
  if (!Number.isSafeInteger(gold)) return { ok: false, error: '보유 골드가 안전한 숫자 범위를 넘습니다.' };

  return {
    ok: true,
    playerId,
    rarity,
    goldEarned,
    gold,
    owned: state.owned.filter((id) => id !== playerId),
    lineup: state.lineup.filter((id) => id !== playerId),
    player
  };
}

export interface PlayerSaleBatchItem {
  playerId: string;
  player: PlayerProfile;
  rarity: DrawRarity;
  goldEarned: number;
}

export type PlayerSaleBatchCalculation =
  | {
      ok: true;
      sales: PlayerSaleBatchItem[];
      totalGoldEarned: number;
      gold: number;
      owned: string[];
      lineup: string[];
    }
  | { ok: false; error: string };

/** Calculates a whole selected sale before mutating any save data. */
export function calculatePlayerSales(playerIdsRaw: unknown, state: PlayerSaleState): PlayerSaleBatchCalculation {
  if (!Array.isArray(playerIdsRaw) || playerIdsRaw.length === 0 || playerIdsRaw.length > PLAYERS.length) {
    return { ok: false, error: '일괄 판매할 선수를 선택해 주세요.' };
  }
  if (!playerIdsRaw.every((id): id is string => typeof id === 'string' && id.trim().length > 0)) {
    return { ok: false, error: '판매 선수 목록이 올바르지 않습니다.' };
  }

  if (!state || !Array.isArray(state.owned) || !Array.isArray(state.lineup) ||
      !Number.isSafeInteger(state.gold) || state.gold < 0) {
    return { ok: false, error: '보유 선수 정보가 올바르지 않습니다.' };
  }

  const playerIds = playerIdsRaw.map((id) => id.trim());
  if (new Set(playerIds).size !== playerIds.length) {
    return { ok: false, error: '중복된 선수가 판매 목록에 포함되어 있습니다.' };
  }

  let nextState: PlayerSaleState = {
    gold: state.gold,
    owned: [...state.owned],
    lineup: [...state.lineup]
  };
  const sales: PlayerSaleBatchItem[] = [];
  let totalGoldEarned = 0;

  for (const playerId of playerIds) {
    const sale = calculatePlayerSale(playerId, nextState);
    if (!sale.ok) return sale;
    totalGoldEarned += sale.goldEarned;
    if (!Number.isSafeInteger(totalGoldEarned)) {
      return { ok: false, error: '판매 금액이 안전한 숫자 범위를 넘습니다.' };
    }
    sales.push({
      playerId: sale.playerId,
      player: sale.player,
      rarity: sale.rarity,
      goldEarned: sale.goldEarned
    });
    nextState = { gold: sale.gold, owned: sale.owned, lineup: sale.lineup };
  }

  return {
    ok: true,
    sales,
    totalGoldEarned,
    gold: nextState.gold,
    owned: [...nextState.owned],
    lineup: [...nextState.lineup]
  };
}

/** Tier odds are applied first; the player is then selected evenly inside that tier. */
export const RARITY_ODDS: Array<[DrawRarity, number]> = [
  ['common', 0.50],
  ['rare', 0.30],
  ['epic', 0.15],
  ['legend', 0.05]
];

export const STARTER_IDS = STARTER_PLAYERS.map((player) => player.id);
const starterSet = new Set(STARTER_IDS);
const knownPlayerIds = new Set([...PLAYERS, ...STARTER_PLAYERS].map((player) => player.id));

/** Keeps the lifetime player collection separate from the currently owned roster. */
export function normalizePlayerCollection(collectionRaw: unknown, owned: readonly string[]): string[] {
  const recorded = Array.isArray(collectionRaw)
    ? collectionRaw.filter((id): id is string => typeof id === 'string' && knownPlayerIds.has(id))
    : [];
  const validOwned = owned.filter((id): id is string => typeof id === 'string' && knownPlayerIds.has(id));
  return [...new Set([...recorded, ...validOwned])];
}

/** Adds newly acquired players without ever removing a previously recorded player. */
export function addPlayersToCollection(collection: readonly string[], playerIds: readonly string[]): string[] {
  return normalizePlayerCollection([...collection, ...playerIds], []);
}

/**
 * Hybrid rarity rating:
 * - Position-weighted in-game attributes are the primary rating.
 * - Recognized all-time careers add only a small score bonus and a Rare floor.
 * - Star-level career recognition adds a very small score bonus; it never fixes a tier.
 *
 * This prevents a career-only table from overriding the actual game ratings,
 * while keeping historically exceptional players from being undervalued by
 * the four attributes available in this game.
 */
type StatWeights = { speed: number; threePoint: number; twoPoint: number; dunk: number; defense: number };
const POSITION_RATING_WEIGHTS: Record<Position, StatWeights> = {
  PG: { speed: 0.25, threePoint: 0.38, twoPoint: 0.12, dunk: 0.05, defense: 0.20 },
  SG: { speed: 0.20, threePoint: 0.35, twoPoint: 0.22, dunk: 0.08, defense: 0.15 },
  SF: { speed: 0.20, threePoint: 0.22, twoPoint: 0.22, dunk: 0.20, defense: 0.16 },
  PF: { speed: 0.14, threePoint: 0.10, twoPoint: 0.16, dunk: 0.34, defense: 0.26 },
  C:  { speed: 0.10, threePoint: 0.06, twoPoint: 0.12, dunk: 0.37, defense: 0.35 }
};

function ids(position: Position, numbers: number[]): string[] {
  return numbers.map((number) => position + '-' + String(number).padStart(2, '0'));
}

// Previous top-career group: a +0.25 score adjustment and a Rare minimum,
// not an automatic Legend assignment.
const CAREER_ELITE_IDS = new Set<string>([
  ...ids('PG', [1,3,5,6,12,13,14,15,16,17,20,21,38,39]),
  ...ids('SG', [11,12,13,14,15,16,19,20,21,22,52]),
  ...ids('SF', [1,2,4,10,11,12,13,14,15,16,19,21,67]),
  ...ids('PF', [1,2,11,12,13,14,15,16,17,18,59,61,62,63]),
  ...ids('C', [1,11,12,13,14,15,16,17,18,19,24,25,37,38])
]);

// Explicit all-time Legend exceptions recognize historically transcendent careers
// that the game's four available attributes cannot fully represent.
const CAREER_LEGEND_IDS = new Set<string>([
  ...ids('PG', [5,7,13]),     // Russell Westbrook, Kyrie Irving, Magic Johnson
  ...ids('SF', [10]),         // Larry Bird
  ...ids('PF', [14]),         // Dirk Nowitzki
  ...ids('C', [11,13,14])     // Kareem Abdul-Jabbar, Bill Russell, Shaquille O'Neal
]);

// Rodman's elite defense and rebounding are underrepresented by the four-stat model.
// Keep his game ratings intact while guaranteeing an Epic floor.
const CAREER_EPIC_IDS = new Set<string>([
  ...ids('PF', [16])          // Dennis Rodman
]);

// Previous star-career group: a +0.05 score adjustment only.
const CAREER_STAR_IDS = new Set<string>([
  ...ids('PG', [2,7,8,9,10,18,19,22,25,26,28,29,30,32,33,34,35,36,42,43,49,51,62,65,66,69]),
  ...ids('SG', [1,2,3,4,6,7,8,9,17,18,23,28,36,37,38,39,64,66,68,69]),
  ...ids('SF', [3,5,17,18,22,23,24,25,27,28,31,32,35,38,39,40,41,42,64,68,69,70]),
  ...ids('PF', [4,5,6,7,8,9,19,20,21,22,23,24,25,26,27,28,30,35,37,38,39,41,43,44,45,46,47,48,57,65,66,67]),
  ...ids('C', [2,3,4,5,9,10,20,21,22,23,26,40,57,59,61,63,65,69,70])
]);

const rosterIds = new Set(PLAYERS.map((player) => player.id));
for (const [label, group] of [
  ['커리어 엘리트', CAREER_ELITE_IDS],
  ['커리어 스타', CAREER_STAR_IDS],
  ['전설 등급 예외', CAREER_LEGEND_IDS],
  ['에픽 등급 예외', CAREER_EPIC_IDS]
] as const) {
  for (const id of group) {
    if (!rosterIds.has(id)) throw new Error('커리어 보정표에 존재하지 않는 선수가 있습니다: ' + label + ' / ' + id);
  }
}
for (const id of CAREER_ELITE_IDS) {
  if (CAREER_STAR_IDS.has(id)) throw new Error('커리어 보정 등급 중복: ' + id);
}
for (const id of CAREER_EPIC_IDS) {
  if (CAREER_LEGEND_IDS.has(id)) throw new Error('커리어 등급 예외 중복: ' + id);
}

/** Position-weighted game ability score, before any career adjustment. */
export function playerOverallRating(player: PlayerProfile): number {
  const weights = POSITION_RATING_WEIGHTS[player.position];
  const stats = player.stats;
  return Number((
    stats.speed * weights.speed +
    stats.threePoint * weights.threePoint +
    stats.twoPoint * weights.twoPoint +
    stats.dunk * weights.dunk +
    stats.defense * weights.defense
  ).toFixed(2));
}

/** Final score used for rarity; ability remains dominant over career recognition. */
export function rarityScore(player: PlayerProfile): number {
  const careerBonus = CAREER_ELITE_IDS.has(player.id) ? 0.25 :
    CAREER_STAR_IDS.has(player.id) ? 0.05 : 0;
  return Number((playerOverallRating(player) + careerBonus).toFixed(2));
}

export function rarityOf(player: PlayerProfile): Rarity {
  if (starterSet.has(player.id)) return 'starter';
  if (CAREER_LEGEND_IDS.has(player.id)) return 'legend';
  const score = rarityScore(player);
  if (score >= 8.65) return 'legend';
  if (score >= 8.05 || CAREER_EPIC_IDS.has(player.id)) return 'epic';
  if (score >= 7.40 || CAREER_ELITE_IDS.has(player.id)) return 'rare';
  return 'common';
}

/** Returns a stable rarity-first view: Legend, Epic, Rare, Common, then starters. */
const RARITY_SORT_PRIORITY: Record<Rarity, number> = {
  legend: 0,
  epic: 1,
  rare: 2,
  common: 3,
  starter: 4
};

export function sortPlayersByRarity(players: readonly PlayerProfile[]): PlayerProfile[] {
  return players
    .map((player, originalIndex) => ({ player, originalIndex }))
    .sort((a, b) =>
      RARITY_SORT_PRIORITY[rarityOf(a.player)] - RARITY_SORT_PRIORITY[rarityOf(b.player)] ||
      a.originalIndex - b.originalIndex
    )
    .map(({ player }) => player);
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