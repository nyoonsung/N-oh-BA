import { PLAYERS, STARTER_PLAYERS, type PlayerProfile } from './players';

export interface TeamSynergy {
  /** Team = any three from a historical roster; family = every listed relative must be selected. */
  kind?: 'team' | 'family' | 'national';
  /** Eligible special synergies activate together. */
  stackable?: boolean;
  id: string;
  name: string;
  bonusLabel: string;
  playerIds: readonly string[];
  speedBonus: number;
  threePointBonus: number;
  /** Optional two-point jumper bonus; absent bonuses default to zero. */
  twoPointBonus?: number;
  dunkBonus: number;
  defenseBonus: number;
}
export interface TeamSynergyProgress {
  id: string;
  name: string;
  bonusLabel: string;
  matchedCount: number;
  requiredCount: number;
  kind?: 'team' | 'family' | 'national';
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
    playerIds:['C-15','SG-19','SF-25','PG-68'], speedBonus:0.2, threePointBonus:0, dunkBonus:0.3, defenseBonus:0 },
  { id:'warriors-14-15', name:'14–15 골든스테이트 워리어스', bonusLabel:'3점슛 +0.4 · 수비 +0.1',
    playerIds:['PG-01','SG-08','PF-37','SF-46','SF-24','C-39'], speedBonus:0, threePointBonus:0.4, dunkBonus:0, defenseBonus:0.1 },
  { id:'warriors-17-18', name:'17–18 골든스테이트 워리어스', bonusLabel:'민첩 +0.2 · 3점슛 +0.3',
    playerIds:['PG-01','SG-08','SF-02','PF-37','SF-24','C-54'], speedBonus:0.2, threePointBonus:0.3, dunkBonus:0, defenseBonus:0 },
  { id:'warriors-21-22', name:'21–22 골든스테이트 워리어스', bonusLabel:'민첩 +0.2 · 수비 +0.2',
    playerIds:['PG-01','SG-08','PF-37','SF-07','SG-33','C-51'], speedBonus:0.2, threePointBonus:0, dunkBonus:0, defenseBonus:0.2 },
  { id:'cavaliers-16-17', name:'16–17 클리블랜드 캐벌리어스', bonusLabel:'덩크 +0.2 · 3점슛 +0.2',
    playerIds:['SF-01','PG-07','PF-28','SG-98','C-98'], speedBonus:0, threePointBonus:0.2, dunkBonus:0.2, defenseBonus:0 },
  { id:'lakers-19-20', name:'19–20 LA 레이커스', bonusLabel:'덩크 +0.3 · 수비 +0.2',
    playerIds:['SF-01','PF-02','PG-19','C-24'], speedBonus:0, threePointBonus:0, dunkBonus:0.3, defenseBonus:0.2 },
  { id:'raptors-18-19', name:'18–19 토론토 랩터스', bonusLabel:'수비 +0.3 · 3점슛 +0.2',
    playerIds:['SF-04','PG-25','PF-04','SG-96','C-22','PG-35'], speedBonus:0, threePointBonus:0.2, dunkBonus:0, defenseBonus:0.3 },
  { id:'bucks-20-21', name:'20–21 밀워키 벅스', bonusLabel:'덩크 +0.2 · 수비 +0.2',
    playerIds:['PF-01','PG-10','SF-32','C-29'], speedBonus:0, threePointBonus:0, dunkBonus:0.2, defenseBonus:0.2 },
  { id:'nuggets-22-23', name:'22–23 덴버 너기츠', bonusLabel:'민첩 +0.2 · 3점슛 +0.2',
    playerIds:['C-01','PG-34','PF-10','SF-50','SG-46'], speedBonus:0.2, threePointBonus:0.2, dunkBonus:0, defenseBonus:0 },
  { id:'celtics-22-23', name:'22–23 보스턴 셀틱스', bonusLabel:'수비 +0.3 · 3점슛 +0.2',
    playerIds:['SF-03','SG-06','PG-50','PF-27','C-53','PG-51'], speedBonus:0, threePointBonus:0.2, dunkBonus:0, defenseBonus:0.3 },
  { id:'celtics-23-24', name:'23–24 보스턴 셀틱스 우승 시즌', bonusLabel:'민첩 +0.2 · 3점슛 +0.2 · 수비 +0.2',
    playerIds:['SF-03','SG-06','PG-10','PF-08','PG-51'], speedBonus:0.2, threePointBonus:0.2, dunkBonus:0, defenseBonus:0.2 },
  { id:'rockets-17-18', name:'17–18 휴스턴 로키츠', bonusLabel:'3점슛 +0.3 · 민첩 +0.2',
    playerIds:['PG-12','PG-03','SG-47','SF-96','C-32'], speedBonus:0.2, threePointBonus:0.3, dunkBonus:0, defenseBonus:0 },
  { id:'kings-01-02', name:'01–02 새크라멘토 킹스', bonusLabel:'3점슛 +0.2 · 민첩 +0.2',
    playerIds:['PG-64','SG-59','SF-31','PF-23','C-61'], speedBonus:0.2, threePointBonus:0.2, dunkBonus:0, defenseBonus:0 },
  { id:'jazz-97-98', name:'97–98 유타 재즈', bonusLabel:'3점슛 +0.2 · 수비 +0.2',
    playerIds:['PG-16','PF-12','SG-67'], speedBonus:0, threePointBonus:0.2, dunkBonus:0, defenseBonus:0.2 },
  { id:'pistons-88-89', name:'88–89 디트로이트 피스톤스 배드 보이즈', bonusLabel:'수비 +0.3 · 민첩 +0.2',
    playerIds:['PG-14','SG-37','PF-16','C-69'], speedBonus:0.2, threePointBonus:0, dunkBonus:0, defenseBonus:0.3 },
  { id:'sonics-94-95', name:'94–95 시애틀 슈퍼소닉스', bonusLabel:'민첩 +0.3 · 덩크 +0.2',
    playerIds:['PG-20','PF-20','SF-76'], speedBonus:0.3, threePointBonus:0, dunkBonus:0.2, defenseBonus:0 },
  { id:'lakers-08-09', name:'08–09 LA 레이커스', bonusLabel:'덩크 +0.2 · 수비 +0.2',
    playerIds:['SG-12','PF-19','PG-97','PF-43','C-64'], speedBonus:0, threePointBonus:0, dunkBonus:0.2, defenseBonus:0.2 },
  { id:'spurs-04-05', name:'04–05 샌안토니오 스퍼스', bonusLabel:'민첩 +0.2 · 수비 +0.2',
    playerIds:['PF-11','PG-22','SG-16','SG-60','SF-25'], speedBonus:0.2, threePointBonus:0, dunkBonus:0, defenseBonus:0.2 },
  { id:'clippers-12-13', name:'12–13 LA 클리퍼스', bonusLabel:'민첩 +0.2 · 덩크 +0.2',
    playerIds:['PG-03','PF-21','C-82','SG-28'], speedBonus:0.2, threePointBonus:0, dunkBonus:0.2, defenseBonus:0 },
  { id:'magic-08-09', name:'08–09 올랜도 매직', bonusLabel:'3점슛 +0.2 · 수비 +0.2',
    playerIds:['C-24','PG-89','SF-73','SF-30'], speedBonus:0, threePointBonus:0.2, dunkBonus:0, defenseBonus:0.2 },
  { id:'nuggets-07-08', name:'07–08 덴버 너기츠', bonusLabel:'민첩 +0.2 · 덩크 +0.2',
    playerIds:['PG-17','SF-16','SG-98','C-65'], speedBonus:0.2, threePointBonus:0, dunkBonus:0.2, defenseBonus:0 },
  { id:'knicks-12-13', name:'12–13 뉴욕 닉스', bonusLabel:'3점슛 +0.2 · 민첩 +0.2',
    playerIds:['SF-16','SG-98','C-23','PG-21'], speedBonus:0.2, threePointBonus:0.2, dunkBonus:0, defenseBonus:0 },
  { id:'heat-10-11', name:'10–11 마이애미 히트 빅 3', bonusLabel:'민첩 +0.2 · 덩크 +0.2',
    playerIds:['SF-01','SG-13','PF-26','PF-78'], speedBonus:0.2, threePointBonus:0, dunkBonus:0.2, defenseBonus:0 },
  { id:'nets-02-03', name:'02–03 뉴저지 네츠', bonusLabel:'민첩 +0.2 · 수비 +0.2',
    playerIds:['PG-21','PF-88','SF-59','C-25'], speedBonus:0.2, threePointBonus:0, dunkBonus:0, defenseBonus:0.2 },
  { id:'blazers-08-09', name:'08–09 포틀랜드 트레일블레이저스', bonusLabel:'민첩 +0.2 · 수비 +0.2',
    playerIds:['SG-24','PF-25','C-79','SF-74'], speedBonus:0.2, threePointBonus:0, dunkBonus:0, defenseBonus:0.2 },
  { id:'bulls-90-91', name:'90–91 시카고 불스', bonusLabel:'민첩 +0.2 · 수비 +0.1',
    playerIds:['SG-11','SF-11','PF-67'], speedBonus:0.2, threePointBonus:0, dunkBonus:0, defenseBonus:0.1 },
  { id:'bulls-91-92', name:'91–92 시카고 불스', bonusLabel:'민첩 +0.2 · 3점슛 +0.1',
    playerIds:['SG-11','SF-11','PF-67'], speedBonus:0.2, threePointBonus:0.1, dunkBonus:0, defenseBonus:0 },
  { id:'bulls-92-93', name:'92–93 시카고 불스 쓰리핏', bonusLabel:'민첩 +0.2 · 덩크 +0.1',
    playerIds:['SG-11','SF-11','PF-67'], speedBonus:0.2, threePointBonus:0, dunkBonus:0.1, defenseBonus:0 },
  { id:'lakers-84-85', name:'84–85 LA 레이커스 쇼타임', bonusLabel:'민첩 +0.2 · 3점슛 +0.1',
    playerIds:['PG-13','C-11','SF-13'], speedBonus:0.2, threePointBonus:0.1, dunkBonus:0, defenseBonus:0 },
  { id:'spurs-02-03', name:'02–03 샌안토니오 스퍼스', bonusLabel:'수비 +0.2 · 민첩 +0.1',
    playerIds:['PF-11','C-16','PG-22','SG-16'], speedBonus:0.1, threePointBonus:0, dunkBonus:0, defenseBonus:0.2 },
  { id:'spurs-06-07', name:'06–07 샌안토니오 스퍼스', bonusLabel:'수비 +0.2 · 3점슛 +0.1',
    playerIds:['PF-11','PG-22','SG-16'], speedBonus:0, threePointBonus:0.1, dunkBonus:0, defenseBonus:0.2 },
  { id:'suns-04-05', name:'04–05 피닉스 선즈 세븐 세컨즈', bonusLabel:'민첩 +0.3 · 3점슛 +0.1',
    playerIds:['PG-15','SF-22','PF-22'], speedBonus:0.3, threePointBonus:0.1, dunkBonus:0, defenseBonus:0 },
  { id:'suns-09-10', name:'09–10 피닉스 선즈', bonusLabel:'민첩 +0.2 · 3점슛 +0.1',
    playerIds:['PG-15','PF-22','PG-43','SG-39'], speedBonus:0.2, threePointBonus:0.1, dunkBonus:0, defenseBonus:0 },
  { id:'cavaliers-15-16', name:'15–16 클리블랜드 캐벌리어스 우승 시즌', bonusLabel:'덩크 +0.2 · 3점슛 +0.1',
    playerIds:['SF-01','PG-07','PF-28','SG-98'], speedBonus:0, threePointBonus:0.1, dunkBonus:0.2, defenseBonus:0 },
  { id:'kings-00-01', name:'00–01 새크라멘토 킹스', bonusLabel:'3점슛 +0.2 · 민첩 +0.1',
    playerIds:['PG-64','PF-23','C-61','SF-31','SG-59'], speedBonus:0.1, threePointBonus:0.2, dunkBonus:0, defenseBonus:0 },
  { id:'nets-01-02', name:'01–02 뉴저지 네츠', bonusLabel:'민첩 +0.3 · 덩크 +0.1',
    playerIds:['PG-21','PF-88','SF-59'], speedBonus:0.3, threePointBonus:0, dunkBonus:0.1, defenseBonus:0 },
  { id:'pistons-04-05', name:'04–05 디트로이트 피스톤스', bonusLabel:'수비 +0.3 · 민첩 +0.1',
    playerIds:['PG-49','SG-36','SF-26','C-38','PF-24'], speedBonus:0.1, threePointBonus:0, dunkBonus:0, defenseBonus:0.3 },
  { id:'celtics-09-10', name:'09–10 보스턴 셀틱스', bonusLabel:'수비 +0.2 · 3점슛 +0.1',
    playerIds:['PG-19','SG-15','SF-15','PF-15','C-100'], speedBonus:0, threePointBonus:0.1, dunkBonus:0, defenseBonus:0.2 },
  { id:'lakers-07-08', name:'07–08 LA 레이커스', bonusLabel:'민첩 +0.1 · 덩크 +0.2',
    playerIds:['SG-12','PF-19','PF-43','PG-97','C-64'], speedBonus:0.1, threePointBonus:0, dunkBonus:0.2, defenseBonus:0 },
  { id:'jazz-96-97', name:'96–97 유타 재즈', bonusLabel:'3점슛 +0.2 · 민첩 +0.1',
    playerIds:['PG-16','PF-12','SG-67'], speedBonus:0.1, threePointBonus:0.2, dunkBonus:0, defenseBonus:0 },
  { id:'pacers-99-00', name:'99–00 인디애나 페이서스', bonusLabel:'3점슛 +0.2 · 수비 +0.1',
    playerIds:['SG-14','PG-93','C-62','PG-47'], speedBonus:0, threePointBonus:0.2, dunkBonus:0, defenseBonus:0.1 },
  { id:'knicks-98-99', name:'98–99 뉴욕 닉스', bonusLabel:'수비 +0.2 · 덩크 +0.1',
    playerIds:['C-17','SG-65','SG-25','C-65'], speedBonus:0, threePointBonus:0, dunkBonus:0.1, defenseBonus:0.2 },
  { id:'heat-03-04', name:'03–04 마이애미 히트', bonusLabel:'민첩 +0.2 · 덩크 +0.1',
    playerIds:['SG-13','PF-43','SG-66'], speedBonus:0.2, threePointBonus:0, dunkBonus:0.1, defenseBonus:0 },
  { id:'raptors-19-20', name:'19–20 토론토 랩터스', bonusLabel:'3점슛 +0.2 · 수비 +0.1',
    playerIds:['PF-04','PG-25','PG-35','PF-76','C-22','SG-48'], speedBonus:0, threePointBonus:0.2, dunkBonus:0, defenseBonus:0.1 },
  { id:'nuggets-08-09', name:'08–09 덴버 너기츠', bonusLabel:'민첩 +0.2 · 덩크 +0.2',
    playerIds:['SF-16','PG-49','PF-88','SG-98','PF-75'], speedBonus:0.2, threePointBonus:0, dunkBonus:0.2, defenseBonus:0 },
  { id:'rockets-06-07', name:'06–07 휴스턴 로키츠', bonusLabel:'3점슛 +0.2 · 수비 +0.1',
    playerIds:['SG-17','C-21','SF-60'], speedBonus:0, threePointBonus:0.2, dunkBonus:0, defenseBonus:0.1 },
  { id:'warriors-18-19', name:'18–19 골든스테이트 워리어스', bonusLabel:'3점슛 +0.2 · 덩크 +0.1',
    playerIds:['PG-01','SG-08','PF-37','SF-02','SF-24','C-40'], speedBonus:0, threePointBonus:0.2, dunkBonus:0.1, defenseBonus:0 },
  { id: 'raptors-99-00', kind: 'team', name: '99–00 토론토 랩터스', bonusLabel: '민첩 +0.2 · 3점슛 +0.2 · 덩크 +0.2 · 수비 +0', playerIds: ['SG-18', 'SG-17', 'PF-110'], speedBonus: 0.2, threePointBonus: 0.2, dunkBonus: 0.2, defenseBonus: 0 },
  { id: 'wolves-00-01', kind: 'team', name: '00–01 미네소타 팀버울브스', bonusLabel: '민첩 +0.2 · 3점슛 +0 · 덩크 +0.2 · 수비 +0.2', playerIds: ['PF-15', 'PG-68', 'SG-25'], speedBonus: 0.2, threePointBonus: 0, dunkBonus: 0.2, defenseBonus: 0.2 },
  { id: 'mavericks-00-01', kind: 'team', name: '00–01 댈러스 매버릭스', bonusLabel: '민첩 +0.2 · 3점슛 +0.3 · 덩크 +0 · 수비 +0', playerIds: ['PF-14', 'PG-15', 'SG-31'], speedBonus: 0.2, threePointBonus: 0.3, dunkBonus: 0, defenseBonus: 0 },
  { id: 'pacers-00-01', kind: 'team', name: '00–01 인디애나 페이서스', bonusLabel: '민첩 +0 · 3점슛 +0.2 · 덩크 +0.2 · 수비 +0.1', playerIds: ['SG-14', 'PG-47', 'PF-35'], speedBonus: 0, threePointBonus: 0.2, dunkBonus: 0.2, defenseBonus: 0.1 },
  { id: 'heat-04-05', kind: 'team', name: '04–05 마이애미 히트', bonusLabel: '민첩 +0.2 · 3점슛 +0 · 덩크 +0.2 · 수비 +0.2', playerIds: ['SG-13', 'C-14', 'C-26'], speedBonus: 0.2, threePointBonus: 0, dunkBonus: 0.2, defenseBonus: 0.2 },
  { id: 'warriors-06-07', kind: 'team', name: '06–07 골든스테이트 워리어스 · 위 빌리브', bonusLabel: '민첩 +0.3 · 3점슛 +0.1 · 덩크 +0.2 · 수비 +0', playerIds: ['PG-63', 'SF-91', 'SG-39'], speedBonus: 0.3, threePointBonus: 0.1, dunkBonus: 0.2, defenseBonus: 0 },
  { id: 'thunder-09-10', kind: 'team', name: '09–10 오클라호마시티 썬더', bonusLabel: '민첩 +0.3 · 3점슛 +0.1 · 덩크 +0.2 · 수비 +0', playerIds: ['SF-02', 'PG-05', 'PF-49'], speedBonus: 0.3, threePointBonus: 0.1, dunkBonus: 0.2, defenseBonus: 0 },
  { id: 'knicks-10-11', kind: 'team', name: '10–11 뉴욕 닉스', bonusLabel: '민첩 +0.2 · 3점슛 +0.2 · 덩크 +0.2 · 수비 +0', playerIds: ['SF-16', 'PF-22', 'PG-49'], speedBonus: 0.2, threePointBonus: 0.2, dunkBonus: 0.2, defenseBonus: 0 },
  { id: 'lakers-12-13', kind: 'team', name: '12–13 LA 레이커스', bonusLabel: '민첩 +0.1 · 3점슛 +0.2 · 덩크 +0.2 · 수비 +0.1', playerIds: ['SG-12', 'C-24', 'PG-15'], speedBonus: 0.1, threePointBonus: 0.2, dunkBonus: 0.2, defenseBonus: 0.1 },
  { id: 'hawks-14-15', kind: 'team', name: '14–15 애틀랜타 호크스', bonusLabel: '민첩 +0.2 · 3점슛 +0.3 · 덩크 +0 · 수비 +0.1', playerIds: ['PG-101', 'SF-20', 'PF-39'], speedBonus: 0.2, threePointBonus: 0.3, dunkBonus: 0, defenseBonus: 0.1 },
  { id: 'raptors-15-16', kind: 'team', name: '15–16 토론토 랩터스', bonusLabel: '민첩 +0.2 · 3점슛 +0.2 · 덩크 +0 · 수비 +0.2', playerIds: ['PG-25', 'SG-09', 'C-28'], speedBonus: 0.2, threePointBonus: 0.2, dunkBonus: 0, defenseBonus: 0.2 },
  { id: 'jazz-09-10', kind: 'team', name: '09–10 유타 재즈', bonusLabel: '민첩 +0.2 · 3점슛 +0.1 · 덩크 +0.1 · 수비 +0.2', playerIds: ['PG-26', 'PF-64', 'C-66'], speedBonus: 0.2, threePointBonus: 0.1, dunkBonus: 0.1, defenseBonus: 0.2 },
  { id: 'sixers-18-19', kind: 'team', name: '18–19 필라델피아 세븐티식서스', bonusLabel: '민첩 +0.1 · 3점슛 +0.2 · 덩크 +0.2 · 수비 +0.2', playerIds: ['C-02', 'PG-28', 'SF-05'], speedBonus: 0.1, threePointBonus: 0.2, dunkBonus: 0.2, defenseBonus: 0.2 },
  { id: 'heat-19-20', kind: 'team', name: '19–20 마이애미 히트', bonusLabel: '민첩 +0.2 · 3점슛 +0.2 · 덩크 +0.1 · 수비 +0.2', playerIds: ['SF-05', 'C-03', 'SG-51'], speedBonus: 0.2, threePointBonus: 0.2, dunkBonus: 0.1, defenseBonus: 0.2 },
  { id: 'nets-20-21', kind: 'team', name: '20–21 브루클린 네츠 빅 3', bonusLabel: '민첩 +0.2 · 3점슛 +0.3 · 덩크 +0.2 · 수비 +0', playerIds: ['SF-02', 'PG-12', 'PG-07'], speedBonus: 0.2, threePointBonus: 0.3, dunkBonus: 0.2, defenseBonus: 0 },
  { id: 'suns-20-21', kind: 'team', name: '20–21 피닉스 선즈', bonusLabel: '민첩 +0.2 · 3점슛 +0.2 · 덩크 +0.1 · 수비 +0.2', playerIds: ['PG-03', 'SG-01', 'C-08'], speedBonus: 0.2, threePointBonus: 0.2, dunkBonus: 0.1, defenseBonus: 0.2 },
  { id: 'grizzlies-21-22', kind: 'team', name: '21–22 멤피스 그리즐리스', bonusLabel: '민첩 +0.3 · 3점슛 +0.1 · 덩크 +0.3 · 수비 +0.1', playerIds: ['PG-04', 'PF-09', 'SG-81'], speedBonus: 0.3, threePointBonus: 0.1, dunkBonus: 0.3, defenseBonus: 0.1 },
  { id: 'kings-22-23', kind: 'team', name: '22–23 새크라멘토 킹스', bonusLabel: '민첩 +0.2 · 3점슛 +0.2 · 덩크 +0.2 · 수비 +0', playerIds: ['PG-11', 'PF-06', 'SG-56'], speedBonus: 0.2, threePointBonus: 0.2, dunkBonus: 0.2, defenseBonus: 0 },
  { id: 'knicks-22-23', kind: 'team', name: '22–23 뉴욕 닉스', bonusLabel: '민첩 +0.2 · 3점슛 +0.1 · 덩크 +0.2 · 수비 +0.2', playerIds: ['PG-30', 'SF-83', 'C-34'], speedBonus: 0.2, threePointBonus: 0.1, dunkBonus: 0.2, defenseBonus: 0.2 },
  { id: 'thunder-23-24', kind: 'team', name: '23–24 오클라호마시티 썬더', bonusLabel: '민첩 +0.2 · 3점슛 +0.2 · 덩크 +0.1 · 수비 +0.2', playerIds: ['PG-09', 'SF-42', 'C-10'], speedBonus: 0.2, threePointBonus: 0.2, dunkBonus: 0.1, defenseBonus: 0.2 },
  { id: 'wolves-23-24', kind: 'team', name: '23–24 미네소타 팀버울브스', bonusLabel: '민첩 +0.2 · 3점슛 +0.1 · 덩크 +0.2 · 수비 +0.3', playerIds: ['SG-04', 'C-05', 'C-04'], speedBonus: 0.2, threePointBonus: 0.1, dunkBonus: 0.2, defenseBonus: 0.3 },
  { id: 'pacers-23-24', kind: 'team', name: '23–24 인디애나 페이서스', bonusLabel: '민첩 +0.2 · 3점슛 +0.3 · 덩크 +0.1 · 수비 +0', playerIds: ['PG-29', 'PF-04', 'C-07'], speedBonus: 0.2, threePointBonus: 0.3, dunkBonus: 0.1, defenseBonus: 0 },
  { id: 'mavericks-23-24', kind: 'team', name: '23–24 댈러스 매버릭스', bonusLabel: '민첩 +0.2 · 3점슛 +0.2 · 덩크 +0.2 · 수비 +0', playerIds: ['PG-02', 'PG-07', 'C-46'], speedBonus: 0.2, threePointBonus: 0.2, dunkBonus: 0.2, defenseBonus: 0 },
  { id: 'cavaliers-24-25', kind: 'team', name: '24–25 클리블랜드 캐벌리어스', bonusLabel: '민첩 +0.2 · 3점슛 +0.2 · 덩크 +0.1 · 수비 +0.2', playerIds: ['SG-02', 'PG-31', 'PF-30'], speedBonus: 0.2, threePointBonus: 0.2, dunkBonus: 0.1, defenseBonus: 0.2 },
  { id: 'knicks-24-25', kind: 'team', name: '24–25 뉴욕 닉스', bonusLabel: '민첩 +0.2 · 3점슛 +0.2 · 덩크 +0.2 · 수비 +0.1', playerIds: ['PG-30', 'SF-06', 'C-05'], speedBonus: 0.2, threePointBonus: 0.2, dunkBonus: 0.2, defenseBonus: 0.1 },
  { id: 'celtics-64-65', kind: 'team', name: '64–65 보스턴 셀틱스', bonusLabel: '민첩 +0.1 · 3점슛 +0 · 덩크 +0.2 · 수비 +0.3', playerIds: ['C-13', 'PG-92', 'SF-19'], speedBonus: 0.1, threePointBonus: 0, dunkBonus: 0.2, defenseBonus: 0.3 },
  { id: 'knicks-72-73', kind: 'team', name: '72–73 뉴욕 닉스', bonusLabel: '민첩 +0.2 · 3점슛 +0.1 · 덩크 +0.1 · 수비 +0.3', playerIds: ['C-84', 'PG-39', 'SF-116'], speedBonus: 0.2, threePointBonus: 0.1, dunkBonus: 0.1, defenseBonus: 0.3 },
  { id: 'rockets-96-97', kind: 'team', name: '96–97 휴스턴 로키츠', bonusLabel: '민첩 +0.2 · 3점슛 +0.2 · 덩크 +0.3 · 수비 +0.1', playerIds: ['C-15', 'SG-19', 'PF-13'], speedBonus: 0.2, threePointBonus: 0.2, dunkBonus: 0.3, defenseBonus: 0.1 },
  { id: 'lakers-03-04', kind: 'team', name: '03–04 LA 레이커스', bonusLabel: '민첩 +0.2 · 3점슛 +0.1 · 덩크 +0.3 · 수비 +0.1', playerIds: ['C-14', 'SG-12', 'PG-20'], speedBonus: 0.2, threePointBonus: 0.1, dunkBonus: 0.3, defenseBonus: 0.1 },
  { id: 'school-pungsan', kind: 'team', name: '풍산고등학교', bonusLabel: '모든 능력치 +1.2', playerIds: ['MY-01', 'MY-02', 'MY-03', 'HU-01', 'KT-01'], speedBonus: 1.2, threePointBonus: 1.2, twoPointBonus: 1.2, dunkBonus: 1.2, defenseBonus: 1.2, stackable: true },
  { id: 'crew-kkamang', kind: 'team', name: '까망이들', bonusLabel: '모든 능력치 +1.3', playerIds: ['MY-01', 'MY-02', 'MY-03'], speedBonus: 1.3, threePointBonus: 1.3, twoPointBonus: 1.3, dunkBonus: 1.3, defenseBonus: 1.3, stackable: true }
];

