import { getClubStrength } from '../game/coachRating';
import React, { useState } from 'react';
import { ART_ASSETS, CLUBS, getClubFormation, getClubsInLeague, LEAGUES } from '../game/data';
import { getNationsForCup, NATIONAL_CUPS, NATIONAL_TEAMS } from '../game/nationsData';
import { Club, LeagueId, NationalCupId, SaveState, ScreenId, TournamentStage } from '../game/types';
import { ClubCrest } from './ClubCrest';
import { GameShell } from './GameShell';
import { NationFlag } from './NationsHub';
import { PlayerCard } from './PlayerCard';
import { Globe, Play, Shield, Trophy, Users } from 'lucide-react';
import { soundEngine } from '../game/audio';

interface LeaguesHubProps {
  save: SaveState;
  onBack: () => void;
  onNavigate?: (screen: ScreenId) => void;
  onSelectLeague: (leagueId: LeagueId) => void;
  onSelectCup: (cupId: NationalCupId) => void;
  onSetCupStage: (cupId: NationalCupId, stage: TournamentStage) => void;
  onOpenTeamPlan: (club: Club, subtitle?: string) => void;
  onPlayLeagueMatch: (
    leagueId: LeagueId,
    home: Club,
    away: Club,
    isCupFinal: boolean,
    trophyName: string
  ) => void;
  onPlayNationMatch: (
    cupId: NationalCupId,
    home: Club,
    away: Club,
    isCupFinal: boolean,
    trophyName: string
  ) => void;
  initialTab?: 'clubs' | 'nations';
}

const STAGES: { id: TournamentStage; label: string }[] = [
  { id: 'group', label: 'Group Stage' },
  { id: 'semi_final', label: 'Semi-Finals' },
  { id: 'final', label: 'Grand Final' },
  { id: 'champion', label: 'Champion' },
];

