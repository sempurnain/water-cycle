import { useCallback, useEffect, useRef, useState } from 'react';
import {
  FastForward,
  Maximize2,
  Minimize2,
  Pause,
  PictureInPicture2,
  Play,
  Rewind,
  RotateCcw,
  RotateCw,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { audioService } from '../services/audioService';

interface VideoLearningPlayerProps {
  src: string;
  title: string;
  subtitle?: string;
}

const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function VideoLearningPlayer({ src, title, subtitle }: VideoLearningPlayerProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const hideHintTimerRef = useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hoverTime, setHoverTime] = useState<{ xPercent: number; time: number } | null>(null);
  const [skipFeedback, setSkipFeedback] = useState<string | null>(null);
  const [isDraggingSeek, setIsDraggingSeek] = useState(false);

  const showFeedback = useCallback((label: string) => {
    setSkipFeedback(label);
    if (hideHintTimerRef.current) {
      window.clearTimeout(hideHintTimerRef.current);
    }
    hideHintTimerRef.current = window.setTimeout(() => {
      setSkipFeedback(null);
    }, 850);
  }, []);

  useEffect(() => {
    return () => {
      if (hideHintTimerRef.current) {
        window.clearTimeout(hideHintTimerRef.current);
      }
    };
  }, []);

  const togglePlay = useCallback(async () => {
    const video = videoRef.current;
    if (!video || hasError) return;
    if (video.paused || video.ended) {
      try {
        await video.play();
        setIsPlaying(true);
        showFeedback('Putar');
      } catch {
        // Autoplay/play blocked by browser policy
      }
    } else {
      video.pause();
      setIsPlaying(false);
      showFeedback('Jeda');
    }
  }, [hasError, showFeedback]);

  const seekTo = useCallback(
    (targetSeconds: number, label?: string) => {
      const video = videoRef.current;
      if (!video) return;
      const maxTime = Number.isFinite(video.duration) ? video.duration : duration;
      const clamped = Math.max(0, Math.min(maxTime || 0, targetSeconds));
      video.currentTime = clamped;
      setCurrentTime(clamped);
      if (label) {
        showFeedback(label);
      }
    },
    [duration, showFeedback],
  );

  const skipBy = useCallback(
    (deltaSeconds: number) => {
      const video = videoRef.current;
      if (!video) return;
      const sign = deltaSeconds > 0 ? `+${deltaSeconds} dtk` : `${deltaSeconds} dtk`;
      seekTo(video.currentTime + deltaSeconds, sign);
    },
    [seekTo],
  );

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isMuted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && volume === 0) {
      video.volume = 0.7;
      setVolume(0.7);
    }
    showFeedback(nextMuted ? 'Bisu' : 'Suara Aktif');
  }, [isMuted, volume, showFeedback]);

  const handleVolumeChange = (val: number) => {
    const video = videoRef.current;
    if (!video) return;
    const clamped = Math.max(0, Math.min(1, val));
    video.volume = clamped;
    video.muted = clamped === 0;
    setVolume(clamped);
    setIsMuted(clamped === 0);
  };

  const handleSpeedChange = (speed: number) => {
    const video = videoRef.current;
    if (!video) return;
    audioService.playClick();
    video.playbackRate = speed;
    setPlaybackRate(speed);
    showFeedback(`Kecepatan ${speed}x`);
  };

  const toggleFullscreen = useCallback(async () => {
    audioService.playClick();
    if (!isFullscreen) {
      setIsFullscreen(true);
      try {
        if (wrapperRef.current?.requestFullscreen) {
          await wrapperRef.current.requestFullscreen();
        }
      } catch {
        // Gunakan overlay CSS fullscreen bila native fullscreen diblokir iframe
      }
    } else {
      setIsFullscreen(false);
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
      } catch {
        // Abaikan bila sudah keluar
      }
    }
  }, [isFullscreen]);

  const togglePiP = async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (document.pictureInPictureEnabled && video.requestPictureInPicture) {
        await video.requestPictureInPicture();
      }
    } catch {
      // Browser tidak mendukung Picture-in-Picture
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === ' ' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'j') {
        e.preventDefault();
        skipBy(-10);
      } else if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'l') {
        e.preventDefault();
        skipBy(10);
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        toggleMute();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'Escape' && isFullscreen) {
        e.preventDefault();
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlay, skipBy, toggleMute, toggleFullscreen, isFullscreen]);

  const computeSeekFromPointer = useCallback(
    (clientX: number) => {
      const bar = progressBarRef.current;
      if (!bar || !duration) return null;
      const rect = bar.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      return { ratio, time: ratio * duration };
    },
    [duration],
  );

  const handleProgressPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsDraggingSeek(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    const res = computeSeekFromPointer(e.clientX);
    if (res) seekTo(res.time);
  };

  const handleProgressPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const res = computeSeekFromPointer(e.clientX);
    if (!res) return;
    setHoverTime({ xPercent: res.ratio * 100, time: res.time });
    if (isDraggingSeek) {
      seekTo(res.time);
    }
  };

  const handleProgressPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingSeek) {
      setIsDraggingSeek(false);
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleStageDoubleClick = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    if (clickX < rect.width * 0.4) {
      skipBy(-10);
    } else if (clickX > rect.width * 0.6) {
      skipBy(10);
    } else {
      toggleFullscreen();
    }
  };

  const playedPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const bufferedPercent = duration > 0 ? Math.min(100, (bufferedEnd / duration) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Toolbar Judul Video */}
      <div className="bg-white rounded-2xl border border-[#24394D]/10 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="space-y-1">
          <p className="text-xs font-extrabold uppercase tracking-wider text-[#1677B8]">
            Video Pembelajaran Siklus Air
          </p>
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#24394D]">
            {title}
          </h2>
          {subtitle && <p className="text-xs sm:text-sm text-[#24394D]/70">{subtitle}</p>}
        </div>

        <button
          type="button"
          onClick={toggleFullscreen}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1677B8] hover:bg-[#126298] text-white font-display font-bold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          {isFullscreen ? 'Keluar Layar Penuh' : 'Putar Layar Penuh'}
        </button>
      </div>

      {/* Kontainer Video YouTube-Style (Mendukung Fullscreen) */}
      <div
        ref={wrapperRef}
        className={`${
          isFullscreen
            ? 'fixed inset-0 z-50 bg-[#060D15] flex flex-col justify-between p-2 sm:p-4'
            : 'bg-[#0B1824] rounded-2xl p-3 sm:p-4 shadow-md'
        }`}
      >
        <div
          className={`relative w-full ${
            isFullscreen ? 'flex-1 flex items-center justify-center overflow-hidden' : 'aspect-video'
          } rounded-xl overflow-hidden bg-black group select-none`}
        >
          {!hasError ? (
            <video
              ref={videoRef}
              src={src}
              playsInline
              preload="metadata"
              onClick={togglePlay}
              onDoubleClick={handleStageDoubleClick}
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                setDuration(v.duration || 0);
                setIsLoading(false);
              }}
              onCanPlay={() => setIsLoading(false)}
              onWaiting={() => setIsLoading(true)}
              onPlaying={() => {
                setIsLoading(false);
                setIsPlaying(true);
              }}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                setCurrentTime(v.currentTime);
                if (v.buffered.length > 0) {
                  setBufferedEnd(v.buffered.end(v.buffered.length - 1));
                }
              }}
              onError={() => {
                setHasError(true);
                setIsLoading(false);
              }}
              className="w-full h-full object-contain cursor-pointer"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-white/85 p-6 text-center space-y-3">
              <Video className="w-11 h-11 text-[#70C8E8]" />
              <p className="font-display font-bold text-base">Video belum dapat dimuat</p>
              <p className="text-xs text-white/65 max-w-md">
                Pastikan koneksi internet stabil lalu tekan tombol muat ulang di bawah ini.
              </p>
              <button
                type="button"
                onClick={() => {
                  setHasError(false);
                  setIsLoading(true);
                  videoRef.current?.load();
                }}
                className="px-4 py-2 rounded-xl bg-[#1677B8] hover:bg-[#126298] text-white text-xs font-bold cursor-pointer"
              >
                Muat Ulang Video
              </button>
            </div>
          )}

          {/* Overlay Tombol Putar Tengah Saat Pause */}
          {!hasError && !isPlaying && (
            <button
              type="button"
              onClick={togglePlay}
              aria-label="Putar video"
              className="absolute inset-0 m-auto w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#1677B8]/90 hover:bg-[#F4C85A] text-white hover:text-[#24394D] flex items-center justify-center shadow-2xl transition-all cursor-pointer"
            >
              <Play className="w-8 h-8 sm:w-9 sm:h-9 fill-current ml-1" />
            </button>
          )}

          {/* Indikator Loading atau Skip Feedback (-10d / +10d) */}
          {isLoading && !hasError && (
            <div className="pointer-events-none absolute top-4 right-4 px-3 py-1.5 rounded-lg bg-black/70 text-white text-xs font-bold">
              Memuat video...
            </div>
          )}
          {skipFeedback && (
            <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-5 py-2.5 rounded-xl bg-black/80 text-white font-display font-extrabold text-sm sm:text-base shadow-lg">
              {skipFeedback}
            </div>
          )}
        </div>

        {/* Bilah Kontrol Ala YouTube (Progress Bar + Tombol Lengkap) */}
        <div className="pt-3 space-y-2.5 text-white">
          {/* Progress / Seek Bar */}
          <div className="relative px-1">
            {hoverTime && (
              <div
                style={{ left: `${hoverTime.xPercent}%` }}
                className="pointer-events-none absolute -top-8 -translate-x-1/2 px-2 py-0.5 rounded bg-[#0B1824] border border-white/15 text-[11px] font-bold text-white tabular-nums shadow-sm"
              >
                {formatTime(hoverTime.time)}
              </div>
            )}

            <div
              ref={progressBarRef}
              role="slider"
              aria-label="Garis waktu video"
              aria-valuemin={0}
              aria-valuemax={Math.floor(duration)}
              aria-valuenow={Math.floor(currentTime)}
              tabIndex={0}
              onPointerDown={handleProgressPointerDown}
              onPointerMove={handleProgressPointerMove}
              onPointerUp={handleProgressPointerUp}
              onPointerLeave={() => setHoverTime(null)}
              className="relative h-3 flex items-center cursor-pointer group/bar touch-none"
            >
              <div className="w-full h-1.5 group-hover/bar:h-2 transition-all rounded-full bg-white/20 overflow-hidden relative">
                <div
                  style={{ width: `${bufferedPercent}%` }}
                  className="absolute inset-y-0 left-0 bg-white/35"
                />
                <div
                  style={{ width: `${playedPercent}%` }}
                  className="absolute inset-y-0 left-0 bg-[#F4C85A]"
                />
              </div>
              <div
                style={{ left: `${playedPercent}%` }}
                className="absolute w-3.5 h-3.5 -translate-x-1/2 rounded-full bg-[#F4C85A] ring-2 ring-[#0B1824] shadow-sm transition-transform group-hover/bar:scale-125"
              />
            </div>
          </div>

          {/* Kontrol Baris Utama */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Kontrol Kiri: Play, Skip -10s/+10s, Volume, Waktu */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? 'Jeda video' : 'Putar video'}
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#1677B8] hover:bg-[#1a87d1] text-white cursor-pointer"
              >
                {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
              </button>

              <button
                type="button"
                onClick={() => skipBy(-10)}
                aria-label="Mundur 10 detik"
                title="Mundur 10 detik (J / Panah Kiri)"
                className="inline-flex items-center gap-1 px-2.5 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-extrabold text-white cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>10d</span>
              </button>

              <button
                type="button"
                onClick={() => skipBy(10)}
                aria-label="Maju 10 detik"
                title="Maju 10 detik (L / Panah Kanan)"
                className="inline-flex items-center gap-1 px-2.5 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-extrabold text-white cursor-pointer"
              >
                <span>10d</span>
                <RotateCw className="w-4 h-4" />
              </button>

              {/* Volume */}
              <div className="flex items-center gap-1.5 px-2 h-10 rounded-xl bg-white/10">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={isMuted ? 'Aktifkan suara' : 'Bisukan suara'}
                  className="text-white hover:text-[#F4C85A] cursor-pointer"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  aria-label="Pengatur volume"
                  className="w-16 sm:w-20 accent-[#F4C85A] cursor-pointer"
                />
              </div>

              {/* Durasi */}
              <span className="px-2 text-xs sm:text-sm font-bold text-white/90 tabular-nums">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>

            {/* Kontrol Kanan: Kecepatan, PiP, Fullscreen */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <div className="flex items-center gap-1 bg-white/10 rounded-xl p-1">
                {SPEED_OPTIONS.map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => handleSpeedChange(spd)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-extrabold tabular-nums transition-colors cursor-pointer ${
                      playbackRate === spd
                        ? 'bg-[#F4C85A] text-[#24394D]'
                        : 'text-white/80 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>

              {typeof document !== 'undefined' && document.pictureInPictureEnabled && (
                <button
                  type="button"
                  onClick={togglePiP}
                  aria-label="Picture in Picture"
                  title="Layar Mengambang (PiP)"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <PictureInPicture2 className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
                title="Layar Penuh (F)"
                className="inline-flex items-center gap-1.5 px-3 h-10 rounded-xl bg-[#F4C85A] hover:bg-[#e5b848] text-[#24394D] font-display font-extrabold text-xs cursor-pointer"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="w-4 h-4" />
                    <span className="hidden sm:inline">Keluar</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-4 h-4" />
                    <span className="hidden sm:inline">Layar Penuh</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Navigasi Lompat Cepat untuk Smart Screen */}
      <div className="bg-white rounded-2xl border border-[#24394D]/10 p-4 sm:p-5 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-extrabold text-[#24394D]">
            Navigasi Cepat Video (Smart Screen &amp; Pintasan Keyboard)
          </h3>
          <span className="text-xs text-[#24394D]/65">
            Pintasan: Spasi/K (Putar), J/Panah Kiri (-10d), L/Panah Kanan (+10d), M (Bisu), F (Layar Penuh)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => seekTo(0, 'Awal Video')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4F7FA] hover:bg-[#EAF2F8] border border-[#24394D]/12 text-xs font-bold text-[#24394D] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Ulangi dari Awal (00:00)
          </button>

          <button
            type="button"
            onClick={() => skipBy(-30)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4F7FA] hover:bg-[#EAF2F8] border border-[#24394D]/12 text-xs font-bold text-[#24394D] cursor-pointer"
          >
            <Rewind className="w-3.5 h-3.5" />
            Mundur 30 Detik
          </button>

          <button
            type="button"
            onClick={() => skipBy(30)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F4F7FA] hover:bg-[#EAF2F8] border border-[#24394D]/12 text-xs font-bold text-[#24394D] cursor-pointer"
          >
            Maju 30 Detik
            <FastForward className="w-3.5 h-3.5" />
          </button>

          {duration > 0 && (
            <>
              <button
                type="button"
                onClick={() => seekTo(duration * 0.25, 'Bagian 25%')}
                className="px-3.5 py-2 rounded-xl bg-[#EAF4FB] hover:bg-[#dceefa] text-xs font-extrabold text-[#1677B8] tabular-nums cursor-pointer"
              >
                Lompat 25% ({formatTime(duration * 0.25)})
              </button>
              <button
                type="button"
                onClick={() => seekTo(duration * 0.5, 'Bagian 50%')}
                className="px-3.5 py-2 rounded-xl bg-[#EAF4FB] hover:bg-[#dceefa] text-xs font-extrabold text-[#1677B8] tabular-nums cursor-pointer"
              >
                Lompat 50% ({formatTime(duration * 0.5)})
              </button>
              <button
                type="button"
                onClick={() => seekTo(duration * 0.75, 'Bagian 75%')}
                className="px-3.5 py-2 rounded-xl bg-[#EAF4FB] hover:bg-[#dceefa] text-xs font-extrabold text-[#1677B8] tabular-nums cursor-pointer"
              >
                Lompat 75% ({formatTime(duration * 0.75)})
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