export const FAMILY_SYNERGIES: readonly TeamSynergy[] = [
  { id:'family-james', kind:'family', name:'르브론 부자', bonusLabel:'덩크 +0.2 · 수비 +0.2',
    playerIds:['SF-01','SG-61'], speedBonus:0, threePointBonus:0, dunkBonus:0.2, defenseBonus:0.2 },
  { id:'family-curry', kind:'family', name:'커리 가족', bonusLabel:'3점슛 +0.4 · 민첩 +0.1',
    playerIds:['PG-01','SG-62','SG-63'], speedBonus:0.1, threePointBonus:0.4, dunkBonus:0, defenseBonus:0 },
  { id:'family-hardaway', kind:'family', name:'하더웨이 부자', bonusLabel:'민첩 +0.2 · 3점슛 +0.2',
    playerIds:['PG-66','SG-57'], speedBonus:0.2, threePointBonus:0.2, dunkBonus:0, defenseBonus:0 },
  { id:'family-sabonis', kind:'family', name:'사보니스 부자', bonusLabel:'덩크 +0.2 · 수비 +0.2',
    playerIds:['C-20','PF-06'], speedBonus:0, threePointBonus:0, dunkBonus:0.2, defenseBonus:0.2 },
  { id:'family-nance', kind:'family', name:'낸스 부자', bonusLabel:'덩크 +0.2 · 수비 +0.2',
    playerIds:['PF-91','PF-92'], speedBonus:0, threePointBonus:0, dunkBonus:0.2, defenseBonus:0.2 },
  { id:'family-barry', kind:'family', name:'배리 가족', bonusLabel:'3점슛 +0.3 · 민첩 +0.1',
    playerIds:['SF-90','SG-60','SG-92'], speedBonus:0.1, threePointBonus:0.3, dunkBonus:0, defenseBonus:0 },
  { id:'family-gasol', kind:'family', name:'가솔 형제', bonusLabel:'수비 +0.3',
    playerIds:['PF-19','C-22'], speedBonus:0, threePointBonus:0, dunkBonus:0, defenseBonus:0.3 },
  { id:'family-lopez', kind:'family', name:'로페즈 쌍둥이', bonusLabel:'수비 +0.2 · 덩크 +0.1',
    playerIds:['C-29','C-92'], speedBonus:0, threePointBonus:0, dunkBonus:0.1, defenseBonus:0.2 },
  { id:'family-morris', kind:'family', name:'모리스 쌍둥이', bonusLabel:'덩크 +0.2 · 수비 +0.2',
    playerIds:['SF-56','PF-89'], speedBonus:0, threePointBonus:0, dunkBonus:0.2, defenseBonus:0.2 }
];

