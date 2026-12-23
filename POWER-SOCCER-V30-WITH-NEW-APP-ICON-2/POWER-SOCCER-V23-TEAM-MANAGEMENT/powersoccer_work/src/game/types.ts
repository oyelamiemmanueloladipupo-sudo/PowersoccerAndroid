export type ScreenId =
  | 'intro'
  | 'menu'
  | 'career'
  | 'quick_match'
  | 'leagues'
  | 'nations'
  | 'training'
  | 'team_management'
  | 'transfers'
  | 'stadiums'
  | 'daily_rewards'
  | 'profile'
  | 'settings'
  | 'match'
  | 'training_drill';

export type NationalCupId =
  | 'world_cup'
  | 'afcon'
  | 'euro_cup'
  | 'copa_america'
  | 'gold_cup'
  | 'asian_cup'
  | 'ofc_nations';

export type ContinentId =
  | 'africa'
  | 'europe'
  | 'south_america'
  | 'north_america'
  | 'asia'
  | 'oceania';

export type LeagueId =
  | 'la_liga'
  | 'champions_league'
  | 'bundesliga'
  | 'serie_a'
  | 'premier_league'
  | 'ligue_1'
  | 'eredivisie'
  | 'liga_portugal'
  | 'saudi_pro'
  | 'mls';

export type FormationId =
  | '4-3-3 Attack'
  | '4-3-3 Holding'
  | '4-2-3-1'
  | '4-4-2'
  | '3-5-2'
  | '3-4-2-1'
  | '4-1-2-1-2';

export type TournamentStage = 'group' | 'semi_final' | 'final' | 'champion';

export type CrestPattern = 'shield' | 'circle' | 'diamond' | 'banner' | 'hexagon' | 'crowned' | 'star';
export type CrestEmblem = 'code' | 'star' | 'ball' | 'bolt' | 'crown' | 'stripes';

