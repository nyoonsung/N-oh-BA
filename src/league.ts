import { PLAYERS, type PlayerProfile, type PlayerUniform, type Position, type UniformPattern } from './players';

export type Conference = 'Eastern' | 'Western';
export type LeagueStage = 'regular' | 'playIn' | 'playoffs' | 'eliminated' | 'champion';
export type PlayoffRound = 'firstRound' | 'semifinals' | 'conferenceFinals' | 'nbaFinals';

export interface FranchisePlayer { name: string; position: Position; number: number; source?: string }
export interface NBATeam {
  id: string; name: string; conference: Conference; division: string; strength: number;
  colors: [string, string]; roster: [FranchisePlayer, FranchisePlayer, FranchisePlayer];
}
export interface LeagueStanding { teamId: string; wins: number; losses: number; pointsFor: number; pointsAgainst: number }
export interface LeagueFixture { opponentId: string; played: boolean; won?: boolean; score?: [number, number] }
export interface PlayoffSeries {
  teamAId: string; teamBId: string; winsA: number; winsB: number; bestOf: 3 | 5; winnerId?: string;
}
export interface PlayInGame { teamAId: string; teamBId: string; winnerId?: string }
export interface LeaguePlayIn { sevenEight: PlayInGame; nineTen: PlayInGame; eightSeed: PlayInGame | null }
export interface LeagueSeason {
  number: number; teamId: string; conference: Conference; stage: LeagueStage;
  fixtures: LeagueFixture[]; standings: LeagueStanding[]; playoffRound: PlayoffRound | null;
  series: PlayoffSeries[]; playIn: LeaguePlayIn | null; otherConferenceChampionId?: string;
  lastResult?: { opponentId: string; won: boolean; score: [number, number] };
}
export interface LeagueCareer {
  version: 1; favoriteTeamId: string | null; championships: number; aiLevel: number;
  seasonsPlayed: number; season: LeagueSeason | null;
}

export const AI_LEVELS = [
  { name: '초급 1', skill: 0.08 }, { name: '초급 2', skill: 0.14 }, { name: '초급 3', skill: 0.22 },
  { name: '중급 1', skill: 0.32 }, { name: '중급 2', skill: 0.42 }, { name: '중급 3', skill: 0.54 },
  { name: '고급 1', skill: 0.66 }, { name: '고급 2', skill: 0.78 }, { name: '고급 3', skill: 0.90 },
  { name: '마스터', skill: 1.00 }
] as const;

const player = (name: string, position: Position, number: number, source?: string): FranchisePlayer =>
  ({ name, position, number, ...(source ? { source } : {}) });

