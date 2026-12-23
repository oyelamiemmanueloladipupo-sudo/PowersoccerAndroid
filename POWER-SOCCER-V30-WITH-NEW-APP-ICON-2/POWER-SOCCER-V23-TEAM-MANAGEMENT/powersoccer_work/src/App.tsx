import { useEffect, useState } from 'react';
import {
  CLUBS,
  computeTeamRating,
  DAILY_REWARDS,
  MANAGERS,
  SPECIAL_PLAYERS,
  STADIUMS,
} from './game/data';
import { soundEngine } from './game/audio';
import { createDefaultSave, getTodayKey, loadSave, writeSave } from './game/storage';
import {
  Club,
  ClubLogoConfig,
  Difficulty,
  FormationId,
  GameSettings,
  LeagueId,
  MatchSummary,
  NationalCupId,
  Player,
  SaveState,
  ScreenId,
  Stadium,
  TournamentStage,
} from './game/types';
import { IntroCinematic } from './components/IntroCinematic';
import { MainMenu } from './components/MainMenu';
import { CareerHub } from './components/CareerHub';
import { QuickMatchHub } from './components/QuickMatchHub';
import { LeaguesHub } from './components/LeaguesHub';
import { TeamPlanView } from './components/TeamPlanView';
import { MatchCanvas } from './components/MatchCanvas';
import {
  DailyRewardsHub,
  ProfileHub,
  SettingsHub,
  StadiumsHub,
  TrainingHub,
  TeamManagementHub,
  TransfersHub,
} from './components/FeatureHubs';

interface ActiveMatchConfig {
  mode: 'career' | 'quick_match' | 'league' | 'nations' | 'training_drill';
  leagueId?: LeagueId;
  cupId?: NationalCupId;
  homeClub: Club;
  awayClub: Club;
  stadium: Stadium;
  difficulty: Difficulty;
  isCupFinal?: boolean;
  trophyName?: string;
  trainingFocus?: 'penalty' | 'free-kick' | 'corner';
}

