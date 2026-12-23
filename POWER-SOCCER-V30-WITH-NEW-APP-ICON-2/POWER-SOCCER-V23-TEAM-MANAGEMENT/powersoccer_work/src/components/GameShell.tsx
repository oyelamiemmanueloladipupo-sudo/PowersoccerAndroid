import React from 'react';
import { ArrowLeft, Coins } from 'lucide-react';
import { ScreenId } from '../game/types';

interface GameShellProps {
  activeScreen: ScreenId;
  title: string;
  subtitle?: string;
  coins: number;
  backdropSrc?: string;
  onBack: () => void;
  onNavigate?: (screen: ScreenId) => void;
  children: React.ReactNode;
}

export const GameShell: React.FC<GameShellProps> = ({
  title, subtitle, coins, backdropSrc, onBack, children,
}) => (
  <main className="relative h-full w-full overflow-hidden bg-[#050b15] text-white">
    {backdropSrc && <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-[0.16]" style={{ backgroundImage: `linear-gradient(180deg,rgba(5,11,21,.28),#050b15 78%),url(${JSON.stringify(backdropSrc).slice(1,-1)})` }} />}
    <header className="relative z-10 flex min-h-[76px] items-center gap-3 border-b border-white/10 bg-[#071326]/90 px-4 py-3 backdrop-blur-xl sm:px-6">
      <button type="button" onClick={onBack} aria-label="Go back" className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.06] text-slate-200 transition hover:bg-white/10"><ArrowLeft size={19} /></button>
      <div className="min-w-0 flex-1"><h1 className="truncate font-display text-2xl font-extrabold uppercase tracking-wide sm:text-3xl">{title}</h1>{subtitle && <p className="truncate text-xs text-slate-400 sm:text-sm">{subtitle}</p>}</div>
      <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-amber-300/20 bg-amber-400/10 px-3 py-2 text-sm font-bold text-amber-300"><Coins size={15} />{Math.max(0, Math.floor(coins)).toLocaleString()}</div>
    </header>
    <section className="ps-scroll relative z-10 h-[calc(100%-76px)] overflow-y-auto px-3 py-4 sm:px-6 sm:py-6"><div className="mx-auto w-full max-w-7xl">{children}</div></section>
  </main>
);
