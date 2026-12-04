import { PLAYERS, STARTER_PLAYERS, findPlayer, type PlayerProfile } from './players';

/** Gold rewards for finishing a match. */
export const MATCH_REWARD = { win: 100, draw: 60, loss: 40 } as const;
/** Cost of one player draw. */
export const DRAW_COST = 100;
/** Gold given back when a draw lands on a player already owned. */
export const DUPLICATE_REFUND = 30;

export type Rarity = 'starter' | 'common' | 'rare' | 'legend';

export const RARITY_LABEL: Record<Rarity, string> = {
  starter: '기본',
  common: '일반',
  rare: '레어',
  legend: '전설'
};

/** Chance of each tier per draw; a player is then picked evenly inside the tier. */
export const RARITY_ODDS: Array<[Exclude<Rarity, 'starter'>, number]> = [
  ['common', 0.7],
  ['rare', 0.25],
  ['legend', 0.05]
];

const statTotal = (player: PlayerProfile): number =>
  player.stats.speed + player.stats.threePoint + player.stats.dunk + player.stats.defense;

const STARTER_IDS = new Set(STARTER_PLAYERS.map((player) => player.id));

/** Tier by total rating: 34+ legend (12 players), 32–33 rare (34), the rest common (54). */
export function rarityOf(player: PlayerProfile): Rarity {
  if (STARTER_IDS.has(player.id)) return 'starter';
  const total = statTotal(player);
  if (total >= 34) return 'legend';
  if (total >= 32) return 'rare';
  return 'common';
}

const POOL: Record<Exclude<Rarity, 'starter'>, PlayerProfile[]> = {
  common: PLAYERS.filter((player) => rarityOf(player) === 'common'),
  rare: PLAYERS.filter((player) => rarityOf(player) === 'rare'),
  legend: PLAYERS.filter((player) => rarityOf(player) === 'legend')
};

export function poolSize(rarity: Exclude<Rarity, 'starter'>): number {
  return POOL[rarity].length;
}

// ---------------------------------------------------------------------------
// Save data (kept in this browser's localStorage)

const STORAGE_KEY = 'nohba-progress-v1';

interface SaveData {
  gold: number;
  owned: string[];
  draws: number;
  lineup: string[];
}

function defaultSave(): SaveData {
  const starters = STARTER_PLAYERS.map((player) => player.id);
  return { gold: 0, owned: starters, draws: 0, lineup: starters };
}

function readSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const owned = Array.isArray(parsed.owned)
      ? parsed.owned.filter((id): id is string => typeof id === 'string' && !!findPlayer(id))
      : [];
    for (const starter of STARTER_PLAYERS) if (!owned.includes(starter.id)) owned.unshift(starter.id);
    const lineup = Array.isArray(parsed.lineup)
      ? [...new Set(parsed.lineup.filter((id): id is string => typeof id === 'string' && owned.includes(id)))].slice(0, 3)
      : [];
    return {
      lineup,
      gold: Number.isFinite(parsed.gold) ? Math.max(0, Math.floor(parsed.gold as number)) : 0,
      owned: [...new Set(owned)],
      draws: Number.isFinite(parsed.draws) ? Math.max(0, Math.floor(parsed.draws as number)) : 0
    };
  } catch {
    return defaultSave();
  }
}

const save = readSave();

function writeSave(): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Storage can be unavailable (private browsing quota); progress then lasts for this visit.
  }
}

export function getGold(): number {
  return save.gold;
}

export function isOwned(id: string): boolean {
  return save.owned.includes(id);
}

/** Owned players in the order they were obtained. */
export function getOwnedPlayers(): PlayerProfile[] {
  return save.owned.map((id) => findPlayer(id)).filter((player): player is PlayerProfile => !!player);
}

export function ownedCount(): number {
  return save.owned.length;
}

export function totalPlayerCount(): number {
  return STARTER_PLAYERS.length + PLAYERS.length;
}

/** The last home lineup picked in the lobby (owned players only). */
export function getSavedLineup(): PlayerProfile[] {
  return save.lineup.map((id) => findPlayer(id)).filter((player): player is PlayerProfile => !!player && isOwned(player.id));
}

export function saveLineup(players: PlayerProfile[]): void {
  const ids = players.map((player) => player.id).slice(0, 3);
  if (ids.join() === save.lineup.join()) return;
  save.lineup = ids;
  writeSave();
}

export function awardMatchGold(outcome: 'win' | 'draw' | 'loss'): number {
  const amount = MATCH_REWARD[outcome];
  save.gold += amount;
  writeSave();
  return amount;
}

export interface DrawResult {
  player: PlayerProfile;
  rarity: Exclude<Rarity, 'starter'>;
  isNew: boolean;
  refund: number;
}

export function canDraw(): boolean {
  return save.gold >= DRAW_COST;
}

export function drawPlayer(random: () => number = Math.random): DrawResult | null {
  if (!canDraw()) return null;
  let roll = random();
  let rarity: Exclude<Rarity, 'starter'> = 'common';
  for (const [tier, chance] of RARITY_ODDS) {
    if (roll < chance) { rarity = tier; break; }
    roll -= chance;
  }
  const pool = POOL[rarity];
  const player = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
  const isNew = !save.owned.includes(player.id);
  save.gold -= DRAW_COST;
  save.draws += 1;
  let refund = 0;
  if (isNew) save.owned.push(player.id);
  else {
    refund = DUPLICATE_REFUND;
    save.gold += refund;
  }
  writeSave();
  return { player, rarity, isNew, refund };
}