export const LeaguesHub: React.FC<LeaguesHubProps> = ({
  save,
  onBack,
  onNavigate,
  onSelectLeague,
  onSelectCup,
  onSetCupStage,
  onOpenTeamPlan,
  onPlayLeagueMatch,
  onPlayNationMatch,
  initialTab = 'clubs',
}) => {
  const [section, setSection] = useState<'clubs' | 'nations'>(initialTab);

  // Club Leagues state
  const activeLeague = LEAGUES.find((l) => l.id === save.activeLeagueId) || LEAGUES[0];
  const clubs = getClubsInLeague(activeLeague.id);
  const [selectedClubId, setSelectedClubId] = useState<string>(clubs[0]?.id || 'real_madrid');
  const selectedClub = clubs.find((c) => c.id === selectedClubId) || clubs[0] || CLUBS[0];
  const clubStandings = [...(save.leagueStandings[activeLeague.id] || [])].sort(
    (a, b) => b.points - a.points || b.gf - b.ga - (a.gf - a.ga)
  );
  const clubOpponent = clubs.find((c) => c.id !== selectedClub?.id) || CLUBS[1] || CLUBS[0];

  // Nationalities & World Cup state
  const activeCup = NATIONAL_CUPS.find((c) => c.id === save.activeCupId) || NATIONAL_CUPS[0];
  const nations = getNationsForCup(activeCup.id);
  const [selectedNationId, setSelectedNationId] = useState<string>(nations[0]?.id || 'nat_nigeria');
  const selectedNation = nations.find((n) => n.id === selectedNationId) || nations[0] || NATIONAL_TEAMS[0];
  const nationOpponent = nations.find((n) => n.id !== selectedNation?.id) || NATIONAL_TEAMS[0];
  const nationStandings = [...(save.nationStandings[activeCup.id] || [])].sort(
    (a, b) => b.points - a.points || b.gf - b.ga - (a.gf - a.ga)
  );
  const currentStage: TournamentStage = save.cupStage[activeCup.id] || 'group';

  const stageMatchLabel =
    currentStage === 'final'
      ? `Play ${activeCup.name} Final`
      : currentStage === 'semi_final'
        ? 'Play Semi-Final'
        : currentStage === 'champion'
          ? 'Defend Title'
          : 'Play Group Match';

  return (
    <GameShell
      activeScreen="leagues"
      title={section === 'clubs' ? activeLeague.name : activeCup.name}
      subtitle={
        section === 'clubs'
          ? `${LEAGUES.length} Club Leagues · Matchday ${save.leagueMatchday[activeLeague.id] || 1}`
          : `${activeCup.continentLabel} · Road to ${activeCup.trophyName}`
      }
      coins={save.powerCoins}
      backdropSrc={ART_ASSETS.leaguesMadridCard}
      onBack={onBack}
      onNavigate={onNavigate}
    >
      <div className="space-y-5">
        {/* Clean Segmented Switch: Club Leagues | Nations & World Cup */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex bg-[#081224] p-1 rounded-lg border border-white/[0.09]">
            <button
              onClick={() => {
                soundEngine.playClick();
                setSection('clubs');
              }}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-xs sm:text-sm font-bold cursor-pointer transition-colors whitespace-nowrap ${
                section === 'clubs'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Shield size={14} /> Club Leagues ({LEAGUES.length})
            </button>
            <button
              onClick={() => {
                soundEngine.playClick();
                setSection('nations');
              }}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-md text-xs sm:text-sm font-bold cursor-pointer transition-colors whitespace-nowrap ${
                section === 'nations'
                  ? 'bg-sky-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Globe size={14} /> Nations &amp; World Cup
            </button>
          </div>
          <span className="text-xs text-slate-400">
            Select a team to view cards, adjust formation, or play immediately
          </span>
        </div>

        {section === 'clubs' ? (
          <div className="space-y-5">
            {/* 10 Club Leagues Selector */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
              {LEAGUES.map((league) => {
                const active = league.id === activeLeague.id;
                return (
                  <button
                    key={league.id}
                    onClick={() => {
                      soundEngine.playClick();
                      onSelectLeague(league.id);
                      const nextClubs = getClubsInLeague(league.id);
                      if (nextClubs[0]) setSelectedClubId(nextClubs[0].id);
                    }}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#10203d] border-amber-400 text-white shadow-lg'
                        : 'bg-[#0b1528]/90 border-white/10 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    <div className="font-display text-lg font-extrabold leading-tight truncate">
                      {league.name}
                    </div>
                    <div className="text-[11px] text-slate-400">{league.region}</div>
                  </button>
                );
              })}
            </div>

            {/* Selected Club Spotlight + Standings */}
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
              <div className="lg:col-span-3 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {clubs.map((c) => {
                    const isSel = c.id === selectedClub.id;
                    return (
                      <button
                        key={c.id}
                        onClick={() => {
                          soundEngine.playClick();
                          setSelectedClubId(c.id);
                        }}
                        className={`p-3.5 rounded-lg border flex items-center gap-3 text-left transition-colors cursor-pointer ${
                          isSel
                            ? 'bg-[#112142] border-amber-400'
                            : 'bg-[#0b1528]/90 border-white/10 hover:border-white/30'
                        }`}
                      >
                        <ClubCrest club={c} size={42} />
                        <div className="min-w-0 flex-1">
                          <div className="font-display text-xl font-bold text-white truncate">
                            {c.name}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            OVR {getClubStrength(c)} · {getClubFormation(c)} · {c.managerName}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Club Roster with Player Cards + My Team button */}
                <div className="bg-[#0b1528]/95 border border-white/10 rounded-lg p-4 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
                    <div className="flex items-center gap-3">
                      <ClubCrest club={selectedClub} size={46} />
                      <div>
                        <h3 className="font-display text-2xl font-extrabold text-white">
                          {selectedClub.name}
                        </h3>
                        <div className="text-xs text-slate-400">
                          {getClubFormation(selectedClub)} · Coach {selectedClub.managerName}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() =>
                          onOpenTeamPlan(
                            selectedClub,
                            `${activeLeague.name} · Formations & Player Cards`
                          )
                        }
                        className="px-3.5 py-2 flex items-center gap-1.5 font-display text-base font-extrabold uppercase bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-md cursor-pointer"
                      >
                        <Users size={15} /> My Team
                      </button>
                      <button
                        onClick={() =>
                          onPlayLeagueMatch(
                            activeLeague.id,
                            selectedClub,
                            clubOpponent,
                            false,
                            activeLeague.trophyName
                          )
                        }
                        className="px-4 py-2 flex items-center gap-1.5 font-display text-base font-extrabold uppercase bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-md cursor-pointer"
                      >
                        <Play size={15} /> Play
                      </button>
                      <button
                        onClick={() =>
                          onPlayLeagueMatch(
                            activeLeague.id,
                            selectedClub,
                            clubOpponent,
                            true,
                            activeLeague.trophyName
                          )
                        }
                        className="px-3.5 py-2 flex items-center gap-1.5 font-display text-base font-extrabold uppercase bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-md cursor-pointer"
                      >
                        <Trophy size={15} /> Final
                      </button>
                    </div>
                  </div>

                  {/* Player Cards Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {selectedClub.players.map((pl) => (
                      <PlayerCard
                        key={pl.id}
                        player={pl}
                        jerseyPrimary={selectedClub.primaryColor}
                        jerseySecondary={selectedClub.secondaryColor}
                        jerseyAccent={selectedClub.accentColor}
                        onClick={() =>
                          onOpenTeamPlan(
                            selectedClub,
                            `${activeLeague.name} · Formations & Player Cards`
                          )
                        }
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Standings Table */}
              <div className="lg:col-span-2 bg-[#0b1528]/95 border border-white/10 rounded-lg overflow-hidden h-fit">
                <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                  <h3 className="font-display text-2xl font-bold text-white">
                    {activeLeague.name} Table
                  </h3>
                  <span className="text-xs text-slate-400">
                    Matchday {save.leagueMatchday[activeLeague.id] || 1}
                  </span>
                </div>
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] text-slate-400 bg-black/30 border-b border-white/10">
                    <tr>
                      <th className="py-2 px-3">Club</th>
                      <th className="py-2 px-2 text-center">P</th>
                      <th className="py-2 px-2 text-center">W</th>
                      <th className="py-2 px-2 text-center">GD</th>
                      <th className="py-2 px-3 text-right">PTS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {clubStandings.map((row, idx) => {
                      const c = CLUBS.find((x) => x.id === row.clubId);
                      if (!c) return null;
                      return (
                        <tr key={row.clubId} className="hover:bg-white/5">
                          <td className="py-2.5 px-3 flex items-center gap-2 font-medium text-white">
                            <span className="font-mono-num text-slate-400 w-3">{idx + 1}</span>
                            <ClubCrest club={c} size={22} />
                            <span className="truncate">{c.name}</span>
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono-num text-slate-300">
                            {row.played}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono-num text-slate-300">
                            {row.won}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono-num text-slate-300">
                            {row.gf - row.ga}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num font-bold text-amber-300">
                            {row.points}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-6xl mx-auto space-y-6">
            {/* World Cup + 6 Continental Cups */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              {NATIONAL_CUPS.map((cup) => {
                const active = cup.id === activeCup.id;
                const isWC = cup.id === 'world_cup';
                return (
                  <button
                    key={cup.id}
                    onClick={() => {
                      soundEngine.playClick();
                      onSelectCup(cup.id);
                      const nextNations = getNationsForCup(cup.id);
                      if (nextNations[0]) setSelectedNationId(nextNations[0].id);
                    }}
                    className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? isWC
                          ? 'bg-gradient-to-br from-amber-500/30 to-[#0f1f3a] border-amber-400 text-white'
                          : 'bg-[#10203d] border-sky-400 text-white'
                        : 'bg-[#0b1528]/90 border-white/10 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    <div className="font-display text-base font-extrabold leading-tight truncate">
                      {cup.name}
                    </div>
                    <div className="text-[10px] text-amber-300/90 mt-0.5 truncate">
                      {cup.continentLabel}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Tournament Stage Progression Bar */}
            <div className="bg-[#0b1528]/95 border border-amber-400/30 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-[11px] uppercase tracking-wider font-bold text-amber-300">
                  {activeCup.name} Road to Trophy
                </div>
                <div className="text-xs text-slate-300 mt-0.5">
                  Progress from Group Stage to Semi-Finals and lift the {activeCup.trophyName}!
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {STAGES.map((st, idx) => {
                  const stageIdx = STAGES.findIndex((s) => s.id === currentStage);
                  const active = st.id === currentStage;
                  const done = idx < stageIdx;
                  return (
                    <button
                      key={st.id}
                      onClick={() => {
                        soundEngine.playClick();
                        onSetCupStage(activeCup.id, st.id);
                      }}
                      className={`px-3 py-1.5 rounded text-xs font-bold border cursor-pointer transition-colors ${
                        active
                          ? 'bg-amber-400 text-slate-950 border-amber-200'
                          : done
                            ? 'bg-emerald-950 text-emerald-300 border-emerald-500/40'
                            : 'bg-slate-900 text-slate-300 border-white/10 hover:border-white/30'
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
              {/* Countries Grid + Squad Cards */}
              <div className="lg:col-span-3 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {nations.map((n) => {
                    const isSel = n.id === selectedNation.id;
                    return (
                      <button
                        key={n.id}
                        onClick={() => {
                          soundEngine.playClick();
                          setSelectedNationId(n.id);
                        }}
                        className={`p-3 rounded-lg border flex items-center gap-2.5 text-left transition-colors cursor-pointer ${
                          isSel
                            ? 'bg-[#112142] border-amber-400'
                            : 'bg-[#0b1528]/90 border-white/10 hover:border-white/30'
                        }`}
                      >
                        <NationFlag nation={n} width={34} height={22} />
                        <div className="min-w-0">
                          <div className="font-display text-lg font-bold text-white truncate leading-tight">
                            {n.name}
                          </div>
                          <div className="text-[10px] text-slate-400 capitalize">
                            {n.continentId.replace('_', ' ')} · OVR {n.rating}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Nation Squad with Player Cards */}
                <div className="bg-[#0b1528]/95 border border-white/10 rounded-lg p-4 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
                    <div className="flex items-center gap-3">
                      <NationFlag nation={selectedNation} width={46} height={30} />
                      <div>
                        <h3 className="font-display text-2xl font-extrabold text-white">
                          {selectedNation.name}
                        </h3>
                        <div className="text-xs text-slate-400 capitalize">
                          {selectedNation.continentId.replace('_', ' ')} · Coach {selectedNation.managerName}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() =>
                          onOpenTeamPlan(
                            selectedNation,
                            `${activeCup.name} · National Game Plan`
                          )
                        }
                        className="px-3.5 py-2 flex items-center gap-1.5 font-display text-base font-extrabold uppercase bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-md cursor-pointer"
                      >
                        <Users size={15} /> My Team
                      </button>
                      <button
                        onClick={() =>
                          onPlayNationMatch(
                            activeCup.id,
                            selectedNation,
                            nationOpponent,
                            currentStage === 'final' || currentStage === 'champion',
                            activeCup.trophyName
                          )
                        }
                        className="px-4 py-2 flex items-center gap-1.5 font-display text-base font-extrabold uppercase bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-md cursor-pointer"
                      >
                        {currentStage === 'final' ? <Trophy size={15} /> : <Play size={15} />}
                        {stageMatchLabel}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {selectedNation.players.map((pl) => (
                      <PlayerCard
                        key={pl.id}
                        player={pl}
                        jerseyPrimary={selectedNation.primaryColor}
                        jerseySecondary={selectedNation.secondaryColor}
                        jerseyAccent={selectedNation.accentColor}
                        onClick={() =>
                          onOpenTeamPlan(
                            selectedNation,
                            `${activeCup.name} · National Game Plan`
                          )
                        }
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Cup Group / Standings */}
              <div className="lg:col-span-2 bg-[#0b1528]/95 border border-white/10 rounded-lg overflow-hidden h-fit">
                <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                  <h3 className="font-display text-2xl font-bold text-white">
                    {activeCup.name} Standings
                  </h3>
                  <span className="text-xs text-amber-300 uppercase font-bold">
                    {STAGES.find((s) => s.id === currentStage)?.label}
                  </span>
                </div>
                <table className="w-full text-xs text-left">
                  <thead className="text-[11px] text-slate-400 bg-black/30 border-b border-white/10">
                    <tr>
                      <th className="py-2 px-3">Country</th>
                      <th className="py-2 px-2 text-center">P</th>
                      <th className="py-2 px-2 text-center">W</th>
                      <th className="py-2 px-2 text-center">GD</th>
                      <th className="py-2 px-3 text-right">PTS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {nationStandings.map((row, idx) => {
                      const nat = NATIONAL_TEAMS.find((x) => x.id === row.clubId);
                      if (!nat) return null;
                      return (
                        <tr key={row.clubId} className="hover:bg-white/5">
                          <td className="py-2.5 px-3 flex items-center gap-2 font-medium text-white">
                            <span className="font-mono-num text-slate-400 w-3">{idx + 1}</span>
                            <NationFlag nation={nat} width={22} height={15} />
                            <span className="truncate">{nat.name}</span>
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono-num text-slate-300">
                            {row.played}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono-num text-slate-300">
                            {row.won}
                          </td>
                          <td className="py-2.5 px-2 text-center font-mono-num text-slate-300">
                            {row.gf - row.ga}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num font-bold text-amber-300">
                            {row.points}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </GameShell>
  );
};
