export type FranchiseArenaStyle =
  | 'modern' | 'parquet' | 'dark' | 'classic' | 'steel' | 'mountain'
  | 'industrial' | 'glass' | 'halo' | 'neon' | 'heritage' | 'desert';

export interface FranchiseArena {
  teamId: string;
  arenaName: string;
  city: string;
  primary: string;
  secondary: string;
  style: FranchiseArenaStyle;
  centerMark: string;
  /** Distinct court-side wordmark, kept short for the pixel renderer. */
  courtWordmark: string;
}

/**
 * Current NBA home venues for the 2026-27 season.
 * Each club receives a venue-specific palette, center mark, court-side identity,
 * and an architectural preset for its arena bowl.
 */
export const FRANCHISE_ARENAS: Record<string, FranchiseArena> = {
  ATL: { teamId: 'ATL', arenaName: 'State Farm Arena', city: 'ATLANTA', primary: '#E03A3E', secondary: '#C1D32F', style: 'modern', centerMark: 'HAWKS', courtWordmark: 'ATLANTA' },
  BOS: { teamId: 'BOS', arenaName: 'TD Garden', city: 'BOSTON', primary: '#007A33', secondary: '#BA9653', style: 'parquet', centerMark: 'CELTICS', courtWordmark: 'BOSTON' },
  BKN: { teamId: 'BKN', arenaName: 'Barclays Center', city: 'BROOKLYN', primary: '#171717', secondary: '#E8E8E8', style: 'dark', centerMark: 'NETS', courtWordmark: 'BROOKLYN' },
  CHA: { teamId: 'CHA', arenaName: 'Spectrum Center', city: 'CHARLOTTE', primary: '#1D1160', secondary: '#00788C', style: 'modern', centerMark: 'HORNETS', courtWordmark: 'CHARLOTTE' },
  CHI: { teamId: 'CHI', arenaName: 'United Center', city: 'CHICAGO', primary: '#CE1141', secondary: '#111111', style: 'classic', centerMark: 'BULLS', courtWordmark: 'CHICAGO' },
  CLE: { teamId: 'CLE', arenaName: 'Rocket Arena', city: 'CLEVELAND', primary: '#860038', secondary: '#FDBB30', style: 'modern', centerMark: 'CAVALIERS', courtWordmark: 'CLEVELAND' },
  DAL: { teamId: 'DAL', arenaName: 'American Airlines Center', city: 'DALLAS', primary: '#00538C', secondary: '#B8C4CA', style: 'steel', centerMark: 'MAVERICKS', courtWordmark: 'DALLAS' },
  DEN: { teamId: 'DEN', arenaName: 'Ball Arena', city: 'DENVER', primary: '#0E2240', secondary: '#FEC524', style: 'mountain', centerMark: 'NUGGETS', courtWordmark: 'MILE HIGH CITY' },
  DET: { teamId: 'DET', arenaName: 'Little Caesars Arena', city: 'DETROIT', primary: '#C8102E', secondary: '#1D42BA', style: 'industrial', centerMark: 'PISTONS', courtWordmark: 'DETROIT' },
  GSW: { teamId: 'GSW', arenaName: 'Chase Center', city: 'SAN FRANCISCO', primary: '#1D428A', secondary: '#FFC72C', style: 'glass', centerMark: 'WARRIORS', courtWordmark: 'GOLDEN STATE' },
  HOU: { teamId: 'HOU', arenaName: 'Toyota Center', city: 'HOUSTON', primary: '#CE1141', secondary: '#FEC524', style: 'modern', centerMark: 'ROCKETS', courtWordmark: 'HOUSTON' },
  IND: { teamId: 'IND', arenaName: 'Gainbridge Fieldhouse', city: 'INDIANAPOLIS', primary: '#002D62', secondary: '#FDBB30', style: 'parquet', centerMark: 'PACERS', courtWordmark: 'INDIANA' },
  LAC: { teamId: 'LAC', arenaName: 'Intuit Dome', city: 'INGLEWOOD', primary: '#C8102E', secondary: '#1D428A', style: 'halo', centerMark: 'CLIPPERS', courtWordmark: 'CLIPPERS' },
  LAL: { teamId: 'LAL', arenaName: 'Crypto.com Arena', city: 'LOS ANGELES', primary: '#552583', secondary: '#FDB927', style: 'classic', centerMark: 'LAKERS', courtWordmark: 'LOS ANGELES' },
  MEM: { teamId: 'MEM', arenaName: 'FedExForum', city: 'MEMPHIS', primary: '#5D76A9', secondary: '#12173F', style: 'modern', centerMark: 'GRIZZLIES', courtWordmark: 'MEMPHIS' },
  MIA: { teamId: 'MIA', arenaName: 'Kaseya Center', city: 'MIAMI', primary: '#98002E', secondary: '#F9A01B', style: 'neon', centerMark: 'HEAT', courtWordmark: 'MIAMI' },
  MIL: { teamId: 'MIL', arenaName: 'Fiserv Forum', city: 'MILWAUKEE', primary: '#00471B', secondary: '#EEE1C6', style: 'glass', centerMark: 'BUCKS', courtWordmark: 'MILWAUKEE' },
  MIN: { teamId: 'MIN', arenaName: 'Target Center', city: 'MINNEAPOLIS', primary: '#0C2340', secondary: '#78BE20', style: 'modern', centerMark: 'TIMBERWOLVES', courtWordmark: 'MINNESOTA' },
  NOP: { teamId: 'NOP', arenaName: 'Smoothie King Center', city: 'NEW ORLEANS', primary: '#0C2340', secondary: '#C8102E', style: 'heritage', centerMark: 'PELICANS', courtWordmark: 'NEW ORLEANS' },
  NYK: { teamId: 'NYK', arenaName: 'Madison Square Garden', city: 'NEW YORK', primary: '#006BB6', secondary: '#F58426', style: 'classic', centerMark: 'KNICKS', courtWordmark: 'NEW YORK' },
  OKC: { teamId: 'OKC', arenaName: 'Paycom Center', city: 'OKLAHOMA CITY', primary: '#007AC1', secondary: '#EF3B24', style: 'modern', centerMark: 'THUNDER', courtWordmark: 'OKLAHOMA CITY' },
  ORL: { teamId: 'ORL', arenaName: 'Kia Center', city: 'ORLANDO', primary: '#0077C0', secondary: '#C4CED4', style: 'glass', centerMark: 'MAGIC', courtWordmark: 'ORLANDO' },
  PHI: { teamId: 'PHI', arenaName: 'Xfinity Mobile Arena', city: 'PHILADELPHIA', primary: '#006BB6', secondary: '#ED174C', style: 'heritage', centerMark: '76ERS', courtWordmark: 'PHILADELPHIA' },
  PHX: { teamId: 'PHX', arenaName: 'Mortgage Matchup Center', city: 'PHOENIX', primary: '#1D1160', secondary: '#E56020', style: 'desert', centerMark: 'SUNS', courtWordmark: 'PHOENIX' },
  POR: { teamId: 'POR', arenaName: 'Moda Center', city: 'PORTLAND', primary: '#E03A3E', secondary: '#111111', style: 'industrial', centerMark: 'TRAIL BLAZERS', courtWordmark: 'PORTLAND' },
  SAC: { teamId: 'SAC', arenaName: 'Golden 1 Center', city: 'SACRAMENTO', primary: '#5A2D81', secondary: '#63727A', style: 'glass', centerMark: 'KINGS', courtWordmark: 'SACRAMENTO' },
  SAS: { teamId: 'SAS', arenaName: 'Frost Bank Center', city: 'SAN ANTONIO', primary: '#C4CED4', secondary: '#111111', style: 'industrial', centerMark: 'SPURS', courtWordmark: 'SAN ANTONIO' },
  TOR: { teamId: 'TOR', arenaName: 'Scotiabank Arena', city: 'TORONTO', primary: '#CE1141', secondary: '#111111', style: 'modern', centerMark: 'RAPTORS', courtWordmark: 'TORONTO' },
  UTA: { teamId: 'UTA', arenaName: 'Delta Center', city: 'SALT LAKE CITY', primary: '#002B5C', secondary: '#F9A01B', style: 'mountain', centerMark: 'JAZZ', courtWordmark: 'UTAH' },
  WAS: { teamId: 'WAS', arenaName: 'Capital One Arena', city: 'WASHINGTON', primary: '#002B5C', secondary: '#E31837', style: 'classic', centerMark: 'WIZARDS', courtWordmark: 'WASHINGTON' }
};

export function getFranchiseArena(teamId: string | null | undefined): FranchiseArena | undefined {
  return teamId ? FRANCHISE_ARENAS[teamId] : undefined;
}
