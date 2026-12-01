import { ReactNode, useState } from 'react';
import { assetUrl } from '../../utils/assetUrl';

type BackdropPreset = 'game-center' | 'leaderboard' | 'arena';
type BackdropTone = 'ocean' | 'emerald' | 'arena';

interface ScenicGameBackdropProps {
  preset?: BackdropPreset;
  imageUrl?: string;
  tone?: BackdropTone;
  className?: string;
  children: ReactNode;
}

const PRESET_IMAGES: Record<BackdropPreset, string> = {
  'game-center': assetUrl('src/assets/images/bg_game_panorama_1796158505106.jpg'),
  leaderboard: assetUrl('src/assets/images/bg_leaderboard_lake_1796158505031.jpg'),
  arena: assetUrl('src/assets/images/dest_sunlight_island_1795183950741.jpg'),
};

const TONE_SCRIMS: Record<BackdropTone, string> = {
  ocean:
    'bg-gradient-to-b from-[#07263D]/60 via-[#0E3F63]/42 to-[#07253B]/66',
  emerald:
    'bg-gradient-to-b from-[#072D38]/60 via-[#0C4748]/42 to-[#072B33]/66',
  arena:
    'bg-gradient-to-b from-[#092842]/56 via-[#12456A]/38 to-[#08253B]/62',
};

export function ScenicGameBackdrop({
  preset = 'game-center',
  imageUrl,
  tone = 'ocean',
  className = '',
  children,
}: ScenicGameBackdropProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedSrc = imageUrl || PRESET_IMAGES[preset];

  return (
    <div
      className={`relative min-h-[calc(100vh-4rem)] overflow-x-clip bg-gradient-to-br from-[#0B3B5E] via-[#135A88] to-[#0E4A5C] ${className}`}
    >
      {/* Full-bleed blurred scenic photograph backdrop */}
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        aria-hidden="true"
      >
        {!imgFailed && (
          <img
            src={resolvedSrc}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center blur-lg scale-110 select-none"
          />
        )}
        <div className={`absolute inset-0 ${TONE_SCRIMS[tone]}`} />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.12),transparent_60%)]" />
      </div>

      {/* Foreground interactive content */}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
