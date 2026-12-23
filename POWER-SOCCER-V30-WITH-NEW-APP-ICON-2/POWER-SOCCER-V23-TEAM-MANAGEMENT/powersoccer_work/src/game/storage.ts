import {
  buildInitialStandings,
  INITIAL_CAREER_SQUAD,
  LEAGUES,
  MANAGERS,
  STADIUMS,
} from './data';
import { buildInitialNationStandings, NATIONAL_CUPS } from './nationsData';
import {
  CrestEmblem,
  CrestPattern,
  FormationId,
  LeagueId,
  NationalCupId,
  SaveState,
} from './types';

const VALID_SHAPES = new Set<CrestPattern>([
  'shield',
  'circle',
  'diamond',
  'banner',
  'hexagon',
  'crowned',
  'star',
]);
const VALID_EMBLEMS = new Set<CrestEmblem>(['code', 'star', 'ball', 'bolt', 'crown', 'stripes']);
const VALID_FORMATIONS = new Set<FormationId>([
  '4-3-3 Attack',
  '4-3-3 Holding',
  '4-2-3-1',
  '4-4-2',
  '3-5-2',
  '3-4-2-1',
  '4-1-2-1-2',
]);
const asColor = (val: unknown, fallback: string): string =>
  typeof val === 'string' && val.trim().startsWith('#') ? val.trim() : fallback;
const asPosInt = (val: unknown, fallback: number, min = 0): number =>
  typeof val === 'number' && Number.isFinite(val) ? Math.max(min, Math.floor(val)) : fallback;

const STORAGE_KEY = 'power_soccer_matech_save_v1';

export function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function createDefaultSave(): SaveState {
  return {
    version: 1,
    powerCoins: 6500,
    fitnessPacks: 3,
    trainingBoosts: 2,
    careerSquad: INITIAL_CAREER_SQUAD.map((p) => ({ ...p })),
    activeManagerId: 'mgr_ancelotti',
    ownedManagerIds: ['mgr_ancelotti'],
    ownedStadiumIds: ['bernabeu'],
    activeStadiumId: 'bernabeu',
    stadiumUpgrades: {
      bernabeu: { capacityLevel: 1, pitchLevel: 1, lightsLevel: 1 },
    },
    activeLeagueId: 'la_liga',
    selectedLeagueClubId: 'real_madrid',
    leagueStandings: buildInitialStandings(),
    leagueMatchday: {
      la_liga: 1,
      champions_league: 1,
      premier_league: 1,
      bundesliga: 1,
      serie_a: 1,
      ligue_1: 1,
      eredivisie: 1,
      liga_portugal: 1,
      saudi_pro: 1,
      mls: 1,
    },
    activeCupId: 'world_cup',
    nationStandings: buildInitialNationStandings(),
    nationMatchday: {
      world_cup: 1,
      afcon: 1,
      euro_cup: 1,
      copa_america: 1,
      gold_cup: 1,
      asian_cup: 1,
      ofc_nations: 1,
    },
    cupStage: {
      world_cup: 'group',
      afcon: 'group',
      euro_cup: 'group',
      copa_america: 'group',
      gold_cup: 'group',
      asian_cup: 'group',
      ofc_nations: 'group',
    },
    careerLogo: {
      shape: 'crowned',
      emblem: 'star',
      primaryColor: '#0f172a',
      secondaryColor: '#d4a017',
      accentColor: '#fbbf24',
    },
    careerFormation: '4-3-3 Attack',
    captainId: INITIAL_CAREER_SQUAD[0]?.id || '',
    setPieceTakers: { penalty: INITIAL_CAREER_SQUAD.find(p => p.shooting >= 80)?.id || INITIAL_CAREER_SQUAD[0]?.id || '', freeKick: INITIAL_CAREER_SQUAD.find(p => p.passing >= 80)?.id || INITIAL_CAREER_SQUAD[0]?.id || '', corner: INITIAL_CAREER_SQUAD.find(p => p.passing >= 75)?.id || INITIAL_CAREER_SQUAD[0]?.id || '' },
    playStyle: 'balanced',
    careerSeason: 1,
    careerMatchday: 1,
    careerPoints: 0,
    dailyStreak: 0,
    lastClaimDate: null,
    claimedDays: [],
    transferPurchasedIds: [],
    settings: {
      difficulty: 'normal',
      halfMinutes: 1.5,
      cameraMode: 'broadcast',
      muted: false,
      showTouchControls: 'auto',
    },
    profile: {
      managerAlias: 'Emmanuel tech Boss',
      clubName: 'Power XI FC',
      level: 1,
      xp: 120,
      matchesPlayed: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsScored: 0,
      goalsConceded: 0,
      cleanSheets: 0,
      trophiesWon: [],
      totalCoinsEarned: 6500,
      yellowCards: 0,
      redCards: 0,
      injuriesSuffered: 0,
      history: [],
    },
  };
}