export interface ClubLogoConfig {
  shape: CrestPattern;
  emblem: CrestEmblem;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export type Position = 'GK' | 'DEF' | 'MID' | 'FWD';

export type Difficulty = 'easy' | 'normal' | 'hard' | 'world_class';

export type CameraMode = 'broadcast' | 'dynamic' | 'end_to_end';

export type CelebrationStyle =
  | 'crossed_arms' // Mbappe
  | 'siuuu' // Ronaldo
  | 'open_arms' // Bellingham
  | 'samba' // Vinicius Jr. / Neymar
  | 'zen' // Haaland
  | 'bow_slide' // Salah
  | 'crown_304' // Lamine Yamal
  | 'point_sky' // Messi
  | 'cold_palmer' // Cole Palmer
  | 'mask_roar' // Viktor Gyokeres / Osimhen
  | 'dybala_mask' // Paulo Dybala
  | 'camera_snap' // Heung-min Son
  | 'hotline_dance' // Antoine Griezmann
  | 'salute' // Lewandowski / Kane / Saka / Valverde
  | 'knee_slide' // Default / Lautaro
  | 'ear_cup' // crowd-listening gesture
  | 'finger_lips' // quiet-the-crowd gesture
  | 'heart_hands' // heart gesture
  | 'phone_call' // phone-call gesture
  | 'shrug' // relaxed shoulder shrug
  | 'arms_wide'; // big-match arms-wide pose

export type SkinTone = '#f2c9a5' | '#d89d72' | '#a66d46' | '#6b4226';

export interface Player {
  id: string;
  name: string;
  shortName: string;
  number: number;
  position: Position;
  clubOrigin: string;
  nationality: string;
  ovr: number;
  pace: number;
  shooting: number;
  passing: number;
  dribbling: number;
  defending: number;
  physical: number;
  fitness: number; // 0-100
  injuryMatches: number; // 0 = fit
  yellowCards: number;
  suspendedMatches: number;
  value: number; // Power Coins
  goals: number;
  celebration: CelebrationStyle;
  skinTone: SkinTone;
  hairColor: string;
  isSpecial?: boolean;
  trainingLevel?: number;
  /** Preferred striking foot, used for shot/skill animation selection. */
  preferredFoot?: 'left' | 'right' | 'both';
}

export interface Manager {
  id: string;
  name: string;
  nationality: string;
  formation: '2-2-1' | '1-2-2' | '2-1-2' | '1-3-1';
  tactic: 'Counter Attack' | 'Tiki-Taka' | 'Gegenpress' | 'Total Attack';
  attackBoost: number;
  defenseBoost: number;
  staminaBoost: number;
  /** 0-100 coaching attributes used in the club-strength calculation. */
  overall?: number;
  attacking?: number;
  defending?: number;
  tactics?: number;
  development?: number;
  portraitUrl?: string;
  price: number;
  owned: boolean;
}

export interface Club {
  id: string;
  name: string;
  shortName: string;
  leagueId: LeagueId;
  secondaryLeagues?: LeagueId[];
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  kitStripe: 'solid' | 'vertical' | 'sash' | 'half';
  crestPattern: CrestPattern;
  logoConfig?: ClubLogoConfig;
  formation?: FormationId;
  rating: number;
  stadiumId: string;
  managerName: string;
  players: Player[];
}

export interface LeagueDef {
  id: LeagueId;
  name: string;
  region: string;
  primaryColor: string;
  accentColor: string;
  trophyName: string;
}

export interface Stadium {
  id: string;
  name: string;
  city: string;
  capacity: number;
  level: number; // 1-3
  price: number;
  theme: 'bernabeu' | 'camp_nou' | 'allianz' | 'wembley' | 'neo_sky';
  skyTop: string;
  skyBottom: string;
  tierPrimary: string;
  tierSecondary: string;
  ledColorA: string;
  ledColorB: string;
  roofStyle: 'retractable' | 'open_bowl' | 'glow_dome' | 'royal_arch' | 'neo_rings';
  animated: boolean;
  coinBonusPct: number;
  description: string;
}

export interface DailyReward {
  day: number;
  title: string;
  kind: 'coins' | 'fitness' | 'training_boost' | 'special_player';
  amount?: number;
  playerId?: string;
}

export interface LeagueStandingRow {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface MatchRecord {
  id: string;
  date: string;
  mode: 'career' | 'quick_match' | 'league' | 'nations';
  leagueId?: LeagueId;
  cupId?: NationalCupId;
  homeName: string;
  awayName: string;
  homeScore: number;
  awayScore: number;
  yellowCards: number;
  redCards: number;
  injuries: string[];
  coinsEarned: number;
  wonTrophy?: string;
}

export interface MatchSummary {
  mode: 'career' | 'quick_match' | 'league' | 'nations';
  leagueId?: LeagueId;
  cupId?: NationalCupId;
  homeClub: Club;
  awayClub: Club;
  homeScore: number;
  awayScore: number;
  scorers: { name: string; team: 'home' | 'away'; minute: number }[];
  yellowCards: { playerId: string; playerName: string; team: 'home' | 'away'; minute: number }[];
  redCards: { playerId: string; playerName: string; team: 'home' | 'away'; minute: number }[];
  injuries: { playerId: string; playerName: string; team: 'home' | 'away'; matches: number }[];
  /** POWER SOCCER match award, calculated from match events and player rating. */
  mvp?: { playerId: string; playerName: string; team: 'home' | 'away'; rating: number; reason: string };
  coinsEarned: number;
  isCupFinal: boolean;
  wonTrophy?: string;
}

export interface GameSettings {
  difficulty: Difficulty;
  halfMinutes: number; // 1.5, 2.5, 4
  cameraMode: CameraMode;
  muted: boolean;
  showTouchControls: 'auto' | 'on' | 'off';
}

export interface ProfileStats {
  managerAlias: string;
  clubName: string;
  level: number;
  xp: number;
  matchesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  goalsScored: number;
  goalsConceded: number;
  cleanSheets: number;
  trophiesWon: string[];
  totalCoinsEarned: number;
  yellowCards: number;
  redCards: number;
  injuriesSuffered: number;
  history: MatchRecord[];
}

export interface SaveState {
  version: number;
  powerCoins: number;
  fitnessPacks: number;
  trainingBoosts: number;
  careerSquad: Player[];
  activeManagerId: string;
  ownedManagerIds: string[];
  ownedStadiumIds: string[];
  activeStadiumId: string;
  stadiumUpgrades: Record<string, { capacityLevel: number; pitchLevel: number; lightsLevel: number }>;
  activeLeagueId: LeagueId;
  selectedLeagueClubId: string;
  leagueStandings: Record<LeagueId, LeagueStandingRow[]>;
  leagueMatchday: Record<LeagueId, number>;
  activeCupId: NationalCupId;
  nationStandings: Record<NationalCupId, LeagueStandingRow[]>;
  nationMatchday: Record<NationalCupId, number>;
  cupStage: Record<NationalCupId, TournamentStage>;
  careerLogo: ClubLogoConfig;
  careerFormation: FormationId;
  captainId: string;
  setPieceTakers: { penalty: string; freeKick: string; corner: string };
  playStyle: 'balanced' | 'attacking' | 'defensive';
  careerSeason: number;
  careerMatchday: number;
  careerPoints: number;
  dailyStreak: number;
  lastClaimDate: string | null;
  claimedDays: number[];
  transferPurchasedIds: string[];
  settings: GameSettings;
  profile: ProfileStats;
}
