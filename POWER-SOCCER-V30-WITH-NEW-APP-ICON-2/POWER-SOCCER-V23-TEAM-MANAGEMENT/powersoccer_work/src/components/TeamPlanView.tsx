import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Club, FormationId, Player } from '../game/types';
import { ALL_FORMATIONS, ensureFullEleven, getClubFormation } from '../game/data';
import { ClubCrest } from './ClubCrest';
import { PlayerCard, PlayerPortrait } from './PlayerCard';
import { ArrowLeft, ArrowLeftRight, CheckCircle2, Move, RotateCcw, Shield, X } from 'lucide-react';
import { soundEngine } from '../game/audio';

interface TeamPlanViewProps {
  club: Club;
  selectedFormation?: FormationId;
  onChangeFormation?: (formation: FormationId) => void;
  onBack: () => void;
  subtitle?: string;
}

interface TacticalSlot {
  label: string;
  role: Player['position'];
  x: number;
  y: number;
}

// Complete 11-player eFootball-style pitch coordinates (% x, % y from top = attacking goal)
const FORMATION_SLOTS: Record<FormationId, TacticalSlot[]> = {
  '4-3-3 Attack': [
    { label: 'ST', role: 'FWD', x: 50, y: 12 },
    { label: 'LW', role: 'FWD', x: 18, y: 20 },
    { label: 'RW', role: 'FWD', x: 82, y: 20 },
    { label: 'CAM', role: 'MID', x: 50, y: 34 },
    { label: 'LCM', role: 'MID', x: 28, y: 47 },
    { label: 'RCM', role: 'MID', x: 72, y: 47 },
    { label: 'LB', role: 'DEF', x: 14, y: 66 },
    { label: 'LCB', role: 'DEF', x: 37, y: 71 },
    { label: 'RCB', role: 'DEF', x: 63, y: 71 },
    { label: 'RB', role: 'DEF', x: 86, y: 66 },
    { label: 'GK', role: 'GK', x: 50, y: 89 },
  ],
  '4-3-3 Holding': [
    { label: 'ST', role: 'FWD', x: 50, y: 12 },
    { label: 'LW', role: 'FWD', x: 18, y: 21 },
    { label: 'RW', role: 'FWD', x: 82, y: 21 },
    { label: 'LCM', role: 'MID', x: 30, y: 40 },
    { label: 'RCM', role: 'MID', x: 70, y: 40 },
    { label: 'CDM', role: 'MID', x: 50, y: 54 },
    { label: 'LB', role: 'DEF', x: 14, y: 68 },
    { label: 'LCB', role: 'DEF', x: 37, y: 72 },
    { label: 'RCB', role: 'DEF', x: 63, y: 72 },
    { label: 'RB', role: 'DEF', x: 86, y: 68 },
    { label: 'GK', role: 'GK', x: 50, y: 89 },
  ],
  '4-2-3-1': [
    { label: 'ST', role: 'FWD', x: 50, y: 12 },
    { label: 'LAM', role: 'MID', x: 18, y: 31 },
    { label: 'CAM', role: 'MID', x: 50, y: 31 },
    { label: 'RAM', role: 'MID', x: 82, y: 31 },
    { label: 'LDM', role: 'MID', x: 34, y: 50 },
    { label: 'RDM', role: 'MID', x: 66, y: 50 },
    { label: 'LB', role: 'DEF', x: 14, y: 67 },
    { label: 'LCB', role: 'DEF', x: 37, y: 71 },
    { label: 'RCB', role: 'DEF', x: 63, y: 71 },
    { label: 'RB', role: 'DEF', x: 86, y: 67 },
    { label: 'GK', role: 'GK', x: 50, y: 89 },
  ],
  '4-4-2': [
    { label: 'LS', role: 'FWD', x: 36, y: 14 },
    { label: 'RS', role: 'FWD', x: 64, y: 14 },
    { label: 'LM', role: 'MID', x: 14, y: 42 },
    { label: 'LCM', role: 'MID', x: 38, y: 45 },
    { label: 'RCM', role: 'MID', x: 62, y: 45 },
    { label: 'RM', role: 'MID', x: 86, y: 42 },
    { label: 'LB', role: 'DEF', x: 14, y: 67 },
    { label: 'LCB', role: 'DEF', x: 37, y: 71 },
    { label: 'RCB', role: 'DEF', x: 63, y: 71 },
    { label: 'RB', role: 'DEF', x: 86, y: 67 },
    { label: 'GK', role: 'GK', x: 50, y: 89 },
  ],
  '3-5-2': [
    { label: 'LS', role: 'FWD', x: 36, y: 13 },
    { label: 'RS', role: 'FWD', x: 64, y: 13 },
    { label: 'CAM', role: 'MID', x: 50, y: 31 },
    { label: 'LM', role: 'MID', x: 14, y: 44 },
    { label: 'LCM', role: 'MID', x: 34, y: 49 },
    { label: 'RCM', role: 'MID', x: 66, y: 49 },
    { label: 'RM', role: 'MID', x: 86, y: 44 },
    { label: 'LCB', role: 'DEF', x: 24, y: 70 },
    { label: 'CB', role: 'DEF', x: 50, y: 72 },
    { label: 'RCB', role: 'DEF', x: 76, y: 70 },
    { label: 'GK', role: 'GK', x: 50, y: 89 },
  ],
  '3-4-2-1': [
    { label: 'ST', role: 'FWD', x: 50, y: 12 },
    { label: 'LAM', role: 'MID', x: 30, y: 29 },
    { label: 'RAM', role: 'MID', x: 70, y: 29 },
    { label: 'LM', role: 'MID', x: 14, y: 47 },
    { label: 'LCM', role: 'MID', x: 37, y: 50 },
    { label: 'RCM', role: 'MID', x: 63, y: 50 },
    { label: 'RM', role: 'MID', x: 86, y: 47 },
    { label: 'LCB', role: 'DEF', x: 24, y: 70 },
    { label: 'CB', role: 'DEF', x: 50, y: 72 },
    { label: 'RCB', role: 'DEF', x: 76, y: 70 },
    { label: 'GK', role: 'GK', x: 50, y: 89 },
  ],
  '4-1-2-1-2': [
    { label: 'LS', role: 'FWD', x: 36, y: 13 },
    { label: 'RS', role: 'FWD', x: 64, y: 13 },
    { label: 'CAM', role: 'MID', x: 50, y: 31 },
    { label: 'LCM', role: 'MID', x: 26, y: 45 },
    { label: 'RCM', role: 'MID', x: 74, y: 45 },
    { label: 'CDM', role: 'MID', x: 50, y: 56 },
    { label: 'LB', role: 'DEF', x: 14, y: 68 },
    { label: 'LCB', role: 'DEF', x: 37, y: 72 },
    { label: 'RCB', role: 'DEF', x: 63, y: 72 },
    { label: 'RB', role: 'DEF', x: 86, y: 68 },
    { label: 'GK', role: 'GK', x: 50, y: 89 },
  ],
};