export function loadSave(): SaveState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveState>;
    const def = createDefaultSave();
    if (!parsed || typeof parsed !== 'object') return def;

    const validLeagueIds = new Set<string>(LEAGUES.map((l) => l.id));
    const validCupIds = new Set<string>(NATIONAL_CUPS.map((c) => c.id));
    const validManagerIds = new Set<string>(MANAGERS.map((m) => m.id));
    const validStadiumIds = new Set<string>(STADIUMS.map((s) => s.id));

    const mergedLeagueStandings = { ...def.leagueStandings };
    if (parsed.leagueStandings && typeof parsed.leagueStandings === 'object') {
      for (const [k, v] of Object.entries(parsed.leagueStandings)) {
        if (validLeagueIds.has(k) && Array.isArray(v)) {
          mergedLeagueStandings[k as LeagueId] = v;
        }
      }
    }
    const mergedMatchdays: Record<LeagueId, number> = {
      ...def.leagueMatchday,
      ...(parsed.leagueMatchday && typeof parsed.leagueMatchday === 'object' ? parsed.leagueMatchday : {}),
    };
    const mergedNationStandings = { ...def.nationStandings };
    if (parsed.nationStandings && typeof parsed.nationStandings === 'object') {
      for (const [k, v] of Object.entries(parsed.nationStandings)) {
        if (validCupIds.has(k) && Array.isArray(v)) {
          mergedNationStandings[k as NationalCupId] = v;
        }
      }
    }
    const mergedNationMatchdays: Record<NationalCupId, number> = {
      ...def.nationMatchday,
      ...(parsed.nationMatchday && typeof parsed.nationMatchday === 'object' ? parsed.nationMatchday : {}),
    };
    const mergedCupStage = {
      ...def.cupStage,
      ...(parsed.cupStage && typeof parsed.cupStage === 'object' ? parsed.cupStage : {}),
    };
    const safeSquad =
      Array.isArray(parsed.careerSquad) && parsed.careerSquad.length > 0
        ? parsed.careerSquad.filter(
            (p): p is NonNullable<typeof p> =>
              Boolean(
                p &&
                  typeof p === 'object' &&
                  typeof p.id === 'string' &&
                  p.id.length > 0 &&
                  typeof p.name === 'string' &&
                  p.name.length > 0
              )
          )
        : def.careerSquad;
    const rawLogo = parsed.careerLogo && typeof parsed.careerLogo === 'object' ? parsed.careerLogo : undefined;
    const safeLogo = {
      shape: rawLogo && VALID_SHAPES.has(rawLogo.shape) ? rawLogo.shape : def.careerLogo.shape,
      emblem: rawLogo && VALID_EMBLEMS.has(rawLogo.emblem) ? rawLogo.emblem : def.careerLogo.emblem,
      primaryColor: asColor(rawLogo?.primaryColor, def.careerLogo.primaryColor),
      secondaryColor: asColor(rawLogo?.secondaryColor, def.careerLogo.secondaryColor),
      accentColor: asColor(rawLogo?.accentColor, def.careerLogo.accentColor),
    };
    const rawProfile = parsed.profile && typeof parsed.profile === 'object' ? parsed.profile : undefined;
    const safeClubName =
      typeof rawProfile?.clubName === 'string' && rawProfile.clubName.trim().length > 0
        ? rawProfile.clubName.trim().slice(0, 28)
        : def.profile.clubName;
    const safeAlias =
      typeof rawProfile?.managerAlias === 'string' && rawProfile.managerAlias.trim().length > 0
        ? rawProfile.managerAlias.trim()
        : def.profile.managerAlias;
    const safeSettings = {
      ...def.settings,
      ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
    };
    if (!Number.isFinite(safeSettings.halfMinutes) || safeSettings.halfMinutes <= 0) {
      safeSettings.halfMinutes = def.settings.halfMinutes;
    }

    return {
      ...def,
      ...parsed,
      powerCoins: Number.isFinite(parsed.powerCoins) ? Math.max(0, Number(parsed.powerCoins)) : def.powerCoins,
      fitnessPacks: asPosInt(parsed.fitnessPacks, def.fitnessPacks),
      trainingBoosts: asPosInt(parsed.trainingBoosts, def.trainingBoosts),
      careerSquad: safeSquad.length > 0 ? safeSquad : def.careerSquad,
      activeManagerId:
        typeof parsed.activeManagerId === 'string' && validManagerIds.has(parsed.activeManagerId)
          ? parsed.activeManagerId
          : def.activeManagerId,
      ownedManagerIds:
        Array.isArray(parsed.ownedManagerIds) && parsed.ownedManagerIds.length > 0
          ? parsed.ownedManagerIds
          : def.ownedManagerIds,
      activeStadiumId:
        typeof parsed.activeStadiumId === 'string' && validStadiumIds.has(parsed.activeStadiumId)
          ? parsed.activeStadiumId
          : def.activeStadiumId,
      ownedStadiumIds:
        Array.isArray(parsed.ownedStadiumIds) && parsed.ownedStadiumIds.length > 0
          ? parsed.ownedStadiumIds
          : def.ownedStadiumIds,
      activeLeagueId:
        typeof parsed.activeLeagueId === 'string' && validLeagueIds.has(parsed.activeLeagueId)
          ? (parsed.activeLeagueId as LeagueId)
          : def.activeLeagueId,
      activeCupId:
        typeof parsed.activeCupId === 'string' && validCupIds.has(parsed.activeCupId)
          ? (parsed.activeCupId as NationalCupId)
          : def.activeCupId,
      claimedDays: Array.isArray(parsed.claimedDays) ? parsed.claimedDays : def.claimedDays,
      transferPurchasedIds: Array.isArray(parsed.transferPurchasedIds)
        ? parsed.transferPurchasedIds
        : def.transferPurchasedIds,
      stadiumUpgrades:
        parsed.stadiumUpgrades && typeof parsed.stadiumUpgrades === 'object'
          ? parsed.stadiumUpgrades
          : def.stadiumUpgrades,
      leagueStandings: mergedLeagueStandings,
      leagueMatchday: mergedMatchdays,
      nationStandings: mergedNationStandings,
      nationMatchday: mergedNationMatchdays,
      cupStage: mergedCupStage,
      careerLogo: safeLogo,
      captainId: typeof parsed.captainId === 'string' && safeSquad.some(p => p.id === parsed.captainId) ? parsed.captainId : (safeSquad[0]?.id || ''),
      setPieceTakers: {
        penalty: typeof parsed.setPieceTakers?.penalty === 'string' && safeSquad.some(p => p.id === parsed.setPieceTakers?.penalty) ? parsed.setPieceTakers.penalty : (safeSquad[0]?.id || ''),
        freeKick: typeof parsed.setPieceTakers?.freeKick === 'string' && safeSquad.some(p => p.id === parsed.setPieceTakers?.freeKick) ? parsed.setPieceTakers.freeKick : (safeSquad[0]?.id || ''),
        corner: typeof parsed.setPieceTakers?.corner === 'string' && safeSquad.some(p => p.id === parsed.setPieceTakers?.corner) ? parsed.setPieceTakers.corner : (safeSquad[0]?.id || ''),
      },
      playStyle: parsed.playStyle === 'attacking' || parsed.playStyle === 'defensive' ? parsed.playStyle : 'balanced',
      careerFormation:
        parsed.careerFormation && VALID_FORMATIONS.has(parsed.careerFormation)
          ? parsed.careerFormation
          : def.careerFormation,
      careerSeason: asPosInt(parsed.careerSeason, def.careerSeason, 1),
      careerMatchday: asPosInt(parsed.careerMatchday, def.careerMatchday, 1),
      careerPoints: asPosInt(parsed.careerPoints, def.careerPoints, 0),
      dailyStreak: asPosInt(parsed.dailyStreak, def.dailyStreak, 0),
      settings: safeSettings,
      profile: {
        ...def.profile,
        ...(rawProfile || {}),
        clubName: safeClubName,
        managerAlias: safeAlias,
        trophiesWon: Array.isArray(rawProfile?.trophiesWon) ? rawProfile.trophiesWon : def.profile.trophiesWon,
        history: Array.isArray(rawProfile?.history) ? rawProfile.history : def.profile.history,
      },
    };
  } catch {
    return createDefaultSave();
  }
}

export function writeSave(state: SaveState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or disabled; ignore gracefully.
  }
}