/** 2026-27 clubs, divisions and current players; player affiliations follow NBA.com opening-night / team rosters. */
export const NBA_TEAMS: NBATeam[] = [
  { id:'ATL',name:'Atlanta Hawks',conference:'Eastern',division:'Southeast',strength:85,colors:['#E03A3E','#C1D32F'],roster:[player('Jalen Johnson','SF',1,'G. Antetokounmpo'),player('Luguentz Dort','SG',0,'J. Holiday'),player('Dyson Daniels','PG',5,'R. Rondo')] },
  { id:'BOS',name:'Boston Celtics',conference:'Eastern',division:'Atlantic',strength:89,colors:['#007A33','#BA9653'],roster:[player('Jayson Tatum','SF',0,'J. Tatum'),player('Derrick White','PG',9,'J. Holiday'),player('Paul George','SF',13,'P. George')] },
  { id:'BKN',name:'Brooklyn Nets',conference:'Eastern',division:'Atlantic',strength:78,colors:['#111111','#FFFFFF'],roster:[player('Mikel Brown Jr.','PG',0,'D. Fox'),player('Keon Ellis','SG',1,'J. Holiday'),player('Danny Wolf','PF',2,'C. Holmgren')] },
  { id:'NYK',name:'New York Knicks',conference:'Eastern',division:'Atlantic',strength:91,colors:['#006BB6','#F58426'],roster:[player('Jalen Brunson','PG',11,'L. Doncic'),player('OG Anunoby','SF',8,'K. Leonard'),player('Josh Hart','SF',3,'J. Brown')] },
  { id:'PHI',name:'Philadelphia 76ers',conference:'Eastern',division:'Atlantic',strength:92,colors:['#006BB6','#ED174C'],roster:[player('Joel Embiid','C',21,'J. Embiid'),player('VJ Edgecombe','SG',77,'D. Mitchell'),player('LeBron James','SF',23,'L. James')] },
  { id:'TOR',name:'Toronto Raptors',conference:'Eastern',division:'Atlantic',strength:86,colors:['#CE1141','#000000'],roster:[player('Kawhi Leonard','SF',2,'K. Leonard'),player('Scottie Barnes','SF',4,'J. Tatum'),player('Immanuel Quickley','PG',5,'S. Curry')] },

  { id:'CHI',name:'Chicago Bulls',conference:'Eastern',division:'Central',strength:82,colors:['#CE1141','#000000'],roster:[player('Josh Giddey','PG',3,'L. Doncic'),player('Matas Buzelis','SF',14,'B. Ingram'),player('Nic Claxton','C',9,'R. Gobert')] },
  { id:'CLE',name:'Cleveland Cavaliers',conference:'Eastern',division:'Central',strength:89,colors:['#860038','#FDBB30'],roster:[player('Donovan Mitchell','SG',45,'D. Mitchell'),player('James Harden','PG',1,'J. Harden'),player('Evan Mobley','PF',4,'A. Davis')] },
  { id:'DET',name:'Detroit Pistons',conference:'Eastern',division:'Central',strength:88,colors:['#C8102E','#1D42BA'],roster:[player('Cade Cunningham','PG',2,'L. Doncic'),player('Ausar Thompson','SF',9,'S. Pippen'),player('Jalen Duren','C',0,'S. O\'Neal')] },
  { id:'IND',name:'Indiana Pacers',conference:'Eastern',division:'Central',strength:84,colors:['#002D62','#FDBB30'],roster:[player('Tyrese Haliburton','PG',0,'S. Curry'),player('Andrew Nembhard','SG',2,'J. Holiday'),player('Pascal Siakam','PF',43,'G. Antetokounmpo')] },
  { id:'MIL',name:'Milwaukee Bucks',conference:'Eastern',division:'Central',strength:86,colors:['#00471B','#EEE1C6'],roster:[player('Tyler Herro','SG',11,'D. Booker'),player('Myles Turner','C',3,'M. Turner'),player('Kel’el Ware','C',9,'C. Holmgren')] },

  { id:'CHA',name:'Charlotte Hornets',conference:'Eastern',division:'Southeast',strength:82,colors:['#1D1160','#00788C'],roster:[player('Coby White','PG',3,'D. Fox'),player('Brandon Miller','SF',24,'J. Tatum'),player('Naz Reid','C',0,'J. Allen')] },
  { id:'MIA',name:'Miami Heat',conference:'Eastern',division:'Southeast',strength:90,colors:['#98002E','#F9A01B'],roster:[player('Giannis Antetokounmpo','PF',34,'G. Antetokounmpo'),player('Bam Adebayo','C',13,'J. Embiid'),player('Klay Thompson','SG',31,'K. Thompson')] },
  { id:'ORL',name:'Orlando Magic',conference:'Eastern',division:'Southeast',strength:89,colors:['#0077C0','#C4CED4'],roster:[player('Paolo Banchero','PF',5,'Z. Williamson'),player('Franz Wagner','SF',22,'K. Durant'),player('Desmond Bane','SG',3,'D. Booker')] },
  { id:'WAS',name:'Washington Wizards',conference:'Eastern',division:'Southeast',strength:85,colors:['#002B5C','#E31837'],roster:[player('Trae Young','PG',3,'T. Young'),player('Anthony Davis','PF',3,'A. Davis'),player('Alex Sarr','C',20,'J. Allen')] },

  { id:'DEN',name:'Denver Nuggets',conference:'Western',division:'Northwest',strength:90,colors:['#0E2240','#FEC524'],roster:[player('Nikola Jokic','C',15,'N. Jokic'),player('Christian Braun','SG',0,'J. Brown'),player('DeMar DeRozan','SF',10,'D. DeRozan')] },
  { id:'MIN',name:'Minnesota Timberwolves',conference:'Western',division:'Northwest',strength:91,colors:['#0C2340','#78BE20'],roster:[player('LaMelo Ball','PG',1,'L. Doncic'),player('Anthony Edwards','SG',5,'A. Edwards'),player('Rudy Gobert','C',27,'R. Gobert')] },
  { id:'OKC',name:'Oklahoma City Thunder',conference:'Western',division:'Northwest',strength:95,colors:['#007AC1','#EF3B24'],roster:[player('Shai Gilgeous-Alexander','PG',2,'S. Gilgeous-Alexander'),player('Jalen Williams','SF',8,'J. Tatum'),player('Chet Holmgren','C',7,'C. Holmgren')] },
  { id:'POR',name:'Portland Trail Blazers',conference:'Western',division:'Northwest',strength:87,colors:['#E03A3E','#000000'],roster:[player('Damian Lillard','PG',0,'D. Lillard'),player('Ja Morant','PG',1,'J. Morant'),player('Jrue Holiday','SG',5,'J. Holiday')] },
  { id:'UTA',name:'Utah Jazz',conference:'Western',division:'Northwest',strength:86,colors:['#002B5C','#F9A01B'],roster:[player('Keyonte George','PG',3,'D. Fox'),player('Josh Green','SG',5,'C. McCollum'),player('Kyle Filipowski','C',2,'C. Holmgren')] },

  { id:'GSW',name:'Golden State Warriors',conference:'Western',division:'Pacific',strength:90,colors:['#1D428A','#FFC72C'],roster:[player('Stephen Curry','PG',30,'S. Curry'),player('Jimmy Butler III','SF',10,'J. Butler'),player('Draymond Green','PF',23,'D. Rodman')] },
  { id:'LAC',name:'LA Clippers',conference:'Western',division:'Pacific',strength:87,colors:['#C8102E','#1D428A'],roster:[player('Bradley Beal','SG',3,'B. Beal'),player('Brandon Ingram','SF',7,'B. Ingram'),player('Darius Garland','PG',10,'T. Young')] },
  { id:'LAL',name:'Los Angeles Lakers',conference:'Western',division:'Pacific',strength:92,colors:['#552583','#FDB927'],roster:[player('Luka Dončić','PG',77,'L. Doncic'),player('Austin Reaves','SG',15,'C. McCollum'),player('Walker Kessler','C',14,'R. Gobert')] },
  { id:'PHX',name:'Phoenix Suns',conference:'Western',division:'Pacific',strength:87,colors:['#1D1160','#E56020'],roster:[player('Devin Booker','SG',15,'D. Booker'),player('Dillon Brooks','SF',3,'J. Brown'),player('Jalen Green','SG',4,'D. Mitchell')] },
  { id:'SAC',name:'Sacramento Kings',conference:'Western',division:'Pacific',strength:85,colors:['#5A2D81','#63727A'],roster:[player('Malik Monk','PG',0,'D. Fox'),player('Zach LaVine','SG',8,'Z. LaVine'),player('Domantas Sabonis','C',11,'D. Sabonis')] },

  { id:'DAL',name:'Dallas Mavericks',conference:'Western',division:'Southwest',strength:87,colors:['#00538C','#B8C4CA'],roster:[player('Kyrie Irving','PG',11,'K. Irving'),player('Dereck Lively II','C',2,'C. Holmgren'),player('Naji Marshall','SF',3,'P. George')] },
  { id:'HOU',name:'Houston Rockets',conference:'Western',division:'Southwest',strength:91,colors:['#CE1141','#FEC524'],roster:[player('Amen Thompson','PG',1,'D. Fox'),player('Kevin Durant','SF',7,'K. Durant'),player('Fred VanVleet','PG',5,'S. Curry')] },
  { id:'MEM',name:'Memphis Grizzlies',conference:'Western',division:'Southwest',strength:85,colors:['#5D76A9','#12173F'],roster:[player('Scotty Pippen Jr.','PG',1,'R. Rondo'),player('Jerami Grant','SF',3,'P. George'),player('Zach Edey','C',14,'S. O\'Neal')] },
  { id:'NOP',name:'New Orleans Pelicans',conference:'Western',division:'Southwest',strength:84,colors:['#0C2340','#C8102E'],roster:[player('Zion Williamson','PF',1,'Z. Williamson'),player('Jordan Poole','SG',3,'J. Harden'),player('Dejounte Murray','PG',5,'D. Rose')] },
  { id:'SAS',name:'San Antonio Spurs',conference:'Western',division:'Southwest',strength:93,colors:['#C4CED4','#000000'],roster:[player('De’Aaron Fox','PG',4,'D. Fox'),player('Victor Wembanyama','C',1,'V. Wembanyama'),player('Dylan Harper','SG',2,'D. Mitchell')] }
];

