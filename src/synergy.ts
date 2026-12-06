import { PLAYERS, STARTER_PLAYERS, type PlayerProfile } from './players';

export interface TeamSynergy {
  id: string;
  name: string;
  bonusLabel: string;
  playerIds: readonly string[];
  speedBonus: number;
  threePointBonus: number;
  dunkBonus: number;
  defenseBonus: number;
}
export interface TeamSynergyProgress {
  id: string;
  name: string;
  bonusLabel: string;
  matchedCount: number;
  eligible: boolean;
}

/** Three selected players from any one historical roster complete that team's synergy. */
export const TEAM_SYNERGIES: readonly TeamSynergy[] = [
  { id:'bulls-95-96', name:'95–96 시카고 불스', bonusLabel:'민첩 +0.3 · 3점슛 +0.2',
    playerIds:['SG-11','SF-11','PF-16','PF-70'], speedBonus:0.3, threePointBonus:0.2, dunkBonus:0, defenseBonus:0 },
  { id:'bulls-96-97', name:'96–97 시카고 불스', bonusLabel:'민첩 +0.3 · 수비 +0.2',
    playerIds:['SG-11','SF-11','PF-16','PF-70'], speedBonus:0.3, threePointBonus:0, dunkBonus:0, defenseBonus:0.2 },
  { id:'bulls-97-98', name:'97–98 시카고 불스 쓰리핏', bonusLabel:'민첩 +0.3',
    playerIds:['SG-11','SF-11','PF-16','PF-70'], speedBonus:0.3, threePointBonus:0, dunkBonus:0, defenseBonus:0 },
  { id:'warriors-15-16', name:'15–16 골든스테이트 워리어스', bonusLabel:'민첩 +0.3 · 3점슛 +0.5',
    playerIds:['PG-01','SG-08','PF-37','SF-24','SF-46','C-39','C-51','C-74','SG-99'], speedBonus:0.3, threePointBonus:0.5, dunkBonus:0, defenseBonus:0 },
  { id:'warriors-16-17', name:'16–17 골든스테이트 워리어스', bonusLabel:'민첩 +0.2 · 3점슛 +0.4',
    playerIds:['PG-01','SG-08','PF-37','SF-24','SF-02','PF-68','C-54','C-93','C-51','C-74','SF-94'], speedBonus:0.2, threePointBonus:0.4, dunkBonus:0, defenseBonus:0 },
  { id:'heat-05-06', name:'05–06 마이애미 히트', bonusLabel:'민첩 +0.2 · 수비 +0.2',
    playerIds:['SG-13','C-14','PF-78'], speedBonus:0.2, threePointBonus:0, dunkBonus:0, defenseBonus:0.2 },
  { id:'heat-12-13', name:'12–13 마이애미 히트', bonusLabel:'민첩 +0.2 · 3점슛 +0.4',
    playerIds:['SF-01','SG-13','PF-26','SG-15','SF-60','PF-78'], speedBonus:0.2, threePointBonus:0.4, dunkBonus:0, defenseBonus:0 },
  { id:'spurs-13-14', name:'13–14 샌안토니오 스퍼스', bonusLabel:'민첩 +0.2 · 3점슛 +0.3 · 수비 +0.2',
    playerIds:['PF-11','SG-16','SF-04','SG-96','PG-75','PG-22'], speedBonus:0.2, threePointBonus:0.3, dunkBonus:0, defenseBonus:0.2 },
  { id:'celtics-07-08', name:'07–08 보스턴 셀틱스', bonusLabel:'민첩 +0.2 · 3점슛 +0.2 · 수비 +0.2',
    playerIds:['SG-15','SF-15','PF-15','PG-19'], speedBonus:0.2, threePointBonus:0.2, dunkBonus:0, defenseBonus:0.2 },
  { id:'celtics-85-86', name:'85–86 보스턴 셀틱스', bonusLabel:'민첩 +0.2 · 3점슛 +0.3',
    playerIds:['SF-10','PF-17','C-37','PG-90'], speedBonus:0.2, threePointBonus:0.3, dunkBonus:0, defenseBonus:0 },
  { id:'thunder-11-12', name:'11–12 오클라호마시티 썬더', bonusLabel:'민첩 +0.3 · 3점슛 +0.3',
    playerIds:['SF-02','PG-05','PG-12','PF-76'], speedBonus:0.3, threePointBonus:0.3, dunkBonus:0, defenseBonus:0 },
  { id:'lakers-00-01', name:'00–01 LA 레이커스', bonusLabel:'민첩 +0.3 · 덩크 +0.2',
    playerIds:['SG-12','C-14','PG-97','PF-67','SF-25'], speedBonus:0.3, threePointBonus:0, dunkBonus:0.2, defenseBonus:0 },
  { id:'lakers-09-10', name:'09–10 LA 레이커스', bonusLabel:'민첩 +0.2 · 3점슛 +0.3',
    playerIds:['SG-12','PF-19','PF-43','PG-97','C-64'], speedBonus:0.2, threePointBonus:0.3, dunkBonus:0, defenseBonus:0 },
  { id:'lakers-86-87', name:'86–87 LA 레이커스', bonusLabel:'민첩 +0.2 · 덩크 +0.3',
    playerIds:['PG-13','C-11','SF-13'], speedBonus:0.2, threePointBonus:0, dunkBonus:0.3, defenseBonus:0 },
  { id:'pistons-03-04', name:'03–04 디트로이트 피스톤스', bonusLabel:'민첩 +0.2 · 수비 +0.3',
    playerIds:['PG-49','SG-36','SF-26','C-38','PF-24'], speedBonus:0.2, threePointBonus:0, dunkBonus:0, defenseBonus:0.3 },
  { id:'mavericks-10-11', name:'10–11 댈러스 매버릭스', bonusLabel:'민첩 +0.2 · 3점슛 +0.3',
    playerIds:['PF-14','PG-21','SG-30','SF-22','C-23'], speedBonus:0.2, threePointBonus:0.3, dunkBonus:0, defenseBonus:0 },
  { id:'grizzlies-12-13', name:'12–13 멤피스 그리즐리스', bonusLabel:'민첩 +0.2 · 수비 +0.3',
    playerIds:['PG-23','C-22','PF-65','SG-91'], speedBonus:0.2, threePointBonus:0, dunkBonus:0, defenseBonus:0.3 },
  { id:'bulls-10-11', name:'10–11 시카고 불스', bonusLabel:'민첩 +0.3 · 수비 +0.2',
    playerIds:['PG-18','SF-72','C-81','PF-64'], speedBonus:0.3, threePointBonus:0, dunkBonus:0, defenseBonus:0.2 },
  { id:'suns-06-07', name:'06–07 피닉스 선즈', bonusLabel:'민첩 +0.2 · 3점슛 +0.4',
    playerIds:['PG-15','SF-22','PF-22','SG-78'], speedBonus:0.2, threePointBonus:0.4, dunkBonus:0, defenseBonus:0 },
  { id:'rockets-94-95', name:'94–95 휴스턴 로키츠', bonusLabel:'민첩 +0.2 · 덩크 +0.3',
    playerIds:['C-15','SG-19','SF-25','PG-68'], speedBonus:0.2, threePointBonus:0, dunkBonus:0.3, defenseBonus:0 }
];

