import React from 'react';
import { ART_ASSETS, computeTeamRating, MANAGERS } from '../game/data';
import { getTodayKey } from '../game/storage';
import { Club, SaveState, ScreenId } from '../game/types';
import { EmmanuelTechLogo, PowerSoccerWordmark } from './BrandLogo';
import { ClubCrest } from './ClubCrest';
import {
  ArrowLeftRight,
  Building2,
  ChevronRight,
  Coins,
  Dumbbell,
  Gift,
  Settings,
  User,
  Users,
  ShieldCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundEngine } from '../game/audio';

interface MainMenuProps {
  save: SaveState;
  onNavigate: (screen: ScreenId) => void;
  onToggleMute: () => void;
  onReplayIntro: () => void;
  onOpenMyTeam: (club: Club) => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  save,
  onNavigate,
  onToggleMute,
  onReplayIntro,
  onOpenMyTeam,
}) => {
  const canClaimDaily = save.lastClaimDate !== getTodayKey();
  const squadOvr = computeTeamRating(save.careerSquad);
  const manager = MANAGERS.find((m) => m.id === save.activeManagerId) || MANAGERS[0];
  const shortCode =
    save.profile.clubName
      .trim()
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 3) || 'PXI';

  const myClub: Club = {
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

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#040914] flex flex-col justify-between select-none">
      {/* Floodlit Arena Night Backdrop */}
      <img
        src={ART_ASSETS.stadiumBackdrop}
        alt="Stadium at night"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-40"
      />
      {/* Broadcast Lighting Gradient & Subtle Geometric Pitch Angles (Original Styling) */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 8%, rgba(245,158,11,0.18), transparent 48%), radial-gradient(ellipse at 50% 62%, rgba(16,185,129,0.16), transparent 52%), linear-gradient(180deg, rgba(4,9,20,0.9) 0%, rgba(5,12,24,0.45) 45%, rgba(3,7,15,0.96) 100%)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'repeating-linear-gradient(118deg, transparent 0px, transparent 58px, rgba(255,255,255,0.9) 58px, rgba(255,255,255,0.9) 59px)',
        }}
      />

      {/* Left Star Hero (Neymar-inspired #10) */}
      <div className="pointer-events-none absolute left-0 bottom-0 top-12 w-[42%] max-w-[540px] hidden sm:block overflow-hidden">
        <img
          src={ART_ASSETS.neymarHero}
          alt="Neymar-style star player"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-top opacity-95"
          style={{
            maskImage: 'linear-gradient(to right, rgba(0,0,0,1) 52%, rgba(0,0,0,0) 100%)',
            WebkitMaskImage: 'linear-gradient(to right, rgba(0,0,0,1) 52%, rgba(0,0,0,0) 100%)',
          }}
        />
      </div>

      {/* Right Star Hero (Mbappé-inspired #9) */}
      <div className="pointer-events-none absolute right-0 bottom-0 top-12 w-[42%] max-w-[540px] hidden sm:block overflow-hidden">
        <img
          src={ART_ASSETS.mbappeHero}
          alt="Mbappe-style star striker"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-top opacity-95"
          style={{
            maskImage: 'linear-gradient(to left, rgba(0,0,0,1) 52%, rgba(0,0,0,0) 100%)',
            WebkitMaskImage: 'linear-gradient(to left, rgba(0,0,0,1) 52%, rgba(0,0,0,0) 100%)',
          }}
        />
      </div>

      {/* TOP BAR — Clean 3-zone Football Client Header */}
      <header className="relative z-20 flex items-center justify-between gap-4 px-4 sm:px-7 pt-3.5 pb-2">
        {/* Left: Emmanuel tech Logo & Credit */}
        <button
          onClick={onReplayIntro}
          title="Replay Intro Cinematic"
          className="flex items-center gap-2.5 text-left group cursor-pointer shrink-0"
        >
          <EmmanuelTechLogo size={36} className="transition-transform group-hover:scale-105" />
          <div className="leading-tight hidden md:block">
            <div className="text-[10px] tracking-wide text-slate-400">Developed by</div>
            <div className="font-display text-xl font-extrabold tracking-widest text-amber-400 whitespace-nowrap">
              Emmanuel tech
            </div>
          </div>
        </button>

        {/* Center: Power Soccer Wordmark */}
        <div className="text-center shrink-0">
          <PowerSoccerWordmark size="lg" />
        </div>

        {/* Right: Coins + Audio + Settings */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-[#071122]/92 border border-amber-400/35 rounded-md font-mono-num text-xs sm:text-sm font-bold text-amber-300 whitespace-nowrap">
            <Coins size={14} />
            <span>{save.powerCoins.toLocaleString()}</span>
          </div>
          <button
            onClick={() => {
              soundEngine.playClick();
              onToggleMute();
            }}
            aria-label="Toggle audio"
            className="w-9 h-9 flex items-center justify-center bg-[#071122]/92 hover:bg-slate-800 border border-white/12 rounded-md text-slate-200 transition-colors cursor-pointer"
          >
            {save.settings.muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          <button
            onClick={() => onNavigate('settings')}
            aria-label="Settings"
            className="w-9 h-9 flex items-center justify-center bg-[#071122]/92 hover:bg-amber-400 hover:text-slate-950 border border-white/12 rounded-md text-slate-200 transition-colors cursor-pointer"
          >
            <Settings size={17} />
          </button>
        </div>
      </header>

      {/* Center Live Club Snapshot (eFootball / DLS My Club Bar) */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-end pb-3 sm:pb-4 px-4 pointer-events-none">
        <div className="sm:hidden text-[11px] font-semibold tracking-wider text-amber-300 mb-2">
          Developed by Emmanuel tech
        </div>
        <button
          onClick={() => {
            soundEngine.playClick();
            onOpenMyTeam(myClub);
          }}
          className="pointer-events-auto group flex items-center gap-3.5 px-4 py-2.5 rounded-xl bg-[#060f1f]/90 hover:bg-[#0b1830] border border-white/15 hover:border-emerald-400/70 transition-colors shadow-[0_14px_36px_rgba(0,0,0,0.6)] cursor-pointer max-w-full"
        >
          <ClubCrest club={myClub} size={42} />
          <div className="text-left min-w-0">
            <div className="font-display text-xl font-extrabold text-white leading-none truncate">
              {save.profile.clubName}
            </div>
            <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-300 whitespace-nowrap">
              <span className="font-mono-num font-bold text-amber-300">OVR {squadOvr}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>{save.careerFormation}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="hidden sm:inline truncate">{manager.name}</span>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-1 pl-3 border-l border-white/10 text-xs font-semibold text-emerald-300 group-hover:text-emerald-200 whitespace-nowrap">
            <Users size={14} />
            <span>My Team</span>
            <ChevronRight size={14} />
          </div>
        </button>
      </div>

      {/* BOTTOM PLAY DECK (eFootball Angled Mode Tiles + DLS Clean Utility Dock) */}
      <div className="relative z-20 px-3 sm:px-6 pb-4 sm:pb-5 pt-1">
        <div className="mx-auto max-w-6xl space-y-2.5">
          {/* 3 Primary Match Mode Tiles */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3">
            {/* 1. Career Mode (Dominant Accent Tile) */}
            <button
              onClick={() => onNavigate('career')}
              className="group relative h-28 sm:h-36 lg:h-40 rounded-xl overflow-hidden border border-emerald-400/50 hover:border-emerald-300 text-left transition-transform duration-200 active:scale-[0.985] cursor-pointer shadow-[0_14px_38px_rgba(0,0,0,0.65)]"
            >
              <img
                src={ART_ASSETS.careerCard}
                alt="Career Mode mixed superstar squad"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#030b14]/95 via-[#04111c]/40 to-transparent" />
              <div className="absolute bottom-0 inset-x-0 h-[3px] bg-emerald-400" />
              <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] text-emerald-300 font-medium tracking-wide truncate">
                    Season {save.careerSeason} · Matchday {save.careerMatchday} · {save.careerPoints} Pts
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white leading-tight">
                    Career Mode
                  </div>
                </div>
                <span className="shrink-0 w-8 h-8 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center transition-transform group-hover:translate-x-0.5">
                  <ChevronRight size={18} strokeWidth={2.5} />
                </span>
              </div>
            </button>

            {/* 2. Quick Match */}
            <button
              onClick={() => onNavigate('quick_match')}
              className="group relative h-28 sm:h-36 lg:h-40 rounded-xl overflow-hidden border border-white/15 hover:border-amber-400/90 text-left transition-transform duration-200 active:scale-[0.985] cursor-pointer shadow-[0_14px_38px_rgba(0,0,0,0.65)]"
            >
              <img
                src={ART_ASSETS.quickMatchCard}
                alt="Quick Match team entering stadium"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#040812]/95 via-[#040812]/40 to-transparent" />
              <div className="absolute bottom-0 inset-x-0 h-[3px] bg-amber-400" />
              <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] text-amber-300 font-medium tracking-wide truncate">
                    Exhibition · Friendly Match
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white leading-tight">
                    Quick Match
                  </div>
                </div>
                <span className="shrink-0 w-8 h-8 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center transition-transform group-hover:translate-x-0.5">
                  <ChevronRight size={18} strokeWidth={2.5} />
                </span>
              </div>
            </button>

            {/* 3. Leagues & World Cup */}
            <button
              onClick={() => onNavigate('leagues')}
              className="group relative h-28 sm:h-36 lg:h-40 rounded-xl overflow-hidden border border-white/15 hover:border-sky-400/90 text-left transition-transform duration-200 active:scale-[0.985] cursor-pointer shadow-[0_14px_38px_rgba(0,0,0,0.65)]"
            >
              <img
                src={ART_ASSETS.leaguesMadridCard}
                alt="Stadium for Leagues and World Cup"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#040812]/95 via-[#040812]/40 to-transparent" />
              <div className="absolute bottom-0 inset-x-0 h-[3px] bg-sky-400" />
              <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] text-sky-300 font-medium tracking-wide truncate">
                    10 Leagues · Nations &amp; World Cup
                  </div>
                  <div className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-white leading-tight">
                    Leagues
                  </div>
                </div>
                <span className="shrink-0 w-8 h-8 rounded-full bg-sky-400 text-slate-950 flex items-center justify-center transition-transform group-hover:translate-x-0.5">
                  <ChevronRight size={18} strokeWidth={2.5} />
                </span>
              </div>
            </button>
          </div>

          {/* Secondary Club Utility Dock (Clean Flat Bar) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 bg-[#060f1f]/94 border border-white/[0.1] rounded-xl p-2">
            {[
              { id: 'my_team' as const, label: 'My Team', icon: Users, sub: `${save.careerSquad.length} Players` },
              { id: 'training' as const, label: 'Training', icon: Dumbbell, sub: 'Develop' },
              { id: 'team_management' as const, label: 'Team Setup', icon: ShieldCheck, sub: 'Captain & tactics' },
              { id: 'transfers' as const, label: 'Transfers', icon: ArrowLeftRight, sub: 'Market' },
              { id: 'stadiums' as const, label: 'Stadiums', icon: Building2, sub: 'Upgrade' },
              {
                id: 'daily_rewards' as const,
                label: 'Rewards',
                icon: Gift,
                sub: canClaimDaily ? 'Claim Now' : `Day ${save.dailyStreak}`,
                highlight: canClaimDaily,
              },
              { id: 'profile' as const, label: 'Profile', icon: User, sub: `Lv. ${save.profile.level}` },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    if (item.id === 'my_team') {
                      soundEngine.playClick();
                      onOpenMyTeam(myClub);
                    } else {
                      onNavigate(item.id);
                    }
                  }}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                    item.highlight
                      ? 'bg-amber-400/15 border-amber-400/55 text-amber-200 hover:bg-amber-400/25'
                      : 'bg-white/[0.03] border-white/[0.06] text-slate-100 hover:bg-white/[0.08] hover:border-white/[0.18]'
                  }`}
                >
                  <Icon size={16} className={`shrink-0 ${item.highlight ? 'text-amber-300' : 'text-emerald-400'}`} />
                  <div className="min-w-0 leading-tight">
                    <div className="text-xs font-bold truncate whitespace-nowrap">{item.label}</div>
                    <div className={`text-[10px] truncate ${item.highlight ? 'text-amber-300' : 'text-slate-400'}`}>
                      {item.sub}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