export const NATIONAL_SYNERGIES: readonly TeamSynergy[] = [
  { id:'usa-1992-dream-team', kind:'national', name:'92 드림팀 · 미국', bonusLabel:'민첩 +0.2 · 3점슛 +0.2 · 덩크 +0.1',
    playerIds:['PF-13','SF-10','SG-19','C-17','PG-13','SG-11','PF-85','PF-12','SF-27','SF-11','C-16','PG-16'], speedBonus:0.2, threePointBonus:0.2, dunkBonus:0.1, defenseBonus:0 },
  { id:'usa-1994-dream-team-ii', kind:'national', name:'94 드림팀 II · 미국', bonusLabel:'민첩 +0.2 · 덩크 +0.2',
    playerIds:['PF-66','PF-69','SG-14','SG-37','C-26','PG-69','PF-20','PG-65','SF-14'], speedBonus:0.2, threePointBonus:0, dunkBonus:0.2, defenseBonus:0 },
  { id:'usa-1996-dream-team-iii', kind:'national', name:'96 드림팀 III · 미국', bonusLabel:'민첩 +0.2 · 수비 +0.2',
    playerIds:['PF-13','SF-11','C-15','SG-14','PG-20','C-16','PG-94','PF-12','PG-16','SG-23','PG-43'], speedBonus:0.2, threePointBonus:0, dunkBonus:0, defenseBonus:0.2 },
  { id:'usa-2000-sydney', kind:'national', name:'00 시드니 올림픽 미국 대표팀', bonusLabel:'민첩 +0.2 · 덩크 +0.2',
    playerIds:['SG-18','PG-20','PG-66','PF-15','SG-15','C-26','PG-21','SG-65','PF-36'], speedBonus:0.2, threePointBonus:0, dunkBonus:0.2, defenseBonus:0 },
  { id:'usa-2004-athens', kind:'national', name:'04 아테네 올림픽 미국 대표팀', bonusLabel:'민첩 +0.1 · 덩크 +0.2',
    playerIds:['SF-16','PF-64','PF-11','PG-17','SF-01','SF-59','PG-41','SF-22','PF-43','PF-22','SG-13','C-86'], speedBonus:0.1, threePointBonus:0, dunkBonus:0.2, defenseBonus:0 },
  { id:'usa-2008-redeem-team', kind:'national', name:'08 리딤 팀 · 미국', bonusLabel:'민첩 +0.2 · 수비 +0.1',
    playerIds:['SF-16','PF-64','PF-26','SG-12','C-24','SF-01','PG-21','PG-03','SF-26','SG-26','SG-13','PG-26'], speedBonus:0.2, threePointBonus:0, dunkBonus:0, defenseBonus:0.1 },
  { id:'usa-2010-world-championship', kind:'national', name:'10 FIBA 세계선수권 미국 대표팀', bonusLabel:'민첩 +0.2 · 3점슛 +0.2',
    playerIds:['PG-49','C-23','PG-01','SF-02','SF-29','SG-47','SF-39','SF-24','PF-28','PF-43','PG-18','PG-05'], speedBonus:0.2, threePointBonus:0.2, dunkBonus:0, defenseBonus:0 },
  { id:'usa-2012-london', kind:'national', name:'12 런던 올림픽 미국 대표팀', bonusLabel:'민첩 +0.2 · 덩크 +0.2',
    playerIds:['SF-16','SG-12','C-23','SF-02','PF-21','PG-12','SF-24','SF-01','PF-28','PG-03','PG-05','PG-26'], speedBonus:0.2, threePointBonus:0, dunkBonus:0.2, defenseBonus:0 },
  { id:'usa-2014-world-cup', kind:'national', name:'14 FIBA 월드컵 미국 대표팀', bonusLabel:'3점슛 +0.2 · 민첩 +0.1',
    playerIds:['C-40','PG-01','PF-02','SG-09','C-27','SF-29','PG-12','PG-07','C-60','PG-18','SG-08'], speedBonus:0.1, threePointBonus:0.2, dunkBonus:0, defenseBonus:0 },
  { id:'usa-2016-rio', kind:'national', name:'16 리우 올림픽 미국 대표팀', bonusLabel:'민첩 +0.2 · 수비 +0.1',
    playerIds:['SF-16','SF-46','SF-05','C-40','SG-09','SF-02','SG-07','PF-37','PG-07','C-82','PG-25','SG-08'], speedBonus:0.2, threePointBonus:0, dunkBonus:0, defenseBonus:0.1 },
  { id:'usa-2019-world-cup', kind:'national', name:'19 FIBA 월드컵 미국 대표팀', bonusLabel:'3점슛 +0.2 · 수비 +0.1',
    playerIds:['SF-46','SG-06','C-29','SF-32','SG-02','C-60','PG-50','SF-03','C-07','PG-45','PG-51'], speedBonus:0, threePointBonus:0.2, dunkBonus:0, defenseBonus:0.1 },
  { id:'usa-2020-tokyo', kind:'national', name:'20 도쿄 올림픽 미국 대표팀', bonusLabel:'민첩 +0.2 · 덩크 +0.1',
    playerIds:['C-03','SG-01','SF-02','SF-33','PF-37','PG-10','SF-99','SG-05','PG-06','C-54','SF-32','SF-03'], speedBonus:0.2, threePointBonus:0, dunkBonus:0.1, defenseBonus:0 },
  { id:'usa-2023-world-cup', kind:'national', name:'23 FIBA 월드컵 미국 대표팀', bonusLabel:'민첩 +0.2 · 3점슛 +0.2',
    playerIds:['SF-41','SF-06','PG-30','SG-04','PG-29','SG-55','SF-09','PF-09','SF-84','C-41','PF-33','SG-82'], speedBonus:0.2, threePointBonus:0.2, dunkBonus:0, defenseBonus:0 },
  { id:'usa-2024-paris-24-25', kind:'national', name:'24–25 미국 대표팀 · 파리 2024', bonusLabel:'민첩 +0.2 · 3점슛 +0.2 · 수비 +0.1',
    playerIds:['C-03','SG-01','PG-01','PF-02','SG-04','C-02','PG-29','PG-10','SF-04','SF-01','SF-03','SF-02'], speedBonus:0.2, threePointBonus:0.2, dunkBonus:0, defenseBonus:0.1 },
  { id:'argentina-2004-golden-generation', kind:'national', name:'04 아테네 올림픽 아르헨티나 황금세대', bonusLabel:'3점슛 +0.2 · 수비 +0.2',
    playerIds:['SG-16','SF-79','PF-73'], speedBonus:0, threePointBonus:0.2, dunkBonus:0, defenseBonus:0.2 },
  { id:'spain-2012-london', kind:'national', name:'12 런던 올림픽 스페인 대표팀', bonusLabel:'수비 +0.2 · 3점슛 +0.1',
    playerIds:['PF-19','C-22','PF-76','PG-74'], speedBonus:0, threePointBonus:0.1, dunkBonus:0, defenseBonus:0.2 },
  { id:'spain-2020-tokyo', kind:'national', name:'20 도쿄 올림픽 스페인 대표팀', bonusLabel:'3점슛 +0.2 · 민첩 +0.1',
    playerIds:['PF-19','C-22','PG-27'], speedBonus:0.1, threePointBonus:0.2, dunkBonus:0, defenseBonus:0 },
  { id:'france-2020-tokyo', kind:'national', name:'20 도쿄 올림픽 프랑스 대표팀', bonusLabel:'수비 +0.2 · 덩크 +0.1',
    playerIds:['SF-74','SG-74','C-04'], speedBonus:0, threePointBonus:0, dunkBonus:0.1, defenseBonus:0.2 },
  { id:'france-2024-paris', kind:'national', name:'24 파리 올림픽 프랑스 대표팀', bonusLabel:'수비 +0.3 · 덩크 +0.1',
    playerIds:['SF-74','SG-74','C-04','C-09'], speedBonus:0, threePointBonus:0, dunkBonus:0.1, defenseBonus:0.3 },
  { id:'canada-2023-world-cup', kind:'national', name:'23 FIBA 월드컵 캐나다 대표팀', bonusLabel:'민첩 +0.2 · 3점슛 +0.1',
    playerIds:['PG-09','PG-34','SF-83','SF-85','PF-50'], speedBonus:0.2, threePointBonus:0.1, dunkBonus:0, defenseBonus:0 },
  { id:'germany-2023-world-cup', kind:'national', name:'23 FIBA 월드컵 독일 대표팀', bonusLabel:'3점슛 +0.2 · 수비 +0.1',
    playerIds:['PG-37','SF-35','C-90'], speedBonus:0, threePointBonus:0.2, dunkBonus:0, defenseBonus:0.1 },
  { id:'australia-2019-world-cup', kind:'national', name:'19 FIBA 월드컵 호주 대표팀', bonusLabel:'민첩 +0.2 · 수비 +0.1',
    playerIds:['PG-75','C-39','C-87'], speedBonus:0.2, threePointBonus:0, dunkBonus:0, defenseBonus:0.1 }
];

