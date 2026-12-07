import { PLAYERS, STARTER_PLAYERS, findPlayer, type PlayerProfile } from './players';
import {
  DRAW_COST, DRAW_TEN_COST, MATCH_REWARD, SEASON_AWARD_REWARD_GOLD, STARTER_IDS, addPlayersToCollection, normalizePlayerCollection, calculatePlayerSale, calculatePlayerSales, getDuplicateRefund, rollDraw, sortPlayersByRarity,
  type DrawRarity, type MatchOutcome
} from './economy';
import { apiRequest, isLoggedIn } from './account';
import { createLeagueCareer, normalizeLeagueCareer, settleSeasonAwardRewards, type LeagueCareer } from './league';

export {
  DRAW_COST, DRAW_TEN_COST, MATCH_REWARD, SEASON_AWARD_REWARD_GOLD, SELL_PRICE, RARITY_LABEL, RARITY_ODDS, getDuplicateRefund, poolSize, rarityOf, sortPlayersByRarity, type Rarity
} from './economy';

/**
 * Gold, owned players and the lineup. A guest keeps them in this browser's
 * localStorage; a logged-in player's copy lives on the server and every change
 * goes through the API (the server does the draws and pays the rewards).
 */
export interface SaveData {
  gold: number;
  owned: string[];
  /** Every player ever acquired, even after being sold or traded away. */
  collection: string[];
  draws: number;
  lineup: string[];
  league: LeagueCareer;
}

const STORAGE_KEY = 'nohba-progress-v1';

function defaultSave(): SaveData {
  return { gold: 0, owned: [...STARTER_IDS], collection: [...STARTER_IDS], draws: 0, lineup: STARTER_IDS.slice(0, 3), league: createLeagueCareer() };
}

