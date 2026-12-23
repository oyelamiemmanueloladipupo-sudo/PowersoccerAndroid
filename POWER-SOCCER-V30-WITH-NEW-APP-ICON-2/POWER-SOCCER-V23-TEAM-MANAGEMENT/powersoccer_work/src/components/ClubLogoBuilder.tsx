import React, { useState } from 'react';
import { ClubLogoConfig, CrestEmblem, CrestPattern } from '../game/types';
import { ClubCrest } from './ClubCrest';
import { X, Check } from 'lucide-react';
import { soundEngine } from '../game/audio';

interface ClubLogoBuilderProps {
  clubName: string;
  logoConfig: ClubLogoConfig;
  onSave: (newName: string, newLogo: ClubLogoConfig) => void;
  onClose: () => void;
}

const SHAPES: { id: CrestPattern; label: string }[] = [
  { id: 'crowned', label: 'Crown' },
  { id: 'shield', label: 'Shield' },
  { id: 'circle', label: 'Circle' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'hexagon', label: 'Hex' },
  { id: 'banner', label: 'Banner' },
  { id: 'star', label: 'Star' },
];

const EMBLEMS: { id: CrestEmblem; label: string }[] = [
  { id: 'code', label: 'Initials' },
  { id: 'star', label: 'Star' },
  { id: 'crown', label: 'Crown' },
  { id: 'ball', label: 'Football' },
  { id: 'bolt', label: 'Bolt' },
  { id: 'stripes', label: 'Bars' },
];

const PALETTE = [
  '#0f172a', '#1e3a8a', '#0284c7', '#10b981', '#16a34a',
  '#b91c1c', '#dc2626', '#ec4899', '#6d28d9', '#f59e0b',
  '#d4a017', '#facc15', '#f8fafc', '#38bdf8', '#991b1b',
];

export const ClubLogoBuilder: React.FC<ClubLogoBuilderProps> = ({
  clubName,
  logoConfig,
  onSave,
  onClose,
}) => {
  const [name, setName] = useState(clubName);
  const [logo, setLogo] = useState<ClubLogoConfig>({ ...logoConfig });

  const shortCode = (name.trim() || 'XI')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 3) || 'PS';

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-2xl bg-[#081224] border border-amber-400/35 rounded-xl overflow-hidden shadow-2xl">
        <div className="px-6 py-4 bg-black/45 border-b border-white/10 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-amber-300">
              Career Identity Studio
            </div>
            <h2 className="font-display text-3xl font-extrabold text-white">
              Edit Club Name &amp; Logo
            </h2>
          </div>
          <button
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="p-2 bg-white/10 hover:bg-white/20 rounded-md text-white cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 grid md:grid-cols-[220px_1fr] gap-6">
          {/* Live Crest Preview */}
          <div className="flex flex-col items-center justify-center bg-[#0c1a33] border border-white/10 rounded-lg p-5">
            <ClubCrest
              club={{
                shortName: shortCode,
                primaryColor: logo.primaryColor,
                secondaryColor: logo.secondaryColor,
                accentColor: logo.accentColor,
                crestPattern: logo.shape,
                logoConfig: logo,
              }}
              size={128}
            />
            <div className="mt-4 font-display text-2xl font-extrabold text-white text-center leading-tight">
              {name.trim() || 'Power XI FC'}
            </div>
            <div className="text-xs text-amber-300/90 mt-1">Code: {shortCode}</div>
          </div>

          {/* Controls */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                Club Name
              </label>
              <input
                value={name}
                maxLength={28}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your club name"
                className="w-full px-3.5 py-2.5 bg-slate-900 border border-white/15 focus:border-amber-400 rounded-md text-white text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                Crest Shape
              </label>
              <div className="flex flex-wrap gap-1.5">
                {SHAPES.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => {
                      soundEngine.playClick();
                      setLogo((prev) => ({ ...prev, shape: s.id }));
                    }}
                    className={`px-3 py-1.5 rounded text-xs font-bold border cursor-pointer transition-colors ${
                      logo.shape === s.id
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-900 text-slate-200 border-white/10 hover:border-amber-400/50'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                Center Emblem
              </label>
              <div className="flex flex-wrap gap-1.5">
                {EMBLEMS.map((em) => (
                  <button
                    key={em.id}
                    onClick={() => {
                      soundEngine.playClick();
                      setLogo((prev) => ({ ...prev, emblem: em.id }));
                    }}
                    className={`px-3 py-1.5 rounded text-xs font-bold border cursor-pointer transition-colors ${
                      logo.emblem === em.id
                        ? 'bg-sky-400 text-slate-950 border-sky-300'
                        : 'bg-slate-900 text-slate-200 border-white/10 hover:border-sky-400/50'
                    }`}
                  >
                    {em.label}
                  </button>
                ))}
              </div>
            </div>

            {(['primaryColor', 'secondaryColor', 'accentColor'] as const).map((key) => (
              <div key={key}>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                  {key === 'primaryColor' ? 'Primary Color' : key === 'secondaryColor' ? 'Secondary Color' : 'Trim & Emblem'}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PALETTE.map((hex) => (
                    <button
                      key={hex}
                      onClick={() => {
                        soundEngine.playClick();
                        setLogo((prev) => ({ ...prev, [key]: hex }));
                      }}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer transition-transform ${
                        String(logo[key] || '').toLowerCase() === hex.toLowerCase()
                          ? 'border-white scale-115 shadow-lg'
                          : 'border-white/20 hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={hex}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="px-6 py-4 bg-black/45 border-t border-white/10 flex items-center justify-end gap-3">
          <button
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md text-sm font-semibold cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              soundEngine.playCoin();
              onSave(name.trim() || 'Power XI FC', logo);
            }}
            className="px-6 py-2.5 flex items-center gap-2 bg-gradient-to-b from-amber-300 to-orange-500 hover:from-amber-200 hover:to-orange-400 text-slate-950 rounded-md font-display text-xl font-extrabold uppercase tracking-wider cursor-pointer"
          >
            <Check size={18} /> Save Club Identity
          </button>
        </div>
      </div>
    </div>
  );
};
