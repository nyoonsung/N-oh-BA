import type { PlayerProfile } from './players';

export interface TeamSynergy {
  id: string;
  name: string;
  bonusLabel: string;
  playerIds: readonly string[];
  /** A season-specific player is needed to distinguish overlapping team cores. */
  keyPlayerIds: readonly string[];
  speedBonus: number;
  threePointBonus: number;
}

export interface TeamSynergyProgress {
  id: string;
  name: string;
  bonusLabel: string;
  matchedCount: number;
  needsKeyPlayer: boolean;
  active: boolean;
}

export const TEAM_SYNERGIES: readonly TeamSynergy[] = [
  {
    id: 'bulls-97-98',
    name: '97–98 시카고 불스 쓰리핏',
    bonusLabel: '민첩 +0.3',
    playerIds: ['SG-11', 'SF-11', 'PF-16'],
    keyPlayerIds: [],
    speedBonus: 0.3,
    threePointBonus: 0
  },
  {
    id: 'warriors-15-16',
    name: '15–16 골든스테이트 워리어스',
    bonusLabel: '민첩 +0.3 · 3점슛 +0.5',
    playerIds: ['PG-01', 'SG-08', 'PF-37', 'SF-24', 'SF-46', 'C-39', 'C-51', 'C-74'],
    keyPlayerIds: ['SF-46', 'C-39'],
    speedBonus: 0.3,
    threePointBonus: 0.5
  },
  {
    id: 'warriors-16-17',
    name: '16–17 골든스테이트 워리어스',
    bonusLabel: '민첩 +0.2 · 3점슛 +0.4',
    playerIds: ['PG-01', 'SG-08', 'PF-37', 'SF-24', 'SF-02', 'PF-68', 'C-54', 'C-93', 'C-51', 'C-74'],
    keyPlayerIds: ['SF-02', 'PF-68', 'C-54', 'C-93'],
    speedBonus: 0.2,
    threePointBonus: 0.4
  }
];

export function getTeamSynergyProgress(players: readonly PlayerProfile[]): TeamSynergyProgress[] {
  const selectedIds = new Set(players.map((player) => player.id));
  return TEAM_SYNERGIES.map((synergy) => {
    const matchedCount = synergy.playerIds.filter((id) => selectedIds.has(id)).length;
    const hasKeyPlayer = synergy.keyPlayerIds.length === 0 ||
      synergy.keyPlayerIds.some((id) => selectedIds.has(id));
    return {
      id: synergy.id,
      name: synergy.name,
      bonusLabel: synergy.bonusLabel,
      matchedCount,
      needsKeyPlayer: synergy.keyPlayerIds.length > 0 && !hasKeyPlayer,
      active: players.length === 3 && matchedCount === 3 && hasKeyPlayer
    };
  });
}

export function getActiveTeamSynergy(players: readonly PlayerProfile[]): TeamSynergy | null {
  const progress = getTeamSynergyProgress(players);
  const active = progress.find((entry) => entry.active);
  return active ? TEAM_SYNERGIES.find((synergy) => synergy.id === active.id) ?? null : null;
}

/** Apply the set bonus to temporary match profiles; stored collection stats remain unchanged. */
export function applyTeamSynergy(
  players: readonly PlayerProfile[],
  synergy: TeamSynergy | null
): PlayerProfile[] {
  if (!synergy) return players.map((player) => player);
  const add = (value: number, bonus: number): number =>
    Number(Math.min(10, value + bonus).toFixed(1));
  return players.map((player) => ({
    ...player,
    stats: {
      ...player.stats,
      speed: add(player.stats.speed, synergy.speedBonus),
      threePoint: add(player.stats.threePoint, synergy.threePointBonus)
    }
  }));
}