export const ALL_SYNERGIES: readonly TeamSynergy[] = [...TEAM_SYNERGIES, ...FAMILY_SYNERGIES, ...NATIONAL_SYNERGIES];


const validIds = new Set([...PLAYERS, ...STARTER_PLAYERS].map((player) => player.id));
for (const synergy of ALL_SYNERGIES) {
  const minCount = synergy.kind === 'family' ? 2 : 3;
  if (synergy.playerIds.length < minCount || (synergy.kind === 'family' && synergy.playerIds.length > 3) || new Set(synergy.playerIds).size !== synergy.playerIds.length) {
    throw new Error('팀 시너지 선수 명단이 올바르지 않습니다: ' + synergy.id);
  }
  for (const id of synergy.playerIds) {
    if (!validIds.has(id)) throw new Error('팀 시너지 명단에 없는 도감 선수 ID: ' + synergy.id + ' / ' + id);
  }
}

export function getTeamSynergiesForPlayer(playerId: string): TeamSynergy[] {
  if (!validIds.has(playerId)) return [];
  return ALL_SYNERGIES.filter((synergy) => synergy.playerIds.includes(playerId));
}

export function getEligibleTeamSynergies(players: readonly PlayerProfile[]): TeamSynergy[] {
  if (players.length !== 3 || new Set(players.map((player) => player.id)).size !== 3) return [];
  const selectedIds = new Set(players.map((player) => player.id));
  return ALL_SYNERGIES.filter((synergy) => synergy.kind === 'family'
    ? synergy.playerIds.every((id) => selectedIds.has(id))
    : players.every((player) => synergy.playerIds.includes(player.id))
  );
}

