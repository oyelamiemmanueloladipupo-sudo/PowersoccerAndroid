import React, { useState } from 'react';
import { CLUBS, computeTeamRating, MANAGERS, STADIUMS } from '../game/data';
import { Club, ClubLogoConfig, Player, SaveState, ScreenId } from '../game/types';
import { ClubCrest } from './ClubCrest';
import { ClubLogoBuilder } from './ClubLogoBuilder';
import { GameShell } from './GameShell';
import { PlayerCard } from './PlayerCard';
import { HeartPulse, LayoutGrid, List, Pencil, Play, Users, Zap } from 'lucide-react';
import { soundEngine } from '../game/audio';

interface CareerHubProps {
  save: SaveState;
  onBack: () => void;
  onNavigate?: (screen: ScreenId) => void;
  onPlayCareerMatch: (opponent: Club) => void;
  onHealPlayer: (playerId: string, useCoins: boolean) => void;
  onTrainPlayer: (playerId: string) => void;
  onGoTransfers: () => void;
  onOpenTeamPlan: (club: Club, subtitle?: string, isCareer?: boolean) => void;
  onUpdateClubIdentity: (newName: string, newLogo: ClubLogoConfig) => void;
}

export const CareerHub: React.FC<CareerHubProps> = ({
  save,
  onBack,
  onNavigate,
  onPlayCareerMatch,
  onHealPlayer,
  onTrainPlayer,
  onGoTransfers,
  onOpenTeamPlan,
  onUpdateClubIdentity,
}) => {
  const [editingIdentity, setEditingIdentity] = useState(false);
  const [squadView, setSquadView] = useState<'cards' | 'list'>('cards');
  const manager = MANAGERS.find((m) => m.id === save.activeManagerId) || MANAGERS[0];
  const homeStadium = STADIUMS.find((s) => s.id === save.activeStadiumId) || STADIUMS[0];
  const squadOvr = computeTeamRating(save.careerSquad);
  const opponent = CLUBS[(save.careerMatchday - 1) % CLUBS.length];
  const shortCode =
    save.profile.clubName
      .trim()
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 3) || 'PXI';

  const myClubPreview: Club = {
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
    rating: squadOvr,
    stadiumId: save.activeStadiumId,
    managerName: manager.name,
    players: save.careerSquad,
  };

  const celLabel = (c: Player['celebration']) =>
    c === 'crossed_arms'
      ? 'Crossed Arms'
      : c === 'siuuu'
        ? 'Leap Spin'
        : c === 'open_arms'
          ? 'Open Arms'
          : c === 'samba'
            ? 'Samba'
            : c === 'zen'
              ? 'Zen Sit'
              : c === 'bow_slide'
                ? 'Bow Slide'
                : c === 'crown_304'
                  ? 'Crown'
                  : 'Knee Slide';

  return (
    <GameShell
      activeScreen="career"
      title="Career Mode"
      subtitle={`Season ${save.careerSeason} · Matchday ${save.careerMatchday} · ${save.careerPoints} Pts`}
      coins={save.powerCoins}
      onBack={onBack}
      onNavigate={onNavigate}
    >
      <div className="space-y-5">
        {/* Top 2-column DLS/eFootball Club Overview + Next Matchday Split */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
          {/* Club Overview Banner */}
          <div className="lg:col-span-2 bg-[#081224]/95 border border-white/[0.09] rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <ClubCrest club={myClubPreview} size={68} />
                <div className="min-w-0">
                  <div className="text-xs text-emerald-300 font-medium">
                    Season {save.careerSeason} · {homeStadium.name}
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white leading-tight truncate">
                    {save.profile.clubName}
                  </h2>
                  <div className="mt-1 text-xs text-slate-300">
                    {manager.name} · {save.careerFormation} · {manager.tactic}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-6 shrink-0 border-t sm:border-t-0 sm:border-l border-white/[0.08] pt-3 sm:pt-0 sm:pl-6">
                <div>
                  <div className="text-[11px] text-slate-400">Team Rating</div>
                  <div className="font-mono-num text-3xl font-extrabold text-amber-300 leading-none mt-1">
                    {squadOvr}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Fitness Packs</div>
                  <div className="font-mono-num text-3xl font-extrabold text-emerald-400 leading-none mt-1">
                    {save.fitnessPacks}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/[0.07]">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onOpenTeamPlan(
                    myClubPreview,
                    'Career Mode · Tactics & Player Cards',
                    true
                  );
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-md whitespace-nowrap cursor-pointer"
              >
                <Users size={14} /> My Team
              </button>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setEditingIdentity(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-100 rounded-md whitespace-nowrap cursor-pointer"
              >
                <Pencil size={13} /> Edit Club &amp; Logo
              </button>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onGoTransfers();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-white/[0.06] hover:bg-amber-400 hover:text-slate-950 border border-white/10 text-amber-300 rounded-md whitespace-nowrap cursor-pointer"
              >
                Transfer Market
              </button>
            </div>
          </div>

          {/* Next Matchday Card */}
          <div className="bg-gradient-to-b from-[#0d1f3a] to-[#081224] border border-amber-400/45 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-amber-300">Next Fixture · MD {save.careerMatchday}</span>
              <span className="font-mono-num text-slate-300">OVR {opponent.rating}</span>
            </div>
            <div className="flex items-center gap-3.5">
              <ClubCrest club={opponent} size={52} />
              <div className="min-w-0">
                <div className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight truncate">
                  {opponent.name}
                </div>
                <div className="text-xs text-slate-400 truncate">{opponent.managerName}</div>
              </div>
            </div>
            <button
              onClick={() => onPlayCareerMatch(opponent)}
              className="w-full py-3 flex items-center justify-center gap-2 font-display text-xl font-extrabold uppercase tracking-wider bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg cursor-pointer transition-colors"
            >
              <Play size={18} /> Kick Off
            </button>
          </div>
        </div>

        {/* Squad Section with Clean Cards / List View Switcher */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-2xl font-bold text-white leading-none">
                Club Squad
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {save.careerSquad.length} players · Train stats or heal fatigue between fixtures
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#081224] border border-white/[0.08]">
              <button
                onClick={() => setSquadView('cards')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  squadView === 'cards' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <LayoutGrid size={13} /> Cards
              </button>
              <button
                onClick={() => setSquadView('list')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  squadView === 'list' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <List size={13} /> Table
              </button>
            </div>
          </div>

          {squadView === 'cards' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {save.careerSquad.map((p) => (
                <PlayerCard
                  key={p.id}
                  player={p}
                  jerseyPrimary={myClubPreview.primaryColor}
                  jerseySecondary={myClubPreview.secondaryColor}
                  jerseyAccent={myClubPreview.accentColor}
                  actionLabel={p.injuryMatches > 0 ? 'Heal' : 'Train'}
                  onAction={() => {
                    if (p.injuryMatches > 0) onHealPlayer(p.id, save.fitnessPacks <= 0);
                    else onTrainPlayer(p.id);
                  }}
                  onClick={() =>
                    onOpenTeamPlan(
                      myClubPreview,
                      'Career Mode · Tactics & Player Cards',
                      true
                    )
                  }
                />
              ))}
            </div>
          ) : (
            <div className="bg-[#081224]/95 border border-white/[0.09] rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-[11px] uppercase tracking-wider text-slate-400 border-b border-white/[0.08] bg-black/25">
                  <tr>
                    <th className="py-2.5 px-4">Player</th>
                    <th className="py-2.5 px-3">Pos</th>
                    <th className="py-2.5 px-3">OVR</th>
                    <th className="py-2.5 px-3">Origin</th>
                    <th className="py-2.5 px-3">Celebration</th>
                    <th className="py-2.5 px-3">Fitness</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {save.careerSquad.map((p) => (
                    <tr key={p.id} className="hover:bg-white/[0.03] transition-colors">
                      <td className="py-3 px-4 font-semibold text-white whitespace-nowrap">
                        <span className="font-mono-num text-amber-300 mr-2">#{p.number}</span>
                        {p.name}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-300">{p.position}</td>
                      <td className="py-3 px-3 font-mono-num font-bold text-amber-300">{p.ovr}</td>
                      <td className="py-3 px-3 text-xs text-slate-300 whitespace-nowrap">{p.clubOrigin}</td>
                      <td className="py-3 px-3 text-xs text-sky-300 whitespace-nowrap">{celLabel(p.celebration)}</td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                            <div
                              className="h-full"
                              style={{
                                width: `${p.fitness}%`,
                                backgroundColor: p.fitness > 70 ? '#22c55e' : p.fitness > 45 ? '#eab308' : '#ef4444',
                              }}
                            />
                          </div>
                          <span className="font-mono-num text-xs text-slate-200">{p.fitness}%</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs whitespace-nowrap">
                        {p.injuryMatches > 0 ? (
                          <span className="text-rose-400 font-semibold">
                            Injured ({p.injuryMatches}m)
                          </span>
                        ) : p.suspendedMatches > 0 ? (
                          <span className="text-red-400 font-semibold">
                            Red Card ({p.suspendedMatches}m)
                          </span>
                        ) : (
                          <span className="text-emerald-400">Fit</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => onTrainPlayer(p.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-sky-600/30 hover:bg-sky-500 text-sky-200 hover:text-white rounded cursor-pointer"
                          >
                            <Zap size={12} /> Train
                          </button>
                          {(p.fitness < 90 || p.injuryMatches > 0) && (
                            <button
                              onClick={() => onHealPlayer(p.id, save.fitnessPacks <= 0)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-emerald-600/30 hover:bg-emerald-500 text-emerald-200 hover:text-white rounded cursor-pointer"
                            >
                              <HeartPulse size={12} /> {save.fitnessPacks > 0 ? 'Pack' : '350c'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {editingIdentity && (
        <ClubLogoBuilder
          clubName={save.profile.clubName}
          logoConfig={save.careerLogo}
          onSave={(newName, newLogo) => {
            onUpdateClubIdentity(newName, newLogo);
            setEditingIdentity(false);
          }}
          onClose={() => setEditingIdentity(false)}
        />
      )}
    </GameShell>
  );
};