const invalidTeam = NBA_TEAMS.find((team) =>
  team.roster.length !== 3 ||
  team.roster.some((entry) => !entry.name.trim() || !Number.isInteger(entry.number) || entry.number < 0 || entry.number > 99)
);
if (
  NBA_TEAMS.length !== 30 ||
  getConferenceCount('Eastern') !== 15 ||
  getConferenceCount('Western') !== 15 ||
  new Set(NBA_TEAMS.map((team) => team.id)).size !== 30 ||
  invalidTeam
) {
  throw new Error('NBA franchise roster integrity check failed: expected 30 unique teams, 15 per conference, and three valid players per club.');
}
function getConferenceCount(conference: Conference): number {
  return NBA_TEAMS.filter((team) => team.conference === conference).length;
}

export function getTeam(teamId: string | null | undefined): NBATeam | undefined {
  return NBA_TEAMS.find((team) => team.id === teamId);
}
export function getConferenceTeams(conference: Conference): NBATeam[] {
  return NBA_TEAMS.filter((team) => team.conference === conference);
}
const UNIFORM_PATTERNS: Record<string, UniformPattern> = {
  ATL: 'side-panel', BOS: 'classic', BKN: 'minimal', NYK: 'side-panel', PHI: 'double-stripe',
  TOR: 'chevron', CHI: 'diagonal', CLE: 'double-stripe', DET: 'vertical-stripe',
  IND: 'pinstripe', MIL: 'side-panel', CHA: 'gradient-band', MIA: 'gradient-band', ORL: 'pinstripe',
  WAS: 'diagonal', DEN: 'side-panel', MIN: 'chevron', OKC: 'diagonal', POR: 'diagonal',
  UTA: 'gradient-band', GSW: 'side-panel', LAC: 'double-stripe', LAL: 'side-panel',
  PHX: 'double-stripe', SAC: 'vertical-stripe', DAL: 'diagonal',
  HOU: 'pinstripe', MEM: 'side-panel', NOP: 'chevron', SAS: 'pinstripe'
};

