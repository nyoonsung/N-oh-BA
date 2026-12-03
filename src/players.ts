export type Position = 'PG' | 'SG' | 'SF' | 'PF' | 'C';
export type SkinTone = 'light' | 'tan' | 'medium' | 'brown' | 'dark';
export type HairStyle = 'short' | 'fade' | 'afro' | 'braids' | 'dreads' | 'bald' | 'long';
export type BeardStyle = 'none' | 'stubble' | 'goatee' | 'full_beard' | 'mustache';

export interface PlayerProfile {
  id: string;
  name: string;
  position: Position;
  number: number;
  appearance: {
    skinTone: SkinTone;
    hairColor: string;
    heightScale: number;
    bodyWidth: number;
    hairStyle: HairStyle;
    beardStyle: BeardStyle;
    accessories: { headband?: boolean; armSleeve?: boolean; goggles?: boolean };
  };
  stats: { speed: number; threePoint: number; dunk: number; defense: number };
}

type Row = [string, number, SkinTone, number, number, HairStyle, BeardStyle, string, number, number, number, number];

const DATA: Record<Position, Row[]> = {
  PG: [
    ['S. Curry',30,'tan',0.95,0.95,'short','goatee','',9,10,4,6],
    ['L. Doncic',77,'light',1.05,1.15,'short','stubble','h',7,9,6,6],
    ['C. Paul',3,'brown',0.90,1.00,'bald','full_beard','a',8,8,3,9],
    ['J. Morant',12,'brown',0.98,0.90,'dreads','goatee','a',10,7,10,6],
    ['R. Westbrook',0,'brown',1.02,1.10,'fade','stubble','h',10,6,9,7],
    ['D. Lillard',0,'brown',0.96,1.00,'fade','goatee','a',8,9,7,6],
    ['K. Irving',2,'brown',0.96,0.95,'afro','full_beard','a',10,9,6,6],
    ['T. Young',11,'tan',0.92,0.90,'short','goatee','a',8,9,3,5],
    ['S. Gilgeous-Alexander',2,'brown',1.04,0.95,'braids','goatee','a',9,8,7,9],
    ['J. Holiday',4,'brown',1.00,1.10,'braids','full_beard','h',8,8,6,10],
    ['D. Fox',5,'brown',0.98,0.95,'short','goatee','h',10,7,8,7],
    ['J. Harden',1,'brown',1.03,1.15,'braids','full_beard','a',7,9,6,6],
    ['M. Johnson',32,'brown',1.12,1.10,'short','mustache','',9,7,7,8],
    ['I. Thomas',11,'brown',0.91,0.95,'short','none','',9,8,5,8],
    ['S. Nash',13,'light',0.96,0.95,'long','none','',9,9,3,6],
    ['J. Stockton',12,'light',0.92,0.95,'short','none','',8,8,3,9],
    ['A. Iverson',3,'brown',0.90,0.90,'braids','goatee','ha',10,8,7,8],
    ['D. Rose',1,'brown',0.97,1.00,'dreads','stubble','',10,7,10,6],
    ['R. Rondo',9,'dark',0.93,0.95,'bald','goatee','h',8,6,6,9],
    ['G. Payton',20,'dark',1.00,1.00,'bald','goatee','',8,7,6,10]
  ],
  SG: [
    ['D. Booker',1,'tan',1.04,1.00,'fade','full_beard','h',8,9,7,7],
    ['D. Mitchell',45,'brown',0.96,1.10,'dreads','goatee','a',9,8,9,7],
    ['B. Beal',3,'brown',0.98,1.00,'fade','full_beard','',8,8,7,6],
    ['A. Edwards',5,'dark',1.04,1.15,'short','goatee','a',9,8,10,8],
    ['Z. LaVine',8,'tan',1.05,1.00,'fade','stubble','a',9,8,10,6],
    ['J. Brown',7,'dark',1.06,1.15,'short','full_beard','',8,8,9,8],
    ['P. George',13,'medium',1.08,1.05,'fade','full_beard','a',8,9,8,8],
    ['K. Thompson',11,'tan',1.06,1.05,'short','full_beard','h',7,10,6,8],
    ['D. DeRozan',10,'brown',1.06,1.05,'braids','full_beard','',8,7,9,7],
    ['C. McCollum',3,'brown',0.97,0.95,'short','full_beard','',7,9,5,6],
    ['M. Jordan',23,'brown',1.06,1.05,'bald','mustache','a',10,8,10,10],
    ['K. Bryant',24,'brown',1.06,1.05,'bald','goatee','a',9,9,10,9],
    ['D. Wade',3,'brown',1.02,1.10,'short','goatee','a',9,7,10,9],
    ['R. Miller',31,'brown',1.08,0.90,'bald','none','',7,10,6,7],
    ['R. Allen',34,'brown',1.05,1.00,'bald','goatee','a',8,10,8,7],
    ['A. Ginobili',20,'light',1.05,1.00,'bald','stubble','',8,8,7,8],
    ['T. McGrady',1,'brown',1.10,1.00,'fade','goatee','a',9,9,10,7],
    ['V. Carter',15,'brown',1.06,1.10,'bald','goatee','h',9,8,10,7],
    ['C. Drexler',22,'brown',1.08,1.05,'bald','mustache','',9,7,9,8],
    ['P. Maravich',7,'light',1.04,0.95,'long','mustache','',8,9,5,6]
  ],
  SF: [
    ['L. James',23,'brown',1.15,1.25,'short','full_beard','ha',9,8,10,9],
    ['K. Durant',35,'brown',1.22,0.90,'short','goatee','',8,10,9,8],
    ['J. Tatum',0,'medium',1.12,1.05,'fade','full_beard','a',8,9,8,8],
    ['K. Leonard',2,'brown',1.10,1.15,'braids','full_beard','',7,8,8,10],
    ['J. Butler',22,'brown',1.08,1.10,'dreads','full_beard','h',8,7,8,9],
    ['M. Bridges',25,'brown',1.08,0.95,'short','goatee','a',8,8,7,9],
    ['A. Wiggins',22,'dark',1.09,1.00,'short','goatee','',8,8,9,8],
    ['O. Anunoby',8,'dark',1.09,1.15,'short','goatee','',7,8,8,9],
    ['B. Ingram',14,'brown',1.14,0.90,'braids','full_beard','',7,8,8,7],
    ['L. Bird',33,'light',1.14,1.05,'long','mustache','',7,10,6,8],
    ['S. Pippen',33,'dark',1.12,1.05,'fade','goatee','',9,7,9,10],
    ['E. Baylor',22,'brown',1.05,1.10,'short','mustache','',9,7,9,8],
    ['J. Worthy',42,'brown',1.14,1.05,'short','mustache','g',9,7,9,8],
    ['D. Wilkins',21,'dark',1.10,1.10,'fade','mustache','',9,7,10,7],
    ['P. Pierce',34,'brown',1.09,1.15,'short','goatee','h',7,9,7,7],
    ['C. Anthony',7,'brown',1.10,1.15,'braids','goatee','ha',7,9,8,6],
    ['A. English',2,'brown',1.10,0.95,'short','mustache','',8,8,7,7],
    ['B. King',30,'dark',1.09,1.10,'bald','mustache','',8,7,9,7],
    ['J. Havlicek',17,'light',1.06,1.00,'short','none','',9,8,6,9],
    ['K. Korver',26,'light',1.08,0.95,'short','stubble','',6,10,5,6]
  ],
  PF: [
    ['G. Antetokounmpo',34,'dark',1.20,1.20,'fade','full_beard','a',9,5,10,10],
    ['A. Davis',3,'brown',1.18,1.15,'fade','full_beard','a',7,6,9,10],
    ['Z. Williamson',1,'brown',1.06,1.35,'fade','goatee','',8,4,10,7],
    ['P. Siakam',43,'dark',1.14,1.05,'short','goatee','',8,7,8,8],
    ['J. Randle',30,'brown',1.12,1.20,'braids','full_beard','',7,7,8,7],
    ['D. Sabonis',11,'light',1.16,1.15,'short','full_beard','',6,6,8,8],
    ['L. Markkanen',23,'light',1.20,1.05,'short','stubble','',7,9,8,7],
    ['K. Porzingis',6,'light',1.25,1.00,'short','stubble','',6,9,8,8],
    ['J. Jackson Jr.',13,'brown',1.18,1.10,'fade','goatee','',7,8,8,10],
    ['A. Gordon',50,'tan',1.12,1.15,'braids','goatee','',8,6,10,8],
    ['T. Duncan',21,'medium',1.18,1.15,'short','goatee','',6,6,8,10],
    ['K. Malone',32,'brown',1.14,1.25,'bald','goatee','',7,5,10,9],
    ['C. Barkley',34,'brown',1.04,1.30,'bald','goatee','',8,6,10,8],
    ['D. Nowitzki',41,'light',1.20,1.10,'long','goatee','',6,10,7,7],
    ['K. Garnett',21,'dark',1.20,1.05,'bald','goatee','h',8,7,9,10],
    ['D. Rodman',91,'brown',1.09,1.10,'short','none','',8,3,7,10],
    ['K. McHale',32,'light',1.16,1.05,'short','mustache','',6,6,8,9],
    ['B. McAdoo',11,'brown',1.14,1.05,'afro','mustache','',8,8,8,8],
    ['P. Gasol',16,'light',1.20,1.10,'long','full_beard','',6,7,8,8],
    ['S. Kemp',40,'brown',1.16,1.15,'fade','goatee','',8,5,10,8]
  ],
  C: [
    ['N. Jokic',15,'light',1.18,1.25,'short','stubble','a',5,9,7,8],
    ['J. Embiid',21,'dark',1.20,1.25,'short','full_beard','',6,8,9,9],
    ['B. Adebayo',13,'dark',1.12,1.15,'short','full_beard','',8,5,9,10],
    ['R. Gobert',27,'medium',1.22,1.05,'short','full_beard','a',6,2,8,10],
    ['K. Towns',32,'medium',1.18,1.15,'short','full_beard','',6,9,8,7],
    ['J. Allen',31,'brown',1.16,1.10,'afro','full_beard','h',7,3,9,9],
    ['M. Turner',33,'brown',1.18,1.10,'braids','full_beard','',6,8,8,10],
    ['D. Ayton',2,'dark',1.18,1.20,'short','full_beard','',6,6,8,8],
    ['V. Wembanyama',1,'brown',1.28,0.90,'short','none','',7,8,10,10],
    ['C. Holmgren',7,'light',1.22,0.90,'short','goatee','',7,8,8,9],
    ['K. Abdul-Jabbar',33,'brown',1.24,1.05,'bald','goatee','g',6,4,9,10],
    ['W. Chamberlain',13,'brown',1.22,1.25,'short','goatee','h',8,4,10,10],
    ['B. Russell',6,'dark',1.15,1.05,'short','goatee','',8,3,8,10],
    ["S. O'Neal",34,'dark',1.22,1.35,'bald','goatee','',6,2,10,9],
    ['H. Olajuwon',34,'dark',1.18,1.15,'short','mustache','',7,5,9,10],
    ['D. Robinson',50,'brown',1.20,1.20,'fade','mustache','',8,5,9,10],
    ['P. Ewing',33,'dark',1.18,1.20,'fade','goatee','',6,6,9,9],
    ['M. Malone',2,'dark',1.15,1.25,'bald','mustache','g',6,4,9,9],
    ['B. Walton',32,'light',1.18,1.10,'long','full_beard','h',6,6,8,9],
    ['A. Sabonis',11,'light',1.24,1.25,'short','none','',5,8,8,8]
  ]
};

