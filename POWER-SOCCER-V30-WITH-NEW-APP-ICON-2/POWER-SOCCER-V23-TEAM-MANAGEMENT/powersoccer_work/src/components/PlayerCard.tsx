import React from 'react';
import { Player } from '../game/types';
import { getPlayerPortraitUrl } from '../game/playerPortraits';
import { Coins, AlertTriangle } from 'lucide-react';

interface AvatarProfile {
  hair: 'buzz' | 'fade' | 'quiff' | 'slick' | 'bun' | 'curly' | 'dreads' | 'bald';
  beard: 'none' | 'stubble' | 'full' | 'goatee';
  mask?: boolean;
  hairHex?: string;
}

function getAvatarProfile(player: Player): AvatarProfile {
  const k = player.name.toLowerCase();
  if (k.includes('mbapp')) return { hair: 'buzz', beard: 'stubble' };
  if (k.includes('neymar')) return { hair: 'quiff', beard: 'goatee' };
  if (k.includes('messi')) return { hair: 'slick', beard: 'full' };
  if (k.includes('ronaldo')) return { hair: 'quiff', beard: 'none' };
  if (k.includes('haaland')) return { hair: 'bun', beard: 'none', hairHex: '#e6c86e' };
  if (k.includes('bellingham')) return { hair: 'fade', beard: 'stubble' };
  if (k.includes('vin') || k.includes('leão') || k.includes('leao')) return { hair: 'dreads', beard: 'none' };
  if (k.includes('yamal')) return { hair: 'curly', beard: 'none' };
  if (k.includes('salah')) return { hair: 'curly', beard: 'full' };
  if (k.includes('osimhen')) return { hair: 'buzz', beard: 'none', mask: true };
  if (k.includes('van dijk')) return { hair: 'bun', beard: 'goatee' };
  if (k.includes('rüdiger') || k.includes('rudiger') || k.includes('koulibaly')) return { hair: 'bald', beard: 'stubble' };
  if (k.includes('alisson')) return { hair: 'slick', beard: 'full' };

  let h = 0;
  for (let i = 0; i < player.name.length; i++) h = (h * 31 + player.name.charCodeAt(i)) | 0;
  const hairs: AvatarProfile['hair'][] = ['fade', 'buzz', 'quiff', 'slick', 'curly', 'dreads'];
  const beards: AvatarProfile['beard'][] = ['none', 'none', 'stubble', 'full', 'goatee'];
  return {
    hair: hairs[Math.abs(h) % hairs.length],
    beard: beards[Math.abs(h >> 4) % beards.length],
  };
}