function colorLuminance(hex: string): number {
  const value = hex.replace('#', '');
  if (!/^[a-f0-9]{6}$/i.test(value)) return 0.5;
  const channels = [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16) / 255);
  const linear = channels.map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

function darkenUniformColor(hex: string): string {
  const value = hex.replace('#', '');
  if (!/^[a-f0-9]{6}$/i.test(value)) return '#18202a';
  const channels = [0, 2, 4].map((index) => Math.max(0, Math.round(parseInt(value.slice(index, index + 2), 16) * 0.42)));
  return '#' + channels.map((channel) => channel.toString(16).padStart(2, '0')).join('');
}

function makeTeamUniform(team: NBATeam, edition: 'association' | 'icon'): PlayerUniform {
  const [primary, secondary] = team.colors;
  const association = edition === 'association';
  const base = association ? '#F4F2EA' : primary;
  const numberCandidates = [secondary, '#FFFFFF', '#10141C'];
  const number = association
    ? primary
    : numberCandidates.sort((a, b) => Math.abs(colorLuminance(b) - colorLuminance(base)) - Math.abs(colorLuminance(a) - colorLuminance(base)))[0];
  return {
    id: team.id + '-' + edition,
    edition,
    base,
    shorts: base,
    trim: association ? primary : secondary,
    secondary,
    patternColor: association ? primary : (Math.abs(colorLuminance(secondary) - colorLuminance(primary)) > 0.35 ? secondary : '#F4F2EA'),
    dark: association ? '#B9B7B0' : darkenUniformColor(primary),
    number,
    mark: team.id,
    pattern: UNIFORM_PATTERNS[team.id] ?? 'classic'
  };
}

/** Returns a club kit without replacing the user's selected player profiles. */
export function getTeamUniform(teamId: string, edition: 'association' | 'icon' = 'icon'): PlayerUniform | null {
  const team = getTeam(teamId);
  return team ? makeTeamUniform(team, edition) : null;
}

export function getTeamRoster(teamId: string, edition: 'association' | 'icon' = 'icon'): PlayerProfile[] {
  const team = getTeam(teamId);
  if (!team) return [];
  const uniform = makeTeamUniform(team, edition);
  return team.roster.map((entry, index) => {
    const base = (entry.source ? PLAYERS.find((candidate) => candidate.name === entry.source) : undefined)
      ?? PLAYERS.find((candidate) => candidate.position === entry.position)
      ?? PLAYERS[index];
    return {
      ...base,
      id: 'nba-' + team.id + '-' + index,
      uniform,
      name: entry.name,
      position: entry.position,
      number: entry.number,
      appearance: { ...base.appearance, accessories: { ...base.appearance.accessories } },
      stats: { ...base.stats }
    };
  });
}

