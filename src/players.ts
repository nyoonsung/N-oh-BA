export type Position = 'PG' | 'SG' | 'SF' | 'PF' | 'C';
export type SkinTone = 'light' | 'tan' | 'medium' | 'brown' | 'dark';
export type HairStyle = 'short' | 'fade' | 'afro' | 'braids' | 'dreads' | 'bald' | 'long' | 'buzz' | 'dandy' | 'bowl' | 'middle_part';
export type BeardStyle = 'none' | 'stubble' | 'goatee' | 'full_beard' | 'mustache';
export type HeadShape = 'round' | 'square' | 'long';
export type BrowStyle = 'normal' | 'heavy' | 'unibrow';
export type UniformPattern = 'classic' | 'minimal' | 'pinstripe' | 'side-panel' | 'diagonal' | 'double-stripe' | 'chevron' | 'color-block' | 'gradient-band' | 'vertical-stripe';
export interface PlayerUniform {
  id: string;
  edition: 'association' | 'icon';
  base: string;
  shorts: string;
  trim: string;
  secondary: string;
  patternColor: string;
  dark: string;
  number: string;
  mark: string;
  pattern: UniformPattern;
}

export interface PlayerProfile {
  /** Optional franchise kit; the selected fan club kit is applied to owned players in every game mode. */
  uniform?: PlayerUniform;
  id: string;
  name: string;
  position: Position;
  number: number;
  appearance: {
    skinTone: SkinTone;
    hairColor: string;
    hairAccentColor: string;
    facialHairColor: string;
    headbandColor: string;
    headShape: HeadShape;
    browStyle: BrowStyle;
    heightScale: number;
    bodyWidth: number;
    hairStyle: HairStyle;
    beardStyle: BeardStyle;
    accessories: { headband?: boolean; armSleeve?: boolean; goggles?: boolean; glasses?: boolean; armTattoos?: boolean; wristbands?: boolean; bracelet?: boolean; braceletColor?: string };
  };
  stats: { speed: number; threePoint: number; twoPoint: number; dunk: number; defense: number };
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
    ['G. Payton',20,'dark',1.00,1.00,'bald','goatee','',8,7,6,10],
    ["J. Kidd",2,"dark",1.02,1.05,"short","mustache","h",8,8,7,10],
    ["T. Parker",9,"tan",0.96,0.95,"short","stubble","",9,8,6,7],
    ["M. Conley",11,"brown",0.92,0.98,"short","goatee","",7,9,5,9],
    ["J. Wall",2,"brown",0.98,1.00,"fade","goatee","a",10,7,9,7],
    ["K. Lowry",7,"brown",0.96,1.15,"short","full_beard","a",7,9,6,8],
    ["D. Williams",8,"light",1.00,1.05,"short","stubble","",8,9,7,7],
    ["R. Rubio",9,"light",0.98,0.95,"long","stubble","",8,7,5,8],
    ["B. Simmons",25,"brown",1.08,1.15,"short","goatee","a",9,5,9,10],
    ["T. Haliburton",0,"brown",1.03,0.95,"short","none","",8,10,6,7],
    ["J. Brunson",11,"brown",0.95,1.05,"short","full_beard","",8,9,7,7],
    ["D. Garland",10,"brown",0.96,0.95,"fade","goatee","",8,9,6,6],
    ["C. Cunningham",2,"brown",1.05,1.10,"short","goatee","a",7,8,8,8],
    ["L. Ball",1,"brown",1.02,0.95,"afro","goatee","",9,9,9,6],
    ["J. Murray",27,"brown",1.00,1.05,"short","full_beard","a",8,9,8,6],
    ["F. VanVleet",5,"brown",0.93,1.05,"fade","full_beard","a",7,9,6,9],
    ["T. Maxey",0,"brown",0.96,0.95,"short","goatee","a",10,9,8,6],
    ["D. Schroder",17,"dark",0.96,0.95,"braids","goatee","",9,7,6,7],
    ["O. Robertson",1,"brown",1.08,1.10,"short","mustache","",9,9,9,9],
    ["W. Frazier",10,"dark",0.99,1.00,"afro","mustache","",8,8,7,10],
    ["D. Stoudamire",3,"brown",0.90,1.00,"fade","goatee","a",9,8,6,7],
    ["S. Marbury",1,"brown",0.94,0.94,"short","stubble","a",7,8,7,6],
    ["P. Hardaway",4,"dark",0.96,0.98,"afro","full_beard","",8,9,5,7],
    ["G. Hill",7,"light",0.99,1.02,"dreads","mustache","",9,7,6,8],
    ["B. Jennings",10,"tan",1.01,0.94,"braids","none","",7,8,7,6],
    ["K. Walker",13,"medium",0.94,0.98,"buzz","goatee","a",8,9,5,7],
    ["D. Williams PG",16,"brown",0.96,1.02,"fade","stubble","",9,7,6,8],
    ["J. Rose",19,"dark",0.99,0.94,"long","full_beard","",7,8,7,6],
    ["T. McConnell",22,"light",1.01,0.98,"short","mustache","",8,9,5,7],
    ["C. Billups",25,"tan",0.94,1.02,"afro","none","a",9,7,6,8],
    ["M. Smart",28,"medium",0.96,0.94,"dreads","goatee","",7,8,7,6],
    ["D. White",31,"brown",0.99,0.98,"braids","stubble","",8,9,5,7],
    ["J. Giddey",34,"dark",1.01,1.02,"buzz","full_beard","",9,7,6,8],
    ["T. Rozier",37,"light",0.94,0.94,"fade","mustache","a",7,8,7,6],
    ["C. Sexton",40,"tan",0.96,0.98,"long","none","",8,9,5,7],
    ["A. Payton",43,"medium",0.99,1.02,"short","goatee","",9,7,6,8],
    ["M. Williams PG",46,"brown",1.01,0.94,"afro","stubble","",7,8,7,6],
    ["T. Burke",49,"dark",0.94,0.98,"dreads","full_beard","a",8,9,5,7],
    ["D. Harper",52,"light",0.96,1.02,"braids","mustache","",9,7,6,8],
    ["J. Flynn",55,"tan",0.99,0.94,"buzz","none","",7,8,7,6],
    ["D. Garland PG",58,"medium",1.01,0.98,"fade","goatee","",8,9,5,7],
    ["J. Williams PG",55,"light",1,1,"short","goatee","",8,8,7,6],
    ["S. Francis",3,"brown",1.02,1.05,"fade","goatee","a",9,7,9,6],
    ["B. Davis",1,"brown",1.04,1.12,"short","full_beard","a",8,7,9,8],
    ["M. Bibby",10,"light",0.98,1,"short","stubble","",7,9,6,6],
    ["M. Price",25,"light",0.95,0.95,"short","none","",7,10,5,6],
    ["T. Hardaway PG",10,"brown",0.99,1.03,"fade","goatee","",8,8,8,7],
    ["G. Arenas",0,"brown",1,1.05,"short","goatee","a",8,9,8,5],
    ["S. Cassell",10,"dark",1,1.05,"bald","full_beard","",7,8,7,7],
    ["K. Johnson",7,"brown",0.99,1,"short","goatee","",9,8,8,6],
    ["M. Bogues",1,"brown",0.9,0.95,"short","none","",10,5,5,7],
  
    // International standouts and often-overlooked fan favorites
    ['J. Lin',17,'tan',0.99,0.98,'short','stubble','a',8,8,6,7],
    ['Y. Tabuse',1,'light',0.90,0.90,'short','none','',8,7,2,5],
    ['G. Dragic',7,'light',1.01,0.98,'short','stubble','',8,8,6,7],
    ['J. Calderon',8,'light',0.98,0.96,'short','stubble','',6,9,3,6],
    ['P. Mills',8,'tan',0.92,0.95,'short','stubble','a',9,9,4,6],
    ['J. Barea',5,'light',0.90,1.04,'short','goatee','',8,8,4,5],
    ['F. Campazzo',7,'light',0.93,0.98,'short','stubble','',8,7,3,8],
    ['S. Rodriguez',13,'light',0.97,0.96,'long','stubble','',7,8,3,5],
    ['G. Vasquez',21,'tan',1.03,1.02,'short','stubble','',6,8,5,5],
    ['R. Alston',11,'brown',0.98,0.96,'braids','goatee','a',8,7,7,7],
    ["Y. Kawamura",8,"light",0.9,0.9,"short","none","",10,8,2,6],
    ["S. Henderson",0,"brown",1.01,1.02,"fade","none","a",10,7,9,6],
    ["R. Sheppard",15,"tan",0.98,0.98,"short","none","",8,10,4,7],
    ["S. Castle",5,"brown",1.04,1.05,"short","stubble","a",9,7,8,8],
    ["I. Quickley",5,"brown",1,0.98,"fade","goatee","a",9,9,7,7],
    ["T. Jones",5,"brown",0.95,0.95,"short","goatee","",8,9,3,8],
    ["D. Russell",1,"brown",0.99,1,"fade","stubble","",8,9,6,5],
    ["M. Brogdon",13,"brown",1,1.05,"short","stubble","",7,8,6,8],
    ["J. Nelson",14,"tan",0.98,1,"short","stubble","",8,8,5,7],
    ["D. Johnson",3,"brown",0.99,1,"fade","goatee","",8,8,7,9],
    ["N. Archibald",1,"brown",0.92,0.96,"afro","mustache","",9,8,5,7],
    ["B. Cousy",14,"light",0.96,0.95,"long","mustache","",8,9,3,6],
    ["M. Jackson",13,"brown",1,1.1,"short","full_beard","",6,8,3,8],
    ["A. Hardaway",1,"brown",1.04,0.99,"short","goatee","a",9,8,8,6],
    ["T. Ford",11,"brown",0.92,0.97,"short","none","",10,7,3,6],
    ["J. Tinsley",11,"brown",1,1.05,"short","goatee","",7,7,4,7],
    ["D. Fisher",2,"brown",0.95,1.03,"fade","goatee","",7,8,4,8],
    ["J. Jack",2,"brown",1,1.04,"fade","stubble","",7,7,6,6],
    ["M. Carter-Williams",1,"dark",1.05,1.08,"fade","stubble","",7,6,7,7],
    ["R. Felton",2,"brown",1,1.1,"short","full_beard","",7,7,5,5],
    ["J. Teague",0,"tan",1,1,"short","goatee","",7.8,7.3,6.5,6.5],
    ["D. Collison",2,"light",0.97,0.98,"short","stubble","",8.2,6.8,5.5,6.5],
    ["E. Bledsoe",2,"brown",0.96,1.08,"fade","goatee","a",8.6,6,8.4,7.2],
    ["R. Jackson",1,"brown",1.02,1.05,"short","goatee","a",8,7.2,8,6.4],
    ["D.J. Augustin",14,"brown",0.94,0.97,"short","goatee","",7.5,7.5,4.5,5.7],
    ["I. Smith",14,"brown",0.98,0.98,"fade","stubble","",8.4,5.2,6.5,7.2],
    ["S. Livingston",34,"brown",1.04,1.02,"short","goatee","",8.2,7,8,8],
    ["A. Miller",24,"brown",1,1.08,"short","full_beard","",7.7,7.2,6.5,8],
    ["K. Hinrich",12,"light",1,1.02,"short","stubble","",7.4,7.5,6.2,8.2],
    ["M. James",13,"brown",0.98,0.98,"short","stubble","",7.8,7.4,6.8,7.2],
    ["D. Lue",10,"dark",0.98,0.98,"short","goatee","",7.4,7.5,6,7.8],
    ["T. Lawson",3,"brown",0.96,1,"short","goatee","",8.5,7.1,8,6.8],
    ["F. Lever",12,"brown",1.01,1.08,"short","mustache","",8.6,7.7,8,8.5],
    ["M. Blaylock",10,"dark",1,1,"short","mustache","",8.5,7.5,7.5,9.4],
    ["R. Strickland",1,"brown",1.02,1,"short","goatee","",9.2,7.6,8,8.2],
    ["N. Van Exel",31,"brown",1,1,"short","goatee","",8.4,8,7.4,8],
    ["R. Harper",9,"brown",1.04,1.08,"bald","goatee","",8.5,7.5,8.1,9],
    ["M. Abdul-Rauf",3,"dark",0.96,0.94,"short","goatee","",8.7,9.5,6.2,6.6],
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
    ['A. Ginobili',20,'light',1.05,1.06,'buzz','full_beard','',9,8,8,8],
    ['T. McGrady',1,'brown',1.10,1.00,'fade','goatee','a',9,9,10,7],
    ['V. Carter',15,'brown',1.06,1.10,'bald','goatee','h',9,8,10,7],
    ['C. Drexler',22,'brown',1.08,1.05,'bald','mustache','',9,7,9,8],
    ['P. Maravich',7,'light',1.04,0.95,'long','mustache','',8,9,5,6],
    ["J. West",44,"light",1.03,0.98,"short","goatee","",9,10,8,9],
    ["G. Gervin",44,"brown",1.08,1.00,"afro","mustache","",9,9,8,7],
    ["M. Richmond",2,"brown",1.05,1.10,"bald","goatee","",8,9,8,6],
    ["B. Roy",7,"brown",1.03,1.10,"short","goatee","",8,9,9,7],
    ["D. Sprewell",8,"brown",1.05,1.05,"braids","goatee","a",8,7,9,7],
    ["M. Redd",22,"brown",1.06,1.00,"fade","stubble","",7,10,7,6],
    ["J. Stackhouse",42,"brown",1.08,1.10,"braids","goatee","a",8,8,9,6],
    ["J. Crawford",11,"brown",1.03,0.98,"braids","goatee","",9,9,8,5],
    ["L. Williams",23,"brown",0.96,0.95,"short","goatee","",8,9,7,5],
    ["J. Terry",31,"brown",1.00,0.95,"short","goatee","",7,9,7,7],
    ["M. Finley",4,"brown",1.05,1.05,"bald","goatee","",8,8,8,7],
    ["B. Hield",24,"dark",1.02,1.00,"short","none","",7,10,6,5],
    ["J. Poole",3,"brown",0.99,0.95,"short","goatee","a",8,9,8,5],
    ["A. Simons",1,"brown",1.00,0.98,"short","goatee","",8,9,8,5],
    ["M. Beasley",5,"brown",1.02,1.02,"braids","goatee","",8,9,8,6],
    ["R. Hamilton",32,"brown",1.03,0.95,"bald","none","h",8,9,7,9],
    ["J. Dumars",4,"brown",1.02,1.05,"short","mustache","",8,8,8,9],
    ["D. Thompson",33,"brown",1.08,1.05,"afro","mustache","",9,9,10,7],
    ["J. Richardson",23,"brown",1.05,1.10,"short","goatee","a",9,8,10,8],
    ["J. Clarkson",0,"brown",1.00,1.00,"dreads","goatee","",8,8,8,6],
    ["A. Thompson",1,"dark",1,0.98,"short","stubble","a",7,9,9,6],
    ["D. Vassell",4,"light",1.02,1.02,"afro","full_beard","",8,10,7,7],
    ["C. White",7,"tan",1.05,1.06,"dreads","mustache","",9,8,8,8],
    ["J. Green SG",10,"medium",1,0.98,"braids","none","",7,9,9,6],
    ["G. Trent Jr.",13,"brown",1.02,1.02,"buzz","goatee","a",8,10,7,7],
    ["K. Caldwell-Pope",16,"dark",1.05,1.06,"fade","stubble","",9,8,8,8],
    ["E. Gordon",19,"light",1,0.98,"long","full_beard","",7,9,9,6],
    ["N. Powell",22,"tan",1.02,1.02,"short","mustache","",8,10,7,7],
    ["J. Reddick",25,"medium",1.05,1.06,"afro","none","a",9,8,8,8],
    ["D. Robinson SG",28,"brown",1,0.98,"dreads","goatee","",7,9,9,6],
    ["B. Herro",31,"dark",1.02,1.02,"braids","stubble","",8,10,7,7],
    ["M. Ginobili",34,"light",1.05,1.06,"buzz","full_beard","",9,8,8,8],
    ["A. Caruso",37,"tan",1,0.98,"fade","mustache","a",7,9,9,6],
    ["D. DiVincenzo",40,"medium",1.02,1.02,"long","none","",8,10,7,7],
    ["J. Hart",43,"brown",1.05,1.06,"short","goatee","",9,8,8,8],
    ["M. Monk",46,"dark",1,0.98,"afro","stubble","",7,9,9,6],
    ["T. Hardaway Jr.",49,"light",1.02,1.02,"dreads","full_beard","a",8,10,7,7],
    ["D. Mason",52,"tan",1.05,1.06,"braids","mustache","",9,8,8,8],
    ["D. Christie",55,"medium",1,0.98,"buzz","none","",7,9,9,6],
    ["B. Barry",58,"brown",1.02,1.02,"fade","goatee","",8,10,7,7],
    ["B. James",9,"brown",1,1.02,"short","stubble","",8,7,6,8],
    ["D. Curry",30,"tan",1.04,1,"short","goatee","",6,10,5,6],
    ["S. Curry II",31,"brown",0.97,0.95,"short","goatee","",7,10,5,5],
    ["D. Petrovic",3,"light",1.02,1,"short","stubble","",7,10,7,5],
    ["A. Houston",20,"brown",1.05,1,"short","goatee","",7,9,7,6],
    ["E. Jones SG",6,"brown",1.05,1.05,"short","goatee","a",8,8,8,9],
    ["J. Hornacek",14,"light",0.99,0.98,"short","stubble","",7,9,5,6],
    ["J. Johnson SG",2,"brown",1.06,1.12,"short","goatee","",7,8,8,7],
    ["L. Hudson",14,"dark",1.06,1,"afro","mustache","",8,8,8,6],
    ["R. Theus",24,"brown",1.04,1,"short","mustache","",8,8,8,6],
  
