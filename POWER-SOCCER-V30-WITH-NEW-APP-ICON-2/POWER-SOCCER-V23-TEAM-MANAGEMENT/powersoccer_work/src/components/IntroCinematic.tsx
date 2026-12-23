import React, { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { soundEngine } from '../game/audio';

const EMMANUEL_TECH_SPLASH =
  '/assets/aistudio/emmanuel-tech-splash.svg';
const POWER_SOCCER_HOME =
  '/assets/aistudio/power-soccer-home.svg';

const SPLASH_DURATION_MS = 2600;
const SPLASH_FADE_MS = 380;

interface IntroCinematicProps {
  onComplete: () => void;
}

export const IntroCinematic: React.FC<IntroCinematicProps> = ({ onComplete }) => {
  const [phase, setPhase] = useState<'splash' | 'home'>('splash');
  const [fadingOut, setFadingOut] = useState(false);
  const [splashImgError, setSplashImgError] = useState(false);
  const [homeImgError, setHomeImgError] = useState(false);

  // Preload the home artwork immediately during the black splash screen
  useEffect(() => {
    const img = new Image();
    img.src = POWER_SOCCER_HOME;
  }, []);

  // Automatically advance from the Emmanuel Tech splash screen to the Home Page
  useEffect(() => {
    if (phase !== 'splash') return;
    setFadingOut(false);
    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, SPLASH_DURATION_MS - SPLASH_FADE_MS);
    const nextTimer = window.setTimeout(() => {
      setPhase('home');
      setFadingOut(false);
    }, SPLASH_DURATION_MS);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(nextTimer);
    };
  }, [phase]);

  // Allow keyboard users to advance splash or press Play on the home screen
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        soundEngine.playClick();
        if (phase === 'splash') {
          setPhase('home');
          setFadingOut(false);
        } else {
          onComplete();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, onComplete]);

  const handlePlay = () => {
    soundEngine.playFireWhoosh();
    onComplete();
  };

  if (phase === 'splash') {
    return (
      <div
        role="button"
        tabIndex={0}
        aria-label="Continue to Power Soccer home screen"
        onClick={() => {
          soundEngine.playClick();
          setPhase('home');
          setFadingOut(false);
        }}
        className={`relative w-full h-full bg-black flex flex-col items-center justify-center overflow-hidden select-none cursor-pointer transition-opacity duration-300 ${
          fadingOut ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {splashImgError ? (
          <div className="flex flex-col items-center justify-center text-center px-6 animate-ps-splash pointer-events-none">
            <div className="text-xs font-bold uppercase tracking-[0.28em] text-amber-300/90">
              Developed by
            </div>
            <div className="mt-2 font-display text-5xl sm:text-6xl font-black uppercase tracking-wider bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-500 bg-clip-text text-transparent">
              Emmanuel Tech
            </div>
          </div>
        ) : (
          <img
            src={EMMANUEL_TECH_SPLASH}
            alt="Developed by Emmanuel Tech"
            onError={() => setSplashImgError(true)}
            className="w-[min(78vw,520px)] max-h-[76vh] aspect-square object-contain animate-ps-splash pointer-events-none"
          />
        )}

        {/* Subtle gold loading bar at bottom */}
        <div className="absolute bottom-9 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2.5 pointer-events-none">
          <div className="w-44 h-[3px] rounded-full bg-white/15 overflow-hidden">
            <div className="h-full w-full bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 animate-ps-progress" />
          </div>
          <span className="text-[11px] font-medium tracking-[0.22em] uppercase text-amber-200/70">
            Tap to continue
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-[#02050d] flex flex-col items-center justify-center overflow-hidden select-none animate-ps-fade">
      {/* Subtle darkened cover backdrop so ultra-tall or ultra-wide viewports stay seamless */}
      <img
        src={POWER_SOCCER_HOME}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-25 scale-105"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-black/30 to-black/75"
      />

      {/* Exact 1672x941 home artwork frame so the Play hotspot aligns precisely on every screen */}
      <div
        className="relative z-10 shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden"
        style={{
          aspectRatio: '1672 / 941',
          width: 'min(100vw, calc(100vh * 1672 / 941))',
          maxWidth: '100vw',
          maxHeight: '100vh',
        }}
      >
        {homeImgError ? (
          <div className="w-full h-full bg-gradient-to-b from-[#0b1630] via-[#071022] to-[#040914] flex flex-col items-center justify-center text-center px-6">
            <div className="text-xs font-bold uppercase tracking-[0.26em] text-amber-300">
              Emmanuel Tech Presents
            </div>
            <h1 className="mt-2 font-display text-6xl sm:text-7xl font-black uppercase tracking-wider bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-500 bg-clip-text text-transparent">
              Power Soccer
            </h1>
            <button
              type="button"
              onClick={handlePlay}
              className="mt-7 inline-flex items-center gap-2.5 px-12 py-4 rounded-xl bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-slate-950 font-display text-3xl font-extrabold uppercase tracking-widest cursor-pointer"
            >
              <Play size={26} fill="currentColor" />
              <span>Play</span>
            </button>
          </div>
        ) : (
          <img
            src={POWER_SOCCER_HOME}
            alt="Emmanuel Tech presents Power Soccer — Welcome, Manager!"
            onError={() => setHomeImgError(true)}
            className="w-full h-full object-cover block pointer-events-none select-none"
          />
        )}

        {/* Interactive hotspot mapped directly onto the artwork's golden PLAY button */}
        <button
          type="button"
          onClick={handlePlay}
          aria-label="Play Power Soccer"
          style={{
            left: '34.2%',
            top: '65.2%',
            width: '31.6%',
            height: '13.4%',
          }}
          className="absolute rounded-2xl border-2 border-amber-200/75 bg-amber-300/0 hover:bg-amber-200/15 active:scale-95 transition-transform duration-150 cursor-pointer animate-ps-play-pulse focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-300"
        />

        {/* Clicking the ET emblem in the corner replays the Emmanuel Tech splash */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setPhase('splash');
          }}
          aria-label="Replay Emmanuel Tech intro"
          title="Replay Intro"
          style={{
            left: '0.8%',
            top: '1%',
            width: '8.5%',
            height: '15.5%',
          }}
          className="absolute rounded-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        />
      </div>

      {/* Extra easy-tap button below the artwork on narrow portrait phones */}
      <div className="relative z-10 mt-6 sm:hidden">
        <button
          type="button"
          onClick={handlePlay}
          className="inline-flex items-center gap-2.5 px-10 py-3.5 rounded-xl bg-gradient-to-b from-yellow-300 via-amber-400 to-orange-500 text-slate-950 font-display text-2xl font-extrabold uppercase tracking-widest shadow-[0_10px_30px_rgba(245,158,11,0.55)] border border-yellow-100/70 active:scale-95 transition-transform cursor-pointer"
        >
          <Play size={22} fill="currentColor" />
          <span>Play</span>
        </button>
      </div>
    </div>
  );
};