function assignPlayersToSlots(players: Player[], slots: TacticalSlot[]): Player[] {
  const pool = [...players].sort((a, b) => b.ovr - a.ovr);
  const used = new Set<string>();
  const result: Player[] = new Array(slots.length);

  slots.forEach((slot, idx) => {
    const match = pool.find((p) => !used.has(p.id) && p.position === slot.role);
    if (match) {
      result[idx] = match;
      used.add(match.id);
    }
  });

  const fallbackOrder: Record<Player['position'], Player['position'][]> = {
    GK: ['GK', 'DEF', 'MID', 'FWD'],
    DEF: ['DEF', 'MID', 'FWD', 'GK'],
    MID: ['MID', 'FWD', 'DEF', 'GK'],
    FWD: ['FWD', 'MID', 'DEF', 'GK'],
  };
  slots.forEach((slot, idx) => {
    if (result[idx]) return;
    for (const role of fallbackOrder[slot.role]) {
      const match = pool.find((p) => !used.has(p.id) && p.position === role);
      if (match) {
        result[idx] = match;
        used.add(match.id);
        break;
      }
    }
  });

  slots.forEach((_slot, idx) => {
    if (!result[idx]) {
      result[idx] = pool.find((p) => !used.has(p.id)) || players[idx % players.length];
    }
  });

  return result;
}