export function getTeamSynergyProgress(players: readonly PlayerProfile[]): TeamSynergyProgress[] {
  const selectedIds = new Set(players.map((player) => player.id));
  return ALL_SYNERGIES.map((synergy) => {
    const matchedCount = synergy.playerIds.filter((id) => selectedIds.has(id)).length;
    const requiredCount = synergy.kind === 'family' ? synergy.playerIds.length : 3;
    const eligible = players.length === 3 && new Set(players.map((player) => player.id)).size === 3 &&
      (synergy.kind === 'family'
        ? synergy.playerIds.every((id) => selectedIds.has(id))
        : players.every((player) => synergy.playerIds.includes(player.id)));
    return {
      id: synergy.id,
      name: synergy.name,
      bonusLabel: synergy.bonusLabel,
      matchedCount,
      requiredCount,
      kind: synergy.kind,
      eligible
    };
  });
}

/** One eligible set activates automatically; overlapping sets require an explicit choice. */
export function getActiveTeamSynergy(players: readonly PlayerProfile[], preferredId?: string | null): TeamSynergy | null {
  const eligible = getEligibleTeamSynergies(players);
  if (preferredId) return eligible.find((synergy) => synergy.id === preferredId) ?? null;
  return eligible.length === 1 ? eligible[0] : null;
}