export function createLeagueCareer(): LeagueCareer {
  return { version: 1, favoriteTeamId: null, championships: 0, aiLevel: 1, seasonsPlayed: 0, season: null };
}
const clampLevel = (level: number): number => Math.max(1, Math.min(10, Math.floor(Number.isFinite(level) ? level : 1)));
export function normalizeLeagueCareer(raw: unknown): LeagueCareer {
  if (!raw || typeof raw !== 'object') return createLeagueCareer();
  const value = raw as Partial<LeagueCareer>;
  const teamId = getTeam(value.favoriteTeamId)?.id ?? null;
  let championships = Math.max(0, Math.floor(Number(value.championships) || 0));
  let aiLevel = clampLevel(value.aiLevel ?? championships + 1);
  const season = value.season && typeof value.season === 'object' ? value.season as LeagueSeason : null;
  if (season && (!getTeam(season.teamId) || !Array.isArray(season.fixtures) || !Array.isArray(season.standings))) {
    return { version: 1, favoriteTeamId: teamId, championships, aiLevel, seasonsPlayed: 0, season: null };
  }

  let normalizedSeason: LeagueSeason | null = null;
  if (season) {
    const series = Array.isArray(season.series)
      ? season.series.map((item) => {
        if (season.playoffRound !== 'nbaFinals') return { ...item };
        // Upgrade a saved legacy five-game Finals series to the new best-of-three rule.
        const wonA = item.winsA >= 2 && item.winsB < 2;
        const wonB = item.winsB >= 2 && item.winsA < 2;
        return {
          ...item,
          bestOf: 3 as const,
          winnerId: item.winnerId ?? (wonA ? item.teamAId : wonB ? item.teamBId : undefined)
        };
      })
      : [];
    normalizedSeason = { ...season, teamId: getTeam(season.teamId)!.id, series };

    // A legacy Finals save that already reached two wins is complete under the
    // new format. Resolve it once so the player is never left on a dead series.
    if (season.stage === 'playoffs' && season.playoffRound === 'nbaFinals') {
      const playerSeries = series.find((item) => item.teamAId === season.teamId || item.teamBId === season.teamId);
      if (playerSeries?.winnerId) {
        const playerWon = playerSeries.winnerId === season.teamId;
        normalizedSeason = {
          ...normalizedSeason,
          stage: playerWon ? 'champion' : 'eliminated',
          playoffRound: null
        };
        if (playerWon) {
          championships += 1;
          aiLevel = clampLevel(aiLevel + 1);
        }
      }
    }
  }

  return {
    version: 1, favoriteTeamId: teamId, championships, aiLevel,
    seasonsPlayed: Math.max(0, Math.floor(Number(value.seasonsPlayed) || 0)),
    season: normalizedSeason
  };
}
function shuffled<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function teamPower(teamId: string, aiLevel = 1): number {
  return (getTeam(teamId)?.strength ?? 80) + (aiLevel - 1) * 0.65;
}
function simulateScore(teamAId: string, teamBId: string, aiLevel = 1): [number, number] {
  const powerA = teamPower(teamAId, aiLevel);
  const powerB = teamPower(teamBId, aiLevel);
  const chanceA = 1 / (1 + Math.exp(-(powerA - powerB) / 8));
  const winA = Math.random() < chanceA;
  const base = 22 + Math.floor(Math.random() * 17);
  const margin = 2 + Math.floor(Math.random() * 12);
  return winA ? [base + margin, base] : [base, base + margin];
}
function simulateSeries(teamAId: string, teamBId: string, bestOf: 3 | 5, aiLevel: number): PlayoffSeries {
  const series: PlayoffSeries = { teamAId, teamBId, winsA: 0, winsB: 0, bestOf };
  const target = Math.ceil(bestOf / 2);
  while (series.winsA < target && series.winsB < target) {
    const score = simulateScore(teamAId, teamBId, aiLevel);
    if (score[0] > score[1]) series.winsA += 1;
    else series.winsB += 1;
  }
  series.winnerId = series.winsA > series.winsB ? teamAId : teamBId;
  return series;
}
function rankStandings(standings: LeagueStanding[]): LeagueStanding[] {
  return [...standings].sort((a, b) => {
    const gamesA = a.wins + a.losses;
    const gamesB = b.wins + b.losses;
    const percentageA = gamesA > 0 ? a.wins / gamesA : 0;
    const percentageB = gamesB > 0 ? b.wins / gamesB : 0;
    return percentageB - percentageA ||
      (b.pointsFor - b.pointsAgainst) - (a.pointsFor - a.pointsAgainst) ||
      b.pointsFor - a.pointsFor;
  });
}
function makeStandings(teams: NBATeam[]): LeagueStanding[] {
  return teams.map((team) => ({ teamId: team.id, wins: 0, losses: 0, pointsFor: 0, pointsAgainst: 0 }));
}
function simulateConference(teams: NBATeam[], aiLevel: number): LeagueStanding[] {
  const table = makeStandings(teams);
  for (let i = 0; i < teams.length; i += 1) {
    for (let j = i + 1; j < teams.length; j += 1) {
      const score = simulateScore(teams[i].id, teams[j].id, aiLevel);
      const a = table.find((row) => row.teamId === teams[i].id)!;
      const b = table.find((row) => row.teamId === teams[j].id)!;
      a.pointsFor += score[0]; a.pointsAgainst += score[1];
      b.pointsFor += score[1]; b.pointsAgainst += score[0];
      if (score[0] > score[1]) { a.wins += 1; b.losses += 1; }
      else { b.wins += 1; a.losses += 1; }
    }
  }
  return table;
}
function simulateOneGame(teamAId: string, teamBId: string, aiLevel: number): string {
  const score = simulateScore(teamAId, teamBId, aiLevel);
  return score[0] > score[1] ? teamAId : teamBId;
}
function simulateConferenceChampion(conference: Conference, aiLevel: number): string {
  const teams = getConferenceTeams(conference);
  const standings = rankStandings(simulateConference(teams, aiLevel));
  const seeds = standings.map((row) => row.teamId);
  const winner78 = simulateOneGame(seeds[6], seeds[7], aiLevel);
  const winner910 = simulateOneGame(seeds[8], seeds[9], aiLevel);
  const loser78 = winner78 === seeds[6] ? seeds[7] : seeds[6];
  const winner8 = simulateOneGame(loser78, winner910, aiLevel);
  const qualifiers = [...seeds.slice(0, 6), winner78, winner8];
  const pairs: [string, string][] = [[qualifiers[0],qualifiers[7]],[qualifiers[3],qualifiers[4]],[qualifiers[2],qualifiers[5]],[qualifiers[1],qualifiers[6]]];
  let winners = pairs.map(([a,b]) => simulateSeries(a,b,3,aiLevel).winnerId!);
  winners = [[winners[0],winners[1]],[winners[2],winners[3]]].map(([a,b]) => simulateSeries(a,b,3,aiLevel).winnerId!);
  return simulateSeries(winners[0],winners[1],3,aiLevel).winnerId!;
}
function buildSeries(teamIds: string[], round: PlayoffRound, playerTeamId: string, aiLevel: number): PlayoffSeries[] {
  const bestOf: 3 | 5 = 3;
  const pairs: [string, string][] = round === 'firstRound'
    ? [[teamIds[0],teamIds[7]],[teamIds[3],teamIds[4]],[teamIds[2],teamIds[5]],[teamIds[1],teamIds[6]]]
    : round === 'semifinals'
      ? [[teamIds[0],teamIds[1]],[teamIds[2],teamIds[3]]]
      : [[teamIds[0],teamIds[1]]];
  return pairs.map(([teamAId,teamBId]) => {
    if (teamAId === playerTeamId || teamBId === playerTeamId) return { teamAId,teamBId,winsA:0,winsB:0,bestOf };
    return simulateSeries(teamAId,teamBId,bestOf,aiLevel);
  });
}
function createPlayIn(seeds: string[]): LeaguePlayIn {
  return {
    sevenEight: { teamAId: seeds[6], teamBId: seeds[7] },
    nineTen: { teamAId: seeds[8], teamBId: seeds[9] },
    eightSeed: null
  };
}
function completePlayoffs(season: LeagueSeason, career: LeagueCareer): void {
  const playIn = season.playIn;
  if (!playIn?.sevenEight.winnerId || !playIn.nineTen.winnerId) return;
  const loser78 = playIn.sevenEight.winnerId === playIn.sevenEight.teamAId
    ? playIn.sevenEight.teamBId : playIn.sevenEight.teamAId;
  if (!playIn.eightSeed) playIn.eightSeed = { teamAId: loser78, teamBId: playIn.nineTen.winnerId };
  if (!playIn.eightSeed.winnerId) return;
  const ranked = rankStandings(season.standings).map((row) => row.teamId);
  const qualifiers = [...ranked.slice(0,6), playIn.sevenEight.winnerId, playIn.eightSeed.winnerId];
  if (!qualifiers.includes(season.teamId)) {
    season.stage = 'eliminated'; season.playoffRound = null; season.series = [];
    return;
  }
  season.stage = 'playoffs';
  season.playoffRound = 'firstRound';
  season.series = buildSeries(qualifiers,'firstRound',season.teamId,career.aiLevel);
  const other: Conference = season.conference === 'Eastern' ? 'Western' : 'Eastern';
  season.otherConferenceChampionId = simulateConferenceChampion(other, career.aiLevel);
}
function resolvePlayIn(career: LeagueCareer, season: LeagueSeason): void {
  const playIn = season.playIn;
  if (!playIn || season.stage !== 'playIn') return;
  const userId = season.teamId;
  if (!playIn.sevenEight.winnerId) {
    const game = playIn.sevenEight;
    if (game.teamAId !== userId && game.teamBId !== userId) game.winnerId = simulateOneGame(game.teamAId,game.teamBId,career.aiLevel);
    else return;
  }
  if (!playIn.nineTen.winnerId) {
    const game = playIn.nineTen;
    if (game.teamAId !== userId && game.teamBId !== userId) game.winnerId = simulateOneGame(game.teamAId,game.teamBId,career.aiLevel);
    else return;
  }
  const loser78 = playIn.sevenEight.winnerId === playIn.sevenEight.teamAId
    ? playIn.sevenEight.teamBId : playIn.sevenEight.teamAId;
  if (!playIn.eightSeed) playIn.eightSeed = { teamAId: loser78, teamBId: playIn.nineTen.winnerId! };
  const game = playIn.eightSeed;
  if (!game.winnerId) {
    if (game.teamAId !== userId && game.teamBId !== userId) game.winnerId = simulateOneGame(game.teamAId,game.teamBId,career.aiLevel);
    else return;
  }
  completePlayoffs(season,career);
}
function openPostseason(career: LeagueCareer, season: LeagueSeason): void {
  const ranked = rankStandings(season.standings).map((row) => row.teamId);
  const seed = ranked.indexOf(season.teamId) + 1;
  if (seed > 10) {
    season.stage = 'eliminated'; season.playoffRound = null; season.series = []; season.playIn = null;
    return;
  }
  season.stage = 'playIn';
  season.playoffRound = null;
  season.playIn = createPlayIn(ranked);
  resolvePlayIn(career,season);
}
function advancePlayerPlayoffs(career: LeagueCareer, season: LeagueSeason): void {
  const current = season.series.find((series) => series.teamAId === season.teamId || series.teamBId === season.teamId);
  if (!current?.winnerId) return;
  if (current.winnerId !== season.teamId) {
    season.stage = 'eliminated'; season.playoffRound = null; return;
  }
  const winners = season.series.map((series) => series.winnerId).filter((id): id is string => !!id);
  if (season.playoffRound === 'firstRound') {
    season.playoffRound = 'semifinals';
    season.series = buildSeries(winners,'semifinals',season.teamId,career.aiLevel);
  } else if (season.playoffRound === 'semifinals') {
    season.playoffRound = 'conferenceFinals';
    season.series = buildSeries(winners,'conferenceFinals',season.teamId,career.aiLevel);
  } else if (season.playoffRound === 'conferenceFinals') {
    if (!season.otherConferenceChampionId) { season.stage='eliminated'; season.playoffRound=null; return; }
    season.playoffRound = 'nbaFinals';
    season.series = [{ teamAId:season.teamId,teamBId:season.otherConferenceChampionId,winsA:0,winsB:0,bestOf:3 }];
  } else if (season.playoffRound === 'nbaFinals') {
    season.stage = 'champion'; season.playoffRound = null;
    career.championships += 1;
    career.aiLevel = clampLevel(career.aiLevel + 1);
  }
}