export const PlayerPortrait: React.FC<{
  player: Player;
  jerseyPrimary?: string;
  jerseySecondary?: string;
  jerseyAccent?: string;
  size?: number;
  className?: string;
}> = ({
  player,
  jerseyPrimary = '#1e3a8a',
  jerseySecondary = '#0f172a',
  jerseyAccent = '#fbbf24',
  size = 64,
  className = '',
}) => {
  const realUrl = getPlayerPortraitUrl(player.name);
  if (realUrl) {
    return (
      <img
        src={realUrl}
        alt={player.name}
        width={size}
        height={size}
        className={`shrink-0 rounded-md object-cover object-top select-none ${className}`}
        style={{ width: size, height: size }}
      />
    );
  }

  const prof = getAvatarProfile(player);
  const skin = player.skinTone || '#d89d72';
  const hair = prof.hairHex || player.hairColor || '#171717';
  const isGk = player.position === 'GK';
  const kitMain = isGk ? '#10b981' : jerseyPrimary;
  const kitSub = isGk ? '#064e3b' : jerseySecondary;
  const kitAcc = isGk ? '#fef08a' : jerseyAccent;
  const gradId = `pg_${player.id.replace(/[^a-zA-Z0-9]/g, '')}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 select-none ${className}`}
      aria-label={player.name}
    >
      <defs>
        <radialGradient id={`${gradId}_bg`} cx="50%" cy="32%" r="65%">
          <stop offset="0%" stopColor={kitAcc} stopOpacity="0.28" />
          <stop offset="100%" stopColor="#050b16" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${gradId}_skin`} x1="25%" y1="15%" x2="80%" y2="85%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.16" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.26" />
        </linearGradient>
      </defs>

      <rect width="80" height="80" fill={`url(#${gradId}_bg)`} />

      {/* Jersey shoulders */}
      <path d="M6 80C9 61 23 55 40 55C57 55 71 61 74 80H6Z" fill={kitMain} />
      <path d="M22 60L28 80H16L22 60Z" fill={kitSub} opacity="0.55" />
      <path d="M58 60L52 80H64L58 60Z" fill={kitSub} opacity="0.55" />
      <path d="M6 80C9 61 23 55 40 55C57 55 71 61 74 80H6Z" fill={`url(#${gradId}_skin)`} opacity="0.55" />
      {/* V-neck collar */}
      <path d="M30 55L40 66L50 55" stroke={kitAcc} strokeWidth="3.2" strokeLinejoin="round" />

      {/* Neck with chin cast shadow */}
      <rect x="33" y="45" width="14" height="14" rx="5" fill={skin} />
      <path d="M33 48C33 53 47 53 47 48V45H33V48Z" fill="#000" opacity="0.22" />

      {/* Hair back for bun/dreads */}
      {prof.hair === 'dreads' && (
        <path d="M20 30C18 46 21 53 26 54H54C59 53 62 46 60 30H20Z" fill={hair} />
      )}
      {prof.hair === 'bun' && <circle cx="40" cy="13.5" r="6.5" fill={hair} />}

      {/* Ears */}
      <ellipse cx="22.5" cy="34" rx="3" ry="4.6" fill={skin} />
      <ellipse cx="57.5" cy="34" rx="3" ry="4.6" fill={skin} />

      {/* Head contour with studio light & shadow */}
      <path
        d="M23 30C23 17.5 30 12.5 40 12.5C50 12.5 57 17.5 57 30C57 42.5 50 51.5 40 51.5C30 51.5 23 42.5 23 30Z"
        fill={skin}
      />
      <path
        d="M23 30C23 17.5 30 12.5 40 12.5C50 12.5 57 17.5 57 30C57 42.5 50 51.5 40 51.5C30 51.5 23 42.5 23 30Z"
        fill={`url(#${gradId}_skin)`}
      />

      {/* Beard / Stubble / Goatee */}
      {prof.beard === 'full' && (
        <path
          d="M24 34C24 44.5 31 51.5 40 51.5C49 51.5 56 44.5 56 34C53 40.5 47 43.5 40 43.5C33 43.5 27 40.5 24 34Z"
          fill={hair}
          opacity="0.82"
        />
      )}
      {prof.beard === 'stubble' && (
        <path
          d="M24.5 36C25 44.5 31.5 50.8 40 50.8C48.5 50.8 55 44.5 55.5 36C52.5 41.2 47 43.8 40 43.8C33 43.8 27.5 41.2 24.5 36Z"
          fill={hair}
          opacity="0.26"
        />
      )}
      {prof.beard === 'goatee' && (
        <ellipse cx="40" cy="46.8" rx="5.5" ry="3.8" fill={hair} opacity="0.82" />
      )}

      {/* Brows */}
      <path d="M29 29Q33.5 26.8 37 29.2" stroke={hair} strokeWidth="2.1" strokeLinecap="round" />
      <path d="M43 29.2Q46.5 26.8 51 29" stroke={hair} strokeWidth="2.1" strokeLinecap="round" />

      {/* Eyes with glint */}
      <ellipse cx="33" cy="32.8" rx="3.4" ry="1.9" fill="#f8fafc" />
      <circle cx="33" cy="32.8" r="1.5" fill="#1e293b" />
      <circle cx="32.4" cy="32.2" r="0.6" fill="#ffffff" />
      <ellipse cx="47" cy="32.8" rx="3.4" ry="1.9" fill="#f8fafc" />
      <circle cx="47" cy="32.8" r="1.5" fill="#1e293b" />
      <circle cx="46.4" cy="32.2" r="0.6" fill="#ffffff" />

      {/* Nose & subtle lips */}
      <path d="M40 31.5V38.2L38.2 39.2" stroke="#000" strokeOpacity="0.24" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M35.5 42.8Q40 44.6 44.5 42.8" stroke="#7c3e32" strokeWidth="1.8" strokeLinecap="round" />

      {/* Protective mask */}
      {prof.mask && (
        <path
          d="M24 31.5Q40 27 56 31.5V38Q40 35.5 24 38V31.5Z"
          fill="#0b0f17"
          stroke="#475569"
          strokeWidth="0.9"
        />
      )}

      {/* Hairstyles */}
      {prof.hair === 'buzz' && (
        <path d="M23.5 26C24 15.5 31 12 40 12C49 12 56 15.5 56.5 26C52 19 46 18 40 18C34 18 28 19 23.5 26Z" fill={hair} />
      )}
      {prof.hair === 'fade' && (
        <path d="M23 26C23 13.5 30 9.5 40 9.5C50 9.5 57 13.5 57 26C52 19 46 17.5 40 17.5C34 17.5 28 19 23 26Z" fill={hair} />
      )}
      {prof.hair === 'quiff' && (
        <path d="M23 27C22 14 30 7.5 42 8.5C52 9.5 57 15 57 27C52 19.5 45 17.5 39 18C32 18.5 27 20 23 27Z" fill={hair} />
      )}
      {prof.hair === 'slick' && (
        <path d="M22.5 27C22.5 14 30 10.5 40 10.5C50 10.5 57.5 14 57.5 27C52 20 45 18.5 37 18.5C30 18.5 26 20.5 22.5 27Z" fill={hair} />
      )}
      {prof.hair === 'bun' && (
        <path d="M23 27C23 16 31 12 40 12C49 12 57 16 57 27C52 20 46 18.5 40 18.5C34 18.5 28 20 23 27Z" fill={hair} />
      )}
      {prof.hair === 'curly' && (
        <g fill={hair}>
          <circle cx="28" cy="18" r="6" />
          <circle cx="35" cy="14" r="6.5" />
          <circle cx="44" cy="14" r="6.5" />
          <circle cx="51" cy="18" r="6" />
          <circle cx="24" cy="24" r="4.5" />
          <circle cx="56" cy="24" r="4.5" />
        </g>
      )}
      {prof.hair === 'dreads' && (
        <path d="M22 27C22 15 30 10.5 40 10.5C50 10.5 58 15 58 27C53 20 46 18 40 18C34 18 27 20 22 27Z" fill={hair} />
      )}
    </svg>
  );
};