function buildPlayer(position: Position, row: Row, index: number): PlayerProfile {
  const [name, number, skinTone, heightScale, bodyWidth, hairStyle, beardStyle, accessoryCode, speed, threePoint, dunk, defense] = row;
  return {
    id: position + '-' + String(index + 1).padStart(2, '0'),
    name, position, number,
    appearance: {
      skinTone, hairColor: skinTone === 'light' || skinTone === 'tan' ? '#49352d' : '#201e26', heightScale, bodyWidth, hairStyle, beardStyle,
      accessories: {
        headband: accessoryCode.includes('h'),
        armSleeve: accessoryCode.includes('a'),
        goggles: accessoryCode.includes('g')
      }
    },
    stats: { speed, threePoint, dunk, defense }
  };
}

export const PLAYERS: PlayerProfile[] = (['PG', 'SG', 'SF', 'PF', 'C'] as Position[])
  .flatMap((position) => DATA[position].map((row, index) => buildPlayer(position, row, index)));

export const PLAYERS_BY_POSITION: Record<Position, PlayerProfile[]> = {
  PG: PLAYERS.filter((player) => player.position === 'PG'),
  SG: PLAYERS.filter((player) => player.position === 'SG'),
  SF: PLAYERS.filter((player) => player.position === 'SF'),
  PF: PLAYERS.filter((player) => player.position === 'PF'),
  C: PLAYERS.filter((player) => player.position === 'C')
};

export function getPlayer(id: string): PlayerProfile | undefined {
  return PLAYERS.find((player) => player.id === id);
}

const rosterIds = new Set(PLAYERS.map((player) => player.id));
const invalidProfile = PLAYERS.find((player) => {
  const stats = Object.values(player.stats);
  return stats.some((value) => !Number.isInteger(value) || value < 1 || value > 10) ||
    player.appearance.heightScale < 0.9 || player.appearance.heightScale > 1.28 ||
    player.appearance.bodyWidth < 0.9 || player.appearance.bodyWidth > 1.35 ||
    !Number.isInteger(player.number) || player.number < 0 || player.number > 99;
});

if (
  PLAYERS.length !== 100 ||
  rosterIds.size !== 100 ||
  (['PG', 'SG', 'SF', 'PF', 'C'] as Position[]).some((pos) => PLAYERS_BY_POSITION[pos].length !== 20) ||
  invalidProfile
) {
  throw new Error('Roster integrity check failed: expected 100 unique players, 20 per position, and valid profile ranges.');
}
