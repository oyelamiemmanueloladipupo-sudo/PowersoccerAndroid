import { getClubStrength } from '../game/coachRating';
import React, { useState } from 'react';
import { ART_ASSETS, CLUBS, LEAGUES, STADIUMS } from '../game/data';
import { Club, Difficulty, LeagueId, SaveState, ScreenId, Stadium } from '../game/types';
import { ClubCrest } from './ClubCrest';
import { GameShell } from './GameShell';
import { Play, Users } from 'lucide-react';
import { soundEngine } from '../game/audio';

interface QuickMatchHubProps {
  save: SaveState;
  onBack: () => void;
  onNavigate?: (screen: ScreenId) => void;
  onOpenTeamPlan: (club: Club, subtitle?: string) => void;
  onKickOff: (home: Club, away: Club, stadium: Stadium, difficulty: Difficulty) => void;
}

export const QuickMatchHub: React.FC<QuickMatchHubProps> = ({
  save,
  onBack,
  onNavigate,
  onOpenTeamPlan,
  onKickOff,
}) => {
  const [leagueFilter, setLeagueFilter] = useState<LeagueId | 'all'>('all');
  const [homeId, setHomeId] = useState('real_madrid');
  const [awayId, setAwayId] = useState('barcelona');
  const [stadiumId, setStadiumId] = useState(save.activeStadiumId);
  const [difficulty, setDifficulty] = useState<Difficulty>(save.settings.difficulty);

  const filtered =
    leagueFilter === 'all'
      ? CLUBS
      : CLUBS.filter((c) => c.leagueId === leagueFilter || c.secondaryLeagues?.includes(leagueFilter));

  const homeClub = CLUBS.find((c) => c.id === homeId) || CLUBS[0];
  const awayClub = CLUBS.find((c) => c.id === awayId) || CLUBS[1];
  const stadium = STADIUMS.find((s) => s.id === stadiumId) || STADIUMS[0];

  return (
    <GameShell
      activeScreen="quick_match"
      title="Quick Match"
      subtitle="Exhibition · Choose Clubs, Stadium & Difficulty"
      coins={save.powerCoins}
      backdropSrc={ART_ASSETS.quickMatchCard}
      onBack={onBack}
      onNavigate={onNavigate}
    >
      <div className="space-y-5">
        {/* eFootball-style Pre-Match Versus Stage */}
        <div className="bg-[#081224]/95 border border-white/[0.1] rounded-xl overflow-hidden">
          <div className="p-5 sm:p-6 flex flex-col lg:flex-row items-center justify-between gap-6">
            {/* Home Club */}
            <div className="flex items-center gap-4 min-w-0 w-full lg:w-auto">
              <ClubCrest club={homeClub} size={68} />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-emerald-400">Home · You</div>
                <div className="font-display text-3xl font-extrabold text-white leading-tight truncate">
                  {homeClub.name}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  OVR {getClubStrength(homeClub)} · {homeClub.managerName}
                </div>
                <button
                  onClick={() => onOpenTeamPlan(homeClub, 'Quick Match · Home Game Plan')}
                  className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold bg-white/[0.07] hover:bg-emerald-500 hover:text-slate-950 border border-white/10 text-emerald-300 rounded cursor-pointer transition-colors"
                >
                  <Users size={12} /> My Team
                </button>
              </div>
            </div>

            {/* Center VS + Primary Kick Off */}
            <div className="flex flex-col items-center gap-2 shrink-0">
              <div className="font-display text-4xl font-extrabold text-amber-400 tracking-widest leading-none">
                VS
              </div>
              <button
                onClick={() => onKickOff(homeClub, awayClub, stadium, difficulty)}
                className="px-9 py-2.5 flex items-center gap-2 font-display text-2xl font-extrabold uppercase tracking-wider bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg shadow-[0_8px_28px_rgba(245,158,11,0.35)] cursor-pointer whitespace-nowrap"
              >
                <Play size={19} /> Kick Off
              </button>
            </div>

            {/* Away Club */}
            <div className="flex items-center gap-4 lg:flex-row-reverse lg:text-right min-w-0 w-full lg:w-auto">
              <ClubCrest club={awayClub} size={68} />
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-sky-400">Away · CPU</div>
                <div className="font-display text-3xl font-extrabold text-white leading-tight truncate">
                  {awayClub.name}
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  OVR {getClubStrength(awayClub)} · {awayClub.managerName}
                </div>
                <button
                  onClick={() => onOpenTeamPlan(awayClub, 'Quick Match · Opponent Squad')}
                  className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold bg-white/[0.07] hover:bg-sky-400 hover:text-slate-950 border border-white/10 text-sky-300 rounded cursor-pointer transition-colors"
                >
                  <Users size={12} /> View Squad
                </button>
              </div>
            </div>
          </div>

          {/* Match Settings Strip */}
          <div className="px-5 py-3.5 border-t border-white/[0.08] bg-black/25 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-slate-400 shrink-0">Stadium</label>
              <select
                value={stadiumId}
                onChange={(e) => setStadiumId(e.target.value)}
                className="flex-1 px-3 py-2 bg-[#0a1426] border border-white/12 rounded-md text-xs sm:text-sm text-white outline-none focus:border-amber-400"
              >
                {STADIUMS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-slate-400 shrink-0">Difficulty</span>
              <div className="flex-1 grid grid-cols-4 gap-1 bg-[#0a1426] p-1 rounded-md border border-white/[0.08]">
                {(['easy', 'normal', 'hard', 'world_class'] as Difficulty[]).map((d) => (
                  <button
                    key={d}
                    onClick={() => {
                      soundEngine.playClick();
                      setDifficulty(d);
                    }}
                    className={`py-1.5 text-[11px] font-semibold rounded capitalize cursor-pointer whitespace-nowrap truncate ${
                      difficulty === d
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {d === 'world_class' ? 'World' : d}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* League Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            onClick={() => setLeagueFilter('all')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
              leagueFilter === 'all'
                ? 'bg-amber-400 text-slate-950'
                : 'bg-[#081224] border border-white/[0.08] text-slate-300 hover:text-white'
            }`}
          >
            All Clubs ({CLUBS.length})
          </button>
          {LEAGUES.map((l) => (
            <button
              key={l.id}
              onClick={() => setLeagueFilter(l.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                leagueFilter === l.id
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-[#081224] border border-white/[0.08] text-slate-300 hover:text-white'
              }`}
            >
              {l.name}
            </button>
          ))}
        </div>

        {/* Club Selection Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((club) => {
            const isHome = club.id === homeId;
            const isAway = club.id === awayId;
            return (
              <div
                key={club.id}
                className={`p-3.5 rounded-xl border bg-[#081224]/95 flex flex-col gap-3 transition-colors ${
                  isHome ? 'border-emerald-400' : isAway ? 'border-sky-400' : 'border-white/[0.08]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ClubCrest club={club} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="font-display text-xl font-bold text-white truncate">
                      {club.name}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      OVR {getClubStrength(club)} · {club.managerName}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setHomeId(club.id);
                    }}
                    className={`py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                      isHome
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-white/[0.06] text-slate-200 hover:bg-white/[0.12]'
                    }`}
                  >
                    {isHome ? 'Home Selected' : 'Set Home'}
                  </button>
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      setAwayId(club.id);
                    }}
                    className={`py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                      isAway
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-white/[0.06] text-slate-200 hover:bg-white/[0.12]'
                    }`}
                  >
                    {isAway ? 'Away Selected' : 'Set Away'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </GameShell>
  );
};