export function startLeagueSeason(careerRaw: LeagueCareer, teamId: string): LeagueCareer {
  const team = getTeam(teamId);
  if (!team) throw new Error('선택한 NBA 구단을 찾을 수 없습니다.');
  const career = normalizeLeagueCareer(careerRaw);
  career.favoriteTeamId = team.id;
  career.seasonsPlayed += 1;
  const opponents = shuffled(getConferenceTeams(team.conference).filter((candidate) => candidate.id !== team.id));
  const standings = makeStandings(getConferenceTeams(team.conference));
  // AI teams play each other once before the user's 14 head-to-head fixtures are played.
  for (let i=0;i<opponents.length;i+=1) for (let j=i+1;j<opponents.length;j+=1) {
    const score=simulateScore(opponents[i].id,opponents[j].id,career.aiLevel);
    const a=standings.find((row)=>row.teamId===opponents[i].id)!;
    const b=standings.find((row)=>row.teamId===opponents[j].id)!;
    a.pointsFor+=score[0]; a.pointsAgainst+=score[1]; b.pointsFor+=score[1]; b.pointsAgainst+=score[0];
    if(score[0]>score[1]){a.wins+=1;b.losses+=1;}else{b.wins+=1;a.losses+=1;}
  }
  career.season = {
    number:career.seasonsPlayed,teamId:team.id,conference:team.conference,stage:'regular',
    fixtures:opponents.map((opponent)=>({opponentId:opponent.id,played:false})),
    standings,playoffRound:null,series:[],playIn:null
  };
  return career;
}
export function startNextLeagueSeason(careerRaw: LeagueCareer): LeagueCareer {
  const career=normalizeLeagueCareer(careerRaw);
  return career.favoriteTeamId ? startLeagueSeason(career,career.favoriteTeamId) : career;
}
export function getLeagueOpponent(career: LeagueCareer): NBATeam | null {
  const season=career.season;
  if(!season || season.stage==='eliminated' || season.stage==='champion') return null;
  if(season.stage==='regular'){
    const fixture=season.fixtures.find((item)=>!item.played);
    return fixture ? getTeam(fixture.opponentId) ?? null : null;
  }
  if(season.stage==='playIn' && season.playIn){
    const pending=[season.playIn.sevenEight,season.playIn.nineTen,season.playIn.eightSeed].find((game)=>game && !game.winnerId && (game.teamAId===season.teamId || game.teamBId===season.teamId));
    if(pending) return getTeam(pending.teamAId===season.teamId?pending.teamBId:pending.teamAId) ?? null;
  }
  if(season.stage==='playoffs'){
    const series=season.series.find((item)=>(item.teamAId===season.teamId || item.teamBId===season.teamId)&&!item.winnerId);
    if(series) return getTeam(series.teamAId===season.teamId?series.teamBId:series.teamAId) ?? null;
  }
  return null;
}
export function getCurrentLeagueRound(career: LeagueCareer): string {
  const season=career.season;
  if(!season) return '';
  if(season.stage==='regular') return '정규시즌';
  if(season.stage==='playIn' && season.playIn){
    const pending = [season.playIn.sevenEight, season.playIn.nineTen, season.playIn.eightSeed]
      .find((game) => game && !game.winnerId && (game.teamAId === season.teamId || game.teamBId === season.teamId));
    if (pending === season.playIn.sevenEight) return '플레이인 · 7-8위전';
    if (pending === season.playIn.nineTen) return '플레이인 · 9-10위전';
    return '플레이인 · 8번 시드 결정전';
  }
  if(season.stage==='playoffs') {
    return season.playoffRound==='firstRound'?'플레이오프 1라운드'
      :season.playoffRound==='semifinals'?'콘퍼런스 준결승'
      :season.playoffRound==='conferenceFinals'?'콘퍼런스 결승':'NBA 파이널';
  }
  return season.stage==='champion'?'시즌 우승':'시즌 종료';
}
export function applyLeagueResult(
  careerRaw: LeagueCareer, score: [number,number]
): {career:LeagueCareer;recorded:boolean;message:string;champion:boolean} {
  const career=normalizeLeagueCareer(careerRaw);
  const championshipsBefore = career.championships;
  const aiLevelBefore = career.aiLevel;
  const season=career.season;
  if(!season || (season.stage!=='regular'&&season.stage!=='playIn'&&season.stage!=='playoffs')) {
    return {career,recorded:false,message:'진행 중인 리그 경기가 없습니다.',champion:false};
  }
  if(score[0]===score[1]) return {career,recorded:false,message:'동점 경기입니다. 재경기로 승부를 정해 주세요.',champion:false};
  const won=score[0]>score[1];
  let opponentId='';
  if(season.stage==='regular'){
    const fixture=season.fixtures.find((item)=>!item.played);
    if(!fixture) return {career,recorded:false,message:'정규시즌 14경기가 이미 끝났습니다.',champion:false};
    opponentId=fixture.opponentId; fixture.played=true; fixture.won=won; fixture.score=[...score];
    const a=season.standings.find((row)=>row.teamId===season.teamId)!;
    const b=season.standings.find((row)=>row.teamId===opponentId)!;
    a.pointsFor+=score[0];a.pointsAgainst+=score[1];b.pointsFor+=score[1];b.pointsAgainst+=score[0];
    if(won){a.wins+=1;b.losses+=1;}else{a.losses+=1;b.wins+=1;}
    if(season.fixtures.every((item)=>item.played)) openPostseason(career,season);
  } else if(season.stage==='playIn' && season.playIn){
    const game=[season.playIn.sevenEight,season.playIn.nineTen,season.playIn.eightSeed]
      .find((item)=>item&&!item.winnerId&&(item.teamAId===season.teamId||item.teamBId===season.teamId));
    if(!game) return {career,recorded:false,message:'현재 참가할 플레이인 경기가 없습니다.',champion:false};
    opponentId=game.teamAId===season.teamId?game.teamBId:game.teamAId;
    game.winnerId=won?season.teamId:opponentId;
    if(!won && game===season.playIn.nineTen) season.stage='eliminated';
    if(!won && game===season.playIn.eightSeed) season.stage='eliminated';
    if(season.stage==='playIn') resolvePlayIn(career,season);
  } else {
    const series=season.series.find((item)=>(item.teamAId===season.teamId||item.teamBId===season.teamId)&&!item.winnerId);
    if(!series) return {career,recorded:false,message:'진행 중인 플레이오프 시리즈가 없습니다.',champion:false};
    const userIsA=series.teamAId===season.teamId;
    opponentId=userIsA?series.teamBId:series.teamAId;
    if(userIsA?won:!won) series.winsA+=1; else series.winsB+=1;
    const target=Math.ceil(series.bestOf/2);
    if(series.winsA>=target) series.winnerId=series.teamAId;
    else if(series.winsB>=target) series.winnerId=series.teamBId;
    if(series.winnerId) advancePlayerPlayoffs(career,season);
  }
  season.lastResult={opponentId,won,score:[...score]};
  const champion = career.championships > championshipsBefore;
  const advanced = career.aiLevel > aiLevelBefore;
  const message = champion
    ? advanced ? 'NBA 파이널 우승! 다음 AI 단계가 해금됐습니다.' : 'NBA 파이널 우승! 마스터 난이도를 유지합니다.'
    : won ? '경기 승리!' : '경기 패배';
  return {career,recorded:true,message,champion};
}
