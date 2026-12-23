import React, { useEffect, useRef, useState } from 'react';
import {
  ART_ASSETS,
  DAILY_REWARDS,
  MANAGERS,
  STADIUMS,
  TRANSFER_POOL,
} from '../game/data';
import { getTodayKey } from '../game/storage';
import { calculateCoachRating, getCoachImpact } from '../game/coachRating';
import { CameraMode, Difficulty, GameSettings, Player, SaveState, ScreenId } from '../game/types';
import { ArrowUpRight, Check, Gift, HeartPulse, Play, RotateCcw, Search, Sparkles, Trophy, Zap } from 'lucide-react';
import { GameShell } from './GameShell';
import { PlayerCard } from './PlayerCard';
import stadiumLv1Img from '../assets/images/stadium_upgrade_lv1.svg';
import stadiumLv2Img from '../assets/images/stadium_upgrade_lv2.svg';
import stadiumLv3Img from '../assets/images/stadium_upgrade_lv3.svg';
import facilityStandsImg from '../assets/images/stadium_facility_stands.svg';
import facilityPitchImg from '../assets/images/stadium_facility_pitch.svg';
import facilityLightsImg from '../assets/images/stadium_facility_lights.svg';

interface BaseHubProps {
  save: SaveState;
  onBack: () => void;
  onNavigate?: (screen: ScreenId) => void;
}

const HubShell: React.FC<{
  activeScreen: ScreenId;
  title: string;
  subtitle?: string;
  coins: number;
  onBack: () => void;
  onNavigate?: (screen: ScreenId) => void;
  children: React.ReactNode;
}> = ({ activeScreen, title, subtitle, coins, onBack, onNavigate, children }) => (
  <GameShell
    activeScreen={activeScreen}
    title={title}
    subtitle={subtitle}
    coins={coins}
    onBack={onBack}
    onNavigate={onNavigate}
  >
    {children}
  </GameShell>
);


/* ---------------- TEAM ROLES & MATCH APPROACH ---------------- */
export const TeamManagementHub: React.FC<BaseHubProps & {
  onSetCaptain: (id: string) => void;
  onSetPieceTaker: (kind: 'penalty' | 'freeKick' | 'corner', id: string) => void;
  onSetPlayStyle: (style: 'balanced' | 'attacking' | 'defensive') => void;
}> = ({ save, onBack, onNavigate, onSetCaptain, onSetPieceTaker, onSetPlayStyle }) => {
  const roles = [
    { key: 'penalty' as const, label: 'Penalty taker', hint: 'Choose your most reliable finisher.' },
    { key: 'freeKick' as const, label: 'Free-kick taker', hint: 'Choose a player with strong shooting and technique.' },
    { key: 'corner' as const, label: 'Corner taker', hint: 'Choose a player with good delivery and passing.' },
  ];
  const selectClass = 'w-full rounded-lg border border-white/15 bg-[#101e34] px-3 py-3 text-white outline-none focus:border-amber-400';
  return <HubShell activeScreen="team_management" title="Team Management" subtitle="Captain · Set-piece specialists · Match approach" coins={save.powerCoins} onBack={onBack} onNavigate={onNavigate}>
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <section className="rounded-xl border border-amber-400/25 bg-[#0b1528] p-5 space-y-4">
        <div><div className="text-amber-300 text-xs font-bold uppercase tracking-widest">Leadership</div><h2 className="font-display text-2xl text-white font-extrabold">Choose your captain</h2><p className="text-sm text-slate-400">Your captain is saved with your career squad.</p></div>
        <select aria-label="Team captain" className={selectClass} value={save.captainId} onChange={e => onSetCaptain(e.target.value)}>{save.careerSquad.map(p => <option key={p.id} value={p.id}>{p.name} · {p.position} · {p.ovr} OVR</option>)}</select>
        {roles.map(role => <div key={role.key} className="space-y-1.5"><label className="text-sm font-bold text-white">{role.label}</label><p className="text-xs text-slate-400">{role.hint}</p><select aria-label={role.label} className={selectClass} value={save.setPieceTakers[role.key]} onChange={e => onSetPieceTaker(role.key, e.target.value)}>{save.careerSquad.map(p => <option key={p.id} value={p.id}>{p.name} · {p.preferredFoot || 'right-footed'} · {p.shooting} SHO</option>)}</select></div>)}
      </section>
      <section className="rounded-xl border border-emerald-400/25 bg-[#0b1528] p-5 space-y-4"><div><div className="text-emerald-300 text-xs font-bold uppercase tracking-widest">Tactical identity</div><h2 className="font-display text-2xl text-white font-extrabold">How do you want to play?</h2><p className="text-sm text-slate-400">Choose a preferred approach for your team.</p></div>
        {[{id:'balanced' as const,title:'Balanced',desc:'Keep a measured shape in attack and defence.'},{id:'attacking' as const,title:'Attacking',desc:'Prioritise forward movement and pressure.'},{id:'defensive' as const,title:'Defensive',desc:'Prioritise compact shape and protecting space.'}].map(style => <button key={style.id} onClick={() => onSetPlayStyle(style.id)} className={`w-full text-left rounded-lg border p-4 transition ${save.playStyle === style.id ? 'border-amber-400 bg-amber-400/10' : 'border-white/10 bg-white/[0.03] hover:border-white/30'}`}><div className="flex justify-between items-center"><span className="font-bold text-white">{style.title}</span><span className="text-xs text-amber-300">{save.playStyle === style.id ? 'SELECTED' : 'SELECT'}</span></div><p className="text-xs text-slate-400 mt-1">{style.desc}</p></button>)}
        <div className="text-xs text-slate-500">The selection is saved to your career profile. Match-engine behaviour still needs gameplay validation.</div>
      </section>
    </div>
  </HubShell>;
};

