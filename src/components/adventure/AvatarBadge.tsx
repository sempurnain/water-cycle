import { GameAvatarId } from '../../types';
import { AVATAR_LIST } from '../../data/gameQuestionBank';

export function AvatarSvg({
  avatar,
  className = 'w-10 h-10',
}: {
  avatar: GameAvatarId;
  className?: string;
}) {
  if (avatar === 'sunny') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <circle cx="32" cy="32" r="16" fill="#F4C85A" stroke="#D98A00" strokeWidth="2.5" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <line
            key={deg}
            x1="32"
            y1="6"
            x2="32"
            y2="12"
            stroke="#F4C85A"
            strokeWidth="3.5"
            strokeLinecap="round"
            transform={`rotate(${deg} 32 32)`}
          />
        ))}
        <circle cx="27" cy="30" r="2.2" fill="#24394D" />
        <circle cx="37" cy="30" r="2.2" fill="#24394D" />
        <path d="M27 37c2 2.5 8 2.5 10 0" fill="none" stroke="#24394D" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (avatar === 'cloudy') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <path
          d="M18 46h29a10 10 0 0 0 1-19.9A13 13 0 0 0 22.8 22 11 11 0 0 0 18 46Z"
          fill="#FFFFFF"
          stroke="#70C8E8"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
        <circle cx="27" cy="34" r="2.2" fill="#24394D" />
        <circle cx="38" cy="34" r="2.2" fill="#24394D" />
        <path d="M28 40c2.2 2 6.8 2 9 0" fill="none" stroke="#24394D" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  if (avatar === 'rainy') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <path
          d="M18 40h28a9 9 0 0 0 .8-17.9A12 12 0 0 0 23 19a10 10 0 0 0-5 21Z"
          fill="#70C8E8"
          stroke="#1677B8"
          strokeWidth="2.5"
        />
        <path d="M24 46l-2 6M33 46l-2 7M42 46l-2 6" stroke="#1677B8" strokeWidth="3" strokeLinecap="round" />
        <circle cx="27" cy="29" r="2" fill="#24394D" />
        <circle cx="37" cy="29" r="2" fill="#24394D" />
        <path d="M29 34c2 1.8 4.5 1.8 6.5 0" fill="none" stroke="#24394D" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  if (avatar === 'flora') {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
        <circle cx="32" cy="30" r="18" fill="#83BC7A" stroke="#4F8A47" strokeWidth="2.5" />
        <path d="M32 48v10" stroke="#7A5230" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="27" cy="29" r="2.2" fill="#24394D" />
        <circle cx="37" cy="29" r="2.2" fill="#24394D" />
        <path d="M27 36c2.5 2.2 7.5 2.2 10 0" fill="none" stroke="#24394D" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  // Default: Aqua
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path
        d="M32 8C23 20 15 30 15 40a17 17 0 0 0 34 0c0-10-8-20-17-32Z"
        fill="#70C8E8"
        stroke="#1677B8"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <ellipse cx="25" cy="34" rx="3" ry="5" fill="#FFFFFF" opacity="0.55" transform="rotate(-18 25 34)" />
      <circle cx="27" cy="38" r="2.2" fill="#24394D" />
      <circle cx="37" cy="38" r="2.2" fill="#24394D" />
      <path d="M27 44c2.4 2.4 7.6 2.4 10 0" fill="none" stroke="#24394D" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function AvatarBadge({
  avatar,
  size = 'md',
}: {
  avatar: GameAvatarId;
  size?: 'sm' | 'md' | 'lg';
}) {
  const meta = AVATAR_LIST.find((a) => a.id === avatar) || AVATAR_LIST[0];
  const dims =
    size === 'sm' ? 'w-9 h-9 p-1' : size === 'lg' ? 'w-16 h-16 p-2' : 'w-12 h-12 p-1.5';
  return (
    <div
      className={`${dims} rounded-2xl flex items-center justify-center border border-[#24394D]/12 shrink-0`}
      style={{ backgroundColor: meta.bg }}
      title={meta.name}
    >
      <AvatarSvg avatar={avatar} className="w-full h-full" />
    </div>
  );
}

export function AvatarPicker({
  value,
  onChange,
  compact = false,
}: {
  value: GameAvatarId;
  onChange: (avatar: GameAvatarId) => void;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {AVATAR_LIST.map((item) => {
        const selected = value === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            className={`inline-flex items-center gap-2 rounded-xl border-2 transition-all cursor-pointer ${
              compact ? 'px-2.5 py-1.5' : 'px-3 py-2 min-h-[46px]'
            } ${
              selected
                ? 'border-[#1677B8] bg-[#E3F4FC] shadow-xs'
                : 'border-[#24394D]/12 bg-white hover:border-[#70C8E8]'
            }`}
          >
            <AvatarSvg avatar={item.id} className={compact ? 'w-6 h-6' : 'w-7 h-7'} />
            <span className="font-display font-bold text-xs text-[#24394D]">
              {item.name}
            </span>
          </button>
        );
      })}
    </div>
  );
}