const validIds = new Set([...PLAYERS, ...STARTER_PLAYERS].map((player) => player.id));
for (const synergy of TEAM_SYNERGIES) {
  if (synergy.playerIds.length < 3 || new Set(synergy.playerIds).size !== synergy.playerIds.length) {
    throw new Error('팀 시너지 선수 명단이 올바르지 않습니다: ' + synergy.id);
  }
  for (const id of synergy.playerIds) {
    if (!validIds.has(id)) throw new Error('팀 시너지 명단에 없는 도감 선수 ID: ' + synergy.id + ' / ' + id);
  }
}

export function getTeamSynergiesForPlayer(playerId: string): TeamSynergy[] {
  if (!validIds.has(playerId)) return [];
  return TEAM_SYNERGIES.filter((synergy) => synergy.playerIds.includes(playerId));
}

export function getEligibleTeamSynergies(players: readonly PlayerProfile[]): TeamSynergy[] {
  if (players.length !== 3 || new Set(players.map((player) => player.id)).size !== 3) return [];
  return TEAM_SYNERGIES.filter((synergy) =>
    players.every((player) => synergy.playerIds.includes(player.id))
  );
}

export function getTeamSynergyProgress(players: readonly PlayerProfile[]): TeamSynergyProgress[] {
  const selectedIds = new Set(players.map((player) => player.id));
  return TEAM_SYNERGIES.map((synergy) => {
    const matchedCount = synergy.playerIds.filter((id) => selectedIds.has(id)).length;
    return {
      id: synergy.id,
      name: synergy.name,
      bonusLabel: synergy.bonusLabel,
      matchedCount,
      eligible: players.length === 3 && matchedCount === 3 && new Set(players.map((player) => player.id)).size === 3
    };
  });
}

/** One eligible set activates automatically; overlapping sets require an explicit choice. */
export function getActiveTeamSynergy(players: readonly PlayerProfile[], preferredId?: string | null): TeamSynergy | null {
  const eligible = getEligibleTeamSynergies(players);
  if (preferredId) return eligible.find((synergy) => synergy.id === preferredId) ?? null;
  return eligible.length === 1 ? eligible[0] : null;
}

/** Bonuses are applied to temporary match profiles only; collection stats stay untouched. */
export function applyTeamSynergy(players: readonly PlayerProfile[], synergy: TeamSynergy | null): PlayerProfile[] {
  if (!synergy) return players.map((player) => player);
  const add = (value: number, bonus: number): number => Number(Math.min(10, value + bonus).toFixed(1));
  return players.map((player) => ({
    ...player,
    stats: {
      ...player.stats,
      speed: add(player.stats.speed, synergy.speedBonus),
      threePoint: add(player.stats.threePoint, synergy.threePointBonus),
      dunk: add(player.stats.dunk, synergy.dunkBonus),
      defense: add(player.stats.defense, synergy.defenseBonus)
    }
  }));
}