/* ---------------- TRAINING HUB ---------------- */
export const TrainingHub: React.FC<
  BaseHubProps & {
    onTrainPlayer: (playerId: string) => void;
    onBuyFitnessPack: () => void;
    onLaunchDrill: (focus?: 'penalty' | 'free-kick' | 'corner') => void;
  }
> = ({ save, onBack, onNavigate, onTrainPlayer, onBuyFitnessPack, onLaunchDrill }) => (
  <HubShell
    activeScreen="training"
    title="Training Ground"
    subtitle={`Boosts: ${save.trainingBoosts} · Fitness Packs: ${save.fitnessPacks}`}
    coins={save.powerCoins}
    onBack={onBack}
    onNavigate={onNavigate}
  >
    <div className="space-y-6">
      <div className="relative overflow-hidden bg-gradient-to-r from-[#0d223f] via-[#0a182e] to-[#081224] border border-emerald-400/35 rounded-xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <img
          src={ART_ASSETS.stadiumBackdrop}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-15"
        />
        <div className="relative z-10">
          <div className="text-xs text-emerald-300 font-semibold">
            Live 3D Practice Drill
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white mt-0.5">
            Shooting Targets Challenge
          </h2>
          <p className="text-sm text-slate-300 mt-1 max-w-xl">
            Hit glowing targets inside the goal with clean Power Shots to earn Power Coins and XP.
          </p>
        </div>
        <div className="relative z-10 flex flex-wrap gap-2.5 shrink-0">
          <button
            onClick={onBuyFitnessPack}
            className="px-4 py-2.5 flex items-center gap-2 text-xs sm:text-sm font-semibold bg-white/[0.08] hover:bg-emerald-500 hover:text-slate-950 border border-white/15 text-emerald-300 rounded-md cursor-pointer transition-colors"
          >
            <HeartPulse size={15} /> Fitness Pack (400c)
          </button>
          <button
            onClick={onLaunchDrill}
            className="px-6 py-2.5 flex items-center gap-2 font-display text-xl sm:text-2xl font-extrabold uppercase bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-md cursor-pointer"
          >
            <Play size={18} /> Start Drill
          </button>
        </div>
      </div>

      <section className="space-y-3">
        <div><h3 className="font-display text-2xl font-extrabold text-white">Set-piece practice</h3><p className="text-xs text-slate-400">Choose a practice focus before entering the existing 3D shooting drill.</p></div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[{title:'Penalty practice',detail:'Work on aiming and shot timing.',focus:'penalty'},{title:'Free-kick practice',detail:'Practice placement and shot power.',focus:'free-kick'},{title:'Corner practice',detail:'Practice delivery into the danger area.',focus:'corner'}].map(item => <div key={item.focus} className="rounded-lg border border-white/10 bg-[#0b1528] p-4"><div className="font-bold text-white">{item.title}</div><p className="text-xs text-slate-400 my-2">{item.detail}</p><button onClick={() => onLaunchDrill(item.focus as 'penalty' | 'free-kick' | 'corner')} className="rounded bg-emerald-500/15 border border-emerald-400/30 px-3 py-2 text-xs font-bold text-emerald-200">Start practice</button></div>)}
        </div>
      </section>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
        {save.careerSquad.map((p) => (
          <PlayerCard
            key={p.id}
            player={p}
            jerseyPrimary={save.careerLogo.primaryColor}
            jerseySecondary={save.careerLogo.secondaryColor}
            jerseyAccent={save.careerLogo.accentColor}
            actionLabel={save.trainingBoosts > 0 ? '+1 Boost' : '+1 · 500c'}
            onAction={() => onTrainPlayer(p.id)}
          />
        ))}
      </div>
    </div>
  </HubShell>
);

