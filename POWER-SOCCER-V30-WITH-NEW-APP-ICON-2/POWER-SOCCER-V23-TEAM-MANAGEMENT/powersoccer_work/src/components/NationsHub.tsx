import React, { useState } from 'react';
import { ART_ASSETS } from '../game/data';
import {
  getNationsForCup,
  NATIONAL_CUPS,
  NATIONAL_TEAMS,
  NationTeam,
} from '../game/nationsData';
import { Club, NationalCupId, SaveState } from '../game/types';
import { ArrowLeft, Globe, Play, Trophy } from 'lucide-react';

interface NationsHubProps {
  save: SaveState;
  onBack: () => void;
  onSelectCup: (cupId: NationalCupId) => void;
  onPlayNationMatch: (
    cupId: NationalCupId,
    home: Club,
    away: Club,
    isCupFinal: boolean,
    trophyName: string
  ) => void;
}

export const NationFlag: React.FC<{ nation: NationTeam; width?: number; height?: number }> = ({
  nation,
  width = 36,
  height = 24,
}) => {
  const [c1, c2, c3] = nation.flagColors;
  return (
    <div
      style={{ width, height }}
      className="shrink-0 rounded-[3px] overflow-hidden border border-white/25 shadow-sm flex"
      aria-label={`${nation.name} flag`}
    >
      {nation.flagDirection === 'vertical' ? (
        <>
          <div className="flex-1" style={{ backgroundColor: c1 }} />
          <div className="flex-1" style={{ backgroundColor: c2 }} />
          <div className="flex-1" style={{ backgroundColor: c3 }} />
        </>
      ) : (
        <div className="flex flex-col w-full h-full">
          <div className="flex-1" style={{ backgroundColor: c1 }} />
          <div className="flex-1" style={{ backgroundColor: c2 }} />
          <div className="flex-1" style={{ backgroundColor: c3 }} />
        </div>
      )}
    </div>
  );
};