    // International standouts and often-overlooked fan favorites
    ['S. Vujacic',18,'light',1.02,1.00,'short','stubble','',7,9,5,6],
    ['M. Belinelli',3,'light',1.01,1.00,'short','stubble','',7,9,5,5],
    ['B. Bogdanovic',8,'light',1.04,1.03,'short','stubble','',7,9,7,6],
    ['E. Fournier',10,'light',1.02,1.00,'short','stubble','',7,8,6,6],
    ['A. Parker',18,'brown',1.04,1.00,'bald','goatee','',7,8,7,8],
    ['C. Miles',0,'brown',1.04,1.00,'short','goatee','a',7,8,8,6],
    ['G. Neal',14,'brown',0.99,0.98,'short','goatee','',7,8,4,5],
    ['R. Bell',19,'brown',1.02,1.02,'bald','goatee','',7,7,5,8],
    ['E. House',50,'brown',0.97,1.00,'short','stubble','',8,8,3,5],
    ['J. Meeks',20,'brown',0.99,0.96,'short','goatee','',8,8,4,5],
    ["D. Bane",22,"brown",1.03,1.12,"short","full_beard","",8,9,7,8],
    ["A. Reaves",15,"light",1.03,1,"short","stubble","",8,9,6,6],
    ["S. Moncrief",4,"brown",1.02,1.08,"short","mustache","",8,7,8,10],
    ["H. Greer",15,"brown",1.02,1,"short","mustache","",8,9,7,7],
    ["W. Davis SG",24,"brown",1.05,0.98,"bald","goatee","",8,8,8,7],
    ["R. Blackman",22,"brown",1.04,1.02,"short","mustache","",8,8,8,7],
    ["C. Mobley",5,"brown",1.03,1,"fade","goatee","",8,8,8,6],
    ["B. Gordon",7,"brown",1,0.98,"short","none","",7,9,8,5],
    ["Q. Richardson",23,"brown",1.04,1.1,"short","goatee","",7,9,7,6],
    ["M. Ellis",8,"brown",0.98,0.95,"short","goatee","",9,8,7,5],
    ["T. Allen SG",9,"brown",1.02,1.1,"bald","goatee","a",8,4,6,10],
    ["J. Barry",20,"light",1,1,"short","stubble","",7,8,5,6],
    ["D. Waiters",3,"brown",1.02,1.12,"fade","goatee","",7,8,8,5],
    ["C. Thomas SG",24,"brown",1,1,"short","goatee","",8,9,7,5],
    ["S. Jones",24,"brown",1.05,1,"short","mustache","",8,8,8,8],
    ["D. Green SG",14,"brown",1.04,1,"short","goatee","",7,8,6,9],
    ["A. Afflalo",4,"brown",1.03,1.08,"short","stubble","",7,8,6,8],
    ["J. Smith SG",5,"brown",1.03,1.08,"fade","goatee","a",8,8,9,6],
    ["B. Rush SG",4,"brown",1.04,1,"short","stubble","",7,8,7,6],
    ["E. Turner SG",1,"brown",1.04,1.06,"short","stubble","",8,7,7,7],
    ["N. Young",0,"brown",1.06,1.01,"afro","stubble","a",7.3,7.8,7.5,5.6],
    ["W. Matthews",23,"brown",1.02,1.07,"buzz","stubble","a",7,7.7,6.4,7.2],
    ["C. Lee",5,"brown",1,0.98,"fade","goatee","",7.2,6.8,6.2,7.4],
    ["O.J. Mayo",32,"brown",1.02,1,"short","goatee","",7.4,7.5,7.6,5.8],
    ["A. Morrow",22,"brown",1.01,0.99,"fade","goatee","",6.8,8.2,5.4,5.3],
    ["R. Stuckey",3,"brown",1.02,1.1,"short","goatee","a",7.9,6.5,8,6.2],
    ["S. Brown",12,"brown",1,0.99,"fade","goatee","a",8.2,6,8.5,6.2],
    ["S. Smith",8,"brown",1.05,1.04,"short","mustache","",7.7,7.5,7.3,7.3],
    ["D. Ellis",3,"brown",1.05,1,"short","stubble","",7.2,8.2,6.7,6.7],
    ["P. Westphal",44,"light",1.02,1,"short","mustache","",8,8.2,7.5,6],
    ["V. Maxwell",11,"dark",1.02,1.04,"short","goatee","a",7.9,7,8.3,7.2],
    ["R. Pierce",22,"brown",1.04,1.02,"short","stubble","",7.4,8.2,7.2,7],
    ["B. Phills",14,"dark",1.02,1.04,"short","mustache","",7,7.4,7.4,8.8],
    ["J. Starks",3,"dark",1,1,"bald","goatee","",8,7.8,7.5,8],
    ["D. Majerle",9,"light",1.07,1.05,"short","stubble","",8,8.2,8,9],
    ["B. Scott",4,"brown",1.04,1.04,"short","mustache","",8,8.2,8.5,7.5],
    ["H. Hawkins",33,"brown",1.04,1,"short","stubble","",8,8.6,7.5,8],
    ["J. Malone",24,"brown",1.05,1.04,"short","stubble","",7.8,9,7.5,7.1],
    ["W. Free",21,"dark",1.02,1,"afro","mustache","",9,8.6,8.5,6],
    ["F. Brown",32,"dark",1.02,1,"short","mustache","",7.5,8.7,7.5,8],
    ["N. Anderson",25,"brown",1.04,1.08,"short","goatee","a",7.8,7.9,8.3,8.5],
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
    ['K. Korver',26,'light',1.08,0.95,'short','stubble','',6,10,5,6],
    ["J. Erving",6,"brown",1.16,1.05,"afro","goatee","",9,9,10,9],
    ["S. Marion",31,"brown",1.12,1.05,"short","stubble","a",9,7,9,10],
    ["R. Artest",15,"brown",1.10,1.15,"short","goatee","a",7,7,8,9],
    ["A. Iguodala",9,"brown",1.08,1.05,"bald","goatee","",8,8,8,9],
    ["R. Horry",5,"brown",1.12,1.10,"short","goatee","",7,8,8,8],
    ["T. Prince",21,"dark",1.10,0.98,"short","none","",7,8,7,9],
    ["S. Mullin",17,"light",1.09,1.00,"short","mustache","",7,10,7,7],
    ["A. Kirilenko",47,"light",1.14,1.00,"short","stubble","",8,7,8,10],
    ["R. Gay",22,"brown",1.14,1.05,"braids","goatee","",8,9,9,9],
    ["R. Lewis",7,"brown",1.13,1.00,"short","goatee","",7,9,8,7],
    ["P. Stojakovic",16,"light",1.12,1.00,"long","stubble","",6,10,8,7],
    ["K. Middleton",22,"brown",1.08,1.05,"short","full_beard","",7,9,7,8],
    ["J. Grant",9,"brown",1.13,1.02,"short","goatee","a",8,8,9,8],
    ["D. Hunter",12,"dark",1.12,1.05,"short","goatee","",7,7,8,8],
    ["F. Wagner",22,"light",1.13,1.05,"short","stubble","",8,9,8,8],
    ["K. Kuzma",18,"brown",1.12,0.98,"dreads","goatee","",8,8,9,8],
    ["J. Mashburn",24,"brown",1.11,1.10,"fade","goatee","",7,8,9,7],
    ["E. Jones",6,"brown",1.09,1.00,"short","goatee","",8,8,8,9],
    ["D. Granger",33,"brown",1.13,1.05,"short","goatee","",7,9,8,7],
    ["C. Butler",3,"brown",1.08,1.10,"short","full_beard","",7,8,8,8],
    ["P. Banchero",1,"light",1.07,1.02,"short","stubble","a",7,8,9,7],
    ["J. Williams SF",4,"tan",1.09,1.06,"afro","full_beard","",8,9,7,8],
    ["B. Miller",7,"medium",1.11,1.1,"dreads","mustache","",9,7,8,9],
    ["J. Green SF",10,"brown",1.13,1.02,"braids","none","",7,8,9,7],
    ["D. Finney-Smith",13,"dark",1.07,1.06,"buzz","goatee","a",8,9,7,8],
    ["H. Barnes",16,"light",1.09,1.1,"fade","stubble","",9,7,8,9],
    ["K. Oubre Jr.",19,"tan",1.11,1.02,"long","full_beard","",7,8,9,7],
    ["J. Johnson SF",22,"medium",1.13,1.06,"short","mustache","",8,9,7,8],
    ["T. Murphy III",25,"brown",1.07,1.1,"afro","none","a",9,7,8,9],
    ["M. Porter Jr.",28,"dark",1.09,1.02,"dreads","goatee","",7,8,9,7],
    ["A. Nesmith",31,"light",1.11,1.06,"braids","stubble","",8,9,7,8],
    ["T. Prince SF",34,"tan",1.13,1.1,"buzz","full_beard","",9,7,8,9],
    ["J. Isaac SF",37,"medium",1.07,1.02,"fade","mustache","a",7,8,9,7],
    ["J. Crowder",40,"brown",1.09,1.06,"long","none","",8,9,7,8],
    ["T. Ariza",43,"dark",1.11,1.1,"short","goatee","",9,7,8,9],
    ["M. Morris SF",46,"light",1.13,1.02,"afro","stubble","",7,8,9,7],
    ["M. Bridges SF",49,"tan",1.07,1.06,"dreads","full_beard","a",8,9,7,8],
    ["R. Gay SF",52,"medium",1.09,1.1,"braids","mustache","",9,7,8,9],
    ["R. Jefferson",55,"brown",1.11,1.02,"buzz","none","",7,8,9,7],
    ["S. Battier",58,"dark",1.13,1.06,"fade","goatee","",8,9,7,8],
    ["G. Rice",41,"brown",1.1,1.05,"short","goatee","",7,10,7,6],
    ["T. Chambers",24,"light",1.14,1.12,"long","stubble","",7,8,9,6],
    ["K. Vandeweghe",55,"light",1.12,1.02,"long","stubble","",6,10,7,5],
    ["C. Walker",25,"dark",1.08,1.05,"afro","mustache","",8,7,8,8],
    ["J. Posey",41,"brown",1.08,1.1,"short","goatee","",7,7,7,9],
    ["D. Green SF",14,"brown",1.1,1.1,"short","goatee","a",7,8,7,9],
    ["P. Arizin",11,"light",1.1,1,"short","mustache","",7,8,8,6],
    ["M. Cooper",21,"brown",1.08,1,"afro","mustache","",8,7,7,10],
    ["B. Dandridge",10,"brown",1.09,1.05,"short","mustache","",8,8,8,8],
    ["C. Maxwell",31,"brown",1.08,1.08,"short","goatee","",7,7,8,7],
  
    // International standouts and often-overlooked fan favorites
    ['Y. Watanabe',18,'light',1.11,0.94,'short','none','',7,7,6,8],
    ['L. Deng',9,'dark',1.15,1.08,'short','full_beard','',8,8,8,9],
    ['H. Turkoglu',15,'light',1.12,1.02,'short','stubble','',7,9,7,6],
    ['N. Batum',33,'brown',1.12,1.00,'short','goatee','',8,8,7,9],
    ['D. Gallinari',8,'light',1.15,1.02,'short','stubble','',6,9,8,6],
    ['D. Schrempf',11,'light',1.18,1.02,'long','stubble','',6,9,7,7],
    ['J. Childress',1,'brown',1.10,1.04,'short','goatee','',8,6,8,7],
    ['M. Pietrus',2,'dark',1.10,1.05,'short','goatee','',8,6,8,7],
    ['A. Nocioni',5,'light',1.10,1.08,'short','stubble','',7,7,8,7],
    ['D. Miles',21,'brown',1.15,1.02,'braids','goatee','a',9,5,9,7],
    ["C. Flagg",32,"light",1.16,1.02,"short","none","",9,8,9,10],
    ["S. Barnes",4,"brown",1.12,1.1,"short","goatee","a",8,7,9,9],
    ["R. Barrett",9,"brown",1.11,1.1,"short","goatee","",8,8,9,7],
    ["C. Johnson SF",23,"light",1.12,0.98,"short","stubble","",7,9,7,7],
    ["D. Brooks",9,"brown",1.08,1.14,"short","full_beard","a",7,7,8,9],
    ["J. McDaniels",3,"dark",1.11,0.98,"short","goatee","",8,7,8,9],
    ["K. Murray SF",13,"light",1.12,1.02,"short","stubble","",7,9,8,7],
    ["G. Hayward",20,"light",1.1,1.03,"short","stubble","",7,8,7,7],
    ["A. Dantley",4,"brown",1.08,1.15,"short","mustache","",7,9,7,6],
    ["R. Barry",24,"light",1.12,1.06,"long","mustache","",7,9,8,7],
    ["S. Jackson SF",3,"brown",1.08,1.1,"braids","goatee","a",8,7,8,8],
    ["C. Maggette",50,"brown",1.08,1.14,"short","goatee","",8,6,9,7],
    ["J. Wilkes",52,"brown",1.1,1,"afro","mustache","",8,8,8,8],
    ["M. Barnes SF",22,"brown",1.08,1.12,"bald","goatee","a",7,7,8,9],
    ["R. Covington",23,"brown",1.1,1.08,"short","goatee","",7,8,8,9],
    ["P. Tucker SF",17,"brown",1.05,1.12,"bald","full_beard","",6,7,6,10],
    ["V. Radmanovic",77,"light",1.15,1,"long","stubble","",6,9,7,6],
    ["D. Posey SF",41,"brown",1.08,1.1,"short","goatee","",7,7,7,9],
    ["K. Johnson SF",5,"brown",1.08,1.05,"short","stubble","",8,6,8,8],
    ["J. Vanderbilt SF",2,"dark",1.11,1.05,"braids","none","",9,5,8,9],
    ["T. Sefolosha",2,"dark",1.1,1.04,"short","stubble","",7,5.5,6,8.4],
    ["W. Chandler",21,"brown",1.12,1.08,"fade","stubble","a",7.2,6.2,7.8,6.7],
    ["J. Dudley",9,"light",1.05,1.1,"short","stubble","",5.8,7,5.8,7],
    ["A. Aminu",8,"dark",1.12,1.08,"short","goatee","a",7.8,5,7.2,7.3],
    ["K. Singler",25,"light",1.1,1.03,"short","stubble","",6.4,6.4,6.2,6],
    ["M. Dunleavy",34,"light",1.12,1.05,"short","stubble","",6,7.8,5.5,6],
    ["K. Van Horn",44,"light",1.15,1.02,"long","stubble","",7,8,7.5,7.3],
    ["S. Elliott",32,"brown",1.12,1.04,"bald","goatee","",7,8.8,7.1,7.5],
    ["B. Bowen",12,"dark",1.09,1.02,"short","none","",6.8,6.5,6.5,9.5],
    ["J. Kersey",25,"dark",1.14,1.08,"short","mustache","",8,5.8,8.4,7.8],
    ["G. Wallace",3,"brown",1.13,1.12,"short","stubble","a",8,6.2,8,8],
    ["A. McKey",4,"dark",1.1,1.08,"short","mustache","",7.4,6,7,9.1],
    ["C. Hawkins",42,"dark",1.1,1.04,"afro","mustache","",8.8,8,9,7.8],
    ["B. Cunningham",32,"light",1.1,1.08,"short","stubble","",8.2,7.8,8.7,8],
    ["C. Hagan",6,"light",1.07,1,"short","stubble","",7.6,8.4,8,8.2],
    ["B. Bradley",24,"light",1.08,0.98,"short","none","",7.5,9.8,6.3,8.8],
    ["J. Twyman",27,"light",1.07,1.02,"short","none","",8.5,8,7.5,8.5],
    ["J. Jackson SF",24,"brown",1.08,1.06,"short","goatee","",7.8,8.5,8.2,8],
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
    ['S. Kemp',40,'brown',1.16,1.15,'fade','goatee','',8,5,10,8],
    ["B. Griffin",32,"light",1.14,1.20,"short","stubble","a",9,7,10,7],
    ["A. Stoudemire",1,"brown",1.13,1.20,"short","goatee","",8,6,10,9],
    ["C. Webber",4,"brown",1.17,1.20,"short","goatee","",8,8,9,8],
    ["R. Wallace",30,"brown",1.14,1.15,"afro","goatee","",7,8,8,10],
    ["L. Aldridge",12,"brown",1.16,1.10,"short","full_beard","",6,8,8,8],
    ["C. Bosh",1,"brown",1.17,1.05,"bald","goatee","",7,9,8,9],
    ["A. Horford",42,"dark",1.12,1.15,"short","full_beard","",6,8,7,10],
    ["K. Love",42,"light",1.12,1.20,"short","full_beard","",6,9,7,7],
    ["J. Collins",20,"light",1.14,1.10,"short","stubble","",8,8,9,8],
    ["E. Mobley",4,"brown",1.18,1.10,"short","goatee","",8,7,8,10],
    ["J. Smith Jr.",10,"brown",1.15,1.05,"short","goatee","",7,8,9,9],
    ["T. Harris",12,"brown",1.12,1.10,"short","goatee","",7,8,8,7],
    ["B. Portis",9,"brown",1.13,1.15,"short","goatee","h",7,7,9,8],
    ["K. Anderson",5,"dark",1.10,1.10,"short","goatee","",6,7,7,9],
    ["J. O'Neal",7,"brown",1.17,1.15,"fade","goatee","",7,7,9,10],
    ["A. McDyess",24,"brown",1.16,1.15,"bald","goatee","",8,7,9,9],
    ["D. Green",23,"brown",1.08,1.15,"short","goatee","a",7,7,7,10],
    ["A. Jamison",4,"brown",1.13,1.10,"short","goatee","",8,8,9,8],
    ["P. Millsap",4,"dark",1.10,1.15,"short","full_beard","",7,8,8,10],
    ["K. Willis",42,"brown",1.16,1.25,"bald","goatee","",6,6,9,8],
    ["E. Brand",1,"tan",1.12,1.08,"short","stubble","a",6,7,10,8],
    ["A. Jamison PF",4,"medium",1.15,1.13,"afro","full_beard","",7,8,8,9],
    ["L. Odom",7,"brown",1.17,1.18,"dreads","mustache","",8,6,9,10],
    ["A. Kirilenko PF",10,"dark",1.2,1.08,"braids","none","",6,7,10,8],
    ["J. Smith PF",13,"light",1.12,1.13,"buzz","goatee","a",7,8,8,9],
    ["T. Chandler PF",16,"tan",1.15,1.18,"fade","stubble","",8,6,9,10],
    ["P. Millsap PF",19,"medium",1.17,1.08,"long","full_beard","",6,7,10,8],
    ["D. Green PF",22,"brown",1.2,1.13,"short","mustache","",7,8,8,9],
    ["J. Green PF",25,"dark",1.12,1.18,"afro","none","a",8,6,9,10],
    ["K. Olynyk",28,"light",1.15,1.08,"dreads","goatee","",6,7,10,8],
    ["T. Gibson",31,"tan",1.17,1.13,"braids","stubble","",7,8,8,9],
    ["B. Clarke",34,"medium",1.2,1.18,"buzz","full_beard","",8,6,9,10],
    ["J. Vanderbilt",37,"brown",1.12,1.08,"fade","mustache","a",6,7,10,8],
    ["N. Reid",40,"dark",1.15,1.13,"long","none","",7,8,8,9],
    ["O. Toppin",43,"light",1.17,1.18,"short","goatee","",8,6,9,10],
    ["P. Williams PF",46,"tan",1.2,1.08,"afro","stubble","",6,7,10,8],
    ["A. Sengun",49,"medium",1.12,1.13,"dreads","full_beard","a",7,8,8,9],
    ["J. Isaac PF",52,"brown",1.15,1.18,"braids","mustache","",8,6,9,10],
    ["C. Anthony PF",55,"dark",1.17,1.08,"buzz","none","",6,7,10,8],
    ["A. Griffin",58,"light",1.2,1.13,"fade","goatee","",7,8,8,9],
    ["E. Hayes",11,"brown",1.15,1.15,"afro","mustache","",6,6,9,9],
    ["B. Pettit",9,"light",1.14,1.1,"short","mustache","",7,8,9,7],
    ["J. Lucas",16,"light",1.13,1.12,"short","none","",6,7,8,8],
    ["C. Boozer",5,"brown",1.12,1.18,"short","goatee","",6,7,9,7],
    ["Z. Randolph",50,"brown",1.12,1.25,"short","full_beard","",5,6,9,8],
    ["L. Johnson",2,"brown",1.1,1.18,"short","goatee","",7,7,9,8],
    ["H. Grant",54,"brown",1.15,1.1,"short","goatee","",7,5,8,10],
    ["D. West",30,"brown",1.13,1.12,"short","goatee","",6,7,8,8],
    ["D. Coleman",44,"brown",1.15,1.18,"short","goatee","",6,7,9,8],
    ["T. Kukoc",7,"light",1.14,1.05,"short","stubble","",7,9,8,7],
  