const LINK_PAIRS: [number, number][] = [
  [10, 7],
  [10, 8],
  [6, 7],
  [7, 8],
  [8, 9],
  [7, 4],
  [8, 5],
  [4, 5],
  [4, 3],
  [5, 3],
  [3, 0],
  [3, 1],
  [3, 2],
];

export const TeamPlanView: React.FC<TeamPlanViewProps> = ({
  club,
  selectedFormation,
  onChangeFormation,
  onBack,
  subtitle = 'Complete 11-Player eFootball Tactics · Drag Any Card to Reposition',
}) => {
  const fullSquad = useMemo(() => ensureFullEleven(club), [club]);
  const [formation, setFormation] = useState<FormationId>(
    selectedFormation || getClubFormation(club)
  );
  const slots = FORMATION_SLOTS[formation] || FORMATION_SLOTS['4-3-3 Attack'];

  const [lineup, setLineup] = useState<Player[]>(() => assignPlayersToSlots(fullSquad, slots));
  const [positions, setPositions] = useState<{ x: number; y: number }[]>(() =>
    slots.map((s) => ({ x: s.x, y: s.y }))
  );
  const [swapPickIdx, setSwapPickIdx] = useState<number | null>(null);
  const [inspected, setInspected] = useState<Player | null>(null);

  // Drag & drop state
  const pitchRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    idx: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);

  useEffect(() => {
    const nextSlots = FORMATION_SLOTS[formation] || FORMATION_SLOTS['4-3-3 Attack'];
    setLineup(assignPlayersToSlots(fullSquad, nextSlots));
    setPositions(nextSlots.map((s) => ({ x: s.x, y: s.y })));
    setSwapPickIdx(null);
  }, [formation, club.id, fullSquad]);

  const bench = useMemo(
    () => fullSquad.filter((p) => !lineup.some((st) => st.id === p.id)),
    [fullSquad, lineup]
  );

  const exactMatches = lineup.filter((p, i) => p.position === slots[i]?.role).length;
  const teamChem = Math.round(78 + (exactMatches / Math.max(1, slots.length)) * 22);

  const handleFormation = (f: FormationId) => {
    soundEngine.playClick();
    setFormation(f);
    onChangeFormation?.(f);
  };

  const resetPositions = () => {
    soundEngine.playClick();
    setPositions(slots.map((s) => ({ x: s.x, y: s.y })));
    setSwapPickIdx(null);
  };

  const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>, idx: number) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      idx,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
    setDraggingIdx(idx);
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>, idx: number) => {
    const st = dragStateRef.current;
    if (!st || st.idx !== idx || !pitchRef.current) return;
    if (Math.hypot(e.clientX - st.startX, e.clientY - st.startY) > 6) {
      st.moved = true;
    }
    if (!st.moved) return;
    const rect = pitchRef.current.getBoundingClientRect();
    const nx = Math.max(7, Math.min(93, ((e.clientX - rect.left) / rect.width) * 100));
    const ny = Math.max(8, Math.min(93, ((e.clientY - rect.top) / rect.height) * 100));
    setPositions((prev) => {
      const next = [...prev];
      next[idx] = { x: nx, y: ny };
      return next;
    });
  };

  const handleCardPointerUp = (e: React.PointerEvent<HTMLDivElement>, idx: number) => {
    const st = dragStateRef.current;
    dragStateRef.current = null;
    setDraggingIdx(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!st || st.idx !== idx) return;

    if (st.moved) {
      // Check if dropped close to another player card to swap cleanly!
      const dropPos = positions[idx];
      let swapTarget = -1;
      let bestDist = 8.5;
      positions.forEach((other, oi) => {
        if (oi === idx) return;
        const d = Math.hypot(other.x - dropPos.x, other.y - dropPos.y);
        if (d < bestDist) {
          bestDist = d;
          swapTarget = oi;
        }
      });
      if (swapTarget !== -1) {
        soundEngine.playCoin();
        setLineup((prev) => {
          const next = [...prev];
          const tmp = next[idx];
          next[idx] = next[swapTarget];
          next[swapTarget] = tmp;
          return next;
        });
        // Snap neatly back to clean slots after swap
        setPositions(slots.map((s) => ({ x: s.x, y: s.y })));
      } else {
        soundEngine.playClick();
      }
      return;
    }

    // Pure tap -> swap or inspect!
    soundEngine.playClick();
    if (swapPickIdx === null) {
      setSwapPickIdx(idx);
      setInspected(lineup[idx]);
    } else if (swapPickIdx === idx) {
      setSwapPickIdx(null);
    } else {
      setLineup((prev) => {
        const next = [...prev];
        const temp = next[swapPickIdx];
        next[swapPickIdx] = next[idx];
        next[idx] = temp;
        return next;
      });
      setSwapPickIdx(null);
    }
  };

  const handleSwapBench = (benchPlayer: Player) => {
    if (swapPickIdx === null) {
      soundEngine.playClick();
      setInspected(benchPlayer);
      return;
    }
    soundEngine.playCoin();
    setLineup((prev) => {
      const next = [...prev];
      next[swapPickIdx] = benchPlayer;
      return next;
    });
    setSwapPickIdx(null);
  };

  return (
    <div className="relative min-h-full w-full flex flex-col bg-[#050d1b] text-white overflow-y-auto">
      {/* Header */}
      <div className="px-4 sm:px-6 py-3 bg-[#030812]/95 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              soundEngine.playClick();
              onBack();
            }}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 rounded-md text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            <ArrowLeft size={14} /> Back
          </button>
          <ClubCrest club={club} size={40} />
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold leading-none">
              {club.name}
            </h1>
            <div className="text-[11px] text-amber-300/90 mt-0.5">{subtitle}</div>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Starting XI</div>
            <div className="font-mono-num text-xl font-extrabold text-sky-300 leading-none">
              {lineup.length}/11
            </div>
          </div>
          <div className="h-8 w-px bg-white/10" />
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Chemistry</div>
            <div className="font-mono-num text-xl font-extrabold text-emerald-400 leading-none flex items-center justify-end gap-1">
              <CheckCircle2 size={14} /> {teamChem}
            </div>
          </div>
          <div className="h-8 w-px bg-white/10" />
          <div className="text-right">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">OVR</div>
            <div className="font-mono-num text-2xl font-extrabold text-amber-300 leading-none">
              {club.rating}
            </div>
          </div>
        </div>
      </div>

      {/* Formation Selector + Reset Strip */}
      <div className="px-4 sm:px-6 py-2.5 bg-[#081327] border-b border-white/10 flex items-center gap-2 overflow-x-auto">
        <span className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300 shrink-0 mr-1">
          <Shield size={13} /> Formation:
        </span>
        {ALL_FORMATIONS.map((f) => (
          <button
            key={f}
            onClick={() => handleFormation(f)}
            className={`px-3 py-1.5 rounded font-mono-num text-xs font-bold whitespace-nowrap cursor-pointer border transition-colors ${
              formation === f
                ? 'bg-emerald-400 text-slate-950 border-emerald-200 shadow'
                : 'bg-slate-900 text-slate-200 border-white/10 hover:border-emerald-400/50'
            }`}
          >
            {f}
          </button>
        ))}
        <button
          onClick={resetPositions}
          className="ml-auto flex items-center gap-1 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-white/10 text-[11px] font-bold text-slate-200 shrink-0 cursor-pointer"
        >
          <RotateCcw size={12} /> Reset Board
        </button>
      </div>

      {/* Interactive Full-11 Draggable Tactical Pitch */}
      <div className="flex-1 p-3 sm:p-6 max-w-5xl w-full mx-auto flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 px-1">
          <span className="flex items-center gap-1.5">
            {swapPickIdx !== null ? (
              <span className="text-amber-300 font-bold flex items-center gap-1.5">
                <ArrowLeftRight size={13} /> Tap another player or bench card to swap{' '}
                {lineup[swapPickIdx]?.shortName}
              </span>
            ) : (
              <>
                <Move size={13} className="text-emerald-400" />
                Drag any player card freely on the pitch to move positions, or drop onto another to swap
              </>
            )}
          </span>
          <span className="text-emerald-300 font-mono-num font-bold">{formation} · 11 Players</span>
        </div>

        <div
          ref={pitchRef}
          className="relative w-full h-[640px] sm:h-[760px] rounded-xl overflow-hidden border-2 border-emerald-200/40 shadow-[0_24px_60px_rgba(0,0,0,0.65)] touch-none select-none"
          style={{
            background:
              'radial-gradient(ellipse at 50% 45%, rgba(34,197,94,0.26), transparent 65%), repeating-linear-gradient(180deg, #166a38 0px, #166a38 48px, #1b7d43 48px, #1b7d43 96px)',
          }}
        >
          {/* Regulation Pitch Markings */}
          <div className="pointer-events-none absolute inset-3 border-2 border-white/55 rounded-sm">
            <div className="absolute top-1/2 inset-x-0 border-t-2 border-white/55" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-28 h-28 rounded-full border-2 border-white/55" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-white/85" />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-56 h-24 border-b-2 border-x-2 border-white/55" />
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-28 h-10 border-b-2 border-x-2 border-white/55" />
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-56 h-24 border-t-2 border-x-2 border-white/55" />
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-28 h-10 border-t-2 border-x-2 border-white/55" />
          </div>

          {/* Live Dynamic Passing Link Lines */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 w-full h-full z-0"
          >
            {LINK_PAIRS.map(([a, b]) => {
              const pa = positions[a];
              const pb = positions[b];
              if (!pa || !pb) return null;
              return (
                <line
                  key={`${a}-${b}`}
                  x1={pa.x}
                  y1={pa.y}
                  x2={pb.x}
                  y2={pb.y}
                  stroke="rgba(110, 231, 183, 0.34)"
                  strokeWidth="0.45"
                  strokeDasharray="1.5 1.2"
                />
              );
            })}
          </svg>

          {/* All 11 Draggable Player Cards */}
          {lineup.map((p, idx) => {
            const slot = slots[idx];
            const pos = positions[idx] || slot;
            if (!slot || !p || !pos) return null;
            const fit = p.position === slot.role;
            const isPicked = swapPickIdx === idx;
            const isDragging = draggingIdx === idx;
            return (
              <div
                key={`${p.id}_${idx}`}
                onPointerDown={(e) => handleCardPointerDown(e, idx)}
                onPointerMove={(e) => handleCardPointerMove(e, idx)}
                onPointerUp={(e) => handleCardPointerUp(e, idx)}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-grab active:cursor-grabbing ${
                  isDragging ? 'z-30 scale-110' : isPicked ? 'z-20 scale-105' : 'z-10'
                }`}
                style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
              >
                <div
                  className={`relative w-[68px] sm:w-[82px] rounded-lg overflow-hidden border-2 shadow-xl transition-colors ${
                    isDragging
                      ? 'border-amber-300 shadow-amber-400/40'
                      : isPicked
                        ? 'border-yellow-300 ring-2 ring-yellow-300/60'
                        : fit
                          ? 'border-emerald-300/80'
                          : 'border-amber-400/75'
                  }`}
                  style={{
                    background: 'linear-gradient(160deg, #0d2240 0%, #061124 100%)',
                  }}
                >
                  <div className="relative flex items-center justify-center pt-1 px-1">
                    <span
                      className={`absolute top-1 left-1 px-1 py-0.2 rounded font-mono-num text-[8px] font-black z-10 ${
                        fit ? 'bg-emerald-400 text-slate-950' : 'bg-amber-400 text-slate-950'
                      }`}
                    >
                      {slot.label}
                    </span>
                    <span className="absolute top-1 right-1 px-1 rounded bg-black/80 font-mono-num text-[9px] font-black text-amber-300 z-10">
                      {p.ovr}
                    </span>
                    <PlayerPortrait
                      player={p}
                      jerseyPrimary={club.primaryColor}
                      jerseySecondary={club.secondaryColor}
                      jerseyAccent={club.accentColor}
                      size={58}
                      className="rounded-md pointer-events-none"
                    />
                  </div>
                  <div className="px-1 py-0.5 bg-black/75 text-center border-t border-white/10">
                    <div className="font-display text-[10px] sm:text-[11px] font-extrabold text-white truncate leading-tight">
                      {p.shortName}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bench / Reserves */}
        {bench.length > 0 && (
          <div className="bg-[#091529] border border-white/10 rounded-xl p-4">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-300 mb-3 flex items-center justify-between">
              <span>Substitutes &amp; Reserves ({bench.length})</span>
              {swapPickIdx !== null && (
                <span className="text-amber-300 text-[11px]">Tap a substitute to bring them on!</span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {bench.map((p) => (
                <PlayerCard
                  key={p.id}
                  player={p}
                  jerseyPrimary={club.primaryColor}
                  jerseySecondary={club.secondaryColor}
                  jerseyAccent={club.accentColor}
                  selected={inspected?.id === p.id}
                  onClick={() => handleSwapBench(p)}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Player Stat Inspector Modal */}
      {inspected && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setInspected(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#081224] border border-amber-400/50 rounded-xl overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-4 bg-gradient-to-r from-[#0e203d] to-[#081224] border-b border-white/10 flex items-center gap-4">
              <PlayerPortrait
                player={inspected}
                jerseyPrimary={club.primaryColor}
                jerseySecondary={club.secondaryColor}
                jerseyAccent={club.accentColor}
                size={84}
                className="border border-white/20 shadow-lg"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-3xl font-black text-amber-300 leading-none">
                    {inspected.ovr}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[11px] font-extrabold">
                    {inspected.position}
                  </span>
                </div>
                <div className="font-display text-2xl font-extrabold text-white truncate mt-0.5">
                  {inspected.name}
                </div>
                <div className="text-xs text-slate-300">
                  {inspected.clubOrigin} · {inspected.nationality}
                </div>
              </div>
              <button
                onClick={() => setInspected(null)}
                className="p-2 bg-white/10 hover:bg-white/20 rounded-md cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 grid grid-cols-3 gap-2.5 text-center">
              {[
                ['PAC', inspected.pace],
                ['SHO', inspected.shooting],
                ['PAS', inspected.passing],
                ['DRI', inspected.dribbling],
                ['DEF', inspected.defending],
                ['PHY', inspected.physical],
              ].map(([label, val]) => (
                <div key={String(label)} className="bg-slate-900/90 border border-white/10 rounded p-2">
                  <div className="text-[10px] text-slate-400 font-semibold">{label}</div>
                  <div className="font-mono-num text-xl font-bold text-white">{val}</div>
                </div>
              ))}
            </div>
            <div className="px-5 pb-5 flex items-center justify-between text-xs text-slate-300">
              <span>Fitness: <strong className="text-emerald-400">{inspected.fitness}%</strong></span>
              <span>Shirt #{inspected.number}</span>
              <span>
                {inspected.injuryMatches > 0
                  ? `Injured (${inspected.injuryMatches}m)`
                  : inspected.suspendedMatches > 0
                    ? 'Suspended'
                    : 'Ready to Play'}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
