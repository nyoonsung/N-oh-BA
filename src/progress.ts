import { PLAYERS, STARTER_PLAYERS, findPlayer, type PlayerProfile } from './players';
import {
  DRAW_COST, DUPLICATE_REFUND, MATCH_REWARD, SELL_PRICE, STARTER_IDS, rarityOf, rollDraw,
  type DrawRarity, type MatchOutcome
} from './economy';
import { apiRequest, isLoggedIn } from './account';
import { createLeagueCareer, normalizeLeagueCareer, type LeagueCareer } from './league';

export {
  DRAW_COST, DUPLICATE_REFUND, MATCH_REWARD, SELL_PRICE, RARITY_LABEL, RARITY_ODDS, poolSize, rarityOf, type Rarity
} from './economy';

/**
 * Gold, owned players and the lineup. A guest keeps them in this browser's
 * localStorage; a logged-in player's copy lives on the server and every change
 * goes through the API (the server does the draws and pays the rewards).
 */
export interface SaveData {
  gold: number;
  owned: string[];
  draws: number;
  lineup: string[];
  league: LeagueCareer;
}

const STORAGE_KEY = 'nohba-progress-v1';

function defaultSave(): SaveData {
  return { gold: 0, owned: [...STARTER_IDS], draws: 0, lineup: STARTER_IDS.slice(0, 3), league: createLeagueCareer() };
}

/** Cleans up data coming from storage or the network. */
export function normalizeSave(parsed: Partial<SaveData> | null | undefined): SaveData {
  if (!parsed) return defaultSave();
  const owned = Array.isArray(parsed.owned)
    ? parsed.owned.filter((id): id is string => typeof id === 'string' && !!findPlayer(id))
    : [];
  for (const id of [...STARTER_IDS].reverse()) if (!owned.includes(id)) owned.unshift(id);
  const lineup = Array.isArray(parsed.lineup)
    ? [...new Set(parsed.lineup.filter((id): id is string => typeof id === 'string' && owned.includes(id)))].slice(0, 3)
    : [];
  return {
    gold: Number.isFinite(parsed.gold) ? Math.max(0, Math.floor(parsed.gold as number)) : 0,
    owned: [...new Set(owned)],
    draws: Number.isFinite(parsed.draws) ? Math.max(0, Math.floor(parsed.draws as number)) : 0,
    lineup,
    league: normalizeLeagueCareer(parsed.league)
  };
}

function readLocalSave(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? normalizeSave(JSON.parse(raw) as Partial<SaveData>) : defaultSave();
  } catch {
    return defaultSave();
  }
}

let save = readLocalSave();

function writeSave(): void {
  if (isLoggedIn()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Storage can be unavailable (private browsing); progress then lasts for this visit.
  }
}

/** Switches to an account's save (after login) or back to the guest save (null). */
export function useAccountSave(accountSave: SaveData | null): void {
  save = accountSave ? normalizeSave(accountSave) : readLocalSave();
}

export function getLeagueCareer(): LeagueCareer {
  return normalizeLeagueCareer(save.league);
}

/** Persists the league career to the account database or this browser's guest save. */
export async function saveLeagueCareer(career: LeagueCareer, won = false): Promise<void> {
  save.league = normalizeLeagueCareer(career);
  if (isLoggedIn()) {
    const data = await apiRequest<{ save: SaveData }>('/api/league', { league: save.league, won });
    save = normalizeSave(data.save);
  } else {
    writeSave();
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
  if (isLoggedIn()) void apiRequest('/api/lineup', { lineup: ids }).catch(() => undefined);
  else writeSave();
}

export function canDraw(): boolean {
  return save.gold >= DRAW_COST;
}

export interface DrawResult {
  player: PlayerProfile;
  rarity: DrawRarity;
  isNew: boolean;
  refund: number;
}

export interface SellPlayerResult {
  player: PlayerProfile;
  rarity: DrawRarity;
  goldEarned: number;
}

/** Sells one owned non-starter player and removes them from any saved lineup. */
export async function sellOwnedPlayer(playerId: string): Promise<SellPlayerResult> {
  const player = findPlayer(playerId);
  if (!player || STARTER_IDS.includes(playerId)) throw new Error('기본 지급 선수는 판매할 수 없습니다.');
  if (!save.owned.includes(playerId)) throw new Error('판매할 선수를 보유하고 있지 않습니다.');
  const rarity = rarityOf(player);
  if (rarity === 'starter') throw new Error('기본 지급 선수는 판매할 수 없습니다.');
  const goldEarned = SELL_PRICE[rarity];

  if (isLoggedIn()) {
    const data = await apiRequest<{ playerId: string; rarity: DrawRarity; goldEarned: number; save: SaveData }>('/api/sell', { playerId });
    save = normalizeSave(data.save);
    return { player, rarity: data.rarity, goldEarned: data.goldEarned };
  }

  const nextGold = save.gold + goldEarned;
  if (!Number.isSafeInteger(nextGold)) throw new Error('보유 골드가 안전한 숫자 범위를 넘습니다.');
  save.owned = save.owned.filter((id) => id !== playerId);
  save.lineup = save.lineup.filter((id) => id !== playerId);
  save.gold = nextGold;
  writeSave();
  return { player, rarity, goldEarned };
}

export async function drawPlayer(): Promise<DrawResult | null> {
  if (!canDraw()) return null;
  if (isLoggedIn()) {
    const data = await apiRequest<{ playerId: string; rarity: DrawRarity; isNew: boolean; refund: number; save: SaveData }>('/api/draw', {});
    save = normalizeSave(data.save);
    const player = findPlayer(data.playerId);
    return player ? { player, rarity: data.rarity, isNew: data.isNew, refund: data.refund } : null;
  }
  const { player, rarity } = rollDraw();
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

let matchTicket: Promise<string | null> | null = null;

/** Logged-in players get a server ticket at kick-off; the reward is claimed with it. */
export function beginMatch(): void {
  matchTicket = isLoggedIn()
    ? apiRequest<{ ticket: string }>('/api/match/start', {}).then((data) => data.ticket).catch(() => null)
    : null;
}

/** Pays the match reward. Resolves to the gold actually added (0 if the server refused). */
export async function awardMatchGold(outcome: MatchOutcome): Promise<number> {
  if (isLoggedIn()) {
    const ticket = matchTicket ? await matchTicket : null;
    matchTicket = null;
    if (!ticket) return 0;
    const data = await apiRequest<{ reward: number; save: SaveData }>('/api/match/finish', { ticket, outcome });
    save = normalizeSave(data.save);
    return data.reward;
  }
  const amount = MATCH_REWARD[outcome];
  save.gold += amount;
  writeSave();
  return amount;
}