export const NationsHub: React.FC<NationsHubProps> = ({
  save,
  onBack,
  onSelectCup,
  onPlayNationMatch,
}) => {
  const activeCup = NATIONAL_CUPS.find((c) => c.id === save.activeCupId) || NATIONAL_CUPS[0];
  const nations = getNationsForCup(activeCup.id);
  const [selectedId, setSelectedId] = useState<string>(nations[0]?.id || 'nat_nigeria');
  const selectedNation = nations.find((n) => n.id === selectedId) || nations[0];
  const opponent = nations.find((n) => n.id !== selectedNation.id) || NATIONAL_TEAMS[0];

  const standings = [...(save.nationStandings[activeCup.id] || [])].sort(
    (a, b) => b.points - a.points || b.gf - b.ga - (a.gf - a.ga)
  );

  return (
    <div className="relative w-full h-full bg-[#060b14] overflow-hidden flex flex-col">
      <img
        src={ART_ASSETS.leaguesMadridCard}
        alt="International stadium backdrop"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-20"
      />
      <header className="relative z-10 flex items-center justify-between px-4 sm:px-8 py-4 border-b border-white/10 bg-[#070f1e]/90">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm font-semibold text-slate-200 hover:text-amber-300 cursor-pointer"
        >
          <ArrowLeft size={18} /> Menu
        </button>
        <div className="font-display text-3xl font-extrabold uppercase tracking-wider text-white flex items-center gap-2">
          <Globe size={24} className="text-amber-400" /> World Cup &amp; Nations
        </div>
        <span className="text-xs text-amber-300 font-semibold hidden sm:inline">
          {activeCup.name}
        </span>
      </header>

      <main className="relative z-10 flex-1 overflow-y-auto ps-scroll px-4 sm:px-8 py-6">
        <div className="max-w-6xl mx-auto space-y-6">
          {/* Tournament Selector: World Cup + All 6 Continents */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {NATIONAL_CUPS.map((cup) => {
              const active = cup.id === activeCup.id;
              const isWC = cup.id === 'world_cup';
              return (
                <button
                  key={cup.id}
                  onClick={() => {
                    onSelectCup(cup.id);
                    const nextList = getNationsForCup(cup.id);
                    if (nextList[0]) setSelectedId(nextList[0].id);
                  }}
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? isWC
                        ? 'bg-amber-500/20 border-amber-400 text-white'
                        : 'bg-[#10203d] border-amber-400 text-white'
                      : isWC
                        ? 'bg-[#141a29]/95 border-amber-400/40 text-amber-200 hover:border-amber-400'
                        : 'bg-[#0b1528]/90 border-white/10 text-slate-300 hover:border-white/30'
                  }`}
                >
                  <div className="font-display text-xl font-extrabold leading-tight truncate">
                    {cup.shortName}
                  </div>
                  <div className="text-[11px] text-slate-300 truncate">{cup.name}</div>
                </button>
              );
            })}
          </div>

          {/* Active Tournament Banner */}
          <div className="bg-[#0b1528]/95 border border-amber-400/35 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs text-amber-300 font-semibold uppercase tracking-wider">
                {activeCup.continentLabel}
              </div>
              <h2 className="font-display text-4xl font-extrabold text-white">
                {activeCup.name}
              </h2>
              <p className="text-xs text-slate-300 mt-1">{activeCup.description}</p>
            </div>
            <div className="flex items-center gap-2 text-amber-300 shrink-0">
              <Trophy size={26} />
              <div className="text-right leading-tight">
                <div className="text-[10px] uppercase text-slate-400">Prize</div>
                <div className="text-xs font-semibold text-white">{activeCup.trophyName}</div>
              </div>
            </div>
          </div>

          {/* Nations Grid + Group Table */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
            <div className="lg:col-span-3 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {nations.map((n) => {
                  const isSel = n.id === selectedNation.id;
                  return (
                    <button
                      key={n.id}
                      onClick={() => setSelectedId(n.id)}
                      className={`p-3.5 rounded-lg border flex items-center gap-3 text-left transition-colors cursor-pointer ${
                        isSel
                          ? 'bg-[#112142] border-amber-400'
                          : 'bg-[#0b1528]/90 border-white/10 hover:border-white/30'
                      }`}
                    >
                      <NationFlag nation={n} width={44} height={30} />
                      <div className="min-w-0">
                        <div className="font-display text-2xl font-bold text-white truncate">
                          {n.name}
                        </div>
                        <div className="text-xs text-slate-400">
                          {n.shortName} · OVR {n.rating} · {n.managerName}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected Country Roster & Play Buttons */}
              <div className="bg-[#0b1528]/95 border border-white/10 rounded-lg p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
                  <div className="flex items-center gap-3">
                    <NationFlag nation={selectedNation} width={46} height={30} />
                    <div>
                      <h3 className="font-display text-2xl font-extrabold text-white">
                        {selectedNation.name}
                      </h3>
                      <div className="text-xs text-slate-400">
                        National Squad · Coach {selectedNation.managerName}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() =>
                        onPlayNationMatch(
                          activeCup.id,
                          selectedNation,
                          opponent,
                          false,
                          activeCup.trophyName
                        )
                      }
                      className="px-4 py-2 flex items-center gap-1.5 font-display text-lg font-extrabold uppercase bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-md cursor-pointer"
                    >
                      <Play size={15} /> Play Match
                    </button>
                    <button
                      onClick={() =>
                        onPlayNationMatch(
                          activeCup.id,
                          selectedNation,
                          opponent,
                          true,
                          activeCup.trophyName
                        )
                      }
                      className="px-3.5 py-2 flex items-center gap-1.5 font-display text-lg font-extrabold uppercase bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-md cursor-pointer"
                    >
                      <Trophy size={15} /> Cup Final
                    </button>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedNation.players.map((pl) => (
                    <div
                      key={pl.id}
                      className="flex items-center justify-between px-3 py-2 bg-black/30 rounded border border-white/5 text-sm"
                    >
                      <div className="truncate">
                        <span className="font-mono-num text-amber-300 mr-2">#{pl.number}</span>
                        <span className="font-medium text-white">{pl.name}</span>
                      </div>
                      <span className="font-mono-num text-xs text-slate-300 ml-2">
                        {pl.position} · <strong className="text-amber-300">{pl.ovr}</strong>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Standings Table */}
            <div className="lg:col-span-2 bg-[#0b1528]/95 border border-white/10 rounded-lg overflow-hidden h-fit">
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                <h3 className="font-display text-2xl font-bold text-white">
                  {activeCup.shortName} Table
                </h3>
                <span className="text-xs text-slate-400">
                  Matchday {save.nationMatchday[activeCup.id] || 1}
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
                  {standings.map((row, idx) => {
                    const n = NATIONAL_TEAMS.find((x) => x.id === row.clubId);
                    if (!n) return null;
                    return (
                      <tr key={row.clubId} className="hover:bg-white/5">
                        <td className="py-2.5 px-3 flex items-center gap-2 font-medium text-white">
                          <span className="font-mono-num text-slate-400 w-3">{idx + 1}</span>
                          <NationFlag nation={n} width={24} height={16} />
                          <span className="truncate">{n.name}</span>
                        </td>
                        <td className="py-2.5 px-2 text-center font-mono-num text-slate-300">{row.played}</td>
                        <td className="py-2.5 px-2 text-center font-mono-num text-slate-300">{row.won}</td>
                        <td className="py-2.5 px-2 text-center font-mono-num text-slate-300">{row.gf - row.ga}</td>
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
      </main>
    </div>
  );
};