export default function App() {
  const [save, setSave] = useState<SaveState>(() => loadSave());
  const [screen, setScreen] = useState<ScreenId>('intro');
  const [returnScreen, setReturnScreen] = useState<ScreenId>('menu');
  const [matchConfig, setMatchConfig] = useState<ActiveMatchConfig | null>(null);
  const [teamPlan, setTeamPlan] = useState<{ club: Club; subtitle?: string; isCareer?: boolean } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    soundEngine.setMuted(save.settings.muted);
  }, [save.settings.muted]);

  useEffect(() => {
    writeSave(save);
  }, [save]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  const buildCareerClub = (): Club => {
    const manager = MANAGERS.find((m) => m.id === save.activeManagerId) || MANAGERS[0];
    const shortCode =
      save.profile.clubName
        .trim()
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 3) || 'PXI';
    return {
      id: 'power_xi',
      name: save.profile.clubName,
      shortName: shortCode,
      leagueId: 'champions_league',
      primaryColor: save.careerLogo.primaryColor,
      secondaryColor: save.careerLogo.secondaryColor,
      accentColor: save.careerLogo.accentColor,
      kitStripe: 'sash',
      crestPattern: save.careerLogo.shape,
      logoConfig: save.careerLogo,
      formation: save.careerFormation,
      rating: computeTeamRating(save.careerSquad),
      stadiumId: save.activeStadiumId,
      managerName: manager.name,
      players: save.careerSquad,
    };
  };

  const getActiveStadium = (): Stadium =>
    STADIUMS.find((s) => s.id === save.activeStadiumId) || STADIUMS[0];

  const handleToggleMute = () => {
    setSave((prev) => ({
      ...prev,
      settings: { ...prev.settings, muted: !prev.settings.muted },
    }));
  };

  const navigate = (next: ScreenId) => {
    setScreen(next);
    soundEngine.playClick();
  };

  const launchMatch = (cfg: ActiveMatchConfig, backTo: ScreenId) => {
    setMatchConfig(cfg);
    setReturnScreen(backTo);
    setScreen(cfg.mode === 'training_drill' ? 'training_drill' : 'match');
    soundEngine.playClick();
  };

  const handleMatchFinish = (summary: MatchSummary) => {
    setSave((prev) => {
      const won = summary.homeScore > summary.awayScore;
      const drawn = summary.homeScore === summary.awayScore;
      const cleanSheet = summary.awayScore === 0;

      // Update career squad fitness, injuries & red card suspensions
      let updatedSquad = prev.careerSquad.map((pl) => {
        const reducedFit = summary.mode === 'career' ? Math.max(38, pl.fitness - 11) : pl.fitness;
        const injury = summary.injuries.find((i) => i.playerId === pl.id);
        const red = summary.redCards.find((r) => r.playerId === pl.id);
        const prevInj = Math.max(0, pl.injuryMatches - (summary.mode === 'career' ? 1 : 0));
        const prevSus = Math.max(0, pl.suspendedMatches - (summary.mode === 'career' ? 1 : 0));
        return {
          ...pl,
          fitness: reducedFit,
          injuryMatches: injury ? injury.matches : prevInj,
          suspendedMatches: red ? 1 : prevSus,
        };
      });

      // Update League standings if applicable
      let updatedStandings = { ...prev.leagueStandings };
      let updatedMatchdays = { ...prev.leagueMatchday };
      if (summary.mode === 'league' && summary.leagueId) {
        const rows = (prev.leagueStandings[summary.leagueId] || []).map((row) => {
          if (row.clubId === summary.homeClub.id) {
            return {
              ...row,
              played: row.played + 1,
              won: row.won + (won ? 1 : 0),
              drawn: row.drawn + (drawn ? 1 : 0),
              lost: row.lost + (!won && !drawn ? 1 : 0),
              gf: row.gf + summary.homeScore,
              ga: row.ga + summary.awayScore,
              points: row.points + (won ? 3 : drawn ? 1 : 0),
            };
          }
          if (row.clubId === summary.awayClub.id) {
            return {
              ...row,
              played: row.played + 1,
              won: row.won + (!won && !drawn ? 1 : 0),
              drawn: row.drawn + (drawn ? 1 : 0),
              lost: row.lost + (won ? 1 : 0),
              gf: row.gf + summary.awayScore,
              ga: row.ga + summary.homeScore,
              points: row.points + (!won && !drawn ? 3 : drawn ? 1 : 0),
            };
          }
          return row;
        });
        updatedStandings = { ...updatedStandings, [summary.leagueId]: rows };
        updatedMatchdays = {
          ...updatedMatchdays,
          [summary.leagueId]: (updatedMatchdays[summary.leagueId] || 1) + 1,
        };
      }

      // Update National Cup / World Cup standings & stage progression
      let updatedNationStandings = { ...prev.nationStandings };
      let updatedNationMatchdays = { ...prev.nationMatchday };
      let updatedCupStage = { ...prev.cupStage };
      if (summary.mode === 'nations' && summary.cupId) {
        const rows = (prev.nationStandings[summary.cupId] || []).map((row) => {
          if (row.clubId === summary.homeClub.id) {
            return {
              ...row,
              played: row.played + 1,
              won: row.won + (won ? 1 : 0),
              drawn: row.drawn + (drawn ? 1 : 0),
              lost: row.lost + (!won && !drawn ? 1 : 0),
              gf: row.gf + summary.homeScore,
              ga: row.ga + summary.awayScore,
              points: row.points + (won ? 3 : drawn ? 1 : 0),
            };
          }
          if (row.clubId === summary.awayClub.id) {
            return {
              ...row,
              played: row.played + 1,
              won: row.won + (!won && !drawn ? 1 : 0),
              drawn: row.drawn + (drawn ? 1 : 0),
              lost: row.lost + (won ? 1 : 0),
              gf: row.gf + summary.awayScore,
              ga: row.ga + summary.homeScore,
              points: row.points + (!won && !drawn ? 3 : drawn ? 1 : 0),
            };
          }
          return row;
        });
        updatedNationStandings = { ...updatedNationStandings, [summary.cupId]: rows };
        const nextMd = (updatedNationMatchdays[summary.cupId] || 1) + 1;
        updatedNationMatchdays = { ...updatedNationMatchdays, [summary.cupId]: nextMd };
        if (won) {
          const curSt = prev.cupStage[summary.cupId] || 'group';
          if (curSt === 'group' && nextMd >= 3) {
            updatedCupStage[summary.cupId] = 'semi_final';
          } else if (curSt === 'semi_final') {
            updatedCupStage[summary.cupId] = 'final';
          } else if (curSt === 'final') {
            updatedCupStage[summary.cupId] = 'champion';
          }
        }
      }

      const newXp = prev.profile.xp + (won ? 180 : drawn ? 95 : 50);
      const record = {
        id: `${Date.now()}`,
        date: getTodayKey(),
        mode: summary.mode,
        leagueId: summary.leagueId,
        cupId: summary.cupId,
        homeName: summary.homeClub.shortName,
        awayName: summary.awayClub.shortName,
        homeScore: summary.homeScore,
        awayScore: summary.awayScore,
        yellowCards: summary.yellowCards.filter((c) => c.team === 'home').length,
        redCards: summary.redCards.filter((c) => c.team === 'home').length,
        injuries: summary.injuries.map((i) => i.playerName),
        coinsEarned: summary.coinsEarned,
        wonTrophy: summary.wonTrophy,
      };

      return {
        ...prev,
        powerCoins: prev.powerCoins + summary.coinsEarned,
        careerSquad: updatedSquad,
        leagueStandings: updatedStandings,
        leagueMatchday: updatedMatchdays,
        nationStandings: updatedNationStandings,
        nationMatchday: updatedNationMatchdays,
        cupStage: updatedCupStage,
        careerMatchday: summary.mode === 'career' ? prev.careerMatchday + 1 : prev.careerMatchday,
        careerPoints:
          summary.mode === 'career'
            ? prev.careerPoints + (won ? 3 : drawn ? 1 : 0)
            : prev.careerPoints,
        profile: {
          ...prev.profile,
          xp: newXp,
          level: Math.max(1, Math.floor(newXp / 500) + 1),
          matchesPlayed: prev.profile.matchesPlayed + 1,
          wins: prev.profile.wins + (won ? 1 : 0),
          draws: prev.profile.draws + (drawn ? 1 : 0),
          losses: prev.profile.losses + (!won && !drawn ? 1 : 0),
          goalsScored: prev.profile.goalsScored + summary.homeScore,
          goalsConceded: prev.profile.goalsConceded + summary.awayScore,
          cleanSheets: prev.profile.cleanSheets + (cleanSheet ? 1 : 0),
          trophiesWon: summary.wonTrophy
            ? [...prev.profile.trophiesWon, summary.wonTrophy]
            : prev.profile.trophiesWon,
          totalCoinsEarned: prev.profile.totalCoinsEarned + summary.coinsEarned,
          yellowCards: prev.profile.yellowCards + record.yellowCards,
          redCards: prev.profile.redCards + record.redCards,
          injuriesSuffered: prev.profile.injuriesSuffered + summary.injuries.length,
          history: [record, ...prev.profile.history].slice(0, 20),
        },
      };
    });
  };

  const handleTrainPlayer = (playerId: string) => {
    const useBoost = save.trainingBoosts > 0;
    if (!useBoost && save.powerCoins < 500) {
      showToast('Need 500 Power Coins to train');
      return;
    }
    soundEngine.playCoin();
    setSave((prev) => ({
      ...prev,
      powerCoins: useBoost ? prev.powerCoins : prev.powerCoins - 500,
      trainingBoosts: useBoost ? prev.trainingBoosts - 1 : prev.trainingBoosts,
      careerSquad: prev.careerSquad.map((p) =>
        p.id === playerId
          ? {
              ...p,
              ovr: Math.min(99, p.ovr + 1),
              pace: Math.min(99, p.pace + 1),
              shooting: Math.min(99, p.shooting + 1),
              dribbling: Math.min(99, p.dribbling + 1),
              trainingLevel: (p.trainingLevel || 0) + 1,
            }
          : p
      ),
    }));
    showToast('Player developed +1 OVR!');
  };

  const handleHealPlayer = (playerId: string, useCoins: boolean) => {
    if (useCoins && save.powerCoins < 350) {
      showToast('Need 350 Power Coins to heal');
      return;
    }
    if (!useCoins && save.fitnessPacks <= 0) return;
    soundEngine.playCoin();
    setSave((prev) => ({
      ...prev,
      powerCoins: useCoins ? prev.powerCoins - 350 : prev.powerCoins,
      fitnessPacks: useCoins ? prev.fitnessPacks : prev.fitnessPacks - 1,
      careerSquad: prev.careerSquad.map((p) =>
        p.id === playerId ? { ...p, fitness: 100, injuryMatches: 0 } : p
      ),
    }));
    showToast('Player fully recovered!');
  };

  const handleBuyFitnessPack = () => {
    if (save.powerCoins < 400) {
      showToast('Need 400 Power Coins');
      return;
    }
    soundEngine.playCoin();
    setSave((prev) => ({
      ...prev,
      powerCoins: prev.powerCoins - 400,
      fitnessPacks: prev.fitnessPacks + 1,
    }));
    showToast('Fitness Pack added!');
  };

  const handleBuyPlayer = (player: Player) => {
    if (save.powerCoins < player.value) return;
    soundEngine.playCoin();
    setSave((prev) => ({
      ...prev,
      powerCoins: prev.powerCoins - player.value,
      careerSquad: [...prev.careerSquad, { ...player }],
      transferPurchasedIds: [...prev.transferPurchasedIds, player.id],
    }));
    showToast(`Signed ${player.name}!`);
  };

  const handleSellPlayer = (playerId: string) => {
    const p = save.careerSquad.find((x) => x.id === playerId);
    if (!p || save.careerSquad.length <= 6) return;
    const sellVal = Math.round(p.value * 0.72);
    soundEngine.playCoin();
    setSave((prev) => ({
      ...prev,
      powerCoins: prev.powerCoins + sellVal,
      careerSquad: prev.careerSquad.filter((x) => x.id !== playerId),
    }));
    showToast(`Sold ${p.name} for +${sellVal.toLocaleString()} coins`);
  };

  const handleBuyManager = (managerId: string) => {
    const m = MANAGERS.find((x) => x.id === managerId);
    if (!m || save.powerCoins < m.price) return;
    soundEngine.playCoin();
    setSave((prev) => ({
      ...prev,
      powerCoins: prev.powerCoins - m.price,
      ownedManagerIds: [...prev.ownedManagerIds, managerId],
      activeManagerId: managerId,
    }));
    showToast(`Hired Coach ${m.name}!`);
  };

  const handleBuyStadium = (stadiumId: string) => {
    const s = STADIUMS.find((x) => x.id === stadiumId);
    if (!s || save.powerCoins < s.price) return;
    soundEngine.playTrophyFanfare();
    setSave((prev) => ({
      ...prev,
      powerCoins: prev.powerCoins - s.price,
      ownedStadiumIds: [...prev.ownedStadiumIds, stadiumId],
      activeStadiumId: stadiumId,
      stadiumUpgrades: {
        ...prev.stadiumUpgrades,
        [stadiumId]: { capacityLevel: 1, pitchLevel: 1, lightsLevel: 1 },
      },
    }));
    showToast(`Purchased ${s.name}!`);
  };

  const handleUpgradeStadium = (
    stadiumId: string,
    field: 'capacityLevel' | 'pitchLevel' | 'lightsLevel'
  ) => {
    if (save.powerCoins < 1200) {
      showToast('Need 1,200 Power Coins');
      return;
    }
    soundEngine.playCoin();
    setSave((prev) => {
      const cur = prev.stadiumUpgrades[stadiumId] || { capacityLevel: 1, pitchLevel: 1, lightsLevel: 1 };
      return {
        ...prev,
        powerCoins: prev.powerCoins - 1200,
        stadiumUpgrades: {
          ...prev.stadiumUpgrades,
          [stadiumId]: { ...cur, [field]: Math.min(3, cur[field] + 1) },
        },
      };
    });
    showToast('Stadium upgraded!');
  };

  const handleClaimDaily = (day: number) => {
    const reward = DAILY_REWARDS.find((r) => r.day === day);
    if (!reward) return;
    soundEngine.playTrophyFanfare();
    setSave((prev) => {
      let nextCoins = prev.powerCoins;
      let nextFitness = prev.fitnessPacks;
      let nextBoost = prev.trainingBoosts;
      let nextSquad = prev.careerSquad;
      if (reward.kind === 'coins') nextCoins += reward.amount || 0;
      if (reward.kind === 'fitness') nextFitness += reward.amount || 0;
      if (reward.kind === 'training_boost') nextBoost += reward.amount || 0;
      if (reward.kind === 'special_player' && reward.playerId) {
        const sp = SPECIAL_PLAYERS.find((x) => x.id === reward.playerId);
        if (sp && !prev.careerSquad.some((x) => x.id === sp.id)) {
          nextSquad = [...prev.careerSquad, { ...sp }];
        }
      }
      return {
        ...prev,
        powerCoins: nextCoins,
        fitnessPacks: nextFitness,
        trainingBoosts: nextBoost,
        careerSquad: nextSquad,
        dailyStreak: day,
        lastClaimDate: getTodayKey(),
        claimedDays: prev.claimedDays.includes(day) ? prev.claimedDays : [...prev.claimedDays, day],
      };
    });
    showToast(`Claimed: ${reward.title}!`);
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    setSave((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleResetSave = () => {
    const fresh = createDefaultSave();
    setSave(fresh);
    showToast('Career progress reset');
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#060b14]">
      {screen === 'intro' && <IntroCinematic onComplete={() => navigate('menu')} />}

      {screen === 'menu' && (
        <MainMenu
          save={save}
          onNavigate={navigate}
          onToggleMute={handleToggleMute}
          onReplayIntro={() => navigate('intro')}
          onOpenMyTeam={(club) =>
            setTeamPlan({
              club,
              subtitle: 'Career Mode · Tactics & Player Cards',
              isCareer: true,
            })
          }
        />
      )}

      {screen === 'career' && (
        <CareerHub
          save={save}
          onBack={() => navigate('menu')}
          onNavigate={navigate}
          onPlayCareerMatch={(opponent) =>
            launchMatch(
              {
                mode: 'career',
                homeClub: buildCareerClub(),
                awayClub: opponent,
                stadium: getActiveStadium(),
                difficulty: save.settings.difficulty,
              },
              'career'
            )
          }
          onHealPlayer={handleHealPlayer}
          onTrainPlayer={handleTrainPlayer}
          onGoTransfers={() => navigate('transfers')}
          onOpenTeamPlan={(club, subtitle, isCareer) =>
            setTeamPlan({ club, subtitle, isCareer })
          }
          onUpdateClubIdentity={(newName: string, newLogo: ClubLogoConfig) => {
            setSave((prev) => ({
              ...prev,
              careerLogo: newLogo,
              profile: { ...prev.profile, clubName: newName },
            }));
            showToast(`Updated club to ${newName}!`);
          }}
        />
      )}

      {screen === 'quick_match' && (
        <QuickMatchHub
          save={save}
          onBack={() => navigate('menu')}
          onNavigate={navigate}
          onOpenTeamPlan={(club, subtitle) => setTeamPlan({ club, subtitle })}
          onKickOff={(home, away, stadium, difficulty) =>
            launchMatch(
              {
                mode: 'quick_match',
                homeClub: home,
                awayClub: away,
                stadium,
                difficulty,
              },
              'quick_match'
            )
          }
        />
      )}

      {(screen === 'leagues' || screen === 'nations') && (
        <LeaguesHub
          save={save}
          initialTab={screen === 'nations' ? 'nations' : 'clubs'}
          onBack={() => navigate('menu')}
          onNavigate={navigate}
          onSelectLeague={(leagueId) =>
            setSave((prev) => ({ ...prev, activeLeagueId: leagueId }))
          }
          onSelectCup={(cupId) =>
            setSave((prev) => ({ ...prev, activeCupId: cupId }))
          }
          onSetCupStage={(cupId: NationalCupId, stage: TournamentStage) =>
            setSave((prev) => ({
              ...prev,
              cupStage: { ...prev.cupStage, [cupId]: stage },
            }))
          }
          onOpenTeamPlan={(club, subtitle) => setTeamPlan({ club, subtitle })}
          onPlayLeagueMatch={(leagueId, home, away, isCupFinal, trophyName) =>
            launchMatch(
              {
                mode: 'league',
                leagueId,
                homeClub: home,
                awayClub: away,
                stadium: getActiveStadium(),
                difficulty: save.settings.difficulty,
                isCupFinal,
                trophyName,
              },
              'leagues'
            )
          }
          onPlayNationMatch={(cupId, home, away, isCupFinal, trophyName) =>
            launchMatch(
              {
                mode: 'nations',
                cupId,
                homeClub: home,
                awayClub: away,
                stadium: getActiveStadium(),
                difficulty: save.settings.difficulty,
                isCupFinal,
                trophyName,
              },
              'leagues'
            )
          }
        />
      )}

      {screen === 'team_management' && (
        <TeamManagementHub
          save={save}
          onBack={() => navigate('menu')}
          onNavigate={navigate}
          onSetCaptain={(id) => setSave(prev => ({ ...prev, captainId: id }))}
          onSetPieceTaker={(kind, id) => setSave(prev => ({ ...prev, setPieceTakers: { ...prev.setPieceTakers, [kind]: id } }))}
          onSetPlayStyle={(style) => setSave(prev => ({ ...prev, playStyle: style }))}
        />
      )}

      {screen === 'training' && (
        <TrainingHub
          save={save}
          onBack={() => navigate('menu')}
          onNavigate={navigate}
          onTrainPlayer={handleTrainPlayer}
          onBuyFitnessPack={handleBuyFitnessPack}
          onLaunchDrill={(focus) =>
            launchMatch(
              {
                mode: 'training_drill',
                trainingFocus: focus,
                homeClub: buildCareerClub(),
                awayClub: CLUBS[0],
                stadium: getActiveStadium(),
                difficulty: save.settings.difficulty,
              },
              'training'
            )
          }
        />
      )}

      {screen === 'transfers' && (
        <TransfersHub
          save={save}
          onBack={() => navigate('menu')}
          onNavigate={navigate}
          onBuyPlayer={handleBuyPlayer}
          onSellPlayer={handleSellPlayer}
          onBuyManager={handleBuyManager}
          onEquipManager={(id) => {
            soundEngine.playClick();
            setSave((prev) => ({ ...prev, activeManagerId: id }));
            showToast('Coach assigned!');
          }}
        />
      )}

      {screen === 'stadiums' && (
        <StadiumsHub
          save={save}
          onBack={() => navigate('menu')}
          onNavigate={navigate}
          onBuyStadium={handleBuyStadium}
          onEquipStadium={(id) => {
            soundEngine.playClick();
            setSave((prev) => ({ ...prev, activeStadiumId: id }));
            showToast('Home stadium updated!');
          }}
          onUpgradeStadium={handleUpgradeStadium}
        />
      )}

      {screen === 'daily_rewards' && (
        <DailyRewardsHub
          save={save}
          onBack={() => navigate('menu')}
          onNavigate={navigate}
          onClaimDay={handleClaimDaily}
        />
      )}

      {screen === 'profile' && (
        <ProfileHub
          save={save}
          onBack={() => navigate('menu')}
          onNavigate={navigate}
          onUpdateClubName={(name) =>
            setSave((prev) => ({
              ...prev,
              profile: { ...prev.profile, clubName: name },
            }))
          }
        />
      )}

      {screen === 'settings' && (
        <SettingsHub
          save={save}
          onBack={() => navigate('menu')}
          onNavigate={navigate}
          onUpdateSettings={handleUpdateSettings}
          onResetSave={handleResetSave}
        />
      )}

      {(screen === 'match' || screen === 'training_drill') && matchConfig && (
        <MatchCanvas
          mode={matchConfig.mode}
          leagueId={matchConfig.leagueId}
          cupId={matchConfig.cupId}
          homeClub={matchConfig.homeClub}
          awayClub={matchConfig.awayClub}
          stadium={matchConfig.stadium}
          stadiumUpgrades={save.stadiumUpgrades[matchConfig.stadium.id]}
          difficulty={matchConfig.difficulty}
          halfMinutes={save.settings.halfMinutes}
          cameraMode={save.settings.cameraMode}
          showTouchControls={save.settings.showTouchControls}
          isCupFinal={matchConfig.isCupFinal}
          trophyName={matchConfig.trophyName}
          trainingFocus={matchConfig.trainingFocus}
          muted={save.settings.muted}
          onToggleMute={handleToggleMute}
          onFinish={handleMatchFinish}
          onDrillReward={(coins, hits) => {
            soundEngine.playTrophyFanfare();
            setSave((prev) => ({
              ...prev,
              powerCoins: prev.powerCoins + coins,
              profile: {
                ...prev.profile,
                totalCoinsEarned: prev.profile.totalCoinsEarned + coins,
              },
            }));
            showToast(`Drill complete! ${hits} hits · +${coins} Power Coins`);
          }}
          onExit={() => navigate(returnScreen)}
        />
      )}

      {/* Dedicated eFootball Team Plan / Formations overlay */}
      {teamPlan && (
        <div className="fixed inset-0 z-40">
          <TeamPlanView
            club={teamPlan.club}
            subtitle={teamPlan.subtitle}
            selectedFormation={teamPlan.isCareer ? save.careerFormation : undefined}
            onChangeFormation={
              teamPlan.isCareer
                ? (f: FormationId) => {
                    setSave((prev) => ({ ...prev, careerFormation: f }));
                    showToast(`Formation set to ${f}`);
                  }
                : undefined
            }
            onBack={() => setTeamPlan(null)}
          />
        </div>
      )}

      {/* Subtle toast feedback */}
      {toast && (
        <div className="pointer-events-none fixed top-5 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 bg-[#0b1528]/95 border border-amber-400/70 rounded-md shadow-xl text-sm font-semibold text-amber-200 animate-ps-fade">
          {toast}
        </div>
      )}
    </div>
  );
}