/** Stackable custom synergies activate together; historical season choices remain exclusive. */
export function getActiveTeamSynergies(players: readonly PlayerProfile[], preferredId?: string | null): TeamSynergy[] {
  const eligible = getEligibleTeamSynergies(players);
  const stackable = eligible.filter((synergy) => synergy.stackable);
  const selectable = eligible.filter((synergy) => !synergy.stackable);
  const selected = preferredId
    ? selectable.find((synergy) => synergy.id === preferredId)
    : selectable.length === 1 ? selectable[0] : null;
  return [...stackable, ...(selected ? [selected] : [])];
}

/** Only multiple competing non-stackable synergies require a manual choice. */
export function requiresTeamSynergyChoice(players: readonly PlayerProfile[], preferredId?: string | null): boolean {
  const selectable = getEligibleTeamSynergies(players).filter((synergy) => !synergy.stackable);
  return selectable.length > 1 && !selectable.some((synergy) => synergy.id === preferredId);
}

/** Add all active synergy bonuses to temporary match profiles, capped at 10. */
export function applyTeamSynergies(players: readonly PlayerProfile[], synergies: readonly TeamSynergy[]): PlayerProfile[] {
  const total = synergies.reduce((sum, synergy) => ({
    speed: sum.speed + synergy.speedBonus,
    threePoint: sum.threePoint + synergy.threePointBonus,
    twoPoint: sum.twoPoint + (synergy.twoPointBonus ?? 0),
    dunk: sum.dunk + synergy.dunkBonus,
    defense: sum.defense + synergy.defenseBonus
  }), { speed: 0, threePoint: 0, twoPoint: 0, dunk: 0, defense: 0 });
  const add = (value: number, bonus: number): number => Number(Math.min(10, value + bonus).toFixed(1));
  return players.map((player) => ({ ...player, stats: {
    ...player.stats,
    speed: add(player.stats.speed, total.speed),
    threePoint: add(player.stats.threePoint, total.threePoint),
    twoPoint: add(player.stats.twoPoint, total.twoPoint),
    dunk: add(player.stats.dunk, total.dunk),
    defense: add(player.stats.defense, total.defense)
  }}));
}

/** Bonuses are applied to temporary match profiles only; collection stats stay untouched. */
export function applyTeamSynergy(players: readonly PlayerProfile[], synergy: TeamSynergy | null): PlayerProfile[] {
  return applyTeamSynergies(players, synergy ? [synergy] : []);
}