    // International standouts and often-overlooked fan favorites
    ['Y. Jianlian',9,'light',1.20,0.98,'short','none','',7,8,8,8],
    ['W. Zhizhi',16,'light',1.21,1.00,'short','none','',5,8,6,6],
    ['L. Scola',4,'light',1.12,1.07,'short','stubble','',5,7,8,7],
    ['B. Diaw',32,'brown',1.13,1.14,'short','goatee','',6,7,7,7],
    ['Nene',42,'brown',1.15,1.18,'bald','full_beard','',6,5,8,8],
    ['S. Ibaka',9,'dark',1.16,1.10,'short','goatee','',7,7,9,9],
    ['C. Andersen',11,'light',1.15,1.08,'dreads','goatee','',6,5,8,9],
    ['U. Haslem',40,'brown',1.10,1.15,'bald','goatee','',5,4,7,8],
    ['A. Harrington',7,'brown',1.13,1.18,'bald','goatee','',6,8,8,6],
    ['J.J. Hickson',21,'brown',1.14,1.15,'short','goatee','',8,4,9,7],
    ["J. Johnson PF",1,"brown",1.12,1.08,"short","stubble","",8,8,9,8],
    ["T. Harris PF",12,"brown",1.12,1.1,"short","goatee","",7,8,8,7],
    ["T. Lyles",41,"brown",1.12,1.05,"short","stubble","",7,8,8,7],
    ["P. Washington",25,"brown",1.12,1.12,"short","stubble","a",8,7,9,8],
    ["C. Laettner",32,"light",1.14,1.08,"short","stubble","",7,8,8,7],
    ["D. DeBusschere",22,"light",1.1,1.1,"short","mustache","",7,7,7,9],
    ["M. Harrell",5,"brown",1.1,1.16,"short","goatee","a",8,6,9,7],
    ["K. Martin PF",6,"brown",1.12,1.2,"short","goatee","",8,6,9,8],
    ["M. Morris PF",8,"brown",1.12,1.14,"short","full_beard","",6,8,7,8],
    ["J. Williams PF",6,"brown",1.14,1.16,"short","goatee","",6,4,9,9],
    ["L. Nance",22,"brown",1.13,1.1,"short","stubble","",8,6,9,9],
    ["L. Nance Jr.",22,"brown",1.12,1.05,"short","full_beard","",9,7,9,9],
    ["C. Hayes PF",44,"brown",1.06,1.16,"bald","goatee","",5,4,6,10],
    ["C. Villanueva",31,"dark",1.14,1.08,"bald","goatee","",6,8,8,5],
    ["J. Sullinger",7,"brown",1.1,1.2,"short","full_beard","",5,7,8,7],
    ["D. Favors PF",15,"brown",1.15,1.12,"short","goatee","",7,5,9,9],
    ["P. Patterson",54,"brown",1.12,1.12,"short","goatee","",6,8,7,8],
    ["S. Williams PF",32,"brown",1.14,1.14,"short","none","",5,6,8,9],
    ["R. Evans PF",30,"brown",1.08,1.2,"bald","none","",5,2,7,9],
    ["C. Williamson PF",23,"brown",1.12,1.17,"bald","goatee","",6,6,9,8],
    ["C. Frye",8,"tan",1.16,1.12,"short","stubble","",5.4,8.4,6.4,6.1],
    ["M. Williams PF",2,"light",1.16,1.08,"short","stubble","",6.9,6.7,7.4,6.9],
    ["A. Johnson PF",15,"dark",1.1,1.15,"fade","full_beard","a",7.2,4.5,7.2,8],
    ["R. Anderson",33,"light",1.16,1.08,"short","stubble","",5.4,8.8,6.6,5.8],
    ["D. Gooden",0,"brown",1.15,1.2,"bald","goatee","",5.7,5.3,8,6.7],
    ["C. Landry",7,"brown",1.14,1.13,"bald","goatee","a",6.7,5.3,8.2,6.3],
    ["A. Tolliver",43,"brown",1.12,1.1,"short","goatee","",6.2,7.5,6.1,6.4],
    ["B. Williams",52,"brown",1.15,1.16,"bald","mustache","",6.8,4.8,8.4,8.5],
    ["T. Cummings",34,"brown",1.15,1.2,"short","mustache","",7.1,6,9,7],
    ["C. Oakley",34,"brown",1.12,1.24,"bald","goatee","a",6.6,4,7.8,9],
    ["B. Jones",24,"dark",1.12,1.08,"short","mustache","",7.5,5,7.5,9.5],
    ["M. Lucas",20,"brown",1.13,1.18,"short","mustache","",7.5,4.2,8.5,8],
    ["C. Robinson",3,"dark",1.16,1.08,"short","goatee","",7,7,7.8,7.8],
    ["A. Walker",8,"dark",1.1,1.2,"bald","goatee","a",8,7.5,8.5,7.2],
    ["T. Heinsohn",15,"light",1.13,1.08,"short","mustache","",7.4,7.6,8.2,8.6],
    ["S. Abdur-Rahim PF",3,"brown",1.14,1.1,"short","goatee","",8.1,7.2,9,7.6],
    ["C. Gatling",29,"brown",1.12,1.18,"bald","goatee","",7.8,7,9,7.8],
    ["O. Thorpe",33,"brown",1.13,1.18,"short","mustache","",7.4,6,8.5,9],
    ["V. Baker",42,"brown",1.14,1.18,"short","stubble","",7.2,7.7,8.7,8],
    ["D. Manning PF",25,"brown",1.13,1.1,"bald","goatee","",8.4,7.2,9,7.5],
    ["G. McGinnis",30,"brown",1.13,1.2,"short","mustache","",7.7,7,9,8.4],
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
    ['A. Sabonis',11,'light',1.24,1.25,'short','none','',5,8,8,8],
    ["Y. Ming",11,"light",1.28,1.25,"short","none","",6,9,10,10],
    ["M. Gasol",33,"light",1.18,1.25,"short","full_beard","",5,8,8,10],
    ["T. Chandler",6,"brown",1.22,1.10,"short","none","",7,2,8,10],
    ["D. Howard",12,"brown",1.20,1.25,"short","goatee","a",9,6,10,10],
    ["D. Mutombo",55,"dark",1.21,1.15,"short","mustache","",5,2,8,10],
    ["A. Mourning",33,"brown",1.16,1.20,"short","mustache","",6,4,8,10],
    ["A. Drummond",0,"brown",1.18,1.25,"short","goatee","",6,3,10,9],
    ["J. Valanciunas",17,"light",1.20,1.25,"short","full_beard","",5,7,8,8],
    ["B. Lopez",11,"light",1.22,1.15,"short","full_beard","",5,9,8,9],
    ["N. Vucevic",9,"light",1.18,1.20,"short","full_beard","",5,8,8,7],
    ["I. Zubac",40,"light",1.21,1.25,"short","full_beard","",5,4,8,9],
    ["C. Capela",15,"dark",1.19,1.15,"short","none","",6,2,9,9],
    ["N. Claxton",33,"brown",1.17,1.08,"short","goatee","",8,3,9,9],
    ["M. Robinson",23,"brown",1.23,1.15,"fade","goatee","",7,2,9,10],
    ["J. Nurkic",27,"light",1.20,1.28,"short","full_beard","",5,7,8,8],
    ["S. Adams",12,"light",1.18,1.25,"long","full_beard","",5,3,8,10],
    ["R. Parish",0,"brown",1.19,1.18,"short","mustache","",6,5,9,9],
    ["B. Wallace",3,"dark",1.17,1.20,"bald","goatee","",8,1,8,10],
    ["A. Bogut",6,"light",1.22,1.20,"short","stubble","",5,6,8,10],
    ["D. Cousins",15,"brown",1.18,1.25,"short","full_beard","a",7,9,10,10],
    ["A. Kessler",1,"medium",1.17,1.12,"short","stubble","a",5,6,10,8],
    ["W. Carter Jr.",4,"brown",1.19,1.17,"afro","full_beard","",6,7,8,9],
    ["M. Williams C",7,"dark",1.22,1.22,"dreads","mustache","",7,5,9,10],
    ["N. Richards",10,"light",1.24,1.12,"braids","none","",5,6,10,8],
    ["Z. Collins",13,"tan",1.17,1.17,"buzz","goatee","a",6,7,8,9],
    ["D. Gafford",16,"medium",1.19,1.22,"fade","stubble","",7,5,9,10],
    ["I. Stewart",19,"brown",1.22,1.12,"long","full_beard","",5,6,10,8],
    ["J. Duren",22,"dark",1.24,1.17,"short","mustache","",6,7,8,9],
    ["O. Okongwu",25,"light",1.17,1.22,"afro","none","a",7,5,9,10],
    ["P. Achiuwa",28,"tan",1.19,1.12,"dreads","goatee","",5,6,10,8],
    ["K. Looney",31,"medium",1.22,1.17,"braids","stubble","",6,7,8,9],
    ["B. Zubac",34,"brown",1.24,1.22,"buzz","full_beard","",7,5,9,10],
    ["R. Williams III",37,"dark",1.17,1.12,"fade","mustache","a",5,6,10,8],
    ["J. McGee",40,"light",1.19,1.17,"long","none","",6,7,8,9],
    ["S. Dalembert",43,"tan",1.22,1.22,"short","goatee","",7,5,9,10],
    ["T. Ratliff",46,"medium",1.24,1.12,"afro","stubble","",5,6,10,8],
    ["A. Mourning C",49,"brown",1.17,1.17,"dreads","full_beard","a",6,7,8,9],
    ["J. Howard C",52,"dark",1.19,1.22,"braids","mustache","",7,5,9,10],
    ["B. Lopez C",55,"light",1.22,1.12,"buzz","none","",5,6,10,8],
    ["M. Plumlee",58,"tan",1.24,1.17,"fade","goatee","",6,7,8,9],
    ["V. Divac",21,"light",1.2,1.18,"short","full_beard","",5,7,8,8],
    ["R. Smits",45,"light",1.25,1.12,"short","stubble","",5,8,8,8],
    ["B. Daugherty",43,"light",1.18,1.22,"short","stubble","",5,6,8,8],
    ["A. Bynum",17,"brown",1.22,1.25,"afro","goatee","",6,5,10,8],
    ["M. Camby",23,"brown",1.2,1.1,"short","goatee","",7,3,8,10],
    ["M. Okur",13,"light",1.18,1.12,"short","stubble","",5,9,8,7],
    ["A. Jefferson",25,"brown",1.18,1.25,"short","goatee","",5,6,9,8],
    ["Z. Ilgauskas",11,"light",1.26,1.15,"short","stubble","",4,7,8,9],
    ["B. Laimbeer",40,"light",1.18,1.18,"short","mustache","",5,7,8,9],
    ["A. Gilmore",53,"brown",1.24,1.22,"afro","mustache","",6,3,10,10],
  
    // International standouts and often-overlooked fan favorites
    ['H. Seung-jin',5,'light',1.28,1.16,'short','none','',3,1,5,5],
    ['Z. Qi',9,'light',1.26,0.98,'short','none','',6,6,7,8],
    ['M. Gortat',13,'light',1.22,1.12,'short','full_beard','',5,4,7,8],
    ['A. Varejao',17,'light',1.15,1.12,'afro','stubble','',6,3,7,8],
    ['N. Pekovic',14,'light',1.21,1.22,'short','full_beard','',4,2,9,8],
    ['O. Asik',3,'light',1.22,1.08,'short','stubble','',5,1,6,8],
    ['K. Koufos',41,'light',1.19,1.08,'short','stubble','',5,3,7,7],
    ['C. Kaman',9,'light',1.20,1.10,'long','full_beard','',4,4,7,6],
    ['G. Oden',20,'brown',1.22,1.18,'short','goatee','',4,2,9,8],
    ['R. Hibbert',55,'dark',1.23,1.08,'short','mustache','',4,5,7,8],
    ["J. Noah",13,"brown",1.15,1.1,"afro","full_beard","",7,4,8,10],
    ["D. Jordan C",6,"brown",1.22,1.2,"short","goatee","",8,2,10,10],
    ["W. Unseld",41,"brown",1.12,1.25,"bald","mustache","",6,6,8,10],
    ["W. Reed",19,"brown",1.16,1.16,"bald","goatee","",6,5,9,10],
    ["J. Sikma",43,"light",1.2,1.1,"short","mustache","",6,8,8,8],
    ["E. Okafor",50,"brown",1.18,1.16,"short","goatee","",6,4,8,9],
    ["A. Baynes",46,"light",1.18,1.18,"short","stubble","",5,5,8,8],
    ["M. Bamba",5,"dark",1.24,0.98,"short","goatee","",7,7,9,8],
    ["J. Poeltl",25,"light",1.21,1.16,"short","stubble","",6,4,8,9],
    ["D. Theis",27,"light",1.16,1.08,"short","stubble","",6,7,7,8],
    ["B. Marjanovic",51,"light",1.28,1.25,"long","full_beard","",4,7,8,7],
    ["R. Lopez",15,"light",1.22,1.12,"short","full_beard","",5,8,8,8],
    ["Z. Pachulia",27,"light",1.15,1.18,"short","stubble","",4,6,7,8],
    ["J. Henson",31,"brown",1.2,1.02,"dreads","none","",7,4,8,9],
    ["E. Kanter",11,"light",1.17,1.22,"short","full_beard","",5,7,9,7],
    ["N. Thurmond",42,"brown",1.2,1.18,"afro","mustache","",7,3,9,10],
    ["R. LaFrentz",45,"light",1.22,1.05,"short","stubble","",5,8,8,8],
    ["T. Thompson C",13,"brown",1.15,1.2,"short","goatee","",7,4,9,8],
    ["J. Thompson C",1,"light",1.17,1.18,"short","stubble","",5,6,8,7],
    ["K. Perkins C",5,"brown",1.15,1.22,"short","full_beard","",4,4,8,10],
    ["B. Haywood",33,"dark",1.2,1.2,"short","goatee","",5,1.8,7.4,8],
    ["S. Hawes",31,"light",1.19,1.15,"long","stubble","",5.7,7,7,6.3],
    ["T. Splitter",22,"light",1.2,1.25,"short","stubble","",5.5,3.5,7.5,8.2],
    ["G. Monroe",10,"dark",1.18,1.25,"short","full_beard","",5.8,5,8.5,6.6],
    ["J. Collins C",98,"light",1.19,1.2,"short","stubble","",4.8,2,6.8,8.2],
    ["J. Przybilla",10,"light",1.21,1.22,"short","none","",4.8,2,7.5,8.2],
    ["A. Adams",33,"light",1.16,1.12,"short","stubble","",6.8,7,8.2,8],
    ["W. Embry",23,"dark",1.16,1.16,"short","mustache","",5.8,3.5,8.2,8.8],
    ["S. Nater",31,"light",1.18,1.12,"short","none","",5.8,4.2,8.3,8],
    ["R. Seikaly",4,"tan",1.19,1.15,"short","stubble","",6.2,7.1,8.2,7.3],
    ["O. Polynice",0,"brown",1.18,1.2,"bald","mustache","",5.8,3.5,7.8,8.6],
    ["G. Muresan",77,"light",1.28,1.3,"short","stubble","",4.2,1.5,8.5,9.2],
    ["D. Cowens",18,"light",1.15,1.15,"short","stubble","",7.2,4.2,8.8,9.4],
    ["B. Lanier",16,"dark",1.17,1.22,"short","mustache","",7.4,7.4,9,8.8],
    ["R. Sampson",50,"light",1.24,1.1,"short","stubble","",8,7.5,9.1,8.4],
    ["D. Dawkins",53,"dark",1.2,1.28,"afro","mustache","",7.3,3,9.8,8.7],
    ["W. Bellamy",8,"dark",1.21,1.2,"short","mustache","",7.5,4,9.1,8.5],
    ["Z. Beaty",31,"brown",1.18,1.2,"short","mustache","",7,4,8.5,9.4],
  ]
};