interface PlayerCardProps {
  player: Player;
  jerseyPrimary?: string;
  jerseySecondary?: string;
  jerseyAccent?: string;
  compact?: boolean;
  selected?: boolean;
  positionOverride?: string;
  chemistryOk?: boolean;
  price?: number;
  owned?: boolean;
  actionLabel?: string;
  actionDisabled?: boolean;
  onAction?: () => void;
  onClick?: () => void;
}

export const PlayerCard: React.FC<PlayerCardProps> = ({
  player,
  jerseyPrimary = '#1e3a8a',
  jerseySecondary = '#0f172a',
  jerseyAccent = '#fbbf24',
  compact = false,
  selected = false,
  positionOverride,
  chemistryOk = true,
  price,
  owned = false,
  actionLabel,
  actionDisabled = false,
  onAction,
  onClick,
}) => {
  const realUrl = getPlayerPortraitUrl(player.name);
  const isLegend = player.ovr >= 90 || player.isSpecial;
  const isElite = player.ovr >= 85 && !isLegend;
  const isSilver = player.ovr >= 80 && !isLegend && !isElite;

  const frameClass = isLegend
    ? 'from-amber-300 via-yellow-500 to-orange-600'
    : isElite
      ? 'from-emerald-400 via-teal-500 to-indigo-800'
      : isSilver
        ? 'from-sky-300 via-blue-500 to-slate-800'
        : 'from-slate-300 via-slate-500 to-slate-800';

  const bgAccent = isLegend
    ? 'from-[#332207] via-[#0e1526] to-[#050a14]'
    : isElite
      ? 'from-[#072924] via-[#0a1628] to-[#050a14]'
      : isSilver
        ? 'from-[#0a233d] via-[#0a1526] to-[#050a14]'
        : 'from-[#161e2e] via-[#0a1220] to-[#050a14]';

  const displayPos = positionOverride || player.position;
  const posColor =
    player.position === 'FWD'
      ? 'bg-rose-600 text-white'
      : player.position === 'MID'
        ? 'bg-emerald-500 text-slate-950'
        : player.position === 'DEF'
          ? 'bg-sky-500 text-slate-950'
          : 'bg-amber-400 text-slate-950';

  return (
    <div
      onClick={onClick}
      className={`relative rounded-xl p-[2px] bg-gradient-to-b ${frameClass} shadow-[0_8px_24px_rgba(0,0,0,0.6)] transition-transform ${
        onClick ? 'cursor-pointer hover:-translate-y-0.5' : ''
      } ${selected ? 'ring-2 ring-amber-200 scale-[1.05]' : ''} ${compact ? 'w-[86px] sm:w-[98px]' : 'w-full'}`}
    >
      <div
        className={`relative rounded-[10px] bg-gradient-to-b ${bgAccent} overflow-hidden flex flex-col`}
      >
        {/* Hero Portrait Zone */}
        <div
          className={`relative w-full overflow-hidden ${compact ? 'h-[78px] sm:h-[88px]' : 'h-[146px]'}`}
        >
          {realUrl ? (
            <>
              <img
                src={realUrl}
                alt={player.name}
                className="absolute inset-0 w-full h-full object-cover object-top"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#050b16] via-[#050b16]/15 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#050b16]/55 via-transparent to-transparent" />
            </>
          ) : (
            <div className="absolute inset-0 flex items-end justify-center bg-gradient-to-t from-[#050b16] via-transparent to-transparent">
              <PlayerPortrait
                player={player}
                jerseyPrimary={jerseyPrimary}
                jerseySecondary={jerseySecondary}
                jerseyAccent={jerseyAccent}
                size={compact ? 74 : 132}
              />
            </div>
          )}

          {/* Top-Left eFootball Rating & Position Badge */}
          <div className={`absolute top-1.5 left-1.5 z-10 flex flex-col items-start leading-none ${compact ? '' : 'top-2 left-2'}`}>
            <span
              className={`font-mono-num font-black tracking-tight text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] ${
                compact ? 'text-base' : 'text-2xl'
              }`}
            >
              {player.ovr}
            </span>
            <span
              className={`mt-0.5 px-1.5 py-[1px] rounded-[3px] font-extrabold tracking-wide shadow ${
                chemistryOk ? posColor : 'bg-amber-600 text-white'
              } ${compact ? 'text-[8px]' : 'text-[10px]'}`}
            >
              {displayPos}
            </span>
          </div>

          {/* Top-Right Status Text (clean hairline tint, no cluttered badge stack) */}
          {!compact && (player.injuryMatches > 0 || player.suspendedMatches > 0) && (
            <span className="absolute top-2 right-2 z-10 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-950/90 text-[9px] font-bold text-rose-300">
              <AlertTriangle size={10} /> {player.injuryMatches > 0 ? 'INJ' : 'RED'}
            </span>
          )}
          {!compact && player.isSpecial && !(player.injuryMatches > 0 || player.suspendedMatches > 0) && (
            <span className="absolute top-2 right-2 z-10 px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black tracking-wide">
              Featured
            </span>
          )}
        </div>

        {/* Bottom Info Plate */}
        <div className={`bg-[#050b16]/95 border-t border-white/10 ${compact ? 'px-1 py-1' : 'px-2.5 py-2'}`}>
          <div
            className={`font-display font-extrabold tracking-wide text-white text-center truncate uppercase ${
              compact ? 'text-[10.5px] leading-tight' : 'text-base leading-tight'
            }`}
          >
            {compact ? player.shortName : player.name}
          </div>

          {compact ? (
            <div className="mt-1 h-1 w-full bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full ${
                  player.fitness >= 70 ? 'bg-emerald-400' : player.fitness >= 45 ? 'bg-amber-400' : 'bg-rose-500'
                }`}
                style={{ width: `${player.fitness}%` }}
              />
            </div>
          ) : (
            <>
              <div className="text-[11px] text-slate-400 text-center truncate mt-0.5">
                {player.clubOrigin} · {player.nationality}
              </div>

              <div className="mt-2 grid grid-cols-3 gap-x-1 gap-y-1.5 text-center font-mono-num text-[10px] bg-gradient-to-br from-white/[0.08] to-white/[0.025] rounded-md px-1.5 py-2 border border-white/10">
                <div><span className="text-slate-400">PAC </span><span className="text-emerald-300 font-black">{player.pace}</span></div>
                <div><span className="text-slate-400">SHO </span><span className="text-amber-300 font-black">{player.shooting}</span></div>
                <div><span className="text-slate-400">PAS </span><span className="text-cyan-300 font-black">{player.passing}</span></div>
                <div><span className="text-slate-400">DRI </span><span className="text-sky-300 font-black">{player.dribbling}</span></div>
                <div><span className="text-slate-400">DEF </span><span className="text-violet-300 font-black">{player.defending}</span></div>
                <div><span className="text-slate-400">PHY </span><span className="text-orange-300 font-black">{player.physical}</span></div>
              </div>

              {(price !== undefined || actionLabel) && (
                <div className="mt-2 flex items-center justify-between gap-2 pt-1.5 border-t border-white/10">
                  {price !== undefined && (
                    <div className="flex items-center gap-1 font-mono-num text-xs font-bold text-amber-300">
                      <Coins size={12} /> {price.toLocaleString()}
                    </div>
                  )}
                  {actionLabel && onAction && (
                    <button
                      type="button"
                      disabled={actionDisabled || owned}
                      onClick={(e) => {
                        e.stopPropagation();
                        onAction();
                      }}
                      className={`px-3 py-1 rounded font-display text-sm font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                        owned
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40 cursor-default'
                          : actionDisabled
                            ? 'bg-slate-800 text-slate-500 cursor-not-allowed'
                            : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                      }`}
                    >
                      {owned ? 'Owned' : actionLabel}
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