/* ---------------- TRANSFERS & MANAGERS HUB ---------------- */
export const TransfersHub: React.FC<
  BaseHubProps & {
    onBuyPlayer: (player: Player) => void;
    onSellPlayer: (playerId: string) => void;
    onBuyManager: (managerId: string) => void;
    onEquipManager: (managerId: string) => void;
  }
> = ({ save, onBack, onNavigate, onBuyPlayer, onSellPlayer, onBuyManager, onEquipManager }) => {
  const [tab, setTab] = useState<'buy' | 'sell' | 'managers'>('buy');
  const [posFilter, setPosFilter] = useState<'ALL' | 'FWD' | 'MID' | 'DEF' | 'GK'>('ALL');
  const [query, setQuery] = useState('');
  const ownedIds = new Set(save.careerSquad.map((p) => p.id));

  const q = query.trim().toLowerCase();
  const list = TRANSFER_POOL.filter(
    (p) =>
      !ownedIds.has(p.id) &&
      (posFilter === 'ALL' || p.position === posFilter) &&
      (!q ||
        p.name.toLowerCase().includes(q) ||
        p.clubOrigin.toLowerCase().includes(q) ||
        p.nationality.toLowerCase().includes(q))
  ).sort((a, b) => b.ovr - a.ovr);

  return (
    <HubShell
      activeScreen="transfers"
      title="Transfer Market"
      subtitle={`${list.length} available players · Higher ratings cost more Power Coins`}
      coins={save.powerCoins}
      onBack={onBack}
      onNavigate={onNavigate}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex bg-[#0b1528] p-1 rounded-lg border border-white/10">
            {[
              { id: 'buy' as const, label: 'Buy Players' },
              { id: 'sell' as const, label: 'Sell Squad' },
              { id: 'managers' as const, label: 'Managers' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${
                  tab === t.id ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'buy' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search star or club..."
                  className="pl-8 pr-3 py-1.5 bg-slate-900 border border-white/15 focus:border-amber-400 rounded text-xs text-white outline-none w-44"
                />
              </div>
              <div className="flex items-center gap-1">
                {(['ALL', 'FWD', 'MID', 'DEF', 'GK'] as const).map((pos) => (
                  <button
                    key={pos}
                    onClick={() => setPosFilter(pos)}
                    className={`px-2.5 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                      posFilter === pos ? 'bg-sky-500 text-slate-950' : 'bg-slate-900 text-slate-300'
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {tab === 'buy' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {list.slice(0, 32).map((p) => {
              const canAfford = save.powerCoins >= p.value;
              return (
                <PlayerCard
                  key={p.id}
                  player={p}
                  price={p.value}
                  actionLabel="Sign"
                  actionDisabled={!canAfford}
                  onAction={() => onBuyPlayer(p)}
                />
              );
            })}
          </div>
        )}

        {tab === 'sell' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {save.careerSquad.map((p) => {
              const sellVal = Math.round(p.value * 0.72);
              const blocked = save.careerSquad.length <= 6;
              return (
                <PlayerCard
                  key={p.id}
                  player={p}
                  jerseyPrimary={save.careerLogo.primaryColor}
                  jerseySecondary={save.careerLogo.secondaryColor}
                  jerseyAccent={save.careerLogo.accentColor}
                  price={sellVal}
                  actionLabel={blocked ? 'Min 6' : 'Sell'}
                  actionDisabled={blocked}
                  onAction={() => onSellPlayer(p.id)}
                />
              );
            })}
          </div>
        )}

        {tab === 'managers' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {MANAGERS.map((m) => {
              const owned = save.ownedManagerIds.includes(m.id);
              const active = save.activeManagerId === m.id;
              return (
                <div
                  key={m.id}
                  className={`bg-[#0b1528]/95 border rounded-lg p-5 flex flex-col justify-between gap-3 ${
                    active ? 'border-amber-400' : 'border-white/10'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-3 mb-3">
                      <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-lg border border-amber-300/35 bg-gradient-to-br from-sky-900 via-slate-800 to-amber-900 flex items-center justify-center">
                        {m.portraitUrl ? <img src={m.portraitUrl} alt={m.name} className="h-full w-full object-cover object-top" /> : <span className="font-display text-3xl font-black text-amber-200">{m.name.split(' ').map(n => n[0]).slice(0,2).join('')}</span>}
                        <span className="absolute bottom-0 inset-x-0 bg-black/75 text-center text-[8px] font-bold tracking-widest text-amber-200">COACH</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs text-sky-300 font-semibold">{m.tactic} · {m.formation}</div>
                        <div className="font-display text-2xl font-bold text-white leading-tight">{m.name}</div>
                        <div className="text-xs text-slate-400 mt-1">{m.nationality}</div>
                        <div className="mt-1 flex items-baseline gap-1"><strong className="font-mono-num text-3xl text-amber-300">{calculateCoachRating(m)}</strong><span className="text-[9px] text-slate-400 font-bold">COACH OVR</span></div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[10px] font-bold text-slate-300">
                      {[['ATTACK',m.attacking ?? 70],['DEFENCE',m.defending ?? 70],['TACTICS',m.tactics ?? 70],['DEVELOP',m.development ?? 70]].map(([label,value]) => <div key={String(label)}><div className="flex justify-between mb-1"><span>{label}</span><span className="text-amber-200">{value}</span></div><div className="h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-amber-300" style={{width:`${value}%`}} /></div></div>)}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-3 text-[10px] font-mono-num text-slate-200 border-t border-white/10 pt-2">
                      <span>ATT +{m.attackBoost}</span><span>DEF +{m.defenseBoost}</span><span>STA +{m.staminaBoost}</span><span className="text-emerald-300">TEAM IMPACT {getCoachImpact(m) >= 0 ? '+' : ''}{getCoachImpact(m)}</span>
                    </div>
                  </div>
                  {owned ? (
                    <button
                      onClick={() => onEquipManager(m.id)}
                      className={`w-full py-2 text-xs font-bold rounded-md cursor-pointer ${
                        active ? 'bg-emerald-600/30 text-emerald-300 border border-emerald-500/40' : 'bg-slate-800 hover:bg-slate-700 text-white'
                      }`}
                    >
                      {active ? 'Active Coach' : 'Assign Coach'}
                    </button>
                  ) : (
                    <button
                      disabled={save.powerCoins < m.price}
                      onClick={() => onBuyManager(m.id)}
                      className="w-full py-2 text-xs font-bold rounded-md bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 cursor-pointer"
                    >
                      Hire for {m.price.toLocaleString()} Coins
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </HubShell>
  );
};

/* ---------------- STADIUMS HUB (DLS-STYLE UPGRADE STUDIO) ---------------- */
const STADIUM_TIER_IMAGES = [stadiumLv1Img, stadiumLv2Img, stadiumLv3Img] as const;

type StadiumUpgradeField = 'capacityLevel' | 'pitchLevel' | 'lightsLevel';

export const StadiumsHub: React.FC<
  BaseHubProps & {
    onBuyStadium: (stadiumId: string) => void;
    onEquipStadium: (stadiumId: string) => void;
    onUpgradeStadium: (stadiumId: string, field: StadiumUpgradeField) => void;
  }
> = ({ save, onBack, onNavigate, onBuyStadium, onEquipStadium, onUpgradeStadium }) => {
  const [selectedId, setSelectedId] = useState<string>(save.activeStadiumId);
  const [upgradePulse, setUpgradePulse] = useState<{ key: number; label: string; field: StadiumUpgradeField } | null>(
    null
  );
  const pulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
    };
  }, []);

  const selectedStadium = STADIUMS.find((s) => s.id === selectedId) || STADIUMS[0];
  const isOwned = save.ownedStadiumIds.includes(selectedStadium.id);
  const isActive = save.activeStadiumId === selectedStadium.id;
  const upg = save.stadiumUpgrades[selectedStadium.id] || {
    capacityLevel: 1,
    pitchLevel: 1,
    lightsLevel: 1,
  };

  const totalLevels = upg.capacityLevel + upg.pitchLevel + upg.lightsLevel; // 3..9
  const avgTier: 1 | 2 | 3 = totalLevels >= 8 ? 3 : totalLevels >= 5 ? 2 : 1;
  const tierImage = STADIUM_TIER_IMAGES[avgTier - 1];
  const liveCapacity = selectedStadium.capacity + (upg.capacityLevel - 1) * 8500;
  const liveCoinBonus = selectedStadium.coinBonusPct + (totalLevels - 3) * 3;
  const upgradeCost = 1200;

  const triggerUpgrade = (field: StadiumUpgradeField, label: string) => {
    onUpgradeStadium(selectedStadium.id, field);
    if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
    setUpgradePulse({ key: Date.now(), label, field });
    pulseTimerRef.current = window.setTimeout(() => setUpgradePulse(null), 1900);
  };

  const facilities: {
    key: StadiumUpgradeField;
    title: string;
    subtitle: string;
    lv: number;
    image: string;
    bonusText: string;
  }[] = [
    {
      key: 'capacityLevel',
      title: 'Grandstands & Capacity',
      subtitle: 'Expand multi-tier seating bowls and crowd roar',
      lv: upg.capacityLevel,
      image: facilityStandsImg,
      bonusText: '+8,500 Seats · +3% Coins',
    },
    {
      key: 'pitchLevel',
      title: 'Pitch & Turf Quality',
      subtitle: 'Hybrid emerald stripes for true ball roll & traction',
      lv: upg.pitchLevel,
      image: facilityPitchImg,
      bonusText: 'Crisper Turf · +3% Coins',
    },
    {
      key: 'lightsLevel',
      title: 'Floodlights & Roof',
      subtitle: 'High-output LED gantries and night match canopy',
      lv: upg.lightsLevel,
      image: facilityLightsImg,
      bonusText: 'Pro Lighting · +3% Coins',
    },
  ];

  return (
    <HubShell
      activeScreen="stadiums"
      title="Stadium Upgrade"
      subtitle="Upgrade stands, pitch turf, and floodlights to build a world-class arena"
      coins={save.powerCoins}
      onBack={onBack}
      onNavigate={onNavigate}
    >
      <div className="space-y-6">
        {/* Hero Architectural Tier Preview Stage (DLS-Style) */}
        <section className="relative overflow-hidden rounded-xl border border-white/15 bg-[#091224]">
          <div className="relative aspect-[16/8.2] sm:aspect-[16/6.6] w-full overflow-hidden bg-gradient-to-br from-[#0b1933] via-[#071121] to-[#0a1d32]">
            <img
              key={`${selectedStadium.id}-${avgTier}`}
              src={tierImage}
              alt={`${selectedStadium.name} Tier ${avgTier}`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover transition-transform duration-700 ease-out"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#060b14] via-[#060b14]/35 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#060b14]/85 via-transparent to-[#060b14]/25" />

            {/* Animated upgrade flash & golden sweep overlay */}
            {upgradePulse && (
              <div key={upgradePulse.key} className="pointer-events-none absolute inset-0 overflow-hidden">
                <div className="animate-ps-upgrade-flash absolute inset-0 bg-gradient-to-tr from-amber-400/45 via-white/35 to-sky-300/35" />
                <div className="animate-ps-upgrade-sweep absolute inset-y-0 -left-1/4 w-1/2 bg-gradient-to-r from-transparent via-amber-200/65 to-transparent" />
                <div className="animate-ps-upgrade-pop absolute top-5 left-1/2 -translate-x-1/2 rounded-md bg-amber-400 px-4 py-1.5 font-display text-lg font-extrabold tracking-wide text-slate-950 shadow-xl">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles size={16} /> {upgradePulse.label} Upgraded!
                  </span>
                </div>
              </div>
            )}

            <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <div className="text-xs font-semibold text-amber-300">
                  {selectedStadium.city} · Arena Tier {avgTier} / 3 · {selectedStadium.animated ? 'Animated Arena' : 'Classic Bowl'}
                </div>
                <h2 className="font-display text-4xl sm:text-5xl font-extrabold uppercase tracking-tight text-white leading-none mt-1">
                  {selectedStadium.name}
                </h2>
                <p className="text-sm text-slate-200/90 mt-1.5 max-w-xl">{selectedStadium.description}</p>
              </div>

              <div className="flex flex-wrap items-center gap-5 shrink-0">
                <div>
                  <div className="text-[11px] font-medium text-slate-300">Capacity</div>
                  <div className="font-mono-num text-xl sm:text-2xl font-bold text-white">
                    {liveCapacity.toLocaleString()}
                  </div>
                </div>
                <div className="h-8 w-px bg-white/20" />
                <div>
                  <div className="text-[11px] font-medium text-slate-300">Match Bonus</div>
                  <div className="font-mono-num text-xl sm:text-2xl font-bold text-amber-300">
                    +{liveCoinBonus}%
                  </div>
                </div>
                <div className="h-8 w-px bg-white/20" />
                <div>
                  <div className="text-[11px] font-medium text-slate-300">Overall Level</div>
                  <div className="font-mono-num text-xl sm:text-2xl font-bold text-emerald-300">
                    {totalLevels} / 9
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Action strip for Selected Venue */}
          <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#081020]">
            <div className="flex items-center gap-3 text-xs text-slate-300">
              <span
                className="w-8 h-3 rounded-sm shrink-0"
                style={{ background: `linear-gradient(90deg, ${selectedStadium.ledColorA}, ${selectedStadium.ledColorB})` }}
              />
              <span>
                Upgrading facilities unlocks Tier 2 &amp; Tier 3 stadium architecture and boosts match coin payouts.
              </span>
            </div>
            {isOwned ? (
              <button
                onClick={() => onEquipStadium(selectedStadium.id)}
                className={`px-5 py-2 text-xs sm:text-sm font-bold rounded-md cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                    : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                }`}
              >
                {isActive ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Check size={15} /> Equipped Home Arena
                  </span>
                ) : (
                  'Set as Home Stadium'
                )}
              </button>
            ) : (
              <button
                disabled={save.powerCoins < selectedStadium.price}
                onClick={() => onBuyStadium(selectedStadium.id)}
                className="px-5 py-2 text-xs sm:text-sm font-bold rounded-md bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 cursor-pointer"
              >
                Unlock Arena · {selectedStadium.price.toLocaleString()} Coins
              </button>
            )}
          </div>
        </section>

        {/* DLS 3-Facility Interactive Upgrade Cards with Architectural Photography */}
        <section className="space-y-3">
          <div className="flex items-end justify-between">
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              Facility Construction
            </h3>
            <span className="text-xs text-slate-400 font-mono-num">
              Cost per tier · {upgradeCost.toLocaleString()} Coins
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {facilities.map((fac) => {
              const maxed = fac.lv >= 3;
              const canUpgrade = isOwned && !maxed && save.powerCoins >= upgradeCost;
              const isFlashing = upgradePulse?.field === fac.key;

              return (
                <article
                  key={fac.key}
                  className={`overflow-hidden rounded-xl border bg-[#0b1528] transition-colors flex flex-col justify-between ${
                    isFlashing ? 'border-amber-400' : 'border-white/10'
                  }`}
                >
                  <div>
                    <div className="relative aspect-[4/2.6] w-full overflow-hidden bg-gradient-to-br from-[#10203a] to-[#081224]">
                      <img
                        src={fac.image}
                        alt={fac.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-500 ease-out hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0b1528] via-transparent to-transparent" />
                      {isFlashing && (
                        <div className="animate-ps-upgrade-sweep pointer-events-none absolute inset-y-0 -left-1/4 w-1/2 bg-gradient-to-r from-transparent via-amber-200/70 to-transparent" />
                      )}
                      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs font-semibold">
                        <span className="text-amber-300 font-mono-num">Level {fac.lv} / 3</span>
                        <span className="text-emerald-300">{fac.bonusText}</span>
                      </div>
                    </div>

                    <div className="p-4 space-y-2.5">
                      <div>
                        <h4 className="font-display text-2xl font-bold text-white leading-tight">{fac.title}</h4>
                        <p className="text-xs text-slate-400 mt-0.5">{fac.subtitle}</p>
                      </div>

                      {/* Segmented Tier 1 → 2 → 3 Progress Bar */}
                      <div className="grid grid-cols-3 gap-1.5 pt-1" aria-label={`${fac.title} level ${fac.lv} of 3`}>
                        {[1, 2, 3].map((step) => (
                          <div
                            key={step}
                            className={`h-2 rounded-sm transition-all duration-300 ${
                              step <= fac.lv ? 'bg-amber-400' : 'bg-slate-800'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="px-4 pb-4">
                    <button
                      disabled={!canUpgrade}
                      onClick={() => triggerUpgrade(fac.key, fac.title)}
                      className={`w-full py-2.5 rounded-md text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        maxed
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 cursor-default'
                          : !isOwned
                            ? 'bg-slate-900 text-slate-500 border border-white/5 cursor-not-allowed'
                            : canUpgrade
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                              : 'bg-slate-800 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      {maxed ? (
                        <>
                          <Check size={15} /> Max Level Reached
                        </>
                      ) : !isOwned ? (
                        'Unlock Stadium First'
                      ) : (
                        <>
                          <ArrowUpRight size={15} /> Upgrade to Lv.{fac.lv + 1} · {upgradeCost.toLocaleString()}c
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Stadium Venue Selector Strip */}
        <section className="space-y-3">
          <h3 className="font-display text-2xl font-extrabold text-white">All Stadium Venues</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {STADIUMS.map((s) => {
              const owned = save.ownedStadiumIds.includes(s.id);
              const active = save.activeStadiumId === s.id;
              const selected = selectedStadium.id === s.id;
              const su = save.stadiumUpgrades[s.id] || { capacityLevel: 1, pitchLevel: 1, lightsLevel: 1 };
              const sLvl = su.capacityLevel + su.pitchLevel + su.lightsLevel;
              const sTierImg = STADIUM_TIER_IMAGES[sLvl >= 8 ? 2 : sLvl >= 5 ? 1 : 0];

              return (
                <button
                  key={s.id}
                  onClick={() => setSelectedId(s.id)}
                  className={`text-left overflow-hidden rounded-lg border bg-[#0b1528] cursor-pointer transition-colors ${
                    selected ? 'border-amber-400' : 'border-white/10 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-stretch">
                    <div className="w-28 shrink-0 overflow-hidden bg-slate-900">
                      <img
                        src={sTierImg}
                        alt={s.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="flex-1 p-3 min-w-0">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-sky-300 font-semibold truncate">{s.city}</span>
                        <span className={active ? 'text-emerald-300 font-bold' : owned ? 'text-slate-300' : 'text-amber-300 font-mono-num'}>
                          {active ? 'Equipped' : owned ? `Lv.${sLvl}/9` : `${s.price.toLocaleString()}c`}
                        </span>
                      </div>
                      <div className="font-display text-xl font-bold text-white truncate leading-tight mt-0.5">
                        {s.name}
                      </div>
                      <div className="font-mono-num text-[11px] text-slate-400 mt-1">
                        {(s.capacity + (su.capacityLevel - 1) * 8500).toLocaleString()} seats · +{s.coinBonusPct + (sLvl - 3) * 3}%
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </HubShell>
  );
};

/* ---------------- DAILY REWARDS HUB ---------------- */
export const DailyRewardsHub: React.FC<
  BaseHubProps & {
    onClaimDay: (day: number) => void;
  }
> = ({ save, onBack, onNavigate, onClaimDay }) => {
  const claimedToday = save.lastClaimDate === getTodayKey();
  const nextDay = (save.dailyStreak % 7) + 1;

  return (
    <HubShell
      activeScreen="daily_rewards"
      title="Daily Rewards"
      subtitle={`Streak Day ${save.dailyStreak} · Unlock bonus coins and featured stars`}
      coins={save.powerCoins}
      onBack={onBack}
      onNavigate={onNavigate}
    >
      <div className="space-y-5">
        <div className="bg-[#0b1528]/95 border border-amber-400/30 rounded-xl p-5 flex items-center justify-between">
          <div>
            <h2 className="font-display text-3xl font-extrabold text-white">
              Day {save.dailyStreak} Login Streak
            </h2>
            <p className="text-xs text-slate-300">
              {claimedToday
                ? 'Today’s reward claimed. Come back tomorrow for the next drop!'
                : `Claim Day ${nextDay} now to grow your club and unlock Neymar Jr. (92)!`}
            </p>
          </div>
          <Gift size={32} className="text-amber-400" />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {DAILY_REWARDS.map((r) => {
            const isClaimed = save.claimedDays.includes(r.day);
            const isNext = !claimedToday && r.day === nextDay;
            return (
              <div
                key={r.day}
                className={`p-4 rounded-lg border flex flex-col items-center text-center justify-between gap-3 ${
                  isNext
                    ? 'bg-[#1a253d] border-amber-400'
                    : isClaimed
                      ? 'bg-emerald-950/40 border-emerald-500/35'
                      : 'bg-[#0b1528]/90 border-white/10'
                }`}
              >
                <div className="font-display text-xl font-bold text-slate-300">Day {r.day}</div>
                <div className="text-xs font-semibold text-white">{r.title}</div>
                {isClaimed ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300">
                    <Check size={14} /> Claimed
                  </span>
                ) : isNext ? (
                  <button
                    onClick={() => onClaimDay(r.day)}
                    className="w-full py-1.5 text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded cursor-pointer"
                  >
                    Claim
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-500">Locked</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </HubShell>
  );
};

/* ---------------- PROFILE HUB ---------------- */
export const ProfileHub: React.FC<
  BaseHubProps & {
    onUpdateClubName: (name: string) => void;
  }
> = ({ save, onBack, onNavigate, onUpdateClubName }) => {
  const p = save.profile;
  const winRate = p.matchesPlayed > 0 ? Math.round((p.wins / p.matchesPlayed) * 100) : 0;

  return (
    <HubShell
      activeScreen="profile"
      title="Manager Profile"
      subtitle={`Level ${p.level} · ${p.xp} XP`}
      coins={save.powerCoins}
      onBack={onBack}
      onNavigate={onNavigate}
    >
      <div className="space-y-6">
        <div className="bg-[#0b1528]/95 border border-white/10 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs text-amber-300 font-semibold">Level {p.level} · {p.xp} XP</div>
            <input
              value={p.clubName}
              onChange={(e) => onUpdateClubName(e.target.value)}
              maxLength={24}
              aria-label="Club name"
              className="mt-1 font-display text-4xl font-extrabold text-white bg-transparent border-b border-white/15 focus:border-amber-400 outline-none"
            />
            <div className="text-xs text-slate-400 mt-1">Manager: {p.managerAlias} · Developed by Emmanuel tech</div>
          </div>
          <div className="flex items-center gap-6">
            <div className="text-center">
              <div className="text-[11px] text-slate-400">Win Rate</div>
              <div className="font-display text-4xl font-extrabold text-emerald-300">{winRate}%</div>
            </div>
            <div className="text-center">
              <div className="text-[11px] text-slate-400">Trophies</div>
              <div className="font-display text-4xl font-extrabold text-amber-300">
                {p.trophiesWon.length}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Matches', val: p.matchesPlayed },
            { label: 'Wins / Draws / Losses', val: `${p.wins} / ${p.draws} / ${p.losses}` },
            { label: 'Goals Scored', val: p.goalsScored },
            { label: 'Clean Sheets', val: p.cleanSheets },
            { label: 'Coins Earned', val: p.totalCoinsEarned.toLocaleString() },
            { label: 'Yellow Cards', val: p.yellowCards },
            { label: 'Red Cards', val: p.redCards },
            { label: 'Injuries', val: p.injuriesSuffered },
          ].map((s) => (
            <div key={s.label} className="bg-[#0b1528]/95 border border-white/10 rounded-lg p-4">
              <div className="text-xs text-slate-400">{s.label}</div>
              <div className="font-mono-num text-xl font-bold text-white mt-1">{s.val}</div>
            </div>
          ))}
        </div>

        {p.trophiesWon.length > 0 && (
          <div className="bg-[#0b1528]/95 border border-amber-400/35 rounded-lg p-4">
            <h3 className="font-display text-2xl font-bold text-amber-300 flex items-center gap-2">
              <Trophy size={18} /> Trophy Cabinet
            </h3>
            <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-200">
              {p.trophiesWon.map((t, i) => (
                <span key={`${t}-${i}`} className="px-3 py-1 bg-amber-500/15 border border-amber-400/30 rounded">
                  {t}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="bg-[#0b1528]/95 border border-white/10 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 font-display text-2xl font-bold text-white">
            Recent Match Activity
          </div>
          {p.history.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-400">
              Play your first match to see activity logs here.
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {p.history.slice(0, 10).map((m) => (
                <div key={m.id} className="px-4 py-3 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-semibold text-white">
                      {m.homeName} {m.homeScore} – {m.awayScore} {m.awayName}
                    </span>
                    <span className="ml-2 text-xs text-slate-400">
                      {m.date} · {m.mode.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="font-mono-num text-xs text-amber-300">+{m.coinsEarned}c</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </HubShell>
  );
};

/* ---------------- SETTINGS HUB ---------------- */
export const SettingsHub: React.FC<
  BaseHubProps & {
    onUpdateSettings: (patch: Partial<GameSettings>) => void;
    onResetSave: () => void;
  }
> = ({ save, onBack, onNavigate, onUpdateSettings, onResetSave }) => {
  const s = save.settings;
  return (
    <HubShell
      activeScreen="settings"
      title="Settings"
      subtitle="Match difficulty, camera view, audio & touch controls"
      coins={save.powerCoins}
      onBack={onBack}
      onNavigate={onNavigate}
    >
      <div className="max-w-2xl mx-auto bg-[#0b1528]/95 border border-white/10 rounded-xl p-6 space-y-6">
        <div>
          <label className="block text-sm font-semibold text-white mb-2">Match Difficulty</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(['easy', 'normal', 'hard', 'world_class'] as Difficulty[]).map((d) => (
              <button
                key={d}
                onClick={() => onUpdateSettings({ difficulty: d })}
                className={`py-2.5 text-xs font-bold rounded-md capitalize cursor-pointer ${
                  s.difficulty === d ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {d.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-white mb-2">Half Length</label>
          <div className="grid grid-cols-3 gap-2">
            {[1, 1.5, 2.5].map((len) => (
              <button
                key={len}
                onClick={() => onUpdateSettings({ halfMinutes: len })}
                className={`py-2.5 text-xs font-bold rounded-md cursor-pointer ${
                  s.halfMinutes === len ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {len} min / half
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-white mb-2">Camera Angle</label>
          <div className="grid grid-cols-3 gap-2">
            {([
              { id: 'broadcast', label: 'Broadcast' },
              { id: 'dynamic', label: 'Dynamic' },
              { id: 'end_to_end', label: 'End-to-End' },
            ] as { id: CameraMode; label: string }[]).map((c) => (
              <button
                key={c.id}
                onClick={() => onUpdateSettings({ cameraMode: c.id })}
                className={`py-2.5 text-xs font-bold rounded-md cursor-pointer ${
                  s.cameraMode === c.id ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            onClick={() => onUpdateSettings({ muted: !s.muted })}
            className="py-3 text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-white rounded-md cursor-pointer flex items-center justify-center gap-2"
          >
            <Zap size={16} className="text-amber-400" />
            Audio: {s.muted ? 'Muted' : 'On'}
          </button>
          <button
            onClick={() =>
              onUpdateSettings({
                showTouchControls: s.showTouchControls === 'auto' ? 'on' : s.showTouchControls === 'on' ? 'off' : 'auto',
              })
            }
            className="py-3 text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-white rounded-md cursor-pointer"
          >
            Touch Controls: {s.showTouchControls.toUpperCase()}
          </button>
        </div>

        <div className="pt-4 border-t border-white/10 flex justify-between items-center">
          <span className="text-xs text-slate-400">Power Soccer · Developed by Emmanuel tech</span>
          <button
            onClick={onResetSave}
            className="px-4 py-2 flex items-center gap-1.5 text-xs font-semibold bg-rose-950/70 hover:bg-rose-600 border border-rose-500/40 text-rose-200 hover:text-white rounded-md cursor-pointer"
          >
            <RotateCcw size={14} /> Reset Progress
          </button>
        </div>
      </div>
    </HubShell>
  );
};