type SignatureLook = {
  skinTone?: SkinTone;
  hairStyle?: HairStyle;
  beardStyle?: BeardStyle;
  hairColor: string;
  hairAccentColor: string;
  facialHairColor: string;
  headbandColor?: string;
  headShape: HeadShape;
  browStyle?: BrowStyle;
  headband?: boolean;
  armSleeve?: boolean;
  armTattoos?: boolean;
  wristbands?: boolean;
  goggles?: boolean;
};

// Player-by-player visual direction based on public player portraits.
// Historic players use a recognizable career-era look; modern players use
// their commonly seen profile-photo appearance rather than one game uniform.
const SIGNATURE_LOOKS: Record<string, SignatureLook> = {
  'C. Flagg': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#8a5b35', hairAccentColor: '#c99562', facialHairColor: '#987657', headShape: 'long' },
  'Y. Kawamura': { hairStyle: 'short', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#30211d', headShape: 'round' },
  'S. Curry': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#352821', hairAccentColor: '#76523b', facialHairColor: '#49352d', headShape: 'round', wristbands: true },
  'L. Doncic': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#76533a', hairAccentColor: '#a77a55', facialHairColor: '#59402f', headShape: 'square', browStyle: 'heavy' },
  'C. Paul': { hairStyle: 'fade', beardStyle: 'stubble', hairColor: '#17171b', hairAccentColor: '#55515a', facialHairColor: '#17171b', headShape: 'round', wristbands: true },
  'J. Morant': { hairStyle: 'dreads', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#5c4638', facialHairColor: '#211a1b', headShape: 'round', headband: false, armTattoos: true },
  'R. Westbrook': { hairStyle: 'fade', beardStyle: 'none', hairColor: '#16151a', hairAccentColor: '#514047', facialHairColor: '#211b1d', headShape: 'square', wristbands: true },
  'D. Lillard': { hairStyle: 'fade', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#4c3b33', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'K. Irving': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#554139', facialHairColor: '#21191a', headShape: 'round', armTattoos: true },
  'T. Young': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#79583d', hairAccentColor: '#a7835f', facialHairColor: '#70503b', headShape: 'long' },
  'S. Gilgeous-Alexander': { hairStyle: 'braids', beardStyle: 'goatee', hairColor: '#151419', hairAccentColor: '#4c3831', facialHairColor: '#1d1719', headShape: 'long', headband: true, headbandColor: '#f5f0e5', armTattoos: true },
  'J. Holiday': { hairStyle: 'braids', beardStyle: 'full_beard', hairColor: '#171519', hairAccentColor: '#52413a', facialHairColor: '#211a1c', headShape: 'square', headband: true, headbandColor: '#f5f0e5', wristbands: true },
  'D. Fox': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#151419', hairAccentColor: '#56443b', facialHairColor: '#211b1c', headShape: 'round', armTattoos: true },
  'J. Harden': { hairStyle: 'bald', beardStyle: 'full_beard', hairColor: '#18171a', hairAccentColor: '#514039', facialHairColor: '#21191a', headShape: 'round', armTattoos: true },
  'M. Johnson': { hairStyle: 'short', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#4d3a32', facialHairColor: '#1d1718', headShape: 'square' },
  'M. Smart': { hairStyle: 'braids', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'T. Rozier': { hairStyle: 'buzz', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'A. Hardaway': { hairStyle: 'buzz', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'J. Rose': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'C. Billups': { hairStyle: 'bald', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#82766a', headShape: 'round' },
  'K. Walker': { hairStyle: 'buzz', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'D. Waiters': { hairStyle: 'buzz', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', armTattoos: true },
  'C. Thomas SG': { hairStyle: 'braids', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'A. Afflalo': { hairStyle: 'bald', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'J. Smith SG': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'B. Rush SG': { hairStyle: 'braids', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', armTattoos: true },
  'E. Turner SG': { hairStyle: 'afro', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'H. Greer': { hairStyle: 'short', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'W. Davis SG': { hairStyle: 'short', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'C. Mobley': { hairStyle: 'short', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'B. Gordon': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'M. Beasley': { hairStyle: 'afro', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', armTattoos: true },
  'J. Poole': { hairStyle: 'afro', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', armTattoos: true },
  'J. Dumars': { hairStyle: 'short', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'R. Hamilton': { hairStyle: 'bald', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long', headband: true, headbandColor: '#b82d36' },
  'J. Richardson': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'L. Williams': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', armTattoos: true },
  'J. Crawford': { hairStyle: 'short', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', armTattoos: true },
  'B. Roy': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'M. Richmond': { hairStyle: 'bald', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'M. Redd': { hairStyle: 'bald', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'J. Terry': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', headband: true, headbandColor: '#f5f0e5', armTattoos: true },
  'D. Sprewell': { hairStyle: 'braids', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'J. Stackhouse': { hairStyle: 'bald', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'M. Ginobili': { hairStyle: 'bald', beardStyle: 'stubble', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'long' },
  'Y. Watanabe': { hairStyle: 'short', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'J. Childress': { hairStyle: 'afro', beardStyle: 'goatee', hairColor: '#111116', hairAccentColor: '#51434a', facialHairColor: '#171519', headShape: 'round' },
  'A. Nocioni': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'long' },
  'K. Kuzma': { hairStyle: 'buzz', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'T. Prince SF': { hairStyle: 'short', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long' },
  'L. Deng': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'D. Schrempf': { hairStyle: 'short', beardStyle: 'none', hairColor: '#b18b65', hairAccentColor: '#e1c08a', facialHairColor: '#8d704f', headShape: 'long' },
  'M. Pietrus': { hairStyle: 'buzz', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'D. Miles': { hairStyle: 'bald', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', headband: true, headbandColor: '#f5f0e5', armTattoos: true },
  'C. Walker': { hairStyle: 'afro', beardStyle: 'mustache', hairColor: '#111116', hairAccentColor: '#51434a', facialHairColor: '#171519', headShape: 'square' },
  'P. Arizin': { hairStyle: 'short', beardStyle: 'none', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'square' },
  'M. Cooper': { hairStyle: 'buzz', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'C. Maxwell': { hairStyle: 'bald', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'H. Turkoglu': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'long' },
  'N. Batum': { hairStyle: 'buzz', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long' },
  'D. Gallinari': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#76533a', hairAccentColor: '#b18b65', facialHairColor: '#59402f', headShape: 'long' },
  'T. Chambers': { hairStyle: 'short', beardStyle: 'none', hairColor: '#76533a', hairAccentColor: '#b18b65', facialHairColor: '#59402f', headShape: 'long' },
  'K. Vandeweghe': { hairStyle: 'short', beardStyle: 'none', hairColor: '#98724d', hairAccentColor: '#c9a575', facialHairColor: '#80654c', headShape: 'long' },
  'B. Dandridge': { hairStyle: 'short', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'J. Posey': { hairStyle: 'bald', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'K. Oubre Jr.': { hairStyle: 'afro', beardStyle: 'goatee', hairColor: '#743c2c', hairAccentColor: '#b96d4e', facialHairColor: '#211a1b', headShape: 'round', armTattoos: true },
  'T. Murphy III': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'M. Porter Jr.': { skinTone: 'tan', hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long' },
  'A. Nesmith': { hairStyle: 'braids', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'J. Isaac SF': { hairStyle: 'afro', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long', armTattoos: true },
  'J. Crowder': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', headband: true, headbandColor: '#f5f0e5', armTattoos: true },
  'T. Ariza': { hairStyle: 'dreads', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', armTattoos: true },
  'S. Battier': { hairStyle: 'buzz', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'J. Mashburn': { hairStyle: 'buzz', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'E. Jones': { hairStyle: 'short', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'D. Granger': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'C. Butler': { hairStyle: 'bald', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', armTattoos: true },
  'B. Miller': { hairStyle: 'afro', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'D. Finney-Smith': { hairStyle: 'braids', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', armTattoos: true },
  'H. Barnes': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'J. Erving': { hairStyle: 'afro', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'S. Marion': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', armTattoos: true },
  'R. Artest': { hairStyle: 'buzz', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', armTattoos: true },
  'A. Iguodala': { hairStyle: 'bald', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'D. Harper': { hairStyle: 'short', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'G. Dragic': { skinTone: 'light', hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'square' },
  'T. Prince': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'S. Mullin': { hairStyle: 'short', beardStyle: 'none', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'square' },
  'A. Kirilenko': { hairStyle: 'long', beardStyle: 'none', hairColor: '#c6a06b', hairAccentColor: '#f0d19b', facialHairColor: '#98764d', headShape: 'long' },
  'R. Gay': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'R. Lewis': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'P. Stojakovic': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#76533a', hairAccentColor: '#b18b65', facialHairColor: '#59402f', headShape: 'long' },
  'K. Middleton': { hairStyle: 'buzz', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long' },
  'D. Hunter': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'T. Burke': { hairStyle: 'dreads', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', armTattoos: true },
  'J. Flynn': { hairStyle: 'buzz', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'J. Williams PG': { hairStyle: 'short', beardStyle: 'none', hairColor: '#76533a', hairAccentColor: '#b18b65', facialHairColor: '#59402f', headShape: 'long', armTattoos: true },
  'O. Robertson': { hairStyle: 'short', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', browStyle: 'heavy' },
  'W. Frazier': { hairStyle: 'afro', beardStyle: 'mustache', hairColor: '#111116', hairAccentColor: '#51434a', facialHairColor: '#171519', headShape: 'square' },
  'S. Marbury': { hairStyle: 'bald', beardStyle: 'goatee', hairColor: '#111116', hairAccentColor: '#51434a', facialHairColor: '#171519', headShape: 'round', armTattoos: true },
  'B. Jennings': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', armTattoos: true },
  'T. McConnell': { hairStyle: 'short', beardStyle: 'none', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'round' },
  'G. Hill': { hairStyle: 'buzz', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'D. Williams': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'round' },
  'J. Wall': { hairStyle: 'fade', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'J. Kidd': { hairStyle: 'bald', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long' },
  'D. Green': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'D. Green PF': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'M. Robinson': { hairStyle: 'afro', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', headband: true, headbandColor: '#f5f0e5' },
  'N. Claxton': { hairStyle: 'dreads', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long', armTattoos: true },
  'J. Grant': { hairStyle: 'dreads', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long', armTattoos: true },
  'S. Adams': { hairStyle: 'long', beardStyle: 'full_beard', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'square', armTattoos: true },
  'B. Clarke': { hairStyle: 'dreads', beardStyle: 'goatee', hairColor: '#76533a', hairAccentColor: '#b18b65', facialHairColor: '#59402f', headShape: 'round', armTattoos: true },
  'C. Bosh': { hairStyle: 'buzz', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long' },
  'N. Reid': { hairStyle: 'dreads', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long' },
  'C. Capela': { hairStyle: 'buzz', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'A. Horford': { hairStyle: 'buzz', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long' },
  'N. Vucevic': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'long' },
  'T. Harris': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'K. Love': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#98724d', hairAccentColor: '#c9a575', facialHairColor: '#80654c', headShape: 'round' },
  'D. Robinson SG': { hairStyle: 'short', beardStyle: 'none', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'long' },
  'J. Hart': { hairStyle: 'braids', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', headband: true, headbandColor: '#f06a2b' },
  'B. Hield': { hairStyle: 'braids', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', headband: true, headbandColor: '#111116' },
  'M. Monk': { hairStyle: 'afro', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', armTattoos: true },
  'A. Simons': { hairStyle: 'afro', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', armTattoos: true },
  'B. Herro': { hairStyle: 'buzz', beardStyle: 'goatee', hairColor: '#6f503a', hairAccentColor: '#a17a55', facialHairColor: '#59402f', headShape: 'long' },
  'D. DiVincenzo': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#76533a', hairAccentColor: '#b18b65', facialHairColor: '#59402f', headShape: 'round' },
  'J. Murray': { hairStyle: 'afro', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'T. Maxey': { hairStyle: 'braids', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'D. White': { hairStyle: 'bald', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'C. Sexton': { hairStyle: 'afro', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'F. VanVleet': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', armTattoos: true },
  'J. Giddey': { skinTone: 'light', hairStyle: 'long', beardStyle: 'none', hairColor: '#76533a', hairAccentColor: '#b18b65', facialHairColor: '#59402f', headShape: 'long' },
  'T. Parker': { hairStyle: 'buzz', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'K. Lowry': { hairStyle: 'afro', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'B. Simmons': { hairStyle: 'afro', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long' },
  'T. Haliburton': { hairStyle: 'afro', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'J. Brunson': { hairStyle: 'braids', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'D. Garland': { hairStyle: 'braids', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'D. Garland PG': { hairStyle: 'braids', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'C. Cunningham': { hairStyle: 'afro', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'B. Davis': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round', headband: true, headbandColor: '#f5f0e5' },
  'M. Bibby': { hairStyle: 'short', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'G. Arenas': { hairStyle: 'short', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'S. Francis': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'K. Johnson': { hairStyle: 'short', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long' },
  'S. Cassell': { hairStyle: 'bald', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'M. Bogues': { hairStyle: 'short', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'M. Price': { hairStyle: 'short', beardStyle: 'none', hairColor: '#8a674b', hairAccentColor: '#c09a70', facialHairColor: '#806149', headShape: 'round' },
  'T. Hardaway PG': { hairStyle: 'bald', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'P. Hardaway': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long' },
  'M. Conley': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'R. Rubio': { hairStyle: 'long', beardStyle: 'full_beard', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'long' },
  'D. Williams PG': { skinTone: 'medium', hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'round' },
  'M. Bridges SF': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long' },
  'J. Williams SF': { hairStyle: 'braids', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long', armTattoos: true },
  'P. Banchero': { hairStyle: 'braids', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', headband: true, headbandColor: '#17151a', armTattoos: true },
  'F. Wagner': { hairStyle: 'middle_part', beardStyle: 'stubble', hairColor: '#62432f', hairAccentColor: '#a17a55', facialHairColor: '#59402f', headShape: 'long' },
  'R. Wallace': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', headband: true, headbandColor: '#f5f0e5', armTattoos: true },
  'B. Griffin': { hairStyle: 'short', beardStyle: 'none', hairColor: '#8f5836', hairAccentColor: '#c68b5b', facialHairColor: '#987657', headShape: 'round' },
  'C. Holmgren': { hairStyle: 'long', beardStyle: 'none', hairColor: '#98764d', hairAccentColor: '#d3b17d', facialHairColor: '#80654c', headShape: 'long' },

  'I. Thomas': { hairStyle: 'buzz', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#4f3d33', facialHairColor: '#20191a', headShape: 'round', headband: true, headbandColor: '#f5f0e5' },
  'S. Nash': { hairStyle: 'short', beardStyle: 'none', hairColor: '#a77d54', hairAccentColor: '#d2aa7b', facialHairColor: '#9a795d', headShape: 'long' },
  'J. Stockton': { hairStyle: 'short', beardStyle: 'none', hairColor: '#8a674b', hairAccentColor: '#c09a70', facialHairColor: '#806149', headShape: 'square' },
  'A. Iverson': { hairStyle: 'braids', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#59443b', facialHairColor: '#21191b', headShape: 'round', headband: true, headbandColor: '#f4f0e6', armTattoos: true, wristbands: true },
  'D. Rose': { hairStyle: 'braids', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#201a1c', headShape: 'round', armTattoos: true },
  'R. Rondo': { hairStyle: 'buzz', beardStyle: 'none', hairColor: '#111116', hairAccentColor: '#51434a', facialHairColor: '#171519', headShape: 'long' },
  'G. Payton': { hairStyle: 'buzz', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#5a4639', facialHairColor: '#20191a', headShape: 'square' },

  'D. Booker': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#201a19', hairAccentColor: '#60463a', facialHairColor: '#251c1b', headShape: 'square' },
  'J. Green SG': { hairStyle: 'braids', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'D. Mitchell': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#564338', facialHairColor: '#20191a', headShape: 'round', armTattoos: true },
  'B. Beal': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#20191b', headShape: 'round', headband: true, headbandColor: '#f5f0e5' },
  'A. Edwards': { hairStyle: 'short', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#59453b', facialHairColor: '#20191b', headShape: 'square', armTattoos: true },
  'Z. LaVine': { hairStyle: 'fade', beardStyle: 'full_beard', hairColor: '#211a18', hairAccentColor: '#6a4935', facialHairColor: '#49352d', headShape: 'long' },
  'J. Brown': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#59443b', facialHairColor: '#21191b', headShape: 'square', armTattoos: true },
  'P. George': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#544239', facialHairColor: '#211a1b', headShape: 'long', armTattoos: true },
  'K. Thompson': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#3b2b25', hairAccentColor: '#73543d', facialHairColor: '#3d2e28', headShape: 'square' },
  'D. DeRozan': { hairStyle: 'braids', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#594338', facialHairColor: '#211a1b', headShape: 'long', armTattoos: true },
  'C. McCollum': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#1e1918', hairAccentColor: '#68503b', facialHairColor: '#281e1c', headShape: 'round' },
  'M. Jordan': { hairStyle: 'bald', beardStyle: 'none', hairColor: '#1a1716', hairAccentColor: '#56453a', facialHairColor: '#2b201b', headShape: 'square', browStyle: 'heavy', wristbands: true },
  'K. Bryant': { hairStyle: 'bald', beardStyle: 'goatee', hairColor: '#17161a', hairAccentColor: '#51413a', facialHairColor: '#20191a', headShape: 'square', browStyle: 'heavy' },
  'D. Wade': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#524039', facialHairColor: '#21191a', headShape: 'square', armTattoos: true, wristbands: true },
  'R. Miller': { hairStyle: 'buzz', beardStyle: 'none', hairColor: '#211c1a', hairAccentColor: '#665044', facialHairColor: '#211c1a', headShape: 'long' },
  'R. Allen': { hairStyle: 'buzz', beardStyle: 'none', hairColor: '#191719', hairAccentColor: '#5a453a', facialHairColor: '#211a1b', headShape: 'square' },
  'A. Ginobili': { hairStyle: 'bald', beardStyle: 'stubble', hairColor: '#49352b', hairAccentColor: '#8c684c', facialHairColor: '#594033', headShape: 'long' },
  'T. McGrady': { hairStyle: 'short', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#594338', facialHairColor: '#211a1b', headShape: 'long' },
  'V. Carter': { hairStyle: 'bald', beardStyle: 'none', hairColor: '#16151a', hairAccentColor: '#544139', facialHairColor: '#20191a', headShape: 'square' },
  'C. Drexler': { hairStyle: 'bald', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#574338', facialHairColor: '#211a1b', headShape: 'square' },
  'P. Maravich': { hairStyle: 'long', beardStyle: 'mustache', hairColor: '#8c633e', hairAccentColor: '#c19565', facialHairColor: '#745038', headShape: 'long' },

  'L. James': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#171519', hairAccentColor: '#51403a', facialHairColor: '#21191b', headShape: 'square', browStyle: 'heavy', headband: true, headbandColor: '#f8f2e7', armSleeve: true, armTattoos: true, wristbands: true },
  'K. Durant': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#59463d', facialHairColor: '#201a1b', headShape: 'long', armTattoos: true },
  'J. Tatum': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#594338', facialHairColor: '#20191a', headShape: 'square', armTattoos: true },
  'K. Leonard': { hairStyle: 'braids', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#4d3c34', facialHairColor: '#20191a', headShape: 'square', browStyle: 'heavy', wristbands: true },
  'J. Butler': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#5a463b', facialHairColor: '#211a1b', headShape: 'square', headband: true, headbandColor: '#f6f0e5', armTattoos: true },
  'M. Bridges': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#59443a', facialHairColor: '#20191a', headShape: 'long' },
  'A. Wiggins': { hairStyle: 'afro', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#514138', facialHairColor: '#20191b', headShape: 'round' },
  'O. Anunoby': { hairStyle: 'afro', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#544036', facialHairColor: '#201a1a', headShape: 'round' },
  'B. Ingram': { hairStyle: 'braids', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#514039', facialHairColor: '#20191a', headShape: 'long' },
  'L. Bird': { hairStyle: 'short', beardStyle: 'none', hairColor: '#c6a06b', hairAccentColor: '#f0d19b', facialHairColor: '#98764d', headShape: 'long', browStyle: 'heavy' },
  'S. Pippen': { hairStyle: 'fade', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51403a', facialHairColor: '#201a1b', headShape: 'long' },
  'E. Baylor': { hairStyle: 'afro', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#564239', facialHairColor: '#20191b', headShape: 'square' },
  'J. Worthy': { hairStyle: 'short', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#594338', facialHairColor: '#20191b', headShape: 'round' },
  'D. Wilkins': { hairStyle: 'short', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#524036', facialHairColor: '#20191b', headShape: 'square' },
  'P. Pierce': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#21191a', headShape: 'round', headband: true, headbandColor: '#f5f0e5', armTattoos: true },
  'C. Anthony': { hairStyle: 'braids', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#544036', facialHairColor: '#20191a', headShape: 'square', headband: true, headbandColor: '#f4efe5', armTattoos: true },
  'A. English': { hairStyle: 'afro', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#55433a', facialHairColor: '#201a1b', headShape: 'round' },
  'B. King': { hairStyle: 'short', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#514037', facialHairColor: '#20191a', headShape: 'square' },
  'J. Havlicek': { hairStyle: 'short', beardStyle: 'none', hairColor: '#251d19', hairAccentColor: '#80604a', facialHairColor: '#86654c', headShape: 'long' },
  'K. Korver': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#c9a575', hairAccentColor: '#efcf9b', facialHairColor: '#987c5c', headShape: 'long' },

  'G. Antetokounmpo': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#524137', facialHairColor: '#211a1b', headShape: 'long', browStyle: 'heavy', armTattoos: true },
  'A. Davis': { hairStyle: 'fade', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#554139', facialHairColor: '#20191a', headShape: 'square', browStyle: 'unibrow', headband: true, headbandColor: '#f5f0e5', armTattoos: true },
  'Z. Williamson': { hairStyle: 'fade', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#5b4638', facialHairColor: '#20191b', headShape: 'round', armTattoos: true },
  'P. Siakam': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#514036', facialHairColor: '#20191b', headShape: 'long', headband: true, headbandColor: '#f5f0e5' },
  'J. Randle': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#594439', facialHairColor: '#201a1b', headShape: 'square', armTattoos: true },
  'D. Sabonis': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#6c4e38', hairAccentColor: '#a27a54', facialHairColor: '#5b4031', headShape: 'round' },
  'L. Markkanen': { hairStyle: 'middle_part', beardStyle: 'none', hairColor: '#b28a5d', hairAccentColor: '#e1c08a', facialHairColor: '#8d704f', headShape: 'long' },
  'K. Porzingis': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'long' },
  'J. Jackson Jr.': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#574238', facialHairColor: '#20191a', headShape: 'long' },
  'A. Gordon': { hairStyle: 'dreads', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#594437', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'T. Duncan': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#554136', facialHairColor: '#211a1b', headShape: 'long' },
  'K. Malone': { hairStyle: 'bald', beardStyle: 'mustache', hairColor: '#332822', hairAccentColor: '#76543c', facialHairColor: '#574032', headShape: 'square' },
  'C. Barkley': { hairStyle: 'bald', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#5b463b', facialHairColor: '#30211d', headShape: 'round' },
  'C. Webber': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'D. Nowitzki': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#b28a61', hairAccentColor: '#d7b384', facialHairColor: '#826147', headShape: 'long' },
  'K. Garnett': { hairStyle: 'bald', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#544136', facialHairColor: '#20191a', headShape: 'long', armTattoos: true },
  'D. Rodman': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#8f332a', hairAccentColor: '#c66a45', facialHairColor: '#21191a', headShape: 'square', browStyle: 'heavy', armTattoos: true },
  'K. McHale': { hairStyle: 'short', beardStyle: 'none', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'long' },
  'B. McAdoo': { hairStyle: 'afro', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#574338', facialHairColor: '#21191a', headShape: 'round' },
  'P. Gasol': { hairStyle: 'long', beardStyle: 'stubble', hairColor: '#6f503a', hairAccentColor: '#a17a55', facialHairColor: '#59402f', headShape: 'long' },
  'S. Kemp': { hairStyle: 'buzz', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#574238', facialHairColor: '#21191b', headShape: 'square', armTattoos: true },

  'N. Jokic': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#6e4d36', hairAccentColor: '#a47a54', facialHairColor: '#59402f', headShape: 'round' },
  'J. Embiid': { hairStyle: 'dreads', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#554137', facialHairColor: '#21191a', headShape: 'square', browStyle: 'heavy', armTattoos: true },
  'B. Adebayo': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#544137', facialHairColor: '#21191a', headShape: 'square', headband: true, headbandColor: '#f5f0e5', armTattoos: true },
  'R. Gobert': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#574339', facialHairColor: '#211a1b', headShape: 'long' },
  'K. Towns': { hairStyle: 'afro', beardStyle: 'full_beard', hairColor: '#20191a', hairAccentColor: '#625044', facialHairColor: '#211a1b', headShape: 'round' },
  'J. Allen': { hairStyle: 'afro', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#4f3c34', facialHairColor: '#21191b', headShape: 'round', headband: true, headbandColor: '#8c2942' },
  'M. Turner': { hairStyle: 'dreads', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#594237', facialHairColor: '#21191b', headShape: 'long', headband: true, headbandColor: '#f5f0e5' },
  'D. Ayton': { hairStyle: 'braids', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#554036', facialHairColor: '#21191b', headShape: 'square', armTattoos: true },
  'V. Wembanyama': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#59453b', facialHairColor: '#211a1b', headShape: 'long' },
  'K. Abdul-Jabbar': { hairStyle: 'short', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#524039', facialHairColor: '#20191b', headShape: 'long', goggles: true },
  'W. Chamberlain': { hairStyle: 'short', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#514039', facialHairColor: '#21191a', headShape: 'square' },
  'B. Russell': { hairStyle: 'short', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#524137', facialHairColor: '#21191a', headShape: 'round' },
  "S. O'Neal": { hairStyle: 'bald', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#55443a', facialHairColor: '#21191a', headShape: 'round' },
  'H. Olajuwon': { hairStyle: 'short', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#514039', facialHairColor: '#211a1b', headShape: 'square' },
  'D. Robinson': { hairStyle: 'short', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#57443a', facialHairColor: '#211a1b', headShape: 'square' },
  'P. Ewing': { hairStyle: 'short', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#554137', facialHairColor: '#21191a', headShape: 'square' },
  'M. Malone': { hairStyle: 'short', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#58443a', facialHairColor: '#21191b', headShape: 'round' },
  'B. Walton': { hairStyle: 'long', beardStyle: 'full_beard', hairColor: '#a65f3c', hairAccentColor: '#d8945e', facialHairColor: '#a65f3c', headShape: 'long' },
  'A. Sabonis': { hairStyle: 'long', beardStyle: 'full_beard', hairColor: '#70523c', hairAccentColor: '#a88869', facialHairColor: '#614633', headShape: 'square' },

  // Additional player-specific appearance corrections. Newer player looks
  // are checked against official NBA headshots; historic entries use familiar
  // career-era hair/facial-hair features. Core height/build/skin remain per-row.
  'S. Henderson': { hairStyle: 'dreads', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'R. Sheppard': { hairStyle: 'short', beardStyle: 'none', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#987657', headShape: 'round' },
  'S. Castle': { hairStyle: 'dreads', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'I. Quickley': { hairStyle: 'braids', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long', armTattoos: true },
  'T. Jones': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'D. Russell': { hairStyle: 'fade', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'M. Brogdon': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'J. Nelson': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'D. Johnson': { hairStyle: 'short', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'D. Bane': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'A. Reaves': { hairStyle: 'short', beardStyle: 'none', hairColor: '#76533a', hairAccentColor: '#b18b65', facialHairColor: '#59402f', headShape: 'long' },
  'S. Barnes': { hairStyle: 'braids', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'R. Barrett': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'C. Johnson SF': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#76533a', hairAccentColor: '#b18b65', facialHairColor: '#59402f', headShape: 'long' },
  'D. Brooks': { hairStyle: 'braids', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'J. McDaniels': { hairStyle: 'braids', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long' },
  'K. Murray SF': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'G. Hayward': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#98724d', hairAccentColor: '#c9a575', facialHairColor: '#80654c', headShape: 'long' },
  'A. Dantley': { hairStyle: 'short', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'R. Barry': { hairStyle: 'long', beardStyle: 'mustache', hairColor: '#a65f3c', hairAccentColor: '#d8945e', facialHairColor: '#745038', headShape: 'long' },
  'S. Jackson SF': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', headband: true, headbandColor: '#111116', armTattoos: true },
  'C. Maggette': { hairStyle: 'bald', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'J. Wilkes': { hairStyle: 'afro', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'M. Barnes SF': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'R. Covington': { hairStyle: 'braids', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long', headband: true, headbandColor: '#f5f0e5', armTattoos: true },
  'P. Tucker SF': { hairStyle: 'bald', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'V. Radmanovic': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'long' },
  'K. Johnson SF': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'J. Vanderbilt SF': { hairStyle: 'braids', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long', headband: true, headbandColor: '#f5f0e5', armTattoos: true },
  "J. O'Neal": { hairStyle: 'fade', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'J. Johnson PF': { hairStyle: 'afro', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'T. Harris PF': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'T. Lyles': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'P. Washington': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'C. Laettner': { hairStyle: 'short', beardStyle: 'none', hairColor: '#a77d54', hairAccentColor: '#d2aa7b', facialHairColor: '#9a795d', headShape: 'long' },
  'D. DeBusschere': { hairStyle: 'short', beardStyle: 'mustache', hairColor: '#8a674b', hairAccentColor: '#c09a70', facialHairColor: '#806149', headShape: 'square' },
  'M. Harrell': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'K. Martin PF': { hairStyle: 'bald', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'M. Morris PF': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'L. Nance': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'L. Nance Jr.': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  'C. Hayes PF': { hairStyle: 'bald', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'C. Villanueva': { hairStyle: 'bald', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long' },
  'J. Sullinger': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'D. Favors PF': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'P. Patterson': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'S. Williams PF': { hairStyle: 'short', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'R. Evans PF': { hairStyle: 'bald', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'C. Williamson PF': { hairStyle: 'bald', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'J. Noah': { hairStyle: 'afro', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'D. Jordan C': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'W. Unseld': { hairStyle: 'bald', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'W. Reed': { hairStyle: 'bald', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'J. Sikma': { hairStyle: 'long', beardStyle: 'mustache', hairColor: '#c6a06b', hairAccentColor: '#f0d19b', facialHairColor: '#98764d', headShape: 'long' },
  'E. Okafor': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'A. Baynes': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#49352d', hairAccentColor: '#b18b65', facialHairColor: '#59402f', headShape: 'square' },
  'M. Bamba': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long' },
  'J. Poeltl': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'long' },
  'D. Theis': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#76533a', hairAccentColor: '#b18b65', facialHairColor: '#59402f', headShape: 'round' },
  'B. Marjanovic': { hairStyle: 'long', beardStyle: 'full_beard', hairColor: '#70523c', hairAccentColor: '#a88869', facialHairColor: '#614633', headShape: 'long' },
  'R. Lopez': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'square' },
  'Z. Pachulia': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'round' },
  'J. Henson': { hairStyle: 'dreads', beardStyle: 'none', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'long' },
  'E. Kanter': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'round' },
  'N. Thurmond': { hairStyle: 'afro', beardStyle: 'mustache', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square' },
  'R. LaFrentz': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#98724d', hairAccentColor: '#c9a575', facialHairColor: '#80654c', headShape: 'long' },
  'T. Thompson C': { hairStyle: 'short', beardStyle: 'goatee', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'round' },
  'J. Thompson C': { hairStyle: 'short', beardStyle: 'stubble', hairColor: '#49352d', hairAccentColor: '#98704d', facialHairColor: '#59402f', headShape: 'square' },
  'K. Perkins C': { hairStyle: 'short', beardStyle: 'full_beard', hairColor: '#17151a', hairAccentColor: '#51413a', facialHairColor: '#211a1b', headShape: 'square', armTattoos: true },
  "J. Teague": { hairStyle: "short", beardStyle: "goatee", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "round", wristbands: true },
  "D. Collison": { hairStyle: "short", beardStyle: "stubble", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "round", wristbands: true },
  "E. Bledsoe": { hairStyle: "fade", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", armTattoos: true },
  "R. Jackson": { hairStyle: "short", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", armTattoos: true },
  "D.J. Augustin": { hairStyle: "short", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "I. Smith": { hairStyle: "fade", beardStyle: "stubble", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "N. Young": { hairStyle: "afro", beardStyle: "stubble", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", armTattoos: true, headband: true, headbandColor: "#f2eee6" },
  "W. Matthews": { hairStyle: "buzz", beardStyle: "stubble", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", armTattoos: true },
  "C. Lee": { hairStyle: "fade", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "O.J. Mayo": { hairStyle: "short", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "A. Morrow": { hairStyle: "fade", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "R. Stuckey": { hairStyle: "short", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "S. Brown": { hairStyle: "fade", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", armTattoos: true },
  "T. Sefolosha": { hairStyle: "short", beardStyle: "stubble", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", wristbands: true },
  "W. Chandler": { hairStyle: "fade", beardStyle: "stubble", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", headband: true, headbandColor: "#f2eee6" },
  "J. Dudley": { hairStyle: "short", beardStyle: "stubble", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "round", wristbands: true },
  "A. Aminu": { hairStyle: "short", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", armTattoos: true, headband: true, headbandColor: "#f2eee6" },
  "K. Singler": { hairStyle: "short", beardStyle: "stubble", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "round" },
  "M. Dunleavy": { hairStyle: "short", beardStyle: "stubble", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "round" },
  "C. Frye": { hairStyle: "short", beardStyle: "stubble", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "long", wristbands: true },
  "M. Williams PF": { hairStyle: "short", beardStyle: "stubble", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "long" },
  "A. Johnson PF": { hairStyle: "fade", beardStyle: "full_beard", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", wristbands: true },
  "R. Anderson": { hairStyle: "short", beardStyle: "stubble", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "long" },
  "D. Gooden": { hairStyle: "bald", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "square" },
  "C. Landry": { hairStyle: "bald", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "A. Tolliver": { hairStyle: "short", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "B. Haywood": { hairStyle: "short", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "square" },
  "S. Hawes": { hairStyle: "long", beardStyle: "stubble", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "long" },
  "T. Splitter": { hairStyle: "short", beardStyle: "stubble", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "square", wristbands: true },
  "G. Monroe": { hairStyle: "short", beardStyle: "full_beard", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "square" },
  "J. Collins C": { hairStyle: "short", beardStyle: "stubble", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "square" },
  "J. Przybilla": { hairStyle: "short", beardStyle: "none", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "square" },
  "S. Livingston": { hairStyle: "short", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", wristbands: true },
  "A. Miller": { hairStyle: "short", beardStyle: "full_beard", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "K. Hinrich": { hairStyle: "short", beardStyle: "stubble", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "round", wristbands: true },
  "M. James": { hairStyle: "short", beardStyle: "stubble", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "D. Lue": { hairStyle: "short", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "T. Lawson": { hairStyle: "short", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "S. Smith": { hairStyle: "short", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "D. Ellis": { hairStyle: "short", beardStyle: "stubble", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "P. Westphal": { hairStyle: "short", beardStyle: "mustache", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "round" },
  "V. Maxwell": { hairStyle: "short", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "R. Pierce": { hairStyle: "short", beardStyle: "stubble", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "B. Phills": { hairStyle: "short", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "J. Starks": { hairStyle: "bald", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", armTattoos: true, headband: true, headbandColor: "#f2eee6" },
  "K. Van Horn": { hairStyle: "long", beardStyle: "stubble", hairColor: "#8a6a4b", hairAccentColor: "#c1a078", facialHairColor: "#8f704f", headShape: "round" },
  "S. Elliott": { hairStyle: "bald", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "B. Bowen": { hairStyle: "short", beardStyle: "none", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", headband: true, headbandColor: "#f2eee6" },
  "J. Kersey": { hairStyle: "short", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", wristbands: true },
  "G. Wallace": { hairStyle: "short", beardStyle: "stubble", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "A. McKey": { hairStyle: "short", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "B. Williams": { hairStyle: "bald", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "T. Cummings": { hairStyle: "short", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "square" },
  "C. Oakley": { hairStyle: "bald", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "square", armTattoos: true },
  "B. Jones": { hairStyle: "short", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", wristbands: true },
  "M. Lucas": { hairStyle: "short", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "square" },
  "C. Robinson": { hairStyle: "short", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "long", wristbands: true },
  "A. Walker": { hairStyle: "bald", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "square", armTattoos: true },
  "A. Adams": { hairStyle: "short", beardStyle: "stubble", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "long" },
  "W. Embry": { hairStyle: "short", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "long" },
  "S. Nater": { hairStyle: "short", beardStyle: "none", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "long" },
  "R. Seikaly": { hairStyle: "short", beardStyle: "stubble", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "long" },
  "O. Polynice": { hairStyle: "bald", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "square" },
  "G. Muresan": { hairStyle: "short", beardStyle: "stubble", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "square" },
  "F. Lever": { hairStyle: "short", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", wristbands: true },
  "M. Blaylock": { hairStyle: "short", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", wristbands: true },
  "R. Strickland": { hairStyle: "short", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "N. Van Exel": { hairStyle: "short", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", armTattoos: true },
  "R. Harper": { hairStyle: "bald", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", armTattoos: true },
  "M. Abdul-Rauf": { hairStyle: "short", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "D. Majerle": { hairStyle: "short", beardStyle: "stubble", hairColor: "#8a6a4b", hairAccentColor: "#c1a078", facialHairColor: "#8f704f", headShape: "round", armTattoos: true },
  "B. Scott": { hairStyle: "short", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "H. Hawkins": { hairStyle: "short", beardStyle: "stubble", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "J. Malone": { hairStyle: "short", beardStyle: "stubble", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "W. Free": { hairStyle: "afro", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", headband: true, headbandColor: "#f2eee6" },
  "F. Brown": { hairStyle: "short", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "N. Anderson": { hairStyle: "short", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", armTattoos: true },
  "C. Hawkins": { hairStyle: "afro", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round", wristbands: true },
  "B. Cunningham": { hairStyle: "short", beardStyle: "stubble", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "round", wristbands: true },
  "C. Hagan": { hairStyle: "short", beardStyle: "stubble", hairColor: "#8a6a4b", hairAccentColor: "#c1a078", facialHairColor: "#8f704f", headShape: "round" },
  "B. Bradley": { hairStyle: "short", beardStyle: "none", hairColor: "#8a6a4b", hairAccentColor: "#c1a078", facialHairColor: "#8f704f", headShape: "round" },
  "J. Twyman": { hairStyle: "short", beardStyle: "none", hairColor: "#8a6a4b", hairAccentColor: "#c1a078", facialHairColor: "#8f704f", headShape: "round" },
  "J. Jackson SF": { hairStyle: "short", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "T. Heinsohn": { hairStyle: "short", beardStyle: "mustache", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "round" },
  "S. Abdur-Rahim PF": { hairStyle: "short", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "C. Gatling": { hairStyle: "bald", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "square" },
  "O. Thorpe": { hairStyle: "short", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "square", wristbands: true },
  "V. Baker": { hairStyle: "short", beardStyle: "stubble", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "square" },
  "D. Manning PF": { hairStyle: "bald", beardStyle: "goatee", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "round" },
  "G. McGinnis": { hairStyle: "short", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "square" },
  "D. Cowens": { hairStyle: "short", beardStyle: "stubble", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "round", wristbands: true },
  "B. Lanier": { hairStyle: "short", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "square", wristbands: true },
  "R. Sampson": { hairStyle: "short", beardStyle: "stubble", hairColor: "#49352d", hairAccentColor: "#98704d", facialHairColor: "#59402f", headShape: "long" },
  "D. Dawkins": { hairStyle: "afro", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "square", headband: true, headbandColor: "#f2eee6" },
  "W. Bellamy": { hairStyle: "short", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "square" },
  "Z. Beaty": { hairStyle: "short", beardStyle: "mustache", hairColor: "#17151a", hairAccentColor: "#514039", facialHairColor: "#211a1b", headShape: "square" }
};

/** Select signature ratings that should not be weakened by the generic roster tuning pass. */
const SIGNATURE_STAT_OVERRIDES: Record<string, Partial<PlayerProfile['stats']>> = {
  // Kyrie's speed, shot creation and pull-up range are elite; retain strong
  // finishing without exaggerating his size or defensive impact.
  'K. Irving': { speed: 9.4, threePoint: 9.2, dunk: 7.4, defense: 7.2 },
  // Shaq's defining strengths are overwhelming interior finishing and rim
  // protection. His outside shooting intentionally remains a major weakness.
  "S. O'Neal": { speed: 7.4, threePoint: 1.4, dunk: 10.0, defense: 9.6 },
  'S. Curry': { speed: 9.5, threePoint: 10.0, dunk: 4.2, defense: 6.3 },
  // Preserve Westbrook's below-elite deep shooting while reflecting his MVP-era burst,
  // finishing pressure, rebounding range and disruptive athletic defense.
  'R. Westbrook': { speed: 10.0, threePoint: 6.8, dunk: 10.0, defense: 9.0 },
  // Harden's prime combines elite change-of-pace ball handling and step-back shooting
  // with strong finishing and adequate positional defense; preserve these signature ratings.
  'J. Harden': { speed: 8.4, threePoint: 9.5, dunk: 6.0, defense: 6.6 },
  // Magic's open-court pace and all-around athleticism stand out; passing is not a
  // separate attribute in this game, so avoid falsely turning him into a 3-point specialist.
  'M. Johnson': { speed: 9.3, threePoint: 7.4, dunk: 7.5, defense: 8.5 },
  // Bird's elite shooting and high-level team defense outweigh his relatively modest speed;
  // his passing and rebounding are not represented by the four available attributes.
  'L. Bird': { speed: 8.1, threePoint: 9.8, dunk: 7.0, defense: 8.8 },
  // Kareem's scoring is modeled through dominant interior finishing, not invented 3-point range.
  'K. Abdul-Jabbar': { speed: 7.3, threePoint: 4.0, dunk: 9.3, defense: 9.9 },
  // Russell's mobility, rim protection and defensive presence are elite; his outside shot is low.
  'B. Russell': { speed: 8.8, threePoint: 3.2, dunk: 8.8, defense: 10.0 },
  // Rodman's greatest value is defense and rebounding, not perimeter scoring.
  // Rebounding has no dedicated stat yet, so keep that strength distinct from shooting.
  'D. Rodman': { speed: 8.5, threePoint: 3.0, dunk: 7.3, defense: 10.0 },
  // Dirk's elite floor-spacing and touch are signature traits; the remaining ratings
  // reflect his size, functional mobility, interior finishing and sound positioning.
  'D. Nowitzki': { speed: 7.5, threePoint: 10.0, dunk: 8.0, defense: 8.5 },
  "J. Teague": { speed: 7.8, threePoint: 7.3, dunk: 6.5, defense: 6.5 },
  "D. Collison": { speed: 8.2, threePoint: 6.8, dunk: 5.5, defense: 6.5 },
  "E. Bledsoe": { speed: 8.6, threePoint: 6.0, dunk: 8.4, defense: 7.2 },
  "R. Jackson": { speed: 8.0, threePoint: 7.2, dunk: 8.0, defense: 6.4 },
  "D.J. Augustin": { speed: 7.5, threePoint: 7.5, dunk: 4.5, defense: 5.7 },
  "I. Smith": { speed: 8.4, threePoint: 5.2, dunk: 6.5, defense: 7.2 },
  "N. Young": { speed: 7.3, threePoint: 7.8, dunk: 7.5, defense: 5.6 },
  "W. Matthews": { speed: 7.0, threePoint: 7.7, dunk: 6.4, defense: 7.2 },
  "C. Lee": { speed: 7.2, threePoint: 6.8, dunk: 6.2, defense: 7.4 },
  "O.J. Mayo": { speed: 7.4, threePoint: 7.5, dunk: 7.6, defense: 5.8 },
  "A. Morrow": { speed: 6.8, threePoint: 8.2, dunk: 5.4, defense: 5.3 },
  "R. Stuckey": { speed: 7.9, threePoint: 6.5, dunk: 8.0, defense: 6.2 },
  "S. Brown": { speed: 8.2, threePoint: 6.0, dunk: 8.5, defense: 6.2 },
  "T. Sefolosha": { speed: 7.0, threePoint: 5.5, dunk: 6.0, defense: 8.4 },
  "W. Chandler": { speed: 7.2, threePoint: 6.2, dunk: 7.8, defense: 6.7 },
  "J. Dudley": { speed: 5.8, threePoint: 7.0, dunk: 5.8, defense: 7.0 },
  "A. Aminu": { speed: 7.8, threePoint: 5.0, dunk: 7.2, defense: 7.3 },
  "K. Singler": { speed: 6.4, threePoint: 6.4, dunk: 6.2, defense: 6.0 },
  "M. Dunleavy": { speed: 6.0, threePoint: 7.8, dunk: 5.5, defense: 6.0 },
  "C. Frye": { speed: 5.4, threePoint: 8.4, dunk: 6.4, defense: 6.1 },
  "M. Williams PF": { speed: 6.9, threePoint: 6.7, dunk: 7.4, defense: 6.9 },
  "A. Johnson PF": { speed: 7.2, threePoint: 4.5, dunk: 7.2, defense: 8.0 },
  "R. Anderson": { speed: 5.4, threePoint: 8.8, dunk: 6.6, defense: 5.8 },
  "D. Gooden": { speed: 5.7, threePoint: 5.3, dunk: 8.0, defense: 6.7 },
  "C. Landry": { speed: 6.7, threePoint: 5.3, dunk: 8.2, defense: 6.3 },
  "A. Tolliver": { speed: 6.2, threePoint: 7.5, dunk: 6.1, defense: 6.4 },
  "B. Haywood": { speed: 5.0, threePoint: 1.8, dunk: 7.4, defense: 8.0 },
  "S. Hawes": { speed: 5.7, threePoint: 7.0, dunk: 7.0, defense: 6.3 },
  "T. Splitter": { speed: 5.5, threePoint: 3.5, dunk: 7.5, defense: 8.2 },
  "G. Monroe": { speed: 5.8, threePoint: 5.0, dunk: 8.5, defense: 6.6 },
  "J. Collins C": { speed: 4.8, threePoint: 2.0, dunk: 6.8, defense: 8.2 },
  "J. Przybilla": { speed: 4.8, threePoint: 2.0, dunk: 7.5, defense: 8.2 },
  "S. Livingston": { speed: 8.2, threePoint: 7.0, dunk: 8.0, defense: 8.0 },
  "A. Miller": { speed: 7.7, threePoint: 7.2, dunk: 6.5, defense: 8.0 },
  "K. Hinrich": { speed: 7.4, threePoint: 7.5, dunk: 6.2, defense: 8.2 },
  "M. James": { speed: 7.8, threePoint: 7.4, dunk: 6.8, defense: 7.2 },
  "D. Lue": { speed: 7.4, threePoint: 7.5, dunk: 6.0, defense: 7.8 },
  "T. Lawson": { speed: 8.5, threePoint: 7.1, dunk: 8.0, defense: 6.8 },
  "S. Smith": { speed: 7.7, threePoint: 7.5, dunk: 7.3, defense: 7.3 },
  "D. Ellis": { speed: 7.2, threePoint: 8.2, dunk: 6.7, defense: 6.7 },
  "P. Westphal": { speed: 8.0, threePoint: 8.2, dunk: 7.5, defense: 6.0 },
  "V. Maxwell": { speed: 7.9, threePoint: 7.0, dunk: 8.3, defense: 7.2 },
  "R. Pierce": { speed: 7.4, threePoint: 8.2, dunk: 7.2, defense: 7.0 },
  "B. Phills": { speed: 7.0, threePoint: 7.4, dunk: 7.4, defense: 8.8 },
  "J. Starks": { speed: 8.0, threePoint: 7.8, dunk: 7.5, defense: 8.0 },
  "K. Van Horn": { speed: 7.0, threePoint: 8.0, dunk: 7.5, defense: 7.3 },
  "S. Elliott": { speed: 7.0, threePoint: 8.8, dunk: 7.1, defense: 7.5 },
  "B. Bowen": { speed: 6.8, threePoint: 6.5, dunk: 6.5, defense: 9.5 },
  "J. Kersey": { speed: 8.0, threePoint: 5.8, dunk: 8.4, defense: 7.8 },
  "G. Wallace": { speed: 8.0, threePoint: 6.2, dunk: 8.0, defense: 8.0 },
  "A. McKey": { speed: 7.4, threePoint: 6.0, dunk: 7.0, defense: 9.1 },
  "B. Williams": { speed: 6.8, threePoint: 4.8, dunk: 8.4, defense: 8.5 },
  "T. Cummings": { speed: 7.1, threePoint: 6.0, dunk: 9.0, defense: 7.0 },
  "C. Oakley": { speed: 6.6, threePoint: 4.0, dunk: 7.8, defense: 9.0 },
  "B. Jones": { speed: 7.5, threePoint: 5.0, dunk: 7.5, defense: 9.5 },
  "M. Lucas": { speed: 7.5, threePoint: 4.2, dunk: 8.5, defense: 8.0 },
  "C. Robinson": { speed: 7.0, threePoint: 7.0, dunk: 7.8, defense: 7.8 },
  "A. Walker": { speed: 8.0, threePoint: 7.5, dunk: 8.5, defense: 7.2 },
  "A. Adams": { speed: 6.8, threePoint: 7.0, dunk: 8.2, defense: 8.0 },
  "W. Embry": { speed: 5.8, threePoint: 3.5, dunk: 8.2, defense: 8.8 },
  "S. Nater": { speed: 5.8, threePoint: 4.2, dunk: 8.3, defense: 8.0 },
  "R. Seikaly": { speed: 6.2, threePoint: 7.1, dunk: 8.2, defense: 7.3 },
  "O. Polynice": { speed: 5.8, threePoint: 3.5, dunk: 7.8, defense: 8.6 },
  "G. Muresan": { speed: 4.2, threePoint: 1.5, dunk: 8.5, defense: 9.2 },
  "F. Lever": { speed: 8.6, threePoint: 7.7, dunk: 8.0, defense: 8.5 },
  "M. Blaylock": { speed: 8.5, threePoint: 7.5, dunk: 7.5, defense: 9.4 },
  "R. Strickland": { speed: 9.2, threePoint: 7.6, dunk: 8.0, defense: 8.2 },
  "N. Van Exel": { speed: 8.4, threePoint: 8.0, dunk: 7.4, defense: 8.0 },
  "R. Harper": { speed: 8.5, threePoint: 7.5, dunk: 8.1, defense: 9.0 },
  "M. Abdul-Rauf": { speed: 8.7, threePoint: 9.5, dunk: 6.2, defense: 6.6 },
  "D. Majerle": { speed: 8.0, threePoint: 8.2, dunk: 8.0, defense: 9.0 },
  "B. Scott": { speed: 8.0, threePoint: 8.2, dunk: 8.5, defense: 7.5 },
  "H. Hawkins": { speed: 8.0, threePoint: 8.6, dunk: 7.5, defense: 8.0 },
  "J. Malone": { speed: 7.8, threePoint: 9.0, dunk: 7.5, defense: 7.1 },
  "W. Free": { speed: 9.0, threePoint: 8.6, dunk: 8.5, defense: 6.0 },
  "F. Brown": { speed: 7.5, threePoint: 8.7, dunk: 7.5, defense: 8.0 },
  "N. Anderson": { speed: 7.8, threePoint: 7.9, dunk: 8.3, defense: 8.5 },
  "C. Hawkins": { speed: 8.8, threePoint: 8.0, dunk: 9.0, defense: 7.8 },
  "B. Cunningham": { speed: 8.2, threePoint: 7.8, dunk: 8.7, defense: 8.0 },
  "C. Hagan": { speed: 7.6, threePoint: 8.4, dunk: 8.0, defense: 8.2 },
  "B. Bradley": { speed: 7.5, threePoint: 9.8, dunk: 6.3, defense: 8.8 },
  "J. Twyman": { speed: 8.5, threePoint: 8.0, dunk: 7.5, defense: 8.5 },
  "J. Jackson SF": { speed: 7.8, threePoint: 8.5, dunk: 8.2, defense: 8.0 },
  "T. Heinsohn": { speed: 7.4, threePoint: 7.6, dunk: 8.2, defense: 8.6 },
  "S. Abdur-Rahim PF": { speed: 8.1, threePoint: 7.2, dunk: 9.0, defense: 7.6 },
  "C. Gatling": { speed: 7.8, threePoint: 7.0, dunk: 9.0, defense: 7.8 },
  "O. Thorpe": { speed: 7.4, threePoint: 6.0, dunk: 8.5, defense: 9.0 },
  "V. Baker": { speed: 7.2, threePoint: 7.7, dunk: 8.7, defense: 8.0 },
  "D. Manning PF": { speed: 8.4, threePoint: 7.2, dunk: 9.0, defense: 7.5 },
  "G. McGinnis": { speed: 7.7, threePoint: 7.0, dunk: 9.0, defense: 8.4 },
  "D. Cowens": { speed: 7.2, threePoint: 4.2, dunk: 8.8, defense: 9.4 },
  "B. Lanier": { speed: 7.4, threePoint: 7.4, dunk: 9.0, defense: 8.8 },
  "R. Sampson": { speed: 8.0, threePoint: 7.5, dunk: 9.1, defense: 8.4 },
  "D. Dawkins": { speed: 7.3, threePoint: 3.0, dunk: 9.8, defense: 8.7 },
  "W. Bellamy": { speed: 7.5, threePoint: 4.0, dunk: 9.1, defense: 8.5 },
  "Z. Beaty": { speed: 7.0, threePoint: 4.0, dunk: 8.5, defense: 9.4 }
};


/**
 * Career 2P% calibration anchors (2FGM / 2FGA) from Sports-Reference Stathead.
 * Career 2P% includes rim finishes; close finishing has its own Dunk rating here,
 * so these are calibration points rather than a direct 1:1 conversion.
 * References: https://www.sports-reference.com/stathead/tiny/MLVXw
 * https://www.sports-reference.com/stathead/tiny/VLKrM
 * https://www.sports-reference.com/stathead/tiny/tpEJh
 * https://www.sports-reference.com/stathead/tiny/iuETx
 * https://www.sports-reference.com/stathead/tiny/b0pBy
 * https://www.sports-reference.com/stathead/tiny/uiYJH
 * https://www.sports-reference.com/stathead/basketball/vs/kyrie-irving-vs-chris-paul
 */
const CAREER_TWO_POINT_PERCENTAGES: Record<string, number> = {
  'L. James': 0.557, 'K. Durant': 0.545, 'J. Harden': 0.505,
  'R. Westbrook': 0.475, 'S. Curry': 0.526, 'K. Irving': 0.514,
  'C. Paul': 0.510, 'L. Doncic': 0.563, 'N. Jokic': 0.629,
  'G. Antetokounmpo': 0.627, 'S. Gilgeous-Alexander': 0.551,
  'D. Booker': 0.535, 'D. Nowitzki': 0.494, 'T. Duncan': 0.508,
  'K. Bryant': 0.479, 'M. Jordan': 0.510, 'K. Abdul-Jabbar': 0.560,
  'K. Malone': 0.519, 'J. Stockton': 0.541, 'G. Payton': 0.501,
  'O. Robertson': 0.485
};
const TWO_POINT_SHOT_DIFFICULTY: Record<string, number> = {
  'L. James': 1.6, 'K. Durant': 2.1, 'J. Harden': 2.4,
  'R. Westbrook': 1.6, 'S. Curry': 1.5, 'K. Irving': 2.7,
  'C. Paul': 2.0, 'L. Doncic': 1.7, 'N. Jokic': 0.7,
  'G. Antetokounmpo': -1.0, 'S. Gilgeous-Alexander': 2.0,
  'D. Booker': 2.2, 'D. Nowitzki': 3.3, 'T. Duncan': 2.5,
  'K. Bryant': 3.5, 'M. Jordan': 3.3, 'K. Abdul-Jabbar': 2.1,
  'K. Malone': 1.8, 'J. Stockton': 1.2, 'G. Payton': 1.3,
  'O. Robertson': 1.4
};
const SIGNATURE_TWO_POINT_RATINGS: Record<string, number> = {
  'M. Johnson': 8.9, 'L. Bird': 9.4, "S. O'Neal": 3.6,
  'B. Russell': 5.8, 'D. Rodman': 4.2, 'H. Olajuwon': 9.6,
  'D. Robinson': 9.2, 'C. Barkley': 8.5, 'D. Wade': 9.4,
  'D. DeRozan': 9.8, 'J. Butler': 8.9, 'J. Tatum': 8.9,
  'K. Thompson': 8.0, 'R. Miller': 8.8, 'K. Garnett': 8.9,
  'P. Pierce': 9.2, 'T. McGrady': 9.2
};

/** Players whose headshots were individually opened and visually checked. Values are web image-source references used for the audit trail. */
export const PHOTO_REVIEWED_PLAYER_SOURCES: Array<[string, string]> = [
  [
    "S. Curry",
    "turn899835image1"
  ],
  [
    "C. Paul",
    "turn899835image3"
  ],
  [
    "J. Morant",
    "turn899835image4"
  ],
  [
    "T. Young",
    "turn899835image5"
  ],
  [
    "D. Lillard",
    "turn899835image6"
  ],
  [
    "S. Gilgeous-Alexander",
    "turn899835image2"
  ],
  [
    "J. Stockton",
    "turn405853image0"
  ],
  [
    "D. Fox",
    "turn405853image1"
  ],
  [
    "J. Harden",
    "turn405853image2"
  ],
  [
    "D. Rose",
    "turn405853image3"
  ],
  [
    "A. Iverson",
    "turn405853image4"
  ],
  [
    "R. Rondo",
    "turn405853image5"
  ],
  [
    "S. Nash",
    "turn405853image6"
  ],
  [
    "R. Rubio",
    "turn290655image0"
  ],
  [
    "J. Brunson",
    "turn290655image1"
  ],
  [
    "M. Conley",
    "turn290655image2"
  ],
  [
    "T. Haliburton",
    "turn290655image3"
  ],
  [
    "B. Simmons",
    "turn290655image4"
  ],
  [
    "K. Lowry",
    "turn290655image5"
  ],
  [
    "J. Wall",
    "turn290655image7"
  ],
  [
    "J. Murray",
    "turn217132image0"
  ],
  [
    "T. Maxey",
    "turn217132image1"
  ],
  [
    "L. Ball",
    "turn217132image2"
  ],
  [
    "C. Cunningham",
    "turn217132image3"
  ],
  [
    "F. VanVleet",
    "turn217132image4"
  ],
  [
    "D. Schroder",
    "turn217132image5"
  ],
  [
    "D. Stoudamire",
    "turn217132image6"
  ],
  [
    "K. Irving",
    "turn108584image0"
  ],
  [
    "L. Doncic",
    "turn108584image1"
  ],
  [
    "G. Hill",
    "turn108584image2"
  ],
  [
    "J. Holiday",
    "turn108584image3"
  ],
  [
    "R. Westbrook",
    "turn108584image4"
  ],
  [
    "G. Payton",
    "turn108584image5"
  ],
  [
    "D. Williams",
    "turn108584image6"
  ],
  [
    "D. White",
    "turn567510image0"
  ],
  [
    "I. Thomas",
    "turn567510image1"
  ],
  [
    "A. Hardaway",
    "turn567510image2"
  ],
  [
    "J. Rose",
    "turn567510image3"
  ],
  [
    "C. Billups",
    "turn567510image4"
  ],
  [
    "T. Parker",
    "turn567510image5"
  ],
  [
    "K. Walker",
    "turn567510image6"
  ],
  [
    "B. Davis",
    "turn829176image0"
  ],
  [
    "C. Sexton",
    "turn829176image1"
  ],
  [
    "M. Smart",
    "turn829176image3"
  ],
  [
    "T. Rozier",
    "turn829176image4"
  ],
  [
    "M. Johnson",
    "turn829176image5"
  ],
  [
    "J. Kidd",
    "turn829176image6"
  ],
  [
    "D. Nowitzki",
    "turn268224image0"
  ],
  [
    "T. Duncan",
    "turn719683image0"
  ],
  [
    "K. Malone",
    "turn719683image2"
  ],
  [
    "C. Barkley",
    "turn902297image0"
  ],
  [
    "K. Garnett",
    "turn719683image3"
  ],
  [
    "S. Kemp",
    "turn719683image4"
  ],
  [
    "C. Webber",
    "turn719683image1"
  ],
  [
    "N. Young",
    "turn627843image0"
  ]
];


/** Official NBA headshots opened and visually rechecked during the 500-player appearance audit. */
export const PHOTO_REVALIDATED_OFFICIAL_SOURCES: Array<[string, string]> = [
  ['L. Doncic', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1629029.png'],
  ['C. Paul', 'https://cdn.nba.com/headshots/nba/latest/1040x760/101108.png'],
  ['T. Young', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1629027.png'],
  ['R. Westbrook', 'https://cdn.nba.com/headshots/nba/latest/260x190/201566.png'],
  ['S. Gilgeous-Alexander', 'https://cdn.nba.com/headshots/nba/latest/260x190/1628983.png'],
  ['J. Stockton', 'https://cdn.nba.com/headshots/nba/latest/1040x760/304.png'],
  ['A. Iverson', 'https://cdn.nba.com/headshots/nba/latest/1040x760/947.png'],
  ['R. Rondo', 'https://cdn.nba.com/headshots/nba/latest/1040x760/200765.png'],
  ['I. Thomas', 'https://cdn.nba.com/headshots/nba/latest/1040x760/202738.png'],
  ['D. Garland', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1629636.png'],
  ['L. James', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2544.png'],
  ['K. Durant', 'https://cdn.nba.com/headshots/nba/latest/1040x760/201142.png'],
  ['A. Davis', 'https://cdn.nba.com/headshots/nba/latest/1040x760/203076.png'],
  ['K. Leonard', 'https://cdn.nba.com/headshots/nba/latest/1040x760/202695.png'],
  ['D. Wade', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2548.png'],
  ['V. Carter', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1713.png'],
  ['C. Bosh', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2547.png'],
  ['B. Beal', 'https://cdn.nba.com/headshots/nba/latest/1040x760/203078.png'],
  ['P. George', 'https://cdn.nba.com/headshots/nba/latest/260x190/202331.png'],
  ['K. Thompson', 'https://cdn.nba.com/headshots/nba/latest/260x190/202691.png'],
  ['J. Brown', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1627759.png'],
  ['O. Robertson', 'https://cdn.nba.com/headshots/nba/latest/1040x760/600015.png'],
  ['W. Frazier', 'https://cdn.nba.com/headshots/nba/latest/1040x760/76750.png'],
  ['S. Marbury', 'https://cdn.nba.com/headshots/nba/latest/1040x760/950.png'],
  ['P. Hardaway', 'https://cdn.nba.com/headshots/nba/latest/1040x760/358.png'],
  ['B. Jennings', 'https://cdn.nba.com/headshots/nba/latest/1040x760/201943.png'],
  ['D. Williams PG', 'https://cdn.nba.com/headshots/nba/latest/1040x760/101114.png'],
  ['T. McConnell', 'https://cdn.nba.com/headshots/nba/latest/1040x760/204456.png'],
  ['J. Giddey', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1630581.png'],
  ['T. Burke', 'https://cdn.nba.com/headshots/nba/latest/1040x760/203504.png'],
  ['J. Flynn', 'https://cdn.nba.com/headshots/nba/latest/1040x760/201938.png'],
  ['J. Williams PG', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1715.png'],
  ['S. Francis', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1883.png'],
  ['M. Bibby', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1710.png'],
  ['M. Price', 'https://cdn.nba.com/headshots/nba/latest/1040x760/899.png'],
  ['D. Harper', 'https://cdn.nba.com/headshots/nba/latest/1040x760/157.png'],
  ['G. Dragic', 'https://cdn.nba.com/headshots/nba/latest/1040x760/201609.png'],
  ['G. Arenas', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2240.png'],
  ['S. Cassell', 'https://cdn.nba.com/headshots/nba/latest/1040x760/208.png'],
  ['K. Johnson', 'https://cdn.nba.com/headshots/nba/latest/1040x760/134.png'],
  ['M. Bogues', 'https://cdn.nba.com/headshots/nba/latest/1040x760/177.png'],
  ['T. Hardaway PG', 'https://cdn.nba.com/headshots/nba/latest/1040x760/896.png'],
  ['M. Jordan', 'https://cdn.nba.com/headshots/nba/latest/1040x760/893.png'],
  ['K. Bryant', 'https://cdn.nba.com/headshots/nba/latest/1040x760/977.png'],
  ['R. Miller', 'https://cdn.nba.com/headshots/nba/latest/1040x760/397.png'],
  ['R. Allen', 'https://cdn.nba.com/headshots/nba/latest/1040x760/951.png'],
  ['M. Ginobili', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1938.png'],
  ['T. McGrady', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1503.png'],
  ['C. Drexler', 'https://cdn.nba.com/headshots/nba/latest/1040x760/17.png'],
  ['L. Williams', 'https://cdn.nba.com/headshots/nba/latest/1040x760/101150.png'],
  ['J. Crawford', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2037.png'],
  ['B. Roy', 'https://cdn.nba.com/headshots/nba/latest/1040x760/200750.png'],
  ['M. Richmond', 'https://cdn.nba.com/headshots/nba/latest/1040x760/782.png'],
  ['M. Redd', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2072.png'],
  ['J. Terry', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1891.png'],
  ['D. Sprewell', 'https://cdn.nba.com/headshots/nba/latest/1040x760/84.png'],
  ['J. Stackhouse', 'https://cdn.nba.com/headshots/nba/latest/1040x760/711.png'],
  ['B. Hield', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1627741.png'],
  ['J. Poole', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1629673.png'],
  ['A. Simons', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1629014.png'],
  ['M. Beasley', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1627736.png'],
  ['R. Hamilton', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1888.png'],
  ['J. Dumars', 'https://cdn.nba.com/headshots/nba/latest/1040x760/247.png'],
  ['J. Richardson', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2202.png'],
  ['A. Reaves', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1630559.png'],
  ['D. Bane', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1630217.png'],
  ['H. Greer', 'https://cdn.nba.com/headshots/nba/latest/1040x760/76882.png'],
  ['W. Davis SG', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1453.png'],
  ['C. Mobley', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1749.png'],
  ['B. Gordon', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2732.png'],
  ['D. Waiters', 'https://cdn.nba.com/headshots/nba/latest/1040x760/203079.png'],
  ['C. Thomas SG', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1630560.png'],
  ['D. Green PF', 'https://cdn.nba.com/headshots/nba/latest/1040x760/203110.png'],
  ['A. Afflalo', 'https://cdn.nba.com/headshots/nba/latest/1040x760/201167.png'],
  ['J. Smith SG', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2747.png'],
  ['B. Rush SG', 'https://cdn.nba.com/headshots/nba/latest/1040x760/201575.png'],
  ['E. Turner SG', 'https://cdn.nba.com/headshots/nba/latest/1040x760/202323.png'],
  ['J. Tatum', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1628369.png'],
  ['J. Butler', 'https://cdn.nba.com/headshots/nba/latest/1040x760/202710.png'],
  ['M. Bridges', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1628969.png'],
  ['A. Wiggins', 'https://cdn.nba.com/headshots/nba/latest/1040x760/203952.png'],
  ['O. Anunoby', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1628384.png'],
  ['B. Ingram', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1627742.png'],
  ['L. Bird', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1449.png'],
  ['S. Pippen', 'https://cdn.nba.com/headshots/nba/latest/1040x760/937.png'],
  ['E. Baylor', 'https://cdn.nba.com/headshots/nba/latest/1040x760/76127.png'],
  ['J. Worthy', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1460.png'],
  ['D. Wilkins', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1122.png'],
  ['P. Pierce', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1718.png'],
  ['C. Anthony', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2546.png'],
  ['A. English', 'https://cdn.nba.com/headshots/nba/latest/1040x760/76673.png'],
  ['B. King', 'https://cdn.nba.com/headshots/nba/latest/1040x760/77264.png'],
  ['J. Havlicek', 'https://cdn.nba.com/headshots/nba/latest/1040x760/76970.png'],
  ['K. Korver', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2594.png'],
  ['J. Erving', 'https://cdn.nba.com/headshots/nba/latest/1040x760/76681.png'],
  ['S. Marion', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1890.png'],
  ['R. Artest', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1897.png'],
  ['A. Iguodala', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2738.png'],
  ['R. Horry', 'https://cdn.nba.com/headshots/nba/latest/1040x760/109.png'],
  ['T. Prince', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1627752.png'],
  ['S. Mullin', 'https://cdn.nba.com/headshots/nba/latest/1040x760/904.png'],
  ['A. Kirilenko', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1905.png'],
  ['R. Gay', 'https://cdn.nba.com/headshots/nba/latest/1040x760/200752.png'],
  ['R. Lewis', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1740.png'],
  ['P. Stojakovic', 'https://cdn.nba.com/headshots/nba/latest/1040x760/978.png'],
  ['K. Middleton', 'https://cdn.nba.com/headshots/nba/latest/1040x760/203114.png'],
  ['J. Grant', 'https://cdn.nba.com/headshots/nba/latest/1040x760/203924.png'],
  ['D. Hunter', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1629631.png'],
  ['F. Wagner', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1630532.png'],
  ['J. Mashburn', 'https://cdn.nba.com/headshots/nba/latest/1040x760/469.png'],
  ['E. Jones', 'https://cdn.nba.com/headshots/nba/latest/1040x760/224.png'],
  ['D. Granger', 'https://cdn.nba.com/headshots/nba/latest/1040x760/101122.png'],
  ['C. Butler', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2406.png'],
  ['P. Banchero', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1631094.png'],
  ['J. Williams SF', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1631114.png'],
  ['B. Miller', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1641706.png'],
  ['J. Green SG', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1630224.png'],
  ['D. Finney-Smith', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1627827.png'],
  ['H. Barnes', 'https://cdn.nba.com/headshots/nba/latest/1040x760/203084.png'],
  ['D. Brooks', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1628415.png'],
  ['J. McDaniels', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1630183.png'],
  ['K. Murray SF', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1631099.png'],
  ['G. Hayward', 'https://cdn.nba.com/headshots/nba/latest/1040x760/202330.png'],
  ['A. Dantley', 'https://cdn.nba.com/headshots/nba/latest/1040x760/76504.png'],
  ['S. Jackson SF', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1536.png'],
  ['C. Maggette', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1894.png'],
  ['J. Wilkes', 'https://cdn.nba.com/headshots/nba/latest/1040x760/78532.png'],
  ['M. Barnes SF', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2440.png'],
  ['K. Oubre Jr.', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1626162.png'],
  ['T. Murphy III', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1630530.png'],
  ['M. Porter Jr.', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1629008.png'],
  ['A. Nesmith', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1630174.png'],
  ['J. Isaac SF', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1628371.png'],
  ['J. Crowder', 'https://cdn.nba.com/headshots/nba/latest/1040x760/203109.png'],
  ['T. Ariza', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2772.png'],
  ['S. Battier', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2203.png'],
  ['T. Chambers', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1472.png'],
  ['K. Vandeweghe', 'https://cdn.nba.com/headshots/nba/latest/1040x760/78404.png'],
  ['B. Dandridge', 'https://cdn.nba.com/headshots/nba/latest/1040x760/76500.png'],
  ['J. Posey', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1899.png'],
  ['C. Walker', 'https://cdn.nba.com/headshots/nba/latest/1040x760/78435.png'],
  ['P. Arizin', 'https://cdn.nba.com/headshots/nba/latest/1040x760/76056.png'],
  ['M. Cooper', 'https://cdn.nba.com/headshots/nba/latest/1040x760/76444.png'],
  ['C. Maxwell', 'https://cdn.nba.com/headshots/nba/latest/1040x760/77487.png'],
  ['H. Turkoglu', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2045.png'],
  ['N. Batum', 'https://cdn.nba.com/headshots/nba/latest/1040x760/201587.png'],
  ['D. Gallinari', 'https://cdn.nba.com/headshots/nba/latest/1040x760/201568.png'],
  ['Y. Watanabe', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1629139.png'],
  ['J. Childress', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2735.png'],
  ['A. Nocioni', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2804.png'],
  ['S. Barnes', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1630567.png'],
  ['R. Barrett', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1629628.png'],
  ['R. Covington', 'https://cdn.nba.com/headshots/nba/latest/1040x760/203496.png'],
  ['P. Tucker SF', 'https://cdn.nba.com/headshots/nba/latest/1040x760/200782.png'],
  ['J. Vanderbilt SF', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1629020.png'],
  ['K. Kuzma', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1628398.png'],
  ['T. Prince SF', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2419.png'],
  ['L. Deng', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2736.png'],
  ['D. Schrempf', 'https://cdn.nba.com/headshots/nba/latest/1040x760/96.png'],
  ['M. Pietrus', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2554.png'],
  ['D. Miles', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2032.png'],
  ['C. Flagg', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1642843.png'],
  ['V. Radmanovic', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2209.png']
,
  ['G. Antetokounmpo', 'https://cdn.nba.com/headshots/nba/latest/1040x760/203507.png'],
  ['Z. Williamson', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1629627.png'],
  ['P. Siakam', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1627783.png'],
  ['J. Randle', 'https://cdn.nba.com/headshots/nba/latest/1040x760/203944.png'],
  ['D. Sabonis', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1627734.png'],
  ['L. Markkanen', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1628374.png'],
  ['K. Porzingis', 'https://cdn.nba.com/headshots/nba/latest/1040x760/204001.png'],
  ['J. Jackson Jr.', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1628991.png'],
  ['A. Gordon', 'https://cdn.nba.com/headshots/nba/latest/1040x760/203932.png'],
  ['T. Duncan', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1495.png']
,
  ['K. Malone', 'https://cdn.nba.com/headshots/nba/latest/1040x760/252.png'],
  ['C. Barkley', 'https://cdn.nba.com/headshots/nba/latest/1040x760/787.png'],
  ['D. Nowitzki', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1717.png'],
  ['K. Garnett', 'https://cdn.nba.com/headshots/nba/latest/1040x760/708.png'],
  ['D. Rodman', 'https://cdn.nba.com/headshots/nba/latest/1040x760/23.png'],
  ['K. McHale', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1450.png'],
  ['B. McAdoo', 'https://cdn.nba.com/headshots/nba/latest/1040x760/77498.png'],
  ['P. Gasol', 'https://cdn.nba.com/headshots/nba/latest/1040x760/2200.png'],
  ['S. Kemp', 'https://cdn.nba.com/headshots/nba/latest/1040x760/431.png'],
  ['B. Griffin', 'https://cdn.nba.com/headshots/nba/latest/1040x760/201933.png'],
  ['S. Curry', 'https://cdn.nba.com/headshots/nba/latest/1040x760/201939.png'],
  ['J. Morant', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1630533.png'],
  ['D. Fox', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1628368.png'],
  ['J. Harden', 'https://cdn.nba.com/headshots/nba/latest/1040x760/201935.png'],
  ['D. Rose', 'https://cdn.nba.com/headshots/nba/latest/1040x760/201565.png'],
  ['D. Mitchell', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1628378.png'],
  ['T. Haliburton', 'https://cdn.nba.com/headshots/nba/latest/1040x760/1630169.png']
];

const POSITION_STAT_INDEX: Record<Position, number> = { PG: 0, SG: 1, SF: 2, PF: 3, C: 4 };

/**
 * Refines the original 1–10 ratings to tenths and applies a small,
 * deterministic per-player/per-attribute balance reduction (0.1–0.3).
 */
function tuneStat(value: number, playerIndex: number, statIndex: number, position: Position): number {
  const reduction = (1 + ((playerIndex * 2 + statIndex + POSITION_STAT_INDEX[position]) % 3)) / 10;
  return Math.max(1, Number((value - reduction).toFixed(1)));
}

function getTwoPointRating(name: string, position: Position, threePoint: number, dunk: number, index: number): number {
  const signature = SIGNATURE_TWO_POINT_RATINGS[name];
  if (signature !== undefined) return signature;
  const careerPct = CAREER_TWO_POINT_PERCENTAGES[name];
  if (careerPct !== undefined) {
    const calibrated = 6.8 + (careerPct - 0.52) * 18 + (TWO_POINT_SHOT_DIFFICULTY[name] ?? 0);
    return Number(Math.max(1, Math.min(10, calibrated)).toFixed(1));
  }
  const positionAdjustment: Record<Position, number> = { PG: 0.2, SG: 0.15, SF: 0.05, PF: -0.1, C: -0.25 };
  return tuneStat(5.8 + (threePoint - 5) * 0.30 + (dunk - 5) * 0.12 + positionAdjustment[position], index, 4, position);
}

function isValidStat(value: number): boolean {
  return Number.isFinite(value) && value >= 1 && value <= 10 &&
    Math.abs(value * 10 - Math.round(value * 10)) < 1e-8;
}

function buildPlayer(position: Position, row: Row, index: number): PlayerProfile {
  const [name, number, skinTone, heightScale, bodyWidth, hairStyle, beardStyle, accessoryCode, speed, threePoint, dunk, defense] = row;
  const look = SIGNATURE_LOOKS[name];
  const resolvedHair = look?.hairStyle ?? hairStyle;
  const resolvedBeard = look?.beardStyle ?? beardStyle;
  const resolvedHairColor = look?.hairColor ?? (skinTone === 'light' || skinTone === 'tan' ? '#49352d' : '#201e26');
  return {
    id: position + '-' + String(index + 1).padStart(2, '0'),
    name, position, number,
    appearance: {
      skinTone: look?.skinTone ?? skinTone,
      hairColor: resolvedHairColor,
      hairAccentColor: look?.hairAccentColor ?? (resolvedHairColor === '#201e26' ? '#51434a' : '#b18b65'),
      facialHairColor: look?.facialHairColor ?? '#30211d',
      headbandColor: look?.headbandColor ?? '#f6f0e5',
      headShape: look?.headShape ?? 'round',
      browStyle: look?.browStyle ?? 'normal',
      heightScale, bodyWidth,
      hairStyle: resolvedHair,
      beardStyle: resolvedBeard,
      accessories: {
        headband: look?.headband ?? accessoryCode.includes('h'),
        armSleeve: look?.armSleeve ?? accessoryCode.includes('a'),
        goggles: look?.goggles ?? accessoryCode.includes('g'),
        armTattoos: look?.armTattoos ?? false,
        wristbands: look?.wristbands ?? false
      }
    },
    stats: {
      speed: SIGNATURE_STAT_OVERRIDES[name]?.speed ?? tuneStat(speed, index, 0, position),
      threePoint: SIGNATURE_STAT_OVERRIDES[name]?.threePoint ?? tuneStat(threePoint, index, 1, position),
      twoPoint: getTwoPointRating(name, position,
        SIGNATURE_STAT_OVERRIDES[name]?.threePoint ?? tuneStat(threePoint, index, 1, position),
        SIGNATURE_STAT_OVERRIDES[name]?.dunk ?? tuneStat(dunk, index, 2, position), index),
      dunk: SIGNATURE_STAT_OVERRIDES[name]?.dunk ?? tuneStat(dunk, index, 2, position),
      defense: SIGNATURE_STAT_OVERRIDES[name]?.defense ?? tuneStat(defense, index, 3, position)
    }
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

const EXPECTED_PLAYERS_BY_POSITION: Record<Position, number> = { PG: 118, SG: 121, SF: 118, PF: 121, C: 118 };
const rosterIds = new Set(PLAYERS.map((player) => player.id));
const invalidProfile = PLAYERS.find((player) => {
  const stats = Object.values(player.stats);
  return stats.some((value) => !isValidStat(value)) ||
    player.appearance.heightScale < 0.9 || player.appearance.heightScale > 1.28 ||
    player.appearance.bodyWidth < 0.9 || player.appearance.bodyWidth > 1.35 ||
    !Number.isInteger(player.number) || player.number < 0 || player.number > 99;
});

const rosterNames = new Set(PLAYERS.map((player) => player.name.trim().toLowerCase()));
if (
  PLAYERS.length !== 596 ||
  rosterIds.size !== 596 ||
  rosterNames.size !== 596 ||
  (['PG', 'SG', 'SF', 'PF', 'C'] as Position[]).some((pos) => PLAYERS_BY_POSITION[pos].length !== EXPECTED_PLAYERS_BY_POSITION[pos]) ||
  invalidProfile
) {
  throw new Error('Roster integrity check failed: expected 596 uniquely named players, a balanced 118–121 players per position, and valid profile ranges.');
}

// ---------------------------------------------------------------------------
// Starter players: the only players a new save owns. Everyone in PLAYERS has to
// be drawn with gold.

/** Converts a real height in cm to the sprite height scale used by the roster. */
function heightScaleFromCm(cm: number): number {
  return Math.round((0.95 + (cm - 188) * 0.0118) * 100) / 100;
}

const BLACK_HAIR = { hairColor: '#17151a', hairAccentColor: '#51434a', facialHairColor: '#211a1b' };

export const STARTER_PLAYERS: PlayerProfile[] = [
  {
    id: 'MY-01', name: '노윤성', position: 'SF', number: 1,
    appearance: {
      skinTone: 'brown', ...BLACK_HAIR, headbandColor: '#f6f0e5', headShape: 'round', browStyle: 'normal',
      heightScale: heightScaleFromCm(174), bodyWidth: 1.15, hairStyle: 'fade', beardStyle: 'none',
      accessories: { armSleeve: true }
    },
    stats: { speed: 5.5, threePoint: 6, twoPoint: 5.8, dunk: 1, defense: 5.5 }
  },
  {
    id: 'MY-02', name: '김대현', position: 'SG', number: 2,
    appearance: {
      skinTone: 'brown', ...BLACK_HAIR, headbandColor: '#f6f0e5', headShape: 'round', browStyle: 'unibrow',
      heightScale: heightScaleFromCm(171), bodyWidth: 1.0, hairStyle: 'buzz', beardStyle: 'stubble',
      accessories: { goggles: true }
    },
    stats: { speed: 6, threePoint: 5, twoPoint: 5.2, dunk: 1, defense: 6 }
  },
  {
    id: 'MY-03', name: '권기석', position: 'C', number: 3,
    appearance: {
      skinTone: 'brown', ...BLACK_HAIR, headbandColor: '#f6f0e5', headShape: 'long', browStyle: 'normal',
      heightScale: heightScaleFromCm(186), bodyWidth: 0.9, hairStyle: 'dandy', beardStyle: 'none',
      accessories: { wristbands: true }
    },
    stats: { speed: 5, threePoint: 4, twoPoint: 5.0, dunk: 5, defense: 6 }
  },
  {
    id: 'HU-01', name: '한유민', position: 'PG', number: 17,
    appearance: {
      skinTone: 'light', hairColor: '#17151a', hairAccentColor: '#51434a', facialHairColor: '#211a1b',
      headbandColor: '#f6f0e5', headShape: 'round', browStyle: 'normal',
      heightScale: heightScaleFromCm(171), bodyWidth: 1.0, hairStyle: 'bowl', beardStyle: 'none',
      accessories: { glasses: true }
    },
    stats: { speed: 6, threePoint: 3, twoPoint: 5.6, dunk: 1, defense: 5 }
  },
  {
    id: 'KT-01', name: '김태완', position: 'PG', number: 9,
    appearance: {
      skinTone: 'light', hairColor: '#76533a', hairAccentColor: '#a77a55', facialHairColor: '#59402f',
      headbandColor: '#f6f0e5', headShape: 'round', browStyle: 'normal',
      heightScale: heightScaleFromCm(171), bodyWidth: 1.0, hairStyle: 'middle_part', beardStyle: 'stubble',
      accessories: { bracelet: true, braceletColor: '#c08b54' }
    },
    stats: { speed: 5, threePoint: 3, twoPoint: 5.5, dunk: 1, defense: 4 }
  }
];

const invalidStarter = STARTER_PLAYERS.find((player) => Object.values(player.stats).some((value) => !isValidStat(value)));
if (STARTER_PLAYERS.length !== 5 || invalidStarter || new Set(STARTER_PLAYERS.map((player) => player.id)).size !== 5) {
  throw new Error('Starter roster integrity check failed: expected five unique starters with valid 1.0–10.0 ratings.');
}

/** Every player that can appear in the game: five starters plus the 500-player collectible pool. */
export const ALL_PLAYERS: PlayerProfile[] = [...STARTER_PLAYERS, ...PLAYERS];

export function findPlayer(id: string): PlayerProfile | undefined {
  return ALL_PLAYERS.find((player) => player.id === id);
}