/** Cleans up data coming from storage or the network. */
export function normalizeSave(parsed: Partial<SaveData> | null | undefined): SaveData {
  if (!parsed) return defaultSave();
  const owned = Array.isArray(parsed.owned)
    ? parsed.owned.filter((id): id is string => typeof id === 'string' && !!findPlayer(id))
    : [];
  for (const id of [...STARTER_IDS].reverse()) if (!owned.includes(id)) owned.unshift(id);
  const collection = normalizePlayerCollection(parsed.collection, owned);
  const lineup = Array.isArray(parsed.lineup)
    ? [...new Set(parsed.lineup.filter((id): id is string => typeof id === 'string' && owned.includes(id)))].slice(0, 3)
    : [];
  return {
    gold: Number.isFinite(parsed.gold) ? Math.max(0, Math.floor(parsed.gold as number)) : 0,
    owned: [...new Set(owned)],
    collection,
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

/** Persists the league career and returns season-award gold newly paid by the account/save. */
export async function saveLeagueCareer(career: LeagueCareer, won = false): Promise<number> {
  const nextLeague = normalizeLeagueCareer(career);
  if (isLoggedIn()) {
    const data = await apiRequest<{ save: SaveData; seasonAwardReward?: number }>('/api/league', { league: nextLeague, won });
    save = normalizeSave(data.save);
    return Number.isSafeInteger(data.seasonAwardReward) ? Math.max(0, Number(data.seasonAwardReward)) : 0;
  }
  const settlement = settleSeasonAwardRewards(save.league, nextLeague);
  const nextGold = save.gold + settlement.rewardGold;
  if (!Number.isSafeInteger(nextGold)) throw new Error('보유 골드가 안전한 숫자 범위를 넘었습니다.');
  save.gold = nextGold;
  save.league = settlement.career;
  writeSave();
  return settlement.rewardGold;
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

/** Players permanently registered in the lifetime collection. */
export function getCollectedPlayers(): PlayerProfile[] {
  return save.collection.map((id) => findPlayer(id)).filter((player): player is PlayerProfile => !!player);
}

export function isCollected(id: string): boolean {
  return save.collection.includes(id);
}

export function collectionCount(): number {
  return save.collection.length;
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

export function canDraw(count: 1 | 10 = 1): boolean {
  return save.gold >= DRAW_COST * count;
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

export interface SellPlayersResult {
  players: SellPlayerResult[];
  totalGoldEarned: number;
}

/** Sells a selected group atomically and removes them from any saved lineup. */
export async function sellOwnedPlayers(playerIds: string[]): Promise<SellPlayersResult> {
  const sale = calculatePlayerSales(playerIds, save);
  if (!sale.ok) throw new Error(sale.error);

  if (isLoggedIn()) {
    const data = await apiRequest<{
      results: Array<{ playerId: string; rarity: DrawRarity; goldEarned: number }>;
      totalGoldEarned: number;
      save: SaveData;
    }>('/api/sell/bulk', { playerIds: sale.sales.map((item) => item.playerId) });

    const returnedIds = Array.isArray(data.results) ? data.results.map((item) => item.playerId).sort() : [];
    const expectedIds = sale.sales.map((item) => item.playerId).sort();
    if (returnedIds.length !== expectedIds.length || returnedIds.some((id, index) => id !== expectedIds[index]) ||
        data.totalGoldEarned !== sale.totalGoldEarned) {
      throw new Error('서버의 일괄 판매 결과가 일치하지 않습니다. 보유 선수 정보를 다시 확인해 주세요.');
    }
    save = normalizeSave(data.save);
    return {
      players: data.results.map((item) => ({
        player: findPlayer(item.playerId)!,
        rarity: item.rarity,
        goldEarned: item.goldEarned
      })),
      totalGoldEarned: data.totalGoldEarned
    };
  }

  save.gold = sale.gold;
  save.owned = sale.owned;
  save.lineup = sale.lineup;
  writeSave();
  return {
    players: sale.sales.map((item) => ({
      player: item.player,
      rarity: item.rarity,
      goldEarned: item.goldEarned
    })),
    totalGoldEarned: sale.totalGoldEarned
  };
}

/** Sells one owned non-starter player and removes them from any saved lineup. */
export async function sellOwnedPlayer(playerId: string): Promise<SellPlayerResult> {
  const sale = calculatePlayerSale(playerId, save);
  if (!sale.ok) throw new Error(sale.error);

  if (isLoggedIn()) {
    const data = await apiRequest<{ playerId: string; rarity: DrawRarity; goldEarned: number; save: SaveData }>('/api/sell', { playerId: sale.playerId });
    save = normalizeSave(data.save);
    return { player: sale.player, rarity: data.rarity, goldEarned: data.goldEarned };
  }

  save.gold = sale.gold;
  save.owned = sale.owned;
  save.lineup = sale.lineup;
  writeSave();
  return { player: sale.player, rarity: sale.rarity, goldEarned: sale.goldEarned };
}

export async function drawPlayers(count: 1 | 10): Promise<DrawResult[]> {
  const cost = DRAW_COST * count;
  if (!canDraw(count)) return [];

  if (isLoggedIn()) {
    const data = await apiRequest<{
      results: Array<{ playerId: string; rarity: DrawRarity; isNew: boolean; refund: number }>;
      save: SaveData;
    }>('/api/draw', { count });
    save = normalizeSave(data.save);
    return data.results.map((result) => {
      const player = findPlayer(result.playerId);
      if (!player) throw new Error('뽑기 결과에 등록되지 않은 선수가 있습니다.');
      return { player, rarity: result.rarity, isNew: result.isNew, refund: result.refund };
    });
  }

  // Resolve the complete batch locally before persisting so a ten-pull is all-or-nothing.
  const results: DrawResult[] = [];
  let refundTotal = 0;
  save.gold -= cost;
  for (let i = 0; i < count; i += 1) {
    const { player, rarity } = rollDraw();
    const isNew = !save.owned.includes(player.id);
    const refund = isNew ? 0 : getDuplicateRefund(rarity);
    if (isNew) save.owned.push(player.id);
    else refundTotal += refund;
    save.collection = addPlayersToCollection(save.collection, [player.id]);
    results.push({ player, rarity, isNew, refund });
  }
  save.gold += refundTotal;
  save.draws += count;
  writeSave();
  return results;
}

export async function drawPlayer(): Promise<DrawResult | null> {
  const results = await drawPlayers(1);
  return results[0] ?? null;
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